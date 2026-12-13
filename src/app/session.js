// Sesión de sala: anfitrión, cliente y sincronización del estado.

import QRCode from 'qrcode';

import { apply, createState } from '../features/game/rules.js';
import { CATEGORIAS } from '../features/game/categories.js';
import { host, join } from '../features/rooms/network.js';
import { buzz, sfx } from '../features/feedback/sound.js';
import { app, joinUrl, me, render, store, toast } from './state.js';

// Anfitrión

export function startHost(code, saved) {
  app.role = 'host';
  app.code = code;
  app.view = 'room';
  app.game = saved?.state ?? createState(code, CATEGORIAS);

  // Tras recargar nadie está conectado hasta que vuelva a saludar.
  app.game.players.forEach((player) => {
    player.connected = player.id === me.id;
  });

  app.hostPlays = Boolean(saved?.hostPlays);
  history.replaceState(null, '', `?host=${code}`);

  const qrOptions = {
    type: 'svg',
    margin: 1,
    color: {
      dark: '#0e0f2d',
      light: '#ffffff',
    },
  };

  QRCode.toString(joinUrl(code), qrOptions).then((svg) => {
    app.qr = svg;
    render();
  });

  app.net = host(code, {
    onOpen() {
      app.status = 'ok';
      render();
    },

    onError(message) {
      app.status = 'error';
      toast(message);
    },

    onMsg: onClientMessage,

    onClose(key) {
      const conn = app.conns.get(key);
      app.conns.delete(key);

      const stillConnected = [...app.conns.values()].some((other) => other.id === conn?.id);

      if (conn?.role === 'player' && !stillConnected) {
        dispatch({ type: 'leave', id: conn.id });
      }
    },
  });

  persist();
  render();
}

function onClientMessage(key, message) {
  if (!message || typeof message !== 'object') {
    return;
  }

  if (message.t === 'hello') {
    const role = message.role === 'spectator' ? 'spectator' : 'player';

    // El id lo elige el cliente: alcanza para jugar entre amigos, pero se puede suplantar.
    const id = String(message.id ?? '').slice(0, 64);

    if (!id) {
      return;
    }

    app.conns.set(key, { id, role });

    if (role === 'player') {
      const error = dispatch({
        type: 'join',
        id,
        name: message.name,
        emoji: message.emoji,
        color: message.color,
      });

      if (error) {
        app.net.send(key, { t: 'err', msg: error, fatal: true });
      }
    }

    app.net.send(key, { t: 'state', s: app.game, now: Date.now() });
    return;
  }

  const conn = app.conns.get(key);
  const allowed = ['pick', 'challenge'].includes(message.a?.type);

  if (message.t === 'act' && conn?.role === 'player' && allowed) {
    const error = dispatch({
      type: message.a.type,
      letter: message.a.letter,
      word: message.a.word,
      id: conn.id,
    });

    if (error) {
      app.net.send(key, { t: 'err', msg: error });
    }
  }
}

// Aplica una acción en el anfitrión. Devuelve el error, si hubo.
export function dispatch(action) {
  const { state, error } = apply(app.game, action, Date.now());

  if (error) {
    return error;
  }

  setState(state);
  persist();
  app.net?.broadcast({ t: 'state', s: state, now: Date.now() });
}

export function persist() {
  store.set('basta.host', {
    code: app.code,
    state: app.game,
    hostPlays: app.hostPlays,
    savedAt: Date.now(),
  });
}

// El anfitrión aplica la acción; el cliente la envía.
export function act(action) {
  if (app.role === 'host') {
    const error = dispatch({ ...action, id: me.id });

    if (error) {
      toast(error);
    }

    return;
  }

  app.net?.send({ t: 'act', a: action });
}

// Cliente

export function startClient(code, role) {
  app.role = role;
  app.code = code;
  app.view = 'room';
  app.game = null;

  store.set('basta.room', { code, role }, sessionStorage);
  history.replaceState(null, '', `?sala=${code}`);

  app.net = join(code, {
    onOpen() {
      app.net.send({ t: 'hello', role, ...me });
    },

    onStatus(status) {
      app.status = status;
      render();
    },

    onMsg(message) {
      if (message?.t === 'state') {
        app.offset = message.now - Date.now();
        setState(message.s);
        return;
      }

      if (message?.t !== 'err') {
        return;
      }

      // Errores
      if (message.fatal) {
        leave();
        toast(`${message.msg}. Puedes entrar como "Proyector".`);
        return;
      }

      toast(message.msg);
    },
  });

  render();
}

export function leave() {
  app.net?.destroy();
  app.net = null;

  if (app.role === 'host') {
    store.remove('basta.host');
  }

  store.remove('basta.room', sessionStorage);

  Object.assign(app, {
    view: 'home',
    role: null,
    code: '',
    game: null,
    offset: 0,
    qr: '',
    status: 'ok',
    hostPlays: false,
  });

  app.conns.clear();
  history.replaceState(null, '', location.pathname);
  render();
}

// Sonidos y vibración según lo que cambió.
function setState(next) {
  const prev = app.game;
  app.game = next;

  if (prev && prev.phase !== 'lobby') {
    if (next.words.length > prev.words.length) {
      sfx('pick');
    }

    const someoneOut =
      next.lastOut && JSON.stringify(next.lastOut) !== JSON.stringify(prev.lastOut);

    if (someoneOut) {
      sfx('buzz');

      if (next.lastOut.id === me.id) {
        buzz([200, 80, 200]);
      }
    }

    const roundOver = ['roundEnd', 'gameEnd'].includes(next.phase);

    if (roundOver && next.phase !== prev.phase) {
      setTimeout(() => sfx('win'), 400);
    }
  }

  const myTurnStarts = next.turn === me.id && prev?.turn !== me.id && next.phase === 'playing';

  if (myTurnStarts) {
    sfx('turn');
    buzz(120);
  }

  if (next.turn !== me.id) {
    app.word = '';
  }

  render();
}
