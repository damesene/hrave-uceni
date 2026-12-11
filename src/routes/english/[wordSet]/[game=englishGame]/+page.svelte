<script lang="ts">
  import { goto } from '$app/navigation';
  import Learn from '#lib/components/Learn.svelte';
  import MemoryChain from '#lib/components/MemoryChain.svelte';
  import Pexeso from '#lib/components/Pexeso.svelte';
  import Quiz from '#lib/components/Quiz.svelte';
  import SpeechRecognition from '#lib/components/SpeechRecognition.svelte';
  import TrueFalse from '#lib/components/TrueFalse.svelte';
  import type { GameResult } from '#lib/results.js';
  import { GRADE, routes } from '#lib/routes.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  const onfinish = (result: GameResult) =>
    goto(routes.english.results(GRADE, data.wordSetId, result));
</script>

<!-- Each game has its own branch, so a switch remounts it anyway; the key keeps
     that true if two games ever share a component (plan 4.4). -->
{#key data.game}
  {#if data.game === 'learn'}
    <Learn words={data.words} />
  {:else if data.game === 'pexeso'}
    <Pexeso words={data.words} {onfinish} />
  {:else if data.game === 'quiz'}
    <Quiz words={data.words} {onfinish} />
  {:else if data.game === 'truefalse'}
    <TrueFalse words={data.words} {onfinish} />
  {:else if data.game === 'chain'}
    <MemoryChain words={data.words} {onfinish} />
  {:else}
    <SpeechRecognition words={data.words} dictionary={data.dictionary} {onfinish} />
  {/if}
{/key}
