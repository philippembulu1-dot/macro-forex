"""Assemble src/app.js à partir des modules de src/parts/ (étape 3 du plan, 8 déc. 2026).

On modifie les modules dans src/parts/ ; src/app.js est fabriqué en les mettant bout à bout, dans l'ordre des numéros.
Le navigateur reçoit toujours un seul fichier (même vitesse, mêmes liens entre les parties qu'avant le découpage).

  python scripts/build_app.py           assemble src/app.js
  python scripts/build_app.py --check   vérifie seulement que src/app.js correspond aux modules (code 1 sinon)
"""
import glob, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import theme_clair   # 21 déc. 2026 : thème clair fabriqué à partir du thème sombre

PARTS = sorted(glob.glob(os.path.join("src", "parts", "*.js")))


def assemble():
    if not PARTS:
        sys.exit("Aucun module dans src/parts/")
    return b"".join(open(p, "rb").read() for p in PARTS)


def clairs(prog):
    """Les deux fichiers du thème clair : (chemin, contenu)."""
    lf = lambda b: b.replace(b"\r\n", b"\n").decode("utf-8")
    return [("styles/clair.css", theme_clair.css(lf(open("styles/app.css", "rb").read())).encode("utf-8")),
            ("src/app-clair.js", theme_clair.js(lf(prog)).encode("utf-8"))]


if __name__ == "__main__":
    out = assemble()
    cur = open("src/app.js", "rb").read() if os.path.exists("src/app.js") else b""
    if "--check" in sys.argv:
        if cur.replace(b"\r\n", b"\n") != out.replace(b"\r\n", b"\n"):
            print("src/app.js ne correspond pas aux modules de src/parts/ : modifier les modules puis lancer python scripts/build_app.py")
            sys.exit(1)
        for p, b in clairs(out):
            if not os.path.exists(p) or open(p, "rb").read().replace(b"\r\n", b"\n") != b:
                print("%s n'est pas à jour (thème clair) : lancer python scripts/build_app.py" % p)
                sys.exit(1)
        print("src/app.js correspond aux %d modules." % len(PARTS))
    else:
        if cur != out:
            open("src/app.js", "wb").write(out)
        for p, b in clairs(out):
            if not os.path.exists(p) or open(p, "rb").read() != b:
                open(p, "wb").write(b)
        print("src/app.js assemblé à partir de %d modules (%d lignes)." % (len(PARTS), out.count(b"\n")))
