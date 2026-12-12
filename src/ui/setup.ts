import { LEVELS, type Level, SIZES, type SizeKey } from '../core/types';
import { h } from './dom';
import { LEVEL_INFO } from './levels';

export interface SetupChoice {
  level: Level;
  size: SizeKey;
}

const PREVIEW: Record<SizeKey, number> = { small: 4, medium: 5, large: 6 };

export function renderSetup(root: HTMLElement, initial: SetupChoice, onStart: (c: SetupChoice) => void, onBack: () => void): void {
  const choice = { ...initial };

  const radioGroup = <T extends string>(label: string, cls: string, items: { value: T; node: (checked: boolean) => HTMLElement }[], get: () => T, set: (v: T) => void) => {
    const group = h(`div.choice-grid.${cls}`, { role: 'radiogroup', 'aria-label': label });
    const draw = () => {
      group.replaceChildren(
        ...items.map((it, idx) => {
          const checked = get() === it.value;
          const btn = it.node(checked);
          btn.setAttribute('role', 'radio');
          btn.setAttribute('aria-checked', String(checked));
          btn.tabIndex = checked ? 0 : -1;
          btn.addEventListener('click', () => {
            set(it.value);
            draw();
            (group.children[idx] as HTMLElement).focus();
          });
          btn.addEventListener('keydown', (e) => {
            const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
            if (!d) return;
            e.preventDefault();
            const n = (idx + d + items.length) % items.length;
            set(items[n].value);
            draw();
            (group.children[n] as HTMLElement).focus();
          });
          return btn;
        }),
      );
    };
    draw();
    return group;
  };

  const levels = radioGroup(
    'Úroveň',
    'levels',
    LEVELS.map((l) => ({
      value: l,
      node: () =>
        h(
          'button.choice',
          { type: 'button', 'data-level': l, 'aria-label': `${l} – ${LEVEL_INFO[l].name}: ${LEVEL_INFO[l].desc}` },
          h('span.level-bar'),
          h('span.title', {}, h('span.badge', {}, l), LEVEL_INFO[l].name),
          h('span.desc', {}, LEVEL_INFO[l].desc),
        ),
    })),
    () => choice.level,
    (v) => (choice.level = v),
  );

  const sizes = radioGroup(
    'Velikost mřížky',
    'sizes',
    (Object.keys(SIZES) as SizeKey[]).map((s) => ({
      value: s,
      node: () => {
        const n = PREVIEW[s];
        const prev = h('span.size-preview', { style: `grid-template-columns: repeat(${n}, 1fr)`, 'aria-hidden': 'true' });
        for (let i = 0; i < n * n; i++) prev.append(h(`span${i < n || i % n === 0 ? '.q' : ''}`));
        const dim = SIZES[s].dim;
        return h(
          'button.choice',
          { type: 'button', 'aria-label': `${SIZES[s].label}, ${dim} × ${dim} políček` },
          prev,
          h('span.title', {}, SIZES[s].label),
          h('span.desc', {}, `${dim} × ${dim} políček`),
          s === 'large' ? h('span.desc', {}, 'Doporučeno pro tablet nebo počítač') : null,
        );
      },
    })),
    () => choice.size,
    (v) => (choice.size = v),
  );

  root.replaceChildren(
    h(
      'main.setup',
      {},
      h('h1', {}, 'Nová křížovka'),
      h('p.lede', {}, 'Vyber úroveň angličtiny a velikost mřížky. Křížovka se vygeneruje během pár vteřin, velká může trvat déle.'),
      h('h2', {}, 'Úroveň'),
      levels,
      h('p.notice', {}, 'Mřížku tvoří slova z vybrané úrovně, doplněná slovy z nižších úrovní a několika bonusovými z vyšších – jen tak se dá hustě proplést.'),
      h('h2', {}, 'Velikost'),
      sizes,
      h(
        'div.footer-actions',
        {},
        h('button.btn.primary', { onclick: () => onStart({ ...choice }) }, 'Vygenerovat křížovku'),
        h('button.btn.ghost', { onclick: onBack }, 'Zpět'),
      ),
    ),
  );
}
