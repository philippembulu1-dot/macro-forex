# Charte visuelle du terminal (29 nov. 2026)

Validée par l'utilisateur à partir de la vue d'analyse des indicateurs, inspirée de la finition de FXOS (fxos.trade).
**Tout nouvel élément du site suit cette charte.** Le code de référence est la vue d'analyse (`openAna`, `anaChart` dans `src/app.js`, classes `.ana*` dans `styles/app.css`) et la couche « Charte » à la fin de `styles/app.css`.

## Couleurs
| Rôle | Valeur |
|---|---|
| Fond de page | `#050505` (noir, un halo orangé discret en haut seulement) |
| Carte | dégradé `#121110` → `#0b0a09`, bord `#26231e` |
| Carte intérieure (chiffre, petite tuile) | `#0d0c0b` |
| Texte principal | `#f6f1e6` ; texte courant `#ddd7c9` ; secondaire `#8d877a` |
| Accent | ambre `#f2b01e` (sélection, liens d'action, prochaine date) |
| Hausse / baisse | `#3fbf86` / `#e5586c` (réservés au sens d'un chiffre) |
| Pays | USD `#f2b01e`, EUR `#5aa9e6`, GBP `#e0607e`, JPY `#c084fc`, CHF `#ef4444`, AUD `#34d399`, CAD `#fb923c`, NZD `#94a3b8` (`ANA_COL`) |

## Typographie
- IBM Plex Sans pour les titres et les phrases (titres en minuscules normales, jamais en majuscules espacées).
- IBM Plex Mono pour **les chiffres** (valeurs, pourcentages, dates courtes) et les petites étiquettes de chiffres clés.
- Un seul grand chiffre par bloc (le plus important), le reste en taille normale.

## Formes
- Cartes : rayon 20 px (16 px sur téléphone), marge intérieure 20-22 px, ombre douce vers le bas, pas d'effet de verre ni de lueur.
- Tuiles et petites cartes : rayon 14 px.
- Boutons : rayon 6 px ; pastilles (choix multiple) : rayon complet, point de couleur + nom + valeur.
- Choix exclusif (période, pays, unité) : **contrôle segmenté en piste** (fond `#161512`, option choisie en clair `#f6f1e6`).

## Graphiques (uPlot, fonction `anaChart`)
- Pas de légende séparée : **étiquette colorée au bout de chaque courbe** avec la valeur, pointillé sur la dernière valeur.
- Info-bulle au survol (date + valeurs), redessin automatique quand la taille change (net en HD / 4K).
- Courbe principale plus épaisse avec points ; comparaisons plus fines ; consensus en tirets gris.
- Barres de surprises : vert au-dessus, rouge en dessous, depuis zéro.

## Contenu
- Chaque bloc : titre court + une phrase grise qui dit comment le lire.
- Une phrase de lecture automatique en français simple quand c'est utile.
- Toute donnée garde sa date et sa source (règles 2 et 3 du cahier des charges).
