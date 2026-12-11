<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { mathUrl } from '#lib/stores/math.js';
  import { fade, fly } from 'svelte/transition';

  interface Props {
    minNum: number;
    maxNum: number;
    count: number;
  }
  let { minNum, maxNum, count }: Props = $props();

  interface IncidentDef {
    name: string;
    bg: string;
    thief: string;
    templates: string[];
  }

  function pl(n: number): string {
    if (n === 1) return 'vagón';
    if (n >= 2 && n <= 4) return 'vagóny';
    return 'vagónů';
  }

  function plRest(n: number): string {
    if (n === 1) return 'zbývá';
    if (n >= 2 && n <= 4) return 'zbývají';
    return 'zbývá';
  }

  function renderTemplate(tpl: string, n: number): string {
    return tpl.replace('{wagon}', `${n} ${pl(n)}`);
  }

  let incidents: IncidentDef[] = [];
  let usedTemplates = new Set<string>();

  interface Round {
    total: number;
    shown: number;
    answer: number;
    incident: IncidentDef;
    template: string;
  }

  let round = $state(0);
  let score = $state(0);
  let phase = $state<'playing' | 'correct' | 'wrong' | 'done'>('playing');
  let cur = $state<Round | null>(null);
  let attempts = $state(0);
  let slideVal = $state(0);
  let vpWidth = $state(0);

  function rand(min: number, max: number): number {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function genRound(): Round {
    const lo = Math.max(2, Math.min(minNum, maxNum));
    const total = rand(lo, maxNum);
    const shown = rand(1, total - 1);
    const answer = total - shown;

    const availableIncidents = incidents.filter((c) =>
      c.templates.some((t) => !usedTemplates.has(t)),
    );
    const incidentPool = availableIncidents.length > 0 ? availableIncidents : incidents;
    const incident = incidentPool[Math.floor(Math.random() * incidentPool.length)];

    const unused = incident.templates.filter((t) => !usedTemplates.has(t));
    const templatePool = unused.length > 0 ? unused : incident.templates;
    const template = templatePool[Math.floor(Math.random() * templatePool.length)];
    usedTemplates.add(template);

    return { total, shown, answer, incident, template };
  }

  function submit(n: number) {
    if (phase !== 'playing' || !cur) return;
    if (n === cur.answer) {
      if (attempts === 0) score++;
      phase = 'correct';
    } else {
      attempts++;
      phase = 'wrong';
      setTimeout(() => {
        phase = 'playing';
      }, 1100);
    }
  }

  function nextRound() {
    if (phase !== 'correct') return;
    round++;
    if (round >= count) {
      phase = 'done';
      return;
    }
    cur = genRound();
    if (cur) slideVal = cur.total;
    attempts = 0;
    phase = 'playing';
  }

  function restart() {
    round = 0;
    score = 0;
    attempts = 0;
    usedTemplates.clear();
    cur = genRound();
    slideVal = cur.total;
    phase = 'playing';
  }

  function handleKey(e: KeyboardEvent) {
    if (!cur) return;
    if (e.key === 'Enter') {
      if (phase === 'playing') submit(slideVal);
      else if (phase === 'correct') nextRound();
      return;
    }
    if (phase !== 'playing') return;
    if (e.key === 'ArrowLeft') {
      slideVal = Math.max(0, slideVal - 1);
      e.preventDefault();
    } else if (e.key === 'ArrowRight') {
      slideVal = Math.min(cur.total, slideVal + 1);
      e.preventDefault();
    }
  }

  onMount(async () => {
    const res = await fetch('/train-incidents.json');
    incidents = await res.json();
    cur = genRound();
    slideVal = cur.total;
  });

  const wagonSize = $derived(maxNum <= 10 ? 44 : maxNum <= 15 ? 38 : 32);
  const trainCount = $derived(cur ? (phase === 'correct' ? cur.answer : cur.total) : 0);
  const medal = $derived(score / count >= 0.9 ? '🥇' : score / count >= 0.6 ? '🥈' : '🥉');
  const progressPct = $derived((round / count) * 100);

  // On narrow viewports the train would overflow — wrap into rows of 5 instead of 10
  const chunkSize = $derived(vpWidth > 0 && vpWidth < 500 ? 5 : 10);

  // Split wagon indices into rows for stacked rendering
  function chunkRange(n: number, size: number): number[][] {
    const rows: number[][] = [];
    for (let i = 0; i < n; i += size) {
      rows.push(Array.from({ length: Math.min(size, n - i) }, (_, k) => i + k));
    }
    return rows;
  }
  const trainRows = $derived(chunkRange(trainCount, chunkSize));
  const lostRows = $derived(cur ? chunkRange(cur.shown, chunkSize) : []);
</script>

<svelte:window onkeydown={handleKey} bind:innerWidth={vpWidth} />

{#if cur}
  <div class="game" data-testid="train" data-answer={cur.answer} data-phase={phase}>
    {#if phase !== 'done'}
      <div class="progress-wrap">
        <div class="progress-bar" style="width: {progressPct}%"></div>
        <span class="progress-label">{round + 1} / {count}</span>
      </div>

      <!-- Scene with train -->
      {#key cur.incident.name + '-' + round}
        <div class="scene" style="background: {cur.incident.bg};">
          <div class="track-area">
            <div class="train" style="--ws: {wagonSize}px">
              {#each trainRows as row, rowIdx (rowIdx)}
                <div class="train-row" out:fade={{ duration: 250 }}>
                  {#if rowIdx === 0}
                    <span class="loco">🚂</span>
                  {:else}
                    <span class="loco-spacer" aria-hidden="true"></span>
                  {/if}
                  {#each row as gIdx, lIdx (gIdx)}
                    <span
                      class="wagon-wrap"
                      class:gap-before={lIdx === 5}
                      class:faded={phase !== 'correct' && gIdx >= slideVal}
                      in:fly={{ x: 30, duration: 280, delay: gIdx * 25 }}
                      out:fade={{ duration: 220 }}
                    >
                      <span class="num-badge">{gIdx + 1}</span>
                      <span class="wagon">🚃</span>
                    </span>
                  {/each}
                </div>
              {/each}
            </div>

            <!-- Lost wagons cluster -->
            {#if phase === 'correct'}
              <div class="lost" in:fly={{ y: -20, duration: 400 }}>
                <div class="thief">{cur.incident.thief}</div>
                <div class="lost-wagons" style="--ws: {wagonSize}px">
                  {#each lostRows as row, rowIdx (rowIdx)}
                    <div class="lost-row">
                      {#each row as gIdx, lIdx (gIdx)}
                        <span class="wagon-wrap" class:gap-before={lIdx === 5}>
                          <span class="num-badge">{cur.answer + gIdx + 1}</span>
                          <span class="wagon">🚃</span>
                        </span>
                      {/each}
                    </div>
                  {/each}
                </div>
              </div>
            {/if}
          </div>
        </div>
      {/key}

      <!-- Event bubble -->
      <div class="bubble-wrap">
        <div class="bubble-icon">{cur.incident.thief}</div>
        <div class="bubble">
          <div class="line">{renderTemplate(cur.template, cur.shown)}</div>
          <div class="question">
            Vlak měl <strong>{cur.total}</strong>
            {pl(cur.total)}. Kolik mu jich zbývá?
          </div>
        </div>
      </div>

      <!-- Slider answer input -->
      <div class="answer-area">
        <div class="axis">
          {#each { length: cur.total + 1 }, i (i)}
            <span
              class="tick"
              class:major={i % 5 === 0 || i === cur.total}
              class:active={i === slideVal}
              style="left: calc({i / cur.total} * (100% - var(--thumb-w)) + var(--thumb-w) / 2);"
            >
              {i}
            </span>
          {/each}
        </div>
        <input
          type="range"
          min="0"
          max={cur.total}
          step="1"
          bind:value={slideVal}
          disabled={phase !== 'playing'}
          class="train-slider"
          data-testid="train-slider"
        />
        <button
          class="btn-submit"
          data-testid="train-submit"
          class:tried-wrong={phase === 'wrong'}
          class:tried-correct={phase === 'correct'}
          disabled={phase === 'wrong'}
          onclick={() => (phase === 'correct' ? nextRound() : submit(slideVal))}
        >
          {#if phase === 'wrong'}
            Hmm, zkus to znovu!
          {:else if phase === 'correct'}
            ▶ Pokračovat
          {:else}
            ✓ Potvrdit zbývá {slideVal} {pl(slideVal)}
          {/if}
        </button>

        {#if phase === 'correct'}
          <div class="cheer-msg" in:fade={{ duration: 200 }}>
            ✨ Bravo, vlaku {plRest(cur.answer)}
            {cur.answer}
            {pl(cur.answer)}.
          </div>
        {/if}
      </div>
    {:else}
      <div class="done" data-testid="done-screen">
        <div class="done-medal">{medal}</div>
        <div class="done-score" data-testid="done-score">{score} / {count}</div>
        <div class="done-label">Vlak úspěšně dorazil do cíle!</div>
        <div class="done-btns">
          <button class="btn-action restart" data-testid="done-restart" onclick={restart}>
            🔄 Znovu
          </button>
          <button
            class="btn-action home"
            data-testid="done-home"
            onclick={() => goto(mathUrl('train'))}
          >
            📋 Nastavení
          </button>
        </div>
      </div>
    {/if}
  </div>
{/if}

<style>
  .game {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    padding-bottom: 28px;
  }

  /* Progress bar */
  .progress-wrap {
    width: 100%;
    height: 10px;
    background: var(--border);
    border-radius: 10px;
    position: relative;
    overflow: hidden;
  }
  .progress-bar {
    height: 100%;
    background: linear-gradient(90deg, #60a5fa, #2563eb);
    border-radius: 10px;
    transition: width 0.4s ease;
  }
  .progress-label {
    position: absolute;
    right: 0;
    top: 14px;
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--text-light);
  }

  /* Scene */
  .scene {
    width: 100%;
    min-height: 180px;
    border-radius: 18px;
    border: 3px solid rgba(0, 0, 0, 0.12);
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.18);
    padding: 12px 14px 16px;
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
  }

  .track-area {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
    margin-top: auto;
    width: 100%;
  }

  .train {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    width: 100%;
  }

  .train-row {
    display: flex;
    align-items: flex-end;
    gap: 2px;
    flex-wrap: nowrap;
    width: 100%;
    border-bottom: 3px dashed rgba(255, 255, 255, 0.45);
    padding: 6px 4px 6px 0;
  }

  .loco {
    font-size: calc(var(--ws) * 1.4);
    width: calc(var(--ws) * 1.4);
    height: calc(var(--ws) * 1.4);
    line-height: calc(var(--ws) * 1.4);
    text-align: center;
    filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.35));
    flex-shrink: 0;
    margin-right: calc(var(--ws) * 0.25);
  }

  .loco-spacer {
    width: calc(var(--ws) * 1.4);
    height: 1px;
    flex-shrink: 0;
    margin-right: calc(var(--ws) * 0.25);
  }

  .wagon-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    width: var(--ws);
    flex-shrink: 0;
  }

  .wagon-wrap.gap-before {
    margin-left: calc(var(--ws) * 0.7);
  }

  .wagon {
    font-size: var(--ws);
    line-height: 1;
    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.3));
  }

  .num-badge {
    font-family: 'Baloo 2', sans-serif;
    font-size: calc(var(--ws) * 0.34);
    font-weight: 700;
    color: #1f2937;
    background: white;
    border: 1.5px solid rgba(0, 0, 0, 0.2);
    border-radius: 50%;
    min-width: calc(var(--ws) * 0.55);
    height: calc(var(--ws) * 0.55);
    padding: 0 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
  }

  .lost {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 10px 4px 6px;
    background: rgba(0, 0, 0, 0.3);
    border-radius: 12px;
    align-self: flex-end;
  }

  .thief {
    font-size: 1.6rem;
    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.4));
    animation: bob 0.6s ease-in-out infinite alternate;
  }

  @keyframes bob {
    from {
      transform: translateY(0) rotate(-3deg);
    }
    to {
      transform: translateY(-3px) rotate(3deg);
    }
  }

  .lost-wagons {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }

  .lost-row {
    display: flex;
    align-items: center;
    gap: 1px;
  }

  /* Bubble */
  .bubble-wrap {
    width: 100%;
    display: flex;
    align-items: flex-start;
    gap: 10px;
  }

  .bubble-icon {
    font-size: 2.4rem;
    line-height: 1;
    flex-shrink: 0;
    margin-top: 4px;
    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.25));
  }

  .bubble {
    flex: 1;
    background: var(--card);
    border: 2px solid var(--border);
    border-radius: 14px;
    padding: 12px 16px;
    position: relative;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  }

  .bubble::before {
    content: '';
    position: absolute;
    left: -10px;
    top: 16px;
    width: 0;
    height: 0;
    border-top: 8px solid transparent;
    border-bottom: 8px solid transparent;
    border-right: 10px solid var(--border);
  }
  .bubble::after {
    content: '';
    position: absolute;
    left: -7px;
    top: 16px;
    width: 0;
    height: 0;
    border-top: 8px solid transparent;
    border-bottom: 8px solid transparent;
    border-right: 10px solid var(--card);
  }

  .line {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.05rem;
    font-weight: 700;
    color: var(--text);
    line-height: 1.3;
  }
  .cheer-msg {
    margin-top: 6px;
    text-align: center;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.05rem;
    font-weight: 700;
    color: #059669;
    background: var(--correct-bg);
    border-radius: 14px;
    padding: 10px 16px;
  }

  .question {
    margin-top: 4px;
    font-size: 0.95rem;
    color: var(--text-light);
    font-weight: 600;
  }
  .question strong {
    color: var(--text);
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
  }

  /* Faded wagons (during slider drag) */
  .wagon-wrap.faded {
    transition: opacity 0.15s;
  }
  .wagon-wrap.faded .wagon {
    opacity: 0.35;
  }
  .wagon-wrap.faded .num-badge {
    opacity: 0.5;
    text-decoration: line-through;
    text-decoration-color: rgba(220, 38, 38, 0.85);
    text-decoration-thickness: 2px;
  }
  .wagon-wrap.faded .wagon::after {
    content: '✕';
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: rgba(220, 38, 38, 0.85);
    font-family: 'Baloo 2', sans-serif;
    font-size: calc(var(--ws) * 0.9);
    font-weight: 700;
    text-shadow: 0 0 4px rgba(255, 255, 255, 0.7);
    pointer-events: none;
  }
  .wagon-wrap .wagon {
    position: relative;
    display: inline-block;
  }

  /* Slider answer area */
  .answer-area {
    --thumb-w: 32px;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 6px 16px 0;
  }

  .axis {
    position: relative;
    width: 100%;
    height: 22px;
  }

  .tick {
    position: absolute;
    top: 0;
    transform: translateX(-50%);
    font-family: 'Baloo 2', sans-serif;
    font-size: 0.7rem;
    font-weight: 600;
    color: var(--text-light);
    padding: 1px 4px;
    border-radius: 6px;
    transition: all 0.15s;
    user-select: none;
    pointer-events: none;
    white-space: nowrap;
  }
  .tick.major {
    font-size: 0.85rem;
    color: var(--text);
  }
  .tick.active {
    background: var(--blue);
    color: white;
    font-size: 0.95rem;
    box-shadow: 0 2px 6px rgba(96, 165, 250, 0.4);
  }

  .train-slider {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 14px;
    background: linear-gradient(90deg, #fee2e2 0%, #dbeafe 50%, #dcfce7 100%);
    border: 2px solid var(--border);
    border-radius: 10px;
    outline: none;
    cursor: pointer;
    transition: opacity 0.2s;
  }
  .train-slider:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .train-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: var(--thumb-w);
    height: var(--thumb-w);
    background: white;
    border: 3px solid var(--blue);
    border-radius: 50%;
    cursor: grab;
    box-shadow: 0 4px 14px rgba(96, 165, 250, 0.5);
    transition: transform 0.1s;
  }
  .train-slider::-webkit-slider-thumb:active {
    cursor: grabbing;
    transform: scale(1.12);
  }

  .train-slider::-moz-range-thumb {
    width: var(--thumb-w);
    height: var(--thumb-w);
    background: white;
    border: 3px solid var(--blue);
    border-radius: 50%;
    cursor: grab;
    box-shadow: 0 4px 14px rgba(96, 165, 250, 0.5);
  }

  .btn-submit {
    margin-top: 18px;
    padding: 14px 24px;
    border: none;
    border-radius: 50px;
    background: linear-gradient(135deg, #34d399, #059669);
    color: white;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.18s;
    box-shadow: 0 4px 16px rgba(5, 150, 105, 0.35);
  }
  .btn-submit:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 8px 22px rgba(5, 150, 105, 0.45);
  }
  .btn-submit:active:not(:disabled) {
    transform: scale(0.97);
  }
  .btn-submit:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .btn-submit.tried-wrong {
    background: linear-gradient(135deg, #ef4444, #b91c1c);
    box-shadow: 0 4px 16px rgba(220, 38, 38, 0.4);
    animation: shake 0.4s ease;
    opacity: 1;
  }
  .btn-submit.tried-correct {
    animation: popCorrect 0.4s ease;
    opacity: 1;
  }

  /* Done screen */
  .done {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 32px 16px;
    text-align: center;
  }
  .done-medal {
    font-size: 5rem;
  }
  .done-score {
    font-family: 'Baloo 2', sans-serif;
    font-size: 3rem;
    font-weight: 800;
    color: var(--text);
  }
  .done-label {
    font-size: 1rem;
    color: var(--text-light);
    font-weight: 600;
  }
  .done-btns {
    display: flex;
    gap: 12px;
    margin-top: 8px;
    flex-wrap: wrap;
    justify-content: center;
  }
  .btn-action {
    padding: 14px 28px;
    border-radius: 50px;
    border: none;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.1);
  }
  .btn-action:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.15);
  }
  .btn-action:active {
    transform: scale(0.96);
  }
  .btn-action.restart {
    background: linear-gradient(135deg, #60a5fa, #2563eb);
    color: white;
  }
  .btn-action.home {
    background: linear-gradient(135deg, #94a3b8, #64748b);
    color: white;
  }

  @media (max-width: 500px) {
    .scene {
      min-height: 150px;
    }
    .bubble {
      padding: 10px 12px;
    }
    .line {
      font-size: 0.95rem;
    }
    .question {
      font-size: 0.85rem;
    }
    .tick {
      font-size: 0.65rem;
    }
    .tick.major {
      font-size: 0.75rem;
    }
    .tick.active {
      font-size: 0.85rem;
    }
    .btn-submit {
      font-size: 1rem;
      padding: 12px 20px;
    }
  }
</style>
