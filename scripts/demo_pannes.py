"""Démo virtuelle : le robot face à des pannes simulées (13 déc. 2026).
Usage, depuis le dossier scripts/ : python demo_pannes.py <dossier>  (le dossier contient prev.json = copie de data/macro.json de la branche data).
Rien n est publié : les résultats sont écrits dans ce dossier seulement."""
import sys, os, json, time, random, io, urllib.request, urllib.error, importlib
SP = sys.argv[1]
os.environ["MF_OUT"] = os.path.join(SP, "prev.json")      # données publiées réelles = « passage précédent »
sys.path.insert(0, ".")
import update_data as m
REAL = urllib.request.urlopen
PREV = json.load(open(os.path.join(SP, "prev.json"), encoding="utf-8"))
STEPS = [("articles", m.do_articles), ("boc", m.do_boc_valet), ("eiawpsr", m.do_eia_wpsr), ("fng", m.do_fng), ("ustfiscal", m.do_treasury_fiscal)]
KEYS = ["articles", "boc", "eia", "fng", "ust_auct"]

class Fake:
    def __init__(s, b): s.b = io.BytesIO(b)
    def read(s, n=-1): return s.b.read(n)
    def __enter__(s): return s
    def __exit__(s, *a): return False

def host(req):
    u = req.full_url if hasattr(req, "full_url") else str(req)
    return u.split("/")[2] if "//" in u else u

def run_scenario(name, chaos, expect):
    m.SOURCES.clear(); m.DIAG.clear(); m.STEP_OF.clear(); m.PREV_SRC = None
    m.PREVIOUS = json.loads(json.dumps(PREV)); m.T0 = time.time()
    st = {"t0": time.time(), "seen": {}, "inj": 0}
    def fake_urlopen(req, *a, **k):
        h = host(req); st["seen"][h] = st["seen"].get(h, 0) + 1
        r = chaos(h, st["seen"][h], time.time() - st["t0"])
        if r is None:
            return REAL(req, *a, **k)
        st["inj"] += 1
        if isinstance(r, int): raise urllib.error.HTTPError(getattr(req, "full_url", ""), r, "simulé", {}, None)
        if r == "timeout": time.sleep(1); raise TimeoutError("timed out (simulé)")
        if r == "reset": raise ConnectionResetError("Connection reset by peer (simulé)")
        if r == "dns": raise urllib.error.URLError("getaddrinfo failed (simulé)")
        if r == "garbage": return Fake(b"<html><body>Maintenance en cours</body></html>")
    urllib.request.urlopen = fake_urlopen
    data = {"fred": {}, "derived": {}, "oecd": {}, "national": {}, "cot": {}, "news": []}
    def run(step):
        m._STEP.set(step[0])
        try: step[1](data)
        except Exception as e: m.note("robot." + step[0], "Bloc " + step[0], "daily", False, err=e)
    ex = m.ThreadPoolExecutor(len(STEPS)); [f.result() for f in [ex.submit(run, s) for s in STEPS]]
    first = {x["id"]: x["ok"] for x in m.SOURCES}
    m.second_chance(data, STEPS, 540)
    final = {x["id"]: x for x in m.SOURCES}
    m.merge_previous(data)
    urllib.request.urlopen = REAL
    ko1 = [k for k, v in first.items() if not v]; ko2 = [k for k, v in final.items() if not v["ok"]]
    kept = [k for k in KEYS if data.get(k) not in (None, {}, [], "")]
    lost = [k for k in KEYS if PREV.get(k) not in (None, {}, [], "") and k not in kept]
    print("\n=== %s ===" % name)
    print("pannes injectées : %d | durée : %.0f s" % (st["inj"], time.time() - st["t0"]))
    print("après 1er essai : %d/%d sources OK%s" % (len(first) - len(ko1), len(first), (" ; en échec : " + ", ".join(ko1[:6])) if ko1 else ""))
    print("après seconde chance : %d/%d OK%s" % (len(final) - len(ko2), len(final), (" ; encore en échec : " + ", ".join("%s (%s)" % (k, final[k]["err"]) for k in ko2[:5])) if ko2 else ""))
    print("données affichées sur le site : %d/%d blocs présents%s" % (len(kept), len(KEYS), (" ; PERDUS : " + ", ".join(lost)) if lost else " (rien de perdu)"))
    print("diagnostic :", m.DIAG.get("seconde_chance", "-"))
    print("attendu :", expect)
    return {"name": name, "ko1": ko1, "ko2": ko2, "lost": lost}

HOSTS_DOWN = ("www.bankofcanada.ca",)
R = []
R.append(run_scenario("1. Pannes passagères partout (1re demande de chaque site : erreur 503)",
    lambda h, n, t: 503 if n == 1 else None, "tout réparé par les nouveaux essais immédiats"))
R.append(run_scenario("2. Banque du Canada en panne pendant 30 s",
    lambda h, n, t: 503 if h in HOSTS_DOWN and t < 30 else None, "échec au 1er essai, réparé par la seconde chance"))
R.append(run_scenario("3. ir.eia.gov refuse le robot (403) en permanence",
    lambda h, n, t: 403 if h == "ir.eia.gov" else None, "secours par la page publique www.eia.gov"))
R.append(run_scenario("4. Site qui renvoie une page de maintenance (fausse réponse) : CNN et Trésor US",
    lambda h, n, t: "garbage" if ("cnn" in h or "fiscaldata" in h) else None, "échec signalé, derniers chiffres gardés, rien d'inventé"))
R.append(run_scenario("5. Connexion qui coupe (reset) et sites trop lents, au hasard 1 fois sur 3",
    lambda h, n, t: random.Random(h + str(n)).choice([None, None, "reset", "timeout", None, None]), "nouveaux essais, puis seconde chance"))
R.append(run_scenario("6. Internet complètement coupé",
    lambda h, n, t: "dns", "tout en échec, mais le site garde toutes les dernières données"))
# 7. Panne longue : la source échoue depuis 11 passages, puis encore une fois -> alerte ; puis elle revient -> alerte
sent = []
urllib.request.urlopen = lambda req, timeout=0: (sent.append(req.data.decode()), Fake(b""))[1]
m.PREVIOUS = {"src_alert": {}}
m.SOURCES[:] = [{"id": "boc.valet", "label": "Banque du Canada (Valet)", "ok": False, "fails": 12, "okat": "2026-12-13T05:00Z", "err": "site indisponible (503)"},
                {"id": "lbma.gold", "label": "Prix de l'or LBMA : licence nécessaire", "ok": False, "fails": 300, "okat": None, "err": None}]
d = {}; m.src_watch(d); a1 = list(sent); sent.clear()
m.PREVIOUS = {"src_alert": d["src_alert"]}; m.src_watch(d); a2 = list(sent); sent.clear()
m.SOURCES[0].update(ok=True, fails=0); m.PREVIOUS = {"src_alert": d["src_alert"]}; m.src_watch(d); a3 = list(sent)
urllib.request.urlopen = REAL
print("\n=== 7. Panne longue (12 passages d'affilée) ===")
print("passage 12 : alerte envoyée :", a1[0].splitlines()[0] if a1 else "AUCUNE")
print("passage 13 : alerte répétée ?", "oui (problème)" if a2 else "non (une seule alerte)")
print("retour de la source :", a3[0].splitlines()[0] if a3 else "AUCUNE")
print("LBMA (licence) signalée ?", "oui (problème)" if any("LBMA" in x for x in a1 + a2 + a3) else "non (normal)")
