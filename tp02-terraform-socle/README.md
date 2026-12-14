# TP2 - Le socle CodaShop en Terraform (mardi, 11:45 - 15:00)

## Mission

Refaire le TP1 en code, en mieux : 2 AZ, des subnets publics et privés, IMDSv2 et un disque chiffré. Tout doit pouvoir être détruit puis recréé en une commande.

Le code est un **squelette** : l'essentiel est écrit, mais il reste 3 blocs `TODO` à compléter dans `main.tf`.

## Étape 1 - Lire (20 min)

Lis `versions.tf`, `variables.tf`, `main.tf` et `outputs.tf`, puis réponds dans un fichier `reponses.md` à la racine de ton dépôt :

1. Quelle ressource crée l'association subnet ↔ route table ? Pourquoi y a-t-il un `count` ?
2. Que calcule `cidrsubnet(var.vpc_cidr, 8, count.index + 10)` pour `count.index = 1` ?
3. Pourquoi `iam_instance_profile = "LabInstanceProfile"` et pas un rôle créé par nous ?

## Étape 2 - Compléter les TODO (45 min)

| TODO | Ce que tu dois écrire | Aide |
|---|---|---|
| 1 | Les 3 attributs des subnets publics | [aws_subnet](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/subnet) |
| 2 | La route par défaut vers l'Internet Gateway | [aws_route_table](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/route_table) |
| 3 | Les règles HTTP (80, tout le monde) et SSH (22, `var.admin_cidr`) | [aws_vpc_security_group_ingress_rule](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/vpc_security_group_ingress_rule) |

`terraform validate` est ton meilleur ami : tant qu'il reste des `null # TODO`, il t'indique ce qui manque.

> Bloqué depuis plus de 15 minutes sur un TODO ? Demande l'indice à ton équipe, puis au formateur. Un corrigé est distribué à 14:30 à ceux qui en ont besoin.

## Étape 3 - Déployer

```bash
cd tp02-terraform-socle
terraform init
terraform fmt -check
terraform validate
terraform plan -out tfplan    # lis le plan : combien de ressources ?
terraform apply tfplan
terraform output web_url
```

## Expériences

1. **Drift** : dans la console, **modifie** la règle SSH existante du SG pour l'ouvrir à `0.0.0.0/0`, puis lance `terraform plan`. Que se passe-t-il ? Ajoute ensuite une **nouvelle** règle (port 8080) à la main : Terraform la voit-il ? Pourquoi est-ce dangereux ?
2. **Idempotence** : relance `terraform apply`. Rien ne doit changer.
3. **Détruire et recréer** : `terraform destroy`, puis `terraform apply`, en chronométrant. Compare avec le TP1.
4. **Variable** : passe l'instance en `t3.small` avec `-var instance_type=t3.small`. Remplacement ou modification en place ?

## Étape 4 - Documenter (20 min, en équipe)

Ouvre `docs/01-architecture.md` dans le dépôt d'équipe (modèle fourni) et complète-le : schéma du socle (VPC, subnets, route tables, IGW, SG, EC2), liste des composants, et les choix que vous avez faits avec leur justification (pourquoi 2 AZ ? pourquoi des subnets privés ? pourquoi IMDSv2 ?). C'est la première page du dossier d'exploitation présenté vendredi.

## Définition de terminé

- [ ] `terraform plan` n'affiche « No changes » qu'après ton apply.
- [ ] La page affiche l'ID de l'instance et son AZ.
- [ ] Tu sais expliquer le rôle du fichier `terraform.tfstate`, et pourquoi il ne va jamais dans Git.
- [ ] `docs/01-architecture.md` est rempli dans le dépôt d'équipe.

## Approfondissements

- **B1** : ajoute un output `azs` qui liste les AZ utilisées.
- **B2** : écris un `.gitignore` adapté à Terraform.
- **B3** : réécris le VPC avec le module officiel `terraform-aws-modules/vpc/aws`, puis compare.
- **B4** (culture) : ouvre `cloudformation-equivalent.yaml` et compare avec le HCL. Qu'est-ce qui te paraît le plus lisible ?

> **Garde ce socle debout** : les TP3, TP6 et TP7 le réutilisent. Détruis-le seulement le soir (et recrée-le le matin : 3 minutes).
