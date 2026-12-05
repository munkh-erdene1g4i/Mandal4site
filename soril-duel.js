// ⚔️ ХАЛЗ ТУЛААН — лобби, хүсэлт, 20 асуултын тулаан, эможи, 8 цол
(() => {
  'use strict';
  const A = window.SorilAPI;
  if (!A) return;
  const { rpc, rpcOnce, decode, drawText, show, toast, Sound, esc, store, $, $$, catStyle, vibrate, fmt, sleep, animateIn, burst } = A;

  const P = A.Presence;
  const { rankOf, rankBadge, rankUp } = A;
  let G = null;               // идэвхтэй тулаан
  let lobbyOn = false, searchStart = 0;
  const initial = (n) => (n || '?').trim().charAt(0).toUpperCase();
  const tok = () => (P.me ? P.me.token : null);

  // ───── Лобби: апп-д нэвтэрсэн хэн нэгнийг шууд харуулна ─────
  function open() {
    if (!P.me) { A.openProfile(true); return; }
    enterLobby();
  }
  function enterLobby() {
    if (!P.me) return open();
    show('duel');
    $('#duel-entry').hidden = true;
    $('#duel-lobby').hidden = false;
    $('#d-me-av').textContent = initial(P.me.name);
    $('#d-me-name').textContent = P.me.name;
    $('#d-me-class').textContent = P.me.class + ' анги';
    meRank(P.last && P.last.myPts != null ? P.last.myPts : P.me.pts);
    $('#d-out').hidden = true;
    searchStart = Date.now();
    lobbyOn = true;
    P.fast(true);
    if (P.last) renderLobby(P.last);
  }
  function leaveLobby() { lobbyOn = false; P.fast(false); }

  P.on((r) => { if (lobbyOn && $('#duel').classList.contains('active')) renderLobby(r); else if (lobbyOn && !$('#duel').classList.contains('active')) leaveLobby(); });

  // Лобби дээрх миний цол + дараагийн цол хүртэлх явц
  function meRank(pts) {
    const el = $('#d-me-rank'); if (!el || pts == null) return;
    const r = rankOf(pts);
    el.style.setProperty('--r1', r.c1); el.style.setProperty('--r2', r.c2);
    el.innerHTML = `<span class="mr-ic">${r.ic}</span><span class="mr-t"><b>${esc(r.name)}</b><small>${r.pts} оноо${r.next ? ` · ${r.next.ic} ${esc(r.next.name)} хүртэл ${r.next.min - r.pts}` : ' · Дээд цол'}</small><span class="mr-bar"><i style="transform:scaleX(${r.frac.toFixed(3)})"></i></span></span>`;
  }
  function renderLobby(r) {
    if (r.myPts != null) meRank(r.myPts);
    const list = r.online || [];
    const idle = list.filter((p) => p.mode === 'idle');
    $('#d-count').textContent = list.length;
    $('#d-list').innerHTML = list.map((p) => {
      const playing = p.mode !== 'idle';
      return `<div class="d-row${playing ? ' playing' : ''}"><span class="av">${esc(initial(p.name))}</span>
        <span class="nm"><b>${esc(p.name)}</b><small>${rankBadge(p.pts, true)} ${esc(p.class)} анги · ${playing ? '🎯 Тоглож байна' : '🟢 Онлайн'}</small></span>
        ${playing ? '<span class="d-busy">🎯</span>' : `<button class="btn primary small" data-inv="${esc(p.id)}" type="button">⚔️ Хүсэлт</button>`}</div>`;
    }).join('') || '<p class="muted small d-empty">Одоогоор өөр хэн ч онлайн алга.</p>';
    const st = $('#d-status');
    if (idle.length) { st.className = 'radar-card found'; $('#d-status-text').textContent = `🟢 ${idle.length} тоглогч тулалдахад бэлэн — хүсэлт илгээгээрэй!`; }
    else if (list.length) { st.className = 'radar-card'; $('#d-status-text').textContent = `🎯 ${list.length} хүн тоглож байна. Тоглолт нь дуусмагц хүсэлт илгээх боломжтой.`; }
    else if (Date.now() - searchStart > 45000) { st.className = 'radar-card none'; $('#d-status-text').textContent = '😕 Онлайн тоглогч олдсонгүй. Түр хүлээгээд дахин шалгаарай.'; }
    else { st.className = 'radar-card'; $('#d-status-text').textContent = '🔍 Тоглогч хайж байна…'; }

    const o = r.outgoing, out = $('#d-out');
    if (o && o.status === 'pending') {
      out.hidden = false; out.className = 'd-out';
      out.innerHTML = `⏳ <b>${esc(o.class)}</b> ангийн <b>${esc(o.to)}</b>-д хүсэлт илгээсэн… хүлээж байна <button class="btn ghost small" id="d-out-cancel" type="button">Цуцлах</button>`;
    } else if (o && o.status === 'declined') {
      out.hidden = false; out.className = 'd-out bad'; out.innerHTML = `❌ <b>${esc(o.to)}</b> хүсэлтийг татгалзлаа.`;
    } else out.hidden = true;

  }

  $('#d-list').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-inv]');
    if (!b || !tok()) return;
    b.disabled = true;
    try { await rpc('duel_invite', { p_token: tok(), p_to: b.dataset.inv }); toast('⚔️ Хүсэлт илгээлээ!'); P.ping(); }
    catch (ex) { toast(ex.message, true); }
    finally { b.disabled = false; }
  });
  document.addEventListener('click', async (e) => {
    if (e.target.id === 'd-out-cancel' && tok()) { try { await rpc('duel_cancel', { p_token: tok() }); } catch {} P.ping(); }
  });
  $('#duel-exit').addEventListener('click', async () => {
    if (tok()) { try { await rpc('duel_cancel', { p_token: tok() }); } catch {} }
    leaveLobby();
    show('home');
  });

  async function rejoin() {
    const n = store.get('soril-name'), c = store.get('soril-class');
    P.me = null;
    try { await P.join(n, c); return true; } catch { return false; }
  }

  // ───── Тулаан ─────
  function cells(n) { return Array.from({ length: n }, (_, i) => `<i data-n="${i + 1}"></i>`).join(''); }
  function startGame(matchId) {
    if (G && G.matchId === matchId) return;
    leaveLobby();
    G = { matchId, since: 0, key: null, revealKey: null, answered: false, choice: -1, deadline: 0, raf: null, busy: false, timer: null, phase: null, n: 20 };
    $('#dg-marks-me').innerHTML = cells(20);
    $('#dg-marks-op').innerHTML = cells(20);
    $('#dg-me-score').textContent = '0'; $('#dg-op-score').textContent = '0';
    $('#dg-qm-me').className = 'qm'; $('#dg-qm-op').className = 'qm';
    $('#dg-opp-state').textContent = '';
    $('#dg-emoji-layer').innerHTML = '';
    const clear = (c) => { const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); };
    clear($('#dg-canvas'));
    $$('#dg-options .opt').forEach((b) => { b.className = 'opt'; b.disabled = true; clear(b.querySelector('canvas')); });
    show('duel-game');
    Sound.ambient(false);
    Sound.startMusic();
    poll();
  }

  async function poll() {
    if (!G || G.busy) return;
    G.busy = true;
    let s = null;
    try { s = await rpc('duel_state', { p_token: tok(), p_since: G.since }); }
    catch (e) {
      if (/Холболт тасарсан/.test(e.message)) { endGame(null, 'Холболт тасарлаа.'); return; }
    } finally { if (G) G.busy = false; }
    if (!G) return;
    if (s) render(s);
    if (G && G.phase !== 'finished') { clearTimeout(G.timer); G.timer = setTimeout(poll, 900); }
  }

  const markCls = { G: 'g', Y: 'y', R: 'r', '-': 'm', '': '' };
  function paintMarks(row, marks, cur, phase, hideCur) {
    const cs = row.children;
    for (let i = 0; i < cs.length; i++) {
      let m = marks[i] || '';
      let c = markCls[m] || '';
      if (hideCur && i === cur && m && phase === 'question') c = 'a';       // өрсөлдөгч хариулсан, өнгө нууц
      cs[i].className = c + (i === cur && phase !== 'finished' ? ' cur' : '');
    }
  }

  function render(s) {
    if (s.phase === 'none') { endGame(null, 'Тулаан олдсонгүй.'); return; }
    if (s.matchId !== G.matchId) return;
    const mi = s.me - 1, oi = 1 - mi;
    G.me = s.me; G.phase = s.phase;
    if (s.opp && s.opp.name !== '?') G.opp = s.opp; else if (G.opp) s.opp = G.opp;
    $('#dg-me-av').textContent = initial(s.myName); $('#dg-me-name').textContent = s.myName; $('#dg-me-class').textContent = s.myClass;
    $('#dg-op-av').textContent = initial(s.opp.name); $('#dg-op-name').textContent = s.opp.name; $('#dg-op-class').textContent = s.opp.class;
    $('#dg-me-score').textContent = s.s[mi]; $('#dg-op-score').textContent = s.s[oi];
    if (s.myPts != null && G.myRk !== s.myPts) { G.myRk = s.myPts; $('#dg-me-rank').innerHTML = rankBadge(s.myPts, true); }
    if (s.opp && s.opp.pts != null && G.opRk !== s.opp.pts) { G.opRk = s.opp.pts; $('#dg-op-rank').innerHTML = rankBadge(s.opp.pts, true); }
    $('#dg-qno').textContent = `${Math.min(s.cur + 1, s.n)}/${s.n}`;
    paintMarks($('#dg-marks-me'), s.marks[mi], s.cur, s.phase, false);
    paintMarks($('#dg-marks-op'), s.marks[oi], s.cur, s.phase, true);

    // Эможи
    for (const e of s.emojis || []) {
      G.since = Math.max(G.since, e.id);
      if (e.p !== s.me) { floatEmoji(e.e, 'opp'); Sound.emoji(); }
    }

    const key = s.matchId + ':' + s.cur;
    const cd = $('#dg-count');
    if (s.phase === 'countdown') {
      const n = Math.max(1, Math.ceil(s.remainMs / 1000));
      cd.hidden = false;
      if (cd.dataset.n !== String(n)) { cd.dataset.n = n; cd.innerHTML = `<b>${n}</b><small>Тулаан эхлэх гэж байна</small>`; Sound.tick(false); }
      return;
    }
    cd.hidden = true; cd.dataset.n = '';
    const myMark = (s.marks[mi] || [])[s.cur] || '';
    const opMark = (s.marks[oi] || [])[s.cur] || '';

    if (s.phase === 'question' || s.phase === 'reveal') {
      if (key !== G.key) newQuestion(s, key);
      if (s.phase === 'question') {
        const dl = performance.now() + s.remainMs;
        if (Math.abs(dl - G.deadline) > 350) G.deadline = dl;
        if (s.myAns >= 0 && !G.answered) { G.answered = true; lockOptions(); }
        $('#dg-opp-state').textContent = opMark ? '✓ Өрсөлдөгч хариулсан' : '';
        setQm('#dg-qm-me', myMark);
      }
      if (s.phase === 'reveal' && G.revealKey !== key) doReveal(s, key, myMark, opMark);
    }
    if (s.phase === 'finished') endGame(s);
  }

  function newQuestion(s, key) {
    G.key = key; G.answered = false; G.choice = -1;
    const q = s.q;
    G.text = decode(q.t, q.k);
    G.opts = q.o.map((o) => decode(o, q.k));
    const [ic, col] = catStyle(q.cat);
    document.documentElement.style.setProperty('--cat', col);
    $('#dg-cat-ic').textContent = ic; $('#dg-cat-name').textContent = q.cat;
    $('#dg-qnum').textContent = s.cur + 1;
    setQm('#dg-qm-me', ''); setQm('#dg-qm-op', '');
    $('#dg-opp-state').textContent = '';
    paintQ();
    $$('#dg-options .opt').forEach((b, i) => { b.className = 'opt'; b.disabled = s.phase !== 'question'; b.style.setProperty('--i', i); });
    animateIn($('#dg-qcard'), $$('#dg-options .opt'));
    G.deadline = performance.now() + (s.phase === 'question' ? s.remainMs : 0);
    runTimer();
  }
  function paintQ() {
    if (!G || !G.text) return;
    drawText($('#dg-canvas'), G.text, { size: window.innerWidth < 420 ? 23 : 27, min: 14, noise: true });
    $$('#dg-options .opt').forEach((btn, i) => drawText(btn.querySelector('canvas'), G.opts[i], { size: 18, min: 12, weight: 800, align: 'left' }));
  }
  function runTimer() {
    cancelAnimationFrame(G.raf);
    const fill = $('#dg-timefill'), num = $('#dg-timenum'), bar = $('#dg-timebar');
    let lastSec = null;
    const loop = () => {
      if (!G || G.phase === 'finished') return;
      const left = Math.max(0, G.deadline - performance.now());
      const frac = left / 15000;
      fill.style.transform = `scaleX(${Math.min(1, frac)})`;
      const sec = Math.ceil(left / 1000);
      num.textContent = sec;
      bar.classList.toggle('warn', frac < 0.5 && frac >= 0.25);
      bar.classList.toggle('danger', frac < 0.25);
      if (sec <= 3 && sec > 0 && sec !== lastSec && !G.answered && G.phase === 'question') Sound.tick(true);
      lastSec = sec;
      if (left > 0 && G.phase === 'question') G.raf = requestAnimationFrame(loop);
    };
    loop();
  }
  function lockOptions() { $$('#dg-options .opt').forEach((b) => (b.disabled = true)); }
  function setQm(sel, m) { const el = $(sel); el.className = 'qm' + (m ? ' ' + (markCls[m] || '') : ''); }

  function doReveal(s, key, myMark, opMark) {
    G.revealKey = key;
    cancelAnimationFrame(G.raf);
    $('#dg-timefill').style.transform = 'scaleX(0)';
    $$('#dg-options .opt').forEach((b, i) => {
      b.disabled = true;
      b.classList.remove('pending');
      if (i === s.correct) b.classList.add('correct');
      else if (i === G.choice) b.classList.add('wrong');
      else b.classList.add('dim');
    });
    setQm('#dg-qm-me', myMark || '-'); setQm('#dg-qm-op', opMark || '-');
    const txt = { G: '🟩 Өрсөлдөгч түрүүлж зөв', Y: '🟨 Өрсөлдөгч хоцорч зөв', R: '🟥 Өрсөлдөгч буруу', '-': '⏱ Өрсөлдөгч хариулаагүй', '': '' };
    $('#dg-opp-state').textContent = txt[opMark || '-'];
  }

  async function answer(i) {
    if (!G || G.answered || G.phase !== 'question') return;
    G.answered = true; G.choice = i;
    lockOptions();
    const btn = $$('#dg-options .opt')[i];
    btn.classList.add('pending');
    try {
      const r = await rpc('duel_answer', { p_token: tok(), p_choice: i });
      btn.classList.remove('pending');
      if (r.mark) {
        setQm('#dg-qm-me', r.mark);
        if (r.mark === 'R') { btn.classList.add('wrong'); Sound.wrong(); vibrate([60, 40, 90]); }
        else { btn.classList.add(r.mark === 'G' ? 'win-g' : 'win-y'); burst(btn, r.mark === 'G' ? '#4ade80' : '#fde047'); Sound.correct(); vibrate(25); flash(r.mark === 'G' ? '+10 🟩 Түрүүллээ!' : '+5 🟨'); }
      }
    } catch (ex) { btn.classList.remove('pending'); toast(ex.message, true); }
    poll();
  }
  function flash(text) {
    const el = document.createElement('div'); el.className = 'duel-flash'; el.textContent = text;
    $('#duel-game').appendChild(el); setTimeout(() => el.remove(), 1100);
  }
  $('#dg-options').addEventListener('click', (e) => { const b = e.target.closest('.opt'); if (b && !b.disabled) answer(Number(b.dataset.i)); });

  // Эможи
  function floatEmoji(em, side) {
    const src = $(side === 'me' ? '#dg-me-name' : '#dg-op-name');
    const r = (src.offsetParent ? src : $(side === 'me' ? '#dg-me-bar' : '#dg-op-bar')).getBoundingClientRect();
    const el = document.createElement('span');
    el.className = 'f-emoji ' + side; el.textContent = em;
    el.style.left = Math.round(r.left + Math.min(r.width, 120) / 2) + 'px';
    el.style.top = Math.round(r.top + r.height / 2) + 'px';
    el.style.setProperty('--dx', (Math.random() * 70 - 35) + 'px');
    $('#dg-emoji-layer').appendChild(el);
    const bar = $(side === 'me' ? '#dg-me-bar' : '#dg-op-bar');
    bar.classList.remove('emo'); void bar.offsetWidth; bar.classList.add('emo');
    setTimeout(() => el.remove(), 2200);
  }
  let lastEmoji = 0;
  $('#dg-emojis').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !G || !tok() || Date.now() - lastEmoji < 700) return;
    lastEmoji = Date.now();
    floatEmoji(b.textContent, 'me');
    rpc('duel_emoji', { p_token: tok(), p_emoji: b.textContent }).catch(() => {});
  });

  // Өөр апп руу шилжвэл тухайн асуулт улаан болно
  let blurred = false;
  document.addEventListener('visibilitychange', () => {
    if (!G || !$('#duel-game').classList.contains('active')) return;
    if (document.hidden) {
      if (G.phase === 'question' && !G.answered) { G.answered = true; blurred = true; lockOptions(); rpc('duel_blur', { p_token: tok() }).catch(() => {}); }
    } else {
      if (blurred) { blurred = false; toast('Өөр цонх руу шилжсэн тул энэ асуулт 🟥 боллоо.', true); }
      poll();
    }
  });
  window.addEventListener('resize', () => { if (G && G.text) paintQ(); });
  window.addEventListener('pagehide', () => {
    if (!G || !tok()) return;
    const C = window.SORIL_CONFIG || {}, key = C.SUPABASE_KEY;
    const hd = { 'content-type': 'application/json', apikey: key };
    if (key && !/^sb_/.test(key)) hd.Authorization = 'Bearer ' + key;
    try { fetch(C.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/rpc/duel_quit', { method: 'POST', keepalive: true, headers: hd, body: JSON.stringify({ p_token: tok() }) }); } catch {}
  });

  $('#dg-quit').addEventListener('click', async () => {
    if (!G) return;
    if (!confirm('Тулаанаас гарах уу? Өрсөлдөгч тань ялагч болно.')) return;
    const g = G; G = null; clearTimeout(g.timer); cancelAnimationFrame(g.raf);
    Sound.stopMusic();
    try { await rpcOnce('duel_quit', { p_token: tok() }); } catch {}
    if (await rejoin()) enterLobby(); else open();
  });

  // ───── Үр дүн ─────
  function endGame(s, msg) {
    if (!G) return;
    if (s && (s.ended === 'left' || s.ended === 'quit') && s.winner === s.me && !G.leftShown) {
      G.leftShown = true; G.phase = 'finished'; clearTimeout(G.timer); cancelAnimationFrame(G.raf); lockOptions();
      const cd = $('#dg-count'); cd.hidden = false; cd.dataset.n = '';
      cd.classList.add('left'); cd.innerHTML = '<div class="left-card"><b class="left-ic">🚪</b><p>Өрсөлдөгч тоглоомноос гарлаа</p><small>Та ялагч боллоо 🏆</small></div>';
      Sound.gameOver(); vibrate([80, 60, 80]);
      setTimeout(() => endGame(s), 2200);
      return;
    }
    const g = G; G = null;
    if (s && g.opp && (!s.opp || s.opp.name === '?')) s.opp = g.opp;
    clearTimeout(g.timer); cancelAnimationFrame(g.raf);
    Sound.stopMusic();
    $('#dg-count').hidden = true; $('#dg-count').classList.remove('left');
    if (!s) { toast(msg || 'Тулаан дууслаа.', true); rejoin().then(() => show('home')); return; }
    const mi = s.me - 1, oi = 1 - mi;
    const win = s.winner === s.me, tie = s.winner === 0;
    $('#dr-banner').textContent = tie ? '🤝' : win ? '🏆' : '💪';
    $('#dr-title').textContent = tie ? 'Тэнцлээ!' : win ? 'Та яллаа!' : 'Энэ удаа ялагдлаа';
    $('#dr-title').className = 'res-title ' + (tie ? '' : win ? 'win' : 'lose');
    $('#dr-reason').textContent = s.ended === 'left' || s.ended === 'quit' ? (win ? '🚪 Өрсөлдөгч тоглоомноос гарлаа — та ялагч боллоо' : s.ended === 'left' ? 'Та холболтоо тасалсан' : 'Та тулаанаас гарсан') : '20 асуулт дууслаа';
    $('#dr-me-av').textContent = initial(s.myName); $('#dr-me-name').textContent = s.myName; $('#dr-me-score').textContent = s.s[mi];
    $('#dr-op-av').textContent = initial(s.opp.name); $('#dr-op-name').textContent = s.opp.name; $('#dr-op-score').textContent = s.s[oi];
    const sum = (m) => { const c = (k) => m.filter((x) => x === k).length; return `🟩${c('G')} 🟨${c('Y')} 🟥${c('R')}`; };
    $('#dr-me-sum').textContent = sum(s.marks[mi]); $('#dr-op-sum').textContent = sum(s.marks[oi]);
    const big = (m) => m.map((x, i) => `<i class="${markCls[x] || 'm'}">${i + 1}</i>`).join('');
    $('#dr-marks-me').innerHTML = big(s.marks[mi]); $('#dr-marks-op').innerHTML = big(s.marks[oi]);
    // Цол: өмнө → одоо
    const res = s.res, box = $('#dr-rank');
    let up = false;
    if (res && res.after != null) {
      const a = rankOf(res.before), b = rankOf(res.after), d = res.after - res.before;
      const why = { early: 'тулаан 10-р асуултаас өмнө тасарсан', limit: 'нэг хүнтэй өдөрт 3-аас олон тулсан', invalid: 'тооцох боломжгүй тулаан' }[res.why] || '';
      box.hidden = false;
      box.style.setProperty('--r1', b.c1); box.style.setProperty('--r2', b.c2);
      box.innerHTML = `<span class="mr-ic">${b.ic}</span><span class="mr-t"><b>${esc(b.name)} <em class="${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? '+' + d : d < 0 ? d : '±0'}</em></b>`
        + `<small>${res.counted ? `${b.pts} оноо${b.next ? ` · ${b.next.ic} ${esc(b.next.name)} хүртэл ${b.next.min - b.pts}` : ' · Дээд цол'}` : `⚠️ Цолд тооцогдсонгүй: ${why}`}</small>`
        + `<span class="mr-bar"><i style="transform:scaleX(${b.frac.toFixed(3)})"></i></span></span>`;
      up = res.counted && b.i > a.i;
      if (up) setTimeout(() => rankUp(res.before, res.after), 1400);
    } else box.hidden = true;
    show('duel-result');
    if (win) { if (!up) Sound.fanfare(); confetti(); } else if (tie) Sound.correct(); else Sound.gameOver();
  }
  function confetti() {
    const box = $('#d-confetti'); box.innerHTML = '';
    const cols = ['#22d3ee', '#7c5cff', '#ff4fa3', '#fbbf24', '#4ade80'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('i');
      c.style.left = Math.random() * 100 + '%'; c.style.background = cols[i % cols.length];
      c.style.animationDuration = 2 + Math.random() * 2 + 's'; c.style.animationDelay = Math.random() * 0.6 + 's';
      box.appendChild(c);
    }
    setTimeout(() => (box.innerHTML = ''), 5000);
  }
  $('#dr-again').addEventListener('click', async () => {
    if (P.me) enterLobby();
    else if (await rejoin()) enterLobby();
    else open();
  });

  window.SorilDuel = { open, startGame };
})();
