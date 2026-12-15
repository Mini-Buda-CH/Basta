# 4. Pruebas

Cómo se comprueba que el juego funciona.

## Pruebas automáticas

```bash
npm test
```

Prueban las reglas en `tests/rules.test.js`:

- La primera letra ignora acentos y respeta la Ñ.
- La letra usada se bloquea y el turno avanza.
- El tablero lleno se reinicia.
- El tiempo elimina, el último gana la carta y la meta termina la partida.
- En modo remoto se valida la palabra, el reto por mayoría elimina y sin reto se confirma.
- No se puede entrar a una partida empezada, pero sí reconectar.

## Formato

```bash
npm run lint
```

Revisa que todo el código siga el formato de Prettier.

## Prueba manual en navegador

1. `npm run dev` y abrir `http://localhost:5173` en una ventana: **Crear sala**.
2. Abrir 2 o 3 ventanas privadas más con la dirección del QR.
3. Revisar:
   - Unirse con nombre, avatar y color.
   - Empezar la partida, tocar letras y ver que se bloquean.
   - Dejar que se acabe el tiempo y ver la eliminación.
   - Recargar la ventana del anfitrión a media partida: la sala vuelve y los jugadores se reconectan.
   - En modo remoto: escribir una palabra que no empieza con la letra (se rechaza) y retar una palabra con la mayoría.

## Probar sin internet

Con un servidor PeerJS local:

```bash
npm run peer
```

En la consola del navegador de cada ventana:

```js
localStorage.setItem('basta.peer', '127.0.0.1:9000');
```

Para volver al servidor público, borra esa clave.

## Auditoría de diseño

Se revisó con cuatro skills: ui-ux-pro-max, impeccable, taste-skill y hallmark. Los hallazgos reales se corrigieron (colores fuera de las variables, espaciados fuera de la escala de 4 px, contrastes y columnas que podían desbordarse). Los que se dejaron están justificados por el DESIGN.md (blanco puro, Inter, degradado del fondo, relieve de las teclas) o por lo que pidió el usuario (avatares emoji).

## Prueba con servicios reales

Partida completa en navegador con las librerías desde jsDelivr y el servidor público de PeerJS: crear sala, unirse, jugar, eliminación por tiempo, fin de partida, recarga del anfitrión, reto en modo remoto y entrada como proyector. Todo funcionó.

## Pendiente

- Confirmar que el servidor TURN de Open Relay responde. Desde el entorno de pruebas no se pudo: no tiene salida directa por UDP ni TCP, y el resultado no fue concluyente.
- Probar en celulares reales y entre redes distintas.
