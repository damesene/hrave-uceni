<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { after } from '#lib/utils.js';
  import { gameKeys } from '#lib/keys.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { destroySignal, sequence } from '#lib/lifecycle.js';
  import { reader } from '#lib/speech/reader.svelte.js';
  import { cancelSpeech, speakText } from '#lib/speech/tts.js';
  import { timer } from '#lib/state/timer.svelte.js';
  import {
    analogMistakes,
    clockRounds,
    DAY_PART_INFO,
    DAY_PARTS,
    dayPart,
    digitalMistakes,
    isComplete,
    isField,
    SCHOOL_FORM_INFO,
    SCHOOL_FORMS,
    schoolMistakes,
    spokenTime,
    stepHour,
    stepMinutes,
    timeInWords,
    typeDigit,
    usesSchoolForm,
    wordsMistakes,
    type ClockDirection,
    type ClockKind,
    type ClockPart,
    type ClockPrecision,
    type ClockRound,
    type ClockWording,
    type DayPart,
    type Field,
    type SchoolForm,
  } from '#lib/games/world/clock.js';
  import type { Hand } from '#lib/games/world/dial-drag.js';
  import ClockDial from './ClockDial.svelte';
  import ClockDigital from './ClockDigital.svelte';
  import ClockHand from './ClockHand.svelte';
  import ClockWords from './ClockWords.svelte';
  import { scoreSummary } from '#lib/data/scoring.js';
  import GameDone from './GameDone.svelte';
  import Feedback from './Feedback.svelte';
  import GameProgress from './GameProgress.svelte';
  import { partStrip, type RoundPart } from './round-part.js';
  import { judged, type RoundResult } from '#lib/progress.js';
  import { clockItem } from '#lib/progress/items.js';
  import { PRACTICE_VARIANT } from '#lib/progress/practice.js';
  import type { KindRound } from '#lib/games/practice.js';
  import type { GameResult } from '#lib/results.js';
  import { gameRecorder } from '#lib/state/recorder.js';
  import NumPad from './NumPad.svelte';

  type Props = {
    /** Leave the game; the route page navigates to the game's menu. */
    onexit: () => void;
    /** The hour hand moves on with the minutes (a real clock), or points exactly at the hour. */
    follows: boolean;
    /** Times on a quarter in hours and minutes, or in school forms ("čtvrt na 8"). */
    wording: ClockWording;
  } & (
    | {
        kind: ClockKind;
        direction: ClockDirection;
        precision: ClockPrecision;
        count: number;
        rounds?: undefined;
        onfinish?: undefined;
        recordAs?: undefined;
        part?: undefined;
      }
    | {
        /**
         * A practice round (accounts plan, A13): these rounds in this order,
         * each with its own clock, recorded as practice; the end goes to
         * `onfinish` (the page shows it).
         */
        rounds: KindRound[];
        onfinish: (result: GameResult) => void;
        /** The variant the rounds are recorded with (default practice; the garden's `garden`). */
        recordAs?: string;
        /** A question of a mixed round: its host records, times and counts (`RoundPart`). */
        part?: RoundPart;
        kind?: undefined;
        direction?: undefined;
        precision?: undefined;
        count?: undefined;
      }
  );

  let {
    kind: setKind,
    direction,
    precision,
    count: setCount,
    rounds: fixed,
    follows,
    wording,
    onexit,
    onfinish,
    recordAs,
    part: roundPart,
  }: Props = $props();

  /**
   * A round is `playing` until answered right, then shows "Správně" for a moment.
   * A wrong answer never shows the right one: the child's answer stays, its wrong
   * parts turn red, and the child corrects it in the same round.
   */
  type Phase = 'playing' | 'correct' | 'done';

  const newRounds = (): (ClockRound & { kind?: ClockKind })[] =>
    fixed ??
    clockRounds(
      { count: setCount!, kind: setKind!, precision: precision!, direction: direction! },
      Math.random,
    );

  // Every game starts once from its props (the route remounts it with {#key}).
  let rounds = $state.raw(newRounds());
  const count = $derived(rounds.length);
  let round = $state(0);
  /** Each round's first answer, for the progress pills. */
  let results = $state.raw<RoundResult[]>([]);
  /** Right first tries: read from the pills, so the score and the pills cannot differ. */
  const score = $derived(results.filter((r) => r === 'right').length);
  let phase = $state<Phase>('playing');

  // The typed answer (digital clock to set, or the time in words).
  let hours = $state('');
  let minutes = $state('');
  let active = $state<Field>('hours');
  /** The next digit replaces the field: it was just selected (the whole value blinks). */
  let fresh = $state(false);
  let part = $state<DayPart | null>(null);
  /** The school form chosen (to-words on a quarter with school forms). */
  let form = $state<SchoolForm | null>(null);

  // The dial to set, from 12:00.
  let dialHours = $state(12);
  let dialMinutes = $state(0);

  /** The parts of the last answer that were wrong; a part leaves the list when the child changes it. */
  let mistakes = $state<ClockPart[]>([]);
  /** "Zkus to znovu" shows until the child changes something. */
  let tryAgain = $state(false);
  /** A wrong answer just now: the dial and the wrong parts turn red for a moment. */
  let wrongFlash = $state(false);

  const current = $derived(rounds[Math.min(round, rounds.length - 1)]);
  /** The clock: the game's, or in a practice round each round's own. */
  const kind = $derived<ClockKind>(current.kind ?? setKind ?? 'analog');
  const time = $derived(current.time);
  const task = $derived(current.task);
  const words = $derived(timeInWords(time, kind, wording));
  /** to-words on a quarter with school forms: a form and the hour said, no minutes. */
  const school = $derived(task === 'to-words' && usesSchoolForm(time, wording));
  /** The analog clock to set takes its hands, everything else the keypad. */
  const keypad = $derived(!(task === 'to-clock' && kind === 'analog'));
  /** The highest hour of the field: 23 on a digital clock, 12 in words. */
  const hourMax = $derived(task === 'to-clock' ? 23 : 12);
  const wrongFields = $derived(mistakes.filter(isField));

  const ready = $derived.by(() => {
    if (!keypad) return true;
    if (task === 'to-clock') return hours !== '' && minutes.length === 2;
    if (school && form === null) return false;
    return hours !== '' && (kind === 'analog' || part !== null);
  });
  /** ✓ on the hours moves on to the minutes; on the minutes (or the only field, the school hour) it answers. */
  const canConfirm = $derived(active === 'hours' && !school ? hours !== '' : ready);
  /** A lone 1 or 2 in the hours may still become 12 or 23: the game waits for ✓ or a tap. */
  const waitsForHour = $derived(
    keypad &&
      !school &&
      phase === 'playing' &&
      active === 'hours' &&
      hours !== '' &&
      !isComplete(hours, hourMax),
  );

  const destroyed = destroySignal();
  /** Answers and the result, for a logged-in child (no-op otherwise). */
  // svelte-ignore state_referenced_locally
  const record =
    roundPart?.record ??
    gameRecorder('world:clock', fixed ? (recordAs ?? PRACTICE_VARIANT) : setKind);
  /** The pause after a right answer, and the flash of a wrong one; leaving or restarting stops it. */
  const feedback = sequence(destroyed);
  /** Reading the time aloud; a new round or another reading stops it. */
  const timeReader = reader<'time'>(destroyed);

  // A question of a mixed round: the host keeps the round's timer.
  onMount(() => {
    if (!roundPart) timer.start();
  });
  onDestroy(() => {
    cancelSpeech();
    if (!roundPart) timer.hide();
  });

  function readTime() {
    void timeReader.read('time', [
      (signal) => speakText(spokenTime(time, kind, wording), 'cs', signal),
    ]);
  }

  function stopReading() {
    timeReader.stop();
  }

  /** The child changed `changed`: its red mark and "Zkus to znovu" go. */
  function edited(...changed: ClockPart[]) {
    tryAgain = false;
    if (changed.length) mistakes = mistakes.filter((p) => !changed.includes(p));
  }

  function startRound() {
    stopReading();
    hours = '';
    minutes = '';
    active = 'hours';
    fresh = false;
    part = null;
    form = null;
    dialHours = 12;
    dialMinutes = 0;
    mistakes = [];
    tryAgain = false;
    wrongFlash = false;
    phase = 'playing';
  }

  function select(field: Field) {
    if (phase !== 'playing') return;
    active = field;
    fresh = true;
  }

  function setField(field: Field, value: string) {
    // A digit that does not fit changes nothing: the marks and "Zkus to znovu" stay.
    if (value === (field === 'hours' ? hours : minutes)) return;
    if (field === 'hours') hours = value;
    else minutes = value;
    edited(field);
  }

  function pressDigit(n: number) {
    if (phase !== 'playing' || !keypad) return;
    const field = active;
    const value = fresh ? String(n) : typeDigit(field === 'hours' ? hours : minutes, n);
    fresh = false;
    setField(field, value);
    if (field === 'hours' && !school && isComplete(value, hourMax)) select('minutes');
  }

  function pressBack() {
    if (phase !== 'playing' || !keypad) return;
    fresh = false;
    if (active === 'minutes' && minutes === '' && !school) {
      active = 'hours';
      setField('hours', hours.slice(0, -1));
    } else setField(active, (active === 'hours' ? hours : minutes).slice(0, -1));
  }

  function choosePart(p: DayPart) {
    if (phase !== 'playing') return;
    part = p;
    edited('part');
  }

  function chooseForm(f: SchoolForm) {
    if (phase !== 'playing') return;
    form = f;
    edited('form');
  }

  function setDial(h: number, m: number) {
    if (phase !== 'playing') return;
    const changed: Field[] = [];
    if (h !== dialHours) changed.push('hours');
    if (m !== dialMinutes) changed.push('minutes');
    dialHours = h;
    dialMinutes = m;
    if (changed.length) edited(...changed);
  }

  /** The +/- buttons and arrow keys: hours round the dial, minutes by 5. */
  function stepHand(hand: Hand, delta: number) {
    if (hand === 'hour') setDial(stepHour(dialHours, delta), dialMinutes);
    else setDial(dialHours, stepMinutes(dialMinutes, delta));
  }

  function wrongParts(): ClockPart[] {
    if (school) return schoolMistakes(time, kind, { form, hours, part });
    if (task === 'to-words') return wordsMistakes(time, kind, { hours, minutes, part });
    return kind === 'digital'
      ? digitalMistakes(time, hours, minutes)
      : analogMistakes(time, dialHours, dialMinutes);
  }

  /** What the child answered, as short text (the parent's history): "7:45", "půl 8 večer". */
  function given(): string {
    const said = (text: string) =>
      kind === 'digital' && part ? `${text} ${DAY_PART_INFO[part].word}` : text;
    if (school && task === 'to-words')
      return said(form ? `${SCHOOL_FORM_INFO[form].label} ${hours}`.replace('celá ', '') : hours);
    if (!keypad) return `${dialHours}:${String(dialMinutes).padStart(2, '0')}`;
    return said(`${hours || '?'}:${minutes === '' ? '?' : minutes.padStart(2, '0')}`);
  }

  function confirm() {
    if (phase !== 'playing') return;
    if (keypad && active === 'hours' && !school) {
      if (hours !== '') select('minutes');
      return;
    }
    if (!ready) return;
    const wrong = wrongParts();
    record.recordAnswer(clockItem(kind, task, time.minutes), !wrong.length, round, given());
    void playEffect(wrong.length ? 'wrong' : 'correct', destroyed);
    if (!wrong.length) {
      results = judged(results, round, 'right');
      mistakes = [];
      tryAgain = false;
      wrongFlash = false;
      phase = 'correct';
      after(1100, nextRound, feedback.start());
      return;
    }
    // Never the right answer: the child's stays, its wrong parts turn red, the round goes on.
    results = judged(results, round, 'wrong');
    mistakes = wrong;
    tryAgain = true;
    wrongFlash = true;
    after(700, () => (wrongFlash = false), feedback.start());
    // The keypad goes to the first wrong number; the next digit replaces it.
    const field = wrong.find(isField);
    if (keypad && field) select(field);
  }

  function nextRound() {
    round++;
    if (round >= count) {
      const result: GameResult = { correct: score, total: count, mode: 'score' };
      stopReading();
      if (!roundPart) timer.stop();
      record.recordGame(result);
      if (onfinish) onfinish(result);
      else phase = 'done';
    } else startRound();
  }

  function restart() {
    feedback.stop();
    rounds = newRounds();
    round = 0;
    results = [];
    startRound();
    timer.start();
  }

  const status = $derived(phase === 'correct' ? 'correct' : wrongFlash ? 'wrong' : 'playing');
  const partInfo = $derived(DAY_PART_INFO[dayPart(time.hours)]);

  let gameEl = $state<HTMLElement>();

  function handleKey(e: KeyboardEvent) {
    gameKeys(e, gameEl, {
      active: phase === 'playing',
      // A focused button (a digit, +, a part of the day) keeps its Enter: only with nothing
      // in the game focused does Enter answer.
      confirm: keypad && !canConfirm ? undefined : confirm,
      digit: keypad ? pressDigit : undefined,
      clear: keypad ? pressBack : undefined,
      other: keypad ? letterKey : handKey,
    });
  }

  /** The part of the day and the school form, by their letters. */
  function letterKey(e: KeyboardEvent): boolean {
    const letter = e.ctrlKey || e.metaKey || e.altKey ? '' : e.key.toLowerCase();
    const byKey =
      task === 'to-words' && kind === 'digital'
        ? DAY_PARTS.find((p) => DAY_PART_INFO[p].key === letter)
        : undefined;
    const formByKey = school
      ? SCHOOL_FORMS.find((f) => SCHOOL_FORM_INFO[f].key === letter)
      : undefined;
    if (byKey) choosePart(byKey);
    else if (formByKey) chooseForm(formByKey);
    else return false;
    return true;
  }

  /** The hands, by the arrow keys. */
  function handKey(e: KeyboardEvent): boolean {
    if (e.key === 'ArrowUp') stepHand('hour', 1);
    else if (e.key === 'ArrowDown') stepHand('hour', -1);
    else if (e.key === 'ArrowRight') stepHand('minute', 1);
    else if (e.key === 'ArrowLeft') stepHand('minute', -1);
    else return false;
    return true;
  }
