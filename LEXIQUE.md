# Lexique du module

Les sigles et les mots de jargon que tu vas croiser pendant la semaine, en une ligne chacun. Classés par thème, dans l'ordre du cours.

## Cloud en général

| Terme | En clair |
|---|---|
| IaaS / PaaS / SaaS | Trois niveaux de service : on te loue l'infrastructure (IaaS), une plateforme prête à recevoir ton code (PaaS), ou un logiciel fini (SaaS). |
| On-premise | « Chez soi » : dans les locaux ou le datacenter de l'entreprise. |
| Région | Zone géographique d'un fournisseur (ex. `us-east-1`), indépendante des autres. |
| AZ (zone de disponibilité) | Un ou plusieurs datacenters isolés à l'intérieur d'une région. |
| Service managé | Service dont le fournisseur assure l'installation, les mises à jour et la disponibilité. |
| Bare metal | Serveur physique loué entier, sans virtualisation. |
| SLA | Niveau de service promis (ex. 99,9 % de disponibilité). |
| SecNumCloud | Qualification de l'ANSSI pour les offres cloud qui hébergent des données sensibles. |
| OIV | Opérateur d'importance vitale (énergie, santé, transport…), soumis à des obligations de sécurité renforcées. |

## Réseau et calcul

| Terme | En clair |
|---|---|
| VPC | Ton réseau privé dans le cloud, avec son plan d'adressage. |
| Subnet | Sous-réseau d'un VPC, placé dans une AZ. |
| IGW (Internet Gateway) | La porte entre un VPC et Internet. |
| NAT Gateway | Permet aux machines d'un subnet privé de sortir sur Internet sans être joignables depuis l'extérieur. Facturée. |
| Security group (SG) | Pare-feu attaché à une machine. « Stateful » : la réponse à un flux autorisé passe toute seule. |
| NACL | Filtre au niveau du subnet. « Stateless » : il faut autoriser l'aller et le retour. |
| ENI | Carte réseau virtuelle d'une machine. |
| EC2 | Le service de machines virtuelles d'AWS. |
| AMI | Image disque à partir de laquelle on démarre une machine. |
| user-data | Script exécuté au premier démarrage d'une machine. |
| EBS | Disque d'une machine virtuelle. |
| S3 | Stockage d'objets (fichiers) accessibles en HTTP, rangés dans des « buckets ». |
| IMDS / IMDSv2 | Service local qui donne à une machine ses informations et ses identifiants temporaires. La version 2 exige un jeton, ce qui bloque certaines attaques. |
| SSRF | Attaque où l'on pousse un serveur web à appeler une adresse interne à la place de l'attaquant. |
| ALB | Répartiteur de charge HTTP d'AWS. |
| ASG (Auto Scaling Group) | Groupe de machines identiques dont AWS maintient et ajuste le nombre. |
| Health check | Test régulier qui dit si une machine répond correctement. |
| Fail-open | Comportement de l'ALB quand aucune cible n'est saine : il envoie quand même le trafic à toutes. |
| Stateless (application) | Qui ne garde aucune donnée sur la machine : on peut la remplacer sans rien perdre. |

## Infrastructure as Code

| Terme | En clair |
|---|---|
| IaC | Décrire l'infrastructure dans des fichiers de code plutôt qu'en cliquant. |
| Terraform / HCL | L'outil d'IaC du module, et son langage. |
| Provider | Extension de Terraform qui sait parler à un fournisseur (AWS, Azure…). |
| State | Fichier où Terraform note ce qu'il a créé. Sensible : jamais dans Git. |
| Plan / apply / destroy | Voir ce qui va changer, l'appliquer, tout supprimer. |
| Drift | Écart entre le code et la réalité, après une modification faite à la main. |
| Idempotent | Qu'on peut rejouer autant de fois qu'on veut sans changer le résultat. |
| CI/CD | Chaîne automatique qui teste et déploie le code à chaque changement. |

## Sécurité

| Terme | En clair |
|---|---|
| IAM | Le service qui gère les identités et les droits dans AWS. |
| ARN | Nom unique d'une ressource AWS. |
| Rôle | Identité sans mot de passe, endossée temporairement par une machine ou une personne. |
| STS | Service qui délivre les identifiants temporaires d'un rôle. |
| Instance profile | Ce qui attache un rôle à une machine EC2. |
| MFA | Double authentification (mot de passe + second facteur). |
| SSO | Authentification unique : un seul compte d'entreprise pour toutes les applications. |
| OIDC | Protocole qui permet à un outil (GitLab, GitHub) d'obtenir un rôle AWS sans clé stockée. |
| SCP | Garde-fou posé au niveau de l'organisation : ce que personne ne peut faire dans un compte. |
| Moindre privilège | Ne donner que les droits strictement nécessaires. |
| KMS / CMK | Service de gestion des clés de chiffrement, et clé maître qu'on y crée. |
| Secrets Manager / SSM Parameter Store | Coffres où ranger mots de passe et paramètres, au lieu du code. |
| CloudTrail | Journal de tous les appels faits à AWS : qui, quoi, quand, d'où. |
| ISO 27001 / SMSI | Norme de management de la sécurité, et le système de management qu'elle décrit. |
| CIS Benchmark | Liste de contrôles de sécurité de référence pour un compte AWS. |
| RGPD | Règlement européen sur la protection des données personnelles. |

## Disponibilité et exploitation

| Terme | En clair |
|---|---|
| Haute disponibilité | Capacité à continuer de fonctionner malgré une panne. |
| SPOF | Point unique de défaillance : l'élément dont la panne arrête tout. |
| RPO | Quantité de données qu'on accepte de perdre (ex. 15 minutes). |
| RTO | Temps maximal pour redémarrer le service (ex. 1 heure). |
| DR | Reprise après sinistre (disaster recovery). |
| PITR | Restauration d'une base à un instant précis. |
| Snapshot | Copie d'un disque à un instant donné. |
| Scale-out / scale-up | Ajouter des machines / prendre une machine plus grosse. |
| CloudWatch | Le service de supervision d'AWS : métriques, journaux, alarmes. |
| SNS | Service de notification (mail, SMS…) utilisé par les alarmes. |
| p95 | Valeur en dessous de laquelle se trouvent 95 % des mesures (ex. latence p95). |
| Sonde externe (canary) | Test lancé depuis l'extérieur, qui vérifie que le site répond vraiment. |
| MTTD / MTTR | Délai moyen pour détecter une panne / pour rétablir le service. |
| Astreinte | Période pendant laquelle une personne doit être joignable pour traiter les incidents. |
| Runbook | Fiche qui dit quoi vérifier et quoi faire pour une alerte donnée. |
| Post-mortem | Compte rendu d'incident, sans reproche : ce qui s'est passé, pourquoi, ce qu'on change. |

## Coûts

| Terme | En clair |
|---|---|
| FinOps | Démarche pour comprendre et maîtriser la dépense cloud. |
| On-Demand | Prix sans engagement, à l'usage. |
| Savings Plans | Remise contre un engagement de dépense sur 1 ou 3 ans. |
| Spot | Capacité inutilisée vendue beaucoup moins cher, mais reprise avec 2 minutes de préavis. |
| Egress | Trafic sortant vers Internet, facturé. |
| Rightsizing | Ajuster la taille d'une ressource à son usage réel. |
| Showback | Afficher à chaque équipe ce qu'elle coûte. |
| Tag | Étiquette posée sur une ressource (projet, propriétaire…) pour savoir qui paie quoi. |
