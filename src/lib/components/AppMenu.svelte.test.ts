// @vitest-environment jsdom
import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedPathname } from '$app/types';
import type { Profile } from '#lib/state/account.svelte.js';
import { theme } from '#lib/state/theme.svelte.js';
import AppMenu from './AppMenu.svelte';

const mounted: ReturnType<typeof mount>[] = [];
afterEach(() => {
  while (mounted.length) unmount(mounted.pop()!);
  document.body.innerHTML = '';
  theme.preference = 'auto';
});

const ANICKA: Profile = { login: 'anicka', name: 'Anička', avatar: '🦊' };

function menu(profile: Profile | null, onlogout = vi.fn()) {
  const target = document.createElement('div');
  document.body.append(target);
  mounted.push(
    mount(AppMenu, {
      target,
      props: {
        profile,
        loginHref: '/login?grade=1' as ResolvedPathname,
        meHref: '/1/me' as ResolvedPathname,
        onlogout,
      },
    }),
  );
  flushSync();
  const button = target.querySelector<HTMLButtonElement>('[data-testid="menu-button"]')!;
  return { target, button, onlogout };
}

const items = (target: HTMLElement) =>
  [...target.querySelectorAll<HTMLElement>('[role^="menuitem"]')].map((el) =>
    el.querySelector('.label')!.textContent!.trim(),
  );

const key = (el: Element, k: string) =>
  el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));

async function settle() {
  flushSync();
  await tick();
  await tick();
}

describe('AppMenu', () => {
  it('is a closed menu button at first', () => {
    const { target, button } = menu(null);
    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(target.querySelector('[role="menu"]')).toBeNull();
  });

  it('the button shows the person logged out, the avatar or the initial logged in', () => {
    const out = menu(null);
    expect(out.button.querySelector('svg')).not.toBeNull();
    expect(out.button.querySelector('[data-testid="menu-avatar"]')).toBeNull();
    const fox = menu(ANICKA);
    expect(fox.button.querySelector('svg')).toBeNull();
    expect(fox.button.querySelector('[data-testid="menu-avatar"]')!.textContent).toBe('🦊');
    const plain = menu({ ...ANICKA, avatar: '' });
    expect(plain.button.querySelector('[data-testid="menu-avatar"]')!.textContent).toBe('A');
  });

  it('logged out: Přihlásit, then Téma', async () => {
    const { target, button } = menu(null);
    button.click();
    await settle();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    const list = target.querySelector('[role="menu"]')!;
    expect(button.getAttribute('aria-controls')).toBe(list.id);
    expect(items(target)).toEqual(['Přihlásit', 'Téma']);
    expect(target.querySelector('[data-testid="menu-login"]')!.getAttribute('href')).toBe(
      '/login?grade=1',
    );
    expect(target.querySelector('[data-testid="menu-profile"]')).toBeNull();
    // The first item has the focus.
    expect(document.activeElement?.textContent).toContain('Přihlásit');
  });

  it('logged in: the name, Můj pokrok, Téma, Odhlásit', async () => {
    const { target, button, onlogout } = menu(ANICKA);
    expect(button.getAttribute('aria-label')).toBe('Nabídka: Anička');
    button.click();
    await settle();
    expect(target.querySelector('[data-testid="menu-profile"]')!.textContent).toContain('Anička');
    expect(items(target)).toEqual(['Můj pokrok', 'Téma', 'Odhlásit']);
    expect(target.querySelector('[data-testid="menu-me"]')!.getAttribute('href')).toBe('/1/me');
    target.querySelector<HTMLElement>('[data-testid="menu-logout"]')!.click();
    flushSync();
    expect(onlogout).toHaveBeenCalledOnce();
    expect(target.querySelector('[role="menu"]')).toBeNull();
  });

  it('arrows move round the items, Escape closes and gives the focus back', async () => {
    const { target, button } = menu(ANICKA);
    key(button, 'ArrowDown');
    await settle();
    const list = target.querySelector('[role="menu"]')!;
    const focused = () => document.activeElement?.querySelector('.label')?.textContent;
    expect(focused()).toBe('Můj pokrok');
    key(list, 'ArrowDown');
    expect(focused()).toBe('Téma');
    key(list, 'End');
    expect(focused()).toBe('Odhlásit');
    key(list, 'ArrowDown');
    expect(focused()).toBe('Můj pokrok');
    key(list, 'ArrowUp');
    expect(focused()).toBe('Odhlásit');
    key(list, 'Home');
    expect(focused()).toBe('Můj pokrok');
    key(list, 'Escape');
    flushSync();
    expect(target.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('Téma is a second step: every option, the chosen one checked, a choice closes', async () => {
    const { target, button } = menu(null);
    button.click();
    await settle();
    target.querySelector<HTMLElement>('[data-testid="menu-theme"]')!.click();
    await settle();
    expect(items(target)).toEqual(['Zpět', 'Automatické', 'Ráno', 'Odpoledne', 'Večer', 'Noc']);
    const checked = target.querySelector('[aria-checked="true"]')!;
    expect(checked.getAttribute('data-value')).toBe('auto');
    // The first option has the focus; "Zpět" returns to the main step.
    expect(document.activeElement?.getAttribute('data-value')).toBe('auto');
    target.querySelector<HTMLElement>('[data-value="night"]')!.click();
    flushSync();
    expect(theme.preference).toBe('night');
    expect(target.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('an outside tap closes it', async () => {
    const { target, button } = menu(null);
    button.click();
    await settle();
    target.querySelector<HTMLElement>('[data-testid="menu-backdrop"]')!.click();
    flushSync();
    expect(target.querySelector('[role="menu"]')).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });
});
