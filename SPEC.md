# Specifikace: Švédská křížovka pro učení anglických slovíček

> Stav: **schváleno, revize 2**. Zapracované je nezávislé review a rozhodnutí o šipkách (jen → a ↓).
> Název hry: **Překřížka** (překlad × křížovka; lze změnit).
> Místa označená **[ROZHODNUTÍ]** mají navrženou výchozí volbu. Když je schválíš beze změn, platí výchozí volba.

---

## 1. Cíl

Statická webová aplikace: běží jen v prohlížeči, bez serveru a bez účtů.

- Hráč si zvolí úroveň CEFR (A1–C2) a velikost mřížky.
- Aplikace mu vygeneruje švédskou křížovku: **legendy jsou česky, odpovědi anglicky (britská angličtina)**.
- Rozehraná hra se ukládá do `localStorage`, dokud si hráč nevygeneruje novou.

## 2. Vizuální styl

Inspirace stránkou nytco.com/games, ale **ne kopie**: vlastní název, logo i ikony, žádné fonty ani grafika NYT.

- **Plochy a typografie:** hodně bílé plochy, černé tenké linky, výrazná serifová nadpisová typografie a střízlivé bezpatkové písmo pro UI.
- **Fonty:** **Fraunces** (nadpisy) a **Libre Franklin** (UI), oba **hostované lokálně** přes `@fontsource`. Nenačítají se z Google CDN, protože to je v EU problém GDPR. Stránka tak funguje i offline.
- **Barvy úrovní:** každá úroveň CEFR má vlastní akcentovou barvu, A1 zelená → C2 fialová.
- **Úvodní stránka:** velký nadpis, krátký perex a dlaždice hry s ikonou a tlačítky.
- **Layout:** responzivní (desktop, tablet, mobil) a světlý motiv. Barvy jsou v CSS proměnných, takže tmavý motiv půjde doplnit později.

## 3. Obrazovky a tok

### 3.1 Úvod (hub)

Dlaždice hry. Její tlačítka se řídí stavem uložené hry:

| Stav uložené hry | Hlavní tlačítko | Další akce |
|---|---|---|
| žádná | **Hrát** | – |
| rozehraná | **Pokračovat** | Nová hra |
| dokončená | **Nová hra** | Zobrazit řešení |

Pod dlaždicí jsou statistiky (kap. 8) a odkaz **Jak hrát**.

### 3.2 Nastavení nové hry

- **Úroveň:** A1, A2, B1, B2, C1, C2, každá s krátkým popisem („A1 – začátečník“…).
- **Velikost** (rozměr mřížky včetně okrajového řádku a sloupce legend):

  | Velikost | Mřížka | Hrací plocha | Odhad počtu slov* |
  |---|---|---|---|
  | Malá | 7×7 | 6×6 | 10–14 |
  | Střední | 10×10 | 9×9 | 22–30 |
  | Velká | 13×13 | 12×12 | 38–50 |

  \* Orientační čísla, upřesní se po měření generátoru (kap. 11).
  Na úzkém displeji je u volby Velká poznámka „doporučeno pro tablet / počítač“. Hrát ji jde i tam (kap. 5.4).
- **Generování:**
  - Spouští se tlačítkem **Vygenerovat**.
  - Běží ve Web Workeru s animací a tlačítkem **Zrušit**.
  - Pokud je uložená hra rozehraná, aplikace se před jejím přepsáním zeptá.

### 3.3 Hra

Mřížka, lišta s aktivní legendou, menu Pomoc a časomíra (kap. 5). Na širokém desktopu je vedle mřížky navíc **seznam legend** ve dvou sloupcích (→ / ↓). Pomáhá přehledu i čtečkám obrazovky.

### 3.4 Dokončení

- **Vyřešeno bez odhalení:** gratulace s časem a počtem kontrol.
- **S odhalenými písmeny:** stav „Vyřešeno s nápovědou“ bez oslavné animace.
- **Slovníček:** všechna slova z křížovky (anglicky, česky, úroveň). U každého je 🔊 výslovnost (Web Speech API, kap. 6.5).
- **Akce:** **Nová hra se stejným nastavením** a **Změnit nastavení**.

### 3.5 Jak hrát

