import './style.css';
import QRCode from 'qrcode';
import { apply, createState, firstLetter, ALL_LETTERS, MAX_PLAYERS } from './game.js';
import { host, join, newCode, validCode } from './net.js';
import { sfx, buzz, isMuted, toggleMute } from './fx.js';
import { CATEGORIAS } from './categorias.js';

const EMOJIS = ['🦊', '🐸', '🐼', '🐙', '🦄', '🐯', '🐵', '🐧', '🦖', '🐝', '👽', '🤖'];
const COLORS = ['#57f287', '#00b0f4', '#fda220', '#de2761', '#eb459e', '#8891f2', '#fee75c', '#ffffff'];
const HOST_TTL = 12 * 3600e3;

const $app = document.getElementById('app');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const store = {
  get: (k, s = localStorage) => { try { return JSON.parse(s.getItem(k)); } catch { return null; } },
  set: (k, v, s = localStorage) => { try { s.setItem(k, JSON.stringify(v)); } catch {} },
  del: (k, s = localStorage) => { try { s.removeItem(k); } catch {} },
};

// ---------- estado de la app ----------
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const me = store.get('basta.me') ?? { id: crypto.randomUUID(), name: '', emoji: rnd(EMOJIS), color: rnd(COLORS) };
const ICON = {
  on: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  off: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/>',
  exit: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
};
const icon = (k) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
const app = {
  view: 'home', // home | profile | room
  role: null, // host | player | spectator
  code: '',
  G: null,
  offset: 0, // reloj del anfitrión - reloj local
  net: null,
  conns: new Map(), // (solo anfitrión) connKey → { id, role }
  hostPlays: false,
  status: 'ok',
  toast: '',
  qr: '',
  profileFor: 'join', // join | host
  word: '',
};
const now = () => Date.now() + app.offset;
const pname = (id) => app.G?.players.find((p) => p.id === id);

function toast(msg) {
  app.toast = msg;
  render();
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { app.toast = ''; render(); }, 3200);
}

// ---------- anfitrión ----------
function startHost(code, saved) {
  app.role = 'host';
  app.code = code;
  app.view = 'room';
  app.G = saved?.state ?? createState(code, CATEGORIAS);
  // tras recargar nadie está conectado hasta que vuelva a saludar (el anfitrión sí, si juega)
  app.G.players.forEach((p) => (p.connected = p.id === me.id));
  app.hostPlays = !!saved?.hostPlays;
  history.replaceState(null, '', `?host=${code}`);
  QRCode.toString(joinUrl(code), { type: 'svg', margin: 1, color: { dark: '#0e0f2d', light: '#ffffff' } }).then((svg) => { app.qr = svg; render(); });
  app.net = host(code, {
    onOpen: () => { app.status = 'ok'; render(); },
    onError: (m) => { app.status = 'error'; toast(m); },
    onMsg: (key, m) => onClientMsg(key, m),
    onClose: (key) => {
      const c = app.conns.get(key);
      app.conns.delete(key);
      if (c?.role === 'player' && ![...app.conns.values()].some((x) => x.id === c.id)) dispatch({ type: 'leave', id: c.id });
    },
  });
  persist();
  render();
}

function onClientMsg(key, m) {
  if (!m || typeof m !== 'object') return;
  if (m.t === 'hello') {
    const role = m.role === 'spectator' ? 'spectator' : 'player';
    // shortcut: el id lo elige el cliente (localStorage); suficiente para una fiesta, no resiste suplantación.
    const id = String(m.id ?? '').slice(0, 64);
    if (!id) return;
    app.conns.set(key, { id, role });
    if (role === 'player') {
      const err = dispatch({ type: 'join', id, name: m.name, emoji: m.emoji, color: m.color });
      if (err) app.net.send(key, { t: 'err', msg: err, fatal: true });
    }
    app.net.send(key, { t: 'state', s: app.G, now: Date.now() });
    return;
  }
  const c = app.conns.get(key);
  if (m.t === 'act' && c?.role === 'player' && ['pick', 'challenge'].includes(m.a?.type)) {
    const err = dispatch({ type: m.a.type, letter: m.a.letter, word: m.a.word, id: c.id });
    if (err) app.net.send(key, { t: 'err', msg: err });
  }
}

// Aplica una acción en el anfitrión. Devuelve el error, si hubo.
function dispatch(a) {
  const { state, error } = apply(app.G, a, Date.now());
  if (error) return error;
  setState(state);
  persist();
  app.net?.broadcast({ t: 'state', s: state, now: Date.now() });
}

