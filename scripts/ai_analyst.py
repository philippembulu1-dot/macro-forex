#!/usr/bin/env python3
"""Analyste IA du terminal : lit les données déjà produites par le robot (data/macro.json, data/reactions.json)
et écrit data/ai-analyst.json (débriefing du matin, récaps de séance, résumés de publications, scénarios).

Règles :
- aucune clé dans le code : la clé est lue dans une variable d'environnement (secret GitHub) ;
- bibliothèque standard Python uniquement (pas de SDK) ; le fournisseur et les modèles sont dans ai/config.json ;
- rien n'est ré-analysé : data/ai-state.json mémorise ce qui est déjà traité et le nombre d'appels du jour ;
- si la clé manque, si le quota est atteint ou si l'API tombe, le dernier résultat reste en place (jamais d'erreur côté site) ;
- les chiffres cités par l'IA sont contrôlés contre le contexte fourni (sinon : « à vérifier »).

Variables d'environnement :
  GEMINI_API_KEY / ANTHROPIC_API_KEY  clé du fournisseur choisi dans ai/config.json
  AI_MOCK=1      réponses factices (test sans réseau ni clé)
  AI_DRY=1       affiche la taille du contexte et les tâches prévues, sans appeler l'IA
  AI_NOW=...     date UTC forcée (AAAA-MM-JJTHH:MM) pour les tests
  AI_FORCE=...   tâches forcées : debrief,asia,europe,us,releases,scenarios,veille,veille_maj (ignore l'état « déjà fait »)
  AI_NARR=...    chemin de la mémoire du narratif et de la veille (défaut data/ai-narrative.json)
  AI_CONFIG, AI_MACRO, AI_REACT, AI_OUT, AI_STATE   chemins alternatifs (tests)"""
import hashlib, json, os, re, sys, time, urllib.error, urllib.request
from datetime import datetime, timedelta, timezone

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
CFG_PATH = os.environ.get("AI_CONFIG", os.path.join(ROOT, "ai", "config.json"))
MACRO_PATH = os.environ.get("AI_MACRO", os.path.join(ROOT, "data", "macro.json"))
REACT_PATH = os.environ.get("AI_REACT", os.path.join(ROOT, "data", "reactions.json"))
OUT_PATH = os.environ.get("AI_OUT", os.path.join(ROOT, "data", "ai-analyst.json"))
STATE_PATH = os.environ.get("AI_STATE", os.path.join(ROOT, "data", "ai-state.json"))
CTX_PATH = os.environ.get("AI_CTX", os.path.join(ROOT, "data", "ai-context.json"))
MOCK = os.environ.get("AI_MOCK") == "1"
DRY = os.environ.get("AI_DRY") == "1"
CHECK = os.environ.get("AI_CHECK") == "1"   # 21 déc. 2026 : le robot 1 demande seulement s'il y a du travail (aucun appel à l'IA, rien d'autre écrit que le contexte de l'agent)
FORCE = set(x for x in os.environ.get("AI_FORCE", "").split(",") if x)
DISCLAIMER = "Analyse indicative générée par IA, pas un conseil financier."


def now_utc():
    v = os.environ.get("AI_NOW")
    if v:
        return datetime.strptime(v, "%Y-%m-%dT%H:%M").replace(tzinfo=timezone.utc)
    return datetime.now(timezone.utc)


NOW = now_utc()
TODAY = NOW.strftime("%Y-%m-%d")


def iso(dt):
    return dt.strftime("%Y-%m-%dT%H:%MZ")


_TS = re.compile(r"^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?\s*(Z|[+-]\d{2}:?\d{2})?$")


def parse_ts(s):
    """'2026-11-22T16:05Z', '2026-11-22T16:05:00Z' ou '2026-11-24T19:30:00-05:00' -> datetime UTC (None si illisible)."""
    m = _TS.match(str(s or "").strip())
    if not m:
        return None
    try:
        dt = datetime(int(m.group(1)), int(m.group(2)), int(m.group(3)), int(m.group(4)), int(m.group(5)), int(m.group(6) or 0), tzinfo=timezone.utc)
        z = m.group(7)
        if z and z != "Z":
            sign = -1 if z[0] == "-" else 1
            dt -= sign * timedelta(hours=int(z[1:3]), minutes=int(z[-2:]))
        return dt
    except Exception:
        return None


def utc_min(s):
    """Date d'un événement du calendrier en UTC, à la minute : sert d'identifiant stable (« 2026-11-24T19:30 »)."""
    t = parse_ts(s)
    return t.strftime("%Y-%m-%dT%H:%M") if t else str(s or "")[:16]


def load_json(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def save_json(path, obj):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)


# ----------------------------------------------------------------------------------------------------------------
#  Contexte : on extrait seulement l'utile de macro.json (quelques Ko au lieu de 4,6 Mo)
# ----------------------------------------------------------------------------------------------------------------
def fnum(v, d=2):
    return "n.d." if not isinstance(v, (int, float)) else ("%.*f" % (d, v)).rstrip("0").rstrip(".") if d else "%d" % round(v)


def closes(d, key):
    try:
        return [x for x in d["daily"][key]["c"] if isinstance(x[1], (int, float))]
    except Exception:
        return []


def move(c, n):
    if len(c) <= n:
        return None
    a, b = c[-1][1], c[-1 - n][1]
    return None if not b else (a / b - 1) * 100


def price_lines(d):
    names = [("gold", "Or (futures)", 1), ("silver", "Argent", 2), ("dxy", "Indice dollar DXY", 2), ("eur", "EUR/USD", 4), ("gbp", "GBP/USD", 4),
             ("jpy", "USD/JPY", 2), ("us10", "Taux US 10 ans (%)", 3), ("vix", "VIX", 2), ("brent", "Pétrole Brent", 2), ("nq", "Nasdaq 100", 0),
             ("es", "S&P 500", 0), ("btc", "Bitcoin", 0), ("copper", "Cuivre", 3)]
    out = []
    for k, lab, dec in names:
        c = closes(d, k)
        if not c:
            continue
        m1, m5, m20 = move(c, 1), move(c, 5), move(c, 20)
        out.append("- %s : %s (clôture du %s) ; 1 séance %s %% ; 5 séances %s %% ; 20 séances %s %%" % (
            lab, fnum(c[-1][1], dec), c[-1][0], fnum(m1, 2), fnum(m5, 2), fnum(m20, 2)))
    return out


def rates_lines(d):
    out = []
    for cur, v in (d.get("policy") or {}).items():
        if isinstance(v, dict) and isinstance(v.get("v"), (int, float)):
            out.append("- %s (%s) : taux %s %%%s%s" % (cur, v.get("cb", ""), fnum(v["v"], 3),
                       " (précédent %s)" % fnum(v["prev"], 3) if isinstance(v.get("prev"), (int, float)) else "",
                       ", dernier changement le %s" % v["since"] if v.get("since") else ""))
    for k, lab in (("us_cpi", "Inflation US"), ("us_core", "Inflation sous-jacente US"), ("us_pce_core", "PCE sous-jacent US"), ("us_unemp", "Chômage US"), ("us_nfp", "Créations d'emplois US (k)")):
        v = (d.get("derived") or {}).get(k)
        if isinstance(v, dict) and isinstance(v.get("v"), (int, float)):
            out.append("- %s : %s (précédent %s, %s)" % (lab, fnum(v["v"], 2), fnum(v.get("prev"), 2), v.get("asof", "?")))
    for k, v in (d.get("core") or {}).items():
        if isinstance(v, dict) and isinstance(v.get("v"), (int, float)):
            out.append("- Inflation sous-jacente %s : %s %% (%s)" % (k, fnum(v["v"], 2), v.get("asof", "?")))
    return out


def fed_lines(d):
    out, ks = [], (d.get("markets") or {}).get("kalshi") or []
    nxt = sorted([x for x in ks if x.get("s") == "KXFEDDECISION" and x.get("close")], key=lambda x: x["close"])
    if nxt:
        first = nxt[0]["close"]
        out.append("- Prochaine décision de la Fed (marché Kalshi, réunion du %s) :" % first)
        for x in nxt:
            if x["close"] == first and isinstance(x.get("p"), (int, float)):
                out.append("    %s : %s %%" % (x.get("o"), fnum(x["p"] * 100, 1)))
    fo = d.get("fomc") or []
    up = [x for x in fo if isinstance(x, str) and x >= TODAY]
    if up:
        out.append("- Prochaines réunions de la Fed : %s" % ", ".join(up[:3]))
    cv = (d.get("curves") or {}).get("us") or {}
    try:
        t = cv["tenors"]
        for lab in ("2A", "10A", "30A"):
            i = t.index(lab)
            out.append("- Courbe US %s : %s %% (il y a 1 semaine %s, il y a 1 mois %s)" % (lab, fnum(cv["now"]["v"][i], 2), fnum(cv["w1"]["v"][i], 2), fnum(cv["m1"]["v"][i], 2)))
    except Exception:
        pass
    return out


def budget_lines(d):
    out, df = [], d.get("deficits") or {}
    us = df.get("us") or {}
    if us:
        out.append("- États-Unis (exercice %s) : déficit cumulé %s Md$ (même période l'an dernier %s Md$), 12 mois glissants %s Md$ (%s)" % (
            us.get("fy", "?"), fnum(us.get("ytd"), 1), fnum(us.get("pytd"), 1), fnum(us.get("r12"), 1), us.get("d", "?")))
    uk = df.get("uk") or {}
    if uk:
        out.append("- Royaume-Uni : emprunt du mois %s Md£, cumul %s Md£ (an dernier %s), 12 mois %s Md£ (%s)" % (fnum(uk.get("m"), 1), fnum(uk.get("ytd"), 1), fnum(uk.get("pytd"), 1), fnum(uk.get("r12"), 1), uk.get("d", "?")))
    eu = df.get("eu") or {}
    for cc in ("DE", "FR", "IT", "ES", "BE", "GR"):
        v = eu.get(cc)
        if v and v.get("b9"):
            y = sorted(v["b9"].keys())[-1]
            gd = (v.get("gd") or {}).get(y)
            out.append("- %s : solde public %s %% du PIB, dette %s %% (%s)" % (v.get("name", cc), fnum(v["b9"][y], 1), fnum(gd, 1), y))
    for r in ((d.get("ezspread") or {}).get("cc") or [])[:6]:
        out.append("- Écart de taux 10 ans %s − Allemagne : %s pb (5 séances %s pb, 20 séances %s pb)" % (r.get("name", r.get("cc")), fnum(r.get("bp"), 1), fnum(r.get("d5"), 1), fnum(r.get("d20"), 1)))
    sov = (d.get("frag") or {}).get("sov") or {}
    if sov.get("v") is not None:
        out.append("- Stress souverain zone euro (SovCISS) : %s, rang %s/100 sur l'historique (%s)" % (fnum(sov.get("v"), 3), sov.get("p"), sov.get("d")))
    rule = (d.get("frag") or {}).get("rule") or {}
    if "score" in rule:
        out.append("- Score de fragmentation zone euro du terminal : %s sur %s" % (rule["score"], rule.get("max")))
    return out


def reserves_lines(d):
    """Bilans des banques centrales (QE / QT), réserves en dollars (bons du Trésor US par pays) et or des banques centrales
    (14 déc. 2026, onglets « Réserves et or » et « QE / QT » de la page Données macro)."""
    out, F = [], d.get("fred") or {}

    def chg(h, n):
        h = [x for x in (h or []) if isinstance(x[1], (int, float))]
        return (h[-1][1] - h[-1 - n][1]) if len(h) > n else None
    for sid, lab, mul, unit, per in (("WALCL", "Bilan de la Fed", 0.001, "Md$", "w"), ("WRESBAL", "Réserves des banques à la Fed", 1, "Md$", "w"),
                                     ("WTREGEN", "Compte du Trésor à la Fed (TGA)", 1, "Md$", "w"), ("NETLIQ", "Liquidité nette de la Fed (bilan − TGA − RRP)", 1, "Md$", "w"),
                                     ("ECBASSETSW", "Bilan de la BCE (Eurosystème)", 1, "Md€", "w"), ("JPNASSETS", "Bilan de la Banque du Japon", 1, "billions de yens", "m")):
        x = F.get(sid) or {}
        h = [[a, b * mul] for a, b in (x.get("hist") or []) if isinstance(b, (int, float))]
        if not h:
            continue
        n1, n2, l1, l2 = (4, 52, "4 semaines", "52 semaines") if per == "w" else (3, 12, "3 mois", "12 mois")
        a, b = chg(h, n1), chg(h, n2)
        out.append("- %s : %s %s au %s (%s : %s ; %s : %s)" % (lab, fnum(h[-1][1], 1), unit, h[-1][0], l1, "n.d." if a is None else "%+.1f" % a, l2, "n.d." if b is None else "%+.1f" % b))
    G = (d.get("cbgold") or {}).get("c") or {}
    rows = []
    for c, x in G.items():
        h = x.get("h") or []
        if len(h) < 2:
            continue
        last = h[-1][0]

        def back(m):
            y, mo = int(last[:4]), int(last[5:7]) - m
            while mo <= 0:
                mo += 12
                y -= 1
            k = "%04d-%02d" % (y, mo)
            return next((h[-1][1] - p_[1] for p_ in h if p_[0] == k), None)
        rows.append((x.get("n", c), h[-1][1], last, back(3), back(12)))
    rows = [r for r in rows if r[4] is not None]
    if rows:
        rows.sort(key=lambda r: -r[4])
        out.append("- Or des banques centrales (FMI, tonnes ; chaque pays déclare avec environ 2 mois de retard) :")
        for r in rows[:5] + [r for r in rows[-3:] if r[4] < 0]:
            out.append("  %s : %s t détenues fin %s, 3 mois %s t, 12 mois %s t" % (r[0], fnum(r[1], 1), r[2], "n.d." if r[3] is None else "%+.1f" % r[3], "%+.1f" % r[4]))
    T = d.get("tic") or {}
    if T.get("c") and T.get("m"):
        m = T["m"]
        for k, lab in (("Japan", "le Japon"), ("China, Mainland", "la Chine"), ("United Kingdom", "le Royaume-Uni"), ("Of Which: Foreign Official", "les banques centrales et États étrangers"), ("Grand Total", "l'ensemble des étrangers")):
            v = T["c"].get(k) or []
            if not v or v[-1] is None:
                continue
            a = v[-1] - v[-2] if len(v) > 1 and v[-2] is not None else None
            b = v[-1] - v[0] if v[0] is not None else None
            out.append("- Bons du Trésor américain détenus par %s : %s Md$ fin %s (1 mois : %s Md$ ; depuis %s : %s Md$)" % (lab, fnum(v[-1], 1), m[-1], "n.d." if a is None else "%+.1f" % a, m[0], "n.d." if b is None else "%+.1f" % b))
    return out


def positioning_lines(d):
    out = []
    for k, lab in (("XAU", "Or"), ("DXY", "Dollar"), ("EUR", "Euro"), ("JPY", "Yen"), ("GBP", "Livre")):
        v = (d.get("cot") or {}).get(k)
        if isinstance(v, dict):
            out.append("- COT %s (fonds à levier, %s) : net %s (semaine précédente %s), rang sur 3 ans %s/100" % (lab, v.get("date"), v.get("net"), v.get("prev_net"), v.get("pctl")))
    for pair in ("EURUSD", "GBPUSD", "USDJPY"):
        v = ((d.get("retail") or {}).get("s") or {}).get(pair)
        if isinstance(v, dict):
            out.append("- Particuliers Myfxbook %s : %s %% acheteurs, %s %% vendeurs" % (pair, v.get("long"), v.get("short")))
    fng = d.get("fng") or {}
    if fng.get("score") is not None:
        out.append("- Indice peur/avidité CNN : %s (%s), il y a 1 semaine %s" % (fnum(fng.get("score"), 1), fng.get("rating"), fnum(fng.get("week"), 1)))
    mv = d.get("move") or {}
    if mv.get("v") is not None:
        out.append("- MOVE (volatilité des taux) : %s (%s)" % (fnum(mv["v"], 1), mv.get("d")))
    return out


def geo_lines(d):
    g, out = d.get("geo") or {}, []
    n = g.get("note") or {}
    if n:
        out.append("- Note de risque du terminal : %s ; raisons : %s" % (n.get("v"), " | ".join(n.get("why") or [])))
    for a in (g.get("alerts") or [])[:8]:
        out.append("- Alerte : %s" % (a[-1] if isinstance(a, list) and a else a))
    for h in (g.get("hot") or [])[:6]:
        try:
            out.append("- Point chaud (24 h) : %s (pays %s, %s événements de conflit)" % (h[6], h[2], h[4]))
        except Exception:
            pass
    r = (g.get("react") or {}).get("d1")
    if r:
        out.append("- Réaction des marchés sur 1 séance : or %s %%, dollar %s %%, taux 10 ans %s pb (%s)" % (r.get("or"), r.get("dollar"), r.get("taux"), (g.get("react") or {}).get("asof")))
    for sym, v in (g.get("mkt") or {}).items():
        if sym in ("BZ=F", "CL=F", "TTF=F") and isinstance(v, dict):
            out.append("- %s : %s (1 séance %s %%, 5 séances %s %%, 20 séances %s %%)" % (v.get("n"), v.get("c"), v.get("c1"), v.get("c5"), v.get("c20")))
    for p in (g.get("pm") or [])[:6]:
        out.append("- Marché de prédiction : « %s » : %s %%" % (p.get("q"), fnum((p.get("p") or 0) * 100, 1)))
    for s in ((g.get("sanc") or {}).get("it") or [])[:3]:
        out.append("- Sanctions OFAC (%s) : %s" % (s.get("d"), s.get("t")))
    for c in (g.get("cal") or [])[:4]:
        out.append("- Rendez-vous géopolitique : %s au %s (%s)" % (c[2], c[0], c[3]))
    for x in (g.get("news") or [])[:8]:
        out.append("- Titre : %s" % x.get("t"))
    return out


