<script lang="ts">
  import WateringCan from '#lib/garden/art/WateringCan.svelte';
  import Weed from '#lib/garden/art/Weed.svelte';
  import { CAN_SIZE } from '#lib/garden/seeds.js';
  import { czechPlural } from '#lib/games/world/clock.js';
  import type { GardenEnd } from '#lib/state/garden.js';

  /**
   * The end of a garden round (accounts plan, F6b): what the water did, or
   * whether the weed came out. Calm either way: a weed left in is "Zkusíme to
   * příště", never a failure. The page goes back to the garden (`onback`).
   */
  let { end, onback }: { end: GardenEnd; onback: () => void } = $props();

  const drops = (n: number) => `${n}\u00a0${czechPlural(n, ['kapka', 'kapky', 'kapek'])}`;
  const title = $derived.by(() => {
    if (end.kind === 'weed') return end.pulled ? 'Plevel je pryč! 🌿' : 'Zkusíme to příště 🌱';
    return end.waterings > 0 ? 'Zalito! 💧' : `Do konvičky ${drops(end.drops)} 💧`;
  });
  const line = $derived.by(() => {
    if (end.kind === 'weed')
      return end.pulled ? 'Zahrádka ti děkuje.' : 'Plevel počká, kytičkám nevadí.';
    if (end.waterings > 0) return 'Konvička byla plná a všechno v zahrádce povyrostlo 🌱';
    return `Ještě ${drops(CAN_SIZE - end.water)} a konvička bude plná.`;
  });
</script>

<section class="done glass" data-testid="garden-done" data-kind={end.kind}>
  <div class="picture" aria-hidden="true">
    {#if end.kind === 'weed'}
      <svg viewBox="-30 -56 60 62">
        {#if end.pulled}
          <g transform="rotate(-70 0 -20)"><Weed still /></g>
        {:else}
          <Weed still />
        {/if}
      </svg>
    {:else}
      <svg viewBox="0 0 120 90">
        <WateringCan level={end.waterings > 0 ? CAN_SIZE : end.water} />
      </svg>
    {/if}
  </div>
  <h2 data-testid="garden-done-title">{title}</h2>
  <p data-testid="garden-done-line">{line}</p>
  <button
    class="btn btn-primary btn-lg"
    type="button"
    onclick={onback}
    data-testid="garden-done-back"
  >
    🌻 Zpět do zahrádky
  </button>
</section>

<style>
  .done {
    max-width: 420px;
    margin: 24px auto;
    padding: 20px 18px;
    border-radius: var(--radius-lg);
    text-align: center;
    color: var(--text);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }
  .picture {
    width: 120px;
    height: 90px;
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  h2 {
    font-family: var(--font-display);
    font-size: var(--fs-2xl);
    line-height: 1.2;
  }
  p {
    font-weight: 700;
    color: var(--text-light);
  }
</style>
