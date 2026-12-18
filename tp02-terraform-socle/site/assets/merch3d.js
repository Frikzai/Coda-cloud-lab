(() => {
  const spots = [...document.querySelectorAll('.visual[data-model]')];
  const dlg = document.querySelector('.viewer');
  const glc = document.createElement('canvas');
  const gl = spots.length && dlg ? glc.getContext('webgl', { antialias: true, premultipliedAlpha: true }) : null;
  if (!gl) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DPR = Math.min(devicePixelRatio || 1, 2);
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
  const mono = (w, s) => `${w} ${s}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  const sans = (w, s) => `${w} ${s}px Inter, ui-sans-serif, system-ui, sans-serif`;

  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
    return o;
  };
  const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]); };
  const rotX = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
  const rotY = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
  const rotZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
  const trans = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  const sc3 = (x, y, z) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);

  const prog = (vs, fs, attrs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const x = gl.createShader(t);
      gl.shaderSource(x, s);
      gl.compileShader(x);
      gl.attachShader(p, x);
    }
    attrs.forEach((a, k) => gl.bindAttribLocation(p, k, a));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const u = {};
    for (let k = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); k--;) { const n = gl.getActiveUniform(p, k).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  };
  const shp = prog(`attribute vec3 aP;attribute vec3 aN;attribute vec2 aU;uniform mat4 uMvp;uniform mat4 uM;uniform mat3 uNm;varying vec3 vN;varying vec3 vW;varying vec2 vU;
void main(){vN=uNm*aN;vW=(uM*vec4(aP,1.)).xyz;vU=aU;gl_Position=uMvp*vec4(aP,1.);}`, `precision mediump float;
uniform vec3 uCol;uniform vec3 uRim;uniform vec3 uEye;uniform vec3 uL;uniform float uGloss;uniform float uTex;uniform sampler2D uS;varying vec3 vN;varying vec3 vW;varying vec2 vU;
void main(){vec3 n=normalize(vN),v=normalize(uEye-vW),l=normalize(uL),f=normalize(vec3(-.8,.15,.4));vec3 b=uCol;
if(uTex>.5&&vU.x>-.5){vec4 t=texture2D(uS,vU);b=b*(1.-t.a)+t.rgb;}
float nv=max(dot(n,v),0.),d=max(dot(n,l),0.),fl=max(dot(n,f),0.),hm=.5+.5*n.y,sp=pow(max(dot(n,normalize(l+v)),0.),mix(10.,120.,uGloss))*(.12+uGloss*.9),rm=pow(1.-nv,3.);
vec3 r=reflect(-v,n);float env=smoothstep(.8,.96,dot(r,l))*1.1+smoothstep(0.,.05,r.y)*(1.-smoothstep(.1,.18,r.y))*.5+smoothstep(.4,1.,r.y)*.12;
gl_FragColor=vec4(b*(mix(vec3(.08,.08,.13),vec3(.34,.34,.42),hm)+d*vec3(1.,.96,.9)+fl*vec3(.18,.22,.35))+sp+rm*uRim*.7+env*mix(.25,1.,.06+.94*pow(1.-nv,5.))*uGloss*uGloss*vec3(.95,.97,1.),1.);}`, ['aP', 'aN', 'aU']);
  const sdw = prog(`attribute vec3 aP;uniform mat4 uMvp;varying vec2 vQ;void main(){vQ=aP.xz;gl_Position=uMvp*vec4(aP,1.);}`,
    `precision mediump float;varying vec2 vQ;void main(){gl_FragColor=vec4(0.,0.,0.,.5*pow(1.-smoothstep(0.,1.,length(vQ)),1.6));}`, ['aP']);
  if (!shp || !sdw) return;
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1]), gl.STATIC_DRAW);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');

  const geo = () => ({ p: [], n: [], u: [], i: [] });
  const put = (g, x, y, z, nx, ny, nz, u = -1, v = -1) => { g.p.push(x, y, z); g.n.push(nx, ny, nz); g.u.push(u, v); };
  const strip = (g, base, cols, rows) => {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const a = base + r * (cols + 1) + c, b = a + cols + 1;
      g.i.push(a, b, a + 1, a + 1, b, b + 1);
    }
  };
  const samp = (h, r, m) => {
    const i = h - r, s = [];
    for (let k = 0; k <= m; k++) s.push(-i - r * Math.cos((k / m) * Math.PI / 2));
    for (let k = 0; k <= m; k++) s.push(i + r * Math.sin((k / m) * Math.PI / 2));
    return s;
  };
  const FACES = [
    ['pz', 0, 1, (a, b, H) => [a, b, H[2]]], ['nz', 0, 1, (a, b, H) => [-a, b, -H[2]]],
    ['px', 2, 1, (a, b, H) => [H[0], b, -a]], ['nx', 2, 1, (a, b, H) => [-H[0], b, a]],
    ['py', 0, 2, (a, b, H) => [a, H[1], -b]], ['ny', 0, 2, (a, b, H) => [a, -H[1], b]],
  ];
  const rbox = (g, size, r, o = [0, 0, 0], uv = {}, m = 3) => {
    const H = size.map((s) => s / 2), I = H.map((h) => h - r);
    for (const [name, ia, ib, f] of FACES) {
      const A = samp(H[ia], r, m), B = samp(H[ib], r, m), base = g.p.length / 3, R = uv[name];
      for (const b of B) for (const a of A) {
        const q = f(a, b, H), c = q.map((x, k) => clamp(x, -I[k], I[k])), n = unit(sub(q, c));
        const u = R ? R[0] + ((a + H[ia]) / (2 * H[ia])) * (R[2] - R[0]) : -1, v = R ? R[1] + (1 - (b + H[ib]) / (2 * H[ib])) * (R[3] - R[1]) : -1;
        put(g, c[0] + n[0] * r + o[0], c[1] + n[1] * r + o[1], c[2] + n[2] * r + o[2], ...n, u, v);
      }
      strip(g, base, A.length - 1, B.length - 1);
    }
  };
  const lathe = (g, prof, seg, o = [0, 0, 0], sc = [1, 1, 1], uv = false) => {
    const n = prof.length, len = [0], base = g.p.length / 3;
    for (let k = 1; k < n; k++) len.push(len[k - 1] + Math.hypot(prof[k][0] - prof[k - 1][0], prof[k][1] - prof[k - 1][1]));
    prof.forEach(([r, y], k) => {
      const a = prof[Math.max(0, k - 1)], b = prof[Math.min(n - 1, k + 1)], tr = b[0] - a[0], ty = b[1] - a[1], L = Math.hypot(tr, ty) || 1;
      for (let j = 0; j <= seg; j++) {
        const t = j / seg, s = Math.sin(t * TAU - Math.PI), c = Math.cos(t * TAU - Math.PI);
        put(g, r * s * sc[0] + o[0], y * sc[1] + o[1], r * c * sc[2] + o[2], (ty / L) * s / sc[0], -tr / L / sc[1], (ty / L) * c / sc[2], uv ? t : -1, uv ? 1 - len[k] / len[n - 1] : -1);
      }
    });
    strip(g, base, seg, n - 1);
  };
  const tube = (g, pts, rad, seg = 14, ends = false) => {
    const n = pts.length, R = (k) => (Array.isArray(rad) ? rad[k] : rad);
    const frame = (k) => {
      const t = unit(sub(pts[Math.min(n - 1, k + 1)], pts[Math.max(0, k - 1)]));
      let nn = cross(t, [0, 0, 1]);
      if (Math.hypot(...nn) < 1e-3) nn = cross(t, [1, 0, 0]);
      nn = unit(nn);
      return [t, nn, cross(t, nn)];
    };
    const ring = (k, flat) => {
      const [t, N, B] = frame(k), p = pts[k];
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * TAU, d = [0, 1, 2].map((i) => N[i] * Math.cos(a) + B[i] * Math.sin(a));
        put(g, p[0] + d[0] * R(k), p[1] + d[1] * R(k), p[2] + d[2] * R(k), ...(flat ? flat : d));
      }
      return t;
    };
    const base = g.p.length / 3;
    pts.forEach((_, k) => ring(k));
    strip(g, base, seg, n - 1);
    if (ends) for (const k of [0, n - 1]) {
      const [t] = frame(k), s = k ? 1 : -1, nn = t.map((x) => x * s), c = g.p.length / 3;
      put(g, ...pts[k], ...nn);
      ring(k, nn);
      for (let j = 0; j < seg; j++) g.i.push(c, c + 1 + j, c + 2 + j);
    }
  };
  const slab = (g, pts, y0, y1, { uv = false, rot = 0, o = [0, 0, 0], bend = 0, tilt = 0 } = {}) => {
    const n = pts.length, xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const tf = (x, y, z) => [x * cs + z * sn + o[0], y - bend * x * x - tilt * z + o[1], -x * sn + z * cs + o[2]];
    const tn = ([x, y, z]) => [x * cs + z * sn, y, -x * sn + z * cs];
    const U = (x, z) => (uv ? [(x - x0) / (x1 - x0), (z - z0) / (z1 - z0)] : [-1, -1]);
    for (const [y, s] of [[y1, 1], [y0, -1]]) {
      const c = g.p.length / 3, nrm = (x) => tn(unit([2 * bend * x * s, s, tilt * s]));
      put(g, ...tf(cx, y, cz), ...nrm(cx), ...(s > 0 ? U(cx, cz) : [-1, -1]));
      pts.forEach(([x, z]) => put(g, ...tf(x, y, z), ...nrm(x), ...(s > 0 ? U(x, z) : [-1, -1])));
      for (let k = 0; k < n; k++) g.i.push(c, c + 1 + k, c + 1 + ((k + 1) % n));
    }
    let area = 0;
    for (let k = 0; k < n; k++) area += pts[k][0] * pts[(k + 1) % n][1] - pts[(k + 1) % n][0] * pts[k][1];
    const sg = Math.sign(area) || 1, base = g.p.length / 3;
    for (let k = 0; k <= n; k++) {
      const p = pts[k % n], a = pts[(k - 1 + n) % n], b = pts[(k + 1) % n], N = tn(unit([sg * (b[1] - a[1]), 0, -sg * (b[0] - a[0])]));
      put(g, ...tf(p[0], y1, p[1]), ...N);
      put(g, ...tf(p[0], y0, p[1]), ...N);
    }
    for (let k = 0; k < n; k++) { const a = base + k * 2; g.i.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  };
  const rrect = (w, d, r, m = 6) => {
    const pts = [], hx = w / 2 - r, hz = d / 2 - r;
    [[hx, hz], [-hx, hz], [-hx, -hz], [hx, -hz]].forEach(([x, z], q) => {
      for (let k = 0; k <= m; k++) { const a = ((q + k / m) * Math.PI) / 2; pts.push([x + r * Math.cos(a), z + r * Math.sin(a)]); }
    });
    return pts;
  };
  const circ = (r, n = 48, ph = 0) => Array.from({ length: n }, (_, k) => [r * Math.cos(ph + (k / n) * TAU), r * Math.sin(ph + (k / n) * TAU)]);

  const texOf = (w, h, paint) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    paint(x, w, h);
    const t = gl.createTexture(), pot = !(w & (w - 1)) && !(h & (h - 1));
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, pot ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (pot) gl.generateMipmap(gl.TEXTURE_2D);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return t;
  };
  const part = (g, col, o = {}) => {
    if (g.p.length / 3 > 65535) throw new Error('mesh trop gros');
    const buf = (data, T) => { const b = gl.createBuffer(); gl.bindBuffer(T, b); gl.bufferData(T, data, gl.STATIC_DRAW); return b; };
    return {
      p: buf(new Float32Array(g.p), gl.ARRAY_BUFFER), n: buf(new Float32Array(g.n), gl.ARRAY_BUFFER), u: buf(new Float32Array(g.u), gl.ARRAY_BUFFER),
      i: buf(new Uint16Array(g.i), gl.ELEMENT_ARRAY_BUFFER), count: g.i.length, pos: g.p,
      col: rgb(col).map((c) => c * (o.main || 1)), tex: o.tex || null, gloss: o.gloss ?? 0.3, main: o.main || 0, inner: !!o.inner,
      mat: o.mat || (o.lift ? (v) => (v.ex ? trans(0, o.lift * v.ex, 0) : null) : null),
    };
  };
  const finish = (parts, o) => {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const q of parts) for (let k = 0; k < q.pos.length; k += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], q.pos[k + a]); hi[a] = Math.max(hi[a], q.pos[k + a]); }
    const c = lo.map((v, a) => (v + hi[a]) / 2);
    let R = 0, Rxz = 0;
    for (const q of parts) {
      for (let k = 0; k < q.pos.length; k += 3) {
        const dx = q.pos[k] - c[0], dy = q.pos[k + 1] - c[1], dz = q.pos[k + 2] - c[2];
        R = Math.max(R, Math.hypot(dx, dy, dz));
        Rxz = Math.max(Rxz, Math.hypot(dx, dz));
      }
      delete q.pos;
    }
    const s = (Rxz / R) * 1.15;
    return { parts, base: mul(sc3(1 / R, 1 / R, 1 / R), trans(-c[0], -c[1], -c[2])), ground: mul(trans(0, (lo[1] - c[1]) / R - 0.004, 0), sc3(s, 1, s)), bot: (lo[1] - c[1]) / R, fill: 1.05, ...o };
  };
  const stickerTex = (sh, bg, fg, t) => {
    const xs = sh.map((p) => p[0]), zs = sh.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), sw = Math.max(...xs) - x0, sd = Math.max(...zs) - z0;
    const w = 512, h = Math.round((512 * sd) / sw), fx = 1 - 0.07 / sw, fz = 1 - 0.07 / sd;
    return texOf(w, h, (x) => {
      x.fillStyle = '#f4f4f8';
      x.fillRect(0, 0, w, h);
      x.beginPath();
      sh.forEach(([px, pz], k) => x[k ? 'lineTo' : 'moveTo']((0.5 + ((px - x0) / sw - 0.5) * fx) * w, (0.5 + ((pz - z0) / sd - 0.5) * fz) * h));
      x.fillStyle = bg;
      x.fill();
      let fs = h * 0.42;
      x.font = sans(900, fs);
      while (x.measureText(t).width > w * 0.64) { fs *= 0.9; x.font = sans(900, fs); }
      x.fillStyle = fg;
      x.fillText(t, w / 2, h / 2 + fs * 0.04);
    });
  };

  const MAKERS = {
    hoodie(P) {
      const body = geo(), rib = geo(), hole = geo(), cords = geo(), tips = geo(), ell = [];
      for (let k = 0; k <= 18; k++) { const t = -Math.PI / 2 + (k / 18) * Math.PI; ell.push([Math.cos(t), Math.sin(t)]); }
      rbox(body, [1.3, 1.45, 0.5], 0.2, [0, 0, 0], { pz: [0, 0, 0.5, 1], nz: [0.5, 0, 1, 1] }, 4);
      rbox(rib, [1.24, 0.16, 0.47], 0.07, [0, -0.78, 0], {}, 2);
      lathe(body, ell, 40, [0, 0.8, -0.12], [0.5, 0.36, 0.36]);
      lathe(hole, ell, 32, [0, 0.82, 0.17], [0.27, 0.21, 0.07]);
      for (const s of [1, -1]) {
        tube(body, [[0.52 * s, 0.5, 0], [0.74 * s, 0.18, 0.02], [0.85 * s, -0.2, 0.04], [0.9 * s, -0.5, 0.06]], [0.21, 0.19, 0.17, 0.155], 22);
        tube(rib, [[0.9 * s, -0.48, 0.06], [0.905 * s, -0.66, 0.07]], 0.15, 22, true);
        tube(cords, [[0.09 * s, 0.64, 0.268], [0.1 * s, 0.45, 0.285], [0.11 * s, 0.26, 0.28]], 0.017, 10);
        tube(tips, [[0.11 * s, 0.27, 0.28], [0.112 * s, 0.19, 0.28]], 0.023, 10, true);
      }
      const print = texOf(920, 512, (x, w, h) => {
        const hw = w / 2;
        x.fillStyle = P.c2;
        x.font = mono(800, 120);
        x.fillText('{ }', hw / 2, h * 0.36);
        x.font = mono(700, 24);
        x.fillText('DEPLOY FRIDAY', hw / 2, h * 0.5);
        x.fillStyle = 'rgba(0,0,0,.16)';
        x.strokeStyle = 'rgba(255,255,255,.25)';
        x.lineWidth = 3;
        x.setLineDash([8, 7]);
        x.beginPath();
        x.moveTo(hw * 0.2, h * 0.87);
        x.lineTo(hw * 0.3, h * 0.64);
        x.lineTo(hw * 0.7, h * 0.64);
        x.lineTo(hw * 0.8, h * 0.87);
        x.closePath();
        x.fill();
        x.stroke();
        x.setLineDash([]);
        x.fillStyle = P.c2;
        x.font = mono(700, 30);
        ['it works', 'on my machine'].forEach((t, k) => x.fillText(t, hw * 1.5, h * (0.3 + k * 0.08)));
        x.font = sans(600, 26);
        x.fillStyle = 'rgba(255,255,255,.55)';
        x.fillText('¯\\_(ツ)_/¯', hw * 1.5, h * 0.5);
      });
      return finish([part(body, P.c1, { main: 1, gloss: 0.06, tex: print }), part(rib, P.c1, { main: 0.8, gloss: 0.05 }), part(hole, P.c1, { main: 0.3, gloss: 0 }), part(cords, '#ececf2', { gloss: 0.2 }), part(tips, P.c2, { gloss: 0.6 })],
        { pitch: 0.12, yaw0: -0.45, colors: [[P.c1, 'Violet'], ['#17171f', 'Noir'], ['#d9d9e3', 'Gris chiné'], ['#ff4fd8', 'Rose']] });
    },
    mug(P) {
      const body = geo(), wall = geo(), inner = geo(), handle = geo(), arc = [];
      lathe(body, [[0, 0], [0.38, 0], [0.42, 0.008], [0.445, 0.03], [0.45, 0.05]], 48);
      lathe(body, [[0.45, 0.98], [0.448, 0.995], [0.44, 1.005], [0.425, 1.008], [0.415, 1], [0.41, 0.985]], 48);
      lathe(wall, [[0.45, 0.05], [0.45, 0.98]], 64, undefined, undefined, true);
      lathe(inner, [[0.41, 0.985], [0.41, 0.12], [0.39, 0.085], [0.35, 0.08], [0, 0.08]], 48);
      for (let k = 0; k <= 24; k++) { const a = ((-100 + (200 * k) / 24) * Math.PI) / 180; arc.push([0.46 + 0.2 * Math.cos(a), 0.54 + 0.25 * Math.sin(a), 0]); }
      tube(handle, arc, 0.045, 14);
      const print = texOf(1024, 352, (x, w, h) => {
        x.font = mono(800, 150);
        x.lineWidth = 8;
        x.strokeStyle = 'rgba(0,0,0,.3)';
        x.strokeText('#!', w / 2, h * 0.44);
        x.fillStyle = P.c1;
        x.fillText('#!', w / 2, h * 0.44);
        x.font = mono(600, 38);
        x.fillText('/bin/bash', w / 2, h * 0.76);
        x.fillStyle = 'rgba(128,128,140,.75)';
        x.font = sans(800, 34);
        x.fillText('codashop', w * 0.25, h * 0.5);
      });
      const m = { main: 1, gloss: 0.85 };
      return finish([part(body, '#1d1d27', m), part(wall, '#1d1d27', { ...m, tex: print }), part(inner, P.c1, { gloss: 0.8 }), part(handle, '#1d1d27', m)],
        { pitch: 0.3, yaw0: -0.55, colors: [['#1d1d27', 'Graphite'], ['#ececf2', 'Blanc'], ['#7c5cff', 'Violet'], ['#00d4ff', 'Cyan']] });
    },
    keyboard(P) {
      const kase = geo(), G = { a: geo(), m: geo(), c: geo(), e: geo() }, U = 0.2, K = (keys, t = 'a') => [...keys].map((k) => [1, t, k]);
      const rows = [
        [[1, 'e', 'Échap'], ...K('1234567890)='), [2, 'm', '⌫'], [1, 'm', 'Suppr']],
        [[1.5, 'm', '⇥'], ...K('AZERTYUIOP^$'), [1.5, 'm', '*'], [1, 'm', '⇞']],
        [[1.75, 'm', '⇪'], ...K('QSDFGHJKLMù'), [2.25, 'c', 'Entrée'], [1, 'm', '⇟']],
        [[2.25, 'm', '⇧'], ...K('WXCVBN,;:!'), [1.75, 'm', '⇧'], [1, 'c', '↑'], [1, 'm', 'Fin']],
        [[1.25, 'm', 'Ctrl'], [1.25, 'm', '◆'], [1.25, 'm', 'Alt'], [6.25, 'a', ''], [1, 'm', 'AltGr'], [1, 'm', 'Fn'], [1, 'm', 'Ctrl'], ...K('←↓→', 'c')],
      ];
      const ink = { a: '#d6d6e2', m: '#ffffff', c: '#ffffff', e: '#2a1d00' };
      const legends = texOf(1600, 500, (x) => rows.forEach((row, r) => {
        let c = 0;
        for (const [w, t, k] of row) {
          x.fillStyle = ink[t];
          x.font = k.length > 1 && k.length < 6 && !/[⌫⇥⇪⇧⇞⇟]/.test(k) ? mono(700, 23) : mono(800, k.length > 2 ? 18 : 42);
          x.fillText(k, (c + w / 2) * 100, r * 100 + 52);
          c += w;
        }
      }));
      const pcb = geo(), plate = geo(), sw = geo(), stem = geo();
      rbox(kase, [3.38, 0.22, 1.18], 0.07);
      rbox(pcb, [3.24, 0.025, 1.06], 0.012, [0, 0.03, 0], {}, 1);
      rbox(plate, [3.28, 0.02, 1.1], 0.01, [0, 0.07, 0], {}, 1);
      rows.forEach((row, r) => {
        let c = 0;
        for (const [w, t] of row) {
          const x = -1.6 + (c + w / 2) * U, z = (r - 2) * U;
          rbox(G[t], [w * U - 0.026, 0.11, U - 0.026], 0.028, [x, 0.165, z], { py: [c / 16, r / 5, (c + w) / 16, (r + 1) / 5] }, 2);
          rbox(sw, [0.15, 0.07, 0.15], 0.02, [x, 0.115, z], {}, 1);
          rbox(stem, [0.06, 0.05, 0.016], 0.004, [x, 0.17, z], {}, 1);
          rbox(stem, [0.016, 0.05, 0.06], 0.004, [x, 0.17, z], {}, 1);
          c += w;
        }
      });
      const cap = (g, col, gloss) => part(g, col, { gloss, tex: legends, lift: 0.72 });
      return finish([part(kase, '#17171f', { main: 1, gloss: 0.5 }), part(pcb, '#0f3d2e', { gloss: 0.45, inner: true, lift: 0.14 }), part(plate, '#7f8693', { gloss: 0.8, inner: true, lift: 0.3 }),
        part(sw, '#1d1d26', { gloss: 0.55, inner: true, lift: 0.46 }), part(stem, '#ff4d5e', { gloss: 0.6, inner: true, lift: 0.46 }),
        cap(G.a, '#2a2a38', 0.35), cap(G.m, P.c2, 0.35), cap(G.c, P.c1, 0.35), cap(G.e, '#ffc83d', 0.95)],
        { pitch: 0.66, yaw0: -0.3, fill: 0.78, explode: true, colors: [['#17171f', 'Graphite'], ['#e8e8ee', 'Blanc'], [P.c1, 'Rose'], [P.c2, 'Violet']] });
    },
    stickers() {
      const defs = [
        [circ(0.42), -0.55, 0.12, 0.3, '#c6ff3d', '#0b0b10', 'VPC'],
        [rrect(0.78, 0.78, 0.16), 0.32, -0.34, -0.25, '#7c5cff', '#ffffff', 'IGW'],
        [circ(0.44, 6, Math.PI / 6), 0.62, 0.34, 0.15, '#00d4ff', '#0b0b10', 'λ'],
        [rrect(1.04, 0.5, 0.12), -0.18, 0.56, -0.12, '#ff4fd8', '#ffffff', 'IMDSv2'],
        [circ(0.34), -0.3, -0.44, 0, '#15151f', '#c6ff3d', '#!'],
        [rrect(0.62, 0.62, 0.14), 0.06, 0.06, 0.5, '#ff8a3d', '#0b0b10', '404'],
      ];
      return finish(defs.map(([sh, x, z, rot, bg, fg, t], k) => {
        const g = geo();
        slab(g, sh, k * 0.022, k * 0.022 + 0.016, { uv: true, rot, o: [x, 0, z] });
        return part(g, '#f4f4f8', { gloss: 0.3, tex: stickerTex(sh, bg, fg, t) });
      }), { pitch: 0.9, yaw0: 0 });
    },
    cap(P) {
      const crown = geo(), brim = geo(), btn = geo(), prof = [], D = [];
      for (let k = 0; k <= 18; k++) { const t = (k / 18) * Math.PI / 2; prof.push([0.62 * Math.cos(t), 0.58 * Math.sin(t)]); }
      for (let k = 0; k <= 28; k++) { const a = -Math.PI / 2 + (k / 28) * Math.PI; D.push([0.6 * Math.sin(a), 0.12 + 0.92 * Math.cos(a)]); }
      lathe(crown, prof, 64, [0, 0, 0], [1, 1, 1.12], true);
      lathe(btn, [[0.055, 0], [0.05, 0.02], [0.03, 0.034], [0, 0.038]], 20, [0, 0.57, 0]);
      slab(brim, D, 0.012, 0.042, { bend: 0.22, tilt: 0.06 });
      const tex = texOf(1024, 512, (x, w, h) => {
        x.strokeStyle = 'rgba(0,0,0,.28)';
        x.lineWidth = 4;
        for (let k = 0; k < 6; k++) { x.beginPath(); x.moveTo((k / 6) * w, 0); x.lineTo((k / 6) * w, h); x.stroke(); }
        x.fillStyle = 'rgba(0,0,0,.35)';
        for (let k = 0; k < 6; k++) { x.beginPath(); x.arc(((k + 0.5) / 6) * w, h * 0.3, 7, 0, TAU); x.fill(); }
        x.setLineDash([10, 8]);
        x.strokeStyle = 'rgba(255,255,255,.3)';
        x.lineWidth = 3;
        x.beginPath();
        x.moveTo(0, h * 0.93);
        x.lineTo(w, h * 0.93);
        x.stroke();
        x.setLineDash([]);
        x.font = sans(900, 120);
        x.lineWidth = 10;
        x.strokeStyle = 'rgba(0,0,0,.3)';
        x.strokeText('404', w / 2, h * 0.64);
        x.fillStyle = P.c2;
        x.fillText('404', w / 2, h * 0.64);
      });
      return finish([part(crown, P.c1, { main: 1, gloss: 0.12, tex }), part(brim, P.c1, { main: 0.9, gloss: 0.12 }), part(btn, P.c1, { main: 0.85, gloss: 0.2 })],
        { pitch: 0.58, yaw0: -0.7, colors: [[P.c1, 'Orange'], ['#17171f', 'Noir'], ['#ececf2', 'Blanc'], ['#7c5cff', 'Violet']] });
    },
    mat(P) {
      const top = geo(), mouse = geo(), wheel = geo(), dome = [];
      for (let k = 0; k <= 14; k++) { const t = (k / 14) * Math.PI / 2; dome.push([Math.cos(t), Math.sin(t)]); }
      slab(top, rrect(3.6, 1.6, 0.14), 0, 0.04, { uv: true });
      lathe(mouse, dome, 40, [1.15, 0.04, 0.15], [0.16, 0.17, 0.28]);
      rbox(wheel, [0.034, 0.05, 0.1], 0.015, [1.15, 0.19, 0.04], {}, 2);
      const tex = texOf(1152, 512, (x, w, h) => {
        x.fillStyle = '#101018';
        x.fillRect(0, 0, w, h);
        x.fillStyle = 'rgba(255,255,255,.05)';
        for (let i = 24; i < w; i += 32) for (let j = 24; j < h; j += 32) x.fillRect(i, j, 2, 2);
        const gr = x.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, P.c1);
        gr.addColorStop(1, P.c2);
        x.strokeStyle = gr;
        x.lineWidth = 5;
        x.shadowColor = P.c1;
        x.shadowBlur = 24;
        x.beginPath();
        x.roundRect(30, 30, w - 60, h - 60, 26);
        x.stroke();
        x.shadowBlur = 0;
        x.setLineDash([12, 9]);
        x.strokeStyle = 'rgba(255,255,255,.28)';
        x.lineWidth = 3;
        x.beginPath();
        x.roundRect(12, 12, w - 24, h - 24, 34);
        x.stroke();
        x.setLineDash([]);
        x.textAlign = 'left';
        x.textBaseline = 'alphabetic';
        x.font = mono(800, 64);
        x.fillStyle = '#c6ff3d';
        x.fillText('$', 80, 140);
        x.fillStyle = '#f4f4f8';
        x.fillText('terraform apply', 80 + x.measureText('$ ').width, 140);
        x.font = mono(500, 24);
        x.fillStyle = 'rgba(244,244,248,.5)';
        x.fillText('# toujours un plan avant', 82, 186);
        x.fillStyle = 'rgba(255,255,255,.04)';
        x.strokeStyle = 'rgba(255,255,255,.14)';
        x.lineWidth = 2;
        x.beginPath();
        x.roundRect(70, 250, 430, 200, 18);
        x.fill();
        x.stroke();
        x.font = mono(700, 20);
        x.fillStyle = '#c6ff3d';
        x.fillText('CHEAT SHEET', 96, 290);
        [['init', 'prépare le dossier'], ['plan', 'montre le diff'], ['apply', 'crée ou modifie'], ['destroy', 'supprime tout']].forEach(([c, d], k) => {
          x.font = mono(700, 22);
          x.fillStyle = '#00d4ff';
          x.fillText(c, 96, 332 + k * 34);
          x.font = mono(500, 22);
          x.fillStyle = 'rgba(244,244,248,.6)';
          x.fillText(d, 214, 332 + k * 34);
        });
        x.textAlign = 'right';
        x.font = mono(800, 200);
        x.fillStyle = 'rgba(255,255,255,.05)';
        x.fillText('$_', w - 70, h - 70);
      });
      return finish([part(top, '#101018', { gloss: 0.15, tex }), part(mouse, '#1b1b25', { gloss: 0.7 }), part(wheel, P.c2, { gloss: 0.6 })], { pitch: 0.75, yaw0: -0.2, fill: 0.8 });
    },
    parcel(P, city, id, items) {
      const W = 1.6, D = 1.1, H = 0.72, T = 0.03, open = Math.PI / 2 + 0.5, ink = 'rgba(58,34,12,.88)';
      const fb = geo(), lr = geo(), tape = geo(), fl = [geo(), geo(), geo(), geo()];
      const front = texOf(1024, 544, (x) => {
        x.fillStyle = ink;
        x.font = sans(900, 104);
        x.fillText('codashop', 300, 230);
        x.font = mono(600, 30);
        x.fillText('le merch des devs', 300, 310);
        x.fillText('↑ ce côté vers le haut ↑', 300, 470);
        x.save();
        x.translate(790, 262);
        x.rotate(-0.05);
        x.fillStyle = '#f7f4ec';
        x.beginPath();
        x.roundRect(-190, -170, 380, 340, 14);
        x.fill();
        x.fillStyle = '#16161c';
        x.textAlign = 'left';
        x.font = mono(700, 26);
        x.fillText('DE  us-east-1', -160, -125);
        x.fillText(`À   ${city}`, -160, -82);
        for (let bx = -160; bx < 150;) { const bw = 2 + Math.floor(Math.random() * 5); x.fillRect(bx, -40, bw, 120); bx += bw + 2 + Math.floor(Math.random() * 5); }
        x.font = mono(800, 32);
        x.fillText(id, -160, 125);
        x.restore();
      });
      const side = texOf(704, 544, (x, w) => {
        x.fillStyle = ink;
        x.font = sans(900, 130);
        x.fillText('↑↑', w / 2, 150);
        x.font = mono(800, 64);
        x.fillText('FRAGILE', w / 2, 300);
        x.font = mono(600, 28);
        x.fillText('contient du code de prod', w / 2, 380);
        x.fillText('ne pas déployer le vendredi', w / 2, 425);
      });
      const tapeT = texOf(1024, 128, (x, w, h) => {
        x.fillStyle = 'rgba(11,11,16,.82)';
        x.font = mono(800, 46);
        for (let k = 0; k < 4; k++) x.fillText('codashop ✦', 128 + k * 256, h / 2 + 3);
      });
      rbox(fb, [W, T, D], 0.01, [0, T / 2, 0], {}, 1);
      rbox(fb, [W, H, T], 0.01, [0, H / 2, D / 2 - T / 2], { pz: [0, 0, 1, 1] }, 1);
      rbox(fb, [W, H, T], 0.01, [0, H / 2, -D / 2 + T / 2], { nz: [0, 0, 1, 1] }, 1);
      for (const s of [1, -1]) rbox(lr, [T, H, D - 2 * T], 0.01, [s * (W / 2 - T / 2), H / 2, 0], s > 0 ? { px: [0, 0, 1, 1] } : { nx: [0, 0, 1, 1] }, 1);
      rbox(fl[0], [D / 2, T, D - 0.04], 0.01, [W / 2 - D / 4, H + T / 2, 0], {}, 1);
      rbox(fl[1], [D / 2, T, D - 0.04], 0.01, [-W / 2 + D / 4, H + T / 2, 0], {}, 1);
      rbox(fl[2], [W - 0.04, T, D / 2], 0.01, [0, H + 1.5 * T, D / 4], {}, 1);
      rbox(fl[3], [W - 0.04, T, D / 2], 0.01, [0, H + 1.5 * T, -D / 4], {}, 1);
      rbox(tape, [W + 0.02, 0.01, 0.26], 0.004, [0, H + 2 * T + 0.005, 0], { py: [0, 0, 1, 1] }, 1);
      const at = (v, now, a, b) => { const s = clamp(((now - v.t0) / 1000 - a) / (b - a), 0, 1); return s * s * (3 - 2 * s); };
      const hinge = (x, y, z, r) => mul(trans(x, y, z), mul(r, trans(-x, -y, -z)));
      const flap = (g, mat) => part(g, P.c1, { gloss: 0.12, mat });
      const k = items.length, sc = [0.44, 0.44, 0.36, 0.3, 0.3][k];
      const cells = k === 1 ? [[0, 0]] : k === 2 ? [[-0.38, 0], [0.38, 0]] : [[-0.38, -0.2], [0.38, -0.2], [-0.38, 0.2], [0.38, 0.2]];
      return finish([
        part(fb, P.c1, { gloss: 0.12, tex: front }), part(lr, P.c1, { gloss: 0.12, tex: side }),
        flap(fl[0], (v, now) => hinge(W / 2, H, 0, rotZ(-open * (1 - at(v, now, 0.8, 1.3))))),
        flap(fl[1], (v, now) => hinge(-W / 2, H, 0, rotZ(open * (1 - at(v, now, 0.8, 1.3))))),
        flap(fl[2], (v, now) => hinge(0, H + T, D / 2, rotX(open * (1 - at(v, now, 1.2, 1.75))))),
        flap(fl[3], (v, now) => hinge(0, H + T, -D / 2, rotX(-open * (1 - at(v, now, 1.2, 1.75))))),
        part(tape, '#c6ff3d', { gloss: 0.7, tex: tapeT, mat: (v, now) => { const s = at(v, now, 1.85, 2.2); return s ? sc3(s, 1, 1) : sc3(0, 0, 0); } }),
      ], { pitch: 1.02, yaw0: -0.5, fill: 1.12, spin: 0.5, subs: items.map((s, i) => [s, mul(trans(cells[i][0], T - sc * s.bot, cells[i][1]), mul(rotY(i % 2 ? 0.3 : -0.25), sc3(sc, sc, sc)))]) });
    },
    infra(P) {
      const d = P.d, az = d.az || 'us-east-1a', lime = '#c6ff3d', cyan = '#00d4ff', lilac = '#b9a6ff', pink = '#ff4fd8';
      const alb = !!d.alb, here = alb && az.endsWith('b') ? 1 : 0, dbAz = d.db || '';
      // shortcut: assumes the VPC's 2 AZs end in a and b (TP2), pass the AZ list from PHP if that changes
      const azs = alb ? [az.replace(/.$/, 'a'), az.replace(/.$/, 'b')] : [az, ''];
      const plate = geo(), srv = [geo(), geo()], sg = geo(), igw = geo(), lb = geo(), net = geo(), db = geo(), T = [geo(), geo(), geo(), geo()];
      const vpcT = texOf(1024, 676, (x, w, h) => {
        const X = (v) => ((v + 2.2) / 4.4) * w, Z = (v) => ((v + 1.45) / 2.9) * h;
        x.strokeStyle = 'rgba(255,255,255,.06)';
        x.lineWidth = 2;
        for (let k = 0; k <= w; k += 32) x.strokeRect(k, -2, 0, h + 4);
        for (let k = 0; k <= h; k += 32) x.strokeRect(-2, k, w + 4, 0);
        x.setLineDash([16, 12]);
        x.lineWidth = 4;
        x.strokeStyle = 'rgba(255,255,255,.4)';
        for (const a of [-1.96, 0.06]) x.strokeRect(X(a), Z(-1.27), X(1.9) - X(0), Z(1.27) - Z(-1.27));
        x.textAlign = 'left';
        x.fillStyle = 'rgba(255,255,255,.8)';
        x.font = mono(700, 24);
        x.fillText(`AZ 1 · ${azs[0]}`, X(-1.9), Z(1.37));
        x.fillText(azs[1] ? `AZ 2 · ${azs[1]}` : 'AZ 2', X(0.12), Z(1.37));
        x.fillStyle = lime;
        x.fillText('VPC codashop · 10.10.0.0/16', X(-2.1), Z(-1.37));
      });
      const tile = (name, cidr, note, ink) => texOf(512, 272, (x, w, h) => {
        x.textAlign = 'left';
        x.fillStyle = ink;
        x.font = mono(800, 46);
        x.fillText(name, 26, 54);
        x.font = mono(700, 38);
        x.fillText(cidr, 26, 110);
        x.globalAlpha = 0.8;
        x.font = mono(600, 27);
        x.fillText(note, 26, h - 36);
      });
      const srvT = (id, zone) => texOf(512, 512, (x, w) => {
        x.textAlign = 'left';
        x.fillStyle = 'rgba(255,255,255,.09)';
        for (let k = 0; k < 6; k++) x.fillRect(28, 28 + k * 14, 220, 6);
        x.fillStyle = '#28c840';
        for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(430 + k * 24, 42, 8, 0, 7); x.fill(); }
        x.fillStyle = '#f4f4f8';
        x.font = mono(800, 36);
        x.fillText(d.type || 'EC2', 28, 168);
        x.font = mono(600, 23);
        x.fillText(id, 28, 214);
        x.fillStyle = lime;
        x.font = mono(700, 22);
        x.fillText(d.kind === 'Fargate' ? 'apache + mod_php' : 'nginx + php-fpm', 28, 262);
        x.textAlign = 'center';
        x.fillStyle = '#f4f4f8';
        x.font = sans(900, 84);
        x.fillText(d.kind === 'Fargate' ? 'ECS' : 'EC2', w / 2, 400);
        x.fillStyle = lime;
        x.font = mono(600, 26);
        x.fillText(zone, w / 2, 466);
      });
      const albT = texOf(1536, 62, (x, w, h) => { x.fillStyle = '#0b0b10'; x.font = mono(800, 40); x.fillText('ALB · load balancer · 2 zones', w / 2, h / 2 + 2); });
      const igwT = texOf(352, 68, (x, w, h) => { x.fillStyle = '#0b0b10'; x.font = mono(800, 44); x.fillText('IGW', w / 2, h / 2 + 3); });
      const netT = texOf(1024, 512, (x, w, h) => {
        x.strokeStyle = 'rgba(0,212,255,.5)';
        x.lineWidth = 3;
        for (let k = 1; k < 8; k++) x.strokeRect(-2, (k * h) / 8, w + 4, 0);
        for (let k = 0; k < 16; k++) x.strokeRect((k * w) / 16, -2, 0, h + 4);
        x.fillStyle = '#f4f4f8';
        x.font = mono(800, 58);
        x.fillText('Internet', w / 2, h / 2);
      });
      rbox(plate, [4.4, 0.12, 2.9], 0.05, [0, 0.06, 0], { py: [0, 0, 1, 1] }, 2);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], k) => rbox(T[k], [1.7, 0.08, 0.9], 0.03, [sx, 0.16, sz * 0.65], { py: [0, 0, 1, 1] }, 2));
      const xs = alb ? [-0.62, 1.38] : [-0.62];
      xs.forEach((sx, k) => {
        rbox(srv[k], [0.62, 0.36, 0.46], 0.03, [sx, 0.38, -0.65], { pz: [0, 0, 1, 0.58], py: [0, 0.6, 1, 1] }, 2);
        const [x0, x1, y0, y1, z0, z1] = [sx - 0.38, sx + 0.38, 0.21, 0.66, -0.95, -0.35], C = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
        [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([a, b]) => tube(sg, [C[a], C[b]], 0.008, 6));
      });
      if (alb) rbox(lb, [3, 0.12, 0.14], 0.03, [0.38, 0.26, -1.06], { pz: [0, 0, 1, 1], nz: [0, 0, 1, 1] }, 1);
      if (dbAz) {
        const dx = (dbAz.endsWith('b') ? 1 : -1) + 0.5, R = 0.2, h = 0.045;
        for (const y of [0.27, 0.37, 0.47]) lathe(db, [[0, -h], [R - 0.02, -h], [R, -h + 0.02], [R, h - 0.02], [R - 0.02, h], [0, h]], 32, [dx, y, 0.65]);
      }
      for (const s of [-1, 1]) rbox(igw, [0.1, 0.5, 0.1], 0.02, [s * 0.28, 0.37, -1.42], {}, 1);
      rbox(igw, [0.72, 0.14, 0.14], 0.03, [0, 0.69, -1.42], { pz: [0, 0, 1, 1], nz: [0, 0, 1, 1] }, 1);
      lathe(net, Array.from({ length: 17 }, (_, k) => [Math.sin((k / 16) * Math.PI) * 0.3, -Math.cos((k / 16) * Math.PI) * 0.3]), 40, [0, 0.62, -2.3], [1, 1, 1], true);
      const route = (path) => {
        const seg = path.slice(1).map((p, k) => Math.hypot(...sub(p, path[k]))), tot = seg.reduce((a, b) => a + b);
        return (s) => { let r = s * tot, k = 0; while (k < seg.length - 1 && r > seg[k]) r -= seg[k++]; const f = Math.min(1, r / seg[k]); return path[k].map((c, j) => c + (path[k + 1][j] - c) * f); };
      };
      const hop = [[0, 0.62, -2.3], [0, 0.42, -1.42]];
      const routes = alb ? xs.map((sx) => route([...hop, [0, 0.36, -1.06], [sx, 0.42, -1], [sx, 0.38, -0.7]])) : [route([...hop, [-0.62, 0.42, -1.05], [-0.62, 0.38, -0.7]])];
      const pkt = (col, k, back) => {
        const g = geo(), along = routes[k % routes.length];
        rbox(g, [0.07, 0.07, 0.07], 0.018, [0, 0, 0], {}, 1);
        return part(g, col, { gloss: 0.6, mat: (v, now) => { const s = (now / 2600 + k / 3 + (back ? 0.17 : 0)) % 1; return trans(...along(back ? 1 - s : s)); } });
      };
      return finish([
        part(plate, '#141420', { gloss: 0.35, tex: vpcT }),
        part(T[0], '#1d2a0b', { gloss: 0.3, tex: tile('public', '10.10.0.0/24', 'route 0.0.0.0/0 → IGW', lime) }),
        part(T[1], '#1d2a0b', { gloss: 0.3, tex: tile('public', '10.10.1.0/24', 'route 0.0.0.0/0 → IGW', lime) }),
        part(T[2], '#1c1640', { gloss: 0.3, tex: tile('privé', '10.10.10.0/24', 'pas de route Internet', lilac) }),
        part(T[3], '#1c1640', { gloss: 0.3, tex: tile('privé', '10.10.11.0/24', 'pas de route Internet', lilac) }),
        ...xs.map((_, k) => part(srv[k], '#262636', { gloss: 0.6, tex: srvT(k === here ? d.id || '' : 'autre tâche', azs[k]) })),
        ...(alb ? [part(lb, pink, { gloss: 0.5, tex: albT })] : []),
        ...(dbAz ? [part(db, '#ff8a3d', { gloss: 0.7 })] : []),
        part(sg, cyan, { gloss: 0.3 }), part(igw, lime, { gloss: 0.5, tex: igwT }), part(net, '#1a1838', { gloss: 0.4, tex: netT }),
        pkt(lime, 0), pkt(lime, 1), pkt(lime, 2), pkt(cyan, 0, true), pkt(cyan, 1, true), pkt(cyan, 2, true),
      ], { pitch: 0.62, yaw0: 0.4, fill: 0.72, spin: 0.12 });
    },
  };
  const cache = {};
  const model = (name, P) => (cache[name] ||= MAKERS[name](P));

  const bindAttr = (b, k, size) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.vertexAttribPointer(k, size, gl.FLOAT, false, 0, 0); gl.enableVertexAttribArray(k); };
  const draw = (q, v, PV, M, R) => {
    gl.uniformMatrix4fv(shp.u.uMvp, false, mul(PV, M));
    gl.uniformMatrix4fv(shp.u.uM, false, M);
    gl.uniformMatrix3fv(shp.u.uNm, false, new Float32Array([R[0], R[1], R[2], R[4], R[5], R[6], R[8], R[9], R[10]]));
    bindAttr(q.p, 0, 3);
    bindAttr(q.n, 1, 3);
    bindAttr(q.u, 2, 2);
    gl.uniform3fv(shp.u.uCol, q.main && v.color ? v.color.map((c) => c * q.main) : q.col);
    gl.uniform1f(shp.u.uGloss, q.gloss);
    gl.uniform1f(shp.u.uTex, q.tex ? 1 : 0);
    if (q.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, q.tex); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q.i);
    gl.drawElements(gl.TRIANGLES, q.count, gl.UNSIGNED_SHORT, 0);
  };
  const render = (v) => {
    const w = v.cv.width, h = v.cv.height;
    if (!w || !h) return;
    const m = model(v.name, v.P), ex = v.ex || 0, now = performance.now();
    if (glc.width !== w || glc.height !== h) { glc.width = w; glc.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const half = Math.atan(Math.tan(0.25) * Math.min(1, w / h)), dist = (m.fill / Math.sin(half)) * v.zoom * (1 + 0.25 * ex);
    const PV = mul(persp(0.5, w / h, 0.1, 40), trans(0, -0.14 * ex, -dist)), W = rotX(clamp(m.pitch + v.pitch - 0.22 * ex, -0.05, 1.3));

    gl.useProgram(sdw.p);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(sdw.u.uMvp, false, mul(PV, mul(W, m.ground)));
    gl.disableVertexAttribArray(1);
    gl.disableVertexAttribArray(2);
    bindAttr(quad, 0, 3);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);

    const R = mul(W, rotY(m.yaw0 + v.yaw)), M = mul(R, m.base);
    gl.useProgram(shp.p);
    gl.uniform3f(shp.u.uEye, 0, 0, dist);
    gl.uniform3f(shp.u.uL, 0.45 + v.lx * 1.1, 0.85 - v.ly * 0.7, 0.65);
    gl.uniform3fv(shp.u.uRim, rgb(v.P.c2));
    gl.uniform1i(shp.u.uS, 0);
    for (const q of m.parts) {
      if (q.inner && ex < 0.01) continue;
      const pm = q.mat && q.mat(v, now);
      draw(q, v, PV, pm ? mul(M, pm) : M, pm ? mul(R, pm) : R);
    }
    for (const [s, mat] of m.subs || []) for (const q of s.parts) if (!q.inner) draw(q, v, PV, mul(M, mul(mat, s.base)), mul(R, mat));
    v.x.clearRect(0, 0, w, h);
    v.x.drawImage(glc, 0, 0);
  };

  const views = [];
  let raf = 0, last = 0;
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const frame = (t) => {
    raf = 0;
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
    let more = false;
    last = t;
    for (const v of views) {
      if (!v.vis || dlg.open !== (v === big)) continue;
      if (!v.drag) {
        v.yaw += v.vy * dt;
        v.vy *= Math.exp(-3 * dt);
        if (Math.abs(v.vy) < 0.05) v.vy = 0;
        if (!reduce && t > v.hold) v.yaw += dt * (model(v.name, v.P).spin ?? 0.45);
      }
      const k = reduce ? 1 : Math.min(1, dt * 6);
      v.ex += (v.exT - v.ex) * k;
      v.lx += (v.tx - v.lx) * k;
      v.ly += (v.ty - v.ly) * k;
      render(v);
      if (!reduce || v.drag || v.vy) more = true;
    }
    if (more) kick();
    else last = 0;
  };
  const fit = (v) => {
    const w = Math.round(v.cv.clientWidth * DPR), h = Math.round(v.cv.clientHeight * DPR);
    if (w !== v.cv.width || h !== v.cv.height) { v.cv.width = w; v.cv.height = h; }
  };
  const mk = (cv, name, P) => {
    const v = { cv, x: cv.getContext('2d'), name, P, yaw: 0, pitch: 0, zoom: 1, vy: 0, drag: null, hold: 0, color: null, vis: false, tap: null, ex: 0, exT: 0, lx: 0, ly: 0, tx: 0, ty: 0 };
    new ResizeObserver(() => { fit(v); kick(); }).observe(cv);
    cv.addEventListener('pointerdown', (e) => { v.drag = { x: e.clientX, y: e.clientY, t: performance.now(), d: 0 }; v.vy = 0; cv.setPointerCapture(e.pointerId); kick(); });
    cv.addEventListener('pointermove', (e) => {
      const g = v.drag, b = cv.getBoundingClientRect();
      v.tx = clamp(((e.clientX - b.left) / b.width) * 2 - 1, -1, 1);
      v.ty = clamp(((e.clientY - b.top) / b.height) * 2 - 1, -1, 1);
      kick();
      if (!g) return;
      const dx = e.clientX - g.x, dy = e.clientY - g.y, now = performance.now();
      v.yaw += dx * 0.012;
      v.pitch = clamp(v.pitch + dy * 0.005, -0.35, 0.6);
      v.vy = clamp((dx * 0.012) / Math.max(0.016, (now - g.t) / 1000), -8, 8);
      Object.assign(g, { x: e.clientX, y: e.clientY, t: now, d: g.d + Math.abs(dx) + Math.abs(dy) });
      kick();
    });
    const end = (e) => {
      const g = v.drag;
      if (!g) return;
      v.drag = null;
      v.hold = performance.now() + 1500;
      if (performance.now() - g.t > 90) v.vy = 0;
      if (e.type === 'pointerup' && g.d < 6 && v.tap) v.tap();
      kick();
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('pointerleave', () => { v.tx = v.ty = 0; kick(); });
    views.push(v);
    return v;
  };

  const big = mk(dlg.querySelector('.v3-cv'), null, null);
  const title = dlg.querySelector('#v3-title'), price = dlg.querySelector('.v3-price'), addB = dlg.querySelector('.v3-add'), sw = dlg.querySelector('.v3-sw'), exB = dlg.querySelector('.v3-ex');
  const show = (v, card) => {
    const m = model(v.name, v.P);
    Object.assign(big, { name: v.name, P: v.P, yaw: v.yaw, pitch: 0, zoom: 1, vy: 0, color: null, vis: true, hold: 0, ex: 0, exT: 0 });
    exB.hidden = !m.explode;
    exB.setAttribute('aria-pressed', 'false');
    exB.textContent = 'Vue éclatée';
    title.textContent = card.querySelector('h3').textContent;
    price.textContent = card.querySelector('.price').textContent;
    addB.dataset.i = card.querySelector('.add').dataset.i;
    big.cv.setAttribute('aria-label', `Modèle 3D : ${title.textContent}. Flèches pour tourner, + et − pour zoomer.`);
    dlg.style.setProperty('--c1', v.P.c1);
    dlg.style.setProperty('--c2', v.P.c2);
    sw.replaceChildren(...(m.colors || []).map(([c, n], k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.style.background = c;
      b.title = n;
      b.setAttribute('aria-label', `Couleur : ${n}`);
      b.setAttribute('aria-pressed', String(k === 0));
      b.addEventListener('click', () => {
        big.color = rgb(c);
        sw.querySelectorAll('button').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
        kick();
      });
      return b;
    }));
    sw.hidden = !m.colors;
    dlg.showModal();
    fit(big);
    big.cv.focus();
    kick();
  };
  exB.addEventListener('click', () => {
    big.exT = big.exT ? 0 : 1;
    exB.setAttribute('aria-pressed', String(!!big.exT));
    exB.textContent = big.exT ? 'Remonter' : 'Vue éclatée';
    big.hold = performance.now() + 1200;
    kick();
  });
  dlg.addEventListener('close', () => { big.vis = false; kick(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  addB.addEventListener('click', () => setTimeout(() => dlg.close(), 60));
  big.cv.addEventListener('wheel', (e) => { e.preventDefault(); big.zoom = clamp(big.zoom * Math.exp(e.deltaY * 0.0012), 0.55, 1.7); kick(); }, { passive: false });
  big.cv.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [-0.25, 0, 1], ArrowRight: [0.25, 0, 1], ArrowUp: [0, -0.12, 1], ArrowDown: [0, 0.12, 1], '+': [0, 0, 0.88], '=': [0, 0, 0.88], '-': [0, 0, 1.14] }[e.key];
    if (!k) return;
    e.preventDefault();
    big.yaw += k[0];
    big.pitch = clamp(big.pitch + k[1], -0.35, 0.6);
    big.zoom = clamp(big.zoom * k[2], 0.55, 1.7);
    big.hold = performance.now() + 2500;
    kick();
  });

  const cards = [];
  const free = (o) => o.parts.forEach((q) => { [q.p, q.n, q.u, q.i].forEach((b) => gl.deleteBuffer(b)); if (q.tex) gl.deleteTexture(q.tex); });
  const pack = ({ ids, city, id }) => new Promise((done) => {
    if (cache.parcel) free(cache.parcel);
    const P = { c1: '#c4935c', c2: '#7c5cff' }, items = ids.map((i) => cards.find((c) => c.id === i)).filter(Boolean).slice(0, 4).map((c) => model(c.name, c.P));
    cache.parcel = MAKERS.parcel(P, city, id, items);
    Object.assign(big, { name: 'parcel', P, yaw: 0, pitch: 0, zoom: 1, vy: 0, color: null, vis: true, hold: 0, ex: 0, exT: 0, t0: performance.now() });
    title.textContent = 'On emballe ta commande…';
    big.cv.setAttribute('aria-label', `Animation : ta commande part dans un carton CodaShop vers ${city}.`);
    dlg.style.setProperty('--c1', P.c1);
    dlg.style.setProperty('--c2', P.c2);
    dlg.classList.add('packing');
    dlg.showModal();
    fit(big);
    kick();
    const tm = [setTimeout(() => { title.textContent = `Scotché ✓ direction ${city}`; }, 2200), setTimeout(() => dlg.classList.add('away'), 2700), setTimeout(() => dlg.close(), 3350)];
    dlg.addEventListener('close', () => { tm.forEach(clearTimeout); dlg.classList.remove('packing', 'away'); done(); }, { once: true });
  });
  document.addEventListener('coda:pack', (e) => {
    if (reduce || dlg.open) return;
    e.preventDefault();
    e.detail.done = pack(e.detail);
  });

  spots.forEach((s) => {
    if (!MAKERS[s.dataset.model]) return;
    const cs = getComputedStyle(s), card = s.closest('.card'), btn = card.querySelector('.view3d'), cv = document.createElement('canvas');
    cv.className = 'm3d';
    cv.setAttribute('aria-hidden', 'true');
    s.append(cv);
    const v = mk(cv, s.dataset.model, { c1: cs.getPropertyValue('--c1').trim(), c2: cs.getPropertyValue('--c2').trim() });
    v.tap = () => show(v, card);
    v.id = card.querySelector('.add').dataset.i;
    cards.push(v);
    btn.hidden = false;
    btn.addEventListener('click', () => show(v, card));
    s.classList.add('has3d');
    new IntersectionObserver(([en]) => { v.vis = en.isIntersecting; kick(); }).observe(cv);
  });

  const i3 = document.querySelector('.i3d');
  if (i3) {
    const v = mk(i3, 'infra', { c1: '#c6ff3d', c2: '#7c5cff', d: i3.dataset });
    i3.hidden = false;
    new IntersectionObserver(([en]) => { v.vis = en.isIntersecting; kick(); }).observe(i3);
  }
})();
