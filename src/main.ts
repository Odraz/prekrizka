import '@fontsource/fraunces/600.css';
import '@fontsource/fraunces/700.css';
import '@fontsource/fraunces/800.css';
import '@fontsource/libre-franklin/400.css';
import '@fontsource/libre-franklin/500.css';
import '@fontsource/libre-franklin/600.css';
import '@fontsource/libre-franklin/700.css';
import './styles/main.css';

import { randomSeed } from './core/rng';
import { SIZES, type Level, type SizeKey } from './core/types';
import { generateInWorker, type PendingGeneration } from './generator/client';
import { newProgress } from './game/logic';
import { loadGame, newGameId, requestPersistence, saveGame, SCHEMA_VERSION } from './game/storage';
import { h, svg } from './ui/dom';
import { mountGame } from './ui/game';
import { renderHome } from './ui/home';
import { LOGO } from './ui/icons';
import { confirmDialog, howToPlay, openModal } from './ui/modal';
import { renderSetup, type SetupChoice } from './ui/setup';

const app = document.getElementById('app')!;
let unmount: (() => void) | null = null;
let lastChoice: SetupChoice = (() => {
  const g = loadGame();
  return g ? { level: g.puzzle.level, size: g.puzzle.size } : { level: 'A2' as Level, size: 'medium' as SizeKey };
})();

const go = (route: string) => {
  if (location.hash === `#/${route}`) render();
  else location.hash = `#/${route}`;
};

function shell(content: HTMLElement): HTMLElement {
  const logo = h('button.wordmark', { onclick: () => go(''), 'aria-label': 'Překřížka – úvod' }, 'Překřížka');
  logo.prepend(svg(LOGO));
  return h(
    'div',
    {},
    h('header.site-header', {}, h('div.inner', {}, logo, h('span.spacer'), h('button.btn.small.ghost', { onclick: howToPlay }, 'Jak hrát'))),
    content,
    h('footer.site-footer', {}, h('div.inner', {}, 'Překřížka · švédská křížovka pro učení anglických slovíček · postup se ukládá jen v tomto prohlížeči')),
  );
}

async function startNew(choice: SetupChoice): Promise<void> {
  const existing = loadGame();
  if (existing && existing.progress.status === 'playing') {
    const ok = await confirmDialog('Začít novou křížovku?', 'Rozehraná křížovka se tím přepíše a její postup se ztratí.', 'Začít novou');
    if (!ok) return;
  }
  lastChoice = choice;
  let pending: PendingGeneration | null = null;
  let cancelled = false;
  const spinner = h('div.spinner', { 'aria-hidden': 'true' }, ...Array.from({ length: 9 }, () => h('span')));
  const modal = openModal(
    [
      h(
        'div.center',
        {},
        spinner,
        h('h2', {}, 'Skládám křížovku…'),
        h('p', {}, `Úroveň ${choice.level}, ${SIZES[choice.size].label.toLowerCase()} mřížka. ${choice.size === 'large' ? 'Velká mřížka může trvat až 15 vteřin.' : 'Obvykle to trvá pár vteřin.'}`),
        h('div.actions', { style: 'justify-content:center' }, h('button.btn', { onclick: () => ((cancelled = true), pending?.cancel(), modal.close()) }, 'Zrušit')),
      ),
    ],
    { locked: true, label: 'Generuji křížovku' },
  );
  try {
    pending = generateInWorker(choice.level, choice.size, randomSeed());
    const puzzle = await pending.promise;
    modal.close();
    if (cancelled) return;
    if (!puzzle) {
      const m = openModal([
        h('h2', {}, 'Tentokrát se to nepovedlo'),
        h('p', {}, 'Křížovku se nepodařilo složit v časovém limitu. Zkus to znovu, nebo zvol menší mřížku.'),
        h(
          'div.actions',
          {},
          h('button.btn.primary', { onclick: () => (m.close(), startNew(choice)) }, 'Zkusit znovu'),
          choice.size !== 'small' ? h('button.btn', { onclick: () => (m.close(), startNew({ ...choice, size: choice.size === 'large' ? 'medium' : 'small' })) }, 'Menší mřížka') : null,
        ),
      ]);
      return;
    }
    saveGame({ schemaVersion: SCHEMA_VERSION, gameId: newGameId(), savedAt: Date.now(), puzzle, progress: newProgress(puzzle) });
    requestPersistence();
    go('hra');
  } catch (e) {
    modal.close();
    openModal([h('h2', {}, 'Chyba'), h('p', {}, `Generátor selhal: ${String(e)}`)]);
  }
}

function render(): void {
  unmount?.();
  unmount = null;
  const route = location.hash.replace(/^#\/?/, '');
  window.scrollTo(0, 0);
  if (route === 'hra') {
    const saved = loadGame();
    if (!saved) return go('nova');
    document.title = `Překřížka · ${saved.puzzle.level} · ${SIZES[saved.puzzle.size].label}`;
    unmount = mountGame(app, saved, {
      onHome: () => go(''),
      onAgain: () => startNew({ level: saved.puzzle.level, size: saved.puzzle.size }),
      onChangeSettings: () => go('nova'),
      onReload: () => render(),
    });
    return;
  }
  document.title = 'Překřížka – švédská křížovka pro učení angličtiny';
  const content = h('div');
  if (route === 'nova') renderSetup(content, lastChoice, (c) => void startNew(c), () => go(''));
  else renderHome(content, go);
  app.replaceChildren(shell(content));
}

window.addEventListener('hashchange', render);
render();
