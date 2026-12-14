#!/usr/bin/env bash
# TP9 - Waste hunt: untagged, orphaned or oversized resources
# Usage: ./tag-audit.sh [region]
set -uo pipefail
export AWS_DEFAULT_REGION="${1:-us-east-1}"

# Resources that belong to the Learner Lab itself (monitoring of your account): ignored
LAB_INFRA='rule/voc-|:rule/MonitoringRule|:rule/resourceFunctionRule|[Rr]edshift|function:(MainMonitoringFunction|RoleCreationFunction|ModLabRole)|cloudformation:.*:stack/c[0-9]'

echo "=== 1. Ressources SANS tag Project (qui paie ?) ==="
aws resourcegroupstaggingapi get-resources --query 'ResourceTagMappingList[?!(Tags[?Key==`Project`])].ResourceARN' --output text | tr '\t' '\n' | grep -Ev "$LAB_INFRA" | sed 's/^/  /'

echo; echo "=== 2. Répartition par tag Project ==="
aws resourcegroupstaggingapi get-resources --tag-filters Key=Project --query 'ResourceTagMappingList[].Tags[?Key==`Project`].Value[]' --output text | tr '\t' '\n' | sort | uniq -c

echo; echo "=== 3. Volumes EBS orphelins (payés mais non attachés) ==="
aws ec2 describe-volumes --filters Name=status,Values=available --query 'Volumes[].[VolumeId,Size,VolumeType,CreateTime]' --output table

echo; echo "=== 4. IP élastiques non associées (facturées !) ==="
aws ec2 describe-addresses --query 'Addresses[?AssociationId==`null`].[PublicIp,AllocationId]' --output table

echo; echo "=== 5. Adresses IPv4 publiques en cours (0,005 \$/h chacune depuis 2024) ==="
aws ec2 describe-network-interfaces --query 'length(NetworkInterfaces[?Association.PublicIp!=`null`])' --output text

echo; echo "=== 6. Instances en marche et leur CPU moyen sur 24 h ==="
for i in $(aws ec2 describe-instances --filters Name=instance-state-name,Values=running --query 'Reservations[].Instances[].InstanceId' --output text); do
  TYPE=$(aws ec2 describe-instances --instance-ids "$i" --query 'Reservations[0].Instances[0].InstanceType' --output text)
  CPU=$(aws cloudwatch get-metric-statistics --namespace AWS/EC2 --metric-name CPUUtilization \
        --dimensions Name=InstanceId,Value="$i" --statistics Average --period 86400 \
        --start-time "$(date -u -d '-1 day' +%Y-%m-%dT%H:%M:%SZ)" --end-time "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
        --query 'Datapoints[0].Average' --output text)
  [ "$CPU" = "None" ] && CPU="n/a (pas encore de données)" || CPU="$(printf '%.1f' "$CPU") %"
  echo "  $i  $TYPE  CPU moyen 24 h : ${CPU}"
done

echo; echo "=== 7. Snapshots de plus de 7 jours ==="
aws ec2 describe-snapshots --owner-ids self --query "Snapshots[?StartTime<='$(date -u -d '-7 days' +%Y-%m-%d)'].[SnapshotId,VolumeSize,StartTime]" --output table
