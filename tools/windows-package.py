"""Produce a deterministic Windows ZIP and a manifest tied to the build commit."""

from hashlib import sha256
import json
from pathlib import Path
import re
import sys
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

commit, channel = sys.argv[1:]
if not re.fullmatch(r"[0-9a-f]{40}", commit) or channel not in ("official", "homologacao"):
    raise SystemExit("Informe o SHA completo do commit e o canal do pacote.")

dist = Path("dist")
files = [dist / name for name in ("BRASFC-V2.exe", "BRASFC-V2-Setup.exe", "BRASFC-V2.html", "versao.txt")]
version = files[-1].read_text(encoding="utf-8").strip()


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def checksums(paths):
    return "".join(f"{digest(path)}  {path.name}\n" for path in paths)


manifest = dist / "build.json"
manifest.write_text(json.dumps({
    "commit": commit,
    "version": version,
    "channel": channel,
    "sha256": {path.name: digest(path) for path in files},
}, indent=2) + "\n", encoding="utf-8")

archive = dist / ("BRASFC-V2-Windows-x64.zip" if channel == "official" else f"BRASFC-V2-Homologacao-{commit[:12]}.zip")
with ZipFile(archive, "w") as output:
    for path in [*files, manifest, Path("README.md"), Path("windows/TERCEIROS.txt")]:
        output.writestr(ZipInfo(path.name), path.read_bytes(), compress_type=ZIP_DEFLATED)
    output.writestr(ZipInfo("SHA256SUMS.txt"), checksums([*files, manifest]), compress_type=ZIP_DEFLATED)

(dist / "SHA256SUMS.txt").write_text(checksums([*files, manifest, archive]), encoding="utf-8")
