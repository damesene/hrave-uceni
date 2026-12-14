<script lang="ts">
  import Weed from '#lib/garden/art/Weed.svelte';
  import type { GardenEnd } from '#lib/state/garden.js';

  /**
   * The end of a weed's question (accounts plan, F6b): whether the weed came
   * out. Calm either way: a weed left in is "Zkusíme to příště", never a
   * failure. The page goes back to the world (`onback`). A watering round has
   * no end screen: it ends on the world at the bed, the can full.
   */
  let { end, onback }: { end: GardenEnd; onback: () => void } = $props();

  const title = $derived(end.pulled ? 'Plevel je pryč! 🌿' : 'Zkusíme to příště 🌱');
  const line = $derived(
    end.pulled ? 'Zahrádka ti děkuje.' : 'Plevel počká, rostlinky počkají taky.',
  );
</script>

<section class="done glass" data-testid="garden-done" data-kind={end.kind}>
  <div class="picture" aria-hidden="true">
    <svg viewBox="-30 -56 60 62">
      {#if end.pulled}
        <g transform="rotate(-70 0 -20)"><Weed still /></g>
      {:else}
        <Weed still />
      {/if}
    </svg>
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
