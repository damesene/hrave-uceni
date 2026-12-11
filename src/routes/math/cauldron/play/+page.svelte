<script lang="ts">
  import CauldronGame from '#lib/components/CauldronGame.svelte';
  import { mathCauldronMax, mathCauldronCount, mathCauldronIngFilter } from '#lib/stores/math.js';
</script>

<CauldronGame
  maxNum={$mathCauldronMax}
  count={$mathCauldronCount}
  ingFilter={$mathCauldronIngFilter as 0 | 2 | 3 | 4}
/>
