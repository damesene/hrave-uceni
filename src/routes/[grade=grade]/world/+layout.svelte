<script lang="ts">
  import SubjectLayout from '../SubjectLayout.svelte';
  import type { LayoutProps } from './$types';

  let { data, children }: LayoutProps = $props();
</script>

<svelte:head>
  <title>Prvouka hravě</title>
</svelte:head>

<SubjectLayout subject="world" grade={data.grade}>
  {@render children()}
</SubjectLayout>
