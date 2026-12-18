# 01 - Architecture de CodaShop v1.0

Équipe : ... | Date : vendredi 18/12 (plateforme finale)

## Schéma

```mermaid
flowchart LR
  C["Clients"] -->|"HTTP 80"| ALB
  subgraph VPC["VPC 10.10.0.0/16 · Internet Gateway, pas de NAT"]
    ALB["ALB codashop-…-prod-alb<br/>SG : 80 depuis Internet"]
    subgraph AZA["us-east-1a"]
      TA["public-a 10.10.0.0/24<br/>tâche Fargate CodaShop"]
      PA["private-a 10.10.10.0/24<br/>réservé à la base"]
    end
    subgraph AZB["us-east-1b"]
      TB["public-b 10.10.1.0/24<br/>tâche Fargate CodaShop"]
      PB["private-b 10.10.11.0/24<br/>réservé à la base"]
    end
  end
  ALB -->|"80, SG des tâches"| TA
  ALB --> TB
  ECR[("ECR<br/>image CodaShop")] -.->|"pull"| TA & TB
  TA & TB -.->|"journaux"| CW["CloudWatch<br/>logs, 4 alarmes, dashboard"]
  CW -->|"alarme"| SNS["SNS : e-mail d'astreinte"]
  DATA[("S3 chiffré KMS + Secrets Manager<br/>(TP4)")]
```

## Composants

Tous les noms commencent par `codashop-<prénom>` (compte « prod »). Code : `tp02-terraform-socle/` (réseau), `tp04-iam/` (données), `projet-final/` (application et supervision).

| Composant | Nom / identifiant | Rôle |
|---|---|---|
| VPC | `…-vpc`, 10.10.0.0/16 | Réseau isolé, 2 zones de disponibilité |
| Subnets | `…-public-us-east-1a/b` (10.10.0.0/24, 10.10.1.0/24), `…-private-us-east-1a/b` (10.10.10.0/24, 10.10.11.0/24) | Publics : ALB et tâches. Privés : réservés à une future base |
| Route tables | `…-rt-public` (0.0.0.0/0 → IGW) ; table principale pour les privés (local seulement) | Seuls les subnets publics sortent sur Internet |
| Security groups | `…-prod-alb-sg` : 80 depuis Internet, sortie vers les tâches seulement. `…-prod-tasks-sg` : 80 depuis l'ALB seulement | Moindre privilège : aucune tâche joignable en direct, pas de SSH |
| Load balancer | `…-prod-alb`, target group `…-prod-tg` (cibles IP, health check sur `/`) | Point d'entrée unique, répartit sur les 2 AZ |
| Calcul | Cluster `…-prod`, service `…-prod-web` : 2 à 4 tâches Fargate (0,25 vCPU, 512 Mo), auto-scaling sur CPU 50 % | Sert CodaShop, remplace toute tâche en échec |
| Image | Dépôt ECR `…-prod`, scan à chaque push | Image privée construite par `tp03-conteneurs/Dockerfile` |
| Supervision | Topic SNS `…-prod-alerts`, 4 alarmes, dashboard `…-prod-ops` | Alerte par e-mail ; 4 signaux d'or |
| Données | Bucket S3 chiffré par clé KMS dédiée, secret Secrets Manager (TP4) | Données et secrets hors du code |

## Choix et justifications

| Choix | Pourquoi | Alternative écartée |
|---|---|---|
| 2 zones de disponibilité | Une panne d'instance ou de zone ne coupe pas le site : l'ALB envoie le trafic à la zone saine | 1 zone : moins cher, mais un seul point de panne |
| Subnets privés dès le départ | Prêts pour la base de données (RDS) sans refaire le réseau ; changer le découpage d'un VPC en production impose une migration | Les créer plus tard |
| IMDSv2 obligatoire, disque chiffré | Sur EC2 (TP2, TP6) : IMDSv2 bloque le vol d'identifiants par SSRF, EBS chiffré protège les disques. Sur Fargate : pas d'IMDS, stockage éphémère chiffré par défaut | IMDSv1, disques en clair |
| Rôle `LabRole` plutôt que des clés | Identifiants temporaires et renouvelés, aucun secret dans le code ni dans l'image | Clés d'accès dans l'image ou l'environnement : fuite, pas de rotation |
| ECS Fargate plutôt qu'ALB + ASG d'EC2 | Aucun serveur à patcher, pas de SSH (personne ne peut modifier une page à la main, cf. TP8), tâche remplacée en ≈ 1 min contre 2 à 4 min pour une EC2 | ALB + ASG (TP6) : plus de contrôle, mais OS à maintenir |
| Tâches en subnets publics avec IP publique | Sans NAT (≈ 33 $/mois) : les tâches tirent l'image et envoient leurs logs par leur IP publique ; le SG n'accepte que l'ALB | Subnets privés + NAT ou VPC endpoints : meilleure isolation, plus cher |
| Health check sur la vraie page `/` | Une page cassée sort la tâche du trafic ; au TP8, un `/health` statique est resté vert alors que la page était modifiée | `/health` statique |
| Tout en Terraform | `destroy` + `apply` reconstruisent la plateforme à l'identique, les écarts manuels se voient au `plan` | Console : non reproductible |

## Déploiement

Dans l'ordre (le projet final lit le VPC du TP2 par son tag `Name`) :

```bash
cd tp02-terraform-socle && terraform init && terraform apply
cd ../tp04-iam && terraform init && terraform apply
cd ../projet-final && terraform init && terraform apply
```

Le service démarre avec l'image nginx par défaut. Puis l'image CodaShop :

```bash
REPO=$(terraform output -raw ecr_repository_url)
aws ecr get-login-password | docker login --username AWS --password-stdin ${REPO%%/*}
docker build --provenance=false -t $REPO:v1 -f ../tp03-conteneurs/Dockerfile --build-arg STUDENT=$TF_VAR_student ../tp02-terraform-socle/site
docker push $REPO:v1
terraform apply -var image=$REPO:v1
```

Le changement d'image est un rolling update : ECS démarre les nouvelles tâches avant d'arrêter les anciennes, et revient seul à l'image précédente si les nouvelles ne démarrent pas (circuit breaker).

Durée mesurée d'un `destroy` + `apply` complet : ... min.