Modální okno s krátkým vysvětlením:
- šipky a dělené legendové buňky,
- ovládání,
- upozornění, že postup je uložený jen v tomto prohlížeči (Safari ho může po 7 dnech nečinnosti smazat).

## 4. Pravidla mřížky

### 4.1 Typy buněk

| Typ | Vzhled | Obsah |
|---|---|---|
| **Písmenková** | bílá | hráč sem píše |
| **Legendová** | světle šedá | 1–2 legendy, každá s malou šipkou |
| **Blok** | tmavě šedá | prázdná, nenese žádnou legendu |

V legendové buňce se dvěma legendami je vodorovná dělicí čára: nahoře je legenda →, dole legenda ↓.

### 4.2 Směry

Platí jen dva směry, jako v českých novinových křížovkách:
- `→`: slovo začíná hned vpravo od legendové buňky,
- `↓`: slovo začíná hned pod ní.

Lomené šipky se nepoužívají.

### 4.3 Okraje (tvrdá pravidla)

- **Řádek 0 a sloupec 0** jsou celé bez písmen (jen legendy a bloky).
  - Legendy v řádku 0 nesou jen ↓.
  - Legendy ve sloupci 0 nesou jen →.
- **Roh [0,0]** je vždy blok. Je v něm drobné logo a značka úrovně.
- **Poslední řádek a poslední sloupec:** legenda v posledním řádku nese jen →, v posledním sloupci jen ↓.
- **Maximální délka slova** je R−1 vodorovně a C−1 svisle.

### 4.4 Invarianty

Ověřuje je validátor, kterým projde každá vygenerovaná mřížka:

1. **Legenda nebo blok:** každá legendová buňka nese ≥ 1 legendu. Buňka bez legendy je blok.
2. **Málo bloků:** bloků je nejvýš 1 + 3 % plochy, roh se počítá.
3. **Úseky jsou slova:** každý souvislý úsek písmen délky ≥ 2 je slovo a má legendu v buňce těsně před sebou.
4. **Žádné osamocené písmeno:** neexistuje písmenková buňka, která je v obou směrech úsekem délky 1.
5. **Křížení:** každé slovo má ≥ 1 křížení. Slovo délky ≥ 5 jich má aspoň ⌈délka/3⌉.
6. **Souvislost:** graf slov (vrcholy jsou slova, hrany křížení) je souvislý.
7. **Hustota (jako v novinové křížovce):** cílem je, aby **≥ 85 % písmenkových buněk** leželo ve dvou slovech. Minimální přijatelnou hodnotu pro každou kombinaci úrovně a velikosti určí měření (kap. 11). Hustá mřížka znamená kratší slova a víc legendových buněk.
8. **2písmenná slova:**
   - nejvýš cca 5 % slov v mřížce (přesný limit určí měření),
   - obě písmena musí být křížená,
   - jen z kurátorského seznamu (cca 15 položek) s kontextovou legendou, např. „___ the way (směr)“ → BY.
9. **Bez opakování:** žádné anglické slovo se v mřížce neopakuje. Neopakují se ani zjevně odvozená slova, např. PLAY a PLAYER (heuristika: jedno je začátkem druhého a zbytek je běžná přípona).
10. **Odlišné legendy:** žádné dvě legendy nejsou po normalizaci stejné (bez závorek a diakritiky, malá písmena).
11. **Víceznačná slova:** slovo, které má v datasetu synonymum stejné délky (pole `syn`), smí do mřížky jen tehdy, když jsou všechna jeho písmena křížená.

**Poměr legend:** ve vnitřní ploše (bez řádku 0 a sloupce 0) je cílově 20–35 % legendových buněk (hustá mřížka jich potřebuje víc). Přesnou hodnotu pro každou velikost doladím měřením.

## 5. Ovládání a interakce

### 5.1 Výběr

- **Klik nebo tap na písmenkovou buňku** vybere buňku a slovo.
  - Výchozí směr je →, pokud buňka v → slovu leží. Jinak ↓.
  - Druhý klik na buňku ležící ve dvou slovech přepne směr.
- **Klik na legendovou buňku** vybere její slovo. U buňky se dvěma legendami se dalším klikem přepne na druhou.
- **Zvýraznění:** aktivní buňka (výrazně), aktivní slovo (světle) a příslušná legenda.
- **Lišta s legendou** nad mřížkou ukazuje celý text aktivní legendy, např. „↓ zámek (na dveřích) · 4 písmena“. Pro čtečky obrazovky je to `aria-live="polite"`.

