<script lang="ts">
  import TrainGame from '$lib/components/TrainGame.svelte';
  import { mathTrainMax, mathTrainMin, mathTrainCount } from '$lib/stores/math';
</script>

<TrainGame minNum={$mathTrainMin} maxNum={$mathTrainMax} count={$mathTrainCount} />
