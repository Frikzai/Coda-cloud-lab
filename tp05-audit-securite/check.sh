#!/usr/bin/env bash
# -----------------------------------------------------------------------------
# TP5 - Control script for the "Legacy App" security audit
# Usage: ./check.sh <first_name> [region]
# Shows the status of each control: [CORRIGÉ] when remediated, [OUVERT] otherwise.
# -----------------------------------------------------------------------------
set -uo pipefail

STUDENT="${1:?Usage: ./check.sh <prenom> [region]}"
export AWS_DEFAULT_REGION="${2:-us-east-1}"
ACCOUNT=$(aws sts get-caller-identity --query Account --output text) || { echo "Identifiants AWS invalides (session Learner Lab expirée ?)"; exit 1; }
NAME="codashop-legacy-${STUDENT}"
BUCKET="${NAME}-${ACCOUNT}"
DONE=0
TOTAL=0

ok()   { echo -e "  \e[32m[CORRIGÉ]\e[0m $1"; DONE=$((DONE + 1)); TOTAL=$((TOTAL + 1)); }
ko()   { echo -e "  \e[31m[OUVERT ]\e[0m $1"; TOTAL=$((TOTAL + 1)); }
check() { if eval "$2"; then ok "$1"; else ko "$1"; fi; }

INSTANCE=$(aws ec2 describe-instances \
  --filters "Name=tag:Project,Values=codashop-legacy" "Name=tag:Owner,Values=${STUDENT}" "Name=instance-state-name,Values=pending,running,stopping,stopped" \
  --query 'Reservations[].Instances[].InstanceId' --output text | awk '{print $1}')
SG=$(aws ec2 describe-security-groups --filters "Name=group-name,Values=${NAME}-sg" \
  --query 'SecurityGroups[0].GroupId' --output text 2>/dev/null)

echo "=== Audit Legacy App - ${STUDENT} (${ACCOUNT}) ==="
echo "Instance : ${INSTANCE:-aucune}   SG : ${SG:-aucun}"
echo

# 1. Public S3 bucket
check "S3 : le bucket de sauvegardes n'est plus public" \
  '[ "$(aws s3api get-bucket-policy-status --bucket "$BUCKET" --query PolicyStatus.IsPublic --output text 2>/dev/null)" != "True" ]'

# 2. Overly permissive security group
if [ -n "${SG}" ] && [ "${SG}" != "None" ]; then
check "Réseau : SSH (22) n'est plus ouvert à 0.0.0.0/0" \
  '[ -z "$(aws ec2 describe-security-groups --group-ids "$SG" --query "SecurityGroups[0].IpPermissions[?FromPort<=\`22\` && ToPort>=\`22\`].IpRanges[] | [?CidrIp==\`0.0.0.0/0\`].CidrIp" --output text 2>/dev/null)" ]'
check "Réseau : MySQL (3306) n'est plus exposé sur Internet" \
  '[ -z "$(aws ec2 describe-security-groups --group-ids "$SG" --query "SecurityGroups[0].IpPermissions[?FromPort<=\`3306\` && ToPort>=\`3306\`].IpRanges[] | [?CidrIp==\`0.0.0.0/0\`].CidrIp" --output text 2>/dev/null)" ]'
else
  echo "  (security group ${NAME}-sg introuvable : contrôles réseau ignorés)"
fi

if [ -n "${INSTANCE}" ]; then
  # 3. Secret in user data
  UD=$(aws ec2 describe-instance-attribute --instance-id "$INSTANCE" --attribute userData --query UserData.Value --output text 2>/dev/null) || UD="ERREUR"
  check "Secrets : plus de mot de passe en clair dans le user-data" \
    '[ "$UD" != "ERREUR" ] && ! (printf %s "$UD" | base64 -d 2>/dev/null | grep -q "DB_PASSWORD")'

  # 4. Unencrypted volumes
  check "Chiffrement : tous les volumes EBS de l'instance sont chiffrés" \
    '[ -z "$(aws ec2 describe-volumes --filters Name=attachment.instance-id,Values="$INSTANCE" --query "Volumes[?Encrypted==\`false\`].VolumeId" --output text)" ]'

  # 6. IMDSv1
  check "Instance : IMDSv2 obligatoire (http_tokens=required)" \
    '[ "$(aws ec2 describe-instances --instance-ids "$INSTANCE" --query "Reservations[0].Instances[0].MetadataOptions.HttpTokens" --output text)" = "required" ]'
else
  echo "  (instance legacy introuvable : contrôles 3, 4 et 6 ignorés - l'as-tu remplacée ? Tag Project=codashop-legacy / Owner=${STUDENT} requis)"
fi

# 5. Plaintext SSM parameter
check "Secrets : le mot de passe DB est stocké en SecureString" \
  '[ "$(aws ssm describe-parameters --parameter-filters "Key=Name,Values=/${NAME}/db/password" --query "Parameters[0].Type" --output text)" = "SecureString" ]'

# 7. Log retention
check "Exploitation : le log group /legacy a une rétention définie" \
  '[ "$(aws logs describe-log-groups --log-group-name-prefix "/legacy/${NAME}" --query "logGroups[0].retentionInDays" --output text)" != "None" ]'

echo
echo "Contrôles corrigés : ${DONE} / ${TOTAL}"
