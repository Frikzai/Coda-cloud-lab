# TP8 - Exercice d'astreinte (jeudi, 15:40 - 17:00)

## Principe

CodaShop est en production, supervisé (TP7). Il est temps de tester l'astreinte en conditions réelles : quelqu'un casse quelque chose, et la personne d'astreinte doit le voir, comprendre et rétablir le service avec ses seuls outils de supervision.

Travail en **binômes au sein de l'équipe** : un « injecteur » et une personne « d'astreinte ».

1. L'astreinte s'éloigne de son poste (2 min). L'injecteur reçoit un **scénario** du formateur (lu sur son téléphone, jamais projeté) et l'applique **dans le compte de l'astreinte**, sur son poste et dans sa console.
2. L'astreinte revient. Chrono lancé. Elle n'a le droit qu'à ses outils de supervision : dashboard, mails d'alerte, CloudTrail, CLI.
3. Le binôme note l'heure de **détection** (le symptôme est correctement énoncé) et l'heure de **rétablissement** (la page CodaShop répond de nouveau via l'ALB). Ces temps servent au post-mortem, pas à un classement.
4. On inverse les rôles avec un nouveau scénario. 2 manches.
5. Chaque binôme rédige un **post-mortem** de 5 lignes dans `docs/04-postmortem.md` du dépôt d'équipe (modèle fourni et rappelé ci-dessous).
6. À 17:00, débrief : les scénarios sont révélés un par un, avec la leçon de chacun.

**Prérequis** : les TP6 et TP7 sont déployés, et l'abonnement SNS est confirmé.

## Les scénarios

8 scénarios de panne, du plus simple au plus retors. L'astreinte ne connaît jamais le scénario avant d'avoir rétabli le service. Certains ne demandent aucune action : savoir le reconnaître et l'expliquer fait partie du métier.

## Pendant l'incident : la posture d'astreinte

- D'abord le **symptôme** (que voit le client ?), ensuite la cause.
- Regarder dans l'ordre : alarmes, dashboard, cibles de l'ALB, activité de l'ASG, CloudTrail (« qui a fait quoi ? »), puis les instances.
- Rétablir avant de comprendre finement : `terraform plan` révèle souvent le drift, `terraform apply` le corrige.
- Noter ce qu'on fait et à quelle heure : c'est la matière du post-mortem.

## Modèle de post-mortem (sans reproche)

- **Résumé** : quoi, quand, impact client.
- **Détection** : comment l'avons-nous su ? En combien de temps ?
- **Cause racine** : les « 5 pourquoi ».
- **Résolution** : ce qui a rétabli le service. En combien de temps ?
- **Actions** : 1 à 3 améliorations concrètes (propriétaire, échéance).

## Définition de terminé

- [ ] Deux manches jouées, les rôles ont été inversés.
- [ ] Un post-mortem par binôme dans `docs/04-postmortem.md`, avec les temps de détection et de rétablissement.
- [ ] La plateforme est de nouveau saine (`terraform plan` : « No changes ») avant le débrief.
