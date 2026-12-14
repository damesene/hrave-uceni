<svelte:options namespace="svg" />

<script lang="ts">
  /** Home: the cosy nest, bigger, lined with moss and leaves, a blanket over its rim. */
  let { part }: { part: 'back' | 'front' } = $props();
</script>

{#if part === 'back'}
  {#each [[60, 30, -20], [170, 36, 10], [300, 30, -10], [360, 34, 20]] as [x, y, r] (x)}
    <path d="M{x} {y}q-14 20 0 34q14-14 0-34Z" fill="#16a34a" transform="rotate({r} {x} {y})" />
  {/each}
  <ellipse cx="200" cy="214" rx="82" ry="15" fill="#713f12" />
  <ellipse cx="200" cy="210" rx="74" ry="9" fill="#65a30d" />
{:else}
  <path d="M118 210Q122 264 200 266Q278 264 282 210Q200 236 118 210Z" fill="#a16207" />
  <path
    d="M130 226Q200 248 270 226M138 242Q200 260 262 242M150 216l18 36M236 226l14 26"
    stroke="#854d0e"
    stroke-width="3"
    fill="none"
    stroke-linecap="round"
  />
  <path
    d="M118 210Q200 236 282 210Q284 222 276 226Q200 248 124 226Q116 222 118 210Z"
    fill="#84cc16"
  />
  <path d="M150 222L160 244L176 228ZM226 230L240 248L250 228Z" fill="#f87171" />
  <path d="M112 214q-16 -6 -18 8q12 4 18 -8ZM288 214q16 -6 18 8q-12 4 -18 -8Z" fill="#f59e0b" />
{/if}
