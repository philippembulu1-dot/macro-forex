"""Traduction à l'avance des titres anglais du site (actualités, calendrier, marchés de prédiction, analyses…).

Pourquoi : la traduction faite dans le navigateur dépend de services gratuits non officiels (Google « gtx »,
MyMemory) qui limitent les demandes (HTTP 429, vérifié par la sonde réseau le 28 nov. 2026). Ici, l'analyste IA
(Gemini, offre gratuite, clé GEMINI_API_KEY dans les secrets GitHub) traduit par lots les titres nouveaux.
Résultat : data/tr.json = dictionnaire {texte anglais: texte français}, lu par le site avant toute traduction
dans le navigateur. Une panne ici ne casse rien : le site retombe sur la traduction du navigateur.

Sources des textes :
  - data/macro.json : titres repérés par leur chemin (PATHS) ;
  - flux d'actualités lus directement par le navigateur (FEEDS), relus ici côté serveur.

Budget : MAX_PER_RUN appels par passage, MAX_PER_DAY par jour (compteur dans data/tr.json), 100 textes par appel.
Les traductions des textes qui ne sont plus vus depuis KEEP_DAYS jours sont supprimées (fichier léger).
"""
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data", "macro.json")
OUT = os.path.join(ROOT, "data", "tr.json")
CFG = os.path.join(ROOT, "ai", "config.json")
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"

BATCH, MAX_PER_RUN, MAX_PER_DAY, KEEP_DAYS, MAX_ENTRIES = 100, 4, 60, 4, 3000

# Chemins (dans macro.json) des textes affichés sur le site. Les longs résumés (.x) ne sont pas traduits ici.
PATHS = ["flash.t", "flash.alt.t", "flash.alts.t", "calendar.events.t", "news.t", "analyses.t", "videos.t",
         "consensus_auto.t", "markets.kalshi.t", "markets.polymarket.ev", "markets.polymarket.q", "geo.pm.ev", "geo.pm.q",
         "guide.pm.m", "guide.pm.ev", "guide.speeches.t", "geo.sanc.it.t"]
FEEDS = ["https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100727362",
         "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664",
         "https://feeds.content.dowjones.io/public/rss/mw_bulletins",
         "https://www.financialjuice.com/feed.ashx?xy=rss",
         "https://investinglive.com/feed/news"]

# Même idée que trWanted() dans index.html : phrase anglaise, pas déjà française
EN = re.compile(r"\b(the|and|of|to|in|for|on|with|is|are|at|by|from|after|over|as|its|says|said|vs|will|than|amid|ahead|could|may|into|about|this|that|has|have|was|were|be)\b", re.I)
EN2 = re.compile(r"\b(rates?|prices?|growth|sales|jobs|stocks?|markets?|bank|inflation|unemployment|index|balance|confidence|production|orders|spending|earnings|retail|housing|trade|employment|manufacturing|services|consumer|claims|auction|speech|minutes|meeting|hike|cut|fed|gold|oil|dollar|yields?)\b", re.I)
FR = re.compile(r"\b(le|la|les|des|du|une|est|sur|pour|avec|dans|aux|et|qui|que|par|pas|plus)\b", re.I)


SENT = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9“\"])")


def norm(s):
    return re.sub(r"\s+", " ", html.unescape(s or "")).strip()


def wanted(s):
    if not (10 <= len(s) <= 400) or s.startswith("http") or not re.search(r"[a-z]{3}", s, re.I):
        return False
    if FR.search(s) or re.search(r"[éèàùçêâîôû]", s, re.I):
        return False
    return bool(EN.search(s) or len(EN2.findall(s)) >= 1 and len(s.split()) >= 2)


def pick(obj, path):
    """Toutes les chaînes au chemin « a.b.c » (les listes sont parcourues)."""
    cur = [obj]
    for k in path.split("."):
        nxt = []
        for o in cur:
            if isinstance(o, list):
                o = [x.get(k) for x in o if isinstance(x, dict)]
                nxt.extend(o)
            elif isinstance(o, dict) and k in o:
                nxt.append(o[k])
        cur = []
        for o in nxt:
            cur.extend(o if isinstance(o, list) else [o])
    return [c for c in cur if isinstance(c, str)]


def feed_titles(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=20) as r:
        x = r.read().decode("utf-8", "replace")
    out = []
    for m in re.finditer(r"<item\b.*?</item>", x, re.S | re.I):
        t = re.search(r"<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?</title>", m.group(0), re.S | re.I)
        if t:
            out.append(norm(t.group(1)))
    return out[:60]


def missing(texts, st):
    """Textes sans traduction. « same » : textes que l'IA rend tels quels (noms propres…) ; avant le 21 déc. 2026, ils étaient
    redemandés à chaque passage et usaient le quota du jour pour rien."""
    tr, same = st.get("tr") or {}, st.get("same") or {}
    return [t for t in texts if t not in tr and t not in same]


