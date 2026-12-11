<script lang="ts">
  interface Props {
    name: string;
    emoji: string;
    line: string;
  }
  let { name, emoji, line }: Props = $props();
</script>

<div class="customer">
  <span class="cust-emoji">{emoji}</span>
  <div class="bubble">
    <span class="cust-name">{name}:</span>
    {line}
  </div>
</div>

<style>
  .customer {
    width: 100%;
    display: flex;
    align-items: flex-end;
    gap: 10px;
  }
  .cust-emoji {
    font-size: 2.4rem;
    line-height: 1;
    flex-shrink: 0;
  }
  .bubble {
    background: var(--card);
    border: 2px solid var(--border);
    border-radius: 16px 16px 16px 4px;
    padding: 9px 13px;
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--text);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
    line-height: 1.4;
  }
  .cust-name {
    font-family: 'Baloo 2', sans-serif;
    font-weight: 700;
    color: var(--purple);
    margin-right: 4px;
  }
</style>
