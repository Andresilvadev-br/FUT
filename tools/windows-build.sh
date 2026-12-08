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
# Versão embutida e endereço das atualizações (última release do repositório).
version=$(node -p "require('./package.json').version")
repo="${BRASFC_UPDATE_REPO:-Andresilvadev-br/FUT}"
printf '#define APP_VERSION "%s"\n#define APP_VERSION_WIDE L"%s"\n#define UPDATE_PATH L"/%s/releases/latest/download/"\n' "$version" "$version" "$repo" > dist/windows-build/version.h
printf '%s\n' "$version" > dist/versao.txt
names=(BRASFC-V2 BRASFC-V2-Setup)
# BRASFC_UPDATE_TEST=1 também gera o lançador de teste da atualização (servidor local, usado no CI).
if [[ "${BRASFC_UPDATE_TEST:-}" == 1 ]]; then names+=(BRASFC-V2-teste); fi
for name in "${names[@]}"; do
  args=()
  if [[ "$name" == *-Setup ]]; then args=(-DINSTALLER); fi
  if [[ "$name" == *-teste ]]; then args=(-DUPDATE_TEST); fi
  gcc -std=c17 -Wall -Wextra -Werror -Os -m64 -mabi=ms -fshort-wchar -fpie -fno-ident \
    -ffreestanding -mno-red-zone -fno-stack-protector -fno-asynchronous-unwind-tables \
    -fno-unwind-tables -I dist/windows-build "${args[@]}" -c windows/launcher.c -o dist/windows-build/launcher.o
  ld -mi386pep --subsystem windows --high-entropy-va --dynamicbase --nxcompat --no-insert-timestamp -s \
    -e entry -o "dist/$name.exe" dist/windows-build/launcher.o dist/windows-build/imports.obj dist/windows-build/icon.obj
  objdump -p "dist/$name.exe" | awk '/DLL Name:/{print $3}' | sort -u
done
