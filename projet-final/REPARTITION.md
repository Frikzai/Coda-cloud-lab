# Répartition de l'équipe

Une personne = un fichier Terraform + un fichier `docs/` + une partie de la présentation. Chacun ne modifie **que ses fichiers** : pas de conflit à l'intégration.

| Personne | Terraform | Ajout à coder | Doc | Présentation |
|---|---|---|---|---|
| 1 (compte « prod ») | `versions.tf`, `variables.tf`, `outputs.tf` | Intégration : revue et merge des PR, `plan` / `apply` sur le compte « prod », image CodaShop | Durée `destroy` + `apply` dans `01` | Les choix (2 min) |
| 2 | `reseau.tf` | VPC endpoint S3 de type Gateway (gratuit) sur la route table publique du TP2 (`data "aws_route_table"` par son tag `Name` `codashop-<prénom>-rt-public`) : le trafic S3 ne passe plus par Internet | `01` | Le besoin et le schéma (1 min 30) |
| 3 | `alb.tf`, `ecs.tf` | `availability_zone_rebalancing = "ENABLED"` sur le service ECS (les tâches se rééquilibrent sur les 2 AZ après une panne) ; préparer une image `v2` pour un rolling update en direct | `03`, `04` | La démo (2 min 30) |
| 4 | `supervision.tf` | Alarme composite « site indisponible » (`aws_cloudwatch_composite_alarm`) = tâches en échec ET erreurs 5xx, vers SNS | `02` | Sécurité et supervision (2 min) |
| 5 | `donnees.tf` (nouveau) | Reprendre les données chiffrées du TP4 dans la stack : clé KMS, bucket S3 (créé par la CLI, comme au TP4), bucket policy, secret. Noms en `local.name` pour ne pas entrer en conflit avec le TP4. Le provider `random` est déjà déclaré dans `versions.tf` | `05` | Coûts et suite (2 min) |

Une variable ou une sortie propre à une partie se déclare **dans le fichier de cette partie**, pas dans `variables.tf` ni `outputs.tf`.

## Circuit Git

1. Partir de la branche d'intégration :

   ```bash
   git fetch && git switch -c feature/pf-<partie> origin/feature/projet-final-docs
   ```

2. Modifier ses fichiers, puis vérifier (pas besoin de compte AWS) :

   ```bash
   cd projet-final && terraform init && terraform fmt && terraform validate
   ```

3. Committer, pousser, ouvrir une pull request vers `feature/projet-final-docs`.
4. La personne 1 relit, merge, puis sur le compte « prod » : `git pull`, `terraform plan` (seuls les ajouts de la PR doivent apparaître), `terraform apply`.

**Échéance des PR : 12:15**, pour un `apply` complet avant 12:30. Avant la revue : `terraform plan` sur le compte « prod » doit répondre « No changes ».
