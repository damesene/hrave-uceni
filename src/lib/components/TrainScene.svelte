<script lang="ts">
  import type { TrainIncident } from '#lib/content/types.js';
  import { wagonRows } from '#lib/games/math/train.js';
  import { motion } from '#lib/motion.js';
  import { fade, fly } from 'svelte/transition';

  interface Props {
    /** Background and thief of the scene. */
    incident: TrainIncident;
    total: number;
    /** Wagons taken by the incident. */
    taken: number;
    /** The round is solved: the train keeps only what is left and the thief shows the taken wagons. */
    solved: boolean;
    /** Slider value while playing: wagons from this one on are crossed out. */
    kept: number;
    /** Wagon size in px. */
    size: number;
    /** Wagons per row. */
    perRow: number;
  }
  let { incident, total, taken, solved, kept, size, perRow }: Props = $props();

  const left = $derived(total - taken);
  const trainRows = $derived(wagonRows(solved ? left : total, perRow));
  const lostRows = $derived(wagonRows(taken, perRow));
</script>

{#snippet car(n: number)}
  <span class="num-badge">{n}</span>
  <span class="wagon">🚃</span>
{/snippet}

<div class="scene" style="background: {incident.bg};">
  <div class="track-area">
    <div class="train" style="--ws: {size}px">
      {#each trainRows as row, rowIdx (rowIdx)}
        <div class="train-row" out:fade={motion({ duration: 250 })}>
          {#if rowIdx === 0}
            <span class="loco">🚂</span>
          {:else}
            <span class="loco-spacer" aria-hidden="true"></span>
          {/if}
          {#each row as gIdx, lIdx (gIdx)}
            <span
              class="wagon-wrap"
              class:gap-before={perRow === 10 && lIdx === 5}
              class:faded={!solved && gIdx >= kept}
              in:fly={motion({ x: 30, duration: 280, delay: gIdx * 25 })}
              out:fade={motion({ duration: 220 })}
            >
              {@render car(gIdx + 1)}
            </span>
          {/each}
        </div>
      {/each}
    </div>

    <!-- The thief with the taken wagons, numbered on from the ones left -->
    {#if solved}
      <div class="lost" in:fly={motion({ y: -20, duration: 400 })}>
        <div class="thief">{incident.thief}</div>
        <div class="lost-wagons" style="--ws: {size}px">
          {#each lostRows as row, rowIdx (rowIdx)}
            <div class="lost-row">
              {#each row as gIdx, lIdx (gIdx)}
                <span class="wagon-wrap" class:gap-before={perRow === 10 && lIdx === 5}>
                  {@render car(left + gIdx + 1)}
                </span>
              {/each}
            </div>
          {/each}
        </div>
      </div>
    {/if}
  </div>
</div>

<style>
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
    font-family: var(--font-display);
    font-size: max(var(--fs-sm), calc(var(--ws) * 0.34));
    font-weight: 700;
    color: #1f2937;
    background: white;
    border: 1.5px solid rgba(0, 0, 0, 0.2);
    border-radius: 50%;
    min-width: calc(var(--ws) * 0.55);
    min-height: calc(var(--ws) * 0.55);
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
    font-family: var(--font-display);
    font-size: calc(var(--ws) * 0.9);
    font-weight: 700;
    text-shadow: 0 0 4px rgba(255, 255, 255, 0.7);
    pointer-events: none;
  }
  .wagon-wrap .wagon {
    position: relative;
    display: inline-block;
  }

  @media (max-width: 500px) {
    .scene {
      min-height: 150px;
    }
  }
</style>
