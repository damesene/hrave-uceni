<svelte:options namespace="svg" />

<!-- Nest (slot head): a straw hat with a red band and a daisy. -->
<ellipse cx="0" cy="6" rx="54" ry="10" fill="#f59e0b" />
<path d="M-27 6Q-29 -26 0 -26Q29 -26 27 6Z" fill="#fbbf24" />
<path d="M-28 -2Q0 3 28 -2V5Q0 10 -28 5Z" fill="#ef4444" />
<g transform="translate(17 0)">
  {#each [0, 72, 144, 216, 288] as a (a)}
    <ellipse cx="0" cy="-5" rx="3" ry="5" fill="#fff" transform="rotate({a})" />
  {/each}
  <circle r="3" fill="#facc15" />
</g>
