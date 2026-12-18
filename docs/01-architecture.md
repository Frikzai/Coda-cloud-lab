# 01 - Architecture de CodaShop v1.0

Équipe : ... | Date : vendredi 18/12 (plateforme finale)

## Schéma

```mermaid
flowchart TB
  U(["Clients · navigateur"])
  DEV(["Codespace<br/>terraform apply"])

  subgraph VPC["VPC 10.10.0.0/16"]
    IGW["Internet Gateway"]
    ALB["Application Load Balancer<br/>:80 · health check GET /"]
    subgraph A["us-east-1a"]
      subgraph SA["public-a 10.10.0.0/24"]
        TA["Tâche Fargate CodaShop<br/>Apache + PHP · 0,25 vCPU"]
      end
      PA["private-a 10.10.10.0/24"]
    end
    DB[("RDS MySQL · db.t3.micro · subnets privés<br/>SG base : 3306 depuis les tâches<br/>sauvegardes 7 j")]
    subgraph B["us-east-1b"]
      subgraph SB["public-b 10.10.1.0/24"]
        TB["Tâche Fargate CodaShop<br/>Apache + PHP · 0,25 vCPU"]
      end
      PB["private-b 10.10.11.0/24"]
    end
  end

  subgraph R["Services régionaux"]
    SVC["Service ECS · LabRole<br/>2 à 4 tâches · CPU 50 %<br/>circuit breaker"]
    ECR[("ECR<br/>image CodaShop")]
    CW["CloudWatch<br/>logs 7 j · dashboard<br/>4 alarmes + 1 composite"]
    SNS["SNS<br/>e-mail d'astreinte"]
    KMS["Clé KMS<br/>rotation"]
    S3[("S3 versionné<br/>TLS obligatoire")]
    SM[("Secrets Manager<br/>mot de passe base")]
  end

  U -->|"HTTP :80"| IGW
  IGW -->|"SG alb : ouvert à Internet"| ALB
  ALB -->|"SG tâches : ALB seulement"| TA
  ALB --> TB
  VPC -.- SVC
  VPC -.-> ECR
  VPC -.->|"logs, métriques"| CW
  DEV -->|"push"| ECR
  CW -->|"alarme"| SNS
  KMS -.->|"chiffre"| S3
  KMS -.->|"chiffre"| SM

  linkStyle 0,1,2,3 stroke:#ff4a1c,stroke-width:3px
  linkStyle 8 stroke:#c62828,stroke-width:2px
```

En orange, le trajet d'un client ; en rouge, l'alerte ; en pointillés, le trafic de service : gestion des tâches, pull de l'image, logs et métriques, chiffrement. La base RDS, dans les subnets privés, n'accepte que les tâches sur le port 3306. Tout est décrit dans Terraform : le réseau dans `tp02-terraform-socle/`, le reste dans `projet-final/`. Lancé depuis le Codespace, `terraform apply` construit aussi l'image et la pousse dans ECR.

## Le trajet d'une requête

1. **Entrée** : le client appelle le nom DNS de l'ALB sur le port 80, par l'Internet Gateway du VPC. Le security group de l'ALB est le seul ouvert à Internet.
2. **Choix de la tâche** : l'ALB envoie la requête à une tâche saine, dans l'une ou l'autre zone. Il teste la vraie page `GET /` de chaque tâche toutes les 10 s : après 2 échecs de suite, la tâche ne reçoit plus rien (≈ 20 s).
3. **Arrivée dans la tâche** : le security group des tâches n'accepte que celui de l'ALB. L'IP publique d'une tâche ne sert qu'à sortir (tirer l'image, envoyer les logs) : personne ne peut l'appeler en direct, et il n'y a pas de SSH.
4. **Réponse** : Apache et PHP génèrent la page, qui repart par l'ALB. La ligne de log part dans CloudWatch Logs (7 jours de rétention).
5. **Surveillance** : CloudWatch suit requêtes, erreurs 5xx, latence p95 et CPU. Une alarme publie sur SNS, qui envoie un e-mail à l'astreinte. Au-dessus de 50 % de CPU moyen, le service ECS ajoute des tâches, jusqu'à 4.

Si une tâche ou une zone tombe, l'ALB n'envoie plus de trafic vers elle et le service ECS relance une tâche : détail et mesures dans `03-resilience.md`.

