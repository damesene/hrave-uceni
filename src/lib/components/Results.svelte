<script lang="ts">
  import { speak, cancelSpeech } from '#lib/speech/tts.js';
  import { goto } from '$app/navigation';
  import { appUrl } from '#lib/stores/game.js';
  import {
    scoring,
    scoreScoring,
    getTimeTier,
    getScoreTier,
    type ScoringMode,
  } from '#lib/data/scoring.js';
  import Confetti from './Confetti.svelte';
  import { onMount, onDestroy } from 'svelte';

  interface Props {
    correct: number;
    total: number;
    categoryId: string;
    time?: number;
    mode?: ScoringMode;
  }

  let { correct, total, categoryId, time, mode = 'score' }: Props = $props();

  onDestroy(cancelSpeech);

  const config = $derived(scoring[mode]);

  const tier = $derived(
    config.type === 'time' && time !== undefined
      ? getTimeTier(config, time, total)
      : config.type === 'score'
        ? getScoreTier(config, correct / total)
        : getScoreTier(scoreScoring, correct / total),
  );

  const timeDisplay = $derived(
    time !== undefined ? `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}` : '',
  );

  const text = $derived(
    config.type === 'time' && time !== undefined
      ? `${config.resultText(correct, total)} za ${timeDisplay}. ${tier.suffix}`
      : `Správně ${correct} z ${total}. ${tier.suffix}`,
  );

  const showConfetti = $derived(tier.emoji === '🥇');

  onMount(() => speak(tier.sound));
</script>

{#if showConfetti}
  <Confetti />
{/if}

<div class="results" data-testid="results">
  <div class="results-emoji" data-testid="results-medal">{tier.emoji}</div>
  <h2>{tier.title}</h2>
  <div class="stars-display">{tier.stars}</div>
  <p data-testid="results-text">{text}</p>
  <div class="btn-row">
    <button class="btn-primary" data-testid="results-menu" onclick={() => goto(appUrl(categoryId))}>
      🏠 Menu
    </button>
  </div>
</div>

<style>
  .results {
    text-align: center;
    animation: slideUp 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .results-emoji {
    font-size: 5rem;
    margin-bottom: 10px;
  }
  .results h2 {
    font-family: 'Baloo 2', sans-serif;
    font-size: 2rem;
    color: var(--text);
  }
  .results p {
    font-size: 1.1rem;
    color: var(--text-light);
    margin: 8px 0 20px;
  }
  .stars-display {
    font-size: 3rem;
    letter-spacing: 8px;
    margin: 10px 0 20px;
  }

  .btn-row {
    display: flex;
    gap: 10px;
    justify-content: center;
    flex-wrap: wrap;
  }

  .btn-primary {
    padding: 14px 32px;
    border: none;
    border-radius: 50px;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
    font-weight: 600;
    color: white;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
    background: linear-gradient(135deg, var(--secondary), var(--green));
  }

  .btn-primary:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.15);
  }
  .btn-primary:active {
    transform: scale(0.96);
  }
</style>
