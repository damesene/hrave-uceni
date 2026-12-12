<script lang="ts">
  /**
   * What shows while a page's content loads (after SKELETON_DELAY_MS): cards in
   * the shape of a menu, so nothing jumps when the real ones come. A soft shine
   * runs over them; reduced motion stops it (global.css). With `header`, a bar
   * in the header's place (a subject entered from the grade page).
   */
  let { header = false }: { header?: boolean } = $props();
</script>

<div class="skeleton" class:with-header={header} data-testid="page-skeleton" aria-busy="true">
  <span class="sr-only">Načítám…</span>
  {#if header}<div class="bar" aria-hidden="true"></div>{/if}
  <div class="menu-grid" aria-hidden="true">
    <div class="card wide">
      <span class="disc shine"></span>
      <span class="lines">
        <span class="line shine" style:width="45%"></span>
        <span class="line thin shine" style:width="75%"></span>
      </span>
    </div>
    {#each { length: 4 }, i (i)}
      <div class="card">
        <span class="disc shine"></span>
        <span class="line shine" style:width="60%"></span>
        <span class="line thin shine" style:width="80%"></span>
      </div>
    {/each}
  </div>
</div>

<style>
  .skeleton {
    width: 100%;
  }
  .with-header {
    position: relative;
    z-index: 1;
  }
  .with-header .menu-grid {
    max-width: 700px;
    margin: 0 auto;
    padding: 20px;
  }
  .bar {
    height: 56px;
    background: var(--header-bg);
    border-bottom: 2px solid var(--border);
  }

  .card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 18px 12px 16px;
    min-height: 150px;
    background: var(--glass-fill);
    backdrop-filter: var(--glass-blur);
    border: 1px solid var(--glass-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--glass-shadow);
  }
  .card.wide {
    flex-direction: row;
    justify-content: center;
    gap: 18px;
    min-height: 116px;
  }
  .lines {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 40%;
  }
  .disc {
    width: 64px;
    height: 64px;
    flex-shrink: 0;
    border-radius: 50%;
  }
  .line {
    display: block;
    height: 14px;
    border-radius: var(--radius-pill);
  }
  .line.thin {
    height: 10px;
  }

  .shine {
    background: linear-gradient(
      90deg,
      var(--skeleton) 0%,
      var(--skeleton) 30%,
      var(--skeleton-shine) 50%,
      var(--skeleton) 70%,
      var(--skeleton) 100%
    );
    background-size: 250% 100%;
    animation: shimmer 1.4s linear infinite;
  }
  @keyframes shimmer {
    from {
      background-position: 100% 0;
    }
    to {
      background-position: -150% 0;
    }
  }
  /* Reduced motion: a still placeholder, no shine passing at all. */
  @media (prefers-reduced-motion: reduce) {
    .shine {
      animation: none;
      background: var(--skeleton);
    }
  }
</style>
