<script lang="ts">
  import { speakCz, cancelSpeech } from '$lib/speech/tts';
  import { goto } from '$app/navigation';
  import { appUrl } from '$lib/stores/game';
  import Confetti from './Confetti.svelte';
  import { onMount, onDestroy } from 'svelte';

  interface Props {
    correct: number;
    total: number;
    categoryId: string;
  }

  let { correct, total, categoryId }: Props = $props();

  onDestroy(cancelSpeech);

  const tiers = [
    { min: 0.9, emoji: '🏆', title: 'Skvělé!',      stars: '⭐⭐⭐', speech: 'Skvělé! Jsi šampion!',             suffix: 'Jsi šampion!' },
    { min: 0.6, emoji: '😊', title: 'Dobrá práce!',  stars: '⭐⭐',   speech: 'Dobrá práce! Ještě trochu trénuj!', suffix: 'Ještě trochu trénuj!' },
    { min: 0,   emoji: '💪', title: 'Nevzdávej to!', stars: '⭐',     speech: 'Nevzdávej to! Zkus to znovu!',      suffix: 'Zkus to znovu!' },
  ] as const;

  const pct  = $derived(correct / total);
  const tier = $derived(tiers.find(t => pct >= t.min)!);
  const text = $derived(`Správně ${correct} z ${total}. ${tier.suffix}`);

  onMount(() => speakCz(tier.speech));
</script>

{#if pct >= 0.9}
  <Confetti />
{/if}

<div class="results">
  <div class="results-emoji">{tier.emoji}</div>
  <h2>{tier.title}</h2>
  <div class="stars-display">{tier.stars}</div>
  <p>{text}</p>
  <div class="btn-row">
    <button class="btn-primary" onclick={() => goto(appUrl(categoryId))}>🏠 Menu</button>
  </div>
</div>

<style>
  .results {
    text-align: center;
    animation: slideUp 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .results-emoji { font-size: 5rem; margin-bottom: 10px; }
  .results h2    { font-family: 'Baloo 2', sans-serif; font-size: 2rem; color: var(--text); }
  .results p     { font-size: 1.1rem; color: var(--text-light); margin: 8px 0 20px; }
  .stars-display { font-size: 3rem; letter-spacing: 8px; margin: 10px 0 20px; }

  .btn-row { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }

  .btn-primary {
    padding: 14px 32px; border: none; border-radius: 50px;
    font-family: 'Baloo 2', sans-serif; font-size: 1.1rem; font-weight: 600;
    color: white; cursor: pointer; transition: all 0.2s;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
    background: linear-gradient(135deg, var(--secondary), var(--green));
  }

  .btn-primary:hover  { transform: translateY(-2px); box-shadow: 0 6px 24px rgba(0, 0, 0, 0.15); }
  .btn-primary:active { transform: scale(0.96); }
</style>
