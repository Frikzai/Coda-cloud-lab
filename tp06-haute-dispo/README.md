# TP6 - Haute disponibilité : ALB + Auto Scaling multi-AZ (jeudi, 10:15 - 12:30)

## Mission

Le Black Friday approche. CodaShop doit survivre à la perte d'un serveur, voire d'une AZ entière, et encaisser un pic de trafic sans intervention humaine.

**Prérequis** : le socle du TP2 est déployé. Tu peux détruire l'instance web du TP2 si tu veux économiser, le VPC suffit.

**Avant le déploiement** : complète les 3 `TODO` de `main.tf` (le health check du target group, la taille et le placement de l'ASG, son type de health check). Lance `terraform validate` jusqu'à ce qu'il ne dise plus rien.

```
Internet ──> ALB (2 AZ) ──> Target Group ──> ASG : EC2 us-east-1a + EC2 us-east-1b
                                               (min 2, max 4, cible CPU 50 %)
```

## Déploiement

```bash
cd tp06-haute-dispo
terraform init && terraform apply
terraform output -raw watch_command | bash    # Ctrl+C pour arrêter
```

Tu dois voir les réponses alterner entre 2 instances situées dans 2 AZ.

> Si le tout premier `apply` échoue sur l'Auto Scaling group avec un message `AWSServiceRoleForAutoScaling` / « Access denied », relance simplement `terraform apply` : sur un compte neuf, AWS crée ce rôle de service à la première demande et il lui faut quelques secondes.

## Expériences (garde `watch_command` ouvert dans un 2e terminal)

1. **Panne d'un serveur** : termine une instance dans la console. Combien de requêtes perdues ? Au bout de combien de temps l'ASG la remplace-t-il ?
2. **Panne applicative** : en SSH (`ssh -i ~/.ssh/labsuser.pem ec2-user@<IP publique de l'instance>`), lance `sudo systemctl stop nginx` sur une instance. Que fait l'ALB ? Et l'ASG (`health_check_type = "ELB"`) ?
3. **Pic de charge** : sur chaque instance, lance `stress-ng --cpu 2 --timeout 600`. Observe **Auto Scaling > Activity**. Combien de temps avant le scale-out ? Et le scale-in ?
4. **Perte d'une AZ** (simulation) : dans la console, édite l'ASG (**Network**) et retire le subnet de `us-east-1b`. Où se retrouvent les instances ? Que devient la tolérance aux pannes ? Relance ensuite `terraform apply` : que détecte Terraform ?

## RPO / RTO : à remplir en équipe

Le tableau se remplit dans `docs/03-resilience.md` du dépôt d'équipe (modèle fourni) : pour chaque scénario (perte d'une instance, perte d'une AZ, perte de la région us-east-1), le RTO mesuré, le RPO, et ce qui l'améliorerait. Complète aussi la stratégie de sauvegarde (quoi, à quelle fréquence, où, testée comment ?).

## Définition de terminé

- [ ] L'ALB répartit la charge entre 2 AZ.
- [ ] Une instance terminée est remplacée automatiquement.
- [ ] Le scale-out a été observé et expliqué.
- [ ] `docs/03-resilience.md` est rempli dans le dépôt d'équipe.

## Approfondissements

- **B1 - DR multi-région** : crée un bucket en `us-west-2` et une réplication S3 CRR depuis le bucket du TP4 (versioning requis ; utilise `LabRole` comme rôle de réplication).
- **B2** : ajoute une **scheduled action** qui ramène l'ASG à 0 à 18 h 30 (FinOps !).
- **B3** : `terraform apply -var instance_type=t3.small` déclenche un **instance refresh**. Observe le rolling update.

> Note : RDS est utilisable dans le Learner Lab, mais une base Multi-AZ consomme vite le budget de 50 $. On en parle en théorie (réplication synchrone ou asynchrone, bascule automatique) ; si tu veux essayer, reste sur une petite instance et détruis-la aussitôt.
