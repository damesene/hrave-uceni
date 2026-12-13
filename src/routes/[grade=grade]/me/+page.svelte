<script lang="ts">
  import { goto } from '$app/navigation';
  import type { PageProps } from './$types';
  import Feedback from '#lib/components/Feedback.svelte';
  import LandingScene from '#lib/components/LandingScene.svelte';
  import { routes } from '#lib/routes.js';
  import { account, logOut } from '#lib/state/account.svelte.js';

  let { data }: PageProps = $props();

  const profile = $derived(account.profile);
  const initial = $derived(profile ? profile.avatar || profile.name.charAt(0).toUpperCase() : '');
  let leaving = $state(false);

  async function leave() {
    leaving = true;
    await logOut();
    goto(routes.gradeHome(data.grade));
  }
</script>

<svelte:head>
  <title>Hravé učení: můj pokrok</title>
</svelte:head>

<LandingScene prompt="">
  {#snippet top()}
    <a
      class="btn btn-secondary btn-sm back"
      href={routes.gradeHome(data.grade)}
      data-testid="me-back"
    >
      ⬅ Zpět
    </a>
  {/snippet}
  {#if profile}
    <section class="me glass" data-testid="me">
      <span class="avatar" aria-hidden="true">{initial}</span>
      <h2>Ahoj, {profile.name}!</h2>
      <p>Tvůj pokrok se tu brzy ukáže.</p>
      {#if account.savingLater}
        <Feedback kind="info" text="Ukládá se později" testid="me-saving-later" />
      {/if}
      <button
        class="btn btn-secondary btn-block"
        onclick={leave}
        disabled={leaving}
        data-testid="me-logout"
      >
        Odhlásit
      </button>
    </section>
  {/if}
</LandingScene>

<style>
  .back {
    margin-top: 8px;
  }

  .me {
    grid-column: 1 / -1;
    justify-self: center;
    width: 100%;
    max-width: 380px;
    margin-top: 20px;
    padding: 24px 20px 20px;
    border-radius: var(--radius-lg);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    text-align: center;
    color: var(--text);
  }

  .avatar {
    width: 64px;
    height: 64px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--accent);
    color: var(--on-accent);
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 2rem;
    line-height: 1;
  }

  h2 {
    font-family: var(--font-display);
    font-size: var(--fs-xl);
  }

  p {
    color: var(--text-light);
  }
</style>
