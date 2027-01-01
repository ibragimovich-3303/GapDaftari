#!/usr/bin/env bash
# GitHub Actions ichida ishlaydi: APK yig'adi, "Releases" ga qo'yadi, natijani "natija" tarmog'iga yozadi
set -Eeuo pipefail
cd "$(dirname "$0")"; L=$PWD; SAYT=$(cd ..; pwd); N=$(mktemp -d); LOG=$N/jurnal.txt
exec > >(tee "$LOG") 2>&1
SDK=${ANDROID_HOME:-/usr/local/lib/android/sdk}; export ANDROID_HOME=$SDK ANDROID_SDK_ROOT=$SDK
[ -n "${JAVA_HOME_17_X64:-}" ] && export JAVA_HOME=$JAVA_HOME_17_X64 PATH=$JAVA_HOME_17_X64/bin:$PATH
export PATH=$SDK/cmdline-tools/latest/bin:$SDK/platform-tools:$SDK/emulator:$PATH

natija(){ sleep 1; local d; d=$(mktemp -d); cp -r "$N"/. "$d"; tail -n 500 "$LOG" > "$d/jurnal.txt"; echo "$1 ${GITHUB_SHA:-}" > "$d/holat.txt"
  (cd "$d"; git init -q -b natija; git add -A; git -c user.name=yigish -c user.email=yigish@users.noreply.github.com commit -qm "$1"
   git push -qf "https://x-access-token:$GH_TOKEN@github.com/$GITHUB_REPOSITORY" natija) || echo "natija yozilmadi"; }
trap 'echo "XATO: $LINENO-qator"; natija "XATO $LINENO-qator"' ERR

echo "== Sahifa, Firebase va shrift ilova ichiga"
W=app/src/main/assets/www; rm -rf $W; mkdir -p $W/fb
cp "$SAYT"/{index.html,style.css,app.js,store.js,icon-192.png} $W/
V=https://www.gstatic.com/firebasejs/11.6.1
for f in app auth firestore; do
  curl -fsSL --retry 3 -o "$W/fb/firebase-$f.js" "$V/firebase-$f.js"
  [ "$(stat -c %s "$W/fb/firebase-$f.js")" -gt 10000 ]
done
sed -i "s#$V/#./#g" $W/fb/*.js; sed -i "s#$V/#./fb/#g" $W/store.js
sed -i '/rel="manifest"/d;/apple-touch-icon/d;/fonts.googleapis.com\/css2/d' $W/index.html
sed -i -E 's#script-src [^;]*;#script-src '"'self'"';#; s# https://fonts.googleapis.com##; s#font-src [^;]*;#font-src '"'self'"';#' $W/index.html
t=$(mktemp -d); (cd "$t"; npm pack --silent @fontsource-variable/onest >/dev/null; tar xzf ./*.tgz)
cp "$t"/package/files/onest-latin-wght-normal.woff2 $W/shrift.woff2
echo '@font-face{font-family:Onest;src:url(shrift.woff2) format("woff2");font-weight:100 900;font-display:block}' >> $W/style.css
if grep -n "gstatic.com/firebasejs\|fonts.g" $W/index.html $W/store.js; then echo "tashqi havola qoldi"; false; fi
grep -o 'Content-Security-Policy[^>]*' $W/index.html

echo "== Gradle"
curl -fsSL --retry 3 -o /tmp/g.zip https://services.gradle.org/distributions/gradle-8.14.3-bin.zip
echo "$(curl -fsSL --retry 3 https://services.gradle.org/distributions/gradle-8.14.3-bin.zip.sha256)  /tmp/g.zip" | sha256sum -c -
unzip -q -o /tmp/g.zip -d /tmp/gradle; G=/tmp/gradle/gradle-8.14.3/bin/gradle
(yes || true) | sdkmanager "platforms;android-36" "build-tools;35.0.0" > /dev/null || true

echo "== APK"
$G --no-daemon --console=plain :app:assembleSinov
cp "$(ls app/build/outputs/apk/sinov/*.apk | head -1)" /tmp/GapDaftari.apk
"$SDK"/build-tools/35.0.0/aapt2 dump badging /tmp/GapDaftari.apk | grep -E "^package|sdkVersion|targetSdk|application-label:|uses-permission" | tee "$N/apk.txt"
"$SDK"/build-tools/35.0.0/apksigner verify --print-certs /tmp/GapDaftari.apk | tee -a "$N/apk.txt"
ls -l /tmp/GapDaftari.apk | tee -a "$N/apk.txt"

echo "== Sun'iy telefonda tekshirish"
trap - ERR; set +e
$G --no-daemon --console=plain :app:assembleTekshir && timeout 20m bash "$L/tekshir.sh" "$(ls "$L"/app/build/outputs/apk/tekshir/*.apk | head -1)" "$N"
echo "tekshirish kodi: $?"
set -e; trap 'echo "XATO: $LINENO-qator"; natija "XATO $LINENO-qator"' ERR

echo "== Havola"
R=(--repo "$GITHUB_REPOSITORY")
gh release upload sinov /tmp/GapDaftari.apk --clobber "${R[@]}" 2>/dev/null || gh release create sinov /tmp/GapDaftari.apk --title "Gap daftari: sinov ilovasi" --notes "Telefonda GapDaftari.apk ni bosib yuklab oling va o'rnating." "${R[@]}"
echo "APK tayyor: https://github.com/$GITHUB_REPOSITORY/releases/download/sinov/GapDaftari.apk" | tee -a "$GITHUB_STEP_SUMMARY"
natija "APK tayyor"
