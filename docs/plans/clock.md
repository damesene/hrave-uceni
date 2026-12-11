# Plan: Prvouka and "Kolik je hodin?"

Status: implemented on branch `feature/world-clock`. Decisions by the owner, final.

## Decisions

| # | Decision |
|---|---|
| C1 | New subject Prvouka, id `world` (`/2/world`), enabled in grade 2 only; its card sits on the grade page after Angličtina and Matematika. Grade 1 URLs redirect to the grade home (D6). |
| C2 | One game "Kolik je hodin?", slug `clock`, icon 🕒, two variants: `digital` and `analog` (`/2/world/clock/digital`, `/2/world/clock/analog`), chosen in a submenu like Pyramids. |
| C3 | Settings per grade through the settings model: `clock-direction` (`to-clock` default, `to-words`, `mixed`: each round drawn at random with an injected random source, not alternating), `clock-precision` (whole hours, half hours, quarter hours default, 5 minutes), `clock-count` (3 to 20, default 10). The model already had a choice kind (`enum`, string or number options), so no new kind was needed; grade overrides stay number-only. |
| C4 | Time in words, Czech grammar: "1 hodina", "2 hodiny", "5 hodin"; "1 minuta", "2 minuty", "15 minut"; a whole hour has no minutes ("3 hodiny"). Digital appends the part of the day (C6), analog does not. Hours in words 1 to 12. Rounds never ask minutes like 21 to 24 (every precision is a multiple of 5), whose noun form would be mixed. |
| C5 | Digital rounds ask every time 0:00 to 23:55 on the precision's grid (the part of the day tells 1:00 and 13:00 apart); analog rounds hours 1 to 12. Never the same time twice in a row. *(Owner, review: replaces "no noon or midnight, hours 1 to 11 and 13 to 23".)* |
| C6 | Five parts of the day for digital times, the word after the time and its icon at the end of the sentence ("7 hodin 15 minut ráno 🐓"): ráno 🐓 5:00 to 8:55, dopoledne 🎒 9:00 to 11:55, odpoledne 🛝 12:00 to 17:55, večer 🌙 18:00 to 21:55, v noci 😴 22:00 to 4:55 ("12 hodin v noci" is 0:00, "12 hodin 30 minut odpoledne" is 12:30). The icon is never spoken. 🛝 may show as a box on very old phones; accepted. *(Owner, review: replaces dopoledne 🐓 / odpoledne 🌇.)* |
| C7 | Tapping the words reads them in Czech with Web Speech (`speakText` in `tts.ts`, no audio files), numbers spelled as words in the feminine ("jedna hodina", "dvě hodiny"). The card is highlighted while it speaks and cannot be started again until it ends. |
| C8 | to-clock, digital: a `__:__` display labelled "hodiny" / "minuty" under its parts and the NumPad; hours then minutes, 24-hour; a leading zero is optional for hours, minutes take two digits. The selected part is framed and its next digit blinks. A first hour digit 3 to 9 moves on to the minutes; a lone 0, 1 or 2 waits and the game says "Zmáčkni ✓ nebo klepni na minuty"; ✓ on the hours moves on too; tapping a part selects it. An instruction line under the words: "Napiš čas:" (digital), "Nastav hodiny:" (analog). |
| C9 | to-clock, analog: an SVG dial (numbers 1 to 12, ticks). The hands are not dragged; each has a round handle of its colour outside the face on the line of its hand: hour (red, `#e11d48`) on the inner ring, minute (blue, `#2563eb`) on the outer ring, far enough apart that the knobs never touch (also while one is dragged). The hour hand is shorter (about 57 %) and wider (18 units) and drawn under the long thin minute hand, both outlined in white, so both show when they overlap; the minute hand ends before the numerals and the dotted guides to the handles start outside the rim, so every numeral stays readable. The hour snaps to the hour whose drawn hand (h·30 to h·30 + m·0.5 degrees) is nearest the finger, so pointing at a numeral gives that hour; the minute hand always moves by 5 minutes, whatever the precision (owner, review), and never changes the hour. One pointer drags at a time (the primary one, a mouse's main button). +/- buttons for each hand (beside the clock on wide screens, where the clock grows), arrow keys (↑↓ hours, ←→ minutes), ✓ Hotovo. Starts at 12:00. The settable dial keeps its size and handles all round. |
| C10 | to-words: the clock (digital text or the dial without handles) and "__ hodin __ minut": two fields filled with the NumPad, tapping a field selects it, the nouns follow the number typed. Digital also asks the part of the day with five big buttons (icon and word; 3 + 2 on phones; keys R, D, O, V, N). A whole hour accepts empty or 0 minutes. |
| C11 | Flow like the math games: GameProgress, `correct` / `wrong` effects; a wrong answer never shows or says the right one (owner, review): "Zkus to znovu", the child's answer stays (digits, the part of the day, the hands where they were) and its wrong parts turn red (a field, the part buttons, a hand's handle and its +/- label with ✗) until the child changes them; the child corrects and confirms again, the round goes on until right. The score counts first tries; GameDone with a medal and the fanfare; the header timer starts, stops at the end and hides on leaving. Messages share one line under the words, and the keypad keeps its place while "Správně" shows, so nothing jumps. Enter answers only with nothing in the game focused. |
| C12 | The shared math components are renamed to neutral names (GameProgress, GameDone, GameDoneButtons). |

## Where

- Logic: `src/lib/games/world/clock.ts` (pure, unit-tested: words, parts of the day, rounds, answers and their wrong parts, angles, snapping); `dial-drag.ts` (which pointer drags a handle).
- Components: `ClockGame` (flow), `ClockDial`, `ClockHand` (+/- of one hand), `ClockDigital`, `ClockWords`.
- Routes: `src/routes/[grade=grade]/world/`.
- Tests: `clock.test.ts`, settings and guard tests, `e2e/world.spec.ts` (desktop and Android), route table rows in `e2e/routes.spec.ts`.

## Found on the way

- The landing scene does not scroll: three full-size subject cards did not fit a phone. On phones the cards now put the icon beside the text.
- A long toggle ran off the settings panel on a 360px phone: a setting row now wraps its control under the label.
- `touch-action` on SVG shapes is not honoured everywhere, so the dial also cancels the scroll with a non-passive `touchstart` when any finger put down is on a handle.
