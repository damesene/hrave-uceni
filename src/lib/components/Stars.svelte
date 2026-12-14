<script lang="ts">
  /**
   * Three drawn stars, the ones not earned empty in the disabled colours, so
   * the child sees what is left. The done screen shows them large, a menu
   * card small (its game's best result, accounts plan A11): one drawing.
   */
  interface Props {
    /** Stars earned, 0 to 3. */
    stars: number;
    /** What a screen reader says ("2 z 3 hvězd"). */
    label: string;
    small?: boolean;
    testid?: string;
  }

  let { stars, label, small = false, testid }: Props = $props();
</script>

<span
  class="stars"
  class:small
  role="img"
  aria-label={label}
  data-testid={testid}
  data-stars={stars}
>
  {#each [0, 1, 2] as i (i)}
    <svg class="star" class:earned={i < stars} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.6l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" />
    </svg>
  {/each}
</span>

<style>
  .stars {
    display: flex;
    gap: 6px;
  }
  .star {
    width: 36px;
    height: 36px;
    fill: var(--disabled-bg);
    stroke: var(--border-strong);
    stroke-width: 1.5;
    stroke-linejoin: round;
  }
  .star.earned {
    fill: var(--star);
    stroke: var(--star-edge);
  }

  .small {
    gap: 2px;
  }
  .small .star {
    width: 20px;
    height: 20px;
  }
</style>
