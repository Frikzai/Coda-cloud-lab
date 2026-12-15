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

$ec2 = [
    'id' => imds('instance-id'),
    'az' => imds('placement/availability-zone'),
    'type' => imds('instance-type'),
];
$student = trim((string) @file_get_contents('/etc/codashop-student')) ?: 'toi';

$products = [
    ['name' => 'Hoodie « Deploy Friday »', 'tag' => 'Textile', 'price' => 59, 'glyph' => '{ }', 'c1' => '#7c5cff', 'c2' => '#00d4ff'],
    ['name' => 'Mug « Shebang »', 'tag' => 'Maison', 'price' => 18, 'glyph' => '#!', 'c1' => '#c6ff3d', 'c2' => '#00d4ff'],
    ['name' => 'Clavier 65 % « Root »', 'tag' => 'Setup', 'price' => 129, 'glyph' => '~/', 'c1' => '#ff4fd8', 'c2' => '#7c5cff'],
    ['name' => 'Stickers « Cloud Native » ×12', 'tag' => 'Goodies', 'price' => 9, 'glyph' => 'λ', 'c1' => '#00d4ff', 'c2' => '#c6ff3d'],
    ['name' => 'Casquette « 404 »', 'tag' => 'Textile', 'price' => 29, 'glyph' => '404', 'c1' => '#ff8a3d', 'c2' => '#ff4fd8'],
    ['name' => 'Tapis XXL « apply »', 'tag' => 'Setup', 'price' => 35, 'glyph' => '$_', 'c1' => '#7c5cff', 'c2' => '#ff4fd8'],
];

$ticker = ['Livraison offerte dès 50 €', 'Déployé avec Terraform', 'IMDSv2 obligatoire', 'Disque chiffré', '2 zones de dispo', 'Recréé en 3 minutes'];

$stats = [[2, 'zones de disponibilité'], [4, 'subnets publics et privés'], [1, 'commande pour tout recréer'], [3, 'minutes de terraform apply']];

