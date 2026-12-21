#!/usr/bin/env bash
# Surveillant des passages (étape 6 du plan, 8 déc. 2026), lancé par les relais des workflows.
# 1. Un passage resté « en file d'attente » plus de 30 min est annulé : sinon le relais croit qu'un passage attend
#    et ne relance plus rien (la chaîne s'arrête, c'est ce qui a bloqué l'analyste IA 4 h le 7 déc.).
# 2. Si l'analyste IA n'a fini aucun passage depuis 6 h, un passage est demandé (21 déc. 2026 : il ne passe plus que s'il a du travail).
# Chaque action est signalée sur le téléphone (ntfy), au plus une fois par heure pour le même problème.
# Utilise seulement le jeton temporaire du workflow (GH_TOKEN = github.token). Ne fait jamais échouer le relais.
set -u
REPO="${GITHUB_REPOSITORY:?}"
NTFY="https://ntfy.sh/macroforex-geo-k7q2v9"
now=$(date -u +%s)
minute=$(date -u +%M)
alerte() { # $1 titre, $2 texte
  curl -s -m 20 -H "Title: $1" -H "Tags: hourglass" -d "$2" "$NTFY" >/dev/null || true
}
for wf in update-data.yml ai-analyst.yml; do
  for st in queued pending waiting requested; do
    gh run list -R "$REPO" -w "$wf" -s "$st" -L 20 --json databaseId,createdAt \
      --jq '.[] | "\(.databaseId) \(.createdAt)"' 2>/dev/null | while read -r id created; do
      [ -z "$id" ] && continue
      age=$(( (now - $(date -u -d "$created" +%s)) / 60 ))
      if [ "$age" -ge 30 ]; then
        # 12 déc. 2026 : un passage « zombie » refuse l'annulation normale (resté en file d'attente du 7 au 12 déc.) : annulation forcée
        if gh run cancel "$id" -R "$REPO" >/dev/null 2>&1 || gh api -X POST "repos/$REPO/actions/runs/$id/force-cancel" >/dev/null 2>&1; then
          echo "Passage $id de $wf bloqué ($st) depuis $age min : annulé"
          alerte "Terminal : passage bloqué annulé" "$wf : un passage attendait depuis $age min ($st). Il a été annulé et le suivant sera relancé."
        fi
      fi
    done
  done
done
# 12 déc. 2026 : robot des données. Si rien n'a été publié depuis 2 h (4 h le week-end), un passage est demandé et le téléphone prévenu.
gen=$(curl -s -m 20 "https://raw.githubusercontent.com/$REPO/data/data/macro.json" | python3 -c "import json,sys; print(json.load(sys.stdin).get('generated',''))" 2>/dev/null || echo "")
if [ -n "$gen" ]; then
  age=$(( (now - $(date -u -d "$gen" +%s)) / 60 ))
  lim=120; [ "$(date -u +%u)" -ge 6 ] && lim=240
  echo "Robot des données : dernière publication il y a $age min (limite $lim)"
  if [ "$age" -ge "$lim" ]; then
    busy=0
    for st in queued pending waiting requested in_progress; do
      k=$(gh run list -R "$REPO" -w update-data.yml -s "$st" --json createdAt --jq '[.[] | select((now - (.createdAt | fromdateiso8601)) < 1800)] | length' 2>/dev/null || echo 0)
      busy=$((busy + ${k:-0}))
    done
    if [ "$busy" -eq 0 ]; then
      gh workflow run update-data.yml -R "$REPO" --ref main >/dev/null 2>&1 && echo "Passage du robot demandé"
      if [ "${minute#0}" -lt 15 ]; then
        alerte "Terminal : robot en retard" "Aucune donnée publiée depuis $((age / 60)) h $((age % 60)) min. Un passage vient d'être relancé automatiquement."
      fi
    fi
  fi
fi
# analyste IA : dernier passage terminé
last=$(gh run list -R "$REPO" -w ai-analyst.yml -s completed -L 1 --json createdAt --jq '.[0].createdAt' 2>/dev/null || echo "")
if [ -n "$last" ] && [ "$last" != "null" ]; then
  age=$(( (now - $(date -u -d "$last" +%s)) / 60 ))
  echo "Analyste IA : dernier passage terminé il y a $age min"
  if [ "$age" -ge 360 ]; then
    busy=0
    for st in queued pending waiting requested in_progress; do
      k=$(gh run list -R "$REPO" -w ai-analyst.yml -s "$st" --json databaseId --jq length 2>/dev/null || echo 0)
      busy=$((busy + ${k:-0}))
    done
    if [ "$busy" -eq 0 ]; then
      gh workflow run ai-analyst.yml -R "$REPO" --ref main >/dev/null 2>&1 && echo "Passage de l'analyste IA demandé"
      if [ "$age" -ge 720 ] && [ "${minute#0}" -lt 15 ]; then
        alerte "Terminal : analyste IA arrêté" "Aucun passage de l'analyste IA depuis $((age / 60)) h. Un passage vient d'être relancé."
      fi
    fi
  fi
fi
exit 0
