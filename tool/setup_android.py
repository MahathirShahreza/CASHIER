"""Siapkan konfigurasi android/ setelah `npx cap add android` (dipakai GitHub Actions & PC)."""
import pathlib, re, shutil, sys

LABEL = sys.argv[1] if len(sys.argv) > 1 else "PRIMA HOUSEWARE"
ROOT = pathlib.Path(__file__).resolve().parent.parent
ANDROID = ROOT / "android"
APP = ANDROID / "app"
KEYSTORE_PASS = "primahouseware2026"

if not APP.exists():
    sys.exit("Folder android/app tidak ditemukan. Jalankan `npx cap add android` terlebih dahulu.")

# 1. AndroidManifest.xml
mf = APP / "src/main/AndroidManifest.xml"
s = mf.read_text(encoding="utf-8")

perms = [
    "INTERNET", "ACCESS_NETWORK_STATE", "CAMERA",
    "POST_NOTIFICATIONS", "SCHEDULE_EXACT_ALARM",
    "RECEIVE_BOOT_COMPLETED", "VIBRATE", "WAKE_LOCK",
]
perm_lines = [
    f'    <uses-permission android:name="android.permission.{p}" />'
    for p in perms if f"android.permission.{p}" not in s
]
if "android.hardware.camera" not in s:
    perm_lines.append('    <uses-feature android:name="android.hardware.camera" android:required="false" />')
    perm_lines.append('    <uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />')

if perm_lines:
    s = s.replace("<application", "\n".join(perm_lines) + "\n\n    <application", 1)

if "android:usesCleartextTraffic" not in s:
    s = s.replace("<application", '<application\n        android:usesCleartextTraffic="true"', 1)

mf.write_text(s, encoding="utf-8")

# 2. strings.xml
strings_xml = APP / "src/main/res/values/strings.xml"
if strings_xml.exists():
    st = strings_xml.read_text(encoding="utf-8")
    st = re.sub(r'<string name="app_name">[^<]*</string>', f'<string name="app_name">{LABEL}</string>', st)
    st = re.sub(r'<string name="title_activity_main">[^<]*</string>', f'<string name="title_activity_main">{LABEL}</string>', st)
    strings_xml.write_text(st, encoding="utf-8")

# 3. Ikon PRIMA HOUSEWARE
icons = ROOT / "tool/icons"
if icons.exists():
    shutil.copytree(icons, APP / "src/main/res", dirs_exist_ok=True)

# 4. Keystore tetap
jks_src = ROOT / "tool/prima.jks"
if not jks_src.exists():
    sys.exit("Keystore tool/prima.jks tidak ditemukan.")
shutil.copy(jks_src, APP / "prima.jks")

# 5. Patch android/app/build.gradle (nama signingConfig = prima agar tidak bentrok dengan buildTypes.release)
gradle_file = APP / "build.gradle"
g = gradle_file.read_text(encoding="utf-8")

if "signingConfigs" not in g:
    signing_block = f"""    signingConfigs {{
        prima {{
            storeFile file('prima.jks')
            storePassword '{KEYSTORE_PASS}'
            keyAlias 'prima'
            keyPassword '{KEYSTORE_PASS}'
            storeType 'pkcs12'
        }}
    }}

    buildTypes {{"""
    g, n = re.subn(r"\s*buildTypes\s*\{", "\n" + signing_block, g, count=1)
    if n == 0:
        sys.exit("Blok buildTypes tidak ditemukan di android/app/build.gradle")

if "signingConfig signingConfigs.prima" not in g:
    g, n = re.subn(
        r"(buildTypes\s*\{\s*release\s*\{)",
        r"\1\n            signingConfig signingConfigs.prima",
        g,
        count=1
    )
    if n == 0:
        sys.exit("Blok buildTypes.release tidak ditemukan di android/app/build.gradle")

if "checkReleaseBuilds" not in g:
    g = re.sub(
        r"android\s*\{",
        "android {\n    lint {\n        checkReleaseBuilds false\n        abortOnError false\n    }",
        g,
        count=1
    )

gradle_file.write_text(g, encoding="utf-8")
print(f"[OK] Android siap dibangun untuk '{LABEL}'.")