### 5.2 Klávesnice

| Klávesa | Akce |
|---|---|
| písmena A–Z | zápis, posun na další **prázdnou** buňku slova |
| Backspace | smaže písmeno, případně se vrátí o buňku zpět |
| šipky | pohyb ve směru slova; kolmá šipka nejdřív jen otočí směr, legendové buňky a bloky se přeskakují |
| mezerník | přepnutí směru |
| Tab / Shift+Tab | další / předchozí **neúplné** slovo |
| Enter | kontrola aktivního slova |
| Esc | opuštění mřížky, aby Tab nebyl past |

- **Konec slova:** po zapsání posledního písmene slova se kurzor přesune na další neúplné slovo.
- **Česká klávesnice:** znaky z číselné řady (ě š č ř ž ý á í é) se ignorují. Písmena s diakritikou se nepřevádí.
- **Oprava písmene:** přepsání písmene smaže jeho červené označení chyby.

### 5.3 Mobil

- **Vlastní QWERTY klávesnice** pod mřížkou.
  - Nativní klávesnice se nevyvolá: mřížka nepoužívá textový input.
  - Fyzická klávesnice (např. tablet s klávesnicí) funguje přes `keydown` na dokumentu.
- **Výška layoutu** používá `dvh`, takže se neposouvá s lištou prohlížeče.

### 5.4 Čitelnost legend v buňkách

- **Velikost písma:** text legendy se automaticky zmenšuje, nejvýš na **10 px**. Co se nevejde, se zkrátí výpustkou. Celý text je vždy v liště.
- **Malé buňky:** když je buňka menší než cca 36 px (typicky Velká na mobilu), legendové buňky ukazují **jen šipky**. Text se čte v liště, dotyk na šipku vybere slovo.
- **Zoom:** gesto pro přiblížení mřížky se v této verzi nedělá.

### 5.5 Pomoc

**Menu Pomoc:**
- **Zkontrolovat** písmeno / slovo / vše: chybná písmena dostanou červenou barvu **a přeškrtnutí**, aby chyba nebyla vidět jen podle barvy.
- **Odhalit** písmeno / slovo / vše: odhalené písmeno má modrý roh.
- **Automatická kontrola** (přepínač): chyby se ukazují hned.
- **Vymazat křížovku:** s potvrzením.

**Co se počítá:**
- Kontroly, včetně Enter a zapnuté automatické kontroly, se počítají jako *kontroly*.
- Odhalení se počítají zvlášť.
- Do nejlepšího času se počítá jen hra **bez odhalení**.

### 5.6 Časomíra

- Běží jen při viditelném okně.
- Dá se pozastavit. Při pauze se mřížka skryje.

### 5.7 Dokončení

- Všechna písmena vyplněná správně: zobrazí se obrazovka dokončení.
- Plná mřížka s chybami: jemné upozornění „Něco nesedí“ a nabídka kontroly.

### 5.8 Přístupnost

- **Mřížka** má `role="grid"`. Popisek buňky obsahuje pozici, aktuální písmeno a stav, např. „Řádek 3, sloupec 5, písmeno K, chybné“.
- **Kontrast** odpovídá WCAG AA.
- **Animace** respektují `prefers-reduced-motion`.

## 6. Slovní zásoba (data)

### 6.1 Zdroj

- **Vlastní dataset**, který připravím a který bude součástí projektu. Za běhu se nevolá žádné API.
- **Licenčně chráněné seznamy** (Oxford 3000/5000, English Vocabulary Profile) nekopíruji.
- **Úrovně CEFR** jsou orientační. Přiřadím je podle obecných znalostí.
- Otevřené seznamy s licencí share-alike (CEFR-J, Octanove) **nepoužívám**, aby projekt nebyl vázaný licencí CC BY-SA.

### 6.2 Schéma položky

Data jsou rozdělená podle úrovní do souborů `src/data/a1.json` až `c2.json`. Worker načítá jen soubory potřebných úrovní.

```json
{ "en": "LOCK", "cs": "zámek (na dveřích)", "level": "A2", "pos": "noun", "syn": [] }
```

