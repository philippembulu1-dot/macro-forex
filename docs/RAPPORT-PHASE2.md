# Rapport : phase 2 des sources (7 décembre 2026)

Chaque statut vient d'un **vrai appel depuis GitHub** : sonde (branche `sonde-rapport`) puis passage du robot du 7 déc. 10:50 UTC (champ `sources` de `data/macro.json`). Rien n'est déclaré opérationnel sans relevé réussi.

| Source | Intégration | Test réel (GitHub) | Statut | Action nécessaire |
|---|---|---|---|---|
| Banque du Canada, API Valet | taux directeur et décisions, inflation (IPC, médiane, tronquée), USD/CAD, taux à 2 et 10 ans | 200, robot ok (taux au 3 déc., USD/CAD au 4 déc., IPC d'octobre) | opérationnel | aucune (la BRI, l'OCDE et Google Actualités restent en secours) |
| Chine, NBS | IPC, PPI, PMI manufacturier et non manufacturier officiels, production industrielle, ventes au détail, investissement, relevés dans le texte des communiqués officiels | 200 (pages lentes : 3 à 8 s), robot ok, 7 indicateurs sur 7 | opérationnel | commerce extérieur : publié par les Douanes (GACC), pas encore couvert ; l'interface de données du NBS refuse GitHub (403) |
| World Gold Council : prime ou décote Inde et Chine | série quotidienne, mise à jour chaque semaine, en USD par once, Inde et Chine séparées, date de la dernière donnée et date de collecte | 200, robot ok (dernière donnée 4 déc.) | opérationnel | aucune ; le fichier Excel est refusé (403) mais l'interface publique suffit |
| World Gold Council : ETF or | flux hebdomadaires et mensuels par région, en tonnes et en USD | 200, robot ok (semaine close le 27 nov.) | opérationnel (hebdomadaire) | flux quotidiens par fonds : aucune source gratuite fiable trouvée |
| S&P Global PMI | date, titre et lien des communiqués (zone euro, Royaume-Uni, Chine privé) | 200, robot ok | partiellement opérationnel | le communiqué est un PDF et le calendrier ne donne pas le chiffre réel : le chiffre est affiché « – » ; les données détaillées sont sous licence |
| UKHO, avis de navigation | avis en vigueur (référence, heure, zone, type) | 200, robot ok | opérationnel | couvre seulement l'Atlantique Nord-Est et les côtes britanniques |
| NGA, avis de navigation (monde) | collecteur remis en essai | 503 (maintenance) | indisponible pour l'instant | aucune : le robot réessaie à chaque passage |
| MARAD | — | 403 (refuse GitHub) | indisponible en direct | titres via Google Actualités (déjà en place) |
| OMC, actualités | texte des communiqués récupéré par le robot pour le lecteur (les pages refusent le relais Cloudflare) | 200, robot ok (8 textes sur 8) | opérationnel | aucune |
| OMC, API statistique | connecteur prêt (exportations mondiales de marchandises) | 401 sans clé | en attente de clé | créer le secret `WTO_API_KEY` |
| e-Stat (Japon) | connecteur prêt (IPC, série 0003427113 à confirmer à réception de la clé) | 200 sans clé = erreur d'authentification | en attente de clé | créer le secret `ESTAT_APP_ID` |
| ACLED | connecteur prêt (jeton OAuth, décomptes agrégés par pays et type, sans redistribuer les événements bruts) | 403 sans jeton | en attente de clé | créer `ACLED_EMAIL` et `ACLED_PASSWORD`, et vérifier vos droits d'usage chez ACLED |
| LBMA | lien vers la publication officielle seulement | 403 | licence nécessaire | licence LBMA si vous voulez les prix intégrés |
| AIE (chiffres du rapport pétrole) | titres seulement (Google Actualités) | 403 (protection anti-robots) | licence nécessaire | données détaillées payantes ; pas de contournement |
| OPEP (chiffres du rapport mensuel) | titres seulement (Google Actualités) | 403 (protection anti-robots) | indisponible | aucune solution autorisée sans contourner la protection |

## Secrets à créer dans GitHub (Settings → Secrets and variables → Actions → New repository secret)

| Nom du secret | Où l'obtenir | Ce qu'il active |
|---|---|---|
| `ESTAT_APP_ID` | compte gratuit sur e-stat.go.jp, puis « Application ID » | IPC officiel du Japon |
| `ACLED_EMAIL` | adresse du compte ACLED | conflits (avec le secret suivant) |
| `ACLED_PASSWORD` | mot de passe du compte ACLED | conflits |
| `WTO_API_KEY` | compte gratuit sur apiportal.wto.org, puis clé d'abonnement | statistiques de commerce de l'OMC |

Ne jamais écrire ces valeurs dans le chat ni dans le code. Le robot les lit seulement comme variables d'environnement ; sans elles, le connecteur reste « en attente de clé » sans gêner les autres.

## Réponses aux questions

- **Désormais disponible** : Banque du Canada officielle, statistiques chinoises officielles, prime de l'or en Inde et en Chine (World Gold Council), flux des ETF or par région, avis UKHO, texte des communiqués de l'OMC, dates et liens des PMI S&P.
- **Données retardées par nature** : statistiques mensuelles (date = mois mesuré), primes WGC (mise à jour chaque semaine), flux ETF (hebdomadaires).
- **Clé nécessaire** : e-Stat, ACLED, OMC (API).
- **Licence nécessaire** : LBMA, données détaillées de l'AIE et de S&P Global.
- **Non automatisable sans contourner une protection** : chiffres des rapports de l'OPEP et de l'AIE, MARAD.
- **Problèmes restants** : NGA en maintenance ; chiffres PMI européens non disponibles gratuitement ; commerce extérieur chinois non couvert ; instantané quotidien sur `main` réparé et vérifié le 7 déc. (premier depuis le 2 déc.).
