<script lang="ts">
  import ReadAloud from './ReadAloud.svelte';

  interface Props {
    name: string;
    emoji: string;
    line: string;
    /** The round: a new one stops the reading, even of the same line. */
    round: number;
  }
  let { name, emoji, line, round }: Props = $props();
</script>

<div class="customer">
  <span class="cust-emoji">{emoji}</span>
  <!-- Tap to hear the request (the line only; the name is the speaker). -->
  <div class="bubble">
    <ReadAloud text={line} turn={round} testid="cauldron-customer-read" look="bubble">
      <span class="cust-name">{name}:</span>
      <span data-testid="cauldron-line">{line}</span>
    </ReadAloud>
  </div>
</div>

<style>
  .customer {
    width: 100%;
    display: flex;
    align-items: flex-end;
    gap: 10px;
  }
  .cust-emoji {
    font-size: 2.4rem;
    line-height: 1;
    flex-shrink: 0;
  }
  .bubble {
    flex: 1;
    min-width: 0;
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--text);
    line-height: 1.4;
  }
  .cust-name {
    font-family: var(--font-display);
    font-weight: 700;
    color: var(--accent-ink);
    margin-right: 4px;
  }

  /* Phones: a little tighter, so Kotlík's controls stay on the screen. */
  @media (max-width: 600px) {
    .cust-emoji {
      font-size: 2rem;
    }
    .bubble {
      font-size: 0.9rem;
      line-height: 1.3;
    }
  }
</style>
