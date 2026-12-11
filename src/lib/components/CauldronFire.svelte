<!-- Stylized cartoon flames under the cauldron; the pot overlaps them. -->
<div class="fire">
  <div class="flame f1"><div class="inner"></div></div>
  <div class="flame f2"><div class="inner"></div></div>
  <div class="flame f3"><div class="inner"></div></div>
</div>

<style>
  /* Stylized cartoon flames at the bottom, lick up over the cauldron */
  .fire {
    position: relative;
    width: 200px;
    height: 56px;
    margin-top: -52px;
    z-index: 5;
  }
  .flame {
    position: absolute;
    bottom: 0;
    transform-origin: 50% 100%;
  }
  .flame .inner {
    width: 100%;
    height: 100%;
    position: relative;
    background: linear-gradient(to top, #b91c1c 0%, #ea580c 30%, #f97316 55%, #fbbf24 90%);
    border-radius: 50% 50% 35% 35% / 90% 90% 12% 12%;
    transform-origin: 50% 100%;
    animation: flameFlicker 1.4s ease-in-out infinite;
    filter: blur(0.4px);
  }
  .flame .inner::before {
    content: '';
    position: absolute;
    inset: 18% 26% 22% 26%;
    background: linear-gradient(to top, #fbbf24 0%, #fef3c7 60%, transparent 100%);
    border-radius: 50% 50% 30% 30% / 90% 90% 12% 12%;
  }

  .f1 {
    left: 14%;
    width: 40px;
    height: 50px;
    transform: rotate(-4deg);
  }
  .f1 .inner {
    animation-delay: 0s;
  }

  .f2 {
    left: 36%;
    width: 52px;
    height: 64px;
    transform: rotate(1deg);
  }
  .f2 .inner {
    animation-delay: 0.5s;
  }

  .f3 {
    left: 60%;
    width: 40px;
    height: 48px;
    transform: rotate(3deg);
  }
  .f3 .inner {
    animation-delay: 0.3s;
  }

  @keyframes flameFlicker {
    0%,
    100% {
      transform: scaleY(1) skewX(0);
    }
    25% {
      transform: scaleY(1.08) scaleX(0.95) skewX(-2deg);
    }
    50% {
      transform: scaleY(0.94) scaleX(1.04) skewX(2deg);
    }
    75% {
      transform: scaleY(1.05) scaleX(0.97) skewX(-1deg);
    }
  }

  @media (max-width: 500px) {
    .fire {
      width: 175px;
      height: 50px;
      margin-top: -48px;
    }
    .f1 {
      width: 36px;
      height: 44px;
    }
    .f2 {
      width: 46px;
      height: 56px;
    }
    .f3 {
      width: 36px;
      height: 42px;
    }
  }
</style>