def headline_lines(d, hours=40, n_urgent=22, n_other=14):
    lim = NOW - timedelta(hours=hours)
    fl = [x for x in (d.get("flash") or []) if (parse_ts(x.get("ts")) or NOW) >= lim]
    urg = [x for x in fl if x.get("u")][:n_urgent]
    oth = [x for x in fl if not x.get("u") and x.get("k") != "trader"][:n_other]
    out = []
    for x in urg + oth:
        t = (x.get("t") or "").strip()
        ex = (x.get("x") or "").strip()
        out.append("- [%s %s%s] %s%s" % ((x.get("ts") or "")[5:16].replace("T", " "), x.get("src", ""), ", urgent" if x.get("u") else "", t, (" — " + ex[:160]) if ex and ex != t else ""))
    return out


def cb_lines(d):
    out = []
    for cur, v in (d.get("cb_news") or {}).items():
        if isinstance(v, dict):
            out.append("- %s (%s) : %s à %s %% le %s ; titre : %s" % (cur, v.get("cb", ""), v.get("act"), v.get("v"), v.get("d"), v.get("t")))
    for x in (d.get("news") or [])[:10]:
        out.append("- Communiqué officiel (%s, %s) : %s" % (x.get("src"), x.get("d"), x.get("t")))
    return out


def bank_view_lines(d):
    out = []
    for x in (d.get("analyses") or [])[:8]:
        out.append("- %s (%s) : %s — %s" % (x.get("src"), x.get("d"), x.get("t"), (x.get("x") or "")[:220]))
    for x in (d.get("consensus_auto") or [])[:6]:
        out.append("- Prévision de banque (%s, %s) : %s" % (x.get("bank"), x.get("asset"), x.get("t")))
    return out


def ev_line(e):
    return "%s | %s | %s | importance %s | prévu %s | précédent %s | réel %s" % (utc_min(e.get("d")).replace("T", " "), e.get("c"), e.get("t"), e.get("i"), e.get("f") or "n.d.", e.get("p") or "n.d.", e.get("a") or "pas encore publié")


def upcoming_events(d, cfg, hours=None):
    cur = set(cfg["event_currencies"])
    lim = NOW + timedelta(hours=hours or 24 * 7)
    out = []
    for e in (d.get("calendar") or {}).get("events") or []:
        t = parse_ts(e.get("d"))
        if t and NOW - timedelta(minutes=5) <= t <= lim and e.get("c") in cur and e.get("i") in ("High", "Medium"):
            out.append((t, e))
    out.sort(key=lambda x: (x[0], 0 if x[1].get("i") == "High" else 1))
    return out


def fix_catalysts(obj, d):
    """La devise d'un catalyseur vient du calendrier (l'IA se trompe parfois : « RBA » noté USD)."""
    evs = (d.get("calendar") or {}).get("events") or []
    for c in obj.get("catalyseurs") or []:
        name = str(c.get("evenement") or "").lower()
        t = parse_ts(str(c.get("quand") or "").replace(" ", "T"))
        best = None
        for e in evs:
            et, title = parse_ts(e.get("d")), str(e.get("t") or "").lower()
            if title and (title in name or name in title) and (not t or not et or abs((et - t).total_seconds()) <= 3600):
                best = e
                break
        if best and best.get("c"):
            c["devises"] = [best["c"]]


def calendar_lines(d, cfg):
    ups = upcoming_events(d, cfg)
    hi = [e for t, e in ups if e.get("i") == "High"][:16]
    out = ["- " + ev_line(e) for e in hi]
    lim = NOW - timedelta(hours=30)
    for e in (d.get("calendar") or {}).get("events") or []:
        t = parse_ts(e.get("d"))
        if t and lim <= t <= NOW and e.get("i") == "High" and e.get("a") not in (None, "") and e.get("c") in cfg["event_currencies"]:
            out.append("- (déjà publié) " + ev_line(e))
    return out


def build_context(d, cfg, parts):
    loc = NOW + timedelta(hours=1)
    blocks = [("DATE", ["Maintenant : %s UTC (%s à Kinshasa, UTC+1). Données du robot générées le %s." % (iso(NOW), loc.strftime("%Y-%m-%d %H:%M"), d.get("generated"))])]
    fn = {"prix": price_lines, "taux": rates_lines, "fed": fed_lines, "budget": budget_lines, "bilans_or": reserves_lines, "positionnement": positioning_lines, "geo": geo_lines,
          "titres": headline_lines, "banques_centrales": cb_lines, "avis_banques": bank_view_lines}
    titles = {"prix": "PRIX ET MOUVEMENTS", "taux": "TAUX DIRECTEURS, INFLATION, EMPLOI", "fed": "FED : ANTICIPATIONS ET COURBE", "budget": "BUDGET, DETTE ET ZONE EURO", "bilans_or": "BILANS DES BANQUES CENTRALES (QE / QT), RÉSERVES EN DOLLARS ET OR",
              "positionnement": "POSITIONNEMENT ET SENTIMENT", "geo": "GÉOPOLITIQUE", "titres": "TITRES DE L'ACTUALITÉ (récents)", "banques_centrales": "BANQUES CENTRALES : DÉCISIONS ET COMMUNIQUÉS",
              "avis_banques": "NOTES ET PRÉVISIONS DE BANQUES (presse)"}
    for p in parts:
        if p == "calendrier":
            blocks.append(("CALENDRIER (importance forte, heure UTC)", calendar_lines(d, cfg)))
        elif p in fn:
            blocks.append((titles[p], fn[p](d)))
    return "\n\n".join("## %s\n%s" % (t, "\n".join(l) if l else "(aucune donnée)") for t, l in blocks)


def agent_context(d, cfg):
    """Contexte de l'agent de discussion : tout ce que le terminal sait, en texte compact (le relais Cloudflare le lit)."""
    base = build_context(d, cfg, ["prix", "taux", "fed", "budget", "bilans_or", "positionnement", "geo", "titres", "banques_centrales", "avis_banques"])
    ups = ["- " + ev_line(e) for t, e in upcoming_events(d, cfg, 24 * 14)
           if e.get("i") == "High" or (e.get("i") == "Medium" and e.get("c") == "USD")][:70]
    lim = NOW - timedelta(days=3)
    past = []
    for e in (d.get("calendar") or {}).get("events") or []:
        t = parse_ts(e.get("d"))
        if t and lim <= t <= NOW and e.get("i") == "High" and e.get("a") not in (None, "") and e.get("c") in cfg["event_currencies"]:
            past.append((t, "- " + ev_line(e)))
    past = [x[1] for x in sorted(past)][-30:]
    return "%s\n\n## CALENDRIER À VENIR (14 jours, heure UTC ; importance forte, et moyenne pour l'USD)\n%s\n\n## PUBLICATIONS FORTES DES 3 DERNIERS JOURS (réel contre prévu)\n%s" % (
        base, "\n".join(ups) or "(aucune)", "\n".join(past) or "(aucune)")


def write_agent_context(d, cfg):
    """Écrit data/ai-context.json une seule fois par version des données du robot (aucun appel à l'IA, aucune clé)."""
    old = load_json(CTX_PATH, {})
    if old.get("generated") == d.get("generated") and old.get("v") == 1:
        return False
    save_json(CTX_PATH, {"v": 1, "generated": d.get("generated"), "built": iso(NOW), "text": agent_context(d, cfg)})
    return True


# ----------------------------------------------------------------------------------------------------------------
#  Séances : mouvements calculés par le script (jamais par l'IA) à partir des bougies horaires du robot
# ----------------------------------------------------------------------------------------------------------------
SESSION_ASSETS = [("gold", "Or", 2), ("dxy", "Dollar (DXY)", 2), ("EURUSD", "EUR/USD", 4), ("GBPUSD", "GBP/USD", 4), ("USDJPY", "USD/JPY", 2), ("nq", "Nasdaq 100", 0), ("oil", "Pétrole", 2)]


def session_window(sid, cfg, day):
    s = cfg["sessions_utc"][sid]
    h0, m0 = [int(x) for x in s["start"].split(":")]
    h1, m1 = [int(x) for x in s["end"].split(":")]
    base = datetime.strptime(day, "%Y-%m-%d").replace(tzinfo=timezone.utc)
    return base + timedelta(hours=h0, minutes=m0), base + timedelta(hours=h1, minutes=m1)


def session_moves(d, t0, t1):
    out = []
    for key, lab, dec in SESSION_ASSETS:
        try:
            c = d["intraday"][key]["c"]
        except Exception:
            continue
        pts = [(parse_ts(x[0]), x[1]) for x in c if isinstance(x[1], (int, float))]
        pts = [(t, v) for t, v in pts if t]
        a = [p for p in pts if p[0] <= t0]
        b = [p for p in pts if t0 < p[0] <= t1]
        if not a or not b or t0 - a[-1][0] > timedelta(hours=6):
            continue
        v0, v1 = a[-1][1], b[-1][1]
        if v0:
            out.append({"actif": lab, "debut": round(v0, dec), "fin": round(v1, dec), "pct": round((v1 / v0 - 1) * 100, 2)})
    return out


def session_calendar(d, cfg, t0, t1):
    """Publications importantes sorties pendant la séance (avec écart calculé) et événements des 24 h suivantes."""
    got = []
    for e in (d.get("calendar") or {}).get("events") or []:
        t = parse_ts(e.get("d"))
        if t and t0 <= t <= t1 and e.get("c") in cfg["event_currencies"] and e.get("i") in ("High", "Medium") and e.get("a") not in (None, ""):
            got.append((t, "- %s | écart calculé : %s" % (ev_line(e), surprise(e))))
    nxt = ["- " + ev_line(e) for t, e in upcoming_events(d, cfg, 26) if e.get("i") == "High" or (e.get("i") == "Medium" and e.get("c") == "USD")][:14]
    return [x[1] for x in sorted(got)][:14], nxt


def session_headlines(d, t0, t1, n=18):
    sel = [x for x in (d.get("flash") or []) if t0 <= (parse_ts(x.get("ts")) or t0 - timedelta(days=9)) <= t1 + timedelta(minutes=20)]
    sel.sort(key=lambda x: (not x.get("u"), x.get("ts") or ""), reverse=False)
    return ["- [%s %s] %s" % ((x.get("ts") or "")[11:16], x.get("src", ""), (x.get("t") or "").strip()) for x in sel[:n]]


# ----------------------------------------------------------------------------------------------------------------
#  Fournisseurs d'IA (interchangeables)
# ----------------------------------------------------------------------------------------------------------------
class QuotaError(Exception):
    pass


class ApiDown(Exception):
    pass


class ModelError(Exception):
    pass


class TransientError(ModelError):
    """Service surchargé ou en panne passagère (HTTP 500/502/503/504) : on essaie le modèle suivant."""


