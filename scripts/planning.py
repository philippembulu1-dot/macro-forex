#!/usr/bin/env python3
"""Horaires des robots (21 déc. 2026, demande de l'utilisateur : « actuel quand il faut, sans gaspiller »).

Une seule règle, partagée par le robot 1, le relais et le réveil : à quelle heure faut-il passer la prochaine fois ?
  - publication chiffrée du calendrier : 90 s après l'heure prévue ; 2e passage 6 min 30 après si le chiffre manque encore ;
  - semaine, 6 h à 21 h UTC (7 h à 22 h à Kinshasa) : toutes les 15 min, compté d'un départ à l'autre ;
  - nuit de semaine : toutes les 30 min ;
  - week-end (vendredi 22 h UTC à dimanche 21 h UTC) et jours fériés communs (4 devises ou plus) : toutes les heures ;
  - rendez-vous fixes absents du calendrier (FIXED) : rapport COT, vendredi 15 h 30 à New York (lundi si vendredi est férié).
Usage : python scripts/planning.py ecrire   → data/plan.json (après le robot 1)
        python scripts/planning.py garde    → « oui » ou « non » : le cron de secours doit-il lancer un passage ?"""
import json
import os
import sys
from datetime import datetime, timedelta, timezone

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
AFTER = timedelta(seconds=90)
RETRY = timedelta(seconds=390)
UTC = timezone.utc
# nom du bloc du robot 1 : (jours, heure, minute) à New York. Lundi : rapport repoussé quand le vendredi est férié.
FIXED = {"cot": ((4, 0), 15, 30), "cot2": ((4, 0), 15, 30)}


def when(e):
    try:
        t = datetime.fromisoformat(str(e["d"]).replace("Z", "+00:00"))
        return t.replace(tzinfo=UTC) if t.tzinfo is None else t.astimezone(UTC)
    except Exception:
        return None


def ny_utc(day, h, m):
    """Heure de New York → UTC. Sans base de fuseaux (Windows) : règle américaine, 2e dimanche de mars au 1er dimanche de novembre."""
    a, b = datetime(day.year, 3, 8), datetime(day.year, 11, 1)
    a += timedelta(days=(6 - a.weekday()) % 7)
    b += timedelta(days=(6 - b.weekday()) % 7)
    d = datetime(day.year, day.month, day.day)
    return datetime(day.year, day.month, day.day, h, m, tzinfo=UTC) + timedelta(hours=4 if a <= d < b else 5)


def fixed(now):
    """Rendez-vous fixes d'hier à demain : [(bloc, heure UTC)]."""
    out = []
    for k in (-1, 0, 1):
        day = now + timedelta(days=k)
        out += [(n, ny_utc(day, h, m)) for n, (wds, h, m) in FIXED.items() if day.weekday() in wds]
    return out


def numeric(e):
    """Publication chiffrée : elle a une prévision ou un précédent."""
    return e.get("i") in ("High", "Medium", "Low") and bool(e.get("f") or e.get("p"))


def holiday(now, events):
    d = now.strftime("%Y-%m-%d")
    return len(set(e.get("c") for e in events if e.get("i") == "Holiday" and str(e.get("d"))[:10] == d)) >= 4


def rhythm(now, events):
    wd, h = now.weekday(), now.hour
    if wd == 5 or (wd == 6 and h < 21) or (wd == 4 and h >= 22):
        return 60, "week-end"
    if holiday(now, events):
        return 60, "jour férié"
    return (15, "journée") if 6 <= h < 21 else (30, "nuit")


def next_pass(now, start, events):
    """Prochain passage. start = départ du passage qui vient de finir (ses chiffres datent de là)."""
    mn, lab = rhythm(now, events)
    best, why = start + timedelta(minutes=mn), lab + " : toutes les %d min" % mn
    for e in events:
        t = when(e)
        if not t or not numeric(e):
            continue
        name = "%s %s" % (e.get("c"), e.get("t"))
        # pas encore couverte par le passage qui vient de finir (parti moins d'une minute après l'heure prévue)
        if start < t + timedelta(seconds=60) and t + AFTER < best:
            best, why = t + AFTER, name
        # sortie, déjà cherchée une fois, chiffre toujours absent : un seul autre essai avant de reprendre le rythme normal
        elif not e.get("a") and t + timedelta(seconds=60) <= start < t + RETRY - timedelta(seconds=60) and t + RETRY < best:
            best, why = t + RETRY, name + " (chiffre encore absent)"
    for n, t in fixed(now):
        if start < t + timedelta(seconds=60) and t + AFTER < best:
            best, why = t + AFTER, "rapport COT"
    return max(best, now + timedelta(seconds=5)), why


def load(name):
    try:
        with open(os.path.join(DATA, name), encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


def main():
    now = datetime.now(UTC)
    act = sys.argv[1] if len(sys.argv) > 1 else ""
    if act == "ecrire":
        cal = load("calendar.json")
        try:
            start = datetime.strptime(cal["generated"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC)
        except Exception:
            start = now
        if now - start > timedelta(minutes=30):  # passage raté : le fichier est celui d'avant
            start = now
        t, why = next_pass(now, start, (cal.get("calendar") or {}).get("events") or [])
        with open(os.path.join(DATA, "plan.json"), "w", encoding="utf-8") as f:
            json.dump({"at": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "next": t.strftime("%Y-%m-%dT%H:%M:%SZ"), "why": why}, f, ensure_ascii=False)
        print(t.strftime("%Y-%m-%dT%H:%M:%SZ"))
        print("Prochain passage : %s UTC (%s)" % (t.strftime("%d/%m %H:%M:%S"), why), file=sys.stderr)
    elif act == "garde":
        try:
            nx = datetime.strptime(load("plan.json")["next"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC)
        except Exception:
            nx = now - timedelta(days=1)
        # marge de 4 min : le relais a peut-être déjà demandé ce passage
        print("oui" if now > nx + timedelta(minutes=4) else "non")


if __name__ == "__main__":
    main()
