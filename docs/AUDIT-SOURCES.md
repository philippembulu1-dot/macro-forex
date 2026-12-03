# Audit des sources du terminal — 3 décembre 2026

Audit fait **avant toute modification** : état relevé par le robot lui-même à chaque passage depuis GitHub (champ `sources` de `data/macro.json`, passage du 3 déc. 17:47 UTC), lecture du code (`scripts/update_data.py`, `worker/agent.js`, `src/app.js`) et test réel des sources candidates par la **sonde depuis GitHub** (3 déc. 18:03 UTC, branche `sonde-rapport`).

## 1. Vue d'ensemble

| Élément | Constat |
|---|---|
| Sources suivies par le robot | **257**, chacune testée à chaque passage (état, date de la donnée, erreur) |
| En état de marche | **248** |
| En échec | **9** (détail §3) |
| Données produites / affichées | 62 blocs produits, **59 utilisés** par le site ; 3 internes (diagnostic, planning, identifiants vidéo) |
| Blocs attendus par le site mais absents | `mar_off`, `navwarn` (sources retirées ou mortes, le site gère leur absence), `sentiment_widget` (inutilisé) |
| Taille des données publiées | 3 Mo (branche `data`, un seul commit réécrit) |
| Rafraîchissement déclenché par les publications | **déjà en place** : quand une publication du calendrier tombe, le bloc concerné est relancé à chaque passage pendant 90 min |
| Relais Cloudflare (`worker/agent.js`) | cotations `/q`, intraday `/i`, fed funds `/z`, particuliers `/r`, news en direct `/n`, traduction `/t`, lecteur `/a` |

## 2. Fréquences réelles de collecte

Le robot passe toutes les 15 min en semaine (1 h le week-end) ; GitHub saute parfois des passages, un job « relais » relance le suivant. Chaque bloc a une période minimale (`PERIOD`, en minutes) :

