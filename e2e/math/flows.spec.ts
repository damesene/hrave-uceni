import { expect, test } from '../fixtures';
import { nudge } from '../play';

/** Characterization of today's flows (plan step 0.8). */

test('train minimum above the maximum lifts the maximum, and the other way round', async ({
  page,
}) => {
  await page.goto('/1/math/train');
  await page.getByTestId('settings-toggle').click();
  const min = page.getByTestId('setting-math-train-min-value');
  const max = page.getByTestId('setting-math-train-max-value');
  await max.fill('10');
  await max.blur();
  await min.fill('14');
  await min.blur();
  await expect(max).toHaveValue('14');
  await max.fill('6');
  await max.blur();
  await expect(min).toHaveValue('6');
  await page.reload();
  await page.getByTestId('settings-toggle').click();
  await expect(min).toHaveValue('6');
  await expect(max).toHaveValue('6');
});

test.describe('settings survive a reload', () => {
  const STEPPERS: [string, string[]][] = [
    ['/1/math/learn', ['setting-math-learn-max', 'setting-math-learn-count']],
    ['/1/math/pyramids', ['setting-math-pyramid-max', 'setting-math-pyramid-difficulty']],
    ['/1/math/cauldron', ['setting-math-cauldron-max', 'setting-math-cauldron-count']],
    [
      '/1/math/train',
      ['setting-math-train-min', 'setting-math-train-max', 'setting-math-train-count'],
    ],
  ];

  for (const [path, ids] of STEPPERS) {
    test(`steppers on ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.getByTestId('settings-toggle').click();
      const expected: Record<string, string> = {};
      for (const id of ids) expected[id] = await nudge(page, id);
      await page.reload();
      await page.getByTestId('settings-toggle').click();
      for (const id of ids) await expect(page.getByTestId(`${id}-value`)).toHaveValue(expected[id]);
    });
  }

  test('pyramid duplicates switch', async ({ page }) => {
    await page.goto('/1/math/pyramids');
    await page.getByTestId('settings-toggle').click();
    const box = page.getByTestId('setting-math-pyramid-no-duplicates');
    const before = await box.isChecked();
    // The real checkbox is hidden; the child taps the styled switch around it.
    await box.locator('..').click();
    await expect(box).toBeChecked({ checked: !before });
    await page.reload();
    await page.getByTestId('settings-toggle').click();
    await expect(box).toBeChecked({ checked: !before });
  });

  test('cauldron ingredient count', async ({ page }) => {
    await page.goto('/1/math/cauldron');
    await page.getByTestId('settings-toggle').click();
    await page.getByTestId('setting-math-cauldron-ings-3').click();
    await expect(page.getByTestId('setting-math-cauldron-ings-3')).toHaveClass(/active/);
    await page.reload();
    await page.getByTestId('settings-toggle').click();
    await expect(page.getByTestId('setting-math-cauldron-ings-3')).toHaveClass(/active/);
    await expect(page.getByTestId('setting-math-cauldron-ings-0')).not.toHaveClass(/active/);
  });
});
