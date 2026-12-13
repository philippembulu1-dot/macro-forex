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
# 13 déc. 2026 : numéro de version dans les adresses du programme et du style (index.html). Juste après un envoi, le serveur
# de GitHub garde l'ancien fichier en mémoire jusqu'à 10 min ; une adresse nouvelle l'oblige à servir le fichier à jour.
h = open("index.html", encoding="utf-8").read()
h2 = re.sub(r'href="styles/app\.css(\?b=[^"]*)?"', 'href="styles/app.css?b=%s"' % new, h, count=1)
h2 = re.sub(r'src="src/app\.js(\?b=[^"]*)?"', 'src="src/app.js?b=%s"' % new, h2, count=1)
assert h2.count("?b=" + new) == 2, "index.html : adresses du programme ou du style introuvables"
open("index.html", "w", encoding="utf-8", newline="").write(h2)
import time
for essai in range(3):   # 13 déc. 2026 : src/app.js peut être bloqué un instant sous Windows (serveur local, antivirus) : on réessaie
    if subprocess.run([sys.executable, "scripts/build_app.py"]).returncode == 0 and ('var APP_BUILD = "%s"' % new) in open("src/app.js", encoding="utf-8").read():
        break
    time.sleep(3)
else:
    sys.exit("ÉCHEC : src/app.js n'a pas pu être réassemblé avec le numéro %s. Ne rien envoyer ; relancer python scripts/bump_build.py." % new)
print(m.group(1), "->", new)
