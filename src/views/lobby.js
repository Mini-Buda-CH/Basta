// Sala de espera: QR, jugadores y ajustes del anfitrión.

import { CATEGORIAS } from '../features/game/categories.js';
import { ALL_LETTERS, MAX_PLAYERS } from '../features/game/rules.js';
import { app, escapeHtml, joinUrl } from '../app/state.js';
import { playersList } from './components.js';

const MODES = [
  ['presencial', 'Presencial'],
  ['remoto', 'Remoto'],
];

const TURN_TIMES = [
  [5, '5s'],
  [10, '10s'],
  [15, '15s'],
  [20, '20s'],
];

// Botones de opción única.
function segmented(key, label, options, current) {
  const buttons = options.map(([value, text]) => {
    const selected = value === current;

    return `
      <button role="radio" aria-checked="${selected}" class="${selected ? 'on' : ''}"
        data-act="set" data-k="${key}" data-v="${value}">${text}</button>`;
  });

  return `<div class="seg" role="radiogroup" aria-label="${label}">${buttons.join('')}</div>`;
}

function letterToggle(letter, active) {
  const on = active.includes(letter);

  return `
    <button aria-pressed="${on}" aria-label="Letra ${letter}" class="${on ? 'on' : ''}"
      data-act="letter" data-v="${letter}">${letter}</button>`;
}

function joinCard() {
  return `
    <section class="card card-purple join-card">
      <div class="qr" role="img" aria-label="Código QR para unirse a la sala">${app.qr}</div>
      <div class="stack">
        <span class="label">Escanea o entra con el código</span>
        <div class="bigcode">${escapeHtml(app.code)}</div>
        <span class="url">${escapeHtml(joinUrl(app.code))}</span>
      </div>
    </section>`;
}

function waitingCard(settings) {
  const mode = settings.mode === 'remoto' ? 'Remoto (escriben)' : 'Presencial (en voz alta)';

  const summary = [
    mode,
    `${settings.turnSecs}s por turno`,
    `${settings.goal} cartas para ganar`,
    `${settings.letters.length} letras`,
    `${settings.categories.length} categorías`,
  ].join(' · ');

  return `
    <section class="card card-purple stack">
      <h2 class="h2">¡ESTÁS DENTRO!</h2>
      <p>Esperando a que el anfitrión empiece la partida…</p>
      <p class="muted">${escapeHtml(summary)}</p>
    </section>`;
}

function playersCard(isHost) {
  const players = app.game.players;

  const list = players.length
    ? playersList(false)
    : '<p class="muted">Aún no hay nadie. ¡Escanea el QR!</p>';

  const hostPlayButton =
    isHost && !app.hostPlays
      ? '<button class="btn btn-ghost btn-sm" data-act="host-play">Jugar también desde este dispositivo</button>'
      : '';

  return `
    <section class="card card-dark stack">
      <h2 class="h3">JUGADORES ${players.length}/${MAX_PLAYERS}</h2>
      ${list}
      ${hostPlayButton}
    </section>`;
}

function settingsCard(settings) {
  const notEnough = app.game.players.length < 2;

  const modeHint =
    settings.mode === 'remoto'
      ? 'Cada quien escribe su palabra; los demás pueden retarla durante 3 s.'
      : 'Dicen la palabra en voz alta y tocan su letra.';

  const resetButton = CATEGORIAS.length
    ? '<button class="btn btn-ghost btn-sm" data-act="reset-cats">Restaurar lista base</button>'
    : '';

  return `
    <section class="card card-dark stack settings">
      <h2 class="h3">AJUSTES</h2>

      <span class="label">Modo</span>
      ${segmented('mode', 'Modo', MODES, settings.mode)}
      <p class="muted small">${modeHint}</p>

      <span class="label">Tiempo por turno</span>
      ${segmented('turnSecs', 'Tiempo por turno', TURN_TIMES, settings.turnSecs)}

      <label class="label" for="goal">Cartas para ganar</label>
      <input id="goal" class="input input-num" type="number" min="1" max="20"
        value="${settings.goal}" data-set="goal">

      <span class="label">Letras del tablero (${settings.letters.length})</span>
      <div class="letters-toggle">
        ${ALL_LETTERS.map((letter) => letterToggle(letter, settings.letters)).join('')}
      </div>

      <label class="label" for="cats">Categorías (${settings.categories.length}), una por línea</label>
      <textarea id="cats" class="input" rows="7" data-set="categories"
        placeholder="Frutas&#10;Marcas de autos&#10;Cosas que hay en una cocina">${escapeHtml(settings.categories.join('\n'))}</textarea>
      ${resetButton}

      <button class="btn btn-primary" data-act="start" ${notEnough ? 'disabled' : ''}>Empezar partida</button>
      ${notEnough ? '<p class="muted small">Se necesitan al menos 2 jugadores.</p>' : ''}
    </section>`;
}

export function lobbyView() {
  const settings = app.game.settings;
  const isHost = app.role === 'host';

  return `
    <div class="lobby">
      ${isHost ? joinCard() : waitingCard(settings)}
      ${playersCard(isHost)}
      ${isHost ? settingsCard(settings) : ''}
    </div>`;
}
