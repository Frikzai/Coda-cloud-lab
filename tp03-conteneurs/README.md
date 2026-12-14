# TP3 - CodaShop conteneurisé sur ECS Fargate (mardi, 15:40 - 16:55)

## Mission

Plus de serveur à patcher : on fait tourner CodaShop dans un conteneur géré par AWS.

**Prérequis** : le socle du TP2 est déployé (le TP3 retrouve ton VPC par son tag `Name`).

## Échauffement Docker (15 min, dans ton Codespace)

```bash
docker run -d -p 8080:80 --name web public.ecr.aws/nginx/nginx:stable
curl localhost:8080
docker exec -it web sh      # explore, puis exit
docker rm -f web
```

Question : quelle est la différence entre une image et un conteneur ? Et entre un conteneur et une VM ?

## Déploiement

```bash
cd tp03-conteneurs
terraform init && terraform apply
terraform output -raw find_task_ip | bash    # IP publique de la tâche
```

Ouvre `http://<IP>` : le hostname affiché est celui du conteneur.

## Expériences

1. **Scale** : `terraform apply -var desired_count=3`. Recharge la page plusieurs fois : que constates-tu ? Pourquoi n'y a-t-il pas de répartition de charge ? (Réponse jeudi, avec l'ALB.)
2. **Self-healing** : dans la console ECS, arrête (`Stop`) une tâche. Chronomètre son remplacement.
3. **Logs** : retrouve les logs d'accès nginx dans CloudWatch Logs (`/ecs/codashop-<prenom>`).
4. **Culture** : ECS, EKS, Fargate, App Runner, Lambda. Place-les sur l'axe « contrôle ↔ simplicité ».

## Définition de terminé

- [ ] La page du conteneur s'affiche.
- [ ] Une tâche arrêtée est recréée automatiquement.
- [ ] Tu as trouvé tes logs dans CloudWatch.

## Approfondissements

- **B1** : construis ta propre image (Dockerfile + page HTML), pousse-la dans un dépôt **ECR** privé (`aws_ecr_repository`), puis déploie-la avec `-var image=...`.
- **B2** : ajoute une `healthCheck` au conteneur dans la task definition.

## Nettoyage

`terraform destroy` en fin de TP : Fargate facture à la seconde.
