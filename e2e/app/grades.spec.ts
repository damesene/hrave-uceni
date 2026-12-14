import { categories, category, gradeCategories } from '../data';
import { expect, gradeStorage, MINIMAL_SETTINGS, test } from '../fixtures';

/** Plan step 2.4: choosing a grade (D11: only the picker changes the stored grade). */

const stored = (page: import('@playwright/test').Page) =>
  page.evaluate(() => localStorage.getItem('hrave-uceni:grade'));

test.describe('before the first choice', () => {
  const settings = Object.fromEntries(
    Object.entries(MINIMAL_SETTINGS).filter(([key]) => key !== 'hrave-uceni:grade'),
  );
  test.use({ storage: settings });

  test('the start page is the grade picker; a choice is stored', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL('/grades');
    await expect(page.getByTestId('grade-1')).toContainText('1. třída');
    await expect(page.getByTestId('grade-1').locator('.app-card-desc')).toHaveText(
      'Angličtina, Matematika',
    );
    await expect(page.getByTestId('grade-2').locator('.app-card-desc')).toHaveText(
      'Angličtina, Matematika, Prvouka',
    );
    await page.getByTestId('grade-2').click();
    await expect(page).toHaveURL('/2');
    expect(await stored(page)).toBe('2');
    await page.goto('/');
    await expect(page).toHaveURL('/2');
  });
});

test('the badge leads to the picker, which changes the grade', async ({ page }) => {
  await page.goto('/1');
  await page.getByTestId('grade-badge').click();
  await expect(page).toHaveURL('/grades');
  await page.getByTestId('grade-2').click();
  await expect(page).toHaveURL('/2');
  await expect(page.getByTestId('grade-badge')).toContainText('2. třída');
  expect(await stored(page)).toBe('2');
});

test.describe('a stored grade that no longer exists', () => {
  test.use({ storage: { ...MINIMAL_SETTINGS, 'hrave-uceni:grade': '9' } });

  test('sends the start page to the picker', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL('/grades');
  });
});

// Plan step 2.5: grade flows.

test.describe('with grade 2 stored', () => {
  test.use({ storage: { ...MINIMAL_SETTINGS, 'hrave-uceni:grade': '2' } });

  test('a legacy URL opens grade 1 without switching the stored grade (D11)', async ({ page }) => {
    await page.goto('/english/unit1/quiz');
    await expect(page).toHaveURL('/1/english/unit1/quiz');
    await expect(page.getByTestId('header-subtitle')).toContainText('1. třída');
    expect(await stored(page)).toBe('2');
    await page.goto('/');
    await expect(page).toHaveURL('/2');
  });

  test('opening another grade by link does not switch it either', async ({ page }) => {
    await page.goto('/1/math');
    await page.getByTestId('header-back').click();
    await expect(page).toHaveURL('/1');
    expect(await stored(page)).toBe('2');
  });
});

test.describe('settings and selection per grade (D2, D4)', () => {
  const unit1 = category('unit1');
  test.use({
    storage: {
      ...MINIMAL_SETTINGS,
      // Grade 2 stored: pages must read the grade from the URL, not the stored one.
      'hrave-uceni:grade': '2',
      ...gradeStorage('2', {
        'en:max-chain': '6',
        'math:pyramid-max': '90',
        'custom-words': JSON.stringify(unit1.words.slice(0, 3).map((w) => w.id)),
      }),
    },
  });

  test('grade 1 shows its own settings and leaves grade 2 alone', async ({ page }) => {
    await page.goto('/1/english/unit1');
    await page.getByTestId('settings-toggle').click();
    const chain = page.getByTestId('setting-en-max-chain-value');
    await expect(chain).toHaveValue('2');
    await page.getByTestId('setting-en-max-chain-inc').click();
    await expect(chain).toHaveValue('3');
    const keys = await page.evaluate(() => ({
      one: localStorage.getItem('hrave-uceni:grade-1:en:max-chain'),
      two: localStorage.getItem('hrave-uceni:grade-2:en:max-chain'),
      pyramid: localStorage.getItem('hrave-uceni:grade-2:math:pyramid-max'),
    }));
    expect(keys).toEqual({ one: '3', two: '6', pyramid: '90' });
  });

  test("grade 1 never plays grade 2's custom selection", async ({ page }) => {
    await page.goto('/1/english/custom');
    await expect(page).toHaveURL('/1/english/custom/select');
    await expect(page.getByTestId('picker-confirm')).toHaveCount(0);
  });
});

test('the picker marks the stored grade and leads back to it', async ({ page }) => {
  await page.goto('/grades');
  await expect(page).toHaveTitle('Hravé učení: výběr třídy');
  await expect(page.getByTestId('header-title')).toHaveText(/Výběr třídy$/);
  await expect(page.getByTestId('header-back')).toHaveAttribute('href', '/1');
  await expect(page.getByTestId('grade-1')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('grade-1-active')).toHaveText('✓ Tvoje třída');
  await expect(page.getByTestId('grade-2-active')).toHaveCount(0);
  await expect(page.getByTestId('grade-2')).not.toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('header-back').click();
  await expect(page).toHaveURL('/1');
});

test.describe('storage from before grades (v2) has no grade yet', () => {
  test.use({
    storage: { 'hrave-uceni:storage-version': '2', 'hrave-uceni:en:max-chain': '5' },
  });

  test('the picker opens once and grade 1 keeps the old settings', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL('/grades');
    await expect(page.getByTestId('header-back')).toHaveCount(0);
    await page.getByTestId('grade-1').click();
    await page.getByTestId('subject-english').click();
    await page.getByTestId('menu-category').first().click();
    await page.getByTestId('settings-toggle').click();
    await expect(page.getByTestId('setting-en-max-chain-value')).toHaveValue('5');
    await page.goto('/');
    await expect(page).toHaveURL('/1');
  });
});