| Fréquence | Blocs |
|---|---|
| Chaque passage (≈15 min) | flash (25 flux d'actualités), calendrier, marchés, Econoday, AIS, particuliers |
| ≈25 min | communiqués des banques centrales, intraday, géopolitique, sentiment |
| ≈55 min | taux, courbes, fed funds, FRED, analyses bancaires, décisions, avis maritimes, thermomètre du risque |
| 2 h | vidéos, membres de la Fed, réglementation commerciale, Comtrade |
| 3 h | COT, FRED étendu, statistiques nationales, consensus, Central Bank Watch, ENTSOG |
| 6 h – 24 h | ISM, BCE, OFR, maritime, ETF or, OCDE, BLS composantes, BEA, réserves, G8, FOMC, projections |
| **Chaque minute** (relais) | 9 flux rapides du fil en direct, contrats fed funds, cotations |

## 3. Sources en échec (9)

| Source | Erreur | Cause | Remède proposé |
|---|---|---|---|
| Banque du Canada : communiqués (`rss.BoC`) | 403 | le site refuse les serveurs de GitHub (testé : page et API Valet refusées) | **Google Actualités `site:bankofcanada.ca`** (testé 200) |
| Banque du Canada : taux (`nat.rate_CA`) | 403 | idem | FRED (série du taux canadien) ou BRI (déjà utilisé pour d'autres pays) |
| Canada : inflation (`nat.cpi_CA`) | 403 | Statistique Canada refuse (testé 405) | OCDE SDMX (déjà en place pour 6 pays) |
| Banque mondiale Canada (`wb.ca`) | délai dépassé | panne passagère du site | rien (réessai automatique) |
| Calcul DXY (`calc.dxy`) | 503 | dépend d'une source BCE en 503 | réessai ; secours FRED |
| BCE TARGET (`ecb.tgb`) | 503 | site BCE indisponible | réessai |
| Guide WTS (`guide.wts`) | 503 | site indisponible | réessai |
| NGA avertissements maritimes (`nga.asam`, `nga.warn`) | DNS | **site mort dans le monde entier** depuis fin nov. | remplacé par UKMTO / MARAD via Google Actualités (déjà en place) ; retirer NGA |

## 4. Données vraiment en retard (et faux retards)

La plupart des « retards » apparents **n'en sont pas** : la date d'une statistique est celle de la période mesurée (l'emploi d'octobre est publié début novembre ; celui de novembre sort le 4 décembre). Vrais retards :

| Source | Dernière donnée | Constat |
|---|---|---|
| Sanctions du Royaume-Uni (OFSI) | 17 juin | flux figé depuis 6 mois : à remplacer |
| Sanctions de l'UE (carte officielle) | 25 oct. | la carte publie rarement ; acceptable, à surveiller |
| Porte-avions (USNI) | 9 nov. | USNI publie irrégulièrement ; afficher la date (déjà fait) |
| Discours de la Fed (flux officiel) | 25 nov. | pas de discours depuis (période de silence avant la réunion du 9 déc.) : normal |
| Inflation du Japon (BRI) | sept. | la BRI publie avec 2 mois de retard ; source officielle japonaise : voir §6 |
| Taux neutre r* (Fed de NY) | T2 | publication trimestrielle avec décalage : normal |

## 5. Actualités : couverture et doublons

- **25 flux** lus par le robot (tous en marche le 3 déc.), **9 flux** relus chaque minute par le relais, **8** communiqués de banques centrales, **4** sources d'analyses bancaires, **4** chaînes vidéo.
- Toute la liste demandée est déjà en place (FinancialJuice, investingLive, CNBC, MarketWatch, FXStreet, Bloomberg, BBC, Al Jazeera, Reuters et AP via Google/Bing, The Guardian, France 24, DW, FXEmpire, Investing.com, MarketPulse, Action Forex, World Gold Council, ING, recherche publique de Goldman, JPMorgan, Morgan Stanley, UBS, Saxo, Rabobank, Wells Fargo, BlackRock, Deutsche Bank, HSBC, BRI, 8 banques centrales, 4 chaînes vidéo).
- Écarts : **MarketWatch** n'est lu que par le relais (pas par le robot) ; **CNBC** apparaît en deux intégrations (« CNBC » et « CNBC Monde ») à fusionner avec deux catégories.
- Doublons mesurés sur les 320 titres du robot : **17 titres en double** (FinancialJuice répète un même flash, mêmes événements chez Al Jazeera et Reuters). La méthode par mots communs rate les reprises reformulées et confond les séries (« EUR/USD Daily Outlook » de chaque paire) : il faut un regroupement par **événement** (acteurs, lieu, chiffres, fenêtre de temps) et compter les **sources indépendantes**, pas les reprises.
- Aucun niveau de fiabilité n'est attaché aujourd'hui à chaque titre (seule la famille marchés / traders / monde l'est).

## 6. Couverture des sources officielles demandées

| Demande | État actuel |
|---|---|
| BLS (NFP, chômage, salaires, CPI) | **en place** (API + FRED) |
| BEA (PIB, PCE) | **en place** |
| FRED | **en place** (≈45 séries, clé côté serveur uniquement) |
| Trésor US : rendements | **en place** ; dette et adjudications : **absentes**, API Fiscal Data testée 200 sans clé |
| EIA (stocks, production) | **absent** ; RSS et tableaux hebdomadaires WPSR testés 200 sans clé |
| CFTC | **en place** (COT, TFF, désagrégé, banques) |
| ISM | **en place** |
| Eurostat | **en place** (HICP, déficits) |
| ONS | **en place** (inflation, finances publiques) |
| Statistics Bureau of Japan | **absent** ; page publique testée 200 ; API e-Stat : **clé gratuite requise** |
| FMI, Banque mondiale, OCDE | **en place** |
| ONU | **en place** (journal géopolitique) ; ONU Info RSS refuse GitHub (406) |
| AIEA | **absent** ; RSS testé 200 |
| OCHA | **absent** ; ReliefWeb RSS testé 200 ; API : nom d'application approuvé requis |
| ACLED | **absent** ; **compte et clé requis** (inscription gratuite pour usage non commercial) |
| OFAC | **en place** (navires sanctionnés, actions récentes) |
| Conseil de l'UE | **en place** (journal géopolitique) |
| OMC | **absent** ; RSS testé 200 |
| CNUCED | **absent** ; site refuse GitHub (403) ; Google Actualités testé 200 |
| IMF PortWatch | **en place** (ports et détroits) |
| AIE | **absent** ; site refuse GitHub (403), pas de flux ; Google Actualités possible |
| OPEP | partiel (mots-clés) ; site refuse GitHub (403) ; Google Actualités testé 200 |
| AIS | **en place** (aisstream, flux en direct limité aux zones suivies) |

## 7. Plan d'exécution proposé (par phases, chacune testée avant d'être déclarée)

1. **Réparations** : Banque du Canada (communiqués via Google Actualités, taux via FRED, inflation via OCDE), retrait de NGA, remplacement de l'OFSI figé, fusion CNBC, MarketWatch dans le robot.
2. **Nouvelles sources officielles** testées : EIA (stocks hebdomadaires + communiqués), Trésor (adjudications + dette), AIEA, OCHA/ReliefWeb, OMC, CNUCED/OPEP/AIE via Google Actualités.
3. **Fiche de fiabilité de chaque information** : source d'origine, lien, heure de publication, heure de collecte, catégorie, pays, acteurs, niveau (1 officiel, 2 agence, 3 analyse, 4 non confirmé), statut de confirmation.
4. **Regroupement par événement** : sources indépendantes, première publication, dernière mise à jour, éléments nouveaux.
5. **Tableau de surveillance** : collecte réussie, dernière publication, doublons, état actif / calme / ancien / erreur / indisponible, fiabilité.
6. **Connexion aux pages** Drivers, Actualités, Géopolitique, Ce matin, avec les 7 critères d'un driver et la liste de surveillance de l'or.
7. **Tests sur toutes les pages** et rapport final (tableau demandé).

Clés à créer par l'utilisateur (gratuites, jamais affichées ni demandées dans le terminal ; à placer dans les secrets GitHub) : **e-Stat** (Japon), **ACLED**, nom d'application **ReliefWeb** (facultatif : le flux RSS suffit).


---
**Suite : rapport final après exécution des 7 phases : [RAPPORT-SOURCES.md](RAPPORT-SOURCES.md)** (3 déc. 2026).
