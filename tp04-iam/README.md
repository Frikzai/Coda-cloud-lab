# TP4 - Identités, permissions et chiffrement (mercredi, 10:45 - 12:30)

## Contexte Learner Lab

Tu ne peux **pas** créer d'utilisateurs, de groupes ni de rôles IAM. Tant mieux : ça force les bonnes pratiques que l'on retrouve en entreprise.

- On **écrit** et on **teste** des politiques avec le simulateur IAM.
- On sécurise les données avec des **politiques de ressource** (bucket policy, key policy).
- On donne des droits aux machines via un **rôle** (`LabInstanceProfile`), jamais via des clés d'accès.

La partie « utilisateurs, groupes, MFA, Identity Center » est expliquée par le formateur : le Learner Lab ne permet pas de créer d'identités.

## Partie A - Écrire des politiques au moindre privilège (45 min)

Complète les fichiers `policies/*.exercice.json` (remplace les `???`) :

| Fichier | Besoin métier |
|---|---|
| `01-ops-readonly-ec2` | L'équipe Ops voit toutes les instances, mais ne peut redémarrer QUE celles tagguées `Project=codashop` |
| `02-dev-s3-prefixe` | Un dev ne lit et n'écrit que dans `s3://<bucket>/dev/<son-prenom>/` |
| `04-guardrail-region` | Interdire toute action hors de `us-east-1` (style SCP) |

Teste chaque politique avec le **simulateur IAM** : il vérifie la syntaxe (`InvalidInput` si le JSON ou une action est faux) et te dit ce que la politique autorise vraiment.

```bash
cd tp04-iam
# Ce que la politique autorise, sans condition remplie
aws iam simulate-custom-policy \
  --policy-input-list "$(cat policies/01-ops-readonly-ec2.exercice.json)" \
  --action-names ec2:DescribeInstances ec2:RebootInstances ec2:TerminateInstances \
  --query 'EvaluationResults[].[EvalActionName,EvalDecision]' --output table

# La même chose pour une instance tagguée Project=codashop
aws iam simulate-custom-policy \
  --policy-input-list "$(cat policies/01-ops-readonly-ec2.exercice.json)" \
  --action-names ec2:RebootInstances \
  --resource-arns "arn:aws:ec2:us-east-1:123456789012:instance/i-0123456789abcdef0" \
  --context-entries ContextKeyName=aws:ResourceTag/Project,ContextKeyValues=codashop,ContextKeyType=string \
  --query 'EvaluationResults[].[EvalActionName,EvalDecision]' --output table
```

Résultat attendu pour l'exercice 01 : `DescribeInstances` autorisé, `TerminateInstances` refusé, `RebootInstances` refusé sans le tag et autorisé avec. À toi d'adapter les actions, les ressources et le contexte pour les exercices 02 et 04.

> `aws accessanalyzer validate-policy`, l'outil de validation habituel, est bloqué dans le Learner Lab. Le formateur le montre en démonstration.

Puis **chasse aux pièges** : `03-piege-trop-large.json` contient 3 erreurs graves. Trouve-les et explique pourquoi chacune est dangereuse (sans utiliser le simulateur d'abord !).

## Partie B - Données chiffrées, accès sans clé (1 h)

```bash
cd tp04-iam
terraform init && terraform apply
terraform output tests
```

1. Connecte-toi en SSH sur l'EC2 du TP2, puis vérifie qu'**aucune clé** n'est présente : `ls ~/.aws` et `env | grep AWS`.
2. Lance les commandes de `terraform output tests`. Les deux premières réussissent, la troisième échoue. Explique pourquoi.
3. Depuis la machine : `TOKEN=$(curl -sX PUT http://169.254.169.254/latest/api/token -H "X-aws-ec2-metadata-token-ttl-seconds: 60")`, puis `curl -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/iam/security-credentials/`. D'où viennent les droits ? Combien de temps durent-ils ?
4. Tente un upload sans préciser de clé KMS : `echo x | aws s3 cp - s3://<bucket>/x.txt`. Accepté ou refusé ? Avec quelle clé l'objet est-il chiffré (`aws s3api head-object --bucket <bucket> --key x.txt`) ? Explique à l'aide de la bucket policy (`DenyWrongKmsKey`) et du chiffrement par défaut du bucket.

## Définition de terminé

- [ ] Les 3 exercices de politiques donnent le résultat attendu dans le simulateur IAM (ce qui doit passer passe, ce qui doit être refusé est refusé).
- [ ] Les 3 pièges sont identifiés et expliqués.
- [ ] Le secret et l'objet S3 sont lus depuis l'EC2 sans clé d'accès.

## Approfondissements

- **B1** : ajoute à la bucket policy un `Deny` pour tout principal qui n'est pas `LabRole` (condition `aws:PrincipalArn`). Attention à ne pas t'enfermer dehors !
- **B2** : programme la rotation du secret (explique ce qu'il faudrait, même si le Learner Lab bloque la Lambda de rotation).
- **B3** : dans CloudTrail, retrouve l'événement `Decrypt` de KMS correspondant à ta lecture.
