// Temporizador visible y reloj oficial del anfitrión.

import { sfx } from '../features/feedback/sound.js';
import { dispatch } from './session.js';
import { app, me, now } from './state.js';

const TIMED_PHASES = ['playing', 'challenge', 'roundEnd'];

let lastSecond = null;

// Actualiza el contador sin volver a pintar toda la pantalla.
export function tickTimers() {
  const game = app.game;

  if (!game || !TIMED_PHASES.includes(game.phase)) {
    return;
  }

  const total = game.phase === 'playing' ? game.settings.turnSecs * 1000 : 0;
  const left = Math.max(0, game.endsAt - now());
  const seconds = Math.ceil(left / 1000);

  document.querySelectorAll('[data-timer="secs"]').forEach((element) => {
    element.textContent = seconds;
  });

  const bar = document.querySelector('[data-timer="bar"]');

  if (bar && total) {
    bar.style.setProperty('--p', (left / total).toFixed(3));
    bar.classList.toggle('hot', seconds <= 3);
  }

  const lastThree = seconds > 0 && seconds <= 3 && seconds !== lastSecond;
  const listening = game.turn === me.id || app.role !== 'player';

  if (game.phase === 'playing' && lastThree && listening) {
    sfx('tick');
  }

  lastSecond = seconds;
}

export function startClock() {
  setInterval(() => {
    tickTimers();

    const game = app.game;
    const expired = game && TIMED_PHASES.includes(game.phase) && Date.now() >= game.endsAt;

    // Solo el anfitrión hace avanzar el juego.
    if (app.role === 'host' && expired) {
      dispatch({ type: 'tick' });
    }
  }, 100);
}