</script>

<svelte:window onkeydown={handleKey} />

<div
  class="game"
  class:keys={keypad}
  class:reads-digital={kind === 'digital' && task === 'to-words'}
  bind:this={gameEl}
  data-testid="clock-game"
  data-task={task}
  data-time="{time.hours}:{time.minutes}"
  data-school={school}
>
  {#if phase !== 'done'}
    <GameProgress {...partStrip(roundPart, results, count, round)} />

    {#if task === 'to-clock'}
      <button
        class="prompt glass"
        class:speaking={timeReader.isReading('time')}
        data-testid="clock-prompt"
        aria-label="{words}. Přečíst nahlas"
        onclick={readTime}
      >
        <span class="prompt-text" data-testid="clock-prompt-text">{words}</span>
        {#if kind === 'digital'}
          <!-- The part of the day's icon after the words; never spoken. -->
          <span class="prompt-icon" data-testid="clock-prompt-icon" aria-hidden="true">
            {partInfo.icon}
          </span>
        {/if}
        <span class="prompt-speaker" aria-hidden="true">🔊</span>
      </button>
    {/if}

    <!-- One line for the task, a hint or the verdict: it keeps its height, nothing jumps. -->
    <div class="status" data-testid="clock-status">
      {#if phase === 'correct'}
        <Feedback kind="right" text="✓ Správně!" testid="clock-feedback" />
      {:else if tryAgain}
        <Feedback kind="wrong" text="✗ Zkus to znovu" testid="clock-feedback" />
      {:else if waitsForHour}
        <span class="hint" data-testid="clock-hint">Zmáčkni ✓ nebo ťukni na minuty</span>
      {:else if task === 'to-clock'}
        <span class="instruction" data-testid="clock-instruction">
          {kind === 'analog' ? 'Nastav hodiny:' : 'Napiš čas:'}
        </span>
      {:else}
        <h2 class="instruction" data-testid="clock-instruction">Kolik je hodin?</h2>
      {/if}
    </div>

    {#if kind === 'digital'}
      {#if task === 'to-clock'}
        <ClockDigital
          {hours}
          {minutes}
          active={phase === 'playing' ? active : null}
          {fresh}
          onselect={select}
          wrong={wrongFields}
          {status}
        />
      {:else}
        <ClockDigital hours={String(time.hours)} minutes={String(time.minutes).padStart(2, '0')} />
      {/if}
    {:else if task === 'to-clock'}
      <div class="stage">
        <ClockDial
          testid="clock-dial"
          hours={dialHours}
          minutes={dialMinutes}
          {follows}
          onchange={setDial}
          locked={phase !== 'playing'}
          wrong={wrongFields}
          {status}
        />
        <div class="side hour" inert={phase !== 'playing'}>
          <ClockHand hand="hour" onstep={stepHand} wrong={wrongFields.includes('hours')} />
        </div>
        <div class="side minute" inert={phase !== 'playing'}>
          <ClockHand hand="minute" onstep={stepHand} wrong={wrongFields.includes('minutes')} />
        </div>
      </div>
    {:else}
      <ClockDial testid="clock-dial" hours={time.hours} minutes={time.minutes} {follows} />
    {/if}

    {#if task === 'to-words'}
      <ClockWords
        {hours}
        {minutes}
        active={phase === 'playing' ? active : null}
        onselect={select}
        {part}
        onpart={kind === 'digital' ? choosePart : undefined}
        {form}
        onform={school ? chooseForm : undefined}
        wrong={mistakes}
        disabled={phase !== 'playing'}
      />
    {/if}

    <!-- The keypad or ✓ Hotovo stay in place (hidden) while "Správně" shows: nothing jumps. -->
    <div class="controls" class:idle={phase !== 'playing'} inert={phase !== 'playing'}>
      {#if keypad}
        <NumPad ondigit={pressDigit} onclear={pressBack} onconfirm={confirm} {canConfirm} />
      {:else}
        <button
          class="btn btn-primary btn-lg btn-confirm"
          data-testid="clock-confirm"
          onclick={confirm}
        >
          ✓ Hotovo
        </button>
      {/if}
    </div>
  {:else}
    <GameDone
      summary={scoreSummary(score, count, 'správně napoprvé')}
      exitLabel="📋 Výběr her"
      onrestart={restart}
      {onexit}
    />
  {/if}
</div>

<style>
  .game {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding-bottom: 12px;
  }

  .prompt {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 4px 10px;
    width: 100%;
    min-height: 64px;
    padding: 10px 48px;
    --glass-border-width: 3px;
    border-radius: var(--radius-lg);
    cursor: pointer;
    transition:
      border-color 0.2s,
      background 0.2s;
  }

  .prompt-icon {
    font-size: 2.2rem;
    line-height: 1;
    flex-shrink: 0;
  }

  .prompt-text {
    font-family: var(--font-display);
    font-size: 1.7rem;
    font-weight: 800;
    line-height: 1.2;
    color: var(--subject-ink);
    text-align: center;
  }

  /* Tapping the words reads them: the speaker says so clearly. */
  .prompt-speaker {
    position: absolute;
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    font-size: 1.6rem;
    line-height: 1;
    opacity: 0.9;
  }

  .status {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 2.6rem;
    text-align: center;
  }

  .instruction {
    font-family: var(--font-display);
    font-size: 1.6rem;
    font-weight: 700;
    line-height: 1.2;
    color: var(--text);
    margin: 0;
  }

  .hint {
    font-family: var(--font-display);
    font-size: 1.15rem;
    font-weight: 700;
    line-height: 1.2;
    color: var(--accent-ink);
  }

  /* The dial with a hand's buttons under it, left hours and right minutes. */
  .stage {
    display: grid;
    grid-template-areas:
      'dial dial'
      'hour minute';
    grid-template-columns: 1fr 1fr;
    align-items: center;
    justify-items: center;
    gap: 6px 0;
    width: 100%;
  }

  .stage > :global(.dial) {
    grid-area: dial;
  }
  .side.hour {
    grid-area: hour;
  }
  .side.minute {
    grid-area: minute;
  }

  /* Wide screens: the buttons beside the clock, so the clock can be bigger. */
  @media (min-width: 720px) {
    .stage {
      grid-template-areas: 'hour dial minute';
      grid-template-columns: auto minmax(0, 1fr) auto;
      gap: 0 8px;
    }
  }

  .controls {
    display: flex;
    justify-content: center;
    width: 100%;
  }

  .controls.idle {
    visibility: hidden;
  }

  .btn-confirm {
    width: 100%;
    max-width: 280px;
  }

  @media (max-width: 400px) {
    .prompt-text {
      font-size: 1.4rem;
    }
    .prompt-icon {
      font-size: 1.9rem;
    }
    .instruction {
      font-size: 1.4rem;
    }
    /* A 360 × 740 phone shows the whole game, ✓ included (fit.spec). */
    .game {
      gap: 8px;
      padding-bottom: 0;
      /* Writing the time: lower keys (NumPad). */
      --key-height: 48px;
      --key-gap: 8px;
    }
    .status {
      min-height: 2.2rem;
    }
  }

  /*
   * A phone on its side: the words and the status left, the clock beside them
   * at the free height, the keypad (when there is one) on the right. Only while
   * playing (the done screen keeps one column).
   */
  @media (orientation: landscape) and (max-height: 500px) {
    .game:has(> .status) {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      grid-auto-rows: min-content;
      align-content: start;
      align-items: start;
      gap: 8px 20px;
      padding-bottom: 0;
      /* Wider than the page column (700px): the screen's width is what it has. */
      --wide: min(100vw - 32px, 820px);
      width: var(--wide);
      margin-inline: calc((100% - var(--wide)) / 2);
      --key-height: 48px;
      --key-gap: 6px;
    }
    .game.keys:has(> .status) {
      grid-template-columns: minmax(200px, 1fr) auto minmax(0, 230px);
    }
    /* Smaller words, so the left column holds the task on a 375px high phone. */
    .instruction {
      font-size: 1.3rem;
    }
    .prompt {
      min-height: 0;
      padding: 6px 40px;
    }
    .prompt-text {
      font-size: 1.4rem;
    }
    .status {
      min-height: 2.2rem;
    }
    /* The hand buttons left of the clock, hours over minutes: the words keep their width. */
    .stage {
      grid-template-areas:
        'hour dial'
        'minute dial';
      grid-template-columns: auto auto;
      gap: 8px 12px;
    }
    .game:has(> .status) > :global(*) {
      grid-column: 1;
    }
    .game:has(> .status) > .stage,
    .game:has(> .status) > :global(.dial),
    .game:has(> .status) > :global(.digital) {
      grid-column: 2;
      grid-row: 1 / span 6;
      align-self: center;
    }
    .game.keys:has(> .status) > .controls {
      grid-column: 3;
      grid-row: 1 / span 6;
      align-self: center;
    }
    /* Reading the digital clock: the part of the day under the display, the forms or
       the hours and minutes left, so nothing piles up in one column. */
    .game.reads-digital:has(> .status) {
      grid-template-columns: minmax(180px, 1fr) minmax(0, 260px) minmax(0, 230px);
    }
    .game.reads-digital:has(> .status) > :global(.words) {
      display: contents;
    }
    .game.reads-digital:has(> .status) :global(.words > *) {
      grid-column: 1;
    }
    .game.reads-digital:has(> .status) > :global(.digital) {
      grid-row: 1 / span 2;
    }
    .game.reads-digital:has(> .status) :global(.words > .parts) {
      grid-column: 2;
      grid-row: 3 / span 4;
      align-self: start;
    }
  }
</style>
