# CODA - Administration de services Cloud (AWS)

Bachelor 3 ASRC (Administration Systèmes, Réseaux et Cybersécurité). 33 h, du 14 au 18 décembre 2026.
Intervenant : Guillaume Bancel.

## Le fil rouge : CodaShop

**CodaShop** est une petite boutique en ligne qui tourne sur un vieux serveur dans un placard : pas de sauvegarde, pas de supervision, une panne par mois. Ton équipe vient d'être recrutée pour la migrer sur AWS avant le 1er janvier. Chaque jour ajoute une brique : réseau, Infrastructure as Code, conteneurs, sécurité, haute disponibilité, supervision, puis coûts. Vendredi, chaque équipe présente sa plateforme et son dossier d'exploitation au comité technique, en **revue d'architecture**.

## Programme

| Jour | Thème | TP |
|---|---|---|
| Lun. 14/12 | Comprendre le cloud : concepts, acteurs, responsabilité partagée | [TP0 Poste de travail](00-setup/) |
| Mar. 15/12 | Construire : réseau, calcul, Infrastructure as Code, conteneurs | [TP1 Console](tp01-console/), [TP2 Terraform](tp02-terraform-socle/), [TP3 ECS Fargate](tp03-conteneurs/) |
| Mer. 16/12 | Sécuriser : identités, chiffrement, secrets, audit | [TP4 IAM & KMS](tp04-iam/), [TP5 Audit de sécurité « Legacy App »](tp05-audit-securite/) |
| Jeu. 17/12 | Fiabiliser et superviser : haute disponibilité, sauvegardes, observabilité, astreinte | [TP6 ALB + ASG](tp06-haute-dispo/), [TP7 Supervision](tp07-observabilite/), [TP8 Exercice d'astreinte](tp08-astreinte/) |
| Ven. 18/12 | Optimiser et présenter : FinOps, projet, revue d'architecture | [TP9 Coûts](tp09-finops/), [Projet final + revue d'architecture](projet-final/) |

Horaires : lundi 14:30-17:30 ; mardi à vendredi 9:00-12:30 et 13:30-17:30. Chaque matin commence par un rappel de la veille (10 min), chaque journée se termine par un point d'étape.

## Environnement

- **Poste de travail** : **GitHub Codespaces**. C'est VS Code dans le navigateur, identique pour tous, que tu sois sur Mac, Windows ou Linux. Rien à installer sur ton PC. Plan B : AWS CloudShell. Voir [00-setup](00-setup/).
- **Compte AWS** : **AWS Academy Learner Lab**. Chaque élève a son compte, avec des crédits offerts, sans carte bancaire.

Les contraintes du Learner Lab font partie de l'exercice :

- régions `us-east-1` et `us-west-2` uniquement ;
- pas de création d'utilisateurs ni de rôles IAM : on utilise `LabRole` et `LabInstanceProfile` ;
- session de 4 h : les identifiants changent à chaque session (`./setup.sh --creds`) ;
- budget limité : **on détruit ce qu'on n'utilise plus** (`terraform destroy`).

Chaque TP comporte une **mission**, un **tronc commun** à faire par tout le monde, des **approfondissements** pour ceux qui ont fini, et une **définition de terminé**.

## Questions et entraide

En dehors de la salle (et pendant la semaine pour partager un lien, une commande ou une erreur), on échange sur le **salon Discord du module** : https://discord.com/channels/1529820482331869325/1566871166927376386. Règle des « 3 avant moi » : la documentation, ton voisin, ton équipe ou le salon Discord, et ensuite le formateur.

## Le dossier d'exploitation

Les 4 équipes (de 4 ou 5) sont annoncées le lundi et restent les mêmes toute la semaine. Chaque élève travaille dans **son** dépôt et **son** Learner Lab ; l'entraide se fait dans l'équipe.

Chaque équipe tient un **dossier d'exploitation** de CodaShop dans le dossier [docs/](docs/) du **dépôt d'équipe** (le dépôt d'un membre, où les autres sont ajoutés comme collaborateurs). Un fichier par jour, à partir des modèles fournis :

| Jour | Fichier | Alimenté par |
|---|---|---|
| Mardi | `docs/01-architecture.md` | TP2 |
| Mercredi | `docs/02-audit-securite.md` | TP5 |
| Jeudi | `docs/03-resilience.md`, `docs/04-postmortem.md` | TP6, TP8 |
| Vendredi | `docs/05-couts.md` | TP9 |

C'est ce dossier, avec la plateforme déployée, que l'équipe présente vendredi en revue d'architecture.

## Pas de note, mais une appréciation individuelle

À la fin du module, chaque élève reçoit une appréciation écrite, transmise à l'école. Elle porte sur 5 critères : compréhension, autonomie, rigueur, collaboration et restitution. Elle repose sur ce que le formateur observe pendant la semaine, croisé avec ton auto-positionnement du vendredi.

## Règles

- **Destroy du soir** : un `terraform destroy` chaque soir dans chaque TP encore déployé (sauf la plateforme du projet, à partir du jeudi soir). `tp09-finops/tag-audit.sh` permet de vérifier qu'il ne reste rien.
- **Jamais de secret dans Git** : ni clé, ni mot de passe, ni fichier `.pem`. Le `.gitignore` aide, mais ne t'en remets pas qu'à lui.
- **« 3 avant moi »** : avant d'appeler le formateur, la doc, ton voisin, ton équipe ou le salon Discord du module.
- **Un sigle inconnu ?** Regarde d'abord le [lexique](LEXIQUE.md).

## Arborescence

```
.devcontainer/          Environnement Codespaces (Terraform, AWS CLI, Git, Docker)
setup.sh                Configuration du poste (prénom, identifiants, clé SSH, IP)
docs/                   Modèles du dossier d'exploitation (un fichier par jour)
LEXIQUE.md              Les sigles et le jargon du module, en une ligne chacun
00-setup/               TP0 : mise en place, pas à pas
tp01-console/           TP1 : premier VPC + EC2 « à la main »
tp02-terraform-socle/   TP2 : le même socle en Terraform (squelette à compléter)
tp03-conteneurs/        TP3 : ECS Fargate
tp04-iam/               TP4 : politiques IAM, bucket policy, KMS, Secrets Manager
tp05-audit-securite/    TP5 : audit et correction d'un compte mal configuré
tp06-haute-dispo/       TP6 : ALB + Auto Scaling multi-AZ (squelette à compléter)
tp07-observabilite/     TP7 : alarmes, SNS, dashboard, CloudTrail
tp08-astreinte/         TP8 : exercice d'astreinte (diagnostic et rétablissement)
tp09-finops/            TP9 : audit des ressources, tagging, estimation des coûts
projet-final/           Projet CodaShop v1.0 et revue d'architecture
```

## Démarrer

1. Clique sur **Use this template > Create a new repository**. Crée-le sur **ton** compte, en **privé**.
2. Dans ton dépôt : **Code > Codespaces > Create codespace on main**.
3. Suis [00-setup](00-setup/README.md).
