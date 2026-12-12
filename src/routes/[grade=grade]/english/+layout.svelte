<script lang="ts">
  import SubjectLayout from '../SubjectLayout.svelte';
  import type { LayoutProps } from './$types';

  let { data, children }: LayoutProps = $props();
</script>

<svelte:head>
  <title>Angličtina hravě: slovíčka pro děti</title>
</svelte:head>

<SubjectLayout subject="english" grade={data.grade}>
  {@render children()}
</SubjectLayout>
