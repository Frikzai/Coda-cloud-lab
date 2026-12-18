<?php
declare(strict_types=1);

$t0 = hrtime(true);

function e(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
}

function imds(string $path): string
{
    static $token = null;
    $token ??= (string) @file_get_contents('http://169.254.169.254/latest/api/token', false, stream_context_create([
        'http' => ['method' => 'PUT', 'header' => "X-aws-ec2-metadata-token-ttl-seconds: 60\r\n", 'timeout' => 1],
    ]));
    if ($token === '') {
        return 'hors EC2';
    }
    $value = @file_get_contents("http://169.254.169.254/latest/meta-data/$path", false, stream_context_create([
        'http' => ['header' => "X-aws-ec2-metadata-token: $token\r\n", 'timeout' => 1],
    ]));
    return $value === false ? 'inconnu' : $value;
}

function host(): array
{
    $uri = getenv('ECS_CONTAINER_METADATA_URI_V4');
    if ($uri) {
        $task = json_decode((string) @file_get_contents("$uri/task", false, stream_context_create(['http' => ['timeout' => 1]])), true) ?: [];
        return [
            'kind' => 'Fargate',
            'id' => 'task-' . substr(basename((string) ($task['TaskARN'] ?? 'inconnue')), 0, 12),
            'az' => (string) ($task['AvailabilityZone'] ?? 'inconnue'),
            'type' => 'Fargate ' . ($task['Limits']['CPU'] ?? '?') . ' vCPU',
        ];
    }
    return ['kind' => 'EC2', 'id' => imds('instance-id'), 'az' => imds('placement/availability-zone'), 'type' => imds('instance-type')];
}

function letters(string $text, int &$i, bool $hue = false): string
{
    $words = [];
    foreach (explode(' ', $text) as $word) {
        $html = '';
        foreach (preg_split('//u', $word, -1, PREG_SPLIT_NO_EMPTY) as $k => $ch) {
            $style = '--i:' . $i++ . ($hue ? ';--h:' . (80 + $k * 26) : '');
            $html .= '<span class="ch" style="' . $style . '">' . e($ch) . '</span>';
        }
        $words[] = '<span class="word">' . $html . '</span>';
    }
    return implode(' ', $words);
}

if (isset($_GET['api'])) {
    header('Content-Type: application/json');
    header('Cache-Control: no-store');
    if ($_GET['api'] === 'health') {
        $h = host();
        echo json_encode(['status' => 'ok', 'runtime' => $h['kind'], 'instance' => $h['id'], 'az' => $h['az'], 'db_az' => getenv('DB_AZ') ?: null]);
        exit;
    }
    $mem = [];
    preg_match('/MemTotal:\s+(\d+).*?MemAvailable:\s+(\d+)/s', (string) @file_get_contents('/proc/meminfo'), $mem);
    echo json_encode([
        'uptime' => (int) (float) @file_get_contents('/proc/uptime'),
        'load' => round((sys_getloadavg() ?: [0])[0], 2),
        'mem' => $mem ? round(100 - 100 * (int) $mem[2] / (int) $mem[1], 1) : null,
        'time' => gmdate('H:i:s'),
    ]);
    exit;
}

