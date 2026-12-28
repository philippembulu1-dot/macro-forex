#!/usr/bin/env python3
"""Robot de mise à jour : récupère des données publiques gratuites et écrit data/macro.json
(et data/seasonal.json pour la saisonnalité 20 ans, recalculée une fois par semaine).

Règles :
- chaque source est isolée : une panne n'empêche pas les autres, l'échec est noté dans le fichier ;
- aucune clé API, bibliothèque standard Python uniquement ;
- aucune valeur inventée : une source en échec reste vide, le site affiche « échec ».

Test hors ligne : MF_MOCK_DIR=<dossier> lit des fichiers au lieu d'Internet.
Diagnostic : MF_ONLY=fred,cot,... ne lance que certaines sources."""
import base64
import email.utils
import csv
import gzip, io, json, os, re, sys, time, statistics, threading, urllib.request, urllib.parse, urllib.error, zipfile
import html as _html
import contextvars
from concurrent.futures import ThreadPoolExecutor as _TPE, wait
import planning  # horaires des robots (scripts/planning.py)
_STEP = contextvars.ContextVar("mf_step", default=None)   # 13 déc. 2026 : bloc en cours, connu de note() même dans les sous-tâches
STEP_OF = {}   # source -> bloc qui l'a produite (pour la seconde chance)


class ThreadPoolExecutor(_TPE):
    """Comme ThreadPoolExecutor, mais chaque tâche garde le « bloc en cours » de celle qui l'a lancée."""
    def submit(self, fn, *a, **k):
        return super().submit(contextvars.copy_context().run, fn, *a, **k)
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta, date

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.environ.get("MF_OUT", os.path.join(ROOT, "data", "macro.json"))
OUT_SEAS = os.environ.get("MF_OUT_SEAS", os.path.join(ROOT, "data", "seasonal.json"))
OUT_HIST = os.environ.get("MF_OUT_HIST", os.path.join(ROOT, "data", "macro-history.json"))
OUT_SURP = os.environ.get("MF_OUT_SURP", os.path.join(ROOT, "data", "surprises.json"))
OUT_TA = os.environ.get("MF_OUT_TA", os.path.join(ROOT, "data", "macro-ta.json"))   # bougies des paires croisées : chargées par le site à la demande
DIAG = {}
PREVIOUS = {}
try:  # fichier précédent : sert à conserver les dernières données valides d'une source instable
    with open(OUT, encoding="utf-8") as _f:
        PREVIOUS = json.load(_f)
except Exception:
    PREVIOUS = {}
# 19 déc. 2026 : restauration UNIQUE de l'historique écrasé le 18 déc. à 22 h 21 UTC (coupure réseau : le robot était reparti des
# fichiers de main du 28 nov.). Copie du 18 déc. 21 h 39 UTC dans data-restore/ (main). Le repère « restored » de macro.json
# empêche de la rejouer ; le robot 2 (relance partielle) n'y touche pas.
RESTORE_TAG = "2026-12-19-historique"
RESTORED = list(PREVIOUS.get("restored") or [])
if RESTORE_TAG not in RESTORED and not os.environ.get("MF_REPAIR_OUT") and datetime.now(timezone.utc) < datetime(2026, 12, 20, 12, tzinfo=timezone.utc):  # fenêtre courte : jamais rejouée plus tard
    _rd = os.path.join(ROOT, "data-restore")
    if os.path.isdir(_rd):
        import shutil as _sh
        for _fn in sorted(os.listdir(_rd)):
            if _fn.endswith(".json"):
                try:
                    with open(os.path.join(_rd, _fn), encoding="utf-8") as _f:
                        json.load(_f)  # fichier lisible avant de remplacer quoi que ce soit
                    _sh.copyfile(os.path.join(_rd, _fn), os.path.join(os.path.dirname(os.path.abspath(OUT)), _fn))
                    print("Historique restauré :", _fn)
                except Exception as _e:
                    print("Restauration impossible :", _fn, _e)
        RESTORED.append(RESTORE_TAG)
# Mémoires internes du robot (adresses d'articles, équivalents publics) : gardées dans un fichier à part, JAMAIS dans macro.json,
# car le site ne les lit pas et elles pesaient plus de la moitié du fichier téléchargé par chaque visiteur (nov. 2026).
OUT_CACHE = os.environ.get("MF_OUT_CACHE", os.path.join(os.path.dirname(os.path.abspath(OUT)), "robot-cache.json"))
CACHE_KEYS = ("gn_urls", "alt_cache", "sdn_vessels", "alert_sent", "og_img")
try:  # les paires croisées vivent dans macro-ta.json (sorties de macro.json) : on les reprend comme dernière donnée valide
    with open(OUT_TA, encoding="utf-8") as _f:
        _ta = json.load(_f)
    if isinstance(_ta.get("crosses"), dict) and not PREVIOUS.get("crosses"):
        PREVIOUS["crosses"] = _ta["crosses"]
except Exception:
    pass
try:  # le fichier à part prime ; à défaut (première fois), on reprend ce qui restait dans l'ancien macro.json
    with open(OUT_CACHE, encoding="utf-8") as _f:
        _rc = json.load(_f)
    for _k in CACHE_KEYS:
        if isinstance(_rc.get(_k), dict):
            PREVIOUS[_k] = _rc[_k]
except Exception:
    pass
MOCK = os.environ.get("MF_MOCK_DIR")
ONLY = set(x for x in os.environ.get("MF_ONLY", "").split(",") if x)
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
NOW = datetime.now(timezone.utc)
TODAY = NOW.strftime("%Y-%m-%d")
SOURCES = []
LOCK = threading.Lock()
T0 = time.time()


def want(group):
    return not ONLY or group in ONLY


def http(key, url, tries=2, headers=None, timeout=20):
    if MOCK:
        p = os.path.join(MOCK, key)
        if not os.path.exists(p):
            raise IOError("mock absent: " + key)
        with open(p, encoding="utf-8") as f:
            return f.read()
    last = None
    # 11 déc. 2026 : pannes passagères (5xx, 429, délai, connexion coupée) = au moins 3 essais espacés (2 s puis 6 s) ;
    # refus définitifs (403, 404…) = arrêt immédiat. Les sources encore en échec sont reprises au passage suivant (15 min).
    for i in range(max(tries, 3)):
        if i >= tries and not transient:
            break
        transient = False
        try:
            hd = {"User-Agent": UA, "Accept": "*/*", "Accept-Language": "en-US,en;q=0.8"}
            hd.update(headers or {})
            req = urllib.request.Request(url, headers=hd)
            # Durée maximale par téléchargement : un serveur qui répond au compte-gouttes est coupé.
            end = time.time() + timeout * 3
            buf = bytearray()
            with urllib.request.urlopen(req, timeout=timeout) as r:
                while True:
                    chunk = r.read(65536)
                    if not chunk:
                        break
                    buf.extend(chunk)
                    if time.time() > end:
                        raise TimeoutError("réponse trop lente (> %d s)" % (timeout * 3))
            raw = bytes(buf)
            if raw[:2] == b"\x1f\x8b":   # réponse compressée (BCE, Polymarket) : on décompresse
                raw = gzip.decompress(raw)
            return raw.decode("utf-8-sig", "replace")
        except urllib.error.HTTPError as e:  # 4xx : inutile d'insister (sauf 429)
            last = e
            if e.code in (400, 401, 403, 404, 410, 418):
                break
            transient = e.code == 429 or e.code >= 500
            time.sleep((2, 6, 6)[min(i, 2)])
        except Exception as e:  # noqa
            last = e
            transient = not isinstance(e, (ValueError, UnicodeError))
            time.sleep((2, 6, 6)[min(i, 2)])
    raise last


def fr_err(e):
    """Messages d'erreur en français simple."""
    t = str(e)
    m = re.search(r"HTTP Error (\d+)", t)
    if m:
        c = int(m.group(1))
        return {403: "accès refusé par le site (403)", 404: "adresse introuvable (404)", 418: "le site refuse les robots (418)",
                429: "trop de demandes, le site limite (429)", 500: "erreur du site (500)", 502: "site indisponible (502)",
                503: "site indisponible (503)"}.get(c, "erreur du site (%d)" % c)
    if "timed out" in t or "TimeoutError" in t or "trop lente" in t:
        return "le site n'a pas répondu à temps" + (" (" + t + ")" if "trop lente" in t else "")
    if "is not in list" in t:
        return "format du fichier changé (" + t[:60] + ")"
    if "Name or service not known" in t or "getaddrinfo" in t:
        return "adresse du site introuvable"
    if "Connection reset" in t or "Connection refused" in t:
        return "connexion refusée par le site"
    if "Expecting value" in t or "JSONDecodeError" in t:
        return "réponse illisible (pas du JSON)"
    return t


PREV_SRC = None


def note(sid, label, kind, ok, asof=None, err=None, url=None):
    global PREV_SRC
    with LOCK:
        # 3 déc. 2026 (tableau de surveillance) : heure du contrôle, dernière collecte réussie, échecs d'affilée
        if PREV_SRC is None:
            PREV_SRC = {x.get("id"): x for x in (PREVIOUS.get("sources") or [])}
        pv, now_ = PREV_SRC.get(sid) or {}, NOW.strftime("%Y-%m-%dT%H:%MZ")
        if _STEP.get():
            STEP_OF[sid] = _STEP.get()
        SOURCES.append({"id": sid, "label": label, "kind": kind, "ok": bool(ok), "asof": asof,
                        "err": (fr_err(err)[:160] if err else None), "url": re.sub(r"^(il|ing):", "", url) if url else url, "at": now_,
                        "okat": now_ if ok else pv.get("okat"), "fails": 0 if ok else int(pv.get("fails") or 0) + 1,
                        "blk": _STEP.get() or pv.get("blk")})  # 13 déc. 2026 : bloc d'origine, pour que le robot 2 relance le bon bloc
        # affichage immédiat : on suit la progression dans l'onglet Actions
        print("[%4.0fs] %-5s %-26s %s" % (time.time() - T0, "ok" if ok else "ÉCHEC", sid, asof if ok else fr_err(err)[:110]), flush=True)


def period_date(p):
    """Période SDMX/OCDE en date AAAA-MM-JJ comparable : « 2026-Q3 » → 2026-09-30, « 2026-10 » → 2026-10-01.
    (Comparer les textes bruts classait « 2026-Q3 » après « 2026-10 ».)"""
    p = str(p or "")
    m = re.match(r"^(\d{4})-Q([1-4])$", p)
    if m:
        return m.group(1) + "-" + ("03-31", "06-30", "09-30", "12-31")[int(m.group(2)) - 1]
    if re.match(r"^\d{4}-\d{2}$", p):
        return p + "-01"
    if re.match(r"^\d{4}$", p):
        return p + "-12-31"
    return p[:10]


def num(s):
    try:
        v = float(str(s).replace(",", "").strip())
        return v if v == v else None
    except (TypeError, ValueError):
        return None


def parse_date(s):
    if not s:
        return None
    from email.utils import parsedate_to_datetime
    try:
        return parsedate_to_datetime(s).astimezone(timezone.utc).strftime("%Y-%m-%d")
    except Exception:
        m = re.match(r"(\d{4}-\d{2}-\d{2})", s)
        return m.group(1) if m else None


# ---------------------------------------------------------------- FRED (CSV public, sans clé)
FRED_DAILY = [
    ("DGS10", "Rendement US 10 ans", "daily"), ("DGS2", "Rendement US 2 ans", "daily"),
    ("T10Y2Y", "Écart 10 ans − 2 ans", "daily"), ("DFII10", "Rendement réel 10 ans (TIPS)", "daily"),
    ("T10YIE", "Inflation anticipée 10 ans (breakeven)", "daily"), ("T5YIFR", "Inflation anticipée 5 ans dans 5 ans", "daily"),
    ("VIXCLS", "VIX", "daily"), ("GVZCLS", "Volatilité implicite de l'or (GVZ)", "daily"),
    ("DFEDTARU", "Fed : borne haute", "daily"), ("DFEDTARL", "Fed : borne basse", "daily"),
    ("ECBDFR", "BCE : taux de dépôt", "daily"), ("DTWEXBGS", "Dollar large (indice Fed)", "daily"),
    ("BAMLH0A0HYM2", "Spread de crédit haut rendement (US)", "daily"), ("BAMLC0A0CM", "Spread de crédit qualité (US)", "daily"),
    ("NFCI", "Conditions financières (Fed Chicago)", "weekly"), ("STLFSI4", "Stress financier (Fed St. Louis)", "weekly"),
    ("WALCL", "Bilan de la Fed", "weekly"),
]
FRED_MONTHLY = [("CPIAUCSL", "IPC US"), ("CPILFESL", "IPC US sous-jacent"), ("PCEPILFE", "PCE sous-jacent US"),
                ("UNRATE", "Chômage US"), ("PAYEMS", "Emplois US")]
# Séries OCDE relayées par FRED : retard de plusieurs semaines, certaines arrêtées. Gardées en dernier recours.
OECD_RATES = [("GB", "BoE"), ("JP", "BoJ"), ("CH", "BNS"), ("AU", "RBA"), ("CA", "BoC"), ("NZ", "RBNZ")]
OECD_CPI = [("EZ", "zone euro"), ("GB", "Royaume-Uni"), ("JP", "Japon"), ("CH", "Suisse"), ("CA", "Canada"), ("AU", "Australie"), ("NZ", "Nouvelle-Zélande")]


def fred(sid, start):
    url = "https://fred.stlouisfed.org/graph/fredgraph.csv?id=%s&cosd=%s" % (sid, start)
    txt = http("fred_" + sid + ".csv", url, tries=1, timeout=35)
    rows = list(csv.reader(io.StringIO(txt)))
    if not rows or len(rows[0]) < 2 or not re.match(r"(observation_date|DATE)$", rows[0][0].strip(), re.I):
        raise ValueError("format inattendu: " + (",".join(rows[0])[:60] if rows else "vide"))
    out = []
    for r in rows[1:]:
        if len(r) < 2:
            continue
        v = num(r[1])  # FRED met "." quand la valeur manque
        if v is not None:
            out.append((r[0].strip()[:10], v))
    if not out:
        raise ValueError("série vide")
    return out


def year_ago(obs):
    y, m = obs[-1][0][:4], obs[-1][0][5:7]
    tgt = "%d-%s" % (int(y) - 1, m)
    for d, v in obs:
        if d[:7] == tgt:
            return v
    return None


def yoy_series(obs):
    """Glissements sur 12 mois calculés PAR DATE (jamais par position) : chaque point est comparé au même mois
    de l'année précédente. Si ce mois manque (octobre 2025, non collecté par le BLS pendant l'arrêt de
    l'administration), le point est omis au lieu d'être comparé au mauvais mois."""
    idx = {d[:7]: v for d, v in obs}
    out = []
    for d, v in obs:
        base = idx.get("%d-%s" % (int(d[:4]) - 1, d[5:7]))
        if base:
            out.append((d, round((v / base - 1) * 100, 2)))
    return out


def mom(o):
    """Variation sur 1 mois du dernier point, seulement si le mois précédent existe (calcul par date)."""
    if not o or len(o) < 2:
        return None
    (d1, v1), (d0, v0) = o[-1], o[-2]
    y, m = int(d1[:4]), int(d1[5:7])
    py, pm = (y, m - 1) if m > 1 else (y - 1, 12)
    if d0[:7] != "%d-%02d" % (py, pm) or not v0:
        return None
    return {"v": round((v1 / v0 - 1) * 100, 2), "asof": d1}


def yoy_annot(o):
    """Glissement annuel du dernier mois qui en a un (calcul par date) + variation mensuelle du dernier mois publié,
    et une note quand le BLS ne publie pas le glissement du dernier mois (mois de référence non collecté)."""
    y = yoy(o) or yoy(o[:-1]) or yoy(o[:-2]) if o else None
    if not y:
        return None
    if o[-1][0] != y["asof"]:
        y["last_obs"] = o[-1][0]
        y["note"] = ("Glissement annuel de %s non publié par le BLS (mois de référence de l'année précédente non collecté) : "
                     "dernier glissement officiel = %s." % (o[-1][0][:7], y["asof"][:7]))
    m1 = mom(o)
    if m1:
        y["mom"] = m1
    return y


def yoy(o):
    """Glissement annuel du dernier point et du précédent (séries d'indice mensuelles)."""
    if not o or len(o) < 14:
        return None
    ya, ya2 = year_ago(o), year_ago(o[:-1])
    if not ya:
        return None
    return {"v": round((o[-1][1] / ya - 1) * 100, 2), "prev": round((o[-2][1] / ya2 - 1) * 100, 2) if ya2 else None, "asof": o[-1][0]}


def poly_get(key, url, tries=2, timeout=25):
    """Polymarket (API gamma) refuse parfois (406) selon l'identité du client : on réessaie avec d'autres en-têtes."""
    last = None
    for hd in ({"Accept": "application/json", "Accept-Encoding": "gzip"}, {"Accept": "application/json", "Accept-Encoding": "gzip", "User-Agent": "macro-forex/1.0 (+https://github.com/philippembulu1-dot/macro-forex)", "Accept-Language": ""}, {"Accept": "application/json", "User-Agent": "curl/8.5.0"}):
        try:
            return http(key, url, tries=1, headers=hd, timeout=timeout)
        except urllib.error.HTTPError as e:
            try:
                body = e.read()[:120].decode("utf-8", "replace")
            except Exception:
                body = ""
            last = ValueError("HTTP %s (%s)" % (e.code, body.replace("\n", " ")))
        except Exception as e:
            last = e
    raise last


FRED_OK = {"v": None}


def fred_reachable():
    """Un seul essai rapide : si FRED ne répond pas aux serveurs de GitHub, inutile d'attendre 35 séries."""
    if FRED_OK["v"] is None:
        try:
            fred("DGS10", (NOW - timedelta(days=20)).strftime("%Y-%m-%d"))
            FRED_OK["v"] = True
        except Exception as e:
            FRED_OK["v"] = False
            FRED_OK["err"] = "FRED injoignable depuis GitHub (%s)" % str(e)[:80]
    return FRED_OK["v"]


def do_fred(data):
    if not fred_reachable():
        for sid, label, kind in FRED_DAILY:
            note("fred." + sid, label, kind, False, err=FRED_OK["err"], url="https://fred.stlouisfed.org/series/" + sid)
        for sid, label in FRED_MONTHLY:
            note("fred." + sid, label, "monthly", False, err=FRED_OK["err"], url="https://fred.stlouisfed.org/series/" + sid)
        fallbacks(data)
        return
    start_d = (NOW - timedelta(days=400)).strftime("%Y-%m-%d")
    start_m = (NOW - timedelta(days=900)).strftime("%Y-%m-%d")
    def one_d(item):
        sid, label, kind = item
        try:
            o = fred(sid, start_d)
            data["fred"][sid] = {"v": o[-1][1], "prev": o[-2][1] if len(o) > 1 else None, "asof": o[-1][0],
                                 "hist": [[d, v] for d, v in o[-260:]]}
            note("fred." + sid, label, kind, True, o[-1][0], url="https://fred.stlouisfed.org/series/" + sid)
        except Exception as e:
            note("fred." + sid, label, kind, False, err=e, url="https://fred.stlouisfed.org/series/" + sid)

    raw = {}

    def one_m(item):
        sid, label = item
        try:
            raw[sid] = fred(sid, start_m)
            note("fred." + sid, label, "monthly", True, raw[sid][-1][0], url="https://fred.stlouisfed.org/series/" + sid)
        except Exception as e:
            note("fred." + sid, label, "monthly", False, err=e, url="https://fred.stlouisfed.org/series/" + sid)

    with ThreadPoolExecutor(4) as ex:
        list(ex.map(one_d, FRED_DAILY))
        list(ex.map(one_m, FRED_MONTHLY))
    fallbacks(data)
    d = data["derived"]
    for sid, key in (("CPIAUCSL", "us_cpi"), ("CPILFESL", "us_core"), ("PCEPILFE", "us_pce_core")):
        y = yoy_annot(raw.get(sid)) if sid != "PCEPILFE" else yoy(raw.get(sid))
        if y:
            d[key] = y
    if raw.get("UNRATE") and len(raw["UNRATE"]) > 1:
        o = raw["UNRATE"]
        d["us_unemp"] = {"v": o[-1][1], "prev": o[-2][1], "asof": o[-1][0]}
    if raw.get("PAYEMS") and len(raw["PAYEMS"]) > 2:
        o = raw["PAYEMS"]
        d["us_nfp"] = {"v": round(o[-1][1] - o[-2][1]), "prev": round(o[-2][1] - o[-3][1]), "asof": o[-1][0]}


# ---------------------------------------------------------------- Secours officiels quand FRED ne répond pas
# Correspondance colonnes du Trésor -> séries FRED (mêmes chiffres, publiés par la Fed de Saint-Louis à partir du Trésor).
# 2 déc. 2026 : l'ancien fichier CSV du Trésor renvoie « introuvable » (site refait) ; FRED prend le relais.
UST_FRED = {"1 MO": "DGS1MO", "3 MO": "DGS3MO", "6 MO": "DGS6MO", "1 YR": "DGS1", "2 YR": "DGS2", "3 YR": "DGS3", "5 YR": "DGS5", "7 YR": "DGS7",
            "10 YR": "DGS10", "20 YR": "DGS20", "30 YR": "DGS30"}
UST_FRED_REAL = {"5 YR": "DFII5", "7 YR": "DFII7", "10 YR": "DFII10", "20 YR": "DFII20", "30 YR": "DFII30"}


def treasury(kind, cols):
    """Taux du Trésor américain : CSV du Trésor, sinon les mêmes séries via FRED."""
    try:
        return treasury_csv(kind, cols)
    except Exception as e:
        DIAG["ust_csv"] = fr_err(e)[:80]
    mp = UST_FRED_REAL if "real" in kind else UST_FRED
    start = "%d-01-01" % (NOW.year - 1)
    out, key = {}, os.environ.get("FRED_API_KEY", "").strip()
    for c in cols:
        sid = mp.get(c.upper())
        if not sid:
            continue
        try:
            if key:  # API officielle avec la clé (fiable depuis GitHub)
                url = "https://api.stlouisfed.org/fred/series/observations?" + urllib.parse.urlencode({"series_id": sid, "api_key": key, "file_type": "json", "observation_start": start})
                j = json.loads(http("fredapi_%s.json" % sid, url, tries=2, timeout=30))
                out[c] = [(o["date"], num(o["value"])) for o in j.get("observations", []) if num(o.get("value")) is not None]
            else:
                out[c] = fred(sid, start)
        except Exception as e:
            DIAG["ust_fred_" + sid] = fr_err(e)[:60]
    if not out:
        raise ValueError("Trésor et FRED indisponibles")
    return out


def treasury_csv(kind, cols):
    """Trésor américain : CSV quotidien sans clé. kind = daily_treasury_yield_curve ou daily_treasury_real_yield_curve."""
    obs = {}
    for yr in (NOW.year - 1, NOW.year):
        url = ("https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/%d/all"
               "?type=%s&field_tdr_date_value=%d&page&_format=csv" % (yr, kind, yr))
        rows = list(csv.DictReader(io.StringIO(http("ust_%s_%d.csv" % (kind, yr), url, timeout=30))))
        for r in rows:
            d = datetime.strptime(r["Date"].strip(), "%m/%d/%Y").strftime("%Y-%m-%d")
            for c in cols:
                key = next((k for k in r if k and k.strip().upper() == c.upper()), None)
                v = num(r.get(key)) if key else None
                if v is not None:
                    obs.setdefault(c, {})[d] = v
    return {c: sorted(v.items()) for c, v in obs.items()}


def cboe(sym):
    url = "https://cdn.cboe.com/api/global/us_indices/daily_prices/%s_History.csv" % sym
    out = []
    for r in csv.DictReader(io.StringIO(http("cboe_%s.csv" % sym, url, timeout=30))):
        v = num(r.get("CLOSE") or r.get(sym))
        if v is not None:
            out.append((datetime.strptime(r["DATE"].strip(), "%m/%d/%Y").strftime("%Y-%m-%d"), v))
    return out


def put(data, sid, obs, via):
    if not obs:
        raise ValueError("série vide")
    obs = sorted(obs)[-260:]
    data["fred"][sid] = {"v": obs[-1][1], "prev": obs[-2][1] if len(obs) > 1 else None, "asof": obs[-1][0],
                         "hist": [[d, v] for d, v in obs], "via": via}


NOMINAL, REAL = {}, {}


def fallbacks(data):
    F = data["fred"]
    need = lambda *ids: [i for i in ids if i not in F]
    if need("DGS10", "DGS2", "T10Y2Y"):
        try:
            t = treasury("daily_treasury_yield_curve", ["2 Yr", "5 Yr", "10 Yr"])
            NOMINAL.update(t)
            ten, two = t.get("10 Yr", []), t.get("2 Yr", [])
            if "DGS10" not in F:
                put(data, "DGS10", ten, "Trésor US")
            if "DGS2" not in F:
                put(data, "DGS2", two, "Trésor US")
            if "T10Y2Y" not in F:
                d2 = dict(two)
                put(data, "T10Y2Y", [(d, round(v - d2[d], 2)) for d, v in ten if d in d2], "Trésor US (10 ans − 2 ans)")
            note("ust.nominal", "Taux US 2 et 10 ans (Trésor américain, secours)", "daily", True, F["DGS10"]["asof"],
                 url="https://home.treasury.gov/resource-center/data-chart-center/interest-rates")
        except Exception as e:
            note("ust.nominal", "Taux US 2 et 10 ans (Trésor américain, secours)", "daily", False, err=e,
                 url="https://home.treasury.gov/resource-center/data-chart-center/interest-rates")
    if need("DFII10"):
        try:
            rt = treasury("daily_treasury_real_yield_curve", ["5 YR", "10 YR"])
            REAL.update(rt)
            put(data, "DFII10", rt.get("10 YR", []), "Trésor US")
            note("ust.real", "Taux réel US 10 ans (Trésor américain, secours)", "daily", True, F["DFII10"]["asof"],
                 url="https://home.treasury.gov/resource-center/data-chart-center/interest-rates")
        except Exception as e:
            note("ust.real", "Taux réel US 10 ans (Trésor américain, secours)", "daily", False, err=e,
                 url="https://home.treasury.gov/resource-center/data-chart-center/interest-rates")
    for sym, sid in (("VIX", "VIXCLS"), ("GVZ", "GVZCLS")):
        if need(sid):
            try:
                put(data, sid, cboe(sym), "CBOE")
                note("cboe." + sym, sym + " (CBOE, secours)", "daily", True, F[sid]["asof"], url="https://www.cboe.com/tradable_products/vix/")
            except Exception as e:
                note("cboe." + sym, sym + " (CBOE, secours)", "daily", False, err=e, url="https://www.cboe.com/tradable_products/vix/")
    if need("DFEDTARU", "DFEDTARL"):
        try:
            j = json.loads(http("nyfed_effr.json", "https://markets.newyorkfed.org/api/rates/unsecured/effr/last/30.json", timeout=30))
            rows = sorted(j.get("refRates") or [], key=lambda r: r["effectiveDate"])
            put(data, "DFEDTARU", [(r["effectiveDate"], num(r.get("targetRateTo"))) for r in rows if num(r.get("targetRateTo")) is not None], "Fed de New York")
            put(data, "DFEDTARL", [(r["effectiveDate"], num(r.get("targetRateFrom"))) for r in rows if num(r.get("targetRateFrom")) is not None], "Fed de New York")
            note("nyfed.target", "Fourchette cible de la Fed (Fed de New York, secours)", "daily", True, F["DFEDTARU"]["asof"],
                 url="https://www.newyorkfed.org/markets/reference-rates/effr")
        except Exception as e:
            note("nyfed.target", "Fourchette cible de la Fed (Fed de New York, secours)", "daily", False, err=e,
                 url="https://www.newyorkfed.org/markets/reference-rates/effr")
    # Inflation anticipée = taux nominal − taux réel (c'est la définition utilisée par FRED pour T10YIE)
    if need("T10YIE", "T5YIFR") and NOMINAL.get("10 Yr") and REAL.get("10 YR"):
        try:
            n10, r10 = dict(NOMINAL["10 Yr"]), dict(REAL["10 YR"])
            n5, r5 = dict(NOMINAL.get("5 Yr", [])), dict(REAL.get("5 YR", []))
            be10 = [(d, round(n10[d] - r10[d], 2)) for d in sorted(r10) if d in n10]
            if "T10YIE" not in F:
                put(data, "T10YIE", be10, "calcul maison : 10 ans nominal − réel (Trésor US)")
            if "T5YIFR" not in F and n5 and r5:
                b10 = dict(be10)
                put(data, "T5YIFR", [(d, round(2 * b10[d] - (n5[d] - r5[d]), 2)) for d in sorted(r5) if d in n5 and d in b10],
                    "calcul maison : 2 × inflation 10 ans − inflation 5 ans (Trésor US)")
            note("calc.breakeven", "Inflation anticipée 10 ans et 5 ans dans 5 ans (calcul maison, Trésor US)", "daily", True, F["T10YIE"]["asof"],
                 url="https://home.treasury.gov/resource-center/data-chart-center/interest-rates")
        except Exception as e:
            note("calc.breakeven", "Inflation anticipée (calcul maison, Trésor US)", "daily", False, err=e)
    # Indice du dollar (formule officielle du DXY) recalculé avec les taux de référence BCE
    if need("DTWEXBGS") and "DXY" not in F:
        try:
            url = "https://data-api.ecb.europa.eu/service/data/EXR/D.USD+JPY+GBP+CAD+SEK+CHF.EUR.SP00.A?format=csvdata&lastNObservations=270"
            by = {}
            for r in csv.DictReader(io.StringIO(http("ecb_exr.csv", url, timeout=40))):
                v = num(r.get("OBS_VALUE"))
                if v:
                    by.setdefault(r["TIME_PERIOD"], {})[r["CURRENCY"]] = v
            obs = []
            for d, x in sorted(by.items()):
                if len(x) == 6:
                    u = x["USD"]
                    obs.append((d, round(50.14348112 * u ** -0.576 * (x["JPY"] / u) ** 0.136 * (u / x["GBP"]) ** -0.119 * (x["CAD"] / u) ** 0.091
                                         * (x["SEK"] / u) ** 0.042 * (x["CHF"] / u) ** 0.036, 3)))
            put(data, "DXY", obs, "calcul maison : formule DXY avec les taux BCE")
            note("calc.dxy", "Indice du dollar DXY (recalculé avec les taux BCE)", "daily", True, F["DXY"]["asof"], url="https://data.ecb.europa.eu/")
        except Exception as e:
            note("calc.dxy", "Indice du dollar DXY (recalculé avec les taux BCE)", "daily", False, err=e, url="https://data.ecb.europa.eu/")
    # Conditions financières : fichier de la Fed de Chicago
    if need("NFCI"):
        try:
            rows = list(csv.reader(io.StringIO(http("nfci.csv", "https://www.chicagofed.org/-/media/publications/nfci/nfci-data-series-csv.csv", timeout=40))))
            head = [c.strip().upper() for c in rows[0]]
            DIAG["nfci"] = {"entete": rows[0][:5], "lignes": len(rows), "premiere": rows[1][:3] if len(rows) > 1 else None, "derniere": rows[-1][:3]}
            ci = head.index("NFCI")
            obs = []
            for r in rows[1:]:
                if len(r) > ci and num(r[ci]) is not None:
                    d = r[0].strip()
                    for f_ in ("%m/%d/%Y", "%Y-%m-%d", "%m/%d/%y"):
                        try:
                            obs.append((datetime.strptime(d, f_).strftime("%Y-%m-%d"), num(r[ci])))
                            break
                        except ValueError:
                            pass
            put(data, "NFCI", obs, "Fed de Chicago")
            note("chifed.nfci", "Conditions financières NFCI (Fed de Chicago)", "weekly", True, F["NFCI"]["asof"], url="https://www.chicagofed.org/nfci")
        except Exception as e:
            note("chifed.nfci", "Conditions financières NFCI (Fed de Chicago)", "weekly", False, err=e, url="https://www.chicagofed.org/nfci")
    # Inflation, chômage, emplois US : Bureau des statistiques du travail (API v1, sans clé)
    _uc = data["derived"].get("us_cpi")
    # BLS aussi quand le chiffre FRED a plus de 45 jours sans explication (ex. octobre 2026 : seul le BLS donne le dernier mois)
    if not _uc or (not _uc.get("last_obs") and (datetime.now(timezone.utc).date() - datetime.strptime(_uc["asof"][:10], "%Y-%m-%d").date()).days > 45):
        try:
            body = json.dumps({"seriesid": ["CUSR0000SA0", "CUSR0000SA0L1E", "LNS14000000", "CES0000000001"]}).encode()
            if MOCK:
                txt = http("bls.json", "")
            else:
                req = urllib.request.Request("https://api.bls.gov/publicAPI/v1/timeseries/data/", data=body,
                                             headers={"Content-Type": "application/json", "User-Agent": UA})
                with urllib.request.urlopen(req, timeout=40) as r:
                    txt = r.read().decode("utf-8")
            j = json.loads(txt)
            if j.get("status") != "REQUEST_SUCCEEDED":
                raise ValueError("BLS : " + " ".join(j.get("message") or [])[:100])
            ser = {}
            for x in j["Results"]["series"]:
                ser[x["seriesID"]] = sorted(("%s-%s-01" % (o["year"], o["period"][1:]), num(o["value"])) for o in x["data"]
                                            if o["period"].startswith("M") and o["period"] != "M13" and num(o["value"]) is not None)
            D = data["derived"]
            data["cycle_src"] = {"unemp": ser.get("LNS14000000", [])[-36:], "nfp": ser.get("CES0000000001", [])[-36:],
                                 "cpi": ser.get("CUSR0000SA0", [])[-48:], "core": ser.get("CUSR0000SA0L1E", [])[-48:]}
            for sid, key in (("CUSR0000SA0", "us_cpi"), ("CUSR0000SA0L1E", "us_core")):
                o_ = ser.get(sid) or []
                y = yoy(o_) or yoy(o_[:-1]) or yoy(o_[:-2])   # octobre 2025 n'existe pas (arrêt de l'administration) : octobre 2026 n'a pas de glissement annuel
                if y:
                    if o_ and o_[-1][0] != y["asof"]:
                        # Le BLS ne publie pas de glissement annuel pour ce mois : on garde le dernier officiel
                        # et on ajoute la variation mensuelle du dernier mois publié, avec une explication.
                        y["last_obs"] = o_[-1][0]
                        y["note"] = ("Glissement annuel de %s non publié par le BLS (mois de référence de l'année précédente non collecté) : "
                                     "dernier glissement officiel = %s." % (o_[-1][0][:7], y["asof"][:7]))
                    m1 = mom(o_)
                    if m1:
                        y["mom"] = m1
                    D[key] = y
            u = ser.get("LNS14000000")
            if u and len(u) > 1:
                D["us_unemp"] = {"v": u[-1][1], "prev": u[-2][1], "asof": u[-1][0]}
            n = ser.get("CES0000000001")
            if n and len(n) > 2:
                D["us_nfp"] = {"v": round(n[-1][1] - n[-2][1]), "prev": round(n[-2][1] - n[-3][1]), "asof": n[-1][0]}
            if not D.get("us_cpi"):
                raise ValueError("série IPC vide")
            note("bls.us", "Inflation, chômage et emplois US (BLS)", "monthly", True, D["us_cpi"].get("last_obs") or D["us_cpi"]["asof"], url="https://www.bls.gov/")
        except Exception as e:
            note("bls.us", "Inflation, chômage et emplois US (BLS)", "monthly", False, err=e, url="https://www.bls.gov/")
    if need("ECBDFR"):
        try:
            url = "https://data-api.ecb.europa.eu/service/data/FM/D.U2.EUR.4F.KR.DFR.LEV?format=csvdata&lastNObservations=30"
            rows = list(csv.DictReader(io.StringIO(http("ecb_dfr.csv", url, timeout=30))))
            put(data, "ECBDFR", [(r["TIME_PERIOD"], num(r["OBS_VALUE"])) for r in rows if num(r["OBS_VALUE"]) is not None], "BCE")
            note("ecb.dfr", "Taux de dépôt BCE (BCE, secours)", "daily", True, F["ECBDFR"]["asof"], url="https://data.ecb.europa.eu/")
        except Exception as e:
            note("ecb.dfr", "Taux de dépôt BCE (BCE, secours)", "daily", False, err=e, url="https://data.ecb.europa.eu/")
    # Bilan de la Fed : page officielle de la publication hebdomadaire H.4.1 (ligne « Total assets »)
    if need("WALCL"):
        try:
            html = http("fed_h41.html", "https://www.federalreserve.gov/releases/h41/current/default.htm", timeout=60, tries=2)
            txt = re.sub(r"<[^>]+>", " ", html)
            txt = re.sub(r"&nbsp;|&#160;|&#xa0;|&#xA0;|\xa0", " ", txt)
            txt = re.sub(r"\s+", " ", txt)
            m = re.search(r"Total assets(?:\s*\(\d+\))?\s+([\d,]{6,})\s+([+\-−])\s*([\d,]+)", txt)
            if not m:
                DIAG["h41_extrait"] = txt[txt.find("Total assets") - 80: txt.find("Total assets") + 160] if "Total assets" in txt else txt[:200]
                raise ValueError("ligne « Total assets » introuvable sur la page H.4.1")
            v = num(m.group(1))
            ch = num(m.group(3))
            if ch is not None and m.group(2) in "-−":
                ch = -ch
            dm = re.search(r"(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}), (\d{4})", txt)
            asof = datetime.strptime(dm.group(0), "%B %d, %Y").strftime("%Y-%m-%d") if dm else TODAY
            F["WALCL"] = {"v": v, "prev": v - ch if ch is not None else None, "asof": asof, "hist": [], "via": "Réserve fédérale (H.4.1)"}
            note("fed.h41", "Bilan de la Fed (Réserve fédérale, H.4.1)", "weekly", True, asof, url="https://www.federalreserve.gov/releases/h41/current/")
        except Exception as e:
            note("fed.h41", "Bilan de la Fed (Réserve fédérale, H.4.1)", "weekly", False, err=e, url="https://www.federalreserve.gov/releases/h41/current/")
    # Dernière chance pour les séries qui n'existent que chez la Fed de St. Louis : délai long, FRED puis ALFRED
    # FRED et ALFRED testés le 31 oct. 2026 avec 90 s d'attente : inaccessibles depuis GitHub. Ces séries n'ont pas d'autre source gratuite.
    with LOCK:
        for x in SOURCES:
            if x["id"] in ("fred.STLFSI4", "fred.BAMLH0A0HYM2", "fred.BAMLC0A0CM", "fred.PCEPILFE") and not x["ok"]:
                x["kind"] = "config" if x["id"] in ("fred.BAMLH0A0HYM2", "fred.BAMLC0A0CM") else "nofree"
                x["err"] = ("à configurer : clé gratuite FRED dans les secrets GitHub (FRED_API_KEY) ; en attendant, composante crédit de l'indice OFR"
                            if x["kind"] == "config" else "non disponible gratuitement depuis GitHub (FRED seulement) : à consulter sur le site")
    # Une série FRED remplacée par une source de secours n'est plus affichée comme une panne
    with LOCK:
        SOURCES[:] = [x for x in SOURCES if not (x["id"].startswith("fred.") and not x["ok"] and x["id"][5:] in F)]
        if "DXY" in F:
            SOURCES[:] = [x for x in SOURCES if not (x["id"] == "fred.DTWEXBGS" and not x["ok"])]
        if data["derived"].get("us_cpi"):
            SOURCES[:] = [x for x in SOURCES if not (x["id"] in ("fred.CPIAUCSL", "fred.CPILFESL", "fred.UNRATE", "fred.PAYEMS") and not x["ok"])]
        if data["derived"].get("us_pce_core"):
            SOURCES[:] = [x for x in SOURCES if not (x["id"] == "fred.PCEPILFE" and not x["ok"])]


def do_oecd(data):
    if not fred_reachable():
        # FRED refuse les serveurs de GitHub : ces séries sont remplacées par les sources nationales (BoE, BoC, BNS, ONS, BCE, BRI…).
        DIAG["oecd_fred"] = "FRED injoignable : remplacé par l'API de l'OCDE et les sources nationales"
        return
    start_m = (NOW - timedelta(days=900)).strftime("%Y-%m-%d")
    for cc, name in OECD_RATES:
        sid = "IRSTCB01%sM156N" % cc
        try:
            o = fred(sid, start_m)
            data["oecd"]["rate_" + cc] = {"v": o[-1][1], "prev": o[-2][1] if len(o) > 1 else None, "asof": o[-1][0]}
            note("oecd.rate." + cc, "Taux directeur " + name + " (OCDE via FRED, retard)", "monthly", True, o[-1][0])
        except Exception as e:
            note("oecd.rate." + cc, "Taux directeur " + name + " (OCDE via FRED, retard)", "monthly", False, err=e)
    for cc, name in OECD_CPI:
        got, err = False, None
        for per in ("M", "Q"):
            sid = "CPALTT01%s%s659N" % (cc, per)
            try:
                o = fred(sid, start_m)
                data["oecd"]["cpi_" + cc] = {"v": o[-1][1], "prev": o[-2][1] if len(o) > 1 else None, "asof": o[-1][0]}
                note("oecd.cpi." + cc, "Inflation " + name + " (OCDE via FRED, retard)", "monthly" if per == "M" else "quarterly", True, o[-1][0])
                got = True
                break
            except Exception as e:
                err = e
        if not got:
            note("oecd.cpi." + cc, "Inflation " + name + " (OCDE via FRED, retard)", "monthly", False, err=err)


# ---------------------------------------------------------------- Sources nationales officielles
def nat(data, key, label, kind, url, fn):
    """Enregistre data['national'][key] = {v, prev, asof} à partir d'une fonction d'analyse."""
    try:
        res = fn()
        if not res or res.get("v") is None:
            raise ValueError("aucune valeur")
        res["src"] = url
        data["national"][key] = res
        note("nat." + key, label, kind, True, res["asof"], url=url)
    except Exception as e:
        note("nat." + key, label, kind, False, err=e, url=url)


def last2(obs):
    obs = [o for o in obs if o[1] is not None]
    obs.sort()
    if not obs:
        return None
    return {"v": obs[-1][1], "prev": obs[-2][1] if len(obs) > 1 else None, "asof": obs[-1][0]}


def boe_rate():
    url = ("https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes&Datefrom=01/Jan/2024"
           "&Dateto=now&SeriesCodes=IUDBEDR&CSVF=TN&UsingCodes=Y&VPD=Y&VFD=N")
    txt = http("boe_rate.csv", url, headers={"Referer": "https://www.bankofengland.co.uk/"})
    obs = []
    for r in csv.reader(io.StringIO(txt)):
        if len(r) >= 2 and re.match(r"\d{2} \w{3} \d{4}", r[0].strip()):
            obs.append((datetime.strptime(r[0].strip(), "%d %b %Y").strftime("%Y-%m-%d"), num(r[1])))
    return last2(obs)


def valet(series, key):
    url = "https://www.bankofcanada.ca/valet/observations/%s/json?recent=40" % series
    j = json.loads(http(key, url))
    obs = [(o["d"], num(o.get(series, {}).get("v"))) for o in j.get("observations", [])]
    return last2(obs)


def boc_rate_or_bis():
    """3 déc. 2026 : la Banque du Canada refuse les serveurs de GitHub (403) ; repli sur la série officielle de la BRI."""
    try:
        res = valet("V39079", "boc_rate.json")
        if res and res.get("v") is not None:
            return res
    except Exception as e:
        DIAG["boc_rate"] = fr_err(e)[:120]
    return bis_rate("CA")


def boc_cpi_or_oecd():
    """3 déc. 2026 : repli sur l'inflation du Canada publiée par l'OCDE (API publique, relevée au passage précédent)."""
    try:
        return boc_cpi()
    except Exception as e:
        DIAG["boc_cpi"] = fr_err(e)[:120]
    o = ((PREVIOUS.get("oecd") or {}).get("cpi_CA")) or {}
    if o.get("v") is None:
        raise ValueError("Banque du Canada refusée et OCDE indisponible")
    return {"v": o["v"], "prev": o.get("prev"), "asof": o.get("asof"), "via": "OCDE"}


def boc_cpi():
    url = "https://www.bankofcanada.ca/valet/observations/group/CPI_MONTHLY/json?recent=3"
    j = json.loads(http("boc_cpi.json", url))
    obs = []
    for o in j.get("observations", []):
        v = o.get("STATIC_TOTALCPICHANGE") or o.get("CPI_TOTAL_CHANGE") or {}
        obs.append((o["d"], num(v.get("v"))))
    return last2(obs)


BIS_BULK, BIS_LOCK = {}, threading.Lock()


def bis_bulk(flow):
    """27 déc. 2026 : fichier complet de la BRI (data.bis.org, une ligne par série, une colonne par date ; 285 à 465 ko), téléchargé une
    seule fois par passage. L'interface stats.bis.org répond 503 depuis le 23 déc. ; ce fichier porte les mêmes chiffres.
    Renvoie {série: [(date, valeur), ...]}, par exemple « D:JP »."""
    with BIS_LOCK:
        got = BIS_BULK.get(flow)
        if got is None:
            try:
                z = zipfile.ZipFile(io.BytesIO(http_bytes("https://data.bis.org/static/bulk/%s_csv_col.zip" % flow, timeout=40)))
                rows = csv.reader(io.TextIOWrapper(z.open(z.namelist()[0]), encoding="utf-8-sig"))
                head = next(rows)
                si = head.index("Series")
                cols = [(i, h) for i, h in enumerate(head) if i > si and re.match(r"\d{4}(-\d\d){0,2}$", h)]
                got = {}
                for r in rows:
                    L = [(h, num(r[i])) for i, h in cols if i < len(r) and r[i] not in ("", "NaN")]
                    got[r[si]] = sorted(o for o in L if o[1] is not None)
                if not got:
                    raise ValueError("fichier BRI vide")
            except Exception as e:
                got = e
            BIS_BULK[flow] = got
    if isinstance(got, Exception):
        raise got
    return got


def bis_rate(cc):
    """Taux directeur publié par la BRI (Banque des règlements internationaux), série quotidienne WS_CBPOL."""
    start = (NOW - timedelta(days=1100)).strftime("%Y-%m-%d")  # 3 ans : historique des décisions (28 nov. 2026)
    last = None
    for url in (None, "https://stats.bis.org/api/v2/data/dataflow/BIS/WS_CBPOL/1.0/D.%s?startPeriod=%s&format=csv" % (cc, start),
                "https://stats.bis.org/api/v1/data/WS_CBPOL/D.%s?startPeriod=%s&format=csv" % (cc, start)):
        try:
            if url is None:   # fichier complet d'abord ; l'interface ne sert plus que de secours
                txt = "fichier complet : série D:%s vide" % cc
                obs = [o for o in bis_bulk("WS_CBPOL").get("D:" + cc, []) if o[0] >= start]
            else:
                txt = http("bis_%s.csv" % cc, url, tries=1, timeout=25)
                rows = list(csv.DictReader(io.StringIO(txt)))
                obs = [(r.get("TIME_PERIOD", "")[:10], num(r.get("OBS_VALUE"))) for r in rows if r.get("TIME_PERIOD")]
            obs = sorted(o for o in obs if o[1] is not None)
            if not obs:
                DIAG["bis_" + cc] = txt[:160]
                raise ValueError("aucune valeur dans la réponse")
            res = last2(obs)
            res["prev"] = next((v for d, v in reversed(obs) if v != res["v"]), None)  # dernier niveau différent = avant la dernière décision
            chg = None
            for d, v in reversed(obs):
                if v != res["v"]:
                    break
                chg = d
            res["since"] = chg if res["prev"] is not None else None  # premier jour au niveau actuel (dans la fenêtre lue)
            # Historique des décisions : chaque changement de niveau = [date d'effet, nouveau taux, variation]
            dec, pv = [], None
            for d, v in obs:
                if pv is not None and abs(v - pv) > 1e-9:
                    dec.append([d, v, round(v - pv, 4)])
                pv = v
            res["dec"] = dec[-12:]
            res["dall"] = dec                       # toutes les décisions de la fenêtre de 3 ans (graphique des cycles)
            res["d0"] = [obs[0][0], obs[0][1]]      # niveau au début de la fenêtre
            res["via"] = "BRI (WS_CBPOL)"
            return res
        except Exception as e:
            last = e
    raise last


BIS_CB = [("US", "USD", "Fed"), ("XM", "EUR", "BCE"), ("GB", "GBP", "BoE"), ("JP", "JPY", "BoJ"), ("CH", "CHF", "BNS"), ("AU", "AUD", "RBA"), ("CA", "CAD", "BoC"), ("NZ", "NZD", "RBNZ")]


def bis_monthly(cc):
    """12 déc. 2026 : taux directeur en fin de mois sur 20 ans (BRI, WS_CBPOL mensuel, ~150 ko) pour les cycles longs.
    La série quotidienne sur 20 ans pèse 2 Mo par banque : trop lente pour le robot."""
    start = (NOW - timedelta(days=7400)).strftime("%Y-%m")
    try:
        obs = [[d, v] for d, v in bis_bulk("WS_CBPOL").get("M:" + cc, []) if d >= start]
        if len(obs) >= 24:
            return obs
    except Exception as e:
        DIAG["bis_bulk"] = fr_err(e)[:100]
    txt = http("bism_%s.csv" % cc, "https://stats.bis.org/api/v1/data/WS_CBPOL/M.%s?startPeriod=%s&format=csv" % (cc, start), tries=2, timeout=30)
    obs = sorted((r.get("TIME_PERIOD", "")[:7], num(r.get("OBS_VALUE"))) for r in csv.DictReader(io.StringIO(txt)) if r.get("TIME_PERIOD"))
    obs = [[d, v] for d, v in obs if v is not None]
    if len(obs) < 24:
        raise ValueError("série mensuelle trop courte")
    return obs


def do_policy(data):
    """Taux directeurs des 8 banques centrales, source unique et officielle : BRI (WS_CBPOL, quotidien, quelques jours de retard)."""
    out = {}

    def one(row):
        cc, cur, name = row
        try:
            r = bis_rate(cc)
            r["cb"] = name
            try:
                r["mlong"] = bis_monthly(cc)
            except Exception as e:
                DIAG["bism_" + cc] = fr_err(e)[:100]
                old = ((PREVIOUS.get("policy") or {}).get(cur) or {}).get("mlong")
                if old:
                    r["mlong"] = old
            with LOCK:
                out[cur] = r
        except Exception as e:
            DIAG["bis_" + cc] = fr_err(e)[:120]
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(one, BIS_CB))
    if len(out) < len(BIS_CB):   # banque non lue à ce passage : dernier chiffre gardé, avec sa date
        for cur, v in (PREVIOUS.get("policy") or {}).items():
            out.setdefault(cur, dict(v, kept=True))
    data["policy"] = out
    fresh = [v for v in out.values() if not v.get("kept")]
    newest = max((v["asof"] for v in fresh), default=None)
    note("bis.policy", "Taux directeurs des 8 banques centrales (BRI, publiés avec environ une semaine de retard) %d/8" % len(fresh), "weekly", len(fresh) > 0, newest,
         err=None if fresh else "aucune réponse", url="https://data.bis.org/topics/CBPOL")


def ohlc_rows(r, fmt_, nd):
    """Clôtures [[date, c]] et bougies alignées [[o, h, l]] (6 nov. 2026 : graphiques en chandeliers).
    Si l'ouverture, le plus haut ou le plus bas manquent, on retombe sur la clôture (bougie plate)."""
    q = r["indicators"]["quote"][0]
    rows, ohl = [], []
    for t, o, h, l, c in zip(r.get("timestamp") or [], q.get("open") or [], q.get("high") or [], q.get("low") or [], q.get("close") or []):
        if c is None:
            continue
        o = o if o is not None else c
        h = max(x for x in (h, o, c) if x is not None)
        l = min(x for x in (l, o, c) if x is not None)
        rows.append([datetime.fromtimestamp(t, timezone.utc).strftime(fmt_), round(c, nd)])
        ohl.append([round(o, nd), round(h, nd), round(l, nd)])
    return rows, ohl


# Paires croisées (6 nov. 2026) : cotées directement par Yahoo, pour de vraies bougies (jour et heure)
CROSSES = ["EURGBP", "EURJPY", "GBPJPY", "AUDJPY", "EURCHF", "EURAUD", "GBPAUD", "AUDNZD", "CADJPY", "CHFJPY", "NZDJPY"]


def do_crosses(data):
    out, bad = {"d": {}, "h": {}}, []
    for pair in CROSSES:
        sym = pair + "=X"
        for k, iv, rng, fmt_, n in (("d", "1d", "1y", "%Y-%m-%d", 260), ("h", "60m", "1mo", "%Y-%m-%dT%H:%MZ", 520)):
            try:
                url = "https://query1.finance.yahoo.com/v8/finance/chart/%s?interval=%s&range=%s" % (urllib.parse.quote(sym), iv, rng)
                r = json.loads(http("yx_%s_%s.json" % (pair, k), url, tries=2, timeout=20))["chart"]["result"][0]
                rows, ohl = ohlc_rows(r, fmt_, 6)
                if len(rows) < 20:
                    raise ValueError("trop peu de bougies")
                out[k][pair] = {"sym": sym, "c": rows[-n:], "ohl": ohl[-n:]}
            except Exception as e:
                bad.append(pair + "/" + k)
                DIAG["cross_" + pair + k] = fr_err(e)[:120]
                old = ((PREVIOUS.get("crosses") or {}).get(k) or {}).get(pair)
                if old:
                    out[k][pair] = old
    data["crosses"] = out
    last = max((v["c"][-1][0] for v in out["h"].values()), default=None)
    note("yahoo.crosses", "Paires croisées en bougies jour et heure : EUR/GBP, EUR/JPY, GBP/JPY… (Yahoo Finance, non officiel) %d/%d" % (2 * len(CROSSES) - len(bad), 2 * len(CROSSES)),
         "daily", len(bad) < 2 * len(CROSSES), last, err=("échec : " + ", ".join(bad)) if bad else None, url="https://finance.yahoo.com/")


# Cotations différées (Yahoo, bougies d'1 h sur 7 jours) : or, dollar et les 7 paires du G8
INTRA = [("gold", "GC=F"), ("dxy", "DX-Y.NYB"), ("EURUSD", "EURUSD=X"), ("GBPUSD", "GBPUSD=X"), ("USDJPY", "JPY=X"), ("USDCHF", "CHF=X"),
         ("USDCAD", "CAD=X"), ("AUDUSD", "AUDUSD=X"), ("NZDUSD", "NZDUSD=X"),
         # 6 nov. 2026 : analyse technique 1 h / 4 h sur les autres marchés
         ("silver", "SI=F"), ("nq", "NQ=F"), ("es", "ES=F"), ("dow", "YM=F"), ("oil", "CL=F"), ("btc", "BTC-USD"), ("us10", "^TNX")]


def do_intraday(data):
    out, bad = {}, []
    for key, sym in INTRA:
        try:
            url = "https://query1.finance.yahoo.com/v8/finance/chart/%s?interval=60m&range=1mo" % urllib.parse.quote(sym)
            r = json.loads(http("yi_%s.json" % key, url, tries=2, timeout=20))["chart"]["result"][0]
            q, m = r["indicators"]["quote"][0], r.get("meta") or {}
            p0 = abs((m.get("regularMarketPrice") or 1))
            nd = max(2, 6 - len(str(int(p0))))  # allègement : 6 chiffres significatifs (or 2 décimales, EUR/USD 5, USD/JPY 3)
            rows, ohl = ohlc_rows(r, "%Y-%m-%dT%H:%MZ", nd)
            if len(rows) < 20:
                raise ValueError("trop peu de bougies")
            p_, t_ = m.get("regularMarketPrice"), m.get("regularMarketTime")
            out[key] = {"sym": sym, "c": rows[-520:], "ohl": ohl[-520:], "p": p_ if p_ else rows[-1][1],
                        "t": datetime.fromtimestamp(t_, timezone.utc).strftime("%Y-%m-%dT%H:%MZ") if t_ else rows[-1][0]}
        except Exception as e:
            bad.append(key)
            DIAG["intra_" + key] = fr_err(e)[:120]
    data["intraday"] = out
    note("yahoo.intraday", "Cotations différées heure par heure (1 mois) : or, DXY, 7 paires, indices, pétrole, argent, bitcoin, taux 10 ans (Yahoo Finance, non officiel) %d/%d" % (len(out), len(INTRA)),
         "daily", len(out) > 0, max((v["t"] for v in out.values()), default=None), err=("échec : " + ", ".join(bad)) if bad else None, url="https://finance.yahoo.com/")


OUT_ETF = os.environ.get("MF_OUT_ETF", os.path.join(ROOT, "data", "gold-etf.json"))


def ishares_snapshot(pid, slug, tick):
    """Fiche quotidienne d'un ETF iShares (CSV public) : parts en circulation et quantité d'or détenue."""
    url = "https://www.ishares.com/us/products/%s/%s/1467271812596.ajax?fileType=csv&fileName=%s_holdings&dataType=fund" % (pid, slug, tick)
    txt = http("ish_%s.csv" % tick, url, tries=2, timeout=30)
    if "%PDF" in txt[:10] or "<html" in txt[:300].lower():
        raise ValueError("réponse non CSV")
    asof, shares, oz, nav = None, None, None, None
    lines = [l for l in txt.replace("\r", "").split("\n")]
    head_i = None
    for i, l in enumerate(lines[:40]):
        ll = l.lower()
        if "holdings as of" in ll or "fund holdings as of" in ll:
            m = re.search(r'"?([A-Za-z]{3} \d{1,2}, \d{4})"?', l)
            if m:
                asof = datetime.strptime(m.group(1), "%b %d, %Y").strftime("%Y-%m-%d")
        if ll.startswith("shares outstanding"):
            shares = num(re.sub(r"[^\d.]", "", l.split(",", 1)[1] if "," in l else l))
        if ll.startswith("ticker,") or ll.startswith('"ticker"'):
            head_i = i
            break
    if head_i is not None:
        rows = list(csv.reader(lines[head_i:head_i + 30]))
        h = [c.strip().lower() for c in rows[0]]
        qi = next((i for i, c in enumerate(h) if c in ("quantity", "shares")), None)
        mi = next((i for i, c in enumerate(h) if "market value" in c), None)
        for r in rows[1:]:
            if len(r) > 1 and "gold" in " ".join(r).lower():
                if qi is not None and qi < len(r):
                    oz = num(re.sub(r"[^\d.]", "", r[qi]))
                if mi is not None and mi < len(r):
                    nav = num(re.sub(r"[^\d.]", "", r[mi]))
                break
    if not shares and not oz:
        DIAG["ish_" + tick] = txt[:300]
        raise ValueError("parts et onces introuvables")
    return {"d": asof or TODAY, "shares": shares, "oz": oz, "val": nav}


def gld_archive():
    """Archive officielle GLD (SPDR) : tonnes d'or détenues, chaque jour ouvré."""
    last = None
    for url, hd in (("https://www.spdrgoldshares.com/assets/dynamic/GLD/GLD_US_archive_EN.csv", {"Referer": "https://www.spdrgoldshares.com/usa/historical-data/"}),
                    ("https://spdrgoldshares.com/assets/dynamic/GLD/GLD_US_archive_EN.csv", {"Referer": "https://spdrgoldshares.com/usa/historical-data/", "Accept": "text/csv,*/*"}),
                    ("https://www.spdrgoldshares.com/assets/dynamic/GLD/GLD_SG_archive_EN.csv", {"Referer": "https://www.spdrgoldshares.com/singapore/"})):
        try:
            txt = http("gld_%d.csv" % len(url), url, tries=1, timeout=40, headers=hd)
            if txt[:5] == "%PDF-":
                raise ValueError("PDF au lieu du CSV")
            txt = txt.replace("\r\n", "\n").replace("\r", "\n")
            rows = []
            for line in txt.split("\n"):
                try:
                    rows.extend(csv.reader([line]))
                except csv.Error:
                    rows.append(line.split(","))
            hi = next((i for i, r in enumerate(rows[:15]) if r and any("tonnes" in c.lower() for c in r)), None)
            if hi is None:
                raise ValueError("colonne des tonnes absente")
            ct = next(i for i, c in enumerate(rows[hi]) if "tonnes" in c.lower())
            out = []
            for r in rows[hi + 1:]:
                if len(r) <= ct or not r[0].strip():
                    continue
                d = None
                for fmt_ in ("%d-%b-%Y", "%d-%b-%y", "%Y-%m-%d", "%m/%d/%Y", "%d/%m/%Y"):
                    try:
                        d = datetime.strptime(r[0].strip(), fmt_).strftime("%Y-%m-%d")
                        break
                    except ValueError:
                        pass
                v = num(re.sub(r"[^\d.\-]", "", r[ct]))
                if d and v:
                    out.append([d, round(v, 2)])
            out.sort()
            if len(out) < 20:
                raise ValueError("trop peu de lignes")
            return out
        except Exception as e:
            last = e
            DIAG["gld_%d" % len(DIAG)] = url[-30:] + " : " + fr_err(e)[:80]
    raise last


def workdays_since(d):
    """Jours ouvrés (lundi-vendredi) écoulés depuis la date AAAA-MM-JJ (0 = aujourd'hui)."""
    try:
        t = datetime.strptime(str(d)[:10], "%Y-%m-%d").date()
    except ValueError:
        return 99
    n, cur = 0, t
    while cur < NOW.date() and n < 99:
        cur += timedelta(days=1)
        if cur.weekday() < 5:
            n += 1
    return n


def gld_shares():
    """27 déc. 2026 : GLD, fichier officiel de State Street (valeur d'une part et parts en circulation, chaque jour depuis le lancement)."""
    z = zipfile.ZipFile(io.BytesIO(http_bytes("https://www.ssga.com/library-content/products/fund-data/etfs/us/navhist-us-en-gld.xlsx", timeout=40)))
    ss = [_html.unescape(re.sub(r"<[^>]+>", "", x)) for x in re.findall(r"<si>(.*?)</si>", z.read("xl/sharedStrings.xml").decode("utf-8"), re.S)]
    out, head = [], None
    for r in re.findall(r"<row.*?</row>", z.read("xl/worksheets/sheet1.xml").decode("utf-8"), re.S):
        c = [ss[int(v)] if 't="s"' in a else v for a, v in re.findall(r"<c ([^>]*)><v>(.*?)</v>", r)]
        if c[:3] == ["Date", "NAV", "Shares Outstanding"]:
            head = True
        elif head and len(c) >= 3 and re.match(r"\d\d-\w{3}-\d{4}$", c[0]):
            nav, sh = num(c[1]), num(c[2])
            if nav and sh:
                out.append(etf_row(datetime.strptime(c[0], "%d-%b-%Y").strftime("%Y-%m-%d"), sh, nav))
    if len(out) < 20:
        raise ValueError("fichier State Street : format inattendu")
    return sorted(out, key=lambda o: o["d"])[-300:]


def iau_shares():
    """27 déc. 2026 : IAU, page officielle iShares (parts en circulation et taille du fonds, à la date indiquée par BlackRock)."""
    pg = http("ish_iau.htm", "https://www.ishares.com/us/products/239561/ishares-gold-trust-fund", tries=2, timeout=30)
    t = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", re.sub(r"<script.*?</script>", " ", pg, flags=re.S)))
    a = re.search(r"Shares Outstanding ([\d,]{9,}) as of (\w{3} \d{1,2}, \d{4})", t)
    b = re.search(r"Net Assets of Fund \$([\d,.]+) M as of (\w{3} \d{1,2}, \d{4})", t)
    if not a or not b or a.group(2) != b.group(2):
        raise ValueError("page iShares : parts ou taille introuvables")
    sh = num(a.group(1).replace(",", ""))
    return [etf_row(datetime.strptime(a.group(2), "%b %d, %Y").strftime("%Y-%m-%d"), sh, num(b.group(1).replace(",", "")) * 1e6 / sh)]


def etf_row(d, sh, nav):
    """« aum » porte le nombre de parts : le site en tire les flux (variation des parts × taille). Avant le 27 déc. 2026, Nasdaq y mettait
    l'encours en dollars : un simple mouvement du prix de l'or était compté comme un flux."""
    return {"d": d, "aum": sh, "mcap": round(sh * nav), "px": round(nav, 4), "off": 1}


def do_goldetf(data):
    """Flux des ETF d'or : archive GLD si le fichier répond, sinon fiches quotidiennes mémorisées par le robot (GLD par l'archive, IAU par iShares)."""
    st = {}
    try:
        with open(OUT_ETF, encoding="utf-8") as f:
            st = json.load(f)
    except Exception:
        st = {}
    st.setdefault("snap", {})
    ok_any = False
    try:
        arc = gld_archive()
        st["gld"] = arc[-400:]
        note("etf.gld", "Or détenu par l'ETF GLD (SPDR, archive officielle, tonnes)", "daily", True, arc[-1][0], url="https://www.spdrgoldshares.com/usa/historical-data/")
        ok_any = True
    except Exception as e:
        DIAG["etf_gld"] = "archive SPDR refusée (PDF ou 404) : remplacée par les parts publiées par l'émetteur"
    try:
        sn = ishares_snapshot("239561", "ishares-gold-trust-fund", "IAU")
        lst = st["snap"].setdefault("IAU", [])
        if not lst or lst[-1]["d"] != sn["d"]:
            lst.append(sn)
        else:
            lst[-1] = sn
        st["snap"]["IAU"] = lst[-500:]
        note("etf.iau", "ETF IAU (iShares) : parts et or détenu, mémorisés chaque jour", "daily", True, sn["d"], url="https://www.ishares.com/us/products/239561/ishares-gold-trust-fund")
        ok_any = True
    except Exception as e:
        DIAG["etf_iau"] = "fiche iShares refusée : remplacée par les parts publiées par l'émetteur"
    # Parts en circulation de GLD et IAU, publiées par les émetteurs (Nasdaq ne répond plus depuis le 17 déc. 2026)
    for tick, fn, src, url in (("GLD", gld_shares, "State Street", "https://www.ssga.com/us/en/intermediary/etfs/spdr-gold-shares-gld"),
                               ("IAU", iau_shares, "iShares", "https://www.ishares.com/us/products/239561/ishares-gold-trust-fund")):
        lab = "ETF %s : parts en circulation et taille du fonds (%s, officiel)" % (tick, src)
        lst = {r["d"]: r for r in st["snap"].get(tick + "_nq") or [] if r.get("off")}   # anciens relevés Nasdaq (en dollars) écartés
        try:
            lst.update({r["d"]: r for r in fn()})
            st["snap"][tick + "_nq"] = [lst[d] for d in sorted(lst)][-500:]
            note("etf.nq." + tick, lab, "daily", True, max(lst), url=url)
            ok_any = True
        except Exception as e:
            note("etf.nq." + tick, lab, "daily", False, err=e, url=url)
    st["generated"] = NOW.strftime("%Y-%m-%dT%H:%M:%SZ")
    with open(OUT_ETF, "w", encoding="utf-8") as f:
        json.dump(st, f, ensure_ascii=False, separators=(",", ":"))
    data["goldetf"] = {"gld": (st.get("gld") or [])[-260:], "snap": {k: v[-260:] for k, v in st["snap"].items()}}


# Contrats à terme sur le taux des fonds fédéraux (CBOT, 30 jours) : base du calcul « méthode CME FedWatch »
ZQ_M = "FGHJKMNQUVXZ"


def do_zq(data):
    out, bad = {}, []
    y, m = NOW.year, NOW.month
    for i in range(16):
        yy, mm = y + (m - 1 + i) // 12, (m - 1 + i) % 12 + 1
        sym = "ZQ%s%02d.CBT" % (ZQ_M[mm - 1], yy % 100)
        try:
            url = "https://query1.finance.yahoo.com/v8/finance/chart/%s?interval=1d&range=3mo" % urllib.parse.quote(sym)
            r = json.loads(http("zq_%s.json" % sym, url, tries=2, timeout=15))["chart"]["result"][0]
            meta = r.get("meta") or {}
            closes = [c for c in (r["indicators"]["quote"][0].get("close") or []) if c]
            p_ = meta.get("regularMarketPrice") or (closes[-1] if closes else None)
            if not p_ or not (80 < p_ < 101):
                raise ValueError("prix absent")
            t_ = meta.get("regularMarketTime")
            # 7 nov. 2026 : clôtures quotidiennes du mois écoulé, pour le « repricing » (veille, il y a une semaine)
            hist = [[datetime.fromtimestamp(t, timezone.utc).strftime("%Y-%m-%d"), round(c, 4)] for t, c in zip(r.get("timestamp") or [], r["indicators"]["quote"][0].get("close") or []) if c and 80 < c < 101]
            out["%d-%02d" % (yy, mm)] = {"p": p_, "sym": sym, "t": datetime.fromtimestamp(t_, timezone.utc).strftime("%Y-%m-%dT%H:%MZ") if t_ else None, "h": hist[-45:]}  # 7 déc. 2026 : 45 séances (comparaison « il y a 1 mois »)
        except Exception as e:
            bad.append(sym)
            DIAG["zq_" + sym] = fr_err(e)[:80]
    data["zq"] = out
    note("cbot.zq", "Contrats à terme fed funds (CBOT, via Yahoo) %d/16 mois : calcul méthode CME FedWatch" % len(out), "daily", len(out) >= 3,
         max((v["t"] or "" for v in out.values()), default=None) or None, err=None if len(out) >= 3 else "contrats introuvables (%s)" % ", ".join(bad[:3]),
         url="https://www.cmegroup.com/markets/interest-rates/stirs/30-day-federal-fund.html")


def do_wgc(data):
    """Veille de la dernière édition du rapport trimestriel du World Gold Council (Gold Demand Trends)."""
    url = "https://www.gold.org/goldhub/research/gold-demand-trends"
    try:
        txt = http("wgc.html", url, tries=2, timeout=30)
        eds = sorted(set(re.findall(r"gold-demand-trends-(q[1-4])-(20\d\d)", txt.lower())), key=lambda x: (x[1], x[0]))
        if not eds:
            raise ValueError("aucune édition trouvée")
        q, yv = eds[-1]
        data["wgc"] = {"latest": "%s %s" % (q.upper(), yv), "url": "https://www.gold.org/goldhub/research/gold-demand-trends/gold-demand-trends-%s-%s" % (q, yv)}
        note("wgc.gdt", "Demande d'or (World Gold Council) : veille des nouvelles éditions", "quarterly", True, TODAY, url=url)
    except Exception as e:
        note("wgc.gdt", "Demande d'or (World Gold Council) : veille des nouvelles éditions", "quarterly", False, err=e, url=url)


def do_gld(data):
    """Or détenu par le fonds GLD (SPDR Gold Shares), en tonnes : le plus grand ETF d'or, publié chaque jour par l'émetteur."""
    url = "https://www.spdrgoldshares.com/assets/dynamic/GLD/GLD_US_archive_EN.csv"
    try:
        txt = http("gld.csv", url, tries=2, timeout=40).replace("\r\n", "\n").replace("\r", "\n")
        rows = []
        for line in txt.split("\n"):  # lecture ligne par ligne : le fichier contient des guillemets mal fermés
            try:
                rows.extend(csv.reader([line]))
            except csv.Error:
                rows.append(line.split(","))
        hi, head = None, None
        for i, r in enumerate(rows[:15]):
            if r and any("tonnes" in c.lower() for c in r):
                hi, head = i, [c.strip().lower() for c in r]
                break
        if head is None:
            DIAG["gld_head"] = txt[:40]
            raise ValueError("le fichier historique de l'émetteur n'est plus un CSV (PDF) : pas de source gratuite automatisable")
        ct = next(i for i, c in enumerate(head) if "tonnes" in c)
        out = []
        for r in rows[hi + 1:]:
            if len(r) <= ct or not r[0].strip():
                continue
            d = None
            for fmt_ in ("%d-%b-%Y", "%d-%b-%y", "%Y-%m-%d", "%m/%d/%Y", "%d/%m/%Y"):
                try:
                    d = datetime.strptime(r[0].strip(), fmt_).strftime("%Y-%m-%d")
                    break
                except ValueError:
                    pass
            v = num(re.sub(r"[^\d.\-]", "", r[ct]))
            if d and v:
                out.append([d, round(v, 2)])
        out.sort()
        if len(out) < 20:
            raise ValueError("trop peu de lignes")
        data["gld"] = {"t": out[-260:]}
        note("gld", "Or détenu par l'ETF GLD (SPDR, tonnes)", "daily", True, out[-1][0], url="https://www.spdrgoldshares.com/usa/historical-data/")
    except Exception as e:
        if PREVIOUS.get("gld"):
            data["gld"] = PREVIOUS["gld"]
        note("gld", "Or détenu par l'ETF GLD (SPDR, tonnes)", "nofree" if "PDF" in str(e) else "daily", False, err=e, url="https://www.spdrgoldshares.com/usa/historical-data/")


def rba_or_bis():
    try:
        res = rba_rate()
        if res and res.get("v") is not None:
            return res
    except Exception as e:
        DIAG["rba"] = fr_err(e)[:120]
    return bis_rate("AU")


def rba_rate():
    url = "https://www.rba.gov.au/statistics/tables/csv/f1.1-data.csv"
    rows = list(csv.reader(io.StringIO(http("rba_f11.csv", url))))
    col, ids, titles = None, [], []
    for r in rows[:20]:
        if r and r[0].strip().lower() == "series id":
            ids = [c.strip().upper() for c in r]
        if r and r[0].strip().lower() == "title":
            titles = [c.strip().lower() for c in r]
    for i, c in enumerate(ids):
        if c.startswith("FIRMMCRT"):
            col = i
            break
    if col is None:
        col = next((i for i, t in enumerate(titles) if "cash rate target" in t), None)
    if col is None:
        raise ValueError("colonne du taux cible absente (identifiants : %s)" % ",".join(ids[1:6]))
    obs = []
    for r in rows:
        if r and re.match(r"\d{2}-\w{3}-\d{4}", r[0].strip()) and len(r) > col:
            obs.append((datetime.strptime(r[0].strip(), "%d-%b-%Y").strftime("%Y-%m-%d"), num(r[col])))
    return last2(obs)


def eurostat_hicp():
    """La zone euro a changé de code avec l'entrée de la Bulgarie (2026) : on essaie plusieurs codes, on garde le plus récent."""
    best = None
    try:  # diagnostic : quelles zones euro existent et jusqu'à quel mois
        url = ("https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_manr"
               "?format=JSON&lang=EN&coicop=CP00&unit=RCH_A&lastTimePeriod=1")
        j = json.loads(http("eurostat_all.json", url, timeout=40, tries=1))
        geos = j["dimension"]["geo"]["category"]["index"]
        tim = list(j["dimension"]["time"]["category"]["index"].keys())
        DIAG["eurostat_zones"] = {"mois_le_plus_recent": tim, "zones_EA": [g for g in geos if g.startswith("EA")]}
    except Exception as e:
        DIAG["eurostat_zones"] = "échec : " + fr_err(e)
    for geo in ("EA21", "EA", "EA20"):
        try:
            url = ("https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_manr"
                   "?format=JSON&lang=EN&geo=%s&coicop=CP00&unit=RCH_A&lastTimePeriod=3" % geo)
            j = json.loads(http("eurostat_hicp_%s.json" % geo, url, timeout=30, tries=1))
            idx = j["dimension"]["time"]["category"]["index"]
            r = last2([(per[:7] + "-01", num(j["value"].get(str(pos)))) for per, pos in idx.items()])
            DIAG.setdefault("eurostat_geo", {})[geo] = r["asof"] if r else "vide"
            if r and (not best or r["asof"] > best["asof"]):
                best = r
        except Exception:
            pass
    if not best:
        raise ValueError("Eurostat : aucun code de zone euro n'a répondu")
    return best


def eurostat_minr(coicop):
    """Eurostat a remplacé prc_hicp_manr (arrêté en déc. 2025) par prc_hicp_minr (ECOICOP v2) en 2026."""
    last = None
    for geo in ("EA", "EA21", "EA20"):
        try:
            url = ("https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_minr"
                   "?format=JSON&lang=EN&geo=%s&coicop18=%s&unit=RCH_A&sinceTimePeriod=%d-01" % (geo, coicop, NOW.year - 1))
            j = json.loads(http("eurostat_minr_%s_%s.json" % (geo, coicop), url, timeout=30, tries=1))
            tidx = j["dimension"]["time"]["category"]["index"]
            vals = j.get("value") or {}
            obs = []
            for t, i in tidx.items():
                v = vals.get(str(i))
                if v is not None:
                    obs.append((t[:7] + "-01", float(v)))
            r = last2(obs)
            DIAG.setdefault("eurostat_minr", {})[geo + "/" + coicop] = r["asof"] if r else "vide"
            if r:
                return r
        except Exception as e:
            last = e
            DIAG.setdefault("eurostat_minr", {})[geo + "/" + coicop] = fr_err(e)[:60]
    raise last or ValueError("vide")


def ez_cpi():
    best, err = None, None
    for fn in (lambda: eurostat_minr("TOTAL"), eurostat_hicp, ecb_hicp):
        try:
            r = fn()
            if r and (not best or r["asof"] > best["asof"]):
                best = r
        except Exception as e:
            err = e
    if not best:
        raise err or ValueError("aucune valeur")
    return best


def ecb_hicp():
    best = None
    for key in ("M.U2.N.000000.4.ANR", "M.U2.N.000000.4F.ANR", "M.I9.N.000000.4.ANR"):
        try:
            url = "https://data-api.ecb.europa.eu/service/data/ICP/%s?format=csvdata&lastNObservations=3" % key
            rows = list(csv.DictReader(io.StringIO(http("ecb_hicp_%s.csv" % key, url, tries=1))))
            r = last2([(rw["TIME_PERIOD"] + "-01", num(rw["OBS_VALUE"])) for rw in rows])
            DIAG.setdefault("bce_hicp", {})[key] = r["asof"] if r else "vide"
            if r and (not best or r["asof"] > best["asof"]):
                best = r
        except Exception as e:
            DIAG.setdefault("bce_hicp", {})[key] = "échec : " + fr_err(e)
    if not best:
        raise ValueError("BCE : aucune série IPCH")
    return best


def ons_cpi():
    url = "https://www.ons.gov.uk/generator?format=csv&uri=/economy/inflationandpriceindices/timeseries/d7g7/mm23"
    obs = []
    for r in csv.reader(io.StringIO(http("ons_cpi.csv", url))):
        if len(r) >= 2 and re.match(r"\d{4} [A-Z]{3}$", r[0].strip()):
            obs.append((datetime.strptime(r[0].strip().title(), "%Y %b").strftime("%Y-%m-01"), num(r[1])))
    return last2(obs)


def snb_rate():
    url = "https://data.snb.ch/api/cube/snboffzisa/data/csv/en"
    obs = []
    for r in csv.reader(io.StringIO(http("snb_rate.csv", url)), delimiter=";"):
        if len(r) >= 3 and re.match(r"\d{4}-\d{2}", r[0]) and r[1].strip() == "LZ":
            obs.append((r[0][:7] + "-01", num(r[2])))
    return last2(obs)


def do_national(data):
    nat(data, "rate_GB", "Taux directeur BoE (Banque d'Angleterre)", "daily", "https://www.bankofengland.co.uk/boeapps/database/", boe_rate)
    nat(data, "rate_CA", "Taux directeur BoC (Banque du Canada, sinon BRI)", "daily", "https://www.bankofcanada.ca/valet/", boc_rate_or_bis)
    nat(data, "rate_AU", "Taux directeur RBA (Banque de réserve d'Australie ; via la BRI, environ une semaine de retard)", "weeklylag", "https://www.rba.gov.au/statistics/tables/", rba_or_bis)
    nat(data, "rate_CH", "Taux directeur BNS (Banque nationale suisse)", "monthly", "https://data.snb.ch/", snb_rate)
    nat(data, "cpi_EZ", "Inflation zone euro (Eurostat / BCE, IPCH)", "monthly", "https://ec.europa.eu/eurostat/web/hicp", ez_cpi)
    nat(data, "cpi_GB", "Inflation Royaume-Uni (ONS)", "monthly", "https://www.ons.gov.uk/economy/inflationandpriceindices", ons_cpi)
    nat(data, "cpi_CA", "Inflation Canada (Banque du Canada, sinon OCDE)", "monthly", "https://www.bankofcanada.ca/rates/price-indexes/cpi/", boc_cpi_or_oecd)


# ---------------------------------------------------------------- COT (CFTC, « Legacy », futures seuls)
COT_CODES = {"088691": "XAU", "099741": "EUR", "096742": "GBP", "097741": "JPY", "092741": "CHF", "232741": "AUD", "090741": "CAD", "112741": "NZD"}
# 6 nov. 2026 : 8 actifs de plus (codes du rapport « Legacy », futures seuls)
COT_CODES.update({"098662": "DXY", "209742": "NAS", "124603": "DOW", "13874A": "SPX", "084691": "XAG", "067651": "WTI", "043602": "US10", "133741": "BTC"})


COT_HIST_DETAIL = {}   # 13 déc. 2026 : écrit dans data/cot-history.json (page COT, chargé à la demande)
COT_HIST_LEGACY = {}


def cot_detail(dataset, codes, groups, key):
    """Rapports COT détaillés : « Disaggregated » (or : gestionnaires de fonds, producteurs, banques de swap)
    et « Traders in Financial Futures » (devises : gestionnaires d'actifs, fonds à levier, intermédiaires)."""
    url = "https://publicreporting.cftc.gov/resource/%s.json" % dataset
    since = (NOW - timedelta(days=1110)).strftime("%Y-%m-%dT00:00:00")  # 3 ans : percentile demandé par le guide (étape 1.9)
    where = "cftc_contract_market_code in(%s) AND report_date_as_yyyy_mm_dd >= '%s'" % (",".join("'%s'" % c for c in codes), since)
    q = urllib.parse.urlencode({"$where": where, "$order": "report_date_as_yyyy_mm_dd DESC", "$limit": "6000"})
    rows = json.loads(http("cot_%s.json" % key, url + "?" + q, timeout=40))
    if isinstance(rows, dict):
        raise ValueError(rows.get("message", "réponse inattendue"))
    if not rows:
        raise ValueError("aucune ligne")
    keys = list(rows[0].keys())
    def find(part, side):
        # 13 déc. 2026 : « traders_swap_long_all » (nombre de traders, 16) était pris pour les positions (« swap_positions_long_all »)
        ok_ = lambda k: part in k and ("_" + side) in k and not any(w in k for w in ("pct", "change", "spread", "trader", "conc"))
        cand = [k for k in keys if ok_(k) and k.endswith("_all")]
        if not cand:
            cand = [k for k in keys if ok_(k)]
        return sorted(cand, key=len)[0] if cand else None
    cols = {g: (find(part, "long"), find(part, "short")) for g, part in groups}
    if not any(a and b for a, b in cols.values()):
        DIAG["cot_" + key + "_keys"] = ",".join(keys)[:400]
        raise ValueError("colonnes introuvables")
    by = {}
    for r in rows:
        c = codes.get(str(r.get("cftc_contract_market_code", "")).strip())
        if c:
            by.setdefault(c, []).append(r)
    out = {}
    I = lambda r, f: int(float(r.get(f) or 0)) if f else 0
    # 13 déc. 2026 : historique complet (3 ans) pour la page COT « tableau » : chaque catégorie, plus autres déclarants et petits porteurs
    hcols = [(g, lk, sk) for g, (lk, sk) in cols.items() if lk and sk] + [(g, find(part, "long"), find(part, "short")) for g, part in (("other", "other_rept"), ("nonrept", "nonrept"))]
    hcols = [h for h in hcols if h[1] and h[2]]
    COT_HIST_DETAIL[key] = {"g": [h[0] for h in hcols], "m": {}}
    for c, lst in by.items():
        lst.sort(key=lambda r: r.get("report_date_as_yyyy_mm_dd", ""), reverse=True)
        COT_HIST_DETAIL[key]["m"][c] = [[r["report_date_as_yyyy_mm_dd"][:10], I(r, "open_interest_all")] + [v for h in hcols for v in (I(r, h[1]), I(r, h[2]))] for r in lst][::-1]
        o = {"date": lst[0]["report_date_as_yyyy_mm_dd"][:10], "oi": I(lst[0], "open_interest_all"), "g": {}}
        for g, (lk, sk) in cols.items():
            if lk and sk:
                nets = [I(r, lk) - I(r, sk) for r in lst]
                y1 = nets[:52]
                lo, hi = min(y1), max(y1)
                pct3 = round(sum(1 for x in nets if x <= nets[0]) / len(nets) * 100) if len(nets) >= 52 else None
                o["g"][g] = {"long": I(lst[0], lk), "short": I(lst[0], sk), "net": nets[0], "prev": nets[1] if len(nets) > 1 else None,
                             "hist": nets[:26][::-1], "idx1y": round((nets[0] - lo) / (hi - lo) * 100) if hi > lo else None,
                             "pct3y": pct3, "weeks": len(nets), "net4": nets[4] if len(nets) > 4 else None}
        out[c] = o
    return out


def do_cot_detail(data):
    res = {}
    for dataset, codes, groups, key, lab in (
            ("72hh-3qpy", {"088691": "XAU", "084691": "XAG"}, [("mm", "m_money_positions"), ("prod", "prod_merc_positions"), ("swap", "swap")], "disagg",
             "COT détaillé or et argent (gestionnaires de fonds, producteurs, banques de swap)"),
            ("gpe5-46if", {v: k for k, v in (("EUR", "099741"), ("GBP", "096742"), ("JPY", "097741"), ("CHF", "092741"), ("AUD", "232741"), ("CAD", "090741"), ("NZD", "112741"), ("USD", "098662"))},
             [("am", "asset_mgr_positions"), ("lev", "lev_money_positions"), ("dealer", "dealer_positions")], "tff",
             "COT détaillé devises (gestionnaires d'actifs, fonds à levier, intermédiaires)")):
        try:
            r = cot_detail(dataset, codes, groups, key)
            res.update(r)
            note("cftc." + key, lab, "weekly", True, max(v["date"] for v in r.values()), url="https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm")
        except Exception as e:
            note("cftc." + key, lab, "weekly", False, err=e, url="https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm")
    data["cot2"] = res


# ---------------------------------------------------------------- Remplaçants des séries FRED inaccessibles depuis GitHub
def do_ofr(data):
    """Indice de stress financier de l'OFR (Office of Financial Research, Trésor américain) : officiel, quotidien, avec ses 5 composantes."""
    url = "https://www.financialresearch.gov/financial-stress-index/data/fsi.csv"
    try:
        rows = list(csv.reader(io.StringIO(http("ofr_fsi.csv", url, tries=2, timeout=40))))
        h = [c.strip() for c in rows[0]]
        lo = [c.lower() for c in h]
        ci = next(i for i, c in enumerate(lo) if c.replace(" ", "") in ("ofrfsi", "fsi"))
        comps = {k: next((i for i, c in enumerate(lo) if c.startswith(k)), None) for k in ("credit", "equity", "safe", "funding", "volatility")}
        obs = []
        for r in rows[1:]:
            if len(r) > ci and r[0] and num(r[ci]) is not None:
                obs.append([r[0][:10], num(r[ci])] + [num(r[comps[k]]) if comps[k] is not None and len(r) > comps[k] else None for k in ("credit", "equity", "safe", "funding", "volatility")])
        obs.sort()
        if len(obs) < 30:
            raise ValueError("trop peu de lignes")
        last = obs[-1]
        ci_ = 2  # composante « crédit » : thermomètre officiel du crédit, utilisé si les écarts ICE ne sont pas disponibles
        if obs[-1][ci_] is not None:
            data["fred"]["OFRCREDIT"] = {"v": obs[-1][ci_], "prev": obs[-6][ci_], "asof": last[0], "hist": [[o[0], o[ci_]] for o in obs[-260:] if o[ci_] is not None],
                                        "via": "OFR, composante crédit de l'indice de stress"}
        data["fred"]["STLFSI4"] = {"v": last[1], "prev": obs[-6][1], "asof": last[0], "hist": [[o[0], o[1]] for o in obs[-260:]],
                                  "via": "OFR (Office of Financial Research), remplace l'indice de St. Louis", "comp": dict(zip(("credit", "actions", "refuges", "financement", "volatilité"), last[2:]))}
        note("ofr.fsi", "Indice de stress financier (OFR, Trésor américain) et ses composantes", "daily", True, last[0], url="https://www.financialresearch.gov/financial-stress-index/")
    except Exception as e:
        note("ofr.fsi", "Indice de stress financier (OFR, Trésor américain) et ses composantes", "daily", False, err=e, url="https://www.financialresearch.gov/financial-stress-index/")


def do_bea(data):
    """Inflation PCE (globale et hors alimentation et énergie) : fichier mensuel public du BEA, sans clé."""
    url = "https://apps.bea.gov/national/Release/TXT/NipaDataM.txt"
    try:
        txt = http("bea_nipam.txt", url, tries=2, timeout=60)
        want_ = {"DPCERG": [], "DPCCRG": []}
        for line in txt.splitlines():
            if line[:7] in ("DPCERG,", "DPCCRG,"):
                parts = [x.strip().strip('"') for x in line.split(",", 2)]
                if len(parts) == 3 and re.match(r"\d{4}M\d{2}", parts[1]):
                    want_[parts[0]].append(("%s-%s-01" % (parts[1][:4], parts[1][5:7]), num(parts[2].replace(",", ""))))
        out = {}
        for code, key in (("DPCERG", "us_pce"), ("DPCCRG", "us_pce_core")):
            ser = sorted(o for o in want_[code] if o[1])
            by = dict(ser)
            yo = []
            for d, v in ser:
                y0 = "%04d-%s" % (int(d[:4]) - 1, d[5:])
                if y0 in by:
                    yo.append([d, round((v / by[y0] - 1) * 100, 2)])
            if len(yo) < 2:
                raise ValueError("série %s : %d points lus, %d glissements annuels ; dernier point %s ; début du fichier %r" % (code, len(ser), len(yo), ser[-1][0] if ser else "-", txt[:80]))
            out[key] = yo
        data["derived"]["us_pce"] = {"v": out["us_pce"][-1][1], "prev": out["us_pce"][-2][1], "asof": out["us_pce"][-1][0]}
        data["derived"]["us_pce_core"] = {"v": out["us_pce_core"][-1][1], "prev": out["us_pce_core"][-2][1], "asof": out["us_pce_core"][-1][0]}
        data["fred"]["PCEPILFE"] = {"v": out["us_pce_core"][-1][1], "prev": out["us_pce_core"][-2][1], "asof": out["us_pce_core"][-1][0], "hist": out["us_pce_core"][-36:],
                                   "via": "BEA (Bureau of Economic Analysis), sur 1 an"}
        note("bea.pce", "Inflation PCE et PCE sous-jacente (BEA)", "monthly", True, out["us_pce_core"][-1][0], url="https://www.bea.gov/data/personal-consumption-expenditures-price-index")
    except Exception as e:
        note("bea.pce", "Inflation PCE et PCE sous-jacente (BEA)", "monthly", False, err=e, url="https://www.bea.gov/data/personal-consumption-expenditures-price-index")


OECD_CPI = {"JPN": "JP", "CHE": "CH", "AUS": "AU", "NZL": "NZ", "EA20": "EZ", "GBR": "GB", "CAN": "CA", "USA": "US"}


def do_oecd_sdmx(data):
    """Inflation des 8 économies : API publique de l'OCDE (SDMX), sans clé ; remplace les séries OCDE de FRED."""
    url = ("https://sdmx.oecd.org/public/rest/data/OECD.SDD.TPS,DSD_PRICES@DF_PRICES_ALL,1.0/%s.M+Q.N.CPI.PA._T.N.GY?startPeriod=%d-01&dimensionAtObservation=AllDimensions&format=csvfile"
           % ("+".join(OECD_CPI), NOW.year - 2))
    try:
        rows = list(csv.DictReader(io.StringIO(http("oecd_cpi.csv", url, tries=2, timeout=60))))
        if not rows:
            raise ValueError("réponse vide")
        by = {}
        for r in rows:
            a, f, t, v = r.get("REF_AREA"), r.get("FREQ"), r.get("TIME_PERIOD", ""), num(r.get("OBS_VALUE"))
            if a in OECD_CPI and v is not None:
                if f == "Q":
                    q = re.match(r"(\d{4})-Q(\d)", t)
                    if not q:
                        continue
                    t = "%s-%02d" % (q.group(1), int(q.group(2)) * 3)
                by.setdefault(a, {}).setdefault(f, []).append((t[:7] + "-01", v))
        got = []
        for a, cc in OECD_CPI.items():
            fr = by.get(a, {})
            ser = sorted(fr.get("M") or fr.get("Q") or [])
            if not ser:
                continue
            data["oecd"]["cpi_" + cc] = {"v": ser[-1][1], "prev": ser[-2][1] if len(ser) > 1 else None, "asof": ser[-1][0], "freq": "M" if fr.get("M") else "Q"}
            nat_ = data["national"].get("cpi_" + cc)
            if cc not in ("US",) and (not nat_ or nat_.get("asof", "") < ser[-1][0]):
                data["national"]["cpi_" + cc] = {"v": ser[-1][1], "prev": ser[-2][1] if len(ser) > 1 else None, "asof": ser[-1][0], "src": "https://data-explorer.oecd.org/", "via": "OCDE"}
            got.append(cc)
        if not got:
            DIAG["oecd_cols"] = ",".join(rows[0].keys())[:200]
            raise ValueError("aucune série lue")
        note("oecd.sdmx", "Inflation des 8 économies (OCDE, API publique) : %s" % ", ".join(got), "monthly", True, max(data["oecd"]["cpi_" + c]["asof"] for c in got), url="https://data-explorer.oecd.org/")
    except Exception as e:
        note("oecd.sdmx", "Inflation des 8 économies (OCDE, API publique)", "monthly", False, err=e, url="https://data-explorer.oecd.org/")


def do_fred_api(data):
    """Écarts de crédit ICE (haut rendement, qualité) : API officielle de la Fed de St. Louis avec une clé gratuite (secret GitHub FRED_API_KEY)."""
    key = os.environ.get("FRED_API_KEY", "").strip()
    DIAG["fred_api_key"] = "présente" if key else "absente"
    if not key:
        return
    start = (NOW - timedelta(days=400)).strftime("%Y-%m-%d")
    for sid, lab in (("BAMLH0A0HYM2", "Écart de crédit haut rendement (ICE, via l'API FRED)"), ("BAMLC0A0CM", "Écart de crédit qualité (ICE, via l'API FRED)"),
                     ("NFCI", "Conditions financières NFCI (via l'API FRED, plus récent que le fichier de Chicago)")):
        url = "https://api.stlouisfed.org/fred/series/observations?" + urllib.parse.urlencode({"series_id": sid, "api_key": key, "file_type": "json", "observation_start": start})
        try:
            j = json.loads(http("fredapi_%s.json" % sid, url, tries=2, timeout=30))
            obs = [[o["date"], num(o["value"])] for o in j.get("observations", []) if num(o.get("value")) is not None]
            if len(obs) < 10:
                raise ValueError("série vide")
            old = data["fred"].get(sid)
            if old and old.get("asof", "") >= obs[-1][0]:
                continue  # la source déjà lue est au moins aussi récente
            data["fred"][sid] = {"v": obs[-1][1], "prev": obs[-6][1], "asof": obs[-1][0], "hist": obs[-260:], "via": "FRED (API officielle)"}
            note("fredapi." + sid, lab, "weekly" if sid == "NFCI" else "daily", True, obs[-1][0], url="https://fred.stlouisfed.org/series/" + sid)
        except Exception as e:
            msg = fr_err(e).replace(key, "***")
            note("fredapi." + sid, lab, "weekly" if sid == "NFCI" else "daily", False, err=msg, url="https://fred.stlouisfed.org/series/" + sid)


# Séries ajoutées le 28 nov. 2026 (choix de l'utilisateur) : liquidité de la Fed, chômage hebdomadaire, JOLTS, enquête SLOOS,
# financement court terme, écarts de crédit, masse monétaire et crédit. API FRED officielle, clé gratuite (secret FRED_API_KEY).
# (identifiant, libellé, fréquence, division pour l'unité affichée) — toutes vérifiées en réel le 28 nov. 2026.
WALCL_H = []  # historique hebdomadaire du bilan de la Fed (FRED, millions $), pour la liquidité nette
FRED_EXTRA = [
    ("WALCL", "Bilan de la Fed, historique (millions $)", "weekly", 1),
    ("WTREGEN", "Compte du Trésor à la Fed (TGA), Md$", "weekly", 1000), ("RRPONTSYD", "Prises en pension inversées de la Fed (RRP), Md$", "daily", 1),
    ("WRESBAL", "Réserves des banques à la Fed, Md$", "weekly", 1000),
    ("ICSA", "Inscriptions hebdomadaires au chômage (milliers)", "weekly", 1000), ("CCSA", "Inscriptions continues au chômage (milliers)", "weeklylag", 1000),
    ("JTSJOL", "Offres d'emploi JOLTS (milliers)", "monthlylag", 1), ("JTSQUR", "Taux de démission JOLTS (%)", "monthlylag", 1),
    ("JTSLDL", "Licenciements JOLTS (milliers)", "monthlylag", 1),
    ("DRTSCILM", "SLOOS : banques qui durcissent le crédit aux entreprises (solde, %)", "quarterly", 1),
    ("DRSDCILM", "SLOOS : demande de crédit des entreprises (solde, %)", "quarterly", 1),
    ("DRTSCLCC", "SLOOS : banques qui durcissent les cartes de crédit (solde, %)", "quarterly", 1),
    ("SOFR", "Taux SOFR (financement au jour le jour garanti, %)", "daily", 1),
    ("CPFF", "Écart papier commercial 3 mois − taux des fed funds (pt)", "daily", 1),
    ("BAMLC0A4CBBB", "Écart de crédit BBB (États-Unis, pt)", "daily", 1), ("BAMLHE00EHYIOAS", "Écart de crédit haut rendement zone euro (pt)", "daily", 1),
    ("ECBASSETSW", "Bilan de la BCE (Md €)", "weekly", 1000), ("JPNASSETS", "Bilan de la Banque du Japon (billions de ¥)", "monthly", 10000),
    ("M2SL", "Masse monétaire M2 (Md$)", "monthly", 1), ("TOTALSL", "Crédit à la consommation (Md$)", "monthlylag", 1000),
    # 29 nov. 2026 : rapport sur l'emploi en détail (niveaux en milliers ; le site calcule les créations du mois)
    ("PAYEMS", "Emplois salariés non agricoles (milliers)", "monthly", 1), ("USPRIV", "Emplois privés (milliers)", "monthly", 1),
    ("MANEMP", "Emplois : industrie manufacturière", "monthly", 1), ("USCONS", "Emplois : construction", "monthly", 1),
    ("USTRADE", "Emplois : commerce de détail", "monthly", 1), ("USFIRE", "Emplois : activités financières", "monthly", 1),
    ("USPBS", "Emplois : services aux entreprises", "monthly", 1), ("USEHS", "Emplois : éducation et santé", "monthly", 1),
    ("USLAH", "Emplois : loisirs et hôtellerie", "monthly", 1), ("USGOVT", "Emplois : administrations publiques", "monthly", 1),
    ("AWHAETP", "Durée hebdomadaire du travail (heures)", "monthly", 1), ("CIVPART", "Taux de participation (%)", "monthly", 1),
    ("U6RATE", "Chômage au sens large U6 (%)", "monthly", 1),
    # contributions (en points) des moteurs à la croissance du PIB réel (rythme annualisé) et croissance du PIB
    ("A191RL1Q225SBEA", "PIB réel, croissance annualisée (%)", "quarterly", 1), ("DPCERY2Q224SBEA", "PIB : contribution de la consommation", "quarterly", 1),
    ("A006RY2Q224SBEA", "PIB : contribution de l'investissement privé", "quarterly", 1), ("A014RY2Q224SBEA", "PIB : contribution des stocks", "quarterly", 1),
    ("A019RY2Q224SBEA", "PIB : contribution du commerce extérieur", "quarterly", 1), ("A822RY2Q224SBEA", "PIB : contribution des dépenses publiques", "quarterly", 1),
]


def do_fred_extra(data):
    key = os.environ.get("FRED_API_KEY", "").strip()
    if not key:
        for sid, lab, kind, div in FRED_EXTRA:
            note("fredx." + sid, lab, "config", False, err="secret FRED_API_KEY vide", url="https://fred.stlouisfed.org/series/" + sid)
        return
    start = (NOW - timedelta(days=1100)).strftime("%Y-%m-%d")

    def one(item):
        sid, lab, kind, div = item
        url = "https://api.stlouisfed.org/fred/series/observations?" + urllib.parse.urlencode({"series_id": sid, "api_key": key, "file_type": "json", "observation_start": start})
        try:
            j = json.loads(http("fredx_%s.json" % sid, url, tries=2, timeout=30))
            obs = [[o["date"], round(num(o["value"]) / div, 4)] for o in j.get("observations", []) if num(o.get("value")) is not None]
            if len(obs) < 3:
                raise ValueError("série vide")
            if sid == "WALCL":  # le chiffre du jour vient de la Fed (H.4.1) : on ne garde ici que l'historique
                WALCL_H[:] = obs[-260:]
                note("fredx." + sid, lab, kind, True, obs[-1][0], url="https://fred.stlouisfed.org/series/" + sid)
                return
            with LOCK:
                data["fred"][sid] = {"v": obs[-1][1], "prev": obs[-2][1], "asof": obs[-1][0], "hist": obs[-260:], "via": "FRED (API officielle)"}
            note("fredx." + sid, lab, kind, True, obs[-1][0], url="https://fred.stlouisfed.org/series/" + sid)
        except Exception as e:
            note("fredx." + sid, lab, kind, False, err=fr_err(e).replace(key, "***"), url="https://fred.stlouisfed.org/series/" + sid)
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(one, FRED_EXTRA))


def net_liquidity(data):
    """Liquidité nette de la Fed (calcul) = bilan (WALCL) − compte du Trésor (TGA) − prises en pension inversées (RRP), en Md$,
    chaque mercredi (date des séries hebdomadaires). Mesure suivie par les desks pour les actifs risqués et l'or.
    Appelée dans main() après la fusion des blocs (les blocs tournent en parallèle)."""
    F = data.get("fred") or {}
    wh = WALCL_H or ((PREVIOUS.get("fred") or {}).get("WALCL") or {}).get("hist") or []
    t, r = (F.get(k) or {} for k in ("WTREGEN", "RRPONTSYD"))
    if not (wh and t.get("hist") and r.get("hist")):
        return
    if F.get("WALCL") and not F["WALCL"].get("hist"):
        F["WALCL"]["hist"] = [list(p) for p in wh]  # historique pour la fiche et la courbe du bilan

    def at(hist, d):  # dernière valeur connue au plus tard le jour d (7 jours maximum)
        lim = (datetime.strptime(d, "%Y-%m-%d") - timedelta(days=7)).strftime("%Y-%m-%d")
        return next((x for dd, x in reversed(hist) if lim <= dd <= d), None)
    tg, rr = sorted(t["hist"]), sorted(r["hist"])
    out = []
    for d, v in wh:
        tv, rv = at(tg, d), at(rr, d)
        if tv is not None and rv is not None:
            out.append([d, round(v / 1000 - tv - rv, 1)])  # WALCL en millions → Md$
    if len(out) >= 3:
        F["NETLIQ"] = {"v": out[-1][1], "prev": out[-2][1], "asof": out[-1][0], "hist": out[-260:], "via": "calcul : bilan de la Fed − TGA − RRP (FRED)"}


# Probabilités de taux des 8 banques centrales (29 nov. 2026, demande de l'utilisateur : « probabilités de la BCE »).
# Pas de source officielle gratuite hors Fed (Eurex diffuse ses cours via un fournisseur privé). Central Bank Watch publie
# gratuitement, chaque jour, un calcul à partir des contrats à terme de taux courts (robots.txt : pages autorisées,
# délai de 1 s entre deux pages). Calcul d'un site tiers : affiché comme tel sur le site, jamais comme officiel.
CBW = [("USD", "federal-reserve"), ("EUR", "european-central-bank"), ("GBP", "bank-of-england"), ("JPY", "bank-of-japan"),
       ("CHF", "swiss-national-bank"), ("AUD", "reserve-bank-of-australia"), ("CAD", "bank-of-canada"), ("NZD", "reserve-bank-of-new-zealand")]


def asx_path(h, txt):
    """27 déc. 2026 : Australie, trajectoire réunion par réunion. La page donne les contrats ASX à 30 jours (taux moyen de chaque mois)
    et les dates de la RBA ; même méthode que pour la Fed (CME) : un mois sans réunion donne le taux exact, sinon la moyenne du mois
    est partagée entre avant et après la décision (applicable le lendemain)."""
    M3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

    def shift(ym, k):
        n = int(ym[:4]) * 12 + int(ym[5:]) - 1 + k
        return "%d-%02d" % (n // 12, n % 12 + 1)
    avg = {}
    for e, v in re.findall(r'expiry:"(\d{4}-\d{2})-\d{2}",impliedRate:([\d.]+)', h):
        avg.setdefault(e, float(v))   # 1re série = aujourd'hui ; les suivantes sont des comparaisons anciennes
    meets = sorted(set("%s-%02d-%02d" % (y, M3.index(m) + 1, int(d)) for m, d, y in re.findall(r"(%s) (\d{1,2}), (\d{4}) RBA Board Meeting" % "|".join(M3), txt)))
    meets = [d for d in meets if d >= TODAY]
    if len(avg) < 6 or not meets:
        return []
    busy = {d[:7] for d in meets}
    free = {ym: v for ym, v in avg.items() if ym not in busy}   # mois sans réunion à venir
    out, s = [], free.get(shift(meets[0][:7], -1))
    for d in meets:
        ym, N = d[:7], int(d[8:])
        if ym not in avg or s is None:
            break
        D = (datetime.strptime(shift(ym, 1), "%Y-%m") - datetime.strptime(ym, "%Y-%m")).days
        if shift(ym, 1) in free:
            e = free[shift(ym, 1)]
        elif (D - N) / D >= 0.2:
            e = (avg[ym] - N / D * s) / ((D - N) / D)
        else:
            break   # réunion trop près de la fin du mois, sans mois repère ensuite : calcul trop fragile
        out.append({"d": d, "rate": round(e, 2), "step": round((e - s) * 100, 1), "pmove": round(min(abs(e - s) / 0.25, 1) * 100, 1), "up": None, "same": None, "down": None})
        s = e
    return out


def cad_from_markets():
    """28 déc. 2026 : Banque du Canada, prochaine réunion. Central Bank Watch ne publie rien pour elle et la Bourse de Montréal
    interdit de republier ses contrats CORRA ou d'en tirer des calculs. On prend donc la moyenne de deux marchés de prévision
    publics (Kalshi et Polymarket) ; ce ne sont pas des contrats de taux, le site le dit."""
    got, meets, pmall = {}, {}, []
    try:
        L = json.loads(http("kalshi_cad.json", "https://api.elections.kalshi.com/trade-api/v2/markets?" + urllib.parse.urlencode(
            {"series_ticker": "KXCBDECISIONCANADA", "status": "open", "limit": "100"}), tries=2, timeout=20)).get("markets") or []
        ev = min((x["close_time"][:10], x["event_ticker"]) for x in L if x["close_time"][:10] >= TODAY)
        bp, q = {"C25P": -50, "C25": -25, "HOLD": 0, "H25": 25, "H25P": 50}, {}
        for x in L:
            k = x["ticker"].rsplit("-", 1)[-1]
            if x["event_ticker"] == ev[1] and k in bp:
                b, a = num(x.get("yes_bid_dollars")), num(x.get("yes_ask_dollars"))
                q[bp[k]] = (a + b) / 2 if a and b else 0.0   # pas d'acheteur : issue comptée à 0
        if len(q) == 5 and 0.9 <= sum(q.values()) <= 1.1:
            got["Kalshi"], meets["Kalshi"] = q, ev[0]
    except Exception as e:
        DIAG["cad_kalshi"] = fr_err(e)[:100]
    try:
        E = json.loads(poly_get("poly_cad.json", "https://gamma-api.polymarket.com/public-search?" + urllib.parse.urlencode(
            {"q": "bank of canada decision", "limit_per_type": "10", "events_status": "active"}))).get("events") or []
        bp = {"50+ bps decrease": -50, "25 bps decrease": -25, "No Change": 0, "25 bps increase": 25, "50+ bps increase": 50}
        for ev in sorted((x for x in E if re.match(r"Bank of Canada Decision in ", x.get("title") or "") and (x.get("endDate") or "")[:10] >= TODAY), key=lambda x: x["endDate"]):
            q = {}
            for x in ev.get("markets") or []:
                if x.get("groupItemTitle") in bp:
                    q[bp[x["groupItemTitle"]]] = float(json.loads(x["outcomePrices"])[json.loads(x["outcomes"]).index("Yes")])
            if len(q) == 5 and 0.9 <= sum(q.values()) <= 1.1:
                pmall.append((ev["endDate"][:10], q))
        if pmall:
            meets["Polymarket"], got["Polymarket"] = pmall[0]
    except Exception as e:
        DIAG["cad_poly"] = fr_err(e)[:100]
    if not got:
        raise ValueError("aucun marché lisible pour la Banque du Canada")
    meet = min(meets.values())
    use = [k for k in got if meets[k] == meet]
    first = {b: sum(got[k][b] / sum(got[k].values()) for k in use) / len(use) for b in (-50, -25, 0, 25, 50)}
    rate = float(json.loads(http("boc_v39079.json", "https://www.bankofcanada.ca/valet/observations/V39079/json?recent=1", tries=2, timeout=20))["observations"][-1]["V39079"]["v"])
    # réunions suivantes : Polymarket seul (marchés ouverts jusqu'à 3 réunions à l'avance, moins échangés)
    path = []
    for d, P in [(meet, first)] + [(d, {b: v / sum(q.values()) for b, v in q.items()}) for d, q in pmall if d > meet]:
        step = sum(b * p for b, p in P.items())
        rate += step / 100
        up, same, down = 100 * (P[25] + P[50]), 100 * P[0], 100 * (P[-25] + P[-50])
        path.append({"d": d, "rate": round(rate, 3), "step": round(step, 1), "pmove": round(100 - same, 1), "up": round(up, 1), "same": round(same, 1), "down": round(down, 1)})
    x = path[0]
    p, what = max((x["same"], "no change"), (x["up"], "hike"), (x["down"], "cut"))
    return {"meet": meet, "what": what, "p": p, "asof": TODAY, "url": "https://kalshi.com/markets/kxcbdecisioncanada", "pm": True,
            "via": "marchés de prévision " + " et ".join(use), "each": {k: {str(b): round(100 * v, 1) for b, v in got[k].items()} for k in use}, "path": path}


def do_cbwatch(data):
    out, errs = {}, []
    for cur, slug in CBW:
        url = "https://centralbank.watch/%s/" % slug
        try:
            h = http("cbw_%s.html" % cur, url, tries=2, timeout=30)
            txt = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", re.sub(r"<script.*?</script>|<style.*?</style>", "", h, flags=re.S)))
            mm = re.search(r"next policy meeting is scheduled for (\d{1,2} \w+ \d{4})", txt)
            if not mm:
                raise ValueError("date de réunion introuvable")
            meet = datetime.strptime(mm.group(1), "%d %B %Y").strftime("%Y-%m-%d")
            m = re.search(r"The current market-implied probability of (.{2,40}?) is (\d+(?:\.\d+)?)\s*%", txt)  # absente pour certaines banques
            asof = None
            a = re.search(r"Data as of (\w+ \d{1,2}, \d{4})", txt)
            if a:
                asof = datetime.strptime(a.group(1), "%B %d, %Y").strftime("%Y-%m-%d")
            dm = re.search(r'"dateModified":"(\d{4}-\d{2}-\d{2})', h)
            row = {"meet": meet, "what": m.group(1).strip() if m else None, "p": float(m.group(2)) if m else None, "asof": asof or (dm.group(1) if dm else TODAY), "url": url}
            rows = []
            for r in re.findall(r"<div class=cbw-row>(.*?)(?=<div class=cbw-row>|<div class=cbw-hm|$)", h, re.S)[:10]:
                d = re.search(r"cbw-row-date>([^<]+)<", r)
                pct = re.search(r"cbw-move-pct>([\d.]+)%", r)
                step = re.search(r"cbw-move-step[^>]*>([+\-−]?[\d.]+) bp", r)
                exp = re.search(r"cbw-exp-big>([\d.]+)%", r)
                hi_, fl_, lo_ = (re.search(r"%s ([\d.]+)%%" % k, r) for k in ("higher", "same", "lower"))
                if d and exp:
                    try:
                        dd = datetime.strptime(d.group(1).strip(), "%B %d, %Y").strftime("%Y-%m-%d")
                    except ValueError:
                        continue
                    rows.append({"d": dd, "rate": float(exp.group(1)), "step": float(step.group(1).replace("−", "-")) if step else None,
                                 "pmove": float(pct.group(1)) if pct else None, "up": float(hi_.group(1)) if hi_ else None,
                                 "same": float(fl_.group(1)) if fl_ else None, "down": float(lo_.group(1)) if lo_ else None})
            if not rows and cur == "AUD":
                rows = asx_path(h, txt)
                if rows:
                    row["via"] = "calcul du terminal, contrats ASX 30 jours"
            if rows:
                row["path"] = rows
            out[cur] = row
        except Exception as e:
            errs.append("%s : %s" % (cur, fr_err(e)[:60]))
        time.sleep(1)  # délai demandé par le site (robots.txt : Crawl-delay 1)
    ncbw = len(out)
    if not (out.get("CAD") or {}).get("path"):
        try:
            out["CAD"] = cad_from_markets()
            errs = [x for x in errs if not x.startswith("CAD")]
            note("cad.mkt", "Banque du Canada : probabilités de la prochaine réunion (Kalshi et Polymarket)", "daily", True, TODAY, url="https://kalshi.com/markets/kxcbdecisioncanada")
        except Exception as e:
            note("cad.mkt", "Banque du Canada : probabilités de la prochaine réunion (Kalshi et Polymarket)", "daily", False, err=e, url="https://kalshi.com/markets/kxcbdecisioncanada")
    # Historique quotidien des probabilités (29 nov. 2026) : une photo par jour et par banque, 120 jours, pour suivre
    # comment les attentes évoluent et mesurer la surprise le jour de la décision.
    # r6 / r12 : taux attendu dans 6 et 12 mois (dernière réunion avant l'horizon), seulement si le chemin publié
    # va jusqu'à moins de 75 jours de l'horizon (même règle que le site, outil « Taux attendus à 6 et 12 mois »).
    def at_horizon(path, days):
        hz = (NOW + timedelta(days=days)).strftime("%Y-%m-%d")
        lim = (NOW + timedelta(days=days - 75)).strftime("%Y-%m-%d")
        pts = [x for x in (path or []) if x.get("d") and x.get("rate") is not None]
        if not pts or pts[-1]["d"] < lim:
            return None
        before = [x for x in pts if x["d"] <= hz]
        return before[-1]["rate"] if before else None
    hist = dict((PREVIOUS.get("cbprob") or {}).get("hist") or {})
    for cur, v in out.items():
        h = [x for x in hist.get(cur, []) if x.get("d") != TODAY]
        h.append({"d": TODAY, "meet": v["meet"], "what": v.get("what"), "p": v.get("p"), "rate": (v.get("path") or [{}])[0].get("rate"),
                  "r6": at_horizon(v.get("path"), 182), "r12": at_horizon(v.get("path"), 365)})
        hist[cur] = h[-120:]
    # 7 déc. 2026 : photo quotidienne de la trajectoire complète (taux implicite et variation attendue par réunion), 40 jours,
    # pour comparer le pricing d'aujourd'hui à celui d'il y a 1 jour, 1 semaine et 1 mois (comme l'outil FedWatch)
    ph = dict((PREVIOUS.get("cbprob") or {}).get("ph") or {})
    for cur, v in out.items():
        h = [x for x in ph.get(cur, []) if x.get("d") != TODAY]
        h.append({"d": TODAY, "p": [[x.get("d"), x.get("rate"), x.get("step")] for x in (v.get("path") or [])]})
        ph[cur] = h[-40:]
    if out:
        data["cbprob"] = {"b": out, "hist": hist, "ph": ph, "src": "Central Bank Watch (calcul à partir des contrats à terme de taux courts)", "fetched": NOW.strftime("%Y-%m-%dT%H:%MZ")}
    note("cbw.prob", "Probabilités de taux des banques centrales (Central Bank Watch, site tiers) %d/8" % ncbw, "daily", bool(ncbw),
         max((v["asof"] for v in out.values()), default=None), err="; ".join(errs)[:160] if not out else None, url="https://centralbank.watch/")
    if errs:
        DIAG["cbw"] = errs


# Outils des banques centrales (29 nov. 2026, demande de l'utilisateur) — sources officielles, chacune isolée :
# votes de la BoE (compte rendu de chaque réunion), discours et auditions à venir des membres du Board de la Fed
# (calendrier JSON de la Fed), taux neutre r* (modèle Holston-Laubach-Williams, Fed de New York, trimestriel),
# interventions de change du Japon (ministère des Finances, CSV officiel depuis 1991).


def xlsx_rows(raw, sheet_no):
    """Lit une feuille .xlsx sans bibliothèque externe (un .xlsx est un zip de fichiers XML)."""
    import zipfile
    z = zipfile.ZipFile(io.BytesIO(raw))
    ns = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
    ss = []
    if "xl/sharedStrings.xml" in z.namelist():
        ss = ["".join(t.text or "" for t in si.iter(ns + "t")) for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall(ns + "si")]
    rows = []
    for r in ET.fromstring(z.read("xl/worksheets/sheet%d.xml" % sheet_no)).iter(ns + "row"):
        vals = {}
        for c in r.findall(ns + "c"):
            v = c.find(ns + "v")
            x = v.text if v is not None else ""
            if c.get("t") == "s" and x:
                x = ss[int(x)]
            vals["".join(ch for ch in c.get("r") if ch.isalpha())] = x
        rows.append(vals)
    return rows


def http_raw(key, url, timeout=40):  # octets bruts (xlsx, CSV japonais) ; à ne pas confondre avec http_bytes(url) de GDELT
    if MOCK:
        p = os.path.join(MOCK, key)
        with open(p, "rb") as f:
            return f.read()
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def do_cbtools(data):
    old = PREVIOUS.get("cbtools") or {}
    out = {}
    # 1. Votes du comité de la BoE : comptes rendus des 4 derniers mois de réunion
    try:
        votes = []
        for k in range(0, 7):
            y, m = NOW.year, NOW.month - k
            while m <= 0:
                m += 12
                y -= 1
            url = "https://www.bankofengland.co.uk/monetary-policy-summary-and-minutes/%d/%s-%d" % (y, MONTHS_EN[m - 1], y)
            try:
                h = http("boe_mps_%d%02d.html" % (y, m), url, tries=1, timeout=25)
            except Exception:
                continue
            t = re.sub(r"\s+", " ", _html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"<script.*?</script>|<style.*?</style>", "", h, flags=re.S))))
            vm = re.search(r"voted (by a majority of (\d+)\s*[–—-]\s*(\d+)|unanimously) to ([^.]*?(?:\d\.\d+[^.]*?)?)(?:\.\s|$)", t)
            if not vm:
                continue
            split = "%s-%s" % (vm.group(2), vm.group(3)) if vm.group(2) else "unanime"
            votes.append({"d": "%d-%02d" % (y, m), "split": split, "txt": vm.group(0)[:260], "url": url})
            if len(votes) >= 4:
                break
        if not votes:
            raise ValueError("aucun compte rendu trouvé")
        out["boe_votes"] = votes
        note("boe.votes", "Votes du comité de politique monétaire de la BoE", "monthly", True, votes[0]["d"] + "-01", url="https://www.bankofengland.co.uk/monetary-policy-summary-and-minutes/monetary-policy-summary-and-minutes")
    except Exception as e:
        if old.get("boe_votes"):
            out["boe_votes"] = old["boe_votes"]
        note("boe.votes", "Votes du comité de politique monétaire de la BoE", "monthly", False, err=e, url="https://www.bankofengland.co.uk/monetary-policy-summary-and-minutes/monetary-policy-summary-and-minutes")
    # 2. Discours et auditions à venir des membres du Board (calendrier officiel de la Fed)
    try:
        j = json.loads(http("fed_calendar.json", "https://www.federalreserve.gov/json/calendar.json", tries=2, timeout=40).lstrip("﻿"))
        up = []
        for e in j.get("events") or []:
            if e.get("type") not in ("Speeches", "Testimony"):
                continue
            mo, days = e.get("month") or "", str(e.get("days") or "").split(",")[0].strip()
            if not re.match(r"^\d{4}-\d{2}$", mo) or not days.isdigit():
                continue
            d = "%s-%02d" % (mo, int(days))
            if TODAY <= d <= (NOW + timedelta(days=30)).strftime("%Y-%m-%d"):
                up.append({"d": d, "time": e.get("time") or "", "who": re.sub(r"^(Speech|Testimony)\s*-\s*", "", e.get("title") or ""), "type": e.get("type"),
                           "what": (e.get("description") or "")[:140], "where": (e.get("location") or "")[:100]})
        out["fedcal"] = sorted(up, key=lambda x: (x["d"], x["time"]))[:25]
        note("fed.calendar", "Discours et auditions à venir du Board de la Fed (calendrier officiel)", "daily", True, TODAY, url="https://www.federalreserve.gov/newsevents/calendar.htm")
    except Exception as e:
        if old.get("fedcal"):
            out["fedcal"] = [x for x in old["fedcal"] if x["d"] >= TODAY]
        note("fed.calendar", "Discours et auditions à venir du Board de la Fed", "daily", False, err=e, url="https://www.federalreserve.gov/newsevents/calendar.htm")
    # 3. Taux neutre r* (Holston-Laubach-Williams, Fed de New York) : États-Unis, Canada, zone euro
    try:
        if old.get("rstar") and old["rstar"].get("day") == TODAY:
            out["rstar"] = old["rstar"]
        else:
            rows = xlsx_rows(http_raw("hlw.xlsx", "https://www.newyorkfed.org/medialibrary/media/research/economists/williams/data/Holston_Laubach_Williams_current_estimates.xlsx"), 2)
            fin = next((r.get("A", "") for r in rows if "Final data point" in r.get("A", "")), "")
            ser = {"US": [], "CA": [], "EA": []}
            for r in rows:
                a = r.get("A", "")
                if not re.match(r"^\d{5}(\.\d+)?$", a):
                    continue
                dt = (datetime(1899, 12, 30) + timedelta(days=float(a))).strftime("%Y-%m-%d")
                for cc, col in (("US", "K"), ("CA", "L"), ("EA", "M")):
                    v = num(r.get(col))
                    if v is not None:
                        ser[cc].append([dt, round(v, 3)])
            if not ser["US"]:
                raise ValueError("série r* vide")
            out["rstar"] = {"day": TODAY, "final": fin.replace("Final data point:", "").strip(), "s": {k: v[-40:] for k, v in ser.items()}}
        note("nyfed.rstar", "Taux neutre r* (modèle HLW, Fed de New York)", "quarterly", True, q_end(out["rstar"]["s"]["US"][-1][0]), url="https://www.newyorkfed.org/research/policy/rstar")
    except Exception as e:
        if old.get("rstar"):
            out["rstar"] = old["rstar"]
        note("nyfed.rstar", "Taux neutre r* (Fed de New York)", "quarterly", False, err=e, url="https://www.newyorkfed.org/research/policy/rstar")
    # 4. Interventions de change du Japon (ministère des Finances)
    try:
        raw = http_raw("mof_feio.csv", "https://www.mof.go.jp/english/policy/international_policy/reference/feio/foreign_exchange_intervention_operations.csv")
        txt = raw.decode("cp932", errors="replace")
        ops = []
        for r in csv.reader(io.StringIO(txt)):
            if len(r) >= 9 and r[3].strip().isdigit() and r[5].strip().isdigit():
                try:
                    d = datetime.strptime("%s %s %s" % (r[3].strip(), r[4].strip()[:3], r[5].strip()), "%Y %b %d").strftime("%Y-%m-%d")
                except ValueError:
                    continue
                amt = num(r[6])
                if amt is not None:
                    ops.append({"d": d, "bn_yen": round(amt / 10, 1), "pair": r[8].strip()[:80]})  # unité du fichier : 100 millions de yens
        if not ops:
            raise ValueError("aucune opération lue")
        ops.sort(key=lambda x: x["d"])
        out["mof"] = {"last": ops[-1], "recent": ops[-12:], "n": len(ops)}
        note("mof.interventions", "Interventions de change du Japon (ministère des Finances, fichier relu ; dernière opération le %s)" % ops[-1]["d"], "monthly", True, TODAY, url="https://www.mof.go.jp/english/policy/international_policy/reference/feio/index.html")
    except Exception as e:
        if old.get("mof"):
            out["mof"] = old["mof"]
        note("mof.interventions", "Interventions de change du Japon (ministère des Finances)", "monthly", False, err=e, url="https://www.mof.go.jp/english/policy/international_policy/reference/feio/index.html")
    if out:
        data["cbtools"] = out


# Membres du FOMC et ton de leurs déclarations (29 nov. 2026). Liste officielle lue sur le site de la Fed ; déclarations =
# titres de presse des 21 derniers jours (Google Actualités) + discours officiels du Board (flux de la Fed). Le ton est
# classé par mots-clés : c'est une lecture automatique des titres, pas la projection du membre (les points du dot plot
# sont anonymes : aucune source ne publie la projection de taux de chaque membre).
RX_HAWK = re.compile(r"\b(hike|hikes|hiking|raise rates|rate increases?|increase (interest )?rates|raising (interest )?rates|higher rates|tighten\w*|restrictive|aggressive|"
                     r"inflation (is |still |remains )?(too high|sticky|persistent|stubborn|elevated)|too high|"
                     r"upside risks? to inflation|not ready to cut|no rush to cut|against (a |further )?cuts?|oppose\w* (a |further )?cuts?|more work to do|vigilant|hawkish)\b", re.I)
RX_DOVE = re.compile(r"\b(cut|cuts|cutting|lower rates|rate reduction|ease|easing|accommodat\w*|dovish|labor market (is )?(weak|softening|cooling)|"
                     r"downside risks?|room to cut|supports? (a |further )?cuts?|pause (in|on) hikes|no more hikes|end of hikes)\b", re.I)


def fed_tone(title):
    hk, dv = bool(RX_HAWK.search(title)), bool(RX_DOVE.search(title))
    if re.search(r"\b(against|oppose\w*|no rush to|not ready to|skeptical of)\b.{0,25}\bcuts?\b", title, re.I):
        hk, dv = True, False
    return 1 if hk and not dv else -1 if dv and not hk else 0


def do_fedspeak(data):
    old = PREVIOUS.get("fedspeak") or {}
    try:
        h = http("fomc_members.html", "https://www.federalreserve.gov/monetarypolicy/fomc.htm", tries=2, timeout=30)
        # liste HTML : <h4>2026 Committee Members</h4><ul><li><a …>Nom</a>, Rôle</li>…  puis « Alternate Members »
        m = re.search(r"(\d{4}) Committee Members</h4>\s*<ul>(.*?)</ul>.*?Alternate Members</h4>\s*<ul>(.*?)</ul>", h, re.S)
        if not m:
            raise ValueError("liste des membres introuvable")
        members = []
        for part, voter in ((m.group(2), True), (m.group(3), False)):
            for nm, role in re.findall(r"<li>\s*<a[^>]*>([^<]+)</a>\s*,\s*([^<]+)</li>", part):
                nm = _html.unescape(nm).strip()
                members.append({"n": nm, "role": _html.unescape(role).strip(), "voter": voter, "last": nm.split()[-1], "first": nm.split()[0]})
        if len(members) < 8:
            raise ValueError("liste incomplète (%d noms)" % len(members))
        year = m.group(1)
    except Exception as e:
        if old.get("m"):
            data["fedspeak"] = old
        note("fed.members", "Membres du FOMC et ton de leurs déclarations", "daily", False, err=e, url="https://www.federalreserve.gov/monetarypolicy/fomc.htm")
        return
    since = (NOW - timedelta(days=21)).strftime("%Y-%m-%d")
    board = []
    try:  # discours officiels du Board (titre « Nom, Sujet »)
        board = parse_feed(http("fed_speeches.xml", "https://www.federalreserve.gov/feeds/speeches.xml", tries=2, timeout=30))
    except Exception as e:
        DIAG["fed_speeches"] = fr_err(e)[:80]

    def one(mb):
        items = []
        for g in board:
            if g.get("d") and g["d"] >= since and g["t"].startswith(mb["last"] + ","):
                items.append({"t": g["t"], "l": g["l"], "d": g["d"], "src": "discours officiel (Fed)", "tone": fed_tone(g["t"])})
        q = '"%s" Fed (rates OR inflation OR "rate cut" OR "rate hike" OR policy) when:21d' % mb["last"]
        url = "https://news.google.com/rss/search?" + urllib.parse.urlencode({"q": q, "hl": "en-US", "gl": "US", "ceid": "US:en"})
        try:
            for g in parse_feed(http("gn_fed_%s.xml" % re.sub(r"\W", "", mb["last"]), url, tries=1, timeout=20))[:30]:
                t = re.sub(r"\s[-–]\s[^-–]{2,40}$", "", g["t"]).strip()  # retire « - Nom du média »
                if mb["last"] not in t or (g.get("d") or "") < since or not re.search(r"\bFed\b|Federal Reserve|FOMC|" + re.escape(mb["first"]), t):  # homonymes écartés
                    continue
                items.append({"t": t, "l": g["l"], "d": g["d"], "src": "presse (Google Actualités)", "tone": fed_tone(t)})
        except Exception as e:
            mb["err"] = fr_err(e)[:60]
        seen, uniq = set(), []
        for it in sorted(items, key=lambda x: x["d"] or "", reverse=True):
            k = re.sub(r"\W", "", it["t"].lower())[:60]
            if k not in seen:
                seen.add(k)
                uniq.append(it)
        mb["items"] = uniq[:6]
        sc = [it["tone"] for it in uniq if it["tone"]]
        mb["hawk"], mb["dove"] = sum(1 for s in sc if s > 0), sum(1 for s in sc if s < 0)
        mb["score"] = round(sum(sc) / len(sc), 2) if sc else None
        mb["lastd"] = uniq[0]["d"] if uniq else None
        return mb
    with ThreadPoolExecutor(6) as ex:
        members = list(ex.map(one, members))
    # 3 déc. 2026 : posture de chacun (faucon / neutre / colombe) gardée d'un relevé à l'autre ; un changement est daté et signalé.
    # Sans déclaration sur la période, on garde la dernière posture connue (ce n'est pas un changement).
    opost = old.get("post") or {}
    chg = [c for c in (old.get("chg") or []) if (c.get("d") or "") >= (NOW - timedelta(days=60)).strftime("%Y-%m-%d")]
    post = {}
    for mb in members:
        h_, d_ = mb.get("hawk") or 0, mb.get("dove") or 0
        prev = opost.get(mb["last"]) or {}
        if h_ + d_ >= 1:
            s_ = (h_ - d_) / (h_ + d_)
            lab = "faucon" if s_ > 0.3 else "colombe" if s_ < -0.3 else "neutre"
            cur = {"p": lab, "f": "fort" if h_ + d_ >= 4 else "léger", "since": prev.get("since") if prev.get("p") == lab else TODAY, "prev": prev.get("p") if prev.get("p") != lab else prev.get("prev"), "seen": TODAY}
            if prev.get("p") and prev.get("p") != lab:
                chg.insert(0, {"n": mb["n"], "last": mb["last"], "voter": mb["voter"], "from": prev["p"], "to": lab, "d": TODAY, "why": "%d message(s) ferme(s), %d souple(s) sur 3 semaines" % (h_, d_)})
        elif prev.get("p"):
            cur = dict(prev)
            cur["old"] = True
        else:
            cur = {"p": None}
        post[mb["last"]] = cur
        mb["post"] = cur
    data["fedspeak"] = {"year": year, "m": members, "since": since, "fetched": NOW.strftime("%Y-%m-%dT%H:%MZ"), "post": post, "chg": chg[:40],
                        "src": "liste officielle (federalreserve.gov), discours du Board, titres de presse (Google Actualités)"}
    note("fed.members", "Membres du FOMC (%d) et ton de leurs déclarations sur 21 jours" % len(members), "daily", True, TODAY,
         url="https://www.federalreserve.gov/monetarypolicy/fomc.htm")


GOLD_CB = {"CHN": "Chine", "POL": "Pologne", "TUR": "Turquie", "IND": "Inde", "CZE": "Tchéquie", "KAZ": "Kazakhstan", "UZB": "Ouzbékistan",
           "QAT": "Qatar", "HUN": "Hongrie", "SGP": "Singapour", "THA": "Thaïlande", "PHL": "Philippines", "SAU": "Arabie saoudite",
           "EGY": "Égypte", "BRA": "Brésil", "JPN": "Japon", "USA": "États-Unis", "DEU": "Allemagne", "ITA": "Italie", "FRA": "France",
           "CHE": "Suisse", "NLD": "Pays-Bas", "GBR": "Royaume-Uni", "RUS": "Russie", "IRQ": "Irak"}
OZ_PER_T = 32150.7466


def do_cb_gold(data):
    """Réserves d'or des banques centrales, chaque mois et par pays : FMI, nouvelle API SDMX 3.0 (jeu IRFCL, or en onces fines,
    série IRFCLDT1_IRFCL56V_FTO). Vérifiée en réel le 28 nov. 2026 (Chine sept. : 2 409,6 t, +23 t sur un mois).
    Retard : ~2 mois (les pays déclarent au FMI). Valeurs impossibles écartées (ex. Brésil 172 446 t en oct. 2026 : erreur d'unité)."""
    url = ("https://api.imf.org/external/sdmx/3.0/data/dataflow/IMF.STA/IRFCL/+/" + "+".join(GOLD_CB) +
           ".IRFCLDT1_IRFCL56V_FTO.S1XS1311.M?c%5BTIME_PERIOD%5D=ge:" + (NOW - timedelta(days=800)).strftime("%Y-%m"))
    try:
        j = json.loads(http("imf_gold.json", url, tries=2, timeout=60, headers={"Accept": "application/json"}))
        st = j["data"]["structures"][0]
        dims, T = st["dimensions"]["series"], st["dimensions"]["observation"][0]["values"]
        out, bad = {}, []
        for k, s in (j["data"]["dataSets"][0].get("series") or {}).items():
            c = dims[0]["values"][int(k.split(":")[0])]["id"]
            h = []
            for a, b in s.get("observations", {}).items():
                v = num(b[0]) if b else None
                if v is None:
                    continue
                t_ = v / OZ_PER_T
                per = T[int(a)]["value"].replace("-M", "-")
                if t_ > 9000 or (h and abs(t_ - h[-1][1]) > 300):  # aucun pays ne détient plus de ~8 200 t
                    bad.append("%s %s" % (c, per))
                    continue
                h.append([per, round(t_, 1)])
            h.sort()
            if len(h) >= 2:
                out[c] = {"n": GOLD_CB.get(c, c), "h": h[-25:]}
        if not out:
            raise ValueError("aucune série reçue")
        last = max(x["h"][-1][0] for x in out.values())
        data["cbgold"] = {"c": out, "asof": last, "bad": bad[:10], "src": "FMI, réserves internationales (IRFCL), or en onces fines converties en tonnes"}
        note("imf.cbgold", "Réserves d'or des banques centrales, par pays et par mois (FMI)", "monthly", True, last + "-01", url="https://data.imf.org/")
    except Exception as e:
        note("imf.cbgold", "Réserves d'or des banques centrales (FMI)", "monthly", False, err=e, url="https://data.imf.org/")


TIC_URL = "https://ticdata.treasury.gov/resource-center/data-chart-center/tic/Documents/slt_table5.txt"


def do_tic(data):
    """Bons du Trésor américain détenus par chaque pays (14 déc. 2026, demande de l'utilisateur : « les pays et leurs réserves
    en dollars, ce qu'ils font »). Trésor américain, système TIC, tableau 5 (avoirs en fin de mois, milliards de dollars,
    13 derniers mois, publié vers le 15 de chaque mois avec ~6 semaines de retard). Fichier texte à tabulations, vérifié en
    local le 14 déc. 2026 (sept. 2026 : Japon 1 063,1 Md $, Chine 563,9 Md $)."""
    try:
        txt = http("tic_slt5.txt", TIC_URL, tries=2, timeout=40)
        months, rows = None, {}
        for line in txt.splitlines():
            cells = [c.strip() for c in line.split("\t")]
            if not cells or not cells[0]:
                continue
            if cells[0] == "Country":
                months = [c for c in cells[1:] if re.match(r"^\d{4}-\d{2}$", c)]
                continue
            if months and len(cells) > len(months):
                vals = [num(c) for c in cells[1:1 + len(months)]]
                if sum(v is not None for v in vals) >= 2:
                    rows[cells[0]] = vals
        if not months or len(rows) < 10:
            raise ValueError("tableau illisible (%d lignes)" % len(rows))
        order = list(range(len(months)))[::-1]  # du plus ancien au plus récent
        m = [months[i] for i in order]
        data["tic"] = {"m": m, "c": {k: [v[i] for i in order] for k, v in rows.items()}, "asof": m[-1],
                       "src": "Trésor américain, TIC (tableau 5 : principaux détenteurs étrangers de bons du Trésor)"}
        y, mo = int(m[-1][:4]), int(m[-1][5:7])
        end = (datetime(y + (mo == 12), mo % 12 + 1, 1) - timedelta(days=1)).strftime("%Y-%m-%d")
        note("ust.tic", "Bons du Trésor américain détenus par chaque pays (Trésor américain, TIC)", "monthlylag", True, end, url=TIC_URL)
    except Exception as e:
        note("ust.tic", "Bons du Trésor américain détenus par chaque pays (Trésor américain, TIC)", "monthlylag", False, err=e, url=TIC_URL)



JGB_SECT = [("700", "Total"), ("110", "Banque du Japon (BoJ)"), ("121", "Banques"), ("131", "Assureurs"), ("424", "Retraites publiques (dont GPIF)"),
            ("140", "Fonds de pension privés"), ("160", "Fonds d'investissement"), ("430", "Ménages japonais"), ("500", "Étrangers")]
PIP_FR = {"G001": "Monde", "TX093": "Banques centrales (réserves) et organisations internationales", "USA": "États-Unis", "CYM": "Îles Caïmans",
          "JEY": "Jersey", "HKG": "Hong Kong", "FRA": "France", "IRL": "Irlande", "LUX": "Luxembourg", "SGP": "Singapour", "GBR": "Royaume-Uni",
          "NOR": "Norvège", "BMU": "Bermudes", "DEU": "Allemagne", "AUS": "Australie", "CAN": "Canada", "CHN": "Chine", "CHE": "Suisse",
          "NLD": "Pays-Bas", "ITA": "Italie", "KOR": "Corée du Sud", "THA": "Thaïlande", "ESP": "Espagne", "SWE": "Suède", "MAC": "Macao",
          "BEL": "Belgique", "NZL": "Nouvelle-Zélande", "AUT": "Autriche", "MYS": "Malaisie", "KAZ": "Kazakhstan", "DNK": "Danemark",
          "FIN": "Finlande", "BRA": "Brésil", "IND": "Inde", "ISR": "Israël", "KWT": "Koweït", "SAU": "Arabie saoudite", "ARE": "Émirats arabes unis",
          "PRT": "Portugal", "POL": "Pologne", "CHL": "Chili", "MEX": "Mexique", "ZAF": "Afrique du Sud", "IDN": "Indonésie", "PHL": "Philippines",
          "TUR": "Turquie", "CYP": "Chypre", "GGY": "Guernesey", "IMN": "Île de Man", "BHS": "Bahamas", "VGB": "Îles Vierges britanniques",
          "CUW": "Curaçao", "PAN": "Panama", "MLT": "Malte", "GRC": "Grèce", "CZE": "Tchéquie", "HUN": "Hongrie", "ISL": "Islande", "SVN": "Slovénie"}


def do_jgb(data):
    """Qui détient la dette de l'État japonais (16 déc. 2026, demande de l'utilisateur : « qui détient la dette japonaise,
    le pays qui détient le plus d'obligations », sujet de la formation vidéo : rapatriement des capitaux japonais).
    1) Par catégorie : Banque du Japon, comptes financiers trimestriels (Flow of Funds), poste « Central government securities
       and FILP bonds », encours en 100 millions de yens, API officielle stat-search.boj.or.jp (vérifiée en local le 16 déc. 2026 :
       T2 2026, total 1 006,5 billions de yens, dont BoJ 470,0).
    2) Par pays : FMI, enquête PIP (ex-CPIS), titres de dette japonais détenus par les investisseurs de chaque pays (milliards
       de dollars, chaque semestre, ~1 an de retard). Les banques centrales (Chine comprise) sont regroupées sans détail (TX093)."""
    jg = {}
    url1 = ("https://www.stat-search.boj.or.jp/api/v1/getDataCode?format=json&lang=en&db=FF&startDate=%d01&code=" % (NOW.year - 3) +
            ",".join("FOF_FFAS%sA311" % c for c, _ in JGB_SECT))
    try:
        j = json.loads(http("boj_ff_jgb.json", url1, tries=2, timeout=60))
        if j.get("STATUS") != 200:
            raise ValueError("BoJ : %s" % (j.get("MESSAGE") or j.get("STATUS")))
        ser, qs = {}, set()
        for r in j.get("RESULTSET") or []:
            c = r["SERIES_CODE"][8:11]
            d = r.get("VALUES") or {}
            ser[c] = {str(a): num(b) for a, b in zip(d.get("SURVEY_DATES") or [], d.get("VALUES") or []) if num(b) is not None}
            qs |= set(ser[c])
        q = sorted(x for x in qs if ser.get("700", {}).get(x))[-9:]
        if len(q) < 2 or "700" not in ser or "110" not in ser:
            raise ValueError("séries incomplètes")
        jg["fof"] = {"q": ["%s-T%d" % (x[:4], int(x[4:])) for x in q],
                     "s": {c: [round(ser.get(c, {}).get(x) / 1e4, 1) if ser.get(c, {}).get(x) is not None else None for x in q] for c, _ in JGB_SECT},
                     "n": dict(JGB_SECT), "asof": "%s-T%d" % (q[-1][:4], int(q[-1][4:])),
                     "src": "Banque du Japon, comptes financiers (Flow of Funds), obligations de l'État et du FILP, billions de yens"}
        y_, t_ = int(q[-1][:4]), int(q[-1][4:])
        note("boj.fof.jgb", "Dette de l'État japonais par détenteur (Banque du Japon, comptes financiers)", "quarterly", True,
             "%d-%s" % (y_, ("03-31", "06-30", "09-30", "12-31")[t_ - 1]), url="https://www.stat-search.boj.or.jp/")
    except Exception as e:
        note("boj.fof.jgb", "Dette de l'État japonais par détenteur (Banque du Japon, comptes financiers)", "quarterly", False, err=e, url="https://www.stat-search.boj.or.jp/")
    url2 = ("https://api.imf.org/external/sdmx/3.0/data/dataflow/IMF.STA/PIP/+/*.A.P_F3_P_USD.S1.S1+S13.JPN.S?c%5BTIME_PERIOD%5D=ge:" +
            str(NOW.year - 4) + "&attributes=none&measures=all")
    try:
        j = json.loads(http("imf_pip_jpn.json", url2, tries=2, timeout=90, headers={"Accept": "application/json"}))
        st = j["data"]["structures"][0]
        dims, T = st["dimensions"]["series"], st["dimensions"]["observation"][0]["values"]
        raw = {"c": {}, "g": {}}
        for k, s in (j["data"]["dataSets"][0].get("series") or {}).items():
            ix = [int(x) for x in k.split(":")]
            c, cs = dims[0]["values"][ix[0]]["id"], dims[4]["values"][ix[4]]["id"]
            obs = {T[int(a)]["value"]: num(b[0]) for a, b in (s.get("observations") or {}).items() if b and num(b[0]) is not None}
            if obs:
                raw["c" if cs == "S1" else "g"][c] = obs
        per = sorted({p for o in raw["c"].values() for p in o})[-5:]
        if len(per) < 2 or "G001" not in raw["c"]:
            raise ValueError("tableau incomplet (%d pays)" % len(raw["c"]))
        out = {}
        for kk in ("c", "g"):
            out[kk] = {c: [round(o[p] / 1e9, 1) if o.get(p) is not None else None for p in per] for c, o in raw[kk].items()
                       if o.get(per[-1]) is not None and o.get(per[-1]) >= 0.5e9 or c in ("G001", "TX093")}
        jg["pip"] = {"p": per, "c": out["c"], "g": out["g"], "n": {c: PIP_FR.get(c, c) for c in out["c"]}, "asof": per[-1],
                     "src": "FMI, enquête PIP (ex-CPIS) : titres de dette japonais détenus par les investisseurs de chaque pays, milliards de dollars"}
        y_, h_ = per[-1].split("-S")
        note("imf.pip.jpn", "Dette japonaise détenue par chaque pays (FMI, enquête PIP)", "annual", True, y_ + ("-06-30" if h_ == "1" else "-12-31"),
             url="https://data.imf.org/")
    except Exception as e:
        note("imf.pip.jpn", "Dette japonaise détenue par chaque pays (FMI, enquête PIP)", "annual", False, err=e, url="https://data.imf.org/")
    if jg:
        data["jgb"] = jg

# Articles dédiés aux onglets « Réserves et or », « QE / QT » et « Budgets et dettes » de la page Données macro (14 déc. 2026,
# demande de l'utilisateur : « des articles dédiés pour savoir ce qui se passe »). Bing Actualités en RSS (déjà lu par le robot
# depuis GitHub pour FXStreet), plusieurs recherches par dossier ; un titre n'est gardé que s'il parle vraiment du sujet.
DOS_CB = r"\b(Fed|Federal Reserve|FOMC|ECB|BOJ|BoJ|Bank of Japan|BoE|Bank of England|SNB|RBA|RBNZ|Bank of Canada|PBOC|People's Bank|central banks?)\b"
DOS_GOV = (r"\b(government|Treasury|Congress|Senate|House|White House|parliament|minister|chancellor|federal|sovereign|U\.?S\.?|US|America\w*|"
           r"France|French|Germany|German|Italy|Italian|Britain|British|UK|Japan\w*|Canad\w*|Australia\w*|New Zealand|Switzerland|Swiss|"
           r"euro ?zone|EU|European|China|Chinese|IMF|OECD)\b")
DOSSIERS = {
    "res": (["central bank gold", '"gold reserves"', '"foreign exchange reserves"', '"FX reserves"', "foreign holdings of Treasuries", "dedollarization"],
            r"gold reserve|foreign[- ]exchange reserve|\bfx reserve|forex reserve|foreign reserve|reserve currenc|de-?dollari|treasury holdings|"
            r"holdings of (u\.?s\.? )?treasur|(central bank|pboc|people's bank|bank of \w+|\brbi\b|reserve bank|national bank).{0,80}\bgold\b|\bgold\b.{0,80}(central banks?|reserves)", None),
    "qe": (['Fed "balance sheet"', '"quantitative tightening"', '"quantitative easing"', 'ECB "balance sheet"', '"Bank of Japan" bond purchases',
            '"Bank of England" gilt sales', "Fed reserve management purchases",
            "Fed Treasury bill purchases", '"Treasury purchases" Fed', "Fed liquidity repo", "ECB bond holdings", "BOJ JGB buying", "Bank of England QT"],
           r"balance[- ]sheet|quantitative (tightening|easing)|\bQT\b|\bQE\b|bond[- ](buying|purchas\w*|sales)|asset purchas\w*|bill purchas\w*|"
           r"JGB (buying|purchas\w*)|gilt sales|run-?off|reserve management|standing repo|reverse repo|liquidity injection|bill (buying|purchas\w*)|"
           r"treasur\w* purchas\w*|securities purchas\w*|banking reserves|bond holdings|taper\w*|money printing|\bliquidity\b|\brepo\b|ample reserves|bank reserves|\bPEPP\b|\bAPP\b", DOS_CB),
    "bud": (['"budget deficit"', '"fiscal deficit"', '"debt ceiling" OR "government shutdown"', '"Treasury auction" OR "bond auction"', "France budget deficit",
             "UK budget gilts", "Japan fiscal debt", '"public debt" OR "government debt"'],
            r"budget|deficit|fiscal|public debt|government debt|national debt|sovereign debt|debt ceiling|shutdown|treasury auction|bond auction|refunding|"
            r"\bgilts?\b|\bOATs?\b|\bJGBs?\b|\bbunds?\b|spending bill|funding bill|credit rating|downgrad\w*|Moody's|Fitch|S&P Global Ratings", DOS_GOV),
}
DOS_SKIP = re.compile(r"price prediction|crypto|bitcoin|token|meme coin|smartphone|laptop|on a budget|budget[- ]friendly|budget travel|school district|county|city council|\bcity\b|municipal|Minneapolis|"
                      r"\bstate budget|legislature|\bWA\b|school", re.I)


def do_dossiers(data):
    prev = PREVIOUS.get("dossiers") or {}
    out = {}
    for k, (queries, rx, ctx) in DOSSIERS.items():
        lim = (NOW - timedelta(days=30 if k == "qe" else 10)).strftime("%Y-%m-%dT%H:%MZ")  # QE / QT : sujet plus rare, titres gardés 30 jours
        RX, CX = re.compile(rx, re.I), re.compile(ctx, re.I) if ctx else None
        got, errs, nreq = [], [], 0
        for i, q in enumerate(queries):
            url = "https://www.bing.com/news/search?" + urllib.parse.urlencode({"format": "rss", "mkt": "en-US", "q": q, "qft": 'interval="7"'})
            try:
                txt = http("dos_%s_%d.xml" % (k, i), url, tries=2, timeout=25)
                nreq += 1
                srcs = {}
                for blk in re.findall(r"<item>(.*?)</item>", txt, re.S):
                    ti, so = re.search(r"<title>(.*?)</title>", blk, re.S), re.search(r"<News:Source>(.*?)</News:Source>", blk, re.S)
                    if ti and so:
                        srcs[re.sub(r"\s+", " ", _html.unescape(ti.group(1))).strip()[:200]] = _html.unescape(so.group(1)).strip()
                for g in parse_feed(txt):
                    um = re.search(r"[?&]url=([^&]+)", g.get("l") or "")  # Bing : adresse réelle de l'article
                    if um:
                        g["l"] = urllib.parse.unquote(um.group(1))
                    t_ = _html.unescape(g.get("t") or "")
                    txt_ = t_ + " " + (g.get("x") or "")
                    if not g.get("l") or not g.get("ts") or g["ts"] < lim or not RX.search(t_) or DOS_SKIP.search(t_) or off_topic(t_):
                        continue
                    if CX and not CX.search(txt_):
                        continue
                    so = srcs.get(g["t"]) or re.sub(r"^www\.", "", urllib.parse.urlparse(g["l"]).netloc)
                    g["src"] = re.sub(r"\s+on MSN$", "", so)[:40]
                    g["t"], g["k"] = t_, k
                    if g.get("x"):
                        g["x"] = g["x"][:300]
                    got.append(g)
            except Exception as e:
                errs.append(fr_err(e)[:60])
        seen, keep = set(), []
        for g in sorted(got + [x for x in (prev.get(k) or []) if (x.get("ts") or "") >= lim], key=lambda x: x.get("ts") or "", reverse=True):
            key = re.sub(r"\W+", " ", (g.get("t") or "").lower()).strip()[:70]
            if g["l"] in seen or key in seen:
                continue
            seen.add(g["l"])
            seen.add(key)
            keep.append(g)
        out[k] = keep[:30]
        lab = {"res": "Réserves et or", "qe": "Bilans des banques centrales (QE / QT)", "bud": "Budgets et dettes"}[k]
        if nreq:
            note("dossier." + k, "Articles dédiés : " + lab + " (Bing Actualités, %d titres)" % len(out[k]), "news", True, TODAY, url="https://www.bing.com/news")
        else:
            note("dossier." + k, "Articles dédiés : " + lab + " (Bing Actualités)", "news", False, err="; ".join(errs[:2]) or "aucune réponse", url="https://www.bing.com/news")
    data["dossiers"] = out


def do_signals(data):
    """Signaux de cycle et de crédit (demande du 2 nov. 2026) : longue histoire de la courbe 2s10s, du spread haut rendement
    et des conditions financières NFCI (API FRED, clé gratuite en secret). Relue une fois par jour, résumée chaque passage."""
    key = os.environ.get("FRED_API_KEY", "").strip()
    old = PREVIOUS.get("signals") or {}
    today = NOW.strftime("%Y-%m-%d")
    long = dict(old.get("long") or {})
    if key and old.get("long_day") != today:
        for sid, start in (("T10Y2Y", "1990-01-01"), ("BAMLH0A0HYM2", "1997-01-01"), ("NFCI", "1990-01-01")):
            url = "https://api.stlouisfed.org/fred/series/observations?" + urllib.parse.urlencode({"series_id": sid, "api_key": key, "file_type": "json", "observation_start": start, "frequency": "w", "aggregation_method": "eop"})
            try:
                j = json.loads(http("sig_%s.json" % sid, url, tries=2, timeout=40))
                obs = [[o["date"], num(o["value"])] for o in j.get("observations", []) if num(o.get("value")) is not None]
                if len(obs) < 50:
                    raise ValueError("série trop courte")
                long[sid] = obs
                note("signals." + sid, "Historique long " + sid + " (API FRED, hebdomadaire)", "weekly", True, obs[-1][0], url="https://fred.stlouisfed.org/series/" + sid)
            except Exception as e:
                note("signals." + sid, "Historique long " + sid + " (API FRED, hebdomadaire)", "weekly", False, err=fr_err(e).replace(key, "***"), url="https://fred.stlouisfed.org/series/" + sid)
        long_day = today
    else:
        long_day = old.get("long_day")
    F = data.get("fred") or {}

    def merged(sid):
        """historique hebdomadaire long + points quotidiens récents du passage en cours"""
        h = list(long.get(sid) or [])
        rec = (F.get(sid) or {}).get("hist") or []
        if rec:
            cut, end = rec[0][0], rec[-1][0]
            # les points longs plus récents que la source du passage sont gardés (ex. NFCI : fichier de Chicago
            # arrêté au 24 avr. 2026, alors que l'API FRED va plus loin)
            h = [p for p in h if p[0] < cut] + [list(p) for p in rec] + [p for p in h if p[0] > end]
        return h

    out = {"long_day": long_day, "long": long, "asof": NOW.isoformat(timespec="seconds")}
    # 1) Courbe 2s10s : inversions passées (au moins 20 jours ouvrés ou 4 semaines sous 0) et désinversion
    c = merged("T10Y2Y")
    if c:
        runs, start, cnt = [], None, 0
        for d, v in c:
            if v < 0:
                if start is None:
                    start, cnt = d, 0
                cnt += 1
                last_neg = d
            elif start is not None:
                runs.append({"debut": start, "fin": last_neg, "sortie": d, "points": cnt})
                start = None
        if start is not None:
            runs.append({"debut": start, "fin": last_neg, "sortie": None, "points": cnt})
        long_runs = [r for r in runs if r["points"] >= 4 and (datetime.strptime(r["fin"], "%Y-%m-%d") - datetime.strptime(r["debut"], "%Y-%m-%d")).days >= 28]
        out["curve"] = {"v": c[-1][1], "asof": c[-1][0], "inversions": long_runs[-6:], "min12": min(v for d, v in c[-260:]) if len(c) > 5 else None}
    # 2) Spread haut rendement : niveau, variation 1 mois, rang sur l'historique disponible
    h = merged("BAMLH0A0HYM2")
    if h:
        vals = sorted(v for d, v in h)
        rank = round(sum(1 for x in vals if x <= h[-1][1]) / len(vals) * 100)
        m1 = next((v for d, v in reversed(h) if d <= (datetime.strptime(h[-1][0], "%Y-%m-%d") - timedelta(days=30)).strftime("%Y-%m-%d")), None)
        out["hy"] = {"v": h[-1][1], "asof": h[-1][0], "d1m": None if m1 is None else round(h[-1][1] - m1, 2), "rank": rank, "since": h[0][0], "min": vals[0], "max": vals[-1]}
    # 3) NFCI : la valeur affichée par le site (fred.NFCI) suit la source la plus récente. Les blocs tournent en parallèle :
    # le fichier de Chicago (figé) pouvait écraser la valeur plus récente de l'API FRED.
    ln = long.get("NFCI") or []
    if ln and ln[-1][0] > ((F.get("NFCI") or {}).get("asof") or ""):
        F["NFCI"] = {"v": ln[-1][1], "prev": ln[-2][1] if len(ln) > 1 else None, "asof": ln[-1][0],
                     "hist": [list(p) for p in ln[-260:]], "via": "FRED (API officielle, hebdomadaire)"}
        data["fred"] = F
    n = merged("NFCI")
    if n:
        m1 = next((v for d, v in reversed(n) if d <= (datetime.strptime(n[-1][0], "%Y-%m-%d") - timedelta(days=30)).strftime("%Y-%m-%d")), None)
        out["nfci"] = {"v": n[-1][1], "asof": n[-1][0], "d1m": None if m1 is None else round(n[-1][1] - m1, 3), "since": n[0][0]}
    data["signals"] = out


def do_ism(data):
    """Indices ISM (États-Unis) : chiffres réels, prévus et précédents sur ~13 mois, lus dans le calendrier TradingView
    (même adresse que le calendrier, en-tête Origin obligatoire). Demande du 2 nov. 2026."""
    # L'API renvoie un nombre limité d'événements par requête : fenêtres de 40 jours. Historique complet une fois par jour,
    # sinon seulement la fenêtre récente (les anciens chiffres viennent du passage précédent).
    old = PREVIOUS.get("ism") or {}
    full = old.get("full_day") != TODAY or not old.get("series") or not any("jobless" in k.lower() for k in (old.get("series") or {}))
    start = NOW - timedelta(days=480 if full else 45)  # 8 nov. 2026 : 16 mois pour la règle de Sahm
    url = "https://economic-calendar.tradingview.com/events?countries=US"
    try:
        rows = []
        while start < NOW + timedelta(days=12):
            end = min(start + timedelta(days=40), NOW + timedelta(days=12))
            u = "https://economic-calendar.tradingview.com/events?from=%sT00:00:00.000Z&to=%sT23:59:59.000Z&countries=US" % (start.strftime("%Y-%m-%d"), end.strftime("%Y-%m-%d"))
            j = json.loads(http("tv_ism_%s.json" % start.strftime("%Y%m%d"), u, tries=2, timeout=40, headers={"Origin": "https://www.tradingview.com", "Referer": "https://www.tradingview.com/"}))
            rows += j.get("result") or []
            start = end + timedelta(days=1)
        series, titles = {}, set()
        if not full:  # on repart des séries du passage précédent
            for k, v in (old.get("series") or {}).items():
                series[k] = [x for x in v if x["d"] < (NOW - timedelta(days=45)).strftime("%Y-%m-%d")]
        for e in rows:
            t = (e.get("title") or "").strip()
            titles.add(t)
            # Autres publications d'inflation (guide de l'utilisateur, étape 1.3) : chiffre réel ET consensus
            if re.search(r"inflation|\bcpi\b|\bpce\b|\bppi\b|producer price|michigan|import price|export price|average hourly|employment cost|core price|jobless claims|jolts|retail sales|gdp growth|non farm payrolls|nonfarm payrolls|unemployment rate|durable goods|consumer confidence", t, re.I) and not re.match(r"^ISM\b", t, re.I):
                series.setdefault("tv." + t, []).append({"d": (e.get("date") or "").replace(".000Z", "Z"), "a": e.get("actual"), "f": e.get("forecast"), "p": e.get("previous"), "t": t})
                continue
            if not re.match(r"^ISM\b", t, re.I):
                continue
            low = t.lower()
            kind = "serv" if ("non-manufacturing" in low or "services" in low) else "manuf" if "manufacturing" in low else None
            if not kind:
                continue
            sub = "pmi"
            for k, rx in (("prix", r"price"), ("commandes", r"new orders"), ("emploi", r"employment"), ("activite", r"business activity")):
                if re.search(rx, low):
                    sub = k
            series.setdefault(kind + "." + sub, []).append({"d": (e.get("date") or "").replace(".000Z", "Z"), "a": e.get("actual"), "f": e.get("forecast"), "p": e.get("previous"), "t": t})
        for k in series:
            uniq = {}
            for x in series[k]:
                uniq[x["d"][:10]] = x
            series[k] = sorted(uniq.values(), key=lambda x: x["d"])
        DIAG["ism_titres"] = sorted(x for x in titles if x.upper().startswith("ISM"))[:20]
        DIAG["tv_us_inflation"] = sorted(k[3:] for k in series if k.startswith("tv."))
        if not series.get("manuf.pmi") and not series.get("serv.pmi"):
            raise ValueError("aucun indice ISM trouvé")
        data["ism"] = {"series": series, "asof": NOW.isoformat(timespec="seconds"), "full_day": TODAY if full else old.get("full_day")}
        last = [x for x in series.get("manuf.pmi", []) if x["a"] is not None]
        note("ism", "Indices ISM manufacturier et services (calendrier TradingView, chiffres réels)", "monthly", True, last[-1]["d"][:10] if last else TODAY, url="https://www.ismworld.org/supply-management-news-and-reports/reports/ism-report-on-business/")
    except Exception as e:
        note("ism", "Indices ISM manufacturier et services (calendrier TradingView)", "monthly", False, err=e, url="https://www.ismworld.org/supply-management-news-and-reports/reports/ism-report-on-business/")


def do_bls_infl(data):
    """Composantes de l'inflation américaine (guide de l'utilisateur, étape 1.3), BLS API v1 sans clé, une fois par jour :
    logement (shelter), services hors loyers du logement (supercore), prix à la production (demande finale),
    salaire horaire moyen, coût de l'emploi (ECI), prix à l'importation. Variations sur 1 an calculées ici."""
    old = PREVIOUS.get("infl_us") or {}
    if old.get("day") == TODAY and old.get("s") and "cpi_all" in old["s"] and "blsinfl" not in TRIGGERED:  # relu aussi juste après une publication
        data["infl_us"] = old
        return
    ids = {"CUSR0000SAH1": "shelter", "CUSR0000SASL2RS": "supercore", "WPSFD4": "ppi", "WPSFD49116": "ppi_core",
           "CES0500000003": "ahe", "CIU1010000000000I": "eci", "EIUIR": "import",
           # 29 nov. 2026 : d'où vient l'inflation (IPC corrigé des variations saisonnières, BLS)
           "CUSR0000SA0": "cpi_all", "CUSR0000SA0L1E": "cpi_core", "CUSR0000SA0E": "cpi_energy", "CUSR0000SAF1": "cpi_food",
           "CUSR0000SACL1E": "cpi_goods", "CUSR0000SASLE": "cpi_serv", "CUSR0000SEHC": "cpi_oer", "CUSR0000SEHA": "cpi_rent",
           "CUSR0000SETA02": "cpi_usedcars", "CUSR0000SAS4": "cpi_transp", "CUSR0000SAM2": "cpi_medsrv"}
    y0 = NOW.year - 3
    body = json.dumps({"seriesid": list(ids), "startyear": str(y0), "endyear": str(NOW.year)}).encode()
    url = "https://api.bls.gov/publicAPI/v1/timeseries/data/"
    try:
        req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json", "User-Agent": UA})
        with urllib.request.urlopen(req, timeout=40) as r:
            j = json.loads(r.read().decode("utf-8"))
        if j.get("status") != "REQUEST_SUCCEEDED":
            raise ValueError("BLS : " + " ".join(j.get("message") or [])[:120])
        out = {}
        for x in j["Results"]["series"]:
            key = ids.get(x["seriesID"])
            obs = []
            for o in x["data"]:
                per, v = o["period"], num(o["value"])
                if v is None:
                    continue
                if per.startswith("M") and per != "M13":
                    obs.append(("%s-%s-01" % (o["year"], per[1:]), v))
                elif per in ("Q01", "Q02", "Q03", "Q04"):
                    obs.append(("%s-%02d-01" % (o["year"], int(per[2]) * 3), v))
            obs.sort()
            # Calcul par date (trimestriel pour l'ECI : même trimestre de l'année précédente) — voir yoy_series
            yy = yoy_series(obs)
            if len(yy) >= 2:
                out[key] = {"v": yy[-1][1], "prev": yy[-2][1], "asof": yy[-1][0], "hist": yy[-24:]}
                if len(obs) >= 3 and obs[-2][1]:  # variation sur 1 mois (indices corrigés des variations saisonnières)
                    out[key]["mm"] = round((obs[-1][1] / obs[-2][1] - 1) * 100, 2)
                    out[key]["mm_prev"] = round((obs[-2][1] / obs[-3][1] - 1) * 100, 2) if obs[-3][1] else None
                    out[key]["mm_asof"] = obs[-1][0]
                if obs and obs[-1][0] != yy[-1][0]:
                    # Le dernier mois publié n'a pas de glissement annuel (mois de référence manquant) : on le dit
                    out[key]["last_obs"] = obs[-1][0]
                    out[key]["note"] = "Glissement annuel de %s non calculable : mois de référence de l'année précédente non publié par le BLS." % obs[-1][0][:7]
                m1 = mom(obs) if key != "eci" else None
                if m1:
                    out[key]["mom"] = m1
        if not out:
            raise ValueError("aucune série reçue")
        data["infl_us"] = {"day": TODAY, "s": out}
        note("bls.infl", "Composantes de l'inflation US : logement, supercore, PPI, salaires, ECI, prix à l'import (BLS, %d séries)" % len(out), "monthly",
             True, max(v["asof"] for v in out.values()), url="https://www.bls.gov/cpi/")
    except Exception as e:
        if old.get("s"):
            data["infl_us"] = old
        note("bls.infl", "Composantes de l'inflation US (BLS)", "monthly", False, err=e, url="https://www.bls.gov/cpi/")


BPR_MARKETS = {"or": "CMX GOLD", "argent": "CMX SILVER", "EUR": "CME EURO FX", "JPY": "CME JAPANESE YEN", "GBP": "CME BRITISH POUND",
               "CHF": "CME SWISS FRANC", "AUD": "CME AUSTRALIAN DOLLAR", "CAD": "CME CANADIAN DOLLAR", "NZD": "CME NZ DOLLAR",
               "UST10": "CBT 10-YEAR U.S. TREASURY NOTES", "UST2": "CBT 2-YEAR U.S. TREASURY NOTES"}


def do_bank_cot(data):
    """« COT des banques » : rapport mensuel de la CFTC sur la participation des banques (Bank Participation Report, contrats
    à terme) : positions acheteuses et vendeuses des banques américaines et non américaines, positions du 1er mardi du mois.
    Il n'existe AUCUN rapport public équivalent pour les banques centrales. Relu une fois par jour, 7 derniers mois."""
    old = PREVIOUS.get("bank_cot") or {}
    if old.get("day") == TODAY and old.get("m"):
        data["bank_cot"] = old
        return
    mois = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
    months, y, m = {}, NOW.year, NOW.month
    tried, samples = [], []
    for k in range(8):
        mm, yy = (m - 1 - k) % 12, y + (m - 1 - k) // 12
        code = "dea%s%02df" % (mois[mm], yy % 100)
        url = "https://www.cftc.gov/MarketReports/BankParticipation/" + code
        try:
            html = http("bpr_" + code + ".html", url, tries=1, timeout=30)
        except Exception as e:
            tried.append(code + " : " + fr_err(e)[:40])
            continue
        txt = re.sub(r"<(tr|br|p|div)[^>]*>", "\n", html, flags=re.I)
        txt = re.sub(r"<[^>]+>", " ", txt).replace("&nbsp;", " ")
        lines = [" ".join(l.split()) for l in txt.split("\n")]
        lines = [l for l in lines if l]
        dm = re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})", " ".join(lines[:80]))
        asof = "%s-%02d-%02d" % (dm.group(3), int(dm.group(1)), int(dm.group(2))) if dm else "%d-%02d-01" % (yy, mm + 1)
        nums = lambda l: [float(x.replace(",", "")) for x in re.findall(r"(?<![A-Za-z])-?[\d,]*\.?\d+(?![A-Za-z])", l)]
        res = {}
        for key, name in BPR_MARKETS.items():
            i = next((j for j, l in enumerate(lines) if l.upper().startswith(name) and "U.S." in l.upper()), None)
            if i is None or i + 2 >= len(lines):
                continue
            a = nums(lines[i][len(name):])
            b = nums(lines[i + 1].upper().replace("NON U.S.", ""))
            c = nums(lines[i + 2])
            # U.S. : [nombre de banques], acheteurs, %, vendeurs, %, intérêt ouvert ; NON U.S. et total : [nombre], acheteurs, %, vendeurs, %
            if len(a) == 6:
                a = a[1:]
            if len(a) != 5:
                continue
            b = b[1:] if len(b) == 5 else b
            c = c[1:] if len(c) == 5 else c
            if len(b) != 4 or len(c) != 4:
                continue
            res[key] = {"us_l": a[0], "us_s": a[2], "nus_l": b[0], "nus_s": b[2], "l": c[0], "s": c[2], "oi": a[4],
                        "net": c[0] - c[2], "net_pct": round((c[0] - c[2]) / a[4] * 100, 1) if a[4] else None}
        if not res:
            samples.append(code + " : " + " | ".join(l for l in lines if "GOLD" in l.upper())[:200])
            tried.append(code + " : format non reconnu")
            continue
        months[asof] = res
        if len(months) >= 7:
            break
    DIAG["bank_cot"] = tried[:8] + samples[:2]
    if months:
        data["bank_cot"] = {"day": TODAY, "m": dict(sorted(months.items()))}
        last = max(months)
        note("cftc.bpr", "COT des banques : participation des banques américaines et étrangères (CFTC, mensuel)", "monthly", True, last,
             url="https://www.cftc.gov/MarketReports/BankParticipationReports/index.htm")
    else:
        if old.get("m"):
            data["bank_cot"] = old
        note("cftc.bpr", "COT des banques (CFTC, Bank Participation Report)", "monthly", False, err="; ".join(tried[:3]) or "aucune page lue",
             url="https://www.cftc.gov/MarketReports/BankParticipationReports/index.htm")


EU_TV_RX = re.compile(r"pmi|ifo|zew|sentix|gdp|retail sales|unemployment rate|inflation rate|core inflation|\bcpi\b|harmoni[sz]ed|wage|negotiated|deposit|refinanc|lending facility|balance of trade|trade balance|consumer confidence|consumer sentiment|consumer climate|westpac|gfk|tankan|interest rate decision", re.I)


def do_euro_guide(data):
    """Zone euro, étapes 3.4 / 3.5 / 3.7 du guide de l'utilisateur.
    1) Calendrier TradingView (zone euro, Allemagne, France, Italie, Espagne) : chiffre réel, consensus, précédent
       (IPCH flash, PMI par pays, chômage, PIB, ventes au détail, Ifo, ZEW, Sentix, salaires négociés…), 13 mois une fois par jour.
    2) BCE (API officielle) : taux de refinancement, facilité de prêt marginal, €STR, salaires négociés."""
    old = PREVIOUS.get("eu_guide") or {}
    full = old.get("full_day") != TODAY or not old.get("tv") or not any(k.startswith("JP|") for k in (old.get("tv") or {}))
    tv = {} if full else {k: [x for x in v if x["d"] < (NOW - timedelta(days=45)).strftime("%Y-%m-%d")] for k, v in (old.get("tv") or {}).items()}
    t0 = NOW - timedelta(days=400 if full else 45)
    try:
        for grp in ("EU,DE,FR,IT,ES", "GB,JP,CH", "AU,CA,NZ"):  # 8 économies : un groupe de pays par requête (nombre d'événements limité par réponse)
            start = t0
            while start < NOW + timedelta(days=12):
                end = min(start + timedelta(days=40), NOW + timedelta(days=12))
                u = "https://economic-calendar.tradingview.com/events?from=%sT00:00:00.000Z&to=%sT23:59:59.000Z&countries=%s" % (start.strftime("%Y-%m-%d"), end.strftime("%Y-%m-%d"), grp)
                j = json.loads(http("tv_eu_%s_%s.json" % (grp[:2], start.strftime("%Y%m%d")), u, tries=2, timeout=40, headers={"Origin": "https://www.tradingview.com", "Referer": "https://www.tradingview.com/"}))
                for e in j.get("result") or []:
                    t = (e.get("title") or "").strip()
                    if not EU_TV_RX.search(t):
                        continue
                    k = (e.get("country") or "") + "|" + t
                    tv.setdefault(k, []).append({"d": (e.get("date") or "").replace(".000Z", "Z"), "a": e.get("actual"), "f": e.get("forecast"), "p": e.get("previous"),
                                                 "u": (e.get("unit") or "")[:8], "sc": (e.get("scale") or "")[:3]})
                start = end + timedelta(days=1)
        for k in tv:
            uniq = {}
            for x in tv[k]:
                uniq[x["d"][:10]] = x
            tv[k] = sorted(uniq.values(), key=lambda x: x["d"])[-16:]
        last = max((x["d"][:10] for v in tv.values() for x in v if x["a"] is not None), default=None)
        note("eu.tv", "8 économies : inflation, PMI, chômage, PIB, ventes, commerce, confiance, Ifo, ZEW… (calendrier TradingView, %d séries)" % len(tv), "daily", bool(tv), last,
             url="https://www.tradingview.com/economic-calendar/")
    except Exception as e:
        tv = old.get("tv") or {}
        note("eu.tv", "Zone euro : indicateurs du calendrier (TradingView)", "daily", False, err=e, url="https://www.tradingview.com/economic-calendar/")
    ecb = dict(old.get("ecb") or {})
    if full or not ecb:
        for key, path in (("mro", "FM/D.U2.EUR.4F.KR.MRR_FR.LEV?lastNObservations=400"), ("mlf", "FM/D.U2.EUR.4F.KR.MLFR.LEV?lastNObservations=400"),
                          ("estr", "EST/B.EU000A2X2A25.WT?lastNObservations=60"),
                          ("negwage", "STS/Q.I9.N.INWR.000000.3.ANR?lastNObservations=12"), ("negwage8", "STS/Q.I8.N.INWR.000000.3.ANR?lastNObservations=12")):
            try:
                rows = ecb_rows("ecb_g_%s.csv" % key, path)
                obs = list(rows.values())[0]
                ecb[key] = {"v": obs[-1][1], "prev": obs[-2][1] if len(obs) > 1 else None, "asof": obs[-1][0], "hist": obs[-40:]}
                DIAG["ecb_" + key] = "ok " + obs[-1][0]
            except Exception as e:
                DIAG["ecb_" + key] = fr_err(e)[:60]
        if "negwage" not in ecb and "negwage8" in ecb:
            ecb["negwage"] = ecb.pop("negwage8")
        ok = [k for k in ("mro", "estr", "negwage") if k in ecb]
        note("ecb.guide", "BCE : taux de refinancement, €STR, salaires négociés (%s)" % ", ".join(ok or ["aucun"]), "daily", bool(ok),
             max((ecb[k]["asof"] for k in ok), default=None), url="https://data.ecb.europa.eu/")
    data["eu_guide"] = {"tv": tv, "ecb": ecb, "full_day": TODAY if full else old.get("full_day")}


def probe_credit(data):
    """Écarts de crédit ICE (HY, IG) : n'existent gratuitement que chez la Fed de St. Louis ; on essaie ses autres adresses."""
    for key, url in (("api", "https://api.stlouisfed.org/fred/series/observations?series_id=BAMLH0A0HYM2&file_type=json"),
                     ("research", "https://research.stlouisfed.org/fred2/series/BAMLH0A0HYM2/downloaddata/BAMLH0A0HYM2.csv"),
                     ("alfred", "https://alfred.stlouisfed.org/graph/alfredgraph.csv?id=BAMLH0A0HYM2")):
        try:
            txt = http("probe_%s" % key, url, tries=1, timeout=12)
            DIAG["credit_" + key] = "répond : " + txt[:80].replace("\n", " ")
        except Exception as e:
            DIAG["credit_" + key] = fr_err(e)[:90]


CC2CUR = {"US": "USD", "EZ": "EUR", "GB": "GBP", "JP": "JPY", "CH": "CHF", "AU": "AUD", "CA": "CAD", "NZ": "NZD"}


def apply_published(data):
    """21 déc. 2026 : inflation telle qu'elle a été annoncée (calendrier TradingView, bloc « euguide ») quand notre source calcule ou retarde.
    Japon : le fichier e-Stat est resté en base 2020 (2,7 %) alors que le Japon publie en base 2025 (2,5 %). Sous-jacente : l'OCDE s'était
    arrêtée à 2021 pour le Japon et à août 2026 pour les États-Unis, et sa définition n'est pas celle de l'ONS (3,0 % contre 2,8 % annoncé)."""
    # relance ciblée du robot 2 : ces blocs ne sont pas dans « data », on lit ceux du passage précédent (sinon il remettait 2,7 %)
    tv = (data.get("eu_guide") or PREVIOUS.get("eu_guide") or {}).get("tv") or {}
    def pub(key):
        r = [x for x in tv.get(key) or [] if x.get("a") is not None and x.get("d", "") <= NOW.strftime("%Y-%m-%dT%H:%M:%SZ")]
        if not r:
            return None
        x = r[-1]
        y, m = int(x["d"][:4]), int(x["d"][5:7]) - 1  # publié le mois suivant le mois mesuré
        return {"v": x["a"], "prev": x.get("p"), "asof": "%d-%02d-01" % ((y, m) if m else (y - 1, 12)), "via": "chiffre annoncé (calendrier TradingView)", "src": "https://www.tradingview.com/economic-calendar/"}
    nat, core, did = data.setdefault("national", {}), data.setdefault("core", {}), []
    r = pub("JP|Inflation Rate YoY")
    if r and (nat.get("cpi_JP") or {}).get("asof", "") <= r["asof"]:
        nat["cpi_JP"] = r
        did.append("inflation JP")
    for cc in ("JP", "GB"):
        r = pub(cc + "|Core Inflation Rate YoY")
        if r and (core.get(cc) or {}).get("asof", "") <= r["asof"]:
            core[cc] = r
            did.append("sous-jacente " + cc)
    D = (data.get("derived") or {}).get("us_core") or (PREVIOUS.get("derived") or {}).get("us_core")
    if D and D.get("v") is not None and (core.get("US") or {}).get("asof", "") <= D["asof"]:
        core["US"] = {"v": D["v"], "prev": D.get("prev"), "asof": D["asof"], "via": "BLS"}
        did.append("sous-jacente US")
    old = (NOW - timedelta(days=240)).strftime("%Y-%m-%d")
    for cc in [c for c, v in core.items() if v.get("asof", "") < old]:  # jamais un chiffre de plus de 8 mois présenté comme actuel
        did.append("%s retiré (%s)" % (cc, core.pop(cc)["asof"]))
    DIAG["chiffres_annonces"] = ", ".join(did)


def do_core(data):
    """Inflation sous-jacente (hors alimentation et énergie) des 8 économies : OCDE (SDMX) + Eurostat pour la zone euro ;
    inflation du Japon : BRI (série longue des prix), absente de l'API de l'OCDE."""
    core, got, core_hist = {}, [], {}
    for exp in ("_TXCP01_NRG", "TXCP01_NRG", "_TXNRG_01_02"):
        try:
            url = ("https://sdmx.oecd.org/public/rest/data/OECD.SDD.TPS,DSD_PRICES@DF_PRICES_ALL,1.0/%s.M+Q.N.CPI.PA.%s.N.GY?startPeriod=%d-01&dimensionAtObservation=AllDimensions&format=csvfile"
                   % ("+".join(OECD_CPI), exp, NOW.year - 11))
            rows = list(csv.DictReader(io.StringIO(http("oecd_core_%s.csv" % exp, url, tries=1, timeout=50))))
            by = {}
            for r in rows:
                a, f, t, v = r.get("REF_AREA"), r.get("FREQ"), r.get("TIME_PERIOD", ""), num(r.get("OBS_VALUE"))
                if a in OECD_CPI and v is not None:
                    if f == "Q":
                        q = re.match(r"(\d{4})-Q(\d)", t)
                        if not q:
                            continue
                        t = "%s-%02d" % (q.group(1), int(q.group(2)) * 3)
                    by.setdefault(a, {}).setdefault(f, []).append((t[:7] + "-01", v))
            for a, cc in OECD_CPI.items():
                ser = sorted((by.get(a) or {}).get("M") or (by.get(a) or {}).get("Q") or [])
                if ser:
                    core[cc] = {"v": round(ser[-1][1], 2), "prev": round(ser[-2][1], 2) if len(ser) > 1 else None, "asof": ser[-1][0], "via": "OCDE"}
                    # 11 déc. 2026 : moyenne annuelle (années complètes seulement) pour le comparateur des 8 économies sur 1, 5 ou 10 ans
                    yrs, need = {}, 12 if (by.get(a) or {}).get("M") else 4
                    for t_, v_ in ser:
                        yrs.setdefault(int(t_[:4]), []).append(v_)
                    hist = [[y, round(sum(v_) / len(v_), 2)] for y, v_ in sorted(yrs.items()) if len(v_) >= need]
                    if hist:
                        core_hist[CC2CUR[cc]] = hist
            DIAG["oecd_core_" + exp] = ",".join(sorted(core)) or "vide"
            if core:
                break
        except Exception as e:
            DIAG["oecd_core_" + exp] = fr_err(e)[:80]
    for co in ("TOT_X_NRG_FOOD", "TOT_X_NRG_FOOD_NP", "TOTXNRGFOOD"):
        try:
            r = eurostat_minr(co)
            if not core.get("EZ") or core["EZ"]["asof"] < r["asof"]:
                core["EZ"] = {"v": r["v"], "prev": r["prev"], "asof": r["asof"], "via": "Eurostat"}
            break
        except Exception:
            pass
    for ser in ("CPIX", "CPI_TRIM"):
        try:
            r = valet(ser, "valet_%s.json" % ser)
            if r and (not core.get("CA") or core["CA"]["asof"] < r["asof"]):
                core["CA"] = {"v": r["v"], "prev": r["prev"], "asof": r["asof"], "via": "Banque du Canada (%s)" % ser}
                break
        except Exception as e:
            DIAG["core_ca_" + ser] = fr_err(e)[:60]
    try:
        obs, cols, tot = [], None, []
        for r in csv.reader(io.StringIO(http("snb_infl.csv", "https://data.snb.ch/api/cube/plkoprinfla/data/csv/en", tries=1, timeout=30)), delimiter=";"):
            if len(r) >= 3 and re.match(r"\d{4}-\d{2}", r[0]):
                cols = cols or set()
                cols.add(r[1].strip())
                if r[1].strip() in ("SNB1", "KI1", "K1"):
                    obs.append((r[0][:7] + "-01", num(r[2])))
                if r[1].strip() == "TLK" and num(r[2]) is not None:
                    tot.append((r[0][:7] + "-01", num(r[2])))
        DIAG["snb_infl_cols"] = ",".join(sorted(cols or []))[:120]
        rt = last2(tot)  # inflation globale suisse (BNS)
        if rt and (not data["national"].get("cpi_CH") or data["national"]["cpi_CH"].get("asof", "") < rt["asof"]):
            rt["src"], rt["via"] = "https://data.snb.ch/", "BNS"
            data["national"]["cpi_CH"] = rt
        r = last2(obs)
        if r and (not core.get("CH") or core["CH"]["asof"] < r["asof"]):
            core["CH"] = {"v": r["v"], "prev": r["prev"], "asof": r["asof"], "via": "BNS (inflation sous-jacente 1)"}
    except Exception as e:
        DIAG["core_ch"] = fr_err(e)[:60]
    D = data["derived"].get("us_core")
    if D:
        core["US"] = {"v": D["v"], "prev": D.get("prev"), "asof": D["asof"], "via": "BLS"}
    data["core"] = core
    data["core_hist"] = core_hist or PREVIOUS.get("core_hist") or {}
    got = sorted(core)
    note("core.cpi", "Inflation sous-jacente des 8 économies (OCDE, Eurostat, BLS) : %s" % ", ".join(got), "monthly", len(got) >= 4,
         max((v["asof"] for v in core.values()), default=None), err=None if len(got) >= 4 else "trop peu de pays", url="https://data-explorer.oecd.org/")
    # Japon : inflation globale (BRI)
    try:
        url = "https://stats.bis.org/api/v2/data/dataflow/BIS/WS_LONG_CPI/1.0/M.JP.771?startPeriod=%d-01&format=csv" % (NOW.year - 2)
        try:   # fichier complet de la BRI d'abord (27 déc. 2026), interface en secours
            obs = [(d + "-01", v) for d, v in bis_bulk("WS_LONG_CPI").get("M:JP:771", []) if d >= "%d-01" % (NOW.year - 2)]
        except Exception as e:
            DIAG["bis_bulk_cpi"] = fr_err(e)[:100]
            obs = []
        rows = [] if obs else list(csv.DictReader(io.StringIO(http("bis_cpi_jp.csv", url, tries=2, timeout=30))))
        obs = obs or sorted((r["TIME_PERIOD"][:7] + "-01", num(r.get("OBS_VALUE"))) for r in rows if r.get("TIME_PERIOD") and num(r.get("OBS_VALUE")) is not None)
        if not obs:
            raise ValueError("aucune valeur")
        res = last2(obs)
        res["via"], res["src"] = "BRI", "https://data.bis.org/topics/CPI"
        old = data["national"].get("cpi_JP")
        if not old or old.get("asof", "") < res["asof"]:
            data["national"]["cpi_JP"] = res
        note("bis.cpi.jp", "Inflation du Japon (BRI, environ 3 mois de retard)", "monthlylag2", True, res["asof"], url="https://data.bis.org/topics/CPI")
    except Exception as e:
        note("bis.cpi.jp", "Inflation du Japon (BRI, environ 3 mois de retard)", "monthlylag2", False, err=e, url="https://data.bis.org/topics/CPI")
    # Japon : IPC officiel (Statistics Bureau), fichier CSV public d'e-Stat, sans clé (8 déc. 2026). Indice 2020=100, ensemble du pays ;
    # le glissement sur un an est calculé ici (indice du mois / indice du même mois un an plus tôt). La source la plus récente l'emporte.
    try:
        raw = http_raw("estat_cpi_jp.csv", "https://www.e-stat.go.jp/stat-search/file-download?statInfId=000032103842&fileKind=1").decode("cp932", "replace")
        idx = {}
        for ln in raw.splitlines():
            p = ln.split(",")
            if len(p) > 2 and re.match(r"^\d{6}$", p[0].strip()) and num(p[1]) is not None:
                idx[p[0][:4] + "-" + p[0][4:6] + "-01"] = num(p[1])
        obs = sorted((d, round((v / idx[str(int(d[:4]) - 1) + d[4:]] - 1) * 100, 1)) for d, v in idx.items() if idx.get(str(int(d[:4]) - 1) + d[4:]))
        if not obs:
            raise ValueError("aucune valeur lue")
        res = last2(obs)
        res["via"], res["src"] = "Statistics Bureau of Japan (e-Stat), glissement calculé sur l'indice arrondi (écart possible de 0,1 point)", "https://www.e-stat.go.jp/en/statistics/00200573"
        old = data["national"].get("cpi_JP")
        if not old or old.get("asof", "") <= res["asof"]:
            data["national"]["cpi_JP"] = res
        note("estat.csv.jp", "Inflation du Japon : IPC officiel (Statistics Bureau, fichier e-Stat)", "monthly", True, res["asof"], url="https://www.e-stat.go.jp/en/statistics/00200573")
    except Exception as e:
        note("estat.csv.jp", "Inflation du Japon : IPC officiel (Statistics Bureau, fichier e-Stat)", "monthly", False, err=e, url="https://www.e-stat.go.jp/en/statistics/00200573")


def do_fomc_dates(data):
    """Dates officielles des réunions de la Fed (page du calendrier du FOMC)."""
    url = "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm"
    try:
        txt = http("fomc_cal.html", url, tries=2, timeout=30)
        MON = {m: i + 1 for i, m in enumerate(["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"])}
        out = []
        for yb in re.finditer(r"(20\d\d) FOMC Meetings(.*?)(?=20\d\d FOMC Meetings|$)", txt, re.S):
            y = int(yb.group(1))
            for m in re.finditer(r'fomc-meeting__month[^>]*>\s*<strong>([A-Za-z/]+)</strong>.*?fomc-meeting__date[^>]*>([^<]+)<', yb.group(2), re.S):
                mon, days = m.group(1).split("/")[-1], re.sub(r"[^\d\-–]", "", m.group(2))
                last_day = re.split(r"[-–]", days)[-1]
                if mon in MON and last_day.isdigit():
                    mo = MON[mon] if "/" not in m.group(1) or int(last_day) < 15 else MON[mon]
                    out.append("%d-%02d-%02d" % (y, mo, int(last_day)))
        out = sorted(set(d for d in out if d >= (NOW - timedelta(days=60)).strftime("%Y-%m-%d")))
        if len(out) < 4:
            DIAG["fomc_extrait"] = re.sub(r"\s+", " ", txt[txt.find("FOMC Meetings"):txt.find("FOMC Meetings") + 400]) if "FOMC Meetings" in txt else txt[:200]
            raise ValueError("dates introuvables")
        data["fomc"] = out
        note("fed.fomc", "Calendrier officiel des réunions de la Fed", "monthly", True, TODAY, url=url)
    except Exception as e:
        note("fed.fomc", "Calendrier officiel des réunions de la Fed", "monthly", False, err=e, url=url)


def strip_html(t):
    t = re.sub(r"(?is)<(script|style).*?</\1>", " ", t)
    t = re.sub(r"<[^>]+>", " ", t)
    t = t.replace("&nbsp;", " ").replace("&#160;", " ").replace("&amp;", "&")
    return re.sub(r"\s+", " ", t)


def do_wgc_figures(data):
    """Chiffres clés de la dernière édition du rapport trimestriel du World Gold Council, lus dans son résumé public."""
    w = data.get("wgc")
    if not w:
        return
    try:
        txt = strip_html(http("wgc_ed.html", w["url"], tries=2, timeout=30))
        pats = {"tot": r"[Tt]otal gold demand[^.]{0,160}?([\d,]+(?:\.\d+)?)\s?t\b", "cb": r"[Cc]entral bank[^.]{0,200}?([\d,]+(?:\.\d+)?)\s?t\b",
                "etf": r"ETF[^.]{0,200}?([\-−+]?[\d,]+(?:\.\d+)?)\s?t\b", "jew": r"[Jj]ewel(?:le)?ry[^.]{0,200}?([\d,]+(?:\.\d+)?)\s?t\b",
                "bar": r"[Bb]ar and coin[^.]{0,200}?([\d,]+(?:\.\d+)?)\s?t\b", "tech": r"[Tt]echnology[^.]{0,200}?([\d,]+(?:\.\d+)?)\s?t\b"}
        fig = {}
        for k, pt in pats.items():
            m = re.search(pt, txt)
            if m:
                v = num(m.group(1).replace(",", "").replace("−", "-"))
                ctx = txt[max(0, m.start() - 20): m.end() + 10]
                if k == "etf" and re.search(r"outflow|fell|declin|sold|redemption", ctx, re.I):
                    v = -abs(v)
                fig[k] = {"v": v, "txt": ctx[:200]}
        if not fig:
            DIAG["wgc_extrait"] = txt[:300]
            raise ValueError("aucun chiffre lu dans le résumé")
        w["fig"] = fig
        note("wgc.fig", "Demande d'or : chiffres clés du dernier rapport WGC (%s), lus automatiquement" % w["latest"], "quarterly", True, TODAY, url=w["url"])
    except Exception as e:
        note("wgc.fig", "Demande d'or : chiffres clés du dernier rapport WGC", "quarterly", False, err=e, url=w["url"])


def do_ecb_proj_table(data):
    """Tableau des projections de la BCE, lu sur la page officielle de la dernière publication."""
    P = (data.get("projections") or {}).get("ecb")
    if not P or not P.get("url"):
        return
    try:
        tp = Tables()
        tp.feed(http("ecb_proj_page.html", P["url"], tries=2, timeout=40))
        want_ = {"gdp": r"^real gdp", "hicp": r"^hicp(\s|$)(?!.*excl)", "core": r"hicp excl.*(energy|food)", "unemp": r"unemployment"}
        best, found, main = None, {}, None
        for head, rows in tp.tables:
            years = None
            for r in rows[:4]:
                ys = [c.strip() for c in r if re.fullmatch(r"20\d\d", c.strip())]
                if len(ys) >= 3:
                    years = ys
                    break
            if not years:
                continue
            n = 1
            while n < len(years) and int(years[n]) == int(years[n - 1]) + 1:
                n += 1  # premières années croissantes = niveaux ; la suite = révisions
            if main is None:
                main = years[:n]
            for r in rows:
                lab = re.sub(r"\s*\d\)$", "", (r[0] if r else "").strip().lower())
                vals = [num(c.replace("−", "-").replace(",", ".")) for c in r[1:]]
                vals = [v for v in vals if v is not None]
                for k, rx in want_.items():
                    if k not in found and re.search(rx, lab) and len(vals) >= n and years[:n] == main:
                        found[k] = vals[:n]
        if main and len(found) >= 2:
            best = {"years": main, "rows": found}
        if not best:
            DIAG["ecb_proj_tables"] = [(h[:40], (rows[0] if rows else [])[:5]) for h, rows in tp.tables[:6]]
            raise ValueError("tableau des projections introuvable")
        P["tbl"] = best
        note("proj.ecb.tbl", "Projections de la BCE (%s), tableau lu automatiquement" % P.get("latest"), "quarterly", True, (P.get("latest") or TODAY[:7]) + "-01", url=P["url"])
    except Exception as e:
        note("proj.ecb.tbl", "Projections de la BCE, tableau lu automatiquement", "quarterly", False, err=e, url=P["url"])


BANKS = ["BlackRock", "Goldman Sachs", "JPMorgan", "J.P. Morgan", "Morgan Stanley", "Citi", "UBS", "Bank of America", "BofA", "HSBC", "Deutsche Bank", "Commerzbank", "ING", "Wells Fargo", "Macquarie", "BNP Paribas", "Société Générale", "Barclays"]


def do_consensus_news(data):
    """Prévisions publiées par les banques, relevées automatiquement dans les titres de presse (Google Actualités, RSS public)."""
    out, seen, nfeed = [], set(), 0
    for asset, q in (("gold", "bank raises OR cuts gold price forecast"), ("gold", "gold price forecast Goldman OR JPMorgan OR UBS OR Citi"),
                     ("eurusd", "EUR/USD forecast bank Goldman OR ING OR Citi OR UBS"), ("fed", "Fed rate cut forecast Goldman OR JPMorgan OR Morgan Stanley"),
                     ("dxy", "dollar index DXY forecast Goldman OR JPMorgan OR Morgan Stanley OR UBS OR Citi"),
                     ("ecb", "ECB rate forecast Goldman OR JPMorgan OR Morgan Stanley OR BofA OR Barclays"),
                     ("brii", "BlackRock Investment Institute outlook"), ("gold", "BlackRock gold outlook"),
                     ("usdjpy", "USD/JPY forecast Goldman OR JPMorgan OR Morgan Stanley OR MUFG OR Nomura"), ("gold", "gold price forecast 2027 Morgan Stanley OR HSBC OR Bank of America OR Citi")):
        url = "https://news.google.com/rss/search?" + urllib.parse.urlencode({"q": q + " when:60d", "hl": "en-US", "gl": "US", "ceid": "US:en"})
        try:
            root = ET.fromstring(http("gnews_%d.xml" % nfeed, url, tries=2, timeout=25).encode("utf-8"))
            nfeed += 1
        except Exception as e:
            DIAG["gnews_" + asset] = fr_err(e)[:80]
            continue
        for it in root.iter("item"):
            t = (it.findtext("title") or "").strip()
            link, pub = it.findtext("link") or "", it.findtext("pubDate") or ""
            bank = next((b for b in BANKS if re.search(r"\b" + re.escape(b) + r"\b", t)), None)
            if not bank:
                continue
            val = None
            if asset == "gold" and re.search(r"gold", t, re.I):
                # garder le chiffre présenté comme une prévision, pas un niveau de prix du jour (« recule vers 4 000 $ », « support »…)
                for m in re.finditer(r"\$\s?(\d{1,2},?\d{3})(?!\d)", t):
                    before = t[max(0, m.start() - 30):m.start()].lower()
                    if re.search(r"toward|falls?|retest|tests?|support|near|hits?|below|above|drops?|slips?|tumbles?|surges? past|breaks?|tops?|record|dimon|could easily", before):
                        continue
                    if re.search(r"^\W{0,3}(?:-\s?\$?\d[\d,]*\s)?(?:support|resistance|level|floor)", t[m.end():m.end() + 25], re.I):
                        continue  # 11 déc. 2026 : « UBS's $4,000 Support Call » n'est pas une prévision
                    if not re.search(r"sees?|forecast|target|predicts?|projects?|raises?|lifts?|cuts?|keeps?|expects?|\bto\b|\bat\b|by", before + " " + t[m.end():m.end() + 25].lower()):
                        continue
                    v = num(m.group(1).replace(",", ""))
                    if v and 1500 < v < 15000:
                        val = v
                        break
            elif asset == "eurusd" and re.search(r"EUR/?USD|euro", t, re.I):
                m = re.search(r"\b(1\.\d{2,4})\b", t)
                if m:
                    val = num(m.group(1))
            elif asset == "fed":
                m = re.search(r"\b(one|two|three|four|no|\d)\s+(?:more\s+)?(?:rate\s+)?(cuts?|hikes?)\b", t, re.I)
                if m:
                    val = m.group(0)
            elif asset == "dxy" and re.search(r"DXY|dollar index", t, re.I):
                m = re.search(r"\b(9\d|1[01]\d)(?:\.\d{1,2})?\b", t)
                if m:
                    val = num(m.group(0))
            elif asset == "ecb" and re.search(r"ECB", t):
                m = re.search(r"\b([0-4](?:\.\d{1,2})?)\s?%", t)
                val = num(m.group(1)) if m else (re.search(r"\b(one|two|three|no|\d)\s+(?:more\s+)?(?:rate\s+)?(cuts?|hikes?)\b", t, re.I) or [None])[0]
            elif asset == "usdjpy" and re.search(r"USD/?JPY|\byen\b", t, re.I):
                m = re.search(r"\b(1[0-9]\d(?:\.\d{1,2})?)\b", t)
                if m and re.search(r"forecast|target|sees?|expects?|predicts?|by (?:end|year|mid)", t, re.I):
                    val = num(m.group(1))
            elif asset == "brii" and re.search(r"BlackRock", t):
                val = "vue"  # pas de chiffre : direction et date (titre de l'article)
            if val is None:
                continue
            tl = t.lower()
            rev = "hausse" if re.search(r"\b(raises?|lifts?|ups|boosts?|hikes? (?:its|their) (?:gold )?(?:price )?(?:forecast|target))\b", tl) else \
                "baisse" if re.search(r"\b(cuts?|trims?|lowers?|slashes?|reduces?|downgrades?)\b", tl) and re.search(r"forecast|target|outlook|view", tl) else \
                "maintien" if re.search(r"\b(keeps?|maintains?|holds?|reiterates?|sticks? (?:to|with))\b", tl) and re.search(r"forecast|target|outlook|view", tl) else None
            try:
                d = datetime.strptime(pub[:25], "%a, %d %b %Y %H:%M:%S").strftime("%Y-%m-%d")
            except Exception:
                d = TODAY
            bank = {"J.P. Morgan": "JPMorgan", "JP Morgan": "JPMorgan", "Goldman Sachs": "Goldman", "BofA": "Bank of America"}.get(bank, bank)   # 11 déc. 2026 : un seul nom par banque
            key = (bank, asset, str(val))
            if key in seen:
                continue
            seen.add(key)
            out.append({"bank": key[0], "asset": asset, "v": val, "t": t[:160], "l": link, "d": d, "rev": rev})
    out.sort(key=lambda x: x["d"], reverse=True)
    # adresses réelles des articles (lecteur intégré du site), avec mémoire d'un passage à l'autre
    GN_CACHE.update({k: v for k, v in ((PREVIOUS.get("gn_urls") or {}).items()) if v})
    end_ = time.time() + 60
    for x in out[:70]:
        u = gnews_resolve(x["l"], end_)
        if u:
            x["u"] = u
    data["gn_urls"] = {k: v for k, v in list(GN_CACHE.items())[-400:] if v}
    if out:
        data["consensus_auto"] = out[:70]
    elif (PREVIOUS.get("consensus_auto")):
        data["consensus_auto"] = PREVIOUS["consensus_auto"]
    note("news.consensus", "Prévisions des banques relevées dans la presse (%d)" % len(out), "daily", bool(out), TODAY if out else None,
         err=None if out else "aucun titre exploitable", url="https://news.google.com/")


KEI_AREAS = {"USA": "USD", "EA20": "EUR", "GBR": "GBP", "JPN": "JPY", "CHE": "CHF", "AUS": "AUD", "CAN": "CAD", "NZL": "NZD"}


KEI_KEEP = {"B1GQ_Q", "H_EARN", "TOVM", "CCICP", "UNEMP"}  # PIB, salaires, ventes au détail, confiance, chômage (indAuto0 du site)


def do_kei(data):
    """Indicateurs économiques clés de l'OCDE (KEI) : PIB, chômage, ventes au détail, confiance… des 8 économies, sans clé."""
    url = ("https://sdmx.oecd.org/public/rest/data/OECD.SDD.STES,DSD_KEI@DF_KEI,4.0/%s?startPeriod=%d-01&dimensionAtObservation=AllDimensions&format=csvfilewithlabels"
           % ("+".join(KEI_AREAS) + "........", NOW.year - 1))
    try:
        txt = http("oecd_kei.csv", url, tries=2, timeout=90)
        rows = list(csv.DictReader(io.StringIO(txt)))
        if not rows:
            raise ValueError("réponse vide")
        cols = list(rows[0].keys())
        DIAG["kei_cols"] = ",".join(cols)[:300]
        dims = [c for c in cols if c not in ("TIME_PERIOD", "OBS_VALUE", "OBS_STATUS", "UNIT_MULT", "DECIMALS", "STRUCTURE", "STRUCTURE_ID", "STRUCTURE_NAME", "ACTION") and not c.startswith(("Time", "Observation", "Unit multiplier", "Decimals", "Structure", "Action"))]
        out, labs = {}, set()
        for r in rows:
            area = r.get("REF_AREA")
            cur = KEI_AREAS.get(area)
            v = num(r.get("OBS_VALUE"))
            if not cur or v is None:
                continue
            key = "|".join(r.get(d, "") for d in ("MEASURE", "UNIT_MEASURE", "ADJUSTMENT", "TRANSFORMATION", "FREQ", "ACTIVITY"))
            lab = r.get("Measure") or r.get("MEASURE")
            labs.add((r.get("MEASURE"), lab, r.get("TRANSFORMATION"), r.get("Transformation"), r.get("FREQ")))
            if r.get("MEASURE") not in KEI_KEEP:
                continue  # allègement (29 nov. 2026) : seules les mesures lues par le site sont publiées (263 Ko → ~35 Ko)
            e = out.setdefault(cur, {}).setdefault(key, {"m": r.get("MEASURE"), "lab": lab, "unit": r.get("Unit of measure") or r.get("UNIT_MEASURE"),
                                                        "tr": r.get("TRANSFORMATION"), "trl": r.get("Transformation"), "f": r.get("FREQ"), "act": r.get("ACTIVITY"), "adj": r.get("ADJUSTMENT"), "obs": []})
            e["obs"].append([r.get("TIME_PERIOD"), v])
        for cur in out:
            for k in out[cur]:
                out[cur][k]["obs"] = sorted(out[cur][k]["obs"])[-3:]
        DIAG["kei_mesures"] = sorted(set("%s:%s:%s:%s" % (a, (b or "")[:30], c, e) for a, b, c, d, e in labs))[:80]
        data["kei"] = out
        note("oecd.kei", "Indicateurs clés des 8 économies (OCDE)", "monthly", True, max((period_date(o["obs"][-1][0]) for c in out.values() for o in c.values()), default=TODAY), url="https://data-explorer.oecd.org/")
    except Exception as e:
        note("oecd.kei", "Indicateurs clés des 8 économies (OCDE)", "monthly", False, err=e, url="https://data-explorer.oecd.org/")


def do_ffmem(data):
    """Mémoire du dernier chiffre publié de chaque indicateur du calendrier (champ « précédent » de Forex Factory), conservée d'une semaine à l'autre."""
    mem = dict((PREVIOUS.get("ffmem") or {}))
    n = 0
    for e in ((data.get("calendar") or {}).get("events") or []) + (data.pop("calendar_extra", None) or []):
        if not e.get("p") or e.get("c") not in ("USD", "EUR", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD"):
            continue
        k = e["c"] + "|" + e["t"]
        old = mem.get(k)
        if not old or old.get("d", "") <= e["d"][:10]:
            mem[k] = {"p": e["p"], "d": e["d"][:10], "f": e.get("f") or ""}
            n += 1
        if e.get("a") and mem[k].get("d") == e["d"][:10]:
            mem[k]["a"] = e["a"]  # seulement pour le même événement (avant : le chiffre d'une autre date était recopié)
    data["ffmem"] = mem
    note("ff.mem", "Derniers chiffres publiés, mémorisés depuis le calendrier (%d indicateurs)" % len(mem), "weekly", bool(mem), TODAY if mem else None, url="https://www.forexfactory.com/calendar")


CB_NEWS = [("AUD", "RBA", r"\bRBA\b|Reserve Bank of Australia", "RBA cash rate decision"), ("NZD", "RBNZ", r"\bRBNZ\b|Reserve Bank of New Zealand", "RBNZ official cash rate decision"),
           ("JPY", "BoJ", r"\bBOJ\b|\bBoJ\b|Bank of Japan", "Bank of Japan interest rate decision"), ("CHF", "BNS", r"\bSNB\b|Swiss National Bank", "Swiss National Bank interest rate decision"),
           ("GBP", "BoE", r"\bBoE\b|Bank of England", "Bank of England interest rate decision"), ("CAD", "BoC", r"Bank of Canada|\bBoC\b", "Bank of Canada interest rate decision"),
           ("EUR", "BCE", r"\bECB\b|European Central Bank", "ECB interest rate decision deposit rate")]  # 19 déc. 2026 : la BCE manquait (hausse à 2,75 % du 17 déc. non vue)


def do_cb_news(data):
    """Décisions de taux annoncées dans la presse le jour même (la BRI ne les publie qu'avec une semaine de retard)."""
    out = {}
    for cur, cb, rx, q in CB_NEWS:
        url = "https://news.google.com/rss/search?" + urllib.parse.urlencode({"q": q + " when:10d", "hl": "en-US", "gl": "US", "ceid": "US:en"})
        try:
            root = ET.fromstring(http("gn_cb_%s.xml" % cur, url, tries=1, timeout=20).encode("utf-8"))
        except Exception as e:
            DIAG["cbnews_" + cur] = fr_err(e)[:60]
            continue
        for it in root.iter("item"):
            t = it.findtext("title") or ""
            if not re.search(rx, t):
                continue
            m = re.search(r"\b(raises?|hikes?|lifts?|increases?|cuts?|lowers?|reduces?|holds?|keeps?|leaves?|maintains?|stays?|unchanged)\b.{0,70}?(-?\d{1,2}(?:\.\d{1,2})?)\s?(?:%|per ?cent)", t, re.I)
            if not m or re.search(r"\b(expect|expected|seen|likely|could|may|might|forecast|poll|preview|bets?|odds|will|set to|ahead|eyes|weighs|to (?:hold|raise|hike|cut|keep|pause)|signal|pause|economists|analysts?|says?|should)\b", t, re.I):
                continue  # on ne garde que les décisions annoncées, pas les prévisions
            # 19 déc. 2026 : le chiffre doit être le taux, pas l'inflation (« … pause rate hikes as inflation cools to 2.4% » lu à tort)
            if re.search(r"\b(inflation|CPI|prices?|GDP|growth|unemployment|jobless|wages?|yields?)\b", t[m.start(1):m.end(2)], re.I):
                continue
            try:
                d = datetime.strptime((it.findtext("pubDate") or "")[:25], "%a, %d %b %Y %H:%M:%S").strftime("%Y-%m-%d")
            except Exception:
                continue
            v = num(m.group(2))
            verb = m.group(1).lower()
            act = "hausse" if re.match(r"rais|hike|lift|increas", verb) else "baisse" if re.match(r"cut|lower|reduc", verb) else "maintien"
            if v is not None and 0 <= v <= 15 and (cur not in out or out[cur]["d"] < d):
                out[cur] = {"v": v, "d": d, "act": act, "t": t[:160], "l": it.findtext("link") or "", "cb": cb}
    data["cb_news"] = out
    note("news.cbdecision", "Décisions de taux annoncées dans la presse (complément de la BRI) : %d" % len(out), "daily", True, TODAY, url="https://news.google.com/")


def retail_public(data):
    """Sentiment des particuliers sans identifiants : page publique « Community Outlook » de Myfxbook."""
    url = "https://www.myfxbook.com/community/outlook"
    txt = http("mfb_public.html", url, tries=2, timeout=30)
    out = {}
    for m in re.finditer(r"community/outlook/([A-Z]{6})\b", txt):
        sym = m.group(1)
        if sym in out:
            continue
        seg = strip_html(txt[m.end(): m.end() + 4000])
        sh = re.search(r"Short\D{0,40}?(\d{1,3}(?:\.\d+)?)\s?%", seg)
        lo = re.search(r"Long\D{0,40}?(\d{1,3}(?:\.\d+)?)\s?%", seg)
        if not (sh and lo):
            pc = re.findall(r"(\d{1,3}(?:\.\d+)?)\s?%", seg)[:2]
            if len(pc) == 2 and abs(float(pc[0]) + float(pc[1]) - 100) < 1.5:
                DIAG.setdefault("mfb_ordre", seg[:160])
            continue
        s_, l_ = float(sh.group(1)), float(lo.group(1))
        if abs(s_ + l_ - 100) < 1.5:
            out[sym] = {"long": round(l_, 1), "short": round(s_, 1)}
    if not out:
        DIAG["mfb_extrait"] = strip_html(txt)[:300]
        raise ValueError("pourcentages introuvables sur la page publique")
    return out


def do_cot(data):
    url = "https://publicreporting.cftc.gov/resource/6dca-aqww.json"
    try:
        since = (NOW - timedelta(days=3 * 365 + 10)).strftime("%Y-%m-%dT00:00:00")
        where = "cftc_contract_market_code in(%s) AND report_date_as_yyyy_mm_dd >= '%s'" % (",".join("'%s'" % c for c in COT_CODES), since)
        q = urllib.parse.urlencode({"$where": where, "$order": "report_date_as_yyyy_mm_dd DESC", "$limit": "5000",
                                    "$select": "cftc_contract_market_code,report_date_as_yyyy_mm_dd,noncomm_positions_long_all,noncomm_positions_short_all,comm_positions_long_all,comm_positions_short_all,nonrept_positions_long_all,nonrept_positions_short_all,open_interest_all"})
        rows = json.loads(http("cot.json", url + "?" + q))
        if isinstance(rows, dict):
            raise ValueError(rows.get("message", "réponse inattendue"))
        by = {}
        for r in rows:
            k = COT_CODES.get(str(r.get("cftc_contract_market_code", "")).strip())
            if k:
                by.setdefault(k, []).append(r)
        newest = None
        I = lambda r, f: int(float(r.get(f) or 0))
        for k, lst in by.items():
            lst.sort(key=lambda r: r.get("report_date_as_yyyy_mm_dd", ""), reverse=True)
            net = lambda r: I(r, "noncomm_positions_long_all") - I(r, "noncomm_positions_short_all")
            cnet = lambda r: I(r, "comm_positions_long_all") - I(r, "comm_positions_short_all")
            nets = [net(r) for r in lst]
            cur = lst[0]
            COT_HIST_LEGACY[k] = [[r["report_date_as_yyyy_mm_dd"][:10]] + [I(r, f) for f in ("noncomm_positions_long_all", "noncomm_positions_short_all", "comm_positions_long_all", "comm_positions_short_all", "nonrept_positions_long_all", "nonrept_positions_short_all", "open_interest_all")] for r in lst][::-1]
            lo, hi = min(nets), max(nets)
            data["cot"][k] = {"date": cur["report_date_as_yyyy_mm_dd"][:10], "long": I(cur, "noncomm_positions_long_all"),
                              "short": I(cur, "noncomm_positions_short_all"), "net": nets[0], "prev_net": nets[1] if len(nets) > 1 else None,
                              "oi": I(cur, "open_interest_all"), "comm_net": cnet(cur), "comm_prev": cnet(lst[1]) if len(lst) > 1 else None,
                              "hist": nets[:12][::-1], "idx3y": round((nets[0] - lo) / (hi - lo) * 100) if hi > lo else None, "weeks": len(nets),
                              # 6 nov. 2026 : centile 3 ans, indice d'il y a 1 semaine, 3 catégories (spéculateurs, couverture, petits porteurs)
                              "pctl": round(sum(1 for x in nets if x < nets[0]) / len(nets) * 100),
                              "idx_prev": round((nets[1] - lo) / (hi - lo) * 100) if hi > lo and len(nets) > 1 else None,
                              "h52": [[r["report_date_as_yyyy_mm_dd"][:10], I(r, "noncomm_positions_long_all"), I(r, "noncomm_positions_short_all")] for r in lst[:52]][::-1],
                              "g": {kk: {"long": I(cur, f + "_positions_long_all"), "short": I(cur, f + "_positions_short_all"),
                                         "dl": I(cur, f + "_positions_long_all") - I(lst[1], f + "_positions_long_all") if len(lst) > 1 else None,
                                         "ds": I(cur, f + "_positions_short_all") - I(lst[1], f + "_positions_short_all") if len(lst) > 1 else None,
                                         "p4": round(I(lst[4], f + "_positions_long_all") / max(1, I(lst[4], f + "_positions_long_all") + I(lst[4], f + "_positions_short_all")) * 100, 1) if len(lst) > 4 else None}
                                    for kk, f in (("spec", "noncomm"), ("comm", "comm"), ("small", "nonrept"))},
                              "streak": (next((i for i in range(1, len(nets)) if (nets[i - 1] - nets[i]) * (nets[0] - nets[1]) <= 0), len(nets)) - 1) * (1 if nets[0] >= nets[1] else -1) if len(nets) > 1 else 0}
            if not newest or data["cot"][k]["date"] > newest:
                newest = data["cot"][k]["date"]
        if not data["cot"]:
            raise ValueError("aucune ligne COT")
        note("cftc.cot", "COT CFTC (positions des fonds)", "weekly", True, newest, url="https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm")
    except Exception as e:
        note("cftc.cot", "COT CFTC (positions des fonds)", "weekly", False, err=e, url="https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm")


# ---------------------------------------------------------------- Fear & Greed (CNN)
def do_fng(data):
    try:
        txt = http("fng.json", "https://production.dataviz.cnn.io/index/fearandgreed/graphdata", tries=2, headers={
            "Origin": "https://edition.cnn.com", "Referer": "https://edition.cnn.com/", "Accept": "application/json"})
        j = json.loads(txt)
        fg = j["fear_and_greed"]
        asof = parse_date(str(fg.get("timestamp", ""))) or TODAY
        hist = [[datetime.fromtimestamp(p["x"] / 1000, timezone.utc).strftime("%Y-%m-%d"), round(float(p["y"]), 1)]
                for p in (j.get("fear_and_greed_historical", {}).get("data") or [])[-60:]]
        data["fng"] = {"score": round(float(fg["score"]), 1), "rating": fg.get("rating"), "prev_close": fg.get("previous_close"),
                       "week": fg.get("previous_1_week"), "month": fg.get("previous_1_month"), "year": fg.get("previous_1_year"), "asof": asof, "hist": hist}
        note("cnn.fng", "Fear & Greed (CNN)", "daily", True, asof, url="https://edition.cnn.com/markets/fear-and-greed")
    except Exception as e:
        note("cnn.fng", "Fear & Greed (CNN)", "daily", False, err=e, url="https://edition.cnn.com/markets/fear-and-greed")


# ---------------------------------------------------------------- Communiqués officiels (RSS)
FEEDS = [
    ("Fed", "USD", ["https://www.federalreserve.gov/feeds/press_all.xml", "https://www.federalreserve.gov/feeds/press_monetary.xml", "https://www.federalreserve.gov/feeds/speeches.xml"]),
    ("BCE", "EUR", ["https://www.ecb.europa.eu/rss/press.html"]),
    ("BoE", "GBP", ["https://www.bankofengland.co.uk/rss/news", "https://www.bankofengland.co.uk/rss/publications"]),
    ("BoJ", "JPY", ["https://www.boj.or.jp/en/rss/whatsnew.xml"]),
    ("BNS", "CHF", ["https://www.snb.ch/public/en/rss/pressrel", "https://www.snb.ch/en/rss/pressrel"]),
    ("RBA", "AUD", ["https://www.rba.gov.au/rss/rss-cb-media-releases.xml"]),
    ("BoC", "CAD", ["https://www.bankofcanada.ca/content_type/press-releases/feed/", "https://news.google.com/rss/search?q=site:bankofcanada.ca+when:30d&hl=en-US&gl=US&ceid=US:en"]),
    ("RBNZ", "NZD", ["https://www.rbnz.govt.nz/feeds/news", "https://www.rbnz.govt.nz/hub/news/rss",
                     "https://news.google.com/rss/search?q=site:rbnz.govt.nz+when:90d&hl=en-NZ&gl=NZ&ceid=NZ:en"]),   # 11 déc. 2026 : rbnz.govt.nz refuse GitHub (403) ; titres via Google Actualités
]
ATOM = "{http://www.w3.org/2005/Atom}"


def parse_feed(txt):
    txt = txt.lstrip()
    if not txt.startswith("<"):
        raise ValueError("pas du XML")
    # Bing met l'adresse de la recherche (avec des caractères non échappés) dans un attribut xmlns:News : on le retire (2 déc. 2026)
    txt = re.sub(r'\sxmlns:News="[^"]*"', "", txt, count=1)
    if "News:" in txt and "xmlns:News" not in txt:
        txt = txt.replace("<rss ", '<rss xmlns:News="urn:bing-news" ', 1)
    try:
        root = ET.fromstring(txt.encode("utf-8"))
    except ET.ParseError:
        # variante reçue par les serveurs de GitHub : en-tête <rss> et « & » non échappés ; on assainit puis on relit
        # 18 déc. 2026 : on garde les espaces de noms du flux (content:, dc:, media:…) ; les retirer donnait « unbound prefix » (Liberty Street)
        hd = re.search(r"<rss\b[^>]*>", txt)
        decl = dict(re.findall(r'\sxmlns:([A-Za-z_][\w.-]*)="([^"<>&]*)"', hd.group(0))) if hd else {}
        for pfx in set(re.findall(r"</?([A-Za-z_][\w.-]*):[A-Za-z_]", txt)) | set(re.findall(r'\s([A-Za-z_][\w.-]*):[A-Za-z_][\w.-]*=', txt)):
            if pfx not in decl and pfx not in ("xml", "xmlns"):
                decl[pfx] = "urn:" + pfx.lower()
        decl.setdefault("News", "urn:bing-news")
        txt = re.sub(r"<rss\b[^>]*>", lambda m_: '<rss version="2.0"' + "".join(' xmlns:%s="%s"' % kv for kv in sorted(decl.items())) + ">", txt, count=1)
        txt = re.sub(r"&(?!(?:[a-zA-Z][a-zA-Z0-9]*|#\d+|#x[0-9a-fA-F]+);)", "&amp;", txt)
        txt = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", txt)  # caractères de contrôle interdits en XML
        try:
            root = ET.fromstring(txt.encode("utf-8"))
        except ET.ParseError:
            # 18 déc. 2026 : flux coupé en route (Liberty Street, 3 Mo, reçu à moitié par GitHub) : on garde les articles complets
            cut = max(txt.rfind("</item>"), txt.rfind("</entry>"))
            if cut < 0:
                raise
            cut += 7 if txt.startswith("</item>", cut) else 8
            tail = "</channel></rss>" if "<channel" in txt[:cut] else ("</feed>" if "<feed" in txt[:cut] else "</rss>")
            root = ET.fromstring((txt[:cut] + tail).encode("utf-8"))
    out = []
    for it in list(root.iter("item")) + list(root.iter(ATOM + "entry")) + list(root.iter("{http://purl.org/rss/1.0/}item")):
        def g(*tags):
            for tag in tags:
                for full in (tag, ATOM + tag, "{http://purl.org/dc/elements/1.1/}" + tag, "{http://purl.org/rss/1.0/}" + tag):
                    e = it.find(full)
                    if e is not None:
                        return e
            return None
        t, l, dt = g("title"), g("link"), g("pubDate", "updated", "published", "date")
        de = g("description", "summary", "content")
        summ = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", _html.unescape((de.text or "") if de is not None else ""))).strip()[:400]
        if t is None or not (t.text or "").strip():
            continue
        link = (l.text or "").strip() if (l is not None and (l.text or "").strip()) else (l.get("href") if l is not None else "")
        raw = (dt.text or "").strip() if dt is not None else ""
        title = re.sub(r"\s+", " ", t.text).strip()[:200]
        item = {"t": title, "l": link or "", "d": parse_date(raw), "ts": parse_ts(raw)}
        if summ and summ != title and not summ.startswith("FinancialJuice"):
            item["x"] = summ  # résumé publié dans le flux (affiché par le lecteur intégré du site)
        try:
            im = feed_img(it, de)
            if im:
                item["img"] = im  # photo publiée par le média dans son propre flux (13 déc. 2026)
        except Exception:
            pass
        out.append(item)
    return out


def il_news(tag):
    """investingLive (21 déc. 2026) : son flux RSS n'est refait qu'une fois par heure et la rubrique « news » en oublie ; la liste
    officielle latest.xml (déclarée dans son robots.txt) est à jour. Résumé et photo : ceux du flux complet quand il les a déjà."""
    root = ET.fromstring(http(tag + "_liste.xml", "https://investinglive.com/latest.xml", tries=2, timeout=25).encode("utf-8"))
    S_, N_ = "{http://www.sitemaps.org/schemas/sitemap/0.9}", "{http://www.google.com/schemas/sitemap-news/0.9}"
    out, seen = [], {}
    for u in root.iter(S_ + "url"):
        l, t, d = u.findtext(S_ + "loc"), u.findtext(".//" + N_ + "title"), u.findtext(".//" + N_ + "publication_date")
        if l and t and d:
            it = {"t": re.sub(r"\s+", " ", t).strip()[:200], "l": l.strip(), "d": parse_date(d), "ts": parse_ts(d)}
            seen[it["l"].rstrip("/")] = it
            out.append(it)
    try:
        for g in parse_feed(http(tag + "_flux.xml", "https://investinglive.com/feed/", tries=1, timeout=25)):
            o = seen.get((g.get("l") or "").rstrip("/"))
            if o:
                o.update({k: g[k] for k in ("x", "img") if g.get(k)})
            else:
                out.append(g)
    except Exception as e:
        DIAG["il_flux"] = fr_err(e)[:100]
    out = [g for g in out if not re.search(r"investinglive\.com/(?:education|es)/", g["l"])]  # « education » : surtout des publicités
    return sorted(out, key=lambda g: g.get("ts") or "", reverse=True)


# Photo d'un article (13 déc. 2026) : uniquement celle que le média met lui-même dans son flux RSS
# (media:content, media:thumbnail, enclosure image, News:Image de Bing, ou première image du résumé).
# Jamais d'image inventée ni cherchée ailleurs : sans photo dans le flux, le site affiche une vignette sans photo.
MRSS = "{http://search.yahoo.com/mrss/}"
RX_IMG_EXT = re.compile(r"\.(jpe?g|png|webp)(\?|$)", re.I)
RX_IMG_BAD = re.compile(r"pixel|feedburner|/emoji/|gravatar|1x1|spacer|blank\.|logo|icon|bio_ph|author|avatar|headshot", re.I)
RX_IMG_HUGE = re.compile(r"(?<!\d)([2-9]\d{3}|\d{5})x\d{3,5}(?!\d)")  # image d'origine de plusieurs milliers de pixels : trop lourde pour un téléphone


def feed_img(it, de):
    cands = []
    for e in it.iter():
        tag = e.tag if isinstance(e.tag, str) else ""
        if tag in (MRSS + "content", MRSS + "thumbnail"):
            u, ty, md = e.get("url") or "", e.get("type") or "", e.get("medium") or ""
            if u and (ty.startswith("image") or md == "image" or tag.endswith("thumbnail") or RX_IMG_EXT.search(u)):
                try:
                    w = int(e.get("width") or 0)
                except ValueError:
                    w = 0
                cands.append((w, u))
        elif tag == "enclosure" and (e.get("type") or "").startswith("image") and e.get("url"):
            cands.append((0, e.get("url")))
        elif tag.endswith("}Image") and (e.text or "").strip():
            cands.append((0, e.text.strip()))
    if not cands:
        html = " ".join(x.text or "" for x in it.iter() if isinstance(x.tag, str) and (x.tag.endswith("}encoded") or x is de))
        for m in re.finditer(r"<img[^>]+?src=[\"']([^\"']+)[\"'][^>]*>", html):
            w = re.search(r"width=[\"']?(\d+)", m.group(0))
            if w and int(w.group(1)) < 120:
                continue
            cands.append((int(w.group(1)) if w else 0, _html.unescape(m.group(1))))
            break
    good = []
    for w, u in cands:
        u = u.strip().replace("http://", "https://", 1) if u.strip().startswith("http://") else u.strip()
        if u.startswith("https://") and len(u) < 600 and not RX_IMG_BAD.search(u) and not RX_IMG_HUGE.search(u.split("?")[0]):
            good.append((w, u))
    if not good:
        return None
    # largeur la plus proche de 480 px (assez nette, pas trop lourde pour un téléphone) ; sinon la première
    sized = [g for g in good if g[0]]
    return (min(sized, key=lambda g: abs(g[0] - 480)) if sized else good[0])[1]


RX_OG = [re.compile(r"<meta[^>]+(?:property|name)=[\"'](?:og:image|og:image:url|og:image:secure_url|twitter:image|twitter:image:src)[\"'][^>]*?content=[\"']([^\"']+)", re.I),
         re.compile(r"<meta[^>]+content=[\"']([^\"']+)[\"'][^>]*?(?:property|name)=[\"'](?:og:image|og:image:url|twitter:image)[\"']", re.I)]
RX_OG_BAD = re.compile(r"(?<!sites/)default|open_?graph|fallback|placeholder|generic|byline|og_img|need-to-know|share-image|social-media/|/brand", re.I)
OG_SKIP = re.compile(r"(^|\.)(financialjuice|news\.google|bloomberg|bloomberglaw|reuters|marketwatch|wsj|ft|barrons|nytimes|economist|nikkei|youtube|x|twitter)\.", re.I)


def page_img(url):
    """Photo d'un article lue dans sa propre page (balise og:image, celle que le média affiche quand on partage l'article).
    Jamais d'image inventée : sans balise valable, pas de photo."""
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,application/xhtml+xml", "Accept-Language": "en-US,en;q=0.8"})
    with urllib.request.urlopen(req, timeout=8) as r:
        if "html" not in (r.headers.get("Content-Type") or "html"):
            return ""
        h = r.read(250000).decode("utf-8", "replace")
    head = h.split("</head>", 1)[0]
    for rx in RX_OG:
        for m in rx.finditer(head):
            u = urllib.parse.urljoin(url, _html.unescape(m.group(1).strip()))
            u = u.replace("http://", "https://", 1) if u.startswith("http://") else u
            if u.startswith("https://") and len(u) < 600 and not RX_IMG_BAD.search(u) and not RX_OG_BAD.search(u) and not RX_IMG_HUGE.search(u.split("?")[0]):
                return u
    return ""


def do_photos(data):
    """13 déc. 2026 (demande : chaque article doit sortir avec une photo) : pour les articles dont le flux ne donne pas
    de photo, le robot lit la photo publiée dans la page de l'article. Mémoire par adresse (robot-cache.json) : chaque page
    n'est lue qu'une fois. Reuters / Bloomberg (pages fermées) : photo de l'article public équivalent, avec son média."""
    cache = dict(PREVIOUS.get("og_img") or {})
    todo, seen = [], set()
    for k in ("flash", "articles", "analyses", "officials"):
        for it in data.get(k) or []:
            if not isinstance(it, dict) or it.get("img") or not it.get("l"):
                continue
            cands = [(it["l"], "")]
            if (it.get("src") or "").startswith(("Bloomberg", "Reuters")) and isinstance(it.get("alt"), dict) and it["alt"].get("l"):
                # 14 déc. 2026 : l'article public équivalent, puis les suivants (jusqu'à 3) si sa page refuse le robot ou n'a pas de photo
                cands = [(a.get("l"), a.get("s") or "") for a in [it["alt"]] + list(it.get("alts") or [])[:3] if isinstance(a, dict) and a.get("l")]
            for url, via in cands:
                host = urllib.parse.urlparse(url).netloc.lower().replace("www.", "")
                if url.startswith("http") and not OG_SKIP.search(host + "."):
                    todo.append((it, url, via))
    fresh = [u for it, u, v in todo if u not in cache and not (u in seen or seen.add(u))]
    end_ = time.time() + 75
    stat = {"lu": 0, "photo": 0, "err": 0}

    def one(u):
        if time.time() > end_:
            return
        try:
            cache[u] = page_img(u)
            stat["lu"] += 1
            stat["photo"] += 1 if cache[u] else 0
        except urllib.error.HTTPError as e:
            stat["err"] += 1
            if 400 <= e.code < 500 and e.code != 429:
                cache[u] = ""  # page refusée pour de bon (403, 404…) : pas relue à chaque passage
        except Exception:
            stat["err"] += 1  # page trop lente ou coupure : retentée à un prochain passage
    with ThreadPoolExecutor(12) as ex:
        list(ex.map(one, fresh[:220]))
    # une même image pour 5 articles ou plus = image générique du site (logo, bandeau) : pas une photo de l'article
    use = {}
    for u in set(u for it, u, v in todo):
        if cache.get(u):
            use[cache[u]] = use.get(cache[u], 0) + 1
    n = 0
    for it, u, via in todo:
        if it.get("img"):
            continue  # déjà une photo (candidat précédent)
        if cache.get(u) and use.get(cache[u], 0) < 5:
            it["img"] = cache[u]
            if via:
                it["img_src"] = via
            n += 1
    # 14 déc. 2026 : Reuters / Bloomberg toujours sans photo (pages équivalentes fermées au robot) : vignette de la photo publiée
    # par le média équivalent, telle que Bing Actualités la sert ; le nom du média est affiché sous la photo
    # une même vignette pour deux titres différents = image générique du site (U.S. News, Yahoo…), pas la photo de l'article
    bing_use = {}
    for k in ("flash", "articles"):
        for it in data.get(k) or []:
            if isinstance(it, dict) and isinstance(it.get("alt"), dict):
                for a in [it["alt"]] + list(it.get("alts") or []):
                    if isinstance(a, dict) and a.get("img"):
                        bing_use.setdefault(re.sub(r"&.*$", "", a["img"]), set()).add(re.sub(r"\W", "", (it.get("t") or "").lower())[:60])
    for k in ("flash", "articles"):
        for it in data.get(k) or []:
            if isinstance(it, dict) and not it.get("img") and (it.get("src") or "").startswith(("Bloomberg", "Reuters")) and isinstance(it.get("alt"), dict):
                for a in [it["alt"]] + list(it.get("alts") or []):
                    if isinstance(a, dict) and a.get("img") and len(bing_use.get(re.sub(r"&.*$", "", a["img"]), ())) < 2:
                        it["img"], it["img_src"] = re.sub(r"&w=\d+&h=\d+&c=\d+$", "", a["img"]), (a.get("s") or "média équivalent") + " (via Bing)"
                        n += 1
                        break
    keep = set(u for it, u, v in todo) | set(list(cache)[-1500:])
    data["og_img"] = {k: v for k, v in cache.items() if k in keep}
    DIAG["photos"] = "%d photos ajoutées depuis la page de l'article ; %d pages lues à ce passage (%d avec photo, %d refusées)" % (n, stat["lu"], stat["photo"], stat["err"])


def parse_ts(s):
    """Horodatage complet (UTC, ISO) d'un article : sert au fil « flash » trié à la minute."""
    if not s:
        return None
    from email.utils import parsedate_to_datetime
    try:
        return parsedate_to_datetime(s).astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    except Exception:
        try:
            return datetime.fromisoformat(s.replace("Z", "+00:00")).astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
        except Exception:
            return None


def do_rss(data):
    items = []

    def one(feed):
        name, cur_, urls = feed
        err, ok = None, False
        for k, url in enumerate(urls):
            try:
                got = sorted(parse_feed(http("rss_%s_%d.xml" % (name, k), url, tries=2)), key=lambda g: g.get("ts") or g.get("d") or "", reverse=True)[:6]
                if not got:
                    raise ValueError("flux vide")
                for g in got:
                    um = re.search(r"bing\.com/news/apiclick[^?]*\?.*?[?&]url=([^&]+)", g.get("l") or "")   # secours Bing : adresse réelle
                    if um:
                        g["l"] = urllib.parse.unquote(um.group(1))
                    g.update({"src": name, "c": cur_})
                with LOCK:
                    items.extend(got)
                note("rss." + name, "Communiqués " + name, "cbrss", True, max((g["d"] for g in got if g["d"]), default=None), url=url)
                ok = True
                break
            except Exception as e:
                err = "%s (%s)" % (e, url)
        if not ok:
            note("rss." + name, "Communiqués " + name, "cbrss", False, err=err, url=urls[0])
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(one, FEEDS))
    items.sort(key=lambda i: i["d"] or "", reverse=True)
    data["news"] = items[:48]


# ---------------------------------------------------------------- Calendrier économique (export Forex Factory)
def do_calendar(data):
    evs = []
    for k, (key, url) in enumerate((("this", "https://nfs.faireconomy.media/ff_calendar_thisweek.json"),)):
        try:
            rows = json.loads(http("ff_%s.json" % key, url, tries=2))
            if not isinstance(rows, list):
                raise ValueError("réponse inattendue")
            for r in rows:
                evs.append({"t": (r.get("title") or "")[:90], "c": r.get("country") or "", "d": r.get("date") or "",
                            "i": r.get("impact") or "", "f": r.get("forecast") or "", "p": r.get("previous") or "", "a": r.get("actual") or ""})
            note("cal.ff." + key, "Calendrier économique (" + ("semaine en cours" if key == "this" else "semaine suivante") + ", Forex Factory)",
                 "calendar", True, TODAY, url="https://www.forexfactory.com/calendar")
        except Exception as e:
            note("cal.ff." + key, "Calendrier économique (" + ("semaine en cours" if key == "this" else "semaine suivante") + ", Forex Factory)",
                 "calendar", False, err=e, url="https://www.forexfactory.com/calendar")
    # Semaines voisines (si Forex Factory les publie) : seulement pour mémoriser les derniers chiffres connus, sans les afficher
    extra = []
    # 13 déc. 2026 : « nextweek » retiré (supprimé par Forex Factory, 404) ; la semaine suivante vient de TradingView ci-dessous
    DIAG.pop("ff_nextweek", None)
    for key in ("lastweek",):
        try:
            rows = json.loads(http("ff_%s.json" % key, "https://nfs.faireconomy.media/ff_calendar_%s.json" % key, tries=1, timeout=20))
            for r in rows if isinstance(rows, list) else []:
                extra.append({"t": (r.get("title") or "")[:90], "c": r.get("country") or "", "d": r.get("date") or "", "p": r.get("previous") or "", "f": r.get("forecast") or "", "a": r.get("actual") or ""})
            DIAG["ff_" + key] = "%d événements" % len(rows)
        except Exception as e:
            DIAG["ff_" + key] = fr_err(e)[:60]
    data["calendar_extra"] = extra
    # Calendrier TradingView (vérifié depuis GitHub le 31 oct. 2026) : semaine en cours ET suivante, importance, chiffres réels.
    # On garde Forex Factory pour la semaine en cours (analyses, surprises) et on ajoute TradingView au-delà.
    try:
        cur = {"US": "USD", "EU": "EUR", "DE": "EUR", "FR": "EUR", "IT": "EUR", "ES": "EUR", "GB": "GBP", "JP": "JPY", "CH": "CHF", "AU": "AUD", "CA": "CAD", "NZ": "NZD", "CN": "CNY"}
        imp = {1: "High", 0: "Medium", -1: "Low"}
        mon = NOW - timedelta(days=NOW.weekday())
        d0, d1 = (mon - timedelta(days=7)).strftime("%Y-%m-%d"), (NOW + timedelta(days=13)).strftime("%Y-%m-%d")
        url = "https://economic-calendar.tradingview.com/events?from=%sT00:00:00.000Z&to=%sT23:59:59.000Z&countries=%s" % (d0, d1, ",".join(cur))
        j = json.loads(http("tv_cal.json", url, tries=2, timeout=40, headers={"Origin": "https://www.tradingview.com", "Referer": "https://www.tradingview.com/"}))
        def tvfmt(v, e):
            if v is None:
                return ""
            u, sc = e.get("unit") or "", e.get("scale") or ""
            x = ("%g" % v) if isinstance(v, (int, float)) else str(v)
            return (u if u not in ("%",) and len(u) <= 2 and not u.isalpha() else "") + x + sc + ("%" if u == "%" else "")
        ff_end = max((e["d"][:10] for e in evs), default="")
        ff_start = min((e["d"][:10] for e in evs), default="")
        tv, n_hi, filled = [], 0, 0
        # 6 nov. 2026 : chiffres réels de la semaine en cours repris de TradingView (Forex Factory ne les donne pas)
        def utc(x):
            try:
                return datetime.fromisoformat(x.replace("Z", "+00:00")).astimezone(timezone.utc)
            except Exception:
                return None
        def words(x):
            x = re.sub(r"federal funds rate|official cash rate|cash rate|overnight rate|main refinancing rate|official bank rate|(?:boj |snb )?policy rate|interest rate decision|rate decision|^\s*interest rate\s*$", " polrate ", x.lower())   # 11 déc. 2026 : décisions de taux (TradingView : « Interest Rate Decision »)
            x = x.replace("m/m", " mom ").replace("y/y", " yoy ").replace("q/q", " qoq ").replace("inflation", "cpi").replace("consumer price", "cpi")
            # 15 déc. 2026 : « PPI m/m » recevait le chiffre de « PPI Ex Food Energy and Trade Services MoM » (0,4 % au lieu de -0,1 %).
            # Les variantes « hors alimentation et énergie » sont nommées : core (= ex food & energy) et corextrade (= ex food, energy & trade)
            x = re.sub(r"ex\.?[\s-]*food,?\s*(?:and\s+|&\s*)?energy,?\s*(?:and|&)\s*trade(?:\s+services)?", " corextrade ", x)
            x = re.sub(r"(?:ex\.?|excluding|less)[\s-]*food,?\s*(?:and\s+|&\s*)?energy", " core ", x)
            # « Non-Manufacturing » n'est pas « Manufacturing » (Tankan) ; « manufacturers » = « manufacturing »
            x = re.sub(r"\bnon[\s-]+", " nonx ", x).replace("manufacturers", "manufacturing")
            # ventes au détail « Core » (Forex Factory) = « Ex Autos » (TradingView) ; IPPI canadien = « PPI » chez TradingView
            x = re.sub(r"\bex[\s-]*autos?\b", " core ", x)
            x = re.sub(r"\bex[\s-]*transp\w*", " core ", x)  # 21 déc. 2026 : biens durables hors transport
            x = re.sub(r"\bippi\b", "ppi", x)
            # sigles de Forex Factory = noms longs de TradingView
            x = re.sub(r"producer\s*(?:&|and)?\s*(?:import\s+)?prices?(?:\s+index)?", " ppi ", x)
            x = re.sub(r"\bwpi\b", " wholesale prices ", x).replace("home price", "house price")
            return set(w for w in re.findall(r"[a-z]{3,}", x) if w not in ("the", "and", "final", "prel", "flash", "rate", "index", "change"))
        PERIOD = {"mom", "yoy", "qoq"}
        # 21 déc. 2026 : même indicateur, noms différents (Forex Factory → TradingView). Sans cette table, les créations d'emplois américaines
        # du 4 déc. étaient refusées (mois d'avant révisé de 165K à 144K : le garde-fou croyait à un autre indicateur). Copie côté site : TV_SAME.
        SAME = {"USD|Non-Farm Employment Change": "US|Non Farm Payrolls", "USD|ADP Non-Farm Employment Change": "US|ADP Employment Change", "USD|ADP Weekly Employment Change": "US|ADP Employment Change Weekly",
                "USD|Unemployment Claims": "US|Initial Jobless Claims", "USD|Crude Oil Inventories": "US|EIA Crude Oil Stocks Change", "USD|Natural Gas Storage": "US|EIA Natural Gas Stocks Change",
                "USD|Consumer Credit m/m": "US|Consumer Credit Change", "USD|HPI m/m": "US|House Price Index MoM", "EUR|M3 Money Supply y/y": "EU|M3 Money Supply Annual Growth",
                "CAD|RMPI m/m": "CA|Raw Materials Prices MoM", "CAD|Current Account": "CA|Current Account", "NZD|FPI m/m": "NZ|Food Price Index MoM",
                "NZD|BusinessNZ Manufacturing Index": "NZ|Business NZ PMI", "JPY|Core Machinery Orders m/m": "JP|Machinery Orders MoM",
                "CAD|NHPI m/m": "CA|New Housing Price Index MoM", "JPY|SPPI y/y": "JP|Services PPI YoY"}
        def compatible(fe, e):
            """11 déc. 2026 : « CPI m/m » recevait le niveau de l'indice (328.896) et « Core CPI y/y » le chiffre m/m.
            On refuse un événement TradingView d'une autre unité (% contre niveau), d'une autre période (m/m, y/y, q/q) ou core contre non-core."""
            fw, tw = words(fe["t"]), words(e.get("title") or "")
            # 15 déc. 2026 : au moins un mot du sujet en commun (« RPI y/y » ne partageait que « y/y » avec l'inflation CPI)
            # 21 déc. 2026 : « core » seul ne suffit plus (biens durables hors transport / PCE sous-jacent), et l'indice des prix du PIB n'est pas le PIB
            if not ((fw & tw) - PERIOD - {"core", "corextrade", "nonx"}):
                return False
            if "gdp" in fw and "gdp" in tw and bool(fw & {"price", "prices"}) != bool(tw & {"price", "prices"}):
                return False
            # votes de banque centrale « 5-0-4 » : TradingView les donne vote par vote, jamais recollés ici
            if re.match(r"^\s*\d+-\d+-\d+\s*$", str(fe.get("f") or "") or str(fe.get("p") or "")):
                return False
            if ("%" in str(fe.get("f") or "") + str(fe.get("p") or "")) != ((e.get("unit") or "") == "%"):
                return False
            for grp in (("mom", "yoy", "qoq"), ("core", "corextrade"), ("nonx",)):
                a_, b_ = fw & set(grp), tw & set(grp)
                if a_ != b_ and (a_ or grp != ("mom", "yoy", "qoq") and b_):
                    return False
            return plaus(fe, e)
        def num(v, sc=""):
            if isinstance(v, (int, float)):
                return float(v) * {"K": 1e3, "M": 1e6, "B": 1e9, "T": 1e12}.get(sc or "", 1)
            m_ = re.match(r"^\s*[$€£¥]?\s*(-?\d+(?:\.\d+)?)\s*([KMBT])?", str(v or ""))
            return float(m_.group(1)) * {"K": 1e3, "M": 1e6, "B": 1e9, "T": 1e12}.get(m_.group(2) or "", 1) if m_ else None
        def plaus(fe, e):
            """15 déc. 2026 (garde-fou) : le « précédent » et la prévision de TradingView doivent ressembler à ceux de Forex Factory.
            Sinon c'est un autre indicateur : on n'affiche rien plutôt qu'un faux chiffre. Tolérance : révisions habituelles."""
            if re.search(r"(?i)\b(revised|final|prel\w*|flash)\b", fe["t"]):
                return True  # version révisée : le précédent de Forex Factory est la première estimation du même mois
            pct = (e.get("unit") or "") == "%"
            for a_, b_, tol in ((fe.get("p"), e.get("previous"), 0.12), (fe.get("f"), e.get("forecast"), 0.25)):
                x_, y_ = num(a_), num(b_, e.get("scale"))
                if x_ is None or y_ is None:
                    continue
                if pct:
                    if abs(x_ - y_) > max(0.6, 0.5 * max(abs(x_), abs(y_))):
                        return False
                else:
                    if x_ and abs(x_) >= 1000 and abs(y_) < 1000 and not e.get("scale") and abs(y_ * 1000 - x_) <= 0.35 * abs(x_):
                        continue  # même chiffre en milliers d'un côté, nombre brut de l'autre
                    if abs(x_ - y_) > tol * max(abs(x_), abs(y_)) and abs(x_ - y_) > 1.5:
                        return False
            return True
        def tvscale(fe, e, v):
            """15 déc. 2026 : TradingView donne parfois le nombre brut (1250) quand Forex Factory écrit en milliers (9.0K)."""
            if not isinstance(v, (int, float)) or (e.get("unit") or "") == "%":
                return None
            m_ = re.search(r"\d([KMBT])\s*$", str(fe.get("f") or "") or str(fe.get("p") or ""))
            if not m_ or (e.get("scale") or "") == m_.group(1):
                return None
            mult = {"K": 1e3, "M": 1e6, "B": 1e9, "T": 1e12}
            v_ = v * mult.get(e.get("scale") or "", 1)  # même unité que Forex Factory (-2.77B -> -2770M)
            k_ = mult[m_.group(1)]
            if abs(v_) < k_ / 100 and v_:
                return None
            x_ = v_ / k_
            u_ = e.get("unit") or ""
            return (u_ if len(u_) <= 2 and not u_.isalpha() else "") + (("%.4g" % x_) if abs(x_) < 1e4 else ("%.0f" % x_)) + m_.group(1)
        tvrows = j.get("result") or []
        refused = []
        # 21 déc. 2026 : semaine de fête, les sources se contredisent sur le jour des inscriptions au chômage US (23 ou 24 déc.).
        # On garde la date de Forex Factory, sauf si TradingView a déjà PUBLIÉ le chiffre dans les 48 h qui précèdent.
        for fe in evs:
            ft = utc(fe["d"])
            if fe["c"] != "USD" or fe["t"] != "Unemployment Claims" or fe.get("a") or not ft:  # aussi après la date de Forex Factory, sinon le chiffre disparaissait le lendemain
                continue
            for e in tvrows:
                et = utc(e.get("date") or "")
                if e.get("country") == "US" and e.get("title") == "Initial Jobless Claims" and e.get("actual") is not None and et and et <= NOW and 0 < (ft - et).total_seconds() <= 48 * 3600:
                    fe["d0"], fe["d"] = fe["d"], (e.get("date") or "").replace(".000Z", "Z")
        for fe in evs:
            if fe.get("a") or fe.get("src"):
                continue
            ft = utc(fe["d"])
            # 15 déc. 2026 : décision de taux d'une banque centrale. Son heure varie (BoJ : Forex Factory 03:30 UTC, TradingView
            # 02:30) : fenêtre de 3 h, et le chiffre est pris dès que TradingView l'a publié (jamais avant son heure à lui)
            cb_ = bool(re.search(r"(?i)\b(policy|bank|cash|funds|refinancing|overnight|deposit(?: facility)?)\s+rate\b", fe["t"])) and \
                not re.search(r"(?i)votes|statement|projection|minutes|conference|summary", fe["t"])
            if not ft or (ft > NOW + timedelta(minutes=2) and not cb_):
                continue  # 29 nov. 2026 : TradingView a donné un « réel » avant la publication (AUD, dépenses des ménages)
            best, rej_ = None, False
            for e in tvrows:
                if cur.get(e.get("country") or "", "") != fe["c"]:
                    continue
                # 21 déc. 2026 : la bonne ligne est cherchée parmi TOUTES les publications prévues, même sans chiffre encore : sinon, quand
                # les lignes d'un communiqué sortent l'une après l'autre, un chiffre allait à la ligne voisine. Après 1 h, repli sur les publiées.
                if e.get("actual") is None and (NOW - ft).total_seconds() > 3600:
                    continue
                et = utc(e.get("date") or "")
                if not et or abs((et - ft).total_seconds()) > (10800 if cb_ else 360):
                    continue
                if cb_ and (et > NOW + timedelta(minutes=2) or not re.search(r"(?i)interest rate|policy rate|bank rate|cash rate|deposit|refinanc", e.get("title") or "")
                            or re.search(r"(?i)projection|reserve balances|lending|swap|mortgage", e.get("title") or "")):
                    continue
                same_ = SAME.get("%s|%s" % (fe["c"], fe["t"]))
                if same_:
                    if "%s|%s" % (e.get("country"), e.get("title")) == same_:
                        best = ((99, 1, 1, 0), e)
                    continue
                fw_, tw_ = words(fe["t"]), words(e.get("title") or "")
                sc = len(fw_ & tw_)
                if sc and not compatible(fe, e):
                    rej_ = rej_ or sc >= 2
                    continue
                # 15 déc. 2026 : « ZEW » zone euro recevait le ZEW allemand. « German / French / Italian / Spanish » = ce pays
                # seulement ; sans ce mot, la zone euro (EU) passe avant un pays
                pre_ = re.match(r"(german|french|italian|spanish)\b", fe["t"].lower())
                ctry = e.get("country") or ""
                if pre_ and ctry != {"german": "DE", "french": "FR", "italian": "IT", "spanish": "ES"}[pre_.group(1)]:
                    continue
                c_ok = 1 if (pre_ or fe["c"] != "EUR" or ctry == "EU") else 0
                # à égalité, le précédent identique à celui de Forex Factory (16 déc. 2026 : « Core CPI m/m » canadien recevait la
                # version corrigée des variations saisonnières, 0,1 % au lieu de -0,3 %), puis le bon pays, puis le titre le plus proche
                x_p, y_p = num(fe.get("p0") or fe.get("p")), num(e.get("previous"), e.get("scale"))
                pm_ = 1 if (x_p is not None and y_p is not None and abs(x_p - y_p) < 1e-9) else 0
                if sc and (not best or (sc, pm_, c_ok, -len(tw_ - fw_)) > best[0]):
                    best = ((sc, pm_, c_ok, -len(tw_ - fw_)), e)
            if not best and rej_:
                refused.append("%s %s" % (fe["c"], fe["t"][:40]))
            if best and best[1].get("actual") is None:
                best = None  # bonne ligne trouvée, chiffre pas encore sorti
            if best:
                e = best[1]
                fe["a"] = tvscale(fe, e, e.get("actual")) or tvfmt(e.get("actual"), e)
                fe["as"] = "TV"
                # précédent révisé publié avec le chiffre (Forex Factory garde l'ancien) : on le reprend, l'ancien reste dans « p0 »
                if e.get("previous") is not None and not re.search(r"(?i)\b(revised|final|prel\w*|flash)\b", fe["t"]):
                    pv = tvscale(fe, e, e.get("previous")) or tvfmt(e.get("previous"), e)
                    if pv and pv != fe.get("p"):
                        fe["p0"], fe["p"] = fe.get("p") or "", pv
                filled += 1
        DIAG["cal_actuals_tv"] = filled
        if refused:
            DIAG["cal_tv_refus"] = "chiffre TradingView écarté (autre indicateur probable) : " + ", ".join(sorted(set(refused))[:12])
        for e in tvrows:
            d = e.get("date") or ""
            if not d:
                continue
            if ff_start <= d[:10] <= ff_end:  # semaine déjà couverte par Forex Factory…
                # … sauf les indices régionaux de la Fed qu'il ne liste pas (21 déc. 2026 : l'indice de Chicago manquait)
                rg = re.match(r"(Chicago|Dallas|Kansas) Fed (?:National Activity|Manufacturing|Composite) Index$", e.get("title") or "")
                if not rg or e.get("country") != "US" or any(x["c"] == "USD" and x["d"][:10] == d[:10] and rg.group(1) in x["t"] for x in evs):
                    continue
            c = e.get("country") or ""
            t = (e.get("title") or "")[:80]
            if c in ("DE", "FR", "IT", "ES"):
                t = "[%s] %s" % (c, t)
            i = imp.get(e.get("importance"), "Low")
            n_hi += i == "High"
            tv.append({"t": t, "c": cur.get(c, c), "d": d.replace(".000Z", "Z"), "i": i, "f": tvfmt(e.get("forecast"), e),
                       "p": tvfmt(e.get("previous"), e), "a": tvfmt(e.get("actual"), e) if (utc(d) or NOW) <= NOW + timedelta(minutes=2) else "", "src": "TV"})
        evs += tv
        note("cal.tv", "Calendrier économique semaine passée et suivante + chiffres réels (TradingView) : %d publications dont %d fortes, %d chiffres réels ajoutés" % (len(tv), n_hi, filled), "calendar", True, TODAY, url="https://www.tradingview.com/economic-calendar/")
    except Exception as e:
        note("cal.tv", "Calendrier économique semaine suivante (TradingView)", "calendar", False, err=e, url="https://www.tradingview.com/economic-calendar/")
    seen, out = set(), []
    for e in sorted(evs, key=lambda e: e["d"]):
        k = (e["d"], e["c"], e["t"])
        if k not in seen:
            seen.add(k)
            out.append(e)
    data["calendar"] = {"fetched": NOW.strftime("%Y-%m-%dT%H:%MZ"), "events": out}


# ---------------------------------------------------------------- G8 : historique annuel (Banque mondiale) pour la carte et la comparaison des pays
# Ajouté le 6 nov. 2026 (carte du G8 façon terminal pro). Une requête par indicateur, les 8 économies d'un coup ; une fois par jour suffit.
G8_ISO = {"USA": "USD", "EMU": "EUR", "GBR": "GBP", "JPN": "JPY", "CHE": "CHF", "AUS": "AUD", "CAN": "CAD", "NZL": "NZD"}
G8_IND = [("FP.CPI.TOTL.ZG", "cpi", "Inflation (moyenne annuelle)"), ("NY.GDP.MKTP.KD.ZG", "gdp", "Croissance du PIB réel"),
          ("SL.UEM.TOTL.ZS", "unemp", "Chômage (OIT)"), ("GC.DOD.TOTL.GD.ZS", "debt", "Dette de l'État central (% du PIB)")]


def do_g8(data):
    prev = PREVIOUS.get("g8") or {}
    if prev.get("day") == TODAY and prev.get("s"):
        data["g8"] = prev
        for code, key, label in G8_IND:
            if prev["s"].get(key):
                newest = max(v[-1][0] for v in prev["s"][key].values())
                note("g8." + key, "G8 : " + label + " (Banque mondiale, 2010-%d)" % newest, "annual", True, "%d-12-31" % newest, url="https://data.worldbank.org/indicator/" + code)
        return
    out = {"day": TODAY, "s": {}}

    def one(ind):
        code, key, label = ind
        url = "https://api.worldbank.org/v2/country/%s/indicator/%s?format=json&date=2010:%d&per_page=400" % (";".join(G8_ISO), code, NOW.year)
        try:
            j = json.loads(http("g8_%s.json" % key, url, tries=2, timeout=40))
            rows = j[1] if isinstance(j, list) and len(j) > 1 else []
            ser = {}
            for r in rows or []:
                iso, v = r.get("countryiso3code"), num(r.get("value"))
                if iso in G8_ISO and v is not None:
                    ser.setdefault(G8_ISO[iso], []).append([int(r["date"]), round(v, 2)])
            if not ser:
                raise ValueError("aucune valeur")
            for c in ser:
                ser[c].sort()
            with LOCK:
                out["s"][key] = ser
            newest = max(v[-1][0] for v in ser.values())
            note("g8." + key, "G8 : " + label + " (Banque mondiale, 2010-%d)" % newest, "annual", True, "%d-12-31" % newest, url="https://data.worldbank.org/indicator/" + code)
        except Exception as e:
            if prev.get("s", {}).get(key):
                with LOCK:
                    out["s"][key] = prev["s"][key]
            note("g8." + key, "G8 : " + label + " (Banque mondiale)", "annual", False, err=e, url="https://data.worldbank.org/indicator/" + code)
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(one, G8_IND))
    data["g8"] = out


# ---------------------------------------------------------------- Probabilités de taux (marchés de prédiction publics)
def kalshi_price(m, f):
    v = m.get(f + "_dollars")
    if v is not None:
        return num(v)
    v = m.get(f)
    return num(v) / 100 if num(v) is not None else None


def do_markets(data):
    out = {"kalshi": [], "polymarket": []}
    for series in ("KXFEDDECISION", "KXFED"):
        try:
            ms, cursor = [], ""
            for page in range(8):
                prm = {"series_ticker": series, "status": "open", "limit": "200"}
                if cursor:
                    prm["cursor"] = cursor
                url = "https://api.elections.kalshi.com/trade-api/v2/markets?" + urllib.parse.urlencode(prm)
                j = json.loads(http("kalshi_%s.json" % series if page == 0 else "kalshi_%s_%d.json" % (series, page), url, tries=2))
                ms += j.get("markets") or []
                cursor = j.get("cursor") or ""
                if not cursor or not j.get("markets"):
                    break
            if not ms:
                raise ValueError("aucun marché ouvert")
            for m in ms:
                yb, ya, lp = kalshi_price(m, "yes_bid"), kalshi_price(m, "yes_ask"), kalshi_price(m, "last_price")
                mid = (yb + ya) / 2 if (yb is not None and ya is not None and ya > 0) else lp
                out["kalshi"].append({"s": series, "ev": m.get("event_ticker"), "tk": m.get("ticker"), "t": m.get("title"),
                                      "o": m.get("yes_sub_title") or m.get("subtitle") or "", "p": round(mid, 3) if mid is not None else None,
                                      "bid": yb, "ask": ya, "vol": m.get("volume"), "close": (m.get("close_time") or "")[:10]})
            note("pm.kalshi." + series, "Probabilités Fed (Kalshi, " + series + ")", "daily", True, TODAY, url="https://kalshi.com/markets/kxfeddecision")
        except Exception as e:
            note("pm.kalshi." + series, "Probabilités Fed (Kalshi, " + series + ")", "daily", False, err=e, url="https://kalshi.com/markets/kxfeddecision")
    try:
        url = "https://gamma-api.polymarket.com/events?" + urllib.parse.urlencode({"closed": "false", "limit": "100", "tag_slug": "fed-rates"})
        evs = json.loads(poly_get("poly.json", url))
        n = 0
        for ev in evs if isinstance(evs, list) else []:
            for m in ev.get("markets") or []:
                try:
                    outs, prices = json.loads(m.get("outcomes") or "[]"), json.loads(m.get("outcomePrices") or "[]")
                except ValueError:
                    continue
                if m.get("closed") or not outs:
                    continue
                pyes = num(prices[outs.index("Yes")]) if "Yes" in outs and len(prices) == len(outs) else None
                out["polymarket"].append({"ev": ev.get("title"), "q": m.get("groupItemTitle") or m.get("question"), "p": pyes,
                                          "close": (m.get("endDate") or "")[:10], "vol": num(m.get("volume")), "slug": ev.get("slug")})
                n += 1
        if not n:
            raise ValueError("aucun marché Fed ouvert")
        note("pm.poly", "Probabilités Fed (Polymarket)", "daily", True, TODAY, url="https://polymarket.com/")
    except Exception as e:
        note("pm.poly", "Probabilités Fed (Polymarket)", "daily", False, err=e, url="https://polymarket.com/")
    # 29 nov. 2026 : attentes du marché sur les grandes publications américaines (Kalshi, marchés « au-dessus de X »).
    # Chaque seuil donne la probabilité que le chiffre publié le dépasse ; le site en tire la médiane attendue.
    # La dernière photo avant la clôture est gardée 45 jours (eco_last) pour comparer après la publication.
    # sc : facteur pour revenir à l'unité du calendrier (emplois et inscriptions en milliers).
    eco, prev_last = [], dict(((PREVIOUS.get("markets") or {}).get("eco_last") or {}))
    for series, sc in (("KXCPI", 1), ("KXCPICORE", 1), ("KXCPIYOY", 1), ("KXPAYROLLS", 0.001), ("KXU3", 1), ("KXGDP", 1),
                       ("KXJOBLESSCLAIMS", 0.001), ("KXPCECORE", 1), ("KXISMPMI", 1),
                       ("KXEAHICPYOY", 1), ("KXEZCPIYOYF", 1), ("KXEZGDPQOQF", 1), ("KXEZGDPYOYF", 1), ("KXDECPIPREL", 1),
                       ("KXDEGDPQOQF", 1), ("KXDEIFO", 1), ("KXDEZEW", 1), ("KXDEGFK", 1)):
        try:
            url = "https://api.elections.kalshi.com/trade-api/v2/events?" + urllib.parse.urlencode(
                {"series_ticker": series, "status": "open", "with_nested_markets": "true", "limit": "3"})
            j = json.loads(http("kalshi_eco_%s.json" % series, url, tries=2))
            n = 0
            for ev in j.get("events") or []:
                st, close = [], ""
                for m in ev.get("markets") or []:
                    k = num(m.get("floor_strike"))
                    if m.get("strike_type") not in ("greater", "greater_or_equal") or k is None:
                        continue
                    yb, ya, lp = kalshi_price(m, "yes_bid"), kalshi_price(m, "yes_ask"), kalshi_price(m, "last_price")
                    mid = (yb + ya) / 2 if (yb is not None and ya is not None and ya > 0) else lp
                    if mid is None:
                        continue
                    st.append([round(k * sc, 4), round(mid, 3)])
                    close = close or (m.get("close_time") or "")
                if len(st) < 3:
                    continue
                st.sort()
                row = {"s": series, "ev": ev.get("event_ticker"), "t": ev.get("title"), "per": ev.get("strike_period") or ev.get("sub_title") or "",
                       "close": close[:16], "st": st, "asof": NOW.strftime("%Y-%m-%dT%H:%MZ")}
                eco.append(row)
                prev_last[row["ev"]] = row
                n += 1
            note("pm.kalshi.eco." + series, "Attentes du marché (Kalshi, " + series + ")" + ("" if n else " : pas de marché ouvert en ce moment"), "daily", True, TODAY,
                 url="https://kalshi.com/category/economics")
        except Exception as e:
            note("pm.kalshi.eco." + series, "Attentes du marché (Kalshi, " + series + ")", "daily", False, err=e, url="https://kalshi.com/category/economics")
    lim = (NOW - timedelta(days=45)).strftime("%Y-%m-%d")
    out["eco"] = eco
    out["eco_last"] = dict((k, v) for k, v in prev_last.items() if (v.get("close") or "9") >= lim)
    data["markets"] = out


# ---------------------------------------------------------------- Econoday : fourchette des prévisionnistes et composantes
# 29 nov. 2026 (demande de l'utilisateur : « bande haute / bande basse » des prévisions, composantes, analyses des
# institutions). Econoday sonde les économistes des banques et publie pour chaque publication américaine : précédent,
# consensus (médiane), fourchette (prévision la plus basse à la plus haute), réel, révision, puis « Highlights »
# (analyse après publication) et « Consensus Outlook ». Pages publiques en marque blanche (fidelityfiplus.econoday.com) ;
# CME Group affiche les mêmes fiches mais refuse les programmes (403). Les noms des banques ne sont pas publiés.
ECO_BASE = "https://global.econoday.com/"  # calendrier international (même format que fidelityfiplus, États-Unis compris)
ECO_CC = {"US": "USD", "EZ": "EUR", "DE": "EUR", "FR": "EUR", "IT": "EUR",
          # 16 déc. 2026 : les 8 devises majeures (2e source des chiffres réels du calendrier, voir cal_econoday)
          "UK": "GBP", "JP": "JPY", "CA": "CAD", "AU": "AUD", "NZ": "NZD", "CH": "CHF", "CN": "CNY"}
ECO_KEEP = re.compile(r"GDP|Employment Situation|^CPI|Consumer Price|^PPI|Producer Price|Personal Income|Retail Sales|^ISM|PMI|Jobless Claims|JOLTS|"
                      r"Consumer Confidence|Consumer Sentiment|Durable Goods|Housing Starts|New Home Sales|Existing Home Sales|Pending Home|"
                      r"Industrial Production|International Trade|Import and Export|Employment Cost|Productivity|ADP|Empire State|Philadelphia Fed|"
                      r"Factory Orders|Construction Spending|Chicago PMI|Business Inventories|Richmond Fed|Kansas City Fed|Dallas Fed|Case-Shiller|"
                      r"Treasury Budget|Current Account|Wholesale|Consumer Credit|Real Earnings|Business Optimism|Leading Indicators|"
                      r"HICP|Unemployment|Ifo|ZEW|Sentix|Business Climate|Economic Sentiment|Confidence|Merchandise Trade|Labour Costs|Negotiated|"
                      r"ECB|Bank Lending|M3|Labour|Tankan|Machinery|Westpac|SECO|KOF|Manufacturing Sales|Industrial Product|Raw Materials|"
                      r"Claimant|Earnings|Trade|Housing|Building|Tertiary|Household Spending|Jobs|Employment|Wage|Retail|Spending", re.I)
ECO_SKIP = re.compile(r"Auction|Announcement|Speaks|Market Reflections|Market Focus|Balance Sheet|Money Supply|Reserve Settlement|Rig Count|EIA |API Weekly|MBA ", re.I)


def eco_txt(x):
    return _html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", x or ""))).strip()


def eco_num(x):
    m = re.search(r"-?\d[\d,]*(?:\.\d+)?", (x or "").replace("−", "-"))
    if not m:
        return None
    v = float(m.group(0).replace(",", ""))
    if re.search(r"\d\s*K\b", x):
        v *= 1000
    elif re.search(r"\d\s*M\b", x):
        v *= 1e6
    elif re.search(r"\d\s*B\b", x):
        v *= 1e9
    return v


def eco_page(fid):
    h = http("eco_%s.html" % fid, ECO_BASE + "byevent?fid=%s&year=%s&lid=0" % (fid, NOW.year), tries=2, timeout=20)
    if "No Event Identifier" in h[:400]:
        raise ValueError("fiche introuvable")
    name = re.sub(r"^[^:]{2,30} : ", "", eco_txt((re.search(r'class="econo-reportname"[^>]*>(.*?)<span', h, re.S) or [None, ""])[1]))
    rel = re.search(r"Released On (\d+)/(\d+)/(\d{4}) (\d+):(\d+):\d+ (AM|PM)(?: For ([^<\n]+))?", h)
    d = None
    if rel:
        mo, dy, yr, hh, mi, ap = int(rel.group(1)), int(rel.group(2)), int(rel.group(3)), int(rel.group(4)), int(rel.group(5)), rel.group(6)
        hh = hh % 12 + (12 if ap == "PM" else 0)
        try:
            from zoneinfo import ZoneInfo
            d = datetime(yr, mo, dy, hh, mi, tzinfo=ZoneInfo("America/New_York")).astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
        except Exception:
            d = datetime(yr, mo, dy, hh, mi, tzinfo=timezone(timedelta(hours=-5))).astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    rows = []
    tb = re.search(r'class="actual_consensus_box event_values">(.*?)</table>', h, re.S)
    if tb:
        trs = re.findall(r"<tr[^>]*>(.*?)</tr>", tb.group(1), re.S)
        head = [eco_txt(c).lower() for c in re.findall(r"<td[^>]*>(.*?)</td>", trs[0], re.S)] if trs else []
        for tr in trs[1:]:
            cells = [eco_txt(c) for c in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)]
            if not cells or not cells[0]:
                continue
            r = {"n": cells[0][:80]}
            for i, hd in enumerate(head):
                if i == 0 or i >= len(cells):
                    continue
                v = cells[i]
                key = {"prior": "pr", "previous": "pr", "consensus": "cs", "consensus range": "rg", "actual": "a", "revised": "rv", "prior final": "rv"}.get(hd)
                if not key or not v:
                    continue
                if key == "rg":
                    m = re.match(r"(.+?)\s+to\s+(.+)", v)
                    if m:
                        r["lo"], r["hi"] = m.group(1).strip(), m.group(2).strip()
                else:
                    r[key] = v
            rows.append(r)
    def sec(title):
        m = re.search(r'econo-sectiontitle">\s*' + title + r'\s*</span>(.*?)</div>', h, re.S)
        return eco_txt(m.group(1))[:1800] if m else ""
    return {"fid": fid, "n": name[:80], "d": d, "per": (rel.group(7).strip() if rel and rel.group(7) else "")[:30], "rows": rows,
            "hl": sec("Highlights"), "out": sec("Consensus Outlook"), "fetched": NOW.strftime("%Y-%m-%dT%H:%MZ")}


def do_econoday(data):
    prev = dict(((PREVIOUS.get("econoday") or {}).get("ev")) or {})
    fids = {}
    mon = (NOW - timedelta(days=NOW.weekday())).date()
    for wk in (mon, mon + timedelta(days=7), mon - timedelta(days=7)):  # à venir d'abord (limite de fiches par passage)
        try:
            h = http("eco_week_%s.html" % wk, ECO_BASE + "byweek?day=%d&month=%d&year=%d&lid=0" % (wk.day, wk.month, wk.year), tries=2, timeout=20)
            for m in re.finditer(r"data-country='(US|EZ|DE|FR|IT|UK|JP|CA|AU|NZ|CH|CN)'[^>]*>(?:\s*<img[^>]*>[^<]*)?<a href='byevent\?fid=(\d+)[^']*'>([^<]+)<", h):
                nm = re.sub(r"^[A-Z]{2}:\s*", "", _html.unescape(m.group(3)).strip())
                if ECO_KEEP.search(nm) and not ECO_SKIP.search(nm):
                    fids[m.group(2)] = m.group(1)
        except Exception as e:
            DIAG["econoday_week_%s" % wk] = fr_err(e)[:120]
    if not fids:
        raise ValueError("aucune publication relevée dans les semaines Econoday")
    def need(fid):
        old = prev.get(fid)
        if not old or not old.get("d"):
            return True
        age = (NOW - datetime.strptime(old["fetched"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc)).total_seconds() / 3600
        t = datetime.strptime(old["d"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc)
        if t > NOW:
            return age > 6
        since = (NOW - t).total_seconds() / 3600
        if since < 72 and (not old.get("hl") or not any(r.get("a") for r in old.get("rows") or [])):
            return (NOW - t).total_seconds() > 60
        return since < 6 and age > 1
    todo = [f for f in fids if need(f)][:90]
    errs = []
    def one(fid):
        try:
            x = eco_page(fid)
            x["cc"] = fids.get(fid) or (prev.get(fid) or {}).get("cc") or "US"
            x["c"] = ECO_CC.get(x["cc"], "USD")
            if x.get("rows") or x.get("hl"):
                prev[fid] = x
        except Exception as e:
            errs.append(fr_err(e)[:80])
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(one, todo))
    lim = (NOW - timedelta(days=40)).strftime("%Y-%m-%d")  # 40 jours : le dernier communiqué de chaque indicateur mensuel
    ev = dict((k, v) for k, v in prev.items() if v.get("d") and v["d"][:10] >= lim)
    data["econoday"] = {"ev": ev, "src": "Econoday (sondage des économistes : consensus et fourchette)", "fetched": NOW.strftime("%Y-%m-%dT%H:%MZ")}
    n_rg = sum(1 for v in ev.values() for r in v.get("rows") or [] if r.get("lo"))
    note("eco.day", "Fourchette des prévisions et composantes (Econoday, %d publications, %d fourchettes)" % (len(ev), n_rg), "daily", bool(ev) and not (todo and len(errs) == len(todo)),
         TODAY if ev else None, err="; ".join(errs[:3]) or None, url="https://global.econoday.com/byweek")


def fill_pmi(data):
    """21 déc. 2026 : PMI de S&P Global. TradingView ne donne pas leur chiffre (licence) ; Econoday publie le résultat flash et final de
    plusieurs pays. Il est repris dans le calendrier, dans les séries du tableau « Données macro » (eu_guide) et dans la mémoire des derniers
    chiffres (ffmem) ; avant, la page gardait le PMI du mois précédent. Mémoire de 13 mois : « pmi_eco »."""
    CC = {"US": ("USD", "US"), "EZ": ("EUR", "EU"), "DE": ("EUR", "DE"), "FR": ("EUR", "FR"), "IT": ("EUR", "IT"), "ES": ("EUR", "ES"), "UK": ("GBP", "GB"), "JP": ("JPY", "JP"), "AU": ("AUD", "AU"), "CA": ("CAD", "CA")}
    kind = lambda t: next((k for k in ("manufacturing", "services", "composite", "construction") if k in t.lower()), None)
    mem = dict(PREVIOUS.get("pmi_eco") or {})
    for x in ((data.get("econoday") or PREVIOUS.get("econoday") or {}).get("ev") or {}).values():
        n = x.get("n") or ""
        if "PMI" not in n or re.search(r"ISM|Chicago|CFLP|Ivey|NBS|procure", n, re.I) or x.get("cc") not in CC:
            continue
        for r in x.get("rows") or []:
            k = kind(r.get("n") or "") or (kind(n) if len(x["rows"]) == 1 else None)
            v = num(str(r.get("a") or ""))
            if k and v is not None and 20 <= v <= 80:
                pv = num(str(r.get("rv") or r.get("pr") or ""))
                mem["%s|%s|%s" % (CC[x["cc"]][1], k, x["d"][:16])] = [v, pv, num(str(r.get("cs") or ""))]
    lim = (NOW - timedelta(days=400)).strftime("%Y-%m-%d")
    mem = {k: v for k, v in mem.items() if k.split("|")[2] >= lim}
    if not mem:
        return
    data["pmi_eco"] = mem
    by = {}
    for k, v in mem.items():
        g, kd, d = k.split("|")
        by.setdefault((g, kd), []).append((datetime.strptime(d, "%Y-%m-%dT%H:%M").replace(tzinfo=timezone.utc), v))
    SKIP = re.compile(r"ISM|Chicago|CFLP|Ivey|NBS|procure|Business ?NZ|official", re.I)
    def geo(cur, t):
        m = re.match(r"\[(DE|FR|IT|ES)\]", t) or re.match(r"(German|French|Italian|Spanish)\b", t)
        if m:
            return {"German": "DE", "French": "FR", "Italian": "IT", "Spanish": "ES"}.get(m.group(1), m.group(1))
        return {"USD": "US", "EUR": "EU", "GBP": "GB", "JPY": "JP", "AUD": "AU", "CAD": "CA"}.get(cur)
    def find(g, t, d, tol):
        if "PMI" not in t or SKIP.search(t):
            return None
        return next((v for d0, v in by.get((g, kind(t)), []) if d is not None and abs((d0 - d).total_seconds()) <= tol), None)
    def when(s_):
        try:
            z = datetime.fromisoformat(str(s_).replace("Z", "+00:00"))
            return (z if z.tzinfo else z.replace(tzinfo=timezone.utc)).astimezone(timezone.utc)
        except ValueError:
            return None
    n = [0, 0, 0]
    for e in (data.get("calendar") or {}).get("events") or []:
        if e.get("a"):
            continue
        v = find(geo(e.get("c"), e.get("t") or ""), e.get("t") or "", when(e.get("d")), 1200)
        if v:
            e["a"], e["ae"] = "%g" % v[0], "robot"
            if not e.get("p") and v[1] is not None:
                e["p"] = "%g" % v[1]
            n[0] += 1
    for key, ser in ((data.get("eu_guide") or {}).get("tv") or {}).items():
        g, t = key.split("|", 1)
        for x in ser:
            v = find(g, t, when(x.get("d")), 1200) if x.get("a") is None else None
            if v:
                x["a"], n[1] = v[0], n[1] + 1
                x["p"] = v[1] if v[1] is not None else x.get("p")
    for key, x in (data.get("ffmem") or {}).items():
        cur, t = key.split("|", 1)
        g = geo(cur, t)
        if x.get("a") or "PMI" not in t or SKIP.search(t):
            continue
        v = next((v for d0, v in by.get((g, kind(t)), []) if d0.strftime("%Y-%m-%d") == x.get("d")), None)  # même jour, même pays, même indice
        if v:
            x["a"], n[2] = "%g" % v[0], n[2] + 1
            if v[1] is not None:
                x["p"] = "%g" % v[1]
    DIAG["pmi_econoday"] = "%d chiffres en mémoire ; calendrier %d, séries %d, derniers chiffres %d" % (len(mem), n[0], n[1], n[2])


def ffmem_sync(data):
    """Les chiffres ajoutés au calendrier par la 2e source (cal_econoday) vont aussi dans la mémoire des derniers chiffres."""
    mem = data.get("ffmem") or {}
    for e in (data.get("calendar") or {}).get("events") or []:
        x = mem.get("%s|%s" % (e.get("c"), e.get("t")))
        if x and e.get("a") and x.get("d") == e["d"][:10]:
            x["a"] = e["a"]


def cal_econoday(data):
    """16 déc. 2026 (« le résultat est toujours mauvais ») : 2e source des chiffres réels du calendrier. Econoday reprend les
    communiqués officiels ligne par ligne (précédent, révisé, réel). Quand Econoday a le chiffre, il passe avant TradingView ;
    il remplit aussi ce que TradingView n'a pas (PMI flash). Rapprochement strict : même pays, même heure (20 min), même
    période (m/m, y/y, q/q), même nature (sous-jacent ou non), même sujet, et précédent cohérent avec celui de Forex Factory."""
    cal = (data.get("calendar") or {}).get("events") or []
    ev = ((data.get("econoday") or PREVIOUS.get("econoday") or {}).get("ev")) or {}
    if not cal or not ev:
        return
    CC = {"EUR": "EZ", "GBP": "UK", "USD": "US", "JPY": "JP", "CAD": "CA", "AUD": "AU", "NZD": "NZ", "CHF": "CH", "CNY": "CN"}
    PER = ((r"m/m|\bmom\b|month over month|monthly|-? ?m/m", "mom"), (r"y/y|\byoy\b|year over year|annual|12-month", "yoy"), (r"q/q|\bqoq\b|quarter over quarter|quarterly", "qoq"))
    STOP = {"the", "and", "for", "index", "rate", "change", "final", "prelim", "preliminary", "revised", "flash", "german", "french", "italian", "s.a",
            "month", "over", "year", "quarter", "total", "level", "nsa", "sa"}
    SYN = ((r"\bex[\s-]*(?:vehicles?|autos?)\b", " core "), (r"\bless food (?:and|&) energy\b|\bex[\s-]*food (?:and|&) energy\b|\bexcluding food (?:and|&) energy\b", " core "),
           (r"\bconsumer price(?:s| index)?\b|\bhicp\b", " cpi "), (r"\bproducer price(?:s| index)?\b", " ppi "), (r"\bpurchasing managers'? index\b", " pmi "),
           (r"\bmanufacturing pmi\b", " manufacturing pmi "), (r"\bunemployment\b", " unemployment "), (r"\bjobless rate\b", " unemployment "),
           (r"\bnonfarm payrolls?\b", " nfp "), (r"\bnon-farm (?:employment change|payrolls?)\b", " nfp "))
    def per(t):
        t = t.lower()
        for rx, k in PER:
            if re.search(rx, t):
                return k
        return ""
    def norm(t):
        t = " " + t.lower() + " "
        for rx, k in SYN:
            t = re.sub(rx, k, t)
        for rx, _k in PER:
            t = re.sub(rx, " ", t)
        return set(w for w in re.findall(r"[a-z]{3,}", t) if w not in STOP)
    def is_core(t):
        return bool(re.search(r"(?i)\bcore\b|\bex[\s-]|excluding|less food|trimmed|median", t))
    def unit(fe):
        s_ = str(fe.get("f") or "") + " " + str(fe.get("p") or "")
        if "%" in s_:
            return "%"
        m_ = re.search(r"\d([KMBT])\b", s_)
        return m_.group(1) if m_ else ""
    def fmt(raw, fe):
        """Chiffre Econoday écrit comme Forex Factory (même unité)."""
        u_ = unit(fe)
        txt = (raw or "").replace("−", "-").replace(",", "")
        m_ = re.search(r"-?\d+(?:\.\d+)?", txt)
        if not m_:
            return None
        if u_ == "%":
            return None if "%" not in txt and re.search(r"\d[KMBT]\b", txt) else m_.group(0) + "%"
        if u_ in ("K", "M", "B", "T"):
            v_ = eco_num(txt)
            if v_ is None:
                return None
            if not re.search(r"\d\s*[KMBT]\b", txt) and abs(v_) < 1000:
                return None  # Econoday sans unité, Forex Factory en milliers : pas sûr
            x_ = v_ / {"K": 1e3, "M": 1e6, "B": 1e9, "T": 1e12}[u_]
            return ("%.4g" % x_ if abs(x_) < 1e4 else "%.0f" % x_) + u_
        if "%" in txt or re.search(r"\d[KMBT]\b", txt):
            return None  # Forex Factory donne un niveau, Econoday un pourcentage ou un montant : autre chose
        return m_.group(0)
    def close(a, b, pct):
        x_, y_ = eco_num((a or "").replace("−", "-")), eco_num((b or "").replace("−", "-"))
        if x_ is None or y_ is None:
            return None
        return abs(x_ - y_) <= (max(0.25, 0.2 * max(abs(x_), abs(y_))) if pct else max(1.0, 0.12 * max(abs(x_), abs(y_))))
    filled, fixed, notes_ = 0, [], []
    for fe in cal:
        if fe.get("src"):
            continue
        try:
            ft = datetime.fromisoformat(fe["d"].replace("Z", "+00:00")).astimezone(timezone.utc)
        except Exception:
            continue
        if ft > NOW + timedelta(minutes=2) or ft < NOW - timedelta(days=9):
            continue
        pre_ = re.match(r"(german|french|italian)\b", fe["t"].lower())
        cc = {"german": "DE", "french": "FR", "italian": "IT"}[pre_.group(1)] if pre_ else CC.get(fe.get("c"))
        if not cc:
            continue
        fw, fp, fc, pct = norm(fe["t"]), per(fe["t"]), is_core(fe["t"]), unit(fe) == "%"
        if not fw:
            continue
        best = None
        for x in ev.values():
            if x.get("cc") != cc or not x.get("d"):
                continue
            try:
                xt = datetime.strptime(x["d"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc)
            except Exception:
                continue
            if abs((xt - ft).total_seconds()) > 1200:
                continue
            xn = norm(x.get("n") or "")
            for r in x.get("rows") or []:
                if not r.get("a"):
                    continue
                rn = norm(r.get("n") or "")
                rp = per(r.get("n") or "") or per(x.get("n") or "")
                # « Employment - M/M » (Australie) = « Employment Change » : une variation en nombre, pas en pourcentage
                cnt = fp == "" and rp == "mom" and unit(fe) in ("K", "M", "B") and "%" not in (r.get("pr") or "") + (r.get("cs") or "") + (r.get("a") or "")
                if (rp != fp and not cnt) or is_core(r.get("n") or "") != fc:
                    continue
                sub = fw & (xn | rn)
                if not sub:
                    continue
                if fw - (xn | rn):  # un mot du titre Forex Factory absent d'Econoday (ex. « services » contre la ligne « manufacturing »)
                    continue
                ok_p = close(fe.get("p0") or fe.get("p"), r.get("pr"), pct)
                ok_p2 = close(fe.get("p"), r.get("rv") or r.get("pr"), pct)
                if ok_p is False and ok_p2 is False:
                    continue  # précédent incompatible : autre indicateur
                a_ = fmt(r.get("a"), fe)
                if not a_:
                    continue
                sc = (len(sub), -len(rn - fw), 1 if (ok_p or ok_p2) else 0)
                if not best or sc > best[0]:
                    best = (sc, r, a_, x)
        if not best:
            continue
        _sc, r, a_, x = best
        old_a, old_s = fe.get("a") or "", fe.get("as") or ""
        if old_a and eco_num(old_a) is not None and eco_num(a_) is not None and abs(eco_num(old_a) - eco_num(a_)) > 1e-9:
            fixed.append("%s %s : %s (%s) → %s" % (fe["c"], fe["t"][:34], old_a, old_s or "FF", a_))
        fe["a"], fe["as"] = a_, "Econoday"
        fe["es"] = "%s · %s" % ((x.get("n") or "")[:40], (r.get("n") or "")[:40])
        rv = fmt(r.get("rv"), fe) if r.get("rv") else None
        if rv and rv != fe.get("p") and not re.search(r"(?i)\b(revised|final|prel\w*|flash)\b", fe["t"]):
            fe["p0"], fe["p"] = fe.get("p0") or fe.get("p") or "", rv
        filled += 1
    DIAG["cal_actuals_eco"] = filled
    if fixed:
        DIAG["cal_eco_corrige"] = " ; ".join(fixed[:10])


# ---------------------------------------------------------------- Zone euro : d'où vient l'inflation (Eurostat)
# 29 nov. 2026 : contributions officielles (en points) des grands postes à l'inflation annuelle de la zone euro
# (prc_hicp_ctr, nomenclature ECOICOP ver.2 depuis 2026 ; l'ancien prc_hicp_ctrb s'arrête en déc. 2025) et taux sur 1 an
# de chaque poste (prc_hicp_minr, RCH_A). Publié avec l'IPCH définitif (vers le 18 du mois).
HICP_CODES = ["TOTAL", "NRG", "ELC_GAS", "FUEL", "FOOD", "FOOD_P", "FOOD_NP", "IGD_NNRG", "SERV", "SERV_HOUS", "SERV_TRA", "SERV_REC", "SERV_COM", "SERV_MSC", "TOT_X_NRG_FOOD",
              "CP01", "CP02", "CP03", "CP04", "CP05", "CP06", "CP07", "CP08", "CP09", "CP10", "CP11", "CP12", "CP13"]


def eurostat_series(ds, extra):
    q = [("format", "JSON"), ("lang", "EN"), ("geo", "EA"), ("sinceTimePeriod", (NOW - timedelta(days=430)).strftime("%Y-%m"))] + extra
    q += [("coicop18", c) for c in HICP_CODES]
    j = json.loads(http("eurostat_%s.json" % ds, "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/%s?" % ds + urllib.parse.urlencode(q), tries=2, timeout=40))
    dim = j["dimension"]; ids = j["id"]; size = j["size"]; val = j.get("value") or {}
    cc = dim["coicop18"]["category"]; tt = dim["time"]["category"]["index"]
    times = sorted(tt, key=lambda k: tt[k])
    mult = [1] * len(ids)
    for i in range(len(ids) - 2, -1, -1):
        mult[i] = mult[i + 1] * size[i + 1]
    out, lab = {}, {}
    for code, ci in cc["index"].items():
        lab[code] = cc["label"].get(code, code)
        pts = []
        for t in times:
            pos = {"coicop18": ci, "time": tt[t]}
            k = sum(pos.get(d, 0) * mult[i] for i, d in enumerate(ids))
            v = val.get(str(k))
            if v is not None:
                pts.append([t, v])
        if pts:
            out[code] = pts[-14:]
    return out, lab


def do_hicp_ez(data):
    try:
        ctr, lab = eurostat_series("prc_hicp_ctr", [("unit", "PC_PNT")])
        rate, lab2 = eurostat_series("prc_hicp_minr", [("unit", "RCH_A")])
        lab.update(lab2)
        if not ctr or not rate:
            raise ValueError("séries vides")
        last = max(v[-1][0] for v in ctr.values())
        data["hicp_ez"] = {"ctr": ctr, "rate": rate, "lab": lab, "asof": last, "src": "Eurostat (prc_hicp_ctr, prc_hicp_minr)"}
        note("eurostat.hicp_ctr", "Zone euro : contributions des postes à l'inflation (Eurostat)", "monthly", True, last + "-01",
             url="https://ec.europa.eu/eurostat/databrowser/view/prc_hicp_ctr/default/table")
    except Exception as e:
        note("eurostat.hicp_ctr", "Zone euro : contributions des postes à l'inflation (Eurostat)", "monthly", False, err=e,
             url="https://ec.europa.eu/eurostat/databrowser/view/prc_hicp_ctr/default/table")


# ---------------------------------------------------------------- Journal géopolitique (29 nov. 2026)
# Demande de l'utilisateur (reconstruction de la page Géopolitique) : un journal de 90 jours des titres liés à la
# géopolitique, pris seulement chez les agences et médias professionnels (Reuters, Bloomberg, AP, BBC…) et chez des
# sources officielles (ONU, Département d'État, Maison-Blanche, Conseil de l'UE, Commission européenne, Affaires étrangères
# britanniques). Sans doublon (même lien ou même titre). Publié à part dans data/geo-journal.json (lu par la seule page
# Géopolitique), pour ne pas alourdir macro.json. Le site regroupe ces titres en dossiers et calcule leur statut.
GEO_OFFICIAL = [("ONU", "https://news.un.org/feed/subscribe/en/news/topic/peace-and-security/feed/rss.xml"),
                ("Département d'État (États-Unis)", "https://www.state.gov/rss-feed/press-releases/feed/"),
                ("Maison-Blanche", "https://www.whitehouse.gov/news/feed/"),
                ("Conseil de l'UE", "https://www.consilium.europa.eu/en/rss/pressreleases.ashx"),
                ("Commission européenne", "https://ec.europa.eu/commission/presscorner/api/rss?language=en"),
                ("Affaires étrangères (Royaume-Uni)", "https://www.gov.uk/search/news-and-communications.atom?organisations%5B%5D=foreign-commonwealth-development-office")]
GEO_MAR = [("gCaptain", "https://gcaptain.com/feed/"),
           ("Maritime Executive", "https://maritime-executive.com/articles.rss"), ("Hellenic Shipping News", "https://www.hellenicshippingnews.com/feed/")]
GEO_MRX = re.compile(r"\b(attack\w*|strikes?|struck|seiz\w*|detain\w*|board(ed|ing)|houthis?|hormuz|red sea|bab.el.mandeb|suez|black sea|baltic|sanction\w*|shadow fleet|dark fleet|"
                     r"navy|naval|warships?|pira\w*|hijack\w*|drones?|missiles?|mines?|blockade|jamming|spoofing|gps interference|gnss|ukmto|jmic|escort\w*|convoy\w*|war.risk|"
                     r"iran\w*|russia\w*|ukrain\w*|taiwan\w*|coast guard|south china sea|arctic|explosion|fire|sinking|sank|collision|crew (killed|missing|kidnapped))\b", re.I)
GEO_PRO = re.compile(r"^(Reuters|Bloomberg|AP |AP$|BBC|The Guardian|Al Jazeera|DW|France 24|NPR|CNBC|Financial Times|AFP|Associated Press)")
GEO_RX = re.compile(r"\b(war|wars|military|army|navy|missiles?|strikes?|attacks?|drones?|troops|soldiers|ceasefire|truce|peace (talks|deal|plan)|sanctions?|tariffs?|trade (war|deal|talks|truce)|"
                    r"export (controls?|ban|curbs?)|import ban|embargo|blockade|strait|hormuz|red sea|houthis?|nato|nuclear|invasion|invade|border|coup|insurgents?|rebels?|militants?|"
                    r"terror\w*|hostages?|annex\w*|occupied|shelling|airstrikes?|warships?|naval|blockade|seized?|seizure|pipeline|tankers?|shipping|chokepoint|rare earths?|critical minerals?|"
                    r"semiconductors?|chips? (export|curbs|ban)|opec\+?|oil (supply|output|exports?)|gas (supply|exports?)|lng|iran\w*|israel\w*|gaza|hezbollah|lebanon|yemen|syria\w*|iraq\w*|"
                    r"ukrain\w*|russia\w*|kremlin|putin|zelensky\w*|china|chinese|beijing|taiwan\w*|xi jinping|north korea\w*|pyongyang|south china sea|venezuela\w*|maduro|cuba|"
                    r"india|pakistan|kashmir|afghan\w*|sahel|sudan\w*|niger|mali|libya\w*|ethiopia\w*|somali\w*|congo|arctic|greenland|baltic|black sea|kazakh\w*|azerbaijan\w*|armenia\w*|georgia\b|"
                    r"security council|un general assembly|g7|g20|summit|foreign minister|secretary of state|diplomat\w*|embassy|ambassador|elections?|protests?|"
                    r"guerre|frappes?|missiles?|armée|soldats|cessez-le-feu|sanctions?|droits de douane|douanes?|embargo|blocus|détroit|otan|nucléaire|frontière|coup d.état|rebelles|"
                    r"terroris\w*|otages?|pétrolier|oléoduc|terres rares|semi-conducteurs|opep|sommet|diplomat\w*|ambassad\w*|élections?|manifestations?)\b", re.I)


def do_geo_journal(data):
    path = os.path.join(os.path.dirname(os.path.abspath(OUT)), "geo-journal.json")
    old = []
    try:
        with open(path, encoding="utf-8") as f:
            old = (json.load(f) or {}).get("it") or []
    except Exception:
        old = []
    new, errs = [], []

    def one(feed):
        name, url = feed
        try:
            its = parse_feed(http("geoj_%s.xml" % re.sub(r"\W+", "_", name)[:30], url, tries=2, timeout=25))
            n = 0
            for it in its:
                txt = (it.get("t") or "") + " " + (it.get("x") or "")
                if it.get("ts") and GEO_RX.search(txt):
                    with LOCK:
                        new.append({"t": it["t"], "l": it.get("l") or "", "src": name, "ts": it["ts"], "o": 1, "x": (it.get("x") or "")[:300]})
                    n += 1
            note("geoj." + re.sub(r"\W+", "_", name)[:24], "Sources officielles : " + name, "daily", True, TODAY, url=url)
        except Exception as e:
            errs.append(name)
            note("geoj." + re.sub(r"\W+", "_", name)[:24], "Sources officielles : " + name, "daily", False, err=e, url=url)
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(one, GEO_OFFICIAL))

    def mar(feed):  # presse maritime professionnelle : seulement sécurité, sanctions, incidents
        name, url = feed
        try:
            its = parse_feed(http("geom_%s.xml" % re.sub(r"\W+", "_", name)[:30], url, tries=2, timeout=25))
            for it in its:
                if it.get("ts") and GEO_MRX.search((it.get("t") or "") + " " + (it.get("x") or "")[:300]):
                    with LOCK:
                        new.append({"t": it["t"], "l": it.get("l") or "", "src": name, "ts": it["ts"], "m": 1, "x": (it.get("x") or "")[:300]})
            note("geom." + re.sub(r"\W+", "_", name)[:24], "Presse maritime : " + name, "daily", True, TODAY, url=url)
        except Exception as e:
            note("geom." + re.sub(r"\W+", "_", name)[:24], "Presse maritime : " + name, "daily", False, err=e, url=url)
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(mar, GEO_MAR))

    # Sites officiels qui refusent les serveurs de GitHub (CENTCOM, MARAD) et UKMTO : lus par Google Actualités (lien vers la page d'origine).
    def gnews(feed):
        name, q, off = feed[:3]
        keep = len(feed) > 3  # presse maritime lue par Google Actualités : garder son propre nom
        url = "https://news.google.com/rss/search?q=" + urllib.parse.quote(q) + "&hl=en-US&gl=US&ceid=US:en"
        try:
            its = parse_feed(http("geogn_%s.xml" % re.sub(r"\W+", "_", name)[:20], url, tries=2, timeout=25))
            lim = (NOW - timedelta(days=21)).strftime("%Y-%m-%dT%H:%MZ")
            n = 0
            for it in its:
                t = it.get("t") or ""
                m = re.match(r"^(.*) - ([^-]{2,60})$", t)
                title, outlet = (m.group(1).strip(), m.group(2).strip()) if m else (t, "")
                if not it.get("ts") or it["ts"] < lim or re.match(r"^(PUBLIC RELEASES|Press Releases?|News)\b", title, re.I):
                    continue
                if not off and not GEO_MRX.search(title):
                    continue
                with LOCK:
                    new.append({"t": title, "l": it.get("l") or "", "src": name if (off or keep) else (outlet or "presse") + " (cite " + name + ")", "ts": it["ts"], "gn": 0 if keep else 1,
                                ("o" if off else "m"): 1, "x": (it.get("x") or "")[:200]})
                n += 1
            note("geogn." + re.sub(r"\W+", "_", name)[:20], "Via Google Actualités : " + name, "daily", True, TODAY, url=url)
        except Exception as e:
            note("geogn." + re.sub(r"\W+", "_", name)[:20], "Via Google Actualités : " + name, "daily", False, err=e, url=url)
    for f in (("CENTCOM (armée américaine)", "site:centcom.mil", True), ("MARAD (États-Unis)", "site:maritime.dot.gov", True), ("UKMTO", "UKMTO incident vessel", False), ("Splash247", "site:splash247.com", False, True)):
        gnews(f)
        time.sleep(1.5)
    for it in (data.get("flash") or []):  # titres des agences et médias pro relevés par le bloc « flash »
        src = it.get("src") or ""
        if GEO_PRO.search(src) and it.get("ts") and GEO_RX.search((it.get("t") or "") + " " + (it.get("x") or "")):
            new.append({"t": it.get("t"), "l": it.get("l") or "", "src": src, "ts": it["ts"], "x": (it.get("x") or "")[:300]})
    lim = (NOW - timedelta(days=90)).strftime("%Y-%m-%dT%H:%MZ")
    seen_l, seen_t, out = set(), set(), []
    for it in sorted(old + new, key=lambda x: x.get("ts") or "", reverse=True):
        if (it.get("ts") or "") < lim or (it.get("ts") or "") > (NOW + timedelta(hours=2)).strftime("%Y-%m-%dT%H:%MZ"):
            continue
        kt = re.sub(r"[^a-z0-9]", "", (it.get("t") or "").lower())[:90]
        if (it.get("l") and it["l"] in seen_l) or kt in seen_t:
            continue
        seen_l.add(it.get("l")); seen_t.add(kt); out.append(it)
    out = out[:6000]
    data["geo_journal"] = {"generated": NOW.strftime("%Y-%m-%dT%H:%MZ"), "since": (out[-1]["ts"] if out else None), "n": len(out), "it": out,
                           "src": "agences et médias professionnels (Reuters, Bloomberg, AP, BBC, Guardian, Al Jazeera, DW, France 24, NPR, CNBC) et sources officielles"}
    note("geo.journal", "Journal géopolitique : %d titres pro et officiels sur 90 jours" % len(out), "daily", bool(out), TODAY if out else None,
         err=("sources officielles en panne : " + ", ".join(errs)) if errs and not out else None)


# ---------------------------------------------------------------- Navires en direct (AIS, aisstream.io) — 29 nov. 2026
# Le robot écoute le flux AIS public d'aisstream.io pendant ~75 s à chaque passage, seulement dans des zones choisies
# (détroits, mer Noire, Baltique, Arctique). La clé (secret GitHub AISSTREAM_API_KEY) reste côté robot : jamais sur le site.
# Positions RÉELLES (émises par les navires, captées par des stations à terre) ; la couverture dépend des stations :
# une zone sans station peut sembler vide. Publié à part dans data/ais.json.
# Clé ajoutée par l'utilisateur le 29 nov. 2026 (secret GitHub, rangé dans macro-forex le 29 nov. au soir).
AIS_ZONES = [
    ("hormuz", "Détroit d'Ormuz", [[25.2, 55.4], [27.2, 57.6]]),
    ("fujairah", "Golfe d'Oman (Fujaïrah, attente)", [[24.0, 56.2], [25.4, 58.0]]),
    ("bab", "Bab el-Mandeb", [[11.8, 42.6], [13.4, 44.0]]),
    ("suez", "Canal de Suez", [[29.8, 32.2], [31.4, 32.7]]),
    ("malacca", "Détroit de Singapour (Malacca)", [[1.0, 103.4], [1.6, 104.5]]),
    ("taiwan", "Détroit de Taïwan", [[23.0, 118.8], [25.3, 120.6]]),
    ("bosph", "Bosphore", [[40.95, 28.9], [41.25, 29.15]]),
    ("darda", "Dardanelles", [[40.0, 26.15], [40.45, 26.75]]),
    ("novo", "Mer Noire : Novorossiisk", [[44.5, 37.6], [44.8, 38.0]]),
    ("odesa", "Mer Noire : Odessa", [[46.2, 30.6], [46.65, 31.1]]),
    ("kerch", "Détroit de Kertch", [[44.95, 36.35], [45.45, 36.8]]),
    ("gib", "Détroit de Gibraltar", [[35.8, -5.9], [36.2, -5.2]]),
    ("panama", "Canal de Panama", [[8.85, -79.95], [9.45, -79.5]]),
    ("dover", "Pas de Calais", [[50.85, 1.2], [51.2, 1.75]]),
    ("primorsk", "Baltique : golfe de Finlande (Primorsk, Oust-Louga)", [[59.5, 27.8], [60.5, 29.2]]),
    ("danish", "Baltique : Grand Belt et Øresund", [[54.9, 10.7], [56.2, 12.8]]),
    ("murmansk", "Arctique : Mourmansk", [[68.8, 32.8], [69.4, 33.8]]),
    ("bering", "Arctique : détroit de Béring", [[64.8, -170.5], [66.6, -167.5]]),
    ("cape", "Cap de Bonne-Espérance", [[-35.2, 17.6], [-33.6, 20.2]]),
]


def ws_listen(host, path, first_msg, seconds):
    """Petit client WebSocket (bibliothèque standard) : envoie un message puis lit pendant `seconds` secondes."""
    import base64, socket, ssl, struct
    raw = socket.create_connection((host, 443), timeout=30)
    ctx = ssl.create_default_context()
    ctx.set_alpn_protocols(["http/1.1"])  # sans cela le serveur d'aisstream ne répond pas à la poignée de main
    sk = ctx.wrap_socket(raw, server_hostname=host)
    key = base64.b64encode(os.urandom(16)).decode()
    sk.sendall(("GET %s HTTP/1.1\r\nHost: %s\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: %s\r\n"
                "Sec-WebSocket-Version: 13\r\nOrigin: https://aisstream.io\r\nUser-Agent: Mozilla/5.0 (compatible; macro-forex-robot)\r\n\r\n" % (path, host, key)).encode())
    buf = b""
    while b"\r\n\r\n" not in buf:
        c = sk.recv(4096)
        if not c:
            raise ValueError("connexion fermée pendant la poignée de main")
        buf += c
    head, buf = buf.split(b"\r\n\r\n", 1)
    line = head.split(b"\r\n")[0].decode("latin-1")
    if " 101" not in line:
        raise ValueError("refus du serveur : " + line[:60])

    def send(op, payload):
        mask, n = os.urandom(4), len(payload)
        hdr = bytes([0x80 | op]) + (bytes([0x80 | n]) if n < 126 else bytes([0x80 | 126]) + struct.pack(">H", n) if n < 65536 else bytes([0x80 | 127]) + struct.pack(">Q", n))
        sk.sendall(hdr + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(payload)))

    def frame(b):
        if len(b) < 2:
            return None
        n, i = b[1] & 0x7F, 2
        if n == 126:
            if len(b) < 4:
                return None
            n, i = struct.unpack(">H", b[2:4])[0], 4
        elif n == 127:
            if len(b) < 10:
                return None
            n, i = struct.unpack(">Q", b[2:10])[0], 10
        mk = None
        if b[1] & 0x80:
            mk, i = b[i:i + 4], i + 4
        if len(b) < i + n:
            return None
        pl = b[i:i + n]
        if mk:
            pl = bytes(x ^ mk[j % 4] for j, x in enumerate(pl))
        return b[0] & 0x0F, bool(b[0] & 0x80), pl, i + n
    send(1, first_msg.encode())
    sk.settimeout(3)
    end, msgs, frag = time.time() + seconds, [], b""
    while time.time() < end:
        fr = frame(buf)
        if fr is None:
            try:
                c = sk.recv(65536)
            except socket.timeout:
                continue
            if not c:
                break
            buf += c
            continue
        op, fin, pl, used = fr
        buf = buf[used:]
        if op == 9:
            send(10, pl)
        elif op == 8:
            if not msgs:
                raise ValueError("connexion fermée par le serveur : " + pl[2:].decode("utf-8", "replace")[:80])
            break
        elif op in (0, 1, 2):
            frag += pl
            if fin:
                msgs.append(frag)
                frag = b""
    try:
        sk.close()
    except Exception:
        pass
    return msgs


def ais_kind(t):
    try:
        t = int(t)
    except Exception:
        return "?"
    return "tk" if 80 <= t <= 89 else "cg" if 70 <= t <= 79 else "pa" if 60 <= t <= 69 else "mil" if t == 35 else "fi" if t == 30 else "ot"


def do_ais(data):
    lab = "Navires en direct dans les détroits (AIS, aisstream.io)"
    key = os.environ.get("AISSTREAM_API_KEY", "").strip()
    if not key:
        note("ais.stream", lab, "intraday", False, err="clé absente : le robot ne trouve aucun secret GitHub nommé AISSTREAM_API_KEY (dépôt > Settings > Secrets and variables > Actions > Repository secrets)", url="https://aisstream.io/")
        return
    path = os.path.join(os.path.dirname(os.path.abspath(OUT)), "ais.json")
    old = {}
    try:
        with open(path, encoding="utf-8") as f:
            old = json.load(f) or {}
    except Exception:
        old = {}
    try:
        sub = json.dumps({"APIKey": key, "BoundingBoxes": [z[2] for z in AIS_ZONES],
                          "FilterMessageTypes": ["PositionReport", "StandardClassBPositionReport", "ShipStaticData"]})
        t0 = time.time()
        msgs, last = None, None
        for essai in range(3):  # le serveur d'aisstream répond de façon irrégulière : jusqu'à trois tentatives
            try:
                msgs = ws_listen("stream.aisstream.io", "/v0/stream", sub, int(os.environ.get("MF_AIS_SECONDS", "120")))
                break
            except Exception as e:
                last = e
                time.sleep(3)
        if msgs is None:
            raise last
        win = round(time.time() - t0)
        ty = dict((old.get("ty") or {}))
        pos, err = {}, None
        for raw in msgs:
            try:
                m = json.loads(raw.decode("utf-8", "replace"))
            except Exception:
                continue
            if isinstance(m, dict) and m.get("error"):
                err = str(m.get("error"))[:100]
                continue
            md, typ = m.get("MetaData") or {}, m.get("MessageType")
            body = (m.get("Message") or {}).get(typ) or {}
            mm = str(md.get("MMSI") or body.get("UserID") or "")
            if not mm:
                continue
            if typ == "ShipStaticData":
                ty[mm] = [body.get("Type"), (body.get("Name") or md.get("ShipName") or "").strip()[:24], (body.get("Destination") or "").strip()[:20], TODAY, str(body.get("ImoNumber") or "")]
                continue
            lat, lon = md.get("latitude"), md.get("longitude")
            if not isinstance(lat, (int, float)) or not isinstance(lon, (int, float)) or abs(lat) > 90 or abs(lon) > 180:
                continue
            pos[mm] = [round(lat, 4), round(lon, 4), body.get("Sog"), body.get("Cog"), body.get("NavigationalStatus"), (md.get("ShipName") or "").strip()[:24], NOW.strftime("%Y-%m-%dT%H:%MZ")]
        if err and not pos:
            raise ValueError("aisstream : " + err)
        # navires vus au relevé précédent (moins de 100 min ; un relevé par heure depuis le 21 déc. 2026) gardés avec leur vraie heure
        lim = (NOW - timedelta(minutes=100)).strftime("%Y-%m-%dT%H:%MZ")
        for v in old.get("v") or []:
            mm = str(v[0])
            if mm not in pos and (v[7] or "") >= lim:
                pos[mm] = [v[1], v[2], v[3], v[4], v[9], v[6], v[7]]
        zones, vs = {}, []
        for zid, fr, b in AIS_ZONES:
            zones[zid] = {"fr": fr, "b": b, "n": 0, "tk": 0, "cg": 0, "pa": 0, "mil": 0, "ot": 0, "stop": 0, "tkstop": 0}
        for mm, p_ in pos.items():
            lat, lon = p_[0], p_[1]
            zid = next((z[0] for z in AIS_ZONES if z[2][0][0] <= lat <= z[2][1][0] and z[2][0][1] <= lon <= z[2][1][1]), None)
            if not zid:
                continue
            t_ = (ty.get(mm) or [None])[0]
            k = ais_kind(t_)
            z = zones[zid]
            z["n"] += 1
            z[k if k in z else "ot"] += 1
            stop = isinstance(p_[2], (int, float)) and p_[2] < 0.5
            if stop:
                z["stop"] += 1
                if k == "tk":
                    z["tkstop"] += 1
            name = p_[5] or (ty.get(mm) or [None, ""])[1]
            vs.append([int(mm) if mm.isdigit() else mm, p_[0], p_[1], p_[2], p_[3], t_, name, p_[6], zid, p_[4], (ty.get(mm) or [None, "", ""])[2]])
        # liste bornée par zone (les comptes portent sur tous les navires)
        per, out_v = {}, []
        for v in sorted(vs, key=lambda x: x[7], reverse=True):
            per[v[8]] = per.get(v[8], 0) + 1
            if per[v[8]] <= 160:
                out_v.append(v)
        keep = sorted(ty.items(), key=lambda kv: kv[1][3] if len(kv[1]) > 3 else "", reverse=True)[:9000]
        S = PREVIOUS.get("sdn_vessels") or {}
        sanc = []
        for v in vs:
            mm, imo_ = str(v[0]), ((ty.get(str(v[0])) or [None] * 5) + [None] * 5)[4]
            hit = (S.get("mmsi") or {}).get(mm) or ((S.get("imo") or {}).get(imo_) if imo_ and imo_ != "0" else None)
            if hit:
                v.append([hit[0], hit[1]])
                sanc.append({"mmsi": mm, "n": hit[0], "prog": hit[1], "zone": v[8], "zf": zones[v[8]]["fr"], "lat": v[1], "lon": v[2], "ts": v[7]})
                zones[v[8]]["sanc"] = zones[v[8]].get("sanc", 0) + 1
        # navires distincts vus dans la journée (UTC), par zone ; historique de 14 jours (comptes seulement)
        day = old.get("day") or {}
        if day.get("d") != TODAY:
            hist = dict(old.get("hist") or {})
            if day.get("d"):
                hist[day["d"]] = dict((z, [len(v.get("all") or []), len(v.get("tk") or [])]) for z, v in (day.get("z") or {}).items())
            hist = dict(sorted(hist.items())[-14:])
            day = {"d": TODAY, "z": {}}
        else:
            hist = old.get("hist") or {}
        for v in vs:
            if (v[7] or "") < (NOW - timedelta(minutes=20)).strftime("%Y-%m-%dT%H:%MZ"):
                continue  # seulement les navires captés à ce passage
            zd = day["z"].setdefault(v[8], {"all": [], "tk": []})
            if v[0] not in zd["all"]:
                zd["all"].append(v[0])
            if ais_kind(v[5]) == "tk" and v[0] not in zd["tk"]:
                zd["tk"].append(v[0])
        for zid, z in zones.items():
            zd = day["z"].get(zid) or {}
            z["day_n"], z["day_tk"] = len(zd.get("all") or []), len(zd.get("tk") or [])
            y = hist.get((NOW - timedelta(days=1)).strftime("%Y-%m-%d"), {}).get(zid)
            z["yday"] = y
        ais = {"generated": NOW.strftime("%Y-%m-%dT%H:%MZ"), "win": win, "msgs": len(msgs), "zones": zones, "v": out_v, "ty": dict(keep), "day": day, "hist": hist, "sanc": sanc, "sdn_n": S.get("n"),
               "src": "aisstream.io (signaux AIS captés par des stations à terre)"}
        if not out_v:
            raise ValueError("aucun navire reçu dans les zones pendant %d s (%d messages)" % (win, len(msgs)))
        data["ais_file"] = ais
        DIAG["ais"] = {"messages": len(msgs), "navires": len(out_v), "fenetre_s": win}
        note("ais.stream", lab + " : %d navires vus" % len(out_v), "intraday", True, TODAY, url="https://aisstream.io/")
    except Exception as e:
        note("ais.stream", lab, "intraday", False, err=e, url="https://aisstream.io/")


# ---------------------------------------------------------------- Avertissements officiels de navigation (NGA, États-Unis)
def do_navwarn(data):
    out = {"asof": NOW.strftime("%Y-%m-%dT%H:%MZ"), "warn": [], "asam": []}
    ok = False
    try:
        j = json.loads(http("nga_warn.json", "https://msi.nga.mil/api/publications/broadcast-warn?output=json&status=active", timeout=40, tries=2))
        L = j.get("broadcast-warn") if isinstance(j, dict) else j
        for w in L or []:
            tx = re.sub(r"\s+", " ", str(w.get("text") or ""))
            if not re.search(r"HORMUZ|PERSIAN GULF|ARABIAN GULF|GULF OF OMAN|RED SEA|BAB EL|GULF OF ADEN|SUEZ|BLACK SEA|BOSPORUS|DARDANELLES|KERCH|AZOV|BALTIC|TAIWAN|SOUTH CHINA SEA|MALACCA|SINGAPORE|MILITARY|MISSILE|ROCKET|GUNNERY|HAZARD|GNSS|GPS|JAMMING|ATTACK|PIRACY|MINE", tx):
                continue
            out["warn"].append({"id": "%s %s/%s" % (w.get("navArea") or "", w.get("msgNumber") or "", w.get("msgYear") or ""), "area": w.get("subregion") or w.get("navArea") or "",
                                "d": str(w.get("issueDate") or "")[:24], "t": tx[:420], "by": w.get("authority") or ""})
        out["warn"] = out["warn"][:80]
        ok = True
        note("nga.warn", "Avertissements de navigation en vigueur (NGA, NAVAREA)", "daily", True, TODAY, url="https://msi.nga.mil/NavWarnings")
    except Exception as e:
        # 11 déc. 2026 : site de la NGA en panne (503, même hors GitHub) : le relais est assuré par avis radio UKHO (Royaume-Uni)
        note_state("nga.warn", "Avertissements de navigation en vigueur (NGA, NAVAREA) : site en panne, relais par avis radio UKHO (Royaume-Uni)", "daily", "partiel", TODAY, err=e, url="https://msi.nga.mil/NavWarnings")
    try:
        d0 = (NOW - timedelta(days=120)).strftime("%Y-%m-%d")
        j = json.loads(http("nga_asam.json", "https://msi.nga.mil/api/publications/asam?output=json&sort=date&minOccurDate=" + d0, timeout=40, tries=2))
        L = j.get("asam") if isinstance(j, dict) else j
        for a in (L or [])[:60]:
            out["asam"].append({"d": str(a.get("date") or "")[:10], "lat": num(a.get("latitude")), "lon": num(a.get("longitude")), "area": a.get("navArea") or "",
                                "h": a.get("hostility") or "", "v": a.get("victim") or "", "t": re.sub(r"\s+", " ", str(a.get("description") or ""))[:420], "ref": a.get("reference") or ""})
        ok = True
        note("nga.asam", "Actes hostiles contre des navires (NGA, ASAM)", "daily", True, TODAY, url="https://msi.nga.mil/Piracy")
    except Exception as e:
        # 11 déc. 2026 : site de la NGA en panne (503, même hors GitHub) : le relais est assuré par incidents UKMTO et presse maritime (Google Actualités)
        note_state("nga.asam", "Actes hostiles contre des navires (NGA, ASAM) : site en panne, relais par incidents UKMTO et presse maritime (Google Actualités)", "daily", "partiel", TODAY, err=e, url="https://msi.nga.mil/Piracy")
    if ok:
        data["navwarn"] = out


# ---------------------------------------------------------------- Incidents maritimes officiels (UKMTO, MARAD, CENTCOM) — 29 nov. 2026
# Appels simples (aucun contournement de protection) : si le site refuse les serveurs de GitHub, c'est noté en échec.
MAROFF_DIRECT = False  # 2 déc. 2026 : ces trois sites refusent toujours les serveurs de GitHub (403) ; leurs titres arrivent par Google Actualités (geogn.*)


def do_mar_official(data):
    if not MAROFF_DIRECT:
        return
    out = []
    def ukmto():
        j = json.loads(http("ukmto_all.json", "https://sc.royalnavy.mod.uk/api/ukmto/all", timeout=30, tries=1))
        L = j if isinstance(j, list) else (j.get("incidents") or j.get("data") or j.get("items") or [])
        n = 0
        for x in L[:60]:
            if not isinstance(x, dict):
                continue
            t = x.get("title") or x.get("heading") or x.get("name") or ""
            d = str(x.get("date") or x.get("incidentDate") or x.get("publishedDate") or x.get("created") or "")[:16]
            if t:
                out.append({"src": "UKMTO (Royal Navy)", "t": re.sub(r"\s+", " ", str(t))[:200], "d": d, "x": re.sub(r"<[^>]+>|\s+", " ", str(x.get("description") or x.get("summary") or ""))[:400],
                            "lat": num(x.get("latitude") or x.get("lat")), "lon": num(x.get("longitude") or x.get("lng") or x.get("lon")), "l": "https://www.ukmto.org/recent-incidents"})
                n += 1
        if not n:
            raise ValueError("format inattendu ou liste vide")
    def marad():
        h = http("marad_msci.html", "https://www.maritime.dot.gov/msci-advisories", timeout=30, tries=1)
        n = 0
        for m in re.finditer(r'href="(/msci/[^"]+)"[^>]*>\s*([^<]{8,200})<', h):
            out.append({"src": "MARAD (États-Unis)", "t": re.sub(r"\s+", " ", m.group(2)).strip(), "d": "", "l": "https://www.maritime.dot.gov" + m.group(1)})
            n += 1
            if n >= 20:
                break
        if not n:
            raise ValueError("aucun avis trouvé dans la page")
    def centcom():
        its = parse_feed(http("centcom.xml", "https://www.centcom.mil/RSS/", timeout=30, tries=1))
        n = 0
        for it in its[:30]:
            if re.search(r"houthi|red sea|hormuz|vessel|ship|tanker|maritime|naval|strait|gulf|iran|missile|drone", (it.get("t") or "") + " " + (it.get("x") or ""), re.I):
                out.append({"src": "CENTCOM (armée américaine)", "t": it.get("t"), "d": it.get("ts") or "", "l": it.get("l") or "", "x": (it.get("x") or "")[:400]})
                n += 1
        if not its:
            raise ValueError("flux vide")
    for key, lab, fn, url in (("ukmto", "Incidents maritimes UKMTO (Royal Navy)", ukmto, "https://www.ukmto.org/recent-incidents"),
                              ("marad", "Avis de sécurité maritime MARAD (États-Unis)", marad, "https://www.maritime.dot.gov/msci-advisories"),
                              ("centcom", "Communiqués CENTCOM (armée américaine)", centcom, "https://www.centcom.mil/MEDIA/PRESS-RELEASES/")):
        try:
            fn()
            note("maroff." + key, lab, "daily", True, TODAY, url=url)
        except Exception as e:
            note("maroff." + key, lab, "daily", False, err=e, url=url)
    if out:
        data["mar_off"] = {"asof": NOW.strftime("%Y-%m-%dT%H:%MZ"), "it": out[:80]}


# ---------------------------------------------------------------- Registres officiels : sanctions UE et R.-U., droits de douane (États-Unis) — 29 nov. 2026
def do_trade_reg(data):
    reg = {"asof": NOW.strftime("%Y-%m-%dT%H:%MZ")}
    try:  # Carte des sanctions de l'UE (Commission) : régimes, dernière modification, dernier acte juridique
        j = json.loads(http("eu_sanctionsmap.json", "https://www.sanctionsmap.eu/api/v1/regime", timeout=40, tries=2))
        L = []
        for r in j.get("data") or []:
            am = r.get("amendment")
            if not isinstance(am, (int, float)):
                continue
            acts = ((r.get("legal_acts") or {}).get("data") or [])
            c = ((r.get("country") or {}).get("data") or {})
            L.append({"t": r.get("specification") or "", "c": c.get("code") or "", "cn": c.get("title") or "", "d": datetime.fromtimestamp(am, timezone.utc).strftime("%Y-%m-%d"),
                      "act": (acts[-1].get("number") if acts else "") or "", "l": (acts[-1].get("url") if acts else "") or "https://www.sanctionsmap.eu/"})
        if not L:
            raise ValueError("aucun régime")
        reg["eu"] = sorted(L, key=lambda x: x["d"], reverse=True)
        note("reg.eu", "Sanctions de l'UE : %d régimes (carte officielle des sanctions)" % len(L), "monthly", True, reg["eu"][0]["d"], url="https://www.sanctionsmap.eu/")
    except Exception as e:
        note("reg.eu", "Sanctions de l'UE (carte officielle des sanctions)", "monthly", False, err=e, url="https://www.sanctionsmap.eu/")
    try:  # Royaume-Uni : avis de l'OFSI (Trésor britannique)
        its = parse_feed(http("uk_ofsi.xml", "https://www.gov.uk/search/all.atom?organisations%5B%5D=office-of-financial-sanctions-implementation&order=updated-newest", timeout=30, tries=2))
        reg["uk"] = [{"t": it.get("t"), "l": it.get("l"), "d": (it.get("ts") or "")[:10]} for it in its[:30] if it.get("t")]
        if not reg["uk"]:
            raise ValueError("flux vide")
        note("reg.uk", "Sanctions du Royaume-Uni : avis de l'OFSI", "daily", True, reg["uk"][0]["d"], url="https://www.gov.uk/government/organisations/office-of-financial-sanctions-implementation")
    except Exception as e:
        note("reg.uk", "Sanctions du Royaume-Uni : avis de l'OFSI", "daily", False, err=e, url="https://www.gov.uk/government/organisations/office-of-financial-sanctions-implementation")
    try:  # États-Unis : Journal officiel fédéral (décrets présidentiels, USTR, Commerce) sur les droits de douane
        base = "https://www.federalregister.gov/api/v1/documents.json?per_page=40&order=newest&fields%5B%5D=title&fields%5B%5D=publication_date&fields%5B%5D=html_url&fields%5B%5D=type&fields%5B%5D=agencies&fields%5B%5D=abstract"
        seen, L = set(), []
        for nm, q in (("pres", "&conditions%5Btype%5D%5B%5D=PRESDOCU&conditions%5Bterm%5D=tariff"), ("ustr", "&conditions%5Bagencies%5D%5B%5D=trade-representative-office-of-united-states"),
                      ("s232", "&conditions%5Bterm%5D=%22section+232%22"), ("hts", "&conditions%5Bterm%5D=%22harmonized+tariff+schedule%22")):
            jj = json.loads(http("fr_%s.json" % nm, base + q, timeout=30, tries=2))
            for r in jj.get("results") or []:
                if r.get("html_url") in seen:
                    continue
                seen.add(r.get("html_url"))
                L.append({"t": r.get("title"), "d": r.get("publication_date"), "l": r.get("html_url"), "ty": r.get("type"), "ag": ", ".join(a.get("name") or "" for a in (r.get("agencies") or []))[:80],
                          "x": (r.get("abstract") or "")[:300]})
        if not L:
            raise ValueError("aucun document")
        reg["us"] = sorted(L, key=lambda x: x["d"] or "", reverse=True)[:60]
        note("reg.us", "Droits de douane américains : Journal officiel fédéral (Federal Register)", "daily", True, reg["us"][0]["d"], url="https://www.federalregister.gov/")
    except Exception as e:
        note("reg.us", "Droits de douane américains : Journal officiel fédéral (Federal Register)", "daily", False, err=e, url="https://www.federalregister.gov/")
    try:  # USTR : communiqués
        its = parse_feed(http("ustr.xml", "https://ustr.gov/rss.xml", timeout=30, tries=2))
        L = sorted([{"t": it.get("t"), "l": it.get("l"), "d": (it.get("ts") or "")[:10]} for it in its if it.get("t") and it.get("ts")], key=lambda x: x["d"], reverse=True)[:30]
        if not L:
            raise ValueError("flux vide")
        reg["ustr"] = L
        note("reg.ustr", "Représentant américain au commerce (USTR) : communiqués", "daily", True, L[0]["d"], url="https://ustr.gov/")
    except Exception as e:
        note("reg.ustr", "Représentant américain au commerce (USTR) : communiqués", "daily", False, err=e, url="https://ustr.gov/")
    if len(reg) > 1:
        data["trade_reg"] = reg


# ---------------------------------------------------------------- Flux réels des gazoducs (ENTSOG, plateforme officielle européenne) — 30 nov. 2026
# Flux physique quotidien mesuré au point d'entrée dans l'Union européenne (kWh/j, converti en GWh/j). Gratuit, sans clé.
ENTSOG_PTS = [("turkstream", "ITP-00549", "bulgartransgaz", "Strandzha 2 (Bulgarie, entrée de TurkStream)"),
              ("ukrtransit", "ITP-00117", "eustream", "Velké Kapušany (Slovaquie, sortie d'Ukraine)"),
              ("yamal", "ITP-00096", "gascade", "Mallnow (Allemagne, frontière polonaise)"),
              ("nordstream", "ITP-00120", "", "Greifswald (Allemagne, arrivée de Nord Stream)"),
              ("transmed", "ITP-00093", "snam", "Mazara del Vallo (Italie, arrivée du Transmed)"),
              ("greenstream", "ITP-00074", "snam", "Gela (Italie, arrivée de Greenstream)"),
              ("medgaz", "ITP-00048", "", "Almería (Espagne, arrivée de Medgaz)"),
              ("sgc", "ITP-00008", "snam", "Melendugno (Italie, arrivée du TAP)"),
              ("balticpipe", "ITP-10009", "gaz-system", "Faxe (Danemark, Baltic Pipe vers la Pologne)")]


def do_entsog(data):
    lab = "Flux réels des gazoducs vers l'Europe (ENTSOG)"
    out, errs = {}, []
    d0, d1 = (NOW - timedelta(days=45)).strftime("%Y-%m-%d"), NOW.strftime("%Y-%m-%d")
    for gid, pk, op, label in ENTSOG_PTS:
        try:
            url = ("https://transparency.entsog.eu/api/v1/operationalData?pointKey=%s&indicator=Physical%%20Flow&periodType=day&from=%s&to=%s&timezone=CET&limit=-1" % (pk, d0, d1))
            j = json.loads(http("entsog_%s.json" % gid, url, timeout=40, tries=2))
            rows = j.get("operationalData") or j.get("operationaldata") or []
            day = {}
            for r in rows:
                if (r.get("directionKey") or "") != "entry" or (op and op not in (r.get("operatorLabel") or "").lower()):
                    continue
                v = num(r.get("value"))
                if v is None:
                    continue
                k = str(r.get("periodFrom") or "")[:10]
                day[k] = day.get(k, 0) + v / 1e6
            ser = sorted([k, round(v, 1)] for k, v in day.items())
            out[gid] = {"pt": label, "s": ser}  # série vide = le point ne publie rien (gazoduc hors service ou données absentes)
        except Exception as e:
            out[gid] = {"pt": label, "s": []}  # le point ne publie rien (ex. Nord Stream à l'arrêt) : affiché « aucune donnée publiée »
            if gid != "nordstream":
                errs.append(gid)
    if not out:
        note("entsog", lab, "daily", False, err="aucun point lu", url="https://transparency.entsog.eu/")
        return
    last = max([v["s"][-1][0] for v in out.values() if v["s"]] or [None])
    data["gasflow"] = {"asof": last, "src": "ENTSOG, plateforme de transparence (flux physique quotidien)", "p": out}
    note("entsog", lab + (" — en échec : " + ", ".join(errs) if errs else ""), "daily", True, last, url="https://transparency.entsog.eu/")


# ---------------------------------------------------------------- Partenaires commerciaux par pays (ONU Comtrade, aperçu public sans clé) — 30 nov. 2026
# Commerce total et combustibles (chapitre SH 27) par partenaire, dernière année disponible. 20 pays par passage, chacun relu tous les 30 jours.
M49_FIX = {"FRA": 251, "NOR": 579, "CHE": 757, "IND": 699, "USA": 842}  # 490 = « autres pays d'Asie non précisés » : jamais converti en Taïwan
CT_PRIO = ["USA", "CHN", "RUS", "UKR", "IRN", "ISR", "SAU", "ARE", "QAT", "IRQ", "TUR", "EGY", "DEU", "FRA", "GBR", "ITA", "ESP", "NLD", "JPN", "KOR", "IND", "TWN", "BRA", "MEX", "CAN", "AUS",
           "NOR", "KAZ", "AZE", "DZA", "LBY", "NGA", "AGO", "VEN", "COD", "ZAF", "SGP", "MYS", "IDN", "VNM", "THA", "PHL", "PAK", "KWT", "OMN", "YEM", "SYR", "LBN", "JOR", "POL", "HUN", "SVK", "CZE", "BLR", "GEO", "ARM", "CHE", "SWE", "BEL", "AUT"]


def do_comtrade(data):
    lab = "Partenaires commerciaux par pays (ONU Comtrade)"
    path = os.path.join(os.path.dirname(os.path.abspath(OUT)), "comtrade.json")
    old = {}
    try:
        with open(path, encoding="utf-8") as f:
            old = json.load(f) or {}
    except Exception:
        old = {}
    cc = dict(old.get("c") or {})
    try:
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ref", "countries.json"), encoding="utf-8") as f:
            ref = json.load(f)["c"]
    except Exception as e:
        note("comtrade", lab, "weekly", False, err="référence des pays illisible : %s" % fr_err(e))
        return
    num2a3 = {}
    for a3, c in ref.items():
        if c.get("num"):
            num2a3[int(c["num"])] = a3
    for a3, m in M49_FIX.items():
        num2a3[m] = a3
    order = CT_PRIO + sorted(k for k in ref if k not in CT_PRIO and ref[k].get("num"))
    lim = (NOW - timedelta(days=30)).strftime("%Y-%m-%d")
    todo = [a for a in order if (cc.get(a) or {}).get("at", "") < lim][:40]
    done, errs = 0, []
    for a3 in todo:
        code = M49_FIX.get(a3) or int(ref[a3]["num"])
        rec = {"at": TODAY}
        try:
            for fl in ("X", "M"):
                for cmd, key in (("TOTAL", "t"), ("27", "e")):
                    rows = []
                    for yr in (NOW.year - 2, NOW.year - 3):
                        j = json.loads(http("ct_%s_%s_%s.json" % (a3, fl, cmd), "https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=%d&period=%d&cmdCode=%s&flowCode=%s" % (code, yr, cmd, fl), timeout=30, tries=2))
                        rows = [r for r in (j.get("data") or []) if r.get("partnerCode") and (r.get("partner2Code") in (0, None)) and r.get("motCode") in (0, None) and r.get("customsCode") in ("C00", None)]
                        if rows:
                            rec["y"] = yr
                            break
                        time.sleep(0.6)
                    tot = sum(num(r.get("primaryValue")) or 0 for r in rows)
                    top = sorted(rows, key=lambda r: -(num(r.get("primaryValue")) or 0))[:8]
                    rec[key + fl.lower()] = {"tot": round(tot), "top": [[num2a3.get(int(r["partnerCode"]), str(r["partnerCode"])), round(num(r.get("primaryValue")) or 0)] for r in top]}
                    time.sleep(0.6)
            cc[a3] = rec
            done += 1
        except Exception as e:
            errs.append(a3)
            if len(errs) >= 3:
                break
    data["comtrade_file"] = {"generated": NOW.strftime("%Y-%m-%dT%H:%MZ"), "src": "ONU Comtrade (déclarations douanières, aperçu public)", "c": cc}
    note("comtrade", lab + " : %d pays relevés (%d à ce passage)" % (len(cc), done), "weekly", bool(cc), TODAY if cc else None,
         err=("en échec : " + ", ".join(errs)) if errs and not done else None, url="https://comtradeplus.un.org/")


# ---------------------------------------------------------------- Navires sous sanctions américaines (liste officielle OFAC SDN) — 30 nov. 2026
def do_sdn_vessels(data):
    lab = "Navires sous sanctions américaines (OFAC, liste SDN)"
    try:
        import csv as _csv
        raw = http_bytes("https://www.treasury.gov/ofac/downloads/sdn.csv", timeout=90).decode("latin-1")
        imo, mmsi, n = {}, {}, 0
        for r in _csv.reader(raw.splitlines()):
            if len(r) < 12 or r[2].strip().lower() != "vessel":
                continue
            txt = " ".join(r)
            name, prog, typ, flag = r[1].strip(), r[3].strip(), r[6].strip(" -0"), r[9].strip(" -0")
            m1, m2 = re.search(r"IMO (\d{7})", txt), re.search(r"MMSI (\d{9})", txt)
            rec = [name[:40], prog[:40], typ[:30], flag[:30]]
            if m1:
                imo[m1.group(1)] = rec
            if m2:
                mmsi[m2.group(1)] = rec
            n += 1
        if n < 200:
            raise ValueError("seulement %d navires lus" % n)
        data["sdn_vessels"] = {"asof": TODAY, "n": n, "imo": imo, "mmsi": mmsi}
        note("ofac.vessels", lab + " : %d navires" % n, "daily", True, TODAY, url="https://sanctionssearch.ofac.treas.gov/")
    except Exception as e:
        note("ofac.vessels", lab, "daily", False, err=e, url="https://sanctionssearch.ofac.treas.gov/")


# ---------------------------------------------------------------- Porte-avions américains (USNI Fleet and Marine Tracker, hebdomadaire) — 30 nov. 2026
USNI_REG = [("Arabian Sea", "mer d'Arabie", 16.0, 63.0), ("Gulf of Oman", "golfe d'Oman", 24.5, 58.5), ("Persian Gulf", "golfe Persique", 26.5, 52.0), ("Arabian Gulf", "golfe Persique", 26.5, 52.0),
            ("Red Sea", "mer Rouge", 20.0, 38.5), ("Gulf of Aden", "golfe d'Aden", 12.5, 47.0), ("Mediterranean", "Méditerranée", 34.5, 20.0), ("South China Sea", "mer de Chine méridionale", 14.0, 114.0),
            ("Philippine Sea", "mer des Philippines", 20.0, 130.0), ("East China Sea", "mer de Chine orientale", 29.0, 125.0), ("Sea of Japan", "mer du Japon", 40.0, 135.0), ("Western Pacific", "Pacifique ouest", 20.0, 140.0),
            ("Eastern Pacific", "Pacifique est", 25.0, -125.0), ("Indian Ocean", "océan Indien", -5.0, 75.0), ("North Sea", "mer du Nord", 56.0, 3.0), ("Norwegian Sea", "mer de Norvège", 67.0, 5.0),
            ("Caribbean", "Caraïbes", 15.0, -75.0), ("Atlantic", "Atlantique", 35.0, -50.0), ("Pacific", "Pacifique", 25.0, -150.0),
            ("Norfolk", "au port (Norfolk)", 36.95, -76.33), ("San Diego", "au port (San Diego)", 32.7, -117.2), ("Yokosuka", "au port (Yokosuka)", 35.28, 139.67), ("Bremerton", "au port (Bremerton)", 47.56, -122.63), ("Everett", "au port (Everett)", 47.98, -122.22)]


def do_usni(data):
    lab = "Porte-avions américains (USNI Fleet and Marine Tracker)"
    try:
        import html as _html
        # 7 déc. 2026 : le flux de la catégorie « fleet-tracker » est resté bloqué au 16 nov. ; le flux principal a les articles récents.
        # On prend l'article « Fleet and Marine Tracker » le plus récent des deux flux.
        best_it, best_ts = None, ""
        for fn, fu in (("usni_main.xml", "https://news.usni.org/feed"), ("usni.xml", "https://news.usni.org/category/fleet-tracker/feed")):
            try:
                for it_ in re.findall(r"<item>(.*?)</item>", http(fn, fu, timeout=40, tries=2), re.S):
                    if "Fleet and Marine Tracker" not in it_ or "<content:encoded>" not in it_:
                        continue
                    ts_ = parse_ts(re.search(r"<pubDate>(.*?)</pubDate>", it_, re.S).group(1)) or ""
                    if ts_ > best_ts:
                        best_it, best_ts = it_, ts_
                    break
            except Exception as e:
                DIAG.setdefault("usni_erreurs", []).append("%s : %s" % (fn, fr_err(e)))
        if not best_it:
            raise ValueError("aucun article Fleet and Marine Tracker dans les flux")
        it = best_it
        title = _html.unescape(re.search(r"<title>(.*?)</title>", it, re.S).group(1)).strip()
        link = re.search(r"<link>(.*?)</link>", it, re.S).group(1).strip()
        pub = parse_ts(re.search(r"<pubDate>(.*?)</pubDate>", it, re.S).group(1))
        c = re.search(r"<content:encoded><!\[CDATA\[(.*?)\]\]></content:encoded>", it, re.S).group(1)
        txt = _html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", c)))
        sents = re.split(r"(?<=[.!?])\s+", txt)
        names = sorted(set(re.sub(r"\s+", " ", m) for m in re.findall(r"USS [A-Z][\w.]*(?: [A-Z][\w.]*){0,3} \(CVN[- ]?\d+\)", txt)))
        seen, out = set(), []
        for nm in names:
            hull = re.search(r"CVN[- ]?(\d+)", nm).group(1)
            if hull in seen:
                continue
            seen.add(hull)
            best = None
            for se in sents:
                if "CVN" not in se or not re.search(r"CVN[- ]?%s\b" % hull, se):
                    continue
                if re.search(r"homeported", se, re.I):
                    continue
                verb = re.search(r"operating|underway|is in|are in|arrived|returned|departed|transit|pierside|in port|sailing|deployed", se, re.I)
                reg = next((r for r in USNI_REG if r[0].lower() in se.lower()), None)
                if reg and (verb or not best):
                    best = (reg, se.strip()[:260])
                    if verb:
                        break
            zone, la, lo = (best[0][1], best[0][2], best[0][3]) if best else (None, None, None)
            if best and zone.startswith("au port") and re.search(r"departed|left", best[1], re.I):
                zone, la, lo = "a quitté le port de " + zone[9:-1] + " (en mer)", None, None  # parti : position inconnue, pas placé sur la carte
            out.append({"n": re.sub(r"\s*\(CVN[- ]?\d+\)", "", nm), "hull": "CVN-" + hull, "zone": zone, "lat": la, "lon": lo, "ev": best[1] if best else ""})
        if not out:
            raise ValueError("aucun porte-avions trouvé dans le dernier article")
        data["usni"] = {"asof": pub[:10] if pub else TODAY, "t": title, "l": link, "c": out}
        note("usni", lab + " : %d porte-avions cités" % len(out), "weekly", True, pub[:10] if pub else TODAY, url=link)
    except Exception as e:
        note("usni", lab, "weekly", False, err=e, url="https://news.usni.org/category/fleet-tracker")


# ---------------------------------------------------------------- Thermomètre du risque géopolitique (calcul du terminal) — 30 nov. 2026
# Chaque composante est placée dans sa propre histoire d'un an (rang centile 0-100) : volatilité du pétrole (OVX), de l'or (GVZ),
# des actions (VIX), indice GPR quotidien (Caldara-Iacoviello), nombre de titres géopolitiques pro et officiels par jour. Moyenne = thermomètre.
def _pct(hist, v):
    h = [x for x in hist if isinstance(x, (int, float))]
    return round(100.0 * sum(1 for x in h if x <= v) / len(h)) if h and v is not None else None


def do_riskthermo(data):
    lab = "Thermomètre du risque géopolitique (calcul du terminal)"
    parts = []
    for sym, nm in (("^OVX", "Volatilité du pétrole (OVX)"), ("^GVZ", "Volatilité de l'or (GVZ)"), ("^VIX", "Volatilité des actions (VIX)")):
        try:
            j = json.loads(http("rt_%s.json" % sym.strip("^"), "https://query1.finance.yahoo.com/v8/finance/chart/%s?interval=1d&range=1y" % urllib.parse.quote(sym), timeout=30, tries=2, headers={"User-Agent": "Mozilla/5.0"}))
            r = j["chart"]["result"][0]
            cl = [x for x in r["indicators"]["quote"][0]["close"] if isinstance(x, (int, float))]
            if len(cl) < 100:
                raise ValueError("historique trop court")
            parts.append([nm, round(cl[-1], 2), _pct(cl, cl[-1]), datetime.fromtimestamp(r["timestamp"][-1], timezone.utc).strftime("%Y-%m-%d")])
        except Exception as e:
            parts.append([nm, None, None, None])
    try:
        gp = ((data.get("geo") or PREVIOUS.get("geo") or {}).get("gpr") or {}).get("d") or []
        hist = [x[1] for x in gp[-365:]]
        parts.append(["Indice de risque géopolitique (GPR, quotidien)", gp[-1][1], _pct(hist, gp[-1][1]), gp[-1][0]])
    except Exception:
        parts.append(["Indice de risque géopolitique (GPR, quotidien)", None, None, None])
    try:
        with open(os.path.join(os.path.dirname(os.path.abspath(OUT)), "geo-journal.json"), encoding="utf-8") as f:
            its = (json.load(f) or {}).get("it") or []
        days = {}
        for x in its:
            d = (x.get("ts") or "")[:10]
            if d:
                days[d] = days.get(d, 0) + 1
        ks = sorted(days)[1:-1]  # jours complets seulement
        last24 = sum(1 for x in its if (x.get("ts") or "") >= (NOW - timedelta(hours=24)).strftime("%Y-%m-%dT%H:%MZ"))
        if len(ks) >= 20:
            parts.append(["Titres géopolitiques pro et officiels (24 h)", last24, _pct([days[k] for k in ks], last24), TODAY])
    except Exception:
        pass
    ok = [p_ for p_ in parts if p_[2] is not None]
    if len(ok) < 3:
        note("riskthermo", lab, "intraday", False, err="moins de 3 composantes disponibles")
        return
    score = round(sum(p_[2] for p_ in ok) / len(ok))
    data["risk_thermo"] = {"asof": NOW.strftime("%Y-%m-%dT%H:%MZ"), "score": score, "parts": parts,
                           "lv": "élevé" if score >= 75 else "au-dessus de la normale" if score >= 60 else "normal" if score >= 35 else "bas"}
    note("riskthermo", lab + " : %d/100" % score, "intraday", True, TODAY)


# ---------------------------------------------------------------- Sources officielles ajoutées après l'audit du 3 déc. 2026
# Chaque source a été testée depuis GitHub par la sonde (branche sonde-rapport) avant d'être ajoutée. Niveau de fiabilité :
# 1 = source officielle (publication de l'organisme lui-même). « via » = Google Actualités quand le site refuse les robots.
GN = "https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q="
OFFICIAL_FEEDS = [
    # (identifiant, nom affiché, catégorie, adresse, via)
    ("eia", "EIA (énergie, États-Unis) : Today in Energy", "énergie", ["https://www.eia.gov/rss/todayinenergy.xml", GN + "site:eia.gov/todayinenergy+when:30d"], ""),  # 19 déc. 2026 : eia.gov refuse tout le monde depuis le 18 déc. (403, même un navigateur à Kinshasa) : titres via Google Actualités  # 7 déc. 2026 : le flux des communiqués ne publie qu'une fois par mois
    ("eiatie", "EIA : Today in Energy", "énergie", ["https://www.eia.gov/rss/todayinenergy.xml", GN + "site:eia.gov/todayinenergy+when:30d"], ""),  # 19 déc. 2026 : eia.gov refuse tout le monde depuis le 18 déc. (403, même un navigateur à Kinshasa) : titres via Google Actualités
    ("iea", "AIE (Agence internationale de l'énergie)", "énergie", GN + "site:iea.org+when:30d", "Google Actualités"),
    ("opec", "OPEP", "énergie", GN + "site:opec.org+when:30d", "Google Actualités"),
    ("iaea", "AIEA (énergie atomique, ONU)", "géopolitique", "https://www.iaea.org/feeds/topnews", ""),
    ("ocha", "OCHA / ReliefWeb (crises humanitaires, ONU)", "géopolitique", ["https://reliefweb.int/updates/rss.xml", "https://www.unocha.org/rss.xml", "https://reliefweb.int/updates/rss.xml?view=reports", GN + "site:reliefweb.int+when:7d"], ""),  # 18 déc. 2026 : la recherche Bing renvoyait un flux vide ; OCHA testé depuis GitHub (sonde)
    ("wto", "OMC (commerce mondial)", "commerce", "https://www.wto.org/library/rss/latest_news_e.xml", ""),
    ("unctad", "CNUCED (commerce et transport maritime, ONU)", "commerce", GN + "site:unctad.org+when:30d", "Google Actualités"),
]


def do_officials(data):
    old = PREVIOUS.get("officials") or []
    out, end = [], time.time() + 40
    for fid, name, cat, url, via in OFFICIAL_FEEDS:
        urls = url if isinstance(url, list) else [url]
        url = urls[0]
        via_ = via
        try:
            raw = None
            for k_, u_ in enumerate(urls):  # adresse de secours si la première renvoie une page au lieu du flux
                try:
                    raw = http("off_%s_%d.xml" % (fid, k_), u_, tries=2, timeout=25)
                    if ("<item" in raw or "<entry" in raw) and (k_ == len(urls) - 1 or parse_feed(raw)):  # 18 déc. 2026 : flux vide = adresse suivante
                        url = u_
                        break
                except Exception:
                    if k_ == len(urls) - 1:
                        raise
            via_ = via or ("Google Actualités" if "news.google.com" in url else "")  # 19 déc. 2026 : secours Google (EIA refuse tout le monde, 403)
            raw = re.sub(r"<pubDate>\s*(\d{2})-(\d{2})-(\d{2})\s+(\d{2}:\d{2})\s*</pubDate>", lambda m: "<pubDate>%s %s %s 20%s %s:00 +0100</pubDate>" % ("Mon", m.group(3), "JanFebMarAprMayJunJulAugSepOctNovDec"[3 * int(m.group(2)) - 3:3 * int(m.group(2))], m.group(1), m.group(4)), raw)  # AIEA : date « 26-12-03 06:55 » (heure de Vienne)
            got = parse_feed(raw)[:25]
            if not got:
                raise ValueError("flux vide")
            n = 0
            for g in got:
                t = re.sub(r"\s[-–]\s[^-–]{2,60}$", "", g.get("t") or "").strip() if via_ else (g.get("t") or "").strip()
                if not t or not g.get("l"):
                    continue
                l = g["l"]
                if via_ and "news.google.com" in l and time.time() < end:
                    real = gnews_resolve(l, end)
                    if real:
                        l = real
                out.append({"t": t, "l": l, "d": g.get("d"), "ts": g.get("ts"), "x": (g.get("x") or "")[:400], "src": name, "fid": fid, "cat": cat, "lvl": 1, "via": via_, "got": NOW.strftime("%Y-%m-%dT%H:%MZ")})
                n += 1
            newest = max((g.get("d") or "" for g in got), default=None)
            note("off." + fid, name + (" (via " + via_ + ")" if via_ else ""), "cbrss" if fid in ("eia", "eiatie", "opec") else "news", True, newest, url=url)  # 16 déc. 2026 : l'EIA publie « Today in Energy » de façon irrégulière (pause du 9 déc.)
        except Exception as e:
            note("off." + fid, name + (" (via " + via_ + ")" if via_ else ""), "news", False, err=e, url=url)
            out += [x for x in old if x.get("fid") == fid]  # une source en panne garde ses derniers titres
    # 7 déc. 2026 : les pages de l'OMC refusent le relais Cloudflare mais pas GitHub : le robot garde le texte des 8 derniers communiqués
    oldfull = {x.get("l"): x.get("full") for x in old if x.get("full")}
    for x in [x for x in out if x.get("fid") == "wto"][:8]:
        if oldfull.get(x["l"]):
            x["full"] = oldfull[x["l"]]
            continue
        try:
            pg = http("wto_%s.html" % re.sub(r"\W", "", x["l"])[-40:], x["l"], tries=1, timeout=25)
            i_ = pg.find('id="newsIntro"')
            if i_ < 0:
                i_ = pg.find('id="mainContent"')
            body = pg[i_:] if i_ >= 0 else pg
            j_ = body.find('class="rightCol"')
            body = body[:j_] if j_ > 0 else body
            body = re.sub(r"<script[^>]*>.*?</script>", " ", body, flags=re.S)
            ps = [strip_html(m_) for m_ in re.findall(r"<p[^>]*>(.*?)</p>", body, re.S)]
            ps = [q for q in ps if len(q) >= 60 and " | " not in q and "function" not in q][:25]
            if len(ps) >= 2:
                x["full"] = "".join("<p>" + _html.escape(q) + "</p>" for q in ps)[:9000]
        except Exception as e:
            DIAG["wto_page"] = fr_err(e)[:80]
    seen, uniq = set(), []
    for x in sorted(out, key=lambda x: x.get("ts") or x.get("d") or "", reverse=True):
        k = (x.get("l") or x["t"])[:200]
        if k not in seen:
            seen.add(k)
            uniq.append(x)
    data["officials"] = uniq[:160]


EIA_ROWS = [("Crude Oil", "Pétrole brut (total, avec la réserve)"), ("Commercial (Excluding SPR)", "Pétrole brut commercial (hors réserve)"),
            ("Strategic Petroleum Reserve (SPR)", "Réserve stratégique (SPR)"), ("Total Motor Gasoline", "Essence"),
            ("Distillate Fuel Oil", "Distillats (diesel, fioul)"), ("Kerosene-Type Jet Fuel", "Kérosène (aviation)"),
            ("Propane/Propylene", "Propane"), ("Total Stocks (Excluding SPR)", "Total des stocks (hors réserve)")]


MF_RELAY = "https://macro-agent.philippembulu1.workers.dev"  # relais Cloudflare du terminal (18 déc. 2026 : secours pour l'EIA)


def do_eia_wpsr(data):
    """Stocks pétroliers hebdomadaires américains (EIA, Weekly Petroleum Status Report, tableau 1, sans clé ; publié le mercredi)."""
    url = "https://ir.eia.gov/wpsr/table1.csv"
    try:
        try:
            txt = http("eia_wpsr1.csv", url, tries=2, timeout=30)
        except Exception as e0:  # 18 déc. 2026 : refus de l'EIA (403) : même fichier lu par le relais Cloudflare
            DIAG["eia_direct"] = fr_err(e0)[:80]
            txt = http("eia_wpsr1r.csv", MF_RELAY + "/eia?f=wpsr", tries=2, timeout=30)
        rows = list(csv.reader(io.StringIO(txt)))
        head = rows[0]
        if len(head) < 6 or head[0] != "STUB_1":
            raise ValueError("format inattendu")
        dt = lambda x: datetime.strptime(x, "%m/%d/%y").strftime("%Y-%m-%d")
        d0, d1, dy = dt(head[1]), dt(head[2]), dt(head[5])
        byname = {r[0].strip(): r for r in rows[1:] if r and len(r) >= 8}
        out = []
        for key, fr in EIA_ROWS:
            r = byname.get(key)
            if not r:
                continue
            n = lambda v: float(v.replace(",", ""))
            out.append({"k": key, "n": fr, "v": n(r[1]), "prev": n(r[2]), "ch": n(r[3]), "yago": n(r[5]), "chy": n(r[6])})
        if len(out) < 4:
            raise ValueError("lignes manquantes")
        data["eia"] = {"asof": d0, "prev": d1, "yago": dy, "unit": "millions de barils", "rows": out, "src": "EIA, Weekly Petroleum Status Report (tableau 1)", "url": "https://www.eia.gov/petroleum/supply/weekly/"}
        note("eia.wpsr", "Stocks pétroliers hebdomadaires américains (EIA)", "weekly", True, d0, url=url)
    except Exception as e:
        # 12 déc. 2026 : ir.eia.gov refuse les serveurs de GitHub (403) ; secours = page publique www.eia.gov (acceptée, sonde du 12 déc.)
        try:
            eia_from_dnav(data)
            note("eia.wpsr", "Stocks pétroliers hebdomadaires américains (EIA, page publique : fichier ir.eia.gov refusé)", "weekly", True, data["eia"]["asof"], url="https://www.eia.gov/dnav/pet/pet_stoc_wstk_dcu_nus_w.htm")
            return
        except Exception as e2:
            DIAG["eia_dnav"] = fr_err(e2)[:100]
        try:
            if eia_from_bulk(data):
                note("eia.wpsr", "Stocks pétroliers hebdomadaires américains (EIA, téléchargement officiel sans clé)", "weekly", True, data["eia"]["asof"], url=EIA_BULK + "PET.zip")
                return
        except Exception as e3:
            DIAG["eia_bulk"] = fr_err(e3)[:100]
        if PREVIOUS.get("eia"):
            data["eia"] = data.get("eia") or PREVIOUS["eia"]
            # 19 déc. 2026 : eia.gov refuse tout le monde (403) depuis le 18 déc. La dernière publication reste la plus récente
            # tant que la suivante n'est pas due (semaine close le vendredi, publiée le mercredi suivant : asof + 12 jours).
            # Panne signalée seulement si une publication attendue manque.
            try:
                due = datetime.strptime(PREVIOUS["eia"]["asof"], "%Y-%m-%d") + timedelta(days=12)
            except Exception:
                due = None
            if due and NOW.replace(tzinfo=None) < due + timedelta(hours=20):
                DIAG["eia_wpsr"] = "EIA injoignable (%s) : dernière publication gardée, la suivante est attendue le %s" % (fr_err(e)[:50], due.strftime("%Y-%m-%d"))
                note("eia.wpsr", "Stocks pétroliers hebdomadaires américains (EIA) : site de l'EIA injoignable (403), chiffres de la dernière publication (semaine du %s) ; prochaine attendue le %s" % (PREVIOUS["eia"]["asof"], due.strftime("%d/%m")), "weekly", True, PREVIOUS["eia"]["asof"], url=url)
                return
        note("eia.wpsr", "Stocks pétroliers hebdomadaires américains (EIA)", "weekly", False, err=e, url=url)


EIA_FRED = [("WCRSTUS1", "Crude Oil"), ("WCESTUS1", "Commercial (Excluding SPR)"), ("WCSSTUS1", "Strategic Petroleum Reserve (SPR)"), ("WGTSTUS1", "Total Motor Gasoline"),
            ("WDISTUS1", "Distillate Fuel Oil"), ("WKJSTUS1", "Kerosene-Type Jet Fuel"), ("WPRSTUS1", "Propane/Propylene"), ("WTESTUS1", "Total Stocks (Excluding SPR)")]


EIA_BULK = "https://www.eia.gov/opendata/bulk/"
EIA_UA = "Python-urllib/3"   # service prévu pour les programmes : le robot s'y présente comme tel (se présenter en navigateur = refus 403)


def eia_from_bulk(data):
    """27 déc. 2026 : téléchargement en bloc de l'EIA, prévu pour les programmes et sans clé (« An API key is not required to use the
    bulk download facility »). Fichier du pétrole : 55 Mo, téléchargé seulement si l'EIA l'a mis à jour depuis la dernière lecture
    (date lue dans manifest.txt, 28 ko). Renvoie True si une semaine plus récente a été trouvée."""
    man = json.loads(http("eia_manifest.json", EIA_BULK + "manifest.txt", tries=2, timeout=30, headers={"User-Agent": EIA_UA}))
    stamp = man["dataset"]["PET"]["last_updated"]
    old = PREVIOUS.get("eia") or {}
    if old.get("bulk") == stamp:
        return False
    names = {("PET.%s.W" % sid): k for sid, k in EIA_FRED}
    heads = tuple(('{"series_id":"%s"' % n).encode() for n in names)
    ser = {}
    z = zipfile.ZipFile(io.BytesIO(http_bytes(EIA_BULK + "PET.zip", timeout=60, ua=EIA_UA)))
    with z.open(z.namelist()[0]) as f:   # lu ligne par ligne : le fichier décompressé est très gros
        for l in f:
            if l.startswith(heads):
                j = json.loads(l)
                ser[names[j["series_id"]]] = sorted(("%s-%s-%s" % (d[:4], d[4:6], d[6:8]), float(v)) for d, v in j["data"] if v is not None)
                if len(ser) == len(names):
                    break
    if len(ser) < 4:
        raise ValueError("fichier EIA : séries manquantes")
    d0 = max(L[-1][0] for L in ser.values())
    if d0 <= (old.get("asof") or ""):
        data["eia"] = dict(old, bulk=stamp)
        return False
    fr, out, d1, ydate = dict(EIA_ROWS), [], None, None
    tgt = datetime.strptime(d0, "%Y-%m-%d") - timedelta(days=364)
    gap = lambda o: abs((datetime.strptime(o[0], "%Y-%m-%d") - tgt).days)
    m = lambda v: round(v / 1000.0, 1)   # milliers de barils → millions
    for _, k in EIA_FRED:
        L = ser.get(k)
        if not L or len(L) < 2 or L[-1][0] != d0:
            continue
        b = min(L, key=gap)
        ya = m(b[1]) if gap(b) <= 4 else None
        d1, ydate = L[-2][0], b[0] if ya is not None else ydate
        out.append({"k": k, "n": fr[k], "v": m(L[-1][1]), "prev": m(L[-2][1]), "ch": round((L[-1][1] - L[-2][1]) / 1000.0, 1),
                    "yago": ya, "chy": round((L[-1][1] - b[1]) / 1000.0, 1) if ya is not None else None})
    if len(out) < 4:
        raise ValueError("fichier EIA : lignes manquantes")
    data["eia"] = {"asof": d0, "prev": d1, "yago": ydate, "unit": "millions de barils", "rows": out, "bulk": stamp,
                   "src": "EIA, stocks hebdomadaires américains (téléchargement officiel)", "url": "https://www.eia.gov/petroleum/supply/weekly/"}
    return True


def eia_from_dnav(data):
    """12 déc. 2026 : secours quand ir.eia.gov refuse GitHub (403). La page publique des stocks hebdomadaires de www.eia.gov
    (6 dernières semaines, vérifiée par la sonde depuis GitHub) ; la valeur d'il y a un an vient de la page d'historique de chaque
    série, relue seulement quand une nouvelle semaine est publiée."""
    pg = http("eia_dnav.htm", "https://www.eia.gov/dnav/pet/pet_stoc_wstk_dcu_nus_w.htm", tries=2, timeout=30)
    heads = re.findall(r'<th[^>]*class="Series5"[^>]*>\s*(\d\d/\d\d/\d\d)\s*</th>', pg)
    if len(heads) < 2:
        raise ValueError("page EIA : dates introuvables")
    dt_ = lambda x: datetime.strptime(x, "%m/%d/%y").strftime("%Y-%m-%d")
    d0, d1 = dt_(heads[-1]), dt_(heads[-2])
    vals = {}
    for ch in pg.split('<tr class="DataRow">')[1:]:
        m_ = re.search(r"s=(\w+)&f=W", ch)
        v_ = re.findall(r'class="(?:DataB|Current2)">([\d,]+)<', ch)
        if m_ and len(v_) >= 2:
            vals[m_.group(1)] = [float(x.replace(",", "")) for x in v_]
    fr, prev = dict(EIA_ROWS), PREVIOUS.get("eia") or {}
    old = {r.get("k"): r for r in prev.get("rows") or []} if prev.get("asof") == d0 else {}
    out, ydate = [], prev.get("yago") if old else None
    for sid, k in EIA_FRED:
        L = vals.get(sid)
        if not L:
            continue
        v0, v1 = L[-1], L[-2]
        ya = old.get(k, {}).get("yago")
        if ya is None:
            try:   # historique complet de la série : valeur de la semaine la plus proche d'il y a un an
                h = http("eia_leaf_%s.htm" % sid, "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=%s&f=W" % sid, tries=2, timeout=30)
                pts = []
                for y_, body in re.findall(r"<td class='B6'>&nbsp;&nbsp;(\d{4})-\w{3}</td>(.*?)</tr>", h, re.S):
                    for md, v in re.findall(r"<td class='B5'>(\d\d/\d\d)&nbsp;</td>\s*<td class='B3'>([\d,]+)", body):
                        pts.append(("%s-%s-%s" % (y_, md[:2], md[3:]), float(v.replace(",", ""))))
                tgt = datetime.strptime(d0, "%Y-%m-%d") - timedelta(days=364)
                best = min(pts, key=lambda o: abs((datetime.strptime(o[0], "%Y-%m-%d") - tgt).days)) if pts else None
                if best and abs((datetime.strptime(best[0], "%Y-%m-%d") - tgt).days) <= 4:
                    ya, ydate = round(best[1] / 1000.0, 1), best[0]
            except Exception as e:
                DIAG.setdefault("eia_yago", {})[sid] = fr_err(e)[:60]
        m = lambda v: round(v / 1000.0, 1)   # milliers de barils → millions
        out.append({"k": k, "n": fr[k], "v": m(v0), "prev": m(v1), "ch": round(m(v0) - m(v1), 1), "yago": ya, "chy": round(m(v0) - ya, 1) if ya is not None else None})
    if len(out) < 4:
        raise ValueError("page EIA : lignes manquantes")
    data["eia"] = {"asof": d0, "prev": d1, "yago": ydate, "unit": "millions de barils", "rows": out,
                   "src": "EIA, stocks hebdomadaires américains (page publique www.eia.gov)", "url": "https://www.eia.gov/dnav/pet/pet_stoc_wstk_dcu_nus_w.htm"}


def do_treasury_fiscal(data):
    """Adjudications du Trésor américain (TreasuryDirect, résultats du jour) et dette fédérale (Fiscal Data), sans clé."""
    res = dict(PREVIOUS.get("ust_auct") or {})
    url = "https://www.treasurydirect.gov/TA_WS/securities/auctioned?format=json&days=30"
    try:
        j = json.loads(http("ust_auctioned.json", url, tries=2, timeout=30))
        L = []
        for x in j:
            ad = (x.get("auctionDate") or x.get("competitiveAuctionCloseDate") or "")[:10]
            y = x.get("highYield") or x.get("investmentRate") or x.get("highRate")
            if not ad or not y:
                continue
            tot, ind = num(x.get("offeringAmount") or x.get("totalAccepted")), num(x.get("indirectBiddersCompetitiveParAwarded"))
            comp = num(x.get("subtotalCompetitiveParAwardedInsideOfOfferingAmount"))  # part des « indirects » (acheteurs étrangers, fonds) dans la partie compétitive
            L.append({"d": ad, "type": x.get("securityType"), "term": (x.get("securityTerm") or "").strip(), "y": num(y), "btc": num(x.get("bidToCoverRatio")),
                      "ind": round(ind / comp * 100, 1) if ind and comp else None, "amt": round(tot / 1e9, 1) if tot else None, "cusip": x.get("cusip")})
        if not L:
            raise ValueError("aucun résultat")
        L.sort(key=lambda r: r["d"], reverse=True)
        res["auctions"] = L[:40]
        res["asof"] = L[0]["d"]
        note("ust.auctions", "Adjudications du Trésor américain : résultats (TreasuryDirect)", "daily", True, L[0]["d"], url="https://www.treasurydirect.gov/auctions/")
    except Exception as e:
        note("ust.auctions", "Adjudications du Trésor américain : résultats (TreasuryDirect)", "daily", False, err=e, url=url)
    url2 = "https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny?sort=-record_date&page%5Bsize%5D=40"
    try:
        j = json.loads(http("ust_debt.json", url2, tries=2, timeout=30))["data"]
        h = [[r["record_date"], round(float(r["tot_pub_debt_out_amt"]) / 1e12, 4)] for r in j if r.get("tot_pub_debt_out_amt")]
        if not h:
            raise ValueError("aucune donnée")
        res["debt"] = {"asof": h[0][0], "v": h[0][1], "h": list(reversed(h))}
        note("ust.debt", "Dette fédérale américaine au jour le jour (Fiscal Data)", "daily", True, h[0][0], url="https://fiscaldata.treasury.gov/datasets/debt-to-the-penny/")
    except Exception as e:
        note("ust.debt", "Dette fédérale américaine au jour le jour (Fiscal Data)", "daily", False, err=e, url=url2)
    if res:
        data["ust_auct"] = res


# ---------------------------------------------------------------- Données automatiques de « Mon biais » (7 déc. 2026)
# Remplacent des saisies manuelles : prime de Shanghai (Bourse de l'or de Shanghai, prix de référence officiel), récession
# (marché Kalshi), prime / décote en Inde et enquête des gérants BofA (chiffres relevés dans les dépêches, avec date et lien).
def yahoo_daily(sym, rng="3mo"):
    j = json.loads(http("yd_%s.json" % re.sub(r"\W", "", sym), "https://query1.finance.yahoo.com/v8/finance/chart/%s?interval=1d&range=%s" % (urllib.parse.quote(sym), rng), tries=2, timeout=20))
    r = j["chart"]["result"][0]
    return {datetime.fromtimestamp(t, timezone.utc).strftime("%Y-%m-%d"): c for t, c in zip(r["timestamp"], r["indicators"]["quote"][0]["close"]) if c}


def do_gold_extra(data):
    out = dict(PREVIOUS.get("gold_extra") or {})
    # 1. Prime de Shanghai : prix SGE (yuans par gramme, fixing de l'après-midi) converti en dollars l'once, comparé à l'or à terme COMEX du même jour
    try:
        req = urllib.request.Request("https://en.sge.com.cn/graph/DayilyJzj", data=urllib.parse.urlencode({"start": "", "end": ""}).encode(),
                                     headers={"User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded", "Referer": "https://en.sge.com.cn/data_BenchmarkPrice"})
        with urllib.request.urlopen(req, timeout=30) as r_:
            sg = json.loads(r_.read().decode("utf-8"))
        pm = {datetime.fromtimestamp(t / 1000 + 8 * 3600, timezone.utc).strftime("%Y-%m-%d"): v for t, v in (sg.get("wp") or sg.get("zp") or []) if v}  # dates SGE = minuit heure de Pékin
        cny = yahoo_daily("CNY=X")
        jh = json.loads(http("yh_gc60.json", "https://query1.finance.yahoo.com/v8/finance/chart/GC%3DF?interval=60m&range=3mo", tries=2, timeout=20))["chart"]["result"][0]
        gh = {}  # or COMEX à l'heure du fixing de l'après-midi de Shanghai (15:30 heure de Pékin = 07:30 UTC) : bougie horaire de 07:00 UTC
        for t_, c_ in zip(jh["timestamp"], jh["indicators"]["quote"][0]["close"]):
            dt_ = datetime.fromtimestamp(t_, timezone.utc)
            if c_ and dt_.hour == 7:
                gh[dt_.strftime("%Y-%m-%d")] = c_
        rows = []
        for d_ in sorted(pm):
            c_ = cny.get(d_)
            g_ = gh.get(d_)
            if c_ and g_:
                usd = pm[d_] * 31.1035 / c_
                rows.append([d_, round(usd - g_, 1), round((usd / g_ - 1) * 100, 2), pm[d_]])
        if not rows:
            raise ValueError("aucune date commune SGE / yuan / or")
        out["sge"] = {"asof": rows[-1][0], "usd": rows[-1][1], "pct": rows[-1][2], "cny_g": rows[-1][3], "h": rows[-60:],
                      "src": "Bourse de l'or de Shanghai (prix de référence de l'après-midi), yuan (Yahoo), or COMEX à la même heure (Yahoo, bougie horaire) : approximation"}
        note("gold.sge", "Prime de l'or à Shanghai (SGE, prix de référence officiel)", "daily", True, rows[-1][0], url="https://en.sge.com.cn/data_BenchmarkPrice")
    except Exception as e:
        note("gold.sge", "Prime de l'or à Shanghai (SGE, prix de référence officiel)", "daily", False, err=e, url="https://en.sge.com.cn/data_BenchmarkPrice")
    # 2. Probabilité de récession aux États-Unis (Kalshi, marchés « recession in 2026 / 2027 », règle NBER)
    try:
        rec = []
        for tk in ("KXRECSSNBER-26", "KXRECSSNBER-27"):
            m = json.loads(http("kalshi_%s.json" % tk, "https://api.elections.kalshi.com/trade-api/v2/markets/" + tk, tries=2, timeout=20))["market"]
            b, a = float(m.get("yes_bid_dollars") or 0), float(m.get("yes_ask_dollars") or 0)
            p_ = (b + a) / 2 if b and a else float(m.get("last_price_dollars") or 0)
            if p_:
                rec.append({"y": "20" + tk[-2:], "p": round(p_ * 100, 1), "t": m.get("title")})
        if not rec:
            raise ValueError("aucun prix")
        out["recession"] = {"asof": NOW.strftime("%Y-%m-%dT%H:%MZ"), "m": rec, "src": "Kalshi (marché réglementé CFTC), règle de datation NBER"}
        note("gold.recession", "Probabilité de récession US (Kalshi)", "daily", True, TODAY, url="https://kalshi.com/markets/kxrecssnber")
    except Exception as e:
        note("gold.recession", "Probabilité de récession US (Kalshi)", "daily", False, err=e, url="https://kalshi.com/markets/kxrecssnber")
    # 3. Inde : prime ou décote des négociants, relevée dans le texte de la dépêche hebdomadaire « demande d'or en Asie » (reprise gratuitement)
    try:
        got = parse_feed(http("gn_gx_inde.xml", GN + urllib.parse.quote('gold demand India (discount OR premium) when:21d'), tries=1, timeout=20))[:12]
        end, hit = time.time() + 45, None
        for g in got:
            if time.time() > end or hit:
                break
            l = g.get("l") or ""
            if "news.google.com" in l:
                l = gnews_resolve(l, end) or ""
            if not l.startswith("http"):
                continue
            try:
                page = http("gx_inde_%s.html" % re.sub(r"\W", "", l)[-40:], l, tries=1, timeout=20)
            except Exception:
                continue
            txt = re.sub(r"\s+", " ", _html.unescape(re.sub(r"<[^>]+>", " ", page)))
            for sent in re.split(r"(?<=[.!?])\s+", txt):
                if re.search(r"\bIndia", sent) and re.search(r"dealers?|jewel", sent, re.I) and re.search(r"ounce", sent, re.I) and len(sent) < 350:
                    m = re.search(r"(discount|premium)s?\b[^.$]{0,60}?\$(\d{1,3})(?:\s*(?:-|to)\s*\$?(\d{1,3}))?", sent, re.I)
                    if m:
                        v = int(m.group(3) or m.group(2))
                        hit = {"t": re.sub(r"\s[-–]\s[^-–]{2,40}$", "", g.get("t") or ""), "l": l, "d": g.get("d"), "kind": m.group(1).lower(), "v": -v if m.group(1).lower().startswith("disc") else v, "phrase": sent.strip()[:300]}
                        break
        if hit:
            out["inde"] = hit
        # la recherche a marché : sans chiffre publié récemment, la source est « vide », pas en erreur
        note("gold.inde", "Or : prime ou décote en Inde (dépêche « demande d'or en Asie », texte de l'article)" + ("" if (hit or out.get("inde")) else " : recherche faite, aucun chiffre publié ces 3 dernières semaines"), "weekly", True, (hit or out.get("inde") or {}).get("d") or TODAY, url="https://news.google.com/")  # 16 déc. 2026 : sans chiffre, date de la recherche (« en retard » à tort)
    except Exception as e:
        note("gold.inde", "Or : prime ou décote en Inde", "weekly", False, err=e, url="https://news.google.com/")
    # 4. Enquête mensuelle des gérants BofA : le « trade le plus encombré », tel que repris par la presse
    try:
        got = parse_feed(http("gn_gx_bofa.xml", GN + urllib.parse.quote('BofA "fund manager survey" "most crowded" when:45d'), tries=1, timeout=20))[:20]
        hit = None
        for g in got:
            t = re.sub(r"\s[-–]\s[^-–]{2,40}$", "", g.get("t") or "")
            m = re.search(r"(?:^|: )([A-Z][^:,;]{2,60}?) (?:is|remains|was|becomes|seen as) (?:the |still the )?(?:most crowded|most-crowded)", t) or re.search(r"most[- ]crowded trade[^:]{0,15}?(?:is|was|remains|:)\s*([^,.;]{3,50})", t, re.I)
            if m:
                hit = {"t": t, "l": g.get("l"), "d": g.get("d"), "what": m.group(1).strip(), "gold": bool(re.search(r"\bgold\b", m.group(1), re.I))}
                break
        if hit:
            out["bofa"] = hit
        note("gold.bofa", "Or : enquête des gérants BofA (trade le plus encombré, repris par la presse)", "monthly", True, (hit or out.get("bofa") or {}).get("d"), url="https://news.google.com/")
    except Exception as e:
        note("gold.bofa", "Or : enquête des gérants BofA", "monthly", False, err=e, url="https://news.google.com/")
    data["gold_extra"] = out


# ================================================================ Phase 2 des sources (7 déc. 2026)
# Chaque collecteur a été testé depuis GitHub par la sonde avant d'être ajouté. Un collecteur sans clé reste en attente
# proprement (« state » = attente_cle) sans faire échouer les autres. Aucune clé n'est jamais écrite dans les données.
def note_state(sid, label, kind, state, asof=None, err=None, url=None):
    """État d'une intégration qui n'est pas un simple succès / échec : attente de clé, licence nécessaire, partiel."""
    note(sid, label, kind, state in ("ok", "partiel"), asof, err=err, url=url)
    with LOCK:
        SOURCES[-1]["state"] = state


def strip_html(h):
    return re.sub(r"\s+", " ", _html.unescape(re.sub(r"<[^>]+>", " ", h or ""))).strip()


# ---------- Banque du Canada : API Valet (gratuite, sans clé ni compte)
BOC_SERIES = [("V39079", "rate", "Taux directeur (taux cible du financement à un jour)", " %"), ("FXUSDCAD", "usdcad", "USD/CAD (taux de change quotidien)", ""),
              ("BD.CDN.2YR.DQ.YLD", "y2", "Rendement des obligations du Canada à 2 ans", " %"), ("BD.CDN.10YR.DQ.YLD", "y10", "Rendement des obligations du Canada à 10 ans", " %")]


def do_boc_valet(data):
    out = dict(PREVIOUS.get("boc") or {})
    for sid, key, lab, unit in BOC_SERIES:
        url = "https://www.bankofcanada.ca/valet/observations/%s/json?recent=%d" % (sid, 400 if key == "rate" else 60)
        try:
            j = json.loads(http("boc_%s.json" % key, url, tries=2, timeout=25))
            obs = [(o["d"], num((o.get(sid) or {}).get("v"))) for o in j.get("observations", [])]
            obs = sorted(x for x in obs if x[1] is not None)  # l'API ne renvoie pas toujours dans l'ordre chronologique
            if not obs:
                raise ValueError("aucune observation")
            row = {"v": obs[-1][1], "asof": obs[-1][0], "label": lab, "unit": unit, "h": obs[-60:]}
            if key == "rate":  # décisions : chaque changement du taux cible, avec sa date
                dec = [[obs[i][0], obs[i][1], round(obs[i][1] - obs[i - 1][1], 2)] for i in range(1, len(obs)) if obs[i][1] != obs[i - 1][1]]
                row["dec"] = dec[-12:]
            out[key] = row
            note("boc." + key, "Banque du Canada (API Valet) : " + lab, "daily", True, obs[-1][0], url="https://www.bankofcanada.ca/valet/docs")
        except Exception as e:
            note("boc." + key, "Banque du Canada (API Valet) : " + lab, "daily", False, err=e, url="https://www.bankofcanada.ca/valet/docs")
    try:  # inflation : groupe officiel de la Banque du Canada
        j = json.loads(http("boc_cpi_grp.json", "https://www.bankofcanada.ca/valet/observations/group/CPI_MONTHLY/json?recent=13", tries=2, timeout=25))
        o = j.get("observations") or []
        v = [(x["d"], num((x.get("STATIC_TOTALCPICHANGE") or {}).get("v")), num((x.get("CPI_TRIM") or {}).get("v")), num((x.get("CPI_MEDIAN") or {}).get("v"))) for x in o]
        v = sorted(x for x in v if x[1] is not None)
        if not v:
            raise ValueError("aucune observation")
        out["cpi"] = {"v": v[-1][1], "trim": v[-1][2], "median": v[-1][3], "asof": v[-1][0], "label": "Inflation (IPC sur 12 mois, mesures préférées de la Banque)", "h": v}
        note("boc.cpi", "Banque du Canada (API Valet) : inflation et mesures préférées", "monthly", True, v[-1][0], url="https://www.bankofcanada.ca/valet/docs")
    except Exception as e:
        note("boc.cpi", "Banque du Canada (API Valet) : inflation et mesures préférées", "monthly", False, err=e, url="https://www.bankofcanada.ca/valet/docs")
    if out:
        out["src"] = "Banque du Canada, API Valet (officielle, gratuite)"
        data["boc"] = out


# ---------- Chine : communiqués officiels du Bureau national des statistiques (NBS), chiffres relevés dans le texte publié
NBS_RX = [
    ("cpi", r"Consumer Price Index", "Inflation (IPC)", r"CPI\)?\s+(increased|decreased|went up|went down|rose|fell|remained (?:flat|unchanged))\s*(?:by\s*)?([\d.]+)?\s*(?:%|percent)?\s*year on year"),
    ("ppi", r"Producer Price", "Prix à la production (PPI)", r"producer price index for industrial products \(PPI\)\s+(increased|decreased|went up|went down|rose|fell)\s*(?:by\s*)?([\d.]+)\s*(?:%|percent)\s*year on year"),
    ("pmi", r"Purchasing Managers", "PMI manufacturier officiel", r"(?:purchasing managers.? index \(PMI\) of China.s manufacturing industry|manufacturing PMI) was ([\d.]+)\s*(?:%|percent)"),
    ("nmpmi", r"Purchasing Managers", "PMI non manufacturier officiel", r"non-manufacturing business activity index was ([\d.]+)\s*(?:%|percent)"),
    ("ip", r"Industrial Production", "Production industrielle", r"value added of (?:the )?industr\w*[^.]{0,120}?(increased|decreased|grew|rose|fell)\s*(?:by\s*)?([\d.]+)\s*(?:%|percent)\s*year on year"),
    ("retail", r"Retail Sales", "Ventes au détail (cumul depuis janvier)", r"retail sales of consumer goods reached[^;]{0,100}?(up|down|increased|decreased)\s*(?:by\s*)?([\d.]+)\s*(?:%|percent)\s*year on year"),
    ("fai", r"Investment in Fixed Assets|Fixed Assets", "Investissement en capital fixe (cumul annuel)", r"investment in fixed assets[^.]{0,200}?(increased|decreased|grew|rose|fell|went down|went up)\s*(?:by\s*)?([\d.]+)\s*(?:%|percent)"),
]


def do_nbs(data):
    out = dict(PREVIOUS.get("china") or {})
    base = "https://www.stats.gov.cn/english/PressRelease/"
    try:
        idx = http("nbs_index.html", base, tries=2, timeout=40)
        links = re.findall(r'href="\./(\d{6}/t\d{8}_\d+\.html)"[^>]*>\s*(?:\d+\.)?([^<]+)<', idx)
        if not links:
            raise ValueError("liste des communiqués illisible")
        got = 0
        for key, title_rx, lab, val_rx in NBS_RX:
            hit = next(((u, t) for u, t in links if re.search(title_rx, t, re.I)), None)
            if not hit:
                continue
            u, t = hit
            url = base + u
            try:
                txt = strip_html(http("nbs_%s.html" % key, url, tries=1, timeout=40))
            except Exception as e:
                DIAG["nbs_" + key] = fr_err(e)[:80]
                continue
            m = re.search(val_rx, txt, re.I)
            if not m:
                DIAG["nbs_" + key] = "chiffre introuvable dans le communiqué"
                continue
            g = m.groups()
            if len(g) == 1:
                v = float(g[0])
            else:
                sign = -1 if re.match(r"decreas|fell|went down|down", g[0], re.I) else 1
                v = 0.0 if re.match(r"remained", g[0], re.I) else sign * float(g[1])
            pm = re.search(r"(January|February|March|April|May|June|July|August|September|October|November|December)(?: \d{4})?", t)
            pm2 = re.search(r"(20\d\d-\d\d-\d\d) \d\d:\d\d", txt)  # date et heure de publication imprimées sur la page
            pub = pm2.group(1) if pm2 else "%s-%s-%s" % (u[8:12], u[12:14], u[14:16])
            per = re.search(r"\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})", t)
            sent = txt[max(0, m.start() - 60): m.end() + 40]
            out[key] = {"v": v, "label": lab, "period": (per.group(1) + " " + per.group(2)) if per else (pm.group(0) if pm else ""), "pub": pub, "l": url, "title": t.strip(), "phrase": sent.strip()[:260]}
            got += 1
        if not got and not out:
            raise ValueError("aucun chiffre relevé")
        out["src"] = "Bureau national des statistiques de Chine (communiqués officiels en anglais)"
        data["china"] = out
        last = max((v.get("pub") for k, v in out.items() if isinstance(v, dict) and v.get("pub")), default=None)
        note_state("nbs.china", "Chine : statistiques officielles du NBS (%d indicateurs relevés à ce passage)" % got, "monthly", "ok" if got >= 4 else "partiel", last, url=base)
    except Exception as e:
        if out:
            data["china"] = out
        note("nbs.china", "Chine : statistiques officielles du NBS", "monthly", False, err=e, url=base)
    # commerce extérieur : publié par les Douanes chinoises (GACC), pas par le NBS ; site non accessible depuis GitHub (non testé positivement)


# ---------- World Gold Council : prime ou décote de l'or en Inde et en Chine (quotidien, mis à jour chaque semaine) et ETF or
def do_wgc(data):
    out = dict(PREVIOUS.get("wgc") or {})
    try:
        j = json.loads(http("wgc_prem.json", "https://fsapi.gold.org/api/v11/charts/local-gold-price-premiums?cache=false", tries=2, timeout=30))["chartData"]
        f = lambda L: [[datetime.fromtimestamp(t / 1000, timezone.utc).strftime("%Y-%m-%d"), round(v, 2)] for t, v in L if v is not None]
        ind, chn = f(j.get("india_premdisc") or []), f(j.get("china_premdisc") or [])
        if not ind and not chn:
            raise ValueError("séries vides")
        out["prem"] = {"asof": j.get("asOfDate") or (ind or chn)[-1][0], "india": ind[-120:], "china": chn[-120:], "got": NOW.strftime("%Y-%m-%dT%H:%MZ"),
                       "src": "World Gold Council, Goldhub (prime ou décote locale en USD par once)"}
        note("wgc.premium", "Or : prime ou décote en Inde et en Chine (World Gold Council, quotidien, mis à jour chaque semaine)", "weekly", True, out["prem"]["asof"], url="https://www.gold.org/goldhub/data/gold-premium")
    except Exception as e:
        note("wgc.premium", "Or : prime ou décote en Inde et en Chine (World Gold Council)", "weekly", False, err=e, url="https://www.gold.org/goldhub/data/gold-premium")
    try:
        j = json.loads(http("wgc_etf_flows.json", "https://fsapi.gold.org/api/v11/charts/etfv2/revised/flows-chart2", tries=2, timeout=30))["chartData"]
        res = {}
        for fq in ("Weekly", "Monthly"):
            ser = ((j.get("data") or {}).get(fq) or {}).get("series") or {}
            reg = {}
            for unit in ("tonnes", "usd"):
                for x in ser.get(unit) or []:
                    pts = [[datetime.fromtimestamp(t / 1000, timezone.utc).strftime("%Y-%m-%d"), v] for t, v in (x.get("data") or []) if v is not None]
                    reg.setdefault(x.get("name"), {})[unit] = pts[-26:]
            res[fq.lower()] = reg
        if not res.get("weekly"):
            raise ValueError("flux hebdomadaires absents")
        out["etf"] = {"asof": j.get("asOfDate"), "flows": res, "got": NOW.strftime("%Y-%m-%dT%H:%MZ"), "src": "World Gold Council, Goldhub (ETF or physiques, flux hebdomadaires et mensuels par région)"}
        note("wgc.etf", "Or : flux des ETF physiques par région (World Gold Council, hebdomadaire)", "weeklylag", True, j.get("asOfDate"), url="https://www.gold.org/goldhub/data/gold-etfs-holdings-and-flows")
    except Exception as e:
        note("wgc.etf", "Or : flux des ETF physiques par région (World Gold Council)", "weeklylag", False, err=e, url="https://www.gold.org/goldhub/data/gold-etfs-holdings-and-flows")
    if out:
        data["wgc"] = out


# ---------- S&P Global : communiqués PMI publics (titre, date, chiffre principal cité dans le communiqué public)
SPG_WANT = [("ez_man", r"Eurozone Manufacturing PMI$", "Zone euro : PMI manufacturier"), ("ez_ser", r"Eurozone Services PMI$", "Zone euro : PMI des services"),
            ("ez_cmp", r"Eurozone Composite PMI$", "Zone euro : PMI composite"), ("uk_man", r"UK Manufacturing PMI$", "Royaume-Uni : PMI manufacturier"),
            ("uk_ser", r"UK Services PMI$", "Royaume-Uni : PMI des services"), ("cn_man", r"China General Manufacturing PMI$", "Chine : PMI manufacturier (privé)"),
            ("cn_ser", r"China General Services PMI$", "Chine : PMI des services (privé)")]


def do_spg_pmi(data):
    out = dict(PREVIOUS.get("spg_pmi") or {})
    url = "https://www.pmi.spglobal.com/Public/Release/PressReleases"
    try:
        h = http("spg_list.html", url, tries=2, timeout=30)
        items = re.findall(r'releaseDate">([^<]+)</span>\s*<span class="releaseTitle">([^<]+)</span>\s*<span[^>]*><a href="([^"]+)"', h)
        if not items:
            raise ValueError("liste des communiqués illisible")
        got = 0
        for key, rx, lab in SPG_WANT:
            hit = next(((d_, t_, l_) for d_, t_, l_ in items if re.search(rx, _html.unescape(t_).strip(), re.I)), None)
            if not hit:
                continue
            d_, t_, l_ = hit
            dt = re.sub(r"\s+", " ", _html.unescape(d_)).strip()
            row = {"label": lab, "title": _html.unescape(t_).strip(), "l": l_, "date": dt, "v": None}
            if (out.get(key) or {}).get("l") == l_ and (out.get(key) or {}).get("v") is not None:
                out[key] = out[key]
                got += 1
                continue
            try:
                txt = strip_html(http("spg_%s.html" % key, l_, tries=1, timeout=30))
                m = re.search(r"(?:PMI|Index)[^.]{0,120}?\b(?:at|to|of|was)\s+(\d{2}\.\d)\b", txt)
                if m:
                    row["v"] = float(m.group(1))
                    row["phrase"] = txt[max(0, m.start() - 40): m.end() + 60][:240]
            except Exception as e:
                DIAG["spg_" + key] = fr_err(e)[:80]
            out[key] = row
            got += 1
        out["src"] = "S&P Global, communiqués PMI publics (les données détaillées sont sous licence)"
        data["spg_pmi"] = out
        nv = sum(1 for k, v in out.items() if isinstance(v, dict) and v.get("v") is not None)
        note_state("spg.pmi", "PMI S&P Global : communiqués publics (%d chiffres principaux relevés)" % nv, "monthly", "ok" if nv >= 4 else "partiel", TODAY, url=url)
    except Exception as e:
        note("spg.pmi", "PMI S&P Global : communiqués publics", "monthly", False, err=e, url=url)


# ---------- Sécurité maritime : avis officiels UKHO (NAVAREA I, côtes britanniques)
# 28 déc. 2026 : remplaçants gratuits des sources fermées. Pétrole mondial : rapport mensuel de l'EIA (STEO), à la place des
# rapports payants ou protégés de l'AIE et de l'OPEP. Or : prix officiel quotidien de la Banque nationale de Pologne (calculé
# d'après Londres) et moyenne mensuelle de la Banque mondiale, à la place du prix LBMA sous licence.
STEO = [("PAPR_WORLD", "sup", "Production mondiale", "M b/j"), ("PATC_WORLD", "dem", "Consommation mondiale", "M b/j"),
        ("COPR_OPEC", "opec", "Production de brut de l'OPEP", "M b/j"), ("COPR_OPECPLUS", "opecp", "Production de brut de l'OPEP+", "M b/j"),
        ("COPS_OPEC", "spare", "Capacité de réserve de l'OPEP", "M b/j"), ("PASC_OECD_T3", "oecd", "Stocks commerciaux de l'OCDE", "M barils"),
        ("BREPUUS", "brent", "Prix du Brent", "$"), ("COPR_SA", "sa", "Arabie saoudite", "M b/j"), ("COPR_IZ", "iq", "Irak", "M b/j"),
        ("COPR_IR", "ir", "Iran", "M b/j"), ("COPR_KU", "kw", "Koweït", "M b/j"), ("COPR_NI", "ng", "Nigeria", "M b/j"),
        ("COPR_LY", "ly", "Libye", "M b/j"), ("COPR_VE", "ve", "Venezuela", "M b/j")]


def do_refs(data):
    old = PREVIOUS.get("refs") or {}
    out = dict(old)
    lab, url = "Pétrole mondial : offre, demande, OPEP (EIA, rapport mensuel STEO ; à la place de l'AIE et de l'OPEP)", "https://www.eia.gov/outlooks/steo/"
    try:
        stamp = json.loads(http("eia_manifest.json", EIA_BULK + "manifest.txt", tries=2, timeout=30, headers={"User-Agent": EIA_UA}))["dataset"]["STEO"]["last_updated"]
        if (old.get("oil") or {}).get("bulk") != stamp:
            z, S = zipfile.ZipFile(io.BytesIO(http_bytes(EIA_BULK + "STEO.zip", timeout=60, ua=EIA_UA))), {}
            heads = {('{"series_id":"STEO.%s.M"' % s).encode(): (k, n, u) for s, k, n, u in STEO}
            with z.open(z.namelist()[0]) as f:
                for l in f:
                    h = next((x for x in heads if l.startswith(x)), None)
                    if h:
                        j, (k, n, u) = json.loads(l), heads[h]
                        lh = str(j.get("lastHistoricalPeriod") or "")
                        S[k] = {"n": n, "u": u, "last": "%s-%s" % (lh[:4], lh[4:6]) if len(lh) == 6 else None,
                                "h": sorted([d[:4] + "-" + d[4:6] + "-01", round(float(v), 2)] for d, v in j["data"] if v is not None and d >= str(NOW.year - 2))}
            if not all(k in S for k in ("sup", "dem", "opec", "opecp")):
                raise ValueError("séries manquantes dans le fichier")
            out["oil"] = {"asof": stamp[:10], "bulk": stamp, "s": S, "src": "EIA, Short-Term Energy Outlook", "url": url}
        note("eia.steo", lab, "monthly", True, out["oil"]["asof"], url=url)
    except Exception as e:
        note("eia.steo", lab, "monthly", False, err=e, url=url)
    g = dict(old.get("gold") or {})
    lab, url = "Or : prix officiel quotidien de la Banque nationale de Pologne (à la place du prix LBMA)", "https://nbp.pl/en/statistic-and-financial-reporting/price-of-gold/"
    try:
        P = json.loads(http("nbp_gold.json", "https://api.nbp.pl/api/cenyzlota/last/90/?format=json", tries=2, timeout=30))
        U = {x["effectiveDate"]: x["mid"] for x in json.loads(http("nbp_usd.json", "https://api.nbp.pl/api/exchangerates/rates/a/usd/last/90/?format=json", tries=2, timeout=30))["rates"]}
        h = [[x["data"], round(x["cena"] * 31.1034768 / U[x["data"]], 1)] for x in P if U.get(x["data"])]
        if len(h) < 20:
            raise ValueError("série trop courte")
        g["d"] = h
        note("nbp.gold", lab, "daily", True, h[-1][0], url=url)
    except Exception as e:
        note("nbp.gold", lab, "daily", False, err=e, url=url)
    lab, url = "Or : moyenne mensuelle officielle (Banque mondiale)", "https://www.worldbank.org/en/research/commodity-markets"
    try:
        m = re.search(r'https://thedocs\.worldbank\.org/[^"\s]+?CMO-Historical-Data-Monthly\.xlsx', http("wb_cmo.htm", url, tries=2, timeout=30))
        if not m:
            raise ValueError("fichier mensuel introuvable sur la page")
        R = xlsx_rows(http_raw("wb_cmo.xlsx", m.group(0), timeout=60), 2)
        col = next(c for r in R[:10] for c, v in r.items() if str(v).strip() == "Gold")
        h = [[r["A"][:4] + "-" + r["A"][5:7] + "-01", round(float(r[col]), 1)] for r in R if re.match(r"\d{4}M\d{2}$", str(r.get("A") or "")) and num(r.get(col))]
        g["m"] = h[-60:]
        note("wb.gold", lab, "monthly", True, h[-1][0], url=url)
    except Exception as e:
        note("wb.gold", lab, "monthly", False, err=e, url=url)
    if g:
        out["gold"] = g
    # bilans des banques centrales sans série FRED : fichier complet de la BRI, relu une fois par jour
    lab, url = "Bilans des banques centrales (BRI) : Royaume-Uni, Suisse, Canada, Australie, Nouvelle-Zélande", "https://data.bis.org/topics/CBTA"
    try:
        if (old.get("cbta") or {}).get("d") != TODAY:
            B, S = bis_bulk("WS_CBTA"), {}
            for cc, cur in (("GB", "GBP"), ("CH", "CHF"), ("CA", "CAD"), ("AU", "AUD"), ("NZ", "NZD")):
                h = [[d + "-01", round(v, 1)] for d, v in B.get("M:%s:B:XDC:%s:B" % (cc, cur), []) if re.match(r"\d{4}-\d\d$", d)]
                if len(h) > 13:
                    S[cur] = h[-49:]
            if len(S) < 5:
                raise ValueError("séries manquantes : %d sur 5" % len(S))
            out["cbta"] = {"d": TODAY, "s": S}
        note("bis.cbta", lab, "monthlylag2", True, min(h[-1][0] for h in out["cbta"]["s"].values()), url=url)
    except Exception as e:
        note("bis.cbta", lab, "monthlylag2", False, err=e, url=url)
    if out:
        data["refs"] = out


def do_ukho(data):
    url = "https://msi.admiralty.co.uk/RadioNavigationalWarnings"
    try:
        txt = strip_html(http("ukho_nav.html", url, tries=2, timeout=30))
        rows = re.findall(r"(NAVAREA I \d+/\d+|WZ \d+/\d+)\s+(\d{6} UTC \w{3} \d{2})\s+(.{10,220}?)\s+Reference for", txt)
        if not rows:
            raise ValueError("tableau des avis illisible")
        seen, out = set(), []
        for ref, dtg, desc in rows:
            if ref in seen:
                continue
            seen.add(ref)
            out.append({"ref": ref, "dtg": dtg, "t": desc.strip(), "zone": "NAVAREA I (Atlantique Nord-Est)" if ref.startswith("NAVAREA") else "Côtes du Royaume-Uni",
                        "cat": "exercice militaire ou tirs" if re.search(r"FIRING|EXERCISE|MILITARY|GUNNERY|MISSILE", desc, re.I) else "danger de navigation"})
        data["ukho"] = {"asof": TODAY, "it": out[:60], "src": "UKHO (Royaume-Uni), avis radio de navigation en vigueur"}
        note("ukho.nav", "Avis de navigation en vigueur (UKHO : NAVAREA I et côtes britanniques)", "daily", True, TODAY, url=url)
    except Exception as e:
        note("ukho.nav", "Avis de navigation en vigueur (UKHO)", "daily", False, err=e, url=url)


# ---------- Remplaçants officiels sans clé (21 déc. 2026) : UCDP (à la place d'ACLED), JODI (production, à la place des tableaux OPEP / AIE), CPB (à la place de l'OMC)
UCDP_A3 = {"Afghanistan": "AFG", "Azerbaijan": "AZE", "Bangladesh": "BGD", "Benin": "BEN", "Brazil": "BRA", "Burkina Faso": "BFA", "Burundi": "BDI", "Cameroon": "CMR", "Central African Republic": "CAF", "Chad": "TCD",
           "Colombia": "COL", "DR Congo (Zaire)": "COD", "Ecuador": "ECU", "Egypt": "EGY", "Ethiopia": "ETH", "Haiti": "HTI", "Honduras": "HND", "India": "IND", "Indonesia": "IDN", "Iran": "IRN", "Iraq": "IRQ", "Israel": "ISR",
           "Jordan": "JOR", "Kenya": "KEN", "Kuwait": "KWT", "Lebanon": "LBN", "Libya": "LBY", "Mali": "MLI", "Mexico": "MEX", "Mozambique": "MOZ", "Myanmar (Burma)": "MMR", "Niger": "NER", "Nigeria": "NGA", "Pakistan": "PAK",
           "Philippines": "PHL", "Russia (Soviet Union)": "RUS", "Saudi Arabia": "SAU", "Somalia": "SOM", "South Africa": "ZAF", "South Sudan": "SSD", "Sudan": "SDN", "Syria": "SYR", "Thailand": "THA", "Togo": "TGO",
           "Turkey": "TUR", "Uganda": "UGA", "Ukraine": "UKR", "Venezuela": "VEN", "Yemen (North Yemen)": "YEM", "United Arab Emirates": "ARE", "Qatar": "QAT", "Oman": "OMN", "Bahrain": "BHR", "Eritrea": "ERI", "Ghana": "GHA",
           "Papua New Guinea": "PNG"}
JODI_NM = {"SA": "Arabie saoudite", "US": "États-Unis", "CA": "Canada", "CN": "Chine", "BR": "Brésil", "KZ": "Kazakhstan", "NO": "Norvège", "KW": "Koweït", "NG": "Nigeria", "LY": "Libye", "VE": "Venezuela", "DZ": "Algérie",
           "MX": "Mexique", "AO": "Angola", "GB": "Royaume-Uni", "OM": "Oman", "QA": "Qatar", "IQ": "Irak", "AE": "Émirats arabes unis", "IR": "Iran", "RU": "Russie", "GY": "Guyana", "AZ": "Azerbaïdjan"}


def _months_back(n, start=1):
    y, m = NOW.year, NOW.month - start
    for _ in range(n):
        while m <= 0:
            y, m = y - 1, m + 12
        yield y, m
        m -= 1


def do_altsrc(data):
    old = PREVIOUS.get("altsrc") or {}
    out = dict(old)
    # 1. UCDP « Candidate Events » (université d'Uppsala, licence CC BY 4.0) : un fichier par mois, environ trois semaines après la fin du mois
    U = "https://ucdp.uu.se/downloads/"
    try:
        def ged(y, m):
            raw = http_raw("ucdp_%d_%d.csv" % (y, m), U + "candidateged/GEDEvent_v%d_0_%d.csv" % (y % 100, m), timeout=90).decode("utf-8", "replace")
            c, mo = {}, "%d-%02d" % (y, m)
            for r in csv.DictReader(io.StringIO(raw)):
                if (r.get("date_start") or "")[:7] != mo:
                    continue
                k = c.setdefault(r.get("country") or "?", [0, 0, 0])
                k[0] += 1
                k[1] += int(num(r.get("best")) or 0)
                k[2] += int(num(r.get("deaths_civilians")) or 0)
            if not c:
                raise ValueError("fichier vide")
            return c
        cur = None
        for y, m in _months_back(4):
            mo = "%d-%02d-01" % (y, m)
            if (old.get("ucdp") or {}).get("asof") == mo:
                cur = "gardé"
                break
            try:
                cur = ged(y, m)
                break
            except urllib.error.HTTPError as e:
                if e.code != 404:
                    raise
        if cur is None:
            raise ValueError("aucun fichier mensuel publié")
        if cur != "gardé":
            try:
                prv = ged(*((y, m - 1) if m > 1 else (y - 1, 12)))
            except Exception:
                prv = {}
            rows = sorted(([UCDP_A3.get(k), k, v[0], v[1], v[2], prv[k][1] if k in prv else (0 if prv else None)] for k, v in cur.items()), key=lambda z: (-z[3], -z[2]))
            out["ucdp"] = {"asof": mo, "n": sum(v[0] for v in cur.values()), "dead": sum(v[1] for v in cur.values()), "civ": sum(v[2] for v in cur.values()),
                           "dead_prev": sum(v[1] for v in prv.values()) if prv else None, "rows": rows, "src": "UCDP Candidate Events Dataset, université d'Uppsala (CC BY 4.0), chiffres provisoires"}
        note("ucdp.ged", "Conflits armés : événements et morts par pays (UCDP, université d'Uppsala ; remplace ACLED, sans clé)", "monthlylag2", True, out["ucdp"]["asof"], url=U)
    except Exception as e:
        note("ucdp.ged", "Conflits armés : événements et morts par pays (UCDP, université d'Uppsala)", "monthlylag2", False, err=e, url=U)
    # 2. JODI Oil : production de pétrole brut déclarée par les États (secrétariat commun OPEP, AIE, ONU, Eurostat…), en milliers de barils par jour
    J = "https://www.jodidata.org/oil/database/data-downloads.aspx"
    try:
        by = {}
        for nm in (["%d.csv" % (NOW.year - 1), "primaryyear%d.csv" % NOW.year]):
            try:
                raw = http_raw("jodi_" + nm, "https://www.jodidata.org/_resources/files/downloads/oil-data/annual-csv/primary/" + nm, timeout=120).decode("utf-8-sig", "replace")
            except urllib.error.HTTPError as e:  # en janvier, le fichier de la nouvelle année n'existe pas encore
                DIAG["jodi_" + nm] = "HTTP %d" % e.code
                continue
            for r in csv.DictReader(io.StringIO(raw)):
                if r.get("ENERGY_PRODUCT") == "CRUDEOIL" and r.get("FLOW_BREAKDOWN") == "INDPROD" and r.get("UNIT_MEASURE") == "KBD" and r.get("REF_AREA") in JODI_NM:
                    v = num(r.get("OBS_VALUE"))
                    if v:
                        by.setdefault(r["REF_AREA"], {})[r["TIME_PERIOD"]] = (round(v), r.get("ASSESSMENT_CODE"))
        lim = "%d-%02d" % list(_months_back(8))[-1]
        rows = []
        for a, ser in by.items():
            t = max(ser)
            if t < lim:
                continue
            y, m = int(t[:4]), int(t[5:7])
            pm, py = "%d-%02d" % ((y, m - 1) if m > 1 else (y - 1, 12)), "%d-%02d" % (y - 1, m)
            rows.append([a, JODI_NM[a], t, ser[t][0], ser[pm][0] if pm in ser else None, ser[py][0] if py in ser else None, ser[t][1]])
        if len(rows) < 6:
            raise ValueError("trop peu de pays (%d)" % len(rows))
        rows.sort(key=lambda z: -z[3])
        out["jodi"] = {"asof": max(r[2] for r in rows) + "-01", "rows": rows, "abs": sorted(JODI_NM[a] for a in JODI_NM if a not in {r[0] for r in rows}), "src": "JODI Oil World Database (déclarations officielles des États)"}
        note("jodi.crude", "Production de pétrole brut par pays (JODI, déclarations des États ; à la place des tableaux de l'OPEP et de l'AIE)", "monthlylag2", True, out["jodi"]["asof"], url=J)
    except Exception as e:
        note("jodi.crude", "Production de pétrole brut par pays (JODI)", "monthlylag2", False, err=e, url=J)
    # 3. CPB World Trade Monitor (bureau de planification des Pays-Bas) : volume du commerce mondial, vers le 25 de chaque mois
    C = "https://www.cpb.nl/wereldhandelsmonitor/cpb-wereldhandelsmonitor-%s-%d"
    NL = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"]
    try:
        got = None
        for y, m in _months_back(5):
            if (old.get("cpb") or {}).get("asof") == "%d-%02d-01" % (y, m):
                got = "gardé"
                break
            pg = C % (NL[m - 1], y)
            try:
                h = http("cpb_%d_%d.html" % (y, m), pg, tries=1, timeout=40)
            except urllib.error.HTTPError as e:
                if e.code == 404:
                    continue
                raise
            x = re.search(r'href="([^"]+\.xlsx)"', h)
            if not x:
                continue
            got = http_raw("cpb_%d_%d.xlsx" % (y, m), "https://www.cpb.nl" + x.group(1) if x.group(1).startswith("/") else x.group(1), timeout=60)
            break
        if got is None:
            raise ValueError("aucune édition trouvée")
        if got != "gardé":
            z, n = zipfile.ZipFile(io.BytesIO(got)), "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
            ss = ["".join(t.text or "" for t in q.iter(n + "t")) for q in ET.fromstring(z.read("xl/sharedStrings.xml")).iter(n + "si")]
            head, ser = {}, {}
            for row in ET.fromstring(z.read("xl/worksheets/sheet1.xml")).iter(n + "row"):
                cells = {}
                for q in row.iter(n + "c"):
                    v = q.find(n + "v")
                    if v is not None and v.text:
                        cells[re.sub(r"\d", "", q.get("r"))] = ss[int(v.text)] if q.get("t") == "s" else v.text
                if not head and any(re.match(r"\d{4}m\d\d$", str(v)) for v in cells.values()):
                    head = {k: v.replace("m", "-") for k, v in cells.items() if re.match(r"\d{4}m\d\d$", str(v))}
                elif head and re.match(r"(tgz|mgz|xgz)_\w+_qnmi_sn$", str(cells.get("C") or "")):
                    ser[cells["C"]] = {head[k]: float(v) for k, v in cells.items() if k in head and num(v) is not None}
            W = ser["tgz_w1_qnmi_sn"]
            ts = sorted(W)
            def ch(a, t0, k):
                i = ts.index(t0) - k
                return round((a[t0] / a[ts[i]] - 1) * 100, 1) if i >= 0 and ts[i] in a else None
            T, rows = ts[-1], []
            for code, nm in (("tgz_w1", "Commerce mondial"), ("mgz_us", "Importations : États-Unis"), ("mgz_e6", "Importations : zone euro"), ("mgz_gb", "Importations : Royaume-Uni"), ("mgz_jp", "Importations : Japon"),
                             ("mgz_cn", "Importations : Chine"), ("xgz_us", "Exportations : États-Unis"), ("xgz_e6", "Exportations : zone euro"), ("xgz_jp", "Exportations : Japon"), ("xgz_cn", "Exportations : Chine")):
                a = ser.get(code + "_qnmi_sn")
                if a and T in a:
                    rows.append([nm, round(a[T], 1), ch(a, T, 1), ch(a, T, 12)])
            q3 = lambda i: sum(W[t] for t in ts[i - 3:i]) / 3
            out["cpb"] = {"asof": T + "-01", "rows": rows, "m3": round((q3(len(ts)) / q3(len(ts) - 3) - 1) * 100, 1), "hist": [[t + "-01", round(W[t], 1)] for t in ts[-36:]], "url": pg,
                          "src": "CPB World Trade Monitor (volumes corrigés des saisons, 2021 = 100)"}
        note("cpb.wtm", "Commerce mondial : volume mensuel (CPB World Trade Monitor ; à la place de l'API de l'OMC, sans clé)", "monthlylag2", True, out["cpb"]["asof"], url=out["cpb"].get("url"))
    except Exception as e:
        note("cpb.wtm", "Commerce mondial : volume mensuel (CPB World Trade Monitor)", "monthlylag2", False, err=e, url="https://www.cpb.nl/en")
    if out:
        data["altsrc"] = out


# ---------- Connecteurs à clé : e-Stat (Japon), ACLED (conflits), OMC (API). Inactifs tant que la clé n'est pas dans les secrets GitHub.
def do_keyed(data):
    out = dict(PREVIOUS.get("keyed") or {})
    # e-Stat : IPC du Japon (base 2020, mensuel, ensemble du pays). Codes à vérifier dès réception de la clé.
    app = os.environ.get("ESTAT_APP_ID", "").strip()
    if not app:
        DIAG["cle_estat"] = "facultative, absente : remplaçant sans clé en service"
    else:
        try:
            u = "https://api.e-stat.go.jp/rest/3.0/app/json/getStatsData?appId=%s&statsDataId=0003427113&cdArea=00000&cdTab=3&cdCat01=0001&limit=24" % urllib.parse.quote(app)
            j = json.loads(http("estat_cpi.json", u, tries=2, timeout=30))
            st = j["GET_STATS_DATA"]["RESULT"]
            if int(st.get("STATUS", 1)) not in (0, 1):
                raise ValueError("e-Stat : " + str(st.get("ERROR_MSG"))[:80])
            vals = j["GET_STATS_DATA"]["STATISTICAL_DATA"]["DATA_INF"]["VALUE"]
            obs = sorted([(v["@time"], num(v["$"])) for v in vals if num(v.get("$")) is not None])
            out["estat_cpi"] = {"h": obs[-24:], "asof": obs[-1][0] if obs else None, "src": "Statistics Bureau of Japan via e-Stat (série 0003427113, à confirmer)"}
            note_state("estat.cpi", "Japon : IPC officiel (e-Stat, Statistics Bureau)", "monthly", "ok" if obs else "partiel", obs[-1][0] if obs else None, url="https://www.e-stat.go.jp/api/en")
        except Exception as e:
            note("estat.cpi", "Japon : IPC officiel (e-Stat)", "monthly", False, err=e, url="https://www.e-stat.go.jp/api/en")
    # ACLED : uniquement des décomptes agrégés (pas de redistribution des événements bruts), sous réserve des conditions d'utilisation
    em, pw = os.environ.get("ACLED_EMAIL", "").strip(), os.environ.get("ACLED_PASSWORD", "").strip()
    if not (em and pw):
        DIAG["cle_acled"] = "facultative, absente : remplaçant sans clé en service"
    else:
        try:
            req = urllib.request.Request("https://acleddata.com/oauth/token", data=urllib.parse.urlencode({"username": em, "password": pw, "grant_type": "password", "client_id": "acled"}).encode(), headers={"Content-Type": "application/x-www-form-urlencoded"})
            with urllib.request.urlopen(req, timeout=30) as r_:
                tok = json.loads(r_.read().decode())["access_token"]
            since = (NOW - timedelta(days=14)).strftime("%Y-%m-%d")
            req = urllib.request.Request("https://acleddata.com/api/acled/read?_format=json&event_date=%s|%s&event_date_where=BETWEEN&limit=5000&fields=event_date|country|event_type" % (since, TODAY), headers={"Authorization": "Bearer " + tok})
            with urllib.request.urlopen(req, timeout=60) as r_:
                rows = json.loads(r_.read().decode()).get("data") or []
            agg = {}
            for x in rows:
                k = (x.get("country"), x.get("event_type"))
                agg[k] = agg.get(k, 0) + 1
            out["acled"] = {"since": since, "asof": max((x.get("event_date") for x in rows), default=None), "n": len(rows),
                            "top": sorted([[c, t, n] for (c, t), n in agg.items()], key=lambda z: -z[2])[:40], "src": "ACLED (décomptes agrégés ; données soumises aux conditions d'utilisation d'ACLED)"}
            note_state("acled.events", "Conflits : événements ACLED (décomptes agrégés)", "weekly", "ok", out["acled"]["asof"], url="https://acleddata.com/")
        except Exception as e:
            note("acled.events", "Conflits : événements ACLED", "weekly", False, err=e, url="https://acleddata.com/")
    # OMC : API officielle (statistiques de commerce, droits de douane)
    wk = os.environ.get("WTO_API_KEY", "").strip()
    if not wk:
        DIAG["cle_wto"] = "facultative, absente : remplaçant sans clé en service"
    else:
        try:
            req = urllib.request.Request("https://api.wto.org/timeseries/v1/data?i=ITS_MTV_AX&r=000&p=000&ps=2024,2025,2026&fmt=json&mode=full&lang=1&max=50", headers={"Ocp-Apim-Subscription-Key": wk, "User-Agent": UA})
            with urllib.request.urlopen(req, timeout=40) as r_:
                ds = (json.loads(r_.read().decode()) or {}).get("Dataset") or []
            out["wto"] = {"rows": [[x.get("Year"), x.get("PeriodCode"), x.get("Value"), x.get("IndicatorCode")] for x in ds][:50], "asof": TODAY, "src": "OMC, API officielle (exportations mondiales de marchandises)"}
            note_state("wto.api", "Commerce mondial : API officielle de l'OMC", "monthly", "ok" if ds else "partiel", TODAY, url="https://apiportal.wto.org/")
        except Exception as e:
            note("wto.api", "Commerce mondial : API officielle de l'OMC", "monthly", False, err=e, url="https://apiportal.wto.org/")
    if out:
        data["keyed"] = out

# ---------------------------------------------------------------- Alertes sur téléphone (ntfy.sh, gratuit, sans compte) — 30 nov. 2026
# Le robot envoie une notification quand : une source officielle publie un fait majeur, un gazoduc tombe à zéro, un navire sous sanctions
# est vu dans une zone sensible, le thermomètre du risque passe au-dessus de 75. Chaque alerte n'est envoyée qu'une fois.
NTFY_TOPIC = os.environ.get("NTFY_TOPIC", "").strip() or "macroforex-geo-k7q2v9"
ALERT_RX = re.compile(r"\b(attack\w*|strikes?|struck|missiles?|drones?|blockade|closure|closed|seiz\w*|invasion|invade\w*|troops|ceasefire|truce|nuclear|sanctions?|tariffs?|embargo|explosion|hijack\w*|killed)\b", re.I)


def alert_fr(t):
    """Texte d'alerte en français : dictionnaire du terminal (data/tr.json), sinon traduction gratuite gtx, sinon texte d'origine."""
    t = (t or "").strip()
    if not t or re.search(r"[éèàùçêâîôû]", t):
        return t
    try:
        with open(os.path.join(ROOT, "data", "tr.json"), encoding="utf-8") as f:
            dct = json.load(f) or {}
        for k in ("t", "d", "srv"):
            if isinstance(dct.get(k), dict) and t in dct[k]:
                return dct[k][t]
        if t in dct and isinstance(dct[t], str):
            return dct[t]
    except Exception:
        pass
    try:
        j = json.loads(http("gtx_alert.json", "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=fr&dt=t&q=" + urllib.parse.quote(t[:450]), timeout=15, tries=1))
        fr = "".join(seg[0] for seg in j[0] if seg and seg[0])
        return fr or t
    except Exception:
        return t


FLASH_ALERT_SRC = re.compile(r"^(Reuters|AP|Bloomberg|BNN Bloomberg|CNBC|FinancialJuice|investingLive|MarketWatch)", re.I)
FLASH_ALERT_RX = re.compile(r"\b(Fed|FOMC|Powell|Warsh|ECB|Lagarde|BoJ|Ueda|BoE|SNB|rate (cut|hike|decision)s?|CPI|PCE|inflation|payrolls?|NFP|jobs report|gold|bullion|Treasury yields?|bond yields?|tariffs?|sanctions?|OPEC|oil prices?|crude|intervention|default|downgrade)\b", re.I)
FLASH_ALERT_GEO = re.compile(r"\b(Iran|Israel|Russia|Ukrain|Taiwan|China|Hormuz|Houthi|Red Sea|tanker|NATO|North Korea)", re.I)
FLASH_ALERT_ACT = re.compile(r"\b(strikes?|struck|attacks?|missiles?|drones?|war|blockade|invasion|ceasefire|shot down|brought down|seiz\w*|troops|nuclear)\b", re.I)
FLASH_ALERT_NO = re.compile(r"\b(subway|crime|football|soccer|celebrity|murder|shooting at|medal|World Cup|Olympics?|bobsled|NBA|NFL|tennis|golf)\b", re.I)


# 14 déc. 2026 (demande de l'utilisateur) : e-mails Gmail supprimés pour l'instant (secrets non fournis). Les alertes partent
# toujours sur le téléphone (ntfy). Pour les remettre : ajouter les secrets GMAIL_USER et GMAIL_APP_PASSWORD puis MAIL_ON = True.
MAIL_ON = False


def send_alert_mail(items):
    """Alertes du robot par e-mail (7 déc. 2026) : un seul message par passage, envoyé par Gmail (SMTP, mot de passe d'application)
    à l'adresse du propriétaire. Secrets GitHub GMAIL_USER, GMAIL_APP_PASSWORD, ALERT_EMAIL (facultatif). Sans secret : rien."""
    user, pw = os.environ.get("GMAIL_USER", "").strip(), re.sub(r"\s+", "", os.environ.get("GMAIL_APP_PASSWORD", ""))
    if not user or not pw:
        return "secret %s absent" % ("GMAIL_USER" if not user else "GMAIL_APP_PASSWORD")   # 11 déc. 2026 : avant, « envoyé » était affiché quand même
    import smtplib
    from email.mime.text import MIMEText
    from email.header import Header
    to = os.environ.get("ALERT_EMAIL", "").strip() or user
    subj = items[0][0] if len(items) == 1 else "%d alertes : %s" % (len(items), items[0][0])
    txt = "\n\n".join("■ %s\n%s\n%s" % (t, b, l) for t, b, l in items[:20])
    txt += "\n\nHeure : %s UTC\n— Envoyé par le robot du terminal Macro Forex. Information, pas un conseil financier." % NOW.strftime("%d/%m/%Y %H:%M")
    m = MIMEText(txt, "plain", "utf-8")
    m["Subject"], m["From"], m["To"] = Header("[Macro Forex] " + subj[:150], "utf-8"), user, to
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=20) as s_:
        s_.login(user, pw)
        refused = s_.sendmail(user, [to], m.as_string())
    if refused:
        raise ValueError("destinataire refusé par Gmail")
    return "ok (vers %s)" % ("une autre adresse" if to != user else "la même adresse que l'expéditeur")


def do_alerts(data):
    # 11 déc. 2026 : état des réglages e-mail à chaque passage (présents ou absents ; jamais leur contenu)
    miss = [k for k in ("GMAIL_USER", "GMAIL_APP_PASSWORD") if not os.environ.get(k, "").strip()]
    if MAIL_ON:
        note("mail_cfg", "E-mail des alertes : " + ("réglages Gmail présents" if not miss else "secret(s) GitHub absent(s) : " + ", ".join(miss) + " (aucun e-mail ne peut partir)"),
             "intraday", not miss, TODAY, err=None if not miss else "secret absent")
    sent = dict(PREVIOUS.get("alert_sent") or {})
    feed = list((PREVIOUS.get("alerts_feed") or []))
    new = []
    lim = (NOW - timedelta(hours=3)).strftime("%Y-%m-%dT%H:%MZ")
    for x in ((data.get("geo_journal") or {}).get("it") or [])[:300]:
        if x.get("o") and (x.get("ts") or "") >= lim and ALERT_RX.search(x.get("t") or ""):
            new.append(("off|" + (x.get("l") or x.get("t"))[:120], "Source officielle : " + (x.get("src") or ""), alert_fr(x.get("t") or ""), x.get("l") or "", "4"))
    for gid, g in ((data.get("gasflow") or PREVIOUS.get("gasflow") or {}).get("p") or {}).items():
        s_ = g.get("s") or []
        if len(s_) > 10:
            av = sum(v for _, v in s_[-31:-1]) / max(1, len(s_[-31:-1]))
            if s_[-1][1] < 1 and av > 20:
                new.append(("gas|%s|%s" % (gid, s_[-1][0]), "Gazoduc : flux tombé à zéro", "%s : flux mesuré nul le %s (moyenne 30 j : %.0f GWh/j)" % (g.get("pt"), s_[-1][0], av), "https://transparency.entsog.eu/", "5"))
    for v in ((data.get("ais_file") or {}).get("sanc") or []):
        if v.get("zone") in ("hormuz", "fujairah", "bab", "suez", "bosph", "darda", "novo", "kerch", "primorsk", "danish"):
            new.append(("sdn|%s|%s" % (v.get("mmsi"), TODAY), "Navire sous sanctions repéré", "%s (%s) vu en zone %s" % (v.get("n"), v.get("prog"), v.get("zf")), "https://philippembulu1-dot.github.io/macro-forex/#/geo", "4"))
    de, od = data.get("drv_engine") or {}, (PREVIOUS.get("drv_engine") or {}).get("dominant")
    if de and de.get("dominant") != od and (de.get("dominant") or od):
        t_ = next((t for t in de.get("themes") or [] if t["id"] == de.get("dominant")), None)
        new.append(("drv|%s|%s" % (de.get("dominant"), TODAY), "Marché : changement de driver dominant", ("Nouveau driver dominant : %s (%s), score %d, confiance %d." % (t_["n"], t_["dirt"], t_["score"], t_["conf"])) if t_ else "Plus de driver dominant clairement confirmé.", "https://philippembulu1-dot.github.io/macro-forex/#/drivers", "3"))
    # 7 déc. 2026 : flashs importants sur le téléphone (demande de l'utilisateur) : urgences des agences et fils pros,
    # sur les sujets qui font bouger l'or, le dollar et les taux ; au plus 3 par passage, chacune une seule fois.
    lim_f = (NOW - timedelta(minutes=75)).strftime("%Y-%m-%dT%H:%MZ")
    nf, today_n = 0, sum(1 for k_, d_ in sent.items() if k_.startswith("flash|") and d_ == TODAY)
    for x in (data.get("flash") or []):
        if nf >= 2 or today_n + nf >= 12:
            break
        t_ = x.get("t") or ""
        if (x.get("ts") or "") < lim_f or not x.get("u") or not FLASH_ALERT_SRC.search(x.get("src") or "") or FLASH_ALERT_NO.search(t_) or not (FLASH_ALERT_RX.search(t_) or (FLASH_ALERT_GEO.search(t_) and FLASH_ALERT_ACT.search(t_))):
            continue
        new.append(("flash|" + (x.get("l") or t_)[:140], "Flash (" + (x.get("src") or "") + ")", alert_fr(re.sub(r"^FinancialJuice:\s*", "", t_)), x.get("l") or "https://philippembulu1-dot.github.io/macro-forex/#/actus", "4"))
        nf += 1
    FS_LAB = {"faucon": "faucon (veut des taux plus hauts)", "colombe": "colombe (veut des taux plus bas)", "neutre": "neutre"}
    for c in ((data.get("fedspeak") or PREVIOUS.get("fedspeak") or {}).get("chg") or [])[:10]:
        if c.get("d") == TODAY:
            new.append(("fedpost|%s|%s|%s" % (c.get("last"), c.get("to"), c.get("d")), "Fed : un membre change de posture",
                        "%s%s passe de %s à %s, d'après ses déclarations récentes (%s)." % (c.get("n"), " (votant)" if c.get("voter") else "", FS_LAB.get(c.get("from"), c.get("from")), FS_LAB.get(c.get("to"), c.get("to")), c.get("why")),
                        "https://philippembulu1-dot.github.io/macro-forex/#/banques", "4" if c.get("voter") else "3"))
    rt = data.get("risk_thermo") or {}
    if (rt.get("score") or 0) >= 75 and ((PREVIOUS.get("risk_thermo") or {}).get("score") or 0) < 75:
        new.append(("thermo|" + TODAY, "Thermomètre du risque élevé", "Score %s/100 : volatilité et actualité géopolitique au-dessus de leur normale d'un an." % rt.get("score"), "https://philippembulu1-dot.github.io/macro-forex/#/geo", "4"))
    n, mails = 0, []
    for key, title, body, link, prio in new:
        if key in sent:
            continue
        sent[key] = TODAY
        mails.append((title, body, link))
        feed.insert(0, {"t": title, "x": body[:300], "l": link, "ts": NOW.strftime("%Y-%m-%dT%H:%MZ")})
        try:
            req = urllib.request.Request("https://ntfy.sh/" + NTFY_TOPIC, data=body[:400].encode("utf-8"), method="POST",
                                         headers={"Title": "=?UTF-8?B?%s?=" % base64.b64encode(title.encode("utf-8")).decode(), "Priority": prio, "Tags": "warning", "Click": link})
            urllib.request.urlopen(req, timeout=15).read()
            n += 1
        except Exception as e:
            DIAG["ntfy"] = fr_err(e)[:80]
    if mails and MAIL_ON:
        try:
            st = send_alert_mail(mails)
            if st.startswith("ok"):
                note("alerts_mail", "Alertes par e-mail : %d alerte(s) remise(s) à Gmail à ce passage, %s" % (len(mails), st[3:]), "intraday", True, TODAY)
            else:
                note("alerts_mail", "Alertes par e-mail non envoyées : " + st, "intraday", False, TODAY)
        except Exception as e:
            note("alerts_mail", "Alertes par e-mail en échec : " + fr_err(e)[:120], "intraday", False, TODAY)
    data["alert_sent"] = dict(sorted(sent.items(), key=lambda kv: kv[1], reverse=True)[:600])
    data["alerts_feed"] = feed[:40]
    data["alerts_topic"] = NTFY_TOPIC
    note("alerts", "Alertes sur téléphone (ntfy) : %d envoyée(s) à ce passage" % n, "intraday", True, TODAY, url="https://ntfy.sh/" + NTFY_TOPIC)


# ================================================================ Moteur d'identification des drivers (30 nov. 2026)
# Pour chaque thème macro, le robot réunit trois familles de preuves, toutes mesurées :
#   1. l'impulsion (information nouvelle) : surprises des publications (chiffre publié contre prévision), révision des anticipations
#      de la Fed (contrats à terme sur les fed funds), faits géopolitiques confirmés, choc pétrolier ;
#   2. l'ampleur du mouvement de l'indicateur central, comparée à sa variation habituelle (écart-type sur un an) ;
#   3. la cohérence entre actifs : les marchés bougent-ils tous dans le sens que ce thème implique ?
# Score de pertinence (0-100) = 30 % impulsion + 25 % ampleur + 25 % cohérence + 10 % nouveauté + 10 % persistance.
# Confiance (0-100) = cohérence, fraîcheur, nombre de preuves indépendantes, absence de contradiction. Les deux sont affichés séparément.
# Hiérarchie : dominant (score >= 50, confiance >= 50 et 8 points d'avance) ; sinon « aucun driver dominant clairement confirmé ».
# Chaque passage compare avec le précédent et garde la trace des promotions, rétrogradations et invalidations (avec la raison).
DRV_ASSETS = [("us2y", "Taux US 2 ans", "f", "DGS2", 1, None), ("us10", "Taux US 10 ans", "d", "us10", 1, "us10"), ("real", "Taux réel 10 ans", "f", "DFII10", 1, None),
              ("be", "Inflation attendue 10 ans", "f", "T10YIE", 1, None), ("dxy", "Dollar (DXY)", "d", "dxy", 0, "dxy"), ("gold", "Or", "d", "gold", 0, "gold"),
              ("eurusd", "EUR/USD", "d", "eur", 0, "EURUSD"), ("usdjpy", "USD/JPY", "d", "jpy", 0, "USDJPY"), ("spx", "Actions US (S&P)", "d", "es", 0, "es"),
              ("vix", "VIX", "d", "vix", 1, None), ("brent", "Pétrole Brent", "d", "brent", 0, None), ("audusd", "AUD/USD", "d", "aud", 0, "AUDUSD"),
              ("hy", "Écart de crédit haut rendement", "f", "BAMLH0A0HYM2", 1, None), ("nq", "Nasdaq (contrat)", "d", "nq", 0, "nq")]
DRV_THEMES = [
    {"id": "fed", "n": "Anticipations de politique de la Fed", "cat": "Politique monétaire", "core": "us2y", "up": "restrictive (hausse des taux attendus)", "down": "accommodante (baisses de taux attendues)",
     "pat": {"us2y": 1, "dxy": 1, "gold": -1, "usdjpy": 1, "eurusd": -1, "spx": -0.5},
     "why": "Le prix de l'argent aux États-Unis fixe la valeur relative du dollar et le coût de détention de l'or.",
     "mech": "Le marché révise les taux qu'il attend de la Fed : les taux courts bougent d'abord, le dollar suit, l'or (sans rendement) réagit en sens inverse.",
     "inval": "Les taux à 2 ans reviennent sur leur niveau d'avant l'information, ou le dollar ne suit pas la hausse des taux."},
    {"id": "infl", "n": "Inflation et anticipations d'inflation", "cat": "Inflation", "core": "be", "up": "inflation plus forte que prévu", "down": "inflation plus faible que prévu",
     "pat": {"be": 1, "us2y": 0.5, "gold": 0.5, "real": -0.3},
     "why": "L'inflation guide la Fed et la valeur réelle des rendements.",
     "mech": "Une surprise d'inflation change l'inflation attendue (points morts) et, si elle paraît durable, les taux attendus de la Fed.",
     "inval": "L'inflation attendue ne bouge pas malgré la surprise (le marché la juge temporaire)."},
    {"id": "growth", "n": "Croissance américaine", "cat": "Croissance et emploi", "core": "us10", "up": "économie plus solide que prévu", "down": "économie plus faible que prévu",
     "pat": {"us10": 1, "spx": 1, "dxy": 0.5, "gold": -0.5, "audusd": 0.5},
     "why": "La croissance et l'emploi conditionnent les taux longs, les bénéfices et la Fed.",
     "mech": "Des chiffres solides font monter les taux longs et les actions ; des chiffres faibles font anticiper des baisses de taux.",
     "inval": "Les taux longs baissent après des chiffres solides (ou montent après des chiffres faibles)."},
    {"id": "risk", "n": "Aversion au risque", "cat": "Risque et conditions financières", "core": "vix", "up": "montée de la peur (« risk-off »)", "down": "retour de l'appétit pour le risque (« risk-on »)",
     "pat": {"vix": 1, "spx": -1, "usdjpy": -1, "gold": 0.5, "audusd": -1, "hy": 1},
     "why": "Quand la peur monte, les capitaux quittent les actifs risqués pour les refuges (yen, franc suisse, dollar, or).",
     "mech": "Ventes d'actions et de devises liées au risque (AUD), achats de refuges ; les écarts de crédit s'élargissent.",
     "inval": "Le VIX monte mais les actions et l'AUD tiennent : mouvement de couverture, pas de vraie fuite vers la sécurité."},
    {"id": "geo", "n": "Prime de risque géopolitique", "cat": "Géopolitique", "core": "brent", "up": "tensions en hausse", "down": "tensions en baisse",
     "pat": {"brent": 1, "gold": 1, "vix": 0.5, "spx": -0.5},
     "why": "Un conflit ou une menace sur l'offre d'énergie ajoute une prime de risque au pétrole et à l'or.",
     "mech": "Les faits confirmés (attaques, blocages, sanctions) font monter le pétrole et l'or ; si les marchés ne bougent pas, la prime est déjà intégrée.",
     "inval": "Pétrole et or ne réagissent pas aux faits confirmés, ou les titres d'apaisement l'emportent."},
    {"id": "oil", "n": "Choc pétrolier", "cat": "Énergie", "core": "brent", "up": "pétrole en forte hausse", "down": "pétrole en forte baisse",
     "pat": {"brent": 1, "be": 0.5, "usdjpy": 0.5, "eurusd": -0.3},
     "why": "Le pétrole pèse sur l'inflation et sur les pays importateurs (zone euro, Japon).",
     "mech": "Pétrole plus cher : inflation attendue en hausse, yen et euro pénalisés, devises des exportateurs soutenues.",
     "inval": "L'inflation attendue ne suit pas le pétrole (choc jugé passager)."},
    {"id": "real", "n": "Taux réels américains", "cat": "Conditions financières", "core": "real", "up": "taux réels en hausse", "down": "taux réels en baisse",
     "pat": {"real": 1, "gold": -1, "dxy": 0.5},
     "why": "Le rendement après inflation est le coût d'opportunité de l'or.",
     "mech": "Des taux réels plus élevés rendent les placements sans risque plus attractifs que l'or et soutiennent le dollar.",
     "inval": "L'or monte avec les taux réels : un autre moteur (banques centrales, géopolitique) domine."},
    {"id": "tech", "n": "Actions américaines et technologie (IA)", "cat": "Actions", "core": "nq", "up": "les valeurs technologiques mènent la hausse", "down": "les valeurs technologiques mènent la baisse",
     "pat": {"nq": 1, "spx": 0.8, "vix": -0.5, "usdjpy": 0.3, "audusd": 0.3},
     "why": "Les grandes valeurs technologiques (IA, semi-conducteurs) pèsent près d'un tiers de la Bourse américaine : elles entraînent l'appétit pour le risque.",
     "mech": "Résultats, dépenses d'investissement dans l'IA et valorisations font bouger le Nasdaq, qui entraîne le S&P, la peur (VIX) et les devises liées au risque.",
     "inval": "Le Nasdaq monte seul pendant que le reste du marché et les devises liées au risque baissent (mouvement isolé, pas un driver global)."},
    {"id": "trade", "n": "Guerre commerciale et droits de douane", "cat": "Commerce", "core": "spx", "inv": 1, "up": "escalade commerciale", "down": "apaisement commercial (accords, trêves)",
     "pat": {"spx": -1, "nq": -1, "audusd": -1, "usdjpy": -0.5, "gold": 0.5, "vix": 0.5},
     "why": "Les droits de douane renchérissent les échanges, pèsent sur la croissance mondiale et peuvent relancer l'inflation américaine.",
     "mech": "Une escalade fait baisser les actions et les devises exposées au commerce (AUD, devises asiatiques) et profite aux refuges ; un accord fait l'inverse.",
     "inval": "Les marchés ne réagissent pas aux annonces (mesures déjà intégrées ou jugées négociables)."},
    {"id": "usdfund", "n": "Demande de dollars (liquidité, couverture)", "cat": "Dollar", "core": "dxy", "up": "dollar recherché sans hausse des taux", "down": "dollar délaissé",
     "pat": {"dxy": 1, "vix": 0.5, "eurusd": -1, "audusd": -1, "us2y": 0},
     "why": "Le dollar peut monter sans changement des taux : besoin de liquidité, couverture, rapatriement de capitaux.",
     "mech": "Achats de dollars contre toutes les devises, souvent avec une hausse de la peur, sans hausse des taux courts.",
     "inval": "Les taux courts expliquent la hausse du dollar (c'est alors le thème « Fed »)."}]


def _drv_series(data, kind, key):
    try:
        if kind == "f":
            return [p for p in ((data.get("fred") or {}).get(key) or {}).get("hist") or [] if isinstance(p[1], (int, float))]
        return [p for p in ((data.get("daily") or {}).get(key) or {}).get("c") or [] if isinstance(p[1], (int, float))]
    except Exception:
        return []


def _drv_sd(a):
    a = [x for x in a if isinstance(x, (int, float))]
    if len(a) < 15:
        return None
    m = sum(a) / len(a)
    return (sum((x - m) ** 2 for x in a) / (len(a) - 1)) ** 0.5 or None


def _drv_move(S, n, lvl):
    if len(S) <= n:
        return None, None
    ch = S[-1][1] - S[-1 - n][1] if lvl else (S[-1][1] / S[-1 - n][1] - 1) * 100
    d = [(S[i][1] - S[i - n][1]) if lvl else (S[i][1] / S[i - n][1] - 1) * 100 for i in range(max(n, len(S) - 260), len(S))]
    sd = _drv_sd(d)
    return ch, (ch / sd if sd else None)


def _drv_intraday24(data, key, lvl):
    S = [p for p in (((data.get("intraday") or {}).get(key) or {}).get("c") or []) if isinstance(p[1], (int, float))]
    if len(S) < 60:
        return None, None, None
    t_last = S[-1][0]
    lim = (datetime.strptime(t_last[:16], "%Y-%m-%dT%H:%M") - timedelta(hours=24)).strftime("%Y-%m-%dT%H:%M")
    base = next((p for p in reversed(S) if p[0][:16] <= lim), None)
    if not base:
        return None, None, None
    ch = S[-1][1] - base[1] if lvl else (S[-1][1] / base[1] - 1) * 100
    step = 24 if len(S) > 300 else 12
    d = [(S[i][1] - S[i - step][1]) if lvl else (S[i][1] / S[i - step][1] - 1) * 100 for i in range(step, len(S))]
    sd = _drv_sd(d)
    return ch, (ch / sd if sd else None), t_last


def _drv_num(s):
    m = re.search(r"-?\d+(?:[.,]\d+)?", str(s or "").replace(",", "."))
    if not m:
        return None
    return float(m.group(0))


DRV_EVT = [("infl", re.compile(r"\b(CPI|PCE|PPI|Inflation|HICP|Price Index|Prices)\b", re.I), 1), ("growth", re.compile(r"\b(Nonfarm|Payrolls?|Unemployment|Jobless|JOLTS|Employment|Earnings|ADP)\b", re.I), 1),
           ("growth", re.compile(r"\b(GDP|ISM|PMI|Retail Sales|Industrial Production|Durable|Consumer Confidence|Sentiment|Housing Starts)\b", re.I), 1),
           ("fed", re.compile(r"\b(Fed|FOMC|Interest Rate Decision|Rate Statement|Minutes|Powell|Warsh)\b", re.I), 1)]
DRV_INV = re.compile(r"\b(Unemployment Rate|Jobless Claims|Continuing Claims)\b", re.I)  # une hausse = économie plus faible


def _drv_surprises(data, hours=72):
    """Surprises des publications (USD surtout ; EUR et JPY pour les moteurs par actif) : écart publié - prévu, ramené en unités lisibles."""
    out = []
    lim = (NOW - timedelta(hours=hours)).strftime("%Y-%m-%dT%H:%M")
    for e in ((data.get("calendar") or {}).get("events") or []):
        if e.get("c") not in ("USD", "EUR", "JPY") or e.get("i") not in ("High", "Medium") or not e.get("a") or not e.get("f"):
            continue
        if (e.get("d") or "")[:16] < lim or (e.get("d") or "")[:16] > NOW.strftime("%Y-%m-%dT%H:%M"):
            continue
        a, f = _drv_num(e["a"]), _drv_num(e["f"])
        if a is None or f is None:
            continue
        th = next((t for t, rx, _ in DRV_EVT if rx.search(e.get("t") or "")), None)
        if not th:
            continue
        pct = "%" in str(e["f"])
        u = (a - f) / 0.1 if pct else (a - f) / max(abs(f) * 0.1, 1e-9)
        u = max(-3.0, min(3.0, u))
        if DRV_INV.search(e.get("t") or ""):
            u = -u
        if abs(u) < 0.25:
            u = 0.0
        out.append({"th": th, "c": e["c"], "t": e["t"], "d": e["d"], "a": e["a"], "f": e["f"], "p": e.get("p"), "u": round(u, 2), "imp": 1.0 if e["i"] == "High" else 0.6,
                    "key": "%s|%s|%s" % (e["c"], e["t"], e["d"][:16])})
    return out


def _drv_fedpricing(data):
    """Révision des anticipations de la Fed : taux implicite moyen des 3 prochains contrats fed funds (100 - prix), en points de base."""
    zq = data.get("zq") or {}
    ks = [k for k in sorted(zq) if k >= NOW.strftime("%Y-%m")][:3]
    if not ks:
        return None
    hs = [dict((p[0], 100 - p[1]) for p in (zq[k].get("h") or []) if isinstance(p[1], (int, float))) for k in ks]
    days = sorted(set.intersection(*[set(h) for h in hs])) if all(hs) else []
    if len(days) < 6:
        return None
    lvl = [(d, sum(h[d] for h in hs) / len(hs)) for d in days]
    live = [100 - zq[k]["p"] for k in ks if isinstance(zq[k].get("p"), (int, float))]
    now = sum(live) / len(live) if len(live) == len(ks) else lvl[-1][1]
    ch1 = (now - lvl[-2][1]) * 100
    ch5 = (now - lvl[-6][1]) * 100
    sd = _drv_sd([(lvl[i][1] - lvl[i - 1][1]) * 100 for i in range(1, len(lvl))])
    return {"now": round(now, 3), "ch1": round(ch1, 1), "ch5": round(ch5, 1), "z1": round(ch1 / sd, 2) if sd else None, "asof": (zq[ks[0]].get("t") or lvl[-1][0]), "ks": ks}


def _drv_geo(data):
    rt = data.get("risk_thermo") or PREVIOUS.get("risk_thermo") or {}
    prev = (PREVIOUS.get("drv_engine") or {}).get("geo_score")
    its = ((data.get("geo_journal") or {}).get("it") or [])
    lim24, lim7 = (NOW - timedelta(hours=24)).strftime("%Y-%m-%dT%H:%MZ"), (NOW - timedelta(days=7)).strftime("%Y-%m-%dT%H:%MZ")
    rx = re.compile(r"\b(attack\w*|strikes?|missiles?|drones?|blockade|seiz\w*|sanctions?|troops|invasion|killed|escalat\w*)\b", re.I)
    rxd = re.compile(r"\b(ceasefire|truce|talks|deal|agreement|de-?escalat\w*|peace)\b", re.I)
    off24 = [x for x in its if (x.get("ts") or "") >= lim24 and (x.get("o") or x.get("m")) and rx.search(x.get("t") or "")]
    n24 = sum(1 for x in its if (x.get("ts") or "") >= lim24 and rx.search(x.get("t") or ""))
    n7 = sum(1 for x in its if (x.get("ts") or "") >= lim7 and rx.search(x.get("t") or "")) / 7.0
    nd = sum(1 for x in its if (x.get("ts") or "") >= lim24 and rxd.search(x.get("t") or ""))
    return {"score": rt.get("score"), "prev": prev, "n24": n24, "avg": round(n7, 1), "off24": off24[:5], "desc": nd}



# Narratif des médias : part des titres de marché (agences, presse financière, notes de banques) qui parlent de chaque thème
DRV_MKT = re.compile(r"\b(stocks?|equit\w*|shares|treasur\w*|yields?|bonds?|dollar|greenback|gold|oil|crude|futures|s&p|nasdaq|dow|markets?|currenc\w*|forex|fx|bitcoin|wall street|fed|rates?|inflation|risk|selloff|sell-off|rally)\b", re.I)
DRV_NARR = {"fed": r"\b(fed|fomc|powell|warsh|rate[- ](hike|cut)s?|hawkish|dovish|fed funds|policy path|rate path|central bank)\b",
            "infl": r"\b(inflation\w*|cpi|pce|ppi|price pressures?|prices? (rise|jump|surge|cool))\b",
            "growth": r"\b(jobs?|payrolls?|nfp|unemployment|jobless|gdp|recession|economic growth|ism|retail sales|consumer spending|labou?r market|slowdown)\b",
            "risk": r"\b(risk[- ]off|sell-?off|rout|volatility|vix|safe[- ]havens?|flight to safety|panic|jitters|turmoil|fears?)\b",
            "tech": r"\b(tech\w*|nvidia|ai|artificial intelligence|chips?|semiconductor\w*|nasdaq|megacaps?|magnificent seven|microsoft|apple|alphabet|google|meta|amazon|tesla|data cent(er|re)s?|capex|hyperscalers?)\b",
            "geo": r"\b(war|attacks?|missiles?|iran\w*|israel\w*|russia\w*|ukrain\w*|houthis?|hormuz|geopolit\w*|conflict|strikes? on|blockade|sanctions?)\b",
            "trade": r"\b(tariffs?|trade war|trade deal|trade talks|trade truce|duties|export controls?|section 301|section 232|ustr|customs)\b",
            "oil": r"\b(oil|crude|opec\+?|brent|wti|barrels?)\b",
            "real": r"\b(real yields?|tips|treasury yields?|bond yields?|term premium|bond market)\b",
            "usdfund": r"\b(dollar (demand|strength|rally|funding)|safe-haven dollar|dash for cash|dollar shortage)\b"}
DRV_PRO = re.compile(r"^(Reuters|Bloomberg|CNBC|Financial Times|AP|Associated Press|Wall Street Journal|WSJ|FinancialJuice|investingLive|MarketWatch|Investing\.com|Barron|UBS|Goldman|JPMorgan|Morgan Stanley|BNP|ING|Société Générale|Nomura|Deutsche|Commerzbank|Wells Fargo|BofA|Citi)", re.I)
DRV_STOP2 = set("again also amid back ahead rate rates hike hikes cut cuts dollar monthly bets outlook fjelite live update updates analysis exclusive breaking watch podcast video opinion column explainer factbox january february march april may june july august september october november december monday tuesday wednesday thursday friday saturday sunday".split())
DRV_STOP = set("the a an and or of to in on for with as at by from is are be was were it its this that than after over into amid ahead about up down new says say said will would could may might more most less week weeks day days year years month months us u.s. us. live updates update market markets stock stocks shares price prices rise rises rising fall falls falling gain gains drop drops high higher low lower record top first last since amid what why how who when where today trading trader traders investors investor analysis report reports data global world economy economic set sees see big still just near hit hits".split())


def _drv_headlines(data):
    L = []
    for x in (data.get("flash") or []):
        if x.get("t") and x.get("ts"):
            L.append({"t": x["t"], "l": x.get("l") or "", "ts": x["ts"], "src": x.get("src") or "", "x": (x.get("x") or "")[:240]})
    for x in (data.get("analyses") or []):
        if x.get("t") and x.get("ts"):
            L.append({"t": x["t"], "l": x.get("l") or "", "ts": x["ts"], "src": x.get("src") or x.get("bank") or "", "x": (x.get("x") or "")[:240], "bank": 1})
    seen, out = set(), []
    for x in sorted(L, key=lambda y: y["ts"], reverse=True):
        k = re.sub(r"[^a-z0-9]", "", x["t"].lower())[:70]
        if k in seen:
            continue
        seen.add(k)
        if DRV_MKT.search(x["t"] + " " + x["x"]) or x.get("bank"):
            out.append(x)
    return out


def _drv_narr(H):
    lim = (NOW - timedelta(hours=24)).strftime("%Y-%m-%dT%H:%MZ")
    h24 = [x for x in H if x["ts"] >= lim]
    res = {}
    for tid, rx_ in DRV_NARR.items():
        rx = re.compile(rx_, re.I)
        m24 = [x for x in h24 if rx.search(x["t"] + " " + x["x"])]
        mall = [x for x in H if rx.search(x["t"] + " " + x["x"])]
        sh24 = len(m24) / max(1, len(h24))
        shall = len(mall) / max(1, len(H))
        arts = sorted(m24 or mall[:6], key=lambda x: (not DRV_PRO.search(x["src"]), x["ts"]), reverse=False)
        arts = sorted(arts[:12], key=lambda x: x["ts"], reverse=True)[:6]
        res[tid] = {"n24": len(m24), "N24": len(h24), "sh24": round(sh24, 3), "shall": round(shall, 3), "mom": round(sh24 / shall, 2) if shall else None,
                    "arts": [{"t": a["t"], "l": a["l"], "ts": a["ts"], "src": a["src"]} for a in arts]}
    return res, h24


def _drv_emerging(H, h24):
    """Sujets émergents : mots et paires de mots qui apparaissent beaucoup plus souvent dans les titres de marché des 24 dernières heures
    qu'avant, et qui ne sont pas déjà couverts par un thème suivi."""
    old = [x for x in H if x not in h24]
    known = re.compile("|".join(DRV_NARR.values()), re.I)
    srcw = set(w.lower() for x in H for w in re.findall(r"[A-Za-z]+", x.get("src") or ""))
    lowv = set(w for x in H for w in re.findall(r"\b[a-zà-ÿ][a-zà-ÿ'-]+\b", (x.get("t") or "") + " " + (x.get("x") or "")))  # mots courants : vus en minuscules
    ccy = {"USD", "EUR", "JPY", "GBP", "CHF", "AUD", "NZD", "CAD", "CNY", "FX", "ETF", "IPO", "CEO", "GDP", "CPI"}
    def toks(t):
        w = re.findall(r"[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'.&-]+", t)
        u = set()
        for i, x in enumerate(w):
            xs = x.strip(".'-")
            if len(xs) < 3 or xs.lower() in DRV_STOP or xs.lower() in srcw or xs.lower() in DRV_STOP2:
                continue
            if xs in ccy or xs.lower() in lowv:  # un mot qu'on voit aussi en minuscules n'est pas un nom propre
                continue
            if (i > 0 and xs[0].isupper()) or (xs.isupper() and len(xs) >= 3):  # noms propres et sigles (pas le premier mot du titre)
                u.add(xs)
        for i in range(len(w) - 1):
            a, b = w[i].strip(".'-"), w[i + 1].strip(".'-")
            if a[:1].isupper() and b[:1].isupper() and a.lower() not in DRV_STOP and b.lower() not in DRV_STOP and a.lower() not in srcw and len(a) > 1 and len(b) > 1 and not (a.lower() in lowv and b.lower() in lowv) and not (a in ccy or b in ccy):
                u.add(a + " " + b)
        return u
    c24, cold, ex = {}, {}, {}
    srcs = {}
    for x in h24:
        for k in toks(x["t"]):
            c24[k] = c24.get(k, 0) + 1
            ex.setdefault(k, []).append(x)
            srcs.setdefault(k, set()).add(re.sub(r" (Monde|Économie|Politique|Marchés)$", "", x.get("src") or ""))
    for x in old:
        for k in toks(x["t"]):
            cold[k] = cold.get(k, 0) + 1
    days_old = max(1.0, (len(old) / max(1, len(h24))))
    out = []
    for k, n in c24.items():
        if n < 3 or known.search(k) or len(srcs.get(k, ())) < 2:
            continue
        ratio = n / ((cold.get(k, 0) / days_old) + 0.5)
        if ratio >= 2:
            out.append({"k": k, "n": n, "ratio": round(ratio, 1), "arts": [{"t": a["t"], "l": a["l"], "ts": a["ts"], "src": a["src"]} for a in ex[k][:3]]})
    out.sort(key=lambda x: (-x["n"] * min(x["ratio"], 6)))
    keep, used = [], set()
    for o in out:  # éviter les doublons (mot seul déjà inclus dans une paire retenue)
        if any(o["k"].lower() in u.lower() or u.lower() in o["k"].lower() for u in used):
            continue
        used.add(o["k"])
        keep.append(o)
        if len(keep) >= 6:
            break
    return keep


def do_drivers(data):
    lab = "Moteur d'identification des drivers (calcul du terminal)"
    old = PREVIOUS.get("drv_engine") or {}
    # ---------- réactions des marchés (24 h en horaire si possible, 5 jours en quotidien) ----------
    R = {}
    for aid, an, kind, key, lvl, ik in DRV_ASSETS:
        S = _drv_series(data, kind, key)
        c1, z1 = _drv_move(S, 1, lvl)
        c5, z5 = _drv_move(S, 5, lvl)
        c20, z20 = _drv_move(S, 20, lvl)
        src, t = "clôture du " + (S[-1][0] if S else "?"), (S[-1][0] if S else None)
        if ik:
            ci, zi, ti = _drv_intraday24(data, ik, lvl)
            if zi is not None:
                c1, z1, src, t = ci, zi, "24 h glissantes (horaire)", ti
        if S:
            R[aid] = {"n": an, "lvl": lvl, "v": S[-1][1], "c1": c1, "z1": z1, "c5": c5, "z5": z5, "c20": c20, "src": src, "t": t}
    fp = _drv_fedpricing(data)
    sur = _drv_surprises(data)
    geo = _drv_geo(data)
    H = _drv_headlines(data)
    NARR, h24 = _drv_narr(H)
    EMG = _drv_emerging(H, h24)
    TR = data.get("trade_reg") or PREVIOUS.get("trade_reg") or {}
    themes = []
    for T in DRV_THEMES:
        core = R.get(T["core"])
        if not core:
            continue
        zc1, zc5 = core.get("z1") or 0, core.get("z5") or 0
        imp, ev, sgn_imp = 0.0, [], 0
        age_h = None
        # impulsions propres au thème
        if T["id"] in ("fed", "infl", "growth"):
            for s_ in sur:
                if s_["c"] != "USD" or (s_["th"] != T["id"] and not (T["id"] == "fed" and s_["th"] in ("infl", "growth"))):
                    continue
                if not s_["u"]:
                    ev.append({"k": s_["key"], "t": "%s : %s contre %s prévu (conforme)" % (s_["t"], s_["a"], s_["f"]), "d": s_["d"], "w": 0})
                    continue
                w = s_["imp"] * min(1.0, abs(s_["u"]) / 2) * (0.6 if T["id"] == "fed" and s_["th"] != "fed" else 1)
                h = (NOW - datetime.strptime(s_["d"][:16], "%Y-%m-%dT%H:%M").replace(tzinfo=timezone.utc)).total_seconds() / 3600
                w *= 0.5 ** (h / 36)
                imp += w
                sgn_imp += w * (1 if s_["u"] > 0 else -1)
                age_h = h if age_h is None else min(age_h, h)
                ev.append({"k": s_["key"], "t": "%s : %s contre %s prévu (%s)" % (s_["t"], s_["a"], s_["f"], "plus fort que prévu" if s_["u"] > 0 else "plus faible que prévu"), "d": s_["d"], "w": round(w, 2)})
        if T["id"] == "fed" and fp and fp.get("z1") is not None:
            w = min(1.0, abs(fp["z1"]) / 2.5) * 0.9
            imp += w
            sgn_imp += w * (1 if fp["ch1"] > 0 else -1)
            ev.append({"k": "zq|" + str(fp["asof"])[:10], "t": "Contrats à terme sur les fed funds : taux attendu %s pb sur 1 jour, %s pb sur 5 jours (%.2f %%)" % (("+" if fp["ch1"] >= 0 else "") + str(fp["ch1"]), ("+" if fp["ch5"] >= 0 else "") + str(fp["ch5"]), fp["now"]), "d": str(fp["asof"]), "w": round(w, 2)})
        if T["id"] == "geo":
            sc = geo.get("score")
            if geo["n24"] > max(3, geo["avg"] * 1.3) or geo["off24"]:
                w = min(1.0, 0.3 + 0.1 * len(geo["off24"]) + max(0, geo["n24"] - geo["avg"]) / max(4, geo["avg"] * 2))
                d_ = 1 if geo["n24"] >= geo["desc"] else -1
                imp += w
                sgn_imp += w * d_
                age_h = 6
                ev.append({"k": "geo|" + TODAY, "t": "%d titres de conflit en 24 h (moyenne %s/jour), dont %d de sources officielles ou maritimes ; %d titres d'apaisement" % (geo["n24"], geo["avg"], len(geo["off24"]), geo["desc"]), "d": NOW.strftime("%Y-%m-%dT%H:%MZ"), "w": round(w, 2)})
                for x in geo["off24"][:3]:
                    ev.append({"k": "geoi|" + (x.get("l") or x.get("t"))[:80], "t": "%s (%s)" % (x.get("t"), x.get("src")), "d": x.get("ts"), "w": 0})
            if sc is not None:
                ev.append({"k": "thermo", "t": "Thermomètre du risque géopolitique : %s/100" % sc, "d": NOW.strftime("%Y-%m-%dT%H:%MZ"), "w": 0})
        if T["id"] == "oil":  # information nouvelle = titres sur l'offre de pétrole (OPEP+, sanctions, blocages), pas le seul mouvement du prix
            ol = [x for x in ((data.get("geo_journal") or {}).get("it") or [])[:400] if (x.get("ts") or "") >= (NOW - timedelta(hours=36)).strftime("%Y-%m-%dT%H:%MZ") and re.search(r"\b(opec\+?|output (cut|cuts|hike|increase)|production (cut|halt|outage)|supply (disruption|outage|cut)|exports? (halt|ban|resum\w*)|refinery (attack|fire|outage|strike)|pipeline (attack|explosion|halt|shut\w*)|oil (embargo|sanctions?))\b", x.get("t") or "", re.I)]
            if len(ol) >= 2:
                w = min(0.8, 0.15 * len(ol))
                imp += w
                sgn_imp += w * (1 if zc1 >= 0 else -1)
                age_h = 12
                ev.append({"k": "oil|" + TODAY, "t": "%d titres sur l'offre de pétrole en 36 h (ex. : %s)" % (len(ol), ol[0].get("t")), "d": ol[0].get("ts"), "w": round(w, 2)})
        if T["id"] == "trade":
            lim48 = (NOW - timedelta(hours=48)).strftime("%Y-%m-%d")
            docs = [r for r in (TR.get("us") or []) if (r.get("d") or "") >= lim48 and (r.get("ty") in ("Presidential Document", "Rule") or "Trade Representative" in (r.get("ag") or ""))] + [r for r in (TR.get("ustr") or []) if (r.get("d") or "") >= lim48]
            na = NARR.get("trade") or {}
            arts_ = na.get("arts") or []
            esc_ = sum(1 for a in arts_ if re.search(r"\b(new tariffs?|raise[sd]? tariffs?|hike[sd]? tariffs?|threat\w*|retaliat\w*|escalat\w*|impose[sd]?)\b", a["t"], re.I))
            de_ = sum(1 for a in arts_ if re.search(r"\b(deal|truce|agreement|pause[sd]?|exempt\w*|cut[s]? tariffs?|lower[s]? tariffs?|talks progress)\b", a["t"], re.I))
            if docs or (na.get("n24") or 0) >= 3:
                w = min(1.0, 0.2 * len(docs) + 0.08 * (na.get("n24") or 0))
                imp += w
                sgn_imp += w * (1 if esc_ >= de_ else -1)
                age_h = 12
                if docs:
                    ev.append({"k": "trreg|" + (docs[0].get("l") or docs[0].get("t"))[:80], "t": "%d acte(s) officiel(s) américain(s) sur le commerce en 48 h, dont : %s" % (len(docs), docs[0].get("t")), "d": docs[0].get("d"), "w": round(min(1.0, 0.2 * len(docs)), 2)})
        if T["id"] == "tech":
            na = NARR.get("tech") or {}
            if (na.get("n24") or 0) >= 3:
                w = min(0.8, 0.08 * na["n24"])
                imp += w
                sgn_imp += w * (1 if ((R.get("nq") or {}).get("z1") or 0) >= 0 else -1)
                age_h = 12
        # direction : impulsion si elle existe, sinon le mouvement de l'indicateur central
        d = (1 if sgn_imp > 0 else -1) if abs(sgn_imp) > 0.1 else (1 if (zc1 or zc5) >= 0 else -1) * (-1 if T.get("inv") else 1)
        if T["id"] == "usdfund":
            us2 = (R.get("us2y") or {}).get("z1") or 0
            if abs(us2) >= 0.8 and (us2 > 0) == (zc1 > 0):
                imp -= 0.5  # le dollar suit les taux : ce n'est pas une demande de liquidité
        # cohérence entre actifs (fenêtre 24 h et 5 jours mêlées)
        num, den, agree, against, mk = 0.0, 0.0, 0, 0, []
        for aid, w in T["pat"].items():
            r = R.get(aid)
            if not r or not w:
                continue
            z = (r.get("z1") or 0) * 0.6 + (r.get("z5") or 0) * 0.4
            exp = w * d
            m = max(-2.0, min(2.0, z)) * (1 if exp > 0 else -1)
            num += abs(w) * m
            den += abs(w) * 2
            if abs(z) >= 0.4:
                if m > 0:
                    agree += 1
                else:
                    against += 1
            mk.append({"a": aid, "n": r["n"], "c1": r.get("c1"), "z1": r.get("z1"), "c5": r.get("c5"), "exp": 1 if exp > 0 else -1, "ok": (m > 0) if abs(z) >= 0.4 else None, "lvl": r["lvl"], "src": r["src"]})
        coh = num / den if den else 0
        M = min(1.0, (abs(zc1) * 0.6 + abs(zc5) * 0.4) / 2)
        I = max(0.0, min(1.0, imp))
        N = 0.5 ** ((age_h if age_h is not None else 72) / 24) if I > 0 else 0.15
        c5d, c20d = core.get("c5") or 0, core.get("c20") or 0
        P = 1.0 if (c5d > 0) == (c20d > 0) and abs(core.get("z5") or 0) >= 0.5 else 0.4
        na = NARR.get(T["id"]) or {}
        Nr = max(0.0, min(1.0, (na.get("sh24") or 0) * 4)) * (0.7 + 0.3 * min(1.0, na.get("mom") or 0))
        score = round(100 * (0.25 * I + 0.15 * Nr + 0.20 * M + 0.25 * max(0, coh) + 0.08 * N + 0.07 * P))
        nev = sum(1 for e in ev if e.get("w")) + (1 if agree >= 2 else 0) + (1 if (na.get("n24") or 0) >= 3 else 0)
        fresh = 1.0 if core["src"].startswith("24 h") else 0.6
        conf = round(100 * max(0, min(1, 0.45 * max(0, coh) + 0.20 * fresh + 0.20 * min(1, nev / 2) + 0.15 * (1 - (against / max(1, agree + against))))))
        status = "observé"
        reasons = []
        if (I >= 0.4 or M >= 0.6) and coh < -0.15:
            status = "contredit"
            reasons.append("les marchés réagissent à l'inverse de ce que ce thème implique (%d actifs contre, %d pour)" % (against, agree))
        ostate = next((x for x in (old.get("themes") or []) if x.get("id") == T["id"]), None)
        if ostate and ostate.get("score", 0) >= 40 and score <= ostate["score"] - 15 and status != "contredit":
            status = "en perte d'influence"
            reasons.append("score passé de %d à %d depuis le passage précédent" % (ostate["score"], score))
        elif I > 0 and (age_h or 0) > 48 and M < 0.3 and status != "contredit":
            status = "en perte d'influence"
            reasons.append("l'information date de plus de 48 h et les marchés ne bougent plus : effet déjà intégré dans les prix")
        themes.append({"id": T["id"], "n": T["n"], "cat": T["cat"], "dir": d, "dirt": T["up"] if d > 0 else T["down"], "score": score, "conf": conf, "status": status, "why": T["why"], "mech": T["mech"], "inval": T["inval"],
                       "parts": {"impulsion": round(I, 2), "narratif": round(Nr, 2), "ampleur": round(M, 2), "coherence": round(coh, 2), "nouveaute": round(N, 2), "persistance": round(P, 2)},
                       "narr": {"n24": na.get("n24"), "N24": na.get("N24"), "sh24": na.get("sh24"), "mom": na.get("mom"), "arts": na.get("arts") or []},
                       "ev": ev[:8], "mk": mk, "agree": agree, "against": against, "core": T["core"], "reasons": reasons})
    themes.sort(key=lambda x: (x["status"] != "contredit", x["score"]), reverse=True)
    live = [t for t in themes if t["status"] not in ("contredit",)]
    live.sort(key=lambda x: x["score"], reverse=True)
    dom = None
    if live and live[0]["score"] >= 50 and live[0]["conf"] >= 50 and (len(live) < 2 or live[0]["score"] - live[1]["score"] >= 8):
        dom = live[0]["id"]
        live[0]["status"] = "dominant"
        live[0]["reasons"].insert(0, "meilleur score (%d) avec une confiance de %d et %d points d'avance" % (live[0]["score"], live[0]["conf"], live[0]["score"] - (live[1]["score"] if len(live) > 1 else 0)))
    for t in live:
        if t["status"] == "observé" and t["score"] >= 30:
            t["status"] = "secondaire"
    # ---------- trace des changements ----------
    changes = list(old.get("changes") or [])
    otm = dict((x["id"], x) for x in (old.get("themes") or []))
    now_s = NOW.strftime("%Y-%m-%dT%H:%MZ")
    last_info = old.get("last_info")
    seen = set(old.get("seen") or [])
    newk = [e for t in themes for e in t["ev"] if e.get("w") and e["k"] not in seen]
    if old.get("dominant") != dom:
        o = next((t for t in themes if t["id"] == old.get("dominant")), None)
        changes.insert(0, {"t": now_s, "k": "dominant", "from": old.get("dominant"), "to": dom,
                           "x": ("Nouveau driver dominant : %s (%s)" % (next(t["n"] for t in themes if t["id"] == dom), next(t["dirt"] for t in themes if t["id"] == dom)) if dom else "Plus de driver dominant clairement confirmé") +
                           (" ; ancien : %s (%s)" % (o["n"], o["status"]) if o else "")})
        last_info = now_s
    for t in themes:
        ot = otm.get(t["id"])
        if ot and ot.get("status") != t["status"] and not (t["status"] == "dominant" or ot.get("status") == "dominant"):
            changes.insert(0, {"t": now_s, "k": "statut", "id": t["id"], "x": "%s : %s → %s%s" % (t["n"], ot.get("status"), t["status"], (" (" + t["reasons"][0] + ")") if t["reasons"] else "")})
        if ot and ot.get("dir") != t["dir"] and t["score"] >= 30:
            changes.insert(0, {"t": now_s, "k": "sens", "id": t["id"], "x": "%s : le sens s'inverse (%s)" % (t["n"], t["dirt"])})
    for e in (newk if old.get("asof") else [])[:6]:
        th = next(t for t in themes if e in t["ev"])
        kind = "information nouvelle"
        if dom and th["id"] == dom:
            kind = "confirmation du driver dominant" if th["dir"] == (otm.get(dom) or {}).get("dir") else "contradiction du scénario précédent"
        changes.insert(0, {"t": now_s, "k": "info", "id": th["id"], "x": "%s — %s : %s" % (kind, th["n"], e["t"])})
        last_info = now_s
    # ---------- catalyseurs à venir, rattachés aux thèmes ----------
    cats = []
    for e in ((data.get("calendar") or {}).get("events") or []):
        if e.get("i") != "High" or e.get("c") not in ("USD", "EUR", "JPY", "GBP") or not ((e.get("d") or "") > now_s[:16] and (e.get("d") or "") < (NOW + timedelta(days=7)).strftime("%Y-%m-%dT%H:%M")):
            continue
        th = next((t for t, rx, _ in DRV_EVT if rx.search(e.get("t") or "")), None)
        cats.append({"t": e["t"], "c": e["c"], "d": e["d"], "f": e.get("f"), "p": e.get("p"), "th": th})
    for c, b in ((data.get("cbprob") or {}).get("b") or {}).items():
        if b.get("meet") and b["meet"] >= TODAY and b["meet"] <= (NOW + timedelta(days=21)).strftime("%Y-%m-%d"):
            cats.append({"t": "Décision de la banque centrale (%s) : attendu %s (%s %%)" % (c, b.get("what"), b.get("p")), "c": c, "d": b["meet"] + "T12:00:00Z", "th": "fed" if c == "USD" else None, "cb": 1})
    cats.sort(key=lambda x: x["d"])
    # ---------- moteurs par actif ----------
    rel = {"gold": {"real": 1, "fed": 0.9, "usdfund": 0.6, "risk": 0.6, "geo": 0.8, "infl": 0.5, "oil": 0.2, "growth": 0.3, "trade": 0.5, "tech": 0.2},
           "eurusd": {"fed": 1, "growth": 0.6, "infl": 0.5, "usdfund": 0.8, "risk": 0.4, "oil": 0.4, "geo": 0.3, "real": 0.4, "trade": 0.6, "tech": 0.2},
           "usdjpy": {"fed": 1, "real": 0.8, "risk": 0.9, "oil": 0.4, "usdfund": 0.4, "geo": 0.3, "growth": 0.4, "infl": 0.3, "tech": 0.6, "trade": 0.5},
           "dxy": {"fed": 1, "usdfund": 1, "risk": 0.6, "growth": 0.6, "real": 0.6, "infl": 0.4, "geo": 0.3, "oil": 0.2, "trade": 0.5, "tech": 0.3},
           "nq": {"tech": 1, "fed": 0.7, "real": 0.6, "risk": 0.8, "trade": 0.6, "growth": 0.5, "geo": 0.3}}
    assets = {}
    for a, M_ in rel.items():
        L = sorted([{"id": t["id"], "n": t["n"], "w": round(t["score"] * M_.get(t["id"], 0) * (0.3 if t["status"] == "contredit" else 1)), "rel": M_.get(t["id"], 0), "status": t["status"], "dirt": t["dirt"],
                     "eff": next((m["exp"] for m in t["mk"] if m["a"] == a), None)} for t in themes if M_.get(t["id"])], key=lambda x: -x["w"])
        assets[a] = {"top": L[:4], "move": R.get(a)}
    # facteurs propres à l'actif (mesurés)
    cb = (data.get("cbprob") or {})
    def _cbd(c):
        h = (cb.get("hist") or {}).get(c) or []
        return (h[-1].get("r6"), (h[-1].get("r6") or 0) - (h[0].get("r6") or 0), h[0].get("d"), h[-1].get("d")) if len(h) >= 2 and h[-1].get("r6") is not None else None
    us, eu, jp = _cbd("USD"), _cbd("EUR"), _cbd("JPY")
    if us and eu:
        assets["eurusd"]["spec"] = "Différentiel Fed / BCE (taux attendus dans 6 mois) : Fed %.2f %%, BCE %.2f %% ; variation depuis le %s : Fed %+.0f pb, BCE %+.0f pb." % (us[0], eu[0], us[2], us[1] * 100, eu[1] * 100)
    if us and jp:
        assets["usdjpy"]["spec"] = "Différentiel Fed / BoJ (taux attendus dans 6 mois) : Fed %.2f %%, BoJ %.2f %% ; variation depuis le %s : Fed %+.0f pb, BoJ %+.0f pb." % (us[0], jp[0], us[2], us[1] * 100, jp[1] * 100)
    uj = R.get("usdjpy")
    if uj:
        hl = [x for x in (data.get("flash") or [])[:300] if re.search(r"\bintervention|intervene|MoF|Katayama|Mimura|yen\b", x.get("t") or "", re.I) and re.search(r"yen|jpy", x.get("t") or "", re.I)]
        assets["usdjpy"]["interv"] = {"lvl": uj["v"], "c5": uj.get("c5"), "n": len(hl), "hl": [{"t": x.get("t"), "l": x.get("l"), "ts": x.get("ts"), "src": x.get("src")} for x in hl[:3]],
                                      "txt": "USD/JPY à %.2f (%s sur 5 jours) ; %d titre(s) récents sur une intervention possible au Japon." % (uj["v"], ("%+.2f %%" % uj["c5"]) if uj.get("c5") is not None else "–", len(hl))}
    for e_ in EMG:  # un sujet émergent nouveau entre dans l'historique
        if e_["k"] not in seen:
            changes.insert(0, {"t": now_s, "k": "emergent", "x": "Sujet émergent dans les titres de marché : « %s » (%d titres en 24 h, %s fois plus que d'habitude)" % (e_["k"], e_["n"], e_["ratio"])})
    seen |= set(e_["k"] for e_ in EMG)
    data["drv_engine"] = {"asof": now_s, "dominant": dom, "themes": themes, "assets": assets, "cats": cats[:30], "changes": changes[:150], "emerging": EMG, "nh24": len(h24), "nh": len(H), "last_info": last_info or now_s,
                          "last_change": changes[0]["t"] if changes else None, "geo_score": geo.get("score"), "fed": fp, "seen": list(seen | set(e["k"] for t in themes for e in t["ev"] if e.get("w")))[-400:],
                          "R": R, "src": "Séries du robot : Yahoo (cours horaires et quotidiens), FRED (taux, taux réels, inflation attendue, crédit), CME via Yahoo (fed funds), calendrier économique, journal géopolitique."}
    note("drivers", lab + (" : dominant " + dom if dom else " : aucun driver dominant confirmé"), "intraday", True, TODAY)

# ---------------------------------------------------------------- Banque mondiale + FMI (tous les pays)
WB_IND = [("FP.CPI.TOTL.ZG", "inf", "Inflation annuelle (Banque mondiale)"), ("NY.GDP.MKTP.KD.ZG", "gdp", "Croissance du PIB (Banque mondiale)"),
          ("SL.UEM.TOTL.ZS", "unemp", "Chômage, estimation OIT (Banque mondiale)"), ("BN.CAB.XOKA.GD.ZS", "ca", "Compte courant, % PIB (Banque mondiale)"),
          ("FR.INR.LEND", "lend", "Taux prêteur bancaire (Banque mondiale)")]
IMF_IND = [("PCPIPCH", "inf_f", "Inflation, prévision FMI (WEO)"), ("NGDP_RPCH", "gdp_f", "Croissance, prévision FMI (WEO)")]


def do_world(data):
    w = {}

    def wb(ind):
        code, key, label = ind
        url = "https://api.worldbank.org/v2/country/all/indicator/%s?format=json&mrnev=1&per_page=600" % code
        try:
            j = json.loads(http("wb_%s.json" % key, url, tries=2, timeout=40))
            rows = j[1] if isinstance(j, list) and len(j) > 1 else []
            n, newest = 0, ""
            for r in rows or []:
                iso, v = r.get("countryiso3code"), num(r.get("value"))
                if iso and v is not None:
                    with LOCK:
                        w.setdefault(iso, {"n": (r.get("country") or {}).get("value")})[key] = [round(v, 2), r.get("date")]
                    n += 1
                    newest = max(newest, r.get("date") or "")
            if not n:
                raise ValueError("aucune valeur")
            note("wb." + key, label, "annual", True, newest + "-12-31" if newest else None, url="https://data.worldbank.org/indicator/" + code)
        except Exception as e:
            note("wb." + key, label, "annual", False, err=e, url="https://data.worldbank.org/indicator/" + code)
    yr = str(NOW.year)

    def imf(ind):
        code, key, label = ind
        url = "https://www.imf.org/external/datamapper/api/v1/%s?periods=%s" % (code, yr)
        try:
            j = json.loads(http("imf_%s.json" % key, url, tries=2, timeout=40, headers={
                "Accept": "application/json, text/plain, */*", "Referer": "https://www.imf.org/external/datamapper/"}))
            vals = (j.get("values") or {}).get(code) or {}
            n = 0
            for iso, per in vals.items():
                v = num((per or {}).get(yr))
                if v is not None and len(iso) == 3:
                    with LOCK:
                        w.setdefault(iso, {})[key] = [round(v, 2), yr]
                    n += 1
            if not n:
                raise ValueError("aucune valeur")
            note("imf." + key, label + " " + yr, "annual", True, TODAY, url="https://www.imf.org/external/datamapper/" + code)
        except Exception as e:
            note("imf." + key, label + " " + yr, "annual", False, err=e, url="https://www.imf.org/external/datamapper/" + code)
    with ThreadPoolExecutor(7) as ex:
        list(ex.map(wb, WB_IND))  # FMI retiré le 30 oct. 2026 : il refuse les serveurs de GitHub (403)
    data["world"] = w


# ---------------------------------------------------------------- Saisonnalité 20 ans (fichier séparé)
GH = "https://raw.githubusercontent.com/datasets/"
FX_CSV = GH + "exchange-rates/main/data/daily.csv"          # Fed H.10 (relais datahub/FRED)
GOLD_CSV = GH + "gold-prices/main/data/monthly.csv"         # Banque mondiale « Pink Sheet », moyennes mensuelles
# Pays H.10 → (paire, inverser ?). Vérifié le 30 oct. 2026 : ce fichier donne TOUTES les devises en unités par dollar
# (Euro = 0,8929 quand la BCE donne EUR/USD = 1,1193), donc EUR, GBP, AUD, NZD sont inversés pour obtenir la cotation marché.
FX_MAP = {"Euro": ("EURUSD", True), "United Kingdom": ("GBPUSD", True), "Japan": ("USDJPY", False), "Switzerland": ("USDCHF", False),
          "Australia": ("AUDUSD", True), "Canada": ("USDCAD", False), "New Zealand": ("NZDUSD", True)}


SEAS_YH = [("GOLD", "GC=F", "Or (contrat à terme, clôtures)"), ("SPX", "^GSPC", "S&P 500"), ("NDX", "^NDX", "Nasdaq 100"), ("DXY", "DX-Y.NYB", "Dollar (DXY)")]


def month_stats(rets, years):
    out = []
    for m in range(1, 13):
        xs = [rets[(y, m)] for y in years if (y, m) in rets]
        if not xs:
            out.append(None)
            continue
        out.append({"avg": round(sum(xs) / len(xs), 3), "med": round(statistics.median(xs), 3),
                    "win": round(sum(1 for x in xs if x > 0) / len(xs) * 100), "n": len(xs)})
    return out


def week_stats(wrets, years):
    out = []
    for w in range(1, 53):
        xs = [wrets[(y, w)] for y in years if (y, w) in wrets]
        out.append({"avg": round(sum(xs) / len(xs), 3), "win": round(sum(1 for x in xs if x > 0) / len(xs) * 100), "n": len(xs)} if xs else None)
    return out



# ---------------------------------------------------------------- Saisonnalité quotidienne (2 déc. 2026)
# Un fichier par marché (data/sd-<CLE>.json) : clôtures quotidiennes depuis 1971 au plus (Yahoo, range=max), pour la courbe
# saisonnière, la fenêtre glissable et la recherche des meilleures fenêtres du site. Recalcul une fois par jour.
SD_LIST = [("GOLD", "GC=F", "Or", "Métaux"), ("SILVER", "SI=F", "Argent", "Métaux"), ("DXY", "DX-Y.NYB", "Dollar (DXY)", "Dollar"),
           ("EURUSD", "EURUSD=X", "EUR/USD", "Majeures"), ("GBPUSD", "GBPUSD=X", "GBP/USD", "Majeures"), ("USDJPY", "JPY=X", "USD/JPY", "Majeures"),
           ("USDCHF", "CHF=X", "USD/CHF", "Majeures"), ("AUDUSD", "AUDUSD=X", "AUD/USD", "Majeures"), ("USDCAD", "CAD=X", "USD/CAD", "Majeures"),
           ("NZDUSD", "NZDUSD=X", "NZD/USD", "Majeures"), ("EURJPY", "EURJPY=X", "EUR/JPY", "Croisées"), ("GBPJPY", "GBPJPY=X", "GBP/JPY", "Croisées"),
           ("EURGBP", "EURGBP=X", "EUR/GBP", "Croisées"), ("AUDJPY", "AUDJPY=X", "AUD/JPY", "Croisées"), ("SPX", "^GSPC", "S&P 500", "Indices"),
           ("NDX", "^NDX", "Nasdaq 100", "Indices"), ("DJI", "^DJI", "Dow Jones", "Indices"), ("DAX", "^GDAXI", "DAX", "Indices"),
           ("NIKKEI", "^N225", "Nikkei 225", "Indices"), ("OIL", "CL=F", "Pétrole WTI", "Matières premières"), ("BTC", "BTC-USD", "Bitcoin", "Crypto")]


def do_seas_daily(data):
    idx_path = os.path.join(ROOT, "data", "sd-index.json")
    try:
        with open(idx_path, encoding="utf-8") as f:
            old = json.load(f)
        if old.get("day") == TODAY and os.environ.get("MF_SEAS_FORCE") != "1":
            note("seasd", "Saisonnalité quotidienne (%d marchés)" % len(old.get("a", [])), "daily", True, TODAY)
            return
    except Exception:
        old = {}
    idx, bad = [], []
    for key, sym, nm, cat in SD_LIST:
        try:
            url = "https://query1.finance.yahoo.com/v8/finance/chart/%s?interval=1d&period1=31536000&period2=%d" % (urllib.parse.quote(sym), int(time.time()))  # range=max renvoie des barres mensuelles
            r = json.loads(http("sd_%s.json" % key, url, tries=2, timeout=60))["chart"]["result"][0]
            off = (r.get("meta") or {}).get("gmtoffset") or 0
            pts = {}
            for t_, c in zip(r.get("timestamp") or [], r["indicators"]["quote"][0].get("close") or []):
                if c and c > 0:
                    d = datetime.fromtimestamp(t_ + off, timezone.utc).date()
                    if d.year >= 1971:
                        pts[d] = c
            ds = sorted(pts)
            if len(ds) < 750:
                raise ValueError("historique trop court (%d jours)" % len(ds))
            # garde-fou : on retire les points aberrants (saut de plus de 25 % aller-retour, fréquent dans les vieux cours de change)
            clean = [ds[0]]
            for i in range(1, len(ds) - 1):
                a, b, c2 = pts[clean[-1]], pts[ds[i]], pts[ds[i + 1]]
                if abs(b / a - 1) > 0.25 and abs(c2 / a - 1) < 0.1:
                    continue
                clean.append(ds[i])
            clean.append(ds[-1])
            d0, o, cl, prev = clean[0], [], [], clean[0]
            for d in clean:
                o.append((d - prev).days)
                prev = d
                v = pts[d]
                cl.append(float("%.6g" % v))
            out = {"k": key, "n": nm, "sym": sym, "c0": cat, "t0": d0.isoformat(), "asof": clean[-1].isoformat(), "o": o, "c": cl}
            with open(os.path.join(ROOT, "data", "sd-%s.json" % key), "w", encoding="utf-8") as f:
                json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
            idx.append({"k": key, "n": nm, "cat": cat, "sym": sym, "y0": clean[0].year, "asof": clean[-1].isoformat()})
        except Exception as e:
            bad.append(key)
            DIAG["seasd_" + key] = fr_err(e)[:100]
            prev_i = [a for a in old.get("a", []) if a.get("k") == key]
            if prev_i and os.path.exists(os.path.join(ROOT, "data", "sd-%s.json" % key)):
                idx.append(prev_i[0])
    if idx:
        with open(idx_path, "w", encoding="utf-8") as f:
            json.dump({"day": TODAY, "src": "Yahoo Finance (clôtures quotidiennes, via le robot)", "a": idx}, f, ensure_ascii=False, separators=(",", ":"))
    note("seasd", "Saisonnalité quotidienne : %d marchés" % (len(idx)) + (" (en panne : " + ", ".join(bad) + ")" if bad else ""), "daily", bool(idx), TODAY if idx else None,
         err=None if idx else "aucun marché relevé")

def do_seasonal(force=False):
    """Recalcule data/seasonal.json au plus une fois par semaine (les historiques bougent peu)."""
    if not force and os.path.exists(OUT_SEAS):
        try:
            with open(OUT_SEAS, encoding="utf-8") as f:
                old = json.load(f)
            if (NOW - datetime.strptime(old["generated"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)).days < 7 and old.get("series") and "ym" in (old["series"].get("EURUSD") or {}):
                note("seas", "Saisonnalité 20 ans (recalcul hebdomadaire)", "weekly", True, old["generated"][:10], url=FX_CSV)
                return
        except Exception:
            pass
    y1 = NOW.year - 1
    years = list(range(y1 - 19, y1 + 1))

    def ym(rets):  # détail année par année (20 ans + année en cours), pour le tableau du site
        return {str(y): [round(rets[(y, m)], 3) if (y, m) in rets else None for m in range(1, 13)] for y in years + [NOW.year]}
    res = {"generated": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"), "years": [years[0], years[-1]], "series": {}}
    errs = []
    # Paires : clôtures quotidiennes Fed H.10
    try:
        daily = {}
        for r in csv.DictReader(io.StringIO(http("fx_daily.csv", FX_CSV, timeout=120))):
            k = FX_MAP.get(r.get("Country"))
            v = num(r.get("Exchange rate") or r.get("Value"))
            if k and v and v > 0 and r["Date"] >= "%d-12-01" % (years[0] - 1):
                daily.setdefault(k[0], []).append((r["Date"], 1 / v if k[1] else v))
        for pair, obs in daily.items():
            obs.sort()
            mclose, wclose = {}, {}
            for d, v in obs:
                dt = date.fromisoformat(d)
                mclose[(dt.year, dt.month)] = v
                iso = dt.isocalendar()
                wclose[(iso[0], iso[1])] = v
            rets, keys = {}, sorted(mclose)
            for a, b in zip(keys, keys[1:]):
                rets[b] = (mclose[b] / mclose[a] - 1) * 100
            wrets, wk = {}, sorted(wclose)
            for a, b in zip(wk, wk[1:]):
                if b[1] <= 52:
                    wrets[b] = (wclose[b] / wclose[a] - 1) * 100
            cur = [round(rets[(NOW.year, m)], 3) if (NOW.year, m) in rets else None for m in range(1, 13)]
            res["series"][pair] = {"basis": "clôtures quotidiennes Fed H.10 (dernier jour du mois / de la semaine)",
                                   "asof": obs[-1][0], "monthly": month_stats(rets, years), "weekly": week_stats(wrets, years), "cur": cur, "ym": ym(rets)}
        if not daily:
            raise ValueError("aucune paire")
        e = res["series"].get("EURUSD")
        if e and not (0.7 < daily["EURUSD"][-1][1] < 1.8):  # garde-fou sur le sens de cotation
            raise ValueError("EUR/USD hors plage, sens de cotation à revoir")
        note("seas.fx", "Saisonnalité 20 ans des paires (Fed H.10)", "monthly", True, max(s["asof"] for s in res["series"].values()), url=FX_CSV)
    except Exception as e:
        errs.append(e)
        note("seas.fx", "Saisonnalité 20 ans des paires (Fed H.10)", "monthly", False, err=e, url=FX_CSV)
    # Or : moyennes mensuelles Banque mondiale
    try:
        mavg = {}
        for r in csv.DictReader(io.StringIO(http("gold_monthly.csv", GOLD_CSV, timeout=60))):
            v = num(r.get("Price"))
            if v and re.match(r"\d{4}-\d{2}$", r.get("Date", "")):
                mavg[(int(r["Date"][:4]), int(r["Date"][5:]))] = v
        keys = sorted(mavg)
        rets = {b: (mavg[b] / mavg[a] - 1) * 100 for a, b in zip(keys, keys[1:])}
        cur = [round(rets[(NOW.year, m)], 3) if (NOW.year, m) in rets else None for m in range(1, 13)]
        last = keys[-1]
        res["series"]["XAUUSD"] = {"basis": "moyennes mensuelles Banque mondiale (Pink Sheet), pas des clôtures",
                                   "asof": "%d-%02d" % last, "monthly": month_stats(rets, years), "weekly": None, "cur": cur, "ym": ym(rets)}
        note("seas.gold", "Saisonnalité 20 ans de l'or (Banque mondiale)", "monthly", True, "%d-%02d-28" % last, url=GOLD_CSV)
    except Exception as e:
        errs.append(e)
        note("seas.gold", "Saisonnalité 20 ans de l'or (Banque mondiale)", "monthly", False, err=e, url=GOLD_CSV)
    # Clôtures mensuelles Yahoo (or au comptant via le contrat à terme, indices, dollar) : vraies clôtures de fin de mois
    for key, sym, nm in SEAS_YH:
        try:
            # clôtures quotidiennes sur 25 ans, puis dernière clôture de chaque mois (les barres mensuelles de Yahoo ont des trous)
            url = "https://query1.finance.yahoo.com/v8/finance/chart/%s?interval=1d&range=25y" % urllib.parse.quote(sym)
            r = json.loads(http("ym_%s.json" % key, url, tries=2, timeout=60))["chart"]["result"][0]
            off = ((r.get("meta") or {}).get("gmtoffset") or 0)
            mc = {}
            for t_, c in zip(r.get("timestamp") or [], r["indicators"]["quote"][0].get("close") or []):
                if c:
                    dt = datetime.fromtimestamp(t_ + off, timezone.utc)
                    mc[(dt.year, dt.month)] = c
            keys = sorted(mc)
            if len(keys) < 120:
                raise ValueError("historique trop court (%d mois)" % len(keys))
            rets = {b: (mc[b] / mc[a] - 1) * 100 for a, b in zip(keys, keys[1:]) if (b[0] - a[0]) * 12 + b[1] - a[1] == 1}
            cur = [round(rets[(NOW.year, m)], 3) if (NOW.year, m) in rets else None for m in range(1, 13)]
            yrs = [y for y in years if any((y, m) in rets for m in range(1, 13))]
            res["series"][key] = {"basis": "dernière clôture quotidienne de chaque mois, Yahoo (%s) ; mois en cours provisoire" % sym, "asof": "%d-%02d" % keys[-1],
                                  "monthly": month_stats(rets, yrs), "weekly": None, "cur": cur, "ym": ym(rets), "n": nm}
            note("seas." + key, "Saisonnalité : " + nm + " (Yahoo, mensuel)", "weekly", True, TODAY, url=url)
        except Exception as e:
            note("seas." + key, "Saisonnalité : " + nm + " (Yahoo, mensuel)", "weekly", False, err=e)
    if res["series"]:
        os.makedirs(os.path.dirname(os.path.abspath(OUT_SEAS)), exist_ok=True)
        with open(OUT_SEAS, "w", encoding="utf-8") as f:
            json.dump(res, f, ensure_ascii=False, separators=(",", ":"))


# ---------------------------------------------------------------- Vidéos (flux publics YouTube, sans clé)
# 30 oct. : Zonebourse retiré (chaîne trouvée inactive depuis 2010), Reuters retiré (surtout politique).
VIDEO_CHANNELS = [("BFM Business", "fr", "BFMBusiness"), ("Bloomberg Television", "en", "markets"),
                  ("CNBC Television", "en", "CNBCtelevision"), ("Kitco News", "en", "kitco")]
YT = "{http://www.youtube.com/xml/schemas/2015}"


def do_videos(data):
    vids, ids = [], dict(PREVIOUS.get("video_ids") or {})
    old = PREVIOUS.get("videos") or []

    def one(ch):
        name, lang, handle = ch
        try:
            cid = ids.get(handle)
            if not cid:  # identifiant mémorisé après la première découverte : ensuite on va directement au flux
                page = http("yt_%s.html" % handle, "https://www.youtube.com/@%s" % handle, tries=2, timeout=25,
                            headers={"Cookie": "CONSENT=YES+1", "Accept-Language": "fr-FR,fr;q=0.9"})
                m = re.search(r'"(?:channelId|externalId)":"(UC[\w-]{22})"', page) or re.search(r'channel_id=(UC[\w-]{22})', page)
                if not m:
                    raise ValueError("identifiant de chaîne introuvable")
                cid = m.group(1)
                with LOCK:
                    ids[handle] = cid
            feed = http("yt_%s.xml" % handle, "https://www.youtube.com/feeds/videos.xml?channel_id=" + cid, tries=2, timeout=25)
            root = ET.fromstring(feed.encode("utf-8"))
            got = []
            for e in list(root.iter(ATOM + "entry"))[:6]:
                vid = e.find(YT + "videoId")
                t = e.find(ATOM + "title")
                d = e.find(ATOM + "published")
                if vid is not None and t is not None:
                    got.append({"ch": name, "lang": lang, "id": vid.text, "t": (t.text or "")[:150], "d": (d.text or "")[:10] if d is not None else None})
            if not got:
                raise ValueError("flux vide")
            with LOCK:
                vids.extend(got)
            note("yt." + handle, "Vidéos " + name, "news", True, max(g["d"] or "" for g in got) or None, url="https://www.youtube.com/@" + handle)
        except Exception as e:
            keep = [v for v in old if v.get("ch") == name]
            if keep:  # on garde les dernières vidéos connues de la chaîne
                with LOCK:
                    vids.extend(keep)
                note("yt." + handle, "Vidéos " + name + " — dernières vidéos connues conservées", "news", True, max(v.get("d") or "" for v in keep) or None, url="https://www.youtube.com/@" + handle)
            else:
                note("yt." + handle, "Vidéos " + name, "news", False, err=e, url="https://www.youtube.com/@" + handle)
    with ThreadPoolExecutor(6) as ex:
        list(ex.map(one, VIDEO_CHANNELS))
    vids.sort(key=lambda v: v["d"] or "", reverse=True)
    data["videos"] = vids[:36]
    data["video_ids"] = ids


# ---------------------------------------------------------------- Trafic maritime : détroits stratégiques (FMI PortWatch)
def do_shipping(data):
    url0 = "https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services/Daily_Chokepoints_Data/FeatureServer/0/query"
    lab = "Trafic des détroits stratégiques (FMI PortWatch)"
    try:
        d0 = NOW - timedelta(days=70)
        flds = "date,portname,n_total,n_tanker,n_container,capacity"
        variants = [  # chaque variante est contrôlée : il faut des données de moins de 30 jours
            {"where": "year >= %d" % d0.year, "orderByFields": "date DESC", "resultRecordCount": "2000"},
            {"where": "year >= %d AND month >= %d" % (NOW.year, max(1, NOW.month - 1)) if NOW.month > 1 else "year >= %d" % NOW.year, "orderByFields": "date DESC", "resultRecordCount": "2000"},
            {"where": "1=1", "orderByFields": "date DESC", "resultRecordCount": "2000"},
            {"where": "1=1", "orderByFields": "OBJECTID DESC", "resultRecordCount": "2000"},
            {"where": "1=1", "orderByFields": "FID DESC", "resultRecordCount": "2000"},
            {"where": "year >= %d" % d0.year, "orderByFields": "date DESC", "resultRecordCount": "2000"},
            {"where": "(year > %d) OR (year = %d AND month >= %d)" % (d0.year, d0.year, d0.month), "resultRecordCount": "2000"},
        ]
        feats, errs = None, []
        for k, v in enumerate(variants):
            try:
                v = dict(v, outFields=flds, returnGeometry="false", f="json")
                jj = json.loads(http("portwatch.json" if k == 0 else "portwatch_%d.json" % k, url0 + "?" + urllib.parse.urlencode(v), timeout=40, tries=1))
                if jj.get("error"):
                    raise ValueError(str(jj["error"].get("message"))[:60])
                got = jj.get("features") or []
                dd = [pw_date((x.get("attributes") or {}).get("date")) for x in got]
                dd = [d for d in dd if d]
                newest_ = max(dd) if dd else ""
                if not got or ageDaysPy(newest_) > 30:
                    raise ValueError("lignes trop anciennes ou vides (%s)" % (newest_ or "aucune date"))
                nports = len(set((x.get("attributes") or {}).get("portname") for x in got))
                if nports < 20:  # le serveur range ses lignes détroit par détroit : il faut couvrir tous les passages
                    raise ValueError("seulement %d passage(s) dans la réponse" % nports)
                feats = got
                DIAG["portwatch_variante"] = k
                break
            except Exception as e:
                errs.append("variante %d : %s" % (k, fr_err(e)))
        DIAG["portwatch_erreurs"] = errs
        if feats is None:
            raise ValueError("aucune variante de requête n'a donné de données récentes")
        by = {}
        for f in feats:
            a_ = f.get("attributes") or {}
            d = pw_date(a_.get("date"))
            if not d:
                continue
            by.setdefault(a_.get("portname"), []).append([d, a_.get("n_total"), a_.get("n_tanker"), a_.get("n_container"), a_.get("capacity")])
        out, newest = {}, ""
        for name, rows in by.items():
            if not name:
                continue
            rows.sort()
            # dernier jour encore incomplet chez PortWatch (ex. Bosphore 1 navire au lieu de ~50) : retiré, sinon fausse alerte de blocage
            prev7 = sorted(r[1] for r in rows[-8:-1] if isinstance(r[1], (int, float)))
            if len(prev7) >= 5 and prev7[len(prev7) // 2] >= 10 and isinstance(rows[-1][1], (int, float)) and rows[-1][1] < 0.3 * prev7[len(prev7) // 2]:
                DIAG.setdefault("portwatch_jour_partiel", []).append("%s %s" % (name, rows[-1][0]))
                rows = rows[:-1]
            out[name] = rows[-60:]
            newest = max(newest, rows[-1][0])
        DIAG["portwatch"] = {"lignes": len(feats), "passages": len(out), "dernier_jour": newest}
        if not out:
            raise ValueError("aucune donnée")
        if ageDaysPy(newest) > 30:  # garde-fou : jamais de vieilles données présentées comme récentes
            raise ValueError("données reçues trop anciennes (%s)" % newest)
        data["shipping"] = {"src": "UN Global Platform ; FMI PortWatch (portwatch.imf.org)", "asof": newest, "c": out}
        note("imf.portwatch", lab, "weekly", True, newest, url="https://portwatch.imf.org/")
        pw_baseline(url0, data["shipping"])
    except Exception as e:
        prev = PREVIOUS.get("shipping")
        if prev and prev.get("asof") and ageDaysPy(prev["asof"]) <= 30:
            data["shipping"] = prev  # on garde les dernières données valides, avec leur vraie date
            note("imf.portwatch", lab + " — dernières données valides conservées", "weekly", True, prev["asof"], url="https://portwatch.imf.org/")
        else:
            note("imf.portwatch", lab, "weekly", False, err=e, url="https://portwatch.imf.org/")


def pw_baseline(url0, sh):
    """Normale d'avant la crise : moyenne 2025 par passage (année entière et même mois de 2025), FMI PortWatch."""
    lab = "Trafic des détroits : normale 2025 (FMI PortWatch)"
    prev = (PREVIOUS.get("shipping") or {}).get("base")
    try:
        st = [{"statisticType": "avg", "onStatisticField": f, "outStatisticFieldName": "a_" + f} for f in ("n_total", "n_tanker", "n_container", "capacity")]
        st.append({"statisticType": "count", "onStatisticField": "n_total", "outStatisticFieldName": "n"})
        def q(where, name):
            v = {"where": where, "groupByFieldsForStatistics": "portname", "outStatistics": json.dumps(st), "f": "json"}
            jj = json.loads(http(name, url0 + "?" + urllib.parse.urlencode(v), timeout=40, tries=2))
            if jj.get("error"):
                raise ValueError(str(jj["error"].get("message"))[:60])
            o = {}
            for f in jj.get("features") or []:
                a_ = f.get("attributes") or {}
                if a_.get("portname") and (a_.get("n") or 0) >= 20:
                    o[a_["portname"]] = [round(a_.get("a_" + k) or 0, 1) for k in ("n_total", "n_tanker", "n_container")] + [round((a_.get("a_capacity") or 0))]
            return o
        y = q("year = 2025", "portwatch_base.json")
        if len(y) < 20:
            raise ValueError("seulement %d passage(s)" % len(y))
        m = {}
        try:
            m = q("year = 2025 AND month = %d" % NOW.month, "portwatch_base_m.json")
        except Exception:
            m = (prev or {}).get("m") or {}
        sh["base"] = {"y": y, "m": m, "mois": NOW.month, "periode": "2025"}
        note("imf.portwatch.base", lab, "weekly", True, NOW.strftime("%Y-%m-%d"), url="https://portwatch.imf.org/")
    except Exception as e:
        if prev:
            sh["base"] = prev
            note("imf.portwatch.base", lab + " — dernière normale valide conservée", "weekly", True, NOW.strftime("%Y-%m-%d"), url="https://portwatch.imf.org/")
        else:
            note("imf.portwatch.base", lab, "weekly", False, err=e, url="https://portwatch.imf.org/")


def q_end(d):
    """Date de début de trimestre (AAAA-MM-01) -> dernier jour de ce trimestre : la valeur couvre tout le trimestre."""
    try:
        y, m = int(d[:4]), int(d[5:7])
        m2 = (m - 1) // 3 * 3 + 3
        return (datetime(y + (m2 == 12), m2 % 12 + 1, 1) - timedelta(days=1)).strftime("%Y-%m-%d")
    except Exception:
        return d


def pw_date(v):
    """PortWatch donne la date soit en millisecondes, soit en texte (« 2026-10-25 … » ou « 10/25/2026 »)."""
    if isinstance(v, (int, float)):
        return datetime.fromtimestamp(v / 1000, timezone.utc).strftime("%Y-%m-%d")
    t = str(v or "").strip()
    m = re.match(r"(\d{4})-(\d{2})-(\d{2})", t)
    if m:
        return m.group(0)
    m = re.match(r"(\d{1,2})/(\d{1,2})/(\d{4})", t)
    if m:
        return "%s-%02d-%02d" % (m.group(3), int(m.group(1)), int(m.group(2)))
    return None


def ageDaysPy(d):
    try:
        return (NOW.date() - date.fromisoformat(str(d)[:10])).days
    except Exception:
        return 9999


# ---------------------------------------------------------------- Sentiment des particuliers : widget gratuit Dukascopy (vérifié par le robot)
DUKA_CANDIDATES = [
    "https://freeserv.dukascopy.com/2.0/?path=swfx_sentiment_index/index&lang=fr&showHeader=false",
    "https://freeserv.dukascopy.com/2.0/?path=sentiment_index/index&lang=fr&showHeader=false",
]


def do_sentiment_widget(data):
    """On n'affiche le widget que si une adresse répond ET contient bien un widget de sentiment."""
    tried = []
    for i, u in enumerate(DUKA_CANDIDATES):
        try:
            t = http("duka_%d.html" % i, u, tries=1, timeout=20)
            ok = bool(re.search(r"sentiment", t, re.I)) and not re.search(r"not found|404|error", t[:400], re.I)
            tried.append([u, "ok" if ok else "contenu inattendu"])
            if ok:
                data["sentiment_widget"] = {"url": u, "checked": TODAY}
                note("duka.widget", "Widget de sentiment Dukascopy (vérifié)", "daily", True, TODAY, url="https://www.dukascopy.com/swiss/english/marketwatch/sentiment/")
                DIAG["dukascopy"] = tried
                return
        except Exception as e:
            tried.append([u, fr_err(e)])
    DIAG["dukascopy"] = tried
    note("duka.widget", "Widget de sentiment Dukascopy (vérifié)", "daily", False, err="aucune adresse de widget confirmée",
         url="https://www.dukascopy.com/swiss/english/marketwatch/sentiment/")


# ---------------------------------------------------------------- Courbes de taux : États-Unis (Trésor) et zone euro (BCE)
US_TENORS = [("1 Mo", "1M"), ("3 Mo", "3M"), ("6 Mo", "6M"), ("1 Yr", "1A"), ("2 Yr", "2A"), ("3 Yr", "3A"), ("5 Yr", "5A"), ("7 Yr", "7A"), ("10 Yr", "10A"), ("20 Yr", "20A"), ("30 Yr", "30A")]
EU_TENORS = [("SR_1M", "1M"), ("SR_3M", "3M"), ("SR_6M", "6M"), ("SR_1Y", "1A"), ("SR_2Y", "2A"), ("SR_3Y", "3A"), ("SR_5Y", "5A"), ("SR_7Y", "7A"), ("SR_10Y", "10A"), ("SR_20Y", "20A"), ("SR_30Y", "30A")]


def snap(series_by_tenor, labels):
    """Courbe du dernier jour, d'il y a ~1 semaine et ~1 mois (jours de marché)."""
    dates = sorted(set(d for s_ in series_by_tenor.values() for d, _ in s_))
    if not dates:
        return None
    out = {"tenors": labels}
    for key, back in (("now", 0), ("w1", 5), ("m1", 21), ("m3", 63)):
        if len(dates) <= back:
            continue
        d = dates[-1 - back]
        out[key] = {"d": d, "v": [dict(series_by_tenor.get(t, [])).get(d) for t in labels]}
    return out


def do_curves(data):
    C = {}
    try:
        t = treasury("daily_treasury_yield_curve", [x[0] for x in US_TENORS])
        sb = {lab: t.get(col, []) for col, lab in US_TENORS}
        c = snap(sb, [x[1] for x in US_TENORS])
        if not c:
            raise ValueError("courbe vide")
        c["hist2"] = sb["2A"][-130:]
        c["hist10"] = sb["10A"][-130:]
        C["us"] = c
        note("curve.us", "Courbe des taux US (Trésor américain, via FRED si besoin)", "daily", True, c["now"]["d"], url="https://home.treasury.gov/resource-center/data-chart-center/interest-rates")
    except Exception as e:
        note("curve.us", "Courbe des taux US (Trésor américain, via FRED si besoin)", "daily", False, err=e, url="https://home.treasury.gov/resource-center/data-chart-center/interest-rates")
    try:
        key = "B.U2.EUR.4F.G_N_A.SV_C_YM." + "+".join(x[0] for x in EU_TENORS)
        url = "https://data-api.ecb.europa.eu/service/data/YC/%s?format=csvdata&lastNObservations=135" % key
        sb = {}
        for r in csv.DictReader(io.StringIO(http("ecb_yc.csv", url, timeout=40))):
            tenor = (r.get("DATA_TYPE_FM") or r.get("KEY", "").split(".")[-1]).strip()
            lab = dict(EU_TENORS).get(tenor)
            v = num(r.get("OBS_VALUE"))
            if lab and v is not None:
                sb.setdefault(lab, []).append((r["TIME_PERIOD"], round(v, 3)))
        for k in sb:
            sb[k].sort()
        c = snap(sb, [x[1] for x in EU_TENORS])
        if not c:
            raise ValueError("courbe vide")
        c["hist2"] = sb.get("2A", [])[-130:]
        c["hist10"] = sb.get("10A", [])[-130:]
        C["eu"] = c
        note("curve.eu", "Courbe des taux zone euro (BCE, États notés AAA)", "daily", True, c["now"]["d"], url="https://data.ecb.europa.eu/")
    except Exception as e:
        note("curve.eu", "Courbe des taux zone euro (BCE, États notés AAA)", "daily", False, err=e, url="https://data.ecb.europa.eu/")
    data["curves"] = C


# ---------------------------------------------------------------- Analyses de marché et de banques (flux publics)
ANALYSIS_FEEDS = [
    ("ING THINK", ["https://think.ing.com/rss/", "https://think.ing.com/feed/", "https://think.ing.com/rss"]),
    # FXStreet retiré le 31 oct. 2026 : refuse les serveurs de GitHub (403).
    ("investingLive", ["il:https://investinglive.com/latest.xml", "https://investinglive.com/feed/"]),
    # Recherche publique des banques et institutions (8 nov. 2026) : titres via Bing Actualités, adresse réelle, banque déduite du site
    ("Banques : recherche publique", ["https://www.bing.com/news/search?format=rss&mkt=en-US&q=" + urllib.parse.quote("(site:goldmansachs.com OR site:jpmorgan.com OR site:morganstanley.com OR site:ubs.com OR site:home.saxo OR site:rabobank.com OR site:economic-research.bnpparibas.com OR site:wellsfargo.com OR site:blackrock.com OR site:db.com OR site:hsbc.com) (markets OR economy OR outlook OR gold OR dollar OR rates)")]),
    ("BRI : discours des banquiers centraux", ["https://www.bis.org/doclist/cbspeeches.rss"]),
]
BANK_DOM = {"goldmansachs": "Goldman", "jpmorgan": "JPMorgan", "morganstanley": "Morgan Stanley", "ubs.com": "UBS", "saxo": "Saxo", "rabobank": "Rabobank",
            "bnpparibas": "BNP", "wellsfargo": "Wells Fargo", "blackrock": "BlackRock", "db.com": "Deutsche Bank", "hsbc": "HSBC", "bis.org": "BRI"}
BANKS = ["BlackRock", "ING", "Goldman", "JPMorgan", "JP Morgan", "Morgan Stanley", "Citi", "UBS", "BofA", "Bank of America", "HSBC", "Barclays", "Commerzbank",
         "Danske", "MUFG", "Rabobank", "Nomura", "Deutsche Bank", "BNP", "Societe Generale", "Société Générale", "SocGen", "Wells Fargo", "Scotiabank",
         "RBC", "TD Securities", "Credit Agricole", "Crédit Agricole", "Natixis", "Nordea", "SEB", "Standard Chartered", "Westpac", "ANZ", "NAB",
         "Mizuho", "Julius Baer", "Pictet", "BBH", "Saxo", "Capital Economics", "Pantheon", "Macquarie", "Jefferies", "Bank of Montreal", "BMO"]
RX_USD = re.compile(r"\b(USD|US dollar|dollar|DXY|Fed|FOMC|Powell|Treasur|US yields?|EUR/USD|USD/JPY|GBP/USD)\b", re.I)
RX_EUR = re.compile(r"\b(EUR|euro|ECB|Lagarde|eurozone|euro area|Bund|EUR/USD|EUR/GBP)\b", re.I)
RX_BANKFX = re.compile(r"\b(FX|rates?|dollar|euro|Fed|ECB|yields?|inflation|eurozone|Treasur\w*|Bund|central bank|US|America|Europe\w*|German\w*|policy)\b", re.I)
RX_RATE = re.compile(r"\b(rate|rates|hike|cut|yield|yields|inflation|CPI|PCE|policy|hawk|dove|hawkish|dovish|pricing|basis points|bps)\b", re.I)


def feed_frozen(got, k, urls, days=5):
    """Flux qui répond mais ne publie plus (ex. RSS officiel de FXEmpire : dernier article le 16 nov. 2026, le précédent
    en août) : s'il reste une adresse de secours, on passe à la suivante au lieu de garder un flux figé."""
    newest = max((g["d"] for g in got if g.get("d")), default="")
    if k < len(urls) - 1 and newest and newest < (NOW - timedelta(days=days)).strftime("%Y-%m-%d"):
        raise ValueError("flux figé : dernier article du %s" % newest)


def do_analyses(data):
    items = []

    def one(feed):
        name, urls = feed
        err = None
        for k, url in enumerate(urls):
            try:
                got = il_news("an_il") if url.startswith("il:") else parse_feed(http("an_%s_%d.xml" % (re.sub(r"\W", "", name), k), url, tries=2, timeout=25))
                if not got:
                    raise ValueError("flux vide")
                feed_frozen(got, k, urls)
                keep = 0
                if name.startswith(("Banques", "BRI")):  # recherche de banques et banquiers centraux : tout est gardé, banque déduite du site
                    for g in got:
                        um = re.search(r"[?&]url=([^&]+)", g.get("l") or "")
                        if um:
                            g["l"] = urllib.parse.unquote(um.group(1))
                        bk = next((v for k_, v in BANK_DOM.items() if k_ in (g.get("l") or "")), None)
                        if name.startswith("Banques") and not bk:
                            continue
                        t = g["t"]
                        g.update({"src": (bk + " (recherche)") if name.startswith("Banques") else "BRI", "bank": bk or "BRI", "usd": bool(RX_USD.search(t)), "eur": bool(RX_EUR.search(t)), "rate": bool(RX_RATE.search(t))})
                        with LOCK:
                            items.append(g)
                        keep += 1
                    if not keep:
                        raise ValueError("aucun article de banque reconnu")
                    note("an." + re.sub(r"\W", "", name).lower(), "Analyses : " + name, "news", True, max((g["d"] for g in got if g["d"]), default=TODAY), url=url)
                    DIAG.setdefault("analyses", {})[name] = {"articles": len(got), "retenus": keep}
                    return
                for g in got:
                    t = g["t"]
                    usd, eur, rate = bool(RX_USD.search(t)), bool(RX_EUR.search(t)), bool(RX_RATE.search(t))
                    bank = next((b for b in BANKS if re.search(r"\b" + re.escape(b) + r"\b", t)), None)
                    if name == "ING THINK":  # recherche de banque : on garde changes, taux et macro US / zone euro
                        bank = bank or "ING"
                        if RX_BANKFX.search(t):
                            usd = usd or bool(re.search(r"\b(US|America|Fed|dollar|Treasur)", t, re.I))
                            eur = eur or bool(re.search(r"\b(euro|ECB|Europe|German|Bund|eurozone)", t, re.I))
                            rate = rate or bool(re.search(r"rates?|yield|Fed|ECB|central bank|policy", t, re.I))
                            if not (usd or eur):
                                usd = eur = False
                            g.update({"src": name, "usd": usd, "eur": eur, "bank": bank, "rate": rate})
                            with LOCK:
                                items.append(g)
                            keep += 1
                        continue
                    if (usd or eur) and (rate or bank):
                        g.update({"src": name, "usd": usd, "eur": eur, "bank": bank, "rate": rate})
                        with LOCK:
                            items.append(g)
                        keep += 1
                note("an." + re.sub(r"\W", "", name).lower(), "Analyses : " + name, "news", True,
                     max((g["d"] for g in got if g["d"]), default=TODAY), url=url)
                DIAG.setdefault("analyses", {})[name] = {"url": url, "articles": len(got), "retenus": keep}
                return
            except Exception as e:
                err = "%s (%s)" % (fr_err(e), url)
        note("an." + re.sub(r"\W", "", name).lower(), "Analyses : " + name, "news", False, err=err, url=urls[0])
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(one, ANALYSIS_FEEDS))
    seen, out = set(), []
    for it in sorted(items, key=lambda i: i["d"] or "", reverse=True):
        k = it["t"].lower()[:80]
        if k not in seen:
            seen.add(k)
            out.append(it)
    bri = [it for it in out if it.get("src") == "BRI"][:15]
    out = [it for it in out if it.get("src") != "BRI" or it in bri]
    data["analyses"] = out[:140]


# ---------------------------------------------------------------- Articles du jour (11 déc. 2026, demande de l'utilisateur)
# Tous les articles des dernières 36 h des grandes sources forex et macro, sans filtre de sujet, pour lire ce qui se passe.
# Chaque adresse a été testée depuis GitHub (sonde.yml, 11 déc. 2026). FXStreet refuse les serveurs (403) : titres via Bing Actualités.
ARTICLE_FEEDS = [
    ("ING THINK", "banque", ["ing:https://think.ing.com/latest/", "https://think.ing.com/rss/", "https://think.ing.com/rss"]),  # 18 déc. 2026 : le flux RSS ne garde que 10 titres ; la page « Latest » montre toutes les publications
    ("investingLive", "forex", ["il:https://investinglive.com/latest.xml", "https://investinglive.com/feed/"]),
    ("ActionForex", "forex", ["https://www.actionforex.com/feed/"]),
    ("ActionForex analyses", "forex", ["https://www.actionforex.com/category/contributors/fundamental-analysis/feed/"]),
    ("ActionForex technique", "forex", ["https://www.actionforex.com/category/action-insight/feed/"]),
    ("FXStreet", "forex", ["https://www.bing.com/news/search?format=rss&mkt=en-US&q=site%3Afxstreet.com"]),
    ("MarketPulse (OANDA)", "forex", ["https://www.marketpulse.com/feed/"]),
    ("BabyPips", "forex", ["https://www.babypips.com/feed.rss"]),
    ("Investing.com forex", "forex", ["https://www.investing.com/rss/news_1.rss"]),
    ("Investing.com", "marchés", ["https://www.investing.com/rss/news.rss"]),
    ("ZeroHedge", "marchés", ["https://feeds.feedburner.com/zerohedge/feed"]),
    ("Wolf Street", "macro", ["https://wolfstreet.com/feed/"]),
    ("Calculated Risk", "macro", ["https://calculatedrisk.substack.com/feed", "https://news.google.com/rss/search?q=site:calculatedrisk.substack.com+when:30d&hl=en-US&gl=US&ceid=US:en", "https://feeds.feedburner.com/CalculatedRisk", "https://www.calculatedriskblog.com/feeds/posts/default?alt=rss"]),   # 13 déc. 2026 : le blog publie sur Substack, qui refuse GitHub (403, sonde) : relais par Google Actualités
    ("Econbrowser", "macro", ["https://econbrowser.com/feed", "https://news.google.com/rss/search?q=site:econbrowser.com+when:14d&hl=en-US&gl=US&ceid=US:en"]),  # 18 déc. 2026 : délais fréquents depuis GitHub
    # 13 déc. 2026 (demande : plus de sites pro) : testés en local puis depuis GitHub (sonde.yml, 13 déc. : tous en 200 ;
    # MishTalk et MacroMicro écartés car ils refusent les serveurs de GitHub, 403)
    ("FXStreet analyses", "forex", ["https://www.bing.com/news/search?format=rss&mkt=en-US&q=site%3Afxstreet.com%2Fanalysis"]),  # site direct : refusé depuis GitHub (403), sonde du 13 déc. 2026
    ("FXEmpire", "forex", ["https://www.fxempire.com/api/v1/en/articles/rss/forecasts"]),
    ("Marc to Market", "forex", ["https://www.marctomarket.com/feeds/posts/default?alt=rss"]),
    ("Mining.com (or)", "matières", ["https://www.mining.com/commodity/gold/feed/"]),
    ("Nasdaq matières", "matières", ["https://news.google.com/rss/search?q=site:nasdaq.com/articles+(gold+OR+crude+OR+oil+OR+copper+OR+silver+OR+commodities)+when:2d&hl=en-US&gl=US&ceid=US:en"]),  # 18 déc. 2026 : le flux Nasdaq ne répond plus (ni GitHub ni en local) ; Bing donnait des titres hors sujet : Google Actualités (vrais liens retrouvés)
    ("Investing.com matières", "matières", ["https://www.investing.com/rss/news_11.rss"]),
    ("OilPrice", "matières", ["https://oilprice.com/rss/main"]),
    ("Investing.com économie", "macro", ["https://www.investing.com/rss/news_14.rss"]),
    ("Investing.com indicateurs", "macro", ["https://www.investing.com/rss/news_95.rss"]),
    ("Fed de New York (Liberty Street)", "macro", ["https://libertystreeteconomics.newyorkfed.org/feed/", "https://news.google.com/rss/search?q=site:libertystreeteconomics.newyorkfed.org+when:30d&hl=en-US&gl=US&ceid=US:en"]),
    ("Employ America", "macro", ["https://www.employamerica.org/feed/"]),
    ("SCMP économie (Chine)", "macro", ["https://www.scmp.com/rss/92/feed"]),
    # 14 déc. 2026 (demande de l'utilisateur : géopolitique, Reuters ou une alternative ; sonde du 14 déc. depuis GitHub) :
    # Reuters n'a pas de flux public : titres via Google Actualités, lien réel résolu (comme le fil flash) ; Bing ne donnait
    # aucun titre Reuters récent. Al-Monitor : Moyen-Orient, Iran, Golfe (pétrole, or). Écartés : ISW (anti-robots),
    # Breaking Defense (403), Middle East Eye (illisible) ; Foreign Policy trop tourné vers la politique intérieure américaine.
    ("Reuters géopolitique", "géopolitique", ["https://news.google.com/rss/search?q=site:reuters.com+(war+OR+sanctions+OR+Iran+OR+Ukraine+OR+Russia+OR+China+OR+Taiwan+OR+Israel+OR+NATO+OR+missile)+when:3h&hl=en-US&gl=US&ceid=US:en", "https://news.google.com/rss/search?q=site:reuters.com+(war+OR+sanctions+OR+Iran+OR+Ukraine+OR+Russia+OR+China+OR+Taiwan+OR+Israel+OR+NATO+OR+missile)+when:1d&hl=en-US&gl=US&ceid=US:en"]),
    ("Al-Monitor", "géopolitique", ["https://www.al-monitor.com/rss"]),
    # 14 déc. 2026 (demande de l'utilisateur : Bloomberg aussi, même forme que Reuters) : titres via Google Actualités, lien réel
    # résolu ; secours : flux public « Politique » de Bloomberg (déjà lu par le fil flash), réduit aux sujets géopolitiques.
    ("Bloomberg géopolitique", "géopolitique", ["https://news.google.com/rss/search?q=site:bloomberg.com+(war+OR+sanctions+OR+Iran+OR+Ukraine+OR+Russia+OR+China+OR+Taiwan+OR+Israel+OR+NATO+OR+missile)+when:3h&hl=en-US&gl=US&ceid=US:en", "https://news.google.com/rss/search?q=site:bloomberg.com+(war+OR+sanctions+OR+Iran+OR+Ukraine+OR+Russia+OR+China+OR+Taiwan+OR+Israel+OR+NATO+OR+missile)+when:1d&hl=en-US&gl=US&ceid=US:en",
                                                "https://feeds.bloomberg.com/politics/news.rss"]),
    ("Real Investment Advice", "marchés", ["https://realinvestmentadvice.com/feed/"]),
    # 14 déc. 2026 (demande de l'utilisateur : « la Lloyd's du Royaume-Uni », les deux) : testés en local le 14 déc.
    # Lloyd's List (journal du transport maritime : détroits, pétroliers, Ormuz) : son site n'a pas de flux lisible
    # (500 / 404) → titres via Bing Actualités. Lloyds Bank : ses sites refusent les robots (page de contrôle) → ses
    # publications mensuelles (Baromètre des entreprises, prix immobiliers Halifax) telles que la presse les reprend,
    # titre filtré (ART_KEEP) pour écarter les articles sur l'action Lloyds.
    ("Lloyd's List (maritime)", "matières", ["https://www.bing.com/news/search?format=rss&mkt=en-US&q=site%3Alloydslist.com"]),
    ("Lloyds Bank (Baromètre des entreprises)", "macro", ["https://www.bing.com/news/search?format=rss&mkt=en-GB&q=Lloyds+Business+Barometer"]),
    ("Lloyds Bank (prix immobiliers Halifax)", "macro", ["https://www.bing.com/news/search?format=rss&mkt=en-GB&q=Halifax+house+price+index"]),
]
ART_KEEP = {"Nasdaq matières": r"\b(gold|silver|crude|oil|copper|wheat|corn|soybeans?|cotton|cocoa|coffee|sugar|natural gas|platinum|palladium|commodit\w*|cattle|hogs|metals?)\b",  # 18 déc. 2026
            "Lloyds Bank (Baromètre des entreprises)": r"\bLloyds\b.{0,60}\b(barometer|business confidence|confidence|survey)\b|\b(barometer|business confidence)\b",
            "Lloyds Bank (prix immobiliers Halifax)": r"\bHalifax\b.{0,60}\bhouse prices?\b|\bhouse prices?\b.{0,60}\bHalifax\b"}
# sources qui publient moins d'une fois par jour : suivies comme des sources hebdomadaires (pas « en retard » après 2 jours)
ART_MONTHLY = ("Lloyds Bank (Baromètre des entreprises)", "Lloyds Bank (prix immobiliers Halifax)")  # 19 déc. 2026 : publications mensuelles (« en retard » à tort après 12 jours)
ART_SLOW = ("Lloyds Bank (Baromètre des entreprises)", "Lloyds Bank (prix immobiliers Halifax)", "Marc to Market", "Fed de New York (Liberty Street)", "Employ America", "Real Investment Advice", "Econbrowser", "Wolf Street", "Calculated Risk")


# rubriques sans rapport avec les marchés (politique intérieure, société, annonces d'entreprises)
ART_SKIP = {"ZeroHedge": r"zerohedge\.com/(?:political|personal-finance|medical|technology|crypto|weather|military|energy-policy|ai|covid|news)/",
            "Investing.com": r"/news/(?:sec-filings|company-news|stock-market-news|cryptocurrency-news|insider-trading-news|analyst-ratings|earnings|transcripts|pro)/",
            "Investing.com forex": r"/news/(?:sec-filings|company-news|insider-trading-news)/"}


def work_since(hours):
    """Début d'une fenêtre de « hours » heures ouvrées : le samedi et le dimanche ne comptent pas (13 déc. 2026 : le
    dimanche, les sites forex qui ne publient pas le week-end, comme investingLive, disparaissaient des articles du jour)."""
    t, left = NOW, hours
    while left > 0:
        t -= timedelta(hours=1)
        if t.weekday() < 5:
            left -= 1
    return t


GEO_ART_RX = re.compile(r"\b(war|sanction\w*|military|missile|attack|strike|troops|nuclear|ceasefire|Iran|Israel|Gaza|Russia|Ukraine|China|Taiwan|"
                        r"NATO|Houthi|Red Sea|Hormuz|tariff\w*|G20|G7|Xi|Putin|Kremlin|Pentagon|defen[cs]e|border|coup|summit|diplomat\w*)\b", re.I)


# ---------------------------------------------------------------- Prévisions des banques, banque par banque (19 déc. 2026)
# Demande de l'utilisateur (« ajoute prévisions banque par banque », comme le calendrier de Trade Sider). Aucune source gratuite
# ne publie de tableau chiffré banque par banque (FXStreet a cessé ses « Forecasts from N major banks » en 2024 ; FX Bank Forecast
# réserve le détail aux abonnés). investingLive publie avant chaque grand chiffre une avant-première qui CITE les banques
# (« Commonwealth Bank and Westpac both expect a stronger 35,000 increase »). Le robot relève ces phrases MOT POUR MOT, avec
# la banque, le lien et la date : rien n'est recalculé ni inventé. Le site les montre dans la fiche de l'événement du calendrier.
BANK_NAMES = [("Goldman Sachs", r"Goldman"), ("JPMorgan", r"J\.?P\.? ?Morgan"), ("Morgan Stanley", r"Morgan Stanley"), ("Citi", r"\bCiti(?:group|bank)?\b"),
              ("Bank of America", r"\bBofA\b|Bank of America"), ("Barclays", r"Barclays"), ("Deutsche Bank", r"Deutsche Bank"), ("UBS", r"\bUBS\b"),
              ("HSBC", r"\bHSBC\b"), ("BNP Paribas", r"BNP"), ("Société Générale", r"Soci[eé]t[eé] G[eé]n[eé]rale|\bSocGen\b"), ("Nomura", r"Nomura"),
              ("Wells Fargo", r"Wells Fargo"), ("ING", r"\bING\b"), ("Commerzbank", r"Commerzbank"), ("Rabobank", r"Rabobank"), ("Nordea", r"Nordea"),
              ("Danske Bank", r"Danske"), ("ABN Amro", r"ABN ?Amro"), ("TD Securities", r"\bTD\b(?: Securities| Bank| Economics)?"), ("RBC", r"\bRBC\b|Royal Bank of Canada"),
              ("BMO", r"\bBMO\b"), ("Scotiabank", r"Scotiabank|Scotia\b"), ("CIBC", r"\bCIBC\b"), ("National Bank of Canada", r"National Bank of Canada"),
              ("NAB", r"\bNAB\b|National Australia Bank"), ("ANZ", r"\bANZ\b"), ("Westpac", r"Westpac"), ("Commonwealth Bank", r"Commonwealth Bank|\bCBA\b"),
              ("ASB", r"\bASB\b"), ("BNZ", r"\bBNZ\b"), ("Kiwibank", r"Kiwibank"), ("Natixis", r"Natixis"), ("Crédit Agricole", r"Cr[eé]dit Agricole|\bCACIB\b"),
              ("MUFG", r"\bMUFG\b"), ("Mizuho", r"Mizuho"), ("SMBC", r"\bSMBC\b"), ("Standard Chartered", r"Standard Chartered"), ("Macquarie", r"Macquarie"),
              ("Lloyds", r"Lloyds"), ("NatWest", r"NatWest"), ("Jefferies", r"Jefferies"), ("Daiwa", r"Daiwa"), ("SEB", r"\bSEB\b"), ("Handelsbanken", r"Handelsbanken"),
              ("UniCredit", r"UniCredit"), ("Intesa Sanpaolo", r"Intesa"), ("BBVA", r"\bBBVA\b"), ("Santander", r"Santander"), ("Desjardins", r"Desjardins"), ("OCBC", r"\bOCBC\b"), ("DBS", r"\bDBS\b")]
BANK_RX = [(n, re.compile(p)) for n, p in BANK_NAMES]
BC_PRE = re.compile(r"\b(preview|analyst calls?|banks? (?:expect|see|forecast)|bank (?:forecasts|estimates)|what to expect|expectations? for|estimates? for|seen (?:rising|falling|rebounding|holding)|tipped)\b", re.I)
BC_CCY = [("AUD", r"\bAustralia|\bRBA\b|Aussie"), ("NZD", r"New Zealand|\bRBNZ\b|\bKiwi\b"), ("CAD", r"\bCanad|\bBoC\b|Bank of Canada"), ("JPY", r"\bJapan|\bBoJ\b|Bank of Japan|Tokyo"),
          ("GBP", r"\bUK\b|Britain|British|\bBoE\b|Bank of England"), ("CHF", r"Swiss|\bSNB\b|Switzerland"), ("EUR", r"\bECB\b|euro ?(?:zone|area)|Eurozone|German|France|French|\bItal"),
          ("USD", r"\bUS\b|U\.S\.|\bFed\b|FOMC|non-?farm|payrolls|Treasury|American")]
BC_TAG = [("jobs", r"employment|payrolls|jobs|labou?r force|unemployment|jobless"), ("cpi", r"\bCPI\b|inflation|prices? index"), ("gdp", r"\bGDP\b|growth"),
          ("rate", r"rate decision|interest rates?|cash rate|hike|cut|policy (?:meeting|decision)|\bFOMC\b|\bECB\b|\bBoE\b|\bBoJ\b|\bRBA\b|\bRBNZ\b|\bBoC\b|\bSNB\b"),
          ("pmi", r"\bPMI\b"), ("retail", r"retail sales"), ("wages", r"wage|earnings")]


def bc_tags(t):
    return [k for k, p in BC_TAG if re.search(p, t or "", re.I)]


def bc_ccy(t):
    for c, p in BC_CCY:
        if re.search(p, t or ""):
            return c
    return None


def bc_extract(html_txt):
    """Phrases de l'article qui citent une banque ET un chiffre (mot pour mot). Les liens « à lire aussi » sont ignorés."""
    body = re.sub(r"<script.*?</script>|<style.*?</style>", " ", html_txt, flags=re.S)
    stop = min([i for i in (body.find("Your market education"), body.find("investingLive video collection")) if i > 0] or [len(body)])
    paras = [_html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", m))).strip() for m in re.findall(r"<(?:p|li)[^>]*>(.*?)</(?:p|li)>", body[:stop], re.S)
             if not re.fullmatch(r"\s*(?:<[^a>][^>]*>\s*)*<a\s[^>]*>.*?</a>\s*(?:<[^>]+>\s*)*", m, re.S)]  # liens « à lire aussi » écartés
    out, seen = [], set()
    for p in paras:
        if len(p) < 40 or p.startswith(("Earlier", "Add as a preferred")):
            continue
        for s in re.split(r"(?<=[.!?])\s+(?=[A-Z])", p):
            s = s.strip()
            if not (30 <= len(s) <= 400) or not re.search(r"\d", s):
                continue
            banks = [n for n, rx in BANK_RX if rx.search(s)]
            if not banks or s in seen:
                continue
            seen.add(s)
            out.append({"b": banks[:4], "s": s})
    return out[:14]


def do_bankcalls(data):
    old = {x.get("l"): x for x in (PREVIOUS.get("bankcalls") or []) if x.get("l")}
    lim = (NOW - timedelta(days=21)).strftime("%Y-%m-%dT%H:%MZ")
    cands = {}
    for a in (data.get("articles") or PREVIOUS.get("articles") or []):
        if a.get("src") == "investingLive" and BC_PRE.search(a.get("t") or "") and (a.get("ts") or "") >= lim:
            cands[a["l"]] = {"t": a["t"], "l": a["l"], "d": a.get("d"), "ts": a.get("ts")}
    for q in ("site%3Ainvestinglive.com+preview", "site%3Ainvestinglive.com+%22banks+expect%22", "site%3Ainvestinglive.com+%22analyst+calls%22"):
        try:
            for g in parse_feed(http("bc_%s.xml" % q[-12:], "https://www.bing.com/news/search?format=rss&mkt=en-US&q=" + q, tries=2, timeout=25)):
                um = re.search(r"[?&]url=([^&]+)", g.get("l") or "")
                l = urllib.parse.unquote(um.group(1)) if um else g.get("l")
                if l and "investinglive.com" in l and BC_PRE.search(g.get("t") or "") and (g.get("ts") or "") >= lim:
                    cands.setdefault(l, {"t": g["t"], "l": l, "d": g.get("d"), "ts": g.get("ts")})
        except Exception as e:
            DIAG["bankcalls_bing"] = fr_err(e)[:80]
    out, nf, end = [], 0, time.time() + 90
    for l, c in sorted(cands.items(), key=lambda kv: kv[1].get("ts") or "", reverse=True)[:30]:
        if l in old:
            out.append(old[l])
            continue
        if time.time() > end:
            break
        try:
            rows = bc_extract(http("bc_art.html", l, tries=2, timeout=25))
            nf += 1
        except Exception as e:
            DIAG["bankcalls_page"] = fr_err(e)[:80]
            continue
        txt = c["t"] + " " + " ".join(r["s"] for r in rows)
        out.append({"t": c["t"], "l": l, "d": c.get("d"), "ts": c.get("ts"), "src": "investingLive", "c": bc_ccy(c["t"]) or bc_ccy(txt),
                    "tags": bc_tags(c["t"]) or bc_tags(txt), "rows": rows, "got": NOW.strftime("%Y-%m-%dT%H:%MZ")})
    out = [x for x in out if (x.get("ts") or "") >= lim]
    out.sort(key=lambda x: x.get("ts") or "", reverse=True)
    data["bankcalls"] = out[:40]
    nb = sum(1 for x in out if x.get("rows"))
    note("bankcalls", "Prévisions des banques citées dans les avant-premières (investingLive) : %d article(s), dont %d avec des banques citées" % (len(out), nb),
         "weekly", True, (out[0].get("d") if out else TODAY), url="https://investinglive.com/")


def ing_cards(txt):
    """18 déc. 2026 : page « Latest » d'ING THINK (toutes les publications ; le flux RSS n'en garde que 10). Carte = lien, date Unix, titre, résumé, photo."""
    out = []
    for m in re.finditer(r'<a href="(https://think\.ing\.com/(?:articles|snaps|opinions|bundles)/[^"]+)"\s+class="card\b(.*?)</a>', txt, re.S):
        b = m.group(2)
        d, t = re.search(r'data-date-raw="(\d+)"', b), re.search(r"<h3[^>]*>(.*?)</h3>", b, re.S)
        if not d or not t:
            continue
        dt = datetime.fromtimestamp(int(d.group(1)), timezone.utc)
        x = re.search(r'<p class="card-text[^>]*>(.*?)</p>', b, re.S)
        im = re.search(r"<img[^>]*src='(https://[^']+)'", b)
        it = {"t": _html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", t.group(1)))).strip()[:200], "l": m.group(1),
              "d": dt.strftime("%Y-%m-%d"), "ts": dt.strftime("%Y-%m-%dT%H:%MZ")}
        if x:
            sx = _html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", x.group(1)))).strip()[:400]
            if sx:
                it["x"] = sx
        if im:
            it["img"] = im.group(1)
        out.append(it)
    if not out:
        raise ValueError("page ING sans article (présentation changée ?)")
    return out


def do_articles(data):
    lim = work_since(36).strftime("%Y-%m-%dT%H:%MZ")
    got_all, prev = [], [x for x in (PREVIOUS.get("articles") or []) if (x.get("ts") or "") >= lim]

    def one(feed):
        name, kind, urls = feed
        err = None
        for k, url in enumerate(urls):
            try:
                if url.startswith("ing:"):
                    got = ing_cards(http("art_%s_%d.html" % (re.sub(r"\W", "", name), k), url[4:], tries=2, timeout=25))
                elif url.startswith("il:"):
                    got = il_news("art_il")
                else:
                    got = parse_feed(http("art_%s_%d.xml" % (re.sub(r"\W", "", name), k), url, tries=2, timeout=25))
                if not got:
                    raise ValueError("flux vide")
                if "news.google.com" in url and not name.startswith(("Reuters", "Bloomberg")):  # 18 déc. 2026 : adresse de secours Google : vrais liens
                    end_ = time.time() + 40
                    got = sorted([g for g in got if (g.get("ts") or "") >= lim and (name not in ART_KEEP or re.search(ART_KEEP[name], g["t"], re.I))],
                                 key=lambda g: g.get("ts") or "", reverse=True)[:25]  # tri et filtre avant la recherche des vrais liens (budget de 40 s)
                    for g in got:
                        g["t"] = re.sub(r"\s[-\u2013]\s[^-\u2013]{2,60}$", "", g["t"]).strip()
                        g["x"] = ""
                        u = gnews_resolve(g.get("l"), end_)
                        if u:
                            g["l"] = u  # lien introuvable : le lien Google Actualités reste (comme avant)
                if "news.google.com" in url and name.startswith(("Reuters", "Bloomberg")):  # 14 déc. 2026 : comme le fil flash
                    sfx = r"\s[-\u2013]\s*(Reuters|Bloomberg(\.com)?)\s*$"
                    got = sorted([g for g in got if re.search(sfx, g["t"]) and (g.get("ts") or "") >= lim and flash_relevant(re.sub(sfx, "", g["t"]))], key=lambda g: g.get("ts") or "", reverse=True)[:30]  # 21 déc. 2026 : les plus récents d'abord (budget de 40 s, 25 gardés)
                    end_ = time.time() + 40
                    for g in got:
                        g["t"] = re.sub(sfx, "", g["t"]).strip()
                        g["x"] = ""  # le résumé Google Actualités ne fait que répéter le titre
                        u = gnews_resolve(g.get("l"), end_)
                        if u:
                            g["l"] = u
                    got = [g for g in got if "news.google.com" not in (g.get("l") or "")]  # lien réel introuvable : titre écarté
                    if not got:
                        raise ValueError("aucun titre " + name.split()[0])
                if kind == "géopolitique" and "feeds.bloomberg.com" in url:  # secours : seulement les sujets géopolitiques
                    got = [g for g in got if GEO_ART_RX.search(g["t"])]
                keep = []
                for g in got:
                    um = re.search(r"[?&]url=([^&]+)", g.get("l") or "")   # Bing : adresse réelle de l'article
                    if um:
                        g["l"] = urllib.parse.unquote(um.group(1))
                    if not g.get("ts") or g["ts"] < lim or not g.get("l"):
                        continue
                    if name in ART_SKIP and re.search(ART_SKIP[name], g["l"]):
                        continue
                    if name in ART_KEEP and not re.search(ART_KEEP[name], g["t"], re.I):  # 14 déc. 2026 : seulement les publications de Lloyds
                        continue
                    if off_topic(g["t"]):  # 13 déc. 2026 : hors sujet pour le trading
                        continue
                    g.update({"src": name, "k": kind})
                    keep.append(g)
                keep = keep[:25]
                with LOCK:
                    got_all.extend(keep)
                note("art." + re.sub(r"\W", "", name).lower(), "Articles du jour : " + name + " (%d en 36 h ouvrées)" % len(keep), "monthly" if name in ART_MONTHLY else "weekly" if name in ART_SLOW else "news", True,
                     max((g["d"] for g in got if g.get("d")), default=TODAY), url=url)
                return
            except Exception as e:
                err = "%s (%s)" % (fr_err(e), url)
        note("art." + re.sub(r"\W", "", name).lower(), "Articles du jour : " + name, "monthly" if name in ART_MONTHLY else "weekly" if name in ART_SLOW else "news", False, err=err, url=urls[0])
    GN_CACHE.update({k: v for k, v in ((PREVIOUS.get("gn_urls") or {}).items()) if v and k not in GN_CACHE})
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(one, ARTICLE_FEEDS))
    with LOCK:  # liens Reuters résolus gardés pour le passage suivant (14 déc. 2026)
        gu = dict(PREVIOUS.get("gn_urls") or {})
        gu.update(data.get("gn_urls") or {})
        gu.update({k: v for k, v in GN_CACHE.items() if v})
        data["gn_urls"] = dict(list(gu.items())[-600:])
    live = set(x["src"] for x in got_all)
    seen, out = set(), []
    # 18 déc. 2026 : les articles déjà vus restent 36 h ouvrées même si la source les a retirés de son flux ou n'a répondu que par
    # son adresse de secours (ING : page « Latest » trop lente → flux RSS de 10 titres, les articles d'hier disparaissaient)
    for it in sorted(got_all + prev, key=lambda i: i.get("ts") or "", reverse=True):
        key = re.sub(r"\W+", " ", it["t"].lower())[:90]
        if key not in seen:
            seen.add(key)
            out.append(it)
    data["articles"] = out[:700]  # 18 déc. 2026 : 260 coupait les articles d'hier (ING : 5 gardés sur 12) depuis l'ajout de sources ; la fenêtre de 36 h ouvrées limite déjà
    try:  # 14 déc. 2026 : photo des articles Reuters / Bloomberg = celle de l'article public équivalent (AP, BBC…), avec son média
        find_alternatives([x for x in data["articles"] if not x.get("img") and not x.get("alt")], data, tag="alt_articles")
    except Exception as e:
        DIAG["alt_articles"] = fr_err(e)[:120]


# ---------------------------------------------------------------- Fil d'actualités « flash » (marchés + monde), avec repérage des urgences
# Ajouté le 6 nov. 2026 (demande : outils de type FXOS). Chaque flux est isolé : une panne n'empêche pas les autres.
B = "https://www.bing.com/news/search?format=rss&mkt=en-US&q="  # titres via Bing Actualités (adresse réelle dans le lien)
FLASH_FEEDS = [
    ("investingLive", "marchés", ["il:https://investinglive.com/latest.xml", "https://investinglive.com/feed/"]),
    ("FinancialJuice", "marchés", ["https://www.financialjuice.com/feed.ashx?xy=rss"]),
    ("BBC Business", "marchés", ["https://feeds.bbci.co.uk/news/business/rss.xml"]),
    ("BBC Monde", "monde", ["https://feeds.bbci.co.uk/news/world/rss.xml"]),
    ("Al Jazeera", "monde", ["https://www.aljazeera.com/xml/rss/all.xml"]),
    # Ajout du 8 nov. 2026 : Bloomberg (flux RSS publics : titres et chapô) et Reuters (pas de flux public : titres via Google Actualités, lien réel résolu)
    ("Bloomberg", "marchés", ["https://feeds.bloomberg.com/markets/news.rss"]),
    ("Bloomberg Économie", "marchés", ["https://feeds.bloomberg.com/economics/news.rss"]),
    ("Bloomberg Politique", "monde", ["https://feeds.bloomberg.com/politics/news.rss"]),
    ("Reuters", "marchés", ["https://news.google.com/rss/search?q=site:reuters.com+(markets+OR+business+OR+economy+OR+gold+OR+dollar)+when:2h&hl=en-US&gl=US&ceid=US:en", "https://news.google.com/rss/search?q=site:reuters.com+(markets+OR+business+OR+economy+OR+gold+OR+dollar)+when:1d&hl=en-US&gl=US&ceid=US:en", "https://www.bing.com/news/search?format=rss&mkt=en-US&q=site%3Areuters.com+markets+OR+economy+OR+gold+OR+dollar"]),
    ("Reuters Monde", "monde", ["https://news.google.com/rss/search?q=site:reuters.com+world+when:2h&hl=en-US&gl=US&ceid=US:en", "https://news.google.com/rss/search?q=site:reuters.com+world+when:1d&hl=en-US&gl=US&ceid=US:en", "https://www.bing.com/news/search?format=rss&mkt=en-US&q=site%3Areuters.com+world"]),
    # 3 déc. 2026 : dépêches complètes et gratuites. BNN Bloomberg = partenaire canadien de Bloomberg (articles Bloomberg News et AP) ;
    # (US News retiré le jour même : Bing ignore le filtre site: et renvoie des liens reuters.com ; le lecteur retrouve ces dépêches au cas par cas.)
    ("BNN Bloomberg", "marchés", ["https://www.bnnbloomberg.ca/arc/outboundfeeds/rss/?outputType=xml"]),
    # Ajout du 8 nov. 2026 (demande : plus de sources dont l'article se lit en entier dans le terminal)
    ("AP News", "marchés", ["https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q=site:apnews.com+(business+OR+economy+OR+markets)+when:3h", "https://www.bing.com/news/search?q=site%3Aapnews.com+business+OR+economy+OR+markets&format=rss&mkt=en-US", "https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q=site:apnews.com+(business+OR+economy+OR+markets)+when:1d"]),
    ("AP Monde", "monde", ["https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q=site:apnews.com+world+when:3h", "https://www.bing.com/news/search?q=site%3Aapnews.com+world&format=rss&mkt=en-US", "https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q=site:apnews.com+world+when:1d"]),
    ("MarketWatch", "marchés", ["https://feeds.content.dowjones.io/public/rss/mw_bulletins"]),
    ("CNBC", "marchés", ["https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664", "https://www.cnbc.com/id/10000664/device/rss/rss.html"]),
    ("CNBC Monde", "monde", ["https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100727362"]),
    ("The Guardian Économie", "marchés", ["https://www.theguardian.com/business/rss"]),
    ("The Guardian Monde", "monde", ["https://www.theguardian.com/world/rss"]),
    ("France 24", "monde", ["https://www.france24.com/en/business/rss", "https://www.france24.com/en/rss"]),
    ("DW", "marchés", ["https://rss.dw.com/rdf/rss-en-bus", "https://rss.dw.com/rdf/rss-en-all"]),
    ("NPR Économie", "marchés", ["https://feeds.npr.org/1006/rss.xml"]),
    # Sites de traders (8 nov. 2026) : flux direct d'abord ; si le site refuse les serveurs de GitHub, titres via Bing Actualités (adresse réelle)
    ("FXStreet", "trader", ["https://www.fxstreet.com/rss/news", "https://news.google.com/rss/search?q=site:fxstreet.com+when:6h&hl=en-US&gl=US&ceid=US:en", B + "site%3Afxstreet.com"]),  # 22 déc. 2026 : FXStreet refuse GitHub ; Google (environ 15 min) avant Bing (7 h)
    ("FXEmpire", "trader", ["https://www.fxempire.com/api/v1/en/articles/rss/news", B + "site%3Afxempire.com"]),
    ("Investing.com", "trader", ["https://www.investing.com/rss/news_1.rss", B + "site%3Ainvesting.com+forex+OR+gold+OR+dollar"]),
    ("MarketPulse (OANDA)", "trader", ["https://www.marketpulse.com/feed/", B + "site%3Amarketpulse.com"]),
    ("Action Forex", "trader", ["https://www.actionforex.com/feed/", B + "site%3Aactionforex.com"]),
    ("World Gold Council", "trader", [B + "site%3Agold.org", "https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q=site:gold.org+when:30d"]),
]
FLASH_GOT = {}
FLASH_SHOW = {"CNBC Monde": "CNBC"}  # 3 déc. 2026 : une seule source CNBC affichée, catégories marchés / monde distinctes
FLASH_GEN = ("BBC", "Al Jazeera", "The Guardian", "France 24", "DW", "NPR", "AP Monde", "CNBC Monde")  # médias généralistes
FLASH_GEN_MAX = 0.30  # part maximale des médias généralistes ; le reste va aux sites de marché et de traders
FLASH_PW_MAX = 0.40  # part maximale des titres Bloomberg + Reuters dans le fil (souvent réservés aux abonnés)
RX_URGENT = re.compile(r"\b(breaking|urgent|flash|alert|emergency|surprise[sd]?|unexpected(ly)?|shock|plunge[sd]?|soar(s|ed)?|surge[sd]?|crash(es|ed)?|tumble[sd]?|"
                       r"rate (cut|hike)|cuts? rates?|hikes? rates?|FOMC|Powell|Lagarde|Ueda|Bailey|intervention|"
                       r"war|attack(s|ed)?|missile|strike[sd]?|invasion|ceasefire|sanction(s|ed)?|tariff(s)?|default|downgrade[sd]?|"
                       r"NFP|non-?farm|CPI|PCE|GDP|payrolls|OPEC\+?|Hormuz|Red Sea|explosion|coup|martial law)\b", re.I)
RX_ASSET = [("XAU", re.compile(r"\b(gold|XAU|bullion|precious)\b", re.I)), ("USD", re.compile(r"\b(dollar|USD|Fed|FOMC|Powell|Treasur\w*|US yields?|DXY)\b", re.I)),
            ("EUR", re.compile(r"\b(euro|EUR|ECB|Lagarde|eurozone|Bund)\b", re.I)), ("GBP", re.compile(r"\b(sterling|pound|GBP|BoE|Bank of England)\b", re.I)),
            ("JPY", re.compile(r"\b(yen|JPY|BoJ|Bank of Japan|Ueda)\b", re.I)), ("OIL", re.compile(r"\b(oil|crude|WTI|Brent|OPEC\+?)\b", re.I)),
            ("NAS", re.compile(r"\b(Nasdaq|S&P|stocks?|equities|Wall Street|tech shares)\b", re.I))]


# Pertinence pour les marchés (28 nov. 2026) : les médias généralistes (BBC, Guardian, Al Jazeera…) publient aussi des
# faits divers (« Elderly 'Scrooge' severs neighbour's Christmas lights… »). On ne garde que les titres qui parlent
# d'économie, de marchés, de politique économique, d'énergie ou de géopolitique.
RX_MKT = re.compile(r"\b(econom\w*|market\w*|stock\w*|shares?|equit\w*|bonds?|yields?|inflation|deflation|interest rates?|rates?|"
                    r"central bank\w*|banks?|banking|finance\w*|financial|invest\w*|currenc\w*|exchange rate|trade|trading|tariffs?|"
                    r"exports?|imports?|GDP|growth|recession|jobs|unemployment|wages?|prices?|cost of living|budget|deficit|debt|"
                    r"tax\w*|fiscal|spending|treasury|chancellor|IMF|World Bank|OPEC\+?|oil|crude|gas|LNG|energy|electricity|"
                    r"commodit\w*|metals?|copper|silver|mining|shipping|supply chains?|semiconductors?|chips?|AI|tech|"
                    r"compan(y|ies)|profits?|earnings|revenue|merger|takeover|bankrupt\w*|layoffs?|strike|Dow|IPO|refiner\w*|"
                    r"utilit(y|ies)|data ?cent(er|re)s?|labou?r|airlines?|aviation|cyber\w*|hack\w*|voters?|votes?|prime minister|PM|"
                    r"war|military|army|troops|missiles?|drones?|attacks?|ceasefire|truce|peace talks|sanctions?|nuclear|"
                    r"election\w*|government|minister|president|parliament|congress|senate|coup|protests?|"
                    r"China|Chinese|Russia\w*|Ukrain\w*|Iran\w*|Israel\w*|Gaza|Taiwan|North Korea|Venezuela\w*|Saudi|Gulf|NATO|EU|"
                    r"Trump|Xi|Putin|Netanyahu|Fed|ECB|BoE|BoJ)\b", re.I)


def flash_relevant(title):
    return bool(RX_MKT.search(title) or RX_URGENT.search(title) or any(rx.search(title) for code, rx in RX_ASSET))


# Hors sujet pour un terminal de trading (13 déc. 2026, demande de l'utilisateur : « pas de foot ou autre ») : sport,
# spectacle, faits divers, vie pratique. Écarté sur TOUS les fils, sauf si le titre parle aussi d'économie ou de marchés.
RX_OFF = re.compile(r"\b(football|soccer|Premier League|Champions League|Europa League|Conference League|La Liga|Serie A|Bundesliga|Ligue 1|"
                    r"World Cup|FIFA|UEFA|Ballon d.Or|goalkeeper|striker|midfielder|hat-?trick|penalty shoot-?out|transfer window|"
                    r"NFL|NBA|MLB|NHL|WNBA|Super Bowl|touchdown|quarterback|QB|playoffs?|tennis|Wimbledon|Roland[- ]Garros|Grand Slam|"
                    r"cricket|Ashes|rugby|Six Nations|Formula (One|1)|F1|Grand Prix|MotoGP|NASCAR|Olympics?|Olympic Games|Paralympic\w*|"
                    r"athletics|marathon|boxing|boxer|UFC|heavyweight title|golfer|PGA|LIV Golf|Ryder Cup|Masters champion|cyclist|Tour de France|"
                    r"snooker|darts|jockey|horse racing|racecourse|Arsenal|Chelsea FC|Liverpool FC|Manchester United|Manchester City|Man Utd|"
                    r"Tottenham|Real Madrid|FC Barcelona|PSG|Bayern Munich|Juventus|Messi|Ronaldo|Mbapp\w*|Haaland|"
                    r"celebrit\w*|Hollywood|Oscars?|Grammys?|Emmys?|Golden Globes?|box office|red carpet|actor|actress|pop star|singer|rapper|"
                    r"album|film festival|TV series|reality (TV|show)|Strictly Come Dancing|Love Island|Eurovision|Kardashian\w*|Taylor Swift|"
                    r"Beyonc\w*|Prince Harry|Meghan Markle|royal baby|horoscope|recipes?|crossword|Wordle|quiz|Christmas (lights|jumper|tree|dinner|market)s?|"
                    r"pantomime|fashion week|wedding|zoo|murder\w*|stabb\w*|rape[sd]?|sexual assault|manslaughter|inquest|serial killer|"
                    r"paedophile|pedophile|police hunt|knife attack|car crash|road crash|missing (girl|boy|teen\w*|woman|man|child)|"
                    r"obituary|dies aged|died aged|funeral|coupe du monde|ligue des champions|jeux olympiques|meurtre|féminicide|faits? divers)\b", re.I)
RX_KEEP = re.compile(r"\b(econom\w*|GDP|inflation|tariffs?|sanctions?|central bank|interest rates?|currenc\w*|dollar|yen|bond yields?|"
                     r"oil prices?|recession|stocks?|shares|investors?|markets?|Wall Street|budget|deficit|sovereign)\b", re.I)


def off_topic(title, summary=""):
    t = title or ""
    if re.search(r"\([A-Z0-9]{1,8}\.[A-Z]{1,3}\)\s*\|", t):  # fiche de cotation Reuters (« … ETF (GDPW.DE) | Stock »), pas un article
        return True
    return bool(RX_OFF.search(t) and not RX_KEEP.search(t))


def do_flash(data):
    global FLASH_GOT  # heure de première collecte de chaque titre, gardée d'un passage à l'autre (fiche de fiabilité, 3 déc. 2026)
    FLASH_GOT = {x.get("l"): x.get("got") for x in (PREVIOUS.get("flash") or []) if x.get("l") and x.get("got")}
    items = []
    GN_CACHE.update({k: v for k, v in ((PREVIOUS.get("gn_urls") or {}).items()) if v and k not in GN_CACHE})

    def one(feed):
        name, kind, urls = feed
        err = None
        for k, url in enumerate(urls):
            try:
                direct = not re.search(r"news\.google\.com|bing\.com", url)  # 22 déc. 2026 : flux du site relu 2 fois avant Bing (Action Forex : 8 h de retard par Bing)
                raw = "" if url.startswith("il:") else http("fl_%s_%d.xml" % (re.sub(r"\W", "", name), k), url, tries=2 if direct else 1, timeout=25 if direct else 20)
                if name == "BNN Bloomberg":  # 21 déc. 2026 : heure UTC mais étiquetée « -0400 » (4 h d'avance, vérifié sur leurs pages)
                    raw = re.sub(rb"-0[45]00</pubDate>", b"+0000</pubDate>", raw) if isinstance(raw, bytes) else re.sub(r"-0[45]00</pubDate>", "+0000</pubDate>", raw)
                got = il_news("fl_il") if url.startswith("il:") else parse_feed(raw)
                gn = "news.google.com" in url
                if gn:  # 21 déc. 2026 : Google classe par pertinence, pas par date ; les 40 premiers avaient 1 à 3 h de retard
                    got.sort(key=lambda g: g.get("ts") or "", reverse=True)
                got = got[:40]
                if not got:
                    raise ValueError("flux vide")
                feed_frozen(got, k, urls)
                newest = max((g["d"] for g in got if g["d"]), default=TODAY)  # date du flux, avant filtrage
                if name.startswith(FLASH_GEN):  # médias généralistes : faits divers, sport, culture écartés
                    got = [g for g in got if flash_relevant(g["t"])]
                got = [g for g in got if not off_topic(g["t"])]  # 13 déc. 2026 : sport, spectacle, faits divers écartés partout
                if gn and not name.startswith(("Reuters", "AP ")):  # 22 déc. 2026 : autre site lu par Google (FXStreet) : suffixe retiré, lien réel retrouvé
                    end_ = time.time() + 30
                    for g in got:
                        g["t"] = re.sub(r"\s[-\u2013]\s*(FXStreet|FX Street)\s*$", "", g["t"]).strip()
                        g["x"] = ""
                        u = gnews_resolve(g.get("l"), end_)
                        if u:
                            g["l"] = u
                if name.startswith("Reuters") or (gn and name.startswith("AP ")):
                    sfx = r"\s[-\u2013]\s*(Reuters|AP News|apnews\.com)\s*$"
                    got = [g for g in got if re.search(sfx, g["t"]) and (not gn or flash_relevant(re.sub(sfx, "", g["t"])))][:25]  # sport et faits divers écartés ; 25 = plafond par source
                    end_ = time.time() + 45
                    for g in got:
                        g["t"] = re.sub(sfx, "", g["t"]).strip()
                        g["x"] = ""  # le résumé Google Actualités ne fait que répéter le titre
                        u = gnews_resolve(g.get("l"), end_)
                        if u:
                            g["l"] = u
                    if not got:
                        raise ValueError("aucun titre " + name.split()[0])
                if "bing.com/news" in url:  # adresse réelle contenue dans le lien Bing ; on garde le seul site demandé
                    for g in got:
                        um = re.search(r"[?&]url=([^&]+)", g.get("l") or "")
                        if um:
                            g["l"] = urllib.parse.unquote(um.group(1))
                    dm = re.search(r"site%3A([a-z0-9.\-]+)", url)
                    if dm:
                        got = [g for g in got if dm.group(1) in (g.get("l") or "")]
                    if not got:
                        raise ValueError("aucun titre du site demandé")
                for g in got:
                    g.update({"src": FLASH_SHOW.get(name, name), "feed": name, "k": kind, "got": FLASH_GOT.get(g.get("l")) or NOW.strftime("%Y-%m-%dT%H:%MZ"), "u": bool(RX_URGENT.search(g["t"])),
                              "a": [code for code, rx in RX_ASSET if rx.search(g["t"])]})
                if gn:  # demande limitée aux dernières heures : les titres déjà relevés (24 h) sont gardés
                    lim_, vus = (NOW - timedelta(hours=24)).strftime("%Y-%m-%dT%H:%MZ"), set(g.get("l") for g in got)
                    got = got + [x for x in (PREVIOUS.get("flash") or []) if x.get("feed") == name and (x.get("ts") or "") >= lim_ and x.get("l") not in vus]
                with LOCK:
                    items.extend(got)
                note("fl." + re.sub(r"\W", "", name).lower(), "Fil flash : " + name, "news", True, newest, url=url)
                return
            except Exception as e:
                err = "%s (%s)" % (fr_err(e), url)
        note("fl." + re.sub(r"\W", "", name).lower(), "Fil flash : " + name, "news", False, err=err, url=urls[0])
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(one, FLASH_FEEDS))
    seen, out = set(), []
    for it in sorted(items, key=lambda i: i.get("ts") or (i["d"] or "") + "T00:00Z", reverse=True):
        key = re.sub(r"\W", "", it["t"].lower())[:70]
        if key and key not in seen:
            seen.add(key)
            out.append(it)
    with LOCK:
        gu = dict(PREVIOUS.get("gn_urls") or {})
        gu.update(data.get("gn_urls") or {})
        gu.update({k: v for k, v in GN_CACHE.items() if v})
        data["gn_urls"] = dict(list(gu.items())[-600:])
    try:
        find_alternatives(out[:260], data)
    except Exception as e:
        DIAG["alt"] = fr_err(e)[:120]
    # Équilibre des sources (8 nov. 2026) : au plus 25 titres par source (40 pour FinancialJuice), 4 jours maximum,
    # pour que les sites de traders, plus lents le week-end, ne soient pas chassés par les fils très rapides.
    recent = time.time() - 4 * 86400
    per = {}
    bal = []
    for it in out:
        if Date_ts(it) and Date_ts(it) < recent:
            continue
        fk = it.get("feed") or it.get("src")
        n = per.get(fk, 0)
        if n >= (40 if it.get("src") == "FinancialJuice" else 25):
            continue
        per[fk] = n + 1
        bal.append(it)
    out = bal or out
    # Parts maximales : Bloomberg + Reuters 40 %, médias généralistes 30 %, le reste aux sites de marché et de traders.
    # Les Bloomberg / Reuters reliés à un article public passent en premier ; sinon les plus récents.
    ispw = lambda it: it.get("src", "").startswith(("Bloomberg", "Reuters"))
    isgen = lambda it: (it.get("feed") or it.get("src", "")).startswith(FLASH_GEN)
    P = [it for it in out if ispw(it)]
    G = [it for it in out if isgen(it) and not ispw(it)]
    M = len(out) - len(P) - len(G)
    T = float(len(out))
    for _ in range(20):  # T = M + min(G, 30 % T) + min(P, 40 % T)
        T = M + min(len(G), FLASH_GEN_MAX * T) + min(len(P), FLASH_PW_MAX * T)
    Tf = min(320.0, T)  # taille finale du fil ; les parts sont calculées sur cette taille
    capp, capg = int(min(len(P), FLASH_PW_MAX * Tf)), int(min(len(G), FLASH_GEN_MAX * Tf))
    capm = int(Tf) - capp - capg
    Mi = [it for it in out if not ispw(it) and not isgen(it)]
    keep = set(id(it) for it in sorted(P, key=lambda it: (0 if it.get("alt") else 1, -Date_ts(it)))[:capp])
    keep |= set(id(it) for it in sorted(G, key=lambda it: -Date_ts(it))[:capg])
    keep |= set(id(it) for it in sorted(Mi, key=lambda it: -Date_ts(it))[:capm])
    out = [it for it in out if id(it) in keep]
    DIAG["flash_part"] = "%d titres : %d Bloomberg / Reuters (plafond %d %%), %d médias généralistes (plafond %d %%), %d sites de marché et de traders" % (
        min(320, len(out)), sum(1 for it in out[:320] if ispw(it)), FLASH_PW_MAX * 100, sum(1 for it in out[:320] if isgen(it)), FLASH_GEN_MAX * 100,
        sum(1 for it in out[:320] if not ispw(it) and not isgen(it)))
    if out:
        data["flash"] = out[:320]
    elif PREVIOUS.get("flash"):
        data["flash"] = PREVIOUS["flash"]


def Date_ts(it):
    try:
        return datetime.strptime((it.get("ts") or (it.get("d") or "1970-01-01") + "T00:00Z")[:16], "%Y-%m-%dT%H:%M").timestamp()
    except Exception:
        return 0


PAYWALL = re.compile(r"(^|\.)(bloomberg|bloomberglaw|bgov|businessweek|reuters|wsj|ft|barrons|marketwatch|nytimes|washingtonpost|economist|nikkei|theinformation|businessinsider|telegraph|thetimes|axios|x|twitter|facebook|instagram|tiktok|linkedin|reddit|pagesix)\.(com|co\.uk|net)$")
ALT_STOP = set("a an the of to in on for and or with at by from as is are was be after over amid says said new its it that this into up down than more less vs".split())


def _altwords(t):
    return set(w for w in re.findall(r"[a-z0-9$%']{3,}", t.lower()) if w not in ALT_STOP)


def find_alternatives(items, data, tag="alt"):
    """Bloomberg et Reuters réservent leurs articles aux abonnés (8 nov. 2026) : pour chaque titre, on cherche la même
    information chez un média dont la page est publique (AP, BBC, Al Jazeera, CNBC, Yahoo Finance…), via Google Actualités.
    Seuls l'adresse et le titre sont gardés ; le texte est lu par le navigateur de l'utilisateur, comme pour les autres articles."""
    cache = dict((PREVIOUS.get("alt_cache") or {}))
    todo = [it for it in items if it.get("src", "").startswith(("Bloomberg", "Reuters"))][:100]
    end_ = time.time() + 75
    def one(it):
        key = "b3:" + re.sub(r"\W", "", it["t"].lower())[:70]  # « b: » = recherche Bing + Google (les anciennes entrées Google seules sont refaites)
        old = cache.get(key)
        # 14 déc. 2026 : une entrée d'avant la vignette Bing (liste de moins de 6 éléments) est recherchée une fois de plus ;
        # de même (une seule fois, marque 2 en 7e position) une entrée faible : aucun équivalent ("") ou un seul
        weak = old == "" or (isinstance(old, list) and len(old) < 7 and 1 + len(old[4] if len(old) > 4 and isinstance(old[4], list) else []) < 2)
        if key in cache and not ((isinstance(old, list) and len(old) < 6 or weak) and time.time() < end_ - 30):
            return key, old
        if time.time() > end_:
            return key, None
        words = _altwords(it["t"])
        if len(words) < 3:
            return key, ""
        q0 = " ".join(sorted(words, key=lambda w: -len(w))[:7])
        # 14 déc. 2026 : 2e recherche « mots du titre + Reuters / Bloomberg » : trouve les journaux qui reprennent la dépêche
        # telle quelle (Miami Herald, Sacramento Bee…) quand la 1re ne donne qu'un seul média (souvent U.S. News, illisible)
        tw = [w for w in re.findall(r"[A-Za-z0-9][A-Za-z0-9'.$%]*", it["t"]) if len(w) >= 3 and w.lower() not in ("says", "said", "the", "and", "for", "with", "from", "this", "that", "after", "over", "amid")]
        q1 = " ".join(tw[:4]) + (" Reuters" if it.get("src", "").startswith("Reuters") else " Bloomberg")  # mots dans l'ordre du titre
        try:
            best = None
            cands = []
            # 1) Bing Actualités (RSS) : l'adresse réelle est dans le lien, sans requête supplémentaire
            for qi, qq in enumerate((q0, q1)):
              if qi and len(set(c[4] for c in cands)) >= 2:
                  break
              try:
                xml = http(("altb_%s.xml" if not qi else "altc_%s.xml") % key[3:33], "https://www.bing.com/news/search?" + urllib.parse.urlencode({"q": qq, "format": "rss", "mkt": "en-US"}), tries=1, timeout=15)
                for m in re.finditer(r"(?s)<item>(.*?)</item>", xml):
                    blk = m.group(1)
                    tt = _html.unescape(re.sub(r"<[^>]+>", "", (re.search(r"(?s)<title>(.*?)</title>", blk) or [None, ""])[1])).strip()
                    ln = _html.unescape((re.search(r"(?s)<link>(.*?)</link>", blk) or [None, ""])[1].strip())
                    um = re.search(r"[?&]url=([^&]+)", ln)
                    real = urllib.parse.unquote(um.group(1)) if um else ln
                    if not real.startswith("http"):
                        continue
                    host = re.sub(r"^www\.", "", urllib.parse.urlparse(real).netloc.lower())
                    if PAYWALL.search(host) or "youtube" in host or ("msn.com" in host and not re.search(r"/ar-[A-Za-z0-9]+", real)):
                        continue  # 14 déc. 2026 : copie MSN acceptée (le relais la lit par l'adresse de contenu de MSN)
                    srcn = _html.unescape((re.search(r"(?s)<News:Source>(.*?)</News:Source>", blk) or [None, host])[1]).strip()
                    # 14 déc. 2026 : vignette de la photo publiée par ce média (copie servie par Bing), pour les articles sans photo
                    bim = _html.unescape((re.search(r"(?s)<News:Image>(.*?)</News:Image>", blk) or [None, ""])[1]).strip()
                    bim = re.sub(r"^http://", "https://", bim) if re.match(r"https?://www\.bing\.com/th\?id=", bim) else ""  # image entière, sans recadrage
                    w2 = _altwords(tt)
                    sim = len(words & w2) / max(1, len(words | w2))
                    if sim >= 0.45 and len(words & w2) >= 3 and (not re.search(r"(?i)bloomberg|reuters", srcn) or "msn.com" in host):
                        # sites dont la page se lit bien en mode lecture d'abord ; Yahoo et MSN (bandeau de consentement, lecteur souvent refusé) en dernier
                        bonus = -0.6 if "usnews" in host else -0.3 if re.search(r"yahoo|msn", host) else 0.1 if re.search(r"bbc|aljazeera|apnews|cnbc|theguardian|france24|euronews|dw\.com|npr\.org|abcnews|cbsnews|nbcnews|sacbee|miamiherald|independent|channelnewsasia|thestar|livemint|hindustantimes|ndtv", host) else 0
                        cands.append((sim + bonus, real, srcn, tt, host, bim))
              except Exception as e:
                DIAG["alt_bing"] = fr_err(e)[:100]
            if cands:
                cands.sort(key=lambda c: -c[0])
                seen_h, out_c = set(), []
                for c in cands:
                    if c[4] in seen_h:
                        continue
                    seen_h.add(c[4])
                    out_c.append([c[1], c[2], c[3][:200], c[5]])
                return key, [out_c[0][0], out_c[0][1], out_c[0][2], round(cands[0][0], 2), out_c[1:4], out_c[0][3], 2]
            # 2) Google Actualités (adresse à résoudre : limité par Google, en secours seulement)
            q = q0 + " -site:bloomberg.com -site:reuters.com when:3d"
            xml = http("alt_%s.xml" % key[3:33], "https://news.google.com/rss/search?" + urllib.parse.urlencode({"q": q, "hl": "en-US", "gl": "US", "ceid": "US:en"}), tries=1, timeout=15)
            for m in re.finditer(r"(?s)<item>(.*?)</item>", xml):
                blk = m.group(1)
                tt = _html.unescape(re.sub(r"<[^>]+>", "", (re.search(r"(?s)<title>(.*?)</title>", blk) or [None, ""])[1])).strip()
                ln = (re.search(r"(?s)<link>(.*?)</link>", blk) or [None, ""])[1].strip()
                sm = re.search(r'<source url="([^"]+)">(.*?)</source>', blk)
                if not (tt and ln and sm):
                    continue
                host = re.sub(r"^www\.", "", urllib.parse.urlparse(sm.group(1)).netloc.lower())
                if PAYWALL.search(host) or "youtube" in host:
                    continue
                t2 = re.sub(r"\s+-\s+[^-]{2,60}$", "", tt)
                w2 = _altwords(t2)
                sim = len(words & w2) / max(1, len(words | w2))
                if sim >= 0.45 and len(words & w2) >= 3 and (not best or sim > best[0]):
                    best = (sim, ln, _html.unescape(sm.group(2)), t2)
            if not best:  # rien de nouveau : l'ancien équivalent est gardé, marqué « déjà recherché » ; sinon « - » (rien trouvé)
                return key, ((list(old)[:4] + ([old[4]] if len(old) > 4 else [[]]) + ([old[5]] if len(old) > 5 else [""]) + [2]) if isinstance(old, list) else "-")
            u = gnews_resolve(best[1], end_)
            if not u:
                return key, None
            return key, [u, best[2], best[3][:200], round(best[0], 2), [], "", 2]
        except Exception as e:
            DIAG["alt_err"] = fr_err(e)[:100]
            return key, None
    with ThreadPoolExecutor(5) as ex:
        res = list(ex.map(one, todo))
    found = 0
    for (key, v), it in zip(res, todo):
        if not v and isinstance(cache.get(key), list):
            v = cache[key]  # nouvelle recherche sans résultat : on garde l'ancien article équivalent
        if v is not None:
            cache[key] = v
        if isinstance(v, list) and v:
            it["alt"] = {"l": v[0], "s": v[1], "t": v[2]}
            if len(v) > 5 and v[5]:
                it["alt"]["img"] = v[5]
            if len(v) > 4 and v[4]:
                it["alts"] = [dict({"l": c[0], "s": c[1], "t": c[2]}, **({"img": c[3]} if len(c) > 3 and c[3] else {})) for c in v[4]]
            found += 1
    keep = set("b3:" + re.sub(r"\W", "", it["t"].lower())[:70] for it in items)
    with LOCK:  # 14 déc. 2026 : le fil flash et les articles du jour partagent cette mémoire (blocs lancés en parallèle)
        ac = dict(data.get("alt_cache") or {})
        ac.update({k: v for k, v in cache.items() if k in keep})
        data["alt_cache"] = dict(list(ac.items())[-800:])
    DIAG[tag] = "%d titres Bloomberg / Reuters, %d avec un article public équivalent" % (len(todo), found)


# ---------------------------------------------------------------- Sentiment des particuliers : API officielle Myfxbook (compte gratuit)
RH_KEYS = ["XAUUSD", "XAGUSD", "EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD", "EURJPY", "GBPJPY", "AUDJPY", "EURGBP"]


def do_retail(data):
    """Relève le sentiment puis garde un historique horaire (45 jours) des principales paires, pour voir son évolution."""
    _do_retail_core(data)
    r, prev = data.get("retail"), PREVIOUS.get("retail") or {}
    if not isinstance(r, dict):
        return
    h = dict(prev.get("h") or r.get("h") or {})
    s_ = r.get("s") or {}
    stamp = (r.get("asof") or "")[:13]
    lim = (NOW - timedelta(days=45)).strftime("%Y-%m-%dT%H")
    for k in RH_KEYS:
        L = [p_ for p_ in (h.get(k) or []) if p_[0] >= lim]
        x = s_.get(k)
        if x and stamp and x.get("long") is not None and (not L or L[-1][0] < stamp):
            L.append([stamp, x["long"], x.get("lpos"), x.get("spos")])  # part d'acheteurs + nombre de positions (achats et ventes de la journée)
        if L:
            h[k] = L
    r["h"] = h


def _do_retail_core(data):
    """Identifiants lus dans les secrets GitHub (MYFXBOOK_EMAIL, MYFXBOOK_PASSWORD) : jamais écrits dans les fichiers ni le journal.
    Secrets créés par l'utilisateur le 31 oct. 2026 (vérifiés à 01 h 08)."""
    lab, url_info = "Sentiment des particuliers (Myfxbook)", "https://www.myfxbook.com/community/outlook"
    em, pw = os.environ.get("MYFXBOOK_EMAIL", "").strip(), os.environ.get("MYFXBOOK_PASSWORD", "").strip("\r\n")  # retour à la ligne collé par erreur
    # Diagnostic sans jamais révéler le contenu : seulement « présent » ou « vide »
    DIAG["myfxbook_secrets"] = {"MYFXBOOK_EMAIL": "présent" if em else "vide", "MYFXBOOK_PASSWORD": "présent" if pw else "vide",
                                "variables_vues": sorted(k for k in os.environ if k.upper().startswith("MYFX"))}
    prev = PREVIOUS.get("retail")
    if not (em and pw) and not MOCK:
        try:
            out = retail_public(data)
            data["retail"] = {"asof": NOW.strftime("%Y-%m-%dT%H:%MZ"), "src": "Myfxbook Community Outlook (page publique)", "s": out}
            note("myfxbook", lab + " : page publique, sans identifiants", "daily", True, TODAY, url=url_info)
            return
        except Exception as e:
            DIAG["mfb_public"] = fr_err(e)[:100]
        if prev:
            data["retail"] = prev
        note("myfxbook", lab, "config", False, err="à configurer : compte Myfxbook gratuit + secrets GitHub (voir le guide)", url=url_info)
        return
    session = None
    try:
        if MOCK:
            session = "mock"
        else:
            j, tried = None, []
            # essais : e-mail tel quel, puis en minuscules ; mot de passe tel quel, puis sans espaces autour
            for e_, p_ in ((em, pw), (em.lower(), pw), (em.lower(), pw.strip())):
                if (e_, p_) in tried:
                    continue
                tried.append((e_, p_))
                j = json.loads(http("mfb_login.json", "https://www.myfxbook.com/api/login.json?" + urllib.parse.urlencode({"email": e_, "password": p_}), tries=1, timeout=30))
                if not j.get("error"):
                    break
            DIAG["myfxbook_essais"] = len(tried)
            if j.get("error"):
                raise ValueError("connexion refusée par Myfxbook : " + str(j.get("message", ""))[:80])
            session = urllib.parse.unquote(j.get("session") or "")
        j = json.loads(http("mfb_outlook.json", "https://www.myfxbook.com/api/get-community-outlook.json?session=" + urllib.parse.quote(session or ""), tries=2, timeout=30))
        if j.get("error"):
            raise ValueError("Myfxbook : " + str(j.get("message", ""))[:80])
        out = {}
        for x in j.get("symbols") or []:
            n = str(x.get("name", "")).upper()
            lp, sp = num(x.get("longPercentage")), num(x.get("shortPercentage"))
            if n and lp is not None and sp is not None:
                out[n] = {"long": round(lp, 1), "short": round(sp, 1), "lpos": x.get("longPositions"), "spos": x.get("shortPositions"),
                          "lvol": num(x.get("longVolume")), "svol": num(x.get("shortVolume")), "alp": num(x.get("avgLongPrice")), "asp": num(x.get("avgShortPrice"))}
        if not out:
            raise ValueError("aucune paire reçue")
        data["retail"] = {"asof": NOW.strftime("%Y-%m-%dT%H:%MZ"), "src": "Myfxbook Community Outlook", "s": out}
        note("myfxbook", lab, "daily", True, TODAY, url=url_info)
    except Exception as e:
        if prev:
            data["retail"] = prev  # on garde les derniers chiffres valides, avec leur date
        msg = fr_err(e)
        if em:
            msg = msg.replace(em, "***")
        if pw:
            msg = msg.replace(pw, "***")
        note("myfxbook", lab, "daily", False, err=msg, url=url_info)
    finally:
        if session and not MOCK:
            try:
                http("mfb_logout.json", "https://www.myfxbook.com/api/logout.json?session=" + urllib.parse.quote(session), tries=1, timeout=15)
            except Exception:
                pass


# ---------------------------------------------------------------- Réserves des banques centrales et or (Banque mondiale, annuel)
def do_reserves(data):
    res, newest = {}, ""
    for code, key in (("FI.RES.TOTL.CD", "tot"), ("FI.RES.XGLD.CD", "xg")):
        url = "https://api.worldbank.org/v2/country/all/indicator/%s?format=json&date=2018:%d&per_page=20000" % (code, NOW.year)
        try:
            j = json.loads(http("wbr_%s.json" % key, url, tries=2, timeout=60))
            n = 0
            for r in (j[1] if isinstance(j, list) and len(j) > 1 else []) or []:
                iso, v = r.get("countryiso3code"), num(r.get("value"))
                if iso and v is not None:
                    with LOCK:
                        res.setdefault(iso, {"n": (r.get("country") or {}).get("value")}).setdefault(key, []).append([int(r["date"]), round(v / 1e9, 2)])
                    n += 1
                    newest = max(newest, r["date"])
            if not n:
                raise ValueError("aucune valeur")
            note("wb.res." + key, ("Réserves totales, or compris" if key == "tot" else "Réserves hors or") + " (Banque mondiale, annuel)", "annual", True,
                 newest + "-12-31", url="https://data.worldbank.org/indicator/" + code)
        except Exception as e:
            note("wb.res." + key, ("Réserves totales, or compris" if key == "tot" else "Réserves hors or") + " (Banque mondiale, annuel)", "annual", False,
                 err=e, url="https://data.worldbank.org/indicator/" + code)
    for iso in res:
        for k in ("tot", "xg"):
            if k in res[iso]:
                res[iso][k].sort()
    data["reserves"] = res


# ---------------------------------------------------------------- Surprises économiques : prévision (Forex Factory) contre chiffre officiel
# Le robot mémorise chaque prévision de la semaine, puis la compare au chiffre officiel quand il paraît.
SURP_MAP = [("USD", r"^CPI y/y$", "cpi", "IPC a/a", " %"), ("USD", r"^Unemployment Rate$", "unemp", "Chômage", " %"),
            ("USD", r"^Non-Farm Employment Change$", "nfp", "Créations d'emplois (NFP)", " k"),
            ("GBP", r"^CPI y/y$", "cpi", "IPC a/a", " %"), ("CAD", r"^CPI y/y$", "cpi", "IPC a/a", " %"),
            ("EUR", r"^(CPI Flash Estimate y/y|Final CPI y/y)$", "cpi", "IPC a/a", " %")]


def actual_for(data, cur, key):
    D, N = data.get("derived") or {}, data.get("national") or {}
    if cur == "USD":
        x = {"cpi": D.get("us_cpi"), "unemp": D.get("us_unemp"), "nfp": D.get("us_nfp")}.get(key)
    else:
        x = N.get({"GBP": "cpi_GB", "CAD": "cpi_CA", "EUR": "cpi_EZ"}[cur]) if key == "cpi" else None
    return x


def do_surprises(data):
    st = {"forecasts": [], "results": []}
    try:
        with open(OUT_SURP, encoding="utf-8") as f:
            st = json.load(f)
    except Exception:
        pass
    have = set((x["k"], x["period"]) for x in st["forecasts"])
    done = set((x["k"], x["period"]) for x in st["results"])
    for e in ((data.get("calendar") or {}).get("events") or []):
        for cur, rx, key, lab, unit in SURP_MAP:
            if e.get("c") == cur and re.match(rx, e.get("t") or "") and e.get("f"):
                fv = num(re.sub(r"[^\d.\-]", "", e["f"]))
                if fv is None:
                    continue
                d = (e.get("d") or "")[:10]
                y, m = int(d[:4]), int(d[5:7])
                py, pm = (y, m - 1) if m > 1 else (y - 1, 12)
                period = "%d-%02d" % (py, pm)
                k = cur + "|" + key
                if (k, period) not in have:
                    st["forecasts"].append({"k": k, "c": cur, "key": key, "lab": lab, "u": unit, "d": d, "period": period, "f": fv, "t": e.get("t")})
                    have.add((k, period))
    for fc in st["forecasts"]:
        if (fc["k"], fc["period"]) in done:
            continue
        a = actual_for(data, fc["c"], fc["key"])
        if a and str(a.get("asof", ""))[:7] == fc["period"] and a.get("v") is not None:
            sp = round(a["v"] - fc["f"], 2)
            st["results"].append({"k": fc["k"], "c": fc["c"], "lab": fc["lab"], "u": fc["u"], "period": fc["period"], "d": fc["d"], "f": fc["f"], "a": a["v"],
                                  "s": sp, "good": (sp > 0) if fc["key"] != "unemp" else (sp < 0)})
            done.add((fc["k"], fc["period"]))
    st["forecasts"] = st["forecasts"][-200:]
    st["results"] = sorted(st["results"], key=lambda r: r["d"])[-200:]
    st["generated"] = NOW.strftime("%Y-%m-%dT%H:%M:%SZ")
    with open(OUT_SURP, "w", encoding="utf-8") as f:
        json.dump(st, f, ensure_ascii=False, separators=(",", ":"))
    note("surp", "Surprises économiques (prévisions mémorisées : %d, résultats : %d)" % (len(st["forecasts"]), len(st["results"])), "weekly", True, TODAY,
         url="https://www.forexfactory.com/calendar")


# ---------------------------------------------------------------- Projections de la Fed (SEP, « dot plot ») et veille des projections de la BCE
from html.parser import HTMLParser


class Tables(HTMLParser):
    """Lit tous les tableaux d'une page : [(titre précédent, [[cellules]])]."""
    def __init__(self):
        super().__init__()
        self.tables, self.cur, self.row, self.cell, self.last_head, self.in_head, self.buf = [], None, None, None, "", False, ""

    def handle_starttag(self, tag, a):
        if tag in ("h3", "h4", "h5", "caption"):
            self.in_head, self.buf = True, ""
        elif tag == "table":
            self.cur = []
        elif tag == "tr" and self.cur is not None:
            self.row = []
        elif tag in ("td", "th") and self.row is not None:
            self.cell = ""

    def handle_endtag(self, tag):
        if tag in ("h3", "h4", "h5", "caption") and self.in_head:
            self.in_head = False
            if self.buf.strip():
                self.last_head = re.sub(r"\s+", " ", self.buf).strip()
        elif tag in ("td", "th") and self.cell is not None and self.row is not None:
            self.row.append(re.sub(r"\s+", " ", self.cell).strip())
            self.cell = None
        elif tag == "tr" and self.row is not None and self.cur is not None:
            if self.row:
                self.cur.append(self.row)
            self.row = None
        elif tag == "table" and self.cur is not None:
            self.tables.append((self.last_head, self.cur))
            self.cur = None

    def handle_data(self, d):
        if self.in_head:
            self.buf += d
        if self.cell is not None:
            self.cell += d


def do_projections(data):
    P = {}
    # --- Fed : dernière page « fomcprojtabl » trouvée sur le calendrier du FOMC
    try:
        cal = http("fomc_cal.html", "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm", timeout=40)
        dates = sorted(set(re.findall(r"fomcprojtabl(\d{8})\.htm", cal)))
        if not dates:
            raise ValueError("aucune page de projections trouvée sur le calendrier")
        d8 = dates[-1]
        url = "https://www.federalreserve.gov/monetarypolicy/fomcprojtabl%s.htm" % d8
        tp = Tables()
        tp.feed(http("fomc_sep.html", url, timeout=40))
        med, dots = None, None
        for head, rows in tp.tables:
            flat = " ".join(" ".join(r) for r in rows)
            if med is None and "Change in real GDP" in flat and "Federal funds rate" in flat:
                yrs = None
                for r in rows[:3]:
                    ys = [c for c in r if re.match(r"^(\d{4}|Longer run)$", c)]
                    if len(ys) >= 3:
                        yrs = ys[:len(ys) // 3] if len(ys) >= 9 else ys
                        break
                if not yrs:
                    continue
                n = len(yrs)
                med = {"years": yrs, "rows": {}}
                for r in rows:
                    lab = re.sub(r"\d+$", "", r[0]).strip() if r else ""
                    for key, rx in (("gdp", r"^Change in real GDP"), ("unemp", r"^Unemployment rate"), ("pce", r"^PCE inflation"),
                                    ("core", r"^Core PCE inflation"), ("ffr", r"^Federal funds rate")):
                        if re.match(rx, lab) and key not in med["rows"]:
                            vals = [num(c) for c in r[1:1 + n]]
                            prev_row = rows[rows.index(r) + 1] if rows.index(r) + 1 < len(rows) else []
                            prev = [num(re.sub(r"[()]", "", c)) for c in prev_row[1:1 + n]] if prev_row and re.search(r"projection", prev_row[0], re.I) else None
                            med["rows"][key] = {"v": vals, "prev": prev}
            if dots is None and re.search(r"Figure 2", head or "") or (dots is None and rows and re.match(r"^\d\.\d{3}$", (rows[1][0] if len(rows) > 1 and rows[1] else ""))):
                hdr = rows[0]
                yrs = [c for c in hdr[1:] if re.match(r"^(\d{4}|Longer run)$", c)]
                lev = []
                for r in rows[1:]:
                    x = num(r[0]) if r else None
                    if x is not None and 0 <= x < 15:
                        lev.append([x] + [int(num(c)) if num(c) is not None else 0 for c in r[1:1 + len(yrs)]])
                if yrs and lev:
                    dots = {"years": yrs, "levels": lev}
        if not med or not med["rows"].get("ffr"):
            raise ValueError("tableau des médianes illisible")
        P["fed"] = {"date": "%s-%s-%s" % (d8[:4], d8[4:6], d8[6:]), "url": url, "median": med, "dots": dots}
        note("proj.fed", "Projections de la Fed (dot plot)", "quarterly", True, P["fed"]["date"], url=url)
    except Exception as e:
        note("proj.fed", "Projections de la Fed (dot plot)", "quarterly", False, err=e, url="https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm")
    # --- BCE : date de la dernière publication des projections (les chiffres sont saisis et sourcés sur le site)
    try:
        page = http("ecb_proj.html", "https://www.ecb.europa.eu/press/projections/html/index.en.html", timeout=40)
        links = re.findall(r'href="(/press/projections/html/ecb\.projections(\d{6})_[^"]+\.en\.html)"', page)
        if not links:
            raise ValueError("aucune publication trouvée")
        links.sort(key=lambda x: x[1])
        path, ym = links[-1]
        P["ecb"] = {"latest": ym[:4] + "-" + ym[4:], "url": "https://www.ecb.europa.eu" + path}
        note("proj.ecb", "Projections de la BCE (veille des publications)", "quarterly", True, ym[:4] + "-" + ym[4:] + "-01", url=P["ecb"]["url"])
    except Exception as e:
        note("proj.ecb", "Projections de la BCE (veille des publications)", "quarterly", False, err=e, url="https://www.ecb.europa.eu/press/projections/html/index.en.html")
    data["projections"] = P


# ---------------------------------------------------------------- Historique macro depuis 2001 (fichier séparé)
def do_history(force=False):
    """Inflation et croissance annuelles de tous les pays depuis 2001 (Banque mondiale). Recalcul une fois par semaine."""
    if not force and os.path.exists(OUT_HIST):
        try:
            with open(OUT_HIST, encoding="utf-8") as f:
                old = json.load(f)
            if (NOW - datetime.strptime(old["generated"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)).days < 7 and old.get("c"):
                note("wb.hist", "Historique 2001+ inflation et croissance (Banque mondiale, hebdo)", "weekly", True, old["generated"][:10],
                     url="https://data.worldbank.org/")
                return
        except Exception:
            pass
    res, newest = {}, ""
    for code, key in (("FP.CPI.TOTL.ZG", "inf"), ("NY.GDP.MKTP.KD.ZG", "gdp")):
        url = "https://api.worldbank.org/v2/country/all/indicator/%s?format=json&date=2001:%d&per_page=20000" % (code, NOW.year)
        j = json.loads(http("wbh_%s.json" % key, url, tries=2, timeout=60))
        for r in (j[1] if isinstance(j, list) and len(j) > 1 else []) or []:
            iso, v = r.get("countryiso3code"), num(r.get("value"))
            if iso and v is not None:
                res.setdefault(iso, {}).setdefault(key, []).append([int(r["date"]), round(v, 2)])
                newest = max(newest, r["date"])
    for iso in res:
        for k in res[iso]:
            res[iso][k].sort()
    if not res:
        raise ValueError("aucune donnée")
    with open(OUT_HIST, "w", encoding="utf-8") as f:
        json.dump({"generated": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"), "src": "Banque mondiale (FP.CPI.TOTL.ZG, NY.GDP.MKTP.KD.ZG)", "c": res},
                  f, ensure_ascii=False, separators=(",", ":"))
    note("wb.hist", "Historique 2001+ inflation et croissance (Banque mondiale, hebdo)", "weekly", True, newest + "-12-31", url="https://data.worldbank.org/")


# ---------------------------------------------------------------- Programme principal
# ---------------------------------------------------------------- Mémoire des réactions du marché autour des publications
# Pour chaque publication importante : variation de l'or, du dollar (DXY), de l'EUR/USD, du Nasdaq 100 et du taux US à 10 ans
# 15 min, 1 h et 4 h après l'heure de sortie. Bougies Yahoo Finance (non officiel, gratuit) ; secours : Binance (or via PAXG, EUR/USDT).
OUT_REACT = os.environ.get("MF_OUT_REACT", os.path.join(ROOT, "data", "reactions.json"))
REACT_ASSETS = [("gold", "GC=F", "PAXGUSDT"), ("dxy", "DX-Y.NYB", None), ("eur", "EURUSD=X", "EURUSDT"), ("nq", "NQ=F", None), ("us10", "^TNX", None)]
REACT_TYPES = [("pce", r"PCE"), ("cpi", r"CPI|HICP|Consumer Price"), ("ppi", r"PPI|Producer Price"), ("nfp", r"Non-Farm|Employment Situation|Employment Change"),
               ("unemp", r"Unemployment Rate"), ("claims", r"Unemployment Claims|Jobless"), ("gdp", r"GDP"), ("retail", r"Retail Sales"),
               ("ism", r"ISM|PMI"), ("rate", r"Rate Statement|Interest Rate|Cash Rate|Bank Rate|Policy Rate|Overnight Rate|Federal Funds|Main Refinancing|Monetary Policy"),
               ("presser", r"Press Conference"), ("conf", r"Confidence|Sentiment"), ("jolts", r"JOLTS"), ("wages", r"Earnings|Wage")]


def react_type(title):
    for k, rx in REACT_TYPES:
        if re.search(rx, title or "", re.I):
            return k
    return "autre"


def yahoo_bars(sym, interval, rng):
    url = "https://query1.finance.yahoo.com/v8/finance/chart/%s?interval=%s&range=%s&includePrePost=true" % (urllib.parse.quote(sym), interval, rng)
    j = json.loads(http("yh_%s_%s.json" % (re.sub(r"\W", "", sym), interval), url, tries=2, timeout=25))
    r = j["chart"]["result"][0]
    q = r["indicators"]["quote"][0]
    out = [(t, o, c) for t, o, c in zip(r.get("timestamp") or [], q.get("open") or [], q.get("close") or []) if o is not None and c is not None]
    if len(out) < 50:
        raise ValueError("trop peu de bougies")
    return out


def binance_bars(sym, start):
    out, t = [], start
    while t < time.time() * 1000 - 9e5 and len(out) < 6000:
        url = "https://data-api.binance.vision/api/v3/klines?symbol=%s&interval=15m&startTime=%d&limit=1000" % (sym, t)
        rows = json.loads(http("bn_%s_%d.json" % (sym, t), url, tries=2))
        if not rows:
            break
        out += [(int(k[0]) // 1000, float(k[1]), float(k[4])) for k in rows]
        t = int(rows[-1][0]) + 900000
        if len(rows) < 1000:
            break
    if len(out) < 50:
        raise ValueError("trop peu de bougies")
    return out


def move_after(bars, step, t, mins, rate=False):
    """Variation entre l'heure t (secondes) et t + mins : % (ou points de base pour un taux)."""
    base = None
    for st, o, c in bars:
        if st + step <= t:
            if t - (st + step) <= step:
                base = c
        elif st <= t < st + step:
            base = base if base is not None else o
            break
        else:
            break
    if base is None:
        return None
    for st, o, c in bars:
        if st + step >= t + mins * 60:
            if st > t + mins * 60:
                return None  # trou dans les données (week-end, fermeture)
            return round((c - base) * 100, 1) if rate else round((c / base - 1) * 100, 3)
    return None


def bls_schedule():
    """Dates et heures officielles des publications IPC et emploi (calendrier BLS, ~2 ans)."""
    txt = None
    for hd in ({"User-Agent": "macro-forex robot (https://github.com/philippembulu1-dot/macro-forex)"}, None):  # le BLS demande un robot identifié
        try:
            txt = http("bls.ics", "https://www.bls.gov/schedule/news_release/bls.ics", tries=1, timeout=25, headers=hd)
            break
        except Exception as e:
            last = e
    if txt is None:
        raise last
    evs = []
    for blk in txt.split("BEGIN:VEVENT")[1:]:
        summ = re.search(r"SUMMARY:(.*)", blk)
        dt = re.search(r"DTSTART(?:;TZID=([^:]+))?:(\d{8}T\d{6})(Z?)", blk)
        if not summ or not dt:
            continue
        s_ = summ.group(1).strip()
        typ = "cpi" if re.match(r"Consumer Price Index", s_) else "nfp" if re.match(r"Employment Situation", s_) else None
        if not typ:
            continue
        d = datetime.strptime(dt.group(2), "%Y%m%dT%H%M%S")
        if dt.group(3) == "Z":
            d = d.replace(tzinfo=timezone.utc)
        else:
            try:
                from zoneinfo import ZoneInfo
                d = d.replace(tzinfo=ZoneInfo(dt.group(1) or "America/New_York")).astimezone(timezone.utc)
            except Exception:
                continue
        evs.append({"d": d.strftime("%Y-%m-%dT%H:%M:%SZ"), "c": "USD", "t": "CPI m/m" if typ == "cpi" else "Non-Farm Employment Change", "type": typ, "i": "High", "src": "BLS"})
    if not evs:
        raise ValueError("aucune publication lue")
    return evs


def do_reactions(data):
    st = {"events": []}
    try:
        with open(OUT_REACT, encoding="utf-8") as f:
            st = json.load(f)
    except Exception:
        pass
    have = {e["id"]: e for e in st.get("events", [])}
    now = time.time()
    cands = []
    for e in ((data.get("calendar") or {}).get("events") or []):
        if e.get("i") != "High" or e.get("c") not in ("USD", "EUR", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD"):
            continue
        try:
            t = datetime.fromisoformat(e["d"]).astimezone(timezone.utc)
        except Exception:
            continue
        cands.append({"d": t.strftime("%Y-%m-%dT%H:%M:%SZ"), "c": e["c"], "t": e["t"], "type": react_type(e["t"]), "i": "High", "f": e.get("f") or "", "p": e.get("p") or "", "a": e.get("a") or "", "src": "FF"})
    # Calendrier BLS (rattrapage 2 ans) : testé le 31 oct. 2026, le site refuse les serveurs de GitHub (403). Mémoire construite au fil des publications.
    todo = []
    for c in cands:
        ts = datetime.strptime(c["d"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc).timestamp()
        if ts > now - 4.5 * 3600:
            continue  # pas encore 4 h de recul
        c["id"] = c["d"][:16] + "|" + c["c"] + "|" + c["type"]
        old = have.get(c["id"])
        fine_ok = old and (old.get("rf") is not None or ts < now - 55 * 86400)
        if old and old.get("r") and all(v and v[2] is not None for v in old["r"].values()) and fine_ok:
            for k in ("f", "p", "a"):  # complète la prévision si l'ancienne entrée n'en avait pas
                # 15 déc. 2026 : et suit les corrections du calendrier (PPI américain enregistré à 0,4 % au lieu de -0,1 %)
                if c.get(k) and c[k] != old.get(k):
                    old[k] = c[k]
            continue
        c["ts"] = ts
        todo.append(c)
    bars, src, fbars = {}, {}, {}
    if todo:
        first = min(c["ts"] for c in todo)
        for key, ysym, bsym in REACT_ASSETS:
            got = []
            for interval, rng, step in (("15m", "60d", 900), ("60m", "730d", 3600)):
                if interval == "60m" and first > now - 55 * 86400:
                    continue
                try:
                    got.append((step, yahoo_bars(ysym, interval, rng)))
                    src[key] = "Yahoo Finance"
                except Exception as e:
                    DIAG["react_" + key + "_" + interval] = fr_err(e)[:120]
            if not got and bsym:
                try:
                    got.append((900, binance_bars(bsym, int((max(first, now - 59 * 86400) - 3600) * 1000))))
                    src[key] = "Binance (" + bsym + ")"
                except Exception as e:
                    DIAG["react_" + key + "_bn"] = fr_err(e)[:120]
            bars[key] = got
            fine = []
            for interval, rng, step in (("1m", "7d", 60), ("5m", "60d", 300)):
                if interval == "1m" and first < now - 6.5 * 86400 and max(c["ts"] for c in todo) < now - 6.5 * 86400:
                    continue
                try:
                    fine.append((step, yahoo_bars(ysym, interval, rng)))
                except Exception as e:
                    DIAG["react_" + key + "_" + interval] = fr_err(e)[:120]
            fbars[key] = fine
        n_ok = sum(1 for k in bars if bars[k])
        note("react.prices", "Prix autour des publications (%d actifs sur %d : %s)" % (n_ok, len(REACT_ASSETS), ", ".join(sorted(set(src.values()))) or "aucun"),
             "daily", n_ok > 0, TODAY if n_ok else None, err=None if n_ok else "aucune source de prix", url="https://finance.yahoo.com/")
    for c in todo:
        r, gran = {}, None
        for key, _y, _b in REACT_ASSETS:
            for step, b in bars.get(key) or []:
                if b and b[0][0] <= c["ts"] - step:
                    v = [move_after(b, step, c["ts"], m, rate=(key == "us10")) for m in (15, 60, 240)]
                    if step == 3600:
                        v[0] = None  # bougies d'une heure : pas de mesure à 15 min
                    if any(x is not None for x in v):
                        r[key] = v
                        gran = min(gran or step, step)
                        break
        rf = {}
        for key, _y, _b in REACT_ASSETS:
            vals = [None, None, None]
            for step, b in fbars.get(key) or []:
                if not b or b[0][0] > c["ts"] - step:
                    continue
                for i, m in enumerate((1, 5, 30)):
                    if vals[i] is None and m * 60 >= step:
                        vals[i] = move_after(b, step, c["ts"], m, rate=(key == "us10"))
            if any(v is not None for v in vals):
                rf[key] = vals
        if r:
            ts = c.pop("ts")
            c["r"], c["g"] = r, ("15 min" if gran == 900 else "1 h")
            c["rf"] = rf  # 1, 5 et 30 min (bougies 1 min sur 7 jours, 5 min sur 60 jours)
            have[c["id"]] = c
        else:
            c.pop("ts", None)
    # rattache la surprise (chiffre officiel contre prévision) quand le registre l'a calculée
    try:
        with open(OUT_SURP, encoding="utf-8") as f:
            sp = json.load(f).get("results", [])
    except Exception:
        sp = []
    for e in have.values():
        for x in sp:
            if x["c"] == e["c"] and x["d"] == e["d"][:10] and x["k"].split("|")[1] == e["type"] and "s" not in e:
                e["s"], e["fv"], e["av"], e["u"] = x["s"], x["f"], x["a"], x["u"]
    evs = sorted(have.values(), key=lambda e: e["d"])[-1500:]
    out = {"generated": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"), "src": src or st.get("src", {}), "events": evs}
    with open(OUT_REACT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    note("react", "Mémoire des réactions du marché (%d publications enregistrées, %d nouvelles)" % (len(evs), sum(1 for c in todo if c.get("r"))), "daily",
         True, TODAY, url="https://finance.yahoo.com/")


# ---------------------------------------------------------------- Clôtures quotidiennes multi-actifs (résumé « Ce matin »)
DAILY = [("gold", "GC=F", "Or (contrat à terme)"), ("silver", "SI=F", "Argent"), ("nq", "NQ=F", "Nasdaq 100 (contrat à terme)"), ("es", "ES=F", "S&P 500 (contrat à terme)"),
         ("dxy", "DX-Y.NYB", "Dollar (DXY)"), ("us10", "^TNX", "Taux US 10 ans"), ("eur", "EURUSD=X", "EUR/USD"), ("gbp", "GBPUSD=X", "GBP/USD"),
         ("jpy", "JPY=X", "USD/JPY"), ("oil", "CL=F", "Pétrole WTI"), ("vix", "^VIX", "VIX"), ("btc", "BTC-USD", "Bitcoin"),
         # 6 nov. 2026 : actifs ajoutés pour les corrélations multi-actifs
         ("aud", "AUDUSD=X", "AUD/USD"), ("nzd", "NZDUSD=X", "NZD/USD"), ("cad", "CAD=X", "USD/CAD"), ("chf", "CHF=X", "USD/CHF"),
         ("dow", "YM=F", "Dow Jones (contrat à terme)"), ("dax", "^GDAXI", "DAX"), ("nikkei", "^N225", "Nikkei 225"),
         ("brent", "BZ=F", "Pétrole Brent"), ("plat", "PL=F", "Platine"), ("copper", "HG=F", "Cuivre")]


def do_daily(data):
    out, bad = {}, []
    for key, sym, name in DAILY:
        try:
            url = "https://query1.finance.yahoo.com/v8/finance/chart/%s?interval=1d&range=1y" % urllib.parse.quote(sym)
            r = json.loads(http("yd_%s.json" % key, url, tries=2, timeout=20))["chart"]["result"][0]
            q = r["indicators"]["quote"][0]
            rows, ohl = ohlc_rows(r, "%Y-%m-%d", 5)
            if len(rows) < 25:
                raise ValueError("trop peu de clôtures")
            out[key] = {"n": name, "sym": sym, "c": rows[-260:], "ohl": ohl[-260:], "live": (r.get("meta") or {}).get("regularMarketPrice")}
            if key == "gold":  # bougies complètes de l'or (ouverture, plus haut, plus bas) pour les pivots quand Binance est injoignable
                out[key]["ohlc"] = [[datetime.fromtimestamp(t_, timezone.utc).strftime("%Y-%m-%d"), round(o, 2), round(h, 2), round(l, 2)]
                                    for t_, o, h, l in zip(r.get("timestamp") or [], q.get("open") or [], q.get("high") or [], q.get("low") or []) if o and h and l][-130:]
        except Exception as e:
            bad.append(key)
            DIAG["daily_" + key] = fr_err(e)[:120]
            if (PREVIOUS.get("daily") or {}).get(key):
                out[key] = PREVIOUS["daily"][key]
    data["daily"] = out
    last = max((v["c"][-1][0] for v in out.values()), default=None)
    note("yahoo.daily", "Clôtures quotidiennes : or, Nasdaq, S&P, dollar, taux, devises, pétrole (Yahoo Finance, non officiel) %d/%d" % (len(DAILY) - len(bad), len(DAILY)),
         "daily", len(bad) < len(DAILY), last, err=("échec : " + ", ".join(bad)) if bad else None, url="https://finance.yahoo.com/")



# =====================================================================
# GÉOPOLITIQUE (31 oct. 2026) : équivalent gratuit d'un moniteur de risque pays.
# Sources vérifiées depuis GitHub le 31 oct. 2026 :
#  - GDELT 2.0 : événements codés toutes les 15 min (https://data.gdeltproject.org/gdeltv2/) ;
#  - indice de risque géopolitique de Caldara et Iacoviello (quotidien + 44 pays, mensuel) ;
#  - avis de voyage officiels des États-Unis (cadataapi.state.gov) ;
#  - séismes USGS ; titres Google Actualités.
# Les scores sont des calculs maison étiquetés comme tels : aucune note d'agence n'est simulée.
# =====================================================================
OUT_GEO = os.environ.get("MF_OUT_GEO", os.path.join(ROOT, "data", "geo-history.json"))
FIPS3 = dict((p[:2], p[2:]) for p in "AAABW ACATG AEARE AFAFG AGDZA AJAZE ALALB AMARM ANAND AOAGO AQASM ARARG ASAUS AUAUT AVAIA AYATA BABHR BBBRB BCBWA BDBMU BEBEL BFBHS BGBGD BHBLZ BKBIH BLBOL BMMMR BNBEN BOBLR BPSLB BRBRA BTBTN BUBGR BVBVT BXBRN BYBDI CACAN CBKHM CDTCD CELKA CFCOG CGCOD CHCHN CICHL CJCYM CKCCK CMCMR CNCOM COCOL CQMNP CSCRI CTCAF CUCUB CVCPV CWCOK CYCYP DADNK DJDJI DODMA DRDOM ECECU EGEGY EIIRL EKGNQ ENEST ERERI ESSLV ETETH EZCZE FGGUF FIFIN FJFJI FKFLK FMFSM FOFRO FPPYF FRFRA FSATF GAGMB GBGAB GGGEO GHGHA GIGIB GJGRD GKGGY GLGRL GMDEU GPGLP GQGUM GRGRC GTGTM GVGIN GYGUY GZWEPSE HAHTI HKHKG HMHMD HOHND HRHRV HUHUN ICISL IDIDN IMIMN ININD IOIOT IRIRN ISISR ITITA IVCIV IZIRQ JAJPN JEJEY JMJAM JOJOR KEKEN KGKGZ KNPRK KRKIR KSKOR KTCXR KUKWT KVXKX KZKAZ LALAO LELBN LGLVA LHLTU LILBR LOSVK LSLIE LTLSO LULUX LYLBY MAMDG MBMTQ MCMAC MDMDA MFMYT MGMNG MHMSR MIMWI MJMNE MKMKD MLMLI MNMCO MOMAR MPMUS MRMRT MTMLT MUOMN MVMDV MXMEX MYMYS MZMOZ NCNCL NENIU NFNFK NGNER NHVUT NINGA NLNLD NNSXM NONOR NPNPL NRNRU NSSUR NUNIC NZNZL ODSSD PAPRY PCPCN PEPER PKPAK PLPOL PMPAN POPRT PPPNG PSPLW PUGNB QAQAT REREU RIKVSRB RMMHL RNMAF ROROU RPPHL RQPRI RSRUS RWRWA SASAU SBSPM SCKNA SESYC SFZAF SGSEN SHSHN SISVN SLSLE SMSMR SNSGP SOSOM SPESP STLCA SUSDN SVJNSJM SWSWE SXSGS SYSYR SZCHE TBBLM TDTTO THTHA TITJK TKTCA TLTKL TNTON TOTGO TPSTP TSTUN TTTLS TUTUR TVTUV TWTWN TXTKM TZTZA UCCUW UGUGA UKGBR UPUKR USUSA UVBFA UYURY UZUZB VCVCT VEVEN VIVGB VMVNM VQVIR VTVAT WANAM WFWLF WIESH WSWSM WZSWZ YMYEM ZAZMB ZIZWE aUMI  ALA".split())
FIPS3.update({"WE": "PSE", "GZ": "PSE"})
ISO23 = dict((p[:2], p[2:]) for p in "ADAND AEARE AFAFG AGATG AIAIA ALALB AMARM AOAGO AQATA ARARG ASASM ATAUT AUAUS AWABW AXALA AZAZE BABIH BBBRB BDBGD BEBEL BFBFA BGBGR BHBHR BIBDI BJBEN BLBLM BMBMU BNBRN BOBOL BQBES BRBRA BSBHS BTBTN BVBVT BWBWA BYBLR BZBLZ CACAN CCCCK CDCOD CFCAF CGCOG CHCHE CICIV CKCOK CLCHL CMCMR CNCHN COCOL CRCRI CUCUB CVCPV CWCUW CXCXR CYCYP CZCZE DEDEU DJDJI DKDNK DMDMA DODOM DZDZA ECECU EEEST EGEGY EHESH ERERI ESESP ETETH FIFIN FJFJI FKFLK FMFSM FOFRO FRFRA GAGAB GBGBR GDGRD GEGEO GFGUF GGGGY GHGHA GIGIB GLGRL GMGMB GNGIN GPGLP GQGNQ GRGRC GSSGS GTGTM GUGUM GWGNB GYGUY HKHKG HMHMD HNHND HRHRV HTHTI HUHUN IDIDN IEIRL ILISR IMIMN ININD IOIOT IQIRQ IRIRN ISISL ITITA JEJEY JMJAM JOJOR JPJPN KEKEN KGKGZ KHKHM KIKIR KMCOM KNKNA KPPRK KRKOR KWKWT KYCYM KZKAZ LALAO LBLBN LCLCA LILIE LKLKA LRLBR LSLSO LTLTU LULUX LVLVA LYLBY MAMAR MCMCO MDMDA MEMNE MFMAF MGMDG MHMHL MKMKD MLMLI MMMMR MNMNG MOMAC MPMNP MQMTQ MRMRT MSMSR MTMLT MUMUS MVMDV MWMWI MXMEX MYMYS MZMOZ NANAM NCNCL NENER NFNFK NGNGA NINIC NLNLD NONOR NPNPL NRNRU NUNIU NZNZL OMOMN PAPAN PEPER PFPYF PGPNG PHPHL PKPAK PLPOL PMSPM PNPCN PRPRI PSPSE PTPRT PWPLW PYPRY QAQAT REREU ROROU RSSRB RURUS RWRWA SASAU SBSLB SCSYC SDSDN SESWE SGSGP SHSHN SISVN SJSJM SKSVK SLSLE SMSMR SNSEN SOSOM SRSUR SSSSD STSTP SVSLV SXSXM SYSYR SZSWZ TCTCA TDTCD TFATF TGTGO THTHA TJTJK TKTKL TLTLS TMTKM TNTUN TOTON TRTUR TTTTO TVTUV TWTWN TZTZA UAUKR UGUGA UMUMI USUSA UYURY UZUZB VAVAT VCVCT VEVEN VGVGB VIVIR VNVNM VUVUT WFWLF WSWSM XKXKX YEYEM YTMYT ZAZAF ZMZMB ZWZWE".split())
CAMEO_FR = {"14": "manifestations", "15": "démonstration de force", "16": "rupture de relations, sanctions", "17": "coercition",
            "18": "attaque", "19": "combats", "20": "violence de masse"}
# Pays dont une escalade touche un canal direct de l'or (énergie, détroits, grandes puissances)
GEO_CANAL = {"IRN": "énergie, Ormuz", "ISR": "Moyen-Orient", "PSE": "Moyen-Orient", "LBN": "Moyen-Orient", "SYR": "Moyen-Orient",
             "YEM": "mer Rouge, Bab el-Mandeb", "SAU": "énergie", "IRQ": "énergie", "ARE": "énergie, Ormuz", "QAT": "énergie, gaz",
             "KWT": "énergie", "OMN": "Ormuz", "LBY": "énergie", "VEN": "énergie", "NGA": "énergie", "RUS": "grande puissance, énergie",
             "UKR": "guerre en Europe", "CHN": "grande puissance", "TWN": "Taïwan, semi-conducteurs", "PRK": "nucléaire",
             "KOR": "péninsule coréenne", "IND": "puissance nucléaire", "PAK": "puissance nucléaire", "EGY": "canal de Suez",
             "USA": "grande puissance", "TUR": "Bosphore", "PAN": "canal de Panama", "SDN": "mer Rouge", "ERI": "mer Rouge", "DJI": "Bab el-Mandeb"}
GEO_TYPES = {"MIL", "REB", "INS", "SEP", "UAF", "SPY"}
GEO_WORDS = ("guerre", "frappe", "missile", "sanction", "cessez", "attaque", "blocus", "ormuz", "taïwan", "taiwan", "armée", "militaire",
             "nucléaire", "drone", "conflit", "otan", "iran", "israël", "israel", "russie", "ukraine", "chine", "gaza", "liban", "houthi",
             "mer rouge", "corée", "pétrole", "riposte", "offensive", "bombard", "troupes", "géopolit", "tension", "terror", "coup d'état", "venezuela")
GEO_NOT = ("basket", "football", "nba", "ligue 1", "match", "contre-attaque", "tennis", "rugby", "mercato", "cinéma", "série")
ADV_FR = {"terrorism": "terrorisme", "unrest": "troubles civils", "civil unrest": "troubles civils", "crime": "criminalité",
          "kidnapping": "enlèvements", "armed conflict": "conflit armé", "wrongful detention": "détentions arbitraires",
          "health": "santé", "natural disasters": "catastrophes naturelles", "hostage taking": "prises d'otages",
          "landmines": "mines", "civil war": "guerre civile", "military conflict": "conflit militaire"}


GN_CACHE = {}


def gnews_resolve(link, budget_end):
    """Adresse réelle de l'article derrière un lien Google Actualités (8 nov. 2026), pour que le site puisse
    afficher l'article en mode lecture. Méthode publique de la page Google (jeton data-n-a-sg / data-n-a-ts)."""
    m = re.search(r"/articles/([^?]+)", link or "")
    if not m:
        return None
    gid = m.group(1)
    if gid in GN_CACHE:
        return GN_CACHE[gid]
    if time.time() > budget_end:
        return None
    try:
        page = http("gn_%s.html" % gid[:40], "https://news.google.com/articles/%s?hl=en-US&gl=US&ceid=US:en" % gid, tries=1, timeout=12)
        sg = re.search(r'data-n-a-sg="([^"]+)"', page)
        ts = re.search(r'data-n-a-ts="([^"]+)"', page)
        if not (sg and ts):
            raise ValueError("jetons absents")
        inner = '["garturlreq",[["X","X",["X","X"],null,null,1,1,"US:en",null,1,null,null,null,null,null,0,1],"X","X",1,[1,1,1],1,1,null,0,0,null,0],"%s",%s,"%s"]' % (gid, ts.group(1), sg.group(1))
        body = ("f.req=" + urllib.parse.quote(json.dumps([[["Fbv4je", inner]]]))).encode()
        req = urllib.request.Request("https://news.google.com/_/DotsSplashUi/data/batchexecute", data=body,
                                     headers={"User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"})
        with urllib.request.urlopen(req, timeout=12) as r:
            txt = r.read().decode("utf-8", "replace")
        arr = json.loads(txt.split("\n\n", 1)[1])
        url = json.loads(arr[0][2])[1]
        if not str(url).startswith("http"):
            raise ValueError("adresse invalide")
        GN_CACHE[gid] = url
        return url
    except Exception as e:
        DIAG["gn_resolve"] = fr_err(e)[:120]
        GN_CACHE[gid] = None
        return None


def http_bytes(url, timeout=40, ua=None):
    req = urllib.request.Request(url, headers={"User-Agent": ua or UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def gdelt_file(stamp):
    """Lit un fichier d'événements GDELT de 15 min ; renvoie les lignes utiles."""
    import zipfile
    z = http_bytes("https://data.gdeltproject.org/gdeltv2/%s.export.CSV.zip" % stamp, timeout=40)
    zf = zipfile.ZipFile(io.BytesIO(z))
    txt = zf.read(zf.namelist()[0]).decode("utf-8", "replace")
    rows = []
    for line in txt.split("\n"):
        f = line.split("\t")
        if len(f) < 61:
            continue
        rows.append(f)
    return rows


def geo_hist_load():
    try:
        with open(OUT_GEO, encoding="utf-8") as f:
            h = json.load(f)
        if isinstance(h, dict) and "days" in h and h.get("v") == 3:
            return h
    except Exception:
        pass
    return {"done": [], "days": {}, "hot": []}


def do_geo(data):
    g = {"src": "GDELT 2.0 (événements codés dans la presse mondiale), calcul maison"}
    # ---------- 1. GDELT : nouveaux fichiers de 15 min depuis le dernier passage ----------
    try:
        last = http_bytes("https://data.gdeltproject.org/gdeltv2/lastupdate.txt", timeout=30).decode()
        m = re.search(r"/(\d{14})\.export\.CSV\.zip", last)
        if not m:
            raise ValueError("fichier « lastupdate » illisible")
        newest = datetime.strptime(m.group(1), "%Y%m%d%H%M%S").replace(tzinfo=timezone.utc)
        h = geo_hist_load()
        done = set(h.get("done") or [])
        bf = set(h.get("bf") or [])
        # 24 h de fichiers au maximum ; 16 par passage en temps normal, 96 si l'historique est vide
        want_n = 96 if len(done) < 40 else 16
        stamps = [(newest - timedelta(minutes=15 * k)).strftime("%Y%m%d%H%M%S") for k in range(96)]
        todo = [s for s in stamps if s not in done][:want_n]
        # Base de comparaison : 30 jours passés échantillonnés (12 fichiers par jour, un toutes les 2 h),
        # remplis 3 jours par passage pour ne pas alourdir le robot.
        old_days = h.get("days") or {}
        miss = []
        for k in range(2, 32):
            dd = (newest - timedelta(days=k)).strftime("%Y-%m-%d")
            if (old_days.get(dd) or {}).get("n", 0) < 8:
                miss.append(dd)
        for dd in miss[:30]:  # tout l'historique manquant d'un coup (~360 petits fichiers)
            for hh in range(0, 24, 2):
                st = dd.replace("-", "") + "%02d0000" % hh
                if st not in bf and st not in done:
                    todo.append(st)

        def one(st):
            try:
                return st, gdelt_file(st)
            except Exception as e:  # un fichier manquant n'arrête pas les autres
                return st, e
        got = []
        with ThreadPoolExecutor(12) as ex:
            for st, rows in ex.map(one, todo):
                if isinstance(rows, Exception):
                    continue
                got.append((st, rows))
        if not got and not done:
            raise ValueError("aucun fichier d'événements lu")
        days = h.get("days") or {}
        hot = [x for x in (h.get("hot") or []) if x.get("t", "") >= (newest - timedelta(hours=24)).strftime("%Y%m%d%H%M%S")]
        for st, rows in got:
            day = st[:4] + "-" + st[4:6] + "-" + st[6:8]
            D = days.setdefault(day, {"n": 0, "c": {}})
            D["n"] += 1
            for f in rows:
                cc = FIPS3.get(f[53])
                if not cc:
                    continue
                root = f[28][:2]
                try:
                    ment = int(f[31] or 0)
                except ValueError:
                    ment = 0
                c = D["c"].setdefault(cc, [0, 0, 0, 0, 0.0])  # événements, conflits géopolitiques, manifestations, mentions des conflits, somme du ton
                c[0] += 1
                try:
                    c[4] = round(c[4] + float(f[34] or 0), 2)
                except ValueError:
                    pass
                # Conflit « géopolitique » : armée, rebelles, insurgés ou deux pays différents.
                # Les faits divers (police contre criminel) sont écartés : ils gonflent les pays très couverts.
                types = {f[12], f[13], f[22], f[23]}
                a1, a2 = f[7], f[17]
                geo_ev = root in ("15", "16", "17", "18", "19", "20") and (types & GEO_TYPES or (a1 and a2 and a1 != a2))
                if geo_ev:
                    c[1] += 1
                    c[3] += ment
                if root == "14":
                    c[2] += 1
                if geo_ev and ment >= 4 and st >= (newest - timedelta(hours=24)).strftime("%Y%m%d%H%M%S"):
                    try:
                        lat, lon = round(float(f[56]), 2), round(float(f[57]), 2)
                    except ValueError:
                        continue
                    hot.append({"t": st, "iso": cc, "r": root, "m": ment, "lat": lat, "lon": lon, "loc": f[52][:60], "u": f[60].strip()[:300]})
            if st >= (newest - timedelta(hours=30)).strftime("%Y%m%d%H%M%S"):
                done.add(st)
            else:
                bf.add(st)
        keep = (newest - timedelta(days=45)).strftime("%Y-%m-%d")
        days = {k: v for k, v in days.items() if k >= keep}
        h = {"v": 3, "done": sorted(s for s in done if s >= (newest - timedelta(hours=30)).strftime("%Y%m%d%H%M%S")),
             "bf": sorted(s for s in bf if s[:8] >= keep.replace("-", "")), "days": days, "hot": hot[-1500:]}
        with LOCK:
            try:
                with open(OUT_GEO, "w", encoding="utf-8") as f:
                    json.dump(h, f, ensure_ascii=False, separators=(",", ":"))
            except Exception as e:
                DIAG["geo_ecriture"] = fr_err(e)
        # ---------- agrégats sur 24 h glissantes ----------
        cut = (newest - timedelta(hours=24)).strftime("%Y%m%d%H%M%S")
        last24 = [s for s in done if s >= cut]
        n24 = len(last24)
        if n24 < 8:
            raise ValueError("seulement %d fichiers de 15 min sur 24 h" % n24)
        # Taux par fichier : jour en cours + veille au prorata, pour comparer à l'historique
        today = newest.strftime("%Y-%m-%d")
        cur, curn = {}, 0
        for dkey in (today, (newest - timedelta(days=1)).strftime("%Y-%m-%d")):
            D = days.get(dkey)
            if not D:
                continue
            curn += D["n"]
            for cc, v in D["c"].items():
                a = cur.setdefault(cc, [0, 0, 0, 0, 0.0])
                for i in range(5):
                    a[i] += v[i] if i < len(v) else 0
        past = [days[k] for k in sorted(days) if k < (newest - timedelta(days=1)).strftime("%Y-%m-%d") and days[k]["n"] >= 8][-30:]
        world_conf = sum(v[1] for v in cur.values()) or 1
        # Niveau : conflits géopolitiques corrigés du volume de presse (un pays très couvert ne ressort pas d'office)
        inten = {cc: v[1] / max(1.0, v[0]) ** 0.5 for cc, v in cur.items() if v[1] >= 5}
        ranked = sorted(inten.items(), key=lambda kv: -kv[1])
        rk = {cc: i for i, (cc, x) in enumerate(ranked)}
        nct = max(1, len(ranked))
        C = {}
        for cc, v in cur.items():
            rate = v[1] / max(1, curn)
            hist = [p["c"].get(cc, [0, 0, 0, 0])[1] / p["n"] for p in past]
            z = None
            if len(hist) >= 5 and v[1] >= 10:
                mu = sum(hist) / len(hist)
                sd = (sum((x - mu) ** 2 for x in hist) / len(hist)) ** 0.5
                z = round((rate - mu) / max(sd, 0.25 * mu, 0.02), 2)
            lvl = round(100 * (1 - rk[cc] / nct)) if cc in rk else 0
            tone = round(v[4] / v[0], 2) if v[0] else None
            th = [p["c"][cc][4] / p["c"][cc][0] for p in past if cc in p["c"] and len(p["c"][cc]) > 4 and p["c"][cc][0]]
            C[cc] = [lvl, z, v[0], v[1], v[2], round(v[1] / world_conf * 100, 2), tone, round(sum(th) / len(th), 2) if len(th) >= 5 else None]
        # Points chauds : regroupement par cellule de 1 degré, on garde la plus citée
        cells = {}
        for x in hot:
            if x["t"] < cut:
                continue
            k = (round(x["lat"]), round(x["lon"]))
            c = cells.get(k)
            if c is None or x["m"] > c["m"]:
                nb = (c["nb"] if c else 0) + 1
                cells[k] = dict(x, nb=nb)
            else:
                c["nb"] += 1
        hotl = sorted(cells.values(), key=lambda x: -(x["m"] + 3 * x["nb"]))[:40]
        dk = [k for k in sorted(days) if days[k]["n"] >= 8][-31:]
        tot = {}
        for k in dk:
            for cc, v in days[k]["c"].items():
                tot[cc] = tot.get(cc, 0) + v[1]
        keep_c = [cc for cc, x in sorted(tot.items(), key=lambda kv: -kv[1])[:90]]
        g["tsd"] = dk
        g["ts"] = {cc: [round(days[k]["c"].get(cc, [0, 0])[1] / days[k]["n"] * 96, 1) for k in dk] for cc in keep_c}
        g["world"] = [[k, round(sum(v[1] for v in days[k]["c"].values()) / days[k]["n"] * 96)] for k in dk]
        g.update({"asof": newest.strftime("%Y-%m-%dT%H:%MZ"), "n24": n24, "days": len(past), "c": C,
                  "esc": [cc for cc, v in sorted(C.items(), key=lambda kv: -(kv[1][1] or -99)) if v[1] is not None and v[1] >= 1.5][:15]})
        DIAG["geo"] = {"fichiers_lus": len(got), "fichiers_24h": n24, "jours_historique": len(past), "pays": len(C)}
        note("geo.gdelt", "Géopolitique : tension par pays et points chauds (GDELT, calcul maison)", "daily", True, newest.strftime("%Y-%m-%d"), url="https://www.gdeltproject.org/")
    except Exception as e:
        prev = (PREVIOUS.get("geo") or {})
        if prev.get("c") and prev.get("asof") and ageDaysPy(prev["asof"][:10]) <= 2:
            for k in ("asof", "n24", "days", "c", "esc"):
                g[k] = prev.get(k)
            note("geo.gdelt", "Géopolitique GDELT — dernières données valides conservées", "daily", True, prev["asof"][:10], url="https://www.gdeltproject.org/")
        else:
            note("geo.gdelt", "Géopolitique : tension par pays et points chauds (GDELT)", "daily", False, err=e, url="https://www.gdeltproject.org/")
    # ---------- 2. Indice de risque géopolitique (Caldara et Iacoviello, Réserve fédérale) ----------
    try:
        import xlrd  # installé par le workflow (pip install xlrd) : lecture des fichiers .xls
        b = http_bytes("https://www.matteoiacoviello.com/gpr_files/data_gpr_daily_recent.xls", timeout=60)
        sh = xlrd.open_workbook(file_contents=b).sheet_by_index(0)
        hd = [str(x) for x in sh.row_values(0)]
        ix = {k: hd.index(k) for k in ("DAY", "GPRD", "GPRD_ACT", "GPRD_THREAT", "GPRD_MA7", "GPRD_MA30") if k in hd}
        rows = []
        for r in range(1, sh.nrows):
            v = sh.row_values(r)
            d = str(v[ix["DAY"]]).split(".")[0]
            if len(d) != 8:
                continue
            try:
                rows.append([d[:4] + "-" + d[4:6] + "-" + d[6:], round(float(v[ix["GPRD"]]), 1), round(float(v[ix["GPRD_MA7"]]), 1),
                             round(float(v[ix["GPRD_MA30"]]), 1), round(float(v[ix["GPRD_ACT"]]), 1), round(float(v[ix["GPRD_THREAT"]]), 1)])
            except (ValueError, TypeError):
                continue
        if len(rows) < 400:
            raise ValueError("série quotidienne trop courte")
        ma7_3y = sorted(x[2] for x in rows[-1095:])
        pct = round(sum(1 for x in ma7_3y if x < rows[-1][2]) / len(ma7_3y) * 100)
        gp = {"asof": rows[-1][0], "d": rows[-400:], "pct3y": pct}
        try:  # indices par pays (mensuels)
            b2 = http_bytes("https://www.matteoiacoviello.com/gpr_files/data_gpr_export.xls", timeout=60)
            s2 = xlrd.open_workbook(file_contents=b2).sheet_by_index(0)
            h2 = [str(x) for x in s2.row_values(0)]
            last_r = s2.nrows - 1
            mserial = s2.row_values(last_r)[h2.index("month")]
            month = (datetime(1899, 12, 30) + timedelta(days=float(mserial))).strftime("%Y-%m")
            ct = {}
            for j, name in enumerate(h2):
                if not name.startswith("GPRC_"):
                    continue
                iso = name[5:]
                vals = []
                for r in range(max(1, last_r - 119), last_r + 1):
                    try:
                        vals.append(float(s2.row_values(r)[j]))
                    except (ValueError, TypeError):
                        pass
                if len(vals) < 24:
                    continue
                cur_v = vals[-1]
                p = round(sum(1 for x in vals if x < cur_v) / len(vals) * 100)
                ct[iso] = [round(cur_v, 2), p, round(vals[-2], 2)]
            gp["ctry"] = ct
            gp["month"] = month
        except Exception as e:
            DIAG["gpr_pays"] = fr_err(e)
        try:  # estimation maison pour les jours pas encore publiés : rythme mondial des conflits GDELT étalonné sur l'indice
            W = dict((k, v) for k, v in (g.get("world") or []))
            pairs = [(x[1], W[x[0]]) for x in rows[-60:] if x[0] in W and W[x[0]] > 0]
            if len(pairs) >= 5:
                ratios = sorted(a / b for a, b in pairs)
                k_ = ratios[len(ratios) // 2]
                est = [[d_, round(w_ * k_, 1)] for d_, w_ in sorted(W.items()) if rows[-1][0] < d_ < TODAY]  # journées terminées seulement
                gp["now"] = est
                gp["k"] = round(k_, 4)
                gp["pairs"] = len(pairs)
        except Exception as e:
            DIAG["gpr_estimation"] = fr_err(e)
        g["gpr"] = gp
        note("geo.gpr", "Indice de risque géopolitique (Caldara et Iacoviello)", "daily", True, rows[-1][0], url="https://www.matteoiacoviello.com/gpr.htm")
    except Exception as e:
        prev = (PREVIOUS.get("geo") or {}).get("gpr")
        if prev and ageDaysPy(prev.get("asof", "2000-01-01")) <= 21:
            g["gpr"] = prev
            note("geo.gpr", "Indice de risque géopolitique — dernières données valides conservées", "daily", True, prev["asof"], url="https://www.matteoiacoviello.com/gpr.htm")
        else:
            note("geo.gpr", "Indice de risque géopolitique (Caldara et Iacoviello)", "daily", False, err=e, url="https://www.matteoiacoviello.com/gpr.htm")
    # (30 nov. 2026) avis de voyage et séismes retirés à la demande de l'utilisateur : sans intérêt pour le trading
    # ---------- 5. Titres géopolitiques du jour ----------
    try:
        qq = urllib.parse.quote('(guerre OR frappe OR missile OR sanctions OR "cessez-le-feu" OR attaque OR blocus OR Ormuz OR Taïwan) when:1d')
        items = parse_feed(http("geo_news.xml", "https://news.google.com/rss/search?q=%s&hl=fr&gl=FR&ceid=FR:fr" % qq, timeout=25))
        seen, out = set(), []
        for it in items:
            key = it["t"][:60].lower()
            low = it["t"].lower()
            if key in seen or not any(w in low for w in GEO_WORDS) or any(w in low for w in GEO_NOT):
                continue
            seen.add(key)
            out.append(it)
        if not out:
            raise ValueError("aucun titre")
        g["news"] = out[:15]
        note("geo.news", "Titres géopolitiques du jour (Google Actualités)", "daily", True, TODAY, url="https://news.google.com/")
    except Exception as e:
        note("geo.news", "Titres géopolitiques (Google Actualités)", "daily", False, err=e, url="https://news.google.com/")
    geo_extra(g)
    data["geo"] = g


GEO_YH = [("BZ=F", "Pétrole Brent", "energie"), ("CL=F", "Pétrole WTI", "energie"), ("TTF=F", "Gaz européen (TTF)", "energie"),
          ("GC=F", "Or (COMEX)", "reaction"), ("DX-Y.NYB", "Dollar (DXY)", "reaction"), ("^TNX", "Taux US 10 ans", "reaction"),
          ("ITA", "Défense US (fonds ITA)", "defense"), ("LMT", "Lockheed Martin", "defense"), ("RHM.DE", "Rheinmetall", "defense"),
          ("BA.L", "BAE Systems", "defense"), ("^GSPC", "S&P 500 (référence)", "defense")]
# Calendrier géopolitique : dates officielles vérifiées le 31 oct. 2026 (sources en lien) ; les dates passées disparaissent seules.
GEO_CAL = [("2026-11-01", "2026-11-01", "Réunion des 7 pays de l'OPEP+ (production de pétrole)", "énergie", "https://opec.org/pr-detail/1891616-4-october-2026.html"),
           ("2026-11-03", "2026-11-03", "Élections de mi-mandat aux États-Unis", "dollar, politique budgétaire", "https://en.wikipedia.org/wiki/2026_United_States_elections"),
           ("2026-11-09", "2026-11-20", "COP31 à Antalya (climat, énergie)", "énergie", "https://en.wikipedia.org/wiki/2026_United_Nations_Climate_Change_Conference"),
           ("2026-11-12", "2026-11-12", "Sommet de la Communauté politique européenne (Irlande)", "Europe, Ukraine", "https://www.eunews.it/wp-content/uploads/2026/10/leaders-agenda_2026.pdf"),
           ("2026-11-18", "2026-11-19", "Sommet de l'APEC à Shenzhen (Chine, États-Unis)", "commerce, Chine", "https://www.lg.gov.cn/english/news/latestnews/content/post_12588327.html"),
           ("2026-11-26", "2026-11-27", "Conseil européen extraordinaire (à confirmer)", "euro", "https://www.eunews.it/wp-content/uploads/2026/10/leaders-agenda_2026.pdf"),
           ("2026-12-14", "2026-12-15", "Sommet du G20 à Miami", "commerce, dollar", "https://en.wikipedia.org/wiki/2026_G20_Miami_summit"),
           ("2026-12-17", "2026-12-18", "Conseil européen (budget, élargissement)", "euro", "https://www.eunews.it/wp-content/uploads/2026/10/leaders-agenda_2026.pdf")]


def geo_extra(g):
    # 1. Énergie, réaction du marché et défense (Yahoo, cours de clôture quotidiens)
    mk, errs = {}, []
    for sym, lab, grp in GEO_YH:
        try:
            j = None
            # TTF=F ne répondait plus le 8 nov. 2026 : symboles de secours essayés dans l'ordre (le premier qui répond est noté dans diag)
            for cand in ((sym, "TFM=F", "TTE=F") if sym == "TTF=F" else (sym,)):
                for host in ("query1", "query2"):
                    try:
                        jj = json.loads(http("geo_yh_%s.json" % re.sub(r"\W", "", cand), "https://%s.finance.yahoo.com/v8/finance/chart/%s?interval=1d&range=6mo" % (host, urllib.parse.quote(cand)), tries=1, timeout=20))
                        if (jj.get("chart") or {}).get("result"):
                            j = jj
                            if cand != sym:
                                DIAG["geo_ttf_symbole"] = cand
                            break
                        errs.append("%s vide" % cand)
                    except Exception as e:
                        errs.append("%s %s" % (cand, fr_err(e)[:40]))
                        time.sleep(1)
                if j:
                    break
            if not j:
                raise ValueError("aucune réponse")
            r = j["chart"]["result"][0]
            cl = [(datetime.fromtimestamp(t, timezone.utc).strftime("%Y-%m-%d"), c) for t, c in zip(r["timestamp"], r["indicators"]["quote"][0]["close"]) if c is not None]
            if len(cl) < 10:
                raise ValueError("historique trop court (%d)" % len(cl))
            last = cl[-1][1]
            ch = lambda n: round((last / cl[-1 - n][1] - 1) * 100, 2) if len(cl) > n and cl[-1 - n][1] else None
            if sym == "^TNX":  # rendement : variation en points de base
                ch = lambda n: round((last - cl[-1 - n][1]) * 100) if len(cl) > n else None
            mk[sym] = {"n": lab, "g": grp, "c": round(last, 3), "d": cl[-1][0], "c1": ch(1), "c5": ch(5), "c20": ch(20), "sp": [round(x[1], 2) for x in cl[-90:]]}
        except Exception as e:
            errs.append("%s %s" % (sym, fr_err(e)[:60]))
        time.sleep(0.6)
    if mk:
        g["mkt"] = mk
        newest = max(v["d"] for v in mk.values())
        if len(mk) < len(GEO_YH):
            DIAG["geo_mkt_erreurs"] = errs[:8]
        note("geo.mkt", "Géopolitique : pétrole, gaz, défense, or, dollar, taux (Yahoo, %d/%d cours)" % (len(mk), len(GEO_YH)), "daily", len(mk) >= 6, newest, err=None if len(mk) >= 6 else "; ".join(errs[:3]), url="https://finance.yahoo.com/")
        # Code de réaction (étape 4 de la feuille) : or, dollar, taux US ensemble
        def code(n):
            gc, dx, tn = (mk.get("GC=F") or {}).get("c%d" % n), (mk.get("DX-Y.NYB") or {}).get("c%d" % n), (mk.get("^TNX") or {}).get("c%d" % n)
            if None in (gc, dx, tn):
                return None
            th = 1 if n == 1 else 2.2  # seuils : ±0,3 % (or), ±0,15 % (dollar), ±2 pb (taux) sur 1 jour ; plus larges sur 5 jours
            sg = 1 if gc > 0.3 * th else -1 if gc < -0.3 * th else 0
            sd = 1 if dx > 0.15 * th else -1 if dx < -0.15 * th else 0
            st_ = 1 if tn > 2 * th else -1 if tn < -2 * th else 0
            cmap = {(1, 1, -1): ("R1", "refuge classique"), (1, -1, 1): ("R2", "défiance envers les actifs américains ou stagflation"),
                    (-1, 1, 1): ("R3", "liquidation ou Fed ferme : le cadre des taux réels reprend la main"), (1, 1, 1): ("R4", "refuge avec choc d'inflation : lien avec les taux réels cassé")}
            cd = cmap.get((sg, sd, st_))
            return {"or": gc, "dollar": dx, "taux": tn, "code": cd[0] if cd else None, "lecture": cd[1] if cd else "pas de code : mouvement mixte ou faible", "s": [sg, sd, st_]}
        g["react"] = {"d1": code(1), "d5": code(5), "asof": newest}
    else:
        note("geo.mkt", "Géopolitique : pétrole, gaz, défense (Yahoo)", "daily", False, err="; ".join(errs[:3]), url="https://finance.yahoo.com/")
    # 2. Marchés de prédiction géopolitiques (Polymarket)
    try:
        pm = []
        for tag in ("geopolitics", "world"):
            url = "https://gamma-api.polymarket.com/events?" + urllib.parse.urlencode({"closed": "false", "limit": "60", "tag_slug": tag, "order": "volume", "ascending": "false"})
            evs = json.loads(poly_get("poly_geo_%s.json" % tag, url))
            for ev in evs if isinstance(evs, list) else []:
                for m in ev.get("markets") or []:
                    try:
                        outs, prices = json.loads(m.get("outcomes") or "[]"), json.loads(m.get("outcomePrices") or "[]")
                    except ValueError:
                        continue
                    if m.get("closed") or "Yes" not in outs or len(prices) != len(outs):
                        continue
                    py, vol = num(prices[outs.index("Yes")]), num(m.get("volume")) or 0
                    if py is None or vol < 50000:
                        continue
                    pm.append({"ev": (ev.get("title") or "")[:120], "q": (m.get("groupItemTitle") or m.get("question") or "")[:140], "p": round(py, 3),
                               "vol": round(vol), "end": (m.get("endDate") or "")[:10], "slug": ev.get("slug"), "id": m.get("id")})
            if len(pm) >= 15:
                break
        seen, out = set(), []
        for x in sorted(pm, key=lambda x: -x["vol"]):
            if x["id"] in seen:
                continue
            seen.add(x["id"])
            out.append(x)
        if not out:
            raise ValueError("aucun marché géopolitique ouvert")
        prev = {x.get("id"): x.get("p") for x in ((PREVIOUS.get("geo") or {}).get("pm") or [])}
        for x in out:
            if prev.get(x["id"]) is not None:
                x["dp"] = round(x["p"] - prev[x["id"]], 3)
        g["pm"] = out[:40]
        note("geo.pm", "Marchés de prédiction géopolitiques (Polymarket)", "daily", True, TODAY, url="https://polymarket.com/")
    except Exception as e:
        note("geo.pm", "Marchés de prédiction géopolitiques (Polymarket)", "daily", False, err=e, url="https://polymarket.com/")
    # 3. Sanctions : actions récentes du Trésor américain (OFAC), sinon titres de presse
    try:
        # 28 déc. 2026 : la page ne contient plus la liste (chargée après coup) ; flux RSS officiel du même site
        items = []
        for x in ET.fromstring(http("ofac_rss.xml", "https://ofac.treasury.gov/recent-actions/index.xml", timeout=30).encode("utf-8")).iter("item"):
            t, l = strip_html(x.findtext("title")), (x.findtext("link") or "").strip()
            m = re.search(r"/recent-actions/(\d{8})", l)
            d = m.group(1) if m else email.utils.parsedate_to_datetime(x.findtext("pubDate")).strftime("%Y%m%d")
            if t and len(t) > 8 and l:
                items.append({"t": t[:200], "l": l, "d": d[:4] + "-" + d[4:6] + "-" + d[6:]})
        items.sort(key=lambda x: x["d"], reverse=True)
        if not items:
            raise ValueError("page lue mais aucune action trouvée")
        g["sanc"] = {"src": "OFAC (Trésor américain)", "it": items[:12]}
        note("geo.sanc", "Sanctions : actions récentes du Trésor américain (OFAC)", "daily", True, items[0]["d"], url="https://ofac.treasury.gov/recent-actions")
    except Exception as e:
        DIAG["ofac"] = fr_err(e)
        try:
            qq = urllib.parse.quote('(sanctions OR "gel des avoirs" OR embargo) when:3d')
            it = [x for x in parse_feed(http("geo_sanc.xml", "https://news.google.com/rss/search?q=%s&hl=fr&gl=FR&ceid=FR:fr" % qq, timeout=25)) if "sanction" in x["t"].lower() or "embargo" in x["t"].lower() or "avoirs" in x["t"].lower()]
            if not it:
                raise ValueError("aucun titre")
            g["sanc"] = {"src": "titres de presse (Google Actualités) ; page OFAC indisponible", "it": it[:12]}
            note("geo.sanc", "Sanctions : titres de presse (OFAC indisponible : %s)" % fr_err(e)[:40], "daily", True, TODAY, url="https://news.google.com/")
        except Exception as e2:
            note("geo.sanc", "Sanctions (OFAC, presse)", "daily", False, err=e2, url="https://ofac.treasury.gov/recent-actions")
    # 4. Calendrier géopolitique : liste vérifiée + dates trouvées seules par le robot (Wikidata, presse)
    cal = [list(x) + ["vérifié"] for x in GEO_CAL if x[1] >= TODAY]
    auto = geo_cal_auto()
    for a in auto:
        if a[1] >= TODAY and not any(c[0] == a[0] and c[2][:12].lower() == a[2][:12].lower() for c in cal):
            cal.append(a)
    cal.sort(key=lambda x: x[0])
    g["cal"] = cal[:30]
    g["cal_auto"] = {"asof": TODAY, "n": len(auto)}
    g["cal_auto_items"] = auto


def ordinal_en(n):
    return "%d%s" % (n, "th" if 10 <= n % 100 <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th"))


GEO_CAL_CANAL = [("election", "politique, devise"), ("élection", "politique, devise"), ("g20", "commerce, dollar"), ("g7", "commerce, dollar"),
                 ("nato", "défense, Europe"), ("otan", "défense, Europe"), ("climate", "énergie"), ("climat", "énergie"), ("cop", "énergie"),
                 ("brics", "dédollarisation, or"), ("apec", "commerce, Chine"), ("congress", "Chine"), ("congrès", "Chine"), ("opec", "énergie"), ("opep", "énergie")]


def geo_cal_auto():
    """Dates futures trouvées seules : Wikidata (une fois par jour) et presse (réunions de l'OPEP+)."""
    prev = (PREVIOUS.get("geo") or {}).get("cal_auto_items")
    prev_d = ((PREVIOUS.get("geo") or {}).get("cal_auto") or {}).get("asof")
    if prev is not None and prev_d == TODAY:
        return prev
    out, n_ok = [], 0
    hd = {"User-Agent": "macro-forex-robot/1.0 (https://github.com/philippembulu1-dot/macro-forex)"}
    y0 = NOW.year
    terms = []
    for Y in (y0, y0 + 1):
        terms += ["%d G20 summit" % Y, "%s G7 summit" % ordinal_en(Y - 1974), "%d NATO summit" % Y, "%d United Nations Climate Change Conference" % Y,
                  "APEC %d" % Y, "%s BRICS summit" % ordinal_en(Y - 2008), "%d French presidential election" % Y, "%d German federal election" % Y,
                  "%d United Kingdom general election" % Y, "%d Japanese general election" % Y, "%d Brazilian general election" % Y,
                  "%d Taiwanese presidential election" % Y, "%d Israeli legislative election" % Y, "%d Indian general election" % Y,
                  "%d Russian presidential election" % Y, "%d United States elections" % Y]
    terms.append("%s National Congress of the Chinese Communist Party" % ordinal_en(21 + (y0 + 1 - 2027) // 5))
    for term in terms:
        try:
            j = json.loads(http("wd_s.json", "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbsearchentities", "search": term, "language": "en", "format": "json", "limit": 2}), headers=hd, tries=1, timeout=20))
            n_ok += 1
            for x in (j.get("search") or [])[:1]:
                e = json.loads(http("wd_e.json", "https://www.wikidata.org/wiki/Special:EntityData/%s.json" % x["id"], headers=hd, tries=1, timeout=20))["entities"][x["id"]]
                cl = e.get("claims") or {}

                def day(pid):
                    for c in cl.get(pid, []):
                        dv = ((c.get("mainsnak") or {}).get("datavalue") or {}).get("value") or {}
                        t = dv.get("time") or ""
                        if dv.get("precision", 0) >= 11 and re.match(r"\+\d{4}-\d\d-\d\d", t) and "-00" not in t[:11]:
                            return t[1:11]
                    return None
                d1 = day("P585") or day("P580")
                d2 = day("P582") or d1
                if not d1 or d1 < TODAY or d1 > (NOW + timedelta(days=450)).strftime("%Y-%m-%d"):
                    continue
                lab = ((e.get("labels") or {}).get("fr") or {}).get("value") or ((e.get("labels") or {}).get("en") or {}).get("value") or x.get("label") or term
                low = (lab + " " + term).lower()
                canal = next((c for k, c in GEO_CAL_CANAL if k in low), "géopolitique")
                out.append([d1, d2, lab[:110], canal, "https://www.wikidata.org/wiki/" + x["id"], "Wikidata (automatique)"])
            time.sleep(1.2)
        except Exception as e:
            DIAG.setdefault("cal_auto_err", []).append("%s : %s" % (term, fr_err(e)[:50]))
            time.sleep(3)
    # Réunions de l'OPEP+ annoncées dans la presse (« next meeting on November 30 »…)
    MOIS = {m: i + 1 for i, m in enumerate(["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"])}
    try:
        it = parse_feed(http("opec_news.xml", "https://news.google.com/rss/search?q=%s&hl=en-US&gl=US&ceid=US:en" % urllib.parse.quote('"OPEC+" meeting when:21d'), timeout=25))
        n_ok += 1
        for x in it:
            m = re.search(r"(?:meet|meeting|talks)\D{0,30}?\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})\b", x["t"].lower())
            if not m:
                continue
            mo, dd = MOIS[m.group(1)], int(m.group(2))
            yy = y0 if mo >= NOW.month else y0 + 1
            try:
                dt = date(yy, mo, dd).strftime("%Y-%m-%d")
            except ValueError:
                continue
            if dt >= TODAY and not any(o[0] == dt and "OPEP" in o[2] for o in out):
                out.append([dt, dt, "Réunion de l'OPEP+ (annoncée dans la presse)", "énergie", x["l"], "presse (automatique)"])
    except Exception as e:
        DIAG["cal_opec"] = fr_err(e)
    DIAG["cal_auto"] = {"requetes_ok": n_ok, "dates_trouvees": len(out)}
    note("geo.cal", "Calendrier géopolitique : dates trouvées automatiquement (Wikidata, presse)", "daily", n_ok > 0, TODAY if n_ok else None, err=None if n_ok else "aucune réponse", url="https://www.wikidata.org/")
    return out


def geo_note(data):
    """Note proposée du pilier « Risque et refuge » (stratégie, étape 4) : proposition automatique, à valider."""
    g = data.get("geo") or {}
    gp = g.get("gpr") or {}
    vix = (data.get("fred") or {}).get("VIXCLS") or {}
    why, val = [], 0
    vv, vh = vix.get("v"), [x[1] for x in (vix.get("hist") or []) if x[1] is not None]
    v5 = (vv - vh[-6]) if vv is not None and len(vh) >= 6 else None
    pct = gp.get("pct3y")
    d = gp.get("d") or []
    ma7, ma30 = (d[-1][2], d[-1][3]) if d else (None, None)
    esc = [c for c in (g.get("esc") or []) if c in GEO_CANAL and ((g.get("c") or {}).get(c) or [0, 0])[1] is not None and g["c"][c][1] >= 2]
    sh = (data.get("shipping") or {}).get("c") or {}
    drops = []
    for nm, lab in (("Strait of Hormuz", "Ormuz"), ("Bab el-Mandeb Strait", "Bab el-Mandeb"), ("Suez Canal", "Suez")):
        s = [x[1] for x in sh.get(nm, []) if isinstance(x[1], (int, float))]
        if len(s) >= 14:
            a, b = sum(s[-7:]) / 7, sum(s[-14:-7]) / 7
            if b and (a / b - 1) * 100 <= -15:
                drops.append(lab)
    if esc and (drops or (pct is not None and pct >= 90)) and vv is not None and vv >= 20:
        val = 2
    elif (pct is not None and pct >= 75) or (esc and v5 is not None and v5 > 0):
        val = 1
    elif pct is not None and pct <= 25 and vv is not None and vv < 15:
        val = -2
    elif ma7 and ma30 and ma7 <= ma30 * 0.9 and v5 is not None and v5 < 0:
        val = -1
    if pct is not None:
        why.append("indice GPR (moyenne 7 jours) au %de percentile sur 3 ans" % pct)
    if ma7 and ma30:
        why.append("moyenne 7 jours %s la moyenne 30 jours (%.0f contre %.0f)" % ("au-dessus de" if ma7 > ma30 else "sous", ma7, ma30))
    if esc:
        why.append("escalade dans un pays à canal direct pour l'or : " + ", ".join(esc[:4]))
    if drops:
        why.append("trafic en chute de 15 % ou plus : " + ", ".join(drops))
    if vv is not None:
        why.append("VIX %.1f%s" % (vv, "" if v5 is None else " (%+.1f sur 5 séances)" % v5))
    if not why:
        return
    g["note"] = {"v": val, "why": why, "asof": TODAY}
    # Alertes du jour (affichées dans « Ce matin » et le moniteur)
    al = []
    C = g.get("c") or {}
    for cc in (g.get("esc") or []):
        t = C.get(cc)
        if t and t[1] is not None and t[1] >= 2:
            al.append(["esc", cc, "Escalade inhabituelle : %s (%.1f écarts-types)%s" % (cc, t[1], " · canal pour l'or : " + GEO_CANAL[cc] if cc in GEO_CANAL else "")])
    for lab in drops:
        al.append(["ship", lab, "Trafic en chute de 15 % ou plus sur 7 jours : " + lab])
    pv = ((PREVIOUS.get("geo") or {}).get("note") or {}).get("v")
    if pv is not None and pv != val:
        al.append(["note", "", "La note proposée du pilier Risque passe de %+d à %+d" % (pv, val)])
    mk = g.get("mkt") or {}
    for sym in ("BZ=F", "TTF=F"):
        x = mk.get(sym)
        if x and x.get("c1") is not None and abs(x["c1"]) >= 4:
            al.append(["nrj", sym, "%s : %+.1f %% en une séance" % (x["n"], x["c1"])])
    for x in (g.get("pm") or []):
        if x.get("dp") is not None and abs(x["dp"]) >= 0.10:
            al.append(["pm", x.get("slug") or "", "Marché de prédiction : « %s » %+.0f points (%d %%)" % (x["q"] or x["ev"], x["dp"] * 100, round(x["p"] * 100))])
    for cc, a in (g.get("adv") or {}).items():
        if a[0] >= 4 and ageDaysPy(a[1]) <= 3:
            al.append(["adv", cc, "Avis de voyage américain au niveau 4 (ne pas voyager), mis à jour le " + a[1]])
    gpn = (gp.get("now") or [])
    if gpn and d:
        last_est = gpn[-1][1]
        allv = sorted(x[1] for x in d[-1095:])
        pe = round(sum(1 for x in allv if x < last_est) / len(allv) * 100) if allv else None
        if pe is not None and pe >= 90:
            al.append(["gpr", "", "Estimation du jour de l'indice GPR au %de percentile sur 3 ans" % pe])
    g["alerts"] = al[:12]
    data["geo"] = g


# ---------------------------------------------------------------- Zone euro : écarts de taux, fragmentation ; déficits publics ; MOVE
EZ_CC = [("FR", "France"), ("IT", "Italie"), ("ES", "Espagne"), ("PT", "Portugal"), ("GR", "Grèce"),
         ("BE", "Belgique"), ("NL", "Pays-Bas"), ("AT", "Autriche"), ("IE", "Irlande"), ("FI", "Finlande")]
EZ_HIST = ["DE", "FR", "IT", "ES", "PT", "GR", "BE"]  # historiques quotidiens sur 1 an (CNBC)
EZ_LONG = ["FR", "IT", "ES", "PT", "GR"]  # historiques mensuels BCE envoyés au site (depuis 2005)
CNBC_Q = "https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=%s&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json"
CNBC_H = "https://ts-api.cnbc.com/harmony/app/charts/1Y.json?symbol=%s10Y-%s"
ECB_API = "https://data-api.ecb.europa.eu/service/data/"
BBK_BUND = "https://api.statistiken.bundesbank.de/rest/data/BBSIS/D.I.ZST.ZI.EUR.S1311.B.A604.R10XX.R.A.A._Z._Z.A?lastNObservations=10&format=csv"
TPI_URL = "https://www.ecb.europa.eu/press/pr/date/2022/html/ecb.pr220721~973e6e7273.en.html"


def ecb_rows(fname, path, timeout=60):
    """Séries BCE (CSV, sans clé) : dictionnaire clé de série → [(période, valeur)] triés."""
    url = ECB_API + path + ("&" if "?" in path else "?") + "format=csvdata&detail=dataonly"
    out = {}
    txt_ = http(fname, url, timeout=timeout)
    rd = csv.DictReader(txt_.splitlines())
    for r in rd:
        v = num(r.get("OBS_VALUE"))
        if v is None:
            continue
        k = r.get("KEY")
        if not k:
            cols = rd.fieldnames or []
            k = ".".join(r.get(c, "") for c in cols[:cols.index("TIME_PERIOD")] if c != "FREQ") if "TIME_PERIOD" in cols else "?"
        out.setdefault(k, []).append((r["TIME_PERIOD"], v))
    for k in out:
        out[k].sort()
    if not out:
        raise ValueError("réponse vide (début reçu : %r)" % (txt_[:160],))
    return out


def month_end(ym):
    """« 2026-08 » → « 2026-08-31 » : une donnée mensuelle est datée à la fin de son mois."""
    y, m = int(ym[:4]), int(ym[5:7])
    return (date(y + (m == 12), m % 12 + 1, 1) - timedelta(days=1)).isoformat()


def pct_of(vals, v):
    """Rang centile (0-100) de v dans vals."""
    vals = [x for x in vals if x is not None]
    if not vals or v is None:
        return None
    below = sum(1 for x in vals if x < v)
    eq = sum(1 for x in vals if x == v)
    return int(round(100.0 * (below + 0.5 * eq) / len(vals)))


def qgrid(vals):
    s = sorted(x for x in vals if x is not None)
    if len(s) < 30:
        return None
    return [round(s[int(round(i * (len(s) - 1) / 100.0))], 5) for i in range(101)]


def qpct(grid, v):
    if not grid or v is None:
        return None
    import bisect
    lo, hi = bisect.bisect_left(grid, v), bisect.bisect_right(grid, v)
    return int(max(0, min(100, round((lo + hi) / 2.0 - 0.5))))


def do_euro(data):
    """Écarts de taux 10 ans contre le Bund (en direct différé + historique) puis état de fragmentation de la zone euro."""
    E = {"cc": []}
    # 1) cotations du moment (CNBC, source secondaire, différé de quelques minutes)
    Q = {}
    try:
        syms = "|".join("%s10Y-%s" % (c, c) for c in ["DE"] + [x[0] for x in EZ_CC])
        j = json.loads(http("cnbc_ezq.json", CNBC_Q % urllib.parse.quote(syms, safe=""), timeout=30))
        for q in j["FormattedQuoteResult"]["FormattedQuote"]:
            cc = (q.get("symbol") or "")[:2]
            v = num((q.get("last") or "").replace("%", ""))
            p = num((q.get("previous_day_closing") or "").replace("%", ""))
            if v is not None:
                Q[cc] = {"y": v, "prev": p, "t": (q.get("last_time") or "")[:19], "mkt": q.get("curmktstatus"), "mat": q.get("maturity_date"), "cpn": q.get("coupon")}
        if "DE" not in Q:
            raise ValueError("rendement du Bund absent")
        note("ez.quotes", "Rendements 10 ans zone euro, %d pays (CNBC, source secondaire, différé)" % len(Q), "daily", True, Q["DE"]["t"][:10], url="https://www.cnbc.com/bonds/")
    except Exception as e:
        note("ez.quotes", "Rendements 10 ans zone euro (CNBC, source secondaire, différé)", "daily", False, err=e, url="https://www.cnbc.com/bonds/")
    # 2) historique quotidien sur un an (même fournisseur, clôtures)
    H = {}
    for c in EZ_HIST:
        try:
            j = json.loads(http("cnbc_ezh_%s.json" % c, CNBC_H % (c, c), timeout=30))
            ser = {}
            for b in j["barData"]["priceBars"]:
                d, v = str(b.get("tradeTime", ""))[:8], num(b.get("close"))
                if len(d) == 8 and v is not None:
                    ser["%s-%s-%s" % (d[:4], d[4:6], d[6:])] = v
            if len(ser) > 30:
                H[c] = ser
        except Exception as e:
            DIAG["ez_h_" + c] = fr_err(e)[:80]
    if "DE" in H and len(H) >= 3:
        note("ez.hist", "Historique 1 an des rendements 10 ans (CNBC) : %d pays" % len(H), "daily", True, max(H["DE"]), url="https://www.cnbc.com/bonds/")
    else:
        note("ez.hist", "Historique 1 an des rendements 10 ans (CNBC)", "daily", False, err="historique indisponible", url="https://www.cnbc.com/bonds/")
    # 3) référence officielle : taux longs de convergence (BCE, moyenne mensuelle, depuis 2005)
    L = {}
    try:
        S = ecb_rows("ecb_irs.csv", "IRS/M.DE+%s.L.L40.CI.0000.EUR.N.Z?startPeriod=2005-01" % "+".join(c for c, _ in EZ_CC))
        by = {}
        for k, ser in S.items():
            parts = k.split(".")
            cc = parts[2] if parts[0] == "IRS" else parts[0]
            by[cc] = dict(ser)
        de = by.get("DE") or {}
        for c, _ in EZ_CC:
            s = by.get(c) or {}
            L[c] = [(m, round((s[m] - de[m]) * 100, 1)) for m in sorted(s) if m in de]
        note("ez.irs", "Taux longs officiels de convergence, 11 pays (BCE, mensuel)", "monthly", True, month_end(max(de)) if de else None, url="https://data.ecb.europa.eu/data/datasets/IRS")
    except Exception as e:
        note("ez.irs", "Taux longs officiels de convergence (BCE, mensuel)", "monthly", False, err=e, url="https://data.ecb.europa.eu/data/datasets/IRS")
    # 4) contrôle croisé du Bund : Bundesbank (courbe ajustée, officielle)
    try:
        rows = []
        for ln in http("bbk_bund.csv", BBK_BUND, timeout=30).splitlines():
            m = re.match(r'"?(\d{4}-\d{2}-\d{2})"?[;,]\s*"?(-?\d+[.,]\d+)', ln)
            if m:
                rows.append((m.group(1), num(m.group(2).replace(",", "."))))
        rows = [r for r in rows if r[1] is not None]
        if not rows:
            DIAG["bbk_head"] = "\n".join(http("bbk_bund.csv", BBK_BUND, timeout=30).splitlines()[-4:])[:300]
            raise ValueError("aucune valeur")
        E["bbk"] = {"d": rows[-1][0], "v": rows[-1][1]}
        note("ez.bbk", "Bund 10 ans officiel (Bundesbank, courbe ajustée)", "daily", True, rows[-1][0], url="https://www.bundesbank.de/en/statistics/money-and-capital-markets/interest-rates-and-yields")
    except Exception as e:
        note("ez.bbk", "Bund 10 ans officiel (Bundesbank)", "daily", False, err=e, url="https://www.bundesbank.de/en/statistics/money-and-capital-markets/interest-rates-and-yields")
    de = Q.get("DE")
    if de:
        E["de"] = {"y": de["y"], "prev": de["prev"], "t": de["t"], "mat": de.get("mat")}
        if E.get("bbk"):
            E["de"]["chk"] = round((de["y"] - E["bbk"]["v"]) * 100, 1)  # écart entre les deux sources, en pb
    elif H.get("DE"):
        d = max(H["DE"])
        E["de"] = {"y": H["DE"][d], "t": d, "stale": True}
    for c, name in EZ_CC:
        r = {"cc": c, "name": name}
        q = Q.get(c)
        if q and de:
            r["y"], r["bp"], r["t"], r["src"], r["mat"] = q["y"], round((q["y"] - de["y"]) * 100, 1), q["t"], "CNBC", q.get("mat")
            if q.get("prev") is not None and de.get("prev") is not None:
                r["d1"] = round(r["bp"] - (q["prev"] - de["prev"]) * 100, 1)
        if c in H and "DE" in H:
            hs = [(d, round((H[c][d] - H["DE"][d]) * 100, 1)) for d in sorted(H[c]) if d in H["DE"]]
            if len(hs) > 25:
                vals = [v for _, v in hs]
                if "bp" not in r:
                    r["bp"], r["t"], r["src"] = vals[-1], hs[-1][0], "CNBC (clôture)"
                cur = r["bp"]
                r["d5"] = round(cur - vals[-6], 1)
                r["d20"] = round(cur - vals[-21], 1)
                r["p1y"] = pct_of(vals, cur)
                r["hi1y"], r["lo1y"] = max(vals), min(vals)
                r["hist"] = [[d, v] for d, v in hs[-260:]]
        lg = L.get(c) or []
        if lg:
            if "bp" not in r:
                r["bp"], r["t"], r["src"] = lg[-1][1], lg[-1][0], "BCE (mensuel)"
            r["plong"] = pct_of([v for _, v in lg], r["bp"])
            mx = max(lg, key=lambda x: x[1])
            r["maxlong"] = [mx[0], mx[1]]
            r["irs"] = [lg[-1][0], lg[-1][1]]
            r["since"] = lg[0][0]
            if c in EZ_LONG:
                r["long"] = [[m, v] for m, v in lg]
        if "bp" in r:
            E["cc"].append(r)
    data["ezspread"] = E
    if E["cc"]:
        note("ez.spreads", "Écarts de taux 10 ans contre le Bund (calcul) : %d pays" % len(E["cc"]), "daily", True, (E.get("de") or {}).get("t", TODAY)[:10], url="https://data.ecb.europa.eu/data/datasets/IRS")
    else:
        note("ez.spreads", "Écarts de taux 10 ans contre le Bund (calcul)", "daily", False, err="aucune source de rendement", url="https://data.ecb.europa.eu/data/datasets/IRS")
    do_frag(data)


FRAG_CC = ["FR", "IT", "ES", "PT", "GR", "BE", "NL", "AT", "IE", "FI", "DE"]


def do_frag(data):
    """Fragmentation : indices de stress souverain (SovCISS) et systémique (CISS) de la BCE, soldes TARGET, écarts de taux."""
    F = {"cc": {}}
    prevF = PREVIOUS.get("frag") or {}
    full = prevF.get("full_d") != TODAY or not prevF.get("grids")
    grids = {} if full else dict(prevF.get("grids") or {})
    try:
        S = ecb_rows("ecb_ciss.csv", "CISS/D.U2+%s.Z0Z.4F.EC.SOV_GDPWN+SOV_CIN+SS_CIN.IDX?%s"
                     % ("+".join(FRAG_CC), "startPeriod=2008-01-01" if full else "lastNObservations=30"), timeout=90)
        def pick(cc, kind):
            for k, ser in S.items():
                p = k.split(".")
                if len(p) >= 7 and p[0] == "CISS" and p[2] == cc and p[6] == kind:
                    return ser
                if len(p) >= 5 and p[0] == cc and kind in p:
                    return ser
            return None
        for key, cc, kind, lab in (("sov", "U2", "SOV_GDPWN", "SovCISS zone euro"), ("ciss", "U2", "SS_CIN", "CISS zone euro")):
            ser = pick(cc, kind)
            if not ser:
                continue
            vals = [v for _, v in ser]
            if full:
                grids[key] = qgrid(vals)
                mx = max(ser, key=lambda x: x[1])
                wk = ser[::5]
                if wk[-1] != ser[-1]:
                    wk.append(ser[-1])
                hist = [[d, round(v, 4)] for d, v in wk]
                F[key] = {"max": [mx[0], round(mx[1], 4)], "since": ser[0][0]}
            else:
                old = prevF.get(key) or {}
                hist = [x for x in (old.get("hist") or []) if x[0] < ser[-1][0]] + [[ser[-1][0], round(ser[-1][1], 4)]]
                F[key] = {"max": old.get("max"), "since": old.get("since")}
            F[key].update({"v": round(vals[-1], 4), "d": ser[-1][0], "p": qpct(grids.get(key), vals[-1]), "lab": lab, "hist": hist,
                           "d20": round(vals[-1] - vals[-21], 4) if len(vals) > 21 else None})
        for cc in FRAG_CC:
            ser = pick(cc, "SOV_CIN")
            if not ser:
                continue
            vals = [v for _, v in ser]
            if full:
                grids[cc] = qgrid(vals)
            F["cc"][cc] = {"v": round(vals[-1], 4), "d": ser[-1][0], "p": qpct(grids.get(cc), vals[-1]),
                           "d20": round(vals[-1] - vals[-21], 4) if len(vals) > 21 else None}
        if not F.get("sov"):
            raise ValueError("SovCISS zone euro absent")
        F["grids"], F["full_d"] = grids, (TODAY if full else prevF.get("full_d"))
        note("ecb.ciss", "Stress souverain SovCISS + CISS, zone euro et %d pays (BCE, quotidien)" % len(F["cc"]), "daily", True, F["sov"]["d"], url="https://data.ecb.europa.eu/data/datasets/CISS")
        F.pop("stale", None)
    except Exception as e:
        note("ecb.ciss", "Stress souverain SovCISS + CISS (BCE, quotidien)", "daily", False, err=e, url="https://data.ecb.europa.eu/data/datasets/CISS")
        for k in ("sov", "ciss", "cc", "grids", "full_d"):
            if prevF.get(k):
                F[k] = prevF[k]
        F["stale"] = True
    # Soldes TARGET (milliards d'euros) : fuite des capitaux du Sud vers le Nord = fragmentation des flux
    try:
        S = ecb_rows("ecb_tgb.csv", "TGB/M.DE+IT+ES+FR+GR+PT+NL+BE.N.A094T.U2.EUR.E?startPeriod=2008-01")
        T = {}
        for k, ser in S.items():
            p = k.split(".")
            cc = p[2] if p[0] == "TGB" else p[0]
            vals = [(d, round(v / 1000.0, 1)) for d, v in ser]
            T[cc] = {"v": vals[-1][1], "d": vals[-1][0], "d3": round(vals[-1][1] - vals[-4][1], 1) if len(vals) > 3 else None,
                     "d12": round(vals[-1][1] - vals[-13][1], 1) if len(vals) > 12 else None}
            if cc in ("DE", "IT", "ES", "FR"):
                T[cc]["hist"] = [[d, v] for d, v in vals]
        F["tgb"] = T
        note("ecb.tgb", "Soldes TARGET des banques centrales nationales (BCE, mensuel)", "monthly", True, month_end(max(t["d"] for t in T.values())), url="https://data.ecb.europa.eu/data/datasets/TGB")
    except Exception as e:
        note("ecb.tgb", "Soldes TARGET (BCE, mensuel)", "monthly", False, err=e, url="https://data.ecb.europa.eu/data/datasets/TGB")
    # Règle transparente du terminal (points) : aucune vérité, chaque critère est affiché
    crit, score = [], 0
    def add(lab, val, pts, rule):
        crit.append({"l": lab, "v": val, "pts": pts, "r": rule})
        return pts
    sp = {r["cc"]: r for r in (data.get("ezspread") or {}).get("cc", [])}
    s = F.get("sov") or {}
    if s.get("p") is not None:
        score += add("Stress souverain zone euro (SovCISS), rang depuis 2008", "%d/100" % s["p"], 2 if s["p"] >= 90 else 1 if s["p"] >= 75 else 0, "≥ 75 : 1 pt ; ≥ 90 : 2 pts")
    it, fr = sp.get("IT") or {}, sp.get("FR") or {}
    if it.get("d20") is not None:
        score += add("Écart Italie − Allemagne sur 20 séances", "%+.0f pb" % it["d20"], 2 if it["d20"] >= 40 else 1 if it["d20"] >= 20 else 0, "≥ +20 pb : 1 pt ; ≥ +40 pb : 2 pts")
    if fr.get("d20") is not None:
        score += add("Écart France − Allemagne sur 20 séances", "%+.0f pb" % fr["d20"], 2 if fr["d20"] >= 25 else 1 if fr["d20"] >= 12 else 0, "≥ +12 pb : 1 pt ; ≥ +25 pb : 2 pts")
    pl = [sp[c]["plong"] for c in ("IT", "FR", "ES", "PT") if sp.get(c, {}).get("plong") is not None]
    if pl:
        m = sum(pl) / float(len(pl))
        score += add("Niveau moyen des écarts (IT, FR, ES, PT), rang depuis 2005", "%d/100" % round(m), 1 if m >= 80 else 0, "≥ 80 : 1 pt")
    rec = [sp[c]["name"] + " " + "%d/100" % sp[c]["plong"] for c in ("FR", "IT", "ES") if sp.get(c, {}).get("plong") is not None and sp[c]["plong"] >= 95]
    if pl:
        score += add("Grand pays (FR, IT, ES) à un écart record depuis 2005 (rang ≥ 95)", ", ".join(rec) or "aucun", 1 if rec else 0, "au moins un pays : 1 pt")
    hot = [c for c, x in (F.get("cc") or {}).items() if c != "DE" and (x.get("p") or 0) >= 90]
    if F.get("cc"):
        score += add("Pays en stress souverain élevé (rang ≥ 90)", ", ".join(hot) or "aucun", 1 if len(hot) >= 2 else 0, "2 pays ou plus : 1 pt")
    T = F.get("tgb") or {}
    if T.get("IT", {}).get("d3") is not None and T.get("ES", {}).get("d3") is not None:
        d3 = T["IT"]["d3"] + T["ES"]["d3"]
        score += add("Soldes TARGET Italie + Espagne sur 3 mois", "%+.0f Md€" % d3, 1 if d3 <= -50 else 0, "baisse de 50 Md€ ou plus : 1 pt")
    if crit:
        F["rule"] = {"score": score, "max": sum(2 if "2 pts" in c["r"] else 1 for c in crit), "crit": crit,
                     "state": "Fragmentation" if score >= 5 else "Tension" if score >= 3 else "Calme", "tpi": TPI_URL}
    data["frag"] = F


EU_EA = ["AT", "BE", "BG", "CY", "DE", "EE", "ES", "FI", "FR", "EL", "HR", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK"]
OECD_FISC = {"USA": "US", "JPN": "JP", "GBR": "GB", "CAN": "CA", "AUS": "AU", "NZL": "NZ", "CHE": "CH", "EA17": "EA"}
MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]


def jsonstat(j):
    """Eurostat JSON-stat 2.0 → liste de dicts {dimension: code, 'v': valeur}."""
    ids, size, dims = j["id"], j["size"], j["dimension"]
    codes = []
    for d in ids:
        idx = dims[d]["category"]["index"]
        codes.append(sorted(idx, key=lambda c: idx[c]) if isinstance(idx, dict) else list(idx))
    out = []
    for k, v in (j.get("value") or {}).items():
        n, rec = int(k), {}
        for i in range(len(ids) - 1, -1, -1):
            rec[ids[i]] = codes[i][n % size[i]]
            n //= size[i]
        rec["v"] = v
        rec["st"] = (j.get("status") or {}).get(k)
        out.append(rec)
    return out, {d: dims[d]["category"].get("label", {}) for d in ids}


def do_deficits(data):
    """Soldes publics (déficit < 0) et dettes : Eurostat (UE), OCDE (8 économies), Trésor US (mensuel), ONS (mensuel)."""
    D = {}
    EST = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
    try:
        rows, lab = jsonstat(json.loads(http("es_edp.json", EST + "gov_10dd_edpt1?format=JSON&sector=S13&unit=PC_GDP&na_item=B9&na_item=GD&lastTimePeriod=3", timeout=60)))
        A = {}
        for r in rows:
            g = r["geo"]
            if g in EU_EA or g.startswith("EA") or g == "EU27_2020":
                x = A.setdefault(g, {"name": lab["geo"].get(g, g)})
                x.setdefault("b9" if r["na_item"] == "B9" else "gd", {})[r["time"]] = r["v"]
        if not A:
            raise ValueError("aucun pays")
        D["eu"] = A
        last = max(t for x in A.values() for t in (x.get("b9") or {}))
        note("es.edp", "Déficit et dette publics des pays de la zone euro (Eurostat, annuel)", "annual", True, last + "-12-31", url="https://ec.europa.eu/eurostat/databrowser/view/gov_10dd_edpt1/default/table")
    except Exception as e:
        note("es.edp", "Déficit et dette publics, zone euro (Eurostat, annuel)", "annual", False, err=e, url="https://ec.europa.eu/eurostat/databrowser/view/gov_10dd_edpt1/default/table")
    try:
        geo = "".join("&geo=" + g for g in ["EA20", "EA21", "DE", "FR", "IT", "ES", "NL", "BE", "PT", "EL", "AT", "IE", "FI"])
        rows, lab = jsonstat(json.loads(http("es_q.json", EST + "gov_10q_ggnfa?format=JSON&na_item=B9&sector=S13&unit=PC_GDP&s_adj=SCA&lastTimePeriod=4" + geo, timeout=60)))
        Qd = {}
        for r in rows:
            Qd.setdefault(r["geo"], {})[r["time"]] = r["v"]
        if not Qd:
            raise ValueError("aucune valeur")
        D["euq"] = Qd
        lq = max(t for x in Qd.values() for t in x)
        note("es.q", "Déficit public trimestriel, corrigé des saisons (Eurostat)", "quarterly", True, lq.replace("-Q1", "-03-31").replace("-Q2", "-06-30").replace("-Q3", "-09-30").replace("-Q4", "-12-31"), url="https://ec.europa.eu/eurostat/databrowser/view/gov_10q_ggnfa/default/table")
    except Exception as e:
        note("es.q", "Déficit public trimestriel (Eurostat)", "quarterly", False, err=e, url="https://ec.europa.eu/eurostat/databrowser/view/gov_10q_ggnfa/default/table")
    try:
        url = ("https://sdmx.oecd.org/public/rest/data/OECD.ECO.MAD,DSD_EO@DF_EO,/%s.NLGQ+GGFLQ.A?startPeriod=%d&dimensionAtObservation=AllDimensions&format=csvfilewithlabels"
               % ("+".join(OECD_FISC), NOW.year - 4))
        O, ed = {}, None
        for r in csv.DictReader(io.StringIO(http("oecd_eo.csv", url, timeout=60))):
            a, m, t, v = r.get("REF_AREA"), r.get("MEASURE"), r.get("TIME_PERIOD"), num(r.get("OBS_VALUE"))
            ed = ed or r.get("STRUCTURE_NAME")
            if a in OECD_FISC and v is not None:
                O.setdefault(OECD_FISC[a], {}).setdefault("bal" if m == "NLGQ" else "debt", {})[t] = round(v, 2)
        if not O:
            raise ValueError("aucune valeur")
        D["oecd"] = {"ed": ed, "cc": O, "yr": NOW.year}
        note("oecd.eo", "Solde et dette publics des 8 économies, avec prévisions (OCDE, %s)" % (ed or "Perspectives économiques"), "annual", True, "%d-12-31" % (NOW.year - 1), url="https://data-explorer.oecd.org/")
    except Exception as e:
        note("oecd.eo", "Solde et dette publics des 8 économies (OCDE)", "annual", False, err=e, url="https://data-explorer.oecd.org/")
    try:
        base = "https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/mts/mts_table_1?"
        # Attention : demander seulement certains champs fait additionner les lignes par l'API ; on lit les lignes complètes.
        last = json.loads(http("mts_last.json", base + "sort=-record_date&page[size]=1", tries=3, timeout=45))["data"][0]["record_date"]
        rows = json.loads(http("mts_m.json", base + "filter=record_date:eq:%s&page[size]=60" % last, tries=3, timeout=45))["data"]
        heads = {x["classification_id"]: x["classification_desc"] for x in rows if str(x.get("parent_id")) == "null" and str(x.get("classification_desc", "")).startswith("FY ")}
        if len(heads) < 1:
            raise ValueError("exercices introuvables")
        fy_id = max(heads, key=lambda i: heads[i])
        py_id = min(heads, key=lambda i: heads[i]) if len(heads) > 1 else None
        bn = lambda x: round(num(x) / 1e9, 1) if num(x) is not None else None
        FM = ["October", "November", "December", "January", "February", "March", "April", "May", "June", "July", "August", "September"]
        def kids(pid):
            return {x["classification_desc"]: x for x in rows if x.get("parent_id") == pid}
        cur, prv = kids(fy_id), kids(py_id) if py_id else {}
        ytdr = cur.get("Year-to-Date")
        if not ytdr:
            raise ValueError("ligne « Year-to-Date » absente")
        mo = int(last[5:7])
        fi = FM.index(MONTHS_EN[mo - 1])
        mrow = cur.get(MONTHS_EN[mo - 1])
        pytd = sum(num(prv[m]["current_month_dfct_sur_amt"]) or 0 for m in FM[:fi + 1] if m in prv) if prv else None
        pfull = num((prv.get("Year-to-Date") or {}).get("current_month_dfct_sur_amt")) if prv else None
        U = {"d": last, "fy": heads[fy_id].replace("FY ", ""), "ytd": bn(ytdr["current_month_dfct_sur_amt"]),
             "rcpt": bn(ytdr["current_month_gross_rcpt_amt"]), "outl": bn(ytdr["current_month_gross_outly_amt"]),
             "m": bn(mrow["current_month_dfct_sur_amt"]) if mrow else None, "pytd": round(pytd / 1e9, 1) if pytd is not None else None,
             "months": [[m, bn(cur[m]["current_month_dfct_sur_amt"])] for m in FM if m in cur]}
        if fi == 11:
            U["r12"] = U["ytd"]
        elif pytd is not None and pfull is not None:
            U["r12"] = round(U["ytd"] + (pfull - pytd) / 1e9, 1)
        D["us"] = U
        note("ust.mts", "Déficit fédéral américain, mensuel (Trésor US, Monthly Treasury Statement)", "monthly", True, last, url="https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/")
    except Exception as e:
        if (PREVIOUS.get("deficits") or {}).get("us") and not D.get("us"):
            D["us"] = PREVIOUS["deficits"]["us"]   # dernière lecture valide, avec sa date, en attendant que le site du Trésor réponde
        note("ust.mts", "Déficit fédéral américain (Trésor US)", "monthly", False, err=e, url="https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/")
    try:
        txt = http("ons_psnb.csv", "https://www.ons.gov.uk/generator?format=csv&uri=/economy/governmentpublicsectorandtaxes/publicsectorfinance/timeseries/dzls/pusf", timeout=30)
        MM = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]
        ms = []
        for r in csv.reader(io.StringIO(txt)):
            if len(r) >= 2:
                m = re.match(r"^(\d{4}) ([A-Z]{3})$", r[0].strip())
                v = num(r[1])
                if m and m.group(2) in MM and v is not None:
                    ms.append(("%s-%02d" % (m.group(1), MM.index(m.group(2)) + 1), v))
        ms.sort()
        if not ms:
            raise ValueError("aucun mois")
        def fytd(ym):  # exercice britannique : avril → mars
            y, mo_ = int(ym[:4]), int(ym[5:])
            start = "%d-04" % (y if mo_ >= 4 else y - 1)
            return round(sum(v for d, v in ms if start <= d <= ym) / 1000.0, 1)
        lm = ms[-1][0]
        prev = "%d%s" % (int(lm[:4]) - 1, lm[4:])
        D["uk"] = {"d": lm, "m": round(ms[-1][1] / 1000.0, 1), "ytd": fytd(lm), "pytd": fytd(prev) if any(d == prev for d, _ in ms) else None,
                   "r12": round(sum(v for _, v in ms[-12:]) / 1000.0, 1)}
        note("ons.psnb", "Emprunt net du secteur public britannique, mensuel (ONS)", "monthly", True, month_end(lm), url="https://www.ons.gov.uk/economy/governmentpublicsectorandtaxes/publicsectorfinance")
    except Exception as e:
        note("ons.psnb", "Emprunt net du secteur public britannique (ONS)", "monthly", False, err=e, url="https://www.ons.gov.uk/economy/governmentpublicsectorandtaxes/publicsectorfinance")
    data["deficits"] = D


def do_move(data):
    """Indice MOVE (volatilité implicite des Treasuries, ICE BofA) : Yahoo, non officiel ; repli CNBC."""
    M = None
    try:
        url = "https://query1.finance.yahoo.com/v8/finance/chart/%5EMOVE?interval=1d&range=2y"
        r = json.loads(http("yh_move.json", url, tries=2, timeout=25))["chart"]["result"][0]
        q = r["indicators"]["quote"][0]
        rows = [(datetime.fromtimestamp(t, timezone.utc).strftime("%Y-%m-%d"), round(c, 2)) for t, c in zip(r.get("timestamp") or [], q.get("close") or []) if c is not None]
        if len(rows) < 60:
            raise ValueError("trop peu de clôtures")
        live = (r.get("meta") or {}).get("regularMarketPrice")
        M = {"src": "Yahoo Finance (non officiel)", "rows": rows, "live": live}
    except Exception as e:
        DIAG["move_yahoo"] = fr_err(e)[:100]
        try:
            j = json.loads(http("cnbc_move.json", CNBC_Q % ".MOVE", timeout=25))
            qq = j["FormattedQuoteResult"]["FormattedQuote"][0]
            v = num((qq.get("last") or "").replace(",", ""))
            if v is None:
                raise ValueError("pas de valeur")
            M = {"src": "CNBC (non officiel)", "rows": [], "live": v, "t": (qq.get("last_time") or "")[:10]}
        except Exception as e2:
            DIAG["move_cnbc"] = fr_err(e2)[:100]
    if not M:
        prev = PREVIOUS.get("move")
        if prev:
            data["move"] = dict(prev, stale=True)
        note("move", "Indice MOVE (volatilité des obligations US)", "daily", False, err="Yahoo et CNBC indisponibles", url="https://www.ice.com/")
        return
    rows = M["rows"]
    vals = [v for _, v in rows]
    cur = M["live"] if M.get("live") else (vals[-1] if vals else None)
    out = {"v": round(cur, 2) if cur is not None else None, "src": M["src"], "d": rows[-1][0] if rows else M.get("t", TODAY)}
    if vals:
        out.update({"d1": round(cur - vals[-2], 2) if len(vals) > 1 else None, "d5": round(cur - vals[-6], 2) if len(vals) > 5 else None,
                    "d20": round(cur - vals[-21], 2) if len(vals) > 20 else None, "p1y": pct_of(vals[-252:], cur), "p2y": pct_of(vals, cur),
                    "hi1y": max(vals[-252:]), "lo1y": min(vals[-252:]), "hist": [[d, v] for d, v in rows[-260:]]})
        vix = (data.get("fred") or {}).get("VIXCLS") or {}
        if vix.get("v"):
            out["ratio_vix"] = round(cur / vix["v"], 2)
    data["move"] = out
    note("move", "Indice MOVE, volatilité implicite des obligations US (%s)" % M["src"], "daily", True, out["d"], url="https://www.ice.com/")


# Fréquence de chaque bloc (8 nov. 2026) : l'utile au jour le jour à chaque passage, le lent moins souvent.
# Minutes minimales entre deux mises à jour d'un bloc (0 = à chaque passage). Le week-end, tout ce qui n'est pas 0 est espacé ×3.
PERIOD = {"bankcalls": 55, "calendar": 0, "flash": 0, "markets": 0, "econoday": 0, "ais": 55, "navwarn": 55, "maroff": 55, "tradereg": 115, "officials": 25, "goldx": 175, "boc": 115, "nbs": 175, "wgc": 355, "spgpmi": 355, "ukho": 115, "refs": 175, "keyed": 355, "altsrc": 715, "eiawpsr": 355, "ustfiscal": 55, "entsog": 175, "comtrade": 115, "sdnv": 1435, "usni": 355, "riskthermo": 55, "fng": 25, "rss": 25, "retail": 0, "intraday": 25, "geo": 25,
          "crosses": 55, "daily": 55, "zq": 55, "curves": 55, "fred": 55, "move": 55, "euro": 55, "analyses": 55, "cbnews": 55,
          "videos": 115, "national": 175, "cot": 355, "cot2": 355, "fredapi": 175, "fredx": 175, "consensus": 175, "cbgold": 1435, "cbwatch": 175, "fedspeak": 115, "cbtools": 355, "hicpez": 355,
          "policy": 355, "shipping": 355, "goldetf": 355, "ism": 355, "euguide": 355, "ofr": 355,
          "oecd": 715, "kei": 715, "world": 715, "blsinfl": 715, "bankcot": 715, "bea": 715, "oecdsdmx": 715,
          "tic": 715, "jgb": 1435, "dossiers": 55, "reserves": 1435, "deficits": 1435, "g8": 1435, "fomc": 1435, "wgcproj": 1435, "ecbproj": 1435}
SCHED = dict(PREVIOUS.get("sched") or {})


# Mise à jour déclenchée par les publications (28 nov. 2026, demande de l'utilisateur : « comme un vrai terminal ») :
# quand une publication du calendrier qui concerne un bloc vient de sortir, ce bloc est relancé à chaque passage du robot
# pendant les 90 minutes qui suivent (le temps que la source officielle mette son chiffre en ligne), au lieu d'attendre
# sa période normale (jusqu'à 12 h). Calendrier : celui du passage précédent (Forex Factory + TradingView).
NON_US = "EUR|GBP|JPY|CHF|AUD|CAD|NZD"
CB_RX = r"Interest Rate Decision|Rate Statement|Cash Rate|Bank Rate|Policy Rate|Federal Funds|Deposit Facility|Main Refinancing"
RELEASE_TRIGGERS = {
    "eiawpsr": ("USD", r"Crude Oil|EIA "),  # 21 déc. 2026 : stocks américains, lus à leur sortie (mercredi, décalés les semaines fériées) au lieu de toutes les heures
    "fred": ("USD", r"CPI|Inflation Rate|Non[- ]?Farm|Unemployment Rate|Average Hourly"),
    "blsinfl": ("USD", r"CPI|Inflation Rate|PPI|Import Price|Average Hourly|Employment Cost"),
    "bea": ("USD", r"PCE|GDP|Personal (Income|Spending)"),
    "fredx": ("USD", r"Unemployment Claims|Jobless|JOLTS|Job Openings|Consumer Credit|Senior Loan|M2|Non-?Farm|Nonfarm|Payroll|Unemployment Rate|GDP"),
    "hicpez": ("EUR", r"CPI|HICP|Inflation"),
    "ism": ("USD", r"."),            # séries TradingView américaines (ventes au détail, Michigan, ISM…)
    "euguide": (NON_US, r"."),        # séries TradingView des 7 autres économies (tableau « Indicateurs macro »)
    "national": (NON_US, r"CPI|Inflation|Unemployment|GDP"),
    "policy": ("USD|" + NON_US, CB_RX), "cbnews": (NON_US, CB_RX), "cbwatch": ("USD|" + NON_US, r"CPI|Inflation|Non[- ]?Farm|Payrolls|Unemployment Rate|GDP|" + CB_RX),  # publications qui font bouger les probabilités
    "fedspeak": ("USD", r"FOMC|Fed |Powell|Warsh|Speech|Speaks|Testimony"), "cbtools": ("USD|GBP|JPY", CB_RX + r"|Minutes|MPC"),
    # 29 nov. 2026 : blocs macro et banques centrales qui n'avaient pas de déclencheur (jusqu'à 24 h d'attente)
    "oecdsdmx": (NON_US, r"CPI|Inflation"), "g8": ("USD|" + NON_US, r"CPI|Inflation|Unemployment|GDP"),
    "fomc": ("USD", r"FOMC|Federal Funds|Economic Projections|Fed Interest Rate"), "ecbproj": ("EUR", r"Deposit Facility|Main Refinancing|ECB Interest Rate|Monetary Policy Statement"),
    "zq": ("USD", r"CPI|Inflation Rate|Non[- ]?Farm|PCE|FOMC|Federal Funds"), "consensus": ("USD|" + NON_US, CB_RX),
}
TRIGGERED = set()


def released(name):
    trig = RELEASE_TRIGGERS.get(name)
    if not trig and name not in planning.FIXED:
        return False
    last = SCHED.get(name)
    try:
        last = datetime.strptime(last, "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc) if last else None
    except Exception:
        last = None
    # 21 déc. 2026 : rendez-vous fixes absents du calendrier (rapport COT) ; avant, il pouvait attendre plusieurs heures le vendredi soir
    for n, t in planning.fixed(NOW):
        if n == name and NOW - timedelta(minutes=150) <= t <= NOW - timedelta(minutes=1) and (last is None or last < t + timedelta(minutes=90)):
            DIAG.setdefault("declenche", {})[name] = "rendez-vous fixe (%s)" % t.strftime("%Y-%m-%dT%H:%MZ")
            return True
    if not trig:
        return False
    for e in ((PREVIOUS.get("calendar") or {}).get("events") or []):
        # 21 déc. 2026 : une publication « Low » avec un chiffre (inscriptions au chômage, revenus des ménages…) compte aussi
        if e.get("i") not in ("High", "Medium") and not (e.get("i") == "Low" and (e.get("f") or e.get("p"))):
            continue
        if not re.fullmatch(trig[0], e.get("c") or "") or not re.search(trig[1], e.get("t") or "", re.I):
            continue
        try:
            # 21 déc. 2026 : Forex Factory donne l'heure de New York (« …T08:30:00-05:00 »). Le décalage était ignoré : les blocs étaient
            # relus 5 h trop tôt, puis plus après la vraie publication (jusqu'à 6 h d'attente pour les données macro).
            t = datetime.fromisoformat(str(e["d"]).replace("Z", "+00:00"))
            t = t.replace(tzinfo=timezone.utc) if t.tzinfo is None else t.astimezone(timezone.utc)
        except Exception:
            continue
        if NOW - timedelta(minutes=150) <= t <= NOW - timedelta(minutes=1) and (last is None or last < t + timedelta(minutes=90)):
            DIAG.setdefault("declenche", {})[name] = "%s %s (%s)" % (e.get("c"), e.get("t"), str(e["d"])[:16])
            return True
    return False


def due(name):
    """Le bloc doit-il tourner à ce passage ? (lancement manuel avec MF_FULL=1 : tout)"""
    if ONLY or os.environ.get("MF_FULL") == "1" or name not in PERIOD:
        return True
    if released(name):  # une publication qui le concerne vient de sortir
        TRIGGERED.add(name)
        return True
    if name == "ais" and ((PREVIOUS.get("risk_thermo") or {}).get("score") or 0) >= 75:  # tension : navires relevés à chaque passage
        return True
    # bloc dont les données attendues manquent encore (nouvelle série ajoutée au robot) : on le relance tout de suite
    if name == "ism" and not any("jobless" in k.lower() for k in ((PREVIOUS.get("ism") or {}).get("series") or {})):
        return True
    if name == "blsinfl" and "cpi_all" not in ((PREVIOUS.get("infl_us") or {}).get("s") or {}):  # composantes de l'IPC (29 nov. 2026)
        return True
    if name == "shipping" and not (PREVIOUS.get("shipping") or {}).get("base"):  # normale 2025 des détroits (29 nov. 2026)
        return True
    if name == "fredx" and "PAYEMS" not in (PREVIOUS.get("fred") or {}):  # emploi par secteur et PIB (29 nov. 2026)
        return True
    per = PERIOD[name]
    wd, h = NOW.weekday(), NOW.hour
    if per and (wd == 5 or (wd == 6 and h < 21) or (wd == 4 and h >= 22)):
        per *= 3
    last = SCHED.get(name)
    if not last:
        return True
    try:
        age = (NOW - datetime.strptime(last, "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc)).total_seconds() / 60
    except Exception:
        return True
    return age >= per


RETIRED = {"lbma.gold", "iea.omr", "opec.momr", "acled.events", "estat.cpi", "wto.api", "geom.Splash247", "geo.adv", "geo.usgs"}  # 7 déc. 2026 : fonctions retirées du site (Splash247 lu via Google Actualités) ; 7 déc. 2026 : NGA répond de nouveau (maintenance) : remis en essai  # sources retirées (site mort) : leur ancien état n'est plus recopié (3 déc. 2026)


def merge_previous(data):
    """Les blocs non relancés gardent leurs dernières valeurs : clés absentes ou vides reprises du passage précédent,
    dictionnaires complétés (les séries non rafraîchies restent, avec leur date)."""
    for k, v in PREVIOUS.items():
        if k in ("generated", "sources", "diag", "sched"):
            continue
        cur = data.get(k)
        if cur in (None, [], {}, ""):
            data[k] = v
        elif isinstance(cur, dict) and isinstance(v, dict):
            for kk, vv in v.items():
                if kk not in cur:
                    cur[kk] = vv


def _sentences(txt):
    return [x.strip() for x in re.split(r"(?<=[.;])\s+", txt) if len(x.strip()) > 25]


def do_guide_auto(data):
    """Guide XAUUSD (8 nov. 2026) : ce qui était en saisie manuelle et qui a une source gratuite.
    Chaque partie est isolée : une panne n'empêche pas les autres. Les sources incertaines sont sondées (DIAG["sonde"])."""
    G = {}
    fed = "https://www.federalreserve.gov"
    cal = ""
    try:
        cal = http("fomc_cal.html", fed + "/monetarypolicy/fomccalendars.htm", timeout=40)
    except Exception as e:
        DIAG["guide_cal"] = fr_err(e)[:80]
    # 1. Communiqué du FOMC : phrases ajoutées / retirées par rapport au précédent, ton
    try:
        st = sorted(set(re.findall(r"/newsevents/pressreleases/monetary(\d{8})a\.htm", cal)))
        st = [d for d in st if d <= NOW.strftime("%Y%m%d")]
        if len(st) < 2:
            raise ValueError("communiqués introuvables")
        def body(d8):
            h = http("fomc_st_%s.html" % d8, fed + "/newsevents/pressreleases/monetary%sa.htm" % d8, timeout=30)
            m = re.search(r'(?is)<div[^>]+id="article"[^>]*>(.*?)<div[^>]+(?:class="[^"]*(?:lastUpdate|footer)|id="lastUpdate")', h) or re.search(r'(?is)id="article"(.*)', h)
            t = re.sub(r"\s+", " ", strip_html(m.group(1) if m else h)).replace("-->", " ")
            vm = re.search(r"by an? (\d+)\s*[\u2013\u2014-]\s*(\d+) vote", t)
            dm = re.search(r"Voting against (?:the|this) (?:monetary policy )?action (?:was|were) (.+?)(?=\s+(?:For media inquiries|Implementation Note|Last Update|Board of Governors)|$)", t)
            # en-tête de la page (date, « For release at », « Share », phrase d'approbation avec le vote) retiré avant la comparaison
            hm = re.search(r"following statement for release[^:]*:\s*", t) or re.search(r"\bShare\b\s*", t)
            if hm:
                t = t[hm.end():]
            t = re.split(r"Voting for (?:the|this) (?:monetary policy )?action|Voting against|For media inquiries|Implementation Note", t)[0]
            return t.strip(), ("%s-%s" % vm.groups()) if vm else None, (dm.group(1).strip()[:400] if dm else "")
        (a, va, da), (b, vb, db) = body(st[-1]), body(st[-2])
        sa, sb = [x for x in _sentences(a) if len(x) > 25], [x for x in _sentences(b) if len(x) > 25]
        norm = lambda x: re.sub(r"\W+", " ", x.lower()).strip()
        nb, na = set(norm(x) for x in sb), set(norm(x) for x in sa)
        added = [x for x in sa if norm(x) not in nb][:6]
        removed = [x for x in sb if norm(x) not in na][:6]
        HAWK = r"elevated|firming|further increases|additional increases|upside risks to inflation|tighten|restrictive|raise the target|increase the target|strong pace|strengthened"
        DOVE = r"easing|lower the target|decrease the target|reduce the target|downside risks to employment|moderated|cooling|cut"
        hk = len(re.findall(HAWK, " ".join(added), re.I)) - len(re.findall(HAWK, " ".join(removed), re.I))
        dv = len(re.findall(DOVE, " ".join(added), re.I)) - len(re.findall(DOVE, " ".join(removed), re.I))
        if re.search(r"preferr\w* to (?:raise|increase)", da):
            hk += 1
        if re.search(r"preferr\w* to (?:lower|reduce|cut)", da):
            dv += 1
        G["fomc"] = {"d": "%s-%s-%s" % (st[-1][:4], st[-1][4:6], st[-1][6:]), "prev": "%s-%s-%s" % (st[-2][:4], st[-2][4:6], st[-2][6:]),
                     "url": fed + "/newsevents/pressreleases/monetary%sa.htm" % st[-1], "add": added, "rem": removed, "hawk": hk, "dove": dv, "vote": va, "vote_prev": vb, "diss": da,
                     "ton": "hawkish" if hk - dv >= 1 else "dovish" if dv - hk >= 1 else "neutre"}
        note("guide.fomc", "Communiqué du FOMC : phrases ajoutées et retirées (Fed)", "monthly", True, G["fomc"]["d"], url=G["fomc"]["url"])
        # Historique du ton et des votes (29 nov. 2026) : les 8 derniers communiqués, chacun comparé au précédent.
        # Recalculé seulement quand un nouveau communiqué paraît (sinon repris du passage précédent).
        prevh = (PREVIOUS.get("guide") or {}).get("fomc_hist") or []
        if prevh and prevh[-1].get("d") == G["fomc"]["d"]:
            G["fomc_hist"] = prevh
        else:
            cache_b, hist = {st[-1]: (a, va, da), st[-2]: (b, vb, db)}, []
            def bd(d8):
                if d8 not in cache_b:
                    cache_b[d8] = body(d8)
                return cache_b[d8]
            for i in range(max(1, len(st) - 8), len(st)):
                try:
                    (x, vx, dx), (y, _vy, _dy) = bd(st[i]), bd(st[i - 1])
                    sx, sy = [s for s in _sentences(x) if len(s) > 25], [s for s in _sentences(y) if len(s) > 25]
                    nx_, ny_ = set(norm(s) for s in sx), set(norm(s) for s in sy)
                    ad, rm = [s for s in sx if norm(s) not in ny_], [s for s in sy if norm(s) not in nx_]
                    h_ = len(re.findall(HAWK, " ".join(ad), re.I)) - len(re.findall(HAWK, " ".join(rm), re.I)) + (1 if re.search(r"preferr\w* to (?:raise|increase)", dx) else 0)
                    d_ = len(re.findall(DOVE, " ".join(ad), re.I)) - len(re.findall(DOVE, " ".join(rm), re.I)) + (1 if re.search(r"preferr\w* to (?:lower|reduce|cut)", dx) else 0)
                    hist.append({"d": "%s-%s-%s" % (st[i][:4], st[i][4:6], st[i][6:]), "vote": vx, "diss": dx[:300], "hawk": h_, "dove": d_, "chg": len(ad),
                                 "ton": "hawkish" if h_ - d_ >= 1 else "dovish" if d_ - h_ >= 1 else "neutre"})
                except Exception as e2:
                    DIAG["fomc_hist_" + st[i]] = fr_err(e2)[:60]
            if hist:
                G["fomc_hist"] = hist
    except Exception as e:
        note("guide.fomc", "Communiqué du FOMC : phrases ajoutées et retirées (Fed)", "monthly", False, err=e, url=fed + "/monetarypolicy/fomccalendars.htm")
    # 2. Minutes : dernière publication
    try:
        mins = sorted(set(re.findall(r"fomcminutes(\d{8})\.htm", cal)))
        if not mins:
            raise ValueError("minutes introuvables")
        d8 = mins[-1]
        G["minutes"] = {"d": "%s-%s-%s" % (d8[:4], d8[4:6], d8[6:]), "url": fed + "/monetarypolicy/fomcminutes%s.htm" % d8}
        note("guide.minutes", "Minutes du FOMC (réunion de référence)", "monthly", True, G["minutes"]["d"], url=G["minutes"]["url"])
    except Exception as e:
        note("guide.minutes", "Minutes du FOMC", "monthly", False, err=e)
    # 3. Beige Book : dernière édition et première phrase de la synthèse
    try:
        bb = http("beige.html", fed + "/monetarypolicy/beige-book-default.htm", timeout=30)
        eds = sorted(set(re.findall(r"beigebook(\d{6})\.htm", bb)))
        if not eds:
            raise ValueError("éditions introuvables")
        ym = eds[-1]
        url = fed + "/monetarypolicy/beigebook%s.htm" % ym
        t = ""
        for u2, nm in ((fed + "/monetarypolicy/beigebook%s-summary.htm" % ym, "beige_%s_s.html" % ym), (url, "beige_%s.html" % ym)):
            try:
                t = re.sub(r"\s+", " ", strip_html(http(nm, u2, timeout=30)))
                if "conomic activity" in t:
                    url = u2
                    break
            except Exception as e:
                DIAG["beige_" + nm[-6:]] = fr_err(e)[:60]
        m = None
        for hd in ("Overall Economic Activity", "Summary of Economic Activity", "National Summary", "Overall Economic Conditions"):
            for mm in re.finditer(re.escape(hd) + r"\s*:?\s*(.{40,700}?\.)(?=\s|$)", t):
                if not re.match(r"(?i)\s*(overall|labor|prices|employment)\b", mm.group(1)[:12]) or len(mm.group(1)) > 80:
                    m = mm
                    break
            if m:
                break
        if not m:  # repli : première phrase qui parle de l'activité économique
            m = re.search(r"((?:Economic activity|Overall economic activity|Activity)[^.]{30,500}\.)", t)
        if not m:
            DIAG["beige_debut"] = t[:300]
        G["beige"] = {"ym": ym[:4] + "-" + ym[4:], "url": url, "x": (m.group(1) if m else "")[:500]}
        note("guide.beige", "Beige Book de la Fed (synthèse)", "monthly", True, G["beige"]["ym"] + "-01", url=url)
    except Exception as e:
        note("guide.beige", "Beige Book de la Fed", "monthly", False, err=e)
    # 4. Discours des membres de la Fed (flux officiel)
    try:
        items = parse_feed(http("fed_speeches.xml", fed + "/feeds/speeches.xml", timeout=30))[:6]
        if not items:
            raise ValueError("flux vide")
        G["speeches"] = items
        note("guide.speech", "Discours des membres de la Fed (flux officiel)", "daily", True, items[0]["d"], url=fed + "/newsevents/speeches.htm")
    except Exception as e:
        note("guide.speech", "Discours des membres de la Fed", "daily", False, err=e)
    # 5. €STR (BCE)
    try:
        rows = list(csv.DictReader(io.StringIO(http("estr.csv", "https://data-api.ecb.europa.eu/service/data/EST/B.EU000A2X2A25.WT?format=csvdata&lastNObservations=40", timeout=30))))
        h = [[r["TIME_PERIOD"], float(r["OBS_VALUE"])] for r in rows if r.get("OBS_VALUE")]
        if not h:
            raise ValueError("série vide")
        G["estr"] = {"v": h[-1][1], "d": h[-1][0], "hist": h}
        note("guide.estr", "€STR, taux au jour le jour de la zone euro (BCE)", "daily", True, h[-1][0], url="https://data.ecb.europa.eu/")
    except Exception as e:
        note("guide.estr", "€STR (BCE)", "daily", False, err=e)
    # 6. Dette fédérale américaine (Trésor, « debt to the penny »)
    try:
        base_ = "https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny?fields=record_date,tot_pub_debt_out_amt&sort=-record_date&page%5Bsize%5D=1"
        cur = (json.loads(http("debt.json", base_, tries=3, timeout=60)).get("data") or [None])[0]
        if not cur:
            raise ValueError("vide")
        d1 = (datetime.strptime(cur["record_date"], "%Y-%m-%d") - timedelta(days=365)).strftime("%Y-%m-%d")
        try:   # une seule ligne un an plus tôt (requête légère) au lieu de 400 lignes
            yr = (json.loads(http("debt_y1.json", base_ + "&filter=record_date:lte:" + d1, tries=2, timeout=60)).get("data") or [])
        except Exception:
            yr = []
        G["debt"] = {"v": float(cur["tot_pub_debt_out_amt"]), "d": cur["record_date"], "y1": float(yr[0]["tot_pub_debt_out_amt"]) if yr else None}
        note("guide.debt", "Dette fédérale américaine (Trésor, debt to the penny)", "daily", True, cur["record_date"], url="https://fiscaldata.treasury.gov/datasets/debt-to-the-penny/")
    except Exception as e:
        if (PREVIOUS.get("guide") or {}).get("debt") and not G.get("debt"):
            G["debt"] = PREVIOUS["guide"]["debt"]   # dernière lecture valide, avec sa date
        note("guide.debt", "Dette fédérale américaine (Trésor)", "daily", False, err=e)
    # 7. Marchés de prédiction : récession, BCE
    try:
        found = []
        for q in ("recession", "ECB"):
            try:
                j = json.loads(poly_get("pm_s_%s.json" % q, "https://gamma-api.polymarket.com/public-search?" + urllib.parse.urlencode({"q": q, "limit_per_type": "8", "events_status": "active"})))
                for ev in (j.get("events") or [])[:8]:
                    for mk in (ev.get("markets") or [])[:6]:
                        try:
                            pr = json.loads(mk.get("outcomePrices") or "[]")
                        except Exception:
                            pr = []
                        if pr and not mk.get("closed"):
                            found.append({"q": q, "ev": ev.get("title"), "m": mk.get("question"), "p": float(pr[0]), "end": (mk.get("endDate") or "")[:10], "vol": ev.get("volume")})
            except Exception as e:
                DIAG["pm_s_" + q] = fr_err(e)[:80]
        if not found:
            raise ValueError("aucun marché trouvé")
        G["pm"] = found[:30]
        note("guide.pm", "Polymarket : récession, BCE (probabilités)", "daily", True, TODAY, url="https://polymarket.com/")
    except Exception as e:
        note("guide.pm", "Polymarket : récession, BCE", "daily", False, err=e)
    # 8. AAII : sentiment des particuliers américains (fichier .xls hebdomadaire, sans clé ; vérifié 200 depuis GitHub le 8 nov. 2026)
    # 19 déc. 2026 : le fichier .xls n'est plus mis à jour depuis le 10 sept. (puis refusé, 403) ; la page publique donne chaque
    # semaine « Week ending … Bullish x % Neutral y % Bearish z % » : elle complète l'historique (relevé chaque semaine, mémorisé).
    def aaii_page():
        t_ = strip_html(http("aaii_page.html", "https://www.aaii.com/sentimentsurvey", tries=2, timeout=30))
        m_ = re.search(r"Week ending\s+([A-Z][a-z]+ \d{1,2}, \d{4})\s+Bullish\s+(\d{1,2}(?:\.\d)?)%.{0,40}?Neutral\s+(\d{1,2}(?:\.\d)?)%.{0,40}?Bearish\s+(\d{1,2}(?:\.\d)?)%", t_)
        if not m_:
            raise ValueError("chiffres de la semaine introuvables sur la page")
        d_ = datetime.strptime(m_.group(1), "%B %d, %Y").strftime("%Y-%m-%d")
        b_, n_, e_ = float(m_.group(2)), float(m_.group(3)), float(m_.group(4))
        if abs(b_ + n_ + e_ - 100) > 1.5:
            raise ValueError("pourcentages incohérents")
        return [d_, b_, n_, e_]
    rows = None
    try:
        import xlrd
        sh = xlrd.open_workbook(file_contents=http_bytes("https://www.aaii.com/files/surveys/sentiment.xls", timeout=40)).sheet_by_index(0)
        rows = []
        for r in range(sh.nrows):
            v = sh.row_values(r)
            try:
                d0, bu, ne, be = float(v[0]), float(v[1]), float(v[2]), float(v[3])
            except (ValueError, TypeError, IndexError):
                continue
            if 20000 < d0 < 80000 and 0 <= bu <= 1 and 0 <= be <= 1 and 0 <= ne <= 1 and abs(bu + ne + be - 1) < 0.03:
                rows.append([(datetime(1899, 12, 30) + timedelta(days=d0)).strftime("%Y-%m-%d"), round(bu * 100, 1), round(ne * 100, 1), round(be * 100, 1)])
        rows.sort()
        if len(rows) < 100:
            raise ValueError("seulement %d semaines lues" % len(rows))
    except Exception as e:
        DIAG["aaii_xls"] = fr_err(e)[:80]
        rows = None
    try:
        wk = aaii_page()
    except Exception as e:
        DIAG["aaii_page"] = fr_err(e)[:80]
        wk = None
    try:
        old = (PREVIOUS.get("guide") or {}).get("aaii")
        if rows:
            if wk and wk[0] > rows[-1][0]:
                rows.append(wk)
            sp = [x[1] - x[3] for x in rows]
            mu = sum(sp) / len(sp)
            sd = (sum((x - mu) ** 2 for x in sp) / len(sp)) ** 0.5
            G["aaii"] = {"d": rows[-1][0], "bull": rows[-1][1], "neu": rows[-1][2], "bear": rows[-1][3], "prev": rows[-2], "avg_bull": round(sum(x[1] for x in rows) / len(rows), 1),
                         "avg_bear": round(sum(x[3] for x in rows) / len(rows), 1), "mu": round(mu, 1), "sd": round(sd, 1), "hist": [[x[0], round(x[1] - x[3], 1)] for x in rows[-52:]]}
        elif old and wk:
            a_ = dict(old)
            if wk[0] > a_["d"]:
                a_["prev"] = [a_["d"], a_["bull"], a_["neu"], a_["bear"]]
                a_.update({"d": wk[0], "bull": wk[1], "neu": wk[2], "bear": wk[3]})
                a_["hist"] = (list(a_.get("hist") or []) + [[wk[0], round(wk[1] - wk[3], 1)]])[-52:]
            G["aaii"] = a_
        elif old:
            G["aaii"] = old
            raise ValueError("fichier et page AAII injoignables")
        else:
            raise ValueError("fichier et page AAII injoignables")
        note("guide.aaii", "AAII : particuliers haussiers / baissiers (enquête hebdomadaire" + ("" if rows else ", page publique AAII") + ")", "weekly", True, G["aaii"]["d"], url="https://www.aaii.com/sentimentsurvey")
    except Exception as e:
        note("guide.aaii", "AAII : sentiment des particuliers", "weekly", False, err=e, url="https://www.aaii.com/sentimentsurvey")
    # 9. Prime de terme 10 ans (modèle ACM, Fed de New York, fichier .xls quotidien)
    try:
        import xlrd
        wb = xlrd.open_workbook(file_contents=http_bytes("https://www.newyorkfed.org/medialibrary/media/research/data_indicators/ACMTermPremium.xls", timeout=60))
        best = None
        names = wb.sheet_names()
        for nm in sorted(names, key=lambda x: 0 if "aily" in x else 1):
            sh = wb.sheet_by_name(nm)
            hdr, hi = None, None
            for r in range(min(sh.nrows, 15)):
                vals = [str(x).strip().upper() for x in sh.row_values(r)]
                if "ACMTP10" in vals:
                    hdr, hi = vals, r
                    break
            if not hdr:
                continue
            ci, cy = hdr.index("ACMTP10"), (hdr.index("ACMY10") if "ACMY10" in hdr else None)
            out = []
            for r in range(hi + 1, sh.nrows):
                v = sh.row_values(r)
                dv = v[0]
                try:
                    if isinstance(dv, float):
                        dd = (datetime(1899, 12, 30) + timedelta(days=dv)).strftime("%Y-%m-%d")
                    else:
                        dd = None
                        for fmt in ("%d-%b-%Y", "%Y-%m-%d", "%m/%d/%Y", "%d-%b-%y"):
                            try:
                                dd = datetime.strptime(str(dv).strip(), fmt).strftime("%Y-%m-%d")
                                break
                            except ValueError:
                                pass
                    tp = float(v[ci])
                    if dd:
                        out.append([dd, round(tp, 3), round(float(v[cy]), 3) if cy is not None and v[cy] not in ("", None) else None])
                except (ValueError, TypeError):
                    continue
            if out:
                out.sort()
                best = (nm, out)
                break
        if not best:
            raise ValueError("colonne ACMTP10 introuvable (feuilles : %s)" % ", ".join(names)[:80])
        nm, out = best
        h = out[-260:]
        a1 = [x for x in out if x[0] <= (datetime.strptime(out[-1][0], "%Y-%m-%d") - timedelta(days=365)).strftime("%Y-%m-%d")]
        G["acm"] = {"d": out[-1][0], "tp": out[-1][1], "y10": out[-1][2], "y1": a1[-1][1] if a1 else None, "f": nm, "hist": [[x[0], x[1]] for x in h[::5]]}
        note("guide.acm", "Prime de terme 10 ans (modèle ACM, Fed de New York)", "daily", True, out[-1][0], url="https://www.newyorkfed.org/research/data_indicators/term-premia-tabs")
    except Exception as e:
        note("guide.acm", "Prime de terme 10 ans (Fed de New York)", "daily", False, err=e, url="https://www.newyorkfed.org/research/data_indicators/term-premia-tabs")
    # 10. Wage tracker de la BCE (jeu EWT, mensuel ; le tracker se prolonge sur les mois à venir = projection tirée des accords signés). WTS = poids commerciaux, à ne pas confondre.
    try:
        rows = list(csv.DictReader(io.StringIO(http("ewt.csv", "https://data-api.ecb.europa.eu/service/data/EWT/M.U2.N.WT.._T.4F0.GY?lastNObservations=30&format=csvdata", timeout=40))))
        ser = {}
        for r in rows:
            if not r.get("OBS_VALUE"):
                continue
            k = r.get("KEY") or ""
            x = ser.setdefault(k, {"k": k, "t": (r.get("TITLE") or r.get("TITLE_COMPL") or "")[:160], "h": []})
            x["h"].append([r["TIME_PERIOD"], round(float(r["OBS_VALUE"]), 2)])
        if not ser:
            raise ValueError("aucune série")
        L = []
        for x in ser.values():
            x["h"].sort()
            L.append(x)
        L.sort(key=lambda x: x["k"])
        DIAG["wts_series"] = [x["k"] + " | " + x["t"][:70] for x in L][:12]
        G["wts"] = L[:12]
        try:  # indicateur des salaires négociés (BCE, jeu INW, trimestriel, variation sur 1 an)
            ri = list(csv.DictReader(io.StringIO(http("inw.csv", "https://data-api.ecb.europa.eu/service/data/INW?lastNObservations=12&format=csvdata", timeout=40))))
            S2 = {}
            for r in ri:
                k = r.get("KEY") or ""
                if r.get("OBS_VALUE") and ".Q." in k and "INWR" in k and ".GY" in k:
                    S2.setdefault(k, {"k": k, "t": (r.get("TITLE") or "")[:160], "h": []})["h"].append([r["TIME_PERIOD"], round(float(r["OBS_VALUE"]), 2)])
            DIAG["inw_series"] = sorted(S2)[:8]
            if S2:
                x = S2[sorted(S2, key=lambda k: (".U2." not in k, ".I9." not in k, k))[0]]
                x["h"].sort()
                G["negw"] = x
        except Exception as e2:
            DIAG["inw"] = fr_err(e2)[:80]
        note("guide.wts", "Wage tracker de la BCE (salaires négociés, projection)", "monthly", True, max(x["h"][-1][0] for x in L)[:10], url="https://data.ecb.europa.eu/data/datasets/EWT")
    except Exception as e:
        note("guide.wts", "Wage tracker de la BCE", "monthly", False, err=e, url="https://data.ecb.europa.eu/data/datasets/EWT")
    # 11. BlackRock Investment Institute : commentaire hebdomadaire (titre et résumé publics de la page)
    try:
        h = http("blk.html", "https://www.blackrock.com/corporate/insights/blackrock-investment-institute/publications/weekly-commentary", timeout=30)
        def meta(nm):
            m = re.search(r'<meta[^>]+(?:property|name)="%s"[^>]+content="([^"]*)"' % re.escape(nm), h, re.I) or re.search(r'<meta[^>]+content="([^"]*)"[^>]+(?:property|name)="%s"' % re.escape(nm), h, re.I)
            return _html.unescape(m.group(1)).strip() if m else ""
        hs = [re.sub(r"\s+", " ", strip_html(x)).strip() for x in re.findall(r"(?is)<h[1-3][^>]*>(.*?)</h[1-3]>", h)]
        hs = [_html.unescape(x) for x in hs if 15 < len(x) < 160 and not re.search(r"(?i)weekly commentary|cookie|subscribe|no search results|search|blackrock investment institute$", x)]
        dm = re.search(r"((?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, 20\d\d)", strip_html(h))
        desc = meta("og:description") or meta("description")
        if re.search(r"(?i)stay tuned|weekly commentary by the blackrock", desc):
            desc = ""  # texte générique de la page, pas le contenu de la semaine
        if not hs and not desc:
            raise ValueError("titre introuvable")
        dd = datetime.strptime(dm.group(1), "%B %d, %Y").strftime("%Y-%m-%d") if dm else TODAY
        G["blk"] = {"t": hs[0] if hs else "", "x": desc[:400], "d": dd, "h": hs[1:4]}
        note("guide.blk", "BlackRock Investment Institute : commentaire hebdomadaire (page publique)", "weekly", True, dd, url="https://www.blackrock.com/corporate/insights/blackrock-investment-institute/publications/weekly-commentary")
    except Exception as e:
        note("guide.blk", "BlackRock : commentaire hebdomadaire", "weekly", False, err=e)
    # 12. Ratio put/call : page publique des statistiques quotidiennes de la CBOE (le fichier JSON répond 403)
    try:
        h = http("cboe_pc.html", "https://www.cboe.com/us/options/market_statistics/daily/", timeout=30)
        tx = re.sub(r"\s+", " ", _html.unescape(re.sub(r"<[^>]+>", " ", h)))
        vals = {}
        for lab in ("TOTAL PUT/CALL RATIO", "INDEX PUT/CALL RATIO", "EQUITY PUT/CALL RATIO"):
            m = re.search(re.escape(lab) + r"\W{0,40}(\d\.\d{2})", tx, re.I) or re.search(r'"' + re.escape(lab.lower().replace("/", "\\/")) + r'"\W{0,60}(\d\.\d{2})', h.lower())
            if m:
                vals[lab.split()[0].lower()] = float(m.group(1))
        if not vals:
            i = h.upper().find("PUT/CALL")
            DIAG["putcall_extrait"] = re.sub(r"\s+", " ", h[max(0, i - 120):i + 200])[:320] if i >= 0 else "mot « put/call » absent (page chargée en JavaScript)"
            raise ValueError("ratios absents du HTML (page remplie en JavaScript)")
        dm = re.search(r"(20\d\d-\d\d-\d\d)", h)
        G["putcall"] = dict(vals, d=dm.group(1) if dm else TODAY)
        note("guide.putcall", "Ratio put/call (CBOE, statistiques quotidiennes)", "daily", True, G["putcall"]["d"], url="https://www.cboe.com/us/options/market_statistics/daily/")
    except Exception as e:
        note("guide.putcall", "Ratio put/call (CBOE)", "daily", False, err=e, url="https://www.cboe.com/us/options/market_statistics/daily/")
    # 13. Sondes (sources incertaines) : code HTTP et début de réponse, pour décider au passage suivant
    probe = {}
    for k, u in (("sge", "https://en.sge.com.cn/data_DelayedQuotes"),
                 ("ig", "https://www.ig.com/en/ig-client-sentiment")):
        try:
            req = urllib.request.Request(u, headers={"User-Agent": UA, "Accept": "*/*"})
            with urllib.request.urlopen(req, timeout=15) as r:
                b = r.read(200000).decode("utf-8", "replace")
                probe[k] = "%d %d octets ; or : %s" % (r.status, len(b), re.sub(r"\s+", " ", b[max(0, b.lower().find("gold") - 80):b.lower().find("gold") + 160])[:240] if "gold" in b.lower() else "absent")
        except urllib.error.HTTPError as e:
            probe[k] = "HTTP %d" % e.code
        except Exception as e:
            probe[k] = fr_err(e)[:80]
    DIAG["sonde"] = probe
    old = PREVIOUS.get("guide") or {}
    for k, v in old.items():
        G.setdefault(k, v)
    data["guide"] = G


def do_access():
    """Code d'accès du site (8 nov. 2026) : lu dans le secret GitHub ACCESS_CODE, jamais écrit ni affiché.
    Seule une empreinte PBKDF2-SHA256 salée (200 000 tours) est publiée dans data/acces.json ; secret vide = site ouvert."""
    import hashlib, secrets as _sec
    code = os.environ.get("ACCESS_CODE", "").strip("\r\n")
    path = os.path.join(ROOT, "data", "acces.json")
    DIAG["ACCESS_CODE"] = "présent" if code else "vide"
    old = {}
    try:
        with open(path, encoding="utf-8") as f:
            old = json.load(f)
    except Exception:
        old = {}
    if not code:
        out = {"on": False}
    else:
        salt = old.get("s") if old.get("on") and old.get("s") else _sec.token_hex(16)
        h = hashlib.pbkdf2_hmac("sha256", code.encode("utf-8"), bytes.fromhex(salt), 200000).hex()
        out = {"on": True, "s": salt, "it": 200000, "h": h}
    if out != old:
        with open(path, "w", encoding="utf-8") as f:
            json.dump(out, f)


# 13 déc. 2026 : robot « malin » face aux pannes.
# 1. Seconde chance : à la fin du passage, les blocs dont une source a échoué pour une panne passagère (site lent,
#    502/503/429, connexion coupée) sont relancés une fois après une courte pause. Le nouvel essai ne peut qu'ajouter
#    ou rafraîchir des chiffres : il n'efface jamais ce que le premier essai a obtenu.
# 2. Surveillance : une source qui marchait et échoue depuis 12 passages d'affilée déclenche une alerte téléphone
#    (une seule fois), puis une autre quand elle revient. Les clés, licences et secrets manquants ne sont pas signalés.
TRANSIENT_RX = re.compile(r"\((429|5\d\d)\)|pas répondu à temps|connexion refusée|délai|reset|closed|IncompleteRead|temporar|SSL|EOF|indisponible|URLError|Errno|illisible|format du fichier", re.I)
PERM_RX = re.compile(r"en attente|licence|protégé|secret|clé|identifiant", re.I)


def second_chance(data, todo, budget):
    left = budget + 150 - (time.time() - T0)
    with LOCK:
        bad = {}
        for x in SOURCES:
            st = STEP_OF.get(x["id"])
            if not x["ok"] and st and TRANSIENT_RX.search(x.get("err") or "") and not PERM_RX.search(x.get("label") or ""):
                bad.setdefault(st, []).append(x["id"])
    steps2 = [st for st in todo if st[0] in bad][:8]
    if not steps2 or left < 75:
        print("Seconde chance : %s" % ("rien à refaire" if not steps2 else "plus assez de temps"), flush=True)
        return
    print("Seconde chance pour %d bloc(s) : %s" % (len(steps2), ", ".join("%s (%s)" % (n, ", ".join(bad[n][:3])) for n, _ in steps2)), flush=True)
    time.sleep(15)
    d2 = {k: (dict(v) if isinstance(v, dict) else v) for k, v in data.items()}
    with LOCK:
        n0 = len(SOURCES)
    def run2(step):  # même bloc, mais sur une copie : le premier essai reste intact
        name, fn = step
        _STEP.set(name)
        try:
            fn(d2)
        except Exception as e:
            note("robot." + name, "Bloc " + name + " (seconde chance)", "daily", False, err=e)
    ex2 = ThreadPoolExecutor(len(steps2))
    _, pend = wait([ex2.submit(run2, st) for st in steps2], timeout=left - 15)
    ex2.shutdown(wait=False)
    # fusion prudente : seules les valeurs non vides du nouvel essai remplacent celles du premier
    for k, v in list(d2.items()):
        if isinstance(v, dict) and isinstance(data.get(k), dict):
            data[k].update({kk: vv for kk, vv in v.items() if vv not in (None, "", [], {})})
        elif v not in (None, "", [], {}):
            data[k] = v
    with LOCK:
        # une seule note par source : la dernière réussie, sinon la dernière
        keep = {}
        for i, x in enumerate(SOURCES):
            j = keep.get(x["id"])
            if j is None or x["ok"] or not SOURCES[j]["ok"]:
                keep[x["id"]] = i
        fixed = [x["id"] for i, x in enumerate(SOURCES[n0:], n0) if x["ok"] and keep.get(x["id"]) == i and any(x["id"] in v for v in bad.values())]
        SOURCES[:] = [x for i, x in enumerate(SOURCES) if keep.get(x["id"]) == i]
    DIAG["seconde_chance"] = "%s : %d bloc(s) relancé(s), %d source(s) réparée(s)%s" % (NOW.strftime("%Y-%m-%d %H:%M"), len(steps2), len(fixed), (" : " + ", ".join(fixed[:8])) if fixed else "")
    print("Seconde chance : " + DIAG["seconde_chance"] + (" (%d bloc(s) encore en cours)" % len(pend) if pend else ""), flush=True)


def src_watch(data):
    prev, cur, msgs = dict(PREVIOUS.get("src_alert") or {}), {}, []
    with LOCK:
        for x in SOURCES:
            sid, f = x["id"], int(x.get("fails") or 0)
            if sid.startswith("robot."):
                continue
            if not x["ok"] and f >= 12 and x.get("okat") and not PERM_RX.search((x.get("label") or "") + " " + (x.get("err") or "")):
                cur[sid] = prev.get(sid) or NOW.strftime("%Y-%m-%dT%H:%MZ")
                if sid not in prev:
                    msgs.append("EN PANNE : %s (%d passages d'affilée, dernière réussite %s). Cause : %s" % ((x.get("label") or sid)[:70], f, str(x.get("okat"))[:16].replace("T", " "), (x.get("err") or "?")[:80]))
            elif x["ok"] and sid in prev:
                msgs.append("REVENUE : %s" % (x.get("label") or sid)[:80])
    data["src_alert"] = cur
    if not msgs:
        return
    body = "\n".join(msgs[:8]) + ("\n… et %d autre(s)" % (len(msgs) - 8) if len(msgs) > 8 else "") + "\nLe robot réessaie seul à chaque passage et garde les derniers chiffres."
    try:
        req = urllib.request.Request("https://ntfy.sh/" + NTFY_TOPIC, data=body[:1500].encode("utf-8"), method="POST",
                                     headers={"Title": "Terminal : etat des sources", "Priority": "3", "Tags": "wrench",
                                              "Click": "https://philippembulu1-dot.github.io/macro-forex/#/sources"})
        urllib.request.urlopen(req, timeout=15).read()
    except Exception as e:
        DIAG["ntfy_src"] = fr_err(e)[:80]


def apply_carnet():
    """13 déc. 2026 : carnet des adresses de remplacement tenu par le robot 2 (data/robot2.json). Quand l'adresse d'un flux
    ne marche plus, le robot 2 en cherche une nouvelle, la teste depuis GitHub et l'inscrit ici ; elle est essayée en premier,
    les anciennes adresses restent en secours."""
    try:
        with open(os.path.join(os.path.dirname(os.path.abspath(OUT)), "robot2.json"), encoding="utf-8") as f:
            carnet = (json.load(f) or {}).get("carnet") or {}
    except Exception:
        return
    n = 0
    for pre, lst in (("fl.", FLASH_FEEDS), ("art.", ARTICLE_FEEDS), ("an.", ANALYSIS_FEEDS)):
        for feed in lst:
            e = carnet.get(pre + re.sub(r"\W", "", feed[0]).lower())
            urls = feed[-1]
            if isinstance(e, dict) and str(e.get("url", "")).startswith("http") and e["url"] not in urls:
                # 18 déc. 2026 : l'adresse trouvée par le robot 2 passe en 2e position (secours), plus en 1re : l'adresse d'origine
                # revenue en service reprend la main (Investing.com restait sur une recherche Bing vieille de 4 jours)
                urls.insert(1, e["url"])
                n += 1
    if n:
        DIAG["carnet"] = "%d adresse(s) de remplacement trouvée(s) par le robot 2" % n


def apply_ecarts(data):
    """14 déc. 2026 (demande de l'utilisateur : « que le robot 2 agisse quand c'est faux ») : chiffres jugés faux par le robot 2
    (saut contredit par une 2e source indépendante, date dans le futur, valeur nulle). Le robot 1 retire le point faux tant que la
    source renvoie EXACTEMENT la même valeur ; si la source la corrige, la nouvelle valeur passe (et sera de nouveau contrôlée).
    Rien n'est inventé : on retire un point, on n'en fabrique jamais."""
    try:
        with open(os.path.join(os.path.dirname(os.path.abspath(OUT)), "robot2.json"), encoding="utf-8") as f:
            ec = (json.load(f) or {}).get("ecarts") or []
    except Exception:
        return
    n = 0
    for e in ec:
        s_ = ((data.get(e.get("s") or "") or {}).get(e.get("k") or "")) if isinstance(e, dict) else None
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
    if n:
        DIAG["robot2_ecarts"] = "%d chiffre(s) faux retiré(s) (liste du robot 2)" % n


def main():
    try:
        apply_carnet()
    except Exception as e:
        DIAG["carnet"] = fr_err(e)[:120]
    if not os.environ.get("MF_REPAIR_OUT"):  # relance du robot 2 : le code d'accès n'est ni lu ni réécrit
        try:
            do_access()
        except Exception as e:
            DIAG["acces"] = fr_err(e)[:120]
    data = {"fred": {}, "derived": {}, "oecd": {}, "national": {}, "cot": {}, "news": [], "restored": RESTORED}
    steps = [("fred", do_fred), ("oecd", do_oecd), ("national", do_national), ("cot", do_cot), ("fng", do_fng),
             ("rss", do_rss), ("articles", do_articles), ("bankcalls", do_bankcalls), ("calendar", do_calendar), ("markets", do_markets), ("econoday", do_econoday), ("hicpez", do_hicp_ez), ("world", do_world), ("videos", do_videos), ("shipping", do_shipping), ("ais", do_ais), ("tradereg", do_trade_reg), ("officials", do_officials), ("goldx", do_gold_extra), ("boc", do_boc_valet), ("nbs", do_nbs), ("wgc", do_wgc), ("spgpmi", do_spg_pmi), ("ukho", do_ukho), ("refs", do_refs), ("keyed", do_keyed), ("altsrc", do_altsrc), ("navwarn", do_navwarn), ("eiawpsr", do_eia_wpsr), ("ustfiscal", do_treasury_fiscal), ("entsog", do_entsog), ("comtrade", do_comtrade), ("sdnv", do_sdn_vessels), ("usni", do_usni), ("riskthermo", do_riskthermo), ("curves", do_curves), ("analyses", do_analyses), ("g8", do_g8), ("flash", do_flash), ("retail", do_retail), ("reserves", do_reserves), ("daily", do_daily), ("policy", do_policy), ("intraday", do_intraday), ("crosses", do_crosses), ("goldetf", do_goldetf), ("cot2", do_cot_detail), ("zq", do_zq), ("ofr", do_ofr), ("bea", do_bea), ("oecdsdmx", do_oecd_sdmx), ("fredapi", do_fred_api), ("fredx", do_fred_extra), ("cbgold", do_cb_gold), ("tic", do_tic), ("jgb", do_jgb), ("dossiers", do_dossiers), ("cbwatch", do_cbwatch), ("fedspeak", do_fedspeak), ("cbtools", do_cbtools), ("fomc", do_fomc_dates), ("consensus", do_consensus_news), ("cbnews", do_cb_news), ("kei", do_kei),
             ("wgcproj", lambda d: (do_wgc(d), do_wgc_figures(d))), ("ecbproj", lambda d: (do_projections(d), do_ecb_proj_table(d))), ("geo", do_geo), ("euro", do_euro), ("deficits", do_deficits), ("move", do_move), ("ism", do_ism), ("blsinfl", do_bls_infl), ("bankcot", do_bank_cot), ("euguide", do_euro_guide), ("guideauto", do_guide_auto)]
    # Widget Dukascopy : testé le 30 oct. 2026, le site refuse les serveurs de GitHub (403) ; non affiché faute de vérification.
    def run(step):
        name, fn = step
        _STEP.set(name)
        try:
            fn(data)
        except Exception as e:  # filet de sécurité : une erreur de code n'arrête pas le reste
            note("robot." + name, "Bloc " + name, "daily", False, err=e)
    todo = [st for st in steps if want(st[0]) and due(st[0])]
    skipped = [st[0] for st in steps if want(st[0]) and not due(st[0])]
    for st in todo:
        SCHED[st[0]] = NOW.strftime("%Y-%m-%dT%H:%MZ")
    print("Blocs à ce passage : %d ; gardés du passage précédent : %d (%s)" % (len(todo), len(skipped), ", ".join(skipped)), flush=True)
    if want("seasonal"):
        todo.append(("seasonal", lambda d: do_seasonal(force=os.environ.get("MF_SEAS_FORCE") == "1")))
        todo.append(("seasd", do_seas_daily))
    if want("history"):
        def hist(d):
            try:
                do_history(force=os.environ.get("MF_HIST_FORCE") == "1")
            except Exception as e:
                note("wb.hist", "Historique 2001+ inflation et croissance (Banque mondiale, hebdo)", "weekly", False, err=e, url="https://data.worldbank.org/")
        todo.append(("history", hist))
    # Chronomètre global : au-delà de BUDGET secondes, on enregistre ce qu'on a et on s'arrête.
    budget = int(os.environ.get("MF_BUDGET", "540"))
    ex = ThreadPoolExecutor(len(todo) or 1)
    futs = {ex.submit(run, st): st[0] for st in todo}
    done, pending = wait(futs, timeout=budget)
    for f in pending:
        note("robot." + futs[f], "Bloc " + futs[f] + " (arrêté : délai global de %d s dépassé)" % budget, "daily", False, err="délai dépassé")
    if not pending:
        try:
            second_chance(data, todo, budget)
        except Exception as e:
            DIAG["seconde_chance"] = fr_err(e)[:120]
    if not ONLY:
        merge_previous(data)  # avant les calculs qui combinent plusieurs blocs
    try:
        apply_ecarts(data)  # 14 déc. 2026 : chiffres jugés faux par le robot 2
    except Exception as e:
        DIAG["robot2_ecarts"] = fr_err(e)[:120]
    if want("flash") or want("articles"):
        try:
            for k in ("flash", "articles"):  # 13 déc. 2026 : aussi sur les titres gardés des passages précédents
                if isinstance(data.get(k), list):
                    data[k] = [x for x in data[k] if not (isinstance(x, dict) and off_topic(x.get("t")))]
            do_photos(data)
        except Exception as e:
            DIAG["photos"] = fr_err(e)[:120]
    if want("calendar") or want("surprises"):
        try:
            fill_pmi(data)  # avant les surprises : PMI flash repris chez Econoday
        except Exception as e:
            DIAG["pmi_econoday"] = fr_err(e)[:120]
        try:
            do_surprises(data)
        except Exception as e:
            note("surp", "Surprises économiques", "weekly", False, err=e)
    try:
        do_ffmem(data)
    except Exception as e:
        note("ff.mem", "Derniers chiffres publiés (calendrier)", "weekly", False, err=e)
    try:
        do_core(data)  # après les autres blocs : utilise l'inflation sous-jacente américaine déjà lue
    except Exception as e:
        note("core.cpi", "Inflation sous-jacente des 8 économies", "monthly", False, err=e)
    try:
        apply_published(data)  # le chiffre annoncé prime sur un calcul maison ou une série arrêtée
    except Exception as e:
        DIAG["chiffres_annonces"] = fr_err(e)[:120]
    if want("geo"):
        try:
            geo_note(data)  # après les autres blocs : utilise le VIX et le trafic des détroits
        except Exception as e:
            note("geo.note", "Note proposée du pilier Risque et refuge", "daily", False, err=e)
    if want("geojournal") or want("flash"):
        try:
            do_geo_journal(data)  # après la fusion : a besoin des titres du bloc « flash »
        except Exception as e:
            note("geo.journal", "Journal géopolitique (titres pro et officiels, 90 jours)", "daily", False, err=e)
    if not ONLY:
        try:
            do_drivers(data)  # après le journal géopolitique et la fusion : réactions des marchés, surprises, Fed, géopolitique
        except Exception as e:
            note("drivers", "Moteur d'identification des drivers", "intraday", False, err=e)
        try:
            do_alerts(data)  # après le journal, les flux de gaz, l'AIS et le thermomètre
        except Exception as e:
            note("alerts", "Alertes sur téléphone (ntfy)", "intraday", False, err=e)
    try:
        net_liquidity(data)  # après la fusion : bilan (bloc fred), TGA et RRP (bloc fredx)
    except Exception as e:
        DIAG["netliq"] = fr_err(e)[:120]
    if want("fred") or want("fredapi"):
        try:
            do_signals(data)  # après les blocs FRED / Trésor : complète leur historique récent par l'historique long
        except Exception as e:
            note("signals", "Signaux courbe, crédit et conditions financières", "daily", False, err=e)
    if data.get("calendar"):
        try:
            cal_econoday(data)  # 16 déc. 2026 : chiffres réels vérifiés par une 2e source (après les blocs calendrier et Econoday)
            ffmem_sync(data)
            fill_pmi(data)  # une 2e fois, après la mémoire des derniers chiffres
        except Exception as e:
            DIAG["cal_eco"] = fr_err(e)[:120]
    if want("reactions") or want("calendar"):
        try:
            do_reactions(data)
        except Exception as e:
            note("react", "Mémoire des réactions du marché", "daily", False, err=e)

    # Séries FRED remplacées par une autre source officielle (OFR, BEA…) : plus affichées comme des pannes
    with LOCK:
        SOURCES[:] = [x for x in SOURCES if not (x["id"].startswith("fred.") and not x["ok"] and x["id"][5:] in data["fred"])]
        # Séries FRED (bloquées depuis GitHub) dont le chiffre vient d'une source officielle de remplacement : pas une panne
        d_ = data.get("derived") or {}
        repl = {"fred.CPIAUCSL": "us_cpi", "fred.CPILFESL": "us_core", "fred.UNRATE": "us_unemp", "fred.PAYEMS": "us_nfp", "fred.DTWEXBGS": "dxy"}
        SOURCES[:] = [x for x in SOURCES if not (x["id"] in repl and not x["ok"] and (d_.get(repl[x["id"]]) or (data.get("fred") or {}).get("DXY")))]
    # sources des blocs non relancés : on garde leur dernier état (date de la dernière lecture réussie)
    if not ONLY:
        with LOCK:
            have = set(x["id"] for x in SOURCES)
            alive = set("fl." + re.sub(r"\W", "", f[0]).lower() for f in FLASH_FEEDS) | set("an." + re.sub(r"\W", "", f[0]).lower() for f in ANALYSIS_FEEDS)
            SOURCES.extend(x for x in (PREVIOUS.get("sources") or []) if x.get("id") not in have and not str(x.get("id", "")).startswith("robot.") and x.get("id") not in RETIRED
                           and not (str(x.get("id", "")).startswith(("fl.", "an.")) and x.get("id") not in alive)  # flux retirés : plus affichés
                           and not (str(x.get("id", "")).startswith("maroff.") and not MAROFF_DIRECT)  # accès directs retirés le 2 déc. 2026
                           and not (x.get("id") in ("mail_cfg", "alerts_mail") and not MAIL_ON))  # e-mails coupés le 14 déc. 2026  # accès directs retirés le 2 déc. 2026
        for k, v in (PREVIOUS.get("diag") or {}).items():
            DIAG.setdefault(k, v)
    # Même nettoyage après la fusion avec l'état précédent (sinon d'anciennes pannes FRED reviennent)
    with LOCK:
        # NFCI : le fichier de Chicago (arrêté au 24 avr. 2026) n'est plus une source quand l'API FRED fournit le chiffre
        if ((data.get("fred") or {}).get("NFCI") or {}).get("via", "Fed de Chicago") != "Fed de Chicago":
            SOURCES[:] = [x for x in SOURCES if x["id"] != "chifed.nfci"]
        d_ = data.get("derived") or {}
        repl = {"fred.CPIAUCSL": "us_cpi", "fred.CPILFESL": "us_core", "fred.UNRATE": "us_unemp", "fred.PAYEMS": "us_nfp", "fred.DTWEXBGS": "dxy"}
        SOURCES[:] = [x for x in SOURCES if not (x["id"].startswith("fred.") and not x["ok"] and x["id"][5:] in (data.get("fred") or {}))
                      and not (x["id"] in repl and not x["ok"] and (d_.get(repl[x["id"]]) or (data.get("fred") or {}).get("DXY")))]
    data["sched"] = SCHED
    if not ONLY:
        try:
            src_watch(data)
        except Exception as e:
            DIAG["src_watch"] = fr_err(e)[:120]
    out = {"generated": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"), "sources": SOURCES, "diag": DIAG}
    out.update(data)
    ok = sum(1 for s in SOURCES if s["ok"])
    SOURCES.sort(key=lambda s: s["id"])
    print("BILAN : %d/%d sources OK en %.0f s" % (ok, len(SOURCES), time.time() - T0), flush=True)
    if ok == 0:
        sys.exit(1)  # rien récupéré : on ne remplace pas l'ancien fichier
    if ONLY:
        # 13 déc. 2026 : relance ciblée demandée par le robot 2 (réparateur) : résultat partiel écrit à part, fusionné par le robot 2
        rp = os.environ.get("MF_REPAIR_OUT")
        if rp:
            for k in CACHE_KEYS + ("sched", "geo_journal", "ais_file", "comtrade_file", "crosses"):  # fichiers à part, jamais dans macro.json
                out.pop(k, None)
            with open(rp, "w", encoding="utf-8") as f:
                f.write(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
        return  # mode diagnostic : on n'écrase pas le fichier complet
    os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
    with LOCK:
        cache = {k: out.pop(k, None) or (PREVIOUS.get(k) or {}) for k in CACHE_KEYS}  # sortis de macro.json (allègement du site)
        gj = out.pop("geo_journal", None)
        aisf = out.pop("ais_file", None)
        ctf = out.pop("comtrade_file", None)
        ta = {"generated": out["generated"], "crosses": out.pop("crosses", None) or (PREVIOUS.get("crosses") or {})}
        ttxt = json.dumps(ta, ensure_ascii=False, separators=(",", ":"))
        txt = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
        ctxt = json.dumps(cache, ensure_ascii=False, separators=(",", ":"))
    with open(OUT_CACHE, "w", encoding="utf-8") as f:  # d'abord la mémoire, puis le fichier du site
        f.write(ctxt)
    with open(OUT_TA, "w", encoding="utf-8") as f:
        f.write(ttxt)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(txt)
    if ctf:  # partenaires commerciaux : fichier à part, chargé par la fiche pays
        with open(os.path.join(os.path.dirname(os.path.abspath(OUT)), "comtrade.json"), "w", encoding="utf-8") as f:
            f.write(json.dumps(ctf, ensure_ascii=False, separators=(",", ":")))
    if COT_HIST_LEGACY or COT_HIST_DETAIL:
        p_ = os.path.join(os.path.dirname(os.path.abspath(OUT)), "cot-history.json")
        try:
            with open(p_, encoding="utf-8") as f:
                ch = json.load(f)
        except Exception:
            ch = {}
        ch.setdefault("legacy", {}).update(COT_HIST_LEGACY)
        ch.setdefault("detail", {}).update(COT_HIST_DETAIL)
        ch["generated"] = out["generated"]
        ch["cols"] = {"legacy": ["date", "spec_l", "spec_s", "comm_l", "comm_s", "small_l", "small_s", "oi"], "detail": "date, oi, puis achats et ventes de chaque catégorie de g"}
        with open(p_, "w", encoding="utf-8") as f:
            f.write(json.dumps(ch, ensure_ascii=False, separators=(",", ":")))
    if aisf:  # navires en direct : fichier à part, chargé seulement par la page Géopolitique
        with open(os.path.join(os.path.dirname(os.path.abspath(OUT)), "ais.json"), "w", encoding="utf-8") as f:
            f.write(json.dumps(aisf, ensure_ascii=False, separators=(",", ":")))
    if gj:  # journal géopolitique : fichier à part, chargé seulement par la page Géopolitique
        with open(os.path.join(os.path.dirname(os.path.abspath(OUT)), "geo-journal.json"), "w", encoding="utf-8") as f:
            f.write(json.dumps(gj, ensure_ascii=False, separators=(",", ":")))
    # 29 nov. 2026 : petit fichier du calendrier (quelques dizaines de Ko), chargé en premier par le site et relu
    # chaque minute autour des publications ; contient aussi les attentes Kalshi.
    mk = out.get("markets") or {}
    cal = {"generated": out["generated"], "calendar": out.get("calendar"), "kx": mk.get("eco") or [], "kx_last": mk.get("eco_last") or {},
           "eco": dict((k, v) for k, v in ((out.get("econoday") or {}).get("ev") or {}).items() if str(v.get("d") or "") >= (NOW - timedelta(days=10)).strftime("%Y-%m-%d"))}
    with open(os.path.join(os.path.dirname(os.path.abspath(OUT)), "calendar.json"), "w", encoding="utf-8") as f:
        f.write(json.dumps(cal, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    main()
    sys.stdout.flush()
    os._exit(0)  # coupe net les éventuels téléchargements encore bloqués
