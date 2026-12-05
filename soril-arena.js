// 🐍 ОНЛАЙН ТАЛБАР — могой, дусал, нэрс, рекорд, мөргөлдөөнөөр халз тулаан. Бүх тооцоог сервер хийнэ, энд зөвхөн зурна.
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

  let ws = null, me = null, R = 1500, running = false, raf = 0, lastFrame = 0;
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
    snakes = new Map(); dots = new Map(); me = null; hideDuel();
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
    const s = { id: o.id, name: o.n, cls: o.c, col: PAL[o.col % PAL.length], len: o.len, f: o.f || 0, x: 0, y: 0, a: 0, tx: 0, ty: 0, ta: 0, path: [] };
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
        s.tx = x; s.ty = y; s.ta = a / 100; s.f = f || 0;
        if (s.len !== len) { if (id === me && len > s.len) grew(len); s.len = len; }
      }
      if (m.da) for (const [id, x, y, v, c] of m.da) dots.set(id, { x, y, v, c, born: performance.now() });
      if (m.de) for (const id of m.de) { const d = dots.get(id); if (d) { dots.delete(id); } }
      hud();
    } else if (m.t === 'init') {
      R = m.R; me = m.me; best = m.best || 0; own = m.own !== false;
      for (const [id, x, y, v, c] of m.dots) dots.set(id, { x, y, v, c, born: 0 });
      for (const o of m.ps) mkSnake(o);
      const s = snakes.get(me); if (s) { cam.x = s.x; cam.y = s.y; }
      setStatus('');
      running = true; lastFrame = performance.now();
      cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
      if (!own) toast('Энэ нэрийн рекорд өөр төхөөрөмжид бүртгэлтэй тул рекорд хадгалагдахгүй.', true);
      Sound.start();
      hud();
    } else if (m.t === 'j') { mkSnake(m.p); hud(); }
    else if (m.t === 'l') { snakes.delete(m.id); hud(); }
    else if (m.t === 'err') { setStatus('⚠️ ' + m.m, true, true); }
    else if (m.t && m.t[0] === 'd') onDuel(m);
  }

  function grew(len) {
    if (len > best) {
      const wasRecord = best > 0 && len === best + 1;
      best = len;
      if (wasRecord) { toast('🏆 Шинэ рекорд: ' + len); Sound.levelUp(); vibrate([20, 30, 20]); }
    }
    Sound.click();
    const el = $('#ar-len'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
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
    if (!force && now - sendT < 140) { clearTimeout(send.t); send.t = setTimeout(() => send(true), 150); return; }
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
    const k = Math.min(1, dt * 10);
    // Серверийн байрлал руу зөөлөн ойртуулна (10/сек ирдэг өгөгдлийг 60/сек болгоно)
    for (const s of snakes.values()) {
      s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k;
      let d = s.ta - s.a; d = Math.atan2(Math.sin(d), Math.cos(d)); s.a += d * k;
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
    draw(now);
    drawMini();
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
      if (s.f === 1) portal(g, s.x, s.y, r, now);
      g.globalAlpha = s.f === 2 ? 0.45 + 0.35 * (0.5 + 0.5 * Math.sin(now / 90)) : 1;
      for (let i = body.length - 1; i >= 1; i--) {
        const [x, y] = body[i]; if (x < vx0 - 30 || x > vx1 + 30 || y < vy0 - 30 || y > vy1 + 30) continue;
        const rr = r * (i > body.length - 4 ? 0.75 + 0.08 * (body.length - i) : 1);
        g.drawImage(i % 4 === 2 ? spB : spA, x - rr, y - rr, rr * 2, rr * 2);
      }
      // Толгой
      const hr = r * 1.18, hx = s.x, hy = s.y, a = s.a;
      g.drawImage(spA, hx - hr, hy - hr, hr * 2, hr * 2);
      for (const side of [-1, 1]) {
        const ex = hx + Math.cos(a) * hr * 0.42 + Math.cos(a + Math.PI / 2) * side * hr * 0.42;
        const ey = hy + Math.sin(a) * hr * 0.42 + Math.sin(a + Math.PI / 2) * side * hr * 0.42;
        g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, hr * 0.3, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#0b0820'; g.beginPath(); g.arc(ex + Math.cos(a) * hr * 0.1, ey + Math.sin(a) * hr * 0.1, hr * 0.15, 0, Math.PI * 2); g.fill();
      }
      // Нэр (жижиг, бүдэг)
      g.font = `800 ${Math.max(11, 12 / Math.max(0.7, z))}px Nunito, sans-serif`; g.textAlign = 'center';
      g.fillStyle = s.id === me ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.5)';
      g.fillText(s.name, hx, hy - hr - 8);
      g.globalAlpha = 1;
      if (s.f === 1) { g.font = '900 13px Nunito, sans-serif'; g.fillStyle = 'rgba(233,213,255,.9)'; g.fillText('⚔️ ХАЛЗ ТУЛААН', hx, hy - hr - 24); }
    }
  }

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
    for (const sn of snakes.values()) {
      if (sn.f === 1) { g.fillStyle = `rgba(192,132,252,${0.35 + 0.25 * Math.sin(performance.now() / 200)})`; g.beginPath(); g.arc(s / 2 + sn.x * k, s / 2 + sn.y * k, 6, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = sn.id === me ? '#fff' : sn.col[0];
      g.beginPath(); g.arc(s / 2 + sn.x * k, s / 2 + sn.y * k, sn.id === me ? 3.2 : 2.2, 0, Math.PI * 2); g.fill();
    }
  }

  // ───── Халз тулаан (мөргөлдөөнөөр) ─────
  let dTimer = 0;
  function hideDuel() { duel = null; cancelAnimationFrame(dTimer); const el = $('#ar-duel'); if (el) { el.hidden = true; el.className = 'ar-duel'; } }
  function duelHead() {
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
      if (st) st.textContent = (m.me ? '✅ Зөв' : m.c < 0 ? '⏱ Хугацаа дууслаа' : '❌ Буруу') + ' · Өрсөлдөгч: ' + (m.opp ? '✅' : '❌');
      const a = $('#ad-s-me'), b = $('#ad-s-op'); if (a) { a.textContent = m.s[0]; b.textContent = m.s[1]; }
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
      const st = $('#ad-st'); if (st) st.textContent = '⏳ Өрсөлдөгчийг хүлээж байна…';
    }
  });

  // ───── Гарах ─────
  function exit() { if (duel && !confirm('Тулааны дундуур гарвал ялагдана. Гарах уу?')) return; close(); running = false; hideDuel(); show('home'); }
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
