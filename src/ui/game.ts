import { type Dir, levelIndex, type PlacedWord, type Puzzle, SIZES } from '../core/types';
import {
  activeWord,
  allLetterCells,
  checkCells,
  firstEmptyCell,
  firstLetterCell,
  isFilled,
  isSolved,
  nextEmptyInWord,
  nextIncompleteWord,
  normalizeSelection,
  orderedWords,
  type Progress,
  revealCells,
  REVEALED,
  type Selection,
  step,
  wordAt,
  wordCells,
  isWordFilled,
  WRONG,
} from '../game/logic';
import { isMemoryOnly, loadPrefs, onExternalChange, recordCompletion, type SavedGame, saveGame, SCHEMA_VERSION, savePrefs, storedGameId } from '../game/storage';
import { formatTime, h, svg, toast } from './dom';
import { ICONS, LOGO } from './icons';
import { confirmDialog, howToPlay, openModal } from './modal';

export interface GameCallbacks {
  onHome: () => void;
  /** Start a new game with the same settings. */
  onAgain: () => void;
  onChangeSettings: () => void;
  onReload: () => void;
}

const ARROW: Record<Dir, string> = { right: '→', down: '↓' };
const DIR_NAME: Record<Dir, string> = { right: 'vodorovně', down: 'svisle' };

