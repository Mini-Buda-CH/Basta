# 2. Diseño

Cómo está pensado el sistema: conexión, flujo de pantallas y estilo visual.

## Arquitectura

Topología en estrella sobre WebRTC (PeerJS):

- El **anfitrión** abre un peer con id `basta-ch-<CÓDIGO>`. Es la única fuente de verdad: aplica las reglas y envía el estado completo a todos tras cada cambio.
- Los **clientes** (jugadores y espectadores) se conectan a ese id y solo mandan intenciones.
- El servidor público de PeerJS solo sirve para el primer contacto. Después, los datos viajan directo entre dispositivos.
- El reloj oficial es el del anfitrión. Cada mensaje de estado incluye su hora para que los clientes corrijan la diferencia.

### Mensajes

| Dirección           | Mensaje                                           | Uso                                     |
| ------------------- | ------------------------------------------------- | --------------------------------------- |
| Cliente a anfitrión | `{ t: 'hello', role, id, name, emoji, color }`    | Entrar o reconectarse                   |
| Cliente a anfitrión | `{ t: 'act', a: { type: 'pick', letter, word } }` | Tocar una letra                         |
| Cliente a anfitrión | `{ t: 'act', a: { type: 'challenge' } }`          | Retar una palabra                       |
| Anfitrión a cliente | `{ t: 'state', s, now }`                          | Estado completo y hora del anfitrión    |
| Anfitrión a cliente | `{ t: 'err', msg, fatal? }`                       | Acción rechazada o entrada no permitida |

### Datos guardados en el navegador

| Clave                         | Contenido                             | Para qué                       |
| ----------------------------- | ------------------------------------- | ------------------------------ |
| `basta.me` (local)            | `{ id, name, emoji, color }`          | Recordar el perfil             |
| `basta.host` (local)          | `{ code, state, hostPlays, savedAt }` | Reanudar la sala tras recargar |
| `basta.room` (sesión)         | `{ code, role }`                      | Volver a entrar tras recargar  |
| `basta.mute` (local)          | `'1'` o `'0'`                         | Recordar el silencio           |
| `basta.peer` (local, pruebas) | `'127.0.0.1:9000'`                    | Usar un servidor PeerJS local  |

## Flujo de pantallas

1. **Inicio:** mismo diseño que Lotería: columna centrada con logo, título, botón ancho para crear sala y una fila con la clave y el botón Unirme.
2. **Perfil:** nombre, avatar y color. Opción de entrar como proyector.
3. **Sala de espera:** QR y código, jugadores y ajustes (solo el anfitrión).
4. **Juego:** categoría, turno, temporizador, tablero y marcador. En modo remoto, campo de palabra y botón de reto.
5. **Fin:** ganador y marcador final.

La TV usa una distribución en columnas; el celular, una sola columna con el tablero grande.

## Sistema visual

Basado en el DESIGN.md del proyecto: estilo sí, marca no.

- Fondo índigo con un degradado vertical fijo, más claro arriba.
- Títulos en Nunito 900, en mayúsculas y con tracking ajustado.
- Texto en Inter.
- Un solo acento saturado, azul blurple (#5865F2), para la acción principal, igual que Lotería. El rojo queda solo para la urgencia: los últimos 3 s del temporizador y el aviso de eliminado.
- Cada sección tiene su propia tarjeta de color: morado, verde, naranja u oscura. Sin sombras de elevación.
- Bordes redondeados de 12, 16 y 24 px.
- Todos los colores, fuentes y radios viven como variables en `src/styles/tokens.css`.

## Accesibilidad

- Botones de al menos 44 px.
- Foco visible en todos los controles.
- Etiquetas para botones de icono y estados con `aria-pressed` y `aria-checked`.
- Respeta la preferencia de menos movimiento.
- Respeta las zonas seguras del celular (notch y barra inferior).
