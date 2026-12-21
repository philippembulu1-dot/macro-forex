"""Fabrique le thème clair (21 déc. 2026) : vraies couleurs claires, sans inversion de l'écran.

styles/app.css -> styles/clair.css et src/app.js -> src/app-clair.js : même contenu, seules les couleurs changent
(calcul en OKLCH : la teinte est gardée, la luminosité est adaptée à un fond blanc cassé).
Ne jamais modifier ces deux fichiers à la main : ils sont refaits par python scripts/build_app.py.
Entre /*clair:non*/ et /*clair:oui*/, les couleurs restent telles quelles (drapeaux, photos, réglages propres au thème clair).
"""
import functools, math, re

GRIS = [(0, 1), (.12, .987), (.16, .972), (.2, .952), (.28, .895), (.45, .68), (.62, .485), (.75, .41), (.88, .30), (.96, .2), (1, .16)]
VIFS = [(0, .98), (.2, .955), (.3, .915), (.43, .80), (.55, .66), (.65, .58), (.7, .555), (.8, .575), (.9, .49), (1, .45)]


def interp(t, x):
    for (a, b), (c, d) in zip(t, t[1:]):
        if x <= c:
            return b + (d - b) * (x - a) / (c - a)
    return t[-1][1]


def lin(v):
    return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4


def gam(v):
    return 12.92 * v if v <= .0031308 else 1.055 * v ** (1 / 2.4) - .055


def cbrt(v):
    return math.copysign(abs(v) ** (1 / 3), v)


def to_lab(r, g, b):
    r, g, b = (lin(x / 255) for x in (r, g, b))
    l = cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b)
    m = cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b)
    s = cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b)
    return (.2104542553 * l + .7936177850 * m - .0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + .4505937099 * s,
            .0259040371 * l + .7827717662 * m - .8086757660 * s)


def from_lab(L, a, b):
    l, m, s = (L + .3963377774 * a + .2158037573 * b) ** 3, (L - .1055613458 * a - .0638541728 * b) ** 3, (L - .0894841775 * a - 1.2914855480 * b) ** 3
    return (4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
            -.0041960863 * l - .7034186147 * m + 1.7076147010 * s)


@functools.lru_cache(None)
def clair(r, g, b):
    L, a, bb = to_lab(r, g, b)
    if L < .3 and math.hypot(a, bb) < .012:
        a, bb = .0005, .006   # fonds sombres neutres -> blanc cassé légèrement chaud
    C, h = math.hypot(a, bb), math.atan2(bb, a)
    t = min(1, max(0, (C - .03) / .04))
    L2 = interp(GRIS, L) * (1 - t) + interp(VIFS, L) * t
    C2 = C * (1 if L > .5 else .75)
    while True:   # couleur affichable : on baisse la saturation si besoin
        rgb = from_lab(L2, C2 * math.cos(h), C2 * math.sin(h))
        if C2 < .002 or all(-.0005 <= x <= 1.0005 for x in rgb):
            break
        C2 -= .002
    return tuple(int(round(255 * gam(min(1, max(0, x))))) for x in rgb)


HEX6 = re.compile(r'(#|%23)([0-9a-fA-F]{6})(?![0-9a-zA-Z_-])')
HEX3 = re.compile(r'(#|%23)([0-9a-fA-F]{3})(?![0-9a-zA-Z_-])')
RGBA = re.compile(r'(rgba?\(\s*)(\d{1,3})(\s*,\s*)(\d{1,3})(\s*,\s*)(\d{1,3})')


def couleurs(s, trois=True):
    s = HEX6.sub(lambda m: m.group(1) + "%02x%02x%02x" % clair(*(int(m.group(2)[i:i + 2], 16) for i in (0, 2, 4))), s)
    if trois:
        s = HEX3.sub(lambda m: m.group(1) + "%02x%02x%02x" % clair(*(int(c * 2, 16) for c in m.group(2))), s)
    return RGBA.sub(lambda m: "%s%d%s%d%s%d" % ((m.group(1),) + sum(zip(clair(*(int(m.group(i)) for i in (2, 4, 6))), (m.group(3), m.group(5), None)), ())[:5]), s)


OMBRE = re.compile(r'rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*([\d.]+)\s*\)|#000(?:000)?\b')


def declaration(d):
    """Une déclaration CSS « propriété: valeur ». Les ombres noires restent des ombres, bien plus légères."""
    prop = d.split(":", 1)[0].strip().lower()
    if prop in ("box-shadow", "text-shadow") or (prop.startswith("--") and "px" in d and "rgba(0,0,0" in d.replace(" ", "")) or "drop-shadow" in d:
        bouts, pos = [], 0
        for m in OMBRE.finditer(d):
            bouts += [couleurs(d[pos:m.start()]), "rgba(60,48,20,%.3g)" % (float(m.group(1) or 1) * .22)]
            pos = m.end()
        return "".join(bouts) + couleurs(d[pos:])
    return couleurs(d)


def css(src):
    out, buf, i, n, prof, garde = [], [], 0, len(src), 0, False
    def vider(fin):
        t = "".join(buf); buf.clear()
        out.append(t if garde or fin == "{" or ":" not in t else declaration(t))
    while i < n:
        c = src[i]
        if src.startswith("/*", i):
            j = src.index("*/", i) + 2; com = src[i:j]
            if com in ("/*clair:non*/", "/*clair:oui*/"):
                vider(";"); garde = com == "/*clair:non*/"
            else:
                buf.append(com if not buf else "")
                if len(buf) == 1: out.append(buf.pop())
            i = j; continue
        if c in "\"'":
            j = i + 1
            while src[j] != c: j += 2 if src[j] == "\\" else 1
            buf.append(src[i:j + 1]); i = j + 1; continue
        if c == "(":
            prof += 1
        elif c == ")":
            prof -= 1
        if c in "{};" and prof == 0:
            vider(c); out.append(c)
        else:
            buf.append(c)
        i += 1
    vider(";")
    return "".join(out).replace("color-scheme: dark", "color-scheme: light")


def js(src):
    bouts = re.split(r'(/\*clair:(?:non|oui)\*/)', src)
    garde, out = False, []
    for b in bouts:
        if b.startswith("/*clair:"):
            garde = b == "/*clair:non*/"; out.append(b); continue
        if not garde:
            b = couleurs(b, False)
            b = re.sub(r'(["\':\s])(#[0-9a-fA-F]{3})(?=["\';])', lambda m: m.group(1) + couleurs(m.group(2)), b)
            b = b.replace('colorTheme: "dark"', 'colorTheme: "light"').replace('theme: "dark"', 'theme: "light"')
        out.append(b)
    return "".join(out)


if __name__ == "__main__":
    for n in ("#060607 #0d0d0f #131316 #26231e #2a2108 #8d877a #ddd7c9 #f6f1e6 #f2b01e #f2d27a #3ddc97 #3fbf86 #ff5c4f #e5586c #5aa9e6 #4da3ff #2ec4d6 #1f5a41").split():
        print(n, couleurs(n))
