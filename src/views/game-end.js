// Pantalla final: ganador y marcador.

import { app, escapeHtml, findPlayer } from '../app/state.js';
import { avatar } from './components.js';

function rankingItem(player) {
  return `
    <li class="player">
      ${avatar(player)}
      <span class="pname">${escapeHtml(player.name)}</span>
      <span class="cards">${player.cards}</span>
    </li>`;
}

export function gameEndView() {
  const game = app.game;
  const winner = findPlayer(game.winner);
  const ranking = [...game.players].sort((a, b) => b.cards - a.cards);

  const nextStep =
    app.role === 'host'
      ? '<button class="btn btn-primary" data-act="to-lobby">Nueva partida</button>'
      : '<p class="muted center">El anfitrión puede iniciar otra partida.</p>';

  return `
    <div class="game">
      <section class="card card-orange banner stack">
        ${winner ? avatar(winner, true) : ''}
        <h2 class="display">${escapeHtml(winner?.name ?? '')} GANA</h2>
        <p>${winner?.cards ?? 0} cartas. ¡BASTA!</p>
      </section>

      <section class="card card-dark">
        <h2 class="h3">MARCADOR FINAL</h2>
        <ol class="players">${ranking.map(rankingItem).join('')}</ol>
      </section>

      ${nextStep}
    </div>`;
}
