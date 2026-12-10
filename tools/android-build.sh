#!/usr/bin/env bash
# BRASFC V2 para Android: monta dist/BRASFC-V2.apk só com as ferramentas do SDK (sem Gradle).
#   bash tools/android-build.sh [jogo.html]
# Usa o jogo já compilado (dist/BRASFC-V2.html por padrão; gera se faltar).
# SDK: $ANDROID_HOME (no GitHub Actions) ou /usr/lib/android-sdk (pacotes android-sdk-* do Debian/Ubuntu).
# Conversão para dex: d8 do build-tools; sem ele, dalvik-exchange (dx).
# Assinatura: $ANDROID_KEYSTORE (arquivo .jks), $ANDROID_KEYSTORE_PASS e $ANDROID_KEY_ALIAS (padrão "brasfc").
# Sem chave, assina com uma chave de teste descartável (o APK instala, mas não atualiza por cima do oficial).
set -euo pipefail
cd "$(dirname "$0")/.."

html="${1:-dist/BRASFC-V2.html}"
[[ -f "$html" ]] || node tools/build.mjs "$html" >/dev/null
version=$(node -p "require('./package.json').version")
shell=$(tr -dc 0-9 < android/shell.txt)
repo="${BRASFC_UPDATE_REPO:-Andresilvadev-br/FUT}"
IFS=. read -r major minor patch <<< "$version"
# versionCode cresce com a casca e com a versão do jogo (instalar por cima nunca é "rebaixar").
code=$(( shell * 1000000 + major * 10000 + minor * 100 + patch ))

sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/lib/android-sdk}}"
platform=$(ls -d "$sdk"/platforms/android-* | sort -V | tail -1)
tools=$(ls -d "$sdk"/build-tools/[0-9]* | sort -V | tail -1)
jar="$platform/android.jar"
aapt2="$tools/aapt2"; [[ -x "$aapt2" ]] || aapt2=$(command -v aapt2)
zipalign="$tools/zipalign"; [[ -x "$zipalign" ]] || zipalign=$(command -v zipalign)
apksigner="$tools/apksigner"; [[ -x "$apksigner" ]] || apksigner=$(command -v apksigner)
echo "SDK: $(basename "$platform"), build-tools $(basename "$tools")"

out=dist/android-build
rm -rf "$out"; mkdir -p "$out"/{res,assets,gen/io/github/brasfc/v2,classes,dex}

# Ícone (a partir do ícone do Windows) em todas as densidades.
python3 - "$out/res" <<'PY'
import sys
from pathlib import Path
from PIL import Image
icon = Image.open('windows/brasfc.ico')
icon.size = (256, 256)
icon = icon.convert('RGBA')
for name, size in {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}.items():
    folder = Path(sys.argv[1]) / f'mipmap-{name}'
    folder.mkdir(parents=True, exist_ok=True)
    icon.resize((size, size), Image.LANCZOS).save(folder / 'ic_launcher.png', optimize=True)
PY

cp "$html" "$out/assets/BRASFC-V2.html"
cat > "$out/gen/io/github/brasfc/v2/BuildInfo.java" <<JAVA
package io.github.brasfc.v2;

/** Gerado por tools/android-build.sh. */
final class BuildInfo {
    static final String GAME_VERSION = "$version";
    static final int SHELL = $shell;
    static final String LATEST = "https://github.com/$repo/releases/latest/download/";
    static final String ROOT = "https://github.com/$repo/releases/download/v";
    private BuildInfo() {}
}
JAVA

"$aapt2" compile --dir "$out/res" -o "$out/res.zip"
"$aapt2" link -o "$out/base.apk" -I "$jar" --manifest android/AndroidManifest.xml -A "$out/assets" \
  --min-sdk-version 24 --target-sdk-version 34 --version-code "$code" --version-name "$version" --replace-version \
  "$out/res.zip"

javac -nowarn -Xlint:-options -source 8 -target 8 -encoding UTF-8 -bootclasspath "$jar" -classpath "$jar" -d "$out/classes" \
  android/src/io/github/brasfc/v2/*.java "$out/gen/io/github/brasfc/v2/BuildInfo.java"
classes=$(find "$out/classes" -name '*.class')
if [[ -x "$tools/d8" ]]; then
  "$tools/d8" --release --min-api 24 --lib "$jar" --output "$out/dex" $classes
else
  dalvik-exchange --dex --min-sdk-version=24 --output="$out/dex/classes.dex" "$out/classes"
fi

python3 - "$out/base.apk" "$out/dex/classes.dex" <<'PY'
import sys, zipfile
with zipfile.ZipFile(sys.argv[1], 'a', zipfile.ZIP_DEFLATED) as apk:
    apk.write(sys.argv[2], 'classes.dex')
PY
"$zipalign" -p -f 4 "$out/base.apk" "$out/aligned.apk"

keystore="${ANDROID_KEYSTORE:-}"
if [[ -z "$keystore" ]]; then
  keystore="$out/teste.jks"
  export ANDROID_KEYSTORE_PASS=teste-local ANDROID_KEY_ALIAS=brasfc
  keytool -genkeypair -noprompt -keystore "$keystore" -storepass "$ANDROID_KEYSTORE_PASS" -keypass "$ANDROID_KEYSTORE_PASS" \
    -alias brasfc -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=BRASFC V2 teste" >/dev/null 2>&1
  echo "Aviso: APK assinado com chave de teste (defina ANDROID_KEYSTORE para a chave oficial)."
fi
"$apksigner" sign --ks "$keystore" --ks-pass env:ANDROID_KEYSTORE_PASS --ks-key-alias "${ANDROID_KEY_ALIAS:-brasfc}" \
  --min-sdk-version 24 --out dist/BRASFC-V2.apk "$out/aligned.apk"
"$apksigner" verify --min-sdk-version 24 dist/BRASFC-V2.apk
printf '%s\n' "$shell" > dist/android.txt
echo "dist/BRASFC-V2.apk $(du -h dist/BRASFC-V2.apk | cut -f1) · versão $version · versionCode $code · casca $shell"
