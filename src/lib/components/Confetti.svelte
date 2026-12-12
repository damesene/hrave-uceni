<script lang="ts">
  import { onMount, onDestroy } from 'svelte';

  const COLORS = [
    '#FF6B6B',
    '#4ECDC4',
    '#FFE66D',
    '#A78BFA',
    '#60A5FA',
    '#34D399',
    '#FB923C',
    '#F472B6',
  ];
  const PARTICLE_COUNT = 40;

  let pieces: HTMLDivElement[] = [];
  let anchor: HTMLSpanElement;

  onMount(() => {
    /*
     * Into the subject shell (its own stacking context), under its sticky header:
     * appended to <body> the pieces fell over the header. Not inside a glass card
     * either: its backdrop-filter would hold position: fixed to the card.
     */
    const host = anchor.closest('.app') ?? document.body;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const el = document.createElement('div');
      el.className = 'confetti-piece';
      el.style.left = `${Math.random() * 100}vw`;
      el.style.top = '-10px';
      el.style.background = COLORS[Math.floor(Math.random() * COLORS.length)];
      el.style.animationDelay = `${Math.random() * 0.6}s`;
      el.style.animationDuration = `${1.5 + Math.random()}s`;
      host.appendChild(el);
      pieces.push(el);
    }
  });

  onDestroy(() => {
    pieces.forEach((el) => el.remove());
    pieces = [];
  });
</script>

<span bind:this={anchor} hidden></span>

<style>
  :global(.confetti-piece) {
    position: fixed;
    /* Below the header (z-index 100 in the same shell). */
    z-index: 50;
    width: 10px;
    height: 10px;
    border-radius: 2px;
    animation: confettiFall 2s ease-in forwards;
    pointer-events: none;
  }
</style>
