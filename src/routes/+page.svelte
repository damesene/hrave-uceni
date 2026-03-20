<script lang="ts">
  import { getVoiceInfo } from '$lib/speech/tts';

  let voiceInfo = $state(getVoiceInfo());

  $effect(() => {
    const interval = setInterval(() => {
      const info = getVoiceInfo();
      if (info) { voiceInfo = info; clearInterval(interval); }
    }, 500);
    return () => clearInterval(interval);
  });
</script>

<svelte:head>
  <title>Hravé učení</title>
</svelte:head>

<div class="landing">
  <h1>🎓 Hravé <span>učení</span></h1>
  <p class="subtitle">Vyber si, co chceš procvičovat:</p>

  <div class="sound-notice">
    🔊 <strong>Hra mluví!</strong> Zapni si zvuk — uslyšíš slova anglicky i česky.
    {#if voiceInfo}
      <br><span class="voice-info">EN: {voiceInfo.en} · CZ: {voiceInfo.cz}</span>
    {/if}
  </div>

  <div class="app-grid">
    <a class="app-card" href="/anglictina">
      <div class="app-card-icon">🇬🇧</div>
      <div class="app-card-name">Angličtina</div>
      <div class="app-card-desc">Slovíčka pro děti</div>
    </a>
  </div>
</div>

<style>
  .landing {
    max-width: 700px;
    margin: 0 auto;
    padding: 20px;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  h1 {
    font-family: 'Baloo 2', sans-serif;
    font-size: 2.4rem;
    color: var(--text);
    text-align: center;
    padding-top: 30px;
    line-height: 1.2;
  }

  h1 span { color: var(--primary); }

  .subtitle {
    font-size: 1.1rem;
    color: var(--text-light);
    margin-top: 6px;
    margin-bottom: 24px;
    text-align: center;
  }

  .sound-notice {
    background: linear-gradient(135deg, #EFF6FF, #F0F9FF);
    border: 2px solid var(--blue);
    border-radius: 16px;
    padding: 16px 20px;
    text-align: center;
    margin-bottom: 28px;
    font-family: 'Nunito', sans-serif;
    font-size: 0.95rem;
    color: var(--text);
    box-shadow: 0 4px 12px rgba(96, 165, 250, 0.15);
    width: 100%;
  }

  .sound-notice strong { color: var(--blue); }
  .voice-info { font-size: 0.8rem; opacity: 0.7; }

  .app-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 16px;
    width: 100%;
  }

  .app-card {
    background: var(--card);
    border: 3px solid var(--border);
    border-radius: 20px;
    padding: 32px 20px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
    text-decoration: none;
    color: inherit;
  }

  .app-card:hover {
    transform: translateY(-4px);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.12);
    border-color: var(--blue);
  }

  .app-card:active { transform: scale(0.96); }
  .app-card-icon { font-size: 3.5rem; margin-bottom: 10px; }
  .app-card-name { font-family: 'Baloo 2', sans-serif; font-size: 1.4rem; font-weight: 700; color: var(--text); }
  .app-card-desc { font-size: 0.9rem; color: var(--text-light); margin-top: 4px; }

  @media (max-width: 500px) {
    h1 { font-size: 1.8rem; }
    .app-card { padding: 24px 14px; }
    .app-card-icon { font-size: 2.8rem; }
  }
</style>
