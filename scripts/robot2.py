#!/usr/bin/env python3
"""Robot 2 : le réparateur (13 déc. 2026, demande de l'utilisateur).

Depuis le 21 déc. 2026, le robot 1 le lance seulement s'il a du travail (« --besoin » : panne réparable, chiffre douteux, publication
qui vient de sortir) et au moins toutes les 2 h pour un contrôle complet ; un horaire GitHub sert de secours.
1. Contrôle la publication du robot 1 (fichier lisible, passage récent) ; relance le robot 1 s'il est arrêté.
2. Classe chaque source en échec selon sa cause : panne passagère, adresse changée, site qui refuse GitHub,
   programme à corriger, clé ou licence à fournir (ces deux dernières ne se réparent pas seules : elles sont seulement suivies).
3. Contrôle les chiffres : saut anormal en une séance, date dans le futur, or à terme contre or en séance, fils vides.
   14 déc. 2026 (demande de l'utilisateur : « qu'il agisse quand c'est faux ») : un saut douteux est comparé à une 2e source
   indépendante, testée depuis GitHub (sonde du 14 déc. 2026) : BCE pour les devises et le dollar, Binance pour l'or (PAXG)
   et le bitcoin (secours Coinbase), FRED pour le taux à 10 ans ; API FRED (clé du robot 1) pour les indices américains,
   le Nikkei et le pétrole.
   Stooq essayé puis écarté (il renvoie une page web, pas les chiffres). Argent, platine, cuivre, DAX : pas de 2e source. Saut contredit → le point faux est retiré du site (liste « ecarts », appliquée aussi par le robot 1) ;
   saut confirmé → gardé ; pas de 2e source → signalé « à vérifier » (retiré seulement si le saut dépasse 2 fois le seuil).
4. Répare : cherche une nouvelle adresse pour les flux en panne (carnet lu par le robot 1), puis relance SEULEMENT les blocs
   concernés (robot 1 en mode MF_ONLY + MF_REPAIR_OUT), confirme en relisant le résultat et fusionne ce qui a été réparé.
5. Rend compte : journal dans data/robot2.json (page « Données » du site), alerte téléphone (ntfy) seulement quand une panne
   reste après plusieurs passages (fiches de panne GitHub supprimées le 14 déc. 2026, demande de l'utilisateur).
Règles du projet : aucun chiffre inventé (une valeur douteuse est signalée « à vérifier », jamais remplacée par une valeur
imaginée), chaque action est datée, une panne d'une étape n'arrête pas les autres.
Essai local : R2_DRY=1 python scripts/robot2.py (aucune action extérieure : ni relance, ni alerte, ni Git)."""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import planning  # horaires des robots (scripts/planning.py)
from datetime import datetime, timedelta, timezone

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
DATA = os.environ.get("R2_DATA") or os.path.join(ROOT, "data")
NOW = datetime.now(timezone.utc)
STAMP = NOW.strftime("%Y-%m-%dT%H:%MZ")
TODAY = NOW.strftime("%Y-%m-%d")
T0 = time.time()
DRY = os.environ.get("R2_DRY") == "1"
REPO = os.environ.get("GITHUB_REPOSITORY") or "philippembulu1-dot/macro-forex"
TOKEN = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN") or ""
NTFY_TOPIC = os.environ.get("NTFY_TOPIC", "").strip() or "macroforex-geo-k7q2v9"
SITE = "https://philippembulu1-dot.github.io/macro-forex/"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
WEEKEND = NOW.weekday() >= 5
FILES_OUT = os.environ.get("R2_FILES") or os.path.join(tempfile.gettempdir(), "r2-files.txt")

CAUSE = {"passagere": "panne passagère du site", "refus": "le site refuse les serveurs de GitHub",
         "adresse": "adresse changée ou flux vide", "programme": "présentation du site changée ou erreur du programme",
         "cle": "clé ou secret à fournir par vous", "licence": "source payante ou protégée contre les robots",
         "chiffre": "chiffre douteux", "publication": "publication du robot 1"}
RX_CLE = re.compile(r"secret|en attente (de la clé|des identifiants)|clé d'accès|clé API", re.I)
RX_LIC = re.compile(r"protégé|licence|payant|abonnement", re.I)
RX_TRANS = re.compile(r"\((429|5\d\d)\)|pas répondu à temps|connexion refusée|délai|reset|closed|IncompleteRead|temporar|SSL|EOF|"
                      r"URLError|Errno|trop lente|site indisponible|Remote end|timed out", re.I)
RX_DENY = re.compile(r"\((401|403|418|451)\)|refus|just a moment|forbidden|cloudflare", re.I)
RX_ADDR = re.compile(r"\((404|410)\)|introuvable|flux vide|pas du XML|aucun titre|aucun article|not found", re.I)


