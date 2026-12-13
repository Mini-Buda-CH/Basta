// Pinta la pantalla actual y conserva el foco del usuario.

import { tickTimers } from '../app/timers.js';
import { app, escapeHtml } from '../app/state.js';
import { topbar } from './components.js';
import { gameEndView } from './game-end.js';
import { homeView } from './home.js';
import { lobbyView } from './lobby.js';
import { playView } from './play.js';
import { profileView } from './profile.js';

function connectingView() {
  return `
    <main class="narrow">
      ${topbar()}
      <section class="card card-dark stack">
        <h2 class="h2">CONECTANDO…</h2>
        <p>
          Buscando la sala ${escapeHtml(app.code)}. Si el anfitrión está recargando,
          espera unos segundos.
        </p>
      </section>
    </main>`;
}

function roomView() {
  const game = app.game;

  if (!game) {
    return connectingView();
  }

  const layout = app.role === 'host' || app.role === 'spectator' ? 'tv' : 'phone';

  let content = playView;

  if (game.phase === 'lobby') {
    content = lobbyView;
  }

  if (game.phase === 'gameEnd') {
    content = gameEndView;
  }

  return `<main class="${layout}">${topbar()}${content()}</main>`;
}

const VIEWS = {
  home: homeView,
  profile: profileView,
  room: roomView,
};

export function renderApp(root) {
  // Guardar foco y cursor para no perderlos al repintar.
  const focused = document.activeElement;

  const keep = focused?.id && {
    id: focused.id,
    start: focused.selectionStart,
    end: focused.selectionEnd,
    value: focused.value,
  };

  const toast = app.toast ? `<div class="toast" role="status">${escapeHtml(app.toast)}</div>` : '';

  root.innerHTML = VIEWS[app.view]() + toast;

  const element = keep && document.getElementById(keep.id);

  if (element) {
    if (element.tagName === 'INPUT' && element.type !== 'number') {
      element.value = keep.value;
    }

    element.focus();

    try {
      element.setSelectionRange(keep.start, keep.end);
    } catch {}
  }

  tickTimers();
}
