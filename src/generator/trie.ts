export const ROOT = 0;
/** Marker for a one-letter run whose letter starts no word: it can never grow into a word. */
export const DEAD = -1;
const NONE = 255;

/**
 * Flat array trie over A–Z words.
 * - `child(node, letter)` returns 0 when absent (the root is never a child).
 * - `minRemain[node]` is the fewest extra letters needed to finish a word (0 = node is a word).
 * - `weight[node]` sums the preference weights of all words below the node.
 */
export class Trie {
  readonly children: Int32Array;
  readonly wordId: Int32Array;
  readonly minRemain: Uint8Array;
  readonly weight: Float64Array;
  /** Prefix length of each node. */
  readonly depth: Uint8Array;
  readonly size: number;

  constructor(words: readonly string[], weights: readonly number[]) {
    const kids: number[] = new Array(26).fill(0);
    const ids: number[] = [-1];
    const depth: number[] = [0];
    let n = 1;
    words.forEach((w, id) => {
      let node = ROOT;
      for (let i = 0; i < w.length; i++) {
        const l = w.charCodeAt(i) - 65;
        let next = kids[node * 26 + l];
        if (!next) {
          next = n++;
          kids[node * 26 + l] = next;
          for (let k = 0; k < 26; k++) kids.push(0);
          ids.push(-1);
          depth.push(i + 1);
        }
        node = next;
      }
      ids[node] = id;
    });
    this.size = n;
    this.children = Int32Array.from(kids);
    this.wordId = Int32Array.from(ids);
    this.depth = Uint8Array.from(depth);
    this.minRemain = new Uint8Array(n).fill(NONE);
    this.weight = new Float64Array(n);
    // Children always have larger indices than parents, so a reverse sweep is post-order.
    for (let node = n - 1; node >= 0; node--) {
      let best = this.wordId[node] >= 0 ? 0 : NONE;
      let w = this.wordId[node] >= 0 ? weights[this.wordId[node]] : 0;
      for (let l = 0; l < 26; l++) {
        const c = this.children[node * 26 + l];
        if (!c) continue;
        if (this.minRemain[c] !== NONE) best = Math.min(best, this.minRemain[c] + 1);
        w += this.weight[c];
      }
      this.minRemain[node] = best;
      this.weight[node] = w;
    }
  }

  child(node: number, letter: number): number {
    return node === DEAD ? 0 : this.children[node * 26 + letter];
  }

  isWord(node: number): boolean {
    return node > 0 && this.wordId[node] >= 0;
  }
}