def load(name, default=None):
    try:
        with open(os.path.join(DATA, name), encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


STATE = load("robot2.json", {}) or {}
JOURNAL = list(STATE.get("journal") or [])
CARNET = dict(STATE.get("carnet") or {})
ECARTS = [e for e in (STATE.get("ecarts") or []) if isinstance(e, dict) and str(e.get("at", "")) > (NOW - timedelta(days=10)).strftime("%Y-%m-%dT%H:%MZ")]
CONFIRMED = dict(STATE.get("confirmed") or {})  # sauts vérifiés et confirmés par une 2e source : ne sont plus re-signalés
STREAK = dict(STATE.get("streak") or {})      # nombre de passages d'affilée où chaque problème est vu
ALERTED = dict(STATE.get("alerted") or {})    # dernière alerte téléphone envoyée pour chaque problème
SEEN = {}                                     # problèmes vus à ce passage : clé -> fiche
ACTIONS = []
NOTES = []


def log(key, label, pb, cause, act, res):
    e = {"at": STAMP, "id": key, "l": str(label)[:100], "pb": str(pb)[:180], "cause": cause, "act": str(act)[:220], "res": res}
    JOURNAL.append(e)
    ACTIONS.append(e)
    print("[%4.0fs] %-10s %-28s %s → %s" % (time.time() - T0, res, key[:28], pb[:70], act[:90]), flush=True)


def api(method, path, body=None):
    """API GitHub avec le jeton du workflow (jamais affiché)."""
    if DRY or not TOKEN:
        return None
    req = urllib.request.Request("https://api.github.com" + path, method=method,
                                 data=json.dumps(body).encode("utf-8") if body is not None else None,
                                 headers={"Authorization": "Bearer " + TOKEN, "Accept": "application/vnd.github+json",
                                          "User-Agent": "macro-forex-robot2", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=20) as r:
        t = r.read().decode("utf-8") or "null"
    return json.loads(t)


def robot1_busy():
    """Un passage du robot 1 est-il en cours ou en attente ?"""
    if DRY or not TOKEN:
        return False
    n = 0
    for st in ("in_progress", "queued"):
        try:
            j = api("GET", "/repos/%s/actions/workflows/update-data.yml/runs?status=%s&per_page=5" % (REPO, st)) or {}
            n += int(j.get("total_count") or 0)
        except Exception:
            pass
    return n > 0


def relaunch_robot1(why):
    if DRY:
        return "relance du robot 1 (essai local : non envoyée)"
    if robot1_busy():
        return "un passage du robot 1 est déjà en cours ou en attente : pas de relance"
    try:
        api("POST", "/repos/%s/actions/workflows/update-data.yml/dispatches" % REPO, {"ref": "main"})
        return "robot 1 relancé (" + why + ")"
    except Exception as e:
        return "relance du robot 1 impossible : %s" % str(e)[:80]


def ntfy(title, body, key):
    """Alerte téléphone, au plus une fois par 24 h pour un même problème."""
    last = ALERTED.get(key)
    if last and last > (NOW - timedelta(hours=24)).strftime("%Y-%m-%dT%H:%MZ"):
        return
    ALERTED[key] = STAMP
    if DRY:
        print("  (alerte non envoyée en essai local) " + title)
        return
    try:
        req = urllib.request.Request("https://ntfy.sh/" + NTFY_TOPIC, data=body[:1500].encode("utf-8"), method="POST",
                                     headers={"Title": title.encode("ascii", "ignore").decode(), "Priority": "3", "Tags": "robot,wrench",
                                              "Click": SITE + "#/donnees"})
        urllib.request.urlopen(req, timeout=15).read()
    except Exception as e:
        NOTES.append("alerte non envoyée : %s" % str(e)[:60])


def classify(x):
    st, err, lab = x.get("state") or "", x.get("err") or "", x.get("label") or ""
    if st == "attente_cle" or RX_CLE.search(err + " " + lab):
        return "cle"
    if st in ("licence", "indisponible") or RX_LIC.search(lab):
        return "licence"
    if RX_TRANS.search(err):
        return "passagere"
    if RX_DENY.search(err):
        return "refus"
    if RX_ADDR.search(err):
        return "adresse"
    return "programme"


# ---------------------------------------------------------------- 1. publication du robot 1
def check_publication(m):
    if not isinstance(m, dict) or not m.get("sources"):
        SEEN["robot1"] = {"l": "Fichier du robot 1 (macro.json)", "cause": "publication", "pb": "fichier absent ou illisible"}
        log("robot1", "Fichier du robot 1", "macro.json absent ou illisible", "publication", relaunch_robot1("fichier illisible"), "relancé")
        return False
    try:
        age = (NOW - datetime.strptime(m["generated"][:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=timezone.utc)).total_seconds() / 60
    except Exception:
        age = 9999
    lim = 110 if WEEKEND or planning.holiday(NOW, (m.get("calendar") or {}).get("events") or []) or (NOW.weekday() == 4 and NOW.hour >= 22) else 60  # 21 déc. 2026 : un passage par heure le week-end, toutes les 30 min la nuit
    STATE["robot1_age"] = round(age)
    if age > lim:
        pb = "dernier passage publié il y a %d min (normal : moins de %d min)" % (age, lim)
        SEEN["robot1"] = {"l": "Passages du robot 1", "cause": "publication", "pb": pb}
        log("robot1", "Passages du robot 1", pb, "publication", relaunch_robot1("en retard"), "relancé")
    return True


# ---------------------------------------------------------------- 3. contrôle des chiffres
def check_numbers(m):
    sus = []
    D = m.get("daily") or {}
    tomorrow = (NOW + timedelta(days=1)).strftime("%Y-%m-%d")
    for k, s in D.items():
        if not isinstance(s, dict):
            continue
        c = [p for p in (s.get("c") or []) if isinstance(p, list) and len(p) >= 2 and isinstance(p[1], (int, float))]
        if len(c) < 3:
            continue
        name, sym = str(s.get("n") or k), str(s.get("sym") or "")
        (d0, v0), (d1, v1) = c[-2][:2], c[-1][:2]
        txt = name + " " + sym
        info = {"s": "daily", "d0": d0, "v0": v0, "d1": d1, "v1": v1, "sym": sym}
        if str(d1)[:10] > tomorrow:
            sus.append(("daily", k, name, "date dans le futur (%s)" % d1, dict(info, t="futur")))
            continue
        if re.search(r"VIX|MOVE|GVZ|OVX|VXN|volatilit", txt, re.I):
            continue  # indices de volatilité : de grands sauts sont normaux
        if re.search(r"\^(TNX|IRX|FVX|TYX)|taux|rendement|yield|spread|écart|%", txt, re.I) or (abs(v0) < 20 and abs(v1) < 20 and not re.search(r"=X|USD|EUR|JPY|GBP|CHF|AUD|CAD|NZD", sym)):
            if abs(v1 - v0) > 1.5:
                sus.append(("daily", k, name, "variation de %+.2f point en une séance (%s : %s → %s : %s)" % (v1 - v0, d0, v0, d1, v1),
                            dict(info, t="saut", ch=(v1 / v0 - 1) if v0 else 0, lim=1.5 / max(abs(v0), 0.1))))
            continue
        if v0 <= 0 or v1 <= 0:
            sus.append(("daily", k, name, "valeur nulle ou négative (%s : %s)" % (d1, v1), dict(info, t="nul")))
            continue
        lim = 0.30 if re.search(r"BTC|ETH|bitcoin|crypto|NG=F|gaz naturel|natural gas", txt, re.I) else \
            0.15 if re.search(r"CL=F|BZ=F|pétrole|brent|WTI|argent|silver|SI=F|platine|palladium", txt, re.I) else \
            0.06 if re.search(r"=X\b|DX-Y|dollar|EUR|JPY|GBP|CHF|AUD|CAD|NZD", sym) else 0.10
        ch = v1 / v0 - 1
        if abs(ch) > lim:
            sus.append(("daily", k, name, "saut de %+.1f %% en une séance (%s : %s → %s : %s), seuil %d %%" % (ch * 100, d0, v0, d1, v1, lim * 100),
                        dict(info, t="saut", ch=ch, lim=lim)))
    # or : contrat à terme quotidien contre dernière bougie horaire (même symbole)
    try:
        g, gi = (D.get("gold") or {}).get("c") or [], ((m.get("intraday") or {}).get("gold") or {}).get("c") or []
        if g and gi and str(gi[-1][0])[:10] == str(g[-1][0])[:10]:
            r = gi[-1][1] / g[-1][1] - 1
            if abs(r) > 0.04:
                sus.append(("intraday", "gold-x", "Or : séance contre horaire", "écart de %+.1f %% entre la clôture du jour (%s) et la dernière bougie horaire (%s)" % (r * 100, g[-1][1], gi[-1][1]),
                            {"t": "ecart_or", "d1": g[-1][0], "v1": g[-1][1], "ti": gi[-1][0], "vi": gi[-1][1]}))
    except Exception:
        pass
    # fils vides
    if len(m.get("flash") or []) < 30:
        sus.append(("flash", "flash", "Fil de news", "seulement %d titres dans le fil" % len(m.get("flash") or []), {"t": "fil"}))
    if not WEEKEND and len(m.get("articles") or []) < 15:
        sus.append(("articles", "articles", "Articles du jour", "seulement %d articles" % len(m.get("articles") or []), {"t": "fil"}))
    # un saut déjà vérifié et confirmé par une 2e source n'est plus re-signalé (tant que les deux mêmes points sont en fin de série)
    return [x for x in sus if CONFIRMED.get(x[1]) != "%s|%s" % (x[4].get("d1"), x[4].get("v1"))]


# ---------------------------------------------------------------- 3b. 2e source indépendante pour un chiffre douteux
REF_CACHE = {}
ECB_URL = "https://data-api.ecb.europa.eu/service/data/EXR/D.USD+JPY+GBP+CAD+SEK+CHF+AUD+NZD.EUR.SP00.A?format=csvdata&lastNObservations=30"
BINANCE = {"gold": ("PAXGUSDT", "Binance (or tokenisé PAXG)"), "btc": ("BTCUSDT", "Binance (BTC/USDT)")}
FRED_SER = {"es": "SP500", "nq": "NASDAQ100", "dow": "DJIA", "nikkei": "NIKKEI225", "oil": "DCOILWTICO", "brent": "DCOILBRENTEU"}  # sans clé
# clés quotidiennes calculables avec les cours officiels de la BCE (unités par euro) ; DXY : formule officielle de l'ICE
ECB_PAIR = {"eur": lambda r: r["USD"], "gbp": lambda r: r["USD"] / r["GBP"], "aud": lambda r: r["USD"] / r["AUD"], "nzd": lambda r: r["USD"] / r["NZD"],
            "jpy": lambda r: r["JPY"] / r["USD"], "cad": lambda r: r["CAD"] / r["USD"], "chf": lambda r: r["CHF"] / r["USD"],
            "dxy": lambda r: 50.14348112 * r["USD"] ** -0.576 * (r["JPY"] / r["USD"]) ** 0.136 * (r["USD"] / r["GBP"]) ** -0.119
            * (r["CAD"] / r["USD"]) ** 0.091 * (r["SEK"] / r["USD"]) ** 0.042 * (r["CHF"] / r["USD"]) ** 0.036}


def ref_series(key, m):
    """Série {date: valeur} d'une 2e source indépendante de Yahoo, et son nom ; None si aucune n'est joignable.
    Elle sert seulement à juger un saut : elle n'est jamais publiée à la place du chiffre de la source principale."""
    if key in REF_CACHE:
        return REF_CACHE[key]
    out = None
    try:
        if key in ECB_PAIR:
            if "ecb" not in REF_CACHE:
                rows, rates = fetch(ECB_URL, 20).splitlines(), {}
                h = rows[0].split(",")
                ic, it, iv = h.index("CURRENCY"), h.index("TIME_PERIOD"), h.index("OBS_VALUE")
                for ln in rows[1:]:
                    f = ln.split(",")
                    if len(f) > max(ic, it, iv) and f[iv]:
                        rates.setdefault(f[it], {})[f[ic]] = float(f[iv])
                REF_CACHE["ecb"] = rates
            ser = {}
            for d, r in REF_CACHE["ecb"].items():
                try:
                    ser[d] = ECB_PAIR[key](r)
                except Exception:
                    pass
            out = (ser, "cours officiels de la BCE") if ser else None
        elif key == "us10":
            h = ((m.get("fred") or {}).get("DGS10") or {}).get("hist") or []
            out = ({d: v for d, v in h if isinstance(v, (int, float))}, "FRED (taux à 10 ans officiel)") if h else None
        if out is None and key in BINANCE:
            rows = json.loads(fetch("https://data-api.binance.vision/api/v3/klines?symbol=%s&interval=1d&limit=30" % BINANCE[key][0], 20))
            ser = {datetime.fromtimestamp(int(k[0]) / 1000, timezone.utc).strftime("%Y-%m-%d"): float(k[4]) for k in rows}
            out = (ser, BINANCE[key][1]) if ser else None
        if out is None and key == "btc":
            rows = json.loads(fetch("https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=86400", 20))
            ser = {datetime.fromtimestamp(int(k[0]), timezone.utc).strftime("%Y-%m-%d"): float(k[4]) for k in rows}
            out = (ser, "Coinbase (BTC/USD)") if ser else None
        if out is None and key in FRED_SER and os.environ.get("FRED_API_KEY", "").strip():
            # API officielle avec la clé du robot 1 (secret GitHub, jamais affiché) : fiable depuis GitHub, contrairement au CSV sans clé
            # (sonde du 14 déc. 2026 : délai dépassé sur les 6 séries)
            j = json.loads(fetch("https://api.stlouisfed.org/fred/series/observations?" + urllib.parse.urlencode(
                {"series_id": FRED_SER[key], "api_key": os.environ["FRED_API_KEY"].strip(), "file_type": "json",
                 "observation_start": (NOW - timedelta(days=45)).strftime("%Y-%m-%d")}), 30))
            ser = {}
            for o in j.get("observations") or []:
                try:
                    ser[o["date"]] = float(o["value"])
                except (KeyError, ValueError):
                    pass  # « . » = jour sans cotation
            out = (ser, "FRED (%s)" % FRED_SER[key]) if ser else None
        if out is None and key in FRED_SER:
            rows = fetch("https://fred.stlouisfed.org/graph/fredgraph.csv?id=%s&cosd=%s" % (FRED_SER[key], (NOW - timedelta(days=45)).strftime("%Y-%m-%d")), 35).splitlines()
            ser = {}
            for ln in rows[1:]:
                f = ln.split(",")
                if len(f) >= 2 and re.match(r"\d{4}-\d\d-\d\d$", f[0]):
                    try:
                        ser[f[0]] = float(f[1])
                    except ValueError:
                        pass  # « . » = jour sans cotation
            out = (ser, "FRED (%s)" % FRED_SER[key]) if ser else None
    except Exception as e:
        NOTES.append("2e source de %s injoignable : %s" % (key, re.sub(r"api_key=\w+", "api_key=…", str(e))[:60]))
        out = None
    REF_CACHE[key] = out
    return out


def second_opinion(key, info, m):
    """Variation de la 2e source entre les deux mêmes dates : (variation, nom) ou None."""
    r = ref_series(key, m)
    if not r:
        return None
    ser, name = r
    d0, d1 = str(info["d0"])[:10], str(info["d1"])[:10]
    if d1 not in ser:
        return None  # la 2e source n'a pas encore cette séance : on ne juge pas
    before = [d for d in ser if d <= d0]
    if not before:
        return None
    v0 = ser[max(before)]
    return (ser[d1] / v0 - 1, name) if v0 else None


def ecart(s, k, d, v, why):
    e = {"s": s, "k": k, "d": d, "v": v, "why": why[:160], "at": STAMP}
    if not any(x.get("s") == s and x.get("k") == k and str(x.get("d")) == str(d) and x.get("v") == v for x in ECARTS):
        ECARTS.append(e)


def apply_ecarts(m):
    """Retire de macro.json les points jugés faux (même règle que apply_ecarts du robot 1). Renvoie le nombre de points retirés."""
    n = 0
    for e in ECARTS:
        s_ = ((m.get(e.get("s") or "") or {}).get(e.get("k") or ""))
        if not isinstance(s_, dict) or not isinstance(s_.get("c"), list):
            continue
        c, ohl, v = s_["c"], s_.get("ohl"), e.get("v")
        keep = [i for i, pt in enumerate(c) if not (isinstance(pt, list) and len(pt) >= 2 and str(pt[0]) == str(e.get("d"))
                                                    and isinstance(v, (int, float)) and abs(pt[1] - v) <= 1e-6 * max(1.0, abs(v)))]
        if len(keep) < len(c):
            if isinstance(ohl, list) and len(ohl) == len(c):
                s_["ohl"] = [ohl[i] for i in keep]
            s_["c"] = [c[i] for i in keep]
            s_.setdefault("r2x", []).append({"d": e.get("d"), "v": v, "why": e.get("why")})
            n += 1
    return n


def judge_numbers(sus, m):
    """Pour chaque chiffre encore douteux après la relance : 2e source, puis décision. Renvoie les soupçons qui restent « à vérifier »."""
    left = []
    for b, k, name, why, info in sus:
        t = info.get("t")
        if t in ("futur", "nul"):
            ecart("daily", k, info["d1"], info["v1"], why)
            log("num:" + k, name, why, "chiffre", "point retiré du site : une date dans le futur ou une valeur nulle est forcément fausse", "corrigé")
            continue
        if t == "saut":
            op = second_opinion(k, info, m)
            lim, ch = info.get("lim") or 0.1, info.get("ch") or 0
            if op and abs(op[0]) >= lim * 0.5 and (op[0] > 0) == (ch > 0):
                CONFIRMED[k] = "%s|%s" % (info["d1"], info["v1"])
                log("num:" + k, name, why, "chiffre", "vérifié auprès d'une 2e source (%s : %+.1f %%) : le mouvement est réel, chiffre gardé" % (op[1], op[0] * 100), "confirmé")
                continue
            if op:
                ecart("daily", k, info["d1"], info["v1"], "%s ; %s : %+.1f %% seulement" % (why, op[1], op[0] * 100))
                log("num:" + k, name, why, "chiffre", "contredit par une 2e source (%s : %+.1f %%) : point faux retiré du site" % (op[1], op[0] * 100), "corrigé")
                continue
            if abs(ch) >= 2 * lim:
                ecart("daily", k, info["d1"], info["v1"], why + " ; aucune 2e source joignable, saut plus de 2 fois le seuil")
                log("num:" + k, name, why, "chiffre", "aucune 2e source joignable ; saut énorme (plus de 2 fois le seuil) : point retiré par prudence", "corrigé")
                continue
        if t == "ecart_or":
            op = ref_series("gold", m)
            ref = op[0].get(str(info["d1"])[:10]) if op else None
            if ref:
                dd, di = abs(info["v1"] / ref - 1), abs(info["vi"] / ref - 1)
                if max(dd, di) > 0.03:
                    bad = ("daily", "gold", info["d1"], info["v1"]) if dd > di else ("intraday", "gold", info["ti"], info["vi"])
                    ecart(bad[0], bad[1], bad[2], bad[3], "%s ; %s : %s" % (why, op[1], round(ref, 1)))
                    log("num:" + k, name, why, "chiffre", "comparé à %s (%s) : %s faux retiré du site" % (op[1], round(ref, 1), "la clôture du jour" if bad[0] == "daily" else "la bougie horaire"), "corrigé")
                    continue
        left.append((b, k, name, why, info))
    return left


# ---------------------------------------------------------------- 4a. nouvelles adresses de flux (carnet)
RX_ALT = re.compile(r"<link[^>]+type=[\"']application/(?:rss|atom)\+xml[\"'][^>]*>", re.I)


def fetch(url, timeout=15, limit=600000):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*", "Accept-Language": "en-US,en;q=0.8"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read(limit).decode("utf-8", "replace")


def feed_ok(url, host):
    """Un flux est valable s'il donne au moins 3 titres, dont un de moins de 10 jours, sur le bon site."""
    sys.path.insert(0, os.path.join(ROOT, "scripts"))
    import update_data as ud  # même lecteur de flux que le robot 1
    items = ud.parse_feed(fetch(url))
    if "bing.com/news" in url:
        for g in items:
            um = re.search(r"[?&]url=([^&]+)", g.get("l") or "")
            if um:
                g["l"] = urllib.parse.unquote(um.group(1))
        items = [g for g in items if host in (g.get("l") or "")]
    recent = (NOW - timedelta(days=10)).strftime("%Y-%m-%d")
    newest = max((str(g.get("ts") or g.get("d") or "") for g in items), default="")
    if len(items) >= 3 and newest[:10] >= recent:
        return "%d titres, le plus récent le %s" % (len(items), newest[:10])
    return None


def discover(sid, x, cause):
    url = x.get("url") or ""
    host = urllib.parse.urlparse(url).netloc.lower()
    bare = host[4:] if host.startswith("www.") else host
    if not host:
        return None
    cands = []
    if cause == "adresse":
        try:
            home = fetch("https://%s/" % host, 12, 300000)
            for tag in RX_ALT.findall(home):
                h = re.search(r"href=[\"']([^\"']+)", tag)
                if h:
                    cands.append(urllib.parse.urljoin("https://%s/" % host, h.group(1).replace("&amp;", "&")))
        except Exception:
            pass
        cands += ["https://%s/%s" % (host, p) for p in ("feed/", "feed", "rss", "rss.xml", "feed.xml", "index.xml", "atom.xml", "news/rss", "rss/news")]
    cands.append("https://www.bing.com/news/search?format=rss&mkt=en-US&q=site%3A" + urllib.parse.quote(bare))  # titres via Bing Actualités
    old = (CARNET.get(sid) or {}).get("url")
    seen = set()
    for c in cands:
        if c in seen or c == url or c == old:
            continue
        seen.add(c)
        if time.time() - T0 > 200:
            break
        try:
            t = feed_ok(c, bare)
        except Exception:
            t = None
        if t:
            return c, t
    return None


# ---------------------------------------------------------------- 4b. relance ciblée des blocs du robot 1
def rerun(blocks):
    tmp = tempfile.mkdtemp(prefix="r2-")
    for f in os.listdir(DATA):
        if f.endswith(".json"):
            try:
                shutil.copy(os.path.join(DATA, f), tmp)
            except Exception:
                pass
    with open(os.path.join(tmp, "robot2.json"), "w", encoding="utf-8") as f:
        json.dump({"carnet": CARNET, "ecarts": ECARTS}, f)  # le robot 1 essaie les nouvelles adresses et écarte les chiffres déjà jugés faux
    out = os.path.join(tmp, "repair.json")
    env = dict(os.environ, MF_ONLY=",".join(sorted(blocks)), MF_OUT=os.path.join(tmp, "macro.json"), MF_OUT_CACHE=os.path.join(tmp, "robot-cache.json"),
               MF_REPAIR_OUT=out, MF_AIS_SECONDS="75", MF_BUDGET="240", PYTHONUNBUFFERED="1")
    for k, f in (("MF_OUT_SEAS", "seasonal.json"), ("MF_OUT_HIST", "macro-history.json"), ("MF_OUT_SURP", "surprises.json"), ("MF_OUT_TA", "macro-ta.json"),
                 ("MF_OUT_ETF", "gold-etf.json"), ("MF_OUT_REACT", "reactions.json"), ("MF_OUT_GEO", "geo-history.json")):
        env[k] = os.path.join(tmp, f)  # le mode réparation n'écrit jamais dans les vrais fichiers du site
    env.pop("ACCESS_CODE", None)
    try:
        p = subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "update_data.py")], env=env, cwd=tmp, capture_output=True, text=True, timeout=330)
        tail = (p.stdout or "")[-1500:] + (p.stderr or "")[-600:]
    except subprocess.TimeoutExpired:
        return None, "relance trop longue (plus de 5 min 30)"
    try:
        with open(out, encoding="utf-8") as f:
            return json.load(f), tail
    except Exception:
        return None, tail


