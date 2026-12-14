import { category } from '../data';
import { expect, test } from '../fixtures';

/** Plan step 1.5: content is loaded in `load`; bad content is an error page, not a blank screen. */

test.describe('broken content', () => {
  // The app logs the broken file; the provoked HTTP errors are expected.
  test.use({
    allowedErrors: ['is invalid', 'could not be loaded', '/words.json', '/dictionary.json'],
  });

  test('invalid words show the error page with a retry', async ({ page }) => {
    const words = category('unit1').words.map((w) => ({ ...w, ipa: '' }));
    await page.route('**/words.json', (route) =>
      route.fulfill({ json: [{ id: 'unit1', name: 'Unit 1', icon: '🎒', words }] }),
    );
    await page.goto('/1/english/unit1/quiz');
    await expect(page.getByTestId('error-page')).toHaveAttribute('data-status', '500');
    await expect(page.getByTestId('error-retry')).toBeVisible();
  });

  test('missing words show the error page on the custom selection too', async ({ page }) => {
    await page.route('**/words.json', (route) => route.fulfill({ status: 404 }));
    await page.goto('/1/english/custom/learn');
    await expect(page.getByTestId('error-page')).toHaveAttribute('data-status', '500');
  });

  test('a missing dictionary stops the Speech game, not the others', async ({ page }) => {
    await page.route('**/dictionary.json', (route) => route.fulfill({ status: 500 }));
    await page.goto('/1/english/unit1/speech');
    await expect(page.getByTestId('error-page')).toBeVisible();
    await page.goto('/1/english/unit1/learn');
    await expect(page.getByTestId('learn-card').first()).toBeVisible();
  });

  test('invalid cauldron content shows the error page', async ({ page }) => {
    await page.route('**/cauldron.json', (route) =>
      route.fulfill({ json: { ingredients: [], recipes: [], customers: [] } }),
    );
    await page.goto('/1/math/cauldron/play');
    await expect(page.getByTestId('error-page')).toHaveAttribute('data-status', '500');
  });
});

test('an unknown address shows the not-found page with a way home', async ({ page }) => {
  await page.goto('/no-such-page');
  await expect(page.getByTestId('error-page')).toHaveAttribute('data-status', '404');
  await page.getByTestId('header-back').click();
  await expect(page).toHaveURL('/1');
});
