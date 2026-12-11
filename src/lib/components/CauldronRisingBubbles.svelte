<script lang="ts">
  interface Props {
    /** The liquid colour; the bubbles are made of it. */
    color: string;
  }
  let { color }: Props = $props();
</script>

<div class="rise-area">
  <span class="rise-bubble rb1" style="background-color: {color}"></span>
  <span class="rise-bubble rb2" style="background-color: {color}"></span>
  <span class="rise-bubble rb3" style="background-color: {color}"></span>
</div>

<style>
  /* Rising bubbles: emerge from inside the cauldron, overlap the rim, rise above */
  .rise-area {
    width: 80px;
    height: 32px;
    position: relative;
    margin-bottom: -2px;
    z-index: 10;
    pointer-events: none;
  }
  .rise-bubble {
    position: absolute;
    border-radius: 50%;
    opacity: 0;
    animation: bubbleRise 2.4s ease-in infinite;
    box-shadow:
      inset -2px -2px 4px rgba(0, 0, 0, 0.2),
      inset 2px 2px 4px rgba(255, 255, 255, 0.4);
  }
  .rb1 {
    left: 14px;
    bottom: 0;
    width: 10px;
    height: 10px;
    animation-delay: 0s;
  }
  .rb2 {
    left: 36px;
    bottom: 0;
    width: 14px;
    height: 14px;
    animation-delay: 0.7s;
  }
  .rb3 {
    left: 58px;
    bottom: 0;
    width: 8px;
    height: 8px;
    animation-delay: 1.4s;
  }
  @keyframes bubbleRise {
    0% {
      opacity: 0;
      transform: translateY(38px) scale(0.5);
    }
    20% {
      opacity: 0.55;
      transform: translateY(18px) scale(1);
    }
    55% {
      opacity: 0.5;
      transform: translateY(-5px) scale(1.05);
    }
    100% {
      opacity: 0;
      transform: translateY(-26px) scale(1.1);
    }
  }
</style>