def http_post(url, headers, body, timeout):
    req = urllib.request.Request(url, data=json.dumps(body).encode("utf-8"), headers=dict(headers, **{"Content-Type": "application/json"}), method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        txt = ""
        try:
            txt = e.read().decode("utf-8", "replace")[:300]
        except Exception:
            pass
        if e.code == 429 or (e.code == 403 and re.search(r"quota|rate|exhaust", txt, re.I)):
            raise QuotaError("quota ou limite de débit (HTTP %d)" % e.code)
        if e.code in (400, 404):
            raise ModelError("HTTP %d : %s" % (e.code, re.sub(r"\s+", " ", txt)[:160]))
        if e.code in (401, 403):
            raise ApiDown("clé refusée (HTTP %d)" % e.code)
        if e.code in (500, 502, 503, 504):
            raise TransientError("HTTP %d : %s" % (e.code, re.sub(r"\s+", " ", txt)[:220] or "service surchargé ou indisponible"))
        raise ApiDown("HTTP %d" % e.code)
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        # Délai dépassé ou coupure passagère : on essaie le modèle suivant avant d'abandonner (ce n'est pas une panne de l'API)
        raise TransientError("réseau : %s" % str(e)[:100])


def call_gemini(model, system, prompt, key, cfg):
    lim = cfg["limits"]
    body = {"systemInstruction": {"parts": [{"text": system}]}, "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": lim["temperature"], "responseMimeType": "application/json", "maxOutputTokens": lim["max_output_tokens"]}}
    j = http_post("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % model, {"x-goog-api-key": key}, body, lim["timeout_seconds"])
    try:
        cand = j["candidates"][0]
        txt = "".join(p.get("text", "") for p in cand["content"]["parts"])
    except Exception:
        raise ModelError("réponse vide ou bloquée : %s" % json.dumps(j.get("promptFeedback", j))[:160])
    if cand.get("finishReason") == "MAX_TOKENS":
        raise ModelError("réponse tronquée (MAX_TOKENS)")
    return txt


def call_anthropic(model, system, prompt, key, cfg):
    lim = cfg["limits"]
    body = {"model": model, "max_tokens": lim["max_output_tokens"], "temperature": lim["temperature"], "system": system, "messages": [{"role": "user", "content": prompt}]}
    j = http_post("https://api.anthropic.com/v1/messages", {"x-api-key": key, "anthropic-version": "2023-06-01"}, body, lim["timeout_seconds"])
    try:
        txt = "".join(b.get("text", "") for b in j["content"] if b.get("type") == "text")
    except Exception:
        raise ModelError("réponse vide")
    if j.get("stop_reason") == "max_tokens":
        raise ModelError("réponse tronquée (max_tokens)")
    return txt


PROVIDERS = {"gemini": call_gemini, "anthropic": call_anthropic}


def parse_json(txt):
    t = (txt or "").strip()
    t = re.sub(r"^```(?:json)?\s*|\s*```$", "", t)
    try:
        return json.loads(t)
    except Exception:
        a, b = t.find("{"), t.rfind("}")
        if a >= 0 and b > a:
            return json.loads(t[a:b + 1])
        raise


# ----------------------------------------------------------------------------------------------------------------
#  Invites (prompts)
# ----------------------------------------------------------------------------------------------------------------
SYSTEM = """Tu es l'analyste macro d'un terminal de trading personnel (forex, or). Tu écris en français clair, pour un trader débutant à Kinshasa.
RÈGLES ABSOLUES :
1. Tu t'appuies UNIQUEMENT sur le CONTEXTE fourni. Tu n'inventes aucun chiffre, date, citation, niveau de prix ni événement. Si une donnée manque, tu l'écris dans « limites » au lieu de la deviner.
2. Tu recopies les chiffres tels qu'ils figurent dans le contexte (même arrondi). Tu ne calcules pas de nouveaux niveaux de prix, cibles, stops ou objectifs.
3. Tu distingues le fait (ce qui est dans le contexte) de l'interprétation (ce qui est probable). Tu emploies « probable », « pourrait », « indicatif » pour l'interprétation.
4. Tu n'écris aucune consigne d'achat ou de vente, aucune taille de position. Tu décris des biais et des facteurs, pas des ordres.
5. Tu hiérarchises : tu ne cites que les sujets qui font réellement bouger le marché aujourd'hui (guerre, énergie, banques centrales, inflation, emploi, budgets, taux), pas tous les titres. Les titres de sport, faits divers ou politique sans lien avec les marchés sont ignorés.
6. Ton travail est une ANALYSE constructive, pas une liste de titres : tu relies les faits entre eux (cause → effet), tu expliques POURQUOI le marché bouge, tu proposes un scénario central et un scénario alternatif, et tu dis ce qui changerait ta lecture. Chaque affirmation importante s'appuie sur un fait du contexte.
7. Tu réponds UNIQUEMENT par un objet JSON valide respectant le schéma demandé, sans texte autour ni balises."""

DEBRIEF_SCHEMA = """Schéma JSON exact à produire :
{
 "titre": "une phrase d'accroche (140 caractères max) sur ce qui domine le marché ce matin",
 "lignes": ["EXACTEMENT 5 lignes de briefing, 240 caractères max chacune, de la plus importante à la moins importante ; chaque ligne = un fait chiffré + ce qu'il signifie pour le marché"],
 "analyse": {
  "situation": "3 à 5 phrases : la synthèse de la situation, en reliant les faits entre eux (régime du marché, ce qui domine, ce qui est secondaire)",
  "chaine_causale": ["3 à 5 maillons « cause → effet » qui expliquent les mouvements (ex. énergie → inflation → taux → dollar → or), chacun appuyé par un chiffre ou un titre du contexte"],
  "scenario_central": {"description": "le scénario le plus probable pour les prochains jours, en 2 à 3 phrases", "conditions": "ce qui doit se confirmer (donnée, événement du calendrier, niveau déjà cité dans le contexte)", "effet": {"or": "1 phrase", "dollar": "1 phrase", "euro": "1 phrase"}},
  "scenario_alternatif": {"description": "le scénario qui contredirait le central, en 2 phrases", "conditions": "ce qui le déclencherait", "effet": {"or": "1 phrase", "dollar": "1 phrase", "euro": "1 phrase"}},
  "ce_qui_changerait_la_vue": ["2 à 4 signaux précis (donnée, annonce du calendrier, évolution d'un chiffre du contexte) qui invalideraient le scénario central"],
  "conclusion": "2 phrases : la lecture d'ensemble et la prudence à garder"
 },
 "sections": [
  {"id": "geopolitique", "titre": "Géopolitique", "resume": "2 à 4 phrases", "points": ["2 à 4 faits issus du contexte, avec leur effet probable sur l'or, le dollar, l'euro, le pétrole"]},
  {"id": "budget", "titre": "Budgets, dette et obligations", "resume": "...", "points": ["..."]},
  {"id": "macro", "titre": "Macro : inflation, emploi, croissance", "resume": "...", "points": ["..."]},
  {"id": "banques_centrales", "titre": "Banques centrales et taux", "resume": "...", "points": ["..."]},
  {"id": "reserves", "titre": "Réserves en dollars et or des banques centrales", "resume": "2 à 3 phrases : qui achète ou vend de l'or, qui augmente ou réduit ses bons du Trésor américain, et ce que cela dit du dollar et de l'or (uniquement les chiffres du contexte, avec leur mois)", "points": ["2 à 4 faits chiffrés du contexte"]},
  {"id": "bilans", "titre": "Bilans des banques centrales : QE ou QT", "resume": "2 à 3 phrases : le bilan de la Fed, de la BCE et de la Banque du Japon monte-t-il (QE, argent ajouté) ou baisse-t-il (QT, argent retiré), et l'effet probable sur la liquidité, le dollar et l'or", "points": ["2 à 4 faits chiffrés du contexte"]}
 ],
 "catalyseurs": [{"quand": "date et heure UTC telles que dans le calendrier", "evenement": "nom", "pourquoi": "pourquoi cela peut faire bouger le marché (1 phrase)", "devises": ["USD"]}],
 "drivers": [{"nom": "moteur du marché (ex. anticipations de hausse de taux de la Fed)", "or": "hausse|baisse|neutre|incertain", "dollar": "hausse|baisse|neutre|incertain", "euro": "hausse|baisse|neutre|incertain", "pourquoi": "1 phrase avec les chiffres du contexte"}],
 "actifs": {"or": {"biais": "haussier|baissier|neutre|incertain", "pourquoi": "2 phrases"}, "dollar": {"biais": "...", "pourquoi": "..."}, "euro": {"biais": "...", "pourquoi": "..."}},
 "a_surveiller": ["3 à 5 points concrets pour la journée"],
 "limites": "ce que les données ne permettent pas de dire (1 à 2 phrases)"
}
Contraintes : 3 à 6 catalyseurs (les plus proches d'abord, jamais d'événement absent du calendrier), 3 à 6 drivers classés par importance, biais « indicatif »."""

SESSION_SCHEMA = """Schéma JSON exact à produire (récap COMPLET de la séance : tu couvres tous les plans qui ont fait bouger le marché) :
{"resume": "3 à 4 phrases : ce qui a dominé la séance et POURQUOI (relie les causes aux effets)",
 "marches": {"or": "1 à 2 phrases : mouvement de l'or et sa cause", "dollar": "1 à 2 phrases", "devises": "1 à 2 phrases : euro, yen, livre et autres devises", "actions": "1 à 2 phrases : indices boursiers", "taux": "1 à 2 phrases : rendements obligataires, anticipations de la Fed", "energie": "1 à 2 phrases : pétrole et énergie"},
 "geopolitique": ["0 à 3 faits géopolitiques de la séance qui ont touché les marchés (heure UTC si connue)"],
 "macro": ["0 à 4 publications économiques ou faits macro de la séance : réel contre prévu quand ils sont donnés, et l'effet sur le marché"],
 "banques_centrales": ["0 à 3 faits : décisions, discours, communiqués, anticipations de taux"],
 "catalyseurs": ["2 à 4 événements précis qui ont déclenché les mouvements, avec leur heure UTC"],
 "lecture": "2 phrases : ce que la séance change pour la suivante (scénario central)",
 "a_surveiller": ["2 à 4 événements à venir à surveiller (heure UTC), pris dans le calendrier fourni"],
 "limites": "1 phrase sur ce qui manque"}
Règles : n'écris la date de la séance que sous la forme exacte donnée dans la consigne ; une rubrique sans donnée = une liste vide ou « pas de donnée sur cette séance » (jamais d'invention).
Les mouvements chiffrés de la séance te sont donnés : tu les commentes, tu ne les recalcules pas."""

JOURNEE_SCHEMA = """Schéma JSON exact à produire (RÉCAP GLOBAL DE LA JOURNÉE, les trois séances ensemble) :
{"titre": "une phrase : ce qui a dominé la journée",
 "resume": "4 à 5 phrases : l'histoire de la journée, causes et effets",
 "drivers": ["2 à 3 drivers qui ont mené la journée, chacun avec son effet"],
 "macro": ["0 à 5 publications : réel contre prévu quand ils sont donnés, et l'effet"],
 "banques_centrales": ["0 à 4 faits : décisions, discours, anticipations de taux"],
 "geopolitique": ["0 à 4 faits géopolitiques qui ont touché les marchés"],
 "sentiment": "1 à 2 phrases : appétit ou peur du risque",
 "devises": [{"devise": "USD|EUR|GBP|JPY|CHF|CAD|AUD|NZD|Or", "mouvement": "reprend le chiffre fourni, sinon « non mesuré »", "pourquoi": "1 phrase"}],
 "a_retenir": ["3 points à retenir de la journée"],
 "demain": ["2 à 4 événements du lendemain à surveiller (heure UTC), pris dans le calendrier fourni"],
 "limites": "1 phrase sur ce qui manque"}
Règles : une rubrique sans donnée = liste vide ou « pas de donnée » ; les mouvements chiffrés te sont donnés, tu les commentes sans les recalculer ; aucune consigne d'achat ou de vente."""

RELEASE_SCHEMA = """Pour CHAQUE publication listée, produis un élément. Schéma JSON exact :
{"publications": [{"id": "l'identifiant donné", "lecture": "1 à 2 phrases : réel contre prévu et contre précédent", "ecart": "au-dessus|conforme|en dessous|indisponible", "impact": {"dollar": "1 phrase", "euro": "1 phrase", "or": "1 phrase"}, "reaction_marche": "1 phrase qui reprend les mouvements mesurés par le robot s'ils sont fournis, sinon « non mesurée »", "confiance": "faible|moyenne|élevée"}]}
Pour « ecart », utilise l'écart calculé fourni. Pour l'impact, appuie-toi sur le contexte (anticipations de la Fed, inflation, positionnement)."""

SCENARIO_SCHEMA = """Pour CHAQUE annonce listée, produis 3 scénarios. Schéma JSON exact :
{"annonces": [{"id": "l'identifiant donné", "enjeu": "1 phrase : pourquoi cette annonce compte maintenant (contexte du marché)", "scenarios": {
  "au_dessus": {"condition": "chiffre au-dessus de la prévision", "dollar": "1 phrase", "euro": "1 phrase", "or": "1 phrase"},
  "dans_les_attentes": {"condition": "chiffre proche de la prévision", "dollar": "...", "euro": "...", "or": "..."},
  "en_dessous": {"condition": "chiffre en dessous de la prévision", "dollar": "...", "euro": "...", "or": "..."}}}]}
Les conditions reprennent la prévision et le précédent du calendrier tels quels. Aucun niveau de prix."""


# ----------------------------------------------------------------------------------------------------------------
#  Contrôle anti-invention : chaque nombre cité doit figurer dans le contexte
# ----------------------------------------------------------------------------------------------------------------
NUM = re.compile(r"(?<![\w.])[-−+]?\d[\d\s]*(?:[.,]\d+)?")


def norm_nums(text):
    out = set()
    for m in NUM.finditer(text or ""):
        s = m.group(0).replace("−", "-").replace(" ", "").replace(",", ".").lstrip("+")
        try:
            v = float(s)
        except Exception:
            continue
        out.add(round(abs(v), 4))
    return out


# Mots sans valeur pour rattacher un chiffre à ce qu'il mesure
_STOP = set("le la les de des du un une et ou au aux en sur sous pour par avec dans son sa ses ce cet cette qui que est sont été plus moins très qu leur leurs pas encore environ contre depuis jour jours semaine séance séances clôture importance high medium low réel publié publiée niveau niveaux autour près hausse baisse".split())
_SYN = {"hike": "hausse", "cut": "baisse", "bps": "pb", "rate": "taux", "yield": "rendement", "maintains": "maintien", "futures": "or", "gold": "or", "xau": "or", "brent": "pétrole", "wti": "pétrole", "dxy": "dollar", "prévision": "prévu", "prévisions": "prévu", "attendu": "prévu", "consensus": "prévu"}


def _toks(text):
    out = set()
    for w in re.findall(r"[a-zà-ÿ]{2,}", (text or "").lower()):
        if w in _STOP:
            continue
        out.add(w)
        if w in _SYN:
            out.add(_SYN[w])
    return out


def unverified_numbers(obj, ctx, loose=False):
    """Chiffres à vérifier : absents du contexte, OU présents mais rattachés à autre chose
    (ex. 3,57 % présenté comme une inflation alors que c'est la variation de l'or sur 5 séances)."""
    lines = (ctx or "").split("\n")
    L = []
    for i, ln in enumerate(lines):
        ns = norm_nums(ln)
        if ns:
            L.append((ns, _toks(" ".join(lines[max(0, i - 2):i + 1]))))
    texts = []

    def walk(x):
        if isinstance(x, str):
            texts.append(x)
        elif isinstance(x, dict):
            for v in x.values():
                walk(v)
        elif isinstance(x, list):
            for v in x:
                walk(v)
    walk(obj)
    bad = []
    for t in texts:
        for m in NUM.finditer(t):
            raw = m.group(0).strip()
            s = raw.replace("−", "-").replace(" ", "").replace(",", ".").lstrip("+")
            try:
                v = abs(float(s))
            except Exception:
                continue
            if v < 10 and "." not in s:      # petits entiers (« 3 points », « 5 lignes »)
                continue
            if 1990 <= v <= 2035 and "." not in s:  # années
                continue
            a0, b0 = m.start(), m.end()
            if (b0 < len(t) and t[b0] in ":hH" and b0 + 1 < len(t) and t[b0 + 1].isdigit()) or (a0 > 0 and t[a0 - 1] in ":-/" and a0 > 1 and t[a0 - 2].isdigit()):
                continue                              # heures (19:00) et morceaux de dates (2026-12-09)
            dec = len(s.split(".")[1]) if "." in s else 0
            tol = 0.5 * 10 ** -dec + 1e-9             # « 3,57 » doit valoir 3,565 à 3,575 dans le contexte, pas 3,6
            hits = [tk for ns, tk in L if any(abs(v - h) <= max(tol, h * 0.0006) for h in ns)]
            if not hits:
                ok = False
            else:
                win = _toks(t[max(0, m.start() - 70):m.end() + 50])
                ok = loose or not win or any(win & tk for tk in hits)   # loose : contexte fait uniquement de chiffres de positions (COT, particuliers)
            if not ok and raw not in bad:
                bad.append(raw)
    return bad[:8]


# ----------------------------------------------------------------------------------------------------------------
#  Écart réel / prévu calculé par le script
# ----------------------------------------------------------------------------------------------------------------
def to_num(v):
    if v in (None, ""):
        return None
    s = str(v).replace(",", ".").replace(" ", "")
    m = re.match(r"^([-−]?\d+(?:\.\d+)?)\s*([KMBT%]?)", s)
    if not m:
        return None
    x = float(m.group(1).replace("−", "-"))
    return x * {"K": 1e3, "M": 1e6, "B": 1e9, "T": 1e12}.get(m.group(2), 1)


def surprise(e):
    a, f = to_num(e.get("a")), to_num(e.get("f"))
    if a is None or f is None:
        return "indisponible"
    tol = max(abs(f) * 0.02, 1e-9) if f else 1e-9
    return "au-dessus" if a > f + tol else "en dessous" if a < f - tol else "conforme"


def ev_id(e):
    return "%s|%s|%s" % (utc_min(e.get("d")), e.get("c"), e.get("t"))


def reaction_text(e, react):
    for r in (react.get("events") or []):
        if utc_min(r.get("d")) == utc_min(e.get("d")) and r.get("c") == e.get("c") and r.get("t") == e.get("t"):
            names = {"gold": "or", "dxy": "dollar", "eur": "EUR/USD", "nq": "Nasdaq", "us10": "taux 10 ans (pb)"}
            parts = []
            for k, lab in names.items():
                v = (r.get("r") or {}).get(k)
                if v:
                    parts.append("%s : %s" % (lab, " / ".join("n.d." if x is None else ("%+g" % x) for x in v)))
            if parts:
                return "mouvements mesurés après 15 min / 1 h / 4 h (en %%) : %s" % " ; ".join(parts)
    return "pas de mesure disponible"


# ----------------------------------------------------------------------------------------------------------------
#  Mock (tests sans réseau)
# ----------------------------------------------------------------------------------------------------------------
def mock_reply(kind, prompt):
    ids = re.findall(r"^ID: (.+)$", prompt, re.M)
    if kind in ("cot", "particuliers"):
        codes = re.findall(r"^CODE: (\w+)$", prompt, re.M)
        it = [{"code": c, "nom": c, "lecture": "[TEST] Lecture de %s." % c, "biais": ("haussier", "baissier", "neutre", "incertain")[i % 4], "risque": "[TEST] Risque."} for i, c in enumerate(codes)]
        o = {"titre": "[TEST] Titre de l'analyse", "synthese": "[TEST] Synthèse de toutes les données.", "points_cles": ["[TEST] Point 1", "[TEST] Point 2"], "a_surveiller": ["[TEST] À surveiller"], "limites": "[TEST] Limites."}
        if kind == "cot":
            o.update({"marches": it, "extremes": ["[TEST] Extrême"], "divergences": ["[TEST] Divergence"]})
        else:
            o.update({"paires": it, "signaux_forts": ["[TEST] Signal fort"], "fonds_contre_foule": ["[TEST] Fonds contre foule"]})
        return o
    if kind == "debrief":
        return {"titre": "[TEST] Séance dominée par la peur et les anticipations de hausse de taux", "lignes": ["[TEST] Ligne %d du briefing." % i for i in range(1, 6)],
                "analyse": {"situation": "[TEST] Synthèse de la situation.", "chaine_causale": ["[TEST] énergie → inflation", "[TEST] inflation → taux"],
                            "scenario_central": {"description": "[TEST] Central", "conditions": "[TEST]", "effet": {"or": "[TEST]", "dollar": "[TEST]", "euro": "[TEST]"}},
                            "scenario_alternatif": {"description": "[TEST] Alternatif", "conditions": "[TEST]", "effet": {"or": "[TEST]", "dollar": "[TEST]", "euro": "[TEST]"}},
                            "ce_qui_changerait_la_vue": ["[TEST] Signal"], "conclusion": "[TEST] Conclusion."},
                "sections": [{"id": s, "titre": t, "resume": "[TEST] Résumé de la section.", "points": ["[TEST] Point 1", "[TEST] Point 2"]} for s, t in
                             (("geopolitique", "Géopolitique"), ("budget", "Budgets, dette et obligations"), ("macro", "Macro : inflation, emploi, croissance"), ("banques_centrales", "Banques centrales et taux"), ("reserves", "Réserves en dollars et or des banques centrales"), ("bilans", "Bilans des banques centrales : QE ou QT"))],
                "catalyseurs": [{"quand": "2026-11-24 15:00", "evenement": "[TEST] Événement", "pourquoi": "[TEST] Pourquoi", "devises": ["USD"]}],
                "drivers": [{"nom": "[TEST] Driver", "or": "baisse", "dollar": "hausse", "euro": "baisse", "pourquoi": "[TEST] Pourquoi"}],
                "actifs": {k: {"biais": "incertain", "pourquoi": "[TEST]"} for k in ("or", "dollar", "euro")}, "a_surveiller": ["[TEST] Point"], "limites": "[TEST] Réponse factice."}
    if kind == "session":
        return {"resume": "[TEST] Résumé de séance.", "marches": {k: "[TEST] " + k for k in ("or", "dollar", "devises", "actions", "taux", "energie")}, "geopolitique": ["[TEST] Fait"], "macro": ["[TEST] Publication"], "banques_centrales": [], "catalyseurs": ["[TEST] 14:00 UTC Événement"], "lecture": "[TEST] Lecture.", "a_surveiller": ["[TEST] Point"], "limites": "[TEST]"}
    if kind == "journee":
        return {"titre": "[TEST] Journée", "resume": "[TEST] Résumé.", "drivers": ["[TEST] Driver"], "macro": [], "banques_centrales": [], "geopolitique": [], "sentiment": "[TEST]", "devises": [{"devise": "USD", "mouvement": "non mesuré", "pourquoi": "[TEST]"}], "a_retenir": ["[TEST] Point"], "demain": ["[TEST] Événement"], "limites": "[TEST]"}
    if kind == "releases":
        return {"publications": [{"id": i, "lecture": "[TEST] Lecture", "ecart": "conforme", "impact": {"dollar": "[TEST]", "euro": "[TEST]", "or": "[TEST]"}, "reaction_marche": "non mesurée", "confiance": "faible"} for i in ids]}
    sc = {"condition": "[TEST]", "dollar": "[TEST]", "euro": "[TEST]", "or": "[TEST]"}
    return {"annonces": [{"id": i, "enjeu": "[TEST] Enjeu", "scenarios": {"au_dessus": sc, "dans_les_attentes": sc, "en_dessous": sc}} for i in ids]}


# ----------------------------------------------------------------------------------------------------------------
#  Exécution
# ----------------------------------------------------------------------------------------------------------------
class Runner:
    def __init__(self, cfg, state):
        self.cfg, self.state = cfg, state
        self.prov = cfg["provider"]
        pc = cfg["providers"][self.prov]
        self.key = os.environ.get(pc["secret"], "").strip()
        self.stop = None          # raison d'arrêt du passage (quota, API en panne)
        self.model_used = {}
        self.made = 0

    def can_call(self):
        if self.stop:
            return False
        if self.state["calls"] >= self.cfg["limits"]["max_calls_per_day"]:
            self.stop = "plafond du jour atteint (%d appels)" % self.cfg["limits"]["max_calls_per_day"]
            return False
        return True

    def generate(self, kind, tier, system, prompt, ctx, retry=True):
        """Un appel à l'IA. Retourne (objet JSON, modèle, chiffres à vérifier) ou None.
        Les modèles du palier demandé sont essayés d'abord, puis ceux de l'autre palier en dernier recours.
        Une erreur de surcharge (503) ne compte pas dans le plafond du jour : seule une réponse reçue compte."""
        if not self.can_call():
            return None
        if MOCK:
            self.state["calls"] += 1
            self.made += 1
            return mock_reply(kind, prompt), "mock", []
        pc = self.cfg["providers"][self.prov]
        # 8 déc. 2026, demande de l'utilisateur : les analyses n'utilisent plus jamais les modèles légers (« flash-lite »),
        # seulement la liste « strong » de ai/config.json. Si tous sont indisponibles, l'analyse attend le passage suivant.
        # (La liste « fast » ne sert plus qu'à la traduction des titres, scripts/translate_titles.py.)
        models = [m for m in pc["strong"] if "lite" not in m]
        cap = self.cfg["limits"]["max_calls_per_day"]
        last, transients = None, 0
        for m in models:
            if self.state["calls"] >= cap:
                self.stop = "plafond du jour atteint (%d appels)" % cap
                return None
            try:
                txt = PROVIDERS[self.prov](m, system, prompt, self.key, self.cfg)
                self.state["calls"] += 1
                obj = parse_json(txt)
                if not isinstance(obj, dict):
                    raise ModelError("JSON inattendu")
                self.made += 1
                self.model_used[kind] = m
                return obj, m, unverified_numbers(obj, ctx, kind in ("cot", "particuliers"))
            except QuotaError as e:
                self.state["calls"] += 1
                self.stop = str(e)
                self.state["backoff_until"] = iso(NOW + timedelta(minutes=self.cfg["limits"]["backoff_minutes_quota"]))
                self.state["last_error"] = "quota : " + str(e)
                return None
            except ApiDown as e:
                self.stop = str(e)
                self.state["backoff_until"] = iso(NOW + timedelta(minutes=self.cfg["limits"]["backoff_minutes_error"]))
                self.state["last_error"] = "API : " + str(e)
                return None
            except (ModelError, ValueError) as e:
                last = "%s : %s" % (m, e)
                print("  essai %s : %s" % (m, e))
                if isinstance(e, TransientError):
                    transients += 1
                else:
                    self.state["calls"] += 1
                continue
        if models and transients == len(models) and retry:   # surcharge passagère de tous les modèles : une seconde tentative 60 s plus tard
            print("  tous les modèles surchargés : nouvel essai dans 60 s")
            time.sleep(60)
            return self.generate(kind, tier, system, prompt, ctx, retry=False)
        self.state["last_error"] = "%s : %s" % (kind, last)
        if models and transients == len(models):   # tous les modèles surchargés : on s'arrête et on réessaie plus tard
            self.stop = "service d'IA surchargé (%s)" % last
            self.state["backoff_until"] = iso(NOW + timedelta(minutes=self.cfg["limits"]["backoff_minutes_error"]))
            self.state["last_error"] = "API : " + last
        return None


# ================================================================================================================
#  VEILLE FONDAMENTALE (8 déc. 2026) : analyste macro « institutionnel »
#  - contexte enrichi : pricing des 8 banques centrales, taux réels, or, activité, moteur de drivers du terminal ;
#    chaque ligne porte sa source, sa date et son état (temps réel / différé / dernière observation) ;
#  - mémoire du narratif (data/ai-narrative.json) : narratif et biais précédents donnés à l'IA, historique des
#    changements tenu par le script (ajout seulement : l'IA ne peut pas réécrire le passé) ;
#  - veille hebdomadaire en 15 parties (3 appels), puis une mise à jour datée après chaque publication majeure.
# ================================================================================================================
NARR_PATH = os.environ.get("AI_NARR", os.path.join(ROOT, "data", "ai-narrative.json"))
ND = "Donnée non disponible"
INSTRUMENTS = ["XAUUSD", "DXY", "EURUSD", "GBPUSD", "USDJPY", "USDCAD", "AUDUSD", "NZDUSD", "USDCHF", "US10Y", "US02Y", "BTCUSD", "Pétrole", "Indices actions US"]
CB_NAMES = {"USD": "Fed", "EUR": "BCE", "GBP": "BoE", "JPY": "BoJ", "CAD": "BoC", "CHF": "BNS", "AUD": "RBA", "NZD": "RBNZ"}
MAJOR_RX = re.compile(r"\b(CPI|HICP|PCE|Non-?Farm|NFP|Unemployment Rate|Employment Change|GDP|Interest Rate|Rate Decision|Cash Rate|Policy Rate|Bank Rate|Refinancing|Deposit Facility|Federal Funds|ISM|Average Hourly|Wage|Claimant|Retail Sales)\b", re.I)


def tagl(src, date, etat):
    return " [source : %s ; date : %s ; état : %s]" % (src or "?", date or "?", etat)


def age_days(date):
    t = parse_ts(str(date)[:10] + "T00:00:00Z") if date else None
    return None if not t else (NOW - t).total_seconds() / 86400


def etat_of(date, live_days=1.5):
    a = age_days(date)
    return "date inconnue" if a is None else "dernière observation récente" if a <= live_days else "dernière observation, %d jours" % round(a)


def markets_lines(d):
    names = [("gold", "Or (contrat à terme COMEX)", 1), ("dxy", "Indice dollar DXY", 2), ("eur", "EUR/USD", 4), ("gbp", "GBP/USD", 4), ("jpy", "USD/JPY", 2),
             ("cad", "USD/CAD", 4), ("aud", "AUD/USD", 4), ("nzd", "NZD/USD", 4), ("chf", "USD/CHF", 4), ("us10", "Taux US 10 ans (%)", 3), ("btc", "Bitcoin", 0),
             ("oil", "Pétrole WTI", 2), ("brent", "Pétrole Brent", 2), ("es", "S&P 500 (contrat à terme)", 0), ("nq", "Nasdaq 100 (contrat à terme)", 0),
             ("dow", "Dow Jones", 0), ("dax", "DAX", 0), ("nikkei", "Nikkei", 0), ("vix", "VIX", 2), ("silver", "Argent", 2), ("copper", "Cuivre", 3)]
    out = []
    for k, lab, dec in names:
        c = closes(d, k)
        if not c:
            out.append("- %s : %s" % (lab, ND))
            continue
        out.append("- %s : %s ; 1 séance %s %% ; 5 séances %s %% ; 20 séances %s %%%s" % (lab, fnum(c[-1][1], dec), fnum(move(c, 1), 2), fnum(move(c, 5), 2), fnum(move(c, 20), 2),
                   tagl("Yahoo Finance (clôtures)", c[-1][0], "clôture différée")))
    return out


def fred_line(d, sid, lab, unit=" %", dec=2):
    f = (d.get("fred") or {}).get(sid)
    if not isinstance(f, dict) or not isinstance(f.get("v"), (int, float)):
        return "- %s : %s" % (lab, ND)
    h = [x for x in (f.get("hist") or []) if isinstance(x, list) and len(x) > 1 and isinstance(x[1], (int, float))]
    w1 = None
    if h:
        lim = (parse_ts((f.get("asof") or "") + "T00:00:00Z") or NOW) - timedelta(days=7)
        old = [x for x in h if (parse_ts(x[0] + "T00:00:00Z") or NOW) <= lim]
        w1 = old[-1][1] if old else None
    return "- %s : %s%s (précédent %s%s)%s" % (lab, fnum(f["v"], dec), unit, fnum(f.get("prev"), dec),
                                                ", il y a 1 semaine %s%s" % (fnum(w1, dec), unit) if w1 is not None else "",
                                                tagl(f.get("via") or "FRED", f.get("asof"), etat_of(f.get("asof"), 4)))


def yields_lines(d):
    out = [fred_line(d, "DGS2", "Taux US 2 ans"), fred_line(d, "DGS10", "Taux US 10 ans"), fred_line(d, "DFII10", "Taux réel US 10 ans (TIPS)"),
           fred_line(d, "T10YIE", "Inflation anticipée 10 ans (point mort)"), fred_line(d, "T5YIFR", "Inflation anticipée 5 ans dans 5 ans"),
           fred_line(d, "T10Y2Y", "Pente 10 ans − 2 ans", " pt"), fred_line(d, "NFCI", "Conditions financières (NFCI, Fed de Chicago ; sous 0 = souples)", "", 3),
           fred_line(d, "BAMLH0A0HYM2", "Écart de crédit high yield US"), fred_line(d, "SOFR", "SOFR"), fred_line(d, "GVZCLS", "Volatilité de l'or (GVZ)", "", 1)]
    for cc, lab in (("us", "États-Unis"), ("eu", "Zone euro")):
        cv = (d.get("curves") or {}).get(cc) or {}
        try:
            t = cv["tenors"]
            parts = []
            for tl in ("2A", "10A"):
                i = t.index(tl)
                parts.append("%s %s %% (1 sem. %s, 1 mois %s)" % (tl, fnum(cv["now"]["v"][i], 2), fnum(cv["w1"]["v"][i], 2), fnum(cv["m1"]["v"][i], 2)))
            out.append("- Courbe %s : %s%s" % (lab, " ; ".join(parts), tagl(cv.get("src") or "Trésor US / BCE", (cv.get("now") or {}).get("d"), "dernière observation")))
        except Exception:
            out.append("- Courbe %s : %s" % (lab, ND))
    return out


def pricing_lines(d):
    """Anticipations de taux des 8 banques centrales (Central Bank Watch, calcul à partir des contrats à terme de taux courts),
    comparées à la semaine précédente (historique du robot). Rien n'est estimé par l'IA."""
    cp = d.get("cbprob") or {}
    b, hist = cp.get("b") or {}, cp.get("hist") or {}
    out = []
    pol = d.get("policy") or {}
    for cur in ("USD", "EUR", "GBP", "JPY", "CAD", "CHF", "AUD", "NZD"):
        nm = CB_NAMES[cur]
        p = pol.get(cur) or {}
        rate = "taux directeur %s %% (précédent %s %%, dernier changement le %s)" % (fnum(p.get("v"), 3), fnum(p.get("prev"), 3), p.get("since") or "?") if isinstance(p.get("v"), (int, float)) else "taux directeur : " + ND
        x = b.get(cur)
        if not x or not x.get("what") or not isinstance(x.get("p"), (int, float)):
            out.append("- %s : %s ; anticipations de marché : %s" % (nm, rate, ND))
            continue
        path = x.get("path") or []
        steps = " ; ".join("%s : taux attendu %s %% (hausse %s %%, maintien %s %%, baisse %s %%)" % (s.get("d"), fnum(s.get("rate"), 2), fnum(s.get("up"), 1), fnum(s.get("same"), 1), fnum(s.get("down"), 1)) for s in path[:4])
        h = [y for y in (hist.get(cur) or []) if y.get("meet") == x.get("meet")]
        wk = None
        if h:
            lim = (NOW - timedelta(days=7)).strftime("%Y-%m-%d")
            old = [y for y in h if y.get("d", "") <= lim] or h[:1]
            wk = old[-1]
        chg = ""
        if wk:
            chg = " ; il y a une semaine (%s) : %s à %s %%, taux attendu dans 6 mois %s %% contre %s %% aujourd'hui" % (
                wk.get("d"), wk.get("what"), fnum(wk.get("p"), 1), fnum(wk.get("r6"), 2), fnum((h[-1] if h else {}).get("r6"), 2))
        out.append("- %s : %s ; prochaine réunion %s : scénario le plus probable « %s » à %s %%%s ; chemin : %s%s" % (
            nm, rate, x.get("meet"), x.get("what"), fnum(x.get("p"), 1), chg, steps or ND, tagl("Central Bank Watch (contrats à terme de taux courts)", x.get("asof"), etat_of(x.get("asof"), 2))))
    zq = d.get("zq") or {}
    if zq:
        parts = []
        for k in [m for m in sorted(zq) if m >= NOW.strftime("%Y-%m")][:4]:
            v = zq[k]
            if isinstance(v.get("p"), (int, float)):
                parts.append("%s : %s (taux implicite %s %%)" % (k, fnum(v["p"], 3), fnum(100 - v["p"], 3)))
        out.append("- Contrats à terme fed funds (CBOT) : %s%s" % (" ; ".join(parts), tagl("CME/CBOT via Yahoo", (zq[sorted(zq)[0]].get("t") or "")[:10], "différé")))
    else:
        out.append("- Contrats à terme fed funds : " + ND)
    fed = (d.get("drv_engine") or {}).get("fed") or {}
    if fed.get("now") is not None:
        out.append("- Taux moyen attendu sur les 3 prochains mois (fed funds) : %s %% ; variation 1 séance %s pb, 5 séances %s pb%s" % (fnum(fed["now"], 3), fnum(fed.get("ch1"), 1), fnum(fed.get("ch5"), 1), tagl("calcul du terminal (contrats ZQ)", (fed.get("asof") or "")[:10], "différé")))
    ks = (d.get("markets") or {}).get("kalshi") or []
    nxt = sorted([x for x in ks if x.get("s") == "KXFEDDECISION" and x.get("close")], key=lambda x: x["close"])
    if nxt:
        first = nxt[0]["close"]
        out.append("- Marché de prédiction Kalshi, décision Fed du %s : %s%s" % (first, " ; ".join("%s %s %%" % (x.get("o"), fnum(x["p"] * 100, 1)) for x in nxt if x["close"] == first and isinstance(x.get("p"), (int, float))),
                                                                              tagl("Kalshi", str(first)[:10], "temps réel au passage du robot")))
    pj = (d.get("projections") or {}).get("fed") or {}
    try:
        rows = pj["median"]["rows"]
        yrs = pj["median"]["years"]
        out.append("- Projections médianes de la Fed (%s) : %s" % (pj.get("date"), " ; ".join("%s %s" % (k, ", ".join("%s=%s" % (y, fnum(v, 2)) for y, v in zip(yrs, rows[k]["v"]))) for k in rows)))
    except Exception:
        out.append("- Projections de la Fed : " + ND)
    return out


def macro_data_lines(d, react=None):
    """Publications des 10 derniers jours (8 devises, importance forte) : réel, prévu, précédent, écart calculé."""
    out, lim = [], NOW - timedelta(days=10)
    for e in (d.get("calendar") or {}).get("events") or []:
        t = parse_ts(e.get("d"))
        if t and lim <= t <= NOW and e.get("i") == "High" and e.get("a") not in (None, ""):
            out.append("- %s | %s | %s | réel %s | prévu %s | précédent %s | écart : %s | révision : %s%s" % (
                utc_min(e.get("d")).replace("T", " "), e.get("c"), e.get("t"), e.get("a"), e.get("f") or ND, e.get("p") or ND, surprise(e),
                e.get("r") or "non publiée par la source", tagl("calendrier économique (Forex Factory / TradingView)", utc_min(e.get("d"))[:10], "publié")))
    for k, lab in (("us_cpi", "Inflation US a/a"), ("us_core", "Inflation sous-jacente US a/a"), ("us_pce", "PCE US a/a"), ("us_pce_core", "PCE sous-jacent US a/a"), ("us_unemp", "Chômage US"), ("us_nfp", "Créations d'emplois US (k)")):
        v = (d.get("derived") or {}).get(k)
        out.append("- %s : %s" % (lab, "%s (précédent %s)%s" % (fnum(v["v"], 2), fnum(v.get("prev"), 2), tagl("BLS / BEA", v.get("asof"), etat_of(v.get("asof"), 40))) if isinstance(v, dict) and isinstance(v.get("v"), (int, float)) else ND))
    for k, v in (d.get("core") or {}).items():
        if isinstance(v, dict) and isinstance(v.get("v"), (int, float)):
            out.append("- Inflation sous-jacente %s : %s %%%s" % (k, fnum(v["v"], 2), tagl(v.get("src") or "OCDE / instituts nationaux", v.get("asof"), etat_of(v.get("asof"), 45))))
    for k, v in (d.get("oecd") or {}).items():
        if isinstance(v, dict) and isinstance(v.get("v"), (int, float)):
            out.append("- Inflation %s : %s %%%s" % (k.replace("cpi_", ""), fnum(v["v"], 2), tagl("OCDE", v.get("asof"), etat_of(v.get("asof"), 45))))
    ism = ((d.get("ism") or {}).get("series") or {})
    for sk, lab in (("manuf.pmi", "ISM manufacturier"), ("serv.pmi", "ISM services")):
        L = [x for x in ism.get(sk) or [] if x.get("a") is not None]
        if L:
            x = L[-1]
            out.append("- %s : %s (prévu %s, précédent %s)%s" % (lab, x.get("a"), x.get("f"), x.get("p"), tagl("ISM", (x.get("d") or "")[:10], "publié")))
    for k, v in (d.get("spg_pmi") or {}).items():
        if isinstance(v, dict) and v.get("label"):
            out.append("- %s : %s%s" % (v["label"], v["v"] if v.get("v") is not None else ND, tagl("S&P Global", v.get("date"), "publié")))
    sp = (react or {}).get("_surprises")
    if sp:
        out.extend(sp)
    return out


def gold_lines(d):
    out = []
    c = (d.get("cot2") or {}).get("XAU") or {}
    g = (c.get("g") or {})
    for k, lab in (("mm", "gestionnaires de fonds (spéculatifs)"), ("swap", "banques (swap dealers)"), ("prod", "producteurs")):
        x = g.get(k)
        if isinstance(x, dict):
            out.append("- COT or, %s : net %s contrats (semaine précédente %s, moyenne 4 semaines %s), rang sur 3 ans %s/100%s" % (lab, x.get("net"), x.get("prev"), x.get("net4", "n.d."), x.get("pct3y", "n.d."), tagl("CFTC", c.get("date"), "hebdomadaire, positions du mardi")))
    if not g:
        out.append("- COT or détaillé : " + ND)
    snap = (d.get("goldetf") or {}).get("snap") or {}
    for k, lab in (("GLD_nq", "GLD"), ("IAU_nq", "IAU")):
        L = [x for x in snap.get(k) or [] if isinstance(x.get("aum"), (int, float))]
        if len(L) >= 2:
            a = L[-1]["aum"]
            w = L[-6]["aum"] if len(L) >= 6 else L[0]["aum"]
            m = L[-21]["aum"] if len(L) >= 21 else L[0]["aum"]
            out.append("- Parts en circulation du fonds or %s (chiffre publié par l'émetteur ; hausse = entrées d'argent) : variation sur 5 jours %s %%, sur 20 jours %s %%%s" % (lab, fnum((a / w - 1) * 100 if w else None, 2), fnum((a / m - 1) * 100 if m else None, 2), tagl("émetteur du fonds", L[-1].get("d"), etat_of(L[-1].get("d"), 4))))
        else:
            out.append("- Flux du fonds or %s : %s" % (lab, ND))
    cb = (d.get("cbgold") or {}).get("c") or {}
    moves = []
    for a3, v in cb.items():
        h = [x for x in v.get("h") or [] if isinstance(x[1], (int, float))]
        if len(h) >= 4:
            moves.append((h[-1][1] - h[-4][1], v.get("n", a3), h[-1][0]))
    moves.sort(reverse=True)
    if moves:
        out.append("- Réserves d'or des banques centrales, variation sur 3 mois (tonnes) : plus gros achats %s ; plus grosses ventes %s%s" % (
            ", ".join("%s %+.1f t" % (n, x) for x, n, _ in moves[:4] if x > 0) or "aucun", ", ".join("%s %+.1f t" % (n, x) for x, n, _ in moves[-3:] if x < 0) or "aucune",
            tagl((d.get("cbgold") or {}).get("src", "FMI")[:40], (d.get("cbgold") or {}).get("asof"), "mensuel, publié avec retard")))
    else:
        out.append("- Achats d'or des banques centrales : " + ND)
    ge = (d.get("gold_extra") or {})
    if (ge.get("sge") or {}).get("prem") is not None:
        out.append("- Prime de l'or à Shanghai (SGE) : %s%s" % (ge["sge"].get("prem"), tagl("SGE", ge["sge"].get("d"), "dernière observation")))
    return out


def drivers_engine_lines(d):
    de = d.get("drv_engine") or {}
    if not de:
        return ["- Moteur de drivers du terminal : " + ND]
    dn = next((t.get("n") for t in de.get("themes") or [] if t.get("id") == de.get("dominant")), de.get("dominant"))
    out = ["- Thème dominant mesuré par le terminal : %s%s" % (dn, tagl("moteur de drivers du terminal", (de.get("asof") or "")[:16], "calcul du robot"))]
    for t in (de.get("themes") or [])[:6]:
        out.append("- Thème « %s » : statut %s, score %s, confiance %s %%, sens : %s. Mécanisme : %s Invalidation : %s" % (t.get("n"), t.get("status"), t.get("score"), t.get("conf"), t.get("dirt"), t.get("mech", ""), t.get("inval", "")))
    for a, v in (de.get("assets") or {}).items():
        tops = v.get("top") or []
        if tops:
            out.append("- Moteurs mesurés pour %s : %s" % (a, " ; ".join("%s (poids %s, %s, %s)" % (x.get("n"), x.get("w"), x.get("status"), x.get("dirt")) for x in tops[:4])))
    for c in (de.get("changes") or [])[:8]:
        out.append("- Changement détecté le %s : %s" % ((c.get("t") or "")[:16], c.get("x")))
    return out


def geo_struct_lines(d):
    """Géopolitique avec le statut de la source : confirmé (source officielle ou agence), déclaration, presse générale."""
    out = geo_lines(d)
    g = d.get("geo") or {}
    for x in (g.get("news") or [])[:12]:
        src = x.get("src") or ""
        st = "confirmé (agence ou source officielle)" if re.match(r"(Reuters|AP|AFP|Bloomberg|Associated Press|White House|State Department|UN |Treasury|Council of the EU|European Commission|FCDO)", src) else "à confirmer (presse)"
        out.append("- Titre géopolitique (%s, %s) — statut : %s : %s" % (src or "source ?", (x.get("d") or x.get("ts") or "")[:16], st, x.get("t")))
    sh = d.get("shipping") or {}
    if sh.get("c"):
        try:
            out.append("- Trafic des détroits (PortWatch, FMI) : %s%s" % (" ; ".join("%s %s navires/jour" % (k, (v.get("n") if isinstance(v, dict) else v)) for k, v in list(sh["c"].items())[:6]), tagl("IMF PortWatch", sh.get("asof"), "différé de quelques jours")))
        except Exception:
            pass
    return out


def build_veille_context(d, cfg, react=None):
    loc = NOW + timedelta(hours=1)
    blocks = [
        ("DATE ET RÈGLES DE LECTURE", ["Maintenant : %s UTC (%s à Kinshasa). Données du robot générées le %s." % (iso(NOW), loc.strftime("%Y-%m-%d %H:%M"), d.get("generated")),
                                       "Chaque ligne indique sa source, sa date et son état. « %s » = la donnée manque : ne jamais la remplacer par une estimation." % ND]),
        ("MARCHÉS (clôtures et variations)", markets_lines(d)),
        ("RENDEMENTS, TAUX RÉELS, INFLATION ANTICIPÉE, CONDITIONS FINANCIÈRES", yields_lines(d)),
        ("BANQUES CENTRALES : TAUX ET ANTICIPATIONS DU MARCHÉ (PRICING)", pricing_lines(d)),
        ("DONNÉES ÉCONOMIQUES (10 derniers jours et dernières valeurs)", macro_data_lines(d, react)),
        ("OR : POSITIONNEMENT, FONDS, BANQUES CENTRALES", gold_lines(d)),
        ("POSITIONNEMENT ET SENTIMENT (toutes devises)", positioning_lines(d) + ["- COT %s (fonds à levier, %s) : net %s (semaine précédente %s), rang sur 3 ans %s/100" % (k, v.get("date"), v.get("net"), v.get("prev_net"), v.get("pctl")) for k, v in (d.get("cot") or {}).items() if isinstance(v, dict) and k in ("CAD", "AUD", "NZD", "CHF", "US10", "WTI", "BTC", "SPX")]),
        ("MOTEUR DE DRIVERS DU TERMINAL (mesures, pas des opinions)", drivers_engine_lines(d)),
        ("GÉOPOLITIQUE ET ÉNERGIE", geo_struct_lines(d)),
        ("BANQUES CENTRALES : COMMUNIQUÉS ET DISCOURS", cb_lines(d)),
        ("BUDGETS, DETTE, ZONE EURO", budget_lines(d)),
        ("NOTES DE BANQUES (presse)", bank_view_lines(d)),
        ("TITRES RÉCENTS", headline_lines(d, hours=72, n_urgent=25, n_other=15)),
        ("CALENDRIER DES 7 PROCHAINS JOURS (heure UTC)", ["- " + ev_line(e) for t, e in upcoming_events(d, cfg, 24 * 7)][:60]),
    ]
    return "\n\n".join("## %s\n%s" % (t, "\n".join(l) if l else "(%s)" % ND) for t, l in blocks)


def surprise_lines():
    """Indice de surprise du terminal (data/surprises.json) s'il existe."""
    sp = load_json(os.path.join(ROOT, "data", "surprises.json"), {})
    out = []
    for k, v in (sp.get("idx") or sp.get("index") or {}).items():
        if isinstance(v, dict) and isinstance(v.get("v"), (int, float)):
            out.append("- Indice de surprise économique %s : %s%s" % (k, fnum(v["v"], 2), tagl("calcul du terminal (réel contre prévu)", v.get("d") or v.get("asof"), "calcul")))
    return out


SYSTEM_VEILLE = SYSTEM + """
MÉTHODE D'ANALYSTE MACRO (desk institutionnel) :
8. Le marché réagit à l'écart entre attentes et réalité, aux changements d'anticipations de politique monétaire, au narratif dominant, aux différentiels de taux et au repositionnement. Ta question centrale : qu'est-ce qui change réellement dans la perception du marché, et avec quelles conséquences sur les actifs ?
9. Avant de juger un événement, regarde le PRICING fourni (probabilités, chemin de taux, comparaison avec la semaine précédente) : une décision conforme à ce qui est intégré n'est pas un catalyseur directionnel. Distingue ce qui est intégré, ce qui serait une surprise, ce qui provoquerait un repricing, ce qui invaliderait le narratif. Pas de pricing dans le contexte = écris « Donnée non disponible », n'invente jamais de probabilité.
10. Ne lis jamais un indicateur isolément : relie inflation, emploi, croissance, taux réels, dollar et pricing.
11. Classe tout changement de narratif : « sentiment » (passager), « correction_technique », « anticipations_monetaires », « changement_de_regime ». Le changement de régime exige plusieurs preuves concordantes et durables ; sinon tu ne le déclares pas.
12. MÉMOIRE : le narratif et les biais précédents te sont donnés. Tu dis explicitement si chaque biais est conservé, renforcé, réduit ou invalidé, et pourquoi, avec des faits du contexte. Tu ne présentes jamais le nouveau narratif comme s'il avait toujours existé.
13. Or : identifie le mécanisme qui DOMINE (taux réels, dollar, Fed, inflation, pétrole, géopolitique, banques centrales, flux des fonds, positionnement). Ne conclus jamais « tensions géopolitiques donc l'or monte » : un soutien refuge peut être dominé par une pression monétaire.
14. Géopolitique : distingue fait confirmé, déclaration, hypothèse et rumeur (le statut de chaque titre t'est donné) ; décris la transmission (énergie → inflation → banques centrales → devises, or, obligations).
15. Scénarios : conditions, actifs, mécanisme, confirmations, invalidation. Aucune probabilité sauf celles du contexte (pricing, Kalshi, Polymarket), en citant la source.
16. Biais fondamental ≠ direction immédiate du prix : un actif peut être haussier sur le fond et baissier à court terme ; dis-le.
17. Le lecteur exécute en M15 à H4 : sépare contexte de la semaine, biais du jour, catalyseurs intraday, confirmations, invalidation. Jamais de signal d'achat ou de vente.
18. Qualité avant quantité : pas de répétition, pas d'énumération sans interprétation. Chaque donnée citée reprend sa date si elle n'est pas du jour."""

NARR_SCHEMA = """"narratif": {"dominant": "le narratif dominant actuel, 2 à 3 phrases", "precedent": "le narratif précédent (reprends celui de la MÉMOIRE s'il existe, sinon décris celui des semaines passées d'après le contexte)", "declencheur": "ce qui a provoqué l'évolution (ou « pas d'évolution »)", "type_changement": "aucun|sentiment|correction_technique|anticipations_monetaires|changement_de_regime", "justification_type": "pourquoi ce classement, avec des faits", "renforce": ["2 à 4 facteurs qui renforcent le narratif"], "fragilise": ["2 à 4 facteurs qui le fragilisent"], "surveille": ["ce que le marché surveille"], "pourrait_changer": ["événements susceptibles de changer le narratif"], "regime": "régime macro actuel (croissance, inflation, politique monétaire) en 1 à 2 phrases"}"""

BIAS_ITEM = """{"instrument": "nom exact de la liste", "biais": "haussier|baissier|neutre", "statut": "nouveau|conservé|renforcé|réduit|invalidé", "pourquoi_statut": "1 phrase : pourquoi ce statut par rapport au biais précédent", "contexte": "2 phrases : contexte fondamental", "haussiers": ["1 à 3 facteurs"], "baissiers": ["1 à 3 facteurs"], "catalyseurs": ["1 à 3 événements du calendrier"], "sensibilites": {"banques_centrales": "1 phrase", "rendements": "1 phrase", "dollar": "1 phrase"}, "narratif": "1 phrase", "invalidation": "ce qui invaliderait ce biais", "direction_prix": "1 phrase : la direction récente du prix, distincte du biais fondamental", "horizon": {"semaine": "1 phrase", "jour": "1 phrase", "intraday": "catalyseurs et confirmations utiles en M15-H4, 1 phrase"}}"""

WEEKLY_A = """Rédige la PREMIÈRE PARTIE de la VEILLE FONDAMENTALE HEBDOMADAIRE (parties 1 à 7). Schéma JSON exact :
{"synthese": {"situation_mondiale": "3 à 4 phrases", "narratif": "1 à 2 phrases", "regime": "1 phrase", "risques": ["2 à 4 facteurs de risque"], "catalyseurs": ["3 à 5 catalyseurs majeurs de la semaine, pris dans le calendrier, avec date et heure UTC"], "divergences": ["2 à 3 divergences entre anticipations du marché et fondamentaux"]},
 %s,
 "regime": {"actuel": "2 phrases", "evolution": "ce qui évolue et à quelle vitesse", "preuves": ["faits qui appuient ce diagnostic"]},
 "marches": {"resume": "2 à 3 phrases sur la semaine écoulée", "points": ["3 à 6 mouvements importants avec leur cause probable"]},
 "banques_centrales": [{"banque": "Fed|BCE|BoE|BoJ|BoC|BNS|RBA|RBNZ", "taux": "taux directeur du contexte", "derniere_decision": "décision et date", "orientation": "restrictive|neutre|accommodante et pourquoi", "declarations": "dernières déclarations du contexte ou « Donnée non disponible »", "pricing": "probabilités de la prochaine réunion (contexte) ou « Donnée non disponible »", "evolution_pricing": "par rapport à la semaine précédente", "ecart_discours_marche": "1 phrase"}],
 "divergences_monetaires": "2 à 3 phrases sur les divergences entre banques centrales et leur effet sur les devises",
 "donnees": [{"publication": "nom, pays, date", "reel": "...", "prevu": "...", "precedent": "...", "revision": "... ou non publiée", "surprise": "au-dessus|conforme|en dessous", "interpretation": "1 à 2 phrases", "consequence_monetaire": "1 phrase", "transmission": "actifs touchés et sens"}],
 "rendements_dollar": {"lecture": "3 à 4 phrases : 2 ans, 10 ans, taux réels, inflation anticipée, DXY, différentiels", "integre": ["ce qui est déjà intégré dans les prix"], "surprises_potentielles": ["ce qui serait une surprise"], "repricing": ["ce qui provoquerait un repricing"]}}
Contraintes : les 8 banques centrales, dans cet ordre ; 5 à 10 publications parmi les plus importantes des 10 derniers jours.""" % NARR_SCHEMA

WEEKLY_B = """Rédige la DEUXIÈME PARTIE de la VEILLE (parties 8 à 12). La première partie (ci-dessous) fixe le narratif : reste cohérent avec elle. Schéma JSON exact :
{"or": {"synthese": "3 à 4 phrases", "mecanismes": [{"facteur": "dollar|taux réels|rendements 2 et 10 ans|Fed|inflation|banques centrales|fonds ETF|positionnement CFTC|géopolitique|valeur refuge|pétrole|conditions financières", "etat": "ce que dit le contexte (chiffre et date)", "effet": "soutien|pression|neutre", "poids": "fort|moyen|faible"}], "mecanisme_dominant": "lequel domine et pourquoi (2 phrases)", "transmissions": ["2 à 3 chaînes « cause → effet » (ex. pétrole → inflation anticipée → taux réels → or)"], "biais": "haussier|baissier|neutre", "direction_prix": "1 phrase", "invalidation": "1 à 2 phrases"},
 "devises": [{"devise": "EUR|GBP|JPY|CAD|AUD|NZD|CHF", "lecture": "2 à 3 phrases : banque centrale, données, différentiel de taux avec les États-Unis", "facteur_cle": "1 phrase"}],
 "geopolitique": [{"sujet": "...", "faits_confirmes": ["..."], "declarations_ou_rumeurs": ["... avec leur statut"], "acteurs": "...", "evolution": "1 phrase", "consequences": {"economie": "...", "matieres_premieres": "...", "inflation": "...", "banques_centrales": "...", "devises_or_obligations": "..."}}],
 "calendrier": [{"quand": "date et heure UTC du calendrier", "evenement": "...", "devise": "...", "enjeu": "1 phrase : pourquoi il compte vu le pricing", "deja_integre": "ce que le marché attend déjà"}],
 "scenarios": [{"evenement": "événement majeur de la semaine", "haussier": {"conditions": "...", "actifs": "...", "mecanisme": "...", "confirmations": "...", "invalidation": "..."}, "baissier": {"conditions": "...", "actifs": "...", "mecanisme": "...", "confirmations": "...", "invalidation": "..."}, "neutre": {"conditions": "...", "actifs": "...", "mecanisme": "...", "confirmations": "...", "invalidation": "..."}}]}
Contraintes : 1 à 4 sujets géopolitiques, ceux qui touchent vraiment les marchés ; 5 à 10 événements du calendrier ; 2 à 4 scénarios d'événements majeurs ; « haussier » et « baissier » s'entendent pour le dollar, sauf mention contraire dans « actifs »."""

WEEKLY_C = """Rédige la TROISIÈME PARTIE de la VEILLE (parties 13 à 15). Les deux premières parties (ci-dessous) fixent le narratif et l'analyse : reste cohérent. Schéma JSON exact :
{"biais": [%s],
 "invalidation_generale": ["3 à 5 conditions qui invalideraient le narratif dominant"],
 "conclusion": {"lecture": "3 à 4 phrases", "points_de_surveillance": ["4 à 6 points précis, datés quand c'est un événement"], "prudence": "1 phrase"}}
Contraintes : un élément de « biais » pour CHACUN de ces 14 instruments, dans cet ordre : %s.""" % (BIAS_ITEM, ", ".join(INSTRUMENTS))

UPDATE_SCHEMA = """Rédige une MISE À JOUR de la veille : de nouvelles informations sont arrivées depuis la dernière analyse. Schéma JSON exact :
{"nouvelles_infos": ["2 à 6 informations nouvelles depuis la dernière mise à jour (listées dans « DEPUIS LA DERNIÈRE ANALYSE »), avec date et heure"],
 "comparaison": "3 à 4 phrases : ces informations confirment-elles ou contredisent-elles le narratif précédent ? qu'est-ce qui change dans le pricing ?",
 %s,
 "biais": [{"instrument": "nom exact", "biais": "haussier|baissier|neutre", "statut": "conservé|renforcé|réduit|invalidé", "pourquoi_statut": "1 phrase appuyée sur un fait nouveau ou sur l'absence de fait nouveau"}],
 "conclusion": "2 phrases : ce qu'il faut retenir, sans considérer un retournement comme confirmé s'il ne l'est pas",
 "a_surveiller": ["2 à 4 points précis"]}
Contraintes : un élément de « biais » pour chacun de ces instruments : %s.""" % (NARR_SCHEMA, ", ".join(INSTRUMENTS))


def narr_memory_text(nar):
    cur = (nar or {}).get("courant") or {}
    if not cur:
        return "## MÉMOIRE DU NARRATIF\n(aucune : c'est la première analyse ; le champ « statut » vaut « nouveau » pour chaque biais)"
    n = cur.get("narratif") or {}
    lines = ["## MÉMOIRE DU NARRATIF (dernière analyse : %s, %s)" % (cur.get("gen"), cur.get("source")),
             "- Narratif dominant : %s" % n.get("dominant"), "- Régime : %s" % n.get("regime"), "- Type du dernier changement : %s" % n.get("type_changement"),
             "- Ce que le marché surveillait : %s" % " | ".join(n.get("surveille") or [])]
    for k, v in (cur.get("biais") or {}).items():
        lines.append("- Biais précédent %s : %s (%s)" % (k, v.get("biais"), v.get("pourquoi") or ""))
    for h in ((nar or {}).get("historique") or [])[-5:]:
        lines.append("- Historique %s (%s) : %s → %s" % (h.get("t"), h.get("type"), (h.get("avant") or "")[:140], (h.get("apres") or "")[:140]))
    return "\n".join(lines)


def since_text(d, since):
    """Ce qui est nouveau depuis la dernière analyse : publications sorties, titres urgents, pricing."""
    t0 = parse_ts(since) or (NOW - timedelta(hours=24))
    ev = ["- " + ev_line(e) + " | écart : " + surprise(e) for e in (d.get("calendar") or {}).get("events") or []
          if (parse_ts(e.get("d")) or t0) > t0 and parse_ts(e.get("d")) <= NOW and e.get("i") == "High" and e.get("a") not in (None, "")]
    hl = ["- [%s %s] %s" % ((x.get("ts") or "")[5:16].replace("T", " "), x.get("src", ""), x.get("t")) for x in (d.get("flash") or []) if x.get("u") and (parse_ts(x.get("ts")) or t0) > t0][:15]
    ch = ["- %s : %s" % ((c.get("t") or "")[:16], c.get("x")) for c in ((d.get("drv_engine") or {}).get("changes") or []) if (parse_ts(c.get("t")) or t0) > t0][:8]
    return "## DEPUIS LA DERNIÈRE ANALYSE (%s)\nPublications :\n%s\nTitres urgents :\n%s\nChangements mesurés par le moteur de drivers :\n%s" % (
        iso(t0), "\n".join(ev) or "(aucune)", "\n".join(hl) or "(aucun)", "\n".join(ch) or "(aucun)")


def bias_map(lst):
    out = {}
    for b in lst or []:
        k = str(b.get("instrument") or "").strip()
        if k:
            out[k] = {"biais": b.get("biais"), "statut": b.get("statut"), "pourquoi": b.get("pourquoi_statut") or b.get("contexte") or ""}
    return out


def narr_record(nar, source, narratif, biais, stamp):
    """Mémoire : le script compare avec l'état précédent et AJOUTE une entrée datée (le passé n'est jamais réécrit)."""
    prev = (nar.get("courant") or {})
    pn = (prev.get("narratif") or {}).get("dominant")
    pb = prev.get("biais") or {}
    changes = []
    for k, v in biais.items():
        a = (pb.get(k) or {}).get("biais")
        if a != v.get("biais") or v.get("statut") in ("renforcé", "réduit", "invalidé"):
            changes.append({"instrument": k, "avant": a, "apres": v.get("biais"), "statut": v.get("statut"), "pourquoi": v.get("pourquoi")})
    entry = {"t": stamp, "source": source, "type": (narratif or {}).get("type_changement"), "declencheur": (narratif or {}).get("declencheur"),
             "avant": pn, "apres": (narratif or {}).get("dominant"), "biais": changes}
    nar.setdefault("historique", []).append(entry)
    nar["historique"] = nar["historique"][-80:]
    nar["courant"] = {"gen": stamp, "source": source, "narratif": narratif, "biais": biais}
    return entry


def veille_mock(kind):
    t = "[TEST] "
    nar = {"dominant": t + "Narratif", "precedent": t + "Précédent", "declencheur": t + "Déclencheur", "type_changement": "aucun", "justification_type": t, "renforce": [t], "fragilise": [t], "surveille": [t], "pourrait_changer": [t], "regime": t + "Régime"}
    if kind == "veille_a":
        return {"synthese": {"situation_mondiale": t, "narratif": t, "regime": t, "risques": [t], "catalyseurs": [t], "divergences": [t]}, "narratif": nar, "regime": {"actuel": t, "evolution": t, "preuves": [t]},
                "marches": {"resume": t, "points": [t]}, "banques_centrales": [{"banque": b, "taux": t, "derniere_decision": t, "orientation": t, "declarations": t, "pricing": t, "evolution_pricing": t, "ecart_discours_marche": t} for b in CB_NAMES.values()],
                "divergences_monetaires": t, "donnees": [{"publication": t, "reel": t, "prevu": t, "precedent": t, "revision": t, "surprise": "conforme", "interpretation": t, "consequence_monetaire": t, "transmission": t}],
                "rendements_dollar": {"lecture": t, "integre": [t], "surprises_potentielles": [t], "repricing": [t]}}
    if kind == "veille_b":
        sc = {"conditions": t, "actifs": t, "mecanisme": t, "confirmations": t, "invalidation": t}
        return {"or": {"synthese": t, "mecanismes": [{"facteur": "dollar", "etat": t, "effet": "pression", "poids": "fort"}], "mecanisme_dominant": t, "transmissions": [t], "biais": "neutre", "direction_prix": t, "invalidation": t},
                "devises": [{"devise": c, "lecture": t, "facteur_cle": t} for c in ("EUR", "GBP", "JPY", "CAD", "AUD", "NZD", "CHF")], "geopolitique": [{"sujet": t, "faits_confirmes": [t], "declarations_ou_rumeurs": [t], "acteurs": t, "evolution": t, "consequences": {"economie": t, "matieres_premieres": t, "inflation": t, "banques_centrales": t, "devises_or_obligations": t}}],
                "calendrier": [{"quand": "2026-12-09 19:00", "evenement": t, "devise": "USD", "enjeu": t, "deja_integre": t}], "scenarios": [{"evenement": t, "haussier": sc, "baissier": sc, "neutre": sc}]}
    if kind == "veille_c":
        return {"biais": [{"instrument": i, "biais": "neutre", "statut": "nouveau", "pourquoi_statut": t, "contexte": t, "haussiers": [t], "baissiers": [t], "catalyseurs": [t], "sensibilites": {"banques_centrales": t, "rendements": t, "dollar": t}, "narratif": t, "invalidation": t, "direction_prix": t, "horizon": {"semaine": t, "jour": t, "intraday": t}} for i in INSTRUMENTS],
                "invalidation_generale": [t], "conclusion": {"lecture": t, "points_de_surveillance": [t], "prudence": t}}
    return {"nouvelles_infos": [t], "comparaison": t, "narratif": nar, "biais": [{"instrument": i, "biais": "neutre", "statut": "conservé", "pourquoi_statut": t} for i in INSTRUMENTS], "conclusion": t, "a_surveiller": [t]}


def run_veille(run, d, cfg, react, kind, nar, stamp):
    """kind = « hebdo » (3 appels) ou « maj » (1 appel). Retourne True si la mémoire a changé."""
    react = dict(react or {})
    react["_surprises"] = surprise_lines()
    ctx = build_veille_context(d, cfg, react)
    mem = narr_memory_text(nar)
    if kind == "hebdo":
        parts, bad_all = {}, []
        for k, schema, extra in (("veille_a", WEEKLY_A, ""), ("veille_b", WEEKLY_B, "a"), ("veille_c", WEEKLY_C, "ab")):
            prev = "\n\n# PARTIES DÉJÀ RÉDIGÉES\n" + json.dumps({x: parts[x] for x in parts}, ensure_ascii=False) if extra else ""
            prompt = "%s\n\n%s%s\n\n# CONTEXTE\n%s" % (schema, mem, prev, ctx)
            if MOCK:
                run.state["calls"] += 1
                r = (veille_mock(k), "mock", [])
            else:
                r = run.generate(k, "strong", SYSTEM_VEILLE, prompt, ctx + "\n" + mem)
            if not r:
                print("Veille hebdomadaire interrompue à la partie %s (%s)" % (k, run.stop or "réponse invalide"))
                return False
            obj, model, bad = r
            parts[k] = obj
            bad_all += [b for b in bad if b not in bad_all]
        rep = {"gen": stamp, "semaine": "%d-S%02d" % (NOW + timedelta(hours=4)).isocalendar()[:2], "model": model, "a_verifier": bad_all[:12], "donnees_du": d.get("generated")}
        for p in parts.values():
            rep.update(p)
        biais = bias_map(rep.get("biais"))
        entry = narr_record(nar, "veille hebdomadaire", rep.get("narratif"), biais, stamp)
        rep["changements"] = entry["biais"]
        nar["hebdo"] = rep
        nar["majs"] = []
        return True
    prompt = "%s\n\n%s\n\n%s\n\n# CONTEXTE\n%s" % (UPDATE_SCHEMA, mem, since_text(d, (nar.get("courant") or {}).get("gen")), ctx)
    r = (veille_mock("maj"), "mock", []) if MOCK else run.generate("veille_maj", "strong", SYSTEM_VEILLE, prompt, ctx + "\n" + mem)
    if MOCK:
        run.state["calls"] += 1
    if not r:
        return False
    obj, model, bad = r
    obj.update({"gen": stamp, "model": model, "a_verifier": bad})
    biais = bias_map(obj.get("biais"))
    entry = narr_record(nar, "mise à jour", obj.get("narratif"), biais, stamp)
    obj["changements"] = entry["biais"]
    nar["majs"] = ([obj] + (nar.get("majs") or []))[:10]
    return True


def veille_due(d, nar, state):
    """Hebdo : une par semaine, écrite à partir du dimanche 20 h UTC (pour la semaine qui vient) ; manquante = rattrapée.
    Mise à jour : après une publication majeure sortie depuis la dernière analyse, au plus toutes les 3 h et 4 fois par jour."""
    wk = "%d-S%02d" % (NOW + timedelta(hours=4)).isocalendar()[:2]
    heb = (nar.get("hebdo") or {})
    if heb.get("semaine") != wk and NOW.weekday() != 5 and not (NOW.weekday() == 6 and NOW.hour < 20):
        return "hebdo"
    if "veille" in FORCE:
        return "hebdo"
    if "lite" in str(heb.get("model") or "") and NOW.weekday() != 5:   # rapport écrit par un modèle léger (avant le 8 déc. 2026) : réécrit par un modèle fort
        return "hebdo"
    last = parse_ts((nar.get("courant") or {}).get("gen"))
    if not last or NOW - last < timedelta(hours=3) or state.get("majs_today", 0) >= 4:
        return "maj" if "veille_maj" in FORCE else None
    for e in (d.get("calendar") or {}).get("events") or []:
        t = parse_ts(e.get("d"))
        if t and last < t <= NOW - timedelta(minutes=5) and e.get("i") == "High" and e.get("a") not in (None, "") and MAJOR_RX.search(e.get("t") or ""):
            return "maj"
    return "maj" if "veille_maj" in FORCE else None



# ----------------------------------------------------------------------------------------------------------------
#  13 déc. 2026 : analyse IA des positions (pages COT et Particuliers, vue « Tableau »)
#  Le script prépare tous les chiffres (positions, variations, niveaux, prix) ; l'IA ne fait que les expliquer.
# ----------------------------------------------------------------------------------------------------------------
COT_HIST_PATH = os.environ.get("AI_COTH", os.path.join(ROOT, "data", "cot-history.json"))
# code COT, nom, clé des clôtures du robot, sens (1 : le contrat monte avec la paire affichée), paire affichée
COT_MK = [("XAU", "Or", "gold", 1, "XAU/USD"), ("XAG", "Argent", "silver", 1, "XAG/USD"), ("WTI", "Pétrole WTI", "oil", 1, "pétrole WTI"),
          ("DXY", "Dollar (DXY)", "dxy", 1, "indice dollar DXY"), ("EUR", "Euro", "eur", 1, "EUR/USD"), ("GBP", "Livre sterling", "gbp", 1, "GBP/USD"),
          ("JPY", "Yen", "jpy", -1, "USD/JPY"), ("CHF", "Franc suisse", "chf", -1, "USD/CHF"), ("AUD", "Dollar australien", "aud", 1, "AUD/USD"),
          ("CAD", "Dollar canadien", "cad", -1, "USD/CAD"), ("NZD", "Dollar néo-zélandais", "nzd", 1, "NZD/USD"), ("SPX", "S&P 500", "es", 1, "S&P 500"),
          ("NAS", "Nasdaq 100", "nq", 1, "Nasdaq 100"), ("DOW", "Dow Jones", "dow", 1, "Dow Jones"), ("US10", "Obligation US 10 ans", "us10", -1, "taux US 10 ans"),
          ("BTC", "Bitcoin", "btc", 1, "Bitcoin")]
DET_NAMES = {"disagg": {"mm": "fonds gérés", "prod": "producteurs et négociants", "swap": "banques swap", "other": "autres déclarants", "nonrept": "petits porteurs"},
             "tff": {"am": "gérants d'actifs", "lev": "fonds à levier", "dealer": "banques dealers", "other": "autres déclarants", "nonrept": "petits porteurs"}}
RET_PAIRS = [("XAUUSD", "XAU/USD"), ("XAGUSD", "XAG/USD"), ("EURUSD", "EUR/USD"), ("GBPUSD", "GBP/USD"), ("USDJPY", "USD/JPY"), ("USDCHF", "USD/CHF"),
             ("AUDUSD", "AUD/USD"), ("USDCAD", "USD/CAD"), ("NZDUSD", "NZD/USD"), ("EURJPY", "EUR/JPY"), ("GBPJPY", "GBP/JPY"), ("AUDJPY", "AUD/JPY"), ("EURGBP", "EUR/GBP")]
RET_PX = {"XAUUSD": ("gold",), "XAGUSD": ("silver",), "EURUSD": ("eur",), "GBPUSD": ("gbp",), "USDJPY": ("jpy",), "USDCHF": ("chf",), "AUDUSD": ("aud",),
          "USDCAD": ("cad",), "NZDUSD": ("nzd",), "EURJPY": ("eur", "*", "jpy"), "GBPJPY": ("gbp", "*", "jpy"), "AUDJPY": ("aud", "*", "jpy"), "EURGBP": ("eur", "/", "gbp")}
RET_COT = {"XAUUSD": ("XAU", 1), "XAGUSD": ("XAG", 1), "EURUSD": ("EUR", 1), "GBPUSD": ("GBP", 1), "USDJPY": ("JPY", -1), "USDCHF": ("CHF", -1), "AUDUSD": ("AUD", 1), "USDCAD": ("CAD", -1), "NZDUSD": ("NZD", 1)}


def nfr(v, dec=0, sign=False):
    """Nombre à la française (espaces entre les milliers), comme sur le site."""
    if not isinstance(v, (int, float)):
        return "n.d."
    s = ("%+.*f" if sign else "%.*f") % (dec, v)
    neg = s.startswith("-")
    s = s.lstrip("+-")
    ent, _, fr = s.partition(".")
    ent = "{:,}".format(int(ent)).replace(",", " ")
    return ("−" if neg else ("+" if sign else "")) + ent + ("," + fr if fr else "")


def lvl(vals):
    v = [x for x in vals if isinstance(x, (int, float))]
    if len(v) < 2 or max(v) == min(v):
        return None
    return round((v[-1] - min(v)) / (max(v) - min(v)) * 100)


def cot_context(d):
    C = d.get("cot") or {}
    H = load_json(COT_HIST_PATH, {}) or {}
    det = H.get("detail") or {}
    out, date = [], None
    for code, nom, pk, sens, paire in COT_MK:
        v = C.get(code)
        if not isinstance(v, dict):
            continue
        date = max(date or "", v.get("date") or "")
        g = v.get("g") or {}
        h52 = [x for x in (v.get("h52") or []) if isinstance(x, list) and len(x) >= 3]
        nets = [x[1] - x[2] for x in h52]
        sp = g.get("spec") or {}
        L, S = sp.get("long"), sp.get("short")
        pc = L / (L + S) * 100 if isinstance(L, (int, float)) and isinstance(S, (int, float)) and L + S else None
        n4 = nets[-1] - nets[-5] if len(nets) >= 5 else None
        c = closes(d, pk)
        m4, m13 = move(c, 20), move(c, 65)
        cm = g.get("comm") or {}
        sm = g.get("small") or {}
        lines = ["CODE: %s" % code,
                 "- %s (%s), rapport CFTC du %s :" % (nom, paire, v.get("date")),
                 "  spéculateurs (fonds) : position nette %s contrats (semaine précédente %s, soit %s sur 1 semaine ; %s sur 4 semaines) ; %s %% de leurs contrats à l'achat ; achats %s (%s sur 1 semaine), ventes %s (%s sur 1 semaine)"
                 % (nfr(v.get("net"), 0, True), nfr(v.get("prev_net"), 0, True), nfr(v["net"] - v["prev_net"], 0, True) if isinstance(v.get("net"), (int, float)) and isinstance(v.get("prev_net"), (int, float)) else "n.d.",
                    nfr(n4, 0, True), nfr(pc, 0), nfr(L), nfr(sp.get("dl"), 0, True), nfr(S), nfr(sp.get("ds"), 0, True)),
                 "  niveau des fonds sur 3 ans : %s/100 (0 = jamais aussi peu acheteurs, 100 = jamais aussi acheteurs ; semaine précédente %s/100) ; niveau sur 1 an : %s/100"
                 % (v.get("idx3y"), v.get("idx_prev"), lvl(nets)),
                 "  commerciaux (entreprises qui se couvrent) : net %s (semaine précédente %s, soit %s sur 1 semaine) ; petits porteurs : net %s"
                 % (nfr(v.get("comm_net"), 0, True), nfr(v.get("comm_prev"), 0, True), nfr(v["comm_net"] - v["comm_prev"], 0, True) if isinstance(v.get("comm_net"), (int, float)) and isinstance(v.get("comm_prev"), (int, float)) else "n.d.", nfr((sm.get("long") or 0) - (sm.get("short") or 0), 0, True) if sm else "n.d."),
                 "  intérêt ouvert (contrats en cours) : %s" % nfr(v.get("oi")),
                 "  prix (%s) : %s sur 4 semaines, %s sur 13 semaines%s" % (paire, (nfr(m4, 1, True) + " %") if m4 is not None else "n.d.", (nfr(m13, 1, True) + " %") if m13 is not None else "n.d.",
                                                                          " ; sens inverse : quand les fonds achètent ce contrat, %s baisse" % paire if sens < 0 else "")]
        for key, D in det.items():
            rows = ((D or {}).get("m") or {}).get(code) or []
            grp = (D or {}).get("g") or []
            if len(rows) < 2 or not grp:
                continue
            a, b = rows[-1], rows[-5] if len(rows) >= 5 else rows[0]
            parts = []
            for i, gk in enumerate(grp):
                if gk not in DET_NAMES.get(key, {}) or gk == "nonrept":
                    continue
                na = a[2 + 2 * i] - a[3 + 2 * i]
                nb = b[2 + 2 * i] - b[3 + 2 * i]
                serie = [r[2 + 2 * i] - r[3 + 2 * i] for r in rows[-52:]]
                parts.append("%s net %s (sur 4 semaines %s, niveau sur 1 an %s/100)" % (DET_NAMES[key][gk], nfr(na, 0, True), nfr(na - nb, 0, True), lvl(serie)))
            if parts:
                lines.append("  rapport détaillé (%s) : %s" % ("producteurs/fonds gérés" if key == "disagg" else "financiers", " ; ".join(parts)))
        out.append("\n".join(lines))
    return "\n".join(out), date


def ret_price(d, k):
    spec = RET_PX.get(k)
    if not spec:
        return None
    a = closes(d, spec[0])
    if not a:
        return None
    if len(spec) == 1:
        return a[-1]
    b = closes(d, spec[2])
    if not b:
        return None
    return (a[-1][0], a[-1][1] * b[-1][1] if spec[1] == "*" else a[-1][1] / b[-1][1])


def ret_context(d):
    R = d.get("retail") or {}
    S, Hh = R.get("s") or {}, R.get("h") or {}
    C = d.get("cot") or {}
    out = []
    for k, nom in RET_PAIRS:
        x = S.get(k)
        if not isinstance(x, dict) or x.get("long") is None:
            continue
        H = [p for p in (Hh.get(k) or []) if isinstance(p, list) and len(p) >= 2]

        def chg(hours):
            if len(H) < 2:
                return None
            lim = (parse_ts(H[-1][0] + ":00Z") - timedelta(hours=hours)).strftime("%Y-%m-%dT%H")
            ref = [p for p in H if p[0] <= lim]
            return H[-1][1] - ref[-1][1] if ref else None
        c24, c7 = chg(24), chg(168)
        lv7 = lvl([p[1] for p in H if p[0] >= (parse_ts(H[-1][0] + ":00Z") - timedelta(days=7)).strftime("%Y-%m-%dT%H")]) if H else None
        lines = ["CODE: %s" % k,
                 "- %s : %s %% des particuliers acheteurs, %s %% vendeurs (%s positions à l'achat, %s à la vente)" % (nom, nfr(x.get("long")), nfr(x.get("short")), nfr(x.get("lpos")), nfr(x.get("spos"))),
                 "  évolution de la part d'acheteurs : %s points sur 24 h, %s points sur 7 jours ; niveau sur 7 jours %s/100 (0 = foule la plus vendeuse de la semaine)"
                 % (nfr(c24, 0, True) if c24 is not None else "n.d.", nfr(c7, 0, True) if c7 is not None else "n.d.", lv7 if lv7 is not None else "n.d.")]
        px = ret_price(d, k)
        dec = 2 if k.startswith("XA") else 3 if "JPY" in k else 5
        if px and x.get("alp") and x.get("asp"):
            pl = (px[1] / x["alp"] - 1) * 100
            ps = (x["asp"] / px[1] - 1) * 100
            lines.append("  prix moyen d'entrée des acheteurs %s, des vendeurs %s ; dernier cours %s (clôture du %s) : acheteurs %s en moyenne (%s %%), vendeurs %s (%s %%)"
                         % (nfr(x["alp"], dec), nfr(x["asp"], dec), nfr(px[1], dec), px[0], "en gain" if pl >= 0 else "en perte", nfr(pl, 1, True), "en gain" if ps >= 0 else "en perte", nfr(ps, 1, True)))
        m = RET_COT.get(k)
        cv = C.get(m[0]) if m else None
        if isinstance(cv, dict) and isinstance(cv.get("net"), (int, float)):
            up = cv["net"] * m[1] > 0
            lines.append("  fonds (COT du %s) sur la même paire : ils parient sur la %s de %s (niveau sur 3 ans %s/100)" % (cv.get("date"), "hausse" if up else "baisse", nom, cv.get("idx3y")))
        out.append("\n".join(lines))
    return "\n".join(out), R.get("asof")


POS_RULES = """RÈGLES DE LECTURE DU POSITIONNEMENT (à appliquer, sans les recopier) :
- COT : les spéculateurs (fonds) suivent la tendance ; quand leur niveau sur 3 ans est proche de 100 (ou de 0), presque tous sont déjà placés : le risque de retournement augmente. Les commerciaux sont souvent à contre-courant. Un écart entre ce que font les fonds et le prix (fonds qui vendent pendant que le prix monte, ou l'inverse) est une divergence à signaler. Pour le yen, le franc suisse, le dollar canadien et l'obligation US, le sens est inversé par rapport à la paire affichée (indiqué dans le contexte).
- Particuliers : on les lit À L'ENVERS. Plus de 75 % d'un côté = signal à contre-courant ; entre 65 et 75 % = simple indice ; sous 65 % = pas de signal. Une foule de plus en plus acheteuse pendant que le prix baisse confirme la baisse (et inversement). Des particuliers en perte qui abandonnent peuvent accélérer le mouvement. Quand les fonds (COT) et la foule sont opposés, on donne plutôt raison aux fonds."""

COT_SCHEMA = """Schéma JSON exact à produire :
{
 "titre": "une phrase d'accroche (140 caractères max) : ce que disent les positions des gros investisseurs cette semaine",
 "synthese": "5 à 7 phrases simples pour un débutant : vue d'ensemble de TOUS les marchés (devises, matières premières, indices), ce qui domine, les extrêmes, ce qui a changé sur la semaine et sur 4 semaines",
 "points_cles": ["4 à 6 points ; chacun = un fait chiffré du contexte + ce qu'il veut dire"],
 "marches": [{"code": "code exact du contexte (ex. XAU)", "nom": "nom du marché", "lecture": "2 à 3 phrases : ce que font les fonds, comment cela évolue, leur niveau sur 3 ans, ce que font les commerciaux, le lien avec le prix", "biais": "haussier|baissier|neutre|incertain", "risque": "1 phrase : le principal risque ou le signal à surveiller"}],
 "extremes": ["0 à 5 marchés où les fonds sont à un extrême (niveau sur 3 ans ≤ 10 ou ≥ 90) et ce que cela implique"],
 "divergences": ["0 à 5 cas où les fonds et le prix vont en sens contraire, ou les fonds et les commerciaux"],
 "a_surveiller": ["3 à 4 points pour le prochain rapport"],
 "limites": "1 à 2 phrases sur ce que le COT ne dit pas"
}
Contraintes : un élément dans « marches » pour CHAQUE marché du contexte (avec son code exact), dans l'ordre du contexte. Le biais est indicatif, jamais une consigne."""

RET_SCHEMA = """Schéma JSON exact à produire :
{
 "titre": "une phrase d'accroche (140 caractères max) : ce que fait la foule des petits traders en ce moment",
 "synthese": "5 à 7 phrases simples pour un débutant : vue d'ensemble de TOUTES les paires, où la foule est presque toute d'un côté, comment elle évolue, qui gagne et qui perd, et l'accord ou le désaccord avec les fonds (COT)",
 "points_cles": ["4 à 6 points ; chacun = un fait chiffré du contexte + ce qu'il veut dire, lu à contre-courant"],
 "paires": [{"code": "code exact du contexte (ex. XAUUSD)", "nom": "paire (ex. XAU/USD)", "lecture": "2 à 3 phrases : ce que fait la foule, son évolution, gains ou pertes, accord avec les fonds", "biais": "haussier|baissier|neutre|incertain", "risque": "1 phrase : le risque ou le signal à surveiller"}],
 "signaux_forts": ["0 à 5 paires où la foule dépasse 75 % d'un côté, avec la lecture à contre-courant"],
 "fonds_contre_foule": ["0 à 5 paires où les fonds (COT) et la foule sont opposés, et ce que cela suggère"],
 "a_surveiller": ["3 à 4 points pour les prochaines heures ou jours"],
 "limites": "1 à 2 phrases sur ce que ces données ne disent pas (échantillon Myfxbook)"
}
Contraintes : un élément dans « paires » pour CHAQUE paire du contexte (avec son code exact), dans l'ordre du contexte. Le biais est la lecture à contre-courant, indicative, jamais une consigne."""


def titles_due():
    """Titres anglais nouveaux à traduire d'avance : au moins 20, ou quelques-uns qui attendent depuis 1 h."""
    try:
        import translate_titles as T
        st = load_json(T.OUT, {})
        if st.get("day") == TODAY and st.get("calls", 0) >= T.MAX_PER_DAY:
            return ""
        n = len(T.missing(T.collect(feeds=False), st))
        old = parse_ts(st.get("generated"))
        return "%d titres à traduire" % n if n >= 20 or (n and (not old or NOW - old > timedelta(minutes=60))) else ""
    except Exception as e:
        print("Titres non comptés : %s" % e)
        return ""


def main():
    cfg = load_json(CFG_PATH, None)
    if not cfg:
        print("ai/config.json introuvable ou illisible : rien à faire.")
        return 0
    d = load_json(MACRO_PATH, None)
    if not d or not d.get("generated"):
        print("data/macro.json absent : rien à faire.")
        return 0
    react = load_json(REACT_PATH, {})
    if not DRY:
        try:   # le contexte de l'agent ne demande ni clé ni quota : il est préparé même si l'analyste IA est en pause
            if write_agent_context(d, cfg):
                print("Contexte de l'agent mis à jour (%s)." % os.path.relpath(CTX_PATH, ROOT))
        except Exception as e:
            print("Contexte de l'agent non mis à jour : %s" % e)
    state = load_json(STATE_PATH, {})
    if state.get("day") != TODAY:
        state.update({"day": TODAY, "calls": 0, "debriefs_today": 0, "majs_today": 0})
    state.setdefault("done", {})
    state["done"] = {k: v for k, v in state["done"].items() if (parse_ts(v) or NOW) > NOW - timedelta(days=10)}
    out = load_json(OUT_PATH, {})
    lim = cfg["limits"]
    run = Runner(cfg, state)

    if not MOCK and not DRY and not CHECK and not run.key:
        print("Clé %s absente : analyste IA non activé (le site affichera « non activé »)." % cfg["providers"][run.prov]["secret"])
        return 0
    bo = parse_ts(state.get("backoff_until"))
    if bo and bo > NOW and CHECK:
        print("BESOIN=%s" % titles_due())
        return 0
    if bo and bo > NOW and not FORCE and not MOCK and not DRY:
        print("Pause jusqu'à %s UTC (%s)." % (iso(bo), state.get("last_error", "")))
        return 0

    done = state["done"]
    tasks = []   # (genre, clé d'état, fonction)

    # --- 1. Débriefing -------------------------------------------------------------------------------------------
    ctx_deb = build_context(d, cfg, ["prix", "taux", "fed", "budget", "bilans_or", "positionnement", "geo", "titres", "banques_centrales", "avis_banques", "calendrier"])
    fp = hashlib.sha1("|".join([TODAY] + [x.get("t", "") for x in (d.get("flash") or []) if x.get("u")][:10] + [str(a) for a in ((d.get("geo") or {}).get("alerts") or [])]).encode("utf-8")).hexdigest()[:12]
    last_deb = parse_ts((out.get("debrief") or {}).get("gen"))
    due_deb = NOW.hour >= lim["debrief_after_utc_hour"] and (
        not last_deb or last_deb.strftime("%Y-%m-%d") != TODAY or
        (NOW - last_deb >= timedelta(hours=lim["debrief_refresh_hours"]) and state.get("debrief_fp") != fp and state.get("debriefs_today", 0) < lim["debrief_max_per_day"]))
    if due_deb or "debrief" in FORCE:
        tasks.append(("debrief", "debrief", ctx_deb, fp))

    # --- 2. Récaps de séance (une fois par séance terminée, en semaine) ---------------------------------------------
    for sid in ("asia", "europe", "us"):
        day = TODAY
        s_end = session_window(sid, cfg, day)[1]
        if NOW < s_end:   # séance pas finie : on regarde celle de la veille pour rester utile au réveil
            day = (NOW - timedelta(days=1)).strftime("%Y-%m-%d")
            s_end = session_window(sid, cfg, day)[1]
        if datetime.strptime(day, "%Y-%m-%d").weekday() >= 5 and sid not in FORCE:
            continue
        key = "session:%s:%s" % (day, sid)
        if NOW - s_end <= timedelta(hours=20) and (key not in done or sid in FORCE):
            tasks.append(("session", key, (sid, day), None))

    # --- 2 bis. Récap global de la journée (11 déc. 2026) : une fois par jour de semaine, après la fin de la séance américaine ---
    for back in (0, 1):
        jday = (NOW - timedelta(days=back)).strftime("%Y-%m-%d")
        if datetime.strptime(jday, "%Y-%m-%d").weekday() >= 5:
            continue
        j_end = session_window("us", cfg, jday)[1]
        jkey = "journee:%s" % jday
        if j_end + timedelta(minutes=30) <= NOW <= j_end + timedelta(hours=30) and (jkey not in done or "journee" in FORCE):
            tasks.append(("journee", jkey, jday, None))
            break

    # --- 3. Publications importantes déjà sorties -------------------------------------------------------------------
    rel = []
    # 15 déc. 2026 : le PPI américain a été analysé avec un faux « réel » (0,4 % au lieu de -0,1 %), corrigé ensuite par le robot.
    # Si le chiffre réel ou le précédent a changé depuis l'analyse, on la refait.
    seen_rel = {x.get("id"): (str(x.get("reel") or ""), str(x.get("precedent") or "")) for x in out.get("releases") or []}
    for e in (d.get("calendar") or {}).get("events") or []:
        t = parse_ts(e.get("d"))
        old_ = seen_rel.get(ev_id(e))
        stale_ = bool(old_) and old_ != (str(e.get("a") or ""), str(e.get("p") or ""))
        if (t and NOW - timedelta(hours=lim["release_window_hours"]) <= t <= NOW and e.get("i") == "High" and e.get("c") in cfg["event_currencies"]
                and e.get("a") not in (None, "") and ("rel:" + ev_id(e) not in done or stale_ or "releases" in FORCE)):
            rel.append(e)
    rel.sort(key=lambda e: parse_ts(e.get("d")) or NOW)
    if rel:
        tasks.append(("releases", "releases", rel[:lim["max_events_per_call"]], None))

    # --- 4. Scénarios avant les grosses annonces -----------------------------------------------------------------------
    sc = []
    for t, e in upcoming_events(d, cfg, lim["scenario_ahead_hours"]):
        if e.get("i") == "High" and e.get("a") in (None, "") and ("sc:" + ev_id(e) not in done or "scenarios" in FORCE):
            sc.append(e)
    prio = {c: i for i, c in enumerate(cfg["event_currencies"])}
    sc.sort(key=lambda e: (utc_min(e.get("d"))[:13], prio.get(e.get("c"), 99)))
    if sc:
        tasks.append(("scenarios", "scenarios", sc[:lim["max_events_per_call"]], None))

    # --- 4 bis. Analyse IA des positions (13 déc. 2026) : COT à chaque nouveau rapport, particuliers toutes les 6 h ----------
    try:
        cot_ctx, cot_date = cot_context(d)
        if cot_ctx and cot_date and ("cot2:" + cot_date not in done or "cot" in FORCE or not out.get("cot")):
            tasks.append(("cot", "cot2:" + cot_date, cot_ctx, cot_date))
    except Exception as e:
        print("Contexte COT non préparé : %s" % e)
    try:
        ret_ctx, ret_asof = ret_context(d)
        ra = parse_ts((ret_asof or "").replace("Z", ":00Z") if ret_asof and len(ret_asof) == 17 else ret_asof)
        rkey = "ret2:%s-%s" % (TODAY, "we" if NOW.weekday() >= 5 else NOW.hour // 6)
        if ret_ctx and ra and NOW - ra < timedelta(hours=3) and (rkey not in done or "particuliers" in FORCE or not out.get("particuliers")):
            tasks.append(("particuliers", rkey, ret_ctx, ret_asof))
    except Exception as e:
        print("Contexte des particuliers non préparé : %s" % e)

    nar = load_json(NARR_PATH, {})
    vdue = veille_due(d, nar, state)
    gd = parse_ts(d.get("generated"))
    if vdue and not MOCK and (not gd or NOW - gd > timedelta(hours=2)):   # 8 déc. 2026 (bloc 1) : pas de veille sur des données du robot de plus de 2 h
        print("Veille reportée : données du robot trop anciennes (%s)" % d.get("generated"))
        vdue = None
    print("Tâches prévues : %s%s ; appels du jour : %d/%d" % (", ".join(t[0] for t in tasks) or "aucune", " + veille (%s)" % vdue if vdue else "", state["calls"], lim["max_calls_per_day"]))
    if CHECK:
        names = [t[0] for t in tasks] + (["veille"] if vdue else [])
        if state["calls"] >= lim["max_calls_per_day"]:
            names = []
        print("BESOIN=%s" % (", ".join(names) or titles_due()))
        return 0
    if DRY:
        vc = build_veille_context(d, cfg, dict(react, _surprises=surprise_lines()))
        print("Taille du contexte de la veille : %d caractères (≈ %d mots)" % (len(vc), len(vc.split())))
        if os.environ.get("AI_SHOW_VEILLE"):
            print(vc)
        print("Taille du contexte du débriefing : %d caractères (≈ %d mots)" % (len(ctx_deb), len(ctx_deb.split())))
        print(ctx_deb[:3000])
        return 0

    changed = False
    stamp = iso(NOW)

    for kind, key, payload, extra in tasks:
        if run.stop:
            break
        if kind == "debrief":
            prompt = "Rédige le DÉBRIEFING DU MATIN du terminal.\n\n%s\n\n# CONTEXTE\n%s" % (DEBRIEF_SCHEMA, payload)
            r = run.generate("debrief", "strong", SYSTEM, prompt, payload)
            if r:
                obj, model, bad = r
                obj.update({"gen": stamp, "model": model, "a_verifier": bad, "donnees_du": d.get("generated")})
                fix_catalysts(obj, d)
                out["debrief"] = obj
                out.setdefault("jours", {}).setdefault(TODAY, {})["debrief"] = obj
                state["debrief_fp"] = extra
                state["debriefs_today"] = state.get("debriefs_today", 0) + 1
                changed = True
        elif kind == "session":
            sid, day = payload
            t0, t1 = session_window(sid, cfg, day)
            mv = session_moves(d, t0, t1)
            hl = session_headlines(d, t0, t1)
            got, nxt = session_calendar(d, cfg, t0, t1)
            ctx = build_context(d, cfg, ["prix", "taux", "fed", "budget", "geo", "banques_centrales", "titres"]) + "\n\n## MOUVEMENTS CALCULÉS PAR LE SCRIPT (séance %s, %s à %s UTC)\n%s\n\n## TITRES PENDANT LA SÉANCE\n%s\n\n## PUBLICATIONS SORTIES PENDANT LA SÉANCE\n%s\n\n## CALENDRIER : ÉVÉNEMENTS DES 24 PROCHAINES HEURES\n%s" % (
                cfg["sessions_utc"][sid]["label"], t0.strftime("%H:%M"), t1.strftime("%H:%M"), "\n".join("- %s : %s → %s (%+.2f %%)" % (m["actif"], m["debut"], m["fin"], m["pct"]) for m in mv) or "(aucun mouvement mesurable)", "\n".join(hl) or "(aucun)", "\n".join(got) or "(aucune)", "\n".join(nxt) or "(aucun)")
            when = datetime.strptime(day, "%Y-%m-%d")
            mois = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"][when.month - 1]
            prompt = "Rédige le RÉCAP COMPLET DE LA SÉANCE « %s » du %d %s %d (de %s à %s UTC). La date exacte est « %d %s %d » : ne l'écris jamais autrement.\n\n%s\n\n# CONTEXTE\n%s" % (cfg["sessions_utc"][sid]["label"], when.day, mois, when.year, t0.strftime("%H:%M"), t1.strftime("%H:%M"), when.day, mois, when.year, SESSION_SCHEMA, ctx)
            r = run.generate("session", "strong", SYSTEM, prompt, ctx)
            if r:
                obj, model, bad = r
                txt = json.dumps(obj, ensure_ascii=False)
                if any(y not in ctx for y in re.findall(r"(?<!\d)(20\d\d)(?!\d)", txt) if y != str(when.year)):   # une année absente du contexte est une invention
                    bad = list(bad) + ["année incohérente dans le texte"]
                obj.update({"gen": stamp, "model": model, "a_verifier": bad, "jour": day, "sid": sid, "label": cfg["sessions_utc"][sid]["label"], "mouvements": mv})
                out.setdefault("sessions", {})[sid] = obj
                hist = [x for x in (out.get("sessions_hist") or []) if not (x.get("sid") == sid and x.get("jour") == day)]
                out["sessions_hist"] = ([obj] + hist)[:12]
                out.setdefault("jours", {}).setdefault(day, {}).setdefault("sessions", {})[sid] = obj
                done[key] = stamp
                changed = True
        elif kind == "journee":
            day = payload
            t0, t1 = session_window("asia", cfg, day)[0], session_window("us", cfg, day)[1]
            mv = session_moves(d, t0, t1)
            hl = session_headlines(d, t0, t1, 30)
            got, nxt = session_calendar(d, cfg, t0, t1)
            ses = [x for x in (out.get("sessions_hist") or []) if x.get("jour") == day]
            NL = "\n"
            sx = NL.join("- %s : %s %s" % (x.get("label", x.get("sid")), x.get("resume", ""), x.get("lecture", "")) for x in ses) or "(aucun récap de séance pour ce jour)"
            parts_ctx = [
                build_context(d, cfg, ["prix", "taux", "fed", "geo", "banques_centrales", "titres"]),
                "## DRIVERS (moteur du robot)" + NL + (NL.join(drivers_engine_lines(d)) or "(aucun)"),
                "## RÉCAPS DES SÉANCES DE CE JOUR" + NL + sx,
                "## MOUVEMENTS DE LA JOURNÉE (%s à %s UTC), CALCULÉS PAR LE SCRIPT" % (t0.strftime("%H:%M"), t1.strftime("%H:%M")) + NL + (NL.join("- %s : %s → %s (%+.2f %%)" % (m["actif"], m["debut"], m["fin"], m["pct"]) for m in mv) or "(aucun mouvement mesurable)"),
                "## TITRES DE LA JOURNÉE" + NL + (NL.join(hl) or "(aucun)"),
                "## PUBLICATIONS SORTIES" + NL + (NL.join(got) or "(aucune)"),
                "## CALENDRIER : 24 HEURES SUIVANTES" + NL + (NL.join(nxt) or "(aucun)"),
            ]
            ctx = (NL + NL).join(parts_ctx)
            when = datetime.strptime(day, "%Y-%m-%d")
            mois = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"][when.month - 1]
            prompt = ("Rédige le RÉCAP GLOBAL DE LA JOURNÉE du %d %s %d (séances Asie, Europe et États-Unis). La date exacte est « %d %s %d » : ne l'écris jamais autrement." % (when.day, mois, when.year, when.day, mois, when.year)
                      + NL + NL + JOURNEE_SCHEMA + NL + NL + "# CONTEXTE" + NL + ctx)
            r = run.generate("journee", "strong", SYSTEM, prompt, ctx)
            if r:
                obj, model, bad = r
                obj.update({"gen": stamp, "model": model, "a_verifier": bad, "jour": day, "mouvements": mv})
                out.setdefault("jours", {}).setdefault(day, {})["recap"] = obj
                done[key] = stamp
                changed = True
        elif kind == "releases":
            lines = []
            for e in payload:
                lines.append("ID: %s\n  %s\n  écart calculé : %s\n  %s" % (ev_id(e), ev_line(e), surprise(e), reaction_text(e, react)))
            ctx = build_context(d, cfg, ["prix", "fed", "taux", "positionnement", "titres"]) + "\n\n## PUBLICATIONS À ANALYSER\n" + "\n".join(lines)
            prompt = "Analyse ces publications importantes déjà sorties.\n\n%s\n\n# CONTEXTE\n%s" % (RELEASE_SCHEMA, ctx)
            r = run.generate("releases", "strong", SYSTEM, prompt, ctx)
            if r:
                obj, model, bad = r
                byid = {ev_id(e): e for e in payload}
                new = []
                for it in obj.get("publications") or []:
                    e = byid.get(it.get("id"))
                    if not e:
                        continue
                    it.update({"gen": stamp, "model": model, "date": utc_min(e.get("d")), "devise": e.get("c"), "titre": e.get("t"), "prevu": e.get("f"), "precedent": e.get("p"), "reel": e.get("a"), "ecart_calcule": surprise(e), "a_verifier": bad})
                    new.append(it)
                    done["rel:" + ev_id(e)] = stamp
                if new:
                    keep = {x["id"]: x for x in out.get("releases") or []}
                    keep.update({x["id"]: x for x in new})
                    out["releases"] = sorted(keep.values(), key=lambda x: x.get("date", ""), reverse=True)[:lim["keep_releases"]]
                    changed = True
        elif kind == "scenarios":
            lines = ["ID: %s\n  %s" % (ev_id(e), ev_line(e)) for e in payload]
            ctx = build_context(d, cfg, ["prix", "fed", "taux", "positionnement", "geo", "titres"]) + "\n\n## ANNONCES À VENIR\n" + "\n".join(lines)
            prompt = "Prépare les scénarios pour ces annonces à venir.\n\n%s\n\n# CONTEXTE\n%s" % (SCENARIO_SCHEMA, ctx)
            r = run.generate("scenarios", "strong", SYSTEM, prompt, ctx)
            if r:
                obj, model, bad = r
                byid = {ev_id(e): e for e in payload}
                new = []
                for it in obj.get("annonces") or []:
                    e = byid.get(it.get("id"))
                    if not e:
                        continue
                    it.update({"gen": stamp, "model": model, "date": utc_min(e.get("d")), "devise": e.get("c"), "titre": e.get("t"), "prevu": e.get("f"), "precedent": e.get("p"), "a_verifier": bad})
                    new.append(it)
                    done["sc:" + ev_id(e)] = stamp
                if new:
                    keep = {x["id"]: x for x in out.get("scenarios") or []}
                    keep.update({x["id"]: x for x in new})
                    cut = (NOW - timedelta(hours=12)).strftime("%Y-%m-%dT%H:%M")
                    out["scenarios"] = sorted([x for x in keep.values() if x.get("date", "") >= cut], key=lambda x: x.get("date", ""))[:lim["keep_scenarios"]]
                    changed = True

        elif kind in ("cot", "particuliers"):
            if kind == "cot":
                prompt = ("Rédige l'ANALYSE COMPLÈTE DU RAPPORT COT (positions des gros investisseurs sur les contrats à terme) pour la page COT du terminal. "
                          "Couvre tous les marchés du contexte, en français simple.\n\n%s\n\n%s\n\n# CONTEXTE (chiffres calculés par le script)\n%s" % (POS_RULES, COT_SCHEMA, payload))
            else:
                prompt = ("Rédige l'ANALYSE COMPLÈTE DU SENTIMENT DES PARTICULIERS (comptes Myfxbook) pour la page Particuliers du terminal. "
                          "Couvre toutes les paires du contexte, en français simple, lu à contre-courant.\n\n%s\n\n%s\n\n# CONTEXTE (chiffres calculés par le script)\n%s" % (POS_RULES, RET_SCHEMA, payload))
            r = run.generate(kind, "strong", SYSTEM, prompt, payload + chr(10) + POS_RULES + chr(10) + (COT_SCHEMA if kind == "cot" else RET_SCHEMA))
            if r:
                obj, model, bad = r
                obj.update({"gen": stamp, "model": model, "a_verifier": bad, ("rapport" if kind == "cot" else "releve"): extra})
                out[kind] = obj
                done[key] = stamp
                changed = True

    # --- 5. Veille fondamentale (hebdomadaire, puis mises à jour) : mémoire du narratif ---------------------------------
    if vdue and not run.stop:
        try:
            if run_veille(run, d, cfg, react, vdue, nar, stamp):
                nar.update({"v": 1, "generated": stamp, "disclaimer": DISCLAIMER})
                save_json(NARR_PATH, nar)
                if vdue == "maj":
                    state["majs_today"] = state.get("majs_today", 0) + 1
                print("Veille écrite (%s) : %s" % (vdue, os.path.relpath(NARR_PATH, ROOT)))
        except Exception as e:   # la veille ne doit jamais empêcher l'écriture du reste
            print("Veille non écrite : %s" % e)

    # --- Écriture -------------------------------------------------------------------------------------------------------
    status = "quota" if run.stop and "quota" in (state.get("last_error") or "") else "plafond" if run.stop and "plafond" in run.stop else "erreur" if run.stop else "ok"
    meta = {"provider": run.prov, "status": status, "status_msg": run.stop or "", "calls_today": state["calls"], "cap": lim["max_calls_per_day"], "disclaimer": DISCLAIMER}
    if changed:
        J = out.get("jours") or {}
        for x in out.get("sessions_hist") or []:   # les récaps de séance déjà écrits remplissent aussi l'archive
            if x.get("jour") and x.get("sid"):
                J.setdefault(x["jour"], {}).setdefault("sessions", {}).setdefault(x["sid"], x)
        out["jours"] = {k: J[k] for k in sorted(J)[-8:]}   # archive jour par jour : 8 derniers jours
        out.update({"v": 1, "generated": stamp})
        out.update(meta)
        save_json(OUT_PATH, out)
        state["last_error"] = None if status == "ok" else state.get("last_error")
        if status == "ok":
            state["backoff_until"] = None   # une réussite efface toute pause restée enregistrée
        print("Écrit %s (%d appel(s) réussi(s))." % (os.path.relpath(OUT_PATH, ROOT), run.made))
    elif (out or run.stop) and any(out.get(k) != v for k, v in meta.items() if k != "calls_today"):
        out.update(meta)
        save_json(OUT_PATH, out)
        print("Statut mis à jour : %s." % status)
    else:
        print("Rien de nouveau à analyser.")
    save_json(STATE_PATH, state)
    if run.stop:
        print("Arrêt anticipé : %s" % run.stop)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as e:   # une erreur du script ne doit jamais faire échouer le workflow ni toucher aux données existantes
        print("Erreur inattendue de l'analyste IA (données existantes conservées) : %s" % e)
        sys.exit(0)
