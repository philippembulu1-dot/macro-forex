"""Sonde réseau : teste de vraies adresses depuis les serveurs GitHub et écrit un rapport lisible.

Règle du projet : ne jamais déclarer qu'une source marche sans l'avoir appelée pour de vrai.
La session de développement ne peut pas joindre Internet ; ce script, lancé par le workflow
« Sonde réseau » (.github/workflows/sonde.yml), fait les appels et publie le rapport dans la branche
`sonde-rapport`.

Adresses testées : liste SONDES ci-dessous, ou variable d'environnement SONDE_URLS (une par ligne).
Pour chaque adresse : code HTTP, durée, en-tête CORS (Access-Control-Allow-Origin), taille, début du contenu.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

PAGE_N = 0
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"

SONDES = [
    # Traduction
    ("gtx (1 titre)", "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=fr&dt=t&q=Gold%20rises%20as%20the%20dollar%20slips"),
    ("gtx (lot de 3)", "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=fr&dt=t&q=Gold%20rises%0AFed%20holds%20rates%0AOil%20falls%20on%20supply"),
    ("gtx clients5", "https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=en&tl=fr&q=Gold%20rises%20as%20the%20dollar%20slips"),
    ("MyMemory", "https://api.mymemory.translated.net/get?langpair=en%7Cfr&q=Gold%20rises%20as%20the%20dollar%20slips"),
    ("Lingva (lingva.ml)", "https://lingva.ml/api/v1/en/fr/Gold%20rises%20as%20the%20dollar%20slips"),
    # Flux d'actualités lus par le site
    ("FinancialJuice RSS", "https://www.financialjuice.com/feed.ashx?xy=rss"),
    ("CNBC Monde RSS", "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100727362"),
    ("CNBC Finance RSS", "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664"),
    ("MarketWatch RSS", "https://feeds.content.dowjones.io/public/rss/mw_bulletins"),
    ("investingLive RSS", "https://investinglive.com/feed/news"),
    ("rss2json investingLive", "https://api.rss2json.com/v1/api.json?rss_url=https%3A%2F%2Finvestinglive.com%2Ffeed%2Fnews"),
]


def sonde(nom, url):
    t0 = time.time()
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Origin": "https://philippembulu1-dot.github.io", "Accept": "*/*"})
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            body = r.read(600000)
            global PAGE_N
            PAGE_N += 1
            os.makedirs("sonde-out/pages", exist_ok=True)  # 7 déc. 2026 : page gardée pour étudier sa structure
            with open("sonde-out/pages/%02d.txt" % PAGE_N, "wb") as f_:
                f_.write(body)
            return {"nom": nom, "url": url, "code": r.status, "page": "pages/%02d.txt" % PAGE_N, "ms": int((time.time() - t0) * 1000),
                    "cors": r.headers.get("Access-Control-Allow-Origin"), "type": r.headers.get("Content-Type"),
                    "octets": len(body), "debut": body[:300].decode("utf-8", "replace")}
    except urllib.error.HTTPError as e:
        return {"nom": nom, "url": url, "code": e.code, "ms": int((time.time() - t0) * 1000),
                "cors": e.headers.get("Access-Control-Allow-Origin") if e.headers else None,
                "debut": (e.read(300) or b"").decode("utf-8", "replace")}
    except Exception as e:  # délai, DNS, TLS…
        return {"nom": nom, "url": url, "code": None, "ms": int((time.time() - t0) * 1000), "erreur": repr(e)[:200]}


def main():
    extra = [l.strip() for l in os.environ.get("SONDE_URLS", "").splitlines() if l.strip()]
    fichier = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sonde-urls.txt")
    if not extra and os.path.exists(fichier):  # 3 déc. 2026 : liste versionnée « nom | adresse », lancée par un simple envoi sur main
        for l in open(fichier, encoding="utf-8"):
            if "|" in l and not l.lstrip().startswith("#"):
                n_, u_ = l.split("|", 1)
                extra.append((n_.strip(), u_.strip()))
        liste = extra or SONDES
    else:
        liste = [(u, u) for u in extra] if extra else SONDES
    res = []
    for nom, url in liste:
        r = sonde(nom, url)
        res.append(r)
        print("%-26s %s %5d ms  CORS=%s  %s" % (nom[:26], r.get("code"), r.get("ms", 0), r.get("cors"), (r.get("debut") or r.get("erreur") or "")[:90].replace("\n", " ")))
        time.sleep(1)
    os.makedirs("sonde-out", exist_ok=True)
    with open("sonde-out/sonde.json", "w", encoding="utf-8") as f:
        json.dump({"date": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "resultats": res}, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    sys.exit(main())
