# 02 - Rapport d'audit de sécurité « Legacy App »

Équipe : ... | Date : mercredi 16/12 | Périmètre : compte Learner Lab de Mohammed, région us-east-1 (ressources `Project=codashop-legacy`)

## Méthode

Inventaire → exposition → identités → données → journalisation. Outils utilisés : console AWS, AWS CLI (`describe-*`, `get-bucket-policy-status`, `describe-instance-attribute`, `describe-parameters`, `describe-log-groups`), `curl` et test de port depuis Internet (vue d'un attaquant), script `check.sh` de vérification. État initial **0/8**, état final **8/8**. Chaque constat est prouvé par une commande, corrigé, puis revérifié.

## Constats

| # | Constat | Risque (C/I/D) | Gravité (faible/moyenne/haute/critique) | Correction appliquée | Preuve | Mesure ISO 27001 (annexe A) |
|---|---|---|---|---|---|---|
| 1 | Bucket de sauvegardes public (`s3:GetObject` pour `Principal: *`) contenant `backups/clients-2019.csv` (noms et e-mails de clients) | C | Critique | Policy publique supprimée, Block Public Access activé (4 verrous) | Avant : `IsPublic: true`, `curl` anonyme → 200 · Après : `curl` → 403, check.sh [CORRIGÉ] | 5.34 Données personnelles · 8.12 Prévention des fuites · 5.15 Contrôle d'accès |
| 2 | SSH (22) ouvert à `0.0.0.0/0`, port joignable depuis Internet | C / I | Haute | Règle supprimée, administration par Session Manager (TP10) | Avant : 22 → 0.0.0.0/0, port ouvert · Après : `IpPermissions = []` | 8.20 Sécurité des réseaux · 8.5 Authentification sécurisée |
| 3 | MySQL (3306) ouvert à `0.0.0.0/0` | C / I / D | Critique | Règle supprimée : la base ne doit être joignable que depuis le SG de l'application | Avant : 3306 → 0.0.0.0/0 · Après : `[]` | 8.20 Sécurité des réseaux · 8.22 Cloisonnement |
| 4 | Mot de passe de la base en clair dans le user data (depuis 2019) | C | Critique | User data remplacé par une version sans secret (instance arrêtée) ; mot de passe à changer, considéré comme compromis | `describe-instance-attribute --attribute userData` avant / après | 5.17 Informations d'authentification · 8.9 Gestion de la configuration |
| 5 | Volumes EBS non chiffrés (système 8 Go, données 2 Go) | C | Moyenne | Snapshot → nouveau volume chiffré (KMS) → échange au même point de montage ; chiffrement EBS par défaut activé dans la région | `Encrypted: False` → nouveaux volumes `Encrypted: True` · `EbsEncryptionByDefault: true` | 8.24 Cryptographie |
| 6 | IMDSv1 autorisé (`HttpTokens: optional`) : vol des identifiants du rôle par SSRF | C | Haute | IMDSv2 obligatoire (`--http-tokens required`) | `optional` → `required` | 8.9 Configuration · 8.8 Vulnérabilités techniques |
| 7 | Mot de passe stocké dans SSM en `String` (lisible en clair) | C | Haute | Paramètre réécrit en `SecureString` (chiffré par KMS) | Type `String` → `SecureString` | 5.17 Authentification · 8.24 Cryptographie |
| 8 | Log group sans durée de conservation (conservation infinie, coût non maîtrisé) | I / D | Faible | Rétention fixée à 30 jours, conforme à la baseline | `retentionInDays: None` → `30` | 8.15 Journalisation · 5.33 Protection des enregistrements |

## Pour que ça ne se reproduise pas

Trois mesures préventives (garde-fou IAM, chiffrement par défaut, revue de code, alerte sur changement…) :

1. **Garde-fous au niveau du compte** : Block Public Access S3 activé pour tout le compte et chiffrement EBS par défaut dans chaque région utilisée. Une erreur sur une ressource ne peut plus exposer de données en clair.
2. **Secrets jamais dans le code ni dans le user data** : Secrets Manager (avec rotation) ou SSM SecureString, chiffrés par une clé KMS dédiée et lus au démarrage par le rôle, sans clé d'accès ; scan des secrets avant chaque mise en production.
3. **Tout passe par Terraform et une revue de code** (pull request relue avant `apply`), avec alerte sur changement : une correction faite à la main est perdue au prochain déploiement, et un `terraform plan` qui ne répond pas « No changes » révèle toute modification hors code. En complément : IAM Access Analyzer ou AWS Config pour alerter sur tout bucket rendu public.

## Ce que la plateforme finale applique

| Constat de l'audit | Dans `projet-final/` |
|---|---|
| Ports ouverts (2, 3) | Security groups en chaîne : Internet → ALB (80) → tâches (80, depuis le SG de l'ALB uniquement). Aucun port d'administration |
| SSH (2) | Aucun SSH : tâches Fargate, sans ECS Exec |
| Identifiants (4, 6) | Rôle `LabRole` pour les tâches : identifiants temporaires, aucune clé d'accès dans le code ni dans l'image ; pas d'IMDS à protéger sur Fargate |
| Chiffrement et secrets (1, 5, 7) | `donnees.tf` : clé KMS dédiée avec rotation, bucket S3 privé, versionné, chiffré SSE-KMS ; bucket policy (HTTPS obligatoire, clé KMS imposée) ; secret dans Secrets Manager généré par Terraform et chiffré par la clé |
| Journaux (8) | Log group des tâches avec une rétention de 7 jours |

## Qui a accès à quoi ?

- **Les tâches** : uniquement via le rôle `LabRole`, avec des identifiants temporaires renouvelés automatiquement.
- **Les administrateurs** : aucun accès direct aux serveurs ; ils agissent par Terraform depuis le dépôt (pull request relue par l'intégrateur) et par la console avec leur propre identité, tracée dans CloudTrail.
- **Les données** : le bucket est privé (Block Public Access), sa policy refuse tout accès non chiffré, et la clé KMS doit être utilisable pour lire les objets.
- **Un nouvel administrateur** : en entreprise, il obtient ses droits par un groupe ou un rôle IAM (via IAM Identity Center), au moindre privilège, jamais par une clé d'accès partagée ; dans le Learner Lab, les utilisateurs IAM ne peuvent pas être créés, d'où l'usage de politiques attachées aux ressources.
