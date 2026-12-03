// Lógica pura del juego: el anfitrión aplica acciones y difunde el estado. Sin DOM ni red.

export const ALL_LETTERS = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');
export const DEFAULT_LETTERS = ALL_LETTERS.filter((l) => !'ÑKQWXYZ'.includes(l));
export const MAX_PLAYERS = 10;
export const CHALLENGE_MS = 3000;
export const ROUND_END_MS = 5000;

export function createState(code, categories = []) {
  return {
    code,
    settings: { mode: 'presencial', turnSecs: 10, goal: 5, letters: [...DEFAULT_LETTERS], categories: [...categories] },
    phase: 'lobby', // lobby | playing | challenge | roundEnd | gameEnd
    players: [],
    turn: null,
    endsAt: 0,
    used: [],
    words: [],
    category: '',
    deck: [],
    starter: -1,
    pending: null,
    lastOut: null,
    roundWinner: null,
    winner: null,
  };
}

export function firstLetter(word) {
  const c = word.trim().charAt(0).toUpperCase();
  return c === 'Ñ' ? c : c.normalize('NFD').charAt(0);
}

const norm = (w) => w.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const alive = (s) => s.players.filter((p) => p.alive);
const clean = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// Devuelve { state, error }. `now` entra como argumento para que sea testeable.
export function apply(s, a, now = Date.now()) {
  s = structuredClone(s);
  const err = (error) => ({ state: s, error });
  const me = s.players.find((p) => p.id === a.id);

  switch (a.type) {
    case 'join': {
      const name = clean(a.name, 16);
      if (!name) return err('Escribe tu nombre');
      const profile = { name, emoji: clean(a.emoji, 4) || '🙂', color: /^#[0-9a-f]{6}$/i.test(a.color) ? a.color : '#de2761' };
      if (me) { Object.assign(me, profile, { connected: true }); return { state: s }; }
      if (s.phase !== 'lobby') return err('La partida ya empezó; espera a la siguiente');
      if (s.players.length >= MAX_PLAYERS) return err('Sala llena (máx. 10)');
      s.players.push({ id: a.id, ...profile, cards: 0, alive: true, connected: true });
      return { state: s };
    }
    case 'leave': {
      if (!me) return { state: s };
      if (s.phase === 'lobby') s.players = s.players.filter((p) => p !== me);
      else me.connected = false; // su turno se vence solo si no vuelve
      return { state: s };
    }
    case 'kick':
      if (s.phase !== 'lobby') return err('Solo en el lobby');
      s.players = s.players.filter((p) => p.id !== a.target);
      return { state: s };
    case 'settings': {
      if (s.phase !== 'lobby') return err('Solo en el lobby');
      const o = a.settings, st = s.settings;
      if (['presencial', 'remoto'].includes(o.mode)) st.mode = o.mode;
      if ([5, 10, 15, 20].includes(o.turnSecs)) st.turnSecs = o.turnSecs;
      if (Number.isInteger(o.goal) && o.goal >= 1 && o.goal <= 20) st.goal = o.goal;
      if (Array.isArray(o.letters)) st.letters = ALL_LETTERS.filter((l) => o.letters.includes(l));
      if (Array.isArray(o.categories)) st.categories = [...new Set(o.categories.map((c) => clean(c, 60)).filter(Boolean))];
      return { state: s };
    }
    case 'start': {
      if (s.phase !== 'lobby') return err('La partida ya empezó');
      if (s.players.length < 2) return err('Se necesitan al menos 2 jugadores');
      if (s.settings.letters.length < 2) return err('Activa al menos 2 letras');
      if (!s.settings.categories.length) return err('Agrega al menos una categoría');
      s.players.forEach((p) => (p.cards = 0));
      s.deck = [];
      s.starter = -1;
      s.winner = null;
      return { state: nextRound(s, now) };
    }
    case 'pick': {
      if (s.phase !== 'playing') return err('No es momento de jugar');
      if (s.turn !== a.id) return err('No es tu turno');
      const letter = a.letter;
      if (!s.settings.letters.includes(letter) || s.used.includes(letter)) return err('Esa letra ya no está disponible');
      if (s.settings.mode === 'remoto') {
        const word = clean(a.word, 40);
        if (!word) return err('Escribe tu palabra');
        if (firstLetter(word) !== letter) return err(`"${word}" no empieza con ${letter}`);
        if (s.words.some((w) => norm(w.word) === norm(word))) return err('Esa palabra ya se dijo');
        s.phase = 'challenge';
        s.pending = { id: a.id, letter, word, votes: [] };
        s.endsAt = now + CHALLENGE_MS;
        return { state: s };
      }
      return { state: commit(s, a.id, letter, '', now) };
    }
    case 'challenge': {
      if (s.phase !== 'challenge' || !me || a.id === s.pending.id || s.pending.votes.includes(a.id)) return { state: s };
      s.pending.votes.push(a.id);
      const voters = s.players.filter((p) => p.id !== s.pending.id && p.connected).length;
      if (s.pending.votes.length > voters / 2) {
        const out = s.pending.id;
        s.pending = null;
        s.phase = 'playing';
        return { state: eliminate(s, out, now, 'reto') };
      }
      return { state: s };
    }
    case 'tick': {
      if (now < s.endsAt) return { state: s };
      if (s.phase === 'playing') return { state: eliminate(s, s.turn, now, 'tiempo') };
      if (s.phase === 'challenge') {
        const { id, letter, word } = s.pending;
        s.pending = null;
        return { state: commit(s, id, letter, word, now) };
      }
      if (s.phase === 'roundEnd') return { state: nextRound(s, now) };
      return { state: s };
    }
    case 'lobby': {
      s.phase = 'lobby';
      s.players = s.players.filter((p) => p.connected);
      s.players.forEach((p) => { p.cards = 0; p.alive = true; });
      s.turn = null;
      return { state: s };
    }
  }
  return err('Acción desconocida');
}

function nextRound(s, now) {
  if (!s.deck.length) s.deck = shuffle(s.settings.categories);
  s.category = s.deck.pop();
  s.used = [];
  s.words = [];
  s.pending = null;
  s.lastOut = null;
  s.roundWinner = null;
  s.players.forEach((p) => (p.alive = true));
  s.starter = (s.starter + 1) % s.players.length;
  s.turn = s.players[s.starter].id;
  s.phase = 'playing';
  s.endsAt = now + s.settings.turnSecs * 1000;
  return s;
}

function commit(s, id, letter, word, now) {
  s.used.push(letter);
  s.words.push({ id, letter, word });
  if (s.used.length >= s.settings.letters.length) s.used = []; // tablero lleno: se reinicia y sigue la ronda
  s.phase = 'playing';
  return advance(s, id, now);
}

function advance(s, fromId, now) {
  const i = s.players.findIndex((p) => p.id === fromId);
  for (let k = 1; k <= s.players.length; k++) {
    const p = s.players[(i + k) % s.players.length];
    if (p.alive) { s.turn = p.id; break; }
  }
  s.endsAt = now + s.settings.turnSecs * 1000;
  return s;
}

function eliminate(s, id, now, why) {
  const p = s.players.find((x) => x.id === id);
  if (p) p.alive = false;
  s.lastOut = { id, why };
  const left = alive(s);
  if (left.length <= 1) {
    const w = left[0];
    if (w) w.cards++;
    s.roundWinner = w?.id ?? null;
    s.turn = null;
    if (w && w.cards >= s.settings.goal) { s.phase = 'gameEnd'; s.winner = w.id; }
    else { s.phase = 'roundEnd'; s.endsAt = now + ROUND_END_MS; }
    return s;
  }
  return advance(s, id, now);
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
