<script lang="ts">
  import { goto } from '$app/navigation';
  import Learn from '#lib/components/Learn.svelte';
  import MemoryChain from '#lib/components/MemoryChain.svelte';
  import Pexeso from '#lib/components/Pexeso.svelte';
  import Quiz from '#lib/components/Quiz.svelte';
  import SpeechRecognition from '#lib/components/SpeechRecognition.svelte';
  import TrueFalse from '#lib/components/TrueFalse.svelte';
  import type { GameResult } from '#lib/results.js';
  import { assertNever } from '#lib/utils.js';
  import { routes } from '#lib/routes.js';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  // Read once per game: a game starts from its props and never restarts on a settings change.
  const settings = $derived(subjectSettings(data.grade, 'english'));

  const onfinish = (result: GameResult) =>
    goto(routes.english.results(data.grade, data.wordSetId, result, data.game));
</script>

<!-- Each game has its own branch, so a switch remounts it anyway; the key keeps
     that true if two games ever share a component (plan 4.4). -->
{#key data.game}
  {#if data.game === 'learn'}
    <Learn words={data.words} wordSet={data.wordSetId} />
  {:else if data.game === 'pexeso'}
    <Pexeso
      words={data.words}
      wordSet={data.wordSetId}
      pairs={settings.get('max-pexeso')}
      {onfinish}
    />
  {:else if data.game === 'quiz'}
    <Quiz
      words={data.words}
      wordSet={data.wordSetId}
      maxWords={settings.get('max-game')}
      {onfinish}
    />
  {:else if data.game === 'truefalse'}
    <TrueFalse
      words={data.words}
      wordSet={data.wordSetId}
      maxWords={settings.get('max-game')}
      {onfinish}
    />
  {:else if data.game === 'chain'}
    <MemoryChain
      words={data.words}
      wordSet={data.wordSetId}
      cards={settings.get('max-chain')}
      {onfinish}
    />
  {:else if data.game === 'speech'}
    <SpeechRecognition
      words={data.words}
      wordSet={data.wordSetId}
      dictionary={data.dictionary}
      maxWords={settings.get('max-game')}
      {onfinish}
    />
  {:else}
    <!-- A game slug without a branch is a type error here. -->
    {assertNever(data.game)}
  {/if}
{/key}