$term = [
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
    ['Instance', $ec2['id']],
    ['Zone', $ec2['az']],
    ['Type', $ec2['type']],
    ['Métadonnées', 'IMDSv2 + jeton'],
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
<meta name="description" content="CodaShop : hoodies, mugs et claviers pour les devs. Servi par une instance EC2 déployée en Terraform.">
<meta name="theme-color" content="#07070c">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='9' fill='%23c6ff3d'/%3E%3Ccircle cx='16' cy='16' r='6' fill='%2307070c'/%3E%3C/svg%3E">
<script>document.documentElement.classList.add('js')</script>
<style>
:root{--bg:#07070c;--bg2:#0e0e17;--fg:#f4f4f8;--muted:#9a9ab0;--line:rgba(255,255,255,.09);--lime:#c6ff3d;--violet:#7c5cff;--cyan:#00d4ff;--pink:#ff4fd8;--r:22px;--ease:cubic-bezier(.22,1,.36,1);--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
*,*::before,*::after{box-sizing:border-box;margin:0}
html{scroll-behavior:smooth;color-scheme:dark}
body{font:16px/1.6 Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--fg);overflow-x:hidden;-webkit-font-smoothing:antialiased}
body::after{content:"";position:fixed;inset:0;pointer-events:none;z-index:100;opacity:.07;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
a{color:inherit}
code{font-family:var(--mono);font-size:.9em;color:var(--fg);background:rgba(255,255,255,.07);padding:2px 6px;border-radius:6px}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
:focus-visible{outline:2px solid var(--lime);outline-offset:3px;border-radius:8px}
.wrap{width:min(1180px,100% - 40px);margin-inline:auto}
.ico{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}

.progress{position:fixed;inset:0 0 auto;height:3px;background:linear-gradient(90deg,var(--violet),var(--cyan),var(--lime));transform-origin:0 50%;transform:scaleX(0);z-index:60}
.top{position:fixed;top:12px;left:50%;translate:-50% 0;width:min(1180px,100% - 24px);display:flex;align-items:center;justify-content:space-between;gap:16px;padding:8px 8px 8px 20px;border:1px solid var(--line);border-radius:999px;background:rgba(10,10,18,.45);backdrop-filter:blur(14px) saturate(1.4);-webkit-backdrop-filter:blur(14px) saturate(1.4);z-index:50;transition:background .4s,border-color .4s}
.top.scrolled{background:rgba(10,10,18,.85);border-color:rgba(255,255,255,.14)}
.logo{display:flex;align-items:center;font-weight:800;font-size:1.15rem;letter-spacing:-.03em;text-decoration:none}
.logo b{color:var(--lime)}
.logo .dot{margin-right:10px}
.top nav{display:flex;gap:4px}
.top nav a{padding:8px 14px;border-radius:999px;text-decoration:none;color:var(--muted);font-size:.92rem;transition:color .2s,background .2s}
.top nav a:hover{color:var(--fg);background:rgba(255,255,255,.07)}
.cart{position:relative;width:44px;height:44px;border-radius:50%;border:1px solid var(--line);background:rgba(255,255,255,.07);color:var(--fg);display:grid;place-items:center;cursor:pointer}
.cart b{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:var(--lime);color:#0b0b10;font-size:.72rem;display:grid;place-items:center}
.cart b[hidden]{display:none}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--lime);animation:pulse 2s infinite}
@keyframes pulse{0%{box-shadow:0 0 0 0 rgba(198,255,61,.7)}70%,100%{box-shadow:0 0 0 10px rgba(198,255,61,0)}}

.hero{position:relative;min-height:100svh;display:grid;place-items:center;text-align:center;padding:140px 0 110px;overflow:hidden;isolation:isolate}
.hero::before{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(520px circle at var(--mx,50%) var(--my,40%),rgba(124,92,255,.22),transparent 60%)}
.grid-bg{position:absolute;inset:0;z-index:-2;background-image:linear-gradient(var(--line) 1px,transparent 1px),linear-gradient(90deg,var(--line) 1px,transparent 1px);background-size:64px 64px;-webkit-mask-image:radial-gradient(ellipse at 50% 40%,#000 15%,transparent 70%);mask-image:radial-gradient(ellipse at 50% 40%,#000 15%,transparent 70%);animation:grid 12s linear infinite}
@keyframes grid{to{background-position:64px 64px}}
.blob{position:absolute;width:42vmax;aspect-ratio:1;border-radius:50%;filter:blur(90px);opacity:.5;z-index:-3;animation:float 16s var(--ease) infinite alternate}
.b1{background:var(--violet);top:-18%;left:-12%}
.b2{background:var(--cyan);bottom:-25%;right:-12%;animation-delay:-5s}
.b3{background:var(--pink);top:35%;left:42%;width:24vmax;opacity:.3;animation-delay:-10s}
@keyframes float{0%{transform:translate(0,0) scale(1)}50%{transform:translate(8vw,6vh) scale(1.15)}100%{transform:translate(-6vw,-4vh) scale(.9)}}
.chip{display:inline-flex;align-items:center;gap:10px;padding:8px 16px;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.04);font:500 .85rem/1 var(--mono);color:var(--muted)}
.title{font-size:clamp(2.7rem,8vw,7rem);line-height:.98;letter-spacing:-.045em;font-weight:800;max-width:14ch;margin:26px auto}
.word{display:inline-block;white-space:nowrap}
.ch{display:inline-block;opacity:0;transform:translateY(.55em) rotate(7deg);filter:blur(8px);animation:rise .9s var(--ease) forwards;animation-delay:calc(var(--i) * 32ms + .15s)}
@keyframes rise{to{opacity:1;transform:none;filter:none}}
.hl{position:relative;display:inline-block}
.hl .ch{color:hsl(var(--h) 100% 66%)}
.squiggle{position:absolute;left:0;bottom:-.14em;width:100%;height:.26em;overflow:visible}
.squiggle path{fill:none;stroke:var(--lime);stroke-width:4;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:1;animation:draw 1.1s var(--ease) 1.7s forwards}
@keyframes draw{to{stroke-dashoffset:0}}
.sub{font-size:clamp(1.05rem,1.6vw,1.25rem);color:var(--muted);max-width:54ch;margin:0 auto 34px}
.cta{display:flex;gap:14px;justify-content:center;flex-wrap:wrap}
.btn{--x:0px;--y:0px;font:inherit;font-weight:700;display:inline-flex;align-items:center;gap:10px;padding:16px 26px;border-radius:999px;text-decoration:none;border:0;cursor:pointer;transform:translate(var(--x),var(--y));transition:transform .45s var(--ease),box-shadow .3s,background .3s}
.btn-main{background:var(--lime);color:#0b0b10;box-shadow:0 10px 40px -12px rgba(198,255,61,.7)}
.btn-main:hover{box-shadow:0 16px 60px -8px rgba(198,255,61,.85)}
.btn-ghost{background:rgba(255,255,255,.06);color:var(--fg);border:1px solid var(--line)}
.btn-ghost:hover{background:rgba(255,255,255,.12)}
.arr{transition:transform .45s var(--ease)}
.btn:hover .arr{transform:translateX(5px)}
.scroll-hint{position:absolute;bottom:30px;left:50%;translate:-50% 0;width:26px;height:42px;border:2px solid rgba(255,255,255,.25);border-radius:14px}
.scroll-hint span{position:absolute;left:50%;top:8px;width:4px;height:8px;margin-left:-2px;border-radius:2px;background:var(--fg);animation:wheel 1.8s var(--ease) infinite}
@keyframes wheel{0%{opacity:0;transform:translateY(-4px)}30%{opacity:1}100%{opacity:0;transform:translateY(14px)}}

.marquee{border-block:1px solid var(--line);background:var(--bg2);overflow:hidden;padding:20px 0;transform:rotate(-2deg) scale(1.04);margin:10px 0 40px}
.track{display:flex;width:max-content;animation:slide 32s linear infinite}
.marquee:hover .track{animation-play-state:paused}
.half{display:flex;align-items:center}
.half span{font-size:clamp(1.3rem,2.6vw,2.1rem);font-weight:800;letter-spacing:-.02em;white-space:nowrap}
.half span:nth-of-type(even){color:transparent;-webkit-text-stroke:1px rgba(255,255,255,.55)}
.half i{font-style:normal;color:var(--lime);padding:0 1.6rem;font-size:1.4rem}
@keyframes slide{to{transform:translateX(-50%)}}

.sec{padding:110px 0}
.kicker{font:600 .78rem/1 var(--mono);letter-spacing:.22em;text-transform:uppercase;color:var(--lime)}
.h2{font-size:clamp(2rem,5vw,3.6rem);line-height:1.02;letter-spacing:-.035em;font-weight:800;margin:16px 0 18px}
.lead{color:var(--muted);max-width:58ch}
.js .reveal{opacity:0;transform:translateY(40px);transition:opacity 1s var(--ease),transform 1s var(--ease);transition-delay:calc(var(--d,0) * 90ms)}
.js .reveal.on{opacity:1;transform:none}

.grid{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:22px;margin-top:48px}
.card{--rx:0deg;--ry:0deg;--gx:50%;--gy:50%;position:relative;height:100%;padding:14px;border:1px solid var(--line);border-radius:var(--r);background:linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.01));transform:perspective(900px) rotateX(var(--rx)) rotateY(var(--ry));transition:transform .5s var(--ease),border-color .3s}
.card:hover{border-color:rgba(255,255,255,.2)}
.card::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(380px circle at var(--gx) var(--gy),rgba(255,255,255,.13),transparent 45%);opacity:0;transition:opacity .3s}
.card:hover::after{opacity:1}
.visual{position:relative;aspect-ratio:4/3;border-radius:16px;display:grid;place-items:center;overflow:hidden;background:radial-gradient(circle at 25% 20%,var(--c1),transparent 60%),radial-gradient(circle at 85% 90%,var(--c2),transparent 55%),#11111b}
.visual::before{content:"";position:absolute;inset:-50%;background:conic-gradient(from 0deg,transparent,rgba(255,255,255,.18),transparent 25%);animation:spin 5s linear infinite;opacity:0;transition:opacity .4s}
.card:hover .visual::before{opacity:1}
@keyframes spin{to{transform:rotate(1turn)}}
.glyph{position:relative;font:800 clamp(3rem,6vw,4.6rem)/1 var(--mono);letter-spacing:-.05em;color:rgba(255,255,255,.95);text-shadow:0 10px 40px rgba(0,0,0,.35);transition:transform .6s var(--ease)}
.card:hover .glyph{transform:scale(1.12) rotate(-5deg)}
.tag{position:absolute;top:12px;left:12px;padding:5px 11px;border-radius:999px;background:rgba(0,0,0,.35);backdrop-filter:blur(6px);font:600 .7rem/1.2 var(--mono);letter-spacing:.1em;text-transform:uppercase;z-index:1}
.meta{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 6px 4px}
.meta h3{font-size:1.02rem;letter-spacing:-.01em;line-height:1.3}
.price{color:var(--muted);font-variant-numeric:tabular-nums;margin-top:2px}
.add{flex:none;width:46px;height:46px;border-radius:50%;border:1px solid var(--line);background:rgba(255,255,255,.07);color:var(--fg);display:grid;place-items:center;cursor:pointer;transition:background .3s,color .3s,transform .45s var(--ease)}
.add:hover{background:var(--lime);color:#0b0b10;transform:rotate(90deg)}
.fly{position:fixed;top:0;left:0;width:14px;height:14px;border-radius:50%;background:var(--lime);box-shadow:0 0 24px var(--lime);pointer-events:none;z-index:80}

.stats{padding:30px 0}
.stat-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;background:var(--line);border:1px solid var(--line);border-radius:var(--r);overflow:hidden}
.stat{background:var(--bg);padding:34px 26px}
.stat b{display:block;font-size:clamp(3rem,7vw,5.5rem);font-weight:800;line-height:1;letter-spacing:-.05em;font-variant-numeric:tabular-nums;background:linear-gradient(135deg,var(--fg) 30%,var(--violet));-webkit-background-clip:text;background-clip:text;color:transparent}
.stat span{display:block;margin-top:10px;color:var(--muted)}

.infra{display:grid;grid-template-columns:1fr 1.05fr;gap:56px;align-items:center}
.facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:30px}
.facts div{border:1px solid var(--line);border-radius:14px;padding:14px 16px;background:rgba(255,255,255,.02)}
.facts dt{font:600 .68rem/1 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
.facts dd{margin-top:8px;font:600 .95rem/1.2 var(--mono);color:var(--lime);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.term{border:1px solid var(--line);border-radius:18px;background:#0a0a11;box-shadow:0 40px 120px -40px rgba(124,92,255,.5);overflow:hidden}
.term-bar{display:flex;align-items:center;gap:8px;padding:13px 16px;border-bottom:1px solid var(--line);font:12px/1 var(--mono);color:var(--muted)}
.term-bar i{width:11px;height:11px;border-radius:50%;background:#ff5f57}
.term-bar i:nth-child(2){background:#febc2e}
.term-bar i:nth-child(3){background:#28c840}
.term-bar span{margin-left:10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.term-body{padding:20px;font:13px/1.65 var(--mono);white-space:pre-wrap;word-break:break-all}
.ln{display:block;min-height:1.65em}
.cmd{color:var(--fg)}
.out{color:var(--muted)}
.ok{color:var(--lime)}
.typing::after{content:"▋";color:var(--lime);animation:blink 1s steps(1) infinite}
@keyframes blink{50%{opacity:0}}

@property --a{syntax:"<angle>";inherits:false;initial-value:0deg}
.news{position:relative;isolation:isolate;border-radius:28px;padding:64px clamp(24px,6vw,72px);background:radial-gradient(600px circle at 90% 10%,rgba(124,92,255,.25),transparent 60%),var(--bg2);text-align:center}
.news::before{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;padding:1px;background:conic-gradient(from var(--a),var(--violet),var(--cyan),var(--lime),var(--pink),var(--violet));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:turn 6s linear infinite}
@keyframes turn{to{--a:360deg}}
.form{display:flex;gap:10px;max-width:520px;margin:30px auto 0;flex-wrap:wrap;justify-content:center}
.form input{flex:1 1 260px;font:inherit;color:var(--fg);padding:16px 22px;border-radius:999px;border:1px solid var(--line);background:rgba(0,0,0,.35);transition:border-color .3s}
.form input:focus{outline:none;border-color:var(--lime)}
.note{margin-top:18px;font-weight:600}
.note.ok{color:var(--lime)}
.note.ko{color:#ff7a7a}

.foot{padding:90px 0 30px;border-top:1px solid var(--line);overflow:hidden}
.mega{font-size:clamp(4rem,19vw,16rem);font-weight:800;letter-spacing:-.06em;line-height:.8;text-align:center;background:linear-gradient(180deg,var(--fg),transparent 90%);-webkit-background-clip:text;background-clip:text;color:transparent}
.foot-row{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-top:40px;color:var(--muted);font:.8rem/1.4 var(--mono)}
.toast{position:fixed;left:50%;bottom:24px;translate:-50% 0;max-width:calc(100% - 32px);padding:12px 20px;border-radius:999px;background:var(--fg);color:#0b0b10;font-weight:700;box-shadow:0 20px 50px -10px rgba(0,0,0,.6);transform:translateY(160%);transition:transform .55s var(--ease);z-index:70}
.toast.show{transform:none}

@media (max-width:900px){.infra{grid-template-columns:1fr}.stat-grid{grid-template-columns:repeat(2,1fr)}}
@media (max-width:760px){.top nav{display:none}.facts{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;animation-delay:0s!important;transition-duration:.01ms!important;transition-delay:0s!important}html{scroll-behavior:auto}}
</style>
</head>
<body>
<div class="progress" aria-hidden="true"></div>

<header class="top">
  <a class="logo" href="#top" aria-label="CodaShop, accueil"><i class="dot"></i>coda<b>shop</b></a>
  <nav aria-label="Navigation principale">
    <a href="#shop">Collection</a>
    <a href="#infra">Sous le capot</a>
    <a href="#news">Newsletter</a>
  </nav>
  <button class="cart" type="button" aria-label="Panier vide">
    <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1.2 12H6.2L5 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>
    <b hidden>0</b>
  </button>
</header>

<main id="top">
  <section class="hero">
    <div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div><div class="grid-bg"></div>
    <div class="hero-in wrap">
      <span class="chip reveal"><i class="dot"></i>En ligne · <?= e($ec2['az']) ?> · par <?= e($student) ?></span>
      <h1 class="title">
        <span class="sr-only">Le merch des devs qui déploient le vendredi.</span>
        <span aria-hidden="true"><?php $i = 0; echo letters('Le merch des devs qui déploient le', $i); ?> <span class="hl"><?= letters('vendredi.', $i, true) ?><svg class="squiggle" viewBox="0 0 300 20" preserveAspectRatio="none"><path pathLength="1" d="M3 13C50 3 95 3 140 11s95 9 157-5"/></svg></span></span>
      </h1>
      <p class="sub reveal" style="--d:12">Hoodies, mugs et claviers pour celles et ceux qui font tourner le cloud. Cette boutique est servie en direct par une instance EC2 montée en Terraform.</p>
      <div class="cta reveal" style="--d:14">
        <a class="btn btn-main magnet" href="#shop">Voir la collection <span class="arr">→</span></a>
        <a class="btn btn-ghost magnet" href="#infra">Sous le capot</a>
      </div>
    </div>
    <a class="scroll-hint" href="#shop" aria-label="Défiler vers la collection"><span></span></a>
  </section>

  <div class="marquee">
    <div class="track">
      <?php foreach ([false, true] as $copy): ?>
      <div class="half"<?= $copy ? ' aria-hidden="true"' : '' ?>>
        <?php foreach ($ticker as $t): ?><span><?= e($t) ?></span><i aria-hidden="true">✦</i><?php endforeach ?>
      </div>
      <?php endforeach ?>
    </div>
  </div>

  <section class="sec" id="shop">
    <div class="wrap">
      <p class="kicker reveal">Collection hiver</p>
      <h2 class="h2 reveal" style="--d:1">Pensé pour le terminal,<br>porté en prod.</h2>
      <p class="lead reveal" style="--d:2">Six pièces, zéro dette technique. Survole les cartes, ajoute au panier : tout est animé en CSS et JavaScript natifs, sans aucune librairie.</p>
      <ul class="grid">
        <?php foreach ($products as $k => $p): ?>
        <li class="reveal" style="--d:<?= $k % 3 ?>">
          <article class="card">
            <div class="visual" style="--c1:<?= $p['c1'] ?>;--c2:<?= $p['c2'] ?>">
              <span class="tag"><?= e($p['tag']) ?></span>
              <span class="glyph" aria-hidden="true"><?= e($p['glyph']) ?></span>
            </div>
            <div class="meta">
              <div>
                <h3><?= e($p['name']) ?></h3>
                <p class="price"><?= number_format($p['price'], 2, ',', ' ') ?>&nbsp;€</p>
              </div>
              <button class="add" type="button" data-name="<?= e($p['name']) ?>" aria-label="Ajouter <?= e($p['name']) ?> au panier">
                <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
              </button>
            </div>
          </article>
        </li>
        <?php endforeach ?>
      </ul>
    </div>
  </section>

  <section class="stats" aria-label="Le socle en chiffres">
    <div class="wrap stat-grid">
      <?php foreach ($stats as $k => [$n, $label]): ?>
      <div class="stat reveal" style="--d:<?= $k ?>"><b data-count="<?= $n ?>"><?= $n ?></b><span><?= e($label) ?></span></div>
      <?php endforeach ?>
    </div>
  </section>

  <section class="sec" id="infra">
    <div class="wrap infra">
      <div>
        <p class="kicker reveal">Sous le capot</p>
        <h2 class="h2 reveal" style="--d:1">Cette page sort tout juste d'une EC2.</h2>
        <p class="lead reveal" style="--d:2">À chaque requête, PHP interroge les métadonnées de l'instance (IMDSv2, avec jeton). Fais un <code>terraform destroy</code> puis un <code>apply</code> et recharge : l'ID change.</p>
        <dl class="facts">
          <?php foreach ($facts as $k => [$label, $value]): ?>
          <div class="reveal" style="--d:<?= $k + 3 ?>"><dt><?= e($label) ?></dt><dd><?= e($value) ?></dd></div>
          <?php endforeach ?>
        </dl>
      </div>
      <div class="term reveal" style="--d:2">
        <div class="term-bar"><i></i><i></i><i></i><span>ec2-user@<?= e($ec2['id']) ?></span></div>
        <pre class="term-body"><?php foreach ($term as [$cls, $txt]): ?><span class="ln <?= $cls ?>"><?= e($txt) ?></span><?php endforeach ?></pre>
      </div>
    </div>
  </section>

  <section class="sec" id="news">
    <div class="wrap">
      <div class="news reveal">
        <p class="kicker">Newsletter</p>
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
      <span>Servi par <?= e($ec2['id']) ?> · <?= e($ec2['az']) ?></span>
    </div>
  </div>
</footer>

<div class="toast" role="status"></div>

<script>
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const bar = $('.progress'), top = $('.top'), heroIn = $('.hero-in');
  let ticking = false;
  const onScroll = () => {
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    top.classList.toggle('scrolled', y > 40);
    if (!reduce && y < innerHeight) {
      heroIn.style.transform = `translateY(${y * 0.35}px)`;
      heroIn.style.opacity = String(1 - y / innerHeight);
    }
    ticking = false;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  const counters = $$('[data-count]');
  if (!reduce) counters.forEach((el) => { el.textContent = '0'; });
  const count = (el) => {
    const end = Number(el.dataset.count), t0 = performance.now();
    const step = (now) => {
      const p = Math.min((now - t0) / 1600, 1);
      el.textContent = String(Math.round(end * (1 - (1 - p) ** 4)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const lines = $$('.ln');
  if (!reduce) lines.forEach((l) => { l.dataset.t = l.textContent; l.textContent = ''; });
  const type = async () => {
    for (const l of lines) {
      l.classList.add('typing');
      const t = l.dataset.t, cmd = l.classList.contains('cmd');
      for (let i = 1; i <= t.length; i++) {
        l.textContent = t.slice(0, i);
        if (cmd || i % 4 === 0) await sleep(cmd ? 24 : 10);
      }
      await sleep(cmd ? 260 : 80);
      if (l !== lines.at(-1)) l.classList.remove('typing');
    }
  };

  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      const el = en.target;
      el.classList.add('on');
      io.unobserve(el);
      if (reduce) continue;
      if (el.dataset.count) count(el);
      if (el.classList.contains('term')) type();
    }
  }, { threshold: 0.2 });
  $$('.reveal, [data-count]').forEach((el) => io.observe(el));

  if (fine && !reduce) {
    const hero = $('.hero');
    hero.addEventListener('pointermove', (e) => {
      hero.style.setProperty('--mx', `${e.clientX}px`);
      hero.style.setProperty('--my', `${e.clientY - hero.getBoundingClientRect().top}px`);
    });
    $$('.card').forEach((c) => {
      c.addEventListener('pointermove', (e) => {
        const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        c.style.setProperty('--ry', `${(x - 0.5) * 14}deg`);
        c.style.setProperty('--rx', `${(0.5 - y) * 14}deg`);
        c.style.setProperty('--gx', `${x * 100}%`);
        c.style.setProperty('--gy', `${y * 100}%`);
      });
      c.addEventListener('pointerleave', () => { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); });
    });
    $$('.magnet').forEach((b) => {
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        b.style.setProperty('--x', `${(e.clientX - r.left - r.width / 2) * 0.3}px`);
        b.style.setProperty('--y', `${(e.clientY - r.top - r.height / 2) * 0.4}px`);
      });
      b.addEventListener('pointerleave', () => { b.style.setProperty('--x', '0px'); b.style.setProperty('--y', '0px'); });
    });
  }

  const KEY = 'codashop-cart', cart = $('.cart'), badge = $('.cart b'), toast = $('.toast');
  let n = 0;
  try { n = Number(localStorage.getItem(KEY)) || 0; } catch {}
  const plural = (k) => `${k} article${k > 1 ? 's' : ''}`;
  const render = (bump) => {
    badge.textContent = String(n);
    badge.hidden = n === 0;
    cart.setAttribute('aria-label', n ? `Panier, ${plural(n)}` : 'Panier vide');
    if (bump) cart.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 500, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  };
  let timer;
  const say = (msg) => {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => toast.classList.remove('show'), 2400);
  };
  render(false);
  cart.addEventListener('click', () => say(n ? `${plural(n)} dans le panier · paiement désactivé (démo)` : 'Ton panier est vide'));

  $$('.add').forEach((btn) => btn.addEventListener('click', () => {
    n += 1;
    try { localStorage.setItem(KEY, String(n)); } catch {}
    say(`${btn.dataset.name} ajouté au panier`);
    if (reduce) return render(false);
    const a = btn.getBoundingClientRect(), z = cart.getBoundingClientRect();
    const x0 = a.left + a.width / 2 - 7, y0 = a.top + a.height / 2 - 7;
    const x1 = z.left + z.width / 2 - 7, y1 = z.top + z.height / 2 - 7;
    const dot = document.createElement('i');
    dot.className = 'fly';
    document.body.append(dot);
    dot.animate([
      { transform: `translate(${x0}px, ${y0}px) scale(1)` },
      { transform: `translate(${(x0 + x1) / 2}px, ${Math.max(Math.min(y0, y1) - 140, 8)}px) scale(1.5)`, offset: 0.45 },
      { transform: `translate(${x1}px, ${y1}px) scale(.4)`, opacity: 0.3 },
    ], { duration: 850, easing: 'cubic-bezier(.45,0,.25,1)' }).onfinish = () => { dot.remove(); render(true); };
  }));
})();
</script>
</body>
</html>
