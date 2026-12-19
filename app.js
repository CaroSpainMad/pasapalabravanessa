'use strict';
/* PASAPALABRA CON SUPERTÍA VANESSA  —  lógica del juego */
(() => {
  const LETRAS = 'ABCDEFGHIJLMNÑOPQRSTUVXYZ'.split('');
  const NOMBRE_LETRA = { A: 'a', B: 'be', C: 'ce', D: 'de', E: 'e', F: 'efe', G: 'ge', H: 'hache', I: 'i', J: 'jota', L: 'ele', M: 'eme', N: 'ene', 'Ñ': 'eñe', O: 'o', P: 'pe', Q: 'cu', R: 'erre', S: 'ese', T: 'te', U: 'u', V: 'uve', X: 'equis', Y: 'ye', Z: 'zeta' };
  const VERSION = '1.0';
  const $app = document.getElementById('app');

  /* ids estables (según el contenido) para que el "ya visto" no se rompa al actualizar el banco */
  const hash = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  const idBanco = b => 'b' + hash(b.l + '|' + b.q);
  const prepararBanco = () => BANCO.forEach(b => { b.id = idBanco(b); });
  const bancoFirma = items => hash(JSON.stringify(items.map(b => [b.l, b.c || '', b.t, b.n, b.q, b.a, b.alt || []])));
  let bancoVersion = typeof BANCO_VERSION !== 'undefined' ? BANCO_VERSION : 1;
  function validarBanco(items) {
    if (!Array.isArray(items) || items.length < 100) return false;
    const bien = items.every(b => b && LETRAS.includes(b.l) && ['e', 'c'].includes(b.t) && [1, 2, 3].includes(b.n) && typeof b.q === 'string' && b.q.length > 5 && typeof b.a === 'string' && b.a);
    return bien && LETRAS.every(L => [1, 2, 3].every(n => items.filter(b => b.l === L && b.n === n).length >= 2));
  }

  /* ---------- almacenamiento (con tolerancia a fallos) ---------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem('ppv_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ppv_' + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } }
  };
  // temas de las preguntas (se muestran en la tarjeta y en las estadísticas)
  const TEMAS = [['cole', '📚', 'Cultura general'], ['nat', '🦋', 'Naturaleza'], ['geo', '🌍', 'Geografía'], ['gim', '🎀', 'Gimnasia rítmica'],
    ['dep', '🏅', 'Deportes'], ['cine', '🎬', 'Cine y cuentos'], ['mus', '🎵', 'Música'], ['cuerpo', '🫀', 'Cuerpo humano'],
    ['mat', '➗', 'Matemáticas'], ['his', '🏛️', 'Historia'], ['art', '🎨', 'Arte y letras'], ['jue', '🎮', 'Videojuegos'], ['ing', '🇬🇧', 'Inglés'], ['opo', '⚖️', 'Oposiciones'], ['nav', '🎄', 'Navidad']];
  const PESO_NAV = 3; // las preguntas de Navidad salen más a menudo (pon 1 para quitarles el protagonismo)
  const NIVELES = [[1, 'Chispa', 'Nivel 1'], [2, 'Cometa', 'Nivel 2'], [3, 'Súper', 'Nivel 3']];
  const nivelTxt = n => { const x = NIVELES.find(v => v[0] === n); return x ? x[2] + ' · ' + x[1] : 'Todos los niveles'; };
  const JUG = [0, 1, 2];
  const DEFAULTS = { names: ['Ángela', 'Daniel', 'Vanessa'], levels: [1, 2, 3], juega: [true, true, true], time: 180, first: 'random', sound: true, voice: true };
  let cfg = Object.assign({}, DEFAULTS, store.get('cfg', {}));
  ['names', 'levels', 'juega'].forEach(k => { if (!Array.isArray(cfg[k]) || cfg[k].length !== 3) cfg[k] = DEFAULTS[k].slice(); });

  const bancoGuardado = store.get('bank', null);
  if (bancoGuardado && bancoGuardado.v > bancoVersion && validarBanco(bancoGuardado.items)) {
    BANCO.splice(0, BANCO.length, ...bancoGuardado.items);
    bancoVersion = bancoGuardado.v;
  }
  prepararBanco();
  let custom = store.get('custom', []);
  let seen = store.get('seen', {});
  let wins = store.get('wins', {});
  let fallos = store.get('fallos', {});   // preguntas falladas o pasadas, por jugador (para repasar)
  let stats = store.get('stats', {});     // estadísticas por jugador
  if (!fallos || typeof fallos !== 'object') fallos = {};
  if (!stats || typeof stats !== 'object') stats = {};
  const saveCfg = () => store.set('cfg', cfg);

  /* ---------- utilidades ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // minúsculas, sin tildes (pero conservando la ñ), solo letras/números/espacios
  const fold = s => String(s == null ? '' : s).toLowerCase().replace(/ñ/g, '\u0001').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\u0001/g, 'ñ').replace(/[^a-zñ0-9]+/g, ' ').trim();
  const key = s => fold(s).replace(/^(el|la|los|las|un|una|le|les|l|des|une|the|an|a)\s+/, '').replace(/\s+/g, '');
  const fmt = sec => { sec = Math.max(0, Math.ceil(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };

  function lev(a, b) {
    const m = a.length, n = b.length;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }

  function checkAnswer(q, input) {
    const k = key(input);
    if (!k) return false;
    const list = [q.a].concat(q.alt || []).map(key);
    if (list.includes(k)) return true;
    // respuestas numéricas (cálculo): sin tolerancia, porque «sesenta» y «setenta» difieren en una sola letra
    if (list.some(x => /^\d+$/.test(x))) return false;
    // pequeña tolerancia a una errata en palabras largas
    if (k.length >= 7) return list.some(x => x.length >= 7 && Math.abs(x.length - k.length) <= 1 && lev(x, k) <= 1);
    return false;
  }

  /* ---------- selección de preguntas ---------- */
  function candidates(L, level, used) {
    const list = [];
    for (const b of BANCO) if (b.l === L && b.n === level) list.push({ q: b, w: b.c === 'gim' ? 2 : b.c === 'nav' ? PESO_NAV : 1 });
    for (const c of custom) if (c.l === L && (!c.n || c.n === level)) list.push({ q: c, w: 4 });
    return list.filter(x => !used.has(x.q.id));
  }

  function pickOne(list) {
    let pool = list.filter(x => !seen[x.q.id]);
    if (!pool.length) { list.forEach(x => delete seen[x.q.id]); pool = list; }
    let r = Math.random() * pool.reduce((s, x) => s + x.w, 0);
    for (const x of pool) { r -= x.w; if (r <= 0) return x.q; }
    return pool[pool.length - 1].q;
  }

  function mentions(q, other) {
    const text = ' ' + fold(q.q) + ' ';
    const answers = [[other.a, 3]].concat((other.alt || []).map(a => [a, 5]));
    return answers.some(([a, min]) => { const f = fold(a); return f.length >= min && text.includes(' ' + f + ' '); });
  }
  const conflict = (a, b) => mentions(a, b) || mentions(b, a);

  /* ---------- rosco: una pregunta por letra, sin repetir hasta agotar las de esa letra ---------- */
  const temaDe = q => (/^c/.test(q.id) ? 'propia' : (q.c || 'cole'));
  function buildRosco(level, used) {
    const cands = LETRAS.map(L => candidates(L, level, used));
    const picks = cands.map(c => pickOne(c));
    // si la definición de una letra revela la respuesta de otra, se cambia por otra pregunta
    for (let pass = 0; pass < 8; pass++) {
      let changed = false;
      for (let i = 0; i < picks.length; i++) {
        if (!picks.some((p, j) => j !== i && conflict(picks[i], p))) continue;
        const libres = cands[i].filter(x => x.q.id !== picks[i].id && !picks.some((p, j) => j !== i && conflict(x.q, p)));
        if (libres.length) { picks[i] = pickOne(libres); changed = true; }
      }
      if (!changed) break;
    }
    picks.forEach(q => { seen[q.id] = true; });
    store.set('seen', seen);
    return picks.map((q, i) => ({ L: LETRAS[i], q, st: 'pend' }));
  }

  /* ---------- sonido y voz ---------- */
  let actx = null;
  function audioUnlock() {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { actx = null; }
    try { if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (e) { /* nada */ }
  }
  function tone(freq, dur, type = 'sine', vol = 0.18, delay = 0, slideTo = null) {
    if (!cfg.sound || !actx) return;
    try {
      const t0 = actx.currentTime + delay;
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(t0); o.stop(t0 + dur + 0.05);
    } catch (e) { /* nada */ }
  }
  const sfx = {
    ok() { tone(660, .12, 'triangle', .2); tone(880, .12, 'triangle', .2, .1); tone(1175, .22, 'triangle', .2, .2); },
    ko() { tone(220, .35, 'sawtooth', .13, 0, 90); },
    pass() { tone(520, .09, 'triangle', .15); tone(390, .09, 'triangle', .15, .08); },
    tick() { tone(1000, .04, 'square', .05); },
    end() { [523, 440, 349, 262].forEach((f, i) => tone(f, .22, 'triangle', .2, i * .18)); },
    win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, .2, 'triangle', .2, i * .13)); }
  };

  let voz = null;
  function elegirVoz() {
    try {
      const vs = speechSynthesis.getVoices();
      voz = vs.find(v => /^es[-_]ES/i.test(v.lang)) || vs.find(v => /^es/i.test(v.lang)) || null;
    } catch (e) { voz = null; }
  }
  try { if (window.speechSynthesis) { elegirVoz(); speechSynthesis.addEventListener('voiceschanged', elegirVoz); } } catch (e) { /* nada */ }
  function vozDe(idioma) {
    try { return speechSynthesis.getVoices().find(v => new RegExp('^' + idioma, 'i').test(v.lang)) || null; } catch (e) { return null; }
  }
  function speak(text, force) {
    if (!window.speechSynthesis || (!cfg.voice && !force)) return;
    try {
      speechSynthesis.cancel();
      // preguntas de traducción: la palabra extranjera se lee con la voz de su idioma
      const m = text.match(/^([\s\S]*Del (inglés) al castellano: )«([^»]+)»([\s\S]*)$/);
      const partes = m
        ? [[m[1], null], [m[3], 'en'], [m[4], null]]
        : [[text, null]];
      partes.forEach(([t, idioma]) => {
        if (!t || !t.trim()) return;
        const u = new SpeechSynthesisUtterance(t);
        const v = idioma ? vozDe(idioma) : voz;
        u.lang = v ? v.lang : (idioma === 'en' ? 'en-GB' : 'es-ES'); if (v) u.voice = v;
        u.rate = 0.95; u.pitch = 1.05;
        speechSynthesis.speak(u);
      });
    } catch (e) { /* nada */ }
  }
  const stopSpeech = () => { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* nada */ } };

  function confetti() {
    const wrap = document.createElement('div');
    wrap.className = 'confetti';
    const cols = ['#d62f45', '#ffc83a', '#1f9d5b', '#ffffff', '#e8742f', '#3b78d8'];
    for (let i = 0; i < 80; i++) {
      const s = document.createElement('i');
      s.style.left = Math.random() * 100 + '%';
      s.style.background = cols[i % cols.length];
      s.style.animationDelay = Math.random() * 1.2 + 's';
      s.style.animationDuration = 2.4 + Math.random() * 2 + 's';
      s.style.transform = 'rotate(' + Math.random() * 360 + 'deg)';
      wrap.appendChild(s);
    }
    document.body.appendChild(wrap);
    setTimeout(() => wrap.remove(), 6000);
  }

  let wakeLock = null;
  async function keepAwake(on) {
    try {
      if (on && navigator.wakeLock) wakeLock = await navigator.wakeLock.request('screen');
      else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch (e) { wakeLock = null; }
  }

  /* ---------- tamaño del rosco / altura útil (teclado) ---------- */
  function fit() {
    const vw = window.innerWidth;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const root = document.documentElement;
    root.style.setProperty('--vh', vh / 100 + 'px');
    const land = vw > vh * 1.15;
    const compact = !land && vh < 700; // móvil en vertical con el teclado abierto
    document.body.classList.toggle('land', land);
    document.body.classList.toggle('compact', compact);
    let s;
    if (land) s = Math.min(vh - 140, vw * 0.48 - 30);
    else if (compact) {
      // el rosco ocupa todo el hueco que dejan la cabecera y el panel de la pregunta (que en este modo tiene altura fija)
      const stage = document.querySelector('.game:not(.repaso) .stage'), panel = stage && stage.querySelector('.panel');
      if (stage && panel) {
        const cs = getComputedStyle(stage);
        const libre = stage.clientHeight - parseFloat(cs.paddingTop) - (parseFloat(cs.rowGap) || 6) - panel.offsetHeight - 4;
        s = Math.min(vw - 24, libre);
      } else s = vw - 40;
    } else s = Math.min(vw - 40, vh - 375);
    s = Math.max(compact ? 120 : 130, Math.min(s, 520));
    root.style.setProperty('--rs', s + 'px');
  }
  window.addEventListener('resize', fit);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { fit(); if (cur === 'game') window.scrollTo(0, 0); });
  fit();

  /* ---------- pantallas ---------- */
  let cur = 'home';
  let G = null;   // partida
  let T = null;   // turno en curso
  let deferredInstall = null;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;

  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; if (cur === 'home') renderHome(); });
  window.addEventListener('appinstalled', () => { deferredInstall = null; if (cur === 'home') renderHome(); });

  function setScreen(name, html) {
    cur = name;
    document.querySelectorAll('.confetti').forEach(c => c.remove());
    $app.innerHTML = html;
    window.scrollTo(0, 0);
  }

  const nameOf = p => cfg.names[p] || ('Jugador ' + (p + 1));

  /* ---------- fotos de los jugadores (se guardan solo en este dispositivo) ---------- */
  let photos = store.get('photos', {});
  if (!photos || typeof photos !== 'object') photos = {};
  const foto = p => (typeof photos[p] === 'string' && photos[p].startsWith('data:image/')) ? photos[p] : null;
  // con foto: círculo con la imagen; sin foto: solo en «Preparar el duelo» se muestra el nombre completo (en el resto ya aparece escrito al lado)
  const avatarHTML = (p, size) => foto(p)
    ? `<span class="avatar ${size || ''}"><img src="${foto(p)}" alt=""></span>`
    : (size === 'lg' ? `<span class="avatar lg nofoto">${esc(nameOf(p))}</span>` : '');
  function procesarFoto(file, p) {
    if (!file || !/^image\//.test(file.type)) return;
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const lado = Math.min(img.width, img.height), c = document.createElement('canvas');
        c.width = c.height = 256;
        c.getContext('2d').drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 256, 256);
        photos[p] = c.toDataURL('image/jpeg', 0.82);
        store.set('photos', photos);
        if (cur === 'setup') renderSetup();
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }

  const pos = (i, r) => { const a = (-90 + i * 360 / LETRAS.length) * Math.PI / 180; return `left:${(50 + r * Math.cos(a)).toFixed(2)}%;top:${(50 + r * Math.sin(a)).toFixed(2)}%`; };
  function ringHTML() {
    return LETRAS.map((L, i) => `<span class="bead c${i % 5}" style="${pos(i, 44.5)};animation-delay:${(i * 0.05).toFixed(2)}s">${L}</span>`).join('');
  }
  const activos = () => JUG.filter(p => cfg.juega[p]);
  const marca = `<header class="brand"><span class="felices">🎄 ¡Felices fiestas! 🎄</span><span class="kick">Pasapalabra con</span><h1><em>super</em>Tía <span>Vanessa</span></h1>
    <svg class="lazo" viewBox="0 0 320 36" aria-hidden="true"><path d="M6 24 C40 2 70 2 92 18 S140 36 164 18 S196 0 200 16 S186 32 182 18 S214 6 244 18 S290 28 314 8"/></svg></header>`;

  function renderHome() {
    stopAll();
    const hayW = JUG.some(p => wins[nameOf(p)]);
    const marcador = hayW ? `<p class="record">🏆 Victorias: ${JUG.map(p => `<b class="t${p}">${esc(nameOf(p))}</b> ${wins[nameOf(p)] || 0}`).join(' · ')}</p>` : '';
    let instalar = '';
    if (!isStandalone) {
      if (deferredInstall) instalar = `<button class="btn small" data-act="install">📲 Instalar en este dispositivo</button>`;
      else if (isIOS) instalar = `<p class="hint">📲 Para instalarla: toca <b>Compartir</b> y luego <b>Añadir a pantalla de inicio</b>.</p>`;
    }
    setScreen('home', `
      <main class="screen home">
        ${marca}
        <div class="logo-ring">${ringHTML()}<button class="play" data-act="setup"><span aria-hidden="true">🎄</span>¡JUGAR!</button></div>
        <div class="team">${JUG.map(p => `<div class="member t${p}">${foto(p) ? avatarHTML(p, 'md') : `<span class="avatar md ini">${esc(nameOf(p).charAt(0))}</span>`}<b>${esc(nameOf(p))}</b></div>`).join('')}</div>
        ${marcador}
        <div class="row">
          <button class="btn" data-act="editor">✏️ Mis preguntas${custom.length ? ' (' + custom.length + ')' : ''}</button>
          <button class="btn" data-act="help">❓ Cómo se juega</button>
        </div>
        <div class="row">
          <button class="btn" data-act="stats">📊 Estadísticas</button>
          ${nFallos() ? `<button class="btn" data-act="hub">🔁 Repasar fallos (${nFallos()})</button>` : ''}
        </div>
        <div class="row">
          <button class="btn small" data-act="toggleSound">${cfg.sound ? '🔊 Sonidos: sí' : '🔇 Sonidos: no'}</button>
          <button class="btn small" data-act="toggleVoice">${cfg.voice ? '🗣️ Voz: sí' : '🤐 Voz: no'}</button>
        </div>
        <div class="update">
          <button class="btn small" data-act="updateBank">🔄 Actualizar preguntas</button>
          <p class="msg" id="upMsg" role="status"></p>
        </div>
        ${instalar}
        <p class="foot" id="bankInfo">Juego familiar inspirado en el rosco de palabras · versión ${VERSION} · ${BANCO.length} preguntas</p>
      </main>`);
  }

  function seg(items, selected, act, extra) {
    return `<div class="seg">${items.map(([v, label]) => `<button type="button" class="${String(v) === String(selected) ? 'on' : ''}" data-act="${act}" data-v="${esc(v)}" ${extra || ''}>${label}</button>`).join('')}</div>`;
  }

  function renderSetup() {
    const lvl = NIVELES.map(([v, nom, n]) => [v, `${nom}<small>${n}</small>`]);
    const card = p => `
      <section class="card player t${p} ${cfg.juega[p] ? '' : 'off'}">
        <div class="phead">
          <input id="nm${p}" class="txt" aria-label="Nombre del jugador ${p + 1}" data-name="${p}" maxlength="12" value="${esc(cfg.names[p])}" autocomplete="off">
          <button type="button" class="switch ${cfg.juega[p] ? 'on' : ''}" data-act="juega" data-p="${p}" aria-pressed="${cfg.juega[p]}">${cfg.juega[p] ? '✓ Juega' : 'No juega'}</button>
        </div>
        ${cfg.juega[p] ? `<div class="fotorow">
          ${avatarHTML(p, 'lg')}
          <div class="fotobtns">
            <label class="btn small" for="pc${p}">📷 Hacer foto</label>
            <label class="btn small" for="ph${p}">🖼️ Galería</label>
            ${foto(p) ? `<button type="button" class="btn small" data-act="quitarFoto" data-p="${p}">Quitar</button>` : ''}
          </div>
          <input id="pc${p}" type="file" accept="image/*" capture="user" data-foto="${p}" class="vh">
          <input id="ph${p}" type="file" accept="image/*" data-foto="${p}" class="vh">
        </div>
        ${seg(lvl, cfg.levels[p], 'level', `data-p="${p}"`)}` : ''}
      </section>`;
    const quien = [['random', '🎲 Al azar']].concat(activos().map(p => [p, esc(nameOf(p))]));
    setScreen('setup', `
      <main class="screen setup">
        <h2>¿Quién juega hoy?</h2>
        ${JUG.map(card).join('')}
        <section class="card">
          <span class="lbl">Tiempo para cada rosco</span>
          ${seg([[150, '2:30'], [180, '3:00'], [240, '4:00'], [300, '5:00']], cfg.time, 'time')}
          <span class="lbl">¿Quién empieza?</span>
          ${seg(quien, cfg.first, 'first')}
        </section>
        <div class="row">
          <button class="btn" data-act="home">← Volver</button>
          <button class="btn big primary" data-act="start">¡A JUGAR!</button>
        </div>
      </main>`);
  }

  function renderHelp() {
    setScreen('help', `
      <main class="screen help">
        <h2>Cómo se juega</h2>
        <section class="card text">
          <p>⭐ Pueden jugar <b>uno, dos o tres</b>. Cada nivel tiene sus propias preguntas, así que la partida está igualada.</p>
          <p>🎯 Cada jugador tiene su <b>rosco de 25 letras</b> y su <b>propio reloj</b>, que solo corre mientras juega.</p>
          <p>🗣️ Se lee una definición. Escribe la palabra que <b>empieza por</b> esa letra (o la que la <b>contiene</b>, cuando lo diga). No hace falta poner tildes.</p>
          <p>✅ Si aciertas, la letra se pone <b style="color:var(--green)">verde</b>. ❌ Si fallas, se pone <b style="color:var(--red)">roja</b>, no se puede repetir y <b>el turno pasa al siguiente</b>.</p>
          <p>⏭️ ¿No lo sabes? Pulsa <b>PASAPALABRA</b> (o escribe «pasapalabra»): la letra queda para más tarde y <b>el turno pasa al siguiente, que continúa donde lo dejó</b>.</p>
          <p>⏱️ Si a uno se le acaba el tiempo o completa su rosco, los demás siguen hasta terminar el suyo.</p>
          <p>🏆 Gana quien tenga <b>más aciertos</b>. Si empatan, gana quien tenga menos fallos.</p>
          <p>🔄 En la pantalla de inicio, <b>Actualizar preguntas</b> descarga las preguntas nuevas cuando se hayan añadido (hace falta internet).</p>
          <p>📷 En <b>¿Quién juega hoy?</b> cada jugador puede poner su <b>foto</b> (de la galería o con la cámara). Se queda solo en este dispositivo.</p>
          <p>✏️ En <b>Mis preguntas</b> podéis inventar vuestras propias definiciones: aparecerán en el rosco con preferencia.</p>
        </section>
        <section class="card text">
          <p>📲 <b>Instalarla como una app</b>${isStandalone ? ' (¡ya la tenéis instalada!)' : ''}: así se abre a pantalla completa y funciona también sin internet.</p>
          <details ${isIOS ? 'open' : ''}><summary><b>🍎 iPhone o iPad</b> (hay que usar <b>Safari</b>)</summary>
            <ol>
              <li>Abre la dirección de la app en <b>Safari</b> (el navegador azul con la brújula).</li>
              <li>Toca el botón <b>Compartir</b>: el cuadrado con una flecha hacia arriba (abajo en el iPhone, arriba en el iPad).</li>
              <li>Desliza hacia abajo en el menú y toca <b>Añadir a pantalla de inicio</b>.</li>
              <li>Toca <b>Añadir</b> (arriba a la derecha). Aparecerá el icono en tu pantalla de inicio.</li>
            </ol>
          </details>
          <details ${!isIOS ? 'open' : ''}><summary><b>🤖 Android</b> (con <b>Chrome</b>)</summary>
            <ol>
              <li>Abre la dirección de la app en <b>Chrome</b>.</li>
              <li>Toca los <b>tres puntos ⋮</b> de arriba a la derecha.</li>
              <li>Elige <b>Instalar aplicación</b> (en algunos móviles pone <b>Añadir a pantalla de inicio</b>).</li>
              <li>Confirma con <b>Instalar</b>. El icono aparecerá en tu pantalla de inicio y en el cajón de aplicaciones.</li>
            </ol>
          </details>
          <p class="hint">Si no ves la opción, recarga la página y espera unos segundos; en el ordenador, Chrome y Edge muestran un icono de instalar en la barra de direcciones.</p>
        </section>
        <button class="btn primary" data-act="home">¡Entendido!</button>
      </main>`);
  }

  /* ---------- editor de preguntas propias ---------- */
  let edMsg = '';
  let edOk = false;
  function renderEditor(keepForm) {
    const form = keepForm ? {
      l: document.getElementById('edL')?.value, t: document.getElementById('edT')?.value, n: document.getElementById('edN')?.value,
      q: document.getElementById('edQ')?.value, a: document.getElementById('edA')?.value, alt: document.getElementById('edAlt')?.value
    } : {};
    const opt = (vals, sel) => vals.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${l}</option>`).join('');
    const sorted = custom.slice().sort((x, y) => LETRAS.indexOf(x.l) - LETRAS.indexOf(y.l));
    const lista = sorted.length ? sorted.map(c => `
      <li>
        <span class="badge">${esc(c.l)}</span>
        <div class="li-body"><p>${c.t === 'c' ? '<i>Contiene la ' + esc(c.l) + ':</i> ' : ''}${esc(c.q)}</p><p class="ans">➜ ${esc(c.a)} <small>· ${nivelTxt(c.n)}</small></p></div>
        <button class="btn tiny danger" data-act="del" data-id="${esc(c.id)}" aria-label="Borrar">🗑️</button>
      </li>`).join('') : '<li class="empty">Todavía no hay preguntas propias. ¡Inventad la primera!</li>';
    setScreen('editor', `
      <main class="screen editor">
        <h2>Mis preguntas</h2>
        <p class="hint">Las preguntas que añadas aquí tienen preferencia sobre las del banco (${BANCO.length} preguntas de serie).</p>
        <form class="card" id="edForm" autocomplete="off">
          <div class="grid2">
            <label class="lbl">Letra<select id="edL" class="txt">${opt(LETRAS.map(L => [L, L]), form.l || 'A')}</select></label>
            <label class="lbl">Tipo<select id="edT" class="txt">${opt([['e', 'Empieza por'], ['c', 'Contiene la']], form.t || 'e')}</select></label>
          </div>
          <label class="lbl">Dificultad<select id="edN" class="txt">${opt([[0, 'Para todos']].concat(NIVELES.map(v => [v[0], nivelTxt(v[0])])), form.n === undefined ? 0 : form.n)}</select></label>
          <label class="lbl">Definición (sin decir la respuesta)<textarea id="edQ" class="txt" rows="3" maxlength="220">${esc(form.q || '')}</textarea></label>
          <label class="lbl">Respuesta<input id="edA" class="txt" maxlength="40" value="${esc(form.a || '')}"></label>
          <label class="lbl">Otras formas válidas (opcional, separadas por comas)<input id="edAlt" class="txt" maxlength="120" value="${esc(form.alt || '')}"></label>
          <p class="msg ${edOk ? 'good' : 'bad'}" id="edMsg">${esc(edMsg)}</p>
          <button class="btn primary" type="submit">Guardar pregunta</button>
        </form>
        <h3>Vuestras preguntas (${custom.length})</h3>
        <ul class="qlist">${lista}</ul>
        <details class="card">
          <summary>Copia de seguridad</summary>
          <p class="hint">Copia este texto para guardar tus preguntas o pasarlas a otro dispositivo. Para importar, pega aquí una copia y pulsa Importar.</p>
          <textarea id="edBackup" class="txt mono" rows="4">${esc(custom.length ? JSON.stringify(custom) : '')}</textarea>
          <div class="row"><button class="btn small" type="button" data-act="copyBackup">Copiar</button><button class="btn small" type="button" data-act="importBackup">Importar</button></div>
          <p class="msg" id="edBkMsg"></p>
        </details>
        <button class="btn" data-act="home">← Volver</button>
      </main>`);
    edMsg = ''; edOk = false;
  }

  function guardarPregunta() {
    const L = document.getElementById('edL').value, t = document.getElementById('edT').value;
    const n = [1, 2, 3].find(v => v === parseInt(document.getElementById('edN').value, 10)) || 0;
    const q = document.getElementById('edQ').value.trim().replace(/\s+/g, ' ');
    const a = document.getElementById('edA').value.trim().replace(/\s+/g, ' ');
    const alt = document.getElementById('edAlt').value.split(',').map(s => s.trim()).filter(Boolean);
    const fail = m => { edMsg = m; edOk = false; renderEditor(true); };
    if (q.length < 8) return fail('La definición es demasiado corta.');
    if (!a) return fail('Falta la respuesta.');
    const fa = fold(a).replace(/ /g, ''), fl = L.toLowerCase();
    if (t === 'e' && !fa.startsWith(fl)) return fail(`La respuesta tiene que empezar por la ${L}.`);
    if (t === 'c' && !fa.includes(fl)) return fail(`La respuesta tiene que contener la ${L}.`);
    if (fold(q).split(' ').includes(fold(a))) return fail('La definición no puede contener la respuesta.');
    custom.push({ id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), l: L, t, n, q, a, alt });
    store.set('custom', custom);
    edMsg = '¡Pregunta guardada! ✅'; edOk = true;
    renderEditor(false);
    document.getElementById('edMsg').textContent = '¡Pregunta guardada! ✅';
    document.getElementById('edMsg').className = 'msg good';
  }

  /* ---------- partida ---------- */
  function stopAll() {
    if (T) { clearInterval(T.iv); T.to.forEach(clearTimeout); }
    T = null;
    stopSpeech();
    keepAwake(false);
  }

  function startGame() {
    cfg.names = cfg.names.map((n, i) => (n || '').trim() || ('Jugador ' + (i + 1)));
    JUG.forEach(i => { while (cfg.names.slice(0, i).some(n => key(n) === key(cfg.names[i]))) cfg.names[i] += ' ' + (i + 1); });
    saveCfg();
    audioUnlock();
    const quienes = activos();
    if (!quienes.length) return;
    const ini = cfg.first === 'random' || !quienes.includes(+cfg.first) ? Math.floor(Math.random() * quienes.length) : quienes.indexOf(+cfg.first);
    const order = quienes.slice(ini).concat(quienes.slice(0, ini));
    const used = new Set();
    const pl = [null, null, null];
    order.forEach(p => { const R = buildRosco(cfg.levels[p], used); R.forEach(x => used.add(x.q.id)); pl[p] = { R, idx: -1, left: cfg.time, done: false, reason: null }; });
    G = { order, active: order[0], pl };
    renderIntro();
  }

  // siguiente jugador que aún no ha terminado (distinto del actual); -1 si no queda ninguno
  function siguiente(p) {
    const k = G.order.indexOf(p);
    for (let i = 1; i < G.order.length; i++) { const q = G.order[(k + i) % G.order.length]; if (!G.pl[q].done) return q; }
    return -1;
  }

  function renderIntro() {
    const p = G.active, solo = G.order.length === 1;
    setScreen('intro', `
      <main class="screen intro t${p}">
        <p class="kicker">${solo ? 'Rosco en solitario' : 'Empieza la partida'}</p>
        ${avatarHTML(p, 'xl')}
        <div class="bigname">${esc(nameOf(p))}</div>
        <p class="nivel">${nivelTxt(cfg.levels[p])}</p>
        <section class="card text center">
          <p>Rosco de <b>25 letras</b> y reloj propio de <b>${fmt(cfg.time)}</b>, que solo corre en tu turno.</p>
          ${solo ? '' : '<p>Si fallas o dices <b>PASAPALABRA</b>, el turno pasa al siguiente.</p>'}
          <p class="hint">Dale el dispositivo a ${esc(nameOf(p))}.</p>
        </section>
        <button class="btn big primary" data-act="go">¡EMPEZAR!</button>
      </main>`);
  }

  const cuenta = S => { const ok = S.R.filter(x => x.st === 'ok').length, ko = S.R.filter(x => x.st === 'ko').length; return { ok, ko, rest: S.R.length - ok - ko }; };

  function miniBoard() {
    return G.order.map(p => {
      const S = G.pl[p], c = cuenta(S);
      return `<div class="mb t${p} ${G.active === p ? 'act' : ''}">${foto(p) ? avatarHTML(p, 'md') : ''}<b>${esc(nameOf(p))}</b><span>✓ ${c.ok} · ✗ ${c.ko}</span><span>⏱ ${fmt(S.left)}</span><small>${S.done ? 'ha terminado' : 'quedan ' + c.rest}</small></div>`;
    }).join('');
  }

  function renderRelay(msg) {
    const p = G.active, S = G.pl[p];
    const sub = S.idx < 0 ? 'Empieza su rosco' : 'Continúa donde lo dejó';
    setScreen('relay', `
      <main class="screen intro relay t${p}">
        <p class="kicker">${esc(msg)}</p>
        ${avatarHTML(p, 'xl')}
        <div class="bigname">${esc(nameOf(p))}</div>
        <p class="nivel">${sub}</p>
        <div class="miniboard">${miniBoard()}</div>
        <p class="hint">Pásale el dispositivo a ${esc(nameOf(p))}.</p>
        <button class="btn big primary" data-act="go">¡LISTO!</button>
      </main>`);
  }

  function oppLine() {
    return G.order.filter(o => o !== T.p).map(o => {
      const S = G.pl[o], c = cuenta(S);
      return `<span class="opp t${o}"><b>${esc(nameOf(o))}</b> <b class="s-ok">✓${c.ok}</b> <b class="s-ko">✗${c.ko}</b> ⏱${fmt(S.left)}</span>`;
    }).join('');
  }

  function renderGame() {
    const p = T.p;
    const letters = T.R.map((it, i) => `<span class="letra ${it.st}" id="l${i}" style="${pos(i, 44.5)}">${it.L}</span>`).join('');
    setScreen('game', `
      <main class="screen game t${p}">
        <header class="hud">
          <div class="who">${avatarHTML(p, 'hud')}<b>${esc(nameOf(p))}</b></div>
          <div class="time ${T.left <= 30 ? 'low' : ''}" id="time">${fmt(T.left)}</div>
          <div class="tools">
            <button type="button" data-act="speak" aria-label="Repetir la pregunta en voz alta">🔊</button>
            <button type="button" data-act="mute" id="btnMute" aria-label="Silenciar">${cfg.sound || cfg.voice ? '🔔' : '🔕'}</button>
            <button type="button" data-act="pause" aria-label="Pausa">⏸️</button>
          </div>
        </header>
        <div class="bar"><i id="bar" style="transform:scaleX(${(T.left / cfg.time).toFixed(3)})"></i></div>
        <div class="opps">${oppLine()}</div>
        <section class="stage">
          <div class="rosco" id="rosco">${letters}
            <div class="rcenter"><div class="cl" id="cl"></div><div class="ct" id="ct"></div><div class="cs"><span class="s-ok">✓ <i id="nOk">0</i></span><span class="s-ko">✗ <i id="nKo">0</i></span></div></div>
          </div>
          <div class="panel">
            <div class="qcard" id="qcard"><div class="qtag" id="qtag"></div><p id="qtext"></p></div>
            <form id="af" autocomplete="off">
              <input id="ans" type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="send" aria-label="Tu respuesta" placeholder="Tu respuesta…">
              <button class="btn primary" type="submit">Responder</button>
            </form>
            <button class="btn pasa" type="button" data-act="pasa">⏭️ <span class="pl">PASAPALABRA</span><span class="pc">PASA</span></button>
          </div>
        </section>
        <div class="overlay hidden" id="pauseOv"><div class="card center"><h2>⏸️ Pausa</h2><p>El tiempo está parado.</p><button class="btn big primary" data-act="resume">Seguir jugando</button><button class="btn small" data-act="home">Abandonar la partida</button></div></div>
      </main>`);
    fit();
    updateScore();
    document.getElementById('af').addEventListener('submit', e => { e.preventDefault(); submitAnswer(); });
  }

  const later = (fn, ms) => { const id = setTimeout(fn, ms); T.to.push(id); return id; };

  function playTurn() {
    const p = G.active, S = G.pl[p];
    audioUnlock();
    T = { p, R: S.R, idx: S.idx, busy: false, paused: false, left: S.left, endAt: 0, iv: null, lastSec: null, to: [] };
    renderGame();
    keepAwake(true);
    clockStart();
    nextLetter();
  }

  function clockStart() {
    T.endAt = performance.now() + T.left * 1000;
    clearInterval(T.iv);
    T.iv = setInterval(clockTick, 100);
  }
  function clockPause() { if (!T) return; T.left = Math.max(0, (T.endAt - performance.now()) / 1000); clearInterval(T.iv); }
  function clockResume() { if (!T) return; clockStart(); }
  function clockTick() {
    if (!T) return;
    T.left = Math.max(0, (T.endAt - performance.now()) / 1000);
    const el = document.getElementById('time');
    if (!el) return;
    el.textContent = fmt(T.left);
    el.classList.toggle('low', T.left <= 30);
    const bar = document.getElementById('bar');
    bar.style.transform = 'scaleX(' + Math.max(0, T.left / cfg.time) + ')';
    bar.classList.toggle('low', T.left <= 30);
    const s = Math.ceil(T.left);
    if (T.left <= 10 && s !== T.lastSec && T.left > 0) { T.lastSec = s; sfx.tick(); }
    if (T.left <= 0) endSegment('time');
  }

  function paint(i) {
    const el = document.getElementById('l' + i);
    if (!el) return;
    const st = T.R[i].st;
    el.className = 'letra ' + st + (i === T.idx && !T.busy ? ' cur' : '') + (i === T.idx && T.busy ? ' cur-busy' : '');
  }
  function updateScore() {
    const ok = T.R.filter(x => x.st === 'ok').length, ko = T.R.filter(x => x.st === 'ko').length;
    document.getElementById('nOk').textContent = ok;
    document.getElementById('nKo').textContent = ko;
  }

  function nextLetter() {
    if (!T) return;
    const n = T.R.length;
    const prev = T.idx;
    let found = -1;
    for (let k = 1; k <= n; k++) {
      const i = (prev + k + n) % n;
      if (T.R[i].st === 'pend' || T.R[i].st === 'pass') { found = i; break; }
    }
    if (found < 0) return endSegment('done');
    T.idx = found;
    T.busy = false;
    if (prev >= 0) paint(prev);
    paint(found);
    const it = T.R[found];
    const tag = it.q.t === 'c' ? `Contiene la ${it.L}` : `Con la ${it.L}`;
    document.getElementById('cl').textContent = it.L;
    document.getElementById('ct').textContent = it.q.t === 'c' ? 'Contiene la' : 'Empieza por';
    const tm = TEMAS.find(x => x[0] === it.q.c);
    document.getElementById('qtag').textContent = tag + (tm ? '  ·  ' + tm[1] + ' ' + tm[2] : '');
    document.getElementById('qtext').textContent = it.q.q;
    document.getElementById('qcard').className = 'qcard' + (it.q.q.length > 100 ? ' long' : '');
    const ans = document.getElementById('ans');
    ans.value = ''; ans.readOnly = false;
    if (!T.paused) ans.focus({ preventScroll: true });
    speak((it.q.t === 'c' ? 'Contiene la ' : 'Con la ') + NOMBRE_LETRA[it.L] + '. ' + it.q.q);
  }

  function submitAnswer() {
    if (!T || T.busy || T.paused) return;
    const ans = document.getElementById('ans');
    const v = ans.value;
    if (!v.trim()) { ans.classList.add('shake'); setTimeout(() => ans.classList.remove('shake'), 400); return; }
    if (['pasapalabra', 'pasa', 'pp'].includes(key(v))) return doPass();
    const it = T.R[T.idx];
    const ok = checkAnswer(it.q, v);
    it.st = ok ? 'ok' : 'ko';
    T.busy = true;
    ans.readOnly = true;
    clockPause();
    stopSpeech();
    paint(T.idx); updateScore();
    const card = document.getElementById('qcard');
    if (ok) {
      sfx.ok();
      card.className = 'qcard good';
      document.getElementById('qtag').textContent = '¡Correcto! 🎉';
      document.getElementById('qtext').textContent = it.q.a;
      later(() => { if (!T) return; clockResume(); nextLetter(); }, 800);
    } else {
      sfx.ko();
      card.className = 'qcard bad';
      document.getElementById('qtag').textContent = 'Era… 😅';
      document.getElementById('qtext').textContent = it.q.a;
      later(() => {
        if (!T) return;
        clockResume();
        const quedan = T.R.some(x => x.st === 'pend' || x.st === 'pass');
        // al fallar, el turno pasa al siguiente (si alguien más sigue jugando y quedan letras)
        if (quedan && siguiente(T.p) >= 0) return endSegment('fail');
        nextLetter();
      }, 2300);
    }
  }

  function doPass() {
    if (!T || T.busy || T.paused) return;
    const it = T.R[T.idx];
    it.st = 'pass';
    sfx.pass();
    paint(T.idx);
    if (siguiente(T.p) >= 0) return endSegment('pass');
    nextLetter();
  }

  function doPause() {
    if (!T || T.busy || T.paused) return;
    T.paused = true; clockPause(); stopSpeech();
    document.getElementById('pauseOv').classList.remove('hidden');
  }
  function doResume() {
    if (!T || !T.paused) return;
    T.paused = false;
    document.getElementById('pauseOv').classList.add('hidden');
    clockResume();
    const ans = document.getElementById('ans');
    if (ans) ans.focus({ preventScroll: true });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && cur === 'game') doPause(); });

  function endSegment(reason) {
    if (!T) return;
    clearInterval(T.iv); T.to.forEach(clearTimeout);
    stopSpeech(); keepAwake(false);
    const p = T.p, S = G.pl[p];
    S.idx = T.idx;
    S.left = reason === 'time' ? 0 : Math.max(0, (T.endAt - performance.now()) / 1000);
    T = null;
    if (reason === 'pass' || reason === 'fail') {
      G.active = siguiente(p);
      return renderRelay(reason === 'fail' ? nameOf(p) + ' ha fallado' : nameOf(p) + ' dice «pasapalabra»');
    }
    S.done = true; S.reason = reason;
    const perfect = S.R.every(x => x.st === 'ok');
    const o = siguiente(p);
    if (o < 0) return renderFinal();
    G.active = o;
    renderRelay(reason === 'time' ? '¡Se acabó el tiempo de ' + nameOf(p) + '!' : (perfect ? '¡' + nameOf(p) + ' ha hecho el rosco perfecto!' : nameOf(p) + ' ha completado su rosco'));
    if (reason === 'time') sfx.end(); else if (perfect) { sfx.win(); confetti(); } else sfx.ok();
  }

  function resumen(p) {
    const S = G.pl[p];
    return Object.assign(cuenta(S), { left: S.reason === 'done' ? Math.ceil(S.left) : 0 });
  }

  function registrarPartida(win) {
    const multi = G.order.length > 1;
    G.order.forEach(p => {
      const n = nameOf(p), S = G.pl[p];
      const st = stats[n] = stats[n] || { g: 0, w: 0, e: 0, ok: 0, ko: 0, best: 0, racha: 0, mejorRacha: 0, temas: {}, letras: {}, hist: [] };
      const c = cuenta(S);
      st.g++; st.ok += c.ok; st.ko += c.ko; st.best = Math.max(st.best, c.ok);
      if (multi) {
        if (win.length === 1 && win[0] === p) { st.w++; st.racha++; st.mejorRacha = Math.max(st.mejorRacha, st.racha); }
        else if (win.includes(p)) st.e++;
        else st.racha = 0;
      }
      S.R.forEach(x => {
        if (x.st !== 'ok' && x.st !== 'ko') return;
        const t = temaDe(x.q), i = x.st === 'ok' ? 0 : 1;
        (st.temas[t] = st.temas[t] || [0, 0])[i]++;
        (st.letras[x.L] = st.letras[x.L] || [0, 0])[i]++;
      });
      st.hist.push({ n: cfg.levels[p], ok: c.ok, ko: c.ko }); st.hist = st.hist.slice(-8);
      // lista de fallos para repasar: entran las falladas y las pasadas sin responder; salen las acertadas
      let lista = (fallos[n] || []).slice();
      S.R.forEach(x => {
        if (x.st === 'ok') lista = lista.filter(id => id !== x.q.id);
        else if ((x.st === 'ko' || x.st === 'pass') && !lista.includes(x.q.id)) lista.unshift(x.q.id);
      });
      fallos[n] = lista.slice(0, 120);
    });
    store.set('stats', stats); store.set('fallos', fallos);
  }

  // sugerencia (nunca automática) de cambiar de nivel, según las últimas partidas
  function sugNivel(p) {
    const st = stats[nameOf(p)], lvl = cfg.levels[p];
    if (!st) return null;
    const ult = st.hist.filter(h => h.n === lvl).slice(-3);
    if (ult.length < 3) return null;
    const media = ult.reduce((n, h) => n + h.ok, 0) / 3;
    if (lvl < 3 && media >= 20) return { a: lvl + 1, txt: `💡 ${nameOf(p)} está acertando mucho (media de ${media.toFixed(0)} de 25). ¿Probar el ${nivelTxt(lvl + 1)}?` };
    if (lvl > 1 && media <= 8) return { a: lvl - 1, txt: `💡 A ${nameOf(p)} le está costando (media de ${media.toFixed(0)} de 25). ¿Volver al ${nivelTxt(lvl - 1)}?` };
    return null;
  }

const BELEN_SVG = `<svg class="belen-svg" viewBox="0 0 360 214" role="img" aria-label="Belén: el Niño Jesús en el pesebre con María, José, el buey, la mula, ovejas y la estrella de Belén">
<defs>
<linearGradient id="blc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#071540"/><stop offset=".62" stop-color="#1f3b8a"/><stop offset="1" stop-color="#5a62b0"/></linearGradient>
<radialGradient id="blg"><stop offset="0" stop-color="#fff6c2" stop-opacity=".95"/><stop offset=".4" stop-color="#ffd54a" stop-opacity=".45"/><stop offset="1" stop-color="#ffd54a" stop-opacity="0"/></radialGradient>
<radialGradient id="bll" cx=".5" cy=".62" r=".6"><stop offset="0" stop-color="#ffe9a6"/><stop offset=".55" stop-color="#e8a23a"/><stop offset="1" stop-color="#5a3a1c"/></radialGradient>
<linearGradient id="blb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0" stop-opacity=".5"/><stop offset="1" stop-color="#fff3b0" stop-opacity="0"/></linearGradient>
</defs>
<rect width="360" height="214" fill="url(#blc)"/>
<g fill="#fff"><circle cx="24" cy="22" r="1.4"/><circle cx="52" cy="48" r="1"/><circle cx="84" cy="16" r="1.2"/><circle cx="118" cy="38" r="1"/><circle cx="246" cy="20" r="1.3"/><circle cx="282" cy="44" r="1"/><circle cx="318" cy="18" r="1.5"/><circle cx="340" cy="52" r="1"/><circle cx="68" cy="72" r=".9"/><circle cx="300" cy="78" r=".9"/><circle cx="214" cy="46" r=".9"/><circle cx="150" cy="14" r=".9"/></g>
<path d="M180 36 L128 100 L232 100Z" fill="url(#blb)"/>
<path d="M0 142 Q60 112 130 134 T250 130 T360 120 V214 H0Z" fill="#17446f"/>
<path d="M0 156 Q80 134 150 150 T280 146 T360 138 V214 H0Z" fill="#14503b"/>
<g transform="translate(284 122)">
<g><ellipse cx="0" cy="26" rx="7" ry="2" fill="#0d2f24"/><path d="M-5 26 L-4 8 Q0 4 4 8 L5 26Z" fill="#b3263f"/><circle cx="0" cy="4" r="3.4" fill="#e9b78c"/><path d="M-3.6 2 L-3.6 -3 L-1.8 -.8 L0 -3.6 L1.8 -.8 L3.6 -3 L3.6 2Z" fill="#ffc83a"/><rect x="-8" y="14" width="4" height="4" rx=".6" fill="#ffc83a"/></g>
<g transform="translate(15 4)"><ellipse cx="0" cy="22" rx="7" ry="2" fill="#0d2f24"/><path d="M-5 22 L-4 6 Q0 2 4 6 L5 22Z" fill="#2f8f5b"/><circle cx="0" cy="2" r="3.4" fill="#8a5a3b"/><path d="M-3.6 0 L-3.6 -5 L-1.8 -2.8 L0 -5.6 L1.8 -2.8 L3.6 -5 L3.6 0Z" fill="#ffc83a"/><rect x="-9" y="12" width="4" height="4" rx=".6" fill="#ffc83a"/></g>
<g transform="translate(-15 6)"><ellipse cx="0" cy="20" rx="7" ry="2" fill="#0d2f24"/><path d="M-5 20 L-4 4 Q0 0 4 4 L5 20Z" fill="#7b3fb5"/><circle cx="0" cy="0" r="3.4" fill="#f0c9a0"/><path d="M-3.6 -2 L-3.6 -7 L-1.8 -4.8 L0 -7.6 L1.8 -4.8 L3.6 -7 L3.6 -2Z" fill="#ffc83a"/><rect x="5" y="10" width="4" height="4" rx=".6" fill="#ffc83a"/></g>
</g>
<rect x="74" y="146" width="212" height="68" fill="#2a1d12" opacity="0"/>
<path d="M104 96 H256 V176 H104Z" fill="url(#bll)"/>
<g>
<ellipse cx="124" cy="164" rx="17" ry="11" fill="#7d4f33"/><rect x="112" y="168" width="4" height="9" rx="1.2" fill="#5e3a25"/><rect x="130" y="168" width="4" height="9" rx="1.2" fill="#5e3a25"/>
<circle cx="110" cy="154" r="7.5" fill="#8d5a3a"/><ellipse cx="105" cy="158" rx="4.2" ry="3.2" fill="#e8c9a4"/><circle cx="103.6" cy="157.6" r=".7" fill="#4a2c1b"/><circle cx="106.6" cy="157.6" r=".7" fill="#4a2c1b"/><circle cx="108.6" cy="151.2" r="1" fill="#2c1a10"/>
<path d="M103 148 q-6 -4 -5 -9 q4 3 8 5Z M116 148 q6 -4 5 -9 q-4 3 -8 5Z" fill="#f4ecd8"/>
</g>
<g>
<ellipse cx="238" cy="164" rx="16" ry="10" fill="#8d8f9c"/><rect x="226" y="168" width="3.8" height="9" rx="1.2" fill="#6c6e79"/><rect x="244" y="168" width="3.8" height="9" rx="1.2" fill="#6c6e79"/>
<circle cx="252" cy="155" r="6.8" fill="#9b9dab"/><ellipse cx="257" cy="158" rx="4" ry="3.1" fill="#d9d6d0"/><circle cx="258.6" cy="157.6" r=".7" fill="#3a3a44"/><circle cx="254.6" cy="152.6" r=".9" fill="#2c2c34"/>
<path d="M246 150 q-3 -11 1 -14 q4 4 3 14Z M253 149 q1 -11 6 -12 q1 5 -2 13Z" fill="#8d8f9c"/>
</g>
<rect x="100" y="94" width="8" height="84" rx="2" fill="#6b4423"/><rect x="252" y="94" width="8" height="84" rx="2" fill="#6b4423"/>
<path d="M86 100 L180 52 L274 100 L262 100 L180 64 L98 100Z" fill="#8a5a2b"/>
<path d="M86 100 L180 50 L274 100Z" fill="#c68b3d"/>
<g stroke="#8a5a2b" stroke-width="1.4" stroke-linecap="round" fill="none"><path d="M114 94 L180 60"/><path d="M130 98 L180 71"/><path d="M146 100 L180 83"/><path d="M246 94 L180 60"/><path d="M230 98 L180 71"/><path d="M214 100 L180 83"/></g>
<path d="M86 100 L180 50 L274 100" stroke="#e1a955" stroke-width="2" fill="none" stroke-linecap="round"/>
<ellipse cx="180" cy="176" rx="82" ry="7" fill="#d9a441"/><g stroke="#f2c14e" stroke-width="1.2" stroke-linecap="round"><path d="M120 176 l-4 -5 M136 178 l3 -5 M222 178 l-3 -5 M240 176 l4 -5 M160 179 l-2 -4 M200 179 l2 -4"/></g>
<g>
<path d="M132 176 Q132 146 145 136 Q153 132 160 137 Q168 150 168 176Z" fill="#2c5db0"/><path d="M146 140 Q150 160 148 176 L158 176 Q158 154 156 139Z" fill="#3f78d0" opacity=".7"/>
<circle cx="152" cy="126" r="7.4" fill="#f0c9a0"/><circle cx="150" cy="127" r=".7" fill="#4a2c1b"/><circle cx="154.4" cy="127" r=".7" fill="#4a2c1b"/><path d="M150.6 130 q1.6 1.1 3.2 0" stroke="#a5503a" stroke-width=".7" fill="none"/>
<path d="M143.4 128 C141 112 163 112 160.6 128 C160 121 146 121 143.4 128Z" fill="#f6f3ec"/><path d="M142 130 C140 118 144 114 152 114 C160 114 164 118 162 134 L158 146 L146 146Z" fill="#f6f3ec" opacity=".0"/>
<ellipse cx="152" cy="116" rx="13" ry="3.2" fill="none" stroke="#ffd54a" stroke-width="1.6" transform="rotate(-6 152 116)"/>
<circle cx="163" cy="146" r="2.6" fill="#f0c9a0"/>
</g>
<g>
<path d="M196 176 Q198 140 211 130 Q219 126 226 131 Q234 144 232 176Z" fill="#b8742f"/><path d="M200 140 Q211 152 230 142 L231 160 Q214 168 198 158Z" fill="#4d7a3a"/>
<circle cx="214" cy="121" r="7.6" fill="#e9b78c"/><path d="M206.6 119 Q214 108 221.4 119 Q217 114 206.6 119Z" fill="#4a2c1b"/><path d="M207.8 123.5 Q214 136 220.2 123.5 Q214 128 207.8 123.5Z" fill="#4a2c1b"/><circle cx="211.8" cy="120.6" r=".7" fill="#2c1a10"/><circle cx="216.2" cy="120.6" r=".7" fill="#2c1a10"/>
<ellipse cx="214" cy="110.6" rx="12" ry="3" fill="none" stroke="#ffd54a" stroke-width="1.6"/>
<path d="M236 176 V122 q0 -9 7 -8" stroke="#6b4423" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="229" cy="146" r="2.6" fill="#e9b78c"/>
</g>
<circle cx="180" cy="150" r="26" fill="url(#blg)"/>
<path d="M162 152 L198 152 L194 172 L166 172Z" fill="#8a5a2b"/><path d="M162 152 L198 152" stroke="#6b4423" stroke-width="2"/><path d="M164 160 H196 M165 166 H195" stroke="#6b4423" stroke-width="1"/>
<path d="M164 153 Q180 142 196 153 Q180 158 164 153Z" fill="#f2c14e"/>
<ellipse cx="183" cy="148.4" rx="11.4" ry="4.6" fill="#fffdf6"/><circle cx="171.6" cy="146.6" r="5" fill="#f4cba4"/><circle cx="170" cy="146.4" r=".55" fill="#4a2c1b"/><circle cx="173.2" cy="146.4" r=".55" fill="#4a2c1b"/><ellipse cx="171.6" cy="140.6" rx="8" ry="2.2" fill="none" stroke="#ffd54a" stroke-width="1.4"/>
<path d="M0 214 V186 Q40 170 90 184 T180 192 T290 184 T360 180 V214Z" fill="#0f3a2b"/>
<g transform="translate(44 190)"><ellipse cx="0" cy="12" rx="13" ry="2.4" fill="#082519"/><g fill="#f6f1e6"><circle cx="-7" cy="3" r="6"/><circle cx="0" cy="-1" r="7"/><circle cx="7" cy="3" r="6"/><circle cx="-2" cy="6" r="6"/><circle cx="5" cy="6.4" r="5"/></g><circle cx="-10" cy="2" r="4" fill="#3a2d28"/><rect x="-7" y="8" width="2.6" height="5" fill="#3a2d28"/><rect x="5" y="8" width="2.6" height="5" fill="#3a2d28"/></g>
<g transform="translate(316 196) scale(.8)"><ellipse cx="0" cy="12" rx="13" ry="2.4" fill="#082519"/><g fill="#f6f1e6"><circle cx="-7" cy="3" r="6"/><circle cx="0" cy="-1" r="7"/><circle cx="7" cy="3" r="6"/><circle cx="-2" cy="6" r="6"/><circle cx="5" cy="6.4" r="5"/></g><circle cx="10" cy="2" r="4" fill="#3a2d28"/><rect x="-7" y="8" width="2.6" height="5" fill="#3a2d28"/><rect x="5" y="8" width="2.6" height="5" fill="#3a2d28"/></g>
<g transform="translate(180 34)"><circle class="bstar-h" r="30" fill="url(#blg)"/><g stroke="#fff3b0" stroke-width="1.6" stroke-linecap="round" opacity=".9"><path d="M0 -26 V26 M-26 0 H26" /><path d="M-17 -17 L17 17 M17 -17 L-17 17" stroke-width=".9"/></g><path d="M0 -14 L3.6 -3.6 L14 0 L3.6 3.6 L0 14 L-3.6 3.6 L-14 0 L-3.6 -3.6Z" fill="#ffe36b" stroke="#fff6c2" stroke-width=".8"/></g>
</svg>`;
  const belenHTML = () => `
    <section class="belen" aria-label="Felicitación navideña">
      ${BELEN_SVG}
      <h3 class="fn">¡Feliz Navidad,<span>Ángela, Daniel y Vanessa!!!</span></h3>
    </section>`;

  function renderFinal() {
    stopSpeech();
    const solo = G.order.length === 1;
    const rank = G.order.slice().sort((x, y) => resumen(y).ok - resumen(x).ok || resumen(x).ko - resumen(y).ko);
    const top = resumen(rank[0]);
    const win = solo ? [] : rank.filter(p => resumen(p).ok === top.ok && resumen(p).ko === top.ko);
    const titulo = solo ? '¡Rosco terminado!' : (win.length === 1 ? '¡Gana ' + nameOf(win[0]) + '!' : '¡Empate de ' + win.map(nameOf).join(' y ') + '!');
    const primera = !G.registrada;
    if (primera) {
      G.registrada = true;
      if (win.length === 1) { wins[nameOf(win[0])] = (wins[nameOf(win[0])] || 0) + 1; store.set('wins', wins); }
      registrarPartida(win);
      const url = location.origin + location.pathname.replace(/index\.html$/, '');
      G.texto = `⭐ PASAPALABRA CON SUPERTÍA VANESSA\n${titulo}\n` +
        rank.map(p => { const r = resumen(p); return `${nameOf(p)}: ${r.ok} ✅ · ${r.ko} ❌`; }).join('\n') + `\n🎄 ¡Feliz Navidad!\n${url}`;
    }
    const medallas = ['🥇', '🥈', '🥉'];
    const col = p => {
      const r = resumen(p);
      const puesto = rank.findIndex(q => resumen(q).ok === r.ok && resumen(q).ko === r.ko);
      const det = G.pl[p].R.map(x => `<li class="${x.st}"><b>${x.L}</b><span class="ra">${x.st === 'ok' ? '✅' : x.st === 'ko' ? '❌' : '⏳'} ${esc(x.q.a)}</span><small class="rq">${esc(x.q.q)}</small></li>`).join('');
      const malas = r.ko + G.pl[p].R.filter(x => x.st === 'pass').length;
      return `
        <section class="res t${p} ${win.includes(p) ? 'winner' : ''}">
          <div class="rtop"><span class="med">${solo ? '⭐' : medallas[puesto]}</span>${avatarHTML(p, 'md')}<h3>${esc(nameOf(p))}</h3><div class="big-n">${r.ok}<small>aciertos</small></div></div>
          <div class="sub">❌ ${r.ko} ${r.ko === 1 ? 'fallo' : 'fallos'}${r.rest ? ' · ⏳ ' + r.rest + ' sin responder' : ''}${r.left ? ' · ⏱️ le sobró ' + fmt(r.left) : ''}</div>
          <details><summary>Ver preguntas y respuestas</summary><ul class="det">${det}</ul></details>
          ${malas ? `<button class="btn small" data-act="repasoPartida" data-p="${p}">🔁 Repasar fallos (${malas})</button>` : ''}
        </section>`;
    };
    const sugs = G.order.map(p => ({ p, s: sugNivel(p) })).filter(x => x.s).map(({ p, s: sg }) =>
      `<div class="sug"><p>${esc(sg.txt)}</p><button class="btn small" data-act="subirNivel" data-p="${p}" data-v="${sg.a}">Cambiar a ${nivelTxt(sg.a)}</button></div>`).join('');
    setScreen('final', `
      <main class="screen final">
        <div class="emoji">${solo ? '🌟' : '🏆'}</div>
        <h2>${esc(titulo)}</h2>
        <div class="duel">${rank.map(col).join('')}</div>
        ${belenHTML()}
        ${sugs}
        <button class="btn whats" data-act="whatsapp">💬 Enviar resultado por WhatsApp</button>
        <div class="row">
          <button class="btn primary" data-act="rematch">🔁 Revancha</button>
          <button class="btn" data-act="home">🏠 Inicio</button>
        </div>
      </main>`);
    if (primera) { sfx.win(); confetti(); }
  }

  /* ---------- repaso de fallos ---------- */
  let RV = null;
  const buscarQ = id => BANCO.find(b => b.id === id) || custom.find(c => c.id === id) || null;
  const fallosDe = n => (fallos[n] || []).map(buscarQ).filter(Boolean).map(q => ({ L: q.l, q }));
  const nFallos = () => JUG.reduce((n, p) => n + fallosDe(nameOf(p)).length, 0);
  function quitarFallo(n, id) { fallos[n] = (fallos[n] || []).filter(x => x !== id); store.set('fallos', fallos); }

  function renderHub() {
    stopSpeech();
    const fila = p => { const n = fallosDe(nameOf(p)).length; return `
      <section class="card center">
        ${avatarHTML(p, 'md')}<h3>${esc(nameOf(p))}</h3>
        <p>${n ? `${n} pregunta${n === 1 ? '' : 's'} para repasar` : '¡Sin fallos pendientes! 🎉'}</p>
        ${n ? `<button class="btn primary" data-act="repasoLista" data-p="${p}">🔁 Repasar</button>` : ''}
      </section>`; };
    setScreen('hub', `
      <main class="screen">
        <h2>Repasar fallos</h2>
        <p class="hint">Aquí están las preguntas que falló o pasó cada uno. Sin reloj y sin prisa: cuando aciertes una a la primera, sale de la lista.</p>
        ${JUG.map(fila).join('')}
        <button class="btn" data-act="home">🏠 Volver</button>
      </main>`);
  }

  function iniciarRepaso(nombre, items, volver) {
    if (!items.length) return;
    RV = { nombre, volver, total: items.length, queue: items.map(x => ({ L: x.L, q: x.q, reps: 0 })).sort(() => Math.random() - .5), bien: 0, quedan: [], busy: false, to: 0 };
    renderRepaso();
  }

  function renderRepaso() {
    const p = cfg.names.findIndex(n => n === RV.nombre);
    setScreen('repaso', `
      <main class="screen game repaso ${p >= 0 ? 't' + p : ''}">
        <header class="hud">
          <div class="who">${p >= 0 ? avatarHTML(p, 'hud') : ''}<b>Repaso · ${esc(RV.nombre)}</b></div>
          <div class="time" id="rcount">1/${RV.total}</div>
          <div class="tools"><button type="button" data-act="rspeak" aria-label="Repetir la pregunta en voz alta">🔊</button></div>
        </header>
        <div class="bar"><i id="rbar" style="transform:scaleX(0)"></i></div>
        <section class="stage">
          <div class="rletra" id="rl"></div>
          <div class="panel">
            <div class="qcard" id="rqcard"><div class="qtag" id="rtag"></div><p id="rtext"></p></div>
            <form id="rf" autocomplete="off">
              <input id="rin" type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="send" aria-label="Tu respuesta" placeholder="Escribe tu respuesta…">
              <button class="btn primary" type="submit">Comprobar</button>
            </form>
            <button class="btn pasa" type="button" data-act="rver">👀 Ver la respuesta</button>
            <button class="btn small" type="button" data-act="rsalir">⬅ Salir del repaso</button>
          </div>
        </section>
      </main>`);
    document.getElementById('rf').addEventListener('submit', e => { e.preventDefault(); responderRepaso(); });
    siguienteRepaso();
  }

  function siguienteRepaso() {
    if (!RV) return;
    const it = RV.queue[0];
    if (!it) return renderRepasoFin();
    RV.busy = false;
    const res = RV.bien + RV.quedan.length;
    document.getElementById('rcount').textContent = Math.min(res + 1, RV.total) + '/' + RV.total;
    document.getElementById('rbar').style.transform = 'scaleX(' + (res / RV.total) + ')';
    document.getElementById('rl').textContent = it.L;
    document.getElementById('rtag').textContent = (it.q.t === 'c' ? 'Contiene la ' : 'Con la ') + it.L + (it.reps ? ' · segundo intento' : '');
    document.getElementById('rtext').textContent = it.q.q;
    document.getElementById('rqcard').className = 'qcard';
    const inp = document.getElementById('rin'); inp.value = ''; inp.readOnly = false; inp.focus({ preventScroll: true });
    speak((it.q.t === 'c' ? 'Contiene la ' : 'Con la ') + NOMBRE_LETRA[it.L] + '. ' + it.q.q);
  }

  function resolverRepaso(ok) {
    const it = RV.queue.shift();
    RV.busy = true;
    stopSpeech();
    const card = document.getElementById('rqcard');
    document.getElementById('rin').readOnly = true;
    document.getElementById('rtext').textContent = it.q.a;
    if (ok) {
      sfx.ok(); card.className = 'qcard good'; document.getElementById('rtag').textContent = it.reps ? '¡Correcto! (se queda para otro repaso)' : '¡Correcto! 🎉';
      if (it.reps === 0) { RV.bien++; quitarFallo(RV.nombre, it.q.id); } else RV.quedan.push(it);
    } else {
      sfx.ko(); card.className = 'qcard bad'; document.getElementById('rtag').textContent = 'Era… 😅';
      it.reps++;
      if (it.reps < 2) RV.queue.push(it); else RV.quedan.push(it);
    }
    const rv = RV;
    rv.to = setTimeout(() => { if (RV === rv && cur === 'repaso') siguienteRepaso(); }, ok ? 900 : 2600);
  }

  function responderRepaso() {
    if (!RV || RV.busy) return;
    const inp = document.getElementById('rin'), v = inp.value;
    if (!v.trim()) { inp.classList.add('shake'); setTimeout(() => inp.classList.remove('shake'), 400); return; }
    if (['pasapalabra', 'pasa', 'pp'].includes(key(v))) return resolverRepaso(false);
    resolverRepaso(checkAnswer(RV.queue[0].q, v));
  }

  function renderRepasoFin() {
    stopSpeech();
    const rv = RV, m = rv.quedan.length;
    const todo = m === 0;
    setScreen('repasofin', `
      <main class="screen final">
        <div class="emoji">${todo ? '🎓' : '💪'}</div>
        <h2>${todo ? '¡Repaso perfecto!' : 'Repaso terminado'}</h2>
        <section class="card center">
          <p>Acertadas a la primera: <b class="s-ok">${rv.bien}</b> de ${rv.total}</p>
          ${m ? `<p>Se quedan para otro repaso: <b>${m}</b></p>` : '<p>Ya no queda ninguna pendiente de este repaso.</p>'}
          <p class="hint">Las que aciertas a la primera salen de la lista de fallos.</p>
        </section>
        ${m ? '<button class="btn primary" data-act="rrepetir">🔁 Repasar las que faltan</button>' : ''}
        <button class="btn" data-act="rsalir">⬅ Volver</button>
      </main>`);
    if (todo) { sfx.win(); confetti(); } else sfx.ok();
  }

  /* ---------- estadísticas ---------- */
  function renderStats() {
    stopSpeech();
    const nomTema = t => t === 'propia' ? '✏️ Propias' : ((TEMAS.find(x => x[0] === t) || [])[1] + ' ' + (TEMAS.find(x => x[0] === t) || [])[2]);
    const bloque = p => {
      const n = nameOf(p), st = stats[n];
      if (!st || !st.g) return `<section class="card center">${avatarHTML(p, 'md')}<h3>${esc(n)}</h3><p>Todavía no hay partidas jugadas.</p></section>`;
      const prec = st.ok + st.ko ? Math.round(st.ok / (st.ok + st.ko) * 100) : 0;
      const temas = Object.entries(st.temas).filter(([, v]) => v[0] + v[1] > 0).sort((x, y) => (y[1][0] / (y[1][0] + y[1][1])) - (x[1][0] / (x[1][0] + x[1][1])))
        .map(([t, v]) => { const pc = Math.round(v[0] / (v[0] + v[1]) * 100); return `<div class="srow"><span>${esc(nomTema(t))}</span><div class="sbar"><i style="width:${pc}%"></i></div><b>${pc}%</b></div>`; }).join('');
      const letras = Object.entries(st.letras).filter(([, v]) => v[1] > 0).sort((x, y) => y[1][1] - x[1][1]).slice(0, 5)
        .map(([L, v]) => `<span class="chip on lf">${L} <small>×${v[1]}</small></span>`).join('');
      return `
        <section class="card">
          <div class="shead">${avatarHTML(p, 'md')}<h3>${esc(n)}</h3></div>
          <div class="sgrid">
            <div><b>${st.g}</b><small>partidas</small></div>
            <div><b>${st.w}</b><small>victorias</small></div>
            <div><b>${st.best}</b><small>mejor rosco</small></div>
            <div><b>${prec}%</b><small>de acierto</small></div>
            <div><b>${st.racha}</b><small>racha actual</small></div>
            <div><b>${st.mejorRacha}</b><small>mejor racha</small></div>
          </div>
          ${temas ? `<span class="lbl">Acierto por tema</span>${temas}` : ''}
          ${letras ? `<span class="lbl">Letras que más se le atragantan</span><div class="chips">${letras}</div>` : ''}
          <button class="btn tiny danger" data-act="borrarStats" data-p="${p}">Borrar estadísticas de ${esc(n)}</button>
        </section>`;
    };
    setScreen('stats', `
      <main class="screen">
        <h2>📊 Estadísticas</h2>
        ${JUG.map(bloque).join('')}
        <button class="btn" data-act="home">🏠 Volver</button>
      </main>`);
  }

  /* ---------- acciones (delegación de eventos) ---------- */
  async function actualizarBanco() {
    const out = document.getElementById('upMsg');
    const say = (t, cls) => { if (out) { out.textContent = t; out.className = 'msg ' + (cls || ''); } };
    if (navigator.onLine === false) return say('Sin conexión: conéctate a internet y vuelve a probar.', 'bad');
    say('Buscando preguntas nuevas…');
    try {
      const res = await fetch('preguntas.js?v=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) throw new Error('http ' + res.status);
      const txt = await res.text();
      const remoto = new Function(txt + '\n;return { items: BANCO, v: typeof BANCO_VERSION !== "undefined" ? BANCO_VERSION : 1 };')();
      if (!validarBanco(remoto.items)) throw new Error('formato');
      const antes = new Set(BANCO.map(idBanco));
      const nuevas = remoto.items.filter(b => !antes.has(idBanco(b))).length;
      if (remoto.v <= bancoVersion && bancoFirma(remoto.items) === bancoFirma(BANCO)) {
        say(`Ya tienes las últimas: ${BANCO.length} preguntas ✅`, 'good');
      } else {
        BANCO.splice(0, BANCO.length, ...remoto.items);
        prepararBanco();
        bancoVersion = remoto.v;
        store.set('bank', { v: bancoVersion, items: remoto.items.map(b => ({ l: b.l, c: b.c, t: b.t, n: b.n, q: b.q, a: b.a, alt: b.alt || [] })) });
        say(nuevas ? `¡Actualizado! ${nuevas} preguntas nuevas (ahora ${BANCO.length}) ✅` : `¡Actualizado! Ahora hay ${BANCO.length} preguntas ✅`, 'good');
      }
      const info = document.getElementById('bankInfo');
      if (info) info.textContent = `Juego familiar inspirado en el rosco de palabras · versión ${VERSION} · ${BANCO.length} preguntas`;
      try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) reg.update(); } catch (e) { /* nada */ }
    } catch (e) {
      say('No se pudo actualizar. Inténtalo de nuevo con internet.', 'bad');
    }
  }

  let delTimer = null;
  const actions = {
    home() { renderHome(); },
    setup() { renderSetup(); },
    juega(t) {
      syncNames();
      const p = +t.dataset.p;
      if (cfg.juega[p] && activos().length === 1) return;
      cfg.juega[p] = !cfg.juega[p];
      if (cfg.first !== 'random' && !cfg.juega[cfg.first]) cfg.first = 'random';
      saveCfg(); renderSetup();
    },
    quitarFoto(t) { syncNames(); delete photos[+t.dataset.p]; store.set('photos', photos); renderSetup(); },
    help() { renderHelp(); },
    editor() { edMsg = ''; renderEditor(false); },
    updateBank() { actualizarBanco(); },
    install() { if (deferredInstall) { deferredInstall.prompt(); deferredInstall.userChoice.finally(() => { deferredInstall = null; renderHome(); }); } },
    toggleSound() { audioUnlock(); cfg.sound = !cfg.sound; saveCfg(); if (cfg.sound) sfx.ok(); renderHome(); },
    toggleVoice() { audioUnlock(); cfg.voice = !cfg.voice; saveCfg(); if (cfg.voice) speak('¡Hola! Soy la voz de la super tía. ¡Vamos a jugar!'); else stopSpeech(); renderHome(); },
    level(t) { cfg.levels[+t.dataset.p] = +t.dataset.v; saveCfg(); syncNames(); renderSetup(); },
    time(t) { cfg.time = +t.dataset.v; saveCfg(); syncNames(); renderSetup(); },
    first(t) { cfg.first = t.dataset.v === 'random' ? 'random' : +t.dataset.v; saveCfg(); syncNames(); renderSetup(); },
    start() { syncNames(); startGame(); },
    go() { playTurn(); },
    rematch() { cfg.first = 'random'; saveCfg(); startGame(); },
    whatsapp() {
      if (!G || !G.texto) return;
      const url = 'https://wa.me/?text=' + encodeURIComponent(G.texto);
      const w = window.open(url, '_blank', 'noopener');
      if (!w) location.href = url;
    },
    subirNivel(t) { cfg.levels[+t.dataset.p] = +t.dataset.v; saveCfg(); renderFinal(); },
    stats() { renderStats(); },
    borrarStats(t) {
      const n = nameOf(+t.dataset.p);
      if (!window.confirm('¿Borrar las estadísticas de ' + n + '?')) return;
      delete stats[n]; store.set('stats', stats); renderStats();
    },
    hub() { renderHub(); },
    repasoLista(t) { const n = nameOf(+t.dataset.p); iniciarRepaso(n, fallosDe(n), 'hub'); },
    repasoPartida(t) {
      const p = +t.dataset.p;
      iniciarRepaso(nameOf(p), G.pl[p].R.filter(x => x.st === 'ko' || x.st === 'pass').map(x => ({ L: x.L, q: x.q })), 'final');
    },
    rspeak() { if (RV && RV.queue[0]) { const it = RV.queue[0]; speak((it.q.t === 'c' ? 'Contiene la ' : 'Con la ') + NOMBRE_LETRA[it.L] + '. ' + it.q.q, true); } },
    rver() { if (RV && !RV.busy && RV.queue[0]) resolverRepaso(false); },
    rrepetir() { const rv = RV; iniciarRepaso(rv.nombre, rv.quedan.map(x => ({ L: x.L, q: x.q })), rv.volver); },
    rsalir() {
      const v = RV && RV.volver; if (RV) clearTimeout(RV.to); stopSpeech(); RV = null;
      if (v === 'final' && G) renderFinal(); else if (v === 'hub') renderHub(); else renderHome();
    },
    pasa() { doPass(); },
    pause() { doPause(); },
    resume() { doResume(); },
    speak() { if (T && !T.busy && !T.paused) { audioUnlock(); const it = T.R[T.idx]; speak((it.q.t === 'c' ? 'Contiene la ' : 'Con la ') + NOMBRE_LETRA[it.L] + '. ' + it.q.q, true); } },
    mute() {
      const on = cfg.sound || cfg.voice;
      cfg.sound = !on; cfg.voice = !on; saveCfg();
      if (on) stopSpeech();
      const b = document.getElementById('btnMute'); if (b) b.textContent = on ? '🔕' : '🔔';
      if (!on) { audioUnlock(); sfx.pass(); }
    },
    del(t) {
      if (t.dataset.armed) {
        custom = custom.filter(c => c.id !== t.dataset.id); store.set('custom', custom); clearTimeout(delTimer); edMsg = 'Pregunta borrada.'; edOk = true; renderEditor(false);
        const m = document.getElementById('edMsg'); if (m) { m.textContent = 'Pregunta borrada.'; m.className = 'msg good'; }
      } else {
        t.dataset.armed = '1'; t.textContent = '¿Seguro?'; t.classList.add('armed');
        clearTimeout(delTimer); delTimer = setTimeout(() => { t.dataset.armed = ''; t.textContent = '🗑️'; t.classList.remove('armed'); }, 3000);
      }
    },
    copyBackup() {
      const ta = document.getElementById('edBackup'), m = document.getElementById('edBkMsg');
      ta.select();
      const done = ok => { m.textContent = ok ? 'Copiado ✅' : 'Selecciona el texto y cópialo a mano.'; m.className = 'msg ' + (ok ? 'good' : 'bad'); };
      try { navigator.clipboard.writeText(ta.value).then(() => done(true), () => done(false)); } catch (e) { done(false); }
    },
    importBackup() {
      const ta = document.getElementById('edBackup'), m = document.getElementById('edBkMsg');
      try {
        const arr = JSON.parse(ta.value);
        if (!Array.isArray(arr)) throw new Error('formato');
        let n = 0;
        for (const c of arr) {
          if (!c || !LETRAS.includes(c.l) || !c.q || !c.a || !['e', 'c'].includes(c.t)) continue;
          if (custom.some(x => x.q === c.q && x.a === c.a)) continue;
          custom.push({ id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), l: c.l, t: c.t, n: [1, 2, 3].includes(c.n) ? c.n : 0, q: String(c.q).slice(0, 220), a: String(c.a).slice(0, 40), alt: Array.isArray(c.alt) ? c.alt.map(String).slice(0, 10) : [] });
          n++;
        }
        store.set('custom', custom);
        edMsg = n ? `Importadas ${n} preguntas ✅` : 'No había preguntas nuevas.'; edOk = n > 0;
        renderEditor(false);
        const mm = document.getElementById('edMsg'); mm.textContent = edMsg; mm.className = 'msg ' + (edOk ? 'good' : 'bad');
      } catch (e) { m.textContent = 'Ese texto no es una copia válida.'; m.className = 'msg bad'; }
    }
  };

  function syncNames() {
    document.querySelectorAll('[data-name]').forEach(inp => { cfg.names[+inp.dataset.name] = inp.value.slice(0, 12); });
    saveCfg();
  }

  $app.addEventListener('click', e => {
    const t = e.target.closest('[data-act]');
    if (!t || !actions[t.dataset.act]) return;
    actions[t.dataset.act](t, e);
  });
  $app.addEventListener('input', e => {
    if (e.target.matches('[data-name]')) { cfg.names[+e.target.dataset.name] = e.target.value.slice(0, 12); saveCfg(); }
  });
  $app.addEventListener('change', e => {
    if (e.target.matches('[data-foto]')) { syncNames(); procesarFoto(e.target.files && e.target.files[0], +e.target.dataset.foto); }
  });
  $app.addEventListener('submit', e => {
    if (e.target.id === 'edForm') { e.preventDefault(); guardarPregunta(); }
  });

  /* ---------- instalación / modo sin conexión ---------- */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => { try { navigator.serviceWorker.register('sw.js').catch(() => { }); } catch (e) { /* nada */ } });
  }

  // utilidades expuestas para pruebas
  window.PP = { game: () => G, actualizarBanco, bancoVersion: () => bancoVersion, checkAnswer, buildRosco, key, fold, LETRAS, conflict, get custom() { return custom; } };

  /* nieve de fondo (decorativa; se oculta si el sistema pide menos movimiento) */
  (function nevada() {
    const w = document.createElement('div');
    w.className = 'nevada'; w.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('i');
      const t = 7 + Math.random() * 8, z = 3 + Math.random() * 4;
      s.style.cssText = 'left:' + (Math.random() * 100).toFixed(1) + '%;width:' + z.toFixed(1) + 'px;height:' + z.toFixed(1) + 'px;animation-duration:' + t.toFixed(1) + 's,' + (2 + Math.random() * 3).toFixed(1) + 's;animation-delay:-' + (Math.random() * t).toFixed(1) + 's,0s;opacity:' + (0.55 + Math.random() * 0.4).toFixed(2);
      w.appendChild(s);
    }
    document.body.appendChild(w);
  })();

  renderHome();
})();
