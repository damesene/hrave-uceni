<script lang="ts">
  interface Props {
    onclick: () => void;
    label?: string;
  }

  let { onclick, label = 'Klikni pro přehrání' }: Props = $props();
</script>

<button class="sound-btn" {onclick} title="Přehrát znovu">🔊</button>
<div class="sound-label">{label}</div>

<style>
  .sound-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 56px;
    border: none;
    border-radius: 50%;
    background: linear-gradient(135deg, var(--blue), var(--purple));
    color: white;
    font-size: 1.7rem;
    cursor: pointer;
    box-shadow: 0 4px 16px rgba(96, 165, 250, 0.35);
    transition: all 0.2s;
    margin: 10px auto 4px;
    animation: pulse 2s ease-in-out infinite;
  }

  .sound-btn:hover  { transform: scale(1.1); box-shadow: 0 6px 24px rgba(96, 165, 250, 0.5); }
  .sound-btn:active { transform: scale(0.92); }

  .sound-label {
    font-family: 'Nunito', sans-serif;
    font-size: 0.8rem;
    color: var(--text-light);
    text-align: center;
    margin-bottom: 6px;
  }

  @media (max-width: 500px) {
    .sound-btn { width: 48px; height: 48px; font-size: 1.4rem; }
  }
</style>
