"""Fabrique ref/countries.json : référence des pays (sources ouvertes, figées dans le dépôt).
Pays : world-countries 5.1.0 (mledoze, ODbL) ; capitales et grandes villes : Natural Earth 1:110m (domaine public).
Relancer à la main si besoin : python scripts/build_ref.py"""
import json, urllib.request
def get(u):
    return json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "macro-forex"}), timeout=60).read().decode("utf-8"))
C = get("https://cdn.jsdelivr.net/npm/world-countries@5.1.0/countries.json")
P = get("https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/ne_110m_populated_places_simple.geojson")["features"]
REG = {"Africa": "Afrique", "Americas": "Amériques", "Asia": "Asie", "Europe": "Europe", "Oceania": "Océanie", "Antarctic": "Antarctique"}
SUB = {"Northern Africa": "Afrique du Nord", "Western Africa": "Afrique de l'Ouest", "Middle Africa": "Afrique centrale", "Eastern Africa": "Afrique de l'Est", "Southern Africa": "Afrique australe",
       "Northern America": "Amérique du Nord", "Central America": "Amérique centrale", "Caribbean": "Caraïbes", "South America": "Amérique du Sud",
       "Western Asia": "Moyen-Orient", "Central Asia": "Asie centrale", "Southern Asia": "Asie du Sud", "Eastern Asia": "Asie de l'Est", "South-Eastern Asia": "Asie du Sud-Est",
       "Northern Europe": "Europe du Nord", "Western Europe": "Europe de l'Ouest", "Southern Europe": "Europe du Sud", "Eastern Europe": "Europe de l'Est", "Central Europe": "Europe centrale", "Southeast Europe": "Europe du Sud-Est",
       "Australia and New Zealand": "Australie et Nouvelle-Zélande", "Melanesia": "Mélanésie", "Micronesia": "Micronésie", "Polynesia": "Polynésie"}
cap = {}
for f in P:
    p = f["properties"]
    if "capital" in (p.get("featurecla") or "").lower() and p.get("adm0_a3"):
        cap.setdefault(p["adm0_a3"], [p["name"], round(p["latitude"], 3), round(p["longitude"], 3)])
cities = [[p["properties"]["name"], round(p["properties"]["latitude"], 3), round(p["properties"]["longitude"], 3), p["properties"].get("adm0_a3"), p["properties"].get("pop_max") or 0]
          for p in P if "capital" not in (p["properties"].get("featurecla") or "").lower() and (p["properties"].get("pop_max") or 0) > 4000000]
out = {}
for c in C:
    a3 = c["cca3"]
    fr = (c.get("translations") or {}).get("fra") or {}
    cp = cap.get(a3)
    out[a3] = {"n": fr.get("common") or c["name"]["common"], "en": c["name"]["common"], "f": c.get("flag") or "", "a2": c.get("cca2"), "num": c.get("ccn3"),
               "r": REG.get(c.get("region"), c.get("region")), "sr": SUB.get(c.get("subregion"), c.get("subregion") or ""), "b": c.get("borders") or [],
               "cap": (cp[0] if cp else ((c.get("capital") or [""])[0])), "cll": ([cp[1], cp[2]] if cp else None), "ll": c.get("latlng") or None, "ll2": bool(c.get("landlocked"))}
json.dump({"src": "world-countries 5.1.0 (ODbL) ; Natural Earth 1:110m (domaine public)", "c": out, "cities": cities}, open("ref/countries.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(out), "pays ;", sum(1 for v in out.values() if v["cll"]), "capitales placées ;", len(cities), "grandes villes")