$catalog = json_decode(<<<'JSON'
{
  "products": [
    {"name": "Hoodie « Deploy Friday »", "tag": "Textile", "price": 59, "glyph": "{ }", "model": "hoodie", "c1": "#7c5cff", "c2": "#00d4ff",
     "desc": "Coton bio épais, poche kangourou taille clavier 60 % et « it works on my machine » brodé dans le dos.",
     "specs": ["Coton bio 350 g/m²", "XS → XXL", "Broderie dos"]},
    {"name": "Mug « Shebang »", "tag": "Maison", "price": 18, "glyph": "#!", "model": "mug", "c1": "#c6ff3d", "c2": "#00d4ff",
     "desc": "330 ml de café chaud : de quoi tenir tout un terraform apply, et même le destroy.",
     "specs": ["Céramique 330 ml", "Lave-vaisselle", "#!/bin/bash"]},
    {"name": "Clavier 65 % « Root »", "tag": "Setup", "price": 129, "glyph": "~/", "model": "keyboard", "c1": "#ff4fd8", "c2": "#7c5cff",
     "desc": "Switchs tactiles, keycaps PBT et une touche Échap dorée pour quitter vim avec classe.",
     "specs": ["Switchs tactiles", "Keycaps PBT", "USB-C"]},
    {"name": "Stickers « Cloud Native » ×12", "tag": "Goodies", "price": 9, "glyph": "λ", "model": "stickers", "c1": "#00d4ff", "c2": "#c6ff3d",
     "desc": "VPC, IGW, IMDSv2, subnet privé : douze stickers pour refaire ton schéma d’archi sur ton laptop.",
     "specs": ["Vinyle mat", "Waterproof", "12 designs"]},
    {"name": "Casquette « 404 »", "tag": "Textile", "price": 29, "glyph": "404", "model": "cap", "c1": "#ff8a3d", "c2": "#ff4fd8",
     "desc": "Introuvable ailleurs. Brodée, réglable et garantie sans single point of failure.",
     "specs": ["Coton twill", "Taille unique", "Brodée"]},
    {"name": "Tapis XXL « apply »", "tag": "Setup", "price": 35, "glyph": "$_", "model": "mat", "c1": "#7c5cff", "c2": "#ff4fd8",
     "desc": "90 × 40 cm de calme pour ton setup, avec la cheat sheet Terraform imprimée dans le coin.",
     "specs": ["90 × 40 cm", "Antidérapant", "Cheat sheet"]}
  ],
  "ticker": ["Livraison offerte dès 50 €", "Déployé avec Terraform", "IMDSv2 obligatoire", "Disque chiffré", "2 zones de dispo", "Recréé en 3 minutes"],
  "stats": [[2, "zones de disponibilité"], [4, "subnets publics et privés"], [1, "commande pour tout recréer"], [3, "minutes de terraform apply"]]
}
JSON, true, 512, JSON_THROW_ON_ERROR);

$products = $catalog['products'];
$tags = array_values(array_unique(array_column($products, 'tag')));

$ec2 = host();
$fg = $ec2['kind'] === 'Fargate';
$alb = isset($_SERVER['HTTP_X_AMZN_TRACE_ID']);
$dbAz = getenv('DB_HOST') ? (string) getenv('DB_AZ') : '';
$student = trim((string) @file_get_contents('/etc/codashop-student')) ?: 'toi';
$version = substr(trim((string) @file_get_contents('/etc/codashop-version')), 0, 7) ?: 'dev';

$term = $fg ? [
    ['cmd', $alb ? '$ terraform apply' : '$ terraform apply -var image=$REPO:v1'],
    ['out', 'aws_ecs_service.web: Modifications complete after 2s'],
    ['ok', 'Apply complete!'],
    ['cmd', '$ curl -s $ECS_CONTAINER_METADATA_URI_V4/task | jq -r .TaskARN'],
    ['out', $ec2['id']],
    ['cmd', '$ apachectl -t'],
    ['ok', 'Syntax OK'],
] : [
    ['cmd', '$ terraform apply tfplan'],
    ['out', 'aws_instance.web: Creation complete after 13s'],
    ['ok', 'Apply complete!'],
    ['cmd', '$ curl -sH "X-aws-ec2-metadata-token: $T" 169.254.169.254/latest/meta-data/instance-id'],
    ['out', $ec2['id']],
    ['cmd', '$ systemctl is-active nginx php-fpm'],
    ['ok', 'active'],
    ['ok', 'active'],
];

$news = null;
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    $news = filter_input(INPUT_POST, 'email', FILTER_VALIDATE_EMAIL)
        ? ['ok', 'Merci ! (démo : aucune adresse n’est enregistrée)']
        : ['ko', 'Cette adresse ne semble pas valide.'];
}

