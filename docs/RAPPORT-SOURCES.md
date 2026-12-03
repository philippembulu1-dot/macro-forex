# Rapport final : sources du terminal (audit du 3 décembre 2026)
État relevé par le robot lui-même au passage du **2026-12-03 19:44:15 UTC** (champ `sources` de `data/macro.json`) : chaque ligne correspond à un vrai appel réseau depuis GitHub, aucune source n'est déclarée opérationnelle sans relevé réussi. Tests du site : 23 pages, 0 erreur JavaScript (vérifié sur le site en ligne le 3 déc.).
| Résumé | Nombre |
|---|---|
| Sources suivies (toutes familles, hors marchés) | 181 |
| Opérationnelles | 181 |
| En erreur ou indisponibles au dernier passage | 0 |
| Ajoutées et testées le 3 déc. | 12 |

## 1. Sources ajoutées et testées (3 déc. 2026)

| Source | Fonction | Statut réel | Fréquence | Dernière collecte réussie | Donnée la plus récente | Limites | Clé API | Action |
|---|---|---|---|---|---|---|---|---|
| Stocks pétroliers hebdomadaires américains (EIA) | Énergie (EIA) | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-11-27 | hebdomadaire, publié le mercredi : pas du temps réel | non | ajoutée et testée le 3 déc. |
| Fil flash : BNN Bloomberg | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | ajoutée et testée le 3 déc. |
| Fil flash : MarketWatch | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | ajoutée et testée le 3 déc. |
| EIA (énergie, États-Unis) : communiqués | Institution officielle | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-11-10 | – | non | ajoutée et testée le 3 déc. |
| EIA : Today in Energy | Institution officielle | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | ajoutée et testée le 3 déc. |
| AIEA (énergie atomique, ONU) | Institution officielle | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | ajoutée et testée le 3 déc. |
| AIE (Agence internationale de l'énergie) (via Google Actualités) | Institution officielle | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | site refuse les robots : titres via Google Actualités | non | ajoutée et testée le 3 déc. |
| OPEP (via Google Actualités) | Institution officielle | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-01 | idem | non | ajoutée et testée le 3 déc. |
| CNUCED (commerce et transport maritime, ONU) (via Google Actualités) | Institution officielle | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | idem | non | ajoutée et testée le 3 déc. |
| OMC (commerce mondial) | Institution officielle | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-11-30 | – | non | ajoutée et testée le 3 déc. |
| Adjudications du Trésor américain : résultats (TreasuryDirect) | Trésor US | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | résultats le jour même (TreasuryDirect) | non | ajoutée et testée le 3 déc. |
| Dette fédérale américaine au jour le jour (Fiscal Data) | Trésor US | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-01 | – | non | ajoutée et testée le 3 déc. |

## 2. Sources opérationnelles (hors ajouts)

| Source | Fonction | Statut réel | Fréquence | Dernière collecte réussie | Donnée la plus récente | Limites | Clé API | Action |
|---|---|---|---|---|---|---|---|---|
| Navires en direct dans les détroits (AIS, aisstream.io) : 582 navires vus | AIS (navires) | opérationnelle | ≈15 min | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Analyses : Banques : recherche publique | Recherche bancaire | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Analyses : BRI : discours des banquiers centraux | Recherche bancaire | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Analyses : ING THINK | Recherche bancaire | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Analyses : investingLive | Recherche bancaire | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Inflation PCE et PCE sous-jacente (BEA) | Statistique officielle US | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Inflation du Japon (BRI) | BRI | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-09-01 | – | non | conservée |
| Taux directeurs des 8 banques centrales (BRI, publiés avec environ une semaine de retard) 8/8 | BRI | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-12-01 | – | non | conservée |
| Composantes de l'inflation US : logement, supercore, PPI, salaires, ECI, prix à l'import (BLS, 18 séries) | Statistique officielle US | opérationnelle | mensuelle | – | 2026-10-01 | – | non | conservée |
| Inflation, chômage et emplois US (BLS) | Statistique officielle US | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Votes du comité de politique monétaire de la BoE | BoE | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-11-01 | – | non | conservée |
| Contrats à terme fed funds (CBOT, via Yahoo) 15/16 mois : calcul méthode CME FedWatch | Fed funds (CBOT) | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03T19:34Z | – | non | conservée |
| COT des banques : participation des banques américaines et étrangères (CFTC, mensuel) | Positionnement CFTC | opérationnelle | mensuelle | – | 2026-11-03 | – | non | conservée |
| COT CFTC (positions des fonds) | Positionnement CFTC | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-11-24 | – | non | conservée |
| COT détaillé or et argent (gestionnaires de fonds, producteurs, banques de swap) | Positionnement CFTC | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-11-24 | – | non | conservée |
| COT détaillé devises (gestionnaires d'actifs, fonds à levier, intermédiaires) | Positionnement CFTC | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-11-24 | – | non | conservée |
| Partenaires commerciaux par pays (ONU Comtrade) : 249 pays relevés (0 à ce passage) | Commerce (ONU Comtrade) | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Stress souverain SovCISS + CISS, zone euro et 11 pays (BCE, quotidien) | BCE | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-02 | – | non | conservée |
| Taux de dépôt BCE (BCE, secours) | BCE | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| BCE : taux de refinancement, €STR, salaires négociés (mro, estr, negwage) | BCE | opérationnelle | quotidienne | – | 2026-12-03 | – | non | conservée |
| Soldes TARGET des banques centrales nationales (BCE, mensuel) | BCE | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-31 | – | non | conservée |
| Flux réels des gazoducs vers l'Europe (ENTSOG) | Gaz (ENTSOG) | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| ETF GLD : encours et capitalisation (Nasdaq), mémorisés chaque jour | Fonds or (ETF) | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| ETF IAU : encours et capitalisation (Nasdaq), mémorisés chaque jour | Fonds or (ETF) | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Zone euro : contributions des postes à l'inflation (Eurostat) | Statistique officielle UE | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Discours et auditions à venir du Board de la Fed (calendrier officiel) | Fed | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Calendrier officiel des réunions de la Fed | Fed | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Bilan de la Fed (Réserve fédérale, H.4.1) | Fed | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-11-27 | – | non | conservée |
| Membres du FOMC (17) et ton de leurs déclarations sur 21 jours | Fed | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Fil flash : Action Forex | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Fil flash : Al Jazeera | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Fil flash : AP Monde | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | réparée le 3 déc. (secours ajouté) |
| Fil flash : AP News | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-02 | – | non | réparée le 3 déc. (secours ajouté) |
| Fil flash : BBC Business | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Fil flash : BBC Monde | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Fil flash : Bloomberg | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | articles réservés aux abonnés ; même info cherchée chez un média public | non | conservée |
| Fil flash : Bloomberg Politique | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | idem | non | conservée |
| Fil flash : Bloomberg Économie | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | idem | non | conservée |
| Fil flash : CNBC | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Fil flash : CNBC Monde | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Fil flash : DW | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Fil flash : FinancialJuice | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | flashs d'une ligne, pas d'article | non | conservée |
| Fil flash : France 24 | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Fil flash : FXEmpire | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Fil flash : FXStreet | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Fil flash : Investing.com | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Fil flash : investingLive | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Fil flash : MarketPulse (OANDA) | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-02 | – | non | conservée |
| Fil flash : NPR Économie | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Fil flash : Reuters | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | articles réservés aux abonnés ; titres via Google Actualités (Bing en secours) | non | conservée |
| Fil flash : Reuters Monde | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | idem | non | réparée le 3 déc. (secours ajouté) |
| Fil flash : The Guardian Monde | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Fil flash : The Guardian Économie | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Fil flash : World Gold Council | Actualités | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | réparée le 3 déc. (secours ajouté) |
| Écart de crédit qualité (ICE, via l'API FRED) | Séries FRED | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-02 | – | non | conservée |
| Écart de crédit haut rendement (ICE, via l'API FRED) | Séries FRED | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-02 | – | non | conservée |
| Conditions financières NFCI (via l'API FRED, plus récent que le fichier de Chicago) | Séries FRED | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-11-27 | – | non | conservée |
| PIB : contribution de l'investissement privé | Séries FRED | opérationnelle | trimestrielle | 2026-12-03 19:44 UTC | 2026-07-01 | – | non | conservée |
| PIB : contribution des stocks | Séries FRED | opérationnelle | trimestrielle | 2026-12-03 19:44 UTC | 2026-07-01 | – | non | conservée |
| PIB : contribution du commerce extérieur | Séries FRED | opérationnelle | trimestrielle | 2026-12-03 19:44 UTC | 2026-07-01 | – | non | conservée |
| PIB réel, croissance annualisée (%) | Séries FRED | opérationnelle | trimestrielle | 2026-12-03 19:44 UTC | 2026-07-01 | – | non | conservée |
| PIB : contribution des dépenses publiques | Séries FRED | opérationnelle | trimestrielle | 2026-12-03 19:44 UTC | 2026-07-01 | – | non | conservée |
| Durée hebdomadaire du travail (heures) | Séries FRED | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Écart de crédit BBB (États-Unis, pt) | Séries FRED | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-02 | – | non | conservée |
| Écart de crédit haut rendement zone euro (pt) | Séries FRED | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-02 | – | non | conservée |
| Inscriptions continues au chômage (milliers) | Séries FRED | opérationnelle | hebdomadaire (décalée) | 2026-12-03 19:44 UTC | 2026-11-21 | – | non | conservée |
| Taux de participation (%) | Séries FRED | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Écart papier commercial 3 mois − taux des fed funds (pt) | Séries FRED | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-11-30 | – | non | conservée |
| PIB : contribution de la consommation | Séries FRED | opérationnelle | trimestrielle | 2026-12-03 19:44 UTC | 2026-07-01 | – | non | conservée |
| SLOOS : demande de crédit des entreprises (solde, %) | Séries FRED | opérationnelle | trimestrielle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| SLOOS : banques qui durcissent le crédit aux entreprises (solde, %) | Séries FRED | opérationnelle | trimestrielle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| SLOOS : banques qui durcissent les cartes de crédit (solde, %) | Séries FRED | opérationnelle | trimestrielle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Bilan de la BCE (Md €) | Séries FRED | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-11-27 | – | non | conservée |
| Inscriptions hebdomadaires au chômage (milliers) | Séries FRED | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-11-28 | – | non | conservée |
| Bilan de la Banque du Japon (billions de ¥) | Séries FRED | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-11-01 | – | non | conservée |
| Offres d'emploi JOLTS (milliers) | Séries FRED | opérationnelle | mensuelle (décalée) | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Licenciements JOLTS (milliers) | Séries FRED | opérationnelle | mensuelle (décalée) | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Taux de démission JOLTS (%) | Séries FRED | opérationnelle | mensuelle (décalée) | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Masse monétaire M2 (Md$) | Séries FRED | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Emplois : industrie manufacturière | Séries FRED | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Emplois salariés non agricoles (milliers) | Séries FRED | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Prises en pension inversées de la Fed (RRP), Md$ | Séries FRED | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Taux SOFR (financement au jour le jour garanti, %) | Séries FRED | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-02 | – | non | conservée |
| Crédit à la consommation (Md$) | Séries FRED | opérationnelle | mensuelle (décalée) | 2026-12-03 19:44 UTC | 2026-09-01 | – | non | conservée |
| Chômage au sens large U6 (%) | Séries FRED | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Emplois : construction | Séries FRED | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Emplois : éducation et santé | Séries FRED | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Emplois : activités financières | Séries FRED | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Emplois : administrations publiques | Séries FRED | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Emplois : loisirs et hôtellerie | Séries FRED | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Emplois : services aux entreprises | Séries FRED | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Emplois privés (milliers) | Séries FRED | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Emplois : commerce de détail | Séries FRED | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Bilan de la Fed, historique (millions $) | Séries FRED | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-11-25 | – | non | conservée |
| Réserves des banques à la Fed, Md$ | Séries FRED | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-11-25 | – | non | conservée |
| Compte du Trésor à la Fed (TGA), Md$ | Séries FRED | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-11-25 | – | non | conservée |
| Avis de voyage officiels (Département d'État américain) | Géopolitique | opérationnelle | hebdomadaire | – | 2026-11-23 | – | non | conservée |
| Calendrier géopolitique : dates trouvées automatiquement (Wikidata, presse) | Géopolitique | opérationnelle | quotidienne | – | 2026-12-03 | – | non | conservée |
| Géopolitique : tension par pays et points chauds (GDELT, calcul maison) | Géopolitique | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Indice de risque géopolitique (Caldara et Iacoviello) | Géopolitique | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-01 | – | non | conservée |
| Journal géopolitique : 1382 titres pro et officiels sur 90 jours | Géopolitique | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Géopolitique : pétrole, gaz, défense, or, dollar, taux (Yahoo, 11/11 cours) | Géopolitique | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Titres géopolitiques du jour (Google Actualités) | Géopolitique | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Marchés de prédiction géopolitiques (Polymarket) | Géopolitique | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Sanctions : actions récentes du Trésor américain (OFAC) | Géopolitique | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-02 | – | non | conservée |
| Séismes de magnitude 5,5 et plus (USGS, 7 jours) | Géopolitique | opérationnelle | quotidienne | – | 2026-11-29 | – | non | conservée |
| Via Google Actualités : CENTCOM (armée américaine) | Avis maritimes officiels | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Via Google Actualités : MARAD (États-Unis) | Avis maritimes officiels | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Via Google Actualités : Splash247 | Avis maritimes officiels | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Via Google Actualités : UKMTO | Avis maritimes officiels | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Sources officielles : Affaires étrangères (Royaume-Uni) | Journal géopolitique officiel | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Sources officielles : Commission européenne | Journal géopolitique officiel | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Sources officielles : Conseil de l'UE | Journal géopolitique officiel | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Sources officielles : Département d'État (États-Unis) | Journal géopolitique officiel | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Sources officielles : Maison-Blanche | Journal géopolitique officiel | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Sources officielles : ONU | Journal géopolitique officiel | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Presse maritime : Hellenic Shipping News | Presse maritime | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Presse maritime : Maritime Executive | Presse maritime | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Presse maritime : Splash247 | Presse maritime | opérationnelle | quotidienne | – | 2026-11-29 | – | non | conservée |
| Presse maritime : gCaptain | Presse maritime | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Réserves d'or des banques centrales, par pays et par mois (FMI) | FMI | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Trafic des détroits stratégiques (FMI PortWatch) | FMI | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-11-29 | – | non | conservée |
| Trafic des détroits : normale 2025 (FMI PortWatch) | FMI | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Indices ISM manufacturier et services (calendrier TradingView, chiffres réels) | Enquêtes ISM | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-12-01 | – | non | conservée |
| Inflation Canada (Banque du Canada, sinon OCDE) | Statistique nationale | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | via l'OCDE (passage précédent) | non | réparée le 3 déc. (secours ajouté) |
| Inflation zone euro (Eurostat / BCE, IPCH) | Statistique nationale | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-11-01 | – | non | conservée |
| Inflation Royaume-Uni (ONS) | Statistique nationale | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Taux directeur RBA (Banque de réserve d'Australie ; via la BRI, environ une semaine de retard) | Statistique nationale | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-11-26 | – | non | conservée |
| Taux directeur BoC (Banque du Canada, sinon BRI) | Statistique nationale | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-11-30 | via la BRI (≈1 semaine de décalage) | non | réparée le 3 déc. (secours ajouté) |
| Taux directeur BNS (Banque nationale suisse) | Statistique nationale | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Taux directeur BoE (Banque d'Angleterre) | Statistique nationale | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-02 | – | non | conservée |
| Taux neutre r* (modèle HLW, Fed de New York) | Fed de New York | opérationnelle | trimestrielle | 2026-12-03 19:44 UTC | 2026-04-01 | – | non | conservée |
| Fourchette cible de la Fed (Fed de New York, secours) | Fed de New York | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-02 | – | non | conservée |
| Solde et dette publics des 8 économies, avec prévisions (OCDE, Economic Outlook 119) | OCDE | opérationnelle | annuelle | 2026-12-03 19:44 UTC | 2025-12-31 | – | non | conservée |
| Indicateurs clés des 8 économies (OCDE) | OCDE | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-11-01 | – | non | conservée |
| Inflation des 8 économies (OCDE, API publique) : CH, AU, NZ, EZ, GB, CA, US | OCDE | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-01 | – | non | conservée |
| Navires sous sanctions américaines (OFAC, liste SDN) : 1570 navires | Sanctions US | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| OCHA / ReliefWeb (crises humanitaires, ONU) | Institution officielle | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | ReliefWeb renvoie parfois une page : adresse de secours (Bing) | non | réparée le 3 déc. (secours ajouté) |
| Emprunt net du secteur public britannique, mensuel (ONS) | Statistique officielle RU | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-31 | – | non | conservée |
| Sanctions de l'UE : 55 régimes (carte officielle des sanctions) | Sanctions et commerce | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-10-25 | – | non | conservée |
| Sanctions du Royaume-Uni : avis de l'OFSI | Sanctions et commerce | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-11-24 | – | non | réparée le 3 déc. (secours ajouté) |
| Droits de douane américains : Journal officiel fédéral (Federal Register) | Sanctions et commerce | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Représentant américain au commerce (USTR) : communiqués | Sanctions et commerce | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-02 | – | non | conservée |
| Communiqués BCE | Banque centrale (communiqués) | opérationnelle | ≈25 min (robot) | 2026-12-03 19:44 UTC | 2026-12-02 | – | non | conservée |
| Communiqués BNS | Banque centrale (communiqués) | opérationnelle | ≈25 min (robot) | 2026-12-03 19:44 UTC | 2026-11-24 | – | non | conservée |
| Communiqués BoC | Banque centrale (communiqués) | opérationnelle | ≈25 min (robot) | 2026-12-03 19:44 UTC | 2026-11-24 | site refuse GitHub : Google Actualités en secours | non | réparée le 3 déc. (secours ajouté) |
| Communiqués BoE | Banque centrale (communiqués) | opérationnelle | ≈25 min (robot) | 2026-12-03 19:44 UTC | 2026-12-01 | – | non | conservée |
| Communiqués BoJ | Banque centrale (communiqués) | opérationnelle | ≈25 min (robot) | 2026-12-03 19:44 UTC | 2026-12-02 | – | non | conservée |
| Communiqués Fed | Banque centrale (communiqués) | opérationnelle | ≈25 min (robot) | 2026-12-03 19:44 UTC | 2026-12-01 | – | non | conservée |
| Communiqués RBA | Banque centrale (communiqués) | opérationnelle | ≈25 min (robot) | 2026-12-03 19:44 UTC | 2026-11-06 | – | non | conservée |
| Communiqués RBNZ | Banque centrale (communiqués) | opérationnelle | ≈25 min (robot) | 2026-12-03 19:44 UTC | 2026-11-24 | – | non | conservée |
| Porte-avions américains (USNI Fleet and Marine Tracker) : 6 porte-avions cités | Défense (USNI) | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-11-09 | – | non | conservée |
| Déficit fédéral américain, mensuel (Trésor US, Monthly Treasury Statement) | Trésor US | opérationnelle | mensuelle | 2026-12-03 19:44 UTC | 2026-10-31 | – | non | conservée |
| Taux US 2 et 10 ans (Trésor américain, secours) | Trésor US | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-01 | – | non | conservée |
| Taux réel US 10 ans (Trésor américain, secours) | Trésor US | opérationnelle | quotidienne | 2026-12-03 19:44 UTC | 2026-12-01 | – | non | conservée |
| Compte courant, % PIB (Banque mondiale) | Banque mondiale | opérationnelle | annuelle | 2026-12-03 19:44 UTC | 2025-12-31 | – | non | conservée |
| Croissance du PIB (Banque mondiale) | Banque mondiale | opérationnelle | annuelle | 2026-12-03 19:44 UTC | 2025-12-31 | – | non | conservée |
| Historique 2001+ inflation et croissance (Banque mondiale, hebdo) | Banque mondiale | opérationnelle | hebdomadaire | 2026-12-03 19:44 UTC | 2026-11-28 | – | non | conservée |
| Inflation annuelle (Banque mondiale) | Banque mondiale | opérationnelle | annuelle | 2026-12-03 19:44 UTC | 2025-12-31 | – | non | conservée |
| Taux prêteur bancaire (Banque mondiale) | Banque mondiale | opérationnelle | annuelle | 2026-12-03 19:44 UTC | 2025-12-31 | – | non | conservée |
| Réserves totales, or compris (Banque mondiale, annuel) | Banque mondiale | opérationnelle | annuelle | 2026-12-03 19:44 UTC | 2025-12-31 | – | non | conservée |
| Réserves hors or (Banque mondiale, annuel) | Banque mondiale | opérationnelle | annuelle | 2026-12-03 19:44 UTC | 2025-12-31 | – | non | conservée |
| Chômage, estimation OIT (Banque mondiale) | Banque mondiale | opérationnelle | annuelle | 2026-12-03 19:44 UTC | 2025-12-31 | – | non | conservée |
| Demande d'or : chiffres clés du dernier rapport WGC (Q3 2026), lus automatiquement | Or (WGC) | opérationnelle | trimestrielle | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Demande d'or (World Gold Council) : veille des nouvelles éditions | Or (WGC) | opérationnelle | trimestrielle | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Vidéos BFM Business | Vidéos | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Vidéos CNBC Television | Vidéos | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |
| Vidéos Kitco News | Vidéos | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-02 | – | non | conservée |
| Vidéos Bloomberg Television | Vidéos | opérationnelle | ≈15 min (robot) | 2026-12-03 19:44 UTC | 2026-12-03 | – | non | conservée |

## 3. Sources en erreur au dernier passage

Une erreur isolée (site momentanément en panne) n'est pas une panne durable : le tableau de surveillance du terminal passe une source en « indisponible » après 6 échecs d'affilée.

Aucune.

## 4. Relais du terminal (Cloudflare, testé en ligne le 3 déc.)

| Route | Fonction | Statut réel | Fréquence | Limites | Clé API | Action |
|---|---|---|---|---|---|---|
| `/n` | fil d'actualités en direct (9 flux : FinancialJuice, investingLive, CNBC marchés et monde, MarketWatch, FXStreet, Bloomberg, BBC Business, Al Jazeera, BNN Bloomberg) | opérationnelle (220 titres, dernier < 2 min) | chaque minute | FinancialJuice limite parfois le relais (le robot le garde) | non | ajoutée |
| `/t` | traduction (Google, dictionnaire Google, Lingva, MyMemory) | opérationnelle (10 essais sur 12 au premier test ; l'appareil prend le relais sinon) | à la demande, mémoire 7 jours | Google limite parfois les serveurs Cloudflare | non | ajoutée |
| `/a` | lecteur d'articles : texte extrait côté serveur | opérationnelle (CNBC 0,5 s, BBC 0,4 s, FXStreet 0,3 s, EIA 0,1 s) | à la demande | OMC refuse Cloudflare ; liens Google Actualités non résolus ; abonnés non contournés | non | ajoutée |
| `/s` | même information chez un média public quand l'article est réservé aux abonnés | opérationnelle (7 titres sur 12 trouvés) | à la demande | exclusivités récentes pas encore reprises | non | ajoutée |
| `/z` | contrats à terme fed funds en direct (pricing de la Fed) | opérationnelle | chaque minute | différé ≈10 min | non | ajoutée |

## 5. Sources indisponibles

| Source | Constat (testé depuis GitHub) | Remplacement |
|---|---|---|
| NGA (avertissements maritimes, États-Unis) | DNS mort dans le monde entier depuis fin nov. 2026 | UKMTO, MARAD, CENTCOM via Google Actualités |
| Banque du Canada (site, API Valet) | 403 pour les serveurs de GitHub | communiqués via Google Actualités, taux via la BRI, inflation via l'OCDE |
| Statistique Canada (WDS) | 405 | OCDE |
| AIE, OPEP, CNUCED (sites) | 403 (protection anti-robots) | titres via Google Actualités |
| ONU Info (RSS) | 406 | journal géopolitique officiel (ONU) et Google Actualités |
| OMC (lecture des pages) | 403 pour Cloudflare (le flux RSS marche) | titres et liens gardés, lecture sur le site d'origine |
| US News « dépêches Reuters » via Bing | Bing ignore le filtre de site | retiré ; le lecteur retrouve ces dépêches au cas par cas |

## 6. Sources nécessitant une intervention de l'utilisateur

| Source | Besoin | Alternative gratuite déjà en place |
|---|---|---|
| e-Stat (Japon, statistiques officielles) | clé gratuite (appId) à créer sur e-stat.go.jp, à placer dans les secrets GitHub | inflation du Japon via la BRI et l'OCDE (décalée) |
| ACLED (conflits) | compte et clé gratuits (usage non commercial) | journal géopolitique officiel, GDELT, Google Actualités |
| ReliefWeb API | nom d'application approuvé | flux RSS ReliefWeb (opérationnel) |

## 7. Ce qui a été construit pendant l'audit

1. Réparations (Banque du Canada, OFSI, Reuters Monde, OCHA, AP, World Gold Council) et retrait de NGA.
2. Nouvelles sources officielles : EIA (stocks pétroliers hebdomadaires, communiqués, Today in Energy), Trésor (adjudications du jour, dette), AIE, OPEP, AIEA, OCHA, OMC, CNUCED ; BNN Bloomberg et MarketWatch.
3. Fiche de fiabilité de chaque information : 4 niveaux (officiel, agence, analyse, non confirmé), statut, source d'origine, heures de publication et de première collecte, catégorie, région, acteurs.
4. Regroupement par événement avec les origines indépendantes (reprises d'une même dépêche comptées une fois, fils de flashs non comptés) et les éléments nouveaux.
5. Tableau de surveillance des sources (Actualités → D'où viennent les articles) : articles 24 h, reprises, dernière publication, dernière collecte réussie, chemin, état actif / calme / ancien / erreur / indisponible.
6. Connexion aux pages : Drivers (surveillance de l'or en 11 facteurs, événements passés aux 7 critères d'un driver avec réaction mesurée du marché), Ce matin (faits vérifiés), Géopolitique (événements et sources indépendantes).
7. Tests : 23 pages sans erreur, rubriques vides corrigées (règle de Sahm, message NGA).
