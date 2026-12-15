// Punto de entrada: conecta la interfaz y reanuda la sala si se recargó la página.

import { bindEvents } from './app/events.js';
import { startClient, startHost } from './app/session.js';
import { HOST_TTL, app, me, render, setRender, store } from './app/state.js';
import { startClock } from './app/timers.js';
import { validCode } from './features/rooms/network.js';
import { renderApp } from './views/render.js';

const root = document.getElementById('app');

setRender(() => renderApp(root));
bindEvents(root);
startClock();

// Reanudar desde la URL

const params = new URLSearchParams(location.search);
const hostCode = params.get('host');
const roomCode = params.get('sala')?.toUpperCase();
const savedHost = store.get('basta.host');
const savedRoom = store.get('basta.room', sessionStorage);

const canResumeHost =
  hostCode && savedHost?.code === hostCode && Date.now() - savedHost.savedAt < HOST_TTL;

const hasRoomCode = Boolean(roomCode) && validCode(roomCode);

const canRejoin =
  hasRoomCode &&
  savedRoom?.code === roomCode &&
  (savedRoom.role === 'spectator' || Boolean(me.name));

if (canResumeHost) {
  startHost(hostCode, savedHost);
} else if (canRejoin) {
  startClient(roomCode, savedRoom.role);
} else if (hasRoomCode) {
  app.code = roomCode;
  app.profileFor = 'join';
  app.view = 'profile';
  render();
} else {
  render();
}

// Modo sin conexión e instalación como app.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
