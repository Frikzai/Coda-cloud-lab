# TP5 - Audit de sécurité « Legacy App » (mercredi, 14:00 - 16:30)

## Scénario

CodaShop vient de racheter un concurrent. Son infrastructure date de 2019, personne ne sait qui l'a montée, et l'auditeur ISO 27001 est attendu : à **16:30**, chaque équipe restitue ses constats et ses corrections. Ton équipe doit auditer le compte, identifier les écarts, les corriger et les documenter, comme le ferait un administrateur qui reprend un environnement inconnu.

## Règles

1. Déploie la « legacy app » **sans lire le code** du dossier `setup/` : un auditeur n'a jamais le code source.

   ```bash
   cd tp05-audit-securite/setup && terraform init && terraform apply -auto-approve
   cd .. && chmod +x check.sh && ./check.sh $TF_VAR_student
   ```

2. Audite avec la console et la CLI, puis corrige **à la main**, comme en production un jour d'incident.
3. `./check.sh` est ton outil de contrôle : il indique, pour chaque point, s'il est encore `[OUVERT]` ou `[CORRIGÉ]`. Relance-le autant de fois que tu veux.
4. Chaque constat et sa correction sont consignés dans le **rapport d'audit** de l'équipe : `docs/02-audit-securite.md` dans le dépôt d'équipe (modèle fourni).

## La méthode d'audit, en 5 points

1. **Inventaire** : qu'est-ce qui existe dans le compte ? (EC2, volumes, buckets, paramètres, journaux)
2. **Exposition** : qu'est-ce qui est joignable depuis Internet ? (security groups, buckets publics, IP publiques)
3. **Identités** : qui, ou quoi, a accès à quoi ? (rôles, clés, métadonnées d'instance)
4. **Données** : sont-elles chiffrées, au repos et en transit ? Où sont les secrets ?
5. **Journalisation** : que garde-t-on, combien de temps, et qui peut le lire ?

## Par où commencer ? (indices progressifs)

Demande un indice au formateur quand ton équipe piétine depuis plus de 15 minutes.

- Indice 1 : un auditeur regarde toujours d'abord ce qui est **exposé sur Internet**.
- Indice 2 : où stocke-t-on la configuration d'une instance au démarrage ?
- Indice 3 : `aws ec2 describe-volumes --query 'Volumes[].[VolumeId,Encrypted]'`.
- Indice 4 : tous les paramètres ne se valent pas dans Systems Manager.

Outils utiles : `aws s3api get-bucket-policy-status`, `aws ec2 describe-security-groups`, `aws ec2 describe-instance-attribute --attribute userData`, `aws ssm get-parameter --with-decryption`, **Security Hub** et **IAM Access Analyzer** s'ils sont accessibles.

## Modèle de rapport d'audit (1 ligne par constat)

| # | Constat | Risque (C/I/D) | Gravité | Correction appliquée | Preuve | Mesure ISO 27001 (annexe A) |
|---|---|---|---|---|---|---|
| 1 | | | | | capture ou sortie de `check.sh` | |

## Définition de terminé

- [ ] `check.sh` affiche 8 contrôles `[CORRIGÉ]`.
- [ ] `docs/02-audit-securite.md` est rempli, et chaque ligne est reliée à une mesure de l'annexe A de l'ISO 27001.
- [ ] L'équipe a préparé la restitution de 16:30 : deux constats, leur correction, et ce qu'il faudrait pour que ça ne se reproduise pas.

## Nettoyage

```bash
cd setup && terraform destroy -auto-approve
```

Si des ressources que tu as recréées à la main restent (nouveau volume, snapshot…), supprime-les dans la console.