SKIP_KEYS = ("generated", "sources", "diag", "sched", "geo_journal", "ais_file", "comtrade_file", "crosses",
             "gn_urls", "alt_cache", "sdn_vessels", "alert_sent", "og_img", "src_alert")  # clés gérées par le robot 1 seul


def deep_merge(a, b):
    for k, v in b.items():
        if isinstance(v, dict) and isinstance(a.get(k), dict):
            deep_merge(a[k], v)
        elif v not in (None, {}, [], ""):
            a[k] = v


def main():
    macro = load("macro.json")
    ok_pub = check_publication(macro)
    merged = False
    rerun_blocks, fixed = [], []
    if ok_pub:
        src = {x["id"]: x for x in macro.get("sources") or [] if isinstance(x, dict) and x.get("id")}
        bad = {sid: x for sid, x in src.items() if not x.get("ok") and not sid.startswith("robot.")}
        cls = {sid: classify(x) for sid, x in bad.items()}
        sus = check_numbers(macro)
        # 4a. adresses de remplacement pour les flux en panne (adresse changée ou site qui refuse GitHub)
        for sid, x in bad.items():
            if cls[sid] in ("adresse", "refus") and sid.startswith(("fl.", "art.", "an.")) and (STREAK.get(sid, 0) % 6 == 0):
                if (CARNET.get(sid) or {}).get("url") == x.get("url"):
                    CARNET.pop(sid, None)  # l'adresse du carnet ne marche plus elle non plus
                r = discover(sid, x, cls[sid])
                if r:
                    CARNET[sid] = {"url": r[0], "at": STAMP, "why": CAUSE[cls[sid]], "test": r[1], "old": x.get("url")}
                    log(sid, x.get("label") or sid, x.get("err") or "en échec", cls[sid], "nouvelle adresse trouvée et testée : %s (%s)" % (r[0][:90], r[1]), "adresse")
        # 4b. relance ciblée : blocs des sources réparables + blocs des chiffres douteux
        # panne passagère : relancée à chaque passage ; panne qui dure : aux 3 premiers passages puis 1 passage sur 6
        retry = lambda key: STREAK.get(key, 0) < 3 or STREAK.get(key, 0) % 6 == 0
        blocks = set()
        for sid, x in bad.items():
            if x.get("blk") and (cls[sid] == "passagere" or (cls[sid] in ("adresse", "refus", "programme") and retry(sid))):
                blocks.add(x["blk"])
        for b, k, n, why, info in sus:
            if retry("num:" + k):
                blocks.add(b)
        blocks.discard("")
        rerun_blocks = sorted(blocks)[:10]
        R = None
        if rerun_blocks:
            R, tail = rerun(rerun_blocks)
            if R is None:
                NOTES.append("relance sans résultat : " + re.sub(r"\s+", " ", tail or "")[-200:])
        if R:
            new = {x["id"]: x for x in R.get("sources") or [] if isinstance(x, dict) and x.get("id")}
            fixed = [sid for sid in bad if new.get(sid, {}).get("ok")]
            part = json.loads(json.dumps({k: macro.get(k) for k in ("daily", "intraday", "flash", "articles")}))
            deep_merge(part, {k: R[k] for k in part if R.get(k)})
            sus_after = check_numbers(part)
            gone = [x for x in sus if x[1] not in [t[1] for t in sus_after]]
            if fixed or gone:
                for sid in fixed:
                    new[sid]["r2"] = STAMP  # « réparé par le robot 2 »
                # une source qui marchait n'est jamais remplacée par un échec de la relance (panne passagère du robot 2 lui-même)
                srcs = [new[x["id"]] if x.get("id") in new and (new[x["id"]].get("ok") or not x.get("ok")) else x for x in macro.get("sources") or []]
                have = set(x.get("id") for x in srcs)
                srcs += [x for i, x in new.items() if i not in have]
                deep_merge(macro, {k: v for k, v in R.items() if k not in SKIP_KEYS})
                macro["sources"] = srcs
                (macro.setdefault("diag", {}))["robot2"] = "%s : %d source(s) réparée(s) par relance ciblée (%s)" % (STAMP, len(fixed), ", ".join(rerun_blocks))
                merged = True
            for sid in fixed:
                x = bad[sid]
                log(sid, x.get("label") or sid, x.get("err") or "en échec", cls[sid], "relance ciblée du bloc « %s »" % x.get("blk"), "réparé")
            for x in gone:
                log("num:" + x[1], x[2], x[3], "chiffre", "relance ciblée du bloc « %s » : chiffre corrigé par la source" % x[0], "réparé")
            sus = [x for x in sus if x not in gone]
            for sid in list(bad):
                if sid in new and not new[sid].get("ok"):
                    bad[sid] = new[sid]
                    cls[sid] = classify(new[sid])
        # 3b. chiffres encore douteux : 2e source, puis on agit (retrait du point faux) ou on garde (mouvement confirmé)
        n_ec0 = len(ECARTS)
        sus = judge_numbers(sus, macro)
        if apply_ecarts(macro) or len(ECARTS) > n_ec0:
            (macro.setdefault("diag", {}))["robot2_ecarts"] = "%s : chiffre(s) faux retiré(s) par le robot 2" % STAMP
            merged = True
        # bilan des problèmes restants
        for sid, x in bad.items():
            if sid in fixed:
                continue
            SEEN[sid] = {"l": x.get("label") or sid, "cause": cls[sid], "pb": x.get("err") or ("état : " + str(x.get("state") or "en échec")), "url": x.get("url"), "blk": x.get("blk")}
        for b, k, n, why, info in sus:
            SEEN["num:" + k] = {"l": n, "cause": "chiffre", "pb": why + " : pas de 2e source pour trancher, affiché « à vérifier »", "blk": b}
        STATE["last"] = {"checked": len(src), "fail": len(bad), "fixed": len(fixed), "suspects": len(sus), "rerun": rerun_blocks,
                         "classes": {c: sum(1 for v in cls.values() if v == c) for c in set(cls.values())}}
        STATE["suspects"] = [{"k": k, "n": n, "why": why, "blk": b} for b, k, n, why, info in sus]
    # suivi d'un passage à l'autre : nouveau problème, problème qui dure, problème disparu
    for key, p in SEEN.items():
        STREAK[key] = STREAK.get(key, 0) + 1
        if STREAK[key] == 1 and key != "robot1":
            act = {"cle": "rien à réparer par un robot : à fournir par vous", "licence": "rien à réparer : source fermée, dernier chiffre gardé",
                   "chiffre": "relancé, pas de 2e source pour trancher ; le chiffre reste affiché « à vérifier »"}.get(p["cause"], "relance ciblée sans succès ; nouvel essai au prochain passage")
            log(key, p["l"], p["pb"], p["cause"], act, "suivi" if p["cause"] in ("cle", "licence") else "en attente")
        if p["cause"] in ("cle", "licence"):
            continue
        if STREAK[key] >= 3:
            ntfy("Robot 2 : panne non reparee", "%s\nProbleme : %s\nCause : %s\nLe robot 2 a essaye %d fois. %s" % (
                p["l"][:90], str(p["pb"])[:160], CAUSE.get(p["cause"], p["cause"]), STREAK[key],
                "Les derniers chiffres valables restent affiches."), key)
    for key in list(STREAK):
        if key not in SEEN:
            STREAK.pop(key, None)
    STATE.update({"generated": STAMP, "dur": round(time.time() - T0), "dry": DRY, "carnet": CARNET, "streak": STREAK, "ecarts": ECARTS[-60:],
                  "confirmed": {k: v for k, v in CONFIRMED.items() if v.split("|")[0] >= (NOW - timedelta(days=7)).strftime("%Y-%m-%d")},
                  "alerted": {k: v for k, v in ALERTED.items() if v > (NOW - timedelta(days=3)).strftime("%Y-%m-%dT%H:%MZ")},
                  "problems": [dict(p, id=k, n=STREAK.get(k, 0)) for k, p in SEEN.items()],
                  "journal": JOURNAL[-300:], "notes": NOTES[-10:]})
    STATE.pop("pass_actions", None)
    STATE.pop("issues", None)
    files = ["robot2.json"]
    if merged:
        # on ne publie la fusion que si le robot 1 n'a rien publié entre-temps (sinon ses données, plus récentes, gardent la main).
        # Pas de test « robot 1 en cours » : son job « relais » reste ouvert presque tout le temps (vu le 13 déc. 2026) ; s'il publie
        # après nous, il repart de notre fichier ou le remplace par plus récent, sans dégât.
        same = True
        if not DRY:
            try:
                subprocess.run(["git", "fetch", "-q", "origin", "data"], cwd=ROOT, timeout=60, check=True)
                cur = json.loads(subprocess.run(["git", "show", "FETCH_HEAD:data/macro.json"], cwd=ROOT, capture_output=True, text=True, timeout=60).stdout)
                same = cur.get("generated") == macro.get("generated")
            except Exception:
                same = False
        if same:
            with open(os.path.join(DATA, "macro.json"), "w", encoding="utf-8") as f:
                f.write(json.dumps(macro, ensure_ascii=False, separators=(",", ":")))
            files.append("macro.json")
        else:
            NOTES.append("réparation non publiée : le robot 1 a publié des données plus récentes pendant le contrôle ; il reprend la main")
            STATE["notes"] = NOTES[-10:]
    with open(os.path.join(DATA, "robot2.json"), "w", encoding="utf-8") as f:
        f.write(json.dumps(STATE, ensure_ascii=False, separators=(",", ":")))
    with open(FILES_OUT, "w", encoding="utf-8") as f:
        f.write(" ".join(files))
    print("BILAN robot 2 : %d problème(s) suivi(s), %d réparé(s), blocs relancés : %s, fichiers à publier : %s (%.0f s)" % (
        len(SEEN), len(fixed), ", ".join(rerun_blocks) or "aucun", " ".join(files), time.time() - T0), flush=True)


