# 1. Requerimientos

Qué debe hacer el juego y qué se decidió en la entrevista inicial.

## Objetivo

Versión web del juego de palabras por turnos tipo Basta, para jugar en grupo desde el navegador, sin instalar nada y sin servidor propio.

## Reglas

- Sale una categoría al azar del mazo de la sala.
- En su turno, el jugador dice una palabra de la categoría y toca su letra inicial. La letra queda bloqueada.
- Si se le acaba el tiempo, queda fuera de la ronda.
- Si se usan todas las letras del tablero, el tablero se reinicia y la ronda sigue.
- El último jugador en pie gana la carta de la ronda.
- Gana la partida quien junte primero las cartas de la meta.

## Modos

| Modo       | Cómo se juega                                                                                                                                       |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Presencial | Dicen la palabra en voz alta y solo tocan la letra. El grupo valida de palabra.                                                                     |
| Remoto     | Escriben la palabra. El juego revisa la letra y que no se repita; los demás tienen 3 s para retarla. Si la mayoría la reta, el jugador queda fuera. |

## Salas

- Conexión P2P: la pantalla que crea la sala es el anfitrión y guarda el estado oficial.
- Cada sala tiene un código de 5 letras y un QR. Las salas no se mezclan.
- El anfitrión normalmente es una TV o laptop que solo muestra el juego. También puede jugar desde su dispositivo.
- De 2 a 10 jugadores, más espectadores.
- Si el anfitrión recarga la página, la sala se reanuda con el mismo código y los jugadores se reconectan solos.

## Ajustes del anfitrión

- Modo: presencial o remoto.
- Tiempo por turno: 5, 10, 15 o 20 s (10 por defecto).
- Cartas para ganar: de 1 a 20 (5 por defecto).
- Letras del tablero: se activan o desactivan. Por defecto, sin Ñ, K, Q, W, X, Y, Z.
- Categorías: 30 base, editables una por línea.

## Extras

- Sonidos con botón para silenciar.
- Vibración en celulares.
- Avatar emoji y color por jugador.
- Instalable como app.

## Restricciones

- Publicación en GitHub Pages, sin GitHub Actions.
- Estilo visual según el DESIGN.md del proyecto, sin usar la marca de terceros.
- Mecánica tradicional del juego, sin marca ni arte de productos comerciales.
