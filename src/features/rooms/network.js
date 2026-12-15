// Conexión P2P con PeerJS. El anfitrión manda: los demás se conectan a él.

import Peer from 'peerjs';

// Sin I, L ni O para no confundirlas.
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_LENGTH = 5;

const SERVER_ERRORS = ['network', 'server-error', 'socket-error', 'socket-closed'];

export function newCode() {
  const chars = Array.from({ length: CODE_LENGTH }, () => {
    const index = Math.floor(Math.random() * CODE_CHARS.length);
    return CODE_CHARS[index];
  });

  return chars.join('');
}

export function validCode(code) {
  return new RegExp(`^[${CODE_CHARS}]{${CODE_LENGTH}}$`).test(code);
}

// Cada sala tiene su propio id, así las partidas no se mezclan.
const peerId = (code) => `basta-ch-${code}`;

// Servidores para encontrar la ruta entre dispositivos.
// TURN reenvía los datos cuando la red bloquea la conexión directa.
// Son credenciales públicas del servicio gratuito Open Relay.
const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:openrelay.metered.ca:80' },
  {
    urls: [
      'turn:openrelay.metered.ca:80',
      'turn:openrelay.metered.ca:443',
      'turn:openrelay.metered.ca:443?transport=tcp',
    ],
    username: 'openrelayproject',
    credential: 'openrelayproject',
  },
];

// Para pruebas locales: localStorage 'basta.peer' = '127.0.0.1:9000'.
// Sin eso, usa el servidor público de PeerJS.
function peerOptions() {
  const config = { iceServers: ICE_SERVERS };
  let local = null;

  try {
    local = localStorage.getItem('basta.peer');
  } catch {}

  if (!local) {
    return { config };
  }

  const [host, port] = local.split(':');

  return {
    host,
    port: Number(port || 9000),
    path: '/',
    secure: false,
    config,
  };
}

// Anfitrión. Devuelve { send, broadcast, destroy }.
export function host(code, { onOpen, onMsg, onClose, onError }) {
  const conns = new Map();
  let peer;
  let retries = 0;
  let closed = false;

  const start = () => {
    peer = new Peer(peerId(code), peerOptions());

    peer.on('open', () => {
      retries = 0;
      onOpen?.();
    });

    peer.on('connection', (conn) => {
      conn.on('open', () => conns.set(conn.connectionId, conn));
      conn.on('data', (message) => onMsg(conn.connectionId, message));

      conn.on('close', () => {
        conns.delete(conn.connectionId);
        onClose(conn.connectionId);
      });

      conn.on('error', () => {});
    });

    peer.on('disconnected', () => {
      if (!closed) {
        peer.reconnect();
      }
    });

    // Errores
    peer.on('error', (error) => {
      // Tras recargar, el servidor tarda en soltar el id de la sala: reintentar.
      if (error.type === 'unavailable-id' && retries < 10) {
        retries++;
        peer.destroy();
        setTimeout(start, 1500);
        return;
      }

      if (SERVER_ERRORS.includes(error.type)) {
        onError?.('Sin conexión con el servidor de enlace; reintentando…');
        return;
      }

      if (error.type === 'unavailable-id') {
        onError?.('Ese código de sala está ocupado');
      }
    });
  };

  start();

  return {
    send(key, message) {
      conns.get(key)?.send(message);
    },

    broadcast(message) {
      conns.forEach((conn) => {
        if (conn.open) {
          conn.send(message);
        }
      });
    },

    destroy() {
      closed = true;
      peer.destroy();
    },
  };
}

// Cliente. Se reconecta solo si se cae. Devuelve { send, destroy }.
export function join(code, { onOpen, onMsg, onStatus }) {
  let peer;
  let conn;
  let closed = false;
  let timer;

  const retry = (delay = 2000) => {
    if (closed) {
      return;
    }

    clearTimeout(timer);
    timer = setTimeout(connect, delay);
  };

  const createPeer = () => {
    peer = new Peer(peerOptions());
    peer.on('open', connect);

    peer.on('disconnected', () => {
      if (!closed) {
        peer.reconnect();
      }
    });

    peer.on('error', (error) => {
      onStatus?.(error.type === 'peer-unavailable' ? 'sin-sala' : 'error');
      retry(3000);
    });
  };

  function connect() {
    if (closed) {
      return;
    }

    onStatus?.('conectando');

    if (!peer || peer.destroyed) {
      createPeer();
      return;
    }

    if (!peer.open) {
      return;
    }

    const previous = conn;
    const current = peer.connect(peerId(code), { reliable: true });

    conn = current;
    previous?.close();

    current.on('open', () => {
      onStatus?.('ok');
      onOpen();
    });

    current.on('data', onMsg);

    current.on('close', () => {
      if (current === conn) {
        onStatus?.('conectando');
        retry();
      }
    });

    // Si la conexión se queda colgada, volver a intentar.
    setTimeout(() => {
      if (!current.open && current === conn) {
        retry(0);
      }
    }, 8000);
  }

  connect();

  return {
    send(message) {
      if (conn?.open) {
        conn.send(message);
      }
    },

    destroy() {
      closed = true;
      clearTimeout(timer);
      peer?.destroy();
    },
  };
}
