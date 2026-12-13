// Piezas de interfaz que se repiten entre pantallas.

import { isMuted } from '../features/feedback/sound.js';
import { app, escapeHtml, me } from '../app/state.js';

const ICON_PATHS = {
  soundOn:
    '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  soundOff: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  exit: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
};

const STATUS_TEXT = {
  ok: '',
  conectando: 'Conectando…',
  'sin-sala': 'Buscando la sala…',
  error: 'Sin conexión, reintentando…',
};

export function icon(name) {
  return `
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
      stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      ${ICON_PATHS[name]}
    </svg>`;
}

export function avatar(player, big = false) {
  return `
    <span class="avatar${big ? ' big' : ''}" style="--c:${escapeHtml(player.color)}" aria-hidden="true">
      ${escapeHtml(player.emoji)}
    </span>`;
}

export function logo(size = 40) {
  return `<img src="./assets/img/logo-blanco.png" alt="CH" width="${size}" height="${size}" class="logo">`;
}

export function roomChip() {
  return `<span class="chip">SALA <b>${escapeHtml(app.code)}</b></span>`;
}

export function topbar() {
  const status = STATUS_TEXT[app.status] ?? '';
  const muted = isMuted();

  return `
    <header class="bar">
      ${logo()}
      ${roomChip()}
      ${status ? `<span class="chip chip-warn" role="status">${status}</span>` : ''}
      <span class="grow"></span>
      <button class="btn btn-ghost btn-icon" data-act="mute" aria-label="Silenciar" aria-pressed="${muted}">
        ${icon(muted ? 'soundOff' : 'soundOn')}
      </button>
      <button class="btn btn-ghost btn-icon" data-act="leave" aria-label="Salir de la sala">
        ${icon('exit')}
      </button>
    </header>`;
}

function playerItem(player, showCards) {
  const game = app.game;
  const inLobby = game.phase === 'lobby';
  const isOut = !player.alive && !inLobby;
  const canKick = app.role === 'host' && inLobby && player.id !== me.id;

  const classes = [
    'player',
    isOut ? 'out' : '',
    player.id === game.turn ? 'turn' : '',
    player.connected ? '' : 'off',
  ]
    .filter(Boolean)
    .join(' ');

  const cards = `
    <span class="cards" aria-label="${player.cards} de ${game.settings.goal} cartas">
      ${player.cards}<small>/${game.settings.goal}</small>
    </span>`;

  const kick = `
    <button class="x" data-act="kick" data-v="${escapeHtml(player.id)}"
      aria-label="Sacar a ${escapeHtml(player.name)}">×</button>`;

  return `
    <li class="${classes}">
      ${avatar(player)}
      <span class="pname">${escapeHtml(player.name)}${player.id === me.id ? ' (tú)' : ''}</span>
      ${player.connected ? '' : '<span class="tag">sin conexión</span>'}
      ${isOut ? '<span class="tag">fuera</span>' : ''}
      ${showCards ? cards : ''}
      ${canKick ? kick : ''}
    </li>`;
}

export function playersList(showCards) {
  const items = app.game.players.map((player) => playerItem(player, showCards));

  return `<ul class="players">${items.join('')}</ul>`;
}
