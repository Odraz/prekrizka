# Překřížka

Švédská křížovka pro učení anglických slovíček: legendy česky, odpovědi anglicky, úrovně CEFR A1–C2.
Celé to běží v prohlížeči, bez serveru. Specifikace je v [SPEC.md](SPEC.md).

**Hrát:** https://odraz.github.io/prekrizka/ (nasazuje se automaticky z větve `main` přes GitHub Actions).

## Spuštění

```powershell
npm install
npm run dev        # vývojový server na http://localhost:5173
npm run build      # statický build do dist/
npm run preview    # náhled buildu
```

`dist/` se musí servírovat přes HTTP (ES moduly a Web Worker), otevření `index.html` dvojklikem nefunguje.

## Další příkazy

| Příkaz | Co dělá |
|---|---|
| `npm test` | unit testy (Vitest): pravidla mřížky, generátor, herní logika |
| `npm run check:data` | kontrola slovníků: formát, pravopis (hunspell en_GB), duplicity, kolize legend, rozložení délek |
| `npm run bench -- --runs 10 --levels A1,B2 --sizes medium` | měření generátoru; zapíše `bench-out/report.md` a ukázky `bench-out/samples.html` |

## Struktura

- `src/generator/`: trie, solver (rozvržení i plnění najednou, od pravého dolního rohu), validátor, Web Worker
- `src/game/`: herní logika a ukládání do `localStorage`
- `src/ui/`: obrazovky (úvod, nastavení, hra), modály, ikony
- `src/data/`: slovníky `a1.json` … `c2.json` a `two.json` (dvoupísmenná slova)
- `scripts/`: kontrola dat a bench
