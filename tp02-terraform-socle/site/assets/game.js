(() => {
  const btn = document.querySelector('.play'), dlg = document.querySelector('.arcade');
  if (!btn || !dlg || !dlg.showModal) return;
  const cv = dlg.querySelector('.a-cv'), ctx = cv.getContext('2d'), status = dlg.querySelector('.a-status'), muteBtn = dlg.querySelector('.a-mute');
  const pick = dlg.querySelector('.a-pick'), pickTitle = pick.querySelector('.a-pick-t'), cards = pick.querySelector('.a-cards');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DAY_LEN = 40, DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'];
  let W = 800, H = 500, cols = 4;
  const SANS = 'Inter, ui-sans-serif, system-ui, sans-serif', MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
  const LIME = '#c6ff3d', RED = '#ff5a5a', FG = '#f4f4f8', MUTED = '#9a9ab0';
  const TYPES = {
    cpu: { label: 'CPU 100 %', color: '#ff8a3d', ttl: 9, fix: 0.6 },
    disk: { label: 'DISQUE PLEIN', color: '#00d4ff', ttl: 11, fix: 0.4 },
    bug: { label: 'BUG EN PROD', color: '#ff4fd8', ttl: 12, fix: 1.1 },
  };
  const POWERS = {
    rollback: { label: 'ROLLBACK', color: '#7c5cff' },
    cafe: { label: 'CAFÉ', color: '#ff8a3d' },
    gel: { label: 'GEL', color: '#00d4ff' },
  };
  const UPGRADES = [
    { name: 'Café serré', desc: '+20 % de vitesse de déplacement.', apply: (m) => { m.speed *= 1.2; } },
    { name: 'Runbook à jour', desc: 'Réparations 30 % plus rapides.', apply: (m) => { m.fix *= 1.3; } },
    { name: 'Alerting malin', desc: 'Les incidents tiennent 20 % plus longtemps.', apply: (m) => { m.ttl *= 1.2; } },
    { name: 'Auto-healing', desc: 'Un serveur en panne redémarre seul toutes les 10 s.', apply: (m) => { m.heal += 1; } },
    { name: 'Rallonge budgétaire', desc: '+30 points d’error budget.', apply: () => { budget = Math.min(100, budget + 30); } },
    { name: 'Multi-AZ', desc: 'Les pannes vident le budget 40 % moins vite.', apply: (m) => { m.drain *= 0.6; } },
    { name: 'Bras télescopique', desc: 'Tu répares de plus loin.', apply: (m) => { m.reach += 18; } },
    { name: 'Chaos engineering', desc: '+50 % de points, mais 20 % d’incidents en plus.', apply: (m) => { m.pts *= 1.5; m.rate *= 1.2; } },
    { name: 'Binôme d’astreinte', desc: 'Fenêtre de combo allongée de 1,5 s.', apply: (m) => { m.comboWin += 1.5; } },
  ];
  const load = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const save = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const rand = (a, b) => a + Math.random() * (b - a);
  const any = (list) => list[Math.floor(Math.random() * list.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  let best = Number(load('codashop-astreinte-best')) || 0, muted = load('codashop-astreinte-mute') === '1';
  let state = 'title', servers = [], bot, mods, budget, score, combo, comboT, day, dayT, spawnT, powerT, healT, fixed, boost, freeze, shake, banner, parts, floats, powers, record = false;
  let last = 0, raf = 0, dragging = false, ac = null;
  const held = new Set();

  const tone = (f, d = 0.08, type = 'square', vol = 0.035, slide = 0) => {
    if (muted) return;
    try {
      ac ??= new AudioContext();
      const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime;
      o.type = type;
      o.frequency.setValueAtTime(f, n);
      if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, n + d);
      g.gain.setValueAtTime(vol, n);
      g.gain.exponentialRampToValueAtTime(0.0001, n + d);
      o.connect(g).connect(ac.destination);
      o.start(n);
      o.stop(n + d);
    } catch {}
  };

  const reset = () => {
    const tall = innerWidth < 640 && innerHeight > innerWidth, x0 = tall ? 95 : 130, dx = tall ? 155 : 180, dy = tall ? 160 : 130;
    [W, H, cols] = tall ? [500, 800, 3] : [800, 500, 4];
    cv.classList.toggle('tall', tall);
    servers = [];
    for (let k = 0; k < 12; k++) {
      const c = k % cols, r = Math.floor(k / cols);
      servers.push({ k, c, r, id: `web-${String(k + 1).padStart(2, '0')}`, x: x0 + c * dx, y: 150 + r * dy, inc: null, down: false, prog: 0, spread: 0 });
    }
    bot = { x: W / 2, y: 150 + dy / 2, tx: W / 2, ty: 150 + dy / 2, vx: 0, vy: 1, trail: [], moving: false, fixing: false };
    mods = { speed: 1, fix: 1, ttl: 1, heal: 0, drain: 1, reach: 0, pts: 1, rate: 1, comboWin: 2.5 };
    budget = 100;
    score = combo = comboT = fixed = boost = freeze = shake = day = dayT = 0;
    parts = [];
    floats = [];
    powers = [];
    banner = null;
  };

  const say = (msg) => { status.textContent = msg; };
  const near = (s) => servers.filter((o) => Math.abs(o.c - s.c) + Math.abs(o.r - s.r) === 1);
  const touching = (s) => Math.abs(bot.x - s.x) < 63 + mods.reach && Math.abs(bot.y - s.y) < 40 + mods.reach;
  const burst = (x, y, color, n, speed = 170) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = rand(speed * 0.3, speed);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.4, 0.8), color, size: rand(2, 4) });
    }
  };
  const pop = (x, y, text, color) => floats.push({ x, y, text, color, life: 1.1 });

  const ignite = (s, type) => {
    const ttl = TYPES[type].ttl * mods.ttl * (1 - day * 0.07);
    s.inc = { type, ttl, t: ttl, fix: TYPES[type].fix };
    s.prog = 0;
    tone(660, 0.06, 'triangle', 0.025);
  };
  const spawn = () => {
    const free = servers.filter((s) => !s.inc && !s.down);
    if (!free.length || servers.length - free.length >= 2 + day) return;
    ignite(any(free), any(day === 0 ? ['cpu', 'disk'] : ['cpu', 'disk', 'bug', 'cpu']));
  };
  const resolve = (s) => {
    const fast = s.inc.t > s.inc.ttl * 0.5;
    combo = comboT > 0 ? combo + 1 : 1;
    comboT = mods.comboWin;
    const mult = Math.min(combo, 8), pts = Math.round((fast ? 150 : 100) * mult * mods.pts);
    score += pts;
    fixed++;
    pop(s.x, s.y - 46, `+${pts}${mult > 1 ? ` ×${mult}` : ''}${fast ? ' rapide !' : ''}`, LIME);
    burst(s.x, s.y, TYPES[s.inc.type].color, 18);
    tone(520 + mult * 70, 0.09, 'square', 0.03, 1.5);
    s.inc = null;
    s.prog = 0;
  };
  const crash = (s) => {
    s.inc = null;
    s.down = true;
    s.prog = 0;
    s.spread = 7;
    budget -= 8;
    combo = comboT = 0;
    shake = 0.45;
    burst(s.x, s.y, RED, 26, 220);
    pop(s.x, s.y - 46, 'PANNE −8', RED);
    tone(140, 0.35, 'sawtooth', 0.05, 0.5);
  };
  const reboot = (s, byPlayer) => {
    s.down = false;
    s.prog = 0;
    if (byPlayer) {
      const pts = Math.round(50 * mods.pts);
      score += pts;
      pop(s.x, s.y - 46, `+${pts} redémarré`, '#00d4ff');
    }
    burst(s.x, s.y, '#00d4ff', 12);
    tone(380, 0.12, 'triangle', 0.04, 2);
  };
  const usePower = (p) => {
    const P = POWERS[p.type];
    pop(p.x, p.y - 22, P.label, P.color);
    burst(p.x, p.y, P.color, 22);
    tone(880, 0.15, 'triangle', 0.04, 1.5);
    if (p.type === 'cafe') boost = 5;
    else if (p.type === 'gel') freeze = 5;
    else servers.forEach((s) => { if (s.inc) resolve(s); });
  };

  const dayStart = (d) => {
    day = d;
    dayT = 0;
    spawnT = 1.2;
    powerT = rand(9, 14);
    healT = 0;
    powers = [];
    servers.forEach((s) => { s.inc = null; s.down = false; s.prog = 0; });
    state = 'play';
    banner = { text: DAYS[d], sub: d === 4 ? 'Mise en prod du vendredi…' : d === 0 ? 'Ton astreinte commence' : `Jour ${d + 1} sur 5`, t: 2.2 };
    if (d === 4) {
      servers.slice().sort(() => Math.random() - 0.5).slice(0, 3).forEach((s, i) => ignite(s, ['bug', 'cpu', 'disk'][i]));
      powers.push({ type: 'rollback', x: W / 2, y: (servers[cols].y + servers[2 * cols].y) / 2, life: 10 });
    }
    say(`${DAYS[d]} : répare les serveurs avant la fin de leur chrono.`);
  };
  const start = () => {
    reset();
    fit();
    record = false;
    pick.hidden = true;
    tone(440, 0.1, 'triangle', 0.04, 2);
    dayStart(0);
  };
  const finish = (win) => {
    if (win) score += Math.round(Math.max(budget, 0)) * 20;
    state = win ? 'win' : 'over';
    record = score > best;
    if (record) {
      best = score;
      save('codashop-astreinte-best', String(best));
    }
    tone(win ? 523 : 220, 0.5, 'triangle', 0.05, win ? 2 : 0.5);
    say(`${win ? 'Week-end mérité' : 'Error budget épuisé'} : ${score} points, ${fixed} incidents résolus${record ? ', nouveau record' : ''}. Clic ou Espace pour rejouer.`);
  };
  const endDay = () => {
    const bonus = 500 * (day + 1);
    score += bonus;
    tone(660, 0.12, 'triangle', 0.04, 1.5);
    setTimeout(() => tone(990, 0.18, 'triangle', 0.04, 1.3), 120);
    if (day === 4) return finish(true);
    state = 'pick';
    pickTitle.textContent = `Fin de journée, ${DAYS[day].toLowerCase()} validé (+${bonus}). Choisis une amélioration :`;
    cards.replaceChildren(...UPGRADES.slice().sort(() => Math.random() - 0.5).slice(0, 3).map((u, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `<b>${k + 1}. ${u.name}</b><span>${u.desc}</span>`;
      b.addEventListener('click', () => {
        u.apply(mods);
        pick.hidden = true;
        cv.focus();
        dayStart(day + 1);
      });
      return b;
    }));
    pick.hidden = false;
    cards.firstChild.focus();
    say(pickTitle.textContent);
  };

  const update = (dt) => {
    for (const p of parts) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
    }
    parts = parts.filter((p) => p.life > 0);
    for (const f of floats) {
      f.y -= 40 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);
    shake = Math.max(0, shake - dt);
    if (banner && (banner.t -= dt) <= 0) banner = null;
    if (state !== 'play') return;

    dayT += dt;
    boost = Math.max(0, boost - dt);
    freeze = Math.max(0, freeze - dt);
    if ((comboT -= dt) <= 0) combo = 0;

    const sp = 270 * mods.speed * (boost ? 1.6 : 1);
    const kx = held.has('right') - held.has('left'), ky = held.has('down') - held.has('up');
    if (kx || ky) {
      bot.tx = bot.x + kx * 1000;
      bot.ty = bot.y + ky * 1000;
    }
    const dx = bot.tx - bot.x, dy = bot.ty - bot.y, dist = Math.hypot(dx, dy);
    bot.moving = dist > 1;
    if (bot.moving) {
      const step = Math.min(dist, sp * dt);
      bot.vx = dx / dist;
      bot.vy = dy / dist;
      bot.x = clamp(bot.x + bot.vx * step, 16, W - 16);
      bot.y = clamp(bot.y + bot.vy * step, 78, H - 16);
    }
    if (kx || ky) {
      bot.tx = bot.x;
      bot.ty = bot.y;
    }
    bot.trail.unshift([bot.x, bot.y]);
    bot.trail.length = Math.min(bot.trail.length, 10);

    if ((spawnT -= dt) <= 0) {
      spawn();
      spawnT = ((3 - day * 0.3) / mods.rate) * rand(0.7, 1.3);
    }
    if ((powerT -= dt) <= 0) {
      powers.push({ type: any(Object.keys(POWERS)), x: rand(60, W - 60), y: rand(100, H - 40), life: 8 });
      powerT = rand(12, 18);
    }
    for (const p of powers) {
      p.life -= dt;
      if (Math.hypot(p.x - bot.x, p.y - bot.y) < 30) {
        p.life = 0;
        usePower(p);
      }
    }
    powers = powers.filter((p) => p.life > 0);

    bot.fixing = false;
    for (const s of servers) {
      const on = touching(s);
      if (s.inc) {
        if (!freeze) s.inc.t -= dt;
        if (on) {
          bot.fixing = true;
          s.prog += (dt * mods.fix) / s.inc.fix;
          if (s.prog >= 1) resolve(s);
        } else if (s.inc.t <= 0) crash(s);
      } else if (s.down) {
        budget -= 2 * mods.drain * dt;
        if (Math.random() < dt * 4) parts.push({ x: s.x + rand(-40, 40), y: s.y - 30, vx: rand(-10, 10), vy: -rand(25, 55), life: 1, color: 'rgba(170,170,190,.45)', size: rand(3, 6) });
        if ((s.spread -= dt) <= 0) {
          s.spread = 7;
          const calm = near(s).filter((o) => !o.inc && !o.down);
          if (calm.length) {
            const o = any(calm);
            ignite(o, 'cpu');
            pop(o.x, o.y - 46, 'contagion !', '#ff8a3d');
          }
        }
        if (on) {
          bot.fixing = true;
          s.prog += (dt * mods.fix) / 1;
          if (s.prog >= 1) reboot(s, true);
        }
      }
    }
    if (mods.heal && (healT += dt) >= 10 / mods.heal) {
      healT = 0;
      const downs = servers.filter((s) => s.down);
      if (downs.length) reboot(any(downs), false);
    }

    if (budget <= 0) {
      budget = 0;
      finish(false);
    } else if (dayT >= DAY_LEN) endDay();
  };

  const label = (text, x, y, size, color, align = 'center', weight = 700, font = SANS) => {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
  };
  const bar = (x, y, w, h, f, color) => {
    ctx.fillStyle = 'rgba(255,255,255,.08)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
    if (f <= 0) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(w * Math.min(f, 1), h), h, h / 2);
    ctx.fill();
  };
  const clock = () => {
    const h = 9 + (9 * Math.min(dayT, DAY_LEN)) / DAY_LEN;
    return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
  };

  const drawRack = (s, now) => {
    const x = s.x - 55, y = s.y - 32, inc = s.inc, T = inc && TYPES[inc.type], urgent = inc && inc.t / inc.ttl < 0.3;
    const blink = Math.floor(now / 150) % 2 === 0;
    ctx.beginPath();
    ctx.roundRect(x, y, 110, 64, 10);
    ctx.fillStyle = s.down ? 'rgba(255,70,70,.16)' : '#13131f';
    ctx.fill();
    ctx.lineWidth = inc || s.down ? 2 : 1;
    ctx.strokeStyle = s.down ? RED : inc ? (urgent && blink ? RED : T.color) : 'rgba(255,255,255,.1)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    for (let k = 0; k < 3; k++) ctx.fillRect(x + 10, y + 13 + k * 14, 62, 6);
    for (let k = 0; k < 3; k++) {
      const lit = s.down ? Math.floor(now / 300 + k) % 2 : inc ? Math.floor(now / 110 + k) % 2 : Math.sin(now / 420 + s.k * 1.7 + k * 2.1) > -0.4;
      ctx.fillStyle = lit ? (s.down ? RED : inc ? T.color : LIME) : 'rgba(255,255,255,.12)';
      ctx.beginPath();
      ctx.arc(x + 90, y + 16 + k * 14, 3, 0, 7);
      ctx.fill();
    }
    label(s.id, x + 2, y - 7, 10, 'rgba(244,244,248,.32)', 'left', 600, MONO);
    if (s.down) label('DOWN', s.x - 12, s.y + 6, 17, RED, 'center', 800, MONO);
    if (inc) {
      const f = Math.max(inc.t / inc.ttl, 0), color = urgent ? RED : T.color;
      label(T.label, s.x, y + 82, 11, color, 'center', 700, MONO);
      ctx.beginPath();
      ctx.arc(x + 110, y, 13, 0, 7);
      ctx.fillStyle = '#0a0a11';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + 110, y, 13, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      label('!', x + 110, y + 5, 13, color, 'center', 800);
    }
    if (s.prog > 0) bar(x + 10, y + 54, 90, 5, s.prog, LIME);
  };

  const drawBot = (now) => {
    bot.trail.forEach(([x, y], i) => {
      ctx.fillStyle = `rgba(198,255,61,${0.16 - i * 0.015})`;
      ctx.beginPath();
      ctx.arc(x, y, 13 - i * 0.8, 0, 7);
      ctx.fill();
    });
    const y = bot.y + Math.sin(now / 150) * (bot.moving ? 2.5 : 1.2), color = boost ? '#ffb36b' : LIME;
    if (bot.fixing) {
      ctx.strokeStyle = LIME;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 6]);
      ctx.lineDashOffset = -now / 25;
      ctx.beginPath();
      ctx.arc(bot.x, y, 23, 0, 7);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bot.x + 6, y - 12);
    ctx.lineTo(bot.x + 10, y - 21);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(bot.x + 10, y - 22, 3, 0, 7);
    ctx.fill();
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(bot.x, y, 14, 0, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0b0b10';
    ctx.beginPath();
    ctx.roundRect(bot.x - 9, y - 6, 18, 9, 4);
    ctx.fill();
    ctx.fillStyle = color;
    const ex = bot.vx * 2.5, ey = bot.vy * 1.5;
    ctx.fillRect(bot.x - 5 + ex, y - 4 + ey, 3, 4);
    ctx.fillRect(bot.x + 2 + ex, y - 4 + ey, 3, 4);
  };

  const drawHud = () => {
    ctx.fillStyle = 'rgba(7,7,12,.9)';
    ctx.fillRect(0, 0, W, 62);
    ctx.fillStyle = 'rgba(255,255,255,.08)';
    ctx.fillRect(0, 62, W, 1);
    label(`${DAYS[day]} · ${clock()}`, 20, 28, 17, FG, 'left', 800);
    bar(20, 40, 160, 6, dayT / DAY_LEN, '#7c5cff');
    if (boost) label(`café ${Math.ceil(boost)} s`, 20, 58, 10, '#ffb36b', 'left', 700, MONO);
    if (freeze) label(`gel ${Math.ceil(freeze)} s`, boost ? 90 : 20, 58, 10, '#00d4ff', 'left', 700, MONO);
    label(String(score), W / 2, 34, 26, FG, 'center', 800, MONO);
    if (combo > 1) {
      label(`combo ×${Math.min(combo, 8)}`, W / 2, 50, 11, LIME, 'center', 700, MONO);
      bar(W / 2 - 30, 54, 60, 3, comboT / mods.comboWin, LIME);
    }
    const b = Math.max(budget, 0) / 100;
    label('ERROR BUDGET', W - 20, 22, 10, MUTED, 'right', 700, MONO);
    bar(W - 200, 30, 180, 10, b, b > 0.5 ? LIME : b > 0.25 ? '#ff8a3d' : RED);
    label(`${Math.ceil(b * 100)} %`, W - 20, 56, 11, FG, 'right', 700, MONO);
  };

  const drawScreen = (now) => {
    ctx.fillStyle = 'rgba(7,7,12,.8)';
    ctx.fillRect(0, 0, W, H);
    const cta = Math.floor(now / 500) % 2 === 0, oy = (H - 500) / 2;
    if (state === 'title') {
      label('ASTREINTE', W / 2, oy + 118, 64, LIME, 'center', 800);
      label('Tiens le SLO de lundi à vendredi.', W / 2, oy + 156, 18, FG, 'center', 600);
      [
        'Clique ou touche pour déplacer ton bot.',
        'Reste sur un serveur en alerte : il se répare.',
        'Une panne vide ton error budget',
        'et contamine les serveurs voisins.',
        'Ramasse ROLLBACK, CAFÉ et GEL.',
        'Chaque soir : une amélioration au choix.',
      ].forEach((l, i) => label(l, W / 2, oy + 206 + i * 25, 14, MUTED, 'center', 500, MONO));
      if (cta) label('Clic ou Espace pour commencer', W / 2, oy + 380, 16, LIME, 'center', 700, MONO);
      if (best) label(`Record : ${best}`, W / 2, oy + 414, 13, MUTED, 'center', 600, MONO);
    } else if (state === 'pause') {
      label('PAUSE', W / 2, oy + 230, 56, FG, 'center', 800);
      label('Clic, Espace ou P pour reprendre', W / 2, oy + 272, 15, LIME, 'center', 700, MONO);
    } else {
      const win = state === 'win';
      label(win ? 'WEEK-END !' : 'ERROR BUDGET ÉPUISÉ', W / 2, oy + 140, win ? 60 : Math.min(46, W / 13), win ? LIME : RED, 'center', 800);
      label(win ? 'Tu as tenu l’astreinte jusqu’à vendredi soir.' : `Panne générale ${DAYS[day].toLowerCase()} à ${clock()}.`, W / 2, oy + 182, 17, FG, 'center', 600);
      label(`${score} points`, W / 2, oy + 248, 36, FG, 'center', 800, MONO);
      label(`${fixed} incidents résolus · jour ${day + 1}/5`, W / 2, oy + 282, 14, MUTED, 'center', 600, MONO);
      label(record ? 'Nouveau record !' : `Record : ${best}`, W / 2, oy + 312, 14, record ? LIME : MUTED, 'center', 700, MONO);
      if (cta) label('Clic ou Espace pour rejouer', W / 2, oy + 382, 16, LIME, 'center', 700, MONO);
    }
  };

  const draw = (now) => {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (shake && !reduce) ctx.translate(rand(-1, 1) * shake * 16, rand(-1, 1) * shake * 16);
    ctx.fillStyle = '#0a0a11';
    ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.fillStyle = 'rgba(255,255,255,.035)';
    for (let x = 0; x < W; x += 40) ctx.fillRect(x, 62, 1, H);
    for (let y = 62; y < H; y += 40) ctx.fillRect(0, y, W, 1);
    for (const s of servers) drawRack(s, now);
    for (const p of powers) {
      if (p.life < 2 && Math.floor(now / 120) % 2) continue;
      const P = POWERS[p.type];
      ctx.save();
      ctx.translate(p.x, p.y + Math.sin(now / 200) * 3);
      ctx.rotate(now / 600);
      ctx.fillStyle = P.color;
      ctx.shadowColor = P.color;
      ctx.shadowBlur = 16;
      ctx.fillRect(-10, -10, 20, 20);
      ctx.restore();
      label(P.label, p.x, p.y + 30, 10, P.color, 'center', 800, MONO);
    }
    if (state === 'play' && Math.hypot(bot.tx - bot.x, bot.ty - bot.y) > 6) {
      ctx.strokeStyle = 'rgba(198,255,61,.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bot.tx, bot.ty, 8 + Math.sin(now / 120) * 2, 0, 7);
      ctx.stroke();
    }
    drawBot(now);
    for (const p of parts) {
      ctx.globalAlpha = Math.min(p.life * 2, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    for (const f of floats) {
      ctx.globalAlpha = Math.min(f.life * 2, 1);
      label(f.text, f.x, f.y, 13, f.color, 'center', 800, MONO);
    }
    ctx.globalAlpha = 1;
    if (freeze) {
      ctx.fillStyle = 'rgba(0,212,255,.07)';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
    drawHud();
    if (banner) {
      ctx.globalAlpha = clamp(Math.min(banner.t / 0.5, (2.2 - banner.t) / 0.3), 0, 1);
      ctx.fillStyle = 'rgba(7,7,12,.75)';
      ctx.fillRect(0, H / 2 - 62, W, 112);
      label(banner.text, W / 2, H / 2 + 4, 58, FG, 'center', 800);
      label(banner.sub, W / 2, H / 2 + 36, 15, LIME, 'center', 700, MONO);
      ctx.globalAlpha = 1;
    }
    if (state !== 'play' && state !== 'pick') drawScreen(now);
  };

  const fit = () => {
    const dpr = Math.min(devicePixelRatio, 2);
    cv.width = Math.round(cv.clientWidth * dpr);
    cv.height = Math.round(cv.clientHeight * dpr);
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  };
  const frame = (t) => {
    const dt = Math.min((t - last) / 1000, 0.05);
    last = t;
    update(dt);
    draw(t);
    raf = requestAnimationFrame(frame);
  };
  const primary = () => {
    if (state === 'pause') state = 'play';
    else if (state !== 'play' && state !== 'pick') start();
  };
  const toWorld = (e) => {
    const r = cv.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };
  const syncMute = () => { muteBtn.textContent = muted ? 'son : off' : 'son : on'; };
  const KEYS = { arrowleft: 'left', q: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'up', z: 'up', w: 'up', arrowdown: 'down', s: 'down' };

  cv.addEventListener('pointerdown', (e) => {
    if (state !== 'play') return primary();
    cv.setPointerCapture(e.pointerId);
    dragging = true;
    [bot.tx, bot.ty] = toWorld(e);
  });
  cv.addEventListener('pointermove', (e) => { if (dragging && state === 'play') [bot.tx, bot.ty] = toWorld(e); });
  ['pointerup', 'pointercancel'].forEach((ev) => cv.addEventListener(ev, () => { dragging = false; }));
  dlg.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (state === 'pick') {
      if (['1', '2', '3'].includes(k)) cards.children[Number(k) - 1]?.click();
      return;
    }
    if (e.target.closest?.('button')) return;
    if (KEYS[k]) {
      e.preventDefault();
      held.add(KEYS[k]);
    } else if (k === ' ' || k === 'enter') {
      e.preventDefault();
      primary();
    } else if (k === 'p' && (state === 'play' || state === 'pause')) state = state === 'play' ? 'pause' : 'play';
  });
  dlg.addEventListener('keyup', (e) => held.delete(KEYS[e.key.toLowerCase()]));
  muteBtn.addEventListener('click', () => {
    muted = !muted;
    save('codashop-astreinte-mute', muted ? '1' : '0');
    syncMute();
    cv.focus();
  });
  btn.addEventListener('click', () => {
    dlg.showModal();
    if (state === 'title') reset();
    fit();
    syncMute();
    if (state === 'title') say('Clic ou Espace pour commencer. P met en pause, Échap ferme le jeu.');
    (state === 'pick' ? cards.firstChild : cv).focus();
    last = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  });
  dlg.addEventListener('close', () => {
    cancelAnimationFrame(raf);
    held.clear();
    dragging = false;
    if (state === 'play') state = 'pause';
  });
  addEventListener('resize', () => { if (dlg.open) fit(); });
  reset();
})();
