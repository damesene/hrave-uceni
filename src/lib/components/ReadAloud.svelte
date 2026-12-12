<script lang="ts">
  import type { Snippet } from 'svelte';
  import { destroySignal } from '#lib/lifecycle.js';
  import { reader } from '#lib/speech/reader.svelte.js';
  import { speakText } from '#lib/speech/tts.js';

  /**
   * Story text read aloud on tap (Web Speech, Czech): a button with 🔊 at its
   * end; the visible text is its name, "(přečíst nahlas)" is added for screen
   * readers. While it speaks it has the speaking look; tapping it again then does
   * nothing, tapping another text interrupts it (newer speech wins). It never
   * reads by itself, and leaving the screen or a new `text` or `turn` stops it. Without
   * Web Speech nothing is said and no highlight stays.
   */
  interface Props {
    /** What is said: the shown text, as it is written. */
    text: string;
    testid: string;
    /** What it belongs to (a round): a new one stops the reading, even with the same text. */
    turn?: unknown;
    /** `bubble`: a speech bubble (a customer); `plain`: no frame until it speaks (a story in a card). */
    look?: 'bubble' | 'plain';
    children: Snippet;
  }

  let { text, testid, turn, look = 'plain', children }: Props = $props();

  const textReader = reader<'text'>(destroySignal());

  function read() {
    void textReader.read('text', [(signal) => speakText(text, 'cs', signal)]);
  }

  // A new text or turn (the next customer): the old one is not read on.
  $effect(() => {
    void text;
    void turn;
    return () => textReader.stop();
  });
</script>

<button
  type="button"
  class="read-aloud {look}"
  class:speaking={textReader.isReading('text')}
  data-testid={testid}
  data-speaking={textReader.isReading('text')}
  onclick={read}
>
  <span class="content">{@render children()}</span>
  <span class="speaker" aria-hidden="true">🔊</span>
  <span class="sr-only">(přečíst nahlas)</span>
</button>

<style>
  .read-aloud {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 48px;
    padding: 8px 12px;
    border: 2px solid transparent;
    border-radius: var(--radius-md);
    background: none;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
    transition:
      border-color 0.2s,
      background 0.2s;
  }
  .read-aloud.bubble {
    border-color: var(--border);
    border-radius: 16px 16px 16px 4px;
    background: var(--card);
    box-shadow: var(--shadow-sm);
  }

  /* Being read: the purple speaking look of every game (the pulse stops with reduced motion). */

  .content {
    flex: 1;
    min-width: 0;
  }

  .speaker {
    flex-shrink: 0;
    font-size: 1.4rem;
    line-height: 1;
    opacity: 0.9;
  }
</style>
