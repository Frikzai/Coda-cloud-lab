# TP2 - Réponses

## 1. Association subnet ↔ route table
La ressource `aws_route_table_association.public`. `count = length(aws_subnet.public)` crée une association par subnet public, soit 2 (une par AZ) ; `count.index` relie chaque subnet à la table de routage publique.

## 2. `cidrsubnet(var.vpc_cidr, 8, count.index + 10)` avec `count.index = 1`
`10.10.0.0/16` + 8 bits donne un /24 ; numéro 1 + 10 = 11, donc `10.10.11.0/24` (2e subnet privé). Le décalage de 10 évite tout chevauchement avec les subnets publics `10.10.0.0/24` et `10.10.1.0/24`.

## 3. Pourquoi `LabInstanceProfile`
Dans le Learner Lab, le rôle `voclabs` ne peut pas créer de rôle IAM : on peut seulement attacher le profil fourni (`LabInstanceProfile`, rôle `LabRole`). En entreprise, on créerait un rôle dédié au moindre privilège.
