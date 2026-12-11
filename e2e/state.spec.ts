import { category, STORAGE_VERSION } from './data';
import { expect, test } from './fixtures';

/** Plan step 1.1: storage, migrations, timer and theme. */

test('the game timer stops at 99:59', async ({ page }) => {
  await page.clock.install();
  await page.goto('/english/unit1/learn');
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
  await page.goto('/');
  await expect(page.locator('body')).toHaveClass(/morning/);
  await page.clock.fastForward('03:00');
  await expect(page.locator('body')).toHaveClass(/afternoon/);
  await expect(page.locator('body')).not.toHaveClass(/morning/);
});

test('a chosen theme does not follow the clock', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 0, 1, 11, 58) });
  await page.goto('/');
  await page.getByTestId('theme-button').click();
  await page.locator('[data-testid="theme-option"][data-value="night"]').click();
  await page.clock.fastForward('03:00');
  await expect(page.locator('body')).toHaveClass(/night/);
});

test('the storage version is written on start', async ({ page }) => {
  await page.goto('/');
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
    await page.goto('/english/unit1');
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
