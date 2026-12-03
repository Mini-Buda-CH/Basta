// Transporte P2P (PeerJS/WebRTC). Topología estrella: el anfitrión es autoritativo.
import Peer from 'peerjs';

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // sin I, L, O para no confundir
export const newCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
export const validCode = (c) => new RegExp(`^[${CODE_CHARS}]{5}$`).test(c);
const peerId = (code) => `basta-ch-${code}`;

// Para pruebas locales: localStorage['basta.peer'] = '127.0.0.1:9000' apunta a un servidor PeerJS propio.
// Sin eso, usa el broker público.
const opts = () => {
  let local = null;
  try { local = localStorage.getItem('basta.peer'); } catch {}
  if (!local) return {};
  const [host, port] = local.split(':');
  return { host, port: Number(port || 9000), path: '/', secure: false };
};

// onMsg(connKey, msg), onClose(connKey). Devuelve { send(key,msg), broadcast(msg), destroy() }.
export function host(code, { onOpen, onMsg, onClose, onError }) {
  const conns = new Map();
  let peer, retries = 0, dead = false;
  const start = () => {
    peer = new Peer(peerId(code), opts());
    peer.on('open', () => { retries = 0; onOpen?.(); });
    peer.on('connection', (c) => {
      c.on('open', () => conns.set(c.connectionId, c));
      c.on('data', (m) => onMsg(c.connectionId, m));
      c.on('close', () => { conns.delete(c.connectionId); onClose(c.connectionId); });
      c.on('error', () => {});
    });
    peer.on('disconnected', () => !dead && peer.reconnect());
    peer.on('error', (e) => {
      // Tras recargar, el broker puede tardar en soltar el ID de la sala: reintentar.
      if (e.type === 'unavailable-id' && retries++ < 10) { peer.destroy(); setTimeout(start, 1500); return; }
      if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) onError?.('Sin conexión con el servidor de enlace; reintentando…');
      else if (e.type === 'unavailable-id') onError?.('Ese código de sala está ocupado');
    });
  };
  start();
  return {
    send: (k, m) => conns.get(k)?.send(m),
    broadcast: (m) => conns.forEach((c) => c.open && c.send(m)),
    destroy: () => { dead = true; peer.destroy(); },
  };
}

// Cliente: se reconecta solo si se cae. Devuelve { send(msg), destroy() }.
export function join(code, { onOpen, onMsg, onStatus }) {
  let peer, conn, dead = false, timer;
  const retry = (ms = 2000) => { if (!dead) { clearTimeout(timer); timer = setTimeout(connect, ms); } };
  const connect = () => {
    if (dead) return;
    onStatus?.('conectando');
    if (!peer || peer.destroyed) {
      peer = new Peer(opts());
      peer.on('open', connect);
      peer.on('disconnected', () => !dead && peer.reconnect());
      peer.on('error', (e) => {
        onStatus?.(e.type === 'peer-unavailable' ? 'sin-sala' : 'error');
        retry(3000);
      });
      return;
    }
    if (!peer.open) return;
    const old = conn;
    const c = (conn = peer.connect(peerId(code), { reliable: true }));
    old?.close();
    c.on('open', () => { onStatus?.('ok'); onOpen(); });
    c.on('data', onMsg);
    c.on('close', () => { if (c === conn) { onStatus?.('conectando'); retry(); } });
    setTimeout(() => !c.open && c === conn && retry(0), 8000); // conexión colgada
  };
  connect();
  return {
    send: (m) => conn?.open && conn.send(m),
    destroy: () => { dead = true; clearTimeout(timer); peer?.destroy(); },
  };
}
