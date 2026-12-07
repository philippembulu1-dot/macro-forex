"""Change le numéro de version du site (APP_BUILD dans src/app.js) : à lancer avant chaque envoi qui modifie le site.
Le site (et l'application Windows) affichent alors « Nouvelle version disponible » aux appareils qui ont l'ancienne version.
Format : AAAA-MM-JJTHH:MM:SS (heure UTC) ; les numéros se comparent comme du texte, ce format reste toujours croissant."""
import re, datetime
import glob, subprocess, sys
# 8 déc. 2026 : le numéro est dans un module de src/parts/ ; src/app.js est ensuite réassemblé
p = next(f for f in sorted(glob.glob("src/parts/*.js")) if "var APP_BUILD = " in open(f, encoding="utf-8").read()); s = open(p, encoding="utf-8").read()
m = re.search(r'var APP_BUILD = "([^"]+)"', s)
new = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S")
s = s.replace(m.group(0), 'var APP_BUILD = "%s"' % new, 1)
open(p, "w", encoding="utf-8", newline="").write(s)
open("build.json", "w", encoding="utf-8", newline="\n").write('{"b": "%s"}\n' % new)  # 8 déc. 2026 : lu par le site pour l'avis de nouvelle version
subprocess.run([sys.executable, "scripts/build_app.py"], check=True)
print(m.group(1), "->", new)
