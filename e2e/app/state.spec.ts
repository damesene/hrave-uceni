import { category, STORAGE_VERSION } from '../data';
import { expect, test } from '../fixtures';

/** Plan step 1.1: storage, migrations, timer and theme. */

test('the game timer stops at 99:59', async ({ page }) => {
  // The fixture's page clock: the timer is checked without waiting.
  await page.goto('/1/english/unit1/learn');
  const timer = page.getByTestId('header-timer');
  await expect(timer).toContainText('00:00');
  // runFor fires every interval tick (fastForward would fire each timer only once).
  await page.clock.runFor('01:05');
  await expect(timer).toContainText('01:05');
  // Two hours, past the 99:59 cap.
  await page.clock.runFor('02:00:00');
  await expect(timer).toContainText('99:59');
});

test('auto theme follows the clock without a reload', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 0, 1, 11, 58) });
  await page.goto('/1');
  await expect(page.locator('body')).toHaveClass(/morning/);
  await page.clock.fastForward('03:00');
  await expect(page.locator('body')).toHaveClass(/afternoon/);
  await expect(page.locator('body')).not.toHaveClass(/morning/);
});

test('a chosen theme does not follow the clock', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 0, 1, 11, 58) });
  await page.goto('/1');
  await page.getByTestId('menu-button').click();
  await page.getByTestId('menu-theme').click();
  await page.locator('[data-testid="theme-option"][data-value="night"]').click();
  await page.clock.fastForward('03:00');
  await expect(page.locator('body')).toHaveClass(/night/);
});

test('the storage version is written on start', async ({ page }) => {
  await page.goto('/1');
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('hrave-uceni:storage-version')))
    .toBe(STORAGE_VERSION);
});

test.describe('with storage blocked', () => {
  // Nothing to seed: the app must cope with defaults only.
  test.use({ storage: {} });

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const deny = () => {
        throw new DOMException('The operation is insecure.', 'SecurityError');
      };
      Object.defineProperty(window, 'localStorage', { get: deny, configurable: true });
    });
  });

  test('the app works and keeps settings for the visit', async ({ page }) => {
    await page.goto('/1/english/unit1');
    await page.getByTestId('settings-toggle').click();
    const value = page.getByTestId('setting-en-max-chain-value');
    await expect(value).toHaveValue('3');
    await page.getByTestId('setting-en-max-chain-inc').click();
    await expect(value).toHaveValue('4');

    await page.getByTestId('menu-learn').click();
    await expect(page.getByTestId('learn-card')).toHaveCount(category('unit1').words.length);
    await page.getByTestId('header-back').click();
    await page.getByTestId('settings-toggle').click();
    await expect(value).toHaveValue('4');
  });
});

// Plan step 2.3: storage written before grades (v2) moves to grade 1.
test.describe('storage from before grades (v2)', () => {
  const words = category('unit2').words.slice(0, 2);
  test.use({
    storage: {
      'hrave-uceni:storage-version': '2',
      'hrave-uceni:en:max-chain': '5',
      'hrave-uceni:custom-words': JSON.stringify(words.map((w) => w.id)),
      'hrave-uceni:theme': 'night',
    },
  });

  test('keeps settings, selection and theme in grade 1', async ({ page }) => {
    await page.goto('/1/english/custom');
    await page.getByTestId('settings-toggle').click();
    await expect(page.getByTestId('setting-en-max-chain-value')).toHaveValue('5');
    await page.getByTestId('menu-learn').click();
    await expect(page.getByTestId('learn-card')).toHaveCount(2);
    await expect(page.locator('body')).toHaveClass(/night/);
    const stored = await page.evaluate(() => ({
      version: localStorage.getItem('hrave-uceni:storage-version'),
      old: localStorage.getItem('hrave-uceni:en:max-chain'),
      moved: localStorage.getItem('hrave-uceni:grade-1:en:max-chain'),
    }));
    expect(stored).toEqual({ version: STORAGE_VERSION, old: null, moved: '5' });
  });
});

test('a setting changed in grade 1 is stored for grade 1', async ({ page }) => {
  await page.goto('/1/english/unit1');
  await page.getByTestId('settings-toggle').click();
  await page.getByTestId('setting-en-max-chain-inc').click();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('hrave-uceni:grade-1:en:max-chain')))
    .toBe('3');
  expect(await page.evaluate(() => localStorage.getItem('hrave-uceni:en:max-chain'))).toBeNull();
});
