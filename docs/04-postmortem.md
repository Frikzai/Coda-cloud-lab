# 04 - Post-mortems de l'exercice d'astreinte

Date : jeudi 17/12. Un post-mortem par binôme, sans reproche : on cherche ce qui améliore le système, pas un coupable. Heures de Paris.

## Binôme ... (astreinte : ..., injecteur : ...) - scénario n° ...

- **Résumé** : un client sur deux voyait une page « Revenez demain. » au lieu de la boutique. L'une des deux instances (us-east-1b) servait une page modifiée ; l'autre fonctionnait. Impact : ≈ 50 % des visites pendant ... min, sans aucune erreur HTTP (réponses 200).
- **Détection** : remarquée à l'œil, en rechargeant la page et dans la boucle de requêtes du TP6 (réponses sans identifiant d'instance une fois sur deux) ; aucune alarme ne s'est déclenchée. Première trace dans la boucle : 16:42. Temps de détection : ... min.
- **Cause racine** (5 pourquoi) :
  1. Pourquoi un client sur deux voyait « Revenez demain. » ? Une instance servait un `index.html` modifié.
  2. Pourquoi était-il modifié ? Il a été réécrit à la main sur l'instance (méthode : ... SSH, Session Manager ou Instance Connect).
  3. Pourquoi était-ce possible ? Les instances acceptaient un accès administrateur manuel.
  4. Pourquoi l'ALB continuait-il à lui envoyer du trafic ? Le health check ne testait que `/health`, un fichier statique resté intact.
  5. Pourquoi aucune alerte ? Les alarmes surveillent les cibles en échec, les 5xx, la latence et le CPU : une page fausse servie en 200 n'en déclenche aucune.
- **Résolution** : instance terminée à 16:45:00 ; l'ALB a envoyé tout le trafic sur l'instance saine, puis l'ASG a relancé une instance neuve depuis le modèle propre (... à ...). On remplace une machine altérée, on ne la répare pas. Temps de rétablissement : ... min.
- **Actions** :
  1. Health check sur la vraie page `/` au lieu de `/health` : une page cassée sort la cible du trafic. Fait dans `projet-final/` (propriétaire : ..., 18/12).
  2. Plus d'accès manuel aux serveurs : Fargate sans SSH ni ECS Exec. Fait dans `projet-final/` (propriétaire : ..., 18/12).
  3. Sonde externe qui vérifie le contenu de la page (CloudWatch Synthetics) et alerte sur SNS (propriétaire : ..., échéance : ...).

## Binôme ... (astreinte : ..., injecteur : ...) - scénario n° ...

- **Résumé** :
- **Détection** : temps de détection : ... min.
- **Cause racine** :
- **Résolution** : temps de rétablissement : ... min.
- **Actions** :
