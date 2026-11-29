"""Fabrique ref/infra.json : registre des infrastructures énergétiques et commerciales stratégiques suivies par la page Géopolitique.
Contenu de référence saisi à la main (29 nov. 2026) à partir des fiches publiques des opérateurs et de Global Energy Monitor :
noms, pays, origine, destination, pays traversés. Les tracés sont SIMPLIFIÉS (grands points de passage), pas des tracés d'ingénierie.
Aucun chiffre de capacité n'est donné ici (pas de source vérifiée dans le terminal). L'état « en direct » ne vient pas de ce fichier :
il est déduit des titres des sources pro et officielles (journal du robot), avec leur statut de confirmation.
Relancer : python scripts/build_infra.py"""
import json

OIL = {"mk": ["Pétrole Brent", "Pétrole WTI", "Inflation (énergie)", "Dollar canadien et couronne norvégienne", "Or si escalade"], "fl": "pétrole brut"}
GAS = {"mk": ["Gaz européen (TTF)", "Inflation zone euro (énergie)", "Euro", "Industrie européenne"], "fl": "gaz naturel"}
LNG = {"mk": ["Gaz européen (TTF) et asiatique (JKM)", "Inflation (énergie)", "Yen et won (importateurs)"], "fl": "gaz naturel liquéfié"}
PORT = {"mk": ["Fret maritime", "Inflation des biens", "Chaînes d'approvisionnement"], "fl": "marchandises"}

I = []
def pipe(id, n, kind, cty, frm, to, via, routes, kw, imp, why, ref=None):
    I.append({"id": id, "n": n, "ty": kind, "cty": cty, "from": frm, "to": to, "via": via, "routes": routes, "kw": kw, "imp": imp, "why": why,
              "ref": ref, **(OIL if kind == "oléoduc" else GAS)})
def pt(id, n, kind, cty, ll, kw, imp, why, base, ref=None):
    I.append({"id": id, "n": n, "ty": kind, "cty": cty, "pt": ll, "kw": kw, "imp": imp, "why": why, "ref": ref, **base})

# ---- Oléoducs
pipe("druzhba", "Oléoduc Droujba", "oléoduc", ["RUS", "BLR", "UKR", "POL", "DEU", "HUN", "SVK", "CZE"], "Russie (Tatarstan)", "Allemagne, Pologne, Hongrie, Slovaquie, Tchéquie", "Biélorussie, Ukraine",
     [[[52.3, 54.9], [32.7, 52.9], [29.2, 52.05], [19.7, 52.55], [14.27, 53.06]], [[29.2, 52.05], [25.15, 50.08], [22.3, 48.6], [18.9, 47.3]]],
     r"druzhba|droujba", "régional", "Pétrole russe vers l'Europe centrale (Hongrie, Slovaquie) : une coupure touche surtout ces pays.")
pipe("cpc", "Oléoduc CPC (Caspian Pipeline Consortium)", "oléoduc", ["KAZ", "RUS"], "Kazakhstan (Tengiz)", "Terminal de Novorossiisk (mer Noire)", "Russie",
     [[[53.4, 46.15], [51.9, 47.1], [47.5, 46.5], [40.1, 45.85], [37.75, 44.7]]], r"\bcpc\b|caspian pipeline|tengiz", "mondial", "Principale sortie du pétrole kazakh : une coupure retire des barils du marché mondial.")
pipe("btc", "Oléoduc BTC (Bakou–Tbilissi–Ceyhan)", "oléoduc", ["AZE", "GEO", "TUR"], "Azerbaïdjan (Bakou)", "Terminal de Ceyhan (Méditerranée)", "Géorgie",
     [[[49.9, 40.4], [47.0, 40.9], [44.8, 41.7], [42.9, 41.4], [41.3, 39.9], [38.5, 38.3], [35.8, 36.9]]], r"baku.tbilisi.ceyhan|\bbtc pipeline", "régional", "Pétrole de la Caspienne vers la Méditerranée sans passer par la Russie.")
