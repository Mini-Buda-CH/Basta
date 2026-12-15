// Pantalla de inicio: crear o unirse a una sala.

import { HOST_TTL, escapeHtml, store } from '../app/state.js';
import { logo } from './components.js';

export function homeView() {
  const saved = store.get('basta.host');
  const canResume = saved && Date.now() - saved.savedAt < HOST_TTL;

  const resumeButton = canResume
    ? `<button class="btn btn-ghost" data-act="resume">Reanudar sala ${escapeHtml(saved.code)}</button>`
    : '';

  return `
    <main class="home">
      ${logo(72)}
      <h1 class="display">¡BASTA!</h1>
      <p class="lead">Una pantalla muestra el tablero, cada celular juega.</p>

      <button class="btn btn-primary btn-home" data-act="create">Crear sala</button>
      ${resumeButton}

      <label for="code" class="join-label">¿Ya hay una sala? Escribe su clave</label>
      <div class="join-row">
        <input id="code" class="input code-input" maxlength="5" autocomplete="off"
          autocapitalize="characters" spellcheck="false" placeholder="ABCDE">
        <button class="btn btn-white" data-act="join-code">Unirme</button>
      </div>
    </main>`;
}
