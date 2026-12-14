# 01 - Architecture du socle CodaShop

Équipe : ... | Date : mardi 15/12

## Schéma

Un schéma ASCII, ou une image dans `docs/img/` (export de draw.io, capture de la console VPC…).

```
Internet
   │
  IGW
   │
VPC 10.10.0.0/16
├── public-a  10.10.0.0/24  (us-east-1a)  ── EC2 web (SG : 80 tout le monde, 22 admin)
├── public-b  10.10.1.0/24  (us-east-1b)
├── private-a 10.10.10.0/24
└── private-b 10.10.11.0/24
```

## Composants

| Composant | Nom / identifiant | Rôle |
|---|---|---|
| VPC | | |
| Subnets | | |
| Route tables | | |
| Security groups | | |
| Instance(s) | | |

## Choix et justifications

| Choix | Pourquoi | Alternative écartée |
|---|---|---|
| 2 zones de disponibilité | | |
| Subnets privés dès le départ | | |
| IMDSv2 obligatoire, disque chiffré | | |
| Rôle `LabInstanceProfile` plutôt que des clés | | |

## Déploiement

```bash
cd tp02-terraform-socle
terraform init && terraform plan -out tfplan && terraform apply tfplan
terraform output web_url
```

Durée mesurée d'un `destroy` + `apply` complet : ... min.
