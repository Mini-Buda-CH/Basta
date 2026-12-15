# 5. Mantenimiento

Tareas comunes después de publicar.

## Publicar

1. Sube los cambios a la rama `main`.
2. La primera vez: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, rama `main`, carpeta `/ (root)`.
3. En uno o dos minutos queda en `https://<usuario>.github.io/<repositorio>/`.

No hay compilación ni GitHub Actions: Pages sirve los archivos tal cual. El archivo `.nojekyll` evita que Pages los procese.

## Cambiar las categorías base

Edita la lista en `src/features/game/categories.js`. Las salas nuevas la toman al crearse; las salas guardadas conservan la suya hasta que el anfitrión pulse **Restaurar lista base**.

## Cambiar colores, fuentes o radios

Todo está en `src/styles/tokens.css`, una variable por línea.

## Actualizar las librerías

Las versiones están en el import map de `index.html`. Cambia el número de versión en las dos URLs y prueba una partida completa antes de publicar.

## Forzar que los jugadores vean la versión nueva

El service worker pide primero a la red, así que normalmente basta con recargar. Si cambias rutas de archivos, sube también el nombre de la caché en `sw.js` (por ejemplo, de `basta-v2` a `basta-v3`).

## Actualizar el ZIP del repo público

El ZIP vive en `release/basta-repo.zip`. Se genera con `git archive`, así que solo incluye lo que ya está en un commit.

1. Haz commit de tus cambios.
2. Corre `npm run zip`.
3. Haz commit del ZIP nuevo.

`.gitattributes` deja fuera del ZIP la carpeta `release/` y la configuración local del revisor de diseño.

## Problemas conocidos

- Algunas redes (datos móviles o Wi-Fi corporativo) bloquean la conexión directa entre dispositivos. Para eso el juego usa el servidor TURN gratuito de Open Relay, definido en `ICE_SERVERS` de `src/features/rooms/network.js`. Si deja de responder o se satura, cambia ahí sus datos por los de otra cuenta TURN (por ejemplo, una cuenta gratuita de Metered).
- El id de cada jugador lo genera su propio navegador. Alcanza para jugar entre amigos, pero alguien con conocimientos podría hacerse pasar por otro.
