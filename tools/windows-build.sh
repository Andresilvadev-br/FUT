#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node tools/build.mjs
mkdir -p dist/windows-build
python3 tools/windows-imports.py dist/windows-build/imports.obj
python3 - <<'PY'
from pathlib import Path
source = Path('dist/BRASFC-V2.html').read_bytes()
lines = [', '.join(str(value) for value in source[start:start + 24]) for start in range(0, len(source), 24)]
Path('dist/windows-build/payload.h').write_text('static const unsigned char payload[] = {\n' + ',\n'.join(lines) + '\n};\n')
PY
for name in BRASFC-V2 BRASFC-V2-Setup; do
  args=()
  if [[ "$name" == *-Setup ]]; then args=(-DINSTALLER); fi
  gcc -std=c17 -Wall -Wextra -Werror -Os -m64 -mabi=ms -fshort-wchar -fpie -fno-ident \
    -ffreestanding -mno-red-zone -fno-stack-protector -fno-asynchronous-unwind-tables \
    -fno-unwind-tables -I dist/windows-build "${args[@]}" -c windows/launcher.c -o dist/windows-build/launcher.o
  ld -mi386pep --subsystem windows --high-entropy-va --dynamicbase --nxcompat --no-insert-timestamp -s \
    -e entry -o "dist/$name.exe" dist/windows-build/launcher.o dist/windows-build/imports.obj
  objdump -p "dist/$name.exe" | awk '/DLL Name:/{print $3}' | sort -u
done
