<script lang="ts">
  import type { Snippet } from 'svelte';

  /**
   * The feedback line of every game ("✓ Správně!", "Zkus to znovu"): one chip,
   * right in the success colours, wrong in the danger colours, info (a message
   * that judges nothing, a near miss) calm on the solid card colour. Games pass
   * the text and keep where it sits; tokens.test.ts fails on a component that
   * draws such a line itself. A line that names the right answer after a wrong
   * one is `info` with the answer in the success colour: the right word in red
   * would read as wrong, so `wrong` takes no answer (a type error).
   */
  interface Common {
    /** The line; or `children` when it has markup. */
    text?: string;
    children?: Snippet;
    testid?: string;
  }
  type Props = Common &
    (
      | {
          kind: 'right' | 'info';
          /** The right answer, after the text, bold in the success colour. */
          answer?: string;
        }
      | { kind: 'wrong'; answer?: never }
    );

  let { kind, text, answer, children, testid }: Props = $props();
</script>

<span class="feedback {kind}" data-testid={testid} data-kind={kind}>
  {#if children}{@render children()}{:else}{text}{/if}
  {#if answer}<strong class="answer">{answer}</strong>{/if}
</span>

<style>
  .feedback {
    display: block;
    width: fit-content;
    max-width: 100%;
    margin-inline: auto;
    font-family: var(--font-display);
    /* Smaller on a phone, so a line such as Cauldron's stays on one row at 360px. */
    font-size: clamp(1.05rem, 4.2vw, 1.3rem);
    font-weight: 700;
    line-height: 1.2;
    text-align: center;
    padding: 4px 20px;
    /* A pill on one line; a long line (Speech) wraps into a rounded card. */
    border-radius: 24px;
    animation: fadeIn 0.3s;
  }
  .right {
    color: var(--success);
    background: var(--correct-bg);
  }
  .wrong {
    color: var(--danger);
    background: var(--wrong-bg);
  }
  /* Opaque: --success on the translucent --sunken drops below 4.5:1 on the sky. */
  .info {
    color: var(--text);
    background: var(--card-solid);
  }
  .answer {
    color: var(--success);
  }
</style>