pipe("kirkuk", "Oléoduc Kirkouk–Ceyhan", "oléoduc", ["IRQ", "TUR"], "Irak (Kirkouk, Kurdistan)", "Terminal de Ceyhan", "Turquie",
     [[[44.4, 35.47], [43.1, 36.3], [42.4, 37.1], [40.2, 37.6], [37.4, 37.1], [35.8, 36.9]]], r"kirkuk|kurdistan (oil|pipeline)|iraq.turkey pipeline", "régional", "Exportations du Kurdistan irakien : leur reprise ou leur arrêt change l'offre de l'OPEP+.")
pipe("petroline", "Oléoduc Est-Ouest saoudien (Petroline)", "oléoduc", ["SAU"], "Abqaiq (golfe Persique)", "Yanbu (mer Rouge)", "",
     [[[49.67, 25.94], [46.7, 24.7], [38.06, 24.09]]], r"east.west pipeline|petroline|yanbu", "mondial", "Permet à l'Arabie saoudite d'exporter en évitant le détroit d'Ormuz.")
pipe("adcop", "Oléoduc Habshan–Fujaïrah (ADCOP)", "oléoduc", ["ARE"], "Habshan (Abou Dhabi)", "Fujaïrah (golfe d'Oman)", "",
     [[[53.7, 23.8], [56.35, 25.12]]], r"habshan|adcop|fujairah pipeline", "mondial", "Permet aux Émirats d'exporter en évitant le détroit d'Ormuz.")
pipe("sumed", "Oléoduc SUMED", "oléoduc", ["EGY"], "Aïn Soukhna (golfe de Suez)", "Sidi Kerir (Méditerranée)", "",
     [[[32.35, 29.6], [31.4, 30.3], [30.4, 30.8], [29.7, 31.1]]], r"sumed", "régional", "Alternative au canal de Suez pour les pétroliers trop gros.")
pipe("espo", "Oléoduc ESPO (Sibérie orientale – Pacifique)", "oléoduc", ["RUS", "CHN"], "Taïchet (Sibérie)", "Port de Kozmino et Daqing (Chine)", "",
     [[[98.0, 55.9], [123.9, 54.0], [132.9, 42.75]], [[123.9, 54.0], [125.0, 46.6]]], r"\bespo\b|kozmino", "régional", "Pétrole russe vers la Chine et l'Asie.")
pipe("bps", "Système d'oléoducs de la Baltique (BPS)", "oléoduc", ["RUS"], "Russie centrale", "Ports de Primorsk et d'Oust-Louga", "",
     [[[32.7, 52.9], [31.5, 57.0], [28.62, 60.35]], [[31.5, 57.0], [28.4, 59.68]]], r"baltic pipeline system|primorsk|ust.luga", "mondial", "Principale sortie du pétrole russe vers l'Europe et le monde par la Baltique.")
pipe("keystone", "Oléoduc Keystone", "oléoduc", ["CAN", "USA"], "Hardisty (Alberta)", "Cushing (Oklahoma) et golfe du Mexique", "",
     [[[-111.3, 52.7], [-97.0, 40.0], [-96.77, 35.98], [-95.3, 29.7]]], r"keystone pipeline", "régional", "Pétrole canadien vers les raffineries américaines.")
pipe("tmx", "Oléoduc Trans Mountain", "oléoduc", ["CAN"], "Edmonton (Alberta)", "Burnaby (Pacifique)", "",
     [[[-113.5, 53.5], [-122.95, 49.27]]], r"trans mountain", "régional", "Pétrole canadien vers l'Asie par le Pacifique.")
pipe("taps", "Oléoduc trans-Alaska (TAPS)", "oléoduc", ["USA"], "Prudhoe Bay", "Valdez", "",
     [[[-148.3, 70.25], [-146.35, 61.13]]], r"trans.alaska|prudhoe", "local", "Production de l'Alaska.")
# ---- Gazoducs
pipe("nordstream", "Gazoducs Nord Stream 1 et 2", "gazoduc", ["RUS", "DEU"], "Russie (Vyborg, Oust-Louga)", "Allemagne (Lubmin)", "mer Baltique",
     [[[28.7, 60.55], [26.5, 60.0], [24.0, 59.75], [22.0, 59.35], [20.4, 58.3], [19.6, 57.2], [18.4, 56.2], [16.8, 55.6], [15.6, 55.35], [14.6, 54.9], [13.65, 54.15]]], r"nord stream", "régional", "Ancienne route principale du gaz russe vers l'Allemagne.",
     "Endommagés par des explosions le 26 sept. 2022 (fait établi) ; pas de flux depuis. État actuel : voir les titres.")
