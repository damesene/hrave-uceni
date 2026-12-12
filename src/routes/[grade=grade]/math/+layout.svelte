<script lang="ts">
  import SubjectLayout from '../SubjectLayout.svelte';
  import type { LayoutProps } from './$types';

  let { data, children }: LayoutProps = $props();
</script>

<svelte:head>
  <title>Matematika hravě</title>
</svelte:head>

<SubjectLayout subject="math" grade={data.grade}>
  {@render children()}
</SubjectLayout>
