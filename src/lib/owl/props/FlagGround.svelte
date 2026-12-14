<svelte:options namespace="svg" />

<script lang="ts">
  /** Unique on the page: the clip of the flag. */
  const uid = $props.id();
  /** The flag, waving away from the owl: the hoist at the pole on the right. */
  const FLAG = 'M0 -86Q-11 -92 -22 -86T-44 -86V-58Q-33 -64 -22 -58T0 -58Z';
</script>

<!-- English (slot ground), the subject marker: a small Union Jack on a stick planted in the grass by the left foot,
     so it stays whatever the owl wears. -->
<path
  d="M-12 0Q-8 -8 -4 0M3 0Q7 -9 11 0"
  stroke="#16a34a"
  stroke-width="3"
  fill="none"
  stroke-linecap="round"
/>
<path
  d="M0 0V-88"
  stroke-width="4.5"
  stroke-linecap="round"
  style="stroke: var(--icon-ink-brown, #92400e)"
/>
<circle cx="0" cy="-89" r="4" fill="#facc15" />
<clipPath id="{uid}-flag"><path d={FLAG} /></clipPath>
<g clip-path="url(#{uid}-flag)">
  <rect x="-44" y="-96" width="44" height="42" fill="#1e3a8a" />
  <path d="M0 -89L-44 -60M-44 -89L0 -55" stroke="#fff" stroke-width="7" />
  <path d="M0 -89L-44 -60M-44 -89L0 -55" stroke="#dc2626" stroke-width="2.4" />
  <path d="M-22 -96V-52M-44 -72H0" stroke="#fff" stroke-width="10" />
  <path d="M-22 -96V-52M-44 -72H0" stroke="#dc2626" stroke-width="5.5" />
</g>