pipe("turkstream", "Gazoduc TurkStream", "gazoduc", ["RUS", "TUR", "BGR", "SRB", "HUN"], "Russie (Anapa)", "Turquie, puis Bulgarie, Serbie, Hongrie", "mer Noire",
     [[[37.3, 44.9], [35.0, 44.0], [32.0, 43.0], [29.5, 42.0], [28.1, 41.63], [27.35, 41.4], [26.5, 42.1], [25.0, 42.6], [23.0, 43.4], [21.0, 44.6], [19.9, 46.1], [19.0, 47.5]]], r"turkstream|turk stream", "régional", "Dernière route du gaz russe par gazoduc vers l'Union européenne.")
pipe("bluestream", "Gazoduc Blue Stream", "gazoduc", ["RUS", "TUR"], "Russie (Djoubga)", "Turquie (Samsun, Ankara)", "mer Noire",
     [[[38.7, 44.3], [37.9, 43.0], [36.9, 42.0], [36.3, 41.3], [34.5, 40.6], [32.85, 39.9]]], r"blue stream", "local", "Gaz russe pour la Turquie.")
pipe("yamal", "Gazoduc Yamal–Europe", "gazoduc", ["RUS", "BLR", "POL", "DEU"], "Russie (Torjok)", "Allemagne (Francfort-sur-l'Oder)", "Biélorussie, Pologne",
     [[[34.95, 57.05], [27.6, 53.9], [19.05, 52.65], [14.55, 52.35]]], r"yamal.europe", "régional", "Gaz russe vers l'Europe par la Pologne.",
     "Flux vers l'Ouest arrêtés en 2022 (fait établi). État actuel : voir les titres.")
pipe("ukrtransit", "Transit du gaz russe par l'Ukraine (Soudja–Oujhorod)", "gazoduc", ["RUS", "UKR", "SVK"], "Russie (Soudja)", "Slovaquie (Veľké Kapušany)", "Ukraine",
     [[[35.27, 51.2], [30.5, 50.4], [22.3, 48.6], [22.08, 48.55]]], r"sudzha|soudja|ukrain\w* (gas )?transit|gas transit (via|through) ukraine", "régional", "Ancienne route du gaz russe vers l'Europe centrale.",
     "Transit arrêté le 1er janv. 2025 à la fin du contrat (fait établi). État actuel : voir les titres.")
pipe("posib", "Gazoduc Force de Sibérie (Power of Siberia)", "gazoduc", ["RUS", "CHN"], "Russie (Tchaïanda)", "Chine (nord-est, puis Shanghai)", "",
     [[[111.0, 60.0], [127.5, 50.3], [125.0, 44.0], [121.5, 31.2]]], r"power of siberia|force de sib", "régional", "Gaz russe vers la Chine.")
pipe("cac", "Gazoduc Asie centrale – Chine", "gazoduc", ["TKM", "UZB", "KAZ", "CHN"], "Turkménistan (Galkynych)", "Chine (Khorgos)", "Ouzbékistan, Kazakhstan",
     [[[62.0, 37.6], [64.4, 39.8], [69.6, 42.3], [80.4, 44.2]]], r"central asia.china (gas )?pipeline|galkynysh", "régional", "Gaz d'Asie centrale vers la Chine.")
pipe("sgc", "Corridor gazier sud (TANAP et TAP)", "gazoduc", ["AZE", "GEO", "TUR", "GRC", "ALB", "ITA"], "Azerbaïdjan (Shah Deniz)", "Italie (Pouilles)", "Géorgie, Turquie, Grèce, Albanie",
     [[[49.9, 40.4], [44.8, 41.7], [41.3, 39.9], [30.5, 39.8], [26.3, 40.95], [19.55, 40.7], [18.33, 40.27]]], r"\btanap\b|trans.adriatic|\btap pipeline|southern gas corridor|shah deniz", "régional", "Gaz non russe vers l'Europe du Sud.")
