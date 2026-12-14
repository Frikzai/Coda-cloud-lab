# TP1 - Premier socle « à la main » (mardi, 9:50 - 10:50)

> Aujourd'hui on clique. Demain on automatise tout ça, et on comprendra pourquoi.

## Mission

CodaShop a besoin d'un serveur web joignable depuis Internet, dans un réseau à toi.

## Étapes (console AWS, région us-east-1)

1. **VPC** : crée `codashop-<prenom>-manual` en `10.20.0.0/16`. Choisis « VPC only », pas l'assistant « VPC and more » : on veut tout comprendre.
2. **Subnet** : crée `public-a` en `10.20.1.0/24` dans `us-east-1a`, puis active « Auto-assign public IPv4 ».
3. **Internet Gateway** : crée-la puis **attache-la** au VPC.
4. **Route table** : ajoute la route `0.0.0.0/0` vers l'IGW et associe la table au subnet.
5. **Security Group** : autorise HTTP 80 depuis `0.0.0.0/0` et SSH 22 depuis **l'IP de ton Codespace uniquement**. Attention : le bouton « My IP » donnerait l'IP de ton PC, pas celle du Codespace. Récupère la bonne en lançant `./setup.sh --ip` dans le terminal : c'est l'adresse affichée sur la ligne « IP admin », à saisir en « Custom ». Ne t'étonne pas si elle commence par 172 : seules les adresses de 172.16 à 172.31 sont privées, la tienne est une adresse publique.
6. **EC2** : Amazon Linux 2023, `t3.micro`, key pair `vockey`, dans ton subnet et avec ton SG. Dans **User data** :

   ```bash
   #!/bin/bash
   dnf install -y nginx
   echo "<h1>CodaShop - clic-clic edition</h1>" > /usr/share/nginx/html/index.html
   systemctl enable --now nginx
   ```

7. Ouvre `http://<IP publique>` dans ton navigateur, puis connecte-toi depuis le terminal du Codespace : `ssh -i ~/.ssh/labsuser.pem ec2-user@<IP>`.

## Questions de débrief (on y revient à 11:00)

- Combien de clics as-tu faits ? Combien de temps pour tout refaire dans `us-west-2` ?
- Qu'est-ce qui rend un subnet « public » ?
- Pourquoi l'instance est-elle inaccessible si tu oublies d'attacher l'IGW ?

## Définition de terminé

- [ ] La page CodaShop s'affiche dans le navigateur.
- [ ] La connexion SSH fonctionne depuis ton Codespace, et seulement depuis lui.

## Approfondissements

- **B1** : explique au formateur pourquoi `ping` ne répond pas, puis fais-le répondre proprement.
- **B2** : trouve dans **CloudTrail > Event history** l'appel API `RunInstances` que tu viens de déclencher.

## Nettoyage

Avant de partir, termine l'instance et supprime le VPC (la suppression du VPC emporte subnet, route table et IGW).
