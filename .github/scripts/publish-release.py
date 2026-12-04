import json
import os
import re
import subprocess
from base64 import b64encode
from pathlib import Path
from tempfile import TemporaryDirectory


INITIAL_VERSION = (0, 1, 0)
NUMBER = r"(0|[1-9][0-9]*)"
VERSION_TAG = re.compile(
    rf"v{NUMBER}\.{NUMBER}\.{NUMBER}(?:-(alpha|beta|rc)(?:\.{NUMBER})?)?"
)
CONVENTIONAL_TITLE = re.compile(r"([a-z][a-z0-9-]*)(?:\([^()\r\n]+\))?(!)?:[ \t]", re.I)
BREAKING_CHANGE = re.compile(r"^BREAKING[ -]CHANGE:[ \t]+\S", re.M)
RELEASE_CHANNEL = re.compile(r"^Release-Channel:[ \t]*([^\r\n]*)", re.M)
BUMP_LEVELS = {"fix": 1, "feat": 2}


def output(*args):
    return subprocess.check_output(args, text=True)


def api_pages(repo, endpoint):
    response = output("gh", "api", "--paginate", "--slurp", f"repos/{repo}/{endpoint}")
    return json.loads(response)


def list_items(repo, endpoint):
    return [item for page in api_pages(repo, endpoint) for item in page]


def bump_level(message):
    if BREAKING_CHANGE.search(message):
        return 3
    match = CONVENTIONAL_TITLE.match(message)
    if not match:
        return 0
    change_type, breaking = match.groups()
    return 3 if breaking else BUMP_LEVELS.get(change_type.lower(), 0)


def version_tags(remote):
    credentials = b64encode(f"x-access-token:{os.environ['GH_TOKEN']}".encode()).decode()
    refs = subprocess.check_output(
        ("git", f"--config-env=http.{remote}.extraHeader=RELEASE_GIT_AUTH_HEADER",
         "ls-remote", remote, "refs/tags/v*"),
        env={**os.environ, "RELEASE_GIT_AUTH_HEADER": f"AUTHORIZATION: basic {credentials}",
             "GIT_TERMINAL_PROMPT": "0"},
        text=True,
    )
    targets = {}
    for line in refs.splitlines():
        sha, ref = line.split("\t")
        name = ref.removeprefix("refs/tags/")
        if name.endswith("^{}"):
            targets[name.removesuffix("^{}")] = sha
        else:
            targets.setdefault(name, sha)
    return targets


def parse_version(tag):
    match = VERSION_TAG.fullmatch(tag)
    if match:
        major, minor, patch, channel, counter = match.groups()
        return (int(major), int(minor), int(patch)), channel or "stable", int(counter or 0)
    return None


def next_version(versions, bump, channel):
    latest_stable = max(
        (core for core, kind, _ in versions if kind == "stable"), default=None
    )
    pending = max(
        (core for core, kind, _ in versions
         if kind != "stable" and (latest_stable is None or core > latest_stable)),
        default=None,
    )
    if not bump:
        if not channel or pending is None:
            return None
        target = pending
    elif latest_stable is None:
        target = INITIAL_VERSION
    else:
        major, minor, patch = latest_stable
        target = {
            3: (major + 1, 0, 0),
            2: (major, minor + 1, 0),
            1: (major, minor, patch + 1),
        }[bump]

    # A stable release on main includes changes already published as pre-releases.
    if pending is not None:
        target = max(target, pending)

    tag = "v" + ".".join(map(str, target))
    if not channel or channel == "stable":
        return tag

    # These pre-release identifiers increase in SemVer order from alpha to beta to rc.
    latest_channel = max(
        (kind for core, kind, _ in versions if core == target and kind != "stable"),
        default=channel,
    )
    if channel < latest_channel:
        raise SystemExit(f"Cannot publish {tag}-{channel} after {tag}-{latest_channel}.")

    counter = max(
        (number for core, kind, number in versions if core == target and kind == channel),
        default=0,
    )
    return f"{tag}-{channel}.{counter + 1}"