pipe("transmed", "Gazoduc Transmed", "gazoduc", ["DZA", "TUN", "ITA"], "Algérie (Hassi R'Mel)", "Italie (Mazara del Vallo)", "Tunisie",
     [[[3.2, 32.9], [6.0, 34.5], [8.5, 35.5], [10.3, 36.5], [11.0, 37.0], [12.6, 37.65]]], r"transmed|enrico mattei pipeline", "régional", "Gaz algérien vers l'Italie.")
pipe("medgaz", "Gazoduc Medgaz", "gazoduc", ["DZA", "ESP"], "Algérie (Beni Saf)", "Espagne (Almería)", "",
     [[[-1.38, 35.3], [-2.46, 36.84]]], r"medgaz", "régional", "Gaz algérien vers l'Espagne.")
pipe("greenstream", "Gazoduc Greenstream", "gazoduc", ["LBY", "ITA"], "Libye (Mellitah)", "Italie (Gela)", "",
     [[[12.2, 32.85], [14.25, 37.07]]], r"greenstream|mellitah", "local", "Gaz libyen vers l'Italie.")
pipe("balticpipe", "Gazoduc Baltic Pipe", "gazoduc", ["NOR", "DNK", "POL"], "Norvège (mer du Nord)", "Pologne", "Danemark",
     [[[3.0, 57.5], [6.5, 56.6], [8.2, 55.9], [9.5, 55.6], [11.2, 55.4], [12.2, 55.2], [13.6, 54.7], [15.06, 54.1]]], r"baltic pipe\b", "régional", "Gaz norvégien vers la Pologne.")
pipe("arabgas", "Gazoduc arabe", "gazoduc", ["EGY", "JOR", "SYR", "LBN"], "Égypte (El-Arich)", "Jordanie, Syrie, Liban", "",
     [[[33.8, 31.13], [35.0, 29.53], [35.9, 31.95], [36.7, 34.7]]], r"arab gas pipeline", "local", "Gaz régional du Levant.")
pipe("emg", "Gazoduc Israël–Égypte (EMG)", "gazoduc", ["ISR", "EGY"], "Israël (Ashkelon)", "Égypte (El-Arich)", "",
     [[[34.55, 31.67], [33.8, 31.13]]], r"israel\w*.egypt\w* gas|leviathan|tamar (field|gas)|east mediterranean gas", "régional", "Gaz israélien vers l'Égypte (et ses exportations de GNL).")
