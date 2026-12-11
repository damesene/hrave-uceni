<script lang="ts">
  import TrainGame from '#lib/components/TrainGame.svelte';
  import { mathTrainMax, mathTrainMin, mathTrainCount } from '#lib/stores/math.js';
</script>

<TrainGame minNum={$mathTrainMin} maxNum={$mathTrainMax} count={$mathTrainCount} />