/** Mounts the game screen; returns an unmount function. */
export function mountGame(root: HTMLElement, saved: SavedGame, cb: GameCallbacks): () => void {
  const p: Puzzle = saved.puzzle;
  const pr: Progress = saved.progress;
  const gameId = saved.gameId;
  const prefs = loadPrefs();
  const cleanups: (() => void)[] = [];
  let readOnly = false;
  let paused = false;
  let finishedShown = pr.status !== 'playing';

  const startWord = nextIncompleteWord(p, pr, undefined) ?? orderedWords(p)[0];
  let sel: Selection = startWord ? { cell: firstEmptyCell(p, pr, startWord), dir: startWord.dir } : { cell: firstLetterCell(p), dir: 'right' };

  // ---------- persistence
  let saveTimer = 0;
  const saveNow = () => {
    clearTimeout(saveTimer);
    if (readOnly) return;
    const stored = storedGameId();
    if (stored && stored !== gameId) {
      goReadOnly();
      return;
    }
    saveGame({ schemaVersion: SCHEMA_VERSION, gameId, savedAt: Date.now(), puzzle: p, progress: pr });
  };
  const saveSoon = () => {
    clearTimeout(saveTimer);
    saveTimer = window.setTimeout(saveNow, 300);
  };

  // ---------- DOM skeleton
  const timerEl = h('span.timer', { 'aria-label': 'Čas' }, formatTime(pr.elapsedMs));
  const pauseBtn = h('button.icon-btn', { 'aria-label': 'Pozastavit', onclick: () => setPaused(!paused) });
  pauseBtn.append(svg(ICONS.pause));
  const helpBtn = h('button.btn.small', { 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, 'Pomoc');
  const menu = h('div.menu', { role: 'menu', hidden: true });
  const menuWrap = h('div.menu-wrap', {}, helpBtn, menu);
  const howBtn = h('button.icon-btn', { 'aria-label': 'Jak hrát', onclick: howToPlay });
  howBtn.append(svg(ICONS.help));
  const home = h('button.wordmark', { 'aria-label': 'Překřížka – úvod', onclick: () => (saveNow(), cb.onHome()) });
  home.append(svg(LOGO));

  const bar = h(
    'header.game-bar',
    {},
    h(
      'div.inner',
      {},
      home,
      h('span.title', { 'data-level': p.level }, h('span.badge', {}, p.level), h('span.label', {}, `${SIZES[p.size].label} křížovka`)),
      h('span.spacer', { style: 'flex:1' }),
      timerEl,
      pauseBtn,
      menuWrap,
      howBtn,
    ),
  );
  const banner = h('div.banner', { hidden: true });

  const clueArrow = h('span.arrow', { 'aria-hidden': 'true' });
  const clueText = h('span.text');
  const clueLen = h('span.len');
  const prevBtn = h('button.icon-btn', { 'aria-label': 'Předchozí slovo', onclick: () => jumpWord(true) });
  prevBtn.append(svg(ICONS.prev));
  const nextBtn = h('button.icon-btn', { 'aria-label': 'Další slovo', onclick: () => jumpWord(false) });
  nextBtn.append(svg(ICONS.next));
  const clueBar = h('div.clue-bar', { 'aria-live': 'polite' }, clueArrow, clueText, clueLen, h('span.nav', {}, prevBtn, nextBtn));

  const grid = h('div.grid', {
    role: 'grid',
    tabindex: 0,
    'aria-label': 'Křížovka. Piš písmena, šipkami se pohybuješ, mezerníkem měníš směr, Esc opustí mřížku.',
    style: `grid-template-columns: repeat(${p.cols}, var(--cell)); grid-template-rows: repeat(${p.rows}, var(--cell));`,
  });
  const gridWrap = h('div.grid-wrap', {}, grid);
  const pauseCover = h('div.pause-cover', { hidden: true }, h('p', {}, 'Hra je pozastavená'), h('button.btn.primary', { onclick: () => setPaused(false) }, 'Pokračovat'));
  const board = h('div.board', { style: 'position:relative' }, clueBar, gridWrap, pauseCover);

  // Cells
  const cellEls: HTMLElement[] = [];
  const clueParts = new Map<number, HTMLElement>();
  for (let r = 0; r < p.rows; r++) {
    const row = h('div', { role: 'row', style: 'display:contents' });
    for (let c = 0; c < p.cols; c++) {
      const i = r * p.cols + c;
      const cell = p.cells[i];
      let el: HTMLElement;
      if (cell.kind === 'letter') {
        el = h('div.cell.letter', { role: 'gridcell', id: `cell-${i}` }, h('span.ch'));
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          grid.focus({ preventScroll: true });
          clickCell(i);
        });
      } else if (cell.kind === 'clue') {
        el = h('div.cell.clue', { role: 'gridcell' });
        for (const dir of ['right', 'down'] as Dir[]) {
          const id = cell[dir];
          if (id === undefined) continue;
          const w = p.words[id];
          const part = h(`div.part.${dir}`, { title: `${w.clue} ${ARROW[dir]}` }, h('span.t', {}, w.clue), h('span.ar', { 'aria-hidden': 'true' }, ARROW[dir]));
          part.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            grid.focus({ preventScroll: true });
            selectWord(w);
          });
          clueParts.set(id, part);
          el.append(part);
        }
      } else if (r === 0 && c === 0) {
        el = h('div.cell.block.corner', { role: 'gridcell', 'aria-hidden': 'true', 'data-level': p.level }, 'EN', h('span.lv', {}, p.level));
      } else {
        el = h('div.cell.block', { role: 'gridcell', 'aria-hidden': 'true' });
      }
      cellEls.push(el);
      row.append(el);
    }
    grid.append(row);
  }

  // Clue list (wide screens)
  const listButtons = new Map<number, HTMLButtonElement>();
  const listFor = (dir: Dir, title: string) => {
    const ol = h('ol');
    for (const w of orderedWords(p).filter((x) => x.dir === dir)) {
      const b = h('button', { type: 'button', onclick: () => (selectWord(w), grid.focus({ preventScroll: true })) }, w.clue, h('span.n', {}, `(${w.length})`));
      listButtons.set(w.id, b);
      ol.append(h('li', {}, b));
    }
    return [h('h3', {}, title), ol];
  };
  const clueList = h('aside.clue-list', { 'aria-label': 'Seznam legend' }, ...listFor('right', '→ Vodorovně'), ...listFor('down', '↓ Svisle'));

  // On-screen keyboard
  const keyboard = h('div.keyboard', { 'aria-hidden': 'true' });
  for (const [k, keys] of ['QWERTYUIOP', 'ASDFGHJKL', '⇄ZXCVBNM⌫'].entries()) {
    const row = h('div.row');
    for (const key of keys) {
      const b = h(`button${key === '⇄' || key === '⌫' ? '.wide' : ''}`, { type: 'button', tabindex: -1 }, key);
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (key === '⌫') erase();
        else if (key === '⇄') toggleDir();
        else typeLetter(key);
      });
      row.append(b);
    }
    void k;
    keyboard.append(row);
  }

  const main = h('div.game-main', {}, board, clueList);
  const view = h('div.game', {}, bar, banner, main, keyboard);
  root.replaceChildren(view);

  // ---------- help menu
  const menuItem = (label: string, action: () => void, extra?: HTMLElement) =>
    h('button', { role: 'menuitem', type: 'button', onclick: () => (closeMenu(), action()) }, label, extra ?? null);
  const autoToggle = h('span.toggle');
  const buildMenu = () => {
    autoToggle.classList.toggle('on', prefs.autoCheck);
    menu.replaceChildren(
      menuItem('Zkontrolovat písmeno', () => doCheck([sel.cell])),
      menuItem('Zkontrolovat slovo', () => doCheck(currentCells())),
      menuItem('Zkontrolovat vše', () => doCheck(allLetterCells(p))),
      h('hr'),
      menuItem('Odhalit písmeno', () => doReveal([sel.cell])),
      menuItem('Odhalit slovo', () => doReveal(currentCells())),
      menuItem('Odhalit vše', async () => {
        if (await confirmDialog('Odhalit celou křížovku?', 'Uvidíš všechna řešení. Hra se pak počítá jako vyřešená s nápovědou.', 'Odhalit')) doReveal(allLetterCells(p));
      }),
      h('hr'),
      menuItem('Automatická kontrola', toggleAutoCheck, autoToggle),
      menuItem('Vymazat křížovku', async () => {
        if (await confirmDialog('Vymazat křížovku?', 'Smažou se všechna vyplněná písmena. Čas běží dál.', 'Vymazat')) clearAll();
      }),
    );
  };
  const closeMenu = () => {
    menu.hidden = true;
    helpBtn.setAttribute('aria-expanded', 'false');
  };
  helpBtn.addEventListener('click', () => {
    const open = menu.hidden;
    buildMenu();
    menu.hidden = !open;
    helpBtn.setAttribute('aria-expanded', String(open));
    if (open) menu.querySelector<HTMLElement>('button')?.focus();
  });
  const onDocDown = (e: PointerEvent) => {
    if (!menuWrap.contains(e.target as Node)) closeMenu();
  };
  document.addEventListener('pointerdown', onDocDown);
  cleanups.push(() => document.removeEventListener('pointerdown', onDocDown));

  // ---------- actions
  const editable = () => !readOnly && !paused && pr.status === 'playing';
  const currentWord = (): PlacedWord | undefined => activeWord(p, sel);
  const currentCells = (): number[] => {
    const w = currentWord();
    return w ? wordCells(p, w) : [sel.cell];
  };

  function selectWord(w: PlacedWord) {
    sel = { cell: firstEmptyCell(p, pr, w), dir: w.dir };
    render();
  }

  function clickCell(i: number) {
    if (i === sel.cell) toggleDir();
    else {
      sel = normalizeSelection(p, { cell: i, dir: sel.dir });
      render();
    }
  }

  function toggleDir() {
    const other: Dir = sel.dir === 'right' ? 'down' : 'right';
    if (wordAt(p, sel.cell, other)) {
      sel = { cell: sel.cell, dir: other };
      render();
    }
  }

  function jumpWord(backwards: boolean) {
    const w = nextIncompleteWord(p, pr, currentWord(), backwards);
    if (w) selectWord(w);
  }

  function move(dr: number, dc: number) {
    const dir: Dir = dc !== 0 ? 'right' : 'down';
    if (dir !== sel.dir && wordAt(p, sel.cell, dir)) {
      sel = { cell: sel.cell, dir };
      render();
      return;
    }
    const n = step(p, sel.cell, dr, dc);
    if (n === null) return;
    sel = normalizeSelection(p, { cell: n, dir: sel.dir });
    render();
  }

  function typeLetter(ch: string) {
    if (!editable()) return;
    const i = sel.cell;
    const cell = p.cells[i];
    if (cell.kind !== 'letter') return;
    const w = currentWord();
    if (!(pr.flags[i] & REVEALED)) {
      pr.letters[i] = ch;
      pr.flags[i] &= ~WRONG;
      if (prefs.autoCheck) checkCells(p, pr, [i]);
    }
    if (w) {
      const next = nextEmptyInWord(p, pr, w, i);
      if (next !== null) {
        const cells = wordCells(p, w);
        // Keep going forward through the word; wrap only if nothing is empty ahead.
        const ahead = cells.slice(cells.indexOf(i) + 1).find((x) => pr.letters[x] === '');
        sel = { cell: ahead ?? next, dir: w.dir };
      } else {
        const nw = nextIncompleteWord(p, pr, w);
        if (nw) sel = { cell: firstEmptyCell(p, pr, nw), dir: nw.dir };
      }
    }
    changed();
  }

  function erase() {
    if (!editable()) return;
    const i = sel.cell;
    if (pr.letters[i] !== '' && !(pr.flags[i] & REVEALED)) {
      pr.letters[i] = '';
      pr.flags[i] &= ~WRONG;
    } else {
      const w = currentWord();
      const cells = w ? wordCells(p, w) : [];
      const at = cells.indexOf(i);
      if (at > 0) {
        const prev = cells[at - 1];
        sel = { cell: prev, dir: sel.dir };
        if (!(pr.flags[prev] & REVEALED)) {
          pr.letters[prev] = '';
          pr.flags[prev] &= ~WRONG;
        }
      }
    }
    changed();
  }

  function doCheck(cells: number[]) {
    if (!editable()) return;
    pr.checks++;
    const wrong = checkCells(p, pr, cells);
    const filled = cells.filter((i) => pr.letters[i] !== '').length;
    toast(wrong ? `Chybných písmen: ${wrong}` : filled ? 'Zatím všechno sedí' : 'Není co kontrolovat');
    changed();
  }

  function doReveal(cells: number[]) {
    if (!editable()) return;
    const n = revealCells(p, pr, cells);
    pr.reveals += n;
    changed();
  }

  function toggleAutoCheck() {
    prefs.autoCheck = !prefs.autoCheck;
    savePrefs(prefs);
    if (prefs.autoCheck && editable()) {
      pr.checks++;
      checkCells(p, pr, allLetterCells(p));
      changed();
    }
    toast(prefs.autoCheck ? 'Automatická kontrola zapnuta' : 'Automatická kontrola vypnuta');
  }

  function clearAll() {
    if (!editable()) return;
    for (const i of allLetterCells(p)) {
      if (pr.flags[i] & REVEALED) continue;
      pr.letters[i] = '';
      pr.flags[i] = 0;
    }
    changed();
  }

  let lastFilled = isFilled(p, pr);
  function changed() {
    const filled = isFilled(p, pr);
    if (filled && isSolved(p, pr)) {
      pr.status = pr.reveals > 0 ? 'solvedWithHelp' : 'solved';
      stopTimer();
      recordCompletion(gameId, p.level, p.size, pr.elapsedMs, pr.reveals > 0);
    } else if (filled && !lastFilled) {
      toast('Něco nesedí – zkus kontrolu v menu Pomoc');
    }
    lastFilled = filled;
    render();
    saveSoon();
    if (pr.status !== 'playing' && !finishedShown) {
      finishedShown = true;
      saveNow();
      window.setTimeout(showFinished, 350);
    }
  }

  // ---------- keyboard
  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const active = document.activeElement;
    const inGrid = active === grid || active === document.body || active === null;
    if (!inGrid) return;
    const k = e.key;
    if (/^[a-zA-Z]$/.test(k)) {
      e.preventDefault();
      typeLetter(k.toUpperCase());
    } else if (k === 'Backspace') {
      e.preventDefault();
      erase();
    } else if (k === 'Delete') {
      e.preventDefault();
      if (editable() && !(pr.flags[sel.cell] & REVEALED)) {
        pr.letters[sel.cell] = '';
        pr.flags[sel.cell] &= ~WRONG;
        changed();
      }
    } else if (k === 'ArrowLeft') (e.preventDefault(), move(0, -1));
    else if (k === 'ArrowRight') (e.preventDefault(), move(0, 1));
    else if (k === 'ArrowUp') (e.preventDefault(), move(-1, 0));
    else if (k === 'ArrowDown') (e.preventDefault(), move(1, 0));
    else if (k === ' ') (e.preventDefault(), toggleDir());
    else if (k === 'Tab' && active === grid) (e.preventDefault(), jumpWord(e.shiftKey));
    else if (k === 'Enter') (e.preventDefault(), doCheck(currentCells()));
    else if (k === 'Escape') (e.preventDefault(), helpBtn.focus());
    // Czech keyboard number row (ě š č ř ž ý á í é) and other characters are ignored.
  };
  document.addEventListener('keydown', onKey);
  cleanups.push(() => document.removeEventListener('keydown', onKey));

  // ---------- timer
  let timerId = 0;
  let last = performance.now();
  const shouldRun = () => pr.status === 'playing' && !paused && !readOnly && document.visibilityState === 'visible';
  const tick = () => {
    const now = performance.now();
    if (shouldRun()) {
      pr.elapsedMs += now - last;
      timerEl.textContent = formatTime(pr.elapsedMs);
    }
    last = now;
  };
  const startTimer = () => {
    last = performance.now();
    clearInterval(timerId);
    timerId = window.setInterval(() => {
      tick();
      if (shouldRun() && Math.floor(pr.elapsedMs / 1000) % 10 === 0) saveSoon();
    }, 1000);
  };
  const stopTimer = () => {
    tick();
    clearInterval(timerId);
  };
  if (pr.status === 'playing') startTimer();
  const onVisibility = () => {
    tick();
    if (document.visibilityState === 'hidden') saveNow();
  };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', saveNow);
  cleanups.push(() => {
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', saveNow);
    clearInterval(timerId);
    clearTimeout(saveTimer);
  });

  function setPaused(v: boolean) {
    if (pr.status !== 'playing') return;
    tick();
    paused = v;
    pauseCover.hidden = !v;
    grid.style.visibility = v ? 'hidden' : '';
    clueList.style.visibility = v ? 'hidden' : '';
    clueBar.style.visibility = v ? 'hidden' : '';
    pauseBtn.replaceChildren(svg(v ? ICONS.play : ICONS.pause));
    pauseBtn.setAttribute('aria-label', v ? 'Pokračovat' : 'Pozastavit');
    if (!v) grid.focus({ preventScroll: true });
    saveSoon();
  }

  // ---------- other tabs
  function goReadOnly() {
    readOnly = true;
    stopTimer();
    banner.hidden = false;
    banner.replaceChildren('Hra byla změněna v jiném okně. Tady ji teď jen prohlížíš. ', h('button.link', { onclick: cb.onReload }, 'Načíst aktuální hru'));
  }
  onExternalChange(() => {
    if (storedGameId() !== gameId) goReadOnly();
  });
  if (isMemoryOnly()) {
    banner.hidden = false;
    banner.textContent = 'Prohlížeč nedovolil uložit postup – hra se po zavření stránky ztratí.';
  }

  // ---------- layout
  const layout = () => {
    const w = gridWrap.clientWidth;
    const hgt = gridWrap.clientHeight;
    const size = Math.floor(Math.min((w - 4 - (p.cols - 1)) / p.cols, (hgt - 4 - (p.rows - 1)) / p.rows));
    const cell = Math.max(24, Math.min(72, size));
    grid.style.setProperty('--cell', `${cell}px`);
    grid.classList.toggle('compact', cell < 38);
    if (cell >= 38) fitClues(cell);
  };
  const fitClues = (cell: number) => {
    const max = Math.min(13, Math.max(9, Math.round(cell * 0.2)));
    for (const part of clueParts.values()) {
      const t = part.firstElementChild as HTMLElement;
      let fs = max;
      part.classList.remove('break');
      part.style.setProperty('--fs', `${fs}px`);
      const overflows = () => t.scrollHeight > part.clientHeight || t.scrollWidth > part.clientWidth;
      while (fs > 8 && overflows()) {
        fs -= 0.5;
        part.style.setProperty('--fs', `${fs}px`);
      }
      // Last resort for very long words: allow breaking inside the word.
      if (overflows()) part.classList.add('break');
    }
  };
  const ro = new ResizeObserver(() => layout());
  ro.observe(gridWrap);
  cleanups.push(() => ro.disconnect());

  // ---------- render
  function render() {
    const w = currentWord();
    const inWord = new Set(w ? wordCells(p, w) : []);
    for (let i = 0; i < cellEls.length; i++) {
      const cell = p.cells[i];
      if (cell.kind !== 'letter') continue;
      const el = cellEls[i];
      const ch = pr.letters[i];
      (el.firstElementChild as HTMLElement).textContent = ch;
      el.classList.toggle('sel', i === sel.cell);
      el.classList.toggle('word', inWord.has(i) && i !== sel.cell);
      el.classList.toggle('wrong', !!(pr.flags[i] & WRONG));
      el.classList.toggle('revealed', !!(pr.flags[i] & REVEALED));
      const r = Math.floor(i / p.cols);
      const c = i % p.cols;
      const state = pr.flags[i] & WRONG ? ', chybné' : pr.flags[i] & REVEALED ? ', odhalené' : '';
      el.setAttribute('aria-label', `Řádek ${r}, sloupec ${c}${ch ? `, písmeno ${ch}` : ', prázdné'}${state}`);
      el.setAttribute('aria-selected', String(i === sel.cell));
    }
    grid.setAttribute('aria-activedescendant', `cell-${sel.cell}`);
    for (const [id, part] of clueParts) part.classList.toggle('active', id === w?.id);
    for (const [id, b] of listButtons) {
      b.classList.toggle('active', id === w?.id);
      b.classList.toggle('done', isWordFilled(p, pr, p.words[id]));
    }
    if (w) {
      clueArrow.textContent = ARROW[w.dir];
      clueText.textContent = w.clue;
      clueLen.textContent = `${w.length} ${w.length >= 5 ? 'písmen' : 'písmena'}`;
      clueBar.setAttribute('aria-label', `${DIR_NAME[w.dir]}: ${w.clue}, ${w.length} písmen`);
      listButtons.get(w.id)?.scrollIntoView({ block: 'nearest' });
    }
    if (pr.status !== 'playing') {
      timerEl.textContent = formatTime(pr.elapsedMs);
      pauseBtn.disabled = true;
    }
  }

  // ---------- finished
  function showFinished() {
    const solvedClean = pr.status === 'solved';
    const voices = () => speechSynthesis?.getVoices?.() ?? [];
    const voice = () => voices().find((v) => v.lang === 'en-GB') ?? voices().find((v) => v.lang.startsWith('en'));
    const speak = (text: string) => {
      const v = voice();
      if (!v) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.toLowerCase());
      u.voice = v;
      u.lang = v.lang;
      u.rate = 0.9;
      speechSynthesis.speak(u);
    };
    const rows = orderedWords(p).map((w) => {
      const sp = h('button.icon-btn', { 'aria-label': `Přehrát výslovnost ${w.answer}`, onclick: () => speak(w.answer), 'data-speak': true });
      sp.append(svg(ICONS.speaker));
      const bonus = levelIndex(w.level) > levelIndex(p.level);
      return h(
        'tr',
        {},
        h('td.en', {}, h('span.word', {}, w.answer, bonus ? h('span.bonus', {}, 'bonus') : null), sp),
        h('td', {}, w.clue),
        h('td', { 'data-level': w.level }, h('span.badge', {}, w.level)),
      );
    });
    const table = h('table.glossary', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Anglicky'), h('th', {}, 'Česky'), h('th', {}, 'Úroveň'))), h('tbody', {}, ...rows));
    const hideSpeakers = () => {
      if (!voice()) table.querySelectorAll('[data-speak]').forEach((b) => ((b as HTMLElement).hidden = true));
    };
    hideSpeakers();
    speechSynthesis?.addEventListener?.('voiceschanged', () => table.querySelectorAll('[data-speak]').forEach((b) => ((b as HTMLElement).hidden = !voice())));

    const targetShare = Math.round(p.stats.targetShare * 100);
    const m = openModal(
      [
        h('h2', {}, solvedClean ? 'Hotovo!' : 'Vyřešeno s nápovědou'),
        h('p', {}, solvedClean ? 'Skvělá práce – všechna slova sedí.' : 'Křížovka je kompletní. Příště to zkus bez odhalování.'),
        h(
          'div.result-stats',
          {},
          h('div', {}, h('b', {}, formatTime(pr.elapsedMs)), h('span', {}, 'čas')),
          h('div', {}, h('b', {}, String(pr.checks)), h('span', {}, 'kontrol')),
          h('div', {}, h('b', {}, String(pr.reveals)), h('span', {}, 'odhalených písmen')),
          h('div', {}, h('b', {}, `${targetShare} %`), h('span', {}, `slov z úrovně ${p.level}`)),
        ),
        h('h3', {}, 'Slovníček'),
        table,
        h(
          'div.actions',
          {},
          h('button.btn.primary', { 'data-autofocus': true, onclick: () => (m.close(), cb.onAgain()) }, 'Nová hra se stejným nastavením'),
          h('button.btn', { onclick: () => (m.close(), cb.onChangeSettings()) }, 'Změnit nastavení'),
          h('button.btn.ghost', { onclick: () => m.close() }, 'Prohlédnout mřížku'),
        ),
      ],
      { wide: true, label: 'Křížovka vyřešena' },
    );
  }

  render();
  requestAnimationFrame(() => {
    layout();
    grid.focus({ preventScroll: true });
    if (pr.status !== 'playing') showFinished();
  });

  return () => {
    saveNow();
    for (const c of cleanups) c();
  };
}
