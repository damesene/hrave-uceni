import type { Page } from '@playwright/test';
import { challengeKey } from '../../src/lib/economy/challenges';
import { deviceOffset, localDayAt } from '../../src/lib/economy/days';
import type { WalletFile } from '../../src/lib/economy/wallet';
import { challengesAt, fakeApi, LOGGED_IN, PROFILE, PROGRESS, wallet } from '../accounts-fake';
import { expect, test } from '../fixtures';

/*
 * "Můj pokrok" (owner, 2026-12-14): the owl at home with one line and one big
 * button (today's game, else practice, else praise and the way to her world),
 * today's three stamps, the tiles and the subjects. Everything from the start's
 * progress and wallet: no request of its own.
 */

test.use({ storage: LOGGED_IN, allowedErrors: ['/api/'] });

const NOON = new Date(2026, 11, 9, 12);
const now = NOON.getTime();
const day = localDayAt(now, deviceOffset(NOON));
const T = new Date(2026, 11, 8, 10).toISOString();
const item = (l: number) => ({ l, r: 2, w: 1, t: T });
const challenges = challengesAt(now);
const play = challenges.find((c) => c.kind === 'play')!;
/** A wallet whose day has these challenges paid. */
const paid = (ids: string[]): WalletFile =>
  wallet({ acorns: 9, days: { [day]: { g: 3, c: ids.map((id) => challengeKey('1', id)) } } });
const HARD = { ...PROGRESS, items: { 'math:3+4': item(1), 'en:pen:cs-en': item(4) } };
const FINE = { ...PROGRESS, items: { 'math:3+4': item(4), 'en:pen:cs-en': item(4) } };

async function open(page: Page, progress: object, purse?: WalletFile) {
  await page.clock.install({ time: now });
  const api = await fakeApi(page, {}, progress, PROFILE, { wallet: purse, now: () => now });
  await page.goto('/1/me');
  await expect(page.getByTestId('me-suggest')).toBeVisible();
  return api;
}

test("today's game first: its stamp waits, the button plays it", async ({ page }) => {
  const api = await open(page, HARD);
  const go = page.getByTestId('me-suggest');
  await expect(go).toHaveAttribute('data-kind', 'challenge');
  await expect(go).toContainText('Hrát');
  await expect(go).toContainText('+2 žaludy');
  await expect(page.getByTestId('me-suggest-line')).toContainText('dostaneš razítko');
  // Three stamps, none done: a dashed ring each, a label and what it pays.
  for (let i = 0; i < 3; i++) {
    const stamp = page.getByTestId(`me-stamp-${i}`);
    await expect(stamp).toHaveAttribute('data-challenge', challenges[i]!.id);
    await expect(stamp).toHaveAttribute('data-done', 'false');
    await expect(stamp.locator('.face')).not.toHaveClass(/is-right/);
    await expect(stamp).toContainText('+2 žaludy');
  }
  const stamp = page.locator(`[data-challenge="${play.id}"]`);
  expect(await go.getAttribute('href')).toBe(await stamp.getAttribute('href'));
  // A greeting without the name; the owl at home, nothing of her to tap.
  await expect(page.getByTestId('me-bubble')).toContainText('Ahoj!');
  await expect(page.getByTestId('me')).not.toContainText('Anička');
  await expect(page.getByTestId('me-owl').getByTestId('nest-scene')).toBeVisible();
  await expect(page.getByTestId('me-owl')).toHaveAttribute('inert', '');
  // The world as a live picture, nothing in it to tap or focus.
  await expect(page.getByTestId('world-preview')).toHaveAttribute('inert', '');
  expect(api.calls()).toEqual(['GET /api/progress']);
});

test('then practice: the subject with the most waiting', async ({ page }) => {
  await open(page, HARD, paid([play.id]));
  await expect(page.locator(`[data-challenge="${play.id}"]`)).toHaveAttribute('data-done', 'true');
  await expect(page.locator(`[data-challenge="${play.id}"] .face`)).toHaveClass(/is-right/);
  const go = page.getByTestId('me-suggest');
  await expect(go).toHaveAttribute('data-kind', 'practice');
  await expect(go).toHaveAttribute('href', '/1/math/practice');
  await expect(page.getByTestId('me-suggest-line')).toHaveText('Procvičíme 1 příklad?');
  await expect(page.getByTestId('me-tile-practice')).toHaveAttribute('data-count', '1');
});

test('every stamp done, nothing to practise: praise and the way to the owl', async ({ page }) => {
  await open(page, FINE, paid(challenges.map((c) => c.id)));
  const go = page.getByTestId('me-suggest');
  await expect(go).toHaveAttribute('data-kind', 'praise');
  await expect(go).toHaveText(/Jít k sově/);
  await expect(go).toHaveAttribute('href', '/1/me/garden');
  await expect(page.getByTestId('me-suggest-line')).toHaveText('Dneska máš všechna razítka! 🎉');
  for (let i = 0; i < 3; i++)
    await expect(page.getByTestId(`me-stamp-${i}`)).toHaveAttribute('data-done', 'true');
  await go.click();
  await expect(page).toHaveURL('/1/me/garden');
});

test('the tiles: the world, the album and practice; no nest, no "Něco nového"', async ({
  page,
}) => {
  await open(page, FINE);
  await expect(page.getByTestId('me-tile-world')).toHaveAttribute('href', '/1/me/garden');
  await expect(page.getByTestId('me-tile-album')).toHaveAttribute('href', '/1/me/album');
  await expect(page.getByTestId('me-tile-practice')).toHaveAttribute('data-count', '0');
  await expect(page.locator('[data-testid="me"] a[href="/1/me/nest"]')).toHaveCount(0);
  await expect(page.getByTestId('me')).not.toContainText(/Něco nového|Hnízdo/);
  // Subjects: a bar and the stars won, or a sprout before any.
  await expect(page.getByTestId('me-subject-english')).toHaveAttribute('href', '/1/english');
  await expect(page.getByTestId('me-english-fresh')).toBeVisible();
  await expect(page.getByTestId('me-english-known')).toHaveAttribute('data-count', '1');
});