## Composants

Tous les noms commencent par `codashop-<prénom>` (compte « prod »).

| Composant | Nom / identifiant | Rôle | Code |
|---|---|---|---|
| VPC | `…-vpc`, 10.10.0.0/16 | Réseau isolé, 2 zones de disponibilité | `tp02-terraform-socle/` |
| Subnets | `…-public-us-east-1a/b` (10.10.0.0/24, 10.10.1.0/24), `…-private-us-east-1a/b` (10.10.10.0/24, 10.10.11.0/24) | Publics : ALB et tâches. Privés : base RDS, sans route Internet | `tp02-terraform-socle/` |
| Route tables | `…-rt-public` (0.0.0.0/0 → IGW) ; table principale pour les privés (local seulement) | Seuls les subnets publics sortent sur Internet | `tp02-terraform-socle/` |
| Security groups | `…-prod-alb-sg` : 80 depuis Internet, sortie vers les tâches seulement. `…-prod-tasks-sg` : 80 depuis l'ALB seulement | Moindre privilège : aucune tâche joignable en direct, pas de SSH | `reseau.tf` |
| Load balancer | `…-prod-alb`, target group `…-prod-tg` (cibles IP, health check sur `/`) | Point d'entrée unique, répartit sur les 2 AZ | `alb.tf` |
| Calcul | Cluster `…-prod`, service `…-prod-web` : 2 à 4 tâches Fargate (0,25 vCPU, 512 Mo), auto-scaling sur CPU 50 % | Sert CodaShop, remplace toute tâche en échec | `ecs.tf` |
| Image | Dépôt ECR `…-prod`, scan à chaque push, étiquette = empreinte du site | Image privée construite par `tp03-conteneurs/Dockerfile` à chaque `apply` où le site change | `image.tf`, `ecs.tf` |
| Supervision | Topic SNS `…-prod-alerts`, 4 alarmes + 1 composite (`…-site-indisponible`), dashboard `…-prod-ops` | Alerte par e-mail ; 4 signaux d'or | `supervision.tf` |
| Données | Bucket S3 versionné chiffré par clé KMS dédiée (TLS obligatoire), secret Secrets Manager | Données et secrets hors du code | `donnees.tf` |
| Base de données | Instance `…-prod-db` : RDS MySQL 8.0, db.t3.micro, 20 Go gp3 chiffrés par la clé KMS, une zone ; SG `…-prod-db-sg` (3306 depuis les tâches) | Base de la boutique ; sauvegardes automatiques 7 jours, restauration à un instant donné ; versions S3 anciennes gardées 30 jours | `base.tf` |

## Choix et justifications

| Choix | Pourquoi | Alternative écartée |
|---|---|---|
| 2 zones de disponibilité | Une panne d'instance ou de zone ne coupe pas le site : l'ALB envoie le trafic à la zone saine | 1 zone : moins cher, mais un seul point de panne |
| Subnets privés dès le départ | La base RDS s'y installe sans refaire le réseau ; changer le découpage d'un VPC en production impose une migration | Les créer plus tard |
| Base RDS dans une seule zone | ≈ 15 $/mois ; les sauvegardes automatiques (7 jours, restauration à 5 min près) couvrent la perte de la base | Multi-AZ : bascule automatique en 1 à 2 min, environ le double du prix ; à activer avant d'y enregistrer des commandes |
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
cd ../projet-final && terraform init && terraform apply
```

Le même `apply` construit l'image CodaShop (site du TP2, `tp03-conteneurs/Dockerfile`), la pousse dans ECR et la déploie (`projet-final/image.tf`) : Docker doit tourner là où l'on lance Terraform. L'étiquette de l'image est une empreinte du site et du Dockerfile : sans modification, rien n'est reconstruit ; un fichier modifié dans `tp02-terraform-socle/site` donne une nouvelle image au prochain `apply`.

Le changement d'image est un rolling update : ECS démarre les nouvelles tâches avant d'arrêter les anciennes, et revient seul à l'image précédente si les nouvelles ne démarrent pas (circuit breaker).

La base ajoute environ 10 min à la création et quelques minutes au `destroy`.

Durée mesurée d'un `destroy` + `apply` complet : ... min.
