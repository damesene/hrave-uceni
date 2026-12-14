<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * One piece of produce around (0, 0), about 24 units across: the one
   * picture of each produce everywhere (on the plant, the basket, buttons,
   * wishes, the album). `produce.test.ts` fails on a produce without its branch.
   */
  let { id }: { id: string } = $props();
</script>

{#if id === 'carrot'}
  <path
    d="M-3 -10Q-8 -20 -4 -22M0 -10Q0 -22 4 -22M3 -10Q8 -18 9 -20"
    stroke="#4d9a3a"
    stroke-width="3"
    fill="none"
    stroke-linecap="round"
  />
  <path d="M-7 -10H7L1 14Q0 16 -1 14Z" fill="#ea580c" />
  <path d="M-4 -4H1M-2 3H2" stroke="#c2410c" stroke-width="1.5" stroke-linecap="round" />
{:else if id === 'sunflower-seeds'}
  <ellipse cx="0" cy="0" rx="10" ry="10" fill="#7c4a1e" />
  <path
    d="M-6 -4L-3 -7M1 -7L4 -4M-7 2L-4 -1M2 0L5 3M-3 5L0 8"
    stroke="#fde68a"
    stroke-width="2"
    stroke-linecap="round"
  />
{:else if id === 'hazelnut'}
  <ellipse cx="0" cy="3" rx="8" ry="9" fill="#a16207" />
  <path d="M-10 -2Q-6 -12 0 -10Q6 -12 10 -2Q0 -6 -10 -2Z" fill="#65a30d" />
  <ellipse cx="-3" cy="2" rx="2" ry="3" fill="#ca8a04" />
{:else if id === 'currant'}
  <path d="M0 -12Q-2 -6 -4 -2M0 -12Q3 -6 5 -1" stroke="#3f6212" stroke-width="1.6" fill="none" />
  <circle cx="-5" cy="2" r="6" fill="#be123c" />
  <circle cx="5" cy="3" r="6" fill="#e11d48" />
  <circle cx="0" cy="9" r="6" fill="#f43f5e" />
  <circle cx="-6" cy="0" r="1.6" fill="#fecdd3" />
{:else if id === 'lettuce'}
  <ellipse cx="-6" cy="4" rx="8" ry="7" fill="#4d9a3a" />
  <ellipse cx="6" cy="4" rx="8" ry="7" fill="#4d9a3a" />
  <ellipse cx="0" cy="0" rx="9" ry="9" fill="#a3d977" />
  <path d="M-5 -1Q0 -6 5 -1M-6 5Q0 0 6 5" stroke="#4d9a3a" stroke-width="1.6" fill="none" />
{:else if id === 'grain'}
  <path d="M0 14V-14" stroke="#a16207" stroke-width="1.6" />
  {#each [-10, -3, 4] as y (y)}
    <ellipse cx="-4" cy={y} rx="3" ry="5" fill="#e9c46a" transform="rotate(-28 -4 {y})" />
    <ellipse cx="4" cy={y + 2} rx="3" ry="5" fill="#d4a94a" transform="rotate(28 4 {y + 2})" />
  {/each}
{:else if id === 'hay'}
  <ellipse cx="0" cy="6" rx="13" ry="8" fill="#c8b560" />
  <path
    d="M-12 6Q-6 -8 -2 -12M-6 8Q0 -6 4 -14M2 8Q6 -4 10 -10M-10 10Q2 4 12 8"
    stroke="#a18a3a"
    stroke-width="1.8"
    fill="none"
    stroke-linecap="round"
  />
{:else if id === 'leaves'}
  <path d="M-2 -12Q10 -10 8 2Q-4 4 -8 -6Q-6 -11 -2 -12Z" fill="#d97706" />
  <path d="M2 -2Q12 4 6 14Q-6 12 -6 4Q-2 -2 2 -2Z" fill="#b45309" />
  <path d="M-6 -8L6 0M-4 6L4 10" stroke="#7c2d12" stroke-width="1.2" />
{:else if id === 'strawberry'}
  <path d="M0 -7Q10 -8 9 2Q7 11 0 15Q-7 11 -9 2Q-10 -8 0 -7Z" fill="#e11d48" />
  <path d="M-7 -7L-2 -4L0 -10L2 -4L7 -7L4 -2H-4Z" fill="#4d9a3a" />
  <path
    d="M-4 2h.1M3 1h.1M0 7h.1M-3 9h.1M4 7h.1"
    stroke="#fde68a"
    stroke-width="2"
    stroke-linecap="round"
  />
{:else if id === 'apple'}
  <circle cx="0" cy="2" r="10" fill="#dc2626" />
  <path d="M0 -8V-13" stroke="#78350f" stroke-width="2" />
  <path d="M1 -11Q8 -16 10 -10Q4 -8 1 -11Z" fill="#4d9a3a" />
  <ellipse cx="-4" cy="-1" rx="2.5" ry="3.5" fill="#fecaca" />
{:else if id === 'honey'}
  <path d="M-9 -6Q-11 4 -8 10Q0 14 8 10Q11 4 9 -6Z" fill="#f59e0b" />
  <path d="M-10 -8H10V-4H-10Z" fill="#b45309" />
  <path d="M-8 -12Q0 -16 8 -12V-8H-8Z" fill="#fde68a" />
  <path d="M-6 -4Q-6 2 -3 3Q-1 2 -1 -4" fill="#fbbf24" />
  <ellipse cx="-4" cy="4" rx="1.5" ry="3" fill="#fef3c7" />
{/if}
