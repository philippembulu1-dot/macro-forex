"""Change le numéro de version du site (APP_BUILD dans src/app.js) : à lancer avant chaque envoi qui modifie le site.
Le site affiche alors « Nouvelle version disponible » aux appareils qui ont l'ancienne version."""
import re, datetime
p = "src/app.js"; s = open(p, encoding="utf-8").read()
m = re.search(r'var APP_BUILD = "([^"]+)"', s)
day = datetime.date.today().isoformat()
old = m.group(1)
n = int(old.split(".")[1]) + 1 if old.startswith(day + ".") else 1
new = "%s.%d" % (day, n)
s = s.replace(m.group(0), 'var APP_BUILD = "%s"' % new, 1)
open(p, "w", encoding="utf-8", newline="").write(s)
print(old, "->", new)