def besoin():
    """21 déc. 2026 : le robot 1 pose la question à la fin de son passage ; le robot 2 n'est lancé que s'il a du travail.
    Aucune action ici (ni relance, ni alerte, ni fichier écrit). Réponse : la raison, ou « » si rien à faire."""
    m = load("macro.json")
    if not isinstance(m, dict) or not m.get("sources"):
        return "fichier du robot 1 illisible"
    try:
        age = (NOW - datetime.strptime(STATE["generated"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc)).total_seconds() / 60
    except Exception:
        age = 9999
    if age >= 115:
        return "contrôle complet (toutes les 2 h)"
    fixable = lambda c: c not in ("cle", "licence")
    bad = {x["id"]: x for x in m["sources"] if isinstance(x, dict) and x.get("id") and not x.get("ok") and not str(x["id"]).startswith("robot.")}
    keys = [sid for sid, x in bad.items() if fixable(classify(x))] + ["num:" + x[1] for x in check_numbers(m)]
    # nouveau problème : tout de suite, trois passages de suite ; problème qui dure : une fois par heure
    hot = [k for k in keys if STREAK.get(k, 0) < 3 or age >= 55]
    if hot:
        return "à réparer ou à vérifier : " + ", ".join(hot[:4])
    gone = [p.get("id") for p in STATE.get("problems") or [] if fixable(p.get("cause")) and p.get("id") not in keys]
    if gone:
        return "problème disparu, journal à mettre à jour : " + ", ".join(str(x) for x in gone[:4])
    for e in (m.get("calendar") or {}).get("events") or []:
        t = planning.when(e)
        if t and e.get("i") in ("High", "Medium") and e.get("a") and timedelta(0) <= NOW - t <= timedelta(minutes=12):
            return "chiffre qui vient de sortir : %s %s" % (e.get("c"), e.get("t"))
    return ""


if __name__ == "__main__":
    if "--besoin" in sys.argv:
        try:
            print(besoin())
        except Exception as x:
            print("contrôle impossible (%s)" % str(x)[:80])  # dans le doute, le robot 2 passe
        sys.exit(0)
    main()