function persist() {
  store.set('basta.host', { code: app.code, state: app.G, hostPlays: app.hostPlays, savedAt: Date.now() });
}

// Acción local (anfitrión la aplica; cliente la manda).
function act(a) {
  if (app.role === 'host') {
    const err = dispatch({ ...a, id: me.id });
    if (err) toast(err);
  } else app.net?.send({ t: 'act', a });
}

// ---------- cliente ----------
function startClient(code, role) {
  app.role = role;
  app.code = code;
  app.view = 'room';
  app.G = null;
  store.set('basta.room', { code, role }, sessionStorage);
  history.replaceState(null, '', `?sala=${code}`);
  app.net = join(code, {
    onOpen: () => app.net.send({ t: 'hello', role, ...me }),
    onStatus: (s) => { app.status = s; render(); },
    onMsg: (m) => {
      if (m?.t === 'state') { app.offset = m.now - Date.now(); setState(m.s); }
      else if (m?.t === 'err') {
        if (m.fatal) { leave(); toast(`${m.msg}. Puedes entrar como "Solo ver".`); }
        else toast(m.msg);
      }
    },
  });
  render();
}

function leave() {
  app.net?.destroy();
  app.net = null;
  if (app.role === 'host') store.del('basta.host');
  store.del('basta.room', sessionStorage);
  Object.assign(app, { view: 'home', role: null, code: '', G: null, offset: 0, qr: '', status: 'ok', hostPlays: false });
  app.conns.clear();
  history.replaceState(null, '', location.pathname);
  render();
}

const joinUrl = (code) => `${location.origin}${location.pathname}?sala=${code}`;

// ---------- sonidos / vibración según cambios de estado ----------
function setState(next) {
  const prev = app.G;
  app.G = next;
  if (prev && prev.phase !== 'lobby') {
    if (next.words.length > prev.words.length) sfx('pick');
    if (next.lastOut && JSON.stringify(next.lastOut) !== JSON.stringify(prev.lastOut)) {
      sfx('buzz');
      if (next.lastOut.id === me.id) buzz([200, 80, 200]);
    }
    if (['roundEnd', 'gameEnd'].includes(next.phase) && next.phase !== prev.phase) setTimeout(() => sfx('win'), 400);
  }
  if (next.turn === me.id && prev?.turn !== me.id && next.phase === 'playing') { sfx('turn'); buzz(120); }
  if (next.turn !== me.id) app.word = '';
  render();
}

// ---------- render ----------
const avatar = (p, big) => `<span class="avatar${big ? ' big' : ''}" style="--c:${esc(p.color)}" aria-hidden="true">${esc(p.emoji)}</span>`;
const logo = (h = 40) => `<img src="./logo-blanco.png" alt="CH" width="${h}" height="${h}" class="logo">`;

function render() {
  // conservar foco y cursor de inputs entre renders
  const f = document.activeElement;
  const keep = f?.id && { id: f.id, start: f.selectionStart, end: f.selectionEnd, value: f.value };
  $app.innerHTML = (app.view === 'home' ? home() : app.view === 'profile' ? profile() : room()) + (app.toast ? `<div class="toast" role="status">${esc(app.toast)}</div>` : '');
  if (keep) {
    const el = document.getElementById(keep.id);
    if (el) {
      if (el.tagName === 'INPUT' && el.type !== 'number') el.value = keep.value;
      el.focus();
      try { el.setSelectionRange(keep.start, keep.end); } catch {}
    }
  }
  tickTimers();
}

function home() {
  const saved = store.get('basta.host');
  const canResume = saved && Date.now() - saved.savedAt < HOST_TTL;
  return `
  <main class="home">
    <div class="hero">
      ${logo(72)}
      <h1 class="display">¡BASTA!</h1>
      <p class="lead">Sale una categoría y corre el reloj. Di una palabra, toca su letra y pásale el turno al siguiente. El último en pie se lleva la carta.</p>
    </div>
    <section class="card card-purple stack">
      <h2 class="h2">CREAR SALA</h2>
      <p>Ideal en una TV o laptop: muestra el tablero y el QR para que todos se unan con su celular.</p>
      <button class="btn btn-primary" data-act="create">Crear sala</button>
      ${canResume ? `<button class="btn btn-ghost" data-act="resume">Reanudar sala ${esc(saved.code)}</button>` : ''}
    </section>
    <section class="card card-green stack">
      <h2 class="h2">UNIRSE</h2>
      <label for="code" class="label">Código de sala</label>
      <input id="code" class="input code-input" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCDE">
      <button class="btn btn-white" data-act="join-code">Unirse</button>
    </section>
  </main>`;
}

