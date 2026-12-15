// Pantalla de juego: categoría, turno, tablero y marcador.

import { app, escapeHtml, findPlayer, me } from '../app/state.js';
import { avatar, playersList } from './components.js';

const outReason = (why) => (why === 'reto' ? 'fue retado' : 'se quedó sin tiempo');

function roundEndBanner(game) {
  const winner = findPlayer(game.roundWinner);
  const out = game.lastOut && findPlayer(game.lastOut.id);

  const title = winner
    ? `${avatar(winner)} ${escapeHtml(winner.name)} SE LLEVA LA CARTA`
    : 'NADIE GANA LA CARTA';

  const outLine = out ? `<p>${escapeHtml(out.name)} ${outReason(game.lastOut.why)}.</p>` : '';

  return `
    <section class="card card-orange banner" aria-live="polite">
      <h2 class="h2">${title}</h2>
      ${outLine}
      <p>Siguiente ronda en <b data-timer="secs"></b> s</p>
    </section>`;
}

function challengeBanner(game) {
  const pending = game.pending;
  const speaker = findPlayer(pending.id);
  const isPlayer = Boolean(findPlayer(me.id));
  const canVote = isPlayer && pending.id !== me.id && !pending.votes.includes(me.id);

  const voteButton = canVote
    ? '<button class="btn btn-primary btn-xl" data-act="challenge">¡RETO!</button>'
    : '';

  return `
    <section class="card card-orange banner" aria-live="polite">
      <p class="label">${escapeHtml(speaker?.name)} dice:</p>
      <div class="word">${escapeHtml(pending.word)}</div>
      <p>¿Vale? Retos: ${pending.votes.length} · se confirma en <b data-timer="secs"></b> s</p>
      ${voteButton}
    </section>`;
}

function outNotice(game) {
  const out = findPlayer(game.lastOut.id);

  return `
    <p class="outline" role="status">
      ${avatar(out)} ${escapeHtml(out.name)} ${outReason(game.lastOut.why)} y queda fuera de la ronda.
    </p>`;
}

function banner(game) {
  if (game.phase === 'roundEnd') {
    return roundEndBanner(game);
  }

  if (game.phase === 'challenge') {
    return challengeBanner(game);
  }

  if (game.phase === 'playing' && game.lastOut && findPlayer(game.lastOut.id)) {
    return outNotice(game);
  }

  return '';
}

function turnLine(game, myTurn) {
  const current = findPlayer(game.turn);

  if (game.phase !== 'playing' || !current) {
    return '';
  }

  if (myTurn) {
    return '<b class="you">¡TU TURNO!</b>';
  }

  return `Turno de ${avatar(current)} <b>${escapeHtml(current.name)}</b>`;
}

function wordInput() {
  return `
    <section class="card card-dark stack">
      <label class="label" for="word">Tu palabra (luego toca su letra o Enter)</label>
      <input id="word" class="input input-xl" maxlength="40" autocomplete="off"
        autocapitalize="sentences" value="${escapeHtml(app.word)}" placeholder="Escribe tu palabra">
    </section>`;
}

function letterKey(letter, game, myTurn) {
  const used = game.used.includes(letter);

  return `
    <button class="key${used ? ' used' : ''}" data-act="pick" data-v="${letter}"
      ${!myTurn || used ? 'disabled' : ''} aria-label="Letra ${letter}${used ? ', usada' : ''}">
      ${letter}
    </button>`;
}

export function playView() {
  const game = app.game;
  const settings = game.settings;
  const myTurn = game.turn === me.id && game.phase === 'playing';
  const remote = settings.mode === 'remoto';

  const timer =
    game.phase === 'playing'
      ? '<div class="timer" data-timer="bar"><div class="fill"></div><span data-timer="secs"></span></div>'
      : '';

  const usedWords =
    remote && game.words.length
      ? `<p class="muted small words">${game.words.map((entry) => escapeHtml(entry.word)).join(' · ')}</p>`
      : '';

  return `
    <div class="game">
      <section class="card card-purple category">
        <span class="label">Categoría</span>
        <h2 class="cat">${escapeHtml(game.category)}</h2>
        <div class="turnline" aria-live="polite">${turnLine(game, myTurn)}</div>
        ${timer}
      </section>

      ${banner(game)}
      ${myTurn && remote ? wordInput() : ''}

      <section class="card card-dark board-card">
        <div class="board" role="group" aria-label="Tablero de letras">
          ${settings.letters.map((letter) => letterKey(letter, game, myTurn)).join('')}
        </div>
        ${usedWords}
      </section>

      <section class="card card-dark score">
        <h2 class="h3">MARCADOR</h2>
        ${playersList(true)}
      </section>
    </div>`;
}
