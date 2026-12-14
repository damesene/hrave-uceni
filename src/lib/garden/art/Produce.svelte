<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * One piece of produce around (0, 0), about 24 units across: the one
   * picture of each produce everywhere (on the plant, the basket, buttons,
   * wishes, the album). `produce.test.ts` fails on a produce without its branch.
   */
  let { id }: { id: string } = $props();
</script>

{#if id === 'cherry'}
  <path d="M-4 -2Q0 -16 8 -18M5 -1Q4 -12 8 -18" stroke="#3f6212" stroke-width="2" fill="none" />
  <circle cx="-5" cy="3" r="7" fill="#be123c" />
  <circle cx="6" cy="4" r="7" fill="#e11d48" />
  <circle cx="-7" cy="1" r="2" fill="#fecdd3" />
{:else if id === 'carrot'}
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
{:else if id === 'rosehip'}
  <ellipse cx="0" cy="2" rx="7" ry="9" fill="#dc2626" />
  <path d="M-4 -7L0 -11L4 -7" stroke="#3f6212" stroke-width="2" fill="none" />
  <ellipse cx="-3" cy="-1" rx="2" ry="3" fill="#fecaca" />
{:else if id === 'blueberry' || id === 'currant'}
  <circle cx="-5" cy="2" r="6" fill={id === 'blueberry' ? '#4338ca' : '#be123c'} />
  <circle cx="5" cy="3" r="6" fill={id === 'blueberry' ? '#3730a3' : '#e11d48'} />
  <circle cx="0" cy="-5" r="6" fill={id === 'blueberry' ? '#4f46e5' : '#f43f5e'} />
{:else if id === 'pear'}
  <path
    d="M0 -10Q5 -10 5 -3Q10 4 8 9Q4 13 0 13Q-4 13 -8 9Q-10 4 -5 -3Q-5 -10 0 -10Z"
    fill="#a3e635"
  />
  <path d="M0 -10V-15" stroke="#78350f" stroke-width="2" />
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