$facts = [
    [$fg ? 'Tâche' : 'Instance', $ec2['id']],
    ['Zone', $ec2['az']],
    ['Entrée', $alb ? 'Load balancer (ALB), 2 zones' : 'IP publique directe'],
    ...($dbAz ? [['Base', 'RDS MySQL, subnet privé ' . $dbAz]] : []),
    ['Type', $ec2['type']],
    ['Métadonnées', $fg ? 'ECS task metadata v4' : 'IMDSv2 + jeton'],
    ['Runtime', 'PHP ' . PHP_VERSION],
    ['Rendu serveur', number_format((hrtime(true) - $t0) / 1e6, 1, ',', ' ') . ' ms'],
];
?>
<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CodaShop · le merch des devs</title>
<meta name="description" content="CodaShop : hoodies, mugs et claviers pour les devs. Servi en direct depuis AWS et déployé en Terraform.">
<meta name="theme-color" content="#07070c">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='9' fill='%23c6ff3d'/%3E%3Ccircle cx='16' cy='16' r='6' fill='%2307070c'/%3E%3C/svg%3E">
<script>(function(d){d.classList.add('js');try{if(!sessionStorage.getItem('codashop-intro')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){d.classList.add('opening');setTimeout(function(){d.classList.remove('opening')},4500)}}catch(e){}})(document.documentElement)</script>
<link rel="stylesheet" href="assets/style.css?v=<?= e($version) ?>">
<script src="assets/app.js?v=<?= e($version) ?>" defer></script>
<script src="assets/game.js?v=<?= e($version) ?>" defer></script>
<script src="assets/merch3d.js?v=<?= e($version) ?>" defer></script>
</head>
<body>
<div class="opener" aria-hidden="true">
  <i class="o-grain"></i>
  <i class="o-seam"></i>
  <i class="o-flare"></i>
  <div class="o-txt">
    <p class="o-card" style="--d:.15s"><?= $fg ? 'Un conteneur <b>Fargate</b>' : 'Une instance <b>EC2</b>' ?> présente</p>
    <p class="o-card" style="--d:1.2s">Une production <b>Terraform</b></p>
    <p class="o-logo"><i class="dot"></i>coda<b>shop</b></p>
    <p class="o-l2"><?= e($ec2['az']) ?> · <?= e($ec2['type']) ?></p>
  </div>
  <p class="o-loc">Virginie du Nord · <?= e($ec2['az']) ?> · <time></time> UTC</p>
  <span class="o-skip">clic ou touche pour passer</span>
</div>
<div class="progress" aria-hidden="true"></div>

<header class="top">
  <div class="brand">
    <a class="logo" href="#top" aria-label="CodaShop, accueil"><i class="dot"></i>coda<b>shop</b></a>
    <button class="play" type="button" aria-haspopup="dialog" aria-label="Jouer à Astreinte, le mini-jeu">
      <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="7" width="20" height="11" rx="5.5"/><path d="M7.5 10.5v3M6 12h3M15.5 11.5h.01M18 13.5h.01"/></svg>
    </button>
  </div>
  <nav aria-label="Navigation principale">
    <a href="#shop">Collection</a>
    <a href="#live">Live</a>
    <a href="#infra">Sous le capot</a>
    <a href="#news">Newsletter</a>
  </nav>
  <div class="tools">
    <a class="deck" href="presentation.html" aria-label="Présentation"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8"/></svg><span>Présentation</span></a>
    <button class="kbd" type="button" aria-label="Ouvrir la palette de commandes (Ctrl ou Cmd + K)" aria-haspopup="dialog">⌘K</button>
    <button class="cart" type="button" aria-label="Panier vide" aria-haspopup="dialog">
      <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1.2 12H6.2L5 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>
      <b hidden>0</b>
    </button>
  </div>
</header>

