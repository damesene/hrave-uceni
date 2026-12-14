<script lang="ts">
  /**
   * A sign at an edge of the world's window (owner, "the owl's world"): a
   * small wooden plank, no post, pointing the way to the neighbouring place
   * ("← Hnízdo", "Louka ↓"); a tap goes there. `dir: 'here'` is the place
   * shown: a calm label at the window's top, no plank and no button, so it
   * never reads as a way to go. The page sets where it stands (`style`).
   */
  let {
    dir,
    label,
    onclick,
    style,
    testid,
  }: {
    dir: 'left' | 'right' | 'up' | 'down' | 'here';
    label: string;
    onclick?: () => void;
    style?: string;
    testid?: string;
  } = $props();
  const ARROW = { left: '←', right: '→', up: '↑', down: '↓', here: '' } as const;
</script>

{#if dir === 'here'}
  <span class="sign here" {style} data-testid={testid}>{label}</span>
{:else}
  <button
    type="button"
    class="sign {dir}"
    {style}
    {onclick}
    aria-label="Jít: {label}"
    data-testid={testid}
    data-to={label}
  >
    {#if dir === 'left' || dir === 'up'}<span class="arrow" aria-hidden="true">
        {ARROW[dir]}
      </span>{/if}
    <span class="name">{label}</span>
    {#if dir === 'right' || dir === 'down'}<span class="arrow" aria-hidden="true">
        {ARROW[dir]}
      </span>{/if}
  </button>
{/if}

<style>
  .sign {
    position: absolute;
    z-index: 20;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 44px;
    padding: 4px 12px;
    border: 0;
    border-radius: 8px;
    background:
      repeating-linear-gradient(
        180deg,
        transparent 0 9px,
        rgb(120 53 15 / 0.16) 9px 10px,
        transparent 10px 15px
      ),
      #dca86a;
    color: #3b1d06;
    font-family: var(--font-display);
    font-weight: 800;
    font-size: var(--fs-sm);
    line-height: 1;
    white-space: nowrap;
    box-shadow:
      0 3px 0 #8a5326,
      0 4px 8px rgb(0 0 0 / 0.18);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  /* Where you are: a calm label, not a plank, so it never reads as a way to go. */
  .here {
    min-height: 0;
    padding: 6px 16px;
    border-radius: 999px;
    background: rgb(255 255 255 / 0.88);
    color: #1e1b4b;
    font-size: var(--fs-md);
    box-shadow: 0 2px 8px rgb(0 0 0 / 0.18);
    cursor: default;
    pointer-events: none;
  }
  .arrow {
    font-size: 1.2em;
  }
  /* The plank's pointed end shows the way. */
  .left {
    padding-left: 20px;
    border-radius: 0 8px 8px 0;
    clip-path: polygon(0 50%, 14px 0, 100% 0, 100% 100%, 14px 100%);
    box-shadow: none;
  }
  .right {
    padding-right: 20px;
    border-radius: 8px 0 0 8px;
    clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%);
    box-shadow: none;
  }
  .sign:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }
  .left:focus-visible,
  .right:focus-visible {
    clip-path: none;
  }
  @media (hover: hover) and (pointer: fine) {
    button.sign:hover {
      background-color: #e8b97e;
    }
  }
</style>