| Pole | Význam |
|---|---|
| `en` | odpověď; jen A–Z, základní tvar |
| `cs` | česká legenda; upřesnění v závorce, když je překlad víceznačný |
| `level` | úroveň CEFR |
| `pos` | slovní druh (noun, verb, adj, adv, …) |
| `syn` | jiné anglické odpovědi na stejnou legendu, např. pro „začít“ → START: `["BEGIN"]`. Řídí invariant 11 a hledání kolizí. |

- **Klíčem je dvojice (en, cs).** Jedno anglické slovo tak může mít víc významů s různou úrovní (LIGHT = světlo A1, lehký A2). V jedné mřížce ale bude nejvýš jednou.
- **Tvary:**
  - slovesa v základním tvaru (legenda v infinitivu),
  - podstatná jména v jednotném čísle 1. pádu,
  - přídavná jména v mužském rodě,
  - žádné nepravidelné tvary (WENT, CHILDREN),
  - žádné víceslovné výrazy, zkratky, spojovníky ani apostrofy.

### 6.3 Rozsah a kvóty délek

- **600 ověřených slov na úroveň** (kvalita před objemem).
- **Kvóty délek pro každou úroveň**, aby šla každá úroveň poskládat do každé velikosti:
  - ≥ 25 % slov má 3–5 písmen, a to i u C1/C2 (DEFT, WANE, ALOOF, ABIDE…),
  - ≥ 15 % slov má 8+ písmen, i u A1/A2, pokud to jde (BIRTHDAY, BROTHER…).
- **Výplňová slova** (schváleno na kontrolním bodu, viz kap. 12):
  - Do mřížky smějí slova z nižších úrovní a **slova až o 2 úrovně vyšší** (např. A1 → A2, B1). Slova vyšší úrovně jsou ve slovníčku po dokončení označená jako **bonus**.
  - Generátor dává přednost cílové úrovni, pak nižším úrovním a teprve potom vyšším.
  - Měkký cíl: **≥ 55 % slov (podle počtu) je z cílové úrovně**, nejvýš 25 % jsou bonusová slova. Když to nejde, generátor postupně slevuje (úrovně kvality v `src/generator/index.ts`). Podle měření se u B1–C2 dostane na 25–35 % (střední) a 20–27 % (velká mřížka), protože slova vyšších úrovní jsou delší a hůř se kříží.
  - Skutečný podíl se zobrazí ve slovníčku po dokončení.
  - Důvod: měření ukázalo, že hustotu mřížky omezuje hlavně počet dostupných slov. Samotných 600 slov A1 na hustou střední a velkou mřížku nestačí.

### 6.4 Kontrola kvality (`npm run check:data`)

- **Formát:** povolené znaky, duplicity klíče (en, cs), neprázdná legenda.
- **Pravopis:** `en` se ověří proti otevřenému britskému slovníku (hunspell en_GB, jen jako dev závislost).
- **Kolize legend:** shoda po normalizaci, tedy stejná legenda pro různá slova bez vyplněného `syn`.
- **Odpověď v legendě:** legenda nesmí obsahovat odpověď (např. „hotel“ → HOTEL).
- **Internacionalismy:** slova téměř stejná česky i anglicky se označí příznakem `cognate` a generátor je upozadí.
- **Citlivá slova:** filtr vulgarismů a citlivých slov.
- **Histogram délek** pro každou úroveň, kontrola kvót z 6.3.
- **Ruční kontrola:** u každé úrovně projdu vzorek a ukážu ti ho, než budu pokračovat další úrovní.

### 6.5 Varianta angličtiny a výslovnost

- **Britská angličtina** (pole `variant` není potřeba, vše je BrE):
  - slova s odlišným pravopisem (COLOUR/COLOR) se buď vyřadí, nebo použijí v britské podobě s poznámkou „(BrE)“ v legendě,
  - stejně se zachází s odlišnou slovní zásobou (FLAT/APARTMENT, LORRY/TRUCK).
- **Výslovnost:**
  - hlas en-GB, s fallbackem na jakýkoli en-* hlas,
  - když prohlížeč žádný anglický hlas nemá, tlačítko 🔊 se skryje.

## 7. Generátor

