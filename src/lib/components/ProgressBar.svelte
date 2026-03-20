<script lang="ts">
  interface Props {
    /** Progress value between 0 and 1 */
    value: number;
  }

  let { value }: Props = $props();
</script>

<div class="progress-wrap">
  <div class="progress-fill" style="width: {value * 100}%"></div>
</div>

<style>
  .progress-wrap {
    background: var(--border);
    border-radius: 50px;
    height: 14px;
    overflow: hidden;
    margin-bottom: 20px;
    box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.06);
    width: 100%;
  }

  .progress-fill {
    height: 100%;
    border-radius: 50px;
    background: linear-gradient(90deg, var(--secondary), var(--green));
    transition: width 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
  }
</style>