<main id="top">
  <section class="hero">
    <canvas class="gl" aria-hidden="true"></canvas>
    <div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div><div class="grid-bg"></div>
    <div class="scene" aria-hidden="true">
      <div class="cam">
        <i class="cube" style="--x:7%;--y:18%;--z:-120px;--s:96px;--c:var(--violet);--t:26s"><i><b></b><b></b><b></b><b></b><b></b><b></b></i></i>
        <i class="cube" style="--x:84%;--y:14%;--z:-380px;--s:120px;--c:var(--cyan);--t:30s;--dir:reverse"><i><b></b><b></b><b></b><b></b><b></b><b></b></i></i>
        <i class="cube" style="--x:88%;--y:62%;--z:120px;--s:74px;--c:var(--lime);--t:20s"><i><b></b><b></b><b></b><b></b><b></b><b></b></i></i>
        <i class="cube" style="--x:4%;--y:70%;--z:60px;--s:64px;--c:var(--pink);--t:18s;--dir:reverse"><i><b></b><b></b><b></b><b></b><b></b><b></b></i></i>
        <i class="cube" style="--x:22%;--y:84%;--z:-520px;--s:140px;--c:var(--cyan);--t:34s"><i><b></b><b></b><b></b><b></b><b></b><b></b></i></i>
        <i class="cube" style="--x:66%;--y:86%;--z:-260px;--s:56px;--c:var(--violet);--t:16s"><i><b></b><b></b><b></b><b></b><b></b><b></b></i></i>
        <i class="cube" style="--x:30%;--y:8%;--z:-700px;--s:90px;--c:var(--lime);--t:28s;--dir:reverse"><i><b></b><b></b><b></b><b></b><b></b><b></b></i></i>
        <i class="cube" style="--x:58%;--y:6%;--z:-180px;--s:44px;--c:var(--pink);--t:14s"><i><b></b><b></b><b></b><b></b><b></b><b></b></i></i>
      </div>
    </div>
    <div class="hero-in wrap">
      <span class="chip reveal"><i class="dot"></i>En ligne · <?= e($ec2['az']) ?> · par <?= e($student) ?></span>
      <h1 class="title">
        <span class="sr-only">Le merch des devs qui déploient le vendredi.</span>
        <span aria-hidden="true"><?php $i = 0; echo letters('Le merch des devs qui déploient le', $i); ?> <span class="hl"><?= letters('vendredi.', $i, true) ?><svg class="squiggle" viewBox="0 0 300 20" preserveAspectRatio="none"><path pathLength="1" d="M3 13C50 3 95 3 140 11s95 9 157-5"/></svg></span></span>
      </h1>
      <p class="sub reveal" style="--d:12">Hoodies, mugs et claviers pour celles et ceux qui font tourner le cloud. Cette boutique est servie en direct par <?= $fg ? 'un conteneur Fargate monté' : 'une instance EC2 montée' ?> en Terraform.</p>
      <div class="cta reveal" style="--d:14">
        <a class="btn btn-main magnet" href="#shop">Voir la collection <span class="arr">→</span></a>
        <a class="btn btn-ghost magnet" href="#live">Voir le serveur en direct</a>
      </div>
    </div>
    <a class="scroll-hint" href="#shop" aria-label="Défiler vers la collection"><span></span></a>
  </section>

  <div class="marquee">
    <div class="track">
      <?php foreach ([false, true] as $copy): ?>
      <div class="half"<?= $copy ? ' aria-hidden="true"' : '' ?>>
        <?php foreach ($catalog['ticker'] as $t): ?><span><?= e($t) ?></span><i aria-hidden="true">✦</i><?php endforeach ?>
      </div>
      <?php endforeach ?>
    </div>
  </div>

  <section class="sec" id="shop">
    <div class="wrap">
      <p class="kicker reveal" data-scramble>Collection hiver</p>
      <h2 class="h2 reveal" style="--d:1">Pensé pour le terminal,<br>porté en prod.</h2>
      <p class="lead reveal" style="--d:2">Six pièces, zéro dette technique. Filtre, retourne les cartes pour les détails, remplis ton panier : tout est animé en CSS, JavaScript et WebGL natifs, sans aucune librairie.</p>
      <div class="filters reveal" style="--d:3" role="group" aria-label="Filtrer par catégorie">
        <button type="button" data-f="*" aria-pressed="true">Tout</button>
        <?php foreach ($tags as $tag): ?><button type="button" data-f="<?= e($tag) ?>" aria-pressed="false"><?= e($tag) ?></button><?php endforeach ?>
      </div>
      <ul class="grid">
        <?php foreach ($products as $k => $p): ?>
        <li class="reveal" style="--d:<?= $k % 3 ?>;view-transition-name:p<?= $k ?>" data-tag="<?= e($p['tag']) ?>">
          <article class="card">
            <div class="flip">
              <div class="face front">
                <div class="visual" data-model="<?= e($p['model']) ?>" style="--c1:<?= $p['c1'] ?>;--c2:<?= $p['c2'] ?>">
                  <span class="tag"><?= e($p['tag']) ?></span>
                  <span class="glyph" aria-hidden="true"><?= e($p['glyph']) ?></span>
                </div>
                <div class="meta">
                  <div>
                    <h3><?= e($p['name']) ?></h3>
                    <p class="price"><?= number_format($p['price'], 2, ',', ' ') ?>&nbsp;€</p>
                  </div>
                  <div class="acts">
                    <button class="ibtn view3d" type="button" aria-haspopup="dialog" aria-label="Aperçu 3D : <?= e($p['name']) ?>" hidden>
                      <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/></svg>
                    </button>
                    <button class="ibtn info" type="button" aria-label="Détails : <?= e($p['name']) ?>">
                      <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v6M12 7h.01"/><circle cx="12" cy="12" r="9"/></svg>
                    </button>
                    <button class="ibtn add" type="button" data-i="<?= $k ?>" data-name="<?= e($p['name']) ?>" data-price="<?= $p['price'] ?>" aria-label="Ajouter <?= e($p['name']) ?> au panier">
                      <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
                    </button>
                  </div>
                </div>
              </div>
              <div class="face back" inert>
                <span class="tag"><?= e($p['tag']) ?></span>
                <h3><?= e($p['name']) ?></h3>
                <p class="desc"><?= e($p['desc']) ?></p>
                <ul class="specs"><?php foreach ($p['specs'] as $s): ?><li><?= e($s) ?></li><?php endforeach ?></ul>
                <div class="back-acts">
                  <button class="btn btn-ghost info" type="button">← Retour</button>
                  <button class="btn btn-main add" type="button" data-i="<?= $k ?>">Ajouter · <?= number_format($p['price'], 2, ',', ' ') ?>&nbsp;€</button>
                </div>
              </div>
            </div>
          </article>
        </li>
        <?php endforeach ?>
      </ul>
    </div>
  </section>

  <section class="stats" aria-label="Le socle en chiffres">
    <div class="wrap stat-grid">
      <?php foreach ($catalog['stats'] as $k => [$n, $label]): ?>
      <div class="stat reveal" style="--d:<?= $k ?>"><b data-count="<?= $n ?>"><?= $n ?></b><span><?= e($label) ?></span></div>
      <?php endforeach ?>
    </div>
  </section>

  <section class="sec" id="live">
    <div class="wrap live">
      <div class="globe-wrap reveal">
        <canvas class="globe" role="img" aria-label="Globe 3D : la boutique est servie depuis us-east-1, en Virginie du Nord, vers Paris, Montréal, Dakar et São Paulo"></canvas>
        <p class="hint" aria-hidden="true">← glisse pour faire tourner →</p>
        <p class="flight" role="status" hidden></p>
      </div>
      <div>
        <p class="kicker reveal" data-scramble>Live · <?= e($ec2['az']) ?></p>
        <h2 class="h2 reveal" style="--d:1">Servi depuis la Virginie,<br>livré jusqu'à toi.</h2>
        <p class="lead reveal" style="--d:2">Ces chiffres sortent du serveur en direct : PHP lit <code>/proc</code> via <code>?api=stats</code>, rafraîchi toutes les 5 secondes. Le health check répond sur <code>?api=health</code>.</p>
        <p class="status reveal" style="--d:3" role="status"><i class="dot"></i><span>Connexion au serveur…</span></p>
        <div class="metrics">
          <div class="metric reveal" style="--d:4"><span>Uptime</span><b data-m="uptime">—</b></div>
          <div class="metric reveal" style="--d:5"><span>Charge 1 min</span><b data-m="load">—</b><canvas class="spark" aria-hidden="true"></canvas></div>
          <div class="metric reveal" style="--d:6"><span>Mémoire utilisée</span><b data-m="mem">—</b><i class="bar"><i></i></i></div>
          <div class="metric reveal" style="--d:7"><span>Heure serveur (UTC)</span><b data-m="time">—</b></div>
        </div>
      </div>
    </div>
  </section>

  <section class="voyage" id="voyage" aria-labelledby="v-title">
    <div class="v-stick">
      <div class="v-head">
        <p class="kicker">Plan-séquence</p>
        <h2 class="v-h" id="v-title">Le voyage d’une commande</h2>
        <span class="v-hint" aria-hidden="true">défile pour suivre la requête ↓</span>
      </div>
      <i class="v-floor" aria-hidden="true"></i>
      <div class="v-world">
      <article class="shot" data-n="01" style="--i:0;--side:-1">
        <p class="kicker">Plan 1 · Ton navigateur</p>
        <h3>Tu cliques sur « Commander ».</h3>
        <p>Ton navigateur envoie une requête HTTP <?= $alb ? 'au load balancer (ALB)' : 'à l’IP publique ' . ($fg ? 'de la tâche' : 'de l’instance') ?>, de l’autre côté de l’Atlantique.</p>
        <code class="v-code">GET / HTTP/1.1</code>
      </article>
      <article class="shot" data-n="02" style="--i:1;--side:1">
        <p class="kicker">Plan 2 · Internet Gateway</p>
        <h3>La porte d’entrée du VPC.</h3>
        <p>La requête entre dans le VPC 10.10.0.0/16 par son Internet Gateway.</p>
        <code class="v-code">aws_internet_gateway.igw</code>
      </article>
      <article class="shot" data-n="03" style="--i:2;--side:-1">
        <p class="kicker">Plan 3 · Table de routage</p>
        <h3>0.0.0.0/0 → igw</h3>
        <p>La route par défaut du sous-réseau public pointe vers la gateway : c’est elle qui rend ce sous-réseau public.</p>
        <code class="v-code">aws_route_table.public</code>
      </article>
      <article class="shot" data-n="04" style="--i:3;--side:1">
        <?php if ($alb): ?>
        <p class="kicker">Plan 4 · Load balancer</p>
        <h3>L’ALB choisit <?= $fg ? 'une tâche saine' : 'une instance saine' ?>.</h3>
        <p>Seul le load balancer accepte HTTP depuis Internet. Il envoie la requête à <?= $fg ? 'une tâche' : 'une instance' ?> en bonne santé, dans l’une des deux zones ; le security group <?= $fg ? 'des tâches' : 'des instances' ?> n’accepte que lui.<?= $fg ? ' Pas de SSH.' : '' ?></p>
        <code class="v-code">tcp/80 ← sg-alb · ALLOW</code>
        <?php else: ?>
        <p class="kicker">Plan 4 · Security group</p>
        <h3>Port 80 : on entre.</h3>
        <p>Le pare-feu de l’instance accepte HTTP depuis partout, SSH seulement depuis l’IP d’admin. Le reste est refusé.</p>
        <code class="v-code">tcp/80 ← 0.0.0.0/0 · ALLOW</code>
        <?php endif ?>
      </article>
      <article class="shot" data-n="05" style="--i:4;--side:-1">
        <p class="kicker">Plan 5 · <?= $fg ? 'Fargate + Apache' : 'EC2 + nginx' ?></p>
        <h3><?= $fg ? 'Apache' : 'nginx' ?> décroche.</h3>
        <p><?= $fg ? 'Dans la tâche' : 'Sur l’instance' ?> <?= e($ec2['type']) ?> en <?= e($ec2['az']) ?>, <?= $fg ? 'Apache reçoit la requête et la confie à PHP.' : 'nginx reçoit la requête et passe la main à php-fpm.' ?></p>
        <code class="v-code"><?= $fg ? 'SetHandler application/x-httpd-php' : 'location ~ \.php$ → php-fpm' ?></code>
      </article>
      <article class="shot" data-n="06" style="--i:5;--side:1">
        <p class="kicker">Plan 6 · PHP</p>
        <h3>La page est fabriquée, puis renvoyée.</h3>
        <p>PHP demande l’identité <?= $fg ? 'de la tâche à l’endpoint de métadonnées ECS' : 'de l’instance à IMDSv2' ?>, assemble cette page et la renvoie à ton navigateur.</p>
        <p class="v-rtt" hidden>Aller-retour mesuré à l’instant : <b></b></p>
        <code class="v-code">HTTP/1.1 200 OK</code>
      </article>
      </div>
      <i class="cube v-pkt" aria-hidden="true" style="--s:44px;--c:var(--lime);--t:7s"><i><b></b><b></b><b></b><b></b><b></b><b></b></i></i>
      <i class="lb lb-t" aria-hidden="true"></i><i class="lb lb-b" aria-hidden="true"></i>
      <p class="v-tc" aria-hidden="true"><i></i><b>PLAN 1/6</b></p>
      <i class="v-bar" aria-hidden="true"></i>
    </div>
  </section>

  <section class="sec" id="infra">
    <div class="wrap infra">
      <div>
        <p class="kicker reveal" data-scramble>Sous le capot</p>
        <h2 class="h2 reveal" style="--d:1">Cette page sort tout juste <?= $fg ? 'd’un conteneur Fargate' : 'd’une EC2' ?>.</h2>
        <?php if ($fg): ?>
        <p class="lead reveal" style="--d:2">À chaque requête, PHP lit les métadonnées de la tâche ECS. Arrête la tâche : ECS en relance une autre et l'ID change.<?= $alb ? ' Recharge la page : l’ALB alterne entre les tâches des deux zones.' : '' ?></p>
        <?php else: ?>
        <p class="lead reveal" style="--d:2">À chaque requête, PHP interroge les métadonnées de l'instance (IMDSv2, avec jeton). Fais un <code>terraform destroy</code> puis un <code>apply</code> et recharge : l'ID change.</p>
        <?php endif ?>
        <dl class="facts">
          <?php foreach ($facts as $k => [$label, $value]): ?>
          <div class="reveal" style="--d:<?= $k + 3 ?>"><dt><?= e($label) ?></dt><dd><?= e($value) ?></dd></div>
          <?php endforeach ?>
        </dl>
      </div>
      <div class="term reveal" style="--d:2" data-student="<?= e($student) ?>" data-id="<?= e($ec2['id']) ?>" data-az="<?= e($ec2['az']) ?>" data-type="<?= e($ec2['type']) ?>">
        <div class="term-bar"><i></i><i></i><i></i><span><?= $fg ? 'root' : 'ec2-user' ?>@<?= e($ec2['id']) ?></span></div>
        <pre class="term-body"><?php foreach ($term as [$cls, $txt]): ?><span class="ln <?= $cls ?>"><?= e($txt) ?></span><?php endforeach ?></pre>
        <form class="prompt" hidden>
          <label class="sr-only" for="sh">Commande du terminal</label>
          <span aria-hidden="true">$</span>
          <input id="sh" autocomplete="off" spellcheck="false" placeholder="tape help puis Entrée">
        </form>
      </div>
    </div>
    <div class="wrap i3d-wrap reveal">
      <canvas class="i3d" hidden role="img" data-kind="<?= e($ec2['kind']) ?>" data-id="<?= e($ec2['id']) ?>" data-az="<?= e($ec2['az']) ?>" data-type="<?= e($ec2['type']) ?>"<?= $alb ? ' data-alb="1"' : '' ?><?= $dbAz ? ' data-db="' . e($dbAz) . '"' : '' ?> aria-label="Maquette 3D du socle Terraform : un VPC 10.10.0.0/16 sur deux zones, deux subnets publics routés vers l’Internet Gateway, deux subnets privés sans route Internet<?= $alb ? ', un load balancer à cheval sur les deux subnets publics et une ' . ($fg ? 'tâche Fargate' : 'instance EC2') . ' dans chacun' : ', et ' . ($fg ? 'la tâche Fargate' : 'l’instance EC2') . ' dans le subnet public de ' . e($ec2['az']) ?><?= $dbAz ? ', et la base RDS MySQL dans le subnet privé de ' . e($dbAz) : '' ?>"></canvas>
      <ul class="i3d-key">
        <li><i style="--k:#c6ff3d"></i>Subnets publics 10.10.0.0/24 et 10.10.1.0/24, route 0.0.0.0/0 vers l’IGW</li>
        <li><i style="--k:#b9a6ff"></i>Subnets privés 10.10.10.0/24 et 10.10.11.0/24, sans NAT</li>
        <?php if ($alb): ?><li><i style="--k:#ff4fd8"></i>ALB : seul point d’entrée, répartit les requêtes sur les 2 zones</li><?php endif ?>
        <?php if ($dbAz): ?><li><i style="--k:#ff8a3d"></i>Base RDS MySQL : subnet privé, port 3306 ouvert aux tâches seulement, sauvegardes 7 jours</li><?php endif ?>
        <li><i style="--k:#00d4ff"></i><?= $alb ? 'Security groups : 80 ouvert sur l’ALB seulement, ' . ($fg ? 'tâches' : 'instances') . ' joignables par l’ALB' : 'Security group : 80 ouvert, 22 réservé à l’admin' ?></li>
        <li>Glisse pour tourner · paquets verts : requêtes, bleus : réponses</li>
      </ul>
    </div>
  </section>

  <section class="sec" id="news">
    <div class="wrap">
      <div class="news reveal">
        <p class="kicker" data-scramble>Newsletter</p>
        <h2 class="h2">Un mail par release.<br>Jamais de spam.</h2>
        <form class="form" method="post" action="#news">
          <label class="sr-only" for="email">Adresse e-mail</label>
          <input id="email" name="email" type="email" required placeholder="toi@exemple.dev" autocomplete="email">
          <button class="btn btn-main magnet" type="submit">S'inscrire <span class="arr">→</span></button>
        </form>
        <?php if ($news): ?><p class="note <?= $news[0] ?>" role="status"><?= e($news[1]) ?></p><?php endif ?>
      </div>
    </div>
  </section>
