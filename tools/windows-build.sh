#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node tools/build.mjs
mkdir -p dist/windows-build
python3 tools/windows-imports.py dist/windows-build/imports.obj
python3 tools/windows-icon.py windows/brasfc.ico dist/windows-build/icon.obj
python3 - <<'PY'
from pathlib import Path
source = Path('dist/BRASFC-V2.html').read_bytes()
lines = [', '.join(str(value) for value in source[start:start + 24]) for start in range(0, len(source), 24)]
Path('dist/windows-build/payload.h').write_text('static const unsigned char payload[] = {\n' + ',\n'.join(lines) + '\n};\n')
PY
# WebView2Loader.dll (Microsoft, licença BSD em windows/TERCEIROS.txt): abre o jogo numa janela própria.
loader_version=1.0.4370.26
loader_sha=1c0dacac84b70109b3fd42f90c53a0ba942abc3a87590d7a4e0ccd86e4a06cf4
package="dist/windows-build/webview2-$loader_version.nupkg"
if [[ ! -f "$package" ]] || ! echo "$loader_sha  $package" | sha256sum -c --quiet; then
  curl -fsSL --retry 4 -o "$package" "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$loader_version/microsoft.web.webview2.$loader_version.nupkg"
  echo "$loader_sha  $package" | sha256sum -c --quiet
fi
python3 - "$package" "$loader_version" <<'PY'
from pathlib import Path
from sys import argv
from zipfile import ZipFile
dll = ZipFile(argv[1]).read('build/native/x64/WebView2Loader.dll')
lines = [', '.join(str(value) for value in dll[start:start + 24]) for start in range(0, len(dll), 24)]
Path('dist/windows-build/webview2loader.h').write_text(
    '#define WEBVIEW2_LOADER_NAME L"WebView2Loader-%s.dll"\nstatic const unsigned char webview2_loader[] = {\n' % argv[2] +
    ',\n'.join(lines) + '\n};\n')
PY
# Versão embutida e endereço das atualizações (última release do repositório).
version=$(node -p "require('./package.json').version")
repo="${BRASFC_UPDATE_REPO:-Andresilvadev-br/FUT}"
printf '#define APP_VERSION "%s"\n#define APP_VERSION_WIDE L"%s"\n#define UPDATE_LATEST L"/%s/releases/latest/download/"\n#define UPDATE_ROOT L"/%s/releases/download/v"\n' "$version" "$version" "$repo" "$repo" > dist/windows-build/version.h
printf '%s\n' "$version" > dist/versao.txt
names=(BRASFC-V2 BRASFC-V2-Setup)
# BRASFC_UPDATE_TEST=1 também gera o lançador de teste da atualização (servidor local, usado no CI).
if [[ "${BRASFC_UPDATE_TEST:-}" == 1 ]]; then names+=(BRASFC-V2-teste); fi
for name in "${names[@]}"; do
  args=()
  if [[ "$name" == *-Setup ]]; then args=(-DINSTALLER); fi
  if [[ "$name" == *-teste ]]; then args=(-DUPDATE_TEST); fi
  if [[ "${BRASFC_HOMOLOGATION:-}" == 1 ]]; then args+=(-DHOMOLOGATION); fi
  gcc -std=c17 -Wall -Wextra -Werror -Os -m64 -mabi=ms -fshort-wchar -fpie -fno-ident \
    -ffreestanding -mno-red-zone -fno-stack-protector -fno-asynchronous-unwind-tables \
    -fno-unwind-tables -I dist/windows-build "${args[@]}" -c windows/launcher.c -o dist/windows-build/launcher.o
  ld -mi386pep --subsystem windows --high-entropy-va --dynamicbase --nxcompat --no-insert-timestamp -s \
    -e entry -o "dist/$name.exe" dist/windows-build/launcher.o dist/windows-build/imports.obj dist/windows-build/icon.obj
  objdump -p "dist/$name.exe" | awk '/DLL Name:/{print $3}' | sort -u
done
