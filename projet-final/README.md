# Projet final - CodaShop v1.0 et revue d'architecture (vendredi)

## Le brief

Le comité technique de CodaShop revoit la plateforme **avant la mise en production du 1er janvier**. Chaque équipe dispose de **15 min** : 10 min de présentation et de démo live, 5 min de questions. Le comité est composé du formateur et d'une équipe « rapporteur », désignée à tour de rôle, qui pose au moins une question.

## Comment présenter

- **Sur le PC du compte « prod »** : c'est le seul qui a accès à la console AWS de votre plateforme. Testez le branchement au vidéoprojecteur pendant la répétition, et soyez prêts à brancher dès que l'équipe précédente termine.
- **Pas de slides** : votre support, c'est le dossier d'exploitation `docs/`, affiché sur GitHub (schéma de `01`, RTO de `03`, coûts de `05`), plus la console et le terminal pour la démo.
- **Tout le monde parle** : répartissez-vous les parties de la trame ci-dessous. L'appréciation est individuelle.
- **Trame conseillée (10 min)** : le besoin et le schéma ; les choix et leur justification ; la démo ; sécurité, supervision et coûts ; ce que vous feriez ensuite.
- **Learner Lab** : relancez « Start Lab » sur le compte « prod » avant 15:00, pour que la session n'expire pas pendant la revue.

## Ce que votre plateforme doit montrer

Un compte « prod » par équipe : celui d'un membre, qui fait les `apply`. Les autres contribuent au code et au dossier via le dépôt d'équipe.

| Brique | Attendu minimum | Pour aller plus loin |
|---|---|---|
| IaC | Tout est dans Terraform, et `destroy` + `apply` fonctionnent | Modules, variables, `README` d'exploitation |
| Réseau | VPC 2 AZ, subnets publics/privés, SG au moindre privilège | Schéma d'architecture propre |
| Calcul | ALB + ASG (ou ECS Fargate derrière l'ALB) | Rolling update en direct |
| Sécurité | Chiffrement (EBS, S3 KMS), secrets hors du code, IMDSv2 | Bucket policy, garde-fous, constats de l'audit corrigés |
| Résilience | Survit à la perte d'une instance **pendant la démo** | DR multi-région (réplication S3) |
| Supervision | Dashboard + au moins 2 alarmes vers SNS | Canary externe, alarme composite |
| FinOps | Tags partout, coût mensuel estimé | 2 optimisations chiffrées |

## Le dossier d'exploitation

Le dossier `docs/` du dépôt d'équipe fait partie de la restitution : schéma et choix d'architecture (`01`), rapport d'audit (`02`), RPO/RTO et sauvegardes (`03`), post-mortem de l'exercice d'astreinte (`04`), coûts (`05`). Le comité l'ouvre pendant les questions.

## Déroulé de la journée

| Horaire | Activité |
|---|---|
| 10:45 - 12:30 | Assemblage de la plateforme et du dossier |
| 13:30 - 15:00 | Finalisation, répétition de la démo |
| 15:00 - 16:00 | **Revue d'architecture** : 4 équipes × 15 min |
| 16:10 - 17:15 | Bilan, auto-positionnement, `cleanup-all.sh`, rétrospective |

## Le moment de vérité

Pendant votre démo, la boucle de requêtes du TP6 (`terraform output -raw watch_command | bash`) tourne à l'écran. Le formateur **désigne une instance**, un membre de l'équipe la termine en direct dans la console, et votre site doit continuer à répondre.

## Les questions du comité

Préparez-vous à y répondre, chiffres à l'appui :

- Combien coûte la plateforme par mois ? Quel est le poste le plus cher ?
- Que se passe-t-il si `us-east-1` tombe ? Et si quelqu'un supprime la base ?
- Qui a accès à quoi ? Comment un nouvel administrateur obtient-il ses droits ?
- Comment êtes-vous alertés d'une panne la nuit ? Qu'avez-vous appris de l'exercice d'astreinte ?
- Quelle serait votre première amélioration avec une semaine de plus ?
