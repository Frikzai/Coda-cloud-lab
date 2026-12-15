# TP2 - Réponses

## 1. Association subnet ↔ route table
La ressource `aws_route_table_association.public`. `count = length(aws_subnet.public)` crée une association par subnet public, soit 2 (une par AZ) ; `count.index` relie chaque subnet à la table de routage publique.

## 2. `cidrsubnet(var.vpc_cidr, 8, count.index + 10)` avec `count.index = 1`
`10.10.0.0/16` + 8 bits donne un /24 ; numéro 1 + 10 = 11, donc `10.10.11.0/24` (2e subnet privé). Le décalage de 10 évite tout chevauchement avec les subnets publics `10.10.0.0/24` et `10.10.1.0/24`.

## 3. Pourquoi `LabInstanceProfile`
Dans le Learner Lab, le rôle `voclabs` ne peut pas créer de rôle IAM : on peut seulement attacher le profil fourni (`LabInstanceProfile`, rôle `LabRole`). En entreprise, on créerait un rôle dédié au moindre privilège.

# TP3 - Réponses

## Échauffement : image, conteneur, VM
Une image est un modèle figé, en lecture seule : des couches de système de fichiers et des métadonnées (commande de démarrage, ports). Un conteneur est une image en cours d'exécution : un processus isolé avec sa propre couche inscriptible, perdue quand on le supprime. Une même image peut lancer autant de conteneurs qu'on veut.

Une VM virtualise une machine entière et embarque son propre noyau : elle démarre en minutes et pèse des Go. Un conteneur partage le noyau de l'hôte et s'isole par namespaces et cgroups : il démarre en secondes et pèse des Mo. Nuance Fargate : chaque tâche a sa propre frontière d'isolation (noyau, CPU, mémoire et interface réseau non partagés avec les autres tâches).

## 1. Scale à 3 tâches
Avec `desired_count = 3`, ECS lance 3 tâches, chacune avec sa propre IP publique : 2 en us-east-1a, 1 en us-east-1b. ECS répartit les tâches entre les zones des subnets fournis, pour qu'une panne de zone n'emporte pas tout.

Recharger une même adresse renvoie toujours le même conteneur (même hostname) : chaque IP mène à une seule tâche et rien ne distribue les requêtes. Il manque un point d'entrée unique, le load balancer (ALB), qui enregistre les tâches et répartit le trafic. Sans lui, il faudrait donner 3 adresses aux clients, et elles changent à chaque remplacement de tâche.

## 2. Self-healing
Mesure du 15/12/2026, arrêt par `aws ecs stop-task` :

| Étape | Heure | Écart |
|---|---|---|
| Arrêt demandé | 14:01:48 | 0 s |
| nginx démarré dans la nouvelle tâche (logs) | 14:02:43 | ≈ 55 s |
| Service stable (`aws ecs wait services-stable`) | 14:02:53 | 65 s |

Le service ECS maintient `desired_count` : dès qu'une tâche manque, il en relance une. Le délai vient du démarrage Fargate (capacité, interface réseau dans le subnet, téléchargement de l'image), pas de la détection. `wait` interroge toutes les 15 s, d'où les 10 s d'écart avec le démarrage réel.

Avec une seule tâche et sans load balancer, le site est coupé pendant ce temps et revient sur une nouvelle IP.

## 3. Logs CloudWatch
Le driver `awslogs` envoie la sortie du conteneur dans le groupe `/ecs/codashop-<prenom>`, un flux par tâche (`web/web/<id de tâche>`). L'image nginx officielle redirige `access.log` vers la sortie standard : chaque requête y apparaît (`aws logs tail /ecs/codashop-<prenom> --filter-pattern GET`).

On y suit aussi la vie de chaque tâche : démarrage de nginx, puis `SIGQUIT` et arrêt propre quand ECS la stoppe, que ce soit un scale-in ou un arrêt manuel.

## 4. Axe contrôle ↔ simplicité
Du plus de contrôle au plus simple :

| Service | Ce que tu gères | Ce qu'AWS gère |
|---|---|---|
| EKS | cluster Kubernetes, manifestes, nœuds (sauf avec Fargate) | control plane Kubernetes |
| ECS sur EC2 | instances du cluster : AMI, mises à jour, capacité | orchestrateur |
| ECS sur Fargate | task definition, réseau, scaling | serveurs |
| App Runner | une image ou un dépôt de code | serveurs, load balancer, HTTPS, autoscaling |
| Lambda | une fonction déclenchée par un événement (15 min max) | tout le reste |

Fargate n'est pas un orchestrateur : c'est un moteur d'exécution sans serveur, utilisable par ECS comme par EKS.

## B1. Le site CodaShop en image privée sur ECR
L'image part de `php:8.3-apache`, tirée d'ECR Public pour éviter la limite de téléchargements de Docker Hub, et embarque le site du TP2 (`tp03-conteneurs/Dockerfile`). Terraform crée un dépôt ECR privé avec scan à chaque push. La task definition n'injecte la page de démo nginx que si l'image par défaut est utilisée.

```bash
REPO=$(terraform output -raw ecr_repository_url)
aws ecr get-login-password | docker login --username AWS --password-stdin ${REPO%%/*}
docker build --provenance=false -t $REPO:v1 -f Dockerfile --build-arg STUDENT=$TF_VAR_student ../tp02-terraform-socle/site
docker push $REPO:v1
terraform apply -var image=$REPO:v1
```

Sur Fargate, l'IMDS d'EC2 n'existe pas : le site lit les métadonnées de la tâche ECS (`ECS_CONTAINER_METADATA_URI_V4`). Vérification le 15/12/2026 :

```
$ curl -s "http://<IP>/?api=health"
{"status":"ok","runtime":"Fargate","instance":"task-ae00390a5fa7","az":"us-east-1b"}
```

Les logs d'accès arrivent toujours dans CloudWatch, au format Apache cette fois.

**Piège rencontré** : sans `--provenance=false`, Docker pousse un index OCI (l'image et une attestation de provenance). ECR refuse de scanner l'index (`UnsupportedImageTypeException`). Il faut viser l'image amd64 par son digest, qui avait bien été scannée au push.

**Résultat du scan de base** :

| Sévérité | Failles |
|---|---|
| CRITICAL | 16 |
| HIGH | 228 |
| MEDIUM | 31 |
| LOW | 7 |
| UNDEFINED | 956 |

Ces failles viennent des paquets Debian de l'image de base, pas du code du site, qui n'ajoute aucun paquet. Une image « officielle » n'est donc pas une image sûre. Pistes, à chiffrer au TP5 : reconstruire régulièrement avec `--pull` pour récupérer les correctifs, passer à une base plus légère (Alpine, ou une image minimale sans gestionnaire de paquets), et activer le scan amélioré (Amazon Inspector), qui indique quelles failles ont un correctif disponible.
