<script lang="ts">
  import type { Word } from '#lib/content/types.js';
  import Produce from '#lib/garden/art/ProducePicture.svelte';
  import { destroySignal } from '#lib/lifecycle.js';
  import AnimalPicture from '#lib/nest/art/AnimalPicture.svelte';
  import type { AnimalId } from '#lib/nest/animals.js';
  import type { LegendItem, Sticker } from '#lib/progress/album.js';
  import { reader } from '#lib/speech/reader.svelte.js';
  import { speakWord } from '#lib/speech/tts.js';

  /**
   * An album page's stickers (accounts plan, A14, F5) and the legend under
   * them, the page kind's (`ALBUM_LEGENDS`): a learning page grey: not played
   * yet; outlined in the subject's colour: learning; full colour with a
   * shine: known; 🔁 known once, worth repeating now; 🦁 Odvážlivec. The
   * friends' book only grey (not yet) and full colour (reached). Stickers
   * never disappear. An English sticker reads its word
   * aloud on tap (the shared reader and speaking look); the others are not
   * buttons, as they do nothing.
   */
  interface Props {
    stickers: readonly Sticker[];
    /** The English words by id: their stickers read the word. */
    words?: ReadonlyMap<string, Word>;
    /** The page kind's legend (`albumLegend(page)`): its samples and the states' names. */
    legend: readonly LegendItem[];
  }

  let { stickers, words, legend }: Props = $props();

  const r = reader<string>(destroySignal());

  function read(word: Word, id: string) {
    r.read(id, [(signal) => speakWord(word, 'en', signal)]);
  }

  const stateName = (s: Sticker) => legend.find((l) => l.state === s.state && !l.brave)?.name ?? '';
  const braveName = $derived(legend.find((l) => l.brave)?.name);
  const name = (s: Sticker) =>
    `${s.label}: ${stateName(s)}${s.brave && braveName ? `, ${braveName}` : ''}`;

  /** The legend's samples: a face of the page's own kind. */
  const sample = $derived(stickers[0]);
</script>

{#snippet face(s: Pick<Sticker, 'face' | 'state' | 'brave' | 'word' | 'picture'>, small = false)}
  {#if s.picture}
    <span class="face picture" class:small aria-hidden="true">
      {#if 'animal' in s.picture}
        <AnimalPicture id={s.picture.animal as AnimalId} still />
      {:else}
        <Produce id={s.picture.produce} />
      {/if}
    </span>
  {:else}
    <span
      class="face"
      class:emoji={!!s.word}
      class:long={s.face.length > 5}
      class:small
      aria-hidden="true"
    >
      {s.face}
    </span>
  {/if}
  {#if s.state === 'due'}<span class="badge due" aria-hidden="true">🔁</span>{/if}
  {#if s.brave}<span class="badge brave" aria-hidden="true">🦁</span>{/if}
{/snippet}

<ul class="stickers" data-testid="album-stickers">
  {#each stickers as s (s.id)}
    {@const word = s.word ? words?.get(s.word) : undefined}
    <li
      class="cell"
      data-testid="album-sticker"
      data-id={s.id}
      data-state={s.state}
      data-brave={s.brave || undefined}
    >
      {#if word}
        <button
          type="button"
          class="sticker {s.state}"
          class:round={!!s.word}
          class:speaking={r.isReading(s.id)}
          aria-label={name(s)}
          onclick={() => read(word, s.id)}
        >
          {@render face(s)}
        </button>
      {:else}
        <span class="sticker {s.state}" class:round={!!s.word} role="img" aria-label={name(s)}>
          {@render face(s)}
        </span>
      {/if}
      {#if s.caption}<span class="caption" aria-hidden="true">{s.caption}</span>{/if}
    </li>
  {/each}
</ul>

{#if sample}
  <ul class="legend" data-testid="album-legend" aria-label="Co nálepky znamenají">
    {#each legend as l (l.text)}
      <li>
        <span class="sticker mini {l.state}" class:round={!!sample.word} aria-hidden="true">
          {@render face({ ...sample, state: l.state, brave: !!l.brave }, true)}
        </span>
        {l.text}
      </li>
    {/each}
  </ul>
{/if}

<style>
  .stickers {
    list-style: none;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
    gap: 14px 8px;
    padding: 0;
    margin: 0;
  }

  .cell {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    min-width: 0;
  }

  /* A sticker: a rounded tile (a fact, a kind of time) or a disc (a word's emoji, like a unit's icon). */
  .sticker {
    position: relative;
    display: grid;
    place-items: center;
    width: 64px;
    height: 56px;
    padding: 0 2px;
    border-radius: var(--radius-md);
    border: 3px solid transparent;
    font: inherit;
    color: var(--text);
    transition:
      border-color 0.15s,
      background-color 0.15s;
  }
  .sticker.round {
    width: 64px;
    height: 64px;
    border-radius: 50%;
  }
  button.sticker {
    cursor: pointer;
  }

  .face {
    font-family: var(--font-display);
    font-size: var(--fs-md);
    font-weight: 700;
    line-height: 1.1;
    text-align: center;
    white-space: nowrap;
  }
  .face.long {
    font-size: var(--fs-sm);
  }
  .face.emoji {
    font-family: inherit;
    font-size: 2rem;
    line-height: 1;
  }

  /* Not played yet: grey and quiet, never a gap. */
  .new {
    background: var(--sunken);
    border-color: var(--border);
    color: var(--text-light);
  }
  .new .face.emoji {
    filter: grayscale(1);
    opacity: 0.45;
  }

  /* Learning: outlined in the subject's colour. */
  .learning {
    background: var(--card-solid);
    border-color: var(--subject-ink);
  }

  /* Known (and known once, worth repeating): full colour, as a primary button, with a gentle, still shine. */
  .known,
  .due {
    background: var(--subject-accent);
    border-color: color-mix(in srgb, var(--subject-accent) 78%, black);
    color: var(--on-accent);
  }
  .known::after,
  .due::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: linear-gradient(135deg, rgb(255 255 255 / 0.45), transparent 50%);
    pointer-events: none;
  }

  .badge {
    position: absolute;
    z-index: 1;
    font-size: 1rem;
    line-height: 1;
    pointer-events: none;
  }
  .badge.due {
    right: -6px;
    bottom: -6px;
  }
  .badge.brave {
    left: -6px;
    top: -6px;
  }
  .caption {
    max-width: 100%;
    font-size: var(--fs-xs);
    font-weight: 700;
    color: var(--text-light);
    text-align: center;
    overflow-wrap: anywhere;
    line-height: 1.2;
  }

  .legend {
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px 16px;
    margin: 18px 0 0;
    padding: 12px 0 0;
    border-top: 1px solid var(--border);
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
  }
  .legend li {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  .sticker.mini {
    width: 40px;
    height: 30px;
    border-width: 2px;
  }
  .sticker.mini.round {
    width: 32px;
    height: 32px;
  }
  .face.picture {
    display: block;
    width: 44px;
    height: 44px;
  }
  .new .face.picture {
    filter: grayscale(1);
    opacity: 0.55;
  }
  .face.small.picture {
    width: 22px;
    height: 22px;
  }
  .face.small {
    font-size: var(--fs-xs);
  }
  .face.small.emoji {
    font-size: 1rem;
  }
  .mini .badge {
    font-size: 0.7rem;
  }
</style>
