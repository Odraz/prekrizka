/** The Překřížka mark: a 2×2 grid with a clue cell and its arrow. */
export const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="6" fill="#121212"/><rect x="5" y="5" width="10" height="10" fill="#e9e6df"/><rect x="17" y="5" width="10" height="10" fill="#fff"/><rect x="5" y="17" width="10" height="10" fill="#fff"/><rect x="17" y="17" width="10" height="10" fill="#f7c948"/><path d="M8 10h5m-2-2 2 2-2 2" stroke="#121212" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** Illustration for the game card: a little arrow-word grid. */
export const CARD_ART = `<svg viewBox="0 0 120 120" aria-hidden="true">
<g stroke="#121212" stroke-width="2.5">
<rect x="4" y="4" width="112" height="112" fill="#fff"/>
<rect x="4" y="4" width="28" height="28" fill="#121212"/>
<rect x="32" y="4" width="28" height="28" fill="#ebe8e1"/><rect x="60" y="4" width="28" height="28" fill="#ebe8e1"/><rect x="88" y="4" width="28" height="28" fill="#ebe8e1"/>
<rect x="4" y="32" width="28" height="28" fill="#ebe8e1"/><rect x="4" y="60" width="28" height="28" fill="#ebe8e1"/><rect x="4" y="88" width="28" height="28" fill="#ebe8e1"/>
<rect x="60" y="60" width="28" height="28" fill="#ebe8e1"/>
<line x1="32" y1="32" x2="116" y2="32"/><line x1="32" y1="60" x2="116" y2="60"/><line x1="32" y1="88" x2="116" y2="88"/>
<line x1="32" y1="32" x2="32" y2="116"/><line x1="60" y1="32" x2="60" y2="116"/><line x1="88" y1="32" x2="88" y2="116"/>
</g>
<g font-family="Georgia, serif" font-weight="700" font-size="19" text-anchor="middle" fill="#121212">
<text x="46" y="53">C</text><text x="74" y="53">A</text><text x="102" y="53">T</text>
<text x="46" y="81">O</text><text x="102" y="81">E</text>
<text x="46" y="109">W</text><text x="74" y="109">I</text><text x="102" y="109">N</text>
</g>
<g stroke="#121212" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M22 46h6m-2.5-2.5 2.5 2.5-2.5 2.5"/><path d="M46 22v6m-2.5-2.5 2.5 2.5 2.5-2.5"/><path d="M102 22v6m-2.5-2.5 2.5 2.5 2.5-2.5"/><path d="M22 102h6m-2.5-2.5 2.5 2.5-2.5 2.5"/>
</g></svg>`;

export const ICONS = {
  back: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7 5l12 7-12 7z" fill="currentColor"/></svg>',
  help: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9.5 9.5a2.6 2.6 0 1 1 3.6 2.4c-.8.4-1.1.9-1.1 1.7v.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="17" r="1.1" fill="currentColor"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  prev: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  next: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  speaker: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
};
