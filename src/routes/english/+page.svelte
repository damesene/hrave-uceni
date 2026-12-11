<script lang="ts">
  import { categories } from '#lib/stores/game.js';
  import CategoryGrid from '#lib/components/CategoryGrid.svelte';
</script>

<CategoryGrid categories={$categories} />