function profile() {
  const forHost = app.profileFor === 'host';
  return `
  <main class="narrow">
    <header class="bar">${logo()}<span class="chip">SALA <b>${esc(app.code)}</b></span><span class="grow"></span><button class="btn btn-ghost btn-sm" data-act="back">Volver</button></header>
    <section class="card card-purple stack">
      <h2 class="h2">¿QUIÉN ERES?</h2>
      <label for="name" class="label">Tu nombre</label>
      <input id="name" class="input" maxlength="16" value="${esc(me.name)}" autocomplete="nickname" placeholder="Ej. Ana">
      <span class="label" id="lbl-av">Avatar</span>
      <div class="picker" role="radiogroup" aria-labelledby="lbl-av">
        ${EMOJIS.map((e) => `<button class="pick${e === me.emoji ? ' on' : ''}" role="radio" aria-checked="${e === me.emoji}" data-act="emoji" data-v="${e}">${e}</button>`).join('')}
      </div>
      <span class="label" id="lbl-co">Color</span>
      <div class="picker" role="radiogroup" aria-labelledby="lbl-co">
        ${COLORS.map((c, i) => `<button class="swatch${c === me.color ? ' on' : ''}" role="radio" aria-checked="${c === me.color}" aria-label="Color ${i + 1}" style="--c:${c}" data-act="color" data-v="${c}"></button>`).join('')}
      </div>
      <button class="btn btn-primary" data-act="enter">${forHost ? 'Jugar desde aquí' : 'Entrar a jugar'}</button>
      ${forHost ? '' : '<button class="btn btn-ghost" data-act="spectate">Solo ver (pantalla)</button>'}
    </section>
  </main>`;
}

function topbar() {
  const st = { ok: '', conectando: 'Conectando…', 'sin-sala': 'Buscando la sala…', error: 'Sin conexión, reintentando…' }[app.status] ?? '';
  return `<header class="bar">
    ${logo()}
    <span class="chip">SALA <b>${esc(app.code)}</b></span>
    ${st ? `<span class="chip chip-warn" role="status">${st}</span>` : ''}
    <span class="grow"></span>
    <button class="btn btn-ghost btn-icon" data-act="mute" aria-label="Silenciar" aria-pressed="${isMuted()}">${icon(isMuted() ? 'off' : 'on')}</button>
    <button class="btn btn-ghost btn-icon" data-act="leave" aria-label="Salir de la sala">${icon('exit')}</button>
  </header>`;
}

function room() {
  const G = app.G;
  if (!G) return `<main class="narrow">${topbar()}<section class="card card-dark stack"><h2 class="h2">CONECTANDO…</h2><p>Buscando la sala ${esc(app.code)}. Si el anfitrión está recargando, espera unos segundos.</p></section></main>`;
  const tv = app.role === 'host' || app.role === 'spectator';
  return `<main class="${tv ? 'tv' : 'phone'}">${topbar()}${G.phase === 'lobby' ? lobby() : G.phase === 'gameEnd' ? gameEnd() : play()}</main>`;
}

function playersList(showCards) {
  const G = app.G;
  return `<ul class="players">${G.players.map((p) => `
    <li class="player${p.alive || G.phase === 'lobby' ? '' : ' out'}${p.id === G.turn ? ' turn' : ''}${p.connected ? '' : ' off'}">
      ${avatar(p)}<span class="pname">${esc(p.name)}${p.id === me.id ? ' (tú)' : ''}</span>
      ${!p.connected ? '<span class="tag">sin conexión</span>' : ''}
      ${!p.alive && G.phase !== 'lobby' ? '<span class="tag">fuera</span>' : ''}
      ${showCards ? `<span class="cards" aria-label="${p.cards} de ${G.settings.goal} cartas">${p.cards}<small>/${G.settings.goal}</small></span>` : ''}
      ${app.role === 'host' && G.phase === 'lobby' && p.id !== me.id ? `<button class="x" data-act="kick" data-v="${esc(p.id)}" aria-label="Sacar a ${esc(p.name)}">×</button>` : ''}
    </li>`).join('')}</ul>`;
}

