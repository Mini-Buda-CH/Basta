# 3. Codificación

Cómo está organizado el código y qué convenciones sigue.

## Carpetas

| Carpeta                  | Contenido                                                                |
| ------------------------ | ------------------------------------------------------------------------ |
| `src/main.js`            | Arranque: conecta la interfaz y reanuda la sala si se recargó la página. |
| `src/app/`               | Estado de la app, sesión de sala, eventos y temporizador.                |
| `src/features/game/`     | Reglas del juego (lógica pura) y categorías base.                        |
| `src/features/rooms/`    | Conexión P2P y códigos de sala.                                          |
| `src/features/feedback/` | Sonidos y vibración.                                                     |
| `src/views/`             | Una pantalla por archivo y los componentes que comparten.                |
| `src/styles/`            | Variables, base, componentes y pantallas.                                |
| `tests/`                 | Pruebas de las reglas.                                                   |
| `assets/`                | Iconos y logos.                                                          |

`manifest.webmanifest` y `sw.js` van en la raíz porque el service worker solo cubre su carpeta y las de abajo.

## Capas

- **Reglas** (`features/game/rules.js`): no tocan la pantalla ni la red. Reciben el estado y una acción, y devuelven el estado nuevo o un error. Por eso se pueden probar sin navegador.
- **Sesión** (`app/session.js`): une reglas y red. El anfitrión aplica las acciones; el cliente las envía.
- **Vistas** (`views/`): funciones que devuelven HTML a partir del estado. No cambian el estado.
- **Eventos** (`app/events.js`): cada botón tiene un `data-act` y una función con ese nombre.

## Convenciones

- Una sentencia, propiedad o variable por línea. Prettier lo mantiene (`npm run format`).
- Comentarios cortos y directos, solo donde aportan. Sin símbolos de relleno.
- Nombres en inglés para el código y textos en español para la interfaz.
- Todo texto que viene de otro jugador pasa por `escapeHtml` antes de mostrarse.
- Los colores solo se definen en `tokens.css`; los demás archivos usan las variables.
- Sin compilación: los archivos se sirven tal cual. Las librerías externas se declaran en el import map de `index.html` con versión fija.

## Agregar algo nuevo

- **Una regla:** se agrega en `rules.js`, con su prueba en `tests/rules.test.js`.
- **Una pantalla:** un archivo en `views/` y su caso en `views/render.js`.
- **Un botón:** el `data-act` en la vista y su función en `actions` de `app/events.js`.
