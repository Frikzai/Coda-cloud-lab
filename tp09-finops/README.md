# TP9 - Coûts : audit et estimation (vendredi, 9:45 - 10:45)

## Mission

Le DAF de CodaShop a reçu la première facture AWS, et il veut comprendre. Ton équipe doit :

1. **expliquer** ce qui coûte ;
2. **supprimer** le gaspillage ;
3. **estimer** le coût mensuel de la plateforme cible et proposer deux optimisations chiffrées.

> Dans le Learner Lab, Cost Explorer s'ouvre mais n'affiche pas de dépenses exploitables, et ton budget restant se lit dans la page du lab (AWS Details). Le formateur te montre l'interface de Cost Explorer et t'explique Budgets. Toi, tu travailles comme un FinOps sans accès à la facture, avec les tags, les métriques et le calculateur de prix.

## Partie A - Audit des ressources (30 min)

```bash
cd tp09-finops && chmod +x *.sh
./tag-audit.sh
```

Pour chaque ligne suspecte, note : la ressource, son coût mensuel estimé (via [calculator.aws](https://calculator.aws)) et l'action proposée (supprimer, redimensionner, planifier, garder).

> Limite à connaître : l'API Tagging ne liste que les ressources qui ont (ou ont eu) au moins un tag. Une ressource jamais taguée est invisible : croise avec la console (EC2, S3, VPC).
>
> Autre limite : juste après un `destroy`, la section 2 compte encore pendant un moment des ressources déjà supprimées (instances terminées, volumes, règles de security group) et la clé KMS en attente de suppression (7 jours, non facturée). Les sections 3 à 7, elles, reflètent l'état réel. Le script ignore les ressources qui appartiennent au Learner Lab lui-même (règles `voc-*`, fonctions de surveillance).

## Partie B - Estimer et optimiser (30 min)

**Cahier des charges CodaShop** :

- disponible 24 h/24, et résistant à la perte d'une instance ;
- 200 requêtes/s en pic le samedi, 10 req/s la nuit ;
- données catalogue : 50 Go, sauvegardées ;
- environnement de recette utilisé en semaine de 9 h à 18 h seulement.

1. Estime le coût mensuel de la plateforme que ton équipe présentera cet après-midi (celle du TP6, ou ta variante), avec [calculator.aws](https://calculator.aws) ou [Infracost](https://www.infracost.io/docs/) :

   ```bash
   infracost breakdown --path ../tp06-haute-dispo
   ```

   Que pèsent l'ALB, les instances, les IPv4 publiques, les volumes EBS, les sauvegardes ?

2. Propose **deux optimisations chiffrées** qui respectent réellement le cahier des charges (pas de SPOF caché, pas de sauvegarde oubliée). Pour chacune : le levier, l'économie mensuelle attendue, ce qu'on perd ou ce qu'on risque.

Leviers à considérer : bon dimensionnement (rightsizing), Graviton (`t4g`), Savings Plans ou instances réservées, Spot pour la recette, extinction programmée, S3 lifecycle et classes de stockage, serverless (Lambda, Fargate, S3 static hosting + CloudFront), IPv4 publiques.

Livrable : `docs/05-couts.md` dans le dépôt d'équipe (modèle fourni). Il fait partie de la revue d'architecture.

## Définition de terminé

- [ ] `tag-audit.sh` ne remonte plus aucune ressource sans tag `Project`, ni aucun volume orphelin.
- [ ] `docs/05-couts.md` contient l'estimation mensuelle et deux optimisations chiffrées.

## Nettoyage de fin de module (vendredi 16:10)

```bash
./cleanup-all.sh && ./tag-audit.sh
```
