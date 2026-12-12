import type { Level } from '../core/types';

export const LEVEL_INFO: Record<Level, { name: string; desc: string }> = {
  A1: { name: 'Začátečník', desc: 'Rodina, jídlo, barvy, čísla' },
  A2: { name: 'Mírně pokročilý', desc: 'Cestování, nákupy, zdraví' },
  B1: { name: 'Středně pokročilý', desc: 'Práce, názory, vztahy' },
  B2: { name: 'Pokročilý', desc: 'Média, společnost, abstraktní pojmy' },
  C1: { name: 'Velmi pokročilý', desc: 'Odborná a formální slovní zásoba' },
  C2: { name: 'Expert', desc: 'Vzácná a literární slova' },
};
