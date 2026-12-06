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

## Cómo ejecutarlo

Necesitas Node 20 o más reciente (solo para las pruebas y el formato) y Python 3 para el servidor local.

```bash
npm install
```

```bash
npm run dev
```

Abre `http://localhost:5173`. Para probar con varios jugadores, abre más pestañas o ventanas privadas.

```bash
npm test
```

```bash
npm run lint
```

`npm run format` corrige el formato.

## Publicar en GitHub Pages

No usa GitHub Actions. En el repositorio: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, rama `main`, carpeta `/ (root)`. Cada push a `main` queda publicado en uno o dos minutos.

## ZIP para el repo público

`release/basta-repo.zip` trae todo el proyecto listo para subirlo a un repositorio público: descomprímelo en la raíz del repo nuevo, súbelo a `main` y activa Pages como se explica arriba.

Antes de cada entrega, regenéralo desde el último commit:

```bash
npm run zip
```

## Documentación por fase

| Fase           | Documento                                              |
| -------------- | ------------------------------------------------------ |
| Requerimientos | [docs/01-requerimientos.md](docs/01-requerimientos.md) |
| Diseño         | [docs/02-diseno.md](docs/02-diseno.md)                 |
| Codificación   | [docs/03-codificacion.md](docs/03-codificacion.md)     |
| Pruebas        | [docs/04-pruebas.md](docs/04-pruebas.md)               |
| Mantenimiento  | [docs/05-mantenimiento.md](docs/05-mantenimiento.md)   |

## Estado de tareas

| Fase           | Tarea                                                     | Estado    |
| -------------- | --------------------------------------------------------- | --------- |
| Requerimientos | Reglas, modos, salas y extras definidos con el usuario    | Hecho     |
| Diseño         | Arquitectura P2P, pantallas y sistema visual              | Hecho     |
| Codificación   | Juego por turnos, modos presencial y remoto, retos        | Hecho     |
| Codificación   | Salas por QR o código, reconexión y espectadores          | Hecho     |
| Codificación   | Sonidos, vibración, avatares e instalación como app       | Hecho     |
| Codificación   | Estructura por características y formato legible          | Hecho     |
| Pruebas        | Pruebas de reglas y prueba completa en navegador          | Hecho     |
| Pruebas        | Auditoría de diseño con 4 skills                          | Hecho     |
| Pruebas        | Probar con el servidor público de PeerJS y el CDN real    | Pendiente |
| Pruebas        | Probar en celulares reales y en redes distintas           | Pendiente |
| Mantenimiento  | Publicar en GitHub Pages                                  | Pendiente |
| Mantenimiento  | Servidor TURN para redes que bloquean conexiones directas | Pendiente |

## Licencia

MIT. Ver [LICENSE](LICENSE).
