#!/usr/bin/env bash
# Sun'iy Android 16 telefon: ilova o'rnatiladi, ochiladi, havola/eslatma sinaladi, ekran rasmlari olinadi
set -x
A=$1; N=$2; cd "$(dirname "$0")"
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm4all.rules
sudo udevadm control --reload-rules; sudo udevadm trigger --name-match=kvm; sleep 2; ls -l /dev/kvm
export ANDROID_AVD_HOME=$HOME/.android/avd; mkdir -p "$ANDROID_AVD_HOME" # avdmanager va emulator bir joyga qarasin
IMG="system-images;android-36;google_apis;x86_64"
(yes || true) | sdkmanager "emulator" "platform-tools" "$IMG" > /dev/null
echo no | avdmanager create avd -f -n t -k "$IMG" -d pixel_6
emulator -avd t -no-window -gpu swiftshader_indirect -no-snapshot -noaudio -no-boot-anim -memory 3072 > "$N/emulator.txt" 2>&1 & E=$!
set +x; sleep 5; kill -0 $E || { echo "emulator ochilmadi"; tail -n 20 "$N/emulator.txt"; exit 1; }
timeout 180 adb wait-for-device || { echo "emulator ulanmadi"; exit 1; }
for i in $(seq 120); do [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; sleep 3; done
[ "$(adb shell getprop sys.boot_completed | tr -d "\r")" = 1 ] || { echo "telefon yonmadi"; exit 1; }
set -x; adb root; sleep 3; adb wait-for-device
adb shell settings put global window_animation_scale 0; adb shell settings put global hide_error_dialogs 1; adb shell input keyevent 82
adb install -r "$A" || exit 1
pip install -q websocket-client --break-system-packages || pip install -q websocket-client
adb logcat -c
timeout 600 python3 tekshir.py "$N" 2>&1 | tee "$N/tekshir.txt"
adb logcat -d | grep -E "AndroidRuntime|FATAL|gapdaftari|chromium" | tail -n 120 > "$N/logcat.txt"
adb emu kill
