import { h, svg } from './dom';
import { ICONS } from './icons';

export interface ModalHandle {
  close: () => void;
  el: HTMLElement;
}

/** Accessible modal dialog: focus moves in, Esc / backdrop click closes (unless `locked`). */
export function openModal(content: Node[], opts: { wide?: boolean; locked?: boolean; label?: string; onClose?: () => void } = {}): ModalHandle {
  const previous = document.activeElement as HTMLElement | null;
  const box = h(`div.modal${opts.wide ? '.wide' : ''}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.label ?? '' });
  const overlay = h('div.overlay.dark', {}, box);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    overlay.remove();
    document.removeEventListener('keydown', onKey, true);
    previous?.focus?.();
    opts.onClose?.();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && !opts.locked) {
      e.stopPropagation();
      close();
    }
    e.stopPropagation();
  };
  if (!opts.locked) {
    const x = h('button.icon-btn.close', { 'aria-label': 'Zavřít', onclick: close });
    x.append(svg(ICONS.close));
    box.append(x);
    overlay.addEventListener('mousedown', (e) => {
      if (e.target === overlay) close();
    });
  }
  box.append(...content);
  document.body.append(overlay);
  document.addEventListener('keydown', onKey, true);
  (box.querySelector('[data-autofocus]') as HTMLElement | null)?.focus() ?? box.querySelector<HTMLElement>('button, [href]')?.focus();
  return { close, el: box };
}

export function confirmDialog(title: string, text: string, okLabel: string, cancelLabel = 'Zrušit'): Promise<boolean> {
  return new Promise((resolve) => {
    let result = false;
    const m = openModal(
      [
        h('h2', {}, title),
        h('p', {}, text),
        h(
          'div.actions',
          {},
          h('button.btn.primary', { 'data-autofocus': true, onclick: () => ((result = true), m.close()) }, okLabel),
          h('button.btn', { onclick: () => m.close() }, cancelLabel),
        ),
      ],
      { label: title, onClose: () => resolve(result) },
    );
  });
}

export function howToPlay(): void {
  openModal(
    [
      h('h2', {}, 'Jak hrát'),
      h(
        'div.howto',
        {},
        h('p', {}, 'Překřížka je švédská křížovka: legendy jsou přímo v mřížce. Legenda je česky, do bílých políček píšeš anglické slovo.'),
        h('div.demo', { 'aria-hidden': 'true' }, h('span.q', {}, 'kočka →'), h('span', {}, 'C'), h('span', {}, 'A'), h('span', {}, 'T')),
        h(
          'ol',
          {},
          h('li', {}, 'Šipka → znamená, že slovo začíná hned vpravo od legendy a pokračuje doprava. Šipka ↓ znamená, že začíná pod ní a vede dolů.'),
          h('li', {}, 'Políčko se dvěma legendami je rozdělené čarou: nahoře je legenda pro slovo doprava, dole pro slovo dolů.'),
          h('li', {}, 'Klikni na políčko a piš. Mezerníkem nebo dalším klikem přepneš směr, Tabem skočíš na další neúplné slovo.'),
          h('li', {}, 'Když nevíš, otevři menu Pomoc: můžeš zkontrolovat nebo odhalit písmeno, slovo i celou křížovku.'),
          h('li', {}, 'Slova označená jako bonus jsou z vyšší úrovně – pomůžou ti s nimi křížení.'),
        ),
        h('p', {}, 'Postup se ukládá jen v tomto prohlížeči. Safari může uložená data po týdnu bez návštěvy smazat.'),
      ),
    ],
    { wide: true, label: 'Jak hrát' },
  );
}
