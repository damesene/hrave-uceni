<script lang="ts">
  /**
   * "Play again" and "leave" at the end of a math game (MathDone, Pyramid).
   */
  interface Props {
    /** Play the game again. */
    onrestart: () => void;
    /** Leave the game (the route page navigates). */
    onexit: () => void;
    /** The restart button's text; "🔄 Znovu" by default. */
    restartLabel?: string;
    /** The leave button names where it goes: the variant choice or the settings. */
    exitLabel: string;
    /** Start and end colour of the restart button's gradient. */
    restartColors?: readonly [string, string];
  }

  let {
    onrestart,
    onexit,
    restartLabel = '🔄 Znovu',
    exitLabel,
    restartColors = ['#60a5fa', '#a78bfa'],
  }: Props = $props();
</script>

<div class="done-btns">
  <button
    class="btn-action restart"
    data-testid="done-restart"
    style:--from={restartColors[0]}
    style:--to={restartColors[1]}
    onclick={onrestart}
  >
    {restartLabel}
  </button>
  <button class="btn-action home" data-testid="done-home" onclick={onexit}>{exitLabel}</button>
</div>

<style>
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
    color: white;
  }

  .btn-action:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.15);
  }
  .btn-action:active {
    transform: scale(0.96);
  }

  .btn-action.restart {
    background: linear-gradient(135deg, var(--from), var(--to));
  }
  .btn-action.home {
    background: linear-gradient(135deg, #94a3b8, #64748b);
  }
</style>
