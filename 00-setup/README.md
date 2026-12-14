# 00 - Mise en place du poste (lundi, 16:05 - 17:05)

## Objectif

Travailler dans le **même environnement que tout le monde**, quel que soit ton PC (Mac, Windows 10 ou 11, Linux). Tout se passe dans le navigateur : **rien à installer sur ton PC**.

À la fin, `./setup.sh --check` n'affiche que des `[OK]`.

## Avant le 14 décembre (10 min, chez toi)

1. Crée un compte sur [github.com](https://github.com) si tu n'en as pas, avec une adresse e-mail que tu consultes.
2. Conseillé : demande le statut étudiant sur [education.github.com](https://education.github.com/pack) avec ton adresse ou ton certificat de scolarité CODA. Ça augmente ton quota Codespaces gratuit, et la validation peut prendre quelques jours.
3. Envoie ton nom d'utilisateur GitHub à l'école quand on te le demande.
4. Accepte l'invitation AWS Academy reçue par mail et crée ton compte.

## 1. Crée ton dépôt et ton Codespace

1. Ouvre le dépôt modèle du cours : https://github.com/Coda-Avignon/b3-sr-2027-coda-cloud-lab (tu dois être connecté à GitHub).
2. Clique sur **Use this template > Create a new repository**. Choisis ton compte comme propriétaire, un nom comme `coda-cloud-lab`, et la visibilité **Private**.
3. Dans **ton** nouveau dépôt, clique sur **Code > Codespaces > Create codespace on main**.
4. Patiente 2 à 3 minutes au premier démarrage. VS Code s'ouvre dans le navigateur, avec Terraform, l'AWS CLI, Git et Docker déjà installés.

> Ton Codespace s'arrête tout seul après 30 minutes d'inactivité. Tes fichiers sont conservés. Pour le retrouver : [github.com/codespaces](https://github.com/codespaces).

## 2. Démarre le Learner Lab

1. Connecte-toi à AWS Academy, ouvre le cours, puis **Modules > Atelier pour étudiants de l'AWS Academy > Lancer l'atelier pour étudiants de l'AWS Academy**.
2. À la première ouverture, lis et accepte les conditions d'utilisation (bouton **I Agree** en bas de la page).
3. Clique sur **Start Lab** et attends que le voyant à côté de « AWS » passe au vert (4 à 5 minutes la toute première fois). Une session dure 4 h.
4. Récupère la clé SSH : **AWS Details > Download PEM** (fichier `labsuser.pem`).
5. Glisse `labsuser.pem` dans l'explorateur de fichiers de VS Code, à la racine du dépôt. `setup.sh` le déplacera en lieu sûr, hors du dépôt.

## 3. Lance le script de configuration

Dans le terminal de VS Code (**Terminal > New Terminal**) :

```bash
./setup.sh
```

Le script te demande :

1. ton prénom (minuscules, sans accent, 12 caractères max) ;
2. le bloc d'identifiants du Learner Lab (**AWS Details > AWS CLI > Show**) : colle-le, puis appuie sur Entrée sur une ligne vide ;
3. ton e-mail, pour les alertes du TP7.

Il range la clé SSH, détecte l'IP de ton Codespace et vérifie que tout fonctionne. Ouvre ensuite un **nouveau terminal** pour charger les variables.

## 4. Désignez le dépôt d'équipe

Chaque équipe tient son dossier d'exploitation dans un seul dépôt, le **dépôt d'équipe** : c'est simplement le dépôt de l'un de vous.

1. Choisissez ensemble le membre dont le dépôt servira de dépôt d'équipe.
2. Ce membre ouvre son dépôt sur GitHub, va dans **Settings > Collaborators > Add people** et invite chaque équipier par son nom d'utilisateur GitHub.
3. Chaque équipier accepte l'invitation reçue par e-mail (ou sur [github.com/notifications](https://github.com/notifications)).

Tu continues à faire les TP dans **ton** dépôt et **ton** Learner Lab : le dépôt d'équipe sert au dossier `docs/` et au projet final.

## Chaque matin, ou quand tu vois « ExpiredToken »

La session Learner Lab dure 4 h et ses identifiants changent à chaque démarrage. L'adresse IP de ton Codespace peut changer elle aussi quand il redémarre. Une seule commande remet les deux à jour :

```bash
./setup.sh --creds && source ~/.coda-env    # recolle le nouveau bloc d'identifiants
```

Si une connexion SSH vers une instance EC2 n'aboutit plus, l'IP de ton Codespace a sans doute changé :

```bash
./setup.sh --ip && source ~/.coda-env    # puis terraform apply dans le TP concerné
```

## Plan B : AWS CloudShell

Si Codespaces est indisponible, clique sur l'icône `>_` dans la console AWS pour ouvrir CloudShell, puis :

```bash
sudo dnf install -y dnf-plugins-core git
sudo dnf config-manager --add-repo https://rpm.releases.hashicorp.com/AmazonLinux/hashicorp.repo
sudo dnf install -y terraform
git clone https://github.com/<ton-compte>/coda-cloud-lab.git && cd coda-cloud-lab
./setup.sh
```

CloudShell a déjà tes identifiants AWS : à l'étape 2 du script, colle quand même le bloc du Learner Lab.

## Option : ton propre Linux ou WSL

Codespaces reste l'environnement du module : c'est le seul pour lequel le formateur assure le support. Si tu es à l'aise avec ton propre Linux (ou WSL sous Windows), tu peux l'utiliser à tes risques, à ces conditions :

- tu installes toi-même Terraform, l'AWS CLI v2, Git, `jq` et un client SSH (Docker ne sert qu'au TP3) ;
- tu clones **ton** dépôt, tu lances `./setup.sh`, et `./setup.sh --check` n'affiche que des `[OK]` ;
- en cas de souci, tu reviens sur Codespaces plutôt que de bloquer ton équipe.

À savoir : les connexions SSH partent alors du réseau où tu te trouves (celui de l'école, ou le tien), dont l'adresse IP publique est partagée avec les autres. Si tu changes de réseau, relance `./setup.sh --ip`, puis `terraform apply`.

## Règles d'or

- **Jamais** de clé, de mot de passe ni de fichier `.pem` dans Git. Le `.gitignore` est là pour t'aider, mais ne t'en remets pas qu'à lui.
- Un `terraform destroy` chaque soir, dans chaque TP encore déployé.

## Définition de terminé

- [ ] Mon Codespace est ouvert sur **mon** dépôt, créé à partir du modèle.
- [ ] `./setup.sh --check` n'affiche que des `[OK]` : Terraform, AWS CLI, connexion AWS et variables.
- [ ] `ls -l ~/.ssh/labsuser.pem` affiche les droits `-r--------`.
- [ ] Mon équipe a choisi son dépôt d'équipe, et j'y ai accès.
