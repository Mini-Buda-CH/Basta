// Pantalla de perfil: nombre, avatar y color antes de entrar.

import { COLORS, EMOJIS, app, escapeHtml, me } from '../app/state.js';
import { icon, logo, roomChip } from './components.js';

function emojiOption(emoji) {
  const selected = emoji === me.emoji;

  return `
    <button class="pick${selected ? ' on' : ''}" role="radio" aria-checked="${selected}"
      data-act="emoji" data-v="${emoji}">${emoji}</button>`;
}

function colorOption(color, index) {
  const selected = color === me.color;

  return `
    <button class="swatch${selected ? ' on' : ''}" role="radio" aria-checked="${selected}"
      aria-label="Color ${index + 1}" style="--c:${color}" data-act="color" data-v="${color}"></button>`;
}

export function profileView() {
  const forHost = app.profileFor === 'host';

  const spectateButton = forHost
    ? ''
    : `<button class="btn btn-ghost btn-projector" data-act="spectate">${icon('monitor')} Proyector</button>`;

  return `
    <main class="narrow">
      <header class="bar">
        ${logo()}
        ${roomChip()}
        <span class="grow"></span>
        <button class="btn btn-ghost btn-sm" data-act="back">Volver</button>
      </header>

      <section class="card card-purple stack">
        <h2 class="h2">¿QUIÉN ERES?</h2>

        <label for="name" class="label">Tu nombre</label>
        <input id="name" class="input" maxlength="16" value="${escapeHtml(me.name)}"
          autocomplete="nickname" placeholder="Ej. Ana">

        <span class="label" id="lbl-av">Avatar</span>
        <div class="picker" role="radiogroup" aria-labelledby="lbl-av">
          ${EMOJIS.map(emojiOption).join('')}
        </div>

        <span class="label" id="lbl-co">Color</span>
        <div class="picker" role="radiogroup" aria-labelledby="lbl-co">
          ${COLORS.map(colorOption).join('')}
        </div>

        <button class="btn btn-primary" data-act="enter">
          ${forHost ? 'Jugar desde aquí' : 'Entrar a jugar'}
        </button>
        ${spectateButton}
      </section>
    </main>`;
}
