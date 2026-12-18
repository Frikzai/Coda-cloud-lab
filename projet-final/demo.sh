#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

usage() {
  cat <<'EOF'
Usage : ./demo.sh <action>
  etat      tâches en cours et état des alarmes
  email     envoie un e-mail de test sur le topic d'astreinte
  alarme    passe l'alarme CPU en ALARM : e-mail ALARM, puis OK
  tache     arrête une tâche, ECS la remplace
  coupure   arrête tout le service (0 tâche) : site indisponible
  retablir  remet le nombre minimal de tâches
  base      état de la base et de ses sauvegardes
EOF
}

[ $# -eq 1 ] || { usage; exit 1; }
read -r cluster service topic alarm db min <<< "$(terraform output -raw demo_env)"

case "$1" in
  etat)
    aws ecs describe-services --cluster "$cluster" --services "$service" \
      --query 'services[0].{voulues:desiredCount,en_cours:runningCount,en_attente:pendingCount}' --output table
    aws cloudwatch describe-alarms --alarm-name-prefix "$cluster" --alarm-types MetricAlarm CompositeAlarm \
      --query '[MetricAlarms[].[AlarmName,StateValue], CompositeAlarms[].[AlarmName,StateValue]][]' --output table
    ;;
  email)
    aws sns publish --topic-arn "$topic" --subject "[CodaShop] Test astreinte" \
      --message "Test de la chaîne d'alerte CodaShop pendant la revue d'architecture." --query MessageId --output text
    echo "E-mail attendu en moins d'une minute."
    ;;
  alarme)
    aws cloudwatch set-alarm-state --alarm-name "$alarm" --state-value ALARM \
      --state-reason "Test astreinte pendant la revue d'architecture"
    echo "E-mail ALARM tout de suite, puis OK à la prochaine évaluation (1 à 2 min)."
    ;;
  tache)
    task=$(aws ecs list-tasks --cluster "$cluster" --service-name "$service" --query 'taskArns[0]' --output text)
    aws ecs stop-task --cluster "$cluster" --task "$task" --reason demo --query 'task.taskArn' --output text
    echo "ECS relance une tâche ; l'autre continue de servir le site."
    ;;
  coupure)
    aws ecs update-service --cluster "$cluster" --service "$service" --desired-count 0 \
      --query 'service.desiredCount' --output text
    echo "Site indisponible dans quelques secondes. Pour rétablir : ./demo.sh retablir"
    ;;
  retablir)
    aws ecs update-service --cluster "$cluster" --service "$service" --desired-count "$min" \
      --query 'service.desiredCount' --output text
    echo "Tâches en démarrage : site de retour en 1 à 2 min."
    ;;
  base)
    aws rds describe-db-instances --db-instance-identifier "$db" \
      --query 'DBInstances[0].{etat:DBInstanceStatus,zone:AvailabilityZone,multi_az:MultiAZ,chiffree:StorageEncrypted,retention_jours:BackupRetentionPeriod,restaurable_jusqua:LatestRestorableTime}' \
      --output table
    aws rds describe-db-snapshots --db-instance-identifier "$db" --snapshot-type automated \
      --query 'DBSnapshots[].{snapshot:DBSnapshotIdentifier,date:SnapshotCreateTime,etat:Status}' --output table
    ;;
  *)
    usage
    exit 1
    ;;
esac
