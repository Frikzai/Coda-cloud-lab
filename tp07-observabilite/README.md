# TP7 - Superviser CodaShop (jeudi, 14:10 - 15:30)

## Mission

Tu ne peux pas réparer ce que tu ne vois pas. Avant l'exercice d'astreinte de 15 h 40, ton équipe doit être **alertée par mail** de toute panne.

**Prérequis** : le TP6 est déployé.

## Déploiement

```bash
cd tp07-observabilite
terraform init && terraform apply     # TF_VAR_alert_email défini ?
```

**Confirme l'abonnement SNS** en cliquant sur le lien reçu par mail. Sans ça, aucune alerte n'arrivera.

## À faire

1. Ouvre le dashboard (`terraform output dashboard_url`) et explique chaque widget à ton binôme.
2. Génère du trafic : `for i in $(seq 500); do curl -s -o /dev/null <alb_url>; done`.
3. Déclenche volontairement l'alarme `unhealthy-hosts` (stoppe nginx sur une instance). Mesure le délai entre la panne et la réception du mail.
4. Dans **CloudWatch Logs Insights**, sur le log group ECS du TP3 s'il existe encore ou sur un log group de ton choix :

   ```
   fields @timestamp, @message | sort @timestamp desc | limit 20
   ```

5. **CloudTrail** : qui a terminé une instance aujourd'hui ? (`terraform output cloudtrail_query`)

## Les 4 signaux d'or : lequel de tes widgets couvre quoi ?

| Signal | Métrique CodaShop | Alarme ? |
|---|---|---|
| Latence | | |
| Trafic | | |
| Erreurs | | |
| Saturation | | |

## Définition de terminé

- [ ] Au moins une alerte a été reçue par mail, puis son retour à OK.
- [ ] Le tableau des 4 signaux d'or est rempli.
- [ ] Tu sais retrouver « qui a fait quoi » dans CloudTrail.

## Approfondissements

- **B1** : ajoute un **canary** externe (CloudWatch Synthetics ou un simple cron `curl` qui publie une métrique custom avec `aws cloudwatch put-metric-data`). Pourquoi est-ce indispensable ? (Indice : exercice d'astreinte.)
- **B2** : installe l'agent CloudWatch sur les instances pour remonter la mémoire et le disque.
- **B3** : crée une alarme **composite** qui ne réveille l'astreinte que si 5xx ET unhealthy hosts sont en alarme en même temps.
