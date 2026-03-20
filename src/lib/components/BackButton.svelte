<script lang="ts">
  interface Props {
    onclick: () => void;
    label?: string;
  }

  let { onclick, label = '⬅ Zpět' }: Props = $props();
</script>

<button class="btn-back" {onclick}>{label}</button>

<style>
  .btn-back {
    padding: 10px 24px;
    border: none;
    border-radius: 50px;
    font-family: 'Baloo 2', sans-serif;
    font-size: 0.95rem;
    font-weight: 600;
    color: white;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
    background: linear-gradient(135deg, #94A3B8, #64748B);
    margin-bottom: 16px;
  }

  .btn-back:hover  { transform: translateY(-2px); box-shadow: 0 6px 24px rgba(0, 0, 0, 0.15); }
  .btn-back:active { transform: scale(0.96); }
</style>
