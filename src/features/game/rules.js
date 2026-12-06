// Reglas del juego. Lógica pura: sin pantalla ni red, para poder probarla.

export const ALL_LETTERS = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');

// Por defecto se quitan las letras difíciles.
export const DEFAULT_LETTERS = ALL_LETTERS.filter((letter) => !'ÑKQWXYZ'.includes(letter));

export const MAX_PLAYERS = 10;

// Tiempo para retar una palabra en modo remoto.
export const CHALLENGE_MS = 3000;

// Pausa entre rondas.
export const ROUND_END_MS = 5000;

const TURN_OPTIONS = [5, 10, 15, 20];

export function createState(code, categories = []) {
  return {
    code,

    settings: {
      mode: 'presencial',
      turnSecs: 10,
      goal: 5,
      letters: [...DEFAULT_LETTERS],
      categories: [...categories],
    },

    // lobby, playing, challenge, roundEnd o gameEnd
    phase: 'lobby',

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

// Primera letra sin acentos, pero respetando la Ñ.
export function firstLetter(word) {
  const char = word.trim().charAt(0).toUpperCase();

  if (char === 'Ñ') {
    return char;
  }

  return char.normalize('NFD').charAt(0);
}

const normalize = (word) => word.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const alivePlayers = (state) => state.players.filter((player) => player.alive);

const cleanText = (value, maxLength) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);

// Aplica una acción y devuelve { state, error }. Recibe la hora para poder probarla.
export function apply(current, action, now = Date.now()) {
  const state = structuredClone(current);
  const fail = (error) => ({ state, error });
  const ok = (next = state) => ({ state: next });
  const player = state.players.find((item) => item.id === action.id);

  switch (action.type) {
    case 'join':
      return join(state, action, player, fail, ok);

    case 'leave':
      return leave(state, player, ok);

    case 'kick':
      return kick(state, action, fail, ok);

    case 'settings':
      return updateSettings(state, action.settings, fail, ok);

    case 'start':
      return start(state, now, fail, ok);

    case 'pick':
      return pick(state, action, now, fail, ok);

    case 'challenge':
      return challenge(state, action, player, now, ok);

    case 'tick':
      return tick(state, now, ok);

    case 'lobby':
      return backToLobby(state, ok);
  }

  return fail('Acción desconocida');
}

function join(state, action, player, fail, ok) {
  const name = cleanText(action.name, 16);

  if (!name) {
    return fail('Escribe tu nombre');
  }

  const profile = {
    name,
    emoji: cleanText(action.emoji, 4) || '🙂',
    color: /^#[0-9a-f]{6}$/i.test(action.color) ? action.color : '#de2761',
  };

  // Si ya estaba, solo se reconecta.
  if (player) {
    Object.assign(player, profile, { connected: true });
    return ok();
  }

  if (state.phase !== 'lobby') {
    return fail('La partida ya empezó; espera a la siguiente');
  }

  if (state.players.length >= MAX_PLAYERS) {
    return fail('Sala llena (máx. 10)');
  }

  state.players.push({
    id: action.id,
    ...profile,
    cards: 0,
    alive: true,
    connected: true,
  });

  return ok();
}

function leave(state, player, ok) {
  if (!player) {
    return ok();
  }

  if (state.phase === 'lobby') {
    state.players = state.players.filter((item) => item !== player);
    return ok();
  }

  // Durante la partida se queda; si no vuelve, se le acaba el tiempo.
  player.connected = false;
  return ok();
}

function kick(state, action, fail, ok) {
  if (state.phase !== 'lobby') {
    return fail('Solo en el lobby');
  }

  state.players = state.players.filter((item) => item.id !== action.target);
  return ok();
}

function updateSettings(state, changes, fail, ok) {
  if (state.phase !== 'lobby') {
    return fail('Solo en el lobby');
  }

  const settings = state.settings;

  if (['presencial', 'remoto'].includes(changes.mode)) {
    settings.mode = changes.mode;
  }

  if (TURN_OPTIONS.includes(changes.turnSecs)) {
    settings.turnSecs = changes.turnSecs;
  }

  if (Number.isInteger(changes.goal) && changes.goal >= 1 && changes.goal <= 20) {
    settings.goal = changes.goal;
  }

  if (Array.isArray(changes.letters)) {
    settings.letters = ALL_LETTERS.filter((letter) => changes.letters.includes(letter));
  }

  if (Array.isArray(changes.categories)) {
    const cleaned = changes.categories.map((category) => cleanText(category, 60)).filter(Boolean);
    settings.categories = [...new Set(cleaned)];
  }

  return ok();
}

function start(state, now, fail, ok) {
  if (state.phase !== 'lobby') {
    return fail('La partida ya empezó');
  }

  if (state.players.length < 2) {
    return fail('Se necesitan al menos 2 jugadores');
  }

  if (state.settings.letters.length < 2) {
    return fail('Activa al menos 2 letras');
  }

  if (!state.settings.categories.length) {
    return fail('Agrega al menos una categoría');
  }

  state.players.forEach((player) => {
    player.cards = 0;
  });

  state.deck = [];
  state.starter = -1;
  state.winner = null;

  return ok(nextRound(state, now));
}

function pick(state, action, now, fail, ok) {
  if (state.phase !== 'playing') {
    return fail('No es momento de jugar');
  }

  if (state.turn !== action.id) {
    return fail('No es tu turno');
  }

  const letter = action.letter;
  const available = state.settings.letters.includes(letter) && !state.used.includes(letter);

  if (!available) {
    return fail('Esa letra ya no está disponible');
  }

  if (state.settings.mode !== 'remoto') {
    return ok(commit(state, action.id, letter, '', now));
  }

  // Modo remoto: validar la palabra y abrir el reto.
  const word = cleanText(action.word, 40);

  if (!word) {
    return fail('Escribe tu palabra');
  }

  if (firstLetter(word) !== letter) {
    return fail(`"${word}" no empieza con ${letter}`);
  }

  const repeated = state.words.some((entry) => normalize(entry.word) === normalize(word));

  if (repeated) {
    return fail('Esa palabra ya se dijo');
  }

  state.phase = 'challenge';
  state.pending = { id: action.id, letter, word, votes: [] };
  state.endsAt = now + CHALLENGE_MS;

  return ok();
}

function challenge(state, action, player, now, ok) {
  const pending = state.pending;

  const ignored =
    state.phase !== 'challenge' ||
    !player ||
    action.id === pending.id ||
    pending.votes.includes(action.id);

  if (ignored) {
    return ok();
  }

  pending.votes.push(action.id);

  const voters = state.players.filter((item) => item.id !== pending.id && item.connected).length;

  // Si la mayoría reta, el jugador queda fuera.
  if (pending.votes.length > voters / 2) {
    state.pending = null;
    state.phase = 'playing';
    return ok(eliminate(state, pending.id, now, 'reto'));
  }

  return ok();
}

function tick(state, now, ok) {
  if (now < state.endsAt) {
    return ok();
  }

  if (state.phase === 'playing') {
    return ok(eliminate(state, state.turn, now, 'tiempo'));
  }

  if (state.phase === 'challenge') {
    const { id, letter, word } = state.pending;
    state.pending = null;
    return ok(commit(state, id, letter, word, now));
  }

  if (state.phase === 'roundEnd') {
    return ok(nextRound(state, now));
  }

  return ok();
}

function backToLobby(state, ok) {
  state.phase = 'lobby';
  state.players = state.players.filter((player) => player.connected);

  state.players.forEach((player) => {
    player.cards = 0;
    player.alive = true;
  });

  state.turn = null;
  return ok();
}

function nextRound(state, now) {
  if (!state.deck.length) {
    state.deck = shuffle(state.settings.categories);
  }

  state.category = state.deck.pop();
  state.used = [];
  state.words = [];
  state.pending = null;
  state.lastOut = null;
  state.roundWinner = null;

  state.players.forEach((player) => {
    player.alive = true;
  });

  // Cada ronda empieza el siguiente jugador.
  state.starter = (state.starter + 1) % state.players.length;
  state.turn = state.players[state.starter].id;
  state.phase = 'playing';
  state.endsAt = now + state.settings.turnSecs * 1000;

  return state;
}

function commit(state, id, letter, word, now) {
  state.used.push(letter);
  state.words.push({ id, letter, word });

  // Tablero lleno: se reinicia y sigue la ronda.
  if (state.used.length >= state.settings.letters.length) {
    state.used = [];
  }

  state.phase = 'playing';
  return advance(state, id, now);
}

function advance(state, fromId, now) {
  const index = state.players.findIndex((player) => player.id === fromId);
  const total = state.players.length;

  for (let step = 1; step <= total; step++) {
    const next = state.players[(index + step) % total];

    if (next.alive) {
      state.turn = next.id;
      break;
    }
  }

  state.endsAt = now + state.settings.turnSecs * 1000;
  return state;
}

function eliminate(state, id, now, why) {
  const player = state.players.find((item) => item.id === id);

  if (player) {
    player.alive = false;
  }

  state.lastOut = { id, why };

  const left = alivePlayers(state);

  if (left.length > 1) {
    return advance(state, id, now);
  }

  // Último en pie: gana la carta.
  const winner = left[0];

  if (winner) {
    winner.cards++;
  }

  state.roundWinner = winner?.id ?? null;
  state.turn = null;

  if (winner && winner.cards >= state.settings.goal) {
    state.phase = 'gameEnd';
    state.winner = winner.id;
    return state;
  }

  state.phase = 'roundEnd';
  state.endsAt = now + ROUND_END_MS;
  return state;
}

function shuffle(list) {
  const copy = [...list];

  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}
