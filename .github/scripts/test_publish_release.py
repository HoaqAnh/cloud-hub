import json
import os
import unittest
from base64 import b64encode
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from unittest.mock import patch


spec = spec_from_file_location("publish_release", Path(__file__).with_name("publish-release.py"))
release = module_from_spec(spec)
spec.loader.exec_module(release)


class PublishReleaseTests(unittest.TestCase):
    def test_tag_lookup_authenticates_without_persisting_credentials(self):
        remote = "https://github.com/owner/private-repo.git"
        tag_refs = "tag-object\trefs/tags/v1.2.3\ncommit\trefs/tags/v1.2.3^{}\n"
        with patch.dict(os.environ, {"GH_TOKEN": "test-token"}), patch.object(
            release.subprocess, "check_output", return_value=tag_refs
        ) as git:
            self.assertEqual(release.version_tags(remote), {"v1.2.3": "commit"})

        args, = git.call_args.args
        self.assertEqual(args, (
            "git", f"--config-env=http.{remote}.extraHeader=RELEASE_GIT_AUTH_HEADER",
            "ls-remote", remote, "refs/tags/v*",
        ))
        credentials = b64encode(b"x-access-token:test-token").decode()
        self.assertEqual(git.call_args.kwargs["env"]["RELEASE_GIT_AUTH_HEADER"],
                         f"AUTHORIZATION: basic {credentials}")

    def test_push_uses_all_comparison_pages(self):
        event = {"before": "old", "after": "new", "commits": [{"id": "new"}]}
        pages = [{"commits": [{"sha": "omitted-from-event"}]}, {"commits": [{"sha": "new"}]}]
        with patch.object(release, "output", return_value=json.dumps(pages)) as api:
            self.assertEqual(release.pushed_commits("owner/repo", event),
                             ["omitted-from-event", "new"])
        api.assert_called_once_with("gh", "api", "--paginate", "--slurp",
                                    "repos/owner/repo/compare/old...new?per_page=100")

    def test_prerelease_cannot_go_back_to_an_earlier_channel(self):
        versions = [release.parse_version(tag) for tag in ("v1.0.0", "v1.1.0-rc.2")]
        with self.assertRaisesRegex(SystemExit, "Cannot publish v1.1.0-beta after v1.1.0-rc"):
            release.next_version(versions, 2, "beta")
        self.assertEqual(release.next_version(versions, 2, "rc"), "v1.1.0-rc.3")
        self.assertEqual(release.next_version(versions, 2, "stable"), "v1.1.0")

    def test_uppercase_channel_still_publishes_as_prerelease(self):
        notes = "## Changes\n\nRelease-Channel: RC\n"
        pr = {"number": 42, "title": "feat: add a feature", "body": notes}
        with patch.object(release, "list_items", return_value=[]), patch.object(
            release, "version_tags", return_value={}
        ), patch.object(release, "output"), patch.object(release.subprocess, "run") as gh:
            release.publish_pr("owner/repo", "https://github.com/owner/repo.git", "sha", pr)

        gh.assert_called_once_with(
            ["gh", "release", "create", "v0.1.0-rc.1", "--verify-tag", "--title", "v0.1.0-rc.1",
             "--notes-file", "-", "--prerelease"],
            input=notes, text=True, check=True,
        )
