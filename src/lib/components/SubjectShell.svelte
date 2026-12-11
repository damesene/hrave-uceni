<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ResolvedPathname } from '$app/types';
  import AppHeader from '#lib/components/AppHeader.svelte';

  interface Props {
    title: string;
    subtitle?: string;
    back: ResolvedPathname;
    home: boolean;
    children: Snippet;
  }

  let { title, subtitle, back, home, children }: Props = $props();
</script>

<div class="app">
  <AppHeader {title} {subtitle} {back} {home} />
  <div class="content">
    {@render children()}
  </div>
</div>

<style>
  .app {
    position: relative;
    z-index: 1;
    max-width: 700px;
    margin: 0 auto;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .content {
    width: 100%;
    padding: 20px;
  }
</style>