function lobby() {
  const G = app.G, s = G.settings;
  const isHost = app.role === 'host';
  const seg = (name, label, opts, cur) => `<div class="seg" role="radiogroup" aria-label="${label}">${opts.map(([v, l]) => `<button role="radio" aria-checked="${v === cur}" class="${v === cur ? 'on' : ''}" data-act="set" data-k="${name}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const summary = `${s.mode === 'remoto' ? 'Remoto (escriben)' : 'Presencial (en voz alta)'} · ${s.turnSecs}s por turno · ${s.goal} cartas para ganar · ${s.letters.length} letras · ${s.categories.length} categorías`;
  return `
  <div class="lobby">
    ${isHost ? `
    <section class="card card-purple join-card">
      <div class="qr" role="img" aria-label="Código QR para unirse a la sala">${app.qr}</div>
      <div class="stack">
        <span class="label">Escanea o entra con el código</span>
        <div class="bigcode">${esc(app.code)}</div>
        <span class="url">${esc(joinUrl(app.code))}</span>
      </div>
    </section>` : `
    <section class="card card-purple stack"><h2 class="h2">¡ESTÁS DENTRO!</h2><p>Esperando a que el anfitrión empiece la partida…</p><p class="muted">${esc(summary)}</p></section>`}
    <section class="card card-dark stack">
      <h2 class="h3">JUGADORES ${G.players.length}/${MAX_PLAYERS}</h2>
      ${G.players.length ? playersList(false) : '<p class="muted">Aún no hay nadie. ¡Escanea el QR!</p>'}
      ${isHost && !app.hostPlays ? '<button class="btn btn-ghost btn-sm" data-act="host-play">Jugar también desde este dispositivo</button>' : ''}
    </section>
    ${isHost ? `
    <section class="card card-dark stack settings">
      <h2 class="h3">AJUSTES</h2>
      <span class="label">Modo</span>${seg('mode', 'Modo', [['presencial', 'Presencial'], ['remoto', 'Remoto']], s.mode)}
      <p class="muted small">${s.mode === 'remoto' ? 'Cada quien escribe su palabra; los demás pueden retarla durante 3 s.' : 'Dicen la palabra en voz alta y tocan su letra.'}</p>
      <span class="label">Tiempo por turno</span>${seg('turnSecs', 'Tiempo por turno', [[5, '5s'], [10, '10s'], [15, '15s'], [20, '20s']], s.turnSecs)}
      <label class="label" for="goal">Cartas para ganar</label>
      <input id="goal" class="input input-num" type="number" min="1" max="20" value="${s.goal}" data-set="goal">
      <span class="label">Letras del tablero (${s.letters.length})</span>
      <div class="letters-toggle">${ALL_LETTERS.map((l) => `<button aria-pressed="${s.letters.includes(l)}" aria-label="Letra ${l}" class="${s.letters.includes(l) ? 'on' : ''}" data-act="letter" data-v="${l}">${l}</button>`).join('')}</div>
      <label class="label" for="cats">Categorías (${s.categories.length}), una por línea</label>
      <textarea id="cats" class="input" rows="7" data-set="categories" placeholder="Frutas&#10;Marcas de autos&#10;Cosas que hay en una cocina">${esc(s.categories.join('\n'))}</textarea>
      ${CATEGORIAS.length ? '<button class="btn btn-ghost btn-sm" data-act="reset-cats">Restaurar lista base</button>' : ''}
      <button class="btn btn-primary" data-act="start" ${G.players.length < 2 ? 'disabled' : ''}>Empezar partida</button>
      ${G.players.length < 2 ? '<p class="muted small">Se necesitan al menos 2 jugadores.</p>' : ''}
    </section>` : ''}
  </div>`;
}

