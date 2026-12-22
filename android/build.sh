set -eu
mkdir -p build/classes build/dex
"$BT/aapt" package -f -M AndroidManifest.xml -I "$ANDROID_JAR" -A ../web -F build/raw.apk
java -jar "$ECJ" -nowarn -proc:none -source 1.8 -target 1.8 -classpath "$ANDROID_JAR" -d build/classes Reader.java
"$BT/d8" --min-api 26 --lib "$ANDROID_JAR" --output build/dex build/classes/app/kadr/reader/*.class
zip -jq build/raw.apk build/dex/classes.dex
"$BT/zipalign" -f 4 build/raw.apk build/aligned.apk
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KADR_PASS --out Kadr.apk build/aligned.apk
"$BT/apksigner" verify --verbose Kadr.apk
