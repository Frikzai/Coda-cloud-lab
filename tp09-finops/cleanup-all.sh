#!/usr/bin/env bash
# Destroys ALL stacks of the module, in reverse dependency order.
# Run it at the end of the day if you do not want to burn your Learner Lab budget.
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
for d in tp07-observabilite tp06-haute-dispo tp05-audit-securite/setup tp04-iam tp03-conteneurs tp02-terraform-socle; do
  if [ -f "$ROOT/$d/terraform.tfstate" ]; then
    echo ">>> terraform destroy dans $d"
    (cd "$ROOT/$d" && terraform destroy -auto-approve) || echo "!!! Echec dans $d : vérifie à la main dans la console"
  fi
done
echo "Terminé. Lance ./tag-audit.sh pour vérifier qu'il ne reste rien (sections 3 à 7 ; la section 2 met un moment à se vider)."
