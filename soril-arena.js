// 🐍 ОНЛАЙН ТАЛБАР — могой, дусал, нэрс, рекорд, мөргөлдөөнөөр халз тулаан, сум, бамбай/хурд, ❓ хайрцаг, супер хүч. Бүх тооцоог сервер хийнэ, энд зөвхөн зурна.
(() => {
  'use strict';
  const A = window.SorilAPI;
  if (!A) return;
  const { show, toast, Sound, esc, store, $, $$, vibrate, fmt, drawText, catStyle } = A;
  const CFG = window.SORIL_CONFIG || {};
  const BASE = (CFG.ARENA_URL || '').replace(/\/+$/, '');
  const WS_URL = BASE ? BASE.replace(/^http/, 'ws') + '/ws' : '';

  // Могойн өнгө: [гол, тод, бараан]
  const PAL = [
    ['#22d3ee', '#a5f3fc', '#0e7490'], ['#a855f7', '#e9d5ff', '#6b21a8'], ['#f43f5e', '#fecdd3', '#9f1239'], ['#22c55e', '#bbf7d0', '#15803d'],
    ['#f59e0b', '#fde68a', '#b45309'], ['#3b82f6', '#bfdbfe', '#1e40af'], ['#ec4899', '#fbcfe8', '#9d174d'], ['#14b8a6', '#99f6e4', '#0f766e'],
    ['#eab308', '#fef08a', '#a16207'], ['#8b5cf6', '#ddd6fe', '#5b21b6'], ['#ef4444', '#fecaca', '#991b1b'], ['#06b6d4', '#cffafe', '#155e75'],
  ];
  const DOTC = ['#67e8f9', '#c4b5fd', '#fda4af', '#86efac', '#fde68a', '#93c5fd', '#f9a8d4', '#5eead4'];
  const BASE_LEN = 5;
  const radiusOf = (len) => 11 + Math.min(9, (len - BASE_LEN) * 0.06);
  const spacingOf = (r) => r * 0.82;
  // Серверийнхтэй ижил хурд/эргэлт — урьдчилан тооцоолж гацалтгүй хөдөлгөнө
  const SPEED = 125, BOOST_SPEED = 235, TURN = 5.6;
  const POWER_TXT = { swallow: ['👄', 'Залгих'], speed: ['🚀', 'Хурд'], magnet: ['🧲', 'Соронз'], gift: ['🎁', '+3 бөөрөнхий'] };

  let ws = null, me = null, R = 1500, running = false, raf = 0, lastFrame = 0;
  let arrows = new Map(), boxes = new Map(), fx = [], power = null, cds = { sh: 0, bo: 0, shMs: 8000, boMs: 10000 };
  let snakes = new Map(), dots = new Map(), best = 0, own = true, sendT = 0, lastSent = null, target = null, duel = null;
  let cam = { x: 0, y: 0, z: 1 };
  const cv = () => $('#ar-canvas');
  let ctx = null, W = 0, H = 0, DPR = 1;

  // ───── 3D бөмбөлгийн зураг (нэг удаа зурж хадгална — хурдан) ─────
  const sprites = new Map();
  function sphere(col, light, dark) {
    const k = col + light;
    if (sprites.has(k)) return sprites.get(k);
    const s = 64, c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(s * 0.36, s * 0.32, s * 0.04, s * 0.5, s * 0.5, s * 0.5);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.18, light); gr.addColorStop(0.55, col); gr.addColorStop(0.92, dark); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2); g.fill();
    // доод талын тусгал (3D мэдрэмж)
    const rim = g.createRadialGradient(s * 0.5, s * 0.78, 1, s * 0.5, s * 0.78, s * 0.28);
    rim.addColorStop(0, 'rgba(255,255,255,.28)'); rim.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rim; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 2, 0, Math.PI * 2); g.fill();
    sprites.set(k, c); return c;
  }
  const shadowSprite = (() => {
    const s = 64, c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d'), gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s); return c;
  })();
  const dotSprites = DOTC.map((col) => {
    const s = 32, c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d'), gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, col); gr.addColorStop(0.6, col + '55'); gr.addColorStop(1, col + '00');
    g.fillStyle = gr; g.fillRect(0, 0, s, s); return c;
  });

  // ───── Холболт ─────
  function open() {
    if (!WS_URL) { toast('Онлайн талбар удахгүй нээгдэнэ.', true); return; }
    const name = store.get('soril-name'), cls = store.get('soril-class');
    if (!name || !cls) { A.openProfile(true); return; }
    show('arena');
    Sound.ambient(false);
    resize();
    setStatus('🔌 Холбогдож байна…');
    connect(name, cls);
  }
  function connect(name, cls) {
    close(true);
    snakes = new Map(); dots = new Map(); arrows = new Map(); boxes = new Map(); fx = []; power = null; me = null; hideDuel(); powerHud();
    let sock;
    try { sock = new WebSocket(WS_URL); } catch { setStatus('⚠️ Холбогдож чадсангүй.', true); return; }
    ws = sock;
    sock.onopen = () => sock.send(JSON.stringify({ t: 'hi', name, cls, dev: deviceId() }));
    sock.onmessage = (e) => { if (ws === sock) onMsg(JSON.parse(e.data)); };
    sock.onclose = (e) => {
      if (ws !== sock) return;
      ws = null; running = false; hideDuel();
      if ($('#arena').classList.contains('active')) setStatus(e.reason && e.code >= 4000 ? '⚠️ ' + e.reason : '📴 Холболт тасарлаа.', true, true);
    };
  }
  function close(silent) {
    const s = ws; ws = null; running = false;
    if (s) { try { s.close(1000, 'bye'); } catch {} }
    if (!silent) cancelAnimationFrame(raf);
  }
  function deviceId() { let id = store.get('soril-device'); return id || ''; }

  function setStatus(text, bad, retry) {
    const el = $('#ar-status');
    if (!text) { el.hidden = true; return; }
    el.hidden = false;
    el.className = 'ar-status' + (bad ? ' bad' : '');
    el.innerHTML = `<p>${esc(text)}</p>` + (retry ? '<button class="btn primary" id="ar-retry" type="button">🔁 Дахин орох</button>' : '');
  }

  function mkSnake(o) {
    const s = { id: o.id, name: o.n, cls: o.c, col: PAL[o.col % PAL.length], len: o.len, f: o.f || 0, x: 0, y: 0, a: 0, tx: 0, ty: 0, ta: 0, tt: performance.now(), path: [] };
    const p = o.path || [];
    for (let i = 0; i < p.length; i += 2) s.path.push(p[i], p[i + 1]);
    if (p.length >= 2) { s.x = s.tx = p[p.length - 2]; s.y = s.ty = p[p.length - 1]; }
    if (p.length >= 4) s.a = s.ta = Math.atan2(p[p.length - 1] - p[p.length - 3], p[p.length - 2] - p[p.length - 4]);
    snakes.set(o.id, s); return s;
  }

  function onMsg(m) {
    if (m.t === 's') {
      for (const [id, x, y, a, len, f] of m.p) {
        const s = snakes.get(id); if (!s) continue;
        s.tx = x; s.ty = y; s.ta = a / 100; s.f = f || 0; s.tt = performance.now();
        if (id === me && s.hist && s.hist.length) {
          // Өөрийн могой: серверийн байрлалыг өөрийн өнгөрсөн замтай харьцуулж, зөрүүг л засна (эргэлтэд гацахгүй)
          let bd = 1e9, bi = 0;
          for (let i = 0; i < s.hist.length; i++) { const h = s.hist[i], d = (h[1] - x) ** 2 + (h[2] - y) ** 2; if (d < bd) { bd = d; bi = i; } }
          s.ox = x - s.hist[bi][1]; s.oy = y - s.hist[bi][2];
        }
        if (s.len !== len) { if (id === me && len > s.len) grew(len); s.len = len; }
      }
      if (m.da) for (const [id, x, y, v, c] of m.da) dots.set(id, { x, y, v, c, born: performance.now() });
      if (m.de) for (const id of m.de) { const d = dots.get(id); if (d) { dots.delete(id); } }
      events(m);
      hud();
    } else if (m.t === 'init') {
      R = m.R; me = m.me; best = m.best || 0; own = m.own !== false;
      for (const [id, x, y, v, c] of m.dots) dots.set(id, { x, y, v, c, born: 0 });
      for (const [id, x, y] of m.boxes || []) boxes.set(id, { x, y, born: 0 });
      for (const o of m.ps) mkSnake(o);
      const s = snakes.get(me); if (s) { cam.x = s.x; cam.y = s.y; }
      setStatus('');
      running = true; lastFrame = performance.now();
      cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
      if (!own && !A.SEASON_CLOSED) toast('Энэ нэрийн рекорд өөр төхөөрөмжид бүртгэлтэй тул рекорд хадгалагдахгүй.', true);
      Sound.start();
      hud();
    } else if (m.t === 'j') { mkSnake(m.p); hud(); }
    else if (m.t === 'l') { snakes.delete(m.id); hud(); }
    else if (m.t === 'err') { setStatus('⚠️ ' + m.m, true, true); }
    else if (m.t === 'ab') { const t = performance.now(); if (m.k === 'sh') { cds.sh = t + m.cd; cds.shMs = m.cd; } else { cds.bo = t + m.cd; cds.boMs = m.cd; } }
    else if (m.t === 'sw') { if (m.me) { toast(`👄 ${m.n}-г залгилаа! +${m.gain}`); Sound.fanfare(); } else { toast(`👄 ${m.n} таныг залгилаа…`, true); Sound.wrong(); vibrate(120); } }
    else if (m.t === 'bq' || m.t === 'bend') onBox(m);
    else if (m.t && m.t[0] === 'd') onDuel(m);
  }

  function grew(len) {
    if (len > best) {
      const wasRecord = best > 0 && len === best + 1;
      best = len;
      if (wasRecord && !A.SEASON_CLOSED) { toast('🏆 Шинэ рекорд: ' + len); Sound.levelUp(); vibrate([20, 30, 20]); }
    }
    Sound.click();
    const el = $('#ar-len'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  }

  // Сум, хайрцаг, онолт зэрэг үйл явдал
  function events(m) {
    const t = performance.now();
    if (m.aw) for (const [id, x, y, vx, vy, warn] of m.aw) arrows.set(id, { x, y, x0: x, y0: y, vx, vy, go: t + warn, born: t });
    if (m.ax) for (const id of m.ax) arrows.delete(id);
    if (m.hit) for (const [id, lost, x, y] of m.hit) {
      fx.push({ x, y, t, k: 'hit', n: lost });
      const s = snakes.get(id); if (s) s.hurt = t;
      if (id === me) { vibrate([80, 30, 80]); Sound.wrong(); if (lost) toast(`🏹 Сум оносон! −${lost} бөөрөнхий`, true); }
    }
    if (m.blk) for (const [id, x, y] of m.blk) { fx.push({ x, y, t, k: 'blk' }); if (id === me) { Sound.correct(); toast('🛡️ Бамбай сумыг хаалаа!'); } }
    if (m.ba) for (const [id, x, y] of m.ba) boxes.set(id, { x, y, born: t });
    if (m.bx) for (const id of m.bx) boxes.delete(id);
  }
  function ability(k) {
    if (!ws || ws.readyState !== 1 || duel) return;
    if (performance.now() < cds[k]) { Sound.tick(true); return; }
    ws.send(JSON.stringify({ t: k })); Sound.click(); vibrate(25);
  }
  function powerHud() {
    const el = $('#ar-power'); if (!el) return;
    const left = power ? power.end - performance.now() : 0;
    if (left <= 0) { if (!el.hidden) el.hidden = true; power = null; return; }
    const [ic, tx] = POWER_TXT[power.k];
    el.hidden = false; el.innerHTML = `${ic} ${tx} <b>${Math.ceil(left / 1000)}</b>`;
  }
  function abilityHud() {
    const t = performance.now();
    for (const k of ['sh', 'bo']) {
      const b = $('#ar-' + k); if (!b) continue;
      const left = Math.max(0, cds[k] - t), mine = snakes.get(me);
      const on = mine && (mine.f & (k === 'sh' ? 4 : 8));
      b.style.setProperty('--cd', left > 0 ? (left / cds[k + 'Ms']).toFixed(3) : 0);
      b.classList.toggle('wait', left > 0); b.classList.toggle('act', !!on);
      const n = b.querySelector('b'); const v = left > 0 ? String(Math.ceil(left / 1000)) : '';
      if (n.textContent !== v) n.textContent = v;
    }
  }

  function hud() {
    const mine = snakes.get(me);
    $('#ar-count').textContent = snakes.size;
    if (mine) $('#ar-len').textContent = mine.len;
    $('#ar-best').textContent = Math.max(best, mine ? mine.len : 0);
    const top = [...snakes.values()].sort((a, b) => b.len - a.len).slice(0, 5);
    $('#ar-top').innerHTML = top.map((s, i) => `<div class="${s.id === me ? 'me' : ''}"><span>${i + 1}</span><b>${esc(s.name)}</b><em>${s.len}</em></div>`).join('');
  }

  // ───── Удирдлага: хуруу/хулганы зүг рүү эргэнэ ─────
  function aim(clientX, clientY) {
    const r = cv().getBoundingClientRect();
    target = Math.atan2(clientY - (r.top + r.height / 2), clientX - (r.left + r.width / 2));
    send();
  }
  function send(force) {
    if (!ws || ws.readyState !== 1 || target === null) return;
    const now = performance.now();
    if (!force && now - sendT < 90) { clearTimeout(send.t); send.t = setTimeout(() => send(true), 95); return; }
    const v = Math.round(target * 100);
    if (v === lastSent) return;
    lastSent = v; sendT = now;
    ws.send(JSON.stringify({ t: 'a', a: v }));
  }
  let ptr = false;
  function bindInput() {
    // Доод талын залуур (жойстик)
    const joy = $('#ar-joy'), knob = $('#ar-knob');
    let jp = false;
    const jmove = (e) => {
      const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const dx = e.clientX - cx, dy = e.clientY - cy, d = Math.hypot(dx, dy), max = r.width / 2 - 18;
      if (d > 6) { target = Math.atan2(dy, dx); send(); }
      const k = d > max ? max / d : 1;
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    };
    joy.addEventListener('pointerdown', (e) => { jp = true; joy.setPointerCapture(e.pointerId); joy.classList.add('on'); jmove(e); e.preventDefault(); });
    joy.addEventListener('pointermove', (e) => { if (jp) jmove(e); });
    const jend = () => { jp = false; joy.classList.remove('on'); knob.style.transform = ''; };
    joy.addEventListener('pointerup', jend); joy.addEventListener('pointercancel', jend);
    for (const k of ['sh', 'bo']) $('#ar-' + k).addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); ability(k); });
    const c = cv();
    c.addEventListener('pointerdown', (e) => { ptr = true; c.setPointerCapture(e.pointerId); aim(e.clientX, e.clientY); });
    c.addEventListener('pointermove', (e) => { if (ptr || e.pointerType === 'mouse') aim(e.clientX, e.clientY); });
    c.addEventListener('pointerup', () => { ptr = false; });
    c.addEventListener('pointercancel', () => { ptr = false; });
    document.addEventListener('keydown', (e) => {
      if (!running) return;
      const mine = snakes.get(me); if (!mine) return;
      const k = e.key;
      const base = target === null ? mine.a : target;
      if (k === 'ArrowLeft' || k === 'a') { target = base - 0.35; send(); }
      else if (k === 'ArrowRight' || k === 'd') { target = base + 0.35; send(); }
      else if (k === ' ' || k === 's') { e.preventDefault(); ability('sh'); }
      else if (k === 'Shift' || k === 'w') ability('bo');
    });
  }

  // ───── Зурах ─────
  function resize() {
    const c = cv(); if (!c) return;
    DPR = Math.min(window.devicePixelRatio || 1, document.documentElement.classList.contains('lite') ? 1.5 : 2);
    W = c.clientWidth; H = c.clientHeight;
    c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
    ctx = c.getContext('2d');
  }
  window.addEventListener('resize', () => { if (running) resize(); });

  function bodyOf(s) {
    // Толгойноос эхлэн зам дагуу тэнцүү зайтай бөөрөнхийнүүд
    const r = radiusOf(s.len), sp = spacingOf(r), out = [[s.x, s.y]], path = s.path;
    let need = sp, px = s.x, py = s.y;
    for (let i = path.length - 2; i >= 0 && out.length < s.len; i -= 2) {
      const qx = path[i], qy = path[i + 1];
      let seg = Math.hypot(qx - px, qy - py);
      while (seg >= need && out.length < s.len) { const t = need / seg; px += (qx - px) * t; py += (qy - py) * t; out.push([px, py]); seg -= need; need = sp; }
      need -= seg; px = qx; py = qy;
    }
    return out;
  }

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastFrame) / 1000); lastFrame = now;
    // Урьдчилан тооцоолол: могой бүрийг кадр бүрт өөрөө хөдөлгөөд, серверийн байрлал руу зөөлөн засна
    for (const s of snakes.values()) {
      const frozen = s.f & 65;   // тулаан эсвэл хайрцагны асуулт
      if (frozen) {
        s.x += (s.tx - s.x) * Math.min(1, dt * 8); s.y += (s.ty - s.y) * Math.min(1, dt * 8); s.hist = null; s.ox = s.oy = 0;
      } else {
        const sp = s.f & 8 ? BOOST_SPEED : SPEED;
        // Эргэлт: өөрийн могой хурууны зүг рүү шууд, бусад нь серверийн өнцөг рүү
        const mineS = s.id === me;
        const want = mineS && target !== null ? target : s.ta;
        let d = want - s.a; d = Math.atan2(Math.sin(d), Math.cos(d));
        const mx = TURN * dt * (s.id === me ? 1 : 1.6);
        s.a += Math.max(-mx, Math.min(mx, d));
        s.x += Math.cos(s.a) * sp * dt; s.y += Math.sin(s.a) * sp * dt;
        if (mineS) {
          const ox = s.ox || 0, oy = s.oy || 0, err = Math.hypot(ox, oy);
          const c = err > 160 ? 1 : Math.min(1, dt * (err > 50 ? 5 : 2.5)), dx = ox * c, dy = oy * c;
          s.x += dx; s.y += dy; s.ox = ox - dx; s.oy = oy - dy;
          if (!s.hist) s.hist = [];
          for (const h of s.hist) { h[1] += dx; h[2] += dy; }
          s.hist.push([now, s.x, s.y]);
          while (s.hist.length && now - s.hist[0][0] > 700) s.hist.shift();
        } else {
          // Бусад могой: серверийн байрлалыг одоо хүртэл урагшлуулж тооцоод зөрүүг засна
          const age = Math.min(0.25, (now - s.tt) / 1000);
          const ex = s.tx + Math.cos(s.ta) * sp * age - s.x, ey = s.ty + Math.sin(s.ta) * sp * age - s.y, err = Math.hypot(ex, ey);
          if (err > 140) { s.x += ex; s.y += ey; }
          else { const c = Math.min(1, dt * (err > 40 ? 6 : 3)); s.x += ex * c; s.y += ey * c; }
        }
        const dist = Math.hypot(s.x, s.y), rr = radiusOf(s.len);
        if (dist > R - rr) { s.x *= (R - rr) / dist; s.y *= (R - rr) / dist; }
      }
      const n = s.path.length;
      if (!n || Math.hypot(s.x - s.path[n - 2], s.y - s.path[n - 1]) > 3) s.path.push(s.x, s.y);
      const r = radiusOf(s.len), keep = (s.len + 3) * spacingOf(r);
      let acc = 0;
      for (let i = s.path.length - 4; i >= 0; i -= 2) {
        acc += Math.hypot(s.path[i + 2] - s.path[i], s.path[i + 3] - s.path[i + 1]);
        if (acc > keep) { s.path.splice(0, i); break; }
      }
    }
    const mine = snakes.get(me);
    if (mine) {
      cam.x += (mine.x - cam.x) * Math.min(1, dt * 6); cam.y += (mine.y - cam.y) * Math.min(1, dt * 6);
      const want = Math.max(0.75, Math.min(1.5, Math.min(W, H) / 400)) * (1 - Math.min(0.3, (mine.len - BASE_LEN) / 500));
      cam.z += (want - cam.z) * Math.min(1, dt * 2);
    }
    for (const a of arrows.values()) if (now >= a.go) { a.x += a.vx * dt; a.y += a.vy * dt; }
    fx = fx.filter((e) => now - e.t < 700);
    draw(now);
    drawMini();
    abilityHud(); powerHud();
  }

  function draw(now) {
    const g = ctx; if (!g) return;
    const z = cam.z;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.fillStyle = '#0a0722'; g.fillRect(0, 0, W, H);
    g.setTransform(DPR * z, 0, 0, DPR * z, DPR * (W / 2 - cam.x * z), DPR * (H / 2 - cam.y * z));
    const vx0 = cam.x - W / 2 / z, vy0 = cam.y - H / 2 / z, vx1 = cam.x + W / 2 / z, vy1 = cam.y + H / 2 / z;
    // Талбар
    g.fillStyle = '#120c35'; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill();
    // Зургаан өнцөгт тор
    g.save(); g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.clip();
    g.strokeStyle = 'rgba(124,92,255,.10)'; g.lineWidth = 1.5; g.beginPath();
    const st = 70;
    for (let x = Math.floor(vx0 / st) * st; x <= vx1; x += st) { g.moveTo(x, vy0); g.lineTo(x, vy1); }
    for (let y = Math.floor(vy0 / st) * st; y <= vy1; y += st) { g.moveTo(vx0, y); g.lineTo(vx1, y); }
    g.stroke(); g.restore();
    // Хил
    const pulse = 0.55 + 0.25 * Math.sin(now / 500);
    g.strokeStyle = `rgba(244,63,94,${pulse})`; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(244,63,94,.18)'; g.lineWidth = 30; g.beginPath(); g.arc(0, 0, R + 18, 0, Math.PI * 2); g.stroke();
    // Дусал
    const tt = now / 300;
    for (const [id, d] of dots) {
      if (d.x < vx0 - 20 || d.x > vx1 + 20 || d.y < vy0 - 20 || d.y > vy1 + 20) continue;
      const grow = d.born ? Math.min(1, (now - d.born) / 300) : 1;
      const sz = (6 + d.v * 4) * (0.85 + 0.15 * Math.sin(tt + id)) * grow;
      g.drawImage(dotSprites[d.c % dotSprites.length], d.x - sz, d.y - sz, sz * 2, sz * 2);
    }
    // ❓ Хайрцаг
    for (const b of boxes.values()) {
      if (b.x < vx0 - 40 || b.x > vx1 + 40 || b.y < vy0 - 40 || b.y > vy1 + 40) continue;
      const gr = b.born ? Math.min(1, (now - b.born) / 400) : 1, sz = 20 * gr, bob = Math.sin(now / 300 + b.x) * 4;
      g.drawImage(glowSprite, b.x - sz * 2.6, b.y - sz * 2.6 + bob, sz * 5.2, sz * 5.2);
      g.save(); g.translate(b.x, b.y + bob); g.rotate(Math.sin(now / 600 + b.y) * 0.25);
      const lg = g.createLinearGradient(-sz, -sz, sz, sz); lg.addColorStop(0, '#fde047'); lg.addColorStop(1, '#f97316');
      g.fillStyle = lg; g.beginPath(); g.roundRect(-sz, -sz, sz * 2, sz * 2, sz * 0.35); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2.5; g.stroke();
      g.fillStyle = '#fff'; g.font = `900 ${sz * 1.4}px Nunito, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('?', 0, sz * 0.08); g.textBaseline = 'alphabetic'; g.restore();
    }
    // Могойнууд: эхлээд сүүдэр, дараа нь бие (сүүлээс толгой руу)
    const list = [...snakes.values()].sort((a, b) => (a.id === me) - (b.id === me));
    const bodies = list.map((s) => [s, bodyOf(s)]);
    for (const [s, body] of bodies) {
      const r = radiusOf(s.len);
      for (let i = body.length - 1; i >= 0; i--) {
        const [x, y] = body[i]; if (x < vx0 - 40 || x > vx1 + 40 || y < vy0 - 40 || y > vy1 + 40) continue;
        g.drawImage(shadowSprite, x - r * 0.9 + r * 0.35, y - r * 0.9 + r * 0.55, r * 1.9, r * 1.9);
      }
    }
    for (const [s, body] of bodies) {
      const r = radiusOf(s.len), [c1, c2, c3] = s.col;
      const spA = sphere(c1, c2, c3), spB = sphere(c3 === c1 ? c1 : c2, '#ffffff', c1);
      if (s.f & 1) portal(g, s.x, s.y, r, now);
      if (s.f & 64) { g.strokeStyle = 'rgba(253,224,71,.85)'; g.lineWidth = 3; g.setLineDash([6, 6]); g.lineDashOffset = now / 30; g.beginPath(); g.arc(s.x, s.y, r * 2.4, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); }
      if (s.f & 32) { const mr = 130 * (0.6 + 0.4 * ((now / 900) % 1)); g.strokeStyle = `rgba(56,189,248,${0.5 * (1 - (mr / 130 - 0.6) / 0.4)})`; g.lineWidth = 3; g.beginPath(); g.arc(s.x, s.y, mr, 0, Math.PI * 2); g.stroke(); }
      if (s.f & 16) { g.drawImage(glowRed, s.x - r * 3.5, s.y - r * 3.5, r * 7, r * 7); }
      if (s.f & 8) {   // хурдны мөр
        for (let i = 2; i < body.length; i += 2) { const [x, y] = body[i]; g.globalAlpha = 0.25 * (1 - i / body.length); g.drawImage(glowSprite, x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2); }
        g.globalAlpha = 1;
      }
      if (s.f & 4) {   // 🛡️ бамбай бүх биеийг бүрхэнэ (толгойноос сүүл хүртэл)
        const w = r * 3.3 + Math.sin(now / 80) * 2;
        g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(body[0][0], body[0][1]); for (let i = 1; i < body.length; i++) g.lineTo(body[i][0], body[i][1]);
        if (body.length === 1) g.lineTo(body[0][0] + 0.1, body[0][1]);
        g.strokeStyle = 'rgba(165,243,252,.95)'; g.lineWidth = w + 6; g.stroke();
        g.strokeStyle = 'rgba(14,52,84,.92)'; g.lineWidth = w; g.stroke();
        g.strokeStyle = 'rgba(103,232,249,.35)'; g.stroke();
        g.restore();
      }
      const hurt = s.hurt && now - s.hurt < 500;
      g.globalAlpha = s.f & 2 ? 0.45 + 0.35 * (0.5 + 0.5 * Math.sin(now / 90)) : hurt ? 0.5 + 0.5 * Math.sin(now / 40) : 1;
      for (let i = body.length - 1; i >= 1; i--) {
        const [x, y] = body[i]; if (x < vx0 - 30 || x > vx1 + 30 || y < vy0 - 30 || y > vy1 + 30) continue;
        const rr = r * (i > body.length - 4 ? 0.75 + 0.08 * (body.length - i) : 1);
        g.drawImage(i % 4 === 2 ? spB : spA, x - rr, y - rr, rr * 2, rr * 2);
      }
      // Толгой: бага зэрэг сунасан, урагшаа харсан нүдтэй
      const hr = r * 1.2, hx = s.x, hy = s.y, a = s.a;
      g.save(); g.translate(hx, hy); g.rotate(a);
      g.drawImage(spA, -hr * 1.08, -hr, hr * 2.16, hr * 2);
      // нүд нь чиглэх зүг рүүгээ харна (өөрийн могой — хурууны зүг)
      let look = 0;
      if (s.id === me && target !== null) { look = target - a; look = Math.atan2(Math.sin(look), Math.cos(look)); look = Math.max(-0.9, Math.min(0.9, look)); }
      for (const side of [-1, 1]) {
        const ex = hr * 0.38, ey = side * hr * 0.46;
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex, ey, hr * 0.3, hr * 0.34, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#0b0820'; g.beginPath(); g.arc(ex + Math.cos(look) * hr * 0.13, ey + Math.sin(look) * hr * 0.13, hr * 0.16, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(ex + Math.cos(look) * hr * 0.13 - hr * 0.05, ey + Math.sin(look) * hr * 0.13 - hr * 0.06, hr * 0.05, 0, Math.PI * 2); g.fill();
      }
      g.restore();

      // Нэр (жижиг, бүдэг)
      g.font = `800 ${Math.max(11, 12 / Math.max(0.7, z))}px Nunito, sans-serif`; g.textAlign = 'center';
      g.fillStyle = s.id === me ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.5)';
      g.fillText(s.name, hx, hy - hr - 8);
      g.globalAlpha = 1;
      if (s.f & 1) { g.font = '900 13px Nunito, sans-serif'; g.fillStyle = 'rgba(233,213,255,.9)'; g.fillText('⚔️ ХАЛЗ ТУЛААН', hx, hy - hr - 24); }
      else if (s.f & 64) { g.font = '900 13px Nunito, sans-serif'; g.fillStyle = 'rgba(253,224,71,.95)'; g.fillText('❓ АСУУЛТ', hx, hy - hr - 24); }
    }
    drawArrows(g, now);
  }

  function drawArrows(g, now) {
    for (const a of arrows.values()) {
      const sp = Math.hypot(a.vx, a.vy) || 1, ux = a.vx / sp, uy = a.vy / sp;
      if (now < a.go) {   // ⚠️ анхааруулга: улаан тасархай зам
        const k = 1 - (a.go - now) / Math.max(1, a.go - a.born);
        g.strokeStyle = `rgba(244,63,94,${0.25 + 0.5 * k})`; g.lineWidth = 4; g.setLineDash([14, 12]); g.lineDashOffset = -now / 20;
        g.beginPath(); g.moveTo(a.x0, a.y0); g.lineTo(a.x0 + ux * 1100, a.y0 + uy * 1100); g.stroke(); g.setLineDash([]);
        g.fillStyle = `rgba(244,63,94,${0.6 + 0.4 * Math.sin(now / 60)})`; g.font = '900 26px Nunito, sans-serif'; g.textAlign = 'center';
        g.fillText('🏹', a.x0, a.y0 + 9);
        continue;
      }
      // Сум
      g.save(); g.translate(a.x, a.y); g.rotate(Math.atan2(uy, ux));
      const tr = g.createLinearGradient(-90, 0, 0, 0); tr.addColorStop(0, 'rgba(251,191,36,0)'); tr.addColorStop(1, 'rgba(251,191,36,.6)');
      g.fillStyle = tr; g.fillRect(-90, -3, 90, 6);
      g.strokeStyle = '#fde68a'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(-30, 0); g.lineTo(10, 0); g.stroke();
      g.fillStyle = '#f43f5e'; g.beginPath(); g.moveTo(20, 0); g.lineTo(6, -7); g.lineTo(6, 7); g.closePath(); g.fill();
      g.fillStyle = '#e9d5ff'; g.beginPath(); g.moveTo(-30, 0); g.lineTo(-38, -7); g.lineTo(-24, 0); g.lineTo(-38, 7); g.closePath(); g.fill();
      g.restore();
    }
    for (const e of fx) {
      const k = (now - e.t) / 700, rr = 20 + k * 70;
      g.globalAlpha = 1 - k;
      g.strokeStyle = e.k === 'blk' ? '#a5f3fc' : '#f43f5e'; g.lineWidth = 5 * (1 - k) + 1;
      g.beginPath(); g.arc(e.x, e.y, rr, 0, Math.PI * 2); g.stroke();
      if (e.k === 'hit' && e.n) { g.fillStyle = '#fecdd3'; g.font = '900 22px Nunito, sans-serif'; g.textAlign = 'center'; g.fillText('−' + e.n, e.x, e.y - 20 - k * 40); }
      g.globalAlpha = 1;
    }
  }
  const glowOf = (c0, c1) => {
    const s = 64, c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d'), gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.fillRect(0, 0, s, s); return c;
  };
  const glowSprite = glowOf('rgba(253,230,138,.55)', 'rgba(253,230,138,0)');
  const glowRed = glowOf('rgba(244,63,94,.45)', 'rgba(244,63,94,0)');

  // Тулалдаж буй могойн эргэн тойронд портал шиг гэрэл
  const portalSprite = (() => {
    const s = 128, c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d'), gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.25, 'rgba(192,132,252,.45)'); gr.addColorStop(0.6, 'rgba(56,189,248,.22)'); gr.addColorStop(1, 'rgba(56,189,248,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s); return c;
  })();
  function portal(g, x, y, r, now) {
    const R1 = r * 5 * (1 + 0.06 * Math.sin(now / 200));
    g.drawImage(portalSprite, x - R1, y - R1, R1 * 2, R1 * 2);
    g.lineWidth = 3; g.setLineDash([r * 0.9, r * 0.6]);
    for (let k = 0; k < 2; k++) {
      g.strokeStyle = k ? 'rgba(56,189,248,.85)' : 'rgba(216,180,254,.9)';
      g.lineDashOffset = (k ? 1 : -1) * now / 25;
      g.beginPath(); g.arc(x, y, r * (2.6 + k * 0.9), 0, Math.PI * 2); g.stroke();
    }
    g.setLineDash([]);
  }

  function drawMini() {
    const c = $('#ar-mini'); if (!c) return;
    const s = 90, g = c.getContext('2d');
    if (c.width !== s * 2) { c.width = c.height = s * 2; }
    g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, s, s);
    g.fillStyle = 'rgba(18,12,53,.7)'; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 2, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(244,63,94,.6)'; g.lineWidth = 1.5; g.stroke();
    const k = (s / 2 - 4) / R;
    for (const b of boxes.values()) { g.fillStyle = '#fde047'; g.fillRect(s / 2 + b.x * k - 2.5, s / 2 + b.y * k - 2.5, 5, 5); }
    for (const sn of snakes.values()) {
      if (sn.f & 1) { g.fillStyle = `rgba(192,132,252,${0.35 + 0.25 * Math.sin(performance.now() / 200)})`; g.beginPath(); g.arc(s / 2 + sn.x * k, s / 2 + sn.y * k, 6, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = sn.id === me ? '#fff' : sn.col[0];
      g.beginPath(); g.arc(s / 2 + sn.x * k, s / 2 + sn.y * k, sn.id === me ? 3.2 : 2.2, 0, Math.PI * 2); g.fill();
    }
  }

  // ───── Халз тулаан (мөргөлдөөнөөр) ─────
  let dTimer = 0;
  function hideDuel() { duel = null; cancelAnimationFrame(dTimer); const el = $('#ar-duel'); if (el) { el.hidden = true; el.className = 'ar-duel'; } }
  function duelHead() {
    if (duel.box) return `<div class="ad-vs box"><i>❓</i><b>Нууцлаг хайрцаг</b><em id="ad-s-me">${duel.s[0]}/${duel.n}</em></div>`;
    const o = duel.opp, mine = snakes.get(me);
    return `<div class="ad-vs"><span class="ad-p me"><b>${esc(mine ? mine.name : 'Та')}</b><em id="ad-s-me">${duel.s[0]}</em></span><i>⚔️</i><span class="ad-p op"><em id="ad-s-op">${duel.s[1]}</em><b>${esc(o.n)}</b></span></div>`;
  }
  function countdown(ms, sel) {
    const end = performance.now() + ms; cancelAnimationFrame(dTimer);
    const loop = () => {
      const left = Math.max(0, end - performance.now()), bar = $(sel + ' i'), num = $(sel + ' b');
      if (!bar) return;
      bar.style.transform = `scaleX(${left / ms})`; num.textContent = Math.ceil(left / 1000);
      if (left > 0) dTimer = requestAnimationFrame(loop);
    };
    loop();
  }
  function onDuel(m) {
    const el = $('#ar-duel');
    if (m.t === 'duel') {
      duel = { id: m.id, opp: m.opp, n: m.n, s: [0, 0], chooser: m.chooser === me };
      el.hidden = false; el.className = 'ar-duel in';
      Sound.levelUp(); vibrate([60, 40, 120]);
      const cats = [''].concat(m.cats || []);
      el.innerHTML = `<div class="ad-card">${duelHead()}
        <p class="ad-title">${duel.chooser ? `Та <b>${esc(m.opp.n)}</b>-г мөргөлөө! Сэдвээ сонго` : `<b>${esc(m.opp.n)}</b> таныг мөргөлөө! Сэдэв сонгож байна…`}</p>
        <div class="ad-timer" id="ad-t"><i></i><b>10</b></div>
        ${duel.chooser ? `<div class="ad-cats">${cats.map((c) => { const [ic, col] = c ? catStyle(c) : ['🎲', '#7c5cff']; return `<button type="button" data-dc="${esc(c)}" style="--c:${col}"><i>${ic}</i>${esc(c || 'Холимог')}</button>`; }).join('')}</div>`
          : '<div class="ad-wait"><span></span><span></span><span></span></div>'}
        <p class="ad-note">${NQ_TXT} Ялагч нь нөгөөгийнхөө үндсэн 5-аас бусад бүх бөөрөнхийг авна.</p></div>`;
      countdown(m.ms, '#ad-t');
    } else if (!duel) return;
    else if (m.t === 'dcat') {
      const [ic] = catStyle(m.cat);
      const box = el.querySelector('.ad-card');
      box.innerHTML = `${duelHead()}<p class="ad-title">${m.cat === 'Холимог' ? '🎲' : ic} Сэдэв: <b>${esc(m.cat)}</b></p><div class="ad-wait"><span></span><span></span><span></span></div>`;
    } else if (m.t === 'dq') {
      duel.i = m.i; duel.answered = false;
      const [ic] = catStyle(m.cat);
      el.querySelector('.ad-card').innerHTML = `${duelHead()}
        <div class="ad-qtop"><span>${ic} ${esc(m.cat)}</span><span>${m.i + 1}/${m.n}</span></div>
        <div class="ad-timer" id="ad-t"><i></i><b>12</b></div>
        <canvas class="ad-q" id="ad-q"></canvas>
        <div class="ad-opts">${m.o.map((_, i) => `<button type="button" class="ad-o" data-do="${i}"><span>${'ABCD'[i]}</span><canvas></canvas></button>`).join('')}</div>
        <p class="ad-st" id="ad-st"></p>`;
      requestAnimationFrame(() => {
        drawText($('#ad-q'), m.q, { size: 22, min: 13, noise: true });
        $$('#ar-duel .ad-o canvas').forEach((c, i) => drawText(c, m.o[i], { size: 16, min: 11, weight: 800, align: 'left' }));
      });
      countdown(m.ms, '#ad-t');
      Sound.tick(false);
    } else if (m.t === 'dopp') { const st = $('#ad-st'); if (st && !duel.answered) st.textContent = '✓ Өрсөлдөгч хариулчихлаа — яараарай!'; }
    else if (m.t === 'dr') {
      cancelAnimationFrame(dTimer);
      duel.s = m.s;
      $$('#ar-duel .ad-o').forEach((b, i) => { b.disabled = true; b.classList.add(i === m.ok ? 'ok' : i === m.c ? 'bad' : 'dim'); });
      const st = $('#ad-st');
      if (st) st.textContent = (m.me ? '✅ Зөв' : m.c < 0 ? '⏱ Хугацаа дууслаа' : '❌ Буруу') + (duel.box ? (m.me ? '' : ' — хайрцаг хоосон боллоо') : ' · Өрсөлдөгч: ' + (m.opp ? '✅' : '❌'));
      const a = $('#ad-s-me'), b = $('#ad-s-op'); if (a) { a.textContent = duel.box ? m.s[0] + '/' + duel.n : m.s[0]; if (b) b.textContent = m.s[1]; }
      if (m.me) Sound.correct(); else Sound.wrong();
    } else if (m.t === 'dend') {
      cancelAnimationFrame(dTimer);
      const win = m.res === 'win', draw = m.res === 'draw';
      const why = m.why === 'left' ? 'Өрсөлдөгч талбараас гарлаа.' : m.why === 'error' ? 'Асуулт ачаалж чадсангүй — тулаан тооцогдсонгүй.' : `Оноо ${m.s[0]} : ${m.s[1]}`;
      el.querySelector('.ad-card').innerHTML = `<div class="ad-end ${win ? 'win' : draw ? 'draw' : 'lose'}"><i>${win ? '🏆' : draw ? '🤝' : '💔'}</i>
        <b>${win ? 'Та яллаа!' : draw ? 'Тэнцлээ' : 'Ялагдлаа'}</b>
        <p>${win ? (m.gain ? `+${m.gain} бөөрөнхий авлаа! 🐍` : 'Өрсөлдөгч тань илүү бөөрөнхийгүй байжээ') : draw ? 'Хэн ч бөөрөнхий алдсангүй' : (m.gain ? `${m.gain} бөөрөнхий алдлаа` : 'Танд алдах бөөрөнхий байсангүй')}</p>
        <small>${esc(why)}</small></div>`;
      if (win) { Sound.fanfare(); vibrate([30, 40, 30, 40, 80]); } else if (!draw) Sound.gameOver();
      const id = duel.id;
      setTimeout(() => { if (duel && duel.id === id) hideDuel(); }, 2800);
      hud();
    }
  }
  // ❓ Хайрцагны асуулт (ганцаараа, 1 асуулт)
  function onBox(m) {
    const el = $('#ar-duel');
    if (m.t === 'bq') {
      duel = { box: true, n: m.n, s: [0, 0] };
      el.hidden = false; el.className = 'ar-duel in box';
      Sound.levelUp(); vibrate([40, 30, 40]);
      el.innerHTML = `<div class="ad-card">${duelHead()}<p class="ad-title">Асуултад <b>зөв</b> хариулбал бэлэг эсвэл супер хүч авна!</p>
        <div class="ad-gifts"><span>🎁 +3</span><span>👄 Залгих</span><span>🚀 Хурд</span><span>🧲 Соронз</span></div><div class="ad-wait"><span></span><span></span><span></span></div></div>`;
      return;
    }
    if (!duel || !duel.box) return;
    cancelAnimationFrame(dTimer);
    const r = m.reward && POWER_TXT[m.reward];
    el.querySelector('.ad-card').innerHTML = `<div class="ad-end ${m.ok ? 'win' : 'lose'}"><i>${m.ok ? r[0] : '📭'}</i>
      <b>${m.ok ? (m.reward === 'gift' ? 'Бэлэг: +3 бөөрөнхий!' : 'Супер хүч: ' + r[1] + '!') : m.why === 'error' ? 'Асуулт ачаалж чадсангүй' : 'Хайрцаг хоосон…'}</b>
      <p>${m.ok ? ({ gift: 'Могой тань уртаслаа 🐍', swallow: '12 секундэд мөргөсөн хүнээ асуултгүйгээр залгина!', speed: '12 секунд маш хурдан явна!', magnet: '12 секунд ойрх дуслуудыг өөртөө татна!' })[m.reward] : 'Зөв хариулж байж хайрцаг нээгдэнэ'}</p></div>`;
    if (m.ok) { Sound.fanfare(); vibrate([30, 40, 30, 40, 80]); if (m.reward !== 'gift') power = { k: m.reward, end: performance.now() + m.ms }; }
    else Sound.gameOver();
    setTimeout(() => { if (duel && duel.box) hideDuel(); }, 2200);
  }
  const NQ_TXT = '5 асуултад хамт хариулна.';
  $('#ar-duel').addEventListener('click', (e) => {
    if (!duel || !ws) return;
    const c = e.target.closest('[data-dc]');
    if (c && duel.chooser) { ws.send(JSON.stringify({ t: 'cat', c: c.dataset.dc })); $$('#ar-duel [data-dc]').forEach((b) => (b.disabled = true)); c.classList.add('sel'); Sound.click(); return; }
    const o = e.target.closest('[data-do]');
    if (o && !duel.answered && !o.disabled) {
      duel.answered = true;
      ws.send(JSON.stringify({ t: 'ans', i: duel.i, c: Number(o.dataset.do) }));
      $$('#ar-duel .ad-o').forEach((b) => (b.disabled = true)); o.classList.add('pick'); Sound.click();
      const st = $('#ad-st'); if (st && !duel.box) st.textContent = '⏳ Өрсөлдөгчийг хүлээж байна…';
    }
  });

  // ───── Гарах ─────
  function exit() { if (duel && !duel.box && !confirm('Тулааны дундуур гарвал ялагдана. Гарах уу?')) return; close(); running = false; hideDuel(); show('home'); }
  $('#ar-exit').addEventListener('click', exit);
  document.addEventListener('click', (e) => {
    if (e.target.id === 'ar-retry') { const n = store.get('soril-name'), c = store.get('soril-class'); setStatus('🔌 Холбогдож байна…'); connect(n, c); }
  });
  // Өөр апп руу шилжвэл талбараас гарна (бусдад хөдөлгөөнгүй могой үлдэхгүй)
  let hideT = 0;
  document.addEventListener('visibilitychange', () => {
    if (!$('#arena').classList.contains('active')) return;
    if (document.hidden) hideT = setTimeout(() => { if (ws) { close(true); setStatus('⏸ Та талбараас гарсан.', false, true); } }, 4000);
    else clearTimeout(hideT);
  });
  bindInput();

  // Талбарт хэдэн хүн байгааг цэсэнд харуулна
  async function info() {
    if (!BASE) return null;
    try { const r = await fetch(BASE + '/info'); return await r.json(); } catch { return null; }
  }
  async function top() {
    if (!BASE) return [];
    const r = await fetch(BASE + '/top'); if (!r.ok) throw new Error('Рекорд ачаалж чадсангүй'); return r.json();
  }

  window.SorilArena = { open, info, top, exit, get on() { return !!ws; } };
})();
