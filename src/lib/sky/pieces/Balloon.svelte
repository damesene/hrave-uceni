<svelte:options namespace="svg" />

<script lang="ts">
  /** One balloon on its string (piece units, radius 30 with the string), centred. */
  let { color }: { color: string } = $props();
</script>

<path
  d="M0 10 Q-4 20 2 30"
  fill="none"
  style="stroke: var(--icon-ink-steel, #475569)"
  stroke-width="1.5"
/>
<ellipse cy="-12" rx="14" ry="18" fill={color} />
<path d="M-2 6 L2 6 L0 11 Z" fill={color} />
<ellipse cx="-5" cy="-19" rx="3.5" ry="6" fill="#fff" opacity="0.45" />
