#!/usr/bin/env bash
# Publie des fichiers de data/ sur la branche « data » (étape 3b, 29 nov. 2026).
# La branche data ne contient que les données et n'a qu'UN seul commit, réécrit à chaque publication :
# le dépôt n'accumule plus 5 Mo par passage. Chaque workflow ne remplace que SES fichiers, les autres sont gardés.
# Deux workflows peuvent publier en même temps (robot de données, analyste IA) : l'envoi est protégé par
# --force-with-lease (refusé si la branche a changé entre-temps) puis recommencé à partir de la nouvelle version.
# Usage : scripts/publish_data.sh "message" fichier1.json fichier2.json …   (noms de fichiers dans data/)
set -u
msg="$1"; shift
pub=$(mktemp -d)
for f in "$@"; do [ -f "data/$f" ] && cp "data/$f" "$pub/"; done
if [ -z "$(ls -A "$pub")" ]; then echo "Rien à publier"; exit 0; fi
export GIT_INDEX_FILE="$pub/.index"
for i in 1 2 3 4 5 6; do
  rm -f "$GIT_INDEX_FILE"
  if git fetch -q origin data 2>/dev/null; then
    base=$(git rev-parse FETCH_HEAD)
    git read-tree "$base"
    lease="--force-with-lease=refs/heads/data:$base"
  else
    base=""
    git read-tree --empty
    lease="--force-with-lease=refs/heads/data:"
  fi
  for f in "$pub"/*.json; do
    blob=$(git hash-object -w "$f")
    git update-index --add --cacheinfo 100644,"$blob","data/$(basename "$f")"
  done
  # 8 déc. 2026 : data/version.json = empreinte de chaque fichier publié ; le site ne relit que les fichiers qui ont changé
  vj="$pub/.version.json"
  git ls-tree "$(git write-tree)" data/ | awk '$4 != "data/version.json" { sub("^data/", "", $4); printf "%s\"%s\": \"%s\"", (n++ ? ", " : ""), $4, substr($3, 1, 12) } END { print "" }' | { read -r body; printf '{"f": {%s}}\n' "$body"; } > "$vj"
  git update-index --add --cacheinfo 100644,"$(git hash-object -w "$vj")","data/version.json"
  tree=$(git write-tree)
  if [ -n "$base" ] && [ "$tree" = "$(git rev-parse "$base^{tree}")" ]; then echo "Rien de nouveau"; exit 0; fi
  commit=$(echo "$msg" | git commit-tree "$tree")   # commit sans parent : la branche ne garde pas d'historique
  if git push -q $lease origin "$commit:refs/heads/data"; then echo "Publié sur la branche data"; exit 0; fi
  echo "Branche data modifiée entre-temps, nouvel essai ($i)"; sleep $((3 + i * 2))
done
echo "Publication sur la branche data impossible"; exit 1
