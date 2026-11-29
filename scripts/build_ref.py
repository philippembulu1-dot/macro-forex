"""Fabrique ref/countries.json : référence des pays (sources ouvertes, figées dans le dépôt).
Pays : world-countries 5.1.0 (mledoze, ODbL) ; capitales et grandes villes : Natural Earth 1:110m (domaine public).
Relancer à la main si besoin : python scripts/build_ref.py"""
import json, urllib.request
def get(u):
    return json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "macro-forex"}), timeout=60).read().decode("utf-8"))
C = get("https://cdn.jsdelivr.net/npm/world-countries@5.1.0/countries.json")
P = get("https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/ne_110m_populated_places.geojson")["features"]
REG = {"Africa": "Afrique", "Americas": "Amériques", "Asia": "Asie", "Europe": "Europe", "Oceania": "Océanie", "Antarctic": "Antarctique"}
SUB = {"Northern Africa": "Afrique du Nord", "Western Africa": "Afrique de l'Ouest", "Middle Africa": "Afrique centrale", "Eastern Africa": "Afrique de l'Est", "Southern Africa": "Afrique australe",
       "Northern America": "Amérique du Nord", "North America": "Amérique du Nord", "Central America": "Amérique centrale", "Caribbean": "Caraïbes", "South America": "Amérique du Sud",
       "Western Asia": "Moyen-Orient", "Central Asia": "Asie centrale", "Southern Asia": "Asie du Sud", "Eastern Asia": "Asie de l'Est", "South-Eastern Asia": "Asie du Sud-Est",
       "Northern Europe": "Europe du Nord", "Western Europe": "Europe de l'Ouest", "Southern Europe": "Europe du Sud", "Eastern Europe": "Europe de l'Est", "Central Europe": "Europe centrale", "Southeast Europe": "Europe du Sud-Est",
       "Australia and New Zealand": "Australie et Nouvelle-Zélande", "Melanesia": "Mélanésie", "Micronesia": "Micronésie", "Polynesia": "Polynésie"}
cap = {}
for f in P:
    p = f["properties"]
    if "capital" in (p.get("FEATURECLA") or "").lower() and "admin-0" in (p.get("FEATURECLA") or "").lower() and p.get("ADM0_A3"):
        cap.setdefault(p["ADM0_A3"], [p.get("NAME_FR") or p["NAME"], round(p["LATITUDE"], 3), round(p["LONGITUDE"], 3)])
cities = [[p["properties"].get("NAME_FR") or p["properties"]["NAME"], round(p["properties"]["LATITUDE"], 3), round(p["properties"]["LONGITUDE"], 3), p["properties"].get("ADM0_A3"), p["properties"].get("POP_MAX") or 0]
          for p in P if "admin-0" not in (p["properties"].get("FEATURECLA") or "").lower() and (p["properties"].get("POP_MAX") or 0) > 5000000]
SR_FIX = {"IRN": "Moyen-Orient", "EGY": "Afrique du Nord et Moyen-Orient"}  # usage courant en géopolitique
out = {}
for c in C:
    a3 = c["cca3"]
    fr = (c.get("translations") or {}).get("fra") or {}
    cp = cap.get(a3)
    out[a3] = {"n": fr.get("common") or c["name"]["common"], "en": c["name"]["common"], "f": c.get("flag") or "", "a2": c.get("cca2"), "num": c.get("ccn3"),
               "r": REG.get(c.get("region"), c.get("region")), "sr": SUB.get(c.get("subregion"), c.get("subregion") or ""), "b": c.get("borders") or [],
               "cap": (cp[0] if cp else ((c.get("capital") or [""])[0])), "cll": ([cp[1], cp[2]] if cp else None), "ll": c.get("latlng") or None, "ll2": bool(c.get("landlocked")), "km2": c.get("area")}
    if a3 in SR_FIX:
        out[a3]["sr"] = SR_FIX[a3]
json.dump({"src": "world-countries 5.1.0 (ODbL) ; Natural Earth 1:110m (domaine public) ; superficie : world-countries", "c": out, "cities": cities}, open("ref/countries.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(out), "pays ;", sum(1 for v in out.values() if v["cll"]), "capitales placées ;", len(cities), "grandes villes")
