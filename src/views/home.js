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
      <div class="hero">
        ${logo(72)}
        <h1 class="display">¡BASTA!</h1>
        <p class="lead">
          Sale una categoría y corre el reloj. Di una palabra, toca su letra y pásale el turno
          al siguiente. El último en pie se lleva la carta.
        </p>
      </div>

      <section class="card card-purple stack">
        <h2 class="h2">CREAR SALA</h2>
        <p>Ideal en una TV o laptop: muestra el tablero y el QR para que todos se unan con su celular.</p>
        <button class="btn btn-primary" data-act="create">Crear sala</button>
        ${resumeButton}
      </section>

      <section class="card card-green stack">
        <h2 class="h2">UNIRSE</h2>
        <label for="code" class="label">Código de sala</label>
        <input id="code" class="input code-input" maxlength="5" autocomplete="off"
          autocapitalize="characters" spellcheck="false" placeholder="ABCDE">
        <button class="btn btn-white" data-act="join-code">Unirse</button>
      </section>
    </main>`;
}
