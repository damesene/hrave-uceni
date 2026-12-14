<svelte:options namespace="svg" />

<script lang="ts">
  /** Home: the plain nest. `back` behind the owl, `front` over its feet. */
  let { part }: { part: 'back' | 'front' } = $props();
</script>

{#if part === 'back'}
  <ellipse cx="200" cy="216" rx="70" ry="13" fill="#713f12" />
{:else}
  <path d="M130 212Q134 258 200 260Q266 258 270 212Q200 234 130 212Z" fill="#a16207" />
  <path
    d="M140 226Q200 244 262 226M146 240Q200 254 254 240M150 218l20 30M190 232l-8 24M228 230l14 24"
    stroke="#854d0e"
    stroke-width="3"
    fill="none"
    stroke-linecap="round"
  />
{/if}
