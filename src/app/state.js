// Estado compartido de la app y utilidades básicas.

export const EMOJIS = ['🦊', '🐸', '🐼', '🐙', '🦄', '🐯', '🐵', '🐧', '🦖', '🐝', '👽', '🤖'];

export const COLORS = [
  '#57f287',
  '#00b0f4',
  '#fda220',
  '#de2761',
  '#eb459e',
  '#8891f2',
  '#fee75c',
  '#ffffff',
];

// Tiempo máximo para reanudar una sala guardada.
export const HOST_TTL = 12 * 3600e3;

// Almacenamiento seguro: si el navegador lo bloquea, no truena.
export const store = {
  get(key, storage = localStorage) {
    try {
      return JSON.parse(storage.getItem(key));
    } catch {
      return null;
    }
  },

  set(key, value, storage = localStorage) {
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch {}
  },

  remove(key, storage = localStorage) {
    try {
      storage.removeItem(key);
    } catch {}
  },
};

const pickRandom = (list) => list[Math.floor(Math.random() * list.length)];

// Perfil de este dispositivo.
export const me = store.get('basta.me') ?? {
  id: crypto.randomUUID(),
  name: '',
  emoji: pickRandom(EMOJIS),
  color: pickRandom(COLORS),
};

export const app = {
  // home, profile o room
  view: 'home',

  // host, player o spectator
  role: null,

  code: '',
  game: null,

  // Diferencia entre el reloj del anfitrión y el local.
  offset: 0,

  net: null,

  // Solo anfitrión: id y rol de cada conexión.
  conns: new Map(),

  hostPlays: false,
  status: 'ok',
  toast: '',
  qr: '',

  // join o host
  profileFor: 'join',

  word: '',
};

export const now = () => Date.now() + app.offset;

export const findPlayer = (id) => app.game?.players.find((player) => player.id === id);

export const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export const joinUrl = (code) => `${location.origin}${location.pathname}?sala=${code}`;

// El render se registra desde main.js para evitar dependencias circulares.
let renderView = () => {};

export function setRender(fn) {
  renderView = fn;
}

export function render() {
  renderView();
}

// Mostrar texto temporal al pie.
let toastTimer;

export function toast(message) {
  app.toast = message;
  render();
  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    app.toast = '';
    render();
  }, 3200);
}
