# Répartition de l'équipe par thème

Un thème = un membre = ses fichiers Terraform + son dossier `docs/` + sa partie de la présentation + sa question du comité. Chacun ne modifie **que ses fichiers** : pas de conflit à l'intégration. Une variable ou une sortie propre à un thème se déclare dans le fichier de ce thème.

## 1. Architecture et IaC - intégrateur (compte « prod ») : ...

- **Terraform** : `versions.tf`, `variables.tf`, `outputs.tf`, `reseau.tf`, `image.tf`, `base.tf` (base RDS et sauvegardes)
- **Démo** : `demo.sh` (actions en ligne de commande) et `banc.py` (boutons et vue AWS en direct sur la dernière diapo, lancé depuis le Codespace)
- **À faire** : relire et fusionner les PR, `plan` / `apply` sur le compte « prod » (l'`apply` construit et pousse l'image CodaShop), chronométrer un `destroy` + `apply` complet
- **Doc** : `01-architecture.md`
- **Oral (2 min 30)** : le besoin, le schéma, les choix
- **Question du comité** : « destroy + apply fonctionnent ? Pourquoi Fargate ? »

## 2. Haute disponibilité et résilience - membre : ...

- **Terraform** : `alb.tf`, `ecs.tf`
- **Ajout** : `availability_zone_rebalancing = "ENABLED"` sur le service ECS (les tâches se rééquilibrent sur les 2 AZ après une panne) ; un rolling update en direct : modifier un texte de `tp02-terraform-socle/site`, puis `apply` (nouvelle image)
- **Mesures** : 3 arrêts de tâche avec la `watch_command` (requêtes perdues, durée du remplacement), médiane retenue
- **Doc** : `03-resilience.md`
- **Oral (2 min 30)** : la démo, une tâche arrêtée pendant que le site continue de répondre
- **Question du comité** : « Si une AZ ou us-east-1 tombe ? Si on supprime la base ? »

## 3. Sécurité - membre : ...

- **Terraform** : `donnees.tf` (nouveau) : les données chiffrées du TP4 dans la stack (clé KMS, bucket S3 créé par la CLI comme au TP4, bucket policy, secret). Noms en `local.name` pour ne pas entrer en conflit avec le TP4 ; le provider `random` est déjà déclaré
- **Doc** : `02-audit-securite.md`, à partir des constats de l'audit du TP5
- **Oral (1 min 30)** : security groups en chaîne, aucun SSH, rôle sans clés d'accès, chiffrement
- **Question du comité** : « Qui a accès à quoi ? Comment un nouvel admin obtient-il ses droits ? »

## 4. Observabilité et astreinte - membre : ...

- **Terraform** : `supervision.tf`
- **Ajout** : alarme composite « site indisponible » (`aws_cloudwatch_composite_alarm`) = tâches en échec ET erreurs 5xx, vers SNS
- **Mesure** : délai entre une alarme déclenchée et la réception du mail
- **Doc** : `04-postmortem.md`
- **Oral (1 min 30)** : le dashboard, les alarmes, la leçon de l'astreinte
- **Question du comité** : « Comment êtes-vous alertés la nuit ? »

## 5. FinOps - membre : ...

- **Terraform** : `finops.tf` (nouveau)
- **Ajout** : règle de cycle de vie sur le dépôt ECR `aws_ecr_repository.app` (`aws_ecr_lifecycle_policy`, garder les 5 dernières images)
- **Mesures** : `tp09-finops/tag-audit.sh` sur le compte « prod » (avec l'intégrateur), prix vérifiés sur calculator.aws
- **Doc** : `05-couts.md`
- **Oral (2 min)** : coût mensuel, poste le plus cher, 2 optimisations chiffrées, la suite
- **Question du comité** : « Combien par mois ? Que feriez-vous avec une semaine de plus ? »

## Circuit Git

1. Partir de `main` :

   ```bash
   git fetch && git switch -c feature/pf-<theme> origin/main
   ```

2. Modifier ses fichiers, puis vérifier (pas besoin de compte AWS) :

   ```bash
   cd projet-final && terraform init && terraform fmt && terraform validate
   ```

3. Committer, pousser, ouvrir une pull request vers `main`.
4. L'intégrateur relit, fusionne une PR à la fois, puis sur le compte « prod » : `git pull`, `terraform plan` (seuls les ajouts de la PR doivent apparaître), `terraform apply`.

**Échéance des PR : 12:15**, pour un `apply` complet avant 12:30.
