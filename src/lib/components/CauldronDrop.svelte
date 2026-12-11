<script lang="ts">
  interface Props {
    /** The ingredient falling into the liquid. */
    emoji: string;
  }
  let { emoji }: Props = $props();
</script>

<!-- Positioned over the cauldron opening; remount it to drop again. -->
<div class="drop-emoji">{emoji}</div>
<div class="drop-splash"></div>

<style>
  /* Ingredient drop animation */
  .drop-emoji {
    position: absolute;
    left: 50%;
    top: 50%;
    font-size: 2.4rem;
    pointer-events: none;
    z-index: 10;
    animation: emojiDrop 0.52s ease-in forwards;
  }
  @keyframes emojiDrop {
    0% {
      transform: translate(-50%, -95px) scale(1.5);
      opacity: 1;
    }
    55% {
      transform: translate(-50%, -10px) scale(1.05);
      opacity: 1;
    }
    78% {
      transform: translate(-50%, 0px) scale(0.5);
      opacity: 0.65;
    }
    100% {
      transform: translate(-50%, 8px) scale(0);
      opacity: 0;
    }
  }
  .drop-splash {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 6px;
    height: 4px;
    border-radius: 50%;
    border: 2.5px solid rgba(255, 255, 255, 0.85);
    pointer-events: none;
    z-index: 9;
    opacity: 0;
    animation: splashRipple 0.38s ease-out 0.3s forwards;
  }
  @keyframes splashRipple {
    0% {
      transform: translate(-50%, -50%) scale(0);
      opacity: 0.9;
    }
    100% {
      transform: translate(-50%, -50%) scale(20);
      opacity: 0;
    }
  }
</style>
