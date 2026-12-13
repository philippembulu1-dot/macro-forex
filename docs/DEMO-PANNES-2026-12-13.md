# Démo : le robot face aux pannes (13 déc. 2026)

Banc d'essai `scripts/demo_pannes.py`. Il simule des pannes sur 5 blocs réels du robot (articles, Banque du Canada, stocks EIA, indice peur/avidité CNN, Trésor américain), soit 23 sources. Les vraies données publiées servent de « passage précédent ».

| Situation simulée | Ce qu'a fait le robot | Résultat |
|---|---|---|
| 1. Erreur 503 à la 1re demande de chaque site (17 pannes) | Nouveaux essais immédiats | 23/23 sources OK |
| 2. Banque du Canada en panne 30 s | Échec au 1er essai, puis seconde chance après une pause | 23/23, réparé |
| 3. ir.eia.gov refuse le robot (403) | Secours par la page publique www.eia.gov | 23/23 |
| 4. Page de maintenance au lieu des chiffres (CNN, Trésor) | Échec signalé. Les derniers chiffres sont gardés, rien n'est inventé. | **Défaut trouvé** : ce cas n'avait pas de seconde chance. **Corrigé** : réessayé et réparé (23/23). |
| 5. Connexions coupées et sites lents, au hasard | Nouveaux essais, puis seconde chance | 23/23 |
| 6. Internet complètement coupé | Toutes les sources en échec. Le fichier publié n'est pas remplacé et le site garde toutes les dernières données. | Rien de perdu |
| 7. Source en panne 12 passages d'affilée | Une seule alerte téléphone, puis une alerte « revenue » au retour. La licence LBMA ne déclenche pas d'alerte. | Conforme |

Passage réel sur GitHub du 13 déc. à 9 h 27 UTC, avec le nouveau code : 298 sources sur 306 OK. Les 8 restantes attendent une clé, une licence ou un secret que seul l'utilisateur peut fournir.
