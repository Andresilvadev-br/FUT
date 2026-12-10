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
    local found
    found=$(adb logcat -d -s BRASFC:I 2>/dev/null | grep "BRASFC pronto" | tail -1 || true)
    if [[ -n "$found" ]]; then
      echo "$found"
      ready_line=$found
      return 0
    fi
    sleep 2
  done
  # O log do job não é lido de fora: o resumo vai numa anotação (linhas separadas por %0A).
  local webview
  webview=$(adb shell dumpsys package com.google.android.webview 2>/dev/null | grep -m1 versionName | tr -d ' \r' || true)
  local log
  log=$(adb logcat -d | grep -E "BRASFC|chromium|AndroidRuntime|FATAL|WebView|cr_" | tail -40 | tr -d '\r' | sed 's/%/%25/g' | tr '\n' '\001' | sed 's/\x01/%0A/g' || true)
  echo "::error::O jogo não abriu no APK ($label). WebView $webview%0A$log"
  return 1
}

ready_line=""
echo "WebView: $(adb shell dumpsys package com.google.android.webview | grep -m1 versionName || true)"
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

full=$(adb logcat -d 2>/dev/null || true)
if grep -E "FATAL EXCEPTION|AndroidRuntime: Process: $pkg" <<< "$full"; then
  echo "::error::Erro fatal no app."
  exit 1
fi
errors=$(grep -E "BRASFC.*ERROR" <<< "$full" | tail -15 | tr -d '\r' | sed 's/%/%25/g' | tr '\n' '\001' | sed 's/\x01/%0A/g' || true)
if grep -qE "BRASFC.*ERROR .*Uncaught" <<< "$full"; then
  echo "::error::Erro de JavaScript no jogo (${ready_line:-}):%0A$errors"
  exit 1
fi
[[ -n "$errors" ]] && echo "::warning::Avisos do jogo:%0A$errors"
adb logcat -d -s BRASFC:I > "$out/logcat-brasfc.txt" || true
echo "::notice::APK ok no emulador. $(adb shell dumpsys package com.google.android.webview | grep -m1 versionName | tr -d '\r' | xargs) · ${ready_line:-}"
