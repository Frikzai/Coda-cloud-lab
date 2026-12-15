(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const euro = (v) => v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const plural = (k) => `${k} article${k > 1 ? 's' : ''}`;
  const watch = (el, cb) => new IntersectionObserver(([en]) => cb(en.isIntersecting)).observe(el);

  const bar = $('.progress'), top = $('.top'), hero = $('.hero'), heroIn = $('.hero-in'), marquee = $('.marquee');
  const scene = $('.scene'), cam = $('.cam');
  let lastY = scrollY, ticking = false, skewTimer, dz = 0;
  const onScroll = () => {
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    top.classList.toggle('scrolled', y > 40);
    if (!reduce) {
      if (y < innerHeight) {
        heroIn.style.transform = `translateY(${y * 0.35}px)`;
        heroIn.style.opacity = String(1 - y / innerHeight);
        dz = y * 1.1;
        scene.style.opacity = String(Math.max(0, 1 - (y / innerHeight) * 1.1));
      }
      marquee.style.setProperty('--skew', `${Math.max(-12, Math.min(12, (y - lastY) * 0.5))}deg`);
      clearTimeout(skewTimer);
      skewTimer = setTimeout(() => marquee.style.setProperty('--skew', '0deg'), 120);
    }
    lastY = y;
    ticking = false;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  const opener = $('.opener'), root = document.documentElement;
  let roll = 0;
  if (root.classList.contains('opening')) {
    try { sessionStorage.setItem('codashop-intro', '1'); } catch {}
    $('.o-loc time', opener).textContent = new Date().toISOString().slice(11, 16);
    const go = () => { if (root.classList.replace('opening', 'rolling')) roll = performance.now(); };
    const finish = () => { root.classList.remove('opening', 'rolling'); opener.remove(); };
    const skip = () => { if (!opener.isConnected || opener.classList.contains('skip')) return; opener.classList.add('skip'); go(); setTimeout(finish, 450); };
    opener.addEventListener('animationend', (e) => { if (e.animationName === 'o-seam') go(); else if (e.animationName === 'o-out') finish(); });
    ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach((t) => addEventListener(t, skip, { once: true, passive: true }));
    setTimeout(go, Math.max(0, 3700 - performance.now()));
    setTimeout(() => opener.isConnected && finish(), Math.max(500, 6400 - performance.now()));
  } else opener.remove();

  if (!reduce) {
    let tx = 0, ty = 0, cx = 0, cy = 0, cz = 0, hOn = false;
    if (fine) hero.addEventListener('pointermove', (e) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; });
    const sway = (now) => {
      if (!fine) { tx = Math.sin(now / 3200) * 0.6; ty = Math.cos(now / 4100) * 0.4; }
      cx += (tx - cx) * 0.05; cy += (ty - cy) * 0.05; cz += (dz - cz) * 0.15;
      const push = roll ? (1 - Math.min(1, (now - roll) / 2600)) ** 3 : 0;
      cam.style.transform = `translateZ(${(cz - push * 1900).toFixed(1)}px) rotateX(${(-cy * 7 + push * 16).toFixed(2)}deg) rotateY(${(cx * 11).toFixed(2)}deg) rotateZ(${(push * -9).toFixed(2)}deg)`;
      if (fine) heroIn.style.translate = `${(-cx * 12).toFixed(1)}px ${(-cy * 8).toFixed(1)}px`;
      if (hOn) requestAnimationFrame(sway);
    };
    watch(hero, (v) => { const was = hOn; hOn = v; if (v && !was) requestAnimationFrame(sway); });
  }

  const voy = $('.voyage'), rtt = $('.v-rtt', voy);
  let pinged = -1e9;
  const ping = () => {
    if (performance.now() - pinged < 4000) return;
    pinged = performance.now();
    const t0 = performance.now();
    fetch('?api=health', { cache: 'no-store' }).then((r) => {
      if (!r.ok) return;
      rtt.lastChild.textContent = `${Math.round(performance.now() - t0)} ms`;
      rtt.hidden = false;
    }).catch(() => {});
  };
  if (reduce) watch(voy, (v) => v && ping());
  else {
    voy.classList.add('go');
    const stick = $('.v-stick', voy), world = $('.v-world', voy), shots = $$('.shot', voy), tc = $('.v-tc b', voy);
    const n = shots.length, GAP = 1100, sides = shots.map((s) => Number(s.style.getPropertyValue('--side')));
    let cur = 0, sx = 0, vOn = false, last = -1;
    const size = () => { sx = innerWidth * (innerWidth < 640 ? 0.03 : 0.16); stick.style.setProperty('--sx', `${sx}px`); };
    size();
    addEventListener('resize', size);
    const film = () => {
      const r = voy.getBoundingClientRect(), p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
      const pin = r.top <= 1 && r.bottom >= innerHeight - 1;
      const u = p * (n - 1), k0 = Math.min(n - 2, Math.floor(u)), f0 = Math.min(1, Math.max(0, (u - k0 - 0.35) / 0.65));
      cur += (k0 + f0 * f0 * (3 - 2 * f0) - cur) * 0.09;
      const k = Math.min(n - 2, Math.floor(cur)), f = cur - k, ease = f * f * (3 - 2 * f);
      const x = (sides[k] + (sides[k + 1] - sides[k]) * ease) * sx;
      world.style.transform = `rotateY(${(Math.sin(cur * 1.7) * 4).toFixed(2)}deg) rotateX(${(Math.cos(cur * 1.3) * 2).toFixed(2)}deg) translate3d(${(-x).toFixed(1)}px,0,${(cur * GAP).toFixed(1)}px)`;
      shots.forEach((s, i) => {
        const d = cur - i;
        s.style.opacity = Math.max(0, Math.min(1, d < 0 ? 1 + d / 1.6 : 1 - d / 0.3)).toFixed(3);
        s.style.filter = d < -0.3 ? `blur(${Math.min(6, (-d - 0.3) * 4).toFixed(1)}px)` : '';
      });
      const now = Math.round(cur), secs = cur * 4;
      if (now !== last) {
        last = now;
        shots.forEach((s, i) => s.classList.toggle('now', i === now));
        if (now === n - 1) ping();
      }
      tc.textContent = `PLAN ${now + 1}/${n} · 00:00:${two(Math.floor(secs))}:${two(Math.floor((secs % 1) * 24))}`;
      voy.classList.toggle('pin', pin);
      root.classList.toggle('cine', pin);
      stick.style.setProperty('--t', cur.toFixed(3));
      stick.style.setProperty('--p', p.toFixed(4));
      if (vOn) requestAnimationFrame(film);
    };
    watch(voy, (v) => {
      const was = vOn;
      vOn = v;
      if (v && !was) requestAnimationFrame(film);
      if (!v) { voy.classList.remove('pin'); root.classList.remove('cine'); }
    });
  }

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

  const glyphs = '!<>-_/[]{}=+*#01';
  const scramble = (el) => {
    const final = [...el.textContent];
    let f = 0;
    const step = () => {
      el.textContent = final.map((ch, i) => (i < f / 2 || ch === ' ' ? ch : glyphs[Math.floor(Math.random() * glyphs.length)])).join('');
      if (++f < final.length * 2 + 2) requestAnimationFrame(step);
    };
    step();
  };

  const term = $('.term'), body = $('.term-body', term), shell = $('.prompt', term), sh = $('#sh');
  const lines = $$('.ln');
  if (reduce) shell.hidden = false;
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
      l.classList.remove('typing');
    }
    shell.hidden = false;
  };

  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      const el = en.target;
      el.classList.add('on');
      io.unobserve(el);
      if (reduce) continue;
      if (el.dataset.count) count(el);
      if (el.hasAttribute('data-scramble')) scramble(el);
      if (el.classList.contains('term')) type();
    }
  }, { threshold: 0.2 });
  $$('.reveal, [data-count], [data-scramble]').forEach((el) => io.observe(el));

  if (fine && !reduce) {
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

  const cv = $('.gl'), gl = cv.getContext('webgl', { antialias: false });
  if (gl) {
    const prog = gl.createProgram();
    [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, $('#frag').textContent]].forEach(([kind, src]) => {
      const sh = gl.createShader(kind);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      gl.attachShader(prog, sh);
    });
    gl.linkProgram(prog);
    if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'a');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const uR = gl.getUniformLocation(prog, 'r'), uT = gl.getUniformLocation(prog, 't'), uM = gl.getUniformLocation(prog, 'm');
      const mouse = [0.5, 0.55], aim = [0.5, 0.55];
      let on = true;
      const draw = (t) => {
        mouse[0] += (aim[0] - mouse[0]) * 0.04;
        mouse[1] += (aim[1] - mouse[1]) * 0.04;
        gl.uniform1f(uT, t / 1000);
        gl.uniform2f(uM, mouse[0], mouse[1]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (on && !reduce) requestAnimationFrame(draw);
      };
      const size = () => {
        cv.width = Math.ceil(innerWidth / 2);
        cv.height = Math.ceil(hero.offsetHeight / 2);
        gl.viewport(0, 0, cv.width, cv.height);
        gl.uniform2f(uR, cv.width, cv.height);
        if (reduce || !on) draw(performance.now());
      };
      size();
      addEventListener('resize', size);
      hero.classList.add('gl-on');
      hero.addEventListener('pointermove', (e) => {
        aim[0] = e.clientX / innerWidth;
        aim[1] = 1 - (e.clientY - hero.getBoundingClientRect().top) / hero.offsetHeight;
      });
      watch(hero, (v) => { const was = on; on = v; if (v && !was && !reduce) requestAnimationFrame(draw); });
      requestAnimationFrame(draw);
    }
  }

  const globe = $('.globe'), ctx = globe.getContext('2d'), D = Math.PI / 180;
  const ll = (lat, lon) => [Math.cos(lat * D) * Math.cos(lon * D), Math.sin(lat * D), Math.cos(lat * D) * Math.sin(lon * D)];
  const dots = Array.from({ length: 900 }, (_, i) => {
    const y = 1 - (i / 899) * 2, rr = Math.sqrt(1 - y * y), th = i * 2.39996;
    return [Math.cos(th) * rr, y, Math.sin(th) * rr];
  });
  const cities = [[38.9, -77.4, 'us-east-1'], [48.9, 2.35, 'Paris'], [45.5, -73.6, 'Montréal'], [14.7, -17.4, 'Dakar'], [-23.5, -46.6, 'São Paulo']].map(([a, b, name]) => ({ v: ll(a, b), name }));
  const home = cities[0].v;
  const arcs = cities.slice(1).map(({ v }) => {
    const w = Math.acos(home[0] * v[0] + home[1] * v[1] + home[2] * v[2]);
    return Object.assign(Array.from({ length: 49 }, (_, i) => {
      const s = i / 48, k1 = Math.sin((1 - s) * w) / Math.sin(w), k2 = Math.sin(s * w) / Math.sin(w), lift = 1 + Math.sin(Math.PI * s) * w * 0.2;
      return [0, 1, 2].map((j) => (k1 * home[j] + k2 * v[j]) * lift);
    }), { km: Math.round(w * 6371) });
  });
  const ct = Math.cos(0.35), st = Math.sin(0.35);
  let rot = 167 * D, grab = null, R = 0, mid = 0, gOn = false, flight = null;
  const tag = $('.flight');
  const proj = ([x, y, z]) => {
    const ca = Math.cos(rot), sa = Math.sin(rot), x1 = x * ca - z * sa, z1 = x * sa + z * ca;
    return [mid + x1 * R, mid - (y * ct - z1 * st) * R, y * st + z1 * ct];
  };
  const fit = () => {
    const s = globe.clientWidth, dpr = Math.min(devicePixelRatio, 2);
    globe.width = globe.height = s * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = s * 0.4;
    mid = s / 2;
  };
  const drawGlobe = (t) => {
    const s = mid * 2;
    ctx.clearRect(0, 0, s, s);
    const halo = ctx.createRadialGradient(mid, mid, R * 0.6, mid, mid, R * 1.3);
    halo.addColorStop(0, 'rgba(124,92,255,.22)');
    halo.addColorStop(1, 'rgba(124,92,255,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, s, s);
    for (const d of dots) {
      const [x, y, z] = proj(d);
      if (z < -0.15) continue;
      ctx.fillStyle = `rgba(190,200,255,${0.1 + Math.max(z, 0) * 0.6})`;
      ctx.fillRect(x, y, 1.7, 1.7);
    }
    ctx.lineWidth = 1.3;
    arcs.forEach((arc, k) => {
      ctx.beginPath();
      let pen = false;
      for (const p of arc) {
        const [x, y, z] = proj(p);
        if (z > 0) { if (pen) ctx.lineTo(x, y); else ctx.moveTo(x, y); pen = true; } else pen = false;
      }
      ctx.strokeStyle = 'rgba(198,255,61,.5)';
      ctx.stroke();
      const [x, y, z] = proj(arc[Math.floor(((t / 2600 + k * 0.27) % 1) * 48)]);
      if (z > 0) { ctx.fillStyle = '#c6ff3d'; ctx.beginPath(); ctx.arc(x, y, 2.8, 0, 7); ctx.fill(); }
    });
    if (flight) {
      const arc = arcs[flight.k - 1], m = arc[24], q = Math.min(1, Math.max(0, (t - flight.t0) / 3400)), e = q * q * (3 - 2 * q);
      const u = e * 48, i = Math.min(47, Math.floor(u)), f = u - i, at = arc[i].map((c, j) => c + (arc[i + 1][j] - c) * f), goal = Math.PI / 2 - Math.atan2(m[2], m[0]);
      if (grab === null) rot += Math.atan2(Math.sin(goal - rot), Math.cos(goal - rot)) * 0.06;
      ctx.save();
      ctx.lineWidth = 3;
      ctx.strokeStyle = ctx.shadowColor = '#c6ff3d';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      let pen = false;
      for (const p of [...arc.slice(0, i + 1), at]) {
        const [x, y, z] = proj(p);
        if (z > 0) { if (pen) ctx.lineTo(x, y); else ctx.moveTo(x, y); pen = true; } else pen = false;
      }
      ctx.stroke();
      const [x, y, z] = proj(at);
      if (q < 1 && z > 0) {
        ctx.translate(x, y);
        ctx.rotate(t / 240);
        ctx.fillStyle = '#c99a62';
        ctx.fillRect(-7, -7, 14, 14);
        ctx.fillStyle = '#c6ff3d';
        ctx.fillRect(-7, -1.5, 14, 3);
      }
      ctx.restore();
      const a = (t - flight.t0 - 3400) / 1400, [cx, cy, cz] = proj(cities[flight.k].v);
      if (a > 0 && a < 1 && cz > 0) {
        ctx.strokeStyle = `rgba(198,255,61,${1 - a})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 5 + a * 36, 0, 7);
        ctx.stroke();
      }
      if (q >= 1 && !flight.done) { flight.done = true; tag.textContent = flight.end; confetti(); }
    }
    ctx.font = '600 11px ui-monospace, monospace';
    cities.forEach((c, k) => {
      const [x, y, z] = proj(c.v);
      if (z <= 0) return;
      ctx.fillStyle = k ? '#00d4ff' : '#c6ff3d';
      ctx.beginPath();
      ctx.arc(x, y, k ? 3 : 4 + 3 * Math.abs(Math.sin(t / 500)), 0, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(244,244,248,.85)';
      ctx.fillText(c.name, x + 9, y - 7);
    });
    if (grab === null && !reduce && !flight) rot += 0.0025;
    if (gOn && !reduce) requestAnimationFrame(drawGlobe);
  };
  globe.addEventListener('pointerdown', (e) => { grab = e.clientX; globe.setPointerCapture(e.pointerId); });
  globe.addEventListener('pointermove', (e) => {
    if (grab === null) return;
    rot += (e.clientX - grab) * 0.008;
    grab = e.clientX;
    if (reduce) drawGlobe(performance.now());
  });
  ['pointerup', 'pointercancel'].forEach((ev) => globe.addEventListener(ev, () => { grab = null; }));
  fit();
  addEventListener('resize', () => { fit(); drawGlobe(performance.now()); });
  watch(globe, (v) => { const was = gOn; gOn = v; if (v && !was) requestAnimationFrame(drawGlobe); });
  const fly = (k, id) => {
    const km = arcs[k - 1].km, when = new Date(Date.now() + (1 + Math.ceil(km / 2500)) * 864e5).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    const end = `${id} livré à ${cities[k].name} ✓ en accéléré · vraie estimation : ${when}`;
    say('Commande simulée ✓ Rien n’est facturé, c’est une démo.');
    tag.textContent = reduce ? end : `${id} · us-east-1 → ${cities[k].name} · ${km.toLocaleString('fr-FR')} km`;
    tag.hidden = false;
    clearTimeout(tag.timer);
    tag.timer = setTimeout(() => { tag.hidden = true; flight = null; }, 11000);
    if (!reduce) flight = { k, t0: performance.now() + 900, end };
    globe.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  };

  const live = $('#live'), status = $('.status span', live), spark = $('.spark', live), sctx = spark.getContext('2d'), loads = [];
  const metric = (k) => $(`[data-m="${k}"]`, live);
  const two = (v) => String(v).padStart(2, '0');
  const uptime = (s) => `${s >= 86400 ? `${Math.floor(s / 86400)} j ` : ''}${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
  let up = null, timer = null, tick = 0;
  const drawSpark = () => {
    const w = spark.clientWidth, h = spark.clientHeight, dpr = Math.min(devicePixelRatio, 2), top5 = Math.max(0.5, ...loads);
    spark.width = w * dpr;
    spark.height = h * dpr;
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.beginPath();
    loads.forEach((v, i) => sctx.lineTo(w - ((loads.length - 1 - i) / 29) * w, h - 2 - (v / top5) * (h - 4)));
    sctx.strokeStyle = '#c6ff3d';
    sctx.lineWidth = 1.5;
    sctx.stroke();
  };
  const poll = async () => {
    try {
      const d = await (await fetch('?api=stats', { cache: 'no-store' })).json();
      up = d.uptime;
      loads.push(d.load);
      if (loads.length > 30) loads.shift();
      metric('uptime').textContent = uptime(up);
      metric('load').textContent = d.load.toFixed(2).replace('.', ',');
      metric('mem').textContent = d.mem === null ? 'n/a' : `${String(d.mem).replace('.', ',')} %`;
      $('.metric .bar i', live).style.width = `${d.mem ?? 0}%`;
      metric('time').textContent = d.time;
      status.textContent = 'En direct · mis à jour toutes les 5 s';
      drawSpark();
    } catch {
      live.classList.add('is-off');
      status.textContent = 'Aperçu hors EC2 : pas de données en direct';
      clearInterval(timer);
    }
  };
  watch(live, (v) => {
    clearInterval(timer);
    if (!v || live.classList.contains('is-off')) return;
    poll();
    timer = setInterval(() => {
      if (++tick % 5 === 0) poll();
      else if (up !== null) metric('uptime').textContent = uptime(++up);
    }, 1000);
  });

  const KEY = 'codashop-cart-v2', cartBtn = $('.cart'), badge = $('.cart b'), drawer = $('.drawer'), scrim = $('.scrim'), list = $('.lines'), toast = $('.toast');
  const catalog = {};
  $$('.ibtn.add').forEach((b) => { catalog[b.dataset.i] = { name: b.dataset.name, price: Number(b.dataset.price) }; });
  let cart = {};
  try { cart = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  Object.keys(cart).forEach((i) => { if (!catalog[i] || !(cart[i] > 0)) delete cart[i]; });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch {} };
  let toastTimer;
  const say = (msg) => {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  };
  const renderCart = (bump) => {
    const entries = Object.entries(cart);
    const n = entries.reduce((a, [, q]) => a + q, 0), sum = entries.reduce((a, [i, q]) => a + catalog[i].price * q, 0);
    badge.textContent = String(n);
    badge.hidden = n === 0;
    cartBtn.setAttribute('aria-label', n ? `Panier, ${plural(n)}` : 'Panier vide');
    list.innerHTML = entries.map(([i, q]) => {
      const name = esc(catalog[i].name);
      return `<li><span>${name}</span><span class="qty"><button type="button" data-q="-1" data-i="${i}" aria-label="Retirer un ${name}">−</button><b>${q}</b><button type="button" data-q="1" data-i="${i}" aria-label="Ajouter un ${name}">+</button></span><b>${euro(catalog[i].price * q)}</b></li>`;
    }).join('') || '<li class="empty">Ton panier est vide.</li>';
    $('.total b', drawer).textContent = euro(sum);
    $('.ship-t', drawer).textContent = sum >= 50 ? 'Livraison offerte débloquée ✦' : `Plus que ${euro(50 - sum)} pour la livraison offerte`;
    $('.ship .bar i', drawer).style.width = `${Math.min(100, sum * 2)}%`;
    $('.checkout', drawer).disabled = n === 0;
    if (bump && !reduce) cartBtn.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 500, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  };
  const openCart = (open) => {
    drawer.classList.toggle('open', open);
    scrim.classList.toggle('open', open);
    drawer.inert = !open;
    [$('main'), top, $('footer')].forEach((el) => { el.inert = open; });
    (open ? $('.x', drawer) : cartBtn).focus();
  };
  const add = (i, from) => {
    cart[i] = (cart[i] || 0) + 1;
    save();
    say(`${catalog[i].name} ajouté au panier`);
    if (reduce || !from) return renderCart(true);
    const a = from.getBoundingClientRect(), z = cartBtn.getBoundingClientRect();
    const x0 = a.left + a.width / 2 - 7, y0 = a.top + a.height / 2 - 7, x1 = z.left + z.width / 2 - 7, y1 = z.top + z.height / 2 - 7;
    const dot = document.createElement('i');
    dot.className = 'fly';
    document.body.append(dot);
    dot.animate([
      { transform: `translate(${x0}px, ${y0}px) scale(1)` },
      { transform: `translate(${(x0 + x1) / 2}px, ${Math.max(Math.min(y0, y1) - 140, 8)}px) scale(1.5)`, offset: 0.45 },
      { transform: `translate(${x1}px, ${y1}px) scale(.4)`, opacity: 0.3 },
    ], { duration: 850, easing: 'cubic-bezier(.45,0,.25,1)' }).onfinish = () => { dot.remove(); renderCart(true); };
  };
  const confetti = () => {
    if (reduce) return;
    const c = document.createElement('canvas'), x = c.getContext('2d'), colors = ['#c6ff3d', '#00d4ff', '#7c5cff', '#ff4fd8', '#fff'];
    c.className = 'confetti';
    c.width = innerWidth;
    c.height = innerHeight;
    document.body.append(c);
    const bits = Array.from({ length: 180 }, () => ({
      x: innerWidth / 2, y: innerHeight * 0.65, vx: (Math.random() - 0.5) * 18, vy: -Math.random() * 20 - 6,
      a: Math.random() * 6, va: Math.random() - 0.5, s: 5 + Math.random() * 7, c: colors[Math.floor(Math.random() * colors.length)],
    }));
    const t0 = performance.now();
    const step = (t) => {
      x.clearRect(0, 0, c.width, c.height);
      for (const b of bits) {
        b.vy += 0.5;
        b.vx *= 0.99;
        b.x += b.vx;
        b.y += b.vy;
        b.a += b.va;
        x.save();
        x.translate(b.x, b.y);
        x.rotate(b.a);
        x.fillStyle = b.c;
        x.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2);
        x.restore();
      }
      if (t - t0 < 2800) requestAnimationFrame(step); else c.remove();
    };
    requestAnimationFrame(step);
  };
  const flip = (card) => {
    const back = card.classList.toggle('flipped'), [front, rear] = $$('.face', card);
    front.inert = back;
    rear.inert = !back;
    $('button', back ? rear : front).focus({ preventScroll: true });
  };
  const filter = (btn) => {
    const apply = () => {
      $$('.filters button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      $$('.grid > li').forEach((li) => { li.hidden = btn.dataset.f !== '*' && li.dataset.tag !== btn.dataset.f; });
    };
    if (document.startViewTransition && !reduce) document.startViewTransition(apply); else apply();
  };

  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.classList.contains('add')) add(b.dataset.i, b);
    else if (b.dataset.q) {
      cart[b.dataset.i] += Number(b.dataset.q);
      if (cart[b.dataset.i] <= 0) delete cart[b.dataset.i];
      save();
      renderCart(false);
    } else if (b.classList.contains('info')) flip(b.closest('.card'));
    else if (b.dataset.f) filter(b);
    else if (b === cartBtn) openCart(true);
    else if (b.classList.contains('kbd')) openPal();
    else if (b.classList.contains('x')) openCart(false);
    else if (b.classList.contains('checkout')) {
      const ids = Object.keys(cart), k = +$('.dest', drawer).value || 1, id = `CS-${Math.random().toString(16).slice(2, 6).toUpperCase()}`;
      cart = {};
      save();
      renderCart(false);
      openCart(false);
      const ev = new CustomEvent('coda:pack', { cancelable: true, detail: { ids, city: cities[k].name, id } });
      if (reduce || document.dispatchEvent(ev)) fly(k, id);
      else ev.detail.done.then(() => fly(k, id));
    }
  });
  scrim.addEventListener('click', () => openCart(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.classList.contains('open')) openCart(false); });

  const pal = $('.pal'), palIn = $('.pal-in'), palList = $('.pal-list');
  const actions = [
    ...Object.entries(catalog).map(([i, p]) => ({ label: `Ajouter au panier : ${p.name}`, hint: euro(p.price), run: () => add(i, null) })),
    ...$$('.top nav a').map((a) => ({ label: `Aller à : ${a.textContent}`, hint: 'section', run: () => $(a.getAttribute('href')).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }) })),
    { label: 'Ouvrir le panier', hint: 'panier', run: () => openCart(true) },
    { label: 'Lancer les confettis', hint: 'fun', run: confetti },
    { label: 'Jouer à Astreinte (mini-jeu)', hint: 'jeu', run: () => $('.play').click() },
    { label: 'Revoir l’intro', hint: 'cinéma', run: () => { try { sessionStorage.removeItem('codashop-intro'); } catch {} scrollTo(0, 0); location.reload(); } },
    { label: 'Voir le health check', hint: '?api=health', run: () => open('?api=health', '_blank', 'noopener') },
  ];
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  let matches = [], sel = 0;
  const renderPal = () => {
    const q = norm(palIn.value.trim());
    matches = actions.filter((a) => norm(a.label).includes(q));
    sel = Math.min(sel, Math.max(matches.length - 1, 0));
    palList.innerHTML = matches.map((a, k) => `<li role="option" id="pal-${k}" data-k="${k}" aria-selected="${k === sel}"><span>${esc(a.label)}</span><small>${esc(a.hint)}</small></li>`).join('') || '<li class="empty">Aucun résultat</li>';
    if (matches.length) palIn.setAttribute('aria-activedescendant', `pal-${sel}`); else palIn.removeAttribute('aria-activedescendant');
  };
  const openPal = () => {
    palIn.value = '';
    sel = 0;
    renderPal();
    pal.showModal();
    palIn.focus();
  };
  const runPal = (k) => {
    const action = matches[k];
    if (!action) return;
    pal.close();
    action.run();
  };
  palIn.addEventListener('input', () => { sel = 0; renderPal(); });
  palIn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % Math.max(matches.length, 1);
      renderPal();
      $(`#pal-${sel}`)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      runPal(sel);
    }
  });
  palList.addEventListener('click', (e) => { const li = e.target.closest('[data-k]'); if (li) runPal(Number(li.dataset.k)); });
  pal.addEventListener('click', (e) => { if (e.target === pal) pal.close(); });
  addEventListener('keydown', (e) => {
    const typing = e.target.closest?.('input, textarea');
    if ((e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
      e.preventDefault();
      if (pal.open) pal.close(); else openPal();
    }
  });

  const echo = (text, cls = 'out') => {
    const ln = document.createElement('span');
    ln.className = `ln ${cls}`;
    ln.textContent = text;
    body.append(ln);
    body.scrollTop = body.scrollHeight;
  };
  let rain = null;
  const matrix = () => {
    if (reduce) return 'animations réduites sur ce poste : pas de matrix';
    if (rain) {
      cancelAnimationFrame(rain.id);
      rain.canvas.remove();
      rain = null;
      return 'matrix désactivé';
    }
    const c = document.createElement('canvas'), x = c.getContext('2d');
    c.className = 'rain';
    c.width = term.clientWidth;
    c.height = term.clientHeight;
    term.prepend(c);
    const drops = Array.from({ length: Math.ceil(c.width / 14) }, () => Math.random() * -30);
    let frame = 0;
    rain = { canvas: c };
    const step = () => {
      if (frame++ % 3 === 0) {
        x.fillStyle = 'rgba(10,10,17,.2)';
        x.fillRect(0, 0, c.width, c.height);
        x.fillStyle = '#c6ff3d';
        x.font = '13px monospace';
        drops.forEach((d, k) => {
          x.fillText(String.fromCharCode(0x30a0 + Math.floor(Math.random() * 96)), k * 14, d * 14);
          drops[k] = d * 14 > c.height && Math.random() > 0.96 ? 0 : d + 1;
        });
      }
      rain.id = requestAnimationFrame(step);
    };
    step();
    return 'wake up, neo… (retape matrix pour arrêter)';
  };
  const commands = {
    help: () => 'commandes : whoami · instance · ls · cart · health · date · matrix · clear · sudo',
    whoami: () => term.dataset.student,
    instance: () => `${term.dataset.id} · ${term.dataset.az} · ${term.dataset.type}`,
    ls: () => Object.values(catalog).map((p) => `${p.name}  ${euro(p.price)}`).join('\n'),
    cart: () => { openCart(true); return 'ouverture du panier…'; },
    date: () => new Date().toLocaleString('fr-FR'),
    matrix,
    sudo: () => 'Bien tenté. Cet incident sera signalé au formateur.',
    clear: () => { body.textContent = ''; return ''; },
    health: async () => {
      try {
        return JSON.stringify(await (await fetch('?api=health', { cache: 'no-store' })).json());
      } catch {
        return 'hors EC2 : pas de health check ici';
      }
    },
  };
  shell.addEventListener('submit', async (e) => {
    e.preventDefault();
    const line = sh.value.trim();
    sh.value = '';
    if (!line) return;
    echo(`$ ${line}`, 'cmd');
    const run = commands[line.split(/\s+/)[0].toLowerCase()];
    const out = run ? await run() : `commande introuvable : ${line} (tape help)`;
    if (out) out.split('\n').forEach((t) => echo(t));
  });

  renderCart(false);
})();
