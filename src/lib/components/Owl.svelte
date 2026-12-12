<script lang="ts">
  import { after } from '#lib/utils.js';
  import { destroySignal } from '#lib/lifecycle.js';

  const destroyed = destroySignal();
  let { mouseX = 0, mouseY = 0 }: { mouseX?: number; mouseY?: number } = $props();

  let owlEl: SVGSVGElement | undefined = $state();
  let flying = $state(false);

  function handleClick() {
    if (flying) return;
    flying = true;
    after(1500, () => (flying = false), destroyed);
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleClick();
    }
  }

  let pupilOffset = $derived.by(() => {
    if (!owlEl) return { lx: 0, ly: 0, rx: 0, ry: 0 };
    const rect = owlEl.getBoundingClientRect();
    const scaleX = rect.width / 200;
    const scaleY = rect.height / 220;

    const leftEyeCx = rect.left + 72 * scaleX;
    const leftEyeCy = rect.top + 95 * scaleY;
    const rightEyeCx = rect.left + 128 * scaleX;
    const rightEyeCy = rect.top + 95 * scaleY;

    const maxR = 6;

    function calcOffset(cx: number, cy: number) {
      const dx = mouseX - cx;
      const dy = mouseY - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist === 0) return { x: 0, y: 0 };
      const r = Math.min(maxR, dist / 30);
      return { x: (dx / dist) * r, y: (dy / dist) * r };
    }

    const l = calcOffset(leftEyeCx, leftEyeCy);
    const r = calcOffset(rightEyeCx, rightEyeCy);
    return { lx: l.x, ly: l.y, rx: r.x, ry: r.y };
  });
</script>

<svg
  bind:this={owlEl}
  viewBox="0 0 200 220"
  class="owl"
  class:flying
  xmlns="http://www.w3.org/2000/svg"
  role="button"
  tabindex="0"
  aria-label="Sova"
  onclick={handleClick}
  onkeydown={handleKeydown}
>
  <!-- Body -->
  <ellipse cx="100" cy="140" rx="42" ry="45" fill="#C4873B" />
  <!-- Belly -->
  <ellipse cx="100" cy="150" rx="28" ry="30" fill="#F5DEB3" />
  <!-- Belly feather lines -->
  <path d="M85 138 Q100 142 115 138" stroke="#D4B896" stroke-width="1" fill="none" opacity="0.6" />
  <path d="M82 148 Q100 153 118 148" stroke="#D4B896" stroke-width="1" fill="none" opacity="0.6" />
  <path d="M84 158 Q100 163 116 158" stroke="#D4B896" stroke-width="1" fill="none" opacity="0.6" />

  <!-- Feet -->
  <path
    d="M82 180 L75 187 M82 180 L82 189 M82 180 L89 187"
    stroke="#E8A435"
    stroke-width="3"
    fill="none"
    stroke-linecap="round"
  />
  <path
    d="M118 180 L111 187 M118 180 L118 189 M118 180 L125 187"
    stroke="#E8A435"
    stroke-width="3"
    fill="none"
    stroke-linecap="round"
  />

  <!-- Head -->
  <ellipse cx="100" cy="90" rx="40" ry="35" fill="#C4873B" />

  <!-- Ear tufts -->
  <path d="M65 65 L72 55 L78 70" fill="#A0682A" />
  <path d="M135 65 L128 55 L122 70" fill="#A0682A" />

  <!-- Eye discs (facial disc) -->
  <circle cx="80" cy="90" r="18" fill="#F5E6C8" />
  <circle cx="120" cy="90" r="18" fill="#F5E6C8" />

  <!-- Eye whites -->
  <circle cx="80" cy="90" r="12" fill="white" stroke="#A0682A" stroke-width="1.5" />
  <circle cx="120" cy="90" r="12" fill="white" stroke="#A0682A" stroke-width="1.5" />

  <!-- Irises -->
  <circle cx={80 + pupilOffset.lx * 0.7} cy={90 + pupilOffset.ly * 0.7} r="8" fill="#E8A435" />
  <circle cx={120 + pupilOffset.rx * 0.7} cy={90 + pupilOffset.ry * 0.7} r="8" fill="#E8A435" />

  <!-- Pupils -->
  <circle cx={80 + pupilOffset.lx} cy={90 + pupilOffset.ly} r="4.5" fill="#1a1a2e" />
  <circle cx={120 + pupilOffset.rx} cy={90 + pupilOffset.ry} r="4.5" fill="#1a1a2e" />

  <!-- Eye shine -->
  <circle
    cx={78 + pupilOffset.lx * 0.5}
    cy={87 + pupilOffset.ly * 0.5}
    r="2"
    fill="white"
    opacity="0.9"
  />
  <circle
    cx={118 + pupilOffset.rx * 0.5}
    cy={87 + pupilOffset.ry * 0.5}
    r="2"
    fill="white"
    opacity="0.9"
  />

  <!-- Beak -->
  <path d="M95 100 L100 112 L105 100" fill="#E8A435" stroke="#D4942A" stroke-width="1" />

  <!-- Wings -->
  <path d="M58 120 Q48 145 62 170 Q65 155 68 135" fill="#A0682A" opacity="0.8" />
  <path d="M142 120 Q152 145 138 170 Q135 155 132 135" fill="#A0682A" opacity="0.8" />
</svg>

<style>
  .owl {
    width: 120px;
    height: auto;
    filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.15));
    cursor: pointer;
    transition: transform 0.3s ease;
    -webkit-tap-highlight-color: transparent;
  }

  /* A keyboard focus gets the round ring (a tap shows no box: global.css). */
  .owl:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 4px;
    border-radius: 50%;
  }

  .owl.flying {
    animation: flyAway 1.5s ease-in-out;
    pointer-events: none;
  }

  @keyframes flyAway {
    0% {
      transform: translate(0, 0) rotate(0deg);
    }
    15% {
      transform: translate(0, -10px) rotate(-5deg);
    }
    40% {
      transform: translate(80px, -200px) rotate(15deg) scale(0.6);
      opacity: 1;
    }
    50% {
      transform: translate(120px, -280px) rotate(15deg) scale(0.4);
      opacity: 0;
    }
    51% {
      transform: translate(-120px, -280px) rotate(-15deg) scale(0.4);
      opacity: 0;
    }
    70% {
      transform: translate(-60px, -120px) rotate(-10deg) scale(0.7);
      opacity: 1;
    }
    90% {
      transform: translate(-5px, 5px) rotate(2deg) scale(1);
    }
    100% {
      transform: translate(0, 0) rotate(0deg) scale(1);
    }
  }

  @media (max-width: 500px) {
    .owl {
      width: 90px;
    }
  }
</style>
