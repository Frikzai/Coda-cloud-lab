# 05 - Coûts de la plateforme CodaShop

Équipe : ... | Date : vendredi 18/12 | Source : tarifs publics us-east-1, mois de 730 h, à confirmer sur calculator.aws (lien : ...)

## Audit des ressources (tag-audit.sh)

Résultat de `tp09-finops/tag-audit.sh` sur le compte « prod » : ... ressources sans tag `Project`, ... adresses IPv4 publiques.

| Ressource | Constat | Coût mensuel estimé | Action (supprimer, redimensionner, planifier, garder) |
|---|---|---|---|
| ALB + ASG du TP6 (2 × t3.micro, monitoring détaillé, 4 IPv4) | Doublon : remplacé par Fargate derrière l'ALB du projet final | ≈ 52 $ | Supprimer (`terraform destroy` dans `tp06-haute-dispo`) |
| Alarmes et topic SNS du TP7 | Remplacés par la supervision du projet final | ≈ 0,40 $ | Supprimer (`terraform destroy` dans `tp07-observabilite`) |
| EC2 web du TP2 (t3.micro, IPv4, EBS 8 Go) | Plus utilisée : le site passe par l'ALB | ≈ 11,90 $ | Supprimer l'instance, garder le réseau |
| Service Fargate et dépôt ECR du TP3 (si encore présents) | Doublon | ≈ 12,70 $ | Supprimer (`terraform destroy` dans `tp03-conteneurs`) |
| ... | | | |

## Estimation mensuelle de la plateforme cible

| Brique | Détail (type, nombre, taille) | Coût mensuel |
|---|---|---|
| Calcul (EC2 / Fargate) | 2 tâches Fargate x86 de 0,25 vCPU et 0,5 Go, en continu | 18,02 $ |
| Équilibrage de charge (ALB) | 1 ALB (16,43 $) + unités de capacité à faible trafic (≈ 0,60 $) | 17,03 $ |
| Stockage (EBS, S3, snapshots) | Pas d'EBS ; image ECR ≈ 0,2 Go ; S3 < 1 Go | 0,03 $ |
| Réseau (IPv4 publiques, NAT, sortie Internet) | 4 IPv4 publiques (2 tâches, 2 nœuds d'ALB) à 0,005 $/h ; pas de NAT ; sortie < 1 Go | 14,60 $ |
| Base de données | RDS MySQL db.t3.micro, une zone (0,017 $/h) + 20 Go gp3 (2,30 $) ; sauvegardes incluses jusqu'à 20 Go | 14,71 $ |
| Supervision et journaux | 4 alarmes (0,40 $), journaux < 1 Go (≈ 0,05 $), dashboard et e-mails SNS dans la gratuité | 0,45 $ |
| Sécurité | 1 clé KMS (1 $), 1 secret (0,40 $) | 1,40 $ |
| **Total** | | **≈ 66,20 $** |

Poste le plus cher : le calcul (27 %), juste devant l'ALB (26 %), puis la base (22 %). À retenir : les 4 adresses IPv4 publiques coûtent autant que la base (22 %).

## Deux optimisations chiffrées

| Levier | Économie mensuelle attendue | Ce qu'on perd ou ce qu'on risque | Respecte le cahier des charges ? |
|---|---|---|---|
| 1. Processeurs Graviton (ARM64) : -20 % sur le prix Fargate | 3,60 $ | Rien en fonctionnement ; l'image doit être construite pour ARM64 (`docker buildx --platform linux/arm64`) et la task definition passer en `ARM64` | Oui |
| 2. Une tâche sur deux en Fargate Spot (environ -70 %, prix variable) | 6,30 $ | Une tâche Spot peut être reprise avec 2 min de préavis : le site reste servi par la tâche à la demande, avec une seule cible le temps du remplacement | Oui : il reste toujours une tâche à la demande, sur 2 AZ |

Coût mensuel après optimisation : ≈ 57,60 $ (les deux leviers cumulés, -13 %). La base en Multi-AZ ajouterait ≈ 14,70 $.
