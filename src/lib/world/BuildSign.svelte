<script lang="ts">
  /**
   * Something to build in the world (owner, 2026-12-14): a small round sign
   * with a hammer at the middle of its spot, 🔒 while it cannot be built yet.
   * Areas not open yet and things not built use it; the fence is for a bed's
   * next column only (`BedFence`).
   */
  interface Props {
    /** Its name for screen readers: what it is and what a tap does. */
    label: string;
    testid: string;
    /** `locked`, `buy` or `short` (not enough acorns yet). */
    state: 'locked' | 'buy' | 'short';
    /** Its middle, in world units. */
    x: number;
    y: number;
    onclick: () => void;
  }
  let { label, testid, state, x, y, onclick }: Props = $props();
</script>

<button
  type="button"
  class="build"
  aria-label={label}
  data-testid={testid}
  data-state={state}
  style="left: {x}px; top: {y}px"
  {onclick}
>
  <span aria-hidden="true">🔨</span>
  {#if state === 'locked'}<i aria-hidden="true">🔒</i>{/if}
</button>

<style>
  .build {
    position: absolute;
    z-index: 4;
    width: 64px;
    height: 64px;
    transform: translate(-50%, -50%);
    display: grid;
    place-items: center;
    border-radius: 50%;
    border: 3px solid #8a5326;
    background: #fff7e6;
    box-shadow: 0 3px 0 #8a5326;
    font-size: 30px;
    cursor: pointer;
  }
  .build[data-state='locked'] span,
  .build[data-state='short'] span {
    opacity: 0.6;
  }
  .build i {
    position: absolute;
    right: -6px;
    bottom: -6px;
    font-style: normal;
    font-size: 20px;
  }
</style>