function play() {
  const G = app.G, s = G.settings;
  const myTurn = G.turn === me.id && G.phase === 'playing';
  const turnP = pname(G.turn);
  const pend = G.pending;
  const out = G.lastOut && pname(G.lastOut.id);
  const amPlayer = !!pname(me.id);
  let banner = '';
  if (G.phase === 'roundEnd') {
    const w = pname(G.roundWinner);
    banner = `<section class="card card-orange banner" aria-live="polite">
      <h2 class="h2">${w ? `${avatar(w)} ${esc(w.name)} SE LLEVA LA CARTA` : 'NADIE GANA LA CARTA'}</h2>
      ${out ? `<p>${esc(out.name)} ${G.lastOut.why === 'reto' ? 'fue retado' : 'se quedó sin tiempo'}.</p>` : ''}
      <p>Siguiente ronda en <b data-timer="secs"></b> s</p></section>`;
  } else if (G.phase === 'challenge') {
    const pp = pname(pend.id);
    const canVote = amPlayer && pend.id !== me.id && !pend.votes.includes(me.id);
    banner = `<section class="card card-orange banner" aria-live="polite">
      <p class="label">${esc(pp?.name)} dice:</p>
      <div class="word">${esc(pend.word)}</div>
      <p>¿Vale? Retos: ${pend.votes.length} · se confirma en <b data-timer="secs"></b> s</p>
      ${canVote ? '<button class="btn btn-primary btn-xl" data-act="challenge">¡RETO!</button>' : ''}
    </section>`;
  } else if (out && G.phase === 'playing') {
    banner = `<p class="outline" role="status">${avatar(out)} ${esc(out.name)} ${G.lastOut.why === 'reto' ? 'fue retado' : 'se quedó sin tiempo'} y queda fuera de la ronda.</p>`;
  }
  return `
  <div class="game">
    <section class="card card-purple category">
      <span class="label">Categoría</span>
      <h2 class="cat">${esc(G.category)}</h2>
      <div class="turnline" aria-live="polite">${G.phase === 'playing' && turnP ? (myTurn ? '<b class="you">¡TU TURNO!</b>' : `Turno de ${avatar(turnP)} <b>${esc(turnP.name)}</b>`) : ''}</div>
      ${G.phase === 'playing' ? '<div class="timer" data-timer="bar"><div class="fill"></div><span data-timer="secs"></span></div>' : ''}
    </section>
    ${banner}
    ${myTurn && s.mode === 'remoto' ? `<section class="card card-dark stack"><label class="label" for="word">Tu palabra (luego toca su letra o Enter)</label><input id="word" class="input input-xl" maxlength="40" autocomplete="off" autocapitalize="sentences" value="${esc(app.word)}" placeholder="Escribe tu palabra"></section>` : ''}
    <section class="card card-dark board-card">
      <div class="board" role="group" aria-label="Tablero de letras">
        ${s.letters.map((l) => {
          const used = G.used.includes(l);
          return `<button class="key${used ? ' used' : ''}" data-act="pick" data-v="${l}" ${!myTurn || used ? 'disabled' : ''} aria-label="Letra ${l}${used ? ', usada' : ''}">${l}</button>`;
        }).join('')}
      </div>
      ${G.words.length && s.mode === 'remoto' ? `<p class="muted small words">${G.words.map((w) => esc(w.word)).join(' · ')}</p>` : ''}
    </section>
    <section class="card card-dark score"><h2 class="h3">MARCADOR</h2>${playersList(true)}</section>
  </div>`;
}

function gameEnd() {
  const G = app.G;
  const w = pname(G.winner);
  const ranked = [...G.players].sort((a, b) => b.cards - a.cards);
  return `
  <div class="game">
    <section class="card card-orange banner stack">
      ${w ? avatar(w, true) : ''}
      <h2 class="display">${esc(w?.name ?? '')} GANA</h2>
      <p>${w?.cards ?? 0} cartas. ¡BASTA!</p>
    </section>
    <section class="card card-dark"><h2 class="h3">MARCADOR FINAL</h2>
      <ol class="players">${ranked.map((p) => `<li class="player">${avatar(p)}<span class="pname">${esc(p.name)}</span><span class="cards">${p.cards}</span></li>`).join('')}</ol>
    </section>
    ${app.role === 'host' ? '<button class="btn btn-primary" data-act="to-lobby">Nueva partida</button>' : '<p class="muted center">El anfitrión puede iniciar otra partida.</p>'}
  </div>`;
}

// ---------- timers (sin re-render completo) ----------
let lastSec = null;
function tickTimers() {
  const G = app.G;
  if (!G || !['playing', 'challenge', 'roundEnd'].includes(G.phase)) return;
  const total = G.phase === 'playing' ? G.settings.turnSecs * 1000 : 0;
  const left = Math.max(0, G.endsAt - now());
  const secs = Math.ceil(left / 1000);
  document.querySelectorAll('[data-timer="secs"]').forEach((el) => (el.textContent = secs));
  const bar = document.querySelector('[data-timer="bar"]');
  if (bar && total) {
    bar.style.setProperty('--p', (left / total).toFixed(3));
    bar.classList.toggle('hot', secs <= 3);
  }
  if (G.phase === 'playing' && secs !== lastSec && secs > 0 && secs <= 3 && (G.turn === me.id || app.role !== 'player')) sfx('tick');
  lastSec = secs;
}
setInterval(() => {
  tickTimers();
  // el anfitrión es el reloj oficial
  if (app.role === 'host' && app.G && ['playing', 'challenge', 'roundEnd'].includes(app.G.phase) && Date.now() >= app.G.endsAt) dispatch({ type: 'tick' });
}, 100);

