import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apply, createState, firstLetter } from './game.js';

const run = (s, a, now = 0) => {
  const r = apply(s, a, now);
  if (r.error) throw new Error(r.error);
  return r.state;
};

function game({ mode = 'presencial', players = 3, letters = ['A', 'B', 'C'], goal = 2 } = {}) {
  let s = createState('ABCDE', ['Frutas']);
  for (let i = 1; i <= players; i++) s = run(s, { type: 'join', id: 'p' + i, name: 'J' + i });
  s = run(s, { type: 'settings', settings: { mode, letters, goal } });
  return run(s, { type: 'start' });
}

test('primera letra ignora acentos y respeta Ñ', () => {
  assert.equal(firstLetter(' árbol'), 'A');
  assert.equal(firstLetter('ñandú'), 'Ñ');
});

test('letra usada se bloquea y el turno avanza', () => {
  let s = game();
  assert.equal(s.turn, 'p1');
  s = run(s, { type: 'pick', id: 'p1', letter: 'A' });
  assert.deepEqual(s.used, ['A']);
  assert.equal(s.turn, 'p2');
  assert.match(apply(s, { type: 'pick', id: 'p2', letter: 'A' }).error, /disponible/);
  assert.match(apply(s, { type: 'pick', id: 'p3', letter: 'B' }).error, /turno/);
});

test('tablero lleno se reinicia', () => {
  let s = game();
  s = run(s, { type: 'pick', id: 'p1', letter: 'A' });
  s = run(s, { type: 'pick', id: 'p2', letter: 'B' });
  s = run(s, { type: 'pick', id: 'p3', letter: 'C' });
  assert.deepEqual(s.used, []);
  assert.equal(s.turn, 'p1');
});

test('timeout elimina; último en pie gana carta; meta termina la partida', () => {
  let s = game({ players: 2, goal: 2 });
  s = run(s, { type: 'tick' }, 5_000); // aún no vence
  assert.equal(s.phase, 'playing');
  s = run(s, { type: 'tick' }, 10_000); // p1 vence
  assert.equal(s.phase, 'roundEnd');
  assert.equal(s.roundWinner, 'p2');
  s = run(s, { type: 'tick' }, 15_000); // nueva ronda; empieza p2
  assert.equal(s.turn, 'p2');
  s = run(s, { type: 'pick', id: 'p2', letter: 'A' }, 15_000);
  s = run(s, { type: 'tick' }, 25_000); // p1 vence → p2 llega a 2
  assert.equal(s.phase, 'gameEnd');
  assert.equal(s.winner, 'p2');
});

test('remoto: valida palabra, reto por mayoría elimina, sin reto se confirma', () => {
  let s = game({ mode: 'remoto' });
  assert.match(apply(s, { type: 'pick', id: 'p1', letter: 'A', word: 'Banana' }).error, /no empieza/);
  s = run(s, { type: 'pick', id: 'p1', letter: 'A', word: 'Aguacate' });
  assert.equal(s.phase, 'challenge');
  s = run(s, { type: 'tick' }, 3_000);
  assert.equal(s.phase, 'playing');
  assert.equal(s.turn, 'p2');
  assert.match(apply(s, { type: 'pick', id: 'p2', letter: 'A', word: 'aguacate' }).error, /disponible/);
  s = run(s, { type: 'pick', id: 'p2', letter: 'B', word: 'Bxyz' }, 3_000);
  s = run(s, { type: 'challenge', id: 'p1' }, 3_100);
  assert.equal(s.phase, 'challenge'); // 1 de 2 no es mayoría
  s = run(s, { type: 'challenge', id: 'p3' }, 3_200);
  assert.equal(s.players.find((p) => p.id === 'p2').alive, false);
  assert.equal(s.turn, 'p3');
});

test('no se puede unir a partida empezada, pero sí reconectar', () => {
  const s = game();
  assert.match(apply(s, { type: 'join', id: 'p9', name: 'X' }).error, /empezó/);
  assert.ok(!apply(s, { type: 'join', id: 'p1', name: 'J1' }).error);
});
