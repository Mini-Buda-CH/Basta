// Clics, cambios y teclas de toda la app.

import { CATEGORIAS } from '../features/game/categories.js';
import { firstLetter } from '../features/game/rules.js';
import { newCode, validCode } from '../features/rooms/network.js';
import { buzz, toggleMute } from '../features/feedback/sound.js';
import { act, dispatch, leave, persist, startClient, startHost } from './session.js';
import { app, me, render, store, toast } from './state.js';

const updateSettings = (settings) => dispatch({ type: 'settings', settings });

// Una función por cada data-act de los botones.
const actions = {
  create() {
    startHost(newCode());
  },

  resume() {
    const saved = store.get('basta.host');

    if (saved) {
      startHost(saved.code, saved);
    }
  },

  'join-code'() {
    const code = document.getElementById('code').value.trim().toUpperCase();

    if (!validCode(code)) {
      toast('El código son 5 letras');
      return;
    }

    app.code = code;
    app.profileFor = 'join';
    app.view = 'profile';
    render();
  },

  back() {
    if (app.role === 'host') {
      app.view = 'room';
    } else {
      app.view = 'home';
      history.replaceState(null, '', location.pathname);
    }

    render();
  },

  emoji(value) {
    me.emoji = value;
    render();
  },

  color(value) {
    me.color = value;
    render();
  },

  enter() {
    me.name = document.getElementById('name').value.trim().slice(0, 16);

    if (!me.name) {
      toast('Escribe tu nombre');
      return;
    }

    store.set('basta.me', me);

    if (app.profileFor !== 'host') {
      startClient(app.code, 'player');
      return;
    }

    const error = dispatch({ type: 'join', ...me });

    if (error) {
      toast(error);
      return;
    }

    app.hostPlays = true;
    persist();
    app.view = 'room';
    render();
  },

  spectate() {
    startClient(app.code, 'spectator');
  },

  'host-play'() {
    app.profileFor = 'host';
    app.view = 'profile';
    render();
  },

  mute() {
    toggleMute();
    render();
  },

  leave() {
    if (confirm('¿Salir de la sala?')) {
      leave();
    }
  },

  kick(value) {
    dispatch({ type: 'kick', target: value });
  },

  set(value, button) {
    const key = button.dataset.k;
    updateSettings({ [key]: key === 'turnSecs' ? Number(value) : value });
  },

  letter(value) {
    const active = app.game.settings.letters;
    const letters = active.includes(value)
      ? active.filter((letter) => letter !== value)
      : [...active, value];

    updateSettings({ letters });
  },

  'reset-cats'() {
    updateSettings({ categories: CATEGORIAS });
  },

  start() {
    const error = dispatch({ type: 'start' });

    if (error) {
      toast(error);
    }
  },

  'to-lobby'() {
    dispatch({ type: 'lobby' });
  },

  pick(value) {
    if (app.game.settings.mode === 'remoto') {
      app.word = document.getElementById('word')?.value ?? '';

      if (!app.word.trim()) {
        toast('Primero escribe tu palabra');
        return;
      }
    }

    buzz(30);
    act({ type: 'pick', letter: value, word: app.word });
  },

  challenge() {
    buzz(40);
    act({ type: 'challenge' });
  },
};

export function bindEvents(root) {
  root.addEventListener('click', (event) => {
    const button = event.target.closest('[data-act]');

    if (!button || button.disabled) {
      return;
    }

    actions[button.dataset.act]?.(button.dataset.v, button);
  });

  root.addEventListener('change', (event) => {
    const key = event.target.dataset.set;

    if (key === 'goal') {
      updateSettings({ goal: Number(event.target.value) });
    }

    if (key === 'categories') {
      updateSettings({ categories: event.target.value.split('\n') });
    }
  });

  root.addEventListener('input', (event) => {
    if (event.target.id === 'word') {
      app.word = event.target.value;
    }

    if (event.target.id === 'code') {
      event.target.value = event.target.value.toUpperCase();
    }
  });

  // Enter confirma el campo activo.
  root.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') {
      return;
    }

    const id = event.target.id;

    if (id === 'code') {
      root.querySelector('[data-act="join-code"]').click();
    }

    if (id === 'name') {
      root.querySelector('[data-act="enter"]').click();
    }

    if (id === 'word' && app.word.trim()) {
      root.querySelector(`.key[data-v="${firstLetter(app.word)}"]`)?.click();
    }
  });
}
