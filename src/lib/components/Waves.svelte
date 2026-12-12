<script lang="ts">
  interface Props {
    /**
     * Inside a subject shell the waves sit over the motif (both behind the
     * content, z-index -1, later in the page so above it); outside, over the sky.
     */
    over?: 'sky' | 'motif';
  }
  let { over = 'sky' }: Props = $props();
</script>

<div class="waves-container" class:over-motif={over === 'motif'} data-testid="waves">
  <svg
    class="waves"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 1440 320"
    preserveAspectRatio="none"
  >
    <path
      class="wave wave1"
      d="M0,192 C120,230 240,150 360,192 C480,234 600,150 720,192 C840,234 960,150 1080,192 C1200,234 1320,150 1440,192 L1440,320 L0,320 Z"
    />
    <path
      class="wave wave2"
      d="M0,224 C160,260 280,190 440,224 C600,258 720,190 880,224 C1040,258 1160,190 1320,224 C1380,240 1420,235 1440,230 L1440,320 L0,320 Z"
    />
    <path
      class="wave wave3"
      d="M0,256 C200,285 320,230 500,256 C680,282 800,230 980,256 C1160,282 1280,230 1440,256 L1440,320 L0,320 Z"
    />
    <path
      class="wave wave4"
      d="M0,280 C180,300 360,265 540,280 C720,295 900,265 1080,280 C1260,295 1380,270 1440,275 L1440,320 L0,320 Z"
    />
  </svg>
</div>

<style>
  .waves-container {
    position: fixed;
    bottom: 0;
    left: 0;
    width: 100%;
    height: 280px;
    pointer-events: none;
    z-index: 0;
    overflow: hidden;
  }
  .waves-container.over-motif {
    z-index: -1;
  }

  .waves {
    width: 200%;
    height: 100%;
    display: block;
  }

  /*
   * Translucent layers, no blur: back to front each covers a little more
   * (alpha .12, .2, .32, .5 in global.css, colours chosen so the stacked bands
   * look as before), so the motif behind fades out layer by layer.
   */
  .wave1 {
    fill: var(--wave-1, rgba(89, 153, 250, 0.12));
    animation: waveMove1 16s ease-in-out infinite;
  }

  .wave2 {
    fill: var(--wave-2, rgba(62, 191, 248, 0.2));
    animation: waveMove2 12s ease-in-out infinite;
  }

  .wave3 {
    fill: var(--wave-3, rgba(90, 175, 249, 0.32));
    animation: waveMove3 14s ease-in-out infinite;
  }

  .wave4 {
    fill: var(--wave-4, rgba(100, 181, 250, 0.5));
    animation: waveMove4 10s ease-in-out infinite;
  }

  @keyframes waveMove1 {
    0%,
    100% {
      transform: translateX(0);
    }
    50% {
      transform: translateX(-25%);
    }
  }

  @keyframes waveMove2 {
    0%,
    100% {
      transform: translateX(-10%);
    }
    50% {
      transform: translateX(-35%);
    }
  }

  @keyframes waveMove3 {
    0%,
    100% {
      transform: translateX(-5%);
    }
    50% {
      transform: translateX(-20%);
    }
  }

  @keyframes waveMove4 {
    0%,
    100% {
      transform: translateX(-15%);
    }
    50% {
      transform: translateX(-30%);
    }
  }

  @media (max-width: 500px) {
    .waves-container {
      height: 220px;
    }
  }
</style>