def collect(feeds=True):
    texts = []
    try:
        with open(DATA, encoding="utf-8") as f:
            d = json.load(f)
        for p in PATHS:
            texts += pick(d, p)
        # 29 nov. 2026 : analyses Econoday (« Highlights », « Consensus Outlook »), découpées en phrases ; le site les
        # recolle phrase par phrase (même découpage : après . ! ? suivi d'une majuscule ou d'un chiffre).
        for ev in ((d.get("econoday") or {}).get("ev") or {}).values():
            for k in ("hl", "out"):
                texts += [x for x in SENT.split(norm(ev.get(k) or "")) if x]
    except Exception as e:
        print("macro.json illisible :", e)
    for u in FEEDS if feeds else []:
        try:
            texts += feed_titles(u)
        except Exception as e:
            print("flux injoignable :", u[:60], repr(e)[:80])
    seen, out = set(), []
    for t in texts:
        t = norm(t)
        for v in (t, re.sub(r"^[A-Za-z ]{3,20}:\s+", "", t)):   # « FinancialJuice: … » : aussi sans le préfixe
            if v not in seen and wanted(v):
                seen.add(v)
                out.append(v)
    return out


SYSTEM = ("Tu es traducteur financier professionnel. Traduis de l'anglais vers le français chaque texte de la liste, "
          "dans le registre d'une dépêche financière française (Les Échos, Reuters France). Garde tels quels les noms propres, "
          "sigles (CPI, PMI, ISM, NFP, FOMC, BCE→ECB devient BCE, Fed reste Fed), tickers, chiffres, unités et signes. "
          "Ne résume pas, n'ajoute rien. Réponds UNIQUEMENT par un tableau JSON de chaînes, même nombre et même ordre que l'entrée.")


def gemini(texts, key, models):
    body = {"systemInstruction": {"parts": [{"text": SYSTEM}]},
            "contents": [{"role": "user", "parts": [{"text": json.dumps(texts, ensure_ascii=False)}]}],
            "generationConfig": {"temperature": 0.1, "responseMimeType": "application/json", "maxOutputTokens": 16384}}
    last = None
    for m in models:
        req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % m,
                                     data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": key}, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                j = json.loads(r.read().decode("utf-8"))
            txt = "".join(p.get("text", "") for p in j["candidates"][0]["content"]["parts"])
            arr = json.loads(txt)
            if isinstance(arr, list) and len(arr) == len(texts) and all(isinstance(a, str) for a in arr):
                return arr, m
            last = "réponse de longueur %s au lieu de %d" % (len(arr) if isinstance(arr, list) else "?", len(texts))
        except urllib.error.HTTPError as e:
            last = "HTTP %d" % e.code
            if e.code == 429:
                raise RuntimeError("quota Gemini atteint (429)")
        except Exception as e:
            last = repr(e)[:120]
        print("modèle", m, ":", last)
    raise RuntimeError(last or "aucun modèle disponible")


def main():
    now = datetime.now(timezone.utc)
    today = now.strftime("%Y-%m-%d")
    try:
        with open(OUT, encoding="utf-8") as f:
            st = json.load(f)
    except Exception:
        st = {}
    tr, seen = st.get("tr", {}), st.get("seen", {})
    day = st.get("day") if st.get("day") == today else today
    calls = st.get("calls", 0) if st.get("day") == today else 0

    texts = collect()
    for t in texts:
        seen[t] = today
    same = st.get("same") or {}
    todo = missing(texts, st)
    print("%d textes repérés, %d déjà traduits, %d à traduire" % (len(texts), len(texts) - len(todo), len(todo)))

    key = os.environ.get("GEMINI_API_KEY", "").strip()
    err = None
    if not key:
        err = "clé GEMINI_API_KEY absente : traduction laissée au navigateur"
    else:
        try:
            with open(CFG, encoding="utf-8") as f:
                models = json.load(f)["providers"]["gemini"]["fast"]
        except Exception:
            models = ["gemini-flash-latest"]
        runs = 0
        while todo and runs < MAX_PER_RUN and calls < MAX_PER_DAY:
            lot, todo = todo[:BATCH], todo[BATCH:]
            try:
                fr, model = gemini(lot, key, models)
            except Exception as e:
                err = str(e)
                print("arrêt :", err)
                break
            calls += 1
            runs += 1
            for a, b in zip(lot, fr):
                b = norm(b)
                if b and b != a:
                    tr[a] = b
                else:
                    same[a] = today
            st["model"] = model
            time.sleep(4)
        if todo and calls >= MAX_PER_DAY:
            err = "plafond journalier atteint (%d appels) : le reste est traduit par le navigateur" % MAX_PER_DAY

    # Ménage : on garde ce qui a été vu récemment, au plus MAX_ENTRIES
    lim = (now.timestamp() - KEEP_DAYS * 86400)
    keep = {k: v for k, v in tr.items() if k in seen and datetime.strptime(seen[k], "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp() >= lim}
    if len(keep) > MAX_ENTRIES:
        # 21 déc. 2026 : les titres encore affichés d'abord ; sinon ils étaient retirés, puis retraduits à chaque passage
        cur = set(texts)
        keep = dict(sorted(keep.items(), key=lambda kv: (kv[0] in cur, seen[kv[0]]), reverse=True)[:MAX_ENTRIES])
    seen = {k: seen[k] for k in keep}
    out = {"generated": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "day": day, "calls": calls, "model": st.get("model"),
           "count": len(keep), "pending": len([t for t in texts if t not in keep and t not in same]), "error": err, "tr": keep, "seen": seen,
           "same": {k: v for k, v in same.items() if k in set(texts) or v == today}}
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print("tr.json : %d traductions, %d en attente%s" % (len(keep), out["pending"], (" — " + err) if err else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
