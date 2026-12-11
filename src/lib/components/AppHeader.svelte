<script lang="ts">
  import type { ResolvedPathname } from '$app/types';
  import { formatTimer, timer } from '#lib/state/timer.svelte.js';

  interface Props {
    /** Subject title, e.g. "🌎 Angličtina"; "hravě" is appended. */
    title: string;
    /** Category or section line under the title; empty hides it (keeping the height). */
    subtitle?: string;
    /** Where the back button leads (from `load` data). */
    back: ResolvedPathname;
    /** True on the subject's start page, where back means home. */
    home: boolean;
  }

  let { title, subtitle = '', back, home }: Props = $props();
</script>

<header class="sticky-header">
  <a class="btn-back" data-testid="header-back" href={back}>{home ? '🏠 Domů' : '⬅ Zpět'}</a>
  <div class="header-center">
    <h1 data-testid="header-title">{title} <span>hravě</span></h1>
    <div
      class="header-sub"
      data-testid="header-subtitle"
      class:visible={!!subtitle}
      class:with-timer={timer.visible}
    >
      {subtitle}
    </div>
  </div>
  {#if timer.visible}
    <div class="timer" data-testid="header-timer">
      {#if timer.icon}<span class="timer-icon">{timer.icon}</span>{/if}
      <span class="timer-display">⏱ {formatTimer(timer.seconds)}</span>
    </div>
  {/if}
</header>

<style>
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
    text-decoration: none;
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

  .timer {
    position: absolute;
    right: 60px;
    display: flex;
    align-items: center;
    gap: 4px;
    font-family: 'Baloo 2', sans-serif;
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--text-light);
    white-space: nowrap;
  }

  .timer-icon {
    font-size: 1.1rem;
  }
  .timer-display {
    font-variant-numeric: tabular-nums;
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
    .timer {
      font-size: 0.75rem;
      right: 52px;
    }
    /* Clear of the back button (and the timer in a game): a long line ends in "…". */
    .header-sub {
      max-width: calc(100vw - 160px);
      margin: 0 auto;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .header-sub.with-timer {
      max-width: calc(100vw - 256px);
    }
  }
</style>