Vychází z těchto zdrojů:
- [odpověď na StackOverflow](https://stackoverflow.com/questions/943113/algorithm-to-generate-a-crossword/23435654#23435654),
- [crossword-studio](https://github.com/vgarciasc/crossword-studio),
- [CWD Studio](https://www.cwdstudio.com/en/),
- [diplomová práce ČVUT](https://dspace.cvut.cz/server/api/core/bitstreams/258e2760-932b-4546-9bc9-32a953aeca3d/content).

### 7.1 Algoritmus: rozvržení a plnění najednou

Rozvržení a plnění neprobíhají odděleně, protože náhodná šablona neví, jaká slova existují. U malého slovníku jedné úrovně by většina šablon byla nesplnitelná.

1. **Prohledávání:** DFS po buňkách hrací plochy po řádcích. Každá buňka se stane buď písmenem, nebo legendou či blokem.
2. **Písmeno** je povolené jen tehdy, když rozpracovaný vodorovný i svislý úsek zůstane prefixem nějakého slova. Kontroluje se to přes trie a index podle (délka, pozice, písmeno), domény jsou bitsety.
3. **Legenda či blok** je povolená jen tehdy, když oba úseky, které tím končí, mají délku 0–1, nebo tvoří celé slovo ze slovníku, které v mřížce ještě není.
4. **Průběžné hlídání a ořezávání:** poměr legend, počet bloků, unikátnost slov, podíl cílové úrovně a podmínky křížení (invarianty 4, 5, 8, 11).
5. **Pořadí kandidátů:** náhodné ze seedu, se zvýhodněním slov cílové úrovně a nekřížených délek.
6. **Výběr výsledku:** nebere se první nalezená mřížka. Generátor najde **K řešení** (např. K = 5 nebo do vyčerpání rozpočtu) a vybere nejlepší podle skóre: hustota křížení, podíl cílové úrovně, málo bloků a 2písmenných slov.
7. **Kontrola:** každý výsledek projde validátorem invariantů z kap. 4.4.

Pokud měření (kap. 11) ukáže, že tento přístup nestačí, záložní varianta je inkrementální kladení slov s beam search.

### 7.2 Determinismus a limity

- **PRNG ze seedu:** mulberry32, nikdy `Math.random`.
- **Limity v krocích:** prohledané uzly a restarty. Čas je jen pojistka pro UI: cíl < 2 s u střední mřížky, strop cca 8 s.
- **Verze:** uložená hra nese `dataVersion` a `generatorVersion`.
- **Obnova hry** se dělá vždy z uložené mřížky, nikdy regenerací ze seedu.

### 7.3 Neúspěch

Když generátor vyčerpá rozpočet:
1. Zkusí to znovu s uvolněnými parametry: víc legend a nižší podíl cílové úrovně (až 40 %).
2. Když ani to nevyjde, nabídne „Zkusit znovu“ nebo „Zvolit menší mřížku“.
3. Pokud měření ukáže, že některá kombinace selhává často, přidám **předgenerovanou banku** křížovek pro tuto kombinaci, vytvořenou při buildu v Node.

## 8. Ukládání (localStorage)

### 8.1 Klíče

| Klíč | Obsah |
|---|---|
| `prekrizka.v1.current` | `schemaVersion`, `gameId`, `dataVersion`, `generatorVersion`, seed, úroveň, velikost, celá mřížka (buňky, slova, legendy), vyplněná písmena, příznaky zkontrolováno / odhaleno, počty kontrol a odhalení, uplynulý čas, stav (rozehráno / vyřešeno / vyřešeno s nápovědou) |
| `prekrizka.v1.stats` | pro každou kombinaci úrovně a velikosti: počet dokončených her a nejlepší čas bez odhalení; seznam `gameId` už započtených her, takže žádná hra se nezapočítá dvakrát |
| `prekrizka.v1.prefs` | automatická kontrola, případně další preference |

### 8.2 Chování

- **Kdy se ukládá:** průběžně po každé změně, s debounce cca 300 ms, a při `visibilitychange` / `pagehide`.
- **Více záložek:**
  - Před zápisem se ověří, že `gameId` v úložišti sedí s hrou v záložce.
  - Při události `storage` s jiným `gameId` přejde záložka do režimu jen pro čtení s hláškou „Hra byla změněna v jiném okně“ a tlačítkem Načíst.
- **Nedostupné nebo plné úložiště:** veškerý přístup je v try/catch. Hra pak běží jen v paměti a ukáže nenápadné upozornění.
- **Starší verze dat:** při jiné `schemaVersion` se data migrují. Zahodí se jen ta, která nejdou přečíst ani zmigrovat.
- **Trvalé úložiště:** volá se `navigator.storage.persist()`. Safari přesto může data po 7 dnech nečinnosti smazat (zmíněno v Jak hrát).

## 9. Technické řešení

- **[ROZHODNUTÍ] Vite + TypeScript, bez UI frameworku** (vanilla DOM + CSS). Node 22 na stroji je.
- **Spuštění a nasazení:**
  - vývoj: `npm run dev`,
  - lokální náhled buildu: `npm run preview`,
  - výstup `dist/` s relativní `base`, nasaditelný na libovolný statický hosting (GitHub Pages, Netlify, interní web).
  - Otevření `dist/index.html` dvojklikem (file://) kvůli ES modulům a Workeru fungovat nebude.
- **Struktura:**
  - `src/generator/`: trie a index, solver, validátor, worker,
  - `src/ui/`: mřížka, klávesnice, modály,
  - `src/data/*.json`: slovník,
  - `src/storage.ts`, `styles/`,
  - `scripts/`: kontrola dat, bench.
- **Testy:**
  - **Vitest** (unit): validátor invariantů na ručně sestavených mřížkách; generátor na cca 20 seedech pro každou kombinaci úrovně a velikosti; ukládání a migrace; normalizace legend.
  - **`npm run bench`**: stovky běhů na kombinaci, měří úspěšnost, čas a metriky kvality. Nepatří do unit testů.
  - **Ruční ověření v prohlížeči:** desktop i mobilní viewport.
- **Jazyk UI:** jen čeština.

## 10. Mimo rozsah (pro tuto verzi)

- uživatelské účty, backend, synchronizace mezi zařízeními, žebříčky,
- **tajenka**, kterou mívají novinové šipkovky,
- tisk / export do PDF,
- tmavý motiv a sdílení křížovky odkazem (seed a verze jsou na to připravené),
- zoom mřížky gestem,
- tématické okruhy slov (jídlo, cestování…).

## 11. Postup prací (po schválení)

1. **Kostra projektu:** Vite + TS, design systém (barvy, typografie, lokální fonty) a úvodní stránka.
2. **Pilotní dataset A1 + A2** s kvótami délek a skriptem `check:data`. Ukážu ti vzorek.
3. **Generátor + validátor + bench (spike).**
   - Změří úspěšnost a časy, hlavně u nejhorších kombinací: A1 × Velká a A2 × Velká, C2 × Malá doměřím po kroku 4.
   - **Kontrolní bod:** pošlu ti výsledky a případné úpravy (hustota, poměr legend, odhady počtu slov, potřeba předgenerované banky).
4. **Dataset B1–C2** se známými kvótami, včetně ručních vzorků.
5. **Herní UI:** mřížka, výběr, psaní, lišta a seznam legend, klávesnice, pomoc, časomíra.
6. **Ukládání a obnova** (více záložek, migrace), dokončení hry, slovníček s výslovností a statistiky.
7. **Doladění:** vzhled, responzivita, přístupnost, bench všech kombinací a finální kontrola v prohlížeči.

## 12. Rozhodnutí (schváleno)

1. **Velikosti:** 7×7 / 10×10 / 13×13 (hrací plocha 6×6 / 9×9 / 12×12).
2. **Název:** Překřížka (překlad × křížovka).
3. **Nasazení:** zatím jen lokálně (`npm run dev` / `npm run preview`).
4. **Slovník:** cílově 600 slov na úroveň.
5. **Hustota:** co nejblíž novinové švédské křížovce (invariant 7).
6. **Výplň z vyšších úrovní** (kontrolní bod po měření generátoru): A1 a A2 by jen se slovy své úrovně a nižších úrovní měly u střední a velké mřížky hustotu jen 65–75 %. Proto smí výplň obsahovat slova až o 2 úrovně vyšší (kap. 6.3).
7. **Skutečná kvalita podle měření** (3 600 slov, 6 úrovní): hustota 66–82 %. Cílových 85 % se s touto slovní zásobou nedosahuje. Malá a střední mřížka se generuje za 1–5 s, velká za 4–14 s. Aktuální čísla dá `npm run bench`.