// Phase 3 exit: switching grade in the app shows each grade's words and math ranges.
test('switching grade in the app switches words and math limits', async ({ page }) => {
  const ids = (cats: { words: { id: string }[] }[]) =>
    new Set(cats.flatMap((c) => c.words.map((w) => w.id)));
  const one = ids(categories);
  const two = ids(gradeCategories('2'));
  const learnIds = () =>
    page
      .getByTestId('learn-card')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-word')));

  await page.goto('/1');
  await page.getByTestId('subject-english').click();
  await page.getByTestId('menu-category').first().click();
  await page.getByTestId('menu-learn').click();
  await expect(page.getByTestId('learn-card').first()).toBeVisible();
  expect((await learnIds()).every((id) => one.has(id ?? ''))).toBe(true);

  // Back to the grade page, then grade 2 through the picker.
  for (let i = 0; i < 3; i++) await page.getByTestId('header-back').click();
  await expect(page).toHaveURL('/1');
  await page.getByTestId('grade-badge').click();
  await page.getByTestId('grade-2').click();
  await page.getByTestId('subject-english').click();
  await page.getByTestId('menu-category').first().click();
  await page.getByTestId('menu-learn').click();
  await expect(page).toHaveURL('/2/english/unit1/learn');
  await expect(page.getByTestId('learn-card').first()).toBeVisible();
  expect((await learnIds()).every((id) => two.has(id ?? ''))).toBe(true);

  for (let i = 0; i < 3; i++) await page.getByTestId('header-back').click();
  await page.getByTestId('subject-math').click();
  await page.getByTestId('menu-pyramids').click();
  await page.getByTestId('settings-toggle').click();
  await expect(page.getByTestId('setting-math-pyramid-max-value')).toHaveValue('100');

  await page.getByTestId('header-back').click();
  await page.getByTestId('header-back').click();
  await page.getByTestId('grade-badge').click();
  await page.getByTestId('grade-1').click();
  await page.getByTestId('subject-math').click();
  await page.getByTestId('menu-pyramids').click();
  await page.getByTestId('settings-toggle').click();
  await expect(page.getByTestId('setting-math-pyramid-max-value')).toHaveValue('20');
});

// Phones (up to 640px wide, large text too): one subject card per row, no text sticking out.
for (const [width, height, fontScale] of [
  [360, 740, 1],
  [600, 900, 1],
  [412, 915, 1.5],
] as const) {
  test(`subject cards at ${width}px, text ${fontScale * 100}%: one per row, nothing sticks out`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/2');
    if (fontScale !== 1)
      await page.addStyleTag({ content: `html { font-size: ${fontScale * 100}% }` });
    const cards = page.locator('.app-card');
    await expect(cards).toHaveCount(3);
    const boxes = await cards.evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        // Drawn boxes only: an icon's clip path has no box (0 × 0 at the page's corner).
        const inside = [...el.querySelectorAll('*')].every((c) => {
          const b = c.getBoundingClientRect();
          if (b.width === 0 && b.height === 0) return true;
          return b.left >= r.left - 0.5 && b.right <= r.right + 0.5;
        });
        return { left: r.left, top: r.top, inside };
      }),
    );
    expect(new Set(boxes.map((b) => Math.round(b.left))).size).toBe(1);
    expect(boxes[0].top).toBeLessThan(boxes[1].top);
    for (const b of boxes) expect(b.inside).toBe(true);
    // The last card can be reached (scrolled to) even with large text.
    await cards.last().scrollIntoViewIfNeeded();
    await expect(cards.last()).toBeInViewport({ ratio: 1 });
  });
}

// The hub card of each subject lists exactly the games the grade enables (grades.ts),
// in menu order, each with the one icon it has everywhere (its menu card, its header).
const HUB_GAMES: Record<string, Record<string, string[]>> = {
  '1': {
    english: [
      'english-learn',
      'english-pexeso',
      'english-quiz',
      'english-truefalse',
      'english-chain',
      'english-speech',
    ],
    math: ['math-learn', 'math-pyramids', 'math-cauldron', 'math-train'],
  },
  '2': {
    english: [
      'english-learn',
      'english-pexeso',
      'english-quiz',
      'english-truefalse',
      'english-chain',
      'english-speech',
    ],
    math: ['math-pyramids', 'math-cauldron', 'math-problems'],
    world: ['world-clock'],
  },
};

for (const [grade, subjects] of Object.entries(HUB_GAMES)) {
  test(`the grade ${grade} hub shows each subject's enabled games`, async ({ page }) => {
    await page.goto(`/${grade}`);
    await expect(page.locator('[data-testid^="subject-"][data-subject]')).toHaveCount(
      Object.keys(subjects).length,
    );
    for (const [subject, games] of Object.entries(subjects)) {
      const card = page.getByTestId(`subject-${subject}`);
      await expect(card.locator('.app-card-icon [data-icon]')).toHaveAttribute(
        'data-icon',
        `subject-${subject}`,
      );
      const chips = page.getByTestId(`subject-${subject}-games`).locator('li [data-icon]');
      await expect(chips).toHaveCount(games.length);
      expect(await chips.evaluateAll((els) => els.map((e) => e.getAttribute('data-icon')))).toEqual(
        games,
      );
      // Each chip is named for screen readers.
      await expect(page.getByTestId(`subject-${subject}-games`).locator('li')).toHaveCount(
        games.length,
      );
    }
  });
}
