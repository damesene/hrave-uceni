import { category, customSelection } from '../data';
import { expect, MINIMAL_SETTINGS, test } from '../fixtures';

/** Grade pages, legacy URLs and unknown values (plan step 0.8, updated in 1.9 and 2.2). */

const unit1 = category('unit1');

test.use({ storage: { ...MINIMAL_SETTINGS, ...customSelection(unit1.words.slice(0, 4)) } });

test('the start page is the stored grade, which links to both subjects', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL('/1');
  await expect(page.getByTestId('grade-badge')).toHaveText('🎒 1. třída · změnit');
  await expect(page.getByTestId('grade-badge')).toHaveAttribute('href', '/grades');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hravé');
  await expect(page.getByTestId('subject-english')).toHaveAttribute('href', '/1/english');
  await expect(page.getByTestId('subject-math')).toHaveAttribute('href', '/1/math');
  // Prvouka is grade 2 only.
  await expect(page.getByTestId('subject-world')).toHaveCount(0);
  await expect(page.getByTestId('grade-empty')).toHaveCount(0);
});

// Plan 3.2 and 3.3: grade 2 has English with its own words and Math.
test('grade 2 lists its subjects', async ({ page }) => {
  await page.goto('/2');
  await expect(page.getByTestId('subject-english')).toHaveAttribute('href', '/2/english');
  await expect(page.getByTestId('subject-math')).toHaveAttribute('href', '/2/math');
  await expect(page.getByTestId('subject-world')).toHaveAttribute('href', '/2/world');
  await expect(page.getByTestId('subject-world')).toContainText('Prvouka');
  await expect(page.getByTestId('grade-empty')).toHaveCount(0);
});

// 2.2: URLs from before grades (and D5's custom/latest) redirect to grade 1 in one hop, query kept.
for (const [from, to] of [
  ['/english', '/1/english'],
  ['/english/unit1', '/1/english/unit1'],
  ['/english/unit1/quiz', '/1/english/unit1/quiz'],
  ['/english/unit1/results?correct=8&total=10', '/1/english/unit1/results?correct=8&total=10'],
  ['/english/custom/select', '/1/english/custom/select'],
  ['/english/custom', '/1/english/custom/select'],
  ['/english/custom/latest', '/1/english/custom'],
  ['/english/custom/latest/quiz', '/1/english/custom/quiz'],
  [
    '/english/custom/latest/results?correct=3&total=3',
    '/1/english/custom/results?correct=3&total=3',
  ],
  ['/math', '/1/math'],
  ['/math/learn/addition', '/1/math/learn/addition'],
  ['/math/pyramids/mixed', '/1/math/pyramids/mixed'],
  ['/math/cauldron/play', '/1/math/cauldron/play'],
]) {
  test(`legacy ${from} → ${to}`, async ({ page }) => {
    await page.goto(from);
    await expect(page).toHaveURL(to);
  });
}

// D6 (1.8): unknown category, math type or game is the 404 page (they used to redirect).
test.describe('unknown values are not found', () => {
  for (const path of [
    '/1/english/nope',
    ...['learn', 'pexeso', 'quiz', 'truefalse', 'chain', 'speech'].map(
      (g) => `/1/english/nope/${g}`,
    ),
    '/1/english/unit1/nope',
    '/1/math/learn/nope',
    '/1/math/learn/mixed',
    '/1/math/pyramids/nope',
    '/99',
    '/99/english',
    '/01/english',
    '/0/math/pyramids',
    '/2/world/nope',
    '/2/world/clock/nope',
    '/2/world/clock/mixed',
  ]) {
    test(path, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByTestId('error-page')).toHaveAttribute('data-status', '404');
      await expect(page).toHaveURL(path);
    });
  }
});