def package_release(sha, directory):
    archive = directory / "source.tar"
    subprocess.run(["git", "archive", "-o", str(archive), sha], check=True)
    source = directory / "source"
    source.mkdir()
    subprocess.run(["tar", "-xf", str(archive), "-C", str(source)], check=True)
    script = source / ".github/scripts/build-local-release.sh"
    if not script.is_file():
        return None

    asset = directory / "cloudhub-local.zip"
    build_env = {key: value for key, value in os.environ.items() if key != "GH_TOKEN"}
    subprocess.run(["bash", str(script), str(asset)], cwd=source, env=build_env, check=True)
    return asset


def publish_pr(repo, remote, sha, pr, build_asset=None):
    number = pr["number"]
    notes = pr["body"] or ""
    releases = {release["tag_name"] for release in list_items(repo, "releases?per_page=100")}
    if f"pr-{number}" in releases:
        print(f"Release for PR #{number} already exists.")
        return

    targets = version_tags(remote)
    versions = {}
    for name in targets.keys() | releases:
        version = parse_version(name)
        if version is not None:
            versions[name] = version

    matching_tags = [name for name in versions if targets.get(name) == sha]
    if releases.intersection(matching_tags):
        print(f"Release for PR #{number} already exists.")
        return
    if matching_tags:
        # A run can reserve a tag successfully before publishing the release fails.
        tag = max(matching_tags, key=lambda name: (versions[name], name))
    else:
        channels = {value.strip().lower() for value in RELEASE_CHANNEL.findall(notes)}
        if len(channels) > 1 or channels - {"alpha", "beta", "rc", "stable"}:
            raise SystemExit(f"PR #{number} must specify at most one valid Release-Channel.")
        channel = next(iter(channels), None)
        messages = [f"{pr['title']}\n\n{notes}"]
        messages.extend(
            item["commit"]["message"] for item in list_items(repo, f"pulls/{number}/commits?per_page=100")
        )
        tag = next_version(versions.values(), max(map(bump_level, messages)), channel)
        if tag is None:
            print(f"PR #{number} has no version bump or pending pre-release to publish.")
            return

    with TemporaryDirectory(prefix="cloudhub-release-") as temporary:
        asset = build_asset(sha, Path(temporary)) if build_asset else None
        if not matching_tags:
            output("gh", "api", "--method", "POST", f"repos/{repo}/git/refs",
                   "-f", f"ref=refs/tags/{tag}", "-f", f"sha={sha}")

        args = ["gh", "release", "create", tag, "--verify-tag", "--title", tag, "--notes-file", "-"]
        if parse_version(tag)[1] != "stable":
            args.append("--prerelease")
        if asset:
            args.append(str(asset))
        subprocess.run(args, input=notes, text=True, check=True)


def pushed_commits(repo, event):
    before = event.get("before")
    after = event["after"]
    if not before or before == "0" * 40:
        return [commit["id"] for commit in event.get("commits", [])] or [after]

    # The push event can carry a truncated list of commits.
    pages = api_pages(repo, f"compare/{before}...{after}?per_page=100")
    return [commit["sha"] for page in pages for commit in page["commits"]]


def main():
    repo = os.environ["GH_REPO"]
    remote = f"{os.environ['GITHUB_SERVER_URL']}/{repo}.git"
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text())
    for sha in pushed_commits(repo, event):
        for pr in list_items(repo, f"commits/{sha}/pulls?per_page=100"):
            if (pr["merged_at"] and pr["merge_commit_sha"] == sha
                    and pr["base"]["ref"] == "main" and pr["base"]["repo"]["full_name"] == repo):
                publish_pr(repo, remote, sha, pr, build_asset=package_release)


if __name__ == "__main__":
    main()
