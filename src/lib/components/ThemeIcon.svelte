<script lang="ts" module>
  export type ThemeIconKind = 'auto' | 'morning' | 'afternoon' | 'evening' | 'night';
</script>

<script lang="ts">
  /**
   * The theme picker's icons, drawn as one set (round, 64x64, the same rim) so
   * they look alike on every device, unlike emoji. Fixed colours: an
   * illustration (tokens.test.ts allowlist). Size it with CSS.
   */
  let { kind }: { kind: ThemeIconKind } = $props();

  /** A clip id of its own, so several icons on one page never share one. */
  const uid = $props.id();
  const clip = `theme-icon-${uid}`;
</script>

<svg
  class="theme-icon"
  data-kind={kind}
  viewBox="0 0 64 64"
  aria-hidden="true"
  focusable="false"
  xmlns="http://www.w3.org/2000/svg"
>
  <defs>
    <clipPath id={clip}><circle cx="32" cy="32" r="30" /></clipPath>
  </defs>
  <g clip-path="url(#{clip})">
    {#if kind === 'auto'}
      <rect width="64" height="64" fill="#7dd3fc" />
      <path d="M32 0H64V64H32Z" fill="#1e3a8a" />
      <circle cx="20" cy="30" r="9" fill="#fbbf24" />
      <path d="M47 22a9 9 0 1 0 6 15a7 7 0 1 1-6-15z" fill="#fef3c7" />
      <circle cx="52" cy="18" r="1.6" fill="#fff" />
    {:else if kind === 'morning'}
      <rect width="64" height="64" fill="#fde7c3" />
      <rect y="0" width="64" height="40" fill="#fbcfe8" opacity=".55" />
      <g stroke="#f59e0b" stroke-width="3" stroke-linecap="round">
        <path d="M32 14v6M16 22l4 4M48 22l-4 4M10 36h6M48 36h6" />
      </g>
      <circle cx="32" cy="40" r="12" fill="#fbbf24" />
      <rect y="40" width="64" height="24" fill="#86efac" />
      <path d="M0 40h64" stroke="#16a34a" stroke-width="2" />
    {:else if kind === 'afternoon'}
      <rect width="64" height="64" fill="#7dd3fc" />
      <g stroke="#f59e0b" stroke-width="3.5" stroke-linecap="round">
        <path d="M32 8v7M32 49v7M8 32h7M49 32h7M15 15l5 5M44 44l5 5M49 15l-5 5M20 44l-5 5" />
      </g>
      <circle cx="32" cy="32" r="12" fill="#fbbf24" />
    {:else if kind === 'evening'}
      <rect width="64" height="64" fill="#fb923c" />
      <rect width="64" height="26" fill="#a855f7" opacity=".55" />
      <rect y="20" width="64" height="16" fill="#f472b6" opacity=".45" />
      <circle cx="32" cy="44" r="16" fill="#dc2626" />
      <rect y="44" width="64" height="20" fill="#7c2d12" />
      <path d="M14 50h14M36 55h16" stroke="#fdba74" stroke-width="2" stroke-linecap="round" />
    {:else}
      <rect width="64" height="64" fill="#1e1b4b" />
      <path d="M38 14a18 18 0 1 0 12 30a14 14 0 1 1-12-30z" fill="#fde68a" />
      <path d="M18 16l1.5 3.5 3.5 1.5-3.5 1.5L18 26l-1.5-3.5L13 21l3.5-1.5z" fill="#fff" />
      <circle cx="16" cy="40" r="1.8" fill="#fff" />
      <circle cx="50" cy="16" r="1.4" fill="#fff" />
    {/if}
  </g>
  {#if kind === 'night'}
    <circle cx="32" cy="32" r="30" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="2" />
  {:else}
    <circle
      cx="32"
      cy="32"
      r="30"
      fill="none"
      stroke="#0f172a"
      stroke-opacity=".15"
      stroke-width="2"
    />
  {/if}
</svg>

<style>
  .theme-icon {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
