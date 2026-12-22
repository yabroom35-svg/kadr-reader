set -eu
mkdir -p runtime
unzip -qo "$1" -d runtime
mv runtime/electron.exe runtime/Kadr.exe
mkdir -p runtime/resources/app
cp -r ../web *.js package.json runtime/resources/app/
python3 - <<'PY'
from pathlib import Path
with open('remove.nsh','w') as f:
 for item in sorted(Path('runtime').rglob('*'),reverse=True):
  print('RMDir' if item.is_dir() else 'Delete','"$INSTDIR\\'+str(item.relative_to('runtime')).replace('/','\\')+'"',file=f)
PY
makensis -V2 setup.nsi
