#!/usr/bin/env bash
# Teste do APK num emulador Android (GitHub Actions): instala, abre, confere que o jogo carregou
# pelo sinal "BRASFC pronto" no logcat, gira a tela e grava capturas em dist/android-teste/.
#   bash tools/android-test.sh dist/BRASFC-V2.apk
set -euo pipefail
apk="${1:-dist/BRASFC-V2.apk}"
out=dist/android-teste
mkdir -p "$out"
pkg=io.github.brasfc.v2

adb wait-for-device
adb shell settings put global window_animation_scale 0 || true
adb shell settings put global transition_animation_scale 0 || true
adb shell settings put global animator_duration_scale 0 || true
adb install -r "$apk"
adb logcat -c

wait_ready() {
  local label=$1
  for _ in $(seq 1 90); do
    if adb logcat -d -s BRASFC:I | grep -q "BRASFC pronto"; then
      adb logcat -d -s BRASFC:I | grep "BRASFC pronto" | tail -1
      return 0
    fi
    sleep 2
  done
  echo "::error::O jogo não abriu no APK ($label)."
  adb logcat -d | tail -200
  return 1
}

adb shell am start -W -n "$pkg/.MainActivity"
wait_ready "em pé"
sleep 3
adb exec-out screencap -p > "$out/1-em-pe.png"
adb shell pidof "$pkg" >/dev/null || { echo "::error::O app fechou."; exit 1; }

# Tela deitada: o app acompanha a rotação (fullUser).
adb logcat -c
adb shell settings put system accelerometer_rotation 0
adb shell settings put system user_rotation 1
sleep 6
adb exec-out screencap -p > "$out/2-deitada.png"
adb shell pidof "$pkg" >/dev/null || { echo "::error::O app fechou ao girar a tela."; exit 1; }

# Fecha e abre de novo (o jogo salvo continua; aqui só confere a reabertura).
adb shell am force-stop "$pkg"
adb logcat -c
adb shell am start -W -n "$pkg/.MainActivity"
wait_ready "reabertura"
sleep 2
adb exec-out screencap -p > "$out/3-reaberto.png"

if adb logcat -d | grep -E "FATAL EXCEPTION|AndroidRuntime: Process: $pkg"; then
  echo "::error::Erro fatal no app."
  exit 1
fi
if adb logcat -d -s BRASFC:I | grep -E "ERROR .*Uncaught"; then
  echo "::error::Erro de JavaScript no jogo."
  exit 1
fi
adb logcat -d -s BRASFC:I > "$out/logcat-brasfc.txt" || true
echo "APK ok no emulador."
