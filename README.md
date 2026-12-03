# ¡BASTA!

Juego de palabras por turnos, multijugador P2P (WebRTC con PeerJS). Cada sala tiene su propio código, así que varias partidas pueden correr a la vez sin mezclarse.

## Cómo se juega
1. En una TV o laptop: **Crear sala**. Aparece un QR y un código de 5 letras.
2. Cada jugador escanea el QR (o escribe el código) en su celular, pone nombre, avatar y color. De 2 a 10 jugadores; también se puede entrar con **Solo ver**.
3. El anfitrión elige el modo, el tiempo por turno, las cartas para ganar, las letras y las categorías, y empieza la partida.
4. Sale una categoría. En tu turno dices una palabra (modo **presencial**) o la escribes (modo **remoto**) y tocas su letra inicial. Esa letra queda bloqueada y el turno pasa al siguiente.
5. Si se te acaba el tiempo quedas fuera de la ronda. En modo remoto, los demás pueden **¡RETO!** durante 3 s; si la mayoría reta, quedas fuera.
6. Si se usan todas las letras, el tablero se reinicia. El último en pie se lleva la carta, y gana quien junte primero las cartas de la meta.

Si el anfitrión recarga la página, la sala se reanuda con el mismo código y los jugadores se reconectan solos.

## Desarrollo
No hay paso de compilación: el sitio es HTML, CSS y JavaScript tal cual. Las librerías (`peerjs`, `qrcode`) se cargan desde jsDelivr con el import map de `index.html`.

```bash
npm run dev   # servidor estático en http://localhost:5173
npm test      # pruebas de la lógica del juego (Node 20+)
```

Para probar sin el servidor público de PeerJS: `npm install`, luego `npm run peer`, y en la consola del navegador `localStorage.setItem('basta.peer', '127.0.0.1:9000')`. Para volver al servidor público, borra esa clave.

Las categorías base están en `src/categorias.js`.

## Publicar en GitHub Pages
**Settings → Pages → Build and deployment → Source: Deploy from a branch**, rama `main`, carpeta `/ (root)`. Cada push a `main` queda publicado en uno o dos minutos.
