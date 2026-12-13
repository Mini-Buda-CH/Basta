# ¡BASTA!

Juego de palabras por turnos para jugar en grupo. Sale una categoría, corre el reloj y cada jugador dice una palabra y toca su letra inicial antes de que se acabe el tiempo. El último en pie se lleva la carta.

Se juega en el navegador, sin instalar nada. Una TV o laptop crea la sala y cada quien se une con su celular escaneando un QR o escribiendo un código. Cada sala es independiente, así que varias partidas pueden correr a la vez sin mezclarse.

## Cómo se juega

1. En una TV o laptop: **Crear sala**. Aparece un QR y un código de 5 letras.
2. Cada jugador escanea el QR o escribe el código, y elige nombre, avatar y color. De 2 a 10 jugadores; también se puede entrar solo a ver.
3. El anfitrión elige el modo, el tiempo por turno, las cartas para ganar, las letras y las categorías.
4. En tu turno dices una palabra de la categoría (modo **presencial**) o la escribes (modo **remoto**) y tocas su letra inicial. Esa letra queda bloqueada.
5. Si se te acaba el tiempo, quedas fuera de la ronda. En modo remoto, si la mayoría reta tu palabra, también.
6. Si se usan todas las letras, el tablero se reinicia. Gana la partida quien junte primero las cartas de la meta.

## Tecnologías

- HTML, CSS y JavaScript sin compilación (módulos nativos del navegador).
- [PeerJS](https://peerjs.com/) para la conexión P2P con WebRTC.
- [qrcode](https://github.com/soldair/node-qrcode) para el QR de la sala.
- Ambas librerías se cargan desde jsDelivr con versión fija (import map en `index.html`).
- Web Audio para los sonidos y Service Worker para instalarlo como app.
- Pruebas con el runner integrado de Node. Formato con Prettier.

## Estructura

```
index.html              entrada del sitio
manifest.webmanifest    datos para instalar como app
sw.js                   service worker
assets/                 iconos y logos
src/
  main.js               arranque
  app/                  estado, sesión de sala, eventos y temporizador
  features/
    game/               reglas del juego y categorías
    rooms/              conexión P2P y códigos de sala
    feedback/           sonidos y vibración
  views/                pantallas y componentes de interfaz
  styles/               variables, base, componentes y pantallas
tests/                  pruebas de las reglas
docs/                   documentación por fase
```

## Licencia

MIT. Ver [LICENSE](LICENSE).
