#!/usr/bin/env bash
set -euo pipefail

: "${1:?Pass the output ZIP path}"
output="$(cd -- "$(dirname -- "$1")" && pwd)/$(basename -- "$1")"
cd "$(dirname -- "${BASH_SOURCE[0]}")/../.."

pnpm install --frozen-lockfile
pnpm build
(
  cd apps/backend
  bash ./mvnw --batch-mode --no-transfer-progress -Plocal-release -Dmaven.test.skip=true clean package
)

"${PYTHON:-python3}" - "$output" <<'PY'
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

jar, = Path("apps/backend/target").glob("backend-*.jar")
with ZipFile(sys.argv[1], "w", compression=ZIP_DEFLATED) as archive:
    archive.write(jar, "cloudhub.jar")
    archive.write("infra/docker-compose.yml", "compose.yaml")
    archive.write("docs/cloud_storage_portal_local_release.md", "README.md")
    archive.write("LICENSE")
    archive.write("packages/ui/src/fonts/LICENSE", "licenses/Google-Sans-Flex-OFL.txt")
    env = Path(".env.example").read_text(encoding="utf-8")
    archive.writestr(".env.example", env.replace("http://localhost:5173/", "http://localhost:8080/"))
PY
