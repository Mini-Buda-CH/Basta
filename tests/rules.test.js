// Pruebas de las reglas del juego. Se corren con: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { apply, createState, firstLetter } from '../src/features/game/rules.js';

// Aplica una acción y falla si el juego la rechaza.
function run(state, action, now = 0) {
  const result = apply(state, action, now);

  if (result.error) {
    throw new Error(result.error);
  }

  return result.state;
}

// Partida ya iniciada con jugadores p1, p2, p3...
function newGame({ mode = 'presencial', players = 3, letters = ['A', 'B', 'C'], goal = 2 } = {}) {
  let state = createState('ABCDE', ['Frutas']);

  for (let i = 1; i <= players; i++) {
    state = run(state, { type: 'join', id: `p${i}`, name: `J${i}` });
  }

  state = run(state, { type: 'settings', settings: { mode, letters, goal } });

  return run(state, { type: 'start' });
}

test('la primera letra ignora acentos y respeta la Ñ', () => {
  assert.equal(firstLetter(' árbol'), 'A');
  assert.equal(firstLetter('ñandú'), 'Ñ');
});

test('la letra usada se bloquea y el turno avanza', () => {
  let state = newGame();
  assert.equal(state.turn, 'p1');

  state = run(state, { type: 'pick', id: 'p1', letter: 'A' });
  assert.deepEqual(state.used, ['A']);
  assert.equal(state.turn, 'p2');

  const repeated = apply(state, { type: 'pick', id: 'p2', letter: 'A' });
  assert.match(repeated.error, /disponible/);

  const outOfTurn = apply(state, { type: 'pick', id: 'p3', letter: 'B' });
  assert.match(outOfTurn.error, /turno/);
});

test('el tablero lleno se reinicia', () => {
  let state = newGame();

  state = run(state, { type: 'pick', id: 'p1', letter: 'A' });
  state = run(state, { type: 'pick', id: 'p2', letter: 'B' });
  state = run(state, { type: 'pick', id: 'p3', letter: 'C' });

  assert.deepEqual(state.used, []);
  assert.equal(state.turn, 'p1');
});

test('el tiempo elimina, el último gana la carta y la meta termina la partida', () => {
  let state = newGame({ players: 2, goal: 2 });

  // A los 5 s todavía no vence.
  state = run(state, { type: 'tick' }, 5_000);
  assert.equal(state.phase, 'playing');

  // A los 10 s vence p1 y gana p2.
  state = run(state, { type: 'tick' }, 10_000);
  assert.equal(state.phase, 'roundEnd');
  assert.equal(state.roundWinner, 'p2');

  // Nueva ronda: empieza p2.
  state = run(state, { type: 'tick' }, 15_000);
  assert.equal(state.turn, 'p2');

  // p2 juega, vence p1 y p2 llega a 2 cartas.
  state = run(state, { type: 'pick', id: 'p2', letter: 'A' }, 15_000);
  state = run(state, { type: 'tick' }, 25_000);
  assert.equal(state.phase, 'gameEnd');
  assert.equal(state.winner, 'p2');
});

test('modo remoto: valida la palabra, el reto por mayoría elimina y sin reto se confirma', () => {
  let state = newGame({ mode: 'remoto' });

  const wrongLetter = apply(state, { type: 'pick', id: 'p1', letter: 'A', word: 'Banana' });
  assert.match(wrongLetter.error, /no empieza/);

  // Sin retos, la palabra se confirma al terminar el tiempo.
  state = run(state, { type: 'pick', id: 'p1', letter: 'A', word: 'Aguacate' });
  assert.equal(state.phase, 'challenge');

  state = run(state, { type: 'tick' }, 3_000);
  assert.equal(state.phase, 'playing');
  assert.equal(state.turn, 'p2');

  const usedLetter = apply(state, { type: 'pick', id: 'p2', letter: 'A', word: 'aguacate' });
  assert.match(usedLetter.error, /disponible/);

  // Un reto de dos posibles no es mayoría; el segundo sí.
  state = run(state, { type: 'pick', id: 'p2', letter: 'B', word: 'Bxyz' }, 3_000);
  state = run(state, { type: 'challenge', id: 'p1' }, 3_100);
  assert.equal(state.phase, 'challenge');

  state = run(state, { type: 'challenge', id: 'p3' }, 3_200);
  assert.equal(state.players.find((player) => player.id === 'p2').alive, false);
  assert.equal(state.turn, 'p3');
});

test('no se puede entrar a una partida empezada, pero sí reconectar', () => {
  const state = newGame();

  const newcomer = apply(state, { type: 'join', id: 'p9', name: 'X' });
  assert.match(newcomer.error, /empezó/);

  const returning = apply(state, { type: 'join', id: 'p1', name: 'J1' });
  assert.ok(!returning.error);
});
