"""Change le numéro de version du site (APP_BUILD dans src/app.js) : à lancer avant chaque envoi qui modifie le site.
Le site (et l'application Windows) affichent alors « Nouvelle version disponible » aux appareils qui ont l'ancienne version.
Format : AAAA-MM-JJTHH:MM:SS (heure UTC) ; les numéros se comparent comme du texte, ce format reste toujours croissant."""
import re, datetime
p = "src/app.js"; s = open(p, encoding="utf-8").read()
m = re.search(r'var APP_BUILD = "([^"]+)"', s)
new = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S")
s = s.replace(m.group(0), 'var APP_BUILD = "%s"' % new, 1)
open(p, "w", encoding="utf-8", newline="").write(s)
open("build.json", "w", encoding="utf-8", newline="\n").write('{"b": "%s"}\n' % new)  # 8 déc. 2026 : lu par le site pour l'avis de nouvelle version
print(m.group(1), "->", new)
