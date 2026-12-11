<script lang="ts">
  import { timeOfDay } from '#lib/stores/timeOfDay.js';
  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet } = $props();
  let tod = $state<string>('morning');

  $effect(() => {
    const unsub = timeOfDay.subscribe((v) => {
      tod = v;
    });
    return unsub;
  });
</script>

<div class="sky-scene">
  <!-- Morning: sunrise on the left -->
  {#if tod === 'morning'}
    <svg class="sky-body sunrise" viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FCD34D" stop-opacity="0.4" />
          <stop offset="100%" stop-color="#FCD34D" stop-opacity="0" />
        </radialGradient>
      </defs>
      <circle cx="40" cy="40" r="38" fill="url(#sunGlow)" />
      <circle cx="40" cy="40" r="16" fill="#FBBF24" />
      <circle cx="40" cy="40" r="12" fill="#FCD34D" />
      <!-- Rays -->
      {#each [0, 45, 90, 135, 180, 225, 270, 315] as angle}
        <line
          x1={40 + 20 * Math.cos((angle * Math.PI) / 180)}
          y1={40 + 20 * Math.sin((angle * Math.PI) / 180)}
          x2={40 + 28 * Math.cos((angle * Math.PI) / 180)}
          y2={40 + 28 * Math.sin((angle * Math.PI) / 180)}
          stroke="#FBBF24"
          stroke-width="2.5"
          stroke-linecap="round"
          opacity="0.7"
        />
      {/each}
    </svg>
  {/if}

  <!-- Afternoon: full sun above -->
  {#if tod === 'afternoon'}
    <svg class="sky-body noon-sun" viewBox="0 0 90 90" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="noonGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FCD34D" stop-opacity="0.35" />
          <stop offset="100%" stop-color="#FCD34D" stop-opacity="0" />
        </radialGradient>
      </defs>
      <circle cx="45" cy="45" r="42" fill="url(#noonGlow)" />
      <circle cx="45" cy="45" r="20" fill="#F59E0B" />
      <circle cx="45" cy="45" r="15" fill="#FBBF24" />
      <circle cx="45" cy="45" r="10" fill="#FCD34D" />
      <!-- Rays -->
      {#each [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330] as angle}
        <line
          x1={45 + 24 * Math.cos((angle * Math.PI) / 180)}
          y1={45 + 24 * Math.sin((angle * Math.PI) / 180)}
          x2={45 + 34 * Math.cos((angle * Math.PI) / 180)}
          y2={45 + 34 * Math.sin((angle * Math.PI) / 180)}
          stroke="#F59E0B"
          stroke-width="2.5"
          stroke-linecap="round"
          opacity="0.6"
        />
      {/each}
    </svg>
  {/if}

  <!-- Evening: crescent moon on the right -->
  {#if tod === 'evening'}
    <svg class="sky-body moon" viewBox="0 0 70 70" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#E2E8F0" stop-opacity="0.3" />
          <stop offset="100%" stop-color="#E2E8F0" stop-opacity="0" />
        </radialGradient>
      </defs>
      <circle cx="35" cy="35" r="33" fill="url(#moonGlow)" />
      <circle cx="35" cy="35" r="16" fill="#E2E8F0" />
      <circle cx="44" cy="30" r="13" fill="#4A5586" />
      <!-- Craters -->
      <circle cx="30" cy="32" r="2.5" fill="#CBD5E1" opacity="0.5" />
      <circle cx="36" cy="42" r="1.8" fill="#CBD5E1" opacity="0.4" />
    </svg>
  {/if}

  <!-- Night: moon + stars -->
  {#if tod === 'night'}
    <svg class="sky-body moon-stars" viewBox="0 0 200 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="nightMoonGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#C7D2FE" stop-opacity="0.25" />
          <stop offset="100%" stop-color="#C7D2FE" stop-opacity="0" />
        </radialGradient>
      </defs>
      <!-- Moon -->
      <circle cx="155" cy="40" r="28" fill="url(#nightMoonGlow)" />
      <circle cx="155" cy="40" r="14" fill="#C7D2FE" />
      <circle cx="163" cy="34" r="11" fill="#1E1B4B" />
      <circle cx="150" cy="38" r="2" fill="#DDD6FE" opacity="0.5" />
      <circle cx="156" cy="48" r="1.5" fill="#DDD6FE" opacity="0.4" />
      <!-- Stars -->
      <circle cx="20" cy="25" r="1.8" fill="#E0E7FF" opacity="0.9" class="star star-1" />
      <circle cx="50" cy="15" r="1.2" fill="#C7D2FE" opacity="0.7" class="star star-2" />
      <circle cx="75" cy="35" r="1.5" fill="#E0E7FF" opacity="0.8" class="star star-3" />
      <circle cx="35" cy="55" r="1" fill="#A5B4FC" opacity="0.6" class="star star-4" />
      <circle cx="110" cy="20" r="1.6" fill="#E0E7FF" opacity="0.85" class="star star-5" />
      <circle cx="130" cy="65" r="1.2" fill="#C7D2FE" opacity="0.7" class="star star-6" />
      <circle cx="60" cy="70" r="1.4" fill="#E0E7FF" opacity="0.75" class="star star-7" />
      <circle cx="175" cy="70" r="1" fill="#A5B4FC" opacity="0.6" class="star star-8" />
      <circle cx="90" cy="10" r="1.3" fill="#DDD6FE" opacity="0.8" class="star star-1" />
      <circle cx="15" cy="75" r="1.1" fill="#C7D2FE" opacity="0.65" class="star star-3" />
      <!-- Twinkle star (4-point) -->
      <path
        d="M140 15 L141.5 19 L146 20 L141.5 21 L140 25 L138.5 21 L134 20 L138.5 19 Z"
        fill="#E0E7FF"
        opacity="0.9"
        class="star star-2"
      />
      <path
        d="M45 42 L46 45 L49 46 L46 47 L45 50 L44 47 L41 46 L44 45 Z"
        fill="#C7D2FE"
        opacity="0.7"
        class="star star-5"
      />
    </svg>
  {/if}

  <div class="owl-slot">
    {@render children()}
  </div>
</div>

<style>
  .sky-scene {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding-top: 10px;
  }

  .sky-body {
    pointer-events: none;
    position: absolute;
  }

  .sunrise {
    width: 65px;
    top: 15px;
    left: -55px;
    animation: sunBob 4s ease-in-out infinite;
  }

  .noon-sun {
    width: 70px;
    top: -55px;
    left: 50%;
    transform: translateX(-50%);
    animation: sunBob 5s ease-in-out infinite;
  }

  .moon {
    width: 55px;
    top: 10px;
    right: -50px;
    animation: moonBob 6s ease-in-out infinite;
  }

  .moon-stars {
    width: 200px;
    top: -20px;
    left: 50%;
    transform: translateX(-50%);
  }

  .owl-slot {
    position: relative;
    z-index: 1;
  }

  @keyframes sunBob {
    0%,
    100% {
      transform: translateY(0);
    }
    50% {
      transform: translateY(-5px);
    }
  }

  @keyframes moonBob {
    0%,
    100% {
      transform: translateY(0);
    }
    50% {
      transform: translateY(-4px);
    }
  }

  .moon-stars .star {
    animation: twinkle 2s ease-in-out infinite;
  }

  .star-1 {
    animation-delay: 0s;
  }
  .star-2 {
    animation-delay: 0.4s;
  }
  .star-3 {
    animation-delay: 0.8s;
  }
  .star-4 {
    animation-delay: 1.2s;
  }
  .star-5 {
    animation-delay: 1.6s;
  }
  .star-6 {
    animation-delay: 0.2s;
  }
  .star-7 {
    animation-delay: 0.6s;
  }
  .star-8 {
    animation-delay: 1s;
  }

  @keyframes twinkle {
    0%,
    100% {
      opacity: var(--tw-base, 0.7);
    }
    50% {
      opacity: 0.2;
    }
  }

  @media (max-width: 500px) {
    .sunrise {
      width: 50px;
      left: -40px;
    }
    .noon-sun {
      width: 55px;
      top: -45px;
    }
    .moon {
      width: 45px;
      right: -35px;
    }
    .moon-stars {
      width: 160px;
      top: -15px;
    }
  }
</style>
