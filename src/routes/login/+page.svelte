<script lang="ts">
  import { goto } from '$app/navigation';
  import type { PageProps } from './$types';
  import Feedback from '#lib/components/Feedback.svelte';
  import LandingScene from '#lib/components/LandingScene.svelte';
  import Switch from '#lib/components/Switch.svelte';
  import { isGradeId } from '#lib/curriculum/index.js';
  import { routes } from '#lib/routes.js';
  import { account, logIn, type LoginResult } from '#lib/state/account.svelte.js';

  let { data }: PageProps = $props();

  let name = $state('');
  let password = $state('');
  let remember = $state(true);
  let busy = $state(false);
  let failure = $state<Exclude<LoginResult, 'ok'> | null>(null);

  const MESSAGES: Record<Exclude<LoginResult, 'ok'>, string> = {
    wrong: 'Jméno nebo heslo nesedí. Zkus to znovu.',
    wait: 'Chvilku počkej a pak to zkus znovu.',
    offline: 'Teď se přihlásit nedá. Zkus to později.',
  };

  /** Back where the child came from, or the start page. */
  const back = $derived(data.from ? routes.gradeHome(data.from) : routes.home());

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (busy || !name.trim() || !password) return;
    busy = true;
    failure = null;
    const result = await logIn(name.trim(), password, remember);
    busy = false;
    if (result !== 'ok') {
      failure = result;
      password = '';
      return;
    }
    const grade = account.profile?.grade;
    goto(grade && isGradeId(grade) ? routes.gradeHome(grade) : back);
  }
</script>

<svelte:head>
  <title>Hravé učení: přihlášení</title>
</svelte:head>

<LandingScene prompt="Přihlas se, ať si pamatujeme, co už umíš:">
  <form class="login glass" onsubmit={submit} data-testid="login-form">
    <label class="field">
      <span>Jméno</span>
      <input
        name="username"
        autocomplete="username"
        autocapitalize="none"
        spellcheck="false"
        bind:value={name}
        data-testid="login-name"
      />
    </label>
    <label class="field">
      <span>Heslo</span>
      <input
        name="password"
        type="password"
        autocomplete="current-password"
        bind:value={password}
        data-testid="login-password"
      />
    </label>
    <div class="remember">
      <span>Zůstat přihlášený</span>
      <Switch
        checked={remember}
        onchange={(v) => (remember = v)}
        label="Zůstat přihlášený"
        testid="login-remember"
      />
    </div>
    {#if failure}
      <Feedback kind="info" text={MESSAGES[failure]} testid="login-error" />
    {/if}
    <button
      class="btn btn-primary btn-lg btn-block"
      type="submit"
      disabled={busy || !name.trim() || !password}
      data-testid="login-submit"
    >
      Přihlásit se
    </button>
    <a class="btn btn-quiet btn-block" href={back} data-testid="login-skip">Hrát bez přihlášení</a>
  </form>
</LandingScene>

<style>
  .login {
    grid-column: 1 / -1;
    justify-self: center;
    width: 100%;
    max-width: 380px;
    padding: 20px;
    border-radius: var(--radius-lg);
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-family: var(--font-display);
    font-weight: 700;
    color: var(--text);
  }

  .field input {
    height: 48px;
    padding: 0 14px;
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-md);
    background: var(--card-solid);
    color: var(--text);
    font: inherit;
    font-family: var(--font-body);
    font-weight: 600;
    font-size: var(--fs-lg);
  }

  .remember {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font-weight: 600;
    color: var(--text);
  }

  .login :global(.feedback) {
    align-self: center;
  }
</style>
