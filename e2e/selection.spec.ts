import { category, legacySelection, STORAGE_VERSION, type Category } from './data';
import { expect, MINIMAL_SETTINGS, test } from './fixtures';

/** Plan step 1.2: the custom selection keeps word ids. */

test.describe('a word present in two categories', () => {
  const shared = category('unit1').words[0];
  const fixture: Category[] = [
    { id: 'alpha', name: 'Alpha', icon: '🅰️', words: [shared, category('unit1').words[1]] },
    { id: 'beta', name: 'Beta', icon: '🅱️', words: [shared, category('unit2').words[0]] },
  ];
  test.use({ storage: { ...MINIMAL_SETTINGS } });

  test('is selected once in the custom picker', async ({ page }) => {
    await page.route('**/words.json', (route) => route.fulfill({ json: fixture }));
    await page.goto('/english/custom/select');
    await page.locator('[data-testid="picker-category"][data-category="alpha"]').click();
    await page.locator(`[data-testid="picker-word"][data-word="${shared.id}"]`).check();
    await expect(page.getByTestId('picker-confirm')).toContainText('1 slovíčko');
    await page.getByTestId('picker-confirm').click();
    await page.getByTestId('menu-learn').click();
    await expect(page.getByTestId('learn-card')).toHaveCount(1);
  });
});

test.describe('a selection saved before word ids (v1)', () => {
  const words = category('unit3').words.slice(0, 3);
  // Stored as the old app did: whole words, no id, no storage version.
  test.use({
    storage: { ...MINIMAL_SETTINGS, ...legacySelection(words) },
  });

  test('is migrated to ids and still playable', async ({ page }) => {
    await page.goto('/english/custom');
    await page.getByTestId('menu-learn').click();
    const cards = page.getByTestId('learn-card');
    await expect(cards).toHaveCount(3);
    for (const w of words)
      await expect(page.locator(`[data-testid="learn-card"][data-word="${w.id}"]`)).toBeVisible();
    const stored = await page.evaluate(() => ({
      version: localStorage.getItem('hrave-uceni:storage-version'),
      selection: localStorage.getItem('hrave-uceni:custom-words'),
    }));
    expect(stored).toEqual({
      version: STORAGE_VERSION,
      selection: JSON.stringify(words.map((w) => w.id)),
    });
  });

  test('is preselected in the picker', async ({ page }) => {
    await page.goto('/english/custom/select');
    await expect(page.getByTestId('picker-confirm')).toContainText('3 slovíčka');
  });
});

test.describe('a selection with ids that no longer exist', () => {
  test.use({
    storage: {
      ...MINIMAL_SETTINGS,
      'hrave-uceni:storage-version': STORAGE_VERSION,
      'hrave-uceni:custom-words': JSON.stringify(['gone-word', category('unit1').words[0].id]),
    },
  });

  test('plays the words that still exist', async ({ page }) => {
    await page.goto('/english/custom/learn');
    await expect(page.getByTestId('learn-card')).toHaveCount(1);
  });
});

test.describe('a selection whose words are all gone', () => {
  test.use({
    storage: {
      ...MINIMAL_SETTINGS,
      'hrave-uceni:storage-version': STORAGE_VERSION,
      'hrave-uceni:custom-words': JSON.stringify(['gone-word']),
    },
  });

  test('goes to the picker', async ({ page }) => {
    await page.goto('/english/custom/quiz');
    await expect(page).toHaveURL('/english/custom/select');
  });
});
