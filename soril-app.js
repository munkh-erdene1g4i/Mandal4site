(() => {
  'use strict';
  // ───── Дуу: хөгжим + эффект (Web Audio, файлгүй) ─────
  const Sound = (() => {
    let ctx, master, music, sfx, noiseBuf, timer, step = 0, next = 0, playing = false, tempo = 1;
    let on = true;
    try { on = localStorage.getItem('soril-sound') !== 'off'; } catch {}
    const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
    function init() {
      if (ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = on ? 1 : 0; master.connect(ctx.destination);
      const comp = ctx.createDynamicsCompressor(); comp.connect(master);
      music = ctx.createGain(); music.gain.value = 0.10; music.connect(comp);
      sfx = ctx.createGain(); sfx.gain.value = 0.32; sfx.connect(comp);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    function tone(freq, t, dur, type = 'triangle', vol = 1, dest = sfx, glideTo) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(dest);
      o.start(t); o.stop(t + dur + 0.05);
    }
    function hat(t, vol = 0.25) {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 7000;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      src.connect(f); f.connect(g); g.connect(music);
      src.start(t); src.stop(t + 0.06);
    }
    function kick(t) { tone(150, t, 0.18, 'sine', 1.2, music, 45); }
    // C – Am – F – G, гоё хөгжилтэй арпеджио
    const chords = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]];
    const pattern = [0, 2, 1, 3, 2, 1, 3, 2];
    const melody = [72, null, 76, null, 79, 77, 76, null, 74, null, 72, null, 69, 71, 72, null,
                    77, null, 76, null, 74, 72, 74, null, 76, null, 74, null, 71, null, 67, null];
    function schedule() {
      while (next < ctx.currentTime + 0.2) {
        const dur = 0.15 / tempo;
        const bar = Math.floor(step / 8) % 4, s = step % 8, ch = chords[bar];
        tone(mtof(ch[pattern[s]] + 12), next, dur * 1.6, 'triangle', 0.35, music);
        if (s % 4 === 0) { tone(mtof(ch[0] - 24), next, dur * 3.5, 'sine', 0.9, music); kick(next); }
        if (s % 2 === 1) hat(next, 0.15);
        const m = melody[step % 32];
        if (m && step % 64 >= 32) tone(mtof(m), next, dur * 1.8, 'square', 0.12, music);
        next += dur; step++;
      }
    }
    return {
      unlock() { init(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
      startMusic() { this.unlock(); if (!ctx || playing) return; playing = true; step = 0; tempo = 1; next = ctx.currentTime + 0.08; timer = setInterval(schedule, 50); },
      stopMusic() { playing = false; clearInterval(timer); },
      setLevel(n) { tempo = 1 + Math.min(n, 40) * 0.012; },
      correct() { if (!ctx) return; const t = ctx.currentTime; [72, 76, 79, 84].forEach((m, i) => tone(mtof(m), t + i * 0.06, 0.18, 'square', 0.35)); tone(mtof(96), t + 0.24, 0.3, 'sine', 0.25); },
      wrong() { if (!ctx) return; const t = ctx.currentTime; tone(320, t, 0.45, 'sawtooth', 0.4, sfx, 90); tone(220, t + 0.05, 0.45, 'square', 0.2, sfx, 70); },
      gameOver() { if (!ctx) return; const t = ctx.currentTime + 0.25; [67, 66, 65, 64].forEach((m, i) => tone(mtof(m), t + i * 0.28, i === 3 ? 0.9 : 0.3, 'triangle', 0.45)); },
      fanfare() { if (!ctx) return; const t = ctx.currentTime + 0.2; [60, 64, 67, 72, 67, 72].forEach((m, i) => tone(mtof(m), t + i * 0.12, i === 5 ? 0.8 : 0.16, 'square', 0.3)); },
      tick(urgent) { if (!ctx) return; tone(urgent ? 1200 : 900, ctx.currentTime, 0.06, 'square', urgent ? 0.3 : 0.18); },
      levelUp() { if (!ctx) return; const t = ctx.currentTime; [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => tone(mtof(m), t + i * 0.07, 0.22, 'square', 0.28)); tone(mtof(88), t + 0.5, 0.6, 'triangle', 0.3); },
      click() { if (!ctx) return; tone(660, ctx.currentTime, 0.05, 'triangle', 0.25); },
      start() { if (!ctx) return; const t = ctx.currentTime; tone(220, t, 0.5, 'sawtooth', 0.15, sfx, 880); [72, 79].forEach((m, i) => tone(mtof(m), t + 0.35 + i * 0.1, 0.25, 'square', 0.25)); },
      // Цэсний намуухан аялгуу: удаан аккордууд + хонхны аялгуу
      ambient(want) {
        if (!want) { if (this._amb) { clearInterval(this._amb); this._amb = null; if (this._ambG) this._ambG.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.6); } return; }
        this.unlock(); if (!ctx || this._amb) return;
        if (!this._ambG) {
          this._ambG = ctx.createGain(); this._ambG.gain.value = 0.0001;
          const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
          this._ambG.connect(lp); lp.connect(master);
        }
        this._ambG.gain.setTargetAtTime(0.07, ctx.currentTime, 1.2);
        const prog = [[48, 55, 64, 71], [45, 52, 60, 67], [41, 48, 57, 64], [43, 50, 59, 62]];
        let bar = 0;
        const pad = (m, t, dur, vol) => {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'sine'; o.frequency.value = mtof(m);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 1.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          o.connect(g); g.connect(this._ambG); o.start(t); o.stop(t + dur + 0.1);
        };
        const play = () => {
          const t = ctx.currentTime + 0.05, ch = prog[bar++ % prog.length];
          ch.forEach((m, i) => pad(m + 12, t + i * 0.08, 5.2, i === 0 ? 0.5 : 0.32));
          pad(ch[0], t, 5.4, 0.45);
          // хонхны жижиг аялгуу
          [0, 1.2, 2.6].forEach((dt, i) => { const m = ch[(i + bar) % 4] + 24; const o = ctx.createOscillator(), g = ctx.createGain();
            o.type = 'triangle'; o.frequency.value = mtof(m); g.gain.setValueAtTime(0.0001, t + dt); g.gain.exponentialRampToValueAtTime(0.12, t + dt + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 1.6); o.connect(g); g.connect(this._ambG); o.start(t + dt); o.stop(t + dt + 1.7); });
        };
        play(); this._amb = setInterval(play, 4800);
      },
      rankUp() { if (!ctx) return; const t = ctx.currentTime + 0.15;
        tone(110, t, 1.2, 'sawtooth', 0.25, sfx, 220);
        [[55, 0], [60, 0.22], [64, 0.44], [67, 0.66], [72, 0.9]].forEach(([m, d]) => { tone(mtof(m + 12), t + d, 0.32, 'square', 0.28); tone(mtof(m), t + d, 0.32, 'triangle', 0.3); });
        [72, 76, 79, 84].forEach((m) => tone(mtof(m), t + 1.2, 1.4, 'triangle', 0.22));
        [96, 100, 103, 108].forEach((m, i) => tone(mtof(m), t + 1.3 + i * 0.08, 0.5, 'sine', 0.12)); },
      emoji() { if (!ctx) return; const t = ctx.currentTime; tone(880, t, 0.08, 'sine', 0.25); tone(1320, t + 0.06, 0.12, 'sine', 0.2); },
      toggle() { on = !on; try { localStorage.setItem('soril-sound', on ? 'on' : 'off'); } catch {} this.unlock(); if (master) master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.05); return on; },
      get on() { return on; },
    };
  })();

  for (const k of Object.keys(Sound)) {
    const d = Object.getOwnPropertyDescriptor(Sound, k);
    if (d && typeof d.value === 'function') { const f = d.value; Sound[k] = function (...a) { try { return f.apply(Sound, a); } catch (e) { /* дуу алдаа гаргасан ч тоглоом үргэлжилнэ */ } }; }
  }

  // ───── Хувилбар ─────
  const APP_VERSION = 'v23', APP_DATE = '2026.12.22';
  // 🏁 2-р улирал дууссан: тоглох боломжтой, шинэ оноо ранкд орохгүй (сервер талд ч хаалттай)
  const SEASON_CLOSED = true;
  // Сул утас/компьютер дээр хүнд эффектүүдийг унтраана (гацахгүй)
  try {
    const lowCpu = (navigator.hardwareConcurrency || 8) <= 4, lowMem = (navigator.deviceMemory || 8) <= 3;
    const rm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (lowCpu || lowMem || rm) document.documentElement.classList.add('lite');
  } catch {}

  // ───── Тохиргоо, туслахууд ─────
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);
  const CFG = window.SORIL_CONFIG || {};
  const configured = CFG.SUPABASE_URL && CFG.SUPABASE_KEY && !CFG.SUPABASE_URL.includes('YOUR-');
  const store = {
    get(k, d = '') { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  };
  const vibrate = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch {} };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Number(n || 0).toLocaleString('en-US');

  const CAT_STYLE = {
    'Танин мэдэхүй': ['🧠', '#a855f7'],
    'Математик': ['➗', '#3b82f6'],
    'Монгол хэл, уран зохиол': ['📜', '#f97316'],
    'Түүх': ['🏯', '#eab308'],
    'Газарзүй': ['🌍', '#10b981'],
    'Биологи': ['🧬', '#22c55e'],
    'Физик': ['⚛️', '#06b6d4'],
    'Хими': ['🧪', '#ec4899'],
    'Англи хэл': ['🔤', '#6366f1'],
    'Мэдээлэл зүй': ['💻', '#14b8a6'],
    'Нийгэм судлал': ['🏛️', '#f43f5e'],
    'Монгол уламжлал': ['🏕️', '#f59e0b'],
    'Эрүүл мэнд': ['❤️', '#ef4444'],
    'Ёс зүй': ['🤝', '#8b5cf6'],
  };
  const catStyle = (c) => CAT_STYLE[c] || ['📘', '#7c5cff'];

  // Халз тулааны цол: оноо = ялалт×3 + тэнцээ − ялагдал
  const RANKS = [
    { min: 0,   ic: '🌱', name: 'Шавь',          c1: '#94a3b8', c2: '#64748b' },
    { min: 5,   ic: '🏹', name: 'Харваач',       c1: '#4ade80', c2: '#16a34a' },
    { min: 12,  ic: '🐎', name: 'Морьтон',       c1: '#38bdf8', c2: '#2563eb' },
    { min: 22,  ic: '🛡️', name: 'Баатар',        c1: '#a78bfa', c2: '#7c3aed' },
    { min: 35,  ic: '⚔️', name: 'Аравтын ноён',  c1: '#f472b6', c2: '#db2777' },
    { min: 55,  ic: '🦅', name: 'Зуутын ноён',   c1: '#fb923c', c2: '#ea580c' },
    { min: 80,  ic: '🐺', name: 'Мянгатын ноён', c1: '#f87171', c2: '#b91c1c' },
    { min: 120, ic: '👑', name: 'Түмэний ноён',  c1: '#fde047', c2: '#f59e0b' },
  ];
  function rankOf(pts) {
    pts = Math.max(0, Number(pts) || 0);
    let i = 0; while (i < RANKS.length - 1 && pts >= RANKS[i + 1].min) i++;
    const r = RANKS[i], nx = RANKS[i + 1];
    return { ...r, i, lvl: i + 1, pts, next: nx || null, frac: nx ? (pts - r.min) / (nx.min - r.min) : 1 };
  }
  const rankBadge = (pts, full) => { if (pts == null) return ''; const r = rankOf(pts); return `<span class="rk" style="--r1:${r.c1};--r2:${r.c2}" title="${esc(r.name)} · ${r.pts} оноо">${r.ic}${full ? `<b>${esc(r.name)}</b>` : ''}</span>`; };

  // Цол ахих сүртэй интро
  function rankUp(from, to) {
    const a = rankOf(from), b = rankOf(to);
    const ov = document.createElement('div');
    ov.className = 'rankup'; ov.style.setProperty('--r1', b.c1); ov.style.setProperty('--r2', b.c2);
    ov.innerHTML = `<div class="ru-rays"></div><div class="ru-ring"></div><div class="ru-conf"></div>
      <div class="ru-box"><small class="ru-top">⚔️ ХАЛЗ ТУЛААН</small><p class="ru-h">ЦОЛ АХИЛАА!</p>
      <div class="ru-old">${a.ic} ${esc(a.name)}</div><div class="ru-arrow">▼</div>
      <div class="ru-badge"><span>${b.ic}</span></div><p class="ru-name">${esc(b.name)}</p>
      <p class="ru-sub">${b.lvl}-р цол · ${b.pts} оноо${b.next ? ` · Дараагийнх: ${b.next.ic} ${esc(b.next.name)} (${b.next.min})` : ' · Хамгийн дээд цол!'}</p>
      <button class="btn primary ru-ok" type="button">Гайхалтай! 🎉</button></div>`;
    const cols = [b.c1, b.c2, '#fff', '#fde047', '#22d3ee'], conf = ov.querySelector('.ru-conf');
    for (let i = 0; i < 46; i++) { const c = document.createElement('i'); c.style.left = Math.random() * 100 + '%'; c.style.background = cols[i % cols.length];
      c.style.animationDuration = 2.2 + Math.random() * 1.8 + 's'; c.style.animationDelay = 0.6 + Math.random() * 0.8 + 's'; conf.appendChild(c); }
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('on'));
    Sound.unlock(); Sound.rankUp(); vibrate([40, 60, 40, 60, 120]);
    const close = () => { ov.classList.remove('on'); ov.classList.add('off'); setTimeout(() => ov.remove(), 400); };
    ov.querySelector('.ru-ok').addEventListener('click', close);
    setTimeout(() => { if (ov.isConnected) close(); }, 7000);
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // Давтан дуудахад аюулгүй функцууд (төлөв өөрчлөхгүй) — сүлжээ тасарвал автоматаар дахин оролдоно
  try { if (configured) { const l = document.createElement('link'); l.rel = 'preconnect'; l.href = new URL(CFG.SUPABASE_URL).origin; l.crossOrigin = ''; document.head.appendChild(l); } } catch {}
  const SAFE_RETRY = { game_meta: 2, get_leaderboard: 2, game_result: 3 };
  async function rpcOnce(fn, args) {
    if (!configured) throw new Error('config.js дотор Supabase-ийн URL болон түлхүүрээ оруулна уу.');
    const headers = { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_KEY };
    if (!CFG.SUPABASE_KEY.startsWith('sb_')) headers.Authorization = 'Bearer ' + CFG.SUPABASE_KEY;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000); // хариу 10 секундэд ирэхгүй бол таслана (унжихгүй)
    let res;
    try {
      res = await fetch(CFG.SUPABASE_URL.replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, { method: 'POST', headers, body: JSON.stringify(args), signal: ctrl.signal });
    } catch {
      throw Object.assign(new Error('Интернэт холболтоо шалгана уу.'), { network: true });
    } finally { clearTimeout(timer); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data && data.message) || 'Алдаа гарлаа');
    return data;
  }
  async function rpc(fn, args = {}) {
    const tries = SAFE_RETRY[fn] || 0;
    for (let i = 0; ; i++) {
      try { return await rpcOnce(fn, args); }
      catch (e) { if (!e.network || i >= tries) throw e; await sleep(700 * (i + 1)); }
    }
  }
  function decode(b64, keyB64) {
    const key = Uint8Array.from(atob(keyB64), (c) => c.charCodeAt(0));
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    for (let i = 0; i < bytes.length; i++) bytes[i] ^= key[i % key.length];
    return new TextDecoder().decode(bytes);
  }

  let toastT;
  function toast(msg, bad) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast show' + (bad ? ' bad' : '');
    clearTimeout(toastT);
    toastT = setTimeout(() => (t.className = 'toast'), 2800);
  }

  // ───── Навигаци ─────
  const MENU_SCREENS = ['home', 'leaderboard', 'news', 'rules', 'result', 'duel', 'duel-result'];
  let audioReady = false;
  function show(id) {
    closeSheet();
    $$('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    document.body.classList.toggle('in-game', id === 'game' || id === 'duel-game' || id === 'arena');
    document.body.classList.toggle('in-result', id === 'result' || id === 'duel' || id === 'duel-result');
    if (audioReady) Sound.ambient(MENU_SCREENS.includes(id));
    if (window.Presence) Presence.ping();
    $$('#tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.go === id));
    window.scrollTo(0, 0);
    if (id === 'leaderboard') loadLeaderboard();
    if (id === 'home') { renderBest(); loadLeaderboard(); }
    if (id === 'news') { renderNews(); markNewsSeen(); }
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (!b) return;
    Sound.unlock(); Sound.click();
    if (b.dataset.go === 'play') openSheet();
    else show(b.dataset.go);
  });
  // Анхны товшилтоор дуу асаж, цэсний аялгуу эхэлнэ (браузерын шаардлага)
  document.addEventListener('pointerdown', () => {
    if (audioReady) return;
    audioReady = true; Sound.unlock();
    const cur = document.querySelector('.screen.active');
    if (cur && MENU_SCREENS.includes(cur.id)) Sound.ambient(true);
  }, { capture: true });

  // ───── Тоглох цэс: Ганцаарчилсан / Халз тулаан ─────
  function openSheet() {
    const sh = $('#play-sheet'); sh.hidden = false; requestAnimationFrame(() => sh.classList.add('open'));
    if (window.SorilArena) window.SorilArena.info().then((i) => { if (i) $('#mode-arena-sub').innerHTML = `🟢 Одоо талбарт ${i.players} тоглогч байна`; });
  }
  function closeSheet() { const sh = $('#play-sheet'); if (!sh || sh.hidden) return; sh.classList.remove('open'); setTimeout(() => (sh.hidden = true), 250); }
  $('#play-sheet').addEventListener('click', (e) => { if (e.target.id === 'play-sheet') closeSheet(); });
  // Онлайн тоглогчдын нэрс
  function renderOnline(r) {
    const me = Presence.me; if (!me) return;
    const list = [{ name: me.name, class: me.class, mode: 'me', pts: r && r.myPts != null ? r.myPts : me.pts }].concat((r && r.online) || []);
    $('#on-count').textContent = list.length;
    $('#on-list').innerHTML = list.map((p) => `<div class="on-row${p.mode === 'me' ? ' me' : ''}"><span class="dot ${p.mode === 'idle' || p.mode === 'me' ? 'g' : 'y'}"></span><b>${esc(p.name)}</b><small>${esc(p.class)}</small>${p.mode === 'me' ? '<em>та</em>' : p.mode !== 'idle' ? '<em>🎯</em>' : ''}</div>`).join('');
  }
  function openOnline() {
    if (!Presence.me) return openProfile(true);
    const sh = $('#online-sheet'); renderOnline(Presence.last && !Presence.last.lite ? Presence.last : null); sh.hidden = false; Presence.fast(true);
    requestAnimationFrame(() => sh.classList.add('open'));
  }
  function closeOnline() { const sh = $('#online-sheet'); if (sh.hidden) return; sh.classList.remove('open'); Presence.fast(false); setTimeout(() => (sh.hidden = true), 250); }
  $('#online-sheet').addEventListener('click', (e) => { if (e.target.id === 'online-sheet') closeOnline(); });
  $('#on-close').addEventListener('click', closeOnline);
  $('#mode-solo').addEventListener('click', () => { closeSheet(); startGame(); });
  $('#mode-cat').addEventListener('click', () => { closeSheet(); setTimeout(openCats, 120); });
  function openCats() { const sh = $('#cat-sheet'); sh.hidden = false; requestAnimationFrame(() => sh.classList.add('open')); }
  function closeCats() { const sh = $('#cat-sheet'); if (sh.hidden) return; sh.classList.remove('open'); setTimeout(() => (sh.hidden = true), 250); }
  $('#cat-sheet').addEventListener('click', (e) => {
    if (e.target.id === 'cat-sheet' || e.target.closest('#cat-close')) return closeCats();
    const b = e.target.closest('[data-cat]'); if (!b) return;
    Sound.click(); closeCats(); startGame(b.dataset.cat);
  });
  // Нүүрний цагираг дээрх хичээл дээр дарвал тэр хичээлээр шууд тоглоно
  $('#cat-ring').addEventListener('click', (e) => { const c = e.target.closest('[data-cat]'); if (c) { Sound.unlock(); Sound.click(); startGame(c.dataset.cat); } });
  $('#mode-duel').addEventListener('click', () => { closeSheet(); if (window.SorilArena) window.SorilArena.open(); });

  // ───── Canvas дээр текст зурах (хуулах боломжгүй) ─────
  function drawText(canvas, text, { size = 28, min = 14, weight = 800, color = '#f3f1ff', align = 'center', noise = false } = {}) {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (noise) {
      for (let i = 0; i < 12; i++) {
        ctx.strokeStyle = `rgba(${150 + Math.random() * 100},${120 + Math.random() * 100},255,${0.05 + Math.random() * 0.06})`;
        ctx.lineWidth = 1 + Math.random() * 1.5;
        ctx.beginPath();
        ctx.moveTo(Math.random() * w, Math.random() * h);
        ctx.bezierCurveTo(Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h);
        ctx.stroke();
      }
      for (let i = 0; i < 80; i++) {
        ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.08})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
      }
    }
    let fs = size, lines;
    while (true) {
      ctx.font = `${weight} ${fs}px Nunito, system-ui, sans-serif`;
      lines = wrap(ctx, text, w - 6);
      if (lines.length * fs * 1.28 <= h - 4 || fs <= min) break;
      fs -= 1;
    }
    const lh = fs * 1.28;
    let y = (h - lines.length * lh) / 2 + lh / 2;
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.textAlign = align;
    const x = align === 'center' ? w / 2 : 2;
    for (const line of lines) {
      ctx.fillText(line, x + (noise ? (Math.random() - 0.5) * 2 : 0), y);
      y += lh;
    }
  }
  function wrap(ctx, text, maxW) {
    const lines = [];
    let cur = '';
    for (const word of text.split(' ')) {
      const t = cur ? cur + ' ' + word : word;
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = word; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  // ───── Нүүр, ранк ─────
  let board = [], CATS = [];
  function renderBest() {
    const b = Number(store.get('soril-best', '0'));
    const el = $('#my-best');
    if (el) el.textContent = b ? fmt(b) : '—';
  }
  async function loadMeta() {
    try {
      const meta = await rpc('game_meta');
      if ($('#stat-total')) $('#stat-total').textContent = meta.total;
      if ($('#stat-cats')) $('#stat-cats').textContent = meta.categories.length;
      $('#cats-count').textContent = `${meta.categories.length} төрөл · ${meta.total} асуулт`;
      // 3D цагираг: карт бүр цилиндр дээр байрлаж, цагираг бүхэлдээ эргэнэ
      const cats = meta.categories, n = cats.length;
      CATS = cats.map((c) => c.name);
      $('#cat-grid').innerHTML = cats.map((c, i) => { const [ic, col] = catStyle(c.name);
        return `<button class="cg" type="button" data-cat="${esc(c.name)}" style="--c:${col};--i:${i}"><i>${ic}</i><b>${esc(c.name)}</b><small>${c.count} асуулт</small></button>`; }).join('');
      renderLbCats();
      // Хичээлийн урсгал: 2 эгнээ эсрэг чиглэлд зөөлөн гүйнэ (зөвхөн transform — гацахгүй)
      const pill = (c, i) => { const [ic, col] = catStyle(c.name);
        return `<button class="cf" type="button" data-cat="${esc(c.name)}" style="--c:${col};--i:${i}"><i>${ic}</i><span><b>${esc(c.name)}</b><small>${c.count} асуулт</small></span></button>`; };
      const half = Math.ceil(n / 2), rows = [cats.slice(0, half), cats.slice(half)];
      $('#cat-ring').innerHTML = rows.map((r, k) => {
        const items = r.map((c, i) => pill(c, i + k * half)).join('');
        return `<div class="cf-row${k ? ' rev' : ''}" style="--dur:${Math.max(18, r.length * 5)}s"><div class="cf-track">${items}${items.replace(/class="cf"/g, 'class="cf" aria-hidden="true" tabindex="-1"')}</div></div>`;
      }).join('');
    } catch (e) { toast(e.message, true); }
  }
  let lbSeason = 2, lbCat = '';   // '' = ерөнхий, '__duel' = халз тулаан, бусад = хичээлийн нэр
  function renderLbCats() {
    const box = $('#lb-cats'); if (!box) return;
    const chip = (v, ic, t) => `<button class="${lbCat === v ? 'on' : ''}" data-lbcat="${esc(v)}" type="button">${ic} ${esc(t)}</button>`;
    box.innerHTML = chip('', '🌐', 'Ерөнхий') + chip('__snake', '🐍', 'Могой') + CATS.map((c) => chip(c, catStyle(c)[0], c)).join('');
    centerChip();
  }
  function centerChip() { const box = $('#lb-cats'), on = box && box.querySelector('.on'); if (on && box.clientWidth) box.scrollLeft = on.offsetLeft - box.clientWidth / 2 + on.offsetWidth / 2; }
  $('#lb-cats').addEventListener('click', (e) => {
    const b = e.target.closest('[data-lbcat]'); if (!b) return;
    setLbCat(b.dataset.lbcat); Sound.click();
  });
  function setLbCat(v) {
    lbCat = v; renderLbCats();
    $('#season-tabs').hidden = !!lbCat;
    $('#lb-title').textContent = lbCat === '__snake' ? '🐍 Урт могой' : lbCat ? '📚 Топ 100' : '🏆 Топ 100';
    $('#podium').innerHTML = ''; $('#lb-list').innerHTML = ''; $('#lb-stats').innerHTML = ''; $('#lb-empty').hidden = true;
    loadLeaderboard();
  }
  let lbReq = 0;
  async function loadLeaderboard() {
    const cur = (document.querySelector('.screen.active') || {}).id;
    if (cur === 'home') {   // нүүрний топ 3 нь үргэлж ерөнхий ранк
      const st = rpc('get_stats').catch(() => null);
      try { const b = await rpc('get_leaderboard'); renderHomeTop3(b); } catch {}
      renderStats(await st); return;
    }
    const my = ++lbReq;
    requestAnimationFrame(centerChip);
    if (lbCat) {
      let list; try { list = lbCat === '__snake' ? (window.SorilArena ? await window.SorilArena.top() : []) : await rpc('get_leaderboard_cat', { p_category: lbCat }); } catch { return; }
      if (my !== lbReq) return;
      board = list;
      const ls = $('#lb-stats');
      if (lbCat === '__snake') {
        renderSnakeBoard();
        ls.innerHTML = SEASON_CLOSED ? `<span class="lb-final">🏁 2-р улирлын эцсийн дүн</span><span>🐍 Хамгийн урт могой (бөөрөнхий)</span>` : `<span>🐍 Онлайн талбарын хамгийн урт могой (бөөрөнхийн тоо)</span>`;
        $('#lb-empty').textContent = 'Одоогоор рекорд алга. Онлайн талбарт орж анхных нь болоорой! 🐍';
      } else {
        renderBoard();
        ls.innerHTML = `<span>${catStyle(lbCat)[0]} <b>${esc(lbCat)}</b></span><span>👥 <b>${fmt(list.length)}</b> оролцогч</span>`;
        $('#lb-empty').textContent = 'Энэ хичээлээр хэн ч тоглоогүй байна. Анхны байрыг эзлээрэй! 🚀';
      }
      $('#lb-empty').hidden = list.length > 0;
      return;
    }
    if (lbSeason === 1) {
      const info = rpc('get_season_info').catch(() => null);
      let b; try { b = await rpc('get_leaderboard_s1'); } catch { return; }
      if (my !== lbReq) return;
      board = b; renderBoard();
      const i = await info;
      const ls = $('#lb-stats');
      if (ls && i) ls.innerHTML = `<span>📜 1-р улирал · <b>${fmt(i.s1_games)}</b> тоглолт</span><span>👥 <b>${fmt(i.s1_players)}</b> оролцогч</span>`;
      return;
    }
    const st = rpc('get_stats').catch(() => null);
    let b; try { b = await rpc('get_leaderboard'); } catch { return; }
    if (my !== lbReq) return;
    board = b;
    renderBoard();
    renderStats(await st);
  }
  $('#season-tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-season]');
    if (!b) return;
    lbSeason = Number(b.dataset.season);
    $$('#season-tabs button').forEach((x) => x.classList.toggle('on', x === b));
    $('#lb-empty').hidden = true;
    $('#lb-empty').textContent = lbSeason === 1 ? '1-р улиралд оролцогч бүртгэгдээгүй.' : '2-р улиралд оролцогч бүртгэгдээгүй.';
    $('#podium').innerHTML = ''; $('#lb-list').innerHTML = ''; $('#lb-stats').innerHTML = '';
    loadLeaderboard();
  });
  function renderStats(st) {
    if (!st) return;
    const games = `🎮 ${fmt(st.games)} тоглолт`;
    const hs = $('#home-stats'); if (hs) hs.textContent = games;
    const ls = $('#lb-stats');
    if (ls) ls.innerHTML = (SEASON_CLOSED ? '<span class="lb-final">🏁 2-р улирлын эцсийн дүн</span>' : '') + `<span>🎮 Нийт <b>${fmt(st.games)}</b> тоглолт</span><span>👥 Ранкд <b>${fmt(st.players)}</b> оролцогч</span>`;
  }
  const isMe = (e) => e.name.toLowerCase() === store.get('soril-name').toLowerCase() && (e.class || '').toLowerCase() === store.get('soril-class').toLowerCase();
  const clsBadge = (c) => (c ? `<span class="cls-badge">${esc(c)}</span>` : '');
  function renderHomeTop3(board) {
    const row = $('#top3-row');
    if (!row) return;
    // Тавцан шиг: 2-р — 1-р — 3-р
    row.innerHTML = [[1, '🥈', 'p2'], [0, '🥇', 'p1'], [2, '🥉', 'p3']].map(([i, m, cls]) => {
      const e = board[i];
      return e
        ? `<span class="t3 ${cls}"><span class="t3-m">${m}</span><span class="t3-n">${esc(e.name)}</span><span class="t3-c">${esc(e.class || '')}</span><span class="t3-s">${fmt(e.score)}</span><span class="t3-t">✅ ${e.correct || 0} асуулт · ⏱ ${(e.avgMs / 1000).toFixed(1)}с · 🔁 ${e.attempts || 1}</span></span>`
        : `<span class="t3 ${cls} empty"><span class="t3-m">${m}</span><span class="t3-n">Чи байж болно!</span><span class="t3-c">&nbsp;</span><span class="t3-s">—</span><span class="t3-t">&nbsp;</span></span>`;
    }).join('');
  }

  function renderBoard() {
    const list = board;
    $('#lb-empty').hidden = list.length > 0;
    const medals = ['🥇', '🥈', '🥉'];
    const top = [list[1], list[0], list[2]];
    $('#podium').innerHTML = list.length ? top.map((e, i) => {
      const p = [2, 1, 3][i];
      return e ? `<div class="pod p${p}"><span class="medal">${medals[p - 1]}</span><span class="n">${esc(e.name)}</span><span class="c">${esc(e.class || '')}</span><span class="s">${fmt(e.score)}</span><span class="pq">✅ ${e.correct || 0} асуулт</span><span class="pt">⏱ ${((e.avgMs || 0) / 1000).toFixed(1)}с · 🔁 ${e.attempts || 1}</span></div>` : '<div></div>';
    }).join('') : '';
    $('#lb-list').innerHTML = list.slice(3).map((e) =>
      `<li class="${isMe(e) ? 'me' : ''}"><span class="r">${e.rank}</span><span class="nm"><span class="t">${esc(e.name)}${clsBadge(e.class)}</span><small>${e.correct} зөв · ⏱ ${(e.avgMs / 1000).toFixed(1)}с · 🔁 ${e.attempts || 1} оролдлого</small></span><span class="sc">${fmt(e.score)}</span></li>`
    ).join('');
  }
  function renderSnakeBoard() {
    const list = board, medals = ['🥇', '🥈', '🥉'], top = [list[1], list[0], list[2]];
    $('#podium').innerHTML = list.length ? top.map((e, i) => {
      const p = [2, 1, 3][i];
      return e ? `<div class="pod p${p}"><span class="medal">${medals[p - 1]}</span><span class="n">${esc(e.name)}</span><span class="c">${esc(e.class || '')}</span><span class="s">🐍 ${fmt(e.best)}</span><span class="pq">бөөрөнхий</span></div>` : '<div></div>';
    }).join('') : '';
    $('#lb-list').innerHTML = list.slice(3).map((e) =>
      `<li class="${isMe(e) ? 'me' : ''}"><span class="r">${e.rank}</span><span class="nm"><span class="t">${esc(e.name)}${clsBadge(e.class)}</span><small>Хамгийн урт могой</small></span><span class="sc">🐍 ${fmt(e.best)}</span></li>`
    ).join('');
  }
  function renderDuelBoard() {
    const list = board.map((e, i) => ({ ...e, rank: i + 1 }));
    const medals = ['🥇', '🥈', '🥉'];
    const top = [list[1], list[0], list[2]];
    const wl = (e) => `✅ ${e.wins} · ❌ ${e.losses}${e.draws ? ` · 🤝 ${e.draws}` : ''}`;
    $('#podium').innerHTML = list.length ? top.map((e, i) => {
      const p = [2, 1, 3][i];
      return e ? `<div class="pod p${p}"><span class="medal">${medals[p - 1]}</span><span class="n">${esc(e.name)}</span><span class="c">${esc(e.class || '')}</span>${rankBadge(e.pts, true)}<span class="s">${fmt(e.pts)}</span><span class="pq">${wl(e)}</span></div>` : '<div></div>';
    }).join('') : '';
    $('#lb-list').innerHTML = list.slice(3).map((e) =>
      `<li class="${isMe(e) ? 'me' : ''}"><span class="r">${e.rank}</span><span class="nm"><span class="t">${esc(e.name)}${clsBadge(e.class)}</span><small>${rankBadge(e.pts, true)} ${wl(e)}</small></span><span class="sc">${fmt(e.pts)}</span></li>`
    ).join('');
  }
  $('#lb-refresh').addEventListener('click', loadLeaderboard);

  function deviceId() {
    let id = store.get('soril-device');
    if (!id || id.length < 16) {
      const a = new Uint8Array(16); (window.crypto || window.msCrypto).getRandomValues(a);
      id = Array.from(a, (x) => x.toString(16).padStart(2, '0')).join('');
      store.set('soril-device', id);
    }
    return id;
  }

  // ───── Онлайн байдал: апп-д орсон хүн бүр "Онлайн" / "Тоглож байна" ─────
  const Presence = (() => {
    let me = null, timer = null, busy = false, last = null, fastMode = false, hash = null, list = [];
    const subs = [];
    const mode = () => { const c = document.querySelector('.screen.active'); return c && (c.id === 'game' || c.id === 'duel-game' || c.id === 'arena') ? 'solo' : 'idle'; };
    async function join(name, cls) {
      hash = null; list = [];
      const r = await rpc('duel_join', { p_name: name, p_class: cls, p_device: deviceId() });
      me = r; store.set('soril-name', r.name); store.set('soril-class', r.class);
      restart(); return r;
    }
    async function ping() {
      if (!me || busy || (state && state.inFlight)) return;   // хариулт илгээж байх зуур сүлжээг чөлөөтэй үлдээнэ
      if (document.hidden) return;                             // дэлгэц унтарсан/өөр апп дээр бол илгээхгүй
      busy = true;
      try {
        const m = mode();
        const r = await rpc('duel_ping', { p_token: me.token, p_mode: m, p_hash: m === 'solo' ? null : hash });
        if (!r.lite) { if (r.online) { list = r.online; hash = r.hash; } else r.online = list; }   // өөрчлөгдөөгүй бол хуучин жагсаалт
        last = r;
        subs.forEach((f) => { try { f(last); } catch (e) { console.error(e); } }); }
      catch (e) {
        if (/Холболт тасарсан/.test(e.message)) { const n = me ? me.name : store.get('soril-name'), c = me ? me.class : store.get('soril-class'); me = null; try { await join(n, c); } catch {} }
      } finally { busy = false; }
    }
    // Тоглолтын үед 8с, нүүрэнд 4с, лобби/жагсаалт нээлттэй үед 2с тутам
    function loop() { clearTimeout(timer); timer = setTimeout(async () => { await ping(); loop(); }, fastMode ? 3000 : mode() === 'solo' ? 20000 : 10000); }
    function restart() { loop(); ping(); }
    // Апп руу буцаж ирэхэд шууд шинэчилнэ
    document.addEventListener('visibilitychange', () => { if (!document.hidden && me) restart(); });
    return {
      join, ping, mode,
      get me() { return me; }, set me(v) { me = v; },
      get last() { return last; },
      on(f) { subs.push(f); },
      fast(v) { fastMode = !!v; if (me) restart(); },
    };
  })();
  window.Presence = Presence;

  // Нүүр дээрх "👤 нэр" ба "🟢 N онлайн"
  Presence.on((r) => {
    if (r.lite) return;
    $('#who-name').textContent = `${r.me.name} · ${r.me.class}`;
    if (false) { const rk = rankOf(r.myPts), el = $('#who-rank'); el.hidden = false; el.innerHTML = `${rk.ic} <b>${esc(rk.name)}</b>`; el.style.setProperty('--r1', rk.c1); el.style.setProperty('--r2', rk.c2); }
    $('#who-count').textContent = (r.online || []).length + 1;
  });
  // Ирсэн хүсэлт: тоглолтын үеэс бусад үед л харуулна
  let invShown = null;
  const invDismissed = new Set();
  const PLAYING = ['game', 'duel-game'];
  Presence.on((r) => {
    const cur = (document.querySelector('.screen.active') || {}).id;
    if (r.matchId && cur !== 'duel-game' && window.SorilDuel) { hideInvite(); window.SorilDuel.startGame(r.matchId); return; }
    const inc = (r.incoming || []).filter((x) => !invDismissed.has(x.id));
    if (PLAYING.includes(cur) || $('#intro') && !$('#intro').hidden) { hideInvite(); return; }
    if (inc.length && (!invShown || invShown.id !== inc[0].id)) {
      invShown = inc[0];
      $('#d-inv-name').textContent = inc[0].name; $('#d-inv-class').textContent = inc[0].class;
      $('#d-invite').hidden = false; Sound.emoji(); vibrate([60, 40, 60]);
    } else if (!inc.length) hideInvite();
  });
  function hideInvite() { invShown = null; $('#d-invite').hidden = true; }
  $('#d-inv-yes').addEventListener('click', async () => {
    if (!invShown || !Presence.me) return;
    const id = invShown.id; hideInvite();
    try { const r = await rpc('duel_respond', { p_token: Presence.me.token, p_invite: id, p_accept: true }); if (window.SorilDuel) window.SorilDuel.startGame(r.matchId); }
    catch (ex) { toast(ex.message, true); invDismissed.add(id); }
  });
  $('#d-inv-no').addEventListener('click', async () => {
    if (!invShown || !Presence.me) return;
    const id = invShown.id; invDismissed.add(id); hideInvite();
    try { await rpc('duel_respond', { p_token: Presence.me.token, p_invite: id, p_accept: false }); } catch {}
  });

  // Интро → нэр, анги
  function openProfile(force) {
    const intro = $('#intro');
    intro.hidden = false; intro.classList.remove('done');
    $('#pf-name').value = store.get('soril-name'); $('#pf-class').value = store.get('soril-class');
    intro.classList.toggle('quick', !!force);
  }
  $('#profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('#pf-name').value.trim().replace(/\s+/g, ' ');
    const cls = $('#pf-class').value.trim().replace(/\s+/g, '').toUpperCase();
    const err = $('#pf-error');
    if (name.length < 2) { err.textContent = 'Нэрээ бичнэ үү (2-20 тэмдэгт).'; return; }
    if (!cls) { err.textContent = 'Ангиа бичнэ үү (жишээ нь 8А).'; return; }
    err.textContent = '';
    document.activeElement && document.activeElement.blur();
    try {
      if (Presence.me && (Presence.me.name !== name || Presence.me.class !== cls)) { try { await rpcOnce('duel_quit', { p_token: Presence.me.token }); } catch {} Presence.me = null; }
      if (!Presence.me) await Presence.join(name, cls);
      store.set('soril-name', name); store.set('soril-class', cls);
      const intro = $('#intro'); intro.classList.add('done'); setTimeout(() => (intro.hidden = true), 450);
      seasonNotice();
      audioReady = true; Sound.unlock(); Sound.ambient(true);
    } catch (ex) { err.textContent = ex.message; }
  });
  $('#who-me').addEventListener('click', () => openProfile(true));
  $('#who-on').addEventListener('click', openOnline);
  Presence.on((r) => { if (!r.lite && !$('#online-sheet').hidden) renderOnline(r); });
  (function intro() {
    const src = document.querySelector('.hero .book');
    if (src) $('#intro-book').appendChild(src.cloneNode(true));
    openProfile(false);
  })();

  // ───── Шинэчлэл ─────
  const NEWS = Array.isArray(window.SORIL_NEWS) ? window.SORIL_NEWS : [];
  function renderNews() {
    const box = $('#news-list');
    if (!box) return;
    box.innerHTML = NEWS.length ? NEWS.map((n, i) => `
      <article class="news-card${i === 0 ? ' latest' : ''}">
        <div class="news-head"><span class="news-date">📅 ${esc(n.date)}</span>${i === 0 ? '<span class="news-new">ШИНЭ</span>' : ''}</div>
        ${n.title ? `<h3>${esc(n.title)}</h3>` : ''}
        ${n.lead ? `<p class="news-lead">${esc(n.lead)}</p>` : ''}
        ${n.top3 ? '<div class="news-top3" data-top3="1"><span class="muted small">Ачааллаж байна…</span></div>' : ''}
        ${n.gift ? `<div class="news-gift">${esc(n.gift)}</div>` : ''}
        <ul>${(n.items || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      </article>`).join('') : '<p class="muted center">Одоогоор шинэчлэл алга.</p>';
    const t3 = box.querySelector('[data-top3]');
    if (t3) rpc('get_season_info').then((i) => {
      const m = ['🥇', '🥈', '🥉'], s2 = t3.closest('article') === box.querySelector('article') && NEWS[0] && NEWS[0].top3 === 's2';
      const list = (s2 ? i.s2_top3 : i.s1_top3) || [];
      t3.innerHTML = list.length
        ? `<p class="nt-h">🏆 ${s2 ? 2 : 1}-р улирлын аваргууд</p>` + list.map((e, k) => `<div class="nt-row r${k + 1}"><span>${m[k]}</span><b>${esc(e.name)}</b><em>${esc(e.class)}</em><strong>${fmt(e.score)}</strong></div>${e.correct ? `<div class="nt-q">✅ ${e.correct} асуултад зөв хариулсан</div>` : ''}`).join('')
        : '<span class="muted small">Улирлын мэдээлэл алга.</span>';
    }).catch(() => { t3.innerHTML = ''; });
    // 1-р улирлын хуучин мэдээнд мөн аваргуудыг харуулна
    box.querySelectorAll('[data-top3]').forEach((el, k) => { if (k > 0) rpc('get_season_info').then((i) => {
      const m = ['🥇', '🥈', '🥉'];
      el.innerHTML = `<p class="nt-h">🏆 1-р улирлын аваргууд</p>` + (i.s1_top3 || []).map((e, j) => `<div class="nt-row r${j + 1}"><span>${m[j]}</span><b>${esc(e.name)}</b><em>${esc(e.class)}</em><strong>${fmt(e.score)}</strong></div>`).join('');
    }).catch(() => { el.innerHTML = ''; }); });
  }
  function markNewsSeen() {
    if (NEWS[0]) store.set('soril-news-seen', NEWS[0].date);
    const dot = $('#news-dot'); if (dot) dot.hidden = true;
  }
  (function newsDot() {
    const dot = $('#news-dot');
    if (dot && NEWS[0] && store.get('soril-news-seen') !== NEWS[0].date) dot.hidden = false;
  })();
  // 🏁 Улирал дууссан мэдэгдлийг хүн бүрт нэг удаа автоматаар нээнэ (эхлэх дэлгэцийн дараа)
  function seasonNotice() {
    if (!SEASON_CLOSED || store.get('soril-s2-end')) return;
    setTimeout(() => { if (document.body.classList.contains('in-game')) return; store.set('soril-s2-end', '1'); show('news'); }, 700);
  }

  // ───── Тоглолт ─────
  let state = null;
  let starting = false;

  let lastCat = null;   // "Дахин тоглох" нь ижил горимоор
  async function startGame(category) {
    category = typeof category === 'string' && category ? category : null;
    if (starting) return;
    starting = true;
    $('#start-error').textContent = '';
    Sound.unlock();
    try {
      await document.fonts.load('800 28px Nunito').catch(() => {});
      const t0 = performance.now();
      const s = await rpc('start_game', category ? { p_category: category } : {});
      lastCat = category;
      if (s.first) s.first.__srv = t0 + (performance.now() - t0) / 2;   // сервер асуултыг олгосон агшин (ойролцоогоор)
      state = { id: s.sessionId, active: false, locked: false, raf: null, correct: 0, level: 1, score: 0, endReason: null, category };
      resetGameUI();
      const hc = $('#hud-mode');
      if (category) { hc.innerHTML = `${catStyle(category)[0]} <b>${esc(category)}</b>`; hc.className = 'hud-mode cat'; }
      else { hc.innerHTML = '🌐 <b>Бүх хичээл</b>'; hc.className = 'hud-mode'; }
      show('game');
      Sound.start();
      Sound.startMusic();
      if (s.first) showQuestion(s.first); else nextQuestion();
    } catch (e) {
      $('#start-error').textContent = e.message;
      toast(e.message, true);
    } finally { starting = false; }
  }

  // ───── Тусламж (тоглолт бүрт нэг удаа) ─────
  function resetLifelines() { ['#ll-fifty', '#ll-time'].forEach((sel) => { const b = $(sel); b.disabled = false; b.classList.remove('used'); }); }
  async function lifeline(kind) {
    if (!state || !state.active || state.locked) return;
    const btn = $(kind === 'fifty' ? '#ll-fifty' : '#ll-time');
    if (btn.classList.contains('used')) return;
    btn.disabled = true;
    try {
      const r = await rpcOnce('use_lifeline', { p_session: state.id, p_kind: kind });
      btn.classList.add('used');
      if (kind === 'fifty') {
        (r.hide || []).forEach((i) => { const o = $$('#options .opt')[i]; o.classList.add('gone'); o.disabled = true; });
        Sound.click(); toast('✂️ 2 буруу хариулт арилгалаа');
      } else {
        state.limit += r.addMs || 15000;
        Sound.levelUp(); toast('⏱ +15 секунд нэмэгдлээ');
      }
    } catch (ex) { btn.disabled = false; toast(ex.message, true); }
  }
  $('#ll-fifty').addEventListener('click', () => lifeline('fifty'));
  $('#ll-time').addEventListener('click', () => lifeline('time'));

  // Өмнөх тоглолтын асуулт, өнгө, оноог бүрэн арилгана
  function resetGameUI() {
    resetLifelines();
    $('#score').textContent = '0';
    $('#lvl-num').textContent = '1';
    $('#streak').hidden = true;
    $('#speed-tag').textContent = '';
    $('#q-index').textContent = '1';
    $('#cat-name').textContent = '…';
    $('#cat-icon').textContent = '⏳';
    $('#q-card').classList.remove('shake');
    $('#levelup').hidden = true;
    $('#cover').hidden = true;
    $('#float-points').className = 'float-points';
    $('#timebar-fill').style.transform = 'scaleX(1)';
    $('#game .timebar').classList.remove('warn', 'danger');
    const clear = (c) => { const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); };
    clear($('#q-canvas'));
    $$('#options .opt').forEach((b) => { b.className = 'opt'; b.disabled = true; b.style.transform = ''; clear(b.querySelector('canvas')); });
  }

  function paintQuestion() {
    const q = state.q;
    drawText($('#q-canvas'), q.text, { size: window.innerWidth < 420 ? 25 : 29, min: 15, noise: true });
    $$('#options .opt').forEach((btn, i) => drawText(btn.querySelector('canvas'), q.opts[i], { size: 19, min: 12, weight: 800, align: 'left' }));
  }

  async function nextQuestion() {
    if (!state) return;
    let q;
    for (let i = 0; i < 3; i++) {
      const t0 = performance.now();
      try { q = await rpc('next_question', { p_session: state.id }); if (q) q.__srv = t0 + (performance.now() - t0) / 2; break; }
      catch (e) {
        if (!state) return;
        if (!e.network || i === 2) return recover(e.message);
        await sleep(800 * (i + 1));
      }
    }
    showQuestion(q);
  }

  // Ямар нэг алдаанаас болж тоглолт "унжвал" серверээс бодит төлөвийг шалгаад зөв газар нь шилжүүлнэ
  let recovering = false;
  async function recover(msg) {
    if (!state || recovering) return;
    recovering = true;
    const id = state.id;
    if (msg) toast(msg, true);
    try {
      for (let i = 0; i < 4 && state && state.id === id; i++) {
        try {
          await rpcOnce('game_result', { p_session: id }); // дууссан бол → үр дүн
          recovering = false;
          return finish();
        } catch (e) {
          if (!e.network && /дуусаагүй/.test(e.message)) {
            // Тоглолт үргэлжилж байна → дараагийн асуулт (хариулаагүй асуулт байвал хугацаа нь дуусахыг хүлээнэ)
            try {
              const q = await rpcOnce('next_question', { p_session: id });
              recovering = false;
              return showQuestion(q);
            } catch (e2) {
              if (/хариулна уу/.test(e2.message)) await sleep(Math.max(2000, (state && state.limit) || 15000));
              else await sleep(1500);
            }
          } else if (!e.network) {
            break; // тоглолт олдсонгүй
          } else await sleep(1500);
        }
      }
    } finally { recovering = false; }
    if (state && state.id === id) finish(true);
  }

  // Хамгаалалт: тоглолт 12 секундээс удаан хөдөлгөөнгүй гацвал автоматаар сэргээнэ
  setInterval(() => {
    if (!state || state.active || state.inFlight || recovering || document.hidden) return;
    if (!$('#game').classList.contains('active')) return;
    if (state.gameOver && state.idleSince && Date.now() - state.idleSince > 4500) { finish(); return; }
    if (state.idleSince && Date.now() - state.idleSince > 9000) { state.idleSince = Date.now(); recover(); }
  }, 1500);

  function showQuestion(q) {
    if (!state) return;
    if (!q || q.done) return finish();
    state.q = { ...q, text: q.text || decode(q.t, q.k), opts: q.opts || q.o.map((o) => decode(o, q.k)) };
    state.limit = q.timeLimit;
    state.locked = false;
    state.blurred = false;
    const [ic, col] = catStyle(q.category);
    document.documentElement.style.setProperty('--cat', col);
    const pill = $('#cat-pill');
    pill.style.animation = 'none'; void pill.offsetWidth; pill.style.animation = '';
    $('#cat-icon').textContent = ic;
    $('#cat-name').textContent = q.category;
    $('#q-index').textContent = q.index;
    $('#speed-tag').textContent = '';
    $('#q-card').classList.remove('shake');
    $$('#options .opt').forEach((b, i) => { b.className = 'opt'; b.disabled = false; b.style.setProperty('--i', i); });
    ['#ll-fifty', '#ll-time'].forEach((sel) => { const b = $(sel); b.disabled = b.classList.contains('used'); });
    paintQuestion();
    animateIn($('#q-card'), $$('#options .opt'));
    Sound.setLevel(state.correct);
    state.start = Math.min(performance.now(), q.__srv || Infinity);
    state.lastSec = null;
    state.active = true;
    state.idleSince = 0;
    $('#cover').hidden = true;
    tick();
  }

  function tick() {
    cancelAnimationFrame(state.raf);
    const fill = $('#timebar-fill'), num = $('#timer-num'), bar = $('#game .timebar');
    const loop = () => {
      if (!state || !state.active) return;
      const left = Math.max(0, state.limit - (performance.now() - state.start));
      const frac = left / state.limit;
      fill.style.transform = `scaleX(${frac})`;
      const sec = Math.ceil(left / 1000);
      num.textContent = sec;
      if (sec <= 5 && sec > 0 && sec !== state.lastSec) Sound.tick(sec <= 2);
      state.lastSec = sec;
      bar.classList.toggle('warn', frac < 0.5 && frac >= 0.25);
      bar.classList.toggle('danger', frac < 0.25);
      if (left <= 0) { state.idleSince = Date.now(); return answer(-1); }
      state.raf = requestAnimationFrame(loop);
    };
    loop();
  }

  function reveal(choice, correctIndex, correct) {
    $$('#options .opt').forEach((b, i) => {
      b.disabled = true;
      if (i === correctIndex) b.classList.add('correct');
      else if (i === choice && !correct) b.classList.add('wrong');
      else b.classList.add('dim');
    });
  }

  // Асуулт + хариултын орох хөдөлгөөн (зөвхөн transform/opacity — гацахгүй)
  function animateIn(card, opts) {
    card.classList.remove('enter'); opts.forEach((o) => o.classList.remove('enter'));
    void card.offsetWidth;
    card.classList.add('enter'); opts.forEach((o) => o.classList.add('enter'));
  }
  // Зөв хариулт дээр оч цацрах
  function burst(el, color = '#4ade80') {
    if (!el) return;
    const r = el.getBoundingClientRect();
    const box = document.createElement('div'); box.className = 'burst';
    box.style.left = r.left + r.width / 2 + 'px'; box.style.top = r.top + r.height / 2 + 'px';
    for (let i = 0; i < 14; i++) {
      const p = document.createElement('i'); const a = (i / 14) * Math.PI * 2, d = 40 + Math.random() * 50;
      p.style.setProperty('--x', Math.cos(a) * d + 'px'); p.style.setProperty('--y', Math.sin(a) * d + 'px'); p.style.background = i % 3 ? color : '#fde047';
      box.appendChild(p);
    }
    document.body.appendChild(box); setTimeout(() => box.remove(), 800);
  }
  function floatText(text, color) {
    const fp = $('#float-points');
    fp.className = 'float-points';
    void fp.offsetWidth;
    fp.textContent = text;
    fp.style.color = color;
    fp.classList.add('show');
  }

  async function answer(choice) {
    if (!state || !state.active || state.locked) return;
    state.locked = true;
    state.active = false;
    const clickAt = performance.now();
    state.idleSince = Date.now();
    cancelAnimationFrame(state.raf);
    $$('#options .opt').forEach((b) => (b.disabled = true));
    ['#ll-fifty', '#ll-time'].forEach((sel) => ($(sel).disabled = true));
    if (choice >= 0) $$('#options .opt')[choice].classList.add('pending');
    let r;
    state.inFlight = true;
    const slowT = setTimeout(() => { if (state && state.inFlight) $('#game').classList.add('slow-net'); }, 900);
    try {
      try { r = await rpcOnce('submit_answer', { p_session: state.id, p_choice: choice }); }
      catch (e1) {
        if (!e1.network || !state) throw e1;
        await sleep(500); // сүлжээ тасарсан → хариултыг нэг удаа дахин илгээнэ
        r = await rpcOnce('submit_answer', { p_session: state.id, p_choice: choice });
      }
      if (!state) return;
    }
    catch (e) { setTimeout(() => recover(e.network ? 'Холболт тасарлаа, сэргээж байна…' : e.message), 600); return; }
    finally { clearTimeout(slowT); $('#game').classList.remove('slow-net'); $$('#options .opt').forEach((b) => b.classList.remove('pending')); if (state) { state.inFlight = false; state.idleSince = Date.now(); } }
    if (state) state.score = r.score;
    if (r.next && !r.next.done) {
      // Дараагийн асуулт хариутай хамт ирсэн — урьдчилан тайлна
      r.next.text = decode(r.next.t, r.next.k);
      r.next.opts = r.next.o.map((o) => decode(o, r.next.k));
    }
    if (!state) return;
    reveal(choice, r.correctIndex, r.correct);
    $('#score').textContent = fmt(r.score);
    const st = $('#streak');
    st.hidden = r.streak < 2;
    st.querySelector('b').textContent = '×' + r.streak;

    if (r.correct) {
      state.correct++;
      const sid = state.id;
      if (r.last) setTimeout(() => { if (state && state.id === sid) finish(); }, 1300);
      else {
        // Сервер асуултын цагийг хариултыг хүлээж авснаас хойш 1с (түвшин ахихад 1.8с)-ээс тоолдог.
        // Сүлжээ удаан байсан ч дэлгэцийн таймер серверийнхтэй яг ижил явна (тоглогч хуурагдахгүй).
        const now = performance.now();
        const srvStart = clickAt + (now - clickAt) / 2 + (r.levelUp ? 1800 : 1000);
        if (r.next) r.next.__srv = srvStart;
        const wait = Math.max(0, srvStart - now);
        setTimeout(() => { if (state && state.id === sid) (r.next ? showQuestion(r.next) : nextQuestion()); }, wait);
      }
      floatText('+' + fmt(r.points), '#4ade80');
      if (choice >= 0) burst($$('#options .opt')[choice]);
      $('#speed-tag').textContent = r.elapsed < 3000 ? '⚡ Аянга шиг!' : r.elapsed < 6000 ? '🚀 Хурдан!' : '';
      Sound.correct();
      vibrate(25);
      if (r.levelUp) {
        state.level = r.level;
        setTimeout(() => levelUp(r.level), 350);
      }
    } else {
      const lateNet = r.reason === 'timeout' && choice >= 0;
      state.endReason = lateNet ? 'Хариулт хугацаандаа ирсэнгүй (сүлжээ удаан)' : r.reason === 'timeout' ? 'Хугацаа дууссан' : 'Буруу хариулсан';
      state.gameOver = true;
      const sid = state.id;
      setTimeout(() => { if (state && state.id === sid) finish(); }, 2000);
      try {
        floatText(lateNet ? '📶 Сүлжээ удаан — хугацаа хэтэрлээ' : r.reason === 'timeout' ? '⏱ Хугацаа дууслаа' : '✗ Буруу', '#f87171');
        $('#q-card').classList.add('shake');
      } catch {}
      Sound.wrong();
      Sound.stopMusic();
      vibrate([80, 60, 160]);
    }
  }

  function levelUp(n) {
    $('#lvl-num').textContent = n;
    const l = $('#lvl');
    l.classList.remove('bump'); void l.offsetWidth; l.classList.add('bump');
    $('#levelup-num').textContent = n;
    const ov = $('#levelup');
    ov.hidden = false;
    ov.style.animation = 'none'; void ov.offsetWidth; ov.style.animation = '';
    Sound.levelUp();
    vibrate([30, 40, 30]);
    setTimeout(() => (ov.hidden = true), 1600);
  }

  // Өөр таб/апп руу шилжвэл тоглоом дуусна (ChatGPT-ээс асуухаас сэргийлнэ)
  async function onLeave() {
    if (!state || !$('#game').classList.contains('active')) return;
    $('#cover').hidden = false;
    if (!state.active || state.blurred) return;
    state.blurred = true;
    state.active = false;
    state.locked = true;
    state.idleSince = Date.now();
    cancelAnimationFrame(state.raf);
    Sound.stopMusic();
    try {
      const r = await rpc('report_blur', { p_session: state.id });
      if (r.forfeited && state) {
        reveal(-1, r.correctIndex, false);
        state.endReason = 'Өөр цонх руу шилжсэн';
        // Хариу ирэхээс өмнө буцаж ирсэн байж болно → тэр тохиолдолд шууд дуусгана
        if (!document.hidden && document.hasFocus()) { state.endOnReturn = true; onReturn(); }
        else state.endOnReturn = true;
      } else if (state && !document.hidden) {
        $('#cover').hidden = true;
      }
    } catch { if (state) recover(); }
  }
  function onReturn() {
    $('#cover').hidden = true;
    if (state && state.endOnReturn && !state.ending) {
      state.endOnReturn = false;
      state.ending = true;
      toast('Цонхноос гарсан тул тоглоом дууслаа.', true);
      Sound.wrong();
      setTimeout(finish, 1600);
    }
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? onLeave() : onReturn()));
  $('#cover').addEventListener('click', onReturn);
  window.addEventListener('blur', onLeave);
  window.addEventListener('focus', onReturn);

  // ───── Тоглоом дууслаа ─────
  let result = null;
  async function finish(offline) {
    if (!state) return;
    const id = state.id, reason = state.endReason, local = state;
    if (local.category) { lbCat = local.category; renderLbCats(); $('#season-tabs').hidden = true; $('#lb-title').textContent = '📚 Топ 100'; }
    else if (lbCat && lbCat !== '__snake') setLbCatQuiet('');
    state = null;
    Sound.stopMusic();
    $('#cover').hidden = true;
    let r = null;
    if (!offline) { try { r = await rpc('game_result', { p_session: id }); } catch {} }
    if (!r) {
      // Сервертэй холбогдож чадаагүй ч үр дүнгийн дэлгэц рүү заавал шилжинэ (гацахгүй)
      r = { score: local.score || 0, correct: local.correct || 0, reached: (local.q && local.q.index) || 0, avgMs: 0,
            bestStreak: 0, level: local.level || 1, eligible: false,
            note: 'Сервертэй холбогдож чадсангүй — интернэтээ шалгаад дахин тоглоорой.' };
    }
    result = { id, ...r };
    try { renderResult(r, reason); } catch (e) { console.error(e); }
    show('result');
    try {
      if (r.eligible && !r.closed && r.projectedRank <= 3) { confetti(); Sound.fanfare(); }
      else Sound.gameOver();
    } catch {}
  }

  function setLbCatQuiet(v) { lbCat = v; renderLbCats(); $('#season-tabs').hidden = !!v; $('#lb-title').textContent = '🏆 Топ 100'; }
  function renderResult(r, reason) {
    const rc = $('#res-cat');
    if (lastCat) { rc.hidden = false; rc.innerHTML = `${catStyle(lastCat)[0]} ${esc(lastCat)}`; } else rc.hidden = true;

    $('#res-reason').textContent = reason ? `${reason} · ${r.reached}-р асуулт` : '';
    animateNum($('#res-score'), r.score);
    $('#res-level').textContent = r.level;
    $('#res-correct').textContent = r.correct;
    $('#res-avg').textContent = (r.avgMs / 1000).toFixed(1) + 'с';
    $('#res-streak').textContent = r.bestStreak;
    $('#saved-box').hidden = true;
    $('#save-error').textContent = '';
    const note = $('#res-note');
    note.hidden = !r.note;
    note.textContent = r.note || '';
    note.classList.toggle('reject', !!(r.note && r.note.startsWith('🚫')));

    const prevBest = Number(store.get('soril-best', '0'));
    if (r.score > prevBest) store.set('soril-best', String(r.score));

    $('#save-form').hidden = true;
    if (r.eligible) autoSave();
  }

  async function autoSave() {
    if (!result) return;
    const name = store.get('soril-name'), cls = store.get('soril-class');
    const box = $('#saved-box');
    box.hidden = false; box.classList.remove('pending', 'bad');
    if (!name || !cls) { box.innerHTML = '⚠️ Нэр, анги бүртгэгдээгүй тул ранкд хадгалагдсангүй.'; return; }
    box.innerHTML = SEASON_CLOSED ? '⏳ Шалгаж байна…' : '⏳ Ранкд хадгалж байна…';
    try {
      const r = await rpc('finish_game', { p_session: result.id, p_name: name, p_class: cls, p_device: deviceId() });
      if (r.closed) {
        box.classList.add('pending');
        box.innerHTML = `🏁 2-р улирал дууссан тул энэ оноо ранкд бүртгэгдэхгүй — дасгал тоглолт.<small>Энэ оноогоор ${r.category ? esc(r.category) + ' хичээлийн ранкд' : 'ранкд'} <b>${r.rank}</b>-р байрт орох байсан 💪</small>`;
        result = null;
        return;
      }
      const where = r.category ? `<b>${esc(r.category)}</b> хичээлийн ранкд` : 'Ранкд';
      box.innerHTML = r.improved
        ? `✅ ${where} автоматаар хадгалагдлаа! Та <b>${r.rank}</b>-р байрт байна.${r.rank <= 100 ? ' 🎉' : ''}<small>${esc(name)} · ${esc(cls)} анги · 🔁 ${r.attempts || 1} дахь оролдлого</small>`
        : `✅ Таны өмнөх оноо (${fmt(r.best)}) илүү өндөр тул хэвээр. Байр: <b>${r.rank}</b><small>${esc(name)} · ${esc(cls)} анги · 🔁 ${r.attempts || 1} дахь оролдлого</small>`;
      if (r.improved && r.rank <= 100) { confetti(); Sound.fanfare(); }
      result = null;
      loadLeaderboard();
    } catch (ex) {
      box.classList.add('bad');
      box.innerHTML = `⚠️ ${esc(ex.message)}<small>Нүүр хуудасны 👤 товчоор нэрээ өөрчилж болно.</small>`;
    }
  }

  $('#name').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#class').focus(); } });
  $('#save-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!result) return;
    const name = $('#name').value.trim().replace(/\s+/g, ' ');
    const cls = $('#class').value.trim().replace(/\s+/g, '').toUpperCase();
    const err = $('#save-error');
    if (name.length < 2) { err.textContent = 'Нэрээ бичнэ үү (2-20 тэмдэгт).'; $('#name').focus(); return; }
    if (!cls) { err.textContent = 'Ангиа бичнэ үү (жишээ нь 8А).'; $('#class').focus(); return; }
    err.textContent = '';
    $('#save-btn').disabled = true;
    document.activeElement && document.activeElement.blur();
    try {
      const r = await rpc('finish_game', { p_session: result.id, p_name: name, p_class: cls, p_device: deviceId() });
      store.set('soril-name', name);
      store.set('soril-class', cls);
      $('#save-form').hidden = true;
      const box = $('#saved-box');
      box.hidden = false;
      if (r.pending) {
        box.classList.add('pending');
        box.innerHTML = `⏳ Таны оноо (${fmt(r.score)}) ${fmt(r.threshold)}-аас дээш тул багш шалгаж баталгаажуулсны дараа ранкд гарна.<small>${esc(name)} · ${esc(cls)} анги — багштайгаа уулзаарай 🙂</small>`;
        result = null;
        return;
      }
      box.classList.remove('pending');
      box.innerHTML = r.improved
        ? `✅ Хадгалагдлаа! Та <b>${r.rank}</b>-р байрт байна.${r.rank <= 100 ? ' 🎉' : ''}<small>${esc(name)} · ${esc(cls)} анги · 🔁 ${r.attempts || 1} дахь оролдлого</small>`
        : `✅ Таны өмнөх оноо (${fmt(r.best)}) илүү өндөр тул хэвээр үлдлээ. Байр: <b>${r.rank}</b><small>${esc(name)} · ${esc(cls)} анги · 🔁 ${r.attempts || 1} дахь оролдлого</small>`;
      if (r.improved && r.rank <= 100) { confetti(); Sound.fanfare(); }
      result = null;
      loadLeaderboard();
    } catch (ex) {
      err.textContent = ex.message;
      $('#save-btn').disabled = false;
    }
  });

  function animateNum(el, to) {
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / 1200);
      el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function confetti() {
    const box = $('#confetti');
    box.innerHTML = '';
    const cols = ['#22d3ee', '#7c5cff', '#ff4fa3', '#fbbf24', '#4ade80'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('i');
      c.style.left = Math.random() * 100 + '%';
      c.style.background = cols[i % cols.length];
      c.style.animationDuration = 2 + Math.random() * 2 + 's';
      c.style.animationDelay = Math.random() * 0.6 + 's';
      box.appendChild(c);
    }
    setTimeout(() => (box.innerHTML = ''), 5000);
  }

  // ───── Бусад үйлдлүүд ─────
  $('#again').addEventListener('click', () => startGame(lastCat));
  $('#quit').addEventListener('click', () => {
    if (!confirm('Тоглолтоос гарах уу? Оноо хадгалагдахгүй.')) return;
    if (state) cancelAnimationFrame(state.raf);
    state = null;
    Sound.stopMusic();
    show('home');
  });
  $('#options').addEventListener('click', (e) => {
    const b = e.target.closest('.opt');
    if (b && !b.disabled) answer(Number(b.dataset.i));
  });
  document.addEventListener('keydown', (e) => {
    const inInput = e.target.tagName === 'INPUT';
    if (!inInput && (e.ctrlKey || e.metaKey) && ['c', 'u', 's', 'p', 'a'].includes(e.key.toLowerCase())) e.preventDefault();
    if (e.key === 'F12' || ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(e.key.toLowerCase()))) e.preventDefault();
    if (!state || !state.active || inInput) return;
    const k = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 }[e.key.toLowerCase()];
    if (k !== undefined && !e.ctrlKey && !e.metaKey) answer(k);
  });
  ['contextmenu', 'copy', 'cut', 'dragstart'].forEach((ev) => document.addEventListener(ev, (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }));
  // Давхар товшилтоор томрохыг CSS (touch-action: manipulation) хориглоно — хурдан товшилтыг залгихгүй
  window.addEventListener('resize', () => { if (state && state.q) paintQuestion(); });

  const sb = $('#sound-btn');
  sb.textContent = Sound.on ? '🔊' : '🔇';
  sb.addEventListener('click', () => { sb.textContent = Sound.toggle() ? '🔊' : '🔇'; Sound.click(); });

  // Лого: logo.webp байхгүй бол "?" тэмдэг харуулна
  const logo = $('#logo-img');
  const logoFail = () => { logo.hidden = true; $('.logo-fallback').hidden = false; };
  logo.addEventListener('error', logoFail);
  if (logo.complete && !logo.naturalWidth) logoFail();
  if (CFG.SCHOOL_NAME) { const sn = $('#school-name'); sn.textContent = CFG.SCHOOL_NAME; sn.hidden = false; }

  $$('.app-ver').forEach((el) => (el.textContent = `${APP_VERSION} · ${APP_DATE}`));
  $('#rank-table').innerHTML = RANKS.map((r, i) => `<div class="rt" style="--r1:${r.c1};--r2:${r.c2}"><span class="rt-n">${i + 1}</span><span class="rt-ic">${r.ic}</span><b>${esc(r.name)}</b><small>${r.min}+</small></div>`).join('');

  window.SorilAPI = { SEASON_CLOSED, rankOf, rankBadge, rankUp, RANKS, rpc, rpcOnce, decode, drawText, show, toast, Sound, esc, store, $, $$, catStyle, vibrate, fmt, sleep, animateIn, burst, openSheet, Presence, openProfile };

  if (!configured) toast('config.js дотор Supabase-ийн URL болон түлхүүрээ оруулна уу.', true);
  renderBest();
  loadMeta();
  loadLeaderboard();
  setInterval(() => { if (!state && !document.hidden && ($('#home').classList.contains('active') || $('#leaderboard').classList.contains('active'))) loadLeaderboard(); }, 30000);
})();
