<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';

  let { children }: { children: Snippet } = $props();

  const SECTION_NAMES: Record<string, string> = {
    pyramids: '▲ Pyramidy',
    learn: '📖 Učení',
    cauldron: '🧙 Kotlík',
    train: '🚂 Vlak',
  };

  const TYPE_NAMES: Record<string, string> = {
    addition: 'Sčítací',
    subtraction: 'Odčítací',
  };

  const pathSegments = $derived($page.url.pathname.replace(/\/$/, '').split('/').filter(Boolean));
  const isRoot = $derived(pathSegments.length <= 1);

  const sectionName = $derived(
    pathSegments.length > 1 ? (SECTION_NAMES[pathSegments[1]] ?? '') : '',
  );
  const typeName = $derived(pathSegments.length > 2 ? (TYPE_NAMES[pathSegments[2]] ?? '') : '');

  function goBack() {
    if (isRoot) goto('/');
    else goto('/' + pathSegments.slice(0, -1).join('/'));
  }

  const backLabel = $derived(isRoot ? '🏠 Domů' : '⬅ Zpět');
</script>

<svelte:head>
  <title>Matematika hravě</title>
</svelte:head>

<div class="app">
  <header class="sticky-header">
    <button class="btn-back" data-testid="header-back" onclick={goBack}>{backLabel}</button>
    <div class="header-center">
      <h1 data-testid="header-title">🔢 Matematika <span>hravě</span></h1>
      <div class="header-sub" data-testid="header-subtitle" class:visible={!!sectionName}>
        {sectionName}{typeName ? ` — ${typeName}` : ''}
      </div>
    </div>
  </header>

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

  .sticky-header {
    position: sticky;
    top: 0;
    z-index: 100;
    width: 100vw;
    max-width: 100vw;
    height: 56px;
    background: var(--header-bg, rgba(255, 248, 231, 0.92));
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border-bottom: 2px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .header-center {
    text-align: center;
  }

  .header-center h1 {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.3rem;
    color: var(--text);
    line-height: 1.2;
  }

  .header-center h1 span {
    color: var(--primary);
  }

  .header-sub {
    font-family: 'Baloo 2', sans-serif;
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--text-light);
    line-height: 1.2;
    visibility: hidden;
  }

  .header-sub.visible {
    visibility: visible;
  }

  .btn-back {
    position: absolute;
    left: 16px;
    padding: 8px 16px;
    border: none;
    border-radius: 50px;
    font-family: 'Baloo 2', sans-serif;
    font-size: 0.85rem;
    font-weight: 600;
    color: white;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    background: linear-gradient(135deg, #94a3b8, #64748b);
    white-space: nowrap;
  }

  .btn-back:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
  }
  .btn-back:active {
    transform: scale(0.96);
  }

  .content {
    width: 100%;
    padding: 20px;
  }

  @media (max-width: 500px) {
    .header-center h1 {
      font-size: 1.1rem;
    }
    .btn-back {
      padding: 6px 12px;
      font-size: 0.8rem;
      left: 10px;
    }
  }
</style>
