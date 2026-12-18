# 03 - Résilience : RPO, RTO et sauvegardes

Équipe : ... | Date : vendredi 18/12 | Plateforme : ALB + ECS Fargate sur 2 AZ (voir `01`)

Les tâches ne stockent aucune donnée : on les remplace, on ne les restaure pas. Les données vivent dans S3 (chiffré KMS, versionné) et Secrets Manager.

## Scénarios de panne

| Scénario | RTO mesuré | RPO | Qu'est-ce qui l'améliorerait ? |
|---|---|---|---|
| Perte d'une tâche (ou d'une instance) | Service : ... s d'interruption, ... requêtes perdues (médiane de 3 arrêts). Capacité rétablie en ... s. Repère : 55 s pour remplacer une tâche seule, sans ALB (TP3, 15/12) | 0 : aucune donnée dans les tâches | Déjà couvert par 2 tâches sur 2 AZ derrière l'ALB ; passer à 3 tâches pour garder 2 cibles pendant un remplacement |
| Perte d'une zone de disponibilité | Estimé : ≈ 0 s côté client (l'ALB n'envoie plus rien à la zone en panne), capacité rétablie en 1 à 2 min (nouvelles tâches dans l'autre zone). À mesurer : ... | 0 : S3 et Secrets Manager répliquent sur plusieurs zones | Rien côté calcul ; une base future en Multi-AZ |
| Perte de la région us-east-1 | Estimé : 1 h. Le code Terraform est paramétré par région (`var.region`, zones lues dynamiquement) : réseau, ALB, ECS et image à recréer en us-west-2 | Totale pour les objets S3 : aucune copie hors région aujourd'hui | Réplication S3 inter-régions (CRR), réplication ECR, clé KMS multi-région, secret répliqué, état Terraform distant |

« Et si quelqu'un supprime la base ? » Il n'y a pas encore de base. Pour les données actuelles :
- **Objet S3 supprimé ou écrasé** : récupérable, le bucket est versionné (une suppression pose un marqueur, la version précédente reste).
- **Clé KMS supprimée** : suppression programmée sous 7 jours, annulable pendant ce délai ; après, les données chiffrées sont perdues.
- **Secret supprimé** : immédiat dans le lab (`recovery_window_in_days = 0`) ; en production, fenêtre de 7 à 30 jours.
- **État Terraform** : aujourd'hui local au Codespace du compte « prod ». Le perdre ne casse pas la plateforme, mais Terraform ne la gère plus. À passer dans un backend S3 versionné.

## Stratégie de sauvegarde

| Donnée | Quoi (snapshot, versioning, export…) | Fréquence | Où (même région, autre région) | Rétention | Testée comment ? |
|---|---|---|---|---|---|
| Volumes EBS | Aucun : Fargate sans volume, tâches sans état ; l'application se reconstruit depuis l'image | — | — | — | `destroy` + `apply` complet (durée dans `01`) |
| Objets S3 | Versioning du bucket (TP4) | À chaque écriture | Même région (plusieurs zones) ; CRR vers us-west-2 à ajouter | Illimitée aujourd'hui ; cible : versions anciennes expirées après 30 jours | Restauration d'une version précédente : ... (date, résultat) |
| Base de données (si présente) | Sauvegardes automatiques RDS + restauration à un instant donné, copie de snapshot inter-régions | Continue (journaux) + quotidienne | Même région + us-west-2 | 7 jours | Restauration mensuelle dans une base de test |
| Code et image | Git (GitHub) ; image dans ECR, reconstructible par le Dockerfile | À chaque commit / push | GitHub (hors AWS) ; ECR même région | Historique Git complet | Reconstruction de l'image à chaque déploiement |

## Objectifs retenus pour CodaShop

- RPO cible : 1 h | RTO cible : 1 h (perte de région) ; 0 s ressenti pour la perte d'une tâche ou d'une zone.
- Stratégie de reprise : **backup & restore** avec reconstruction par Terraform. Pourquoi : petite boutique, budget serré, plateforme sans état reconstruite en quelques minutes ; un warm standby doublerait la facture pour un risque (perte de région) rare. Prochaine étape : **pilot light** (CRR S3 + image répliquée en us-west-2) quand le chiffre d'affaires le justifiera.