</main>

<footer class="foot">
  <div class="wrap">
    <p class="mega" aria-hidden="true">codashop</p>
    <div class="foot-row">
      <span>© <?= date('Y') ?> CodaShop · projet pédagogique, rien n'est à vendre</span>
      <span>Servi par <?= e($ec2['id']) ?> · <?= e($ec2['az']) ?> · version <?= e($version) ?></span>
    </div>
  </div>
</footer>

<div class="scrim"></div>
<aside class="drawer" role="dialog" aria-modal="true" aria-label="Panier" inert>
  <header><h2>Panier</h2><button class="x" type="button" aria-label="Fermer le panier">×</button></header>
  <div class="ship"><p class="ship-t"></p><i class="bar"><i></i></i></div>
  <ul class="lines"></ul>
  <label class="dest-l">Livrer à
    <select class="dest"><option value="1">Paris</option><option value="2">Montréal</option><option value="3">Dakar</option><option value="4">São Paulo</option></select>
  </label>
  <p class="total"><span>Total</span><b>0,00 €</b></p>
  <button class="btn btn-main checkout" type="button">Commander (démo)</button>
</aside>

<dialog class="pal" aria-label="Palette de commandes">
  <input class="pal-in" type="text" role="combobox" aria-controls="pal-list" aria-expanded="true" aria-label="Rechercher une action" placeholder="Produit, section ou commande…" autocomplete="off">
  <ul class="pal-list" id="pal-list" role="listbox"></ul>
