#!/bin/bash
# Costruisce lettore.apk. Su Ubuntu servono: aapt apksigner zipalign dalvik-exchange libandroid-23-java e un JDK.
# Uso: CHIAVE=percorso/chiave.jks PAROLA=file-con-la-parola VERSIONE=1 ./costruisci.sh
set -euo pipefail
cd "$(dirname "$0")"
J=/usr/lib/android-sdk/platforms/android-23/android.jar; V=${VERSIONE:-1}; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
node ../crea-versione-unica.mjs
javac -nowarn -source 8 -target 8 -encoding UTF-8 -bootclasspath $J -d $T/c src/it/lettore/app/Lettore.java
dalvik-exchange --dex --min-sdk-version=26 --output=$T/classes.dex $T/c
aapt package -f -M AndroidManifest.xml -S res -A assets -I $J --min-sdk-version 26 --target-sdk-version 34 --version-code $V --version-name 1.$V -F $T/a.apk
(cd $T && aapt add a.apk classes.dex >/dev/null)
zipalign -f 4 $T/a.apk $T/b.apk
apksigner sign --ks "$CHIAVE" --ks-pass "file:$PAROLA" --min-sdk-version 26 --out lettore.apk $T/b.apk
rm -f lettore.apk.idsig; apksigner verify --min-sdk-version 26 lettore.apk && ls -l lettore.apk
