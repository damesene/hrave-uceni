# Plan: Matematika "Příklady"

Status: plan, not implemented. Every decision below is final (owner).

A new math game for grade 2: only the problem is shown (`47 + 28 = ?`, no dots or pictures, unlike Math "Učení"), the child types the result on the keypad.

## Decisions (final)

| # | Decision |
|---|---|
| P1 | Name "Příklady", icon 🧮, slug `problems`. Section menu (settings and start button) at `/2/math/problems`, game at `/2/math/problems/play`, like Cauldron and Train (a section without variants). Header subtitle "🧮 Příklady". `problems` clashes with no route or id in `src/`. |
| P2 | Grade 2 only. Grade 1 URLs (`/1/math/problems`, `/1/math/problems/play`) redirect to `/1` (D6). A plain card (not wide), last in the grade 2 math menu: Pyramidy, Kotlík, Příklady. Card: `iconColor: '#f59e0b'`, description "Sčítej a odčítej z hlavy". |
| P3 | Only the problem: big numbers, no dots, no pictures, no speech (nothing is read aloud). Minus is `−` (U+2212), as in Math Learn. |
| P4 | A wrong answer never shows or says the result, like the clock (C11): "✗ Zkus to znovu", the `wrong` effect, a short red flash; the child's number stays in the answer box, red, until the child changes it; the round goes on until right. Only first tries score. Math Learn is not changed (it still reveals the result). |
| P5 | Settings: smallest number `problems-min` 0 to 100 (default 10), largest number `problems-max` 0 to 100 (default 100), largest result `problems-result-max` 10 to 100 (default 100), operations `problems-ops` enum `add` / `sub` / `both` (default `both`), count `problems-count` 3 to 20 (default 10). |
| P6 | With `both`, each round draws its operation with the injected random source, an even chance each (`random() < 0.5` is addition). When one operation has no unused problem left, the other one is taken, which shifts the share (P14, `problemRounds`). |
| P7 | Both operands are within [min, max]. Subtraction is never negative; `a − a = 0` is allowed. |
| P8 | The largest result applies to every problem: an addition's sum and a subtraction's difference. For subtraction it binds only when `max − min > resultMax`. |
| P9 | No identical problem twice in a game while unused ones remain; identical means same operation and same operands (`47 + 28` and `28 + 47` are different problems). Never the same problem twice in a row (unless only one problem exists). |
| P10 | Fewer distinct problems than the count (only very narrow ranges, e.g. min = max): the game keeps the count; once every problem was used, a new pass starts (repeats allowed), never the same twice in a row; with exactly one possible problem it repeats. |
| P11 | Settings stay consistent (`normalizeProblems`, rules in "Settings"): min ≤ max as in Train; with addition on (`add` or `both`), `2 · min ≤ resultMax`. The value just changed wins: raising min or switching addition on lifts the result max, and when that is at its limit min is capped (50 with the default limits); lowering the result max lowers min; reading stored values only lowers min. The menu's min stepper takes the cap as its max (`problemsMinCap`), so a typed value is never silently replaced. |
| P12 | Header timer like the clock: starts with the game, stops on the done screen, restarts with "play again", hides on leaving. Done screen: GameDone, label "správně napoprvé", exit "📋 Výběr", amber restart button, medal from `scoreMedal`, fanfare from GameDone. |
| P13 | After a wrong answer ✓ and Enter stay off until the child changes the answer. This differs from the clock on purpose (the clock lets the same wrong answer be confirmed again). The next digit replaces the red number (like the clock's `fresh`), ⌫ deletes its last digit. A digit typed after a lone `0` replaces it. At most as many digits as the largest possible answer has (`answerDigits(answerMax(range))`). |
| P14 | Distribution: each round picks the result first, uniform over the results its candidates can give, then a uniform pair with that result (algorithm in `problemRounds` step 5). Every possible result is equally likely. Rejected alternative: uniform over pairs (with the defaults about 45 % of sums would be 80 or more, about 21 % of differences 9 or less, about 2 % `a − a`). |

## Behaviour

### Menu (`/2/math/problems`)

Like the Train menu (`src/routes/[grade=grade]/math/train/+page.svelte`): an intro box (🧮, "Spočítej příklad z hlavy a napiš výsledek. Když se spleteš, zkus to znovu!"), `SettingsPanel` with the five settings (see "Settings"), and a start link `data-testid="menu-play"` "🧮 Začít počítat!" to `routes.math.problems(grade)`. Colours: amber gradient (`#fbbf24` to `#d97706`) for the intro and button.

### Round flow (`ProblemsGame.svelte`)

Init as in ClockGame, so nothing reads a prop's first value into plain state (`state_referenced_locally`):

```ts
const newRounds = () => problemRounds(range, count, Math.random);
let rounds = $state.raw(newRounds());
const digits = $derived(answerDigits(answerMax(range)));
```

Other state: `round`, `score`, `phase: 'playing' | 'correct' | 'done'`, `input: string`, `wrong: boolean` (the red mark), `tryAgain: boolean`, `fresh: boolean` (next digit replaces), `wrongFlash: boolean`, `firstTry` (plain `let`). `timer.start()` in `onMount`; `onDestroy(() => timer.hide())`. No `cancelSpeech` (the game never speaks). `destroyed = destroySignal()` and `feedback = sequence(destroyed)` during init; no bare `setTimeout`.

1. Screen top to bottom: `GameProgress` (colours `['#f59e0b', '#fbbf24']`), the problem (`ProblemLine.svelte`), one status line of fixed height, the keypad (`NumPad`) in a `.controls` wrapper.
2. Status line (same element always, `role="status"`, `aria-live="polite"`, `data-testid="problems-status"`): `playing` without mark: "Napiš výsledek"; after a wrong answer until a change: "✗ Zkus to znovu"; `correct`: "✓ Správně!". The status element's whole text is exactly that string. Styles copied from ClockGame's `.status`, `.instruction`, `.verdict`.
3. Typing (`pressDigit(d)`, `pressBack()`), only in `playing`:
   ```ts
   const next = fresh ? String(d) : typeAnswer(input, d, digits); // ⌫: input.slice(0, -1)
   fresh = false;                  // every press ends `fresh`, also one that changes nothing
   if (next === input) return;     // mark and message stay
   input = next; wrong = false; tryAgain = false;
   ```
   So wrong `5`, then 5 gives `5` (still red), then 6 gives `56`.
4. `canConfirm = input !== '' && !wrong` (P13). Confirm (✓ or Enter) only when `phase === 'playing' && canConfirm`:
   - Right (`Number(input) === problem.answer`): `void playEffect('correct', destroyed)`; `if (firstTry) score++`; `wrongFlash = false`; `phase = 'correct'` (answer box green, game background green flash class); `after(1100, nextRound, feedback.start())`.
   - Wrong: `void playEffect('wrong', destroyed)`; `firstTry = false`; `wrong = true`; `tryAgain = true`; `fresh = true`; `wrongFlash = true`; `after(700, () => (wrongFlash = false), feedback.start())`. The answer box shows the child's number in red (no strike-through, no arrow, no result anywhere). `data-answer` is for tests only and not visible.
   - Effects are not awaited (CLAUDE.md "Math effects are not awaited").
5. `nextRound`: `round++`; if `round >= count`: `phase = 'done'`, `timer.stop()`; else reset `input`, `wrong`, `tryAgain`, `fresh`, `wrongFlash`, `firstTry = true`, `phase = 'playing'`.
6. Done: `<GameDone {score} {count} label="správně napoprvé" exitLabel="📋 Výběr" restartColors={['#fbbf24', '#d97706']} onrestart={restart} {onexit} />` (fanfare from GameDone). `restart`: `feedback.stop()`, `rounds = newRounds()`, `round = 0`, `score = 0`, reset as in step 5, `timer.start()`.
7. The keypad stays in place while "Správně" shows: `.controls` gets `class:idle` and `inert={phase !== 'playing'}` (as ClockGame), so nothing jumps between rounds.

### Keyboard

`<svelte:window onkeydown={handleKey} />`, root bound to `gameEl`; `if (phase !== 'playing' || !gameKey(e, gameEl)) return;`

- `0` to `9` (`e.key >= '0' && e.key <= '9'`): `pressDigit`. `Backspace`: `pressBack`. Then `e.preventDefault()`.
- `Enter`: only when `e.target === document.body` (a focused keypad button keeps its Enter, which clicks it) and `canConfirm`; then confirm and `preventDefault()`.
- Any other key: return without `preventDefault()`.

### `ProblemLine.svelte`

Props: `problem: Problem; input: string; status: 'empty' | 'typed' | 'wrong' | 'correct'`. ProblemsGame passes `status = phase === 'correct' ? 'correct' : wrong ? 'wrong' : input ? 'typed' : 'empty'`.

```svelte
<div class="problem" data-testid="problems-problem" data-op={problem.op} data-a={problem.a}
     data-b={problem.b} data-answer={problem.answer}>
  <span class="sr-only">{problem.a} {problem.op === 'add' ? 'plus' : 'minus'} {problem.b} se rovná {input || 'otazník'}</span>
  <div class="line" aria-hidden="true" data-testid="problems-line">
    <span class="num" data-testid="problems-a">{problem.a}</span>
    <span class="sign">{OP_SIGN[problem.op]}</span>
    <span class="num" data-testid="problems-b">{problem.b}</span>
    <span class="sign">=</span>
    <span class="answer" data-testid="problems-answer" data-state={status}>{input || '?'}</span>
  </div>
</div>
```

The parts are separated by whitespace in the markup, so `problems-line` reads `47 + 28 = 75` (Playwright `toHaveText` normalizes whitespace). `.sr-only` is copied from `ClockHand.svelte` (scoped there). No `aria-label` on a generic element.

### Layout

- `SubjectShell`'s `.inner` has 20px padding on each side.
- Problem card: `--card`, `--shadow`, radius 20px, padding 20px 24px; the line is one row, never wraps (`display: flex; flex-wrap: nowrap; white-space: nowrap; gap: 10px`), centred. Numbers Baloo 2 700, `font-size: clamp(2.2rem, 10vw, 3.6rem)`, `font-variant-numeric: tabular-nums`; signs 0.8 of that, in `--text-light`.
- Answer box: the number font and size, `font-variant-numeric: tabular-nums`, a fixed `width: calc(3ch + 24px)` (not min-width), `height: 1.4em`, 3px border, radius 14px, `flex: none`. It never changes size, so the operands never move while typing. States: `empty` (`?` in `--text-light`), `typed` (blue border, `--hover-bg`), `wrong` (border `--primary`, background `--wrong-bg`, number in `--primary`), `correct` (border `--green`, `--correct-bg`).
- Narrow screens, `@media (max-width: 400px)`: card padding `14px 12px`, numbers `font-size: clamp(1.8rem, 8.5vw, 3.6rem)`, line gap `6px`. Budget at 360px: 360 − 2 · 20 − 2 · 12 = 296px for the widest line, "100 − 100 = [box]", which needs about 242px (operands of 3 digits at about 0.55 em of 30.6px, two signs, four 6px gaps, the 3ch box). With a mouse, `SubjectShell` adds `scrollbar-gutter: stable both-edges` (about 2 · 15px), leaving about 266px, still enough. NumPad already shrinks at ≤ 400px. Progress, card, status and keypad fit 740px − 56px header without scrolling.
- No entry animations on the card or line (they re-render every round); colour changes use CSS `transition` only (border, background, 0.2s). No Svelte transitions (if one is added later, wrap it in `motion()`; `motion.reduced.test.ts` checks). Reduced motion is covered by `global.css`.

## Data and pure functions

New file `src/lib/games/math/problems.ts` (pure, no Svelte, no storage):

```ts
import type { Random } from '#lib/utils.js';
import type { ProblemOps } from '#lib/curriculum/settings.js';

export type ProblemOp = 'add' | 'sub';
export interface ProblemRange { min: number; max: number; resultMax: number; ops: ProblemOps }
export interface Problem { op: ProblemOp; a: number; b: number; answer: number }

export const OP_SIGN: Record<ProblemOp, string> = { add: '+', sub: '−' };
export const problemKey = (p: Problem): string => `${p.op}:${p.a}:${p.b}`;

/** Every problem of one operation in the range, ordered by a then b. */
export function problemsOf(op: ProblemOp, range: ProblemRange): Problem[];
/** Whether the enabled operations have at least one problem. */
export function hasProblem(range: ProblemRange): boolean;
/** The largest answer any problem of the range can have (sizes the keypad input). */
export function answerMax(range: ProblemRange): number;
/** The input after typing `digit`: a lone "0" is replaced, a full input stays. */
export function typeAnswer(input: string, digit: number, maxDigits: number): string;
/** The game's problems, `count` of them (P6, P9, P10). Throws when !hasProblem(range). */
export function problemRounds(range: ProblemRange, count: number, random?: Random): Problem[];
```

Rules:

- `problemsOf('add', r)`: all `a, b` in `[r.min, r.max]` with `a + b <= r.resultMax`; `answer = a + b`. Empty when `2 · min > resultMax` or `min > max`.
- `problemsOf('sub', r)`: all `a, b` in `[r.min, r.max]` with `a >= b` and `a − b <= r.resultMax` (P7, P8); `answer = a − b`. Non-empty whenever `min <= max` (contains `min − min`).
- `hasProblem(r)`: `min <= max` and (`ops === 'sub'` or `2 · min <= resultMax`). For `both` it requires addition to be possible (otherwise `both` would silently mean subtraction only); `normalizeProblems` guarantees it.
- `answerMax(r)`: `add`: `min(resultMax, 2 · max)`; `sub`: `min(resultMax, max − min)`; `both`: the larger. Keypad digits: `answerDigits(answerMax(r))` from `arithmetic.ts` (0 gives 1 digit).
- `typeAnswer('0', 7, 3) === '7'`, `typeAnswer('12', 3, 3) === '123'`, `typeAnswer('123', 4, 3) === '123'`, `typeAnswer('', 0, 2) === '0'`.
- `problemRounds` (pools built once with `problemsOf`; at most about 5,200 problems per operation, cheap). Per round:
  1. Operation: `add` or `sub`; for `both`, `random() < 0.5 ? 'add' : 'sub'` (exactly one `random()` call, first).
  2. Candidates: problems of that operation not used in the current pass and not equal to the previous round's problem. If none, the other enabled operation, same filter.
  3. If still none: a new pass starts (the used set is cleared), candidates recomputed as in 2 (the previous problem still excluded).
  4. If still none (exactly one problem exists in all enabled operations): repeat it.
  5. Pick (P14), two `random()` calls: `answers` = the distinct `answer` values of the candidates, ascending; `r = answers[Math.floor(random() * answers.length)]`; `withAnswer` = the candidates with answer `r`, in `problemsOf` order; `pick = withAnswer[Math.floor(random() * withAnswer.length)]`. Mark it used.
  - Calls per round: for `both` the operation draw (step 1), then the answer draw and the pair draw. A forced repeat (step 4) makes no pick draws; for `both` the operation draw still happens.
  - No-repeat and never-twice-in-a-row filter the candidates before the draw, so they work as for any pick.
  - With `both` the 50/50 share holds only while both operations have unused problems; when the smaller pool is used up (narrow ranges), the rest of the pass is the other operation.
  - Always `count` rounds; a range with `!hasProblem` throws `Error('No problem in range')` (a caller bug: settings are normalized).

`answerDigits` and `Random` are reused; `arithmetic.ts` is not changed.

## Settings

In `src/lib/curriculum/settings.ts`, `mathSettings` gains (keys `hrave-uceni:grade-<grade>:math:<id>`; no grade overrides, the registry defaults are the owner's):

| id | kind | limits / options | default | Czech label | `SettingRow` description |
|---|---|---|---|---|---|
| `problems-min` | number | 0 to 100 | 10 | "Nejmenší číslo:" | with addition on (`add`, `both`): "Se sčítáním nejvýš {problemsMinCap}."; none with `sub` |
| `problems-max` | number | 0 to 100 | 100 | "Největší číslo:" | none |
| `problems-result-max` | number | 10 to 100 | 100 | "Největší výsledek:" | "Platí pro sčítání i odčítání." (P8) |
| `problems-ops` | enum | `'add'`, `'sub'`, `'both'` | `'both'` | "Počítat:" | none |
| `problems-count` | number | 3 to 20 | 10 | "Počet příkladů:" | none |

`problems-ops` uses `MultiToggle` (`testid="setting-math-problems-ops"`): `add` "Sčítání", `sub` "Odčítání", `both` "Obojí". Number settings use `Stepper` with `testid="setting-math-problems-<min|max|result-max|count>"`.

Exports from `settings.ts`:

```ts
export type ProblemOps = SettingValue<MathSettings['problems-ops']>;
/** The highest smallest number the menu offers: with addition, half the largest result's limit. */
export function problemsMinCap(
  defs: Pick<WidenedDefs<MathSettings>, 'problems-min' | 'problems-result-max'>,
  ops: ProblemOps,
): number {
  const own = defs['problems-min'].max;
  return ops === 'sub' ? own : Math.min(own, Math.floor(defs['problems-result-max'].max / 2));
}
```

The menu's min stepper: `max={problemsMinCap({ 'problems-min': settings.def('problems-min'), 'problems-result-max': settings.def('problems-result-max') }, settings.get('problems-ops'))}` (50 with `add`/`both`, 100 with `sub`). Reason: `Stepper` writes the clamped number back into its input on blur; if normalize then changed the typed value, the input would show a number that is not stored. With this limit `normalizeProblems` never changes a min the stepper allows. The other three keep their registry limits.

Group: `SUBJECT_SETTINGS.math.groups` gets `{ keys: ['problems-min', 'problems-max', 'problems-result-max', 'problems-ops'], normalize: normalizeProblems }`. `normalizeProblems(values, changed, defs)` reads only these four keys and changes only min, max and result max (never `ops`):

```
let { min, max, res, ops }; const addOn = ops !== 'sub';
A. if addOn and 2·min > res:
     if changed is 'problems-min' or 'problems-ops':
       res = min(2·min, defs['problems-result-max'].max)
       if 2·min > res: min = floor(res / 2)        // = problemsMinCap when res is at its limit
     else (changed is 'problems-result-max', 'problems-max' or undefined): min = floor(res / 2)
B. if min > max:
     if changed is 'problems-min': max = min(min, defs['problems-max'].max); min = min(min, max)
     else: min = max  (never below defs['problems-min'].min, which is 0)
return the same object when nothing moved, else a copy with the new values.
```

Step A runs first so a capped min is final before step B lifts max. Step B's "else" only lowers min, so the addition rule still holds. The value just changed is never altered, except min by the addition cap.

Examples (min, max, resultMax, ops):

| Before | Changed | After |
|---|---|---|
| 10, 100, 100, both (defaults) | none | unchanged |
| 10 → 60, 100, 100, both | min | 50, 100, 100, both |
| 10 → 40, 100, 60, add | min | 40, 100, 80, add |
| 20, 100, 40 → 30, add | result-max | 15, 100, 30, add |
| 20, 100, 40 → 30, sub | result-max | unchanged |
| 70, 90, 100, sub → add | ops | 50, 90, 100, add |
| 30, 100, 40, sub → both | ops | 30, 100, 60, both |
| 30 → 80, 60, 100, sub | min | 80, 80, 100, sub |
| 30, 60 → 20, 100, sub | max | 20, 20, 100, sub |
| 10 → 45, 30, 60, add | min | 45, 45, 90, add |
| stored 30, 100, 40, add | none (reading) | 20, 100, 40, add |
| stored 70, 50, 100, sub | none (reading) | 50, 50, 100, sub |

No storage migration: new keys, read with their defaults; `migrations.ts` and its frozen steps stay unchanged. Grade 1 also gets the keys (settings are per subject), unused.

## Files to add or change

Add:

- `src/lib/games/math/problems.ts`, `src/lib/games/math/problems.test.ts`.
- `src/lib/components/ProblemsGame.svelte`: the flow. Props: `interface Props { range: ProblemRange; count: number; onexit: () => void }`. Root `data-testid="problems-game"`, `data-phase={phase}`, classes `flash-correct` / `flash-wrong` as in ClockGame.
- `src/lib/components/ProblemLine.svelte`: as above.
- `src/routes/[grade=grade]/math/problems/+layout.ts`: `export const load: LayoutLoad = mathSection('problems', '🧮 Příklady');`
- `src/routes/[grade=grade]/math/problems/+page.svelte`: the menu.
- `src/routes/[grade=grade]/math/problems/play/+page.ts`: `requireGame(params.grade, 'math', 'problems')`; returns `{ back: routes.math.section(params.grade, 'problems') }` (comment as in Train: the guard runs here too).
- `src/routes/[grade=grade]/math/problems/play/+page.svelte`: reads `subjectSettings(data.grade, 'math')` and renders `<ProblemsGame range={{ min: settings.get('problems-min'), max: settings.get('problems-max'), resultMax: settings.get('problems-result-max'), ops: settings.get('problems-ops') }} count={settings.get('problems-count')} onexit={() => goto(routes.math.section(data.grade, 'problems'))} />`. No `{#key}` (no params, like Cauldron and Train).
- `e2e/math/problems.spec.ts`.

Change:

- `src/lib/curriculum/games.ts`: `MATH_SECTIONS = ['learn', 'pyramids', 'cauldron', 'train', 'problems']`; `MATH_GAME_DEFS` gets, last, `{ subject: 'math', slug: 'problems', name: 'Příklady', icon: '🧮', description: 'Sčítej a odčítej z hlavy', iconColor: '#f59e0b' }`.
- `src/lib/curriculum/grades.ts`: grade 2 math `games: [{ id: 'pyramids' }, { id: 'cauldron' }, { id: 'problems' }]`; the D13 comment becomes "D13: numbers to 100. Train and Math Learn count single objects (to 20), so not here. Příklady: docs/plans/math-problems.md."
- `src/lib/curriculum/settings.ts`: the five settings, `ProblemOps`, `problemsMinCap`, `normalizeProblems`, the group.
- `src/lib/routes.ts`: `routes.math.problems: (grade) => resolve('/[grade=grade]/math/problems/play', { grade })`.
- `src/params.ts`: nothing (no variant, so no matcher); `params.test.ts` unchanged.
- `src/lib/components/GameDone.svelte` and `NumPad.svelte`: doc comments list Příklady among their users.
- `src/routes/[grade=grade]/math/+page.svelte`: nothing (renders from the registry and the grade).

## Tests

Unit (`pnpm test:unit`):

- `src/lib/games/math/problems.test.ts` (`seededRandom` from `tests/helpers/random.js`):
  - `problemsOf keeps both numbers in range and every result within the limits` (a grid of ranges, both operations; `answer` right).
  - `problemsOf lists every pair once` (`{ min: 0, max: 3, resultMax: 3, ops: 'add' }` has 10 problems; sub with `{ min: 2, max: 4, resultMax: 100 }` has 6, including `2 − 2`).
  - `subtraction is never negative and respects the largest result` (`{ min: 0, max: 100, resultMax: 10, ops: 'sub' }`: every answer 0 to 10).
  - `hasProblem tells whether problemsOf finds any` (grid over min, max, resultMax, ops; oracle `ops === 'sub' ? problemsOf('sub', r).length > 0 : problemsOf('add', r).length > 0`).
  - `answerMax is the largest answer of problemsOf` (grid of ranges with `hasProblem`).
  - `typeAnswer replaces a lone zero and stops at the digit limit`.
  - `problemRounds gives count problems, none twice while unused ones remain` (seeds 1 to 200, default range, count 20).
  - `never the same problem twice in a row` (seeds 1 to 200 on the default range and on `{ min: 10, max: 11, resultMax: 100, ops: 'add' }`, 4 problems, count 20, so passes repeat).
  - `with one possible problem, repeats it` (`{ min: 7, max: 7, resultMax: 100, ops: 'sub' }`, count 3: three `7 − 7`).
  - `both draws the operation per round from the random source` (`{ min: 10, max: 100, resultMax: 100, ops: 'both' }`, count 4, stub returning `[0.2, 0, 0, 0.8, 0, 0, 0.2, 0, 0, 0.8, 0, 0]` in turn: operation draw, answer draw, pair draw; gives add, sub, add, sub).
  - `picks the smallest answer, then the first pair, with zero draws` (same range, `add`, stub always 0: the first round is `10 + 10`; with `sub` it is `10 − 10`).
  - `draws every possible result about equally` (default range, `add` and `sub`, 20,000 rounds over seeds, counted per answer: each answer's share within 0.5 to 1.5 times 1 / number of answers).
  - `a forced repeat makes no pick draws` (`{ min: 7, max: 7, resultMax: 100, ops: 'sub' }`, count 3, a counting stub: 2 calls for round 1, 0 for rounds 2 and 3).
  - `both falls back to the other operation when one is used up` (`{ min: 50, max: 50, resultMax: 100, ops: 'both' }`: only `50 + 50` and `50 − 50`, count 4, alternating whatever the draws).
  - `only the chosen operation` (`add` and `sub` over seeds).
  - `the same seed gives the same rounds`.
  - `throws when the range has no problem` (`{ min: 60, max: 100, resultMax: 100, ops: 'add' }`).
- `src/lib/state/settings.svelte.test.ts`, new `describe('normalizeProblems')`:
  - `leaves consistent values alone` (returns the same object).
  - one `it` per row of the examples table.
  - `keeps the values valid for any change` (grid: min and max 0 to 100 step 5 plus 49, 50, 51; resultMax 10 to 100 step 5; every ops; changed each group key and `undefined`): each value within its def's limits, `min <= max`, `hasProblem` true, the changed value kept except min capped at `problemsMinCap(defs, ops)`, and normalizing the result again with `undefined` returns it unchanged.
  - `uses the limits it is given (grade overrides)` (result max limit 60: min 40 with addition becomes 30).
  - `problemsMinCap is half the result max limit with addition, the own limit without` (50 for `add` and `both`, 100 for `sub`; 30 with a result max limit of 60).
  - SubjectSettings: `switching to addition moves the stored minimum` (stored min 70, sub; `set('problems-ops', 'add')`: stored `problems-min` is `50`, `problems-result-max` stays `100`).
- `src/lib/curriculum/grades.test.ts`, `give grade 1 everything, grade 2 ...` is renamed `give grade 1 English and four math games, grade 2 English and math to 100 (D13)`: grade 1 math becomes the explicit `['learn', 'pyramids', 'cauldron', 'train']` (it no longer equals all of `MATH_GAME_DEFS`, step 3); grade 2 math `['pyramids', 'cauldron', 'problems']` (step 4). `NEEDS.math` unchanged (no content).
- `src/lib/curriculum/games.test.ts`: add `expect(MATH_GAME_DEFS.find((g) => g.slug === 'problems')?.variants).toBeUndefined()`.
- `src/lib/routes.test.ts`: `routes.math.problems('2')` is `/2/math/problems/play`, `routes.math.section('2', 'problems')` is `/2/math/problems`.
- `src/lib/grade-guard.layouts.test.ts` (GRADES is mocked there: grade 1 has math with Pyramids only): import the section load `../routes/[grade=grade]/math/problems/+layout.js`; `a math section the grade does not enable sends it home`: grade 1 redirects to `/1`. (`grade-guard.test.ts` uses the real grade 1, which has no Příklady either way; nothing to add there.)

e2e, `e2e/math/problems.spec.ts`. File storage: `const STORAGE = { ...MINIMAL_SETTINGS, 'hrave-uceni:grade': '2', ...gradeStorage('2', { 'math:problems-count': '3' }) }`, `test.use({ storage: STORAGE })`. Answers from `data-answer`, never from a seed; assert the "Správně" state, then `skipPause(page)`.

1. `Příklady: every answer right, the fanfare at the end` **@touch**: three rounds with `typeNumber`, `game-round` `1 / 3` to `3 / 3`, `problems-status` "✓ Správně!", header timer visible; `done-score` `3 / 3`; `effectLog` `['correct', 'correct', 'correct', 'finish']`.
2. `a wrong answer is marked, never told; only first tries score`: type a wrong number `w` (`answer === 0 ? 1 : answer − 1`) and ✓; `problems-answer` has `data-state="wrong"` and text exactly `w`; `problems-status` text exactly "✗ Zkus to znovu"; `problems-line` text exactly `${a} ${sign} ${b} = ${w}`; `game-round` still `1 / 3`; `numpad-confirm` disabled (P13); then ⌫ `String(w).length` times: `problems-answer` shows `?` with `data-state="empty"`; then the right answer with `typeNumber`: "✓ Správně!"; rounds 2 and 3 right; `done-score` `2 / 3`; `effectLog` `['wrong', 'correct', 'correct', 'correct', 'finish']`.
3. `a digit that changes nothing keeps the mark; the next one appends`: answer wrong with the single digit `w = answer === 5 ? 4 : 5`; press `w` again: still `w`, `data-state="wrong"`, "✗ Zkus to znovu", ✓ disabled; press `6`: `${w}6`, `data-state="typed"`, "Napiš výsledek", ✓ enabled.
4. `keyboard: digits, Backspace and Enter; Enter on a focused keypad button presses it`: round 1 by `page.keyboard`: `9`, `Backspace`, the answer's digits, `Enter`: "✓ Správně!"; `skipPause`. Round 2: keyboard `1`, then `numpad-5.focus()` and `Enter`: `problems-answer` text `15`, `game-round` still `2 / 3`, `effectLog` still `['correct']`.
5. `the menu settings are kept and used by the game`: in the menu set ops `sub` first, then min 20, max 40, result max 10; reload, check the values; play three rounds: each `data-op` is `sub`, `data-a` and `data-b` in 20 to 40, `data-answer` ≤ 10.
6. `adding with a large minimum: the result max follows, then the minimum`: `setting-math-problems-min-value` has `max="50"` with `add` and with `both`, `max="100"` with `sub`. Then: ops `add`; result max 60; min 40: result max 80; min 50: result max 100; type min 70: min shows 50 (stepper limit), result max 100; result max 40: min 20.
7. `minimum above maximum lifts the maximum, and the other way round`: ops `sub`; max 30, then min 50: max shows 50; then max 20: min shows 20; reload: 20 and 20.
8. `steppers and the operation survive a reload`: `steppersSurviveReload(page, '/2/math/problems', ['setting-math-problems-min', 'setting-math-problems-max', 'setting-math-problems-result-max', 'setting-math-problems-count'])`, then the ops toggle as the cauldron ingredient test (`setting-math-problems-ops-sub`).
9. `test.describe('a 360px phone', { tag: '@touch' })`: `test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, storage: { ...STORAGE, ...gradeStorage('2', { 'math:problems-min': '0', 'math:problems-ops': 'sub' }) } })` and an init script that makes `Math.random` return 0, 0.999, 0, 0.999, ... in turn (`sub` has no operation draw: the answer draw takes the smallest answer, 0, the pair draw the last pair with it), so the first problem is `100 − 100 = ?` (answer max 100: three digits accepted). The test first asserts `data-a` and `data-b` are 100, so a changed draw order fails loudly. Checks: `document.documentElement.scrollWidth <= 360`; `problems-line` and `numpad-confirm` inside 360 − 20 px and inside the viewport height without scrolling; the bounding boxes of `problems-answer` (x and width) and `problems-a` (x) are identical when empty, after `1` and after `100`; ✓ (wrong): the keypad's box does not move; `0` (replaces `100`), ✓: "✓ Správně!", keypad still in place.

Changes in existing e2e files, `e2e/math/routes.spec.ts`:

- Comment at line 93 becomes "Plan 3.3 (D13): grade 2 math is Pyramids and Cauldron to 100; Příklady (docs/plans/math-problems.md) is grade 2 only."
- Rows in `GRADE_2_MATH`: `{ path: '/2/math/problems', key: 'menu-play', title: 'Matematika', subtitle: '🧮 Příklady', back: '/2/math', timer: false }` and `{ path: '/2/math/problems/play', key: 'problems-game', title: 'Matematika', subtitle: '🧮 Příklady', back: '/2/math/problems', timer: true }`.
- `grade 2 math menu has only Pyramids and Cauldron` becomes `grade 2 math menu has Pyramids, Cauldron and Příklady, in that order`: the test ids of `.menu-grid a` equal `['menu-pyramids', 'menu-cauldron', 'menu-problems']`.
- A grade 1 loop like `e2e/world/routes.spec.ts` lines 42 to 52: `for (const path of ['/1/math/problems', '/1/math/problems/play'])`, test `${path} is not in grade 1 and goes to its home`, `toHaveURL('/1')`.
- A new test `grade 2 math home leads to every section`, like `math home leads to every section` (line 171): `menu-pyramids` → `/2/math/pyramids`, `menu-cauldron` → `/2/math/cauldron`, `menu-problems` → `/2/math/problems`, each from `page.goto('/2/math')`.

Mutation checks (break each, run the named test, see it fail, revert):

- Score every correct answer, not only first tries → e2e 2.
- Show the result after a wrong answer (e.g. `→ {answer}` in the box) → e2e 2.
- Keep ✓ on after a wrong answer → e2e 2 and 3.
- Leave `fresh` set when a press changes nothing → e2e 3.
- Drop the previous-problem exclusion in `problemRounds` → unit "never the same problem twice in a row".
- Pick a uniform pair instead of the result first → unit "draws every possible result about equally" and "both draws the operation per round from the random source" (with one pick draw the stub's values shift and round 2 becomes addition).
- Make a pick draw on a forced repeat → unit "a forced repeat makes no pick draws".
- Drop `a + b <= resultMax` → unit "keeps both numbers in range ...".
- Drop step A of `normalizeProblems` → unit grid test.
- Stepper max without `problemsMinCap` → e2e 6.
- Remove `e.target !== document.body` from the Enter branch → e2e 4.
- Remove `problems` from grade 2 in `grades.ts` → e2e route rows and `grades.test.ts`.
- Drop the answer box's `width` (it sizes to its content) → e2e 9.
- `min-width` and `tabular-nums` are not covered by a test; review them by hand.

## Docs to update

CLAUDE.md:

- Project overview: "five math games (Learn, Pyramids, Cauldron, Train, Příklady)".
- Routing, route patterns, Math: add `math/problems/play`.
- Grades: "grade 2 has ... Math with Pyramids and Cauldron to 100 (D13) and Příklady".
- Sound effects, "Where they play", Math: add "Příklady answers (`correct` or `wrong`; a wrong answer is never told, as in the clock)".
- Stored state, Game settings: `normalizeProblems` next to `normalizeTrain` (min ≤ max, with addition `2 · min ≤ result max`; `problemsMinCap` limits the menu's min).
- Game modes, Math list, a new bullet: **Příklady** (`math/problems/play`, grade 2): the problem only (`47 + 28 = ?`), the child types the result; settings smallest and largest number, largest result, operations (sčítání, odčítání, obojí), count. A wrong answer stays red with "Zkus to znovu" until changed (✓ off until then), the round goes on until right, only first tries score.
- State in components, Init: "Cauldron, Train and Příklady" have no `{#key}`; Round generators: add `problems` to the `src/lib/games/math/` list.

Elsewhere:

- `README.md` line 8: "Learn (addition, subtraction), Pyramids, Cauldron, Train, Příklady (grade 2)."
- `README.md` line 11: "Grade 1 has every game except Příklady; grade 2 has English with its own words (Shine Now 2), Math with Pyramids and Cauldron up to 100 and Příklady, and Prvouka with the clock."
- `README.md` line 119, the `src/` tree: `math/  # menu, learn, pyramids, cauldron, train, problems`.
- `README.md` route table: a row "| `/2/math/problems`, `/2/math/problems/play` | Math: Příklady (grade 2) |" after the math row.
- `docs/plans/grades.md`, D13 row: append "Later: Příklady added to grade 2 (docs/plans/math-problems.md)."
- This plan's Status: "implemented" when done.

## Implementation order

Each step ends with `pnpm verify` green and its own commit.

1. `problems.ts` and `problems.test.ts` (logic only; `ProblemOps` is a local type until step 2, then imported).
2. Settings: the five definitions, `ProblemOps`, `problemsMinCap`, `normalizeProblems`, the group, their tests.
3. Registry and routes, not enabled in any grade: `MATH_SECTIONS` and the def, `routes.math.problems`, the section `+layout.ts`, a minimal menu `+page.svelte` (start link only), `play/+page.ts` and a minimal `play/+page.svelte` (a placeholder; unreachable, `requireGame` redirects). Tests: `games.test.ts`, `routes.test.ts`, `grade-guard.layouts.test.ts`, and the grade 1 math list in `grades.test.ts` (required now: grade 1 no longer equals every def).
4. `ProblemLine.svelte`, `ProblemsGame.svelte`, the real menu and play page; enable `problems` in grade 2 (`grades.ts`) and update the grade 2 list in `grades.test.ts`.
5. e2e: `e2e/math/problems.spec.ts` and the `routes.spec.ts` changes; run the mutation checks.
6. CLAUDE.md, README.md, `docs/plans/grades.md`, doc comments; Status to implemented.

## Out of scope

- Changes to Math Learn (it keeps revealing the result), Pyramids, Cauldron, Train.
- Grade 1 (adding it later is a `grades.ts` entry).
- Multiplication, division, problems with three numbers, missing operands (`47 + ? = 75`).
- Weighting by difficulty (carrying, borrowing) beyond the even spread of results (P14).
- Speech of the problem or the result.
- Grade overrides for the new settings.
