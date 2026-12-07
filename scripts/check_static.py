"""Contrôle rapide du code avant mise en ligne (8 déc. 2026), lancé par .github/workflows/verif.yml.
- noms déclarés deux fois au premier niveau de src/app.js (une collision peut vider une page sans erreur visible) ;
- syntaxe de tous les scripts Python ;
- numéro de version : build.json doit correspondre à APP_BUILD (sinon l'avis « Nouvelle version disponible » ne part pas).
Sortie : code 1 s'il y a un problème, avec la liste en français."""
import collections, glob, json, py_compile, re, subprocess, sys

pb = []
# src/app.js doit être l'assemblage exact des modules de src/parts/ (sinon une modification faite au mauvais endroit serait perdue)
r = subprocess.run([sys.executable, "scripts/build_app.py", "--check"], capture_output=True, text=True)
if r.returncode:
    pb.append(r.stdout.strip())
lines = open("src/app.js", encoding="utf-8").read().split("\n")
seen = collections.defaultdict(list)
for i, l in enumerate(lines, 1):
    m = re.match(r"^  function ([A-Za-z_$][\w$]*)", l)
    if m:
        seen[m.group(1)].append(i)
    m = re.match(r"^  var (.*)", l)
    if m:
        for n in re.findall(r"(?:^|,\s*)([A-Za-z_$][\w$]*)\s*=", m.group(1).split(";")[0]):
            seen[n].append(i)
for n, at in seen.items():
    if len(set(at)) > 1:
        pb.append("src/app.js : « %s » déclaré plusieurs fois (lignes %s)" % (n, ", ".join(map(str, sorted(set(at))))))

for f in glob.glob("scripts/*.py"):
    try:
        py_compile.compile(f, doraise=True)
    except py_compile.PyCompileError as e:
        pb.append("%s : erreur de syntaxe Python : %s" % (f, str(e).splitlines()[-1][:160]))

b = re.search(r'var APP_BUILD = "([^"]+)"', "\n".join(lines))
try:
    bj = json.load(open("build.json", encoding="utf-8")).get("b")
except Exception as e:
    bj = None
    pb.append("build.json illisible : %s" % e)
if b and bj and b.group(1) != bj:
    pb.append("build.json (%s) ne correspond pas à APP_BUILD (%s) : lancer python scripts/bump_build.py" % (bj, b.group(1)))

print("Contrôle du code : %d nom(s) de premier niveau vérifié(s), %d script(s) Python." % (len(seen), len(glob.glob("scripts/*.py"))))
if pb:
    print("PROBLÈMES :")
    for p in pb:
        print(" - " + p)
    sys.exit(1)
print("Aucun problème.")