</dialog>

<dialog class="viewer" aria-labelledby="v3-title">
  <div class="a-head">
    <b id="v3-title">Aperçu 3D</b>
    <form method="dialog"><button class="a-x" aria-label="Fermer l’aperçu">×</button></form>
  </div>
  <canvas class="v3-cv" tabindex="0" role="img"></canvas>
  <p class="v3-hint">Glisse pour tourner · molette ou +/− pour zoomer</p>
  <div class="v3-bar">
    <div class="v3-sw" role="group" aria-label="Couleurs" hidden></div>
    <button class="btn btn-ghost v3-ex" type="button" aria-pressed="false" hidden>Vue éclatée</button>
    <p class="v3-price"></p>
    <button class="btn btn-main add v3-add" type="button">Ajouter au panier</button>
  </div>
</dialog>

<dialog class="arcade" aria-labelledby="a-title">
  <div class="a-head">
    <b id="a-title">Astreinte</b>
    <button class="a-mute" type="button">son : on</button>
    <form method="dialog"><button class="a-x" aria-label="Fermer le jeu">×</button></form>
  </div>
  <canvas class="a-cv" tabindex="0" aria-label="Jeu Astreinte : déplace ton bot sur les serveurs en incident pour les réparer avant qu’ils tombent en panne"></canvas>
  <p class="a-status" role="status"></p>
  <div class="a-pick" hidden>
    <p class="kicker">Rétro du soir</p>
    <h3 class="a-pick-t"></h3>
    <div class="a-cards"></div>
  </div>
</dialog>

<div class="toast" role="status"></div>

<script type="x-shader/x-fragment" id="frag">
precision mediump float;
uniform vec2 r;uniform float t;uniform vec2 m;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
vec2 p=(gl_FragCoord.xy-.5*r)/r.y,mm=(m-.5)*vec2(r.x/r.y,1.);
vec2 q=vec2(fbm(p*1.6+vec2(0.,t*.06)),fbm(p*1.6+vec2(5.2,1.3)-t*.05));
float f=fbm(p*1.8+2.2*q+mm*.6);
vec3 c=mix(vec3(.02,.02,.05),vec3(.45,.33,1.),smoothstep(.35,.85,f));
c=mix(c,vec3(0.,.8,1.),.55*smoothstep(.45,.95,q.x));
c=mix(c,vec3(1.,.31,.85),.35*smoothstep(.55,1.,q.y));
c+=vec3(.78,1.,.24)*.18*exp(-6.*length(p-mm));
c*=.62-.35*length(p);
gl_FragColor=vec4(c,1.);}
</script>
</body>
</html>
