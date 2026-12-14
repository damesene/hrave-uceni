<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * A feeding bowl standing on (0, 0), about 70 × 30: the bowl by the fence
   * (blue enamel, for the hedgehog and the badger) or the squirrel's nut bowl
   * at the tree's foot (`wood`). With food poured in, a heap of it.
   */
  let { food = null, wood = false }: { food?: string | null; wood?: boolean } = $props();
  const HEAPS: Record<string, string[]> = {
    apple: ['#dc2626', '#fbbf24', '#ef4444', '#16a34a'],
    honey: ['#f59e0b', '#fbbf24', '#f59e0b', '#d97706'],
    acorns: ['#a16207', '#78350f', '#92400e', '#a16207'],
  };
  const heap = $derived(food ? (HEAPS[food] ?? ['#a16207']) : []);
</script>

<ellipse cx="0" cy="2" rx="40" ry="6" fill="#14532d" opacity="0.22" />
{#if heap.length}
  <path d="M-30 -22Q-34 -24 -18 -30Q0 -36 18 -30Q34 -24 30 -22Z" fill={heap[3] ?? heap[0]} />
  {#each [[-12, -28, 6], [6, -30, 5.5], [18, -26, 5], [-2, -25, 4.5]] as [x, y, r], i (i)}
    <circle cx={x} cy={y} {r} fill={heap[i % heap.length]} />
  {/each}
{/if}
{#if wood}
  <path d="M-34 -22H34L26 0H-26Z" fill="#a16207" />
  <path d="M-34 -22H34" stroke="#78350f" stroke-width="5" stroke-linecap="round" />
  <path d="M-22 -12h12M6 -8h14" stroke="#78350f" stroke-width="2.5" stroke-linecap="round" />
{:else}
  <path d="M-34 -22H34L26 0H-26Z" fill="#2563eb" />
  <path d="M-34 -22H34" stroke="#f8fafc" stroke-width="5" stroke-linecap="round" />
  <path d="M-20 -12h10M8 -8h12" stroke="#93c5fd" stroke-width="3" stroke-linecap="round" />
{/if}