# ---- Terminaux, raffineries, ports, stockage
pt("rastanura", "Terminal de Ras Tanura", "terminal pétrolier", ["SAU"], [50.16, 26.64], r"ras tanura", "mondial", "Un des plus grands terminaux d'exportation de pétrole au monde.", OIL)
pt("abqaiq", "Usine de traitement d'Abqaiq", "traitement", ["SAU"], [49.67, 25.94], r"abqaiq", "mondial", "Traite l'essentiel du brut saoudien ; frappée en sept. 2019.", OIL)
pt("kharg", "Terminal de l'île de Kharg", "terminal pétrolier", ["IRN"], [50.32, 29.24], r"kharg", "mondial", "Principal terminal d'exportation du pétrole iranien.", OIL)
pt("fujairah", "Port et stockage de Fujaïrah", "stockage", ["ARE"], [56.35, 25.12], r"fujairah", "mondial", "Grand centre de stockage et de soutage, hors du golfe Persique.", OIL)
pt("raslaffan", "Ras Laffan (GNL)", "terminal GNL", ["QAT"], [51.54, 25.92], r"ras laffan|qatar\w* lng|qatarenergy", "mondial", "Premier site d'exportation de GNL du Qatar, dépend du détroit d'Ormuz.", LNG)
pt("basra", "Terminal pétrolier de Bassora", "terminal pétrolier", ["IRQ"], [48.8, 29.68], r"basra (oil )?terminal|basrah|\bbasra\b", "mondial", "Sortie de la quasi-totalité du pétrole irakien, par le golfe Persique.", OIL)
pt("bandarabbas", "Port de Bandar Abbas", "port", ["IRN"], [56.27, 27.18], r"bandar abbas|shahid rajaee", "régional", "Principal port de commerce de l'Iran, sur le détroit d'Ormuz.", PORT)
pt("novorossiysk", "Port de Novorossiisk (et terminal CPC)", "terminal pétrolier", ["RUS", "KAZ"], [37.78, 44.72], r"novorossiysk|novorossiisk", "mondial", "Grand port pétrolier de la mer Noire ; exportations russes et kazakhes.", OIL)
pt("primorsk", "Port de Primorsk", "terminal pétrolier", ["RUS"], [28.62, 60.35], r"primorsk", "mondial", "Premier port d'exportation de pétrole russe sur la Baltique.", OIL)
pt("ustluga", "Port d'Oust-Louga", "terminal pétrolier", ["RUS"], [28.4, 59.68], r"ust.luga", "mondial", "Port pétrolier et gazier russe de la Baltique.", OIL)
pt("tuapse", "Raffinerie et port de Touapsé", "raffinerie", ["RUS"], [39.07, 44.1], r"tuapse|touaps", "régional", "Raffinerie exportatrice de la mer Noire, visée par des drones.", OIL)
pt("ceyhan", "Terminal de Ceyhan", "terminal pétrolier", ["TUR"], [35.82, 36.88], r"ceyhan", "régional", "Arrivée des oléoducs BTC et Kirkouk ; exportations vers la Méditerranée.", OIL)
pt("sabine", "Sabine Pass (GNL)", "terminal GNL", ["USA"], [-93.87, 29.73], r"sabine pass", "régional", "Premier terminal d'exportation de GNL des États-Unis.", LNG)
pt("cushing", "Stockage de Cushing", "stockage", ["USA"], [-96.77, 35.98], r"cushing", "mondial", "Point de livraison du contrat pétrolier WTI.", OIL)
pt("rotterdam", "Port de Rotterdam", "port", ["NLD"], [4.1, 51.95], r"rotterdam", "régional", "Premier port d'Europe, grand centre de raffinage.", PORT)
pt("singapore", "Port et raffinage de Singapour", "port", ["SGP"], [103.8, 1.26], r"singapore (port|bunker|refin)", "mondial", "Premier centre de soutage au monde, sur le détroit de Malacca.", PORT)
pt("jamnagar", "Raffinerie de Jamnagar", "raffinerie", ["IND"], [69.85, 22.35], r"jamnagar", "mondial", "Plus grand complexe de raffinage au monde ; grand acheteur de brut russe.", OIL)
pt("sabetta", "Yamal LNG (Sabetta)", "terminal GNL", ["RUS"], [72.06, 71.27], r"yamal lng|sabetta|arctic lng", "régional", "GNL russe de l'Arctique, sous sanctions.", LNG)
pt("essider", "Terminal d'Es Sider", "terminal pétrolier", ["LBY"], [18.35, 30.63], r"es sider|sidra|libya\w* oil (port|terminal|field)", "régional", "Grand terminal libyen, souvent bloqué lors des crises politiques.", OIL)
pt("bonny", "Terminal de Bonny", "terminal pétrolier", ["NGA"], [7.15, 4.43], r"bonny (light|terminal)|nigeria lng", "régional", "Exportations de pétrole et de GNL du Nigeria.", OIL)
pt("hodeidah", "Ports de Hodeïda et Ras Isa", "port", ["YEM"], [42.95, 14.8], r"hodeidah|hodeida|ras isa", "régional", "Ports tenus par les Houthis, sur la mer Rouge.", PORT)
pt("haifa", "Port et raffinerie de Haïfa", "port", ["ISR"], [35.0, 32.82], r"haifa", "régional", "Principal port et raffinerie d'Israël.", PORT)
pt("jeddah", "Port de Djeddah", "port", ["SAU"], [39.15, 21.48], r"jeddah|djeddah", "régional", "Premier port saoudien de la mer Rouge.", PORT)
pt("suezport", "Ports du canal de Suez (Port-Saïd, Aïn Soukhna)", "port", ["EGY"], [32.3, 31.25], r"port said|ain sokhna|sokhna", "mondial", "Entrées du canal de Suez.", PORT)

json.dump({"asof": "2026-11-29", "src": "Registre saisi à la main d'après les fiches publiques des opérateurs et Global Energy Monitor ; tracés simplifiés.", "it": I},
          open("ref/infra.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(I), "infrastructures")
