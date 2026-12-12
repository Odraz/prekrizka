import { LEVELS, SIZES, type SizeKey } from '../core/types';
import { loadGame, loadStats } from '../game/storage';
import { formatTime, h, svg } from './dom';
import { CARD_ART } from './icons';
import { LEVEL_INFO } from './levels';
import { howToPlay } from './modal';

export function renderHome(root: HTMLElement, go: (route: string) => void): void {
  const saved = loadGame();
  const playing = saved && saved.progress.status === 'playing';
  const done = saved && saved.progress.status !== 'playing';

  const actions = h('div.actions');
  if (playing) {
    actions.append(
      h('button.btn.primary', { onclick: () => go('hra') }, 'Pokračovat'),
      h('button.btn', { onclick: () => go('nova') }, 'Nová hra'),
    );
  } else if (done) {
    actions.append(
      h('button.btn.primary', { onclick: () => go('nova') }, 'Nová hra'),
      h('button.btn', { onclick: () => go('hra') }, 'Zobrazit řešení'),
    );
  } else {
    actions.append(h('button.btn.primary', { onclick: () => go('nova') }, 'Hrát'));
  }
  actions.append(h('button.link', { onclick: howToPlay }, 'Jak hrát'));

  const resume = saved
    ? h(
        'p.resume',
        {},
        `${playing ? 'Rozehraná' : 'Dokončená'} křížovka: ${saved.puzzle.level} · ${SIZES[saved.puzzle.size].label.toLowerCase()} · ${formatTime(saved.progress.elapsedMs)}`,
      )
    : null;

  const art = h('div.art');
  art.append(svg(CARD_ART));

  const stats = loadStats();
  const chips = LEVELS.flatMap((l) =>
    (Object.keys(SIZES) as SizeKey[]).flatMap((s) => {
      const e = stats.byKey[`${l}:${s}`];
      if (!e) return [];
      return [
        h(
          'span.stat-chip',
          { 'data-level': l },
          h('span.badge', {}, l),
          `${SIZES[s].label}: ${e.completed}× ${e.bestMs !== undefined ? `· nejlepší ${formatTime(e.bestMs)}` : ''}`,
        ),
      ];
    }),
  );

  root.replaceChildren(
    h(
      'main.home',
      {},
      h('p.eyebrow', {}, 'Slovní hra · angličtina pro Čechy'),
      h('h1', {}, 'Křížovka, která tě naučí anglicky.'),
      h('p.lede', {}, 'Švédská křížovka jako z novin – jen legendy jsou česky a do políček píšeš anglická slova. Vyber si úroveň od A1 do C2 a velikost mřížky.'),
      h(
        'section.game-card',
        { 'aria-labelledby': 'game-title' },
        art,
        h(
          'div.body',
          {},
          h('h2', { id: 'game-title' }, 'Překřížka'),
          h('p', {}, 'Každá křížovka je nová, vygenerovaná přímo pro tebe. Po vyřešení dostaneš slovníček všech slov i s výslovností.'),
          resume,
          actions,
        ),
      ),
      h(
        'section.features',
        {},
        h('div', {}, h('h3', {}, 'Šest úrovní'), h('p', {}, 'Slovní zásoba podle evropského rámce CEFR, od úplných základů po vzácná slova.')),
        h('div', {}, h('h3', {}, 'Jako z novin'), h('p', {}, 'Legendy přímo v mřížce, šipky doprava a dolů, hustě propletená slova.')),
        h('div', {}, h('h3', {}, 'Hraj kdykoli'), h('p', {}, 'Rozehranou křížovku si prohlížeč pamatuje, dokud nezačneš novou.')),
      ),
      chips.length ? h('section.stats', {}, h('h3', {}, 'Tvoje statistiky'), h('div.stats-grid', {}, ...chips)) : null,
    ),
  );
  void LEVEL_INFO;
}