// ---------- eventos ----------
$app.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const v = b.dataset.v;
  const G = app.G;
  switch (b.dataset.act) {
    case 'create': return startHost(newCode());
    case 'resume': { const s = store.get('basta.host'); return s && startHost(s.code, s); }
    case 'join-code': {
      const code = document.getElementById('code').value.trim().toUpperCase();
      if (!validCode(code)) return toast('El código son 5 letras');
      app.code = code; app.profileFor = 'join'; app.view = 'profile';
      return render();
    }
    case 'back':
      if (app.role === 'host') app.view = 'room';
      else { app.view = 'home'; history.replaceState(null, '', location.pathname); }
      return render();
    case 'emoji': me.emoji = v; return render();
    case 'color': me.color = v; return render();
    case 'enter': {
      me.name = document.getElementById('name').value.trim().slice(0, 16);
      if (!me.name) return toast('Escribe tu nombre');
      store.set('basta.me', me);
      if (app.profileFor === 'host') {
        const err = dispatch({ type: 'join', ...me });
        if (err) return toast(err);
        app.hostPlays = true; persist(); app.view = 'room';
        return render();
      }
      return startClient(app.code, 'player');
    }
    case 'spectate': return startClient(app.code, 'spectator');
    case 'host-play': app.profileFor = 'host'; app.view = 'profile'; return render();
    case 'mute': toggleMute(); return render();
    case 'leave': if (confirm('¿Salir de la sala?')) leave(); return;
    case 'kick': return void dispatch({ type: 'kick', target: v });
    case 'set': return void dispatch({ type: 'settings', settings: { [b.dataset.k]: b.dataset.k === 'turnSecs' ? Number(v) : v } });
    case 'letter': {
      const on = G.settings.letters;
      return void dispatch({ type: 'settings', settings: { letters: on.includes(v) ? on.filter((l) => l !== v) : [...on, v] } });
    }
    case 'reset-cats': return void dispatch({ type: 'settings', settings: { categories: CATEGORIAS } });
    case 'start': { const err = dispatch({ type: 'start' }); return err && toast(err); }
    case 'to-lobby': return void dispatch({ type: 'lobby' });
    case 'pick': {
      if (G.settings.mode === 'remoto') {
        app.word = document.getElementById('word')?.value ?? '';
        if (!app.word.trim()) return toast('Primero escribe tu palabra');
      }
      buzz(30);
      act({ type: 'pick', letter: v, word: app.word });
      return;
    }
    case 'challenge': buzz(40); return act({ type: 'challenge' });
  }
});

$app.addEventListener('change', (e) => {
  const k = e.target.dataset.set;
  if (k === 'goal') dispatch({ type: 'settings', settings: { goal: Number(e.target.value) } });
  if (k === 'categories') dispatch({ type: 'settings', settings: { categories: e.target.value.split('\n') } });
});

$app.addEventListener('input', (e) => {
  if (e.target.id === 'word') app.word = e.target.value;
  if (e.target.id === 'code') e.target.value = e.target.value.toUpperCase();
});

$app.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'code') $app.querySelector('[data-act="join-code"]').click();
  if (e.target.id === 'name') $app.querySelector('[data-act="enter"]').click();
  if (e.target.id === 'word' && app.word.trim()) $app.querySelector(`.key[data-v="${firstLetter(app.word)}"]`)?.click();
});

// ---------- arranque: reanudar sala tras recargar ----------
const qs = new URLSearchParams(location.search);
const hostCode = qs.get('host'), salaCode = qs.get('sala')?.toUpperCase();
const savedHost = store.get('basta.host');
const savedRoom = store.get('basta.room', sessionStorage);
if (hostCode && savedHost?.code === hostCode && Date.now() - savedHost.savedAt < HOST_TTL) startHost(hostCode, savedHost);
else if (salaCode && validCode(salaCode)) {
  if (savedRoom?.code === salaCode && (savedRoom.role === 'spectator' || me.name)) startClient(salaCode, savedRoom.role);
  else { app.code = salaCode; app.profileFor = 'join'; app.view = 'profile'; render(); }
} else render();

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
