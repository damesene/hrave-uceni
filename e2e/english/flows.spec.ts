import { category, customSelection } from '../data';
import { expect, MINIMAL_SETTINGS, test } from '../fixtures';
import { steppersSurviveReload } from '../play';

/** Characterization of today's flows (plan step 0.8). */

const unit1 = category('unit1');

test.describe('custom selection', () => {
  test('pick words, play every game, find them preselected on return', async ({ page }) => {
    const [first, second] = unit1.words;
    await page.goto('/1/english/custom/select');
    await expect(page.getByTestId('picker-confirm')).toHaveCount(0);

    await page.locator('[data-testid="picker-category"][data-category="unit1"]').click();
    await page.locator(`[data-testid="picker-word"][data-word="${first.id}"]`).check();
    await page.locator(`[data-testid="picker-word"][data-word="${second.id}"]`).check();
    await expect(page.getByTestId('picker-confirm')).toContainText('2 slovíčka');
    await page.getByTestId('picker-confirm').click();

    await expect(page).toHaveURL('/1/english/custom');
    await page.getByTestId('menu-learn').click();
    await expect(page).toHaveURL('/1/english/custom/learn');
    await expect(page.getByTestId('learn-card')).toHaveCount(2);
    for (const [game, key] of [
      ['pexeso', 'pexeso-card'],
      ['quiz', 'quiz-question'],
      ['truefalse', 'truefalse-card'],
      ['chain', 'chain-memorize-card'],
      ['speech', 'speech-card'],
    ]) {
      await page.goto('/1/english/custom');
      await page.getByTestId(`menu-${game}`).click();
      await expect(page).toHaveURL(`/1/english/custom/${game}`);
      await expect(page.getByTestId(key).first()).toBeVisible();
    }

    await page.goto('/1/english/custom/select');
    await page.locator('[data-testid="picker-category"][data-category="unit1"]').click();
    await expect(page.locator('[data-testid="picker-word"]:checked')).toHaveCount(2);
    await expect(page.getByTestId('picker-confirm')).toContainText('2 slovíčka');
  });

  test('select all and whole categories', async ({ page }) => {
    await page.goto('/1/english/custom/select');
    await page.getByTestId('picker-all').click();
    await expect(page.getByTestId('picker-confirm')).toContainText('81 slovíček');
    await page.getByTestId('picker-all').click();
    await expect(page.getByTestId('picker-confirm')).toHaveCount(0);

    await page
      .locator(
        '[data-testid="picker-category"][data-category="unit2"] [data-testid="picker-category-check"]',
      )
      .check();
    await expect(page.getByTestId('picker-confirm')).toContainText('11 slovíček');
  });

  for (const path of ['/1/english/custom', '/1/english/custom/quiz']) {
    test(`empty selection at ${path} goes to the picker`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL('/1/english/custom/select');
    });
  }
});

test.describe('settings survive a reload', () => {
  test('steppers on /1/english/unit1', ({ page }) =>
    steppersSurviveReload(page, '/1/english/unit1', [
      'setting-en-max-game',
      'setting-en-max-pexeso',
      'setting-en-max-chain',
    ]));

  test('typed stepper value is clamped to its limits', async ({ page }) => {
    await page.goto('/1/english/unit1');
    const toggle = page.getByTestId('settings-toggle');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const input = page.getByTestId('setting-en-max-chain-value');
    await input.fill('99');
    await input.blur();
    await expect(input).toHaveValue('6');
    await page.reload();
    await page.getByTestId('settings-toggle').click();
    await expect(input).toHaveValue('6');
  });

  test('card language', async ({ page }) => {
    await page.goto('/1/english/unit1');
    await page.getByTestId('settings-toggle').click();
    const toggle = page.getByTestId('setting-en-language');
    await expect(toggle).toContainText('🇨🇿 česky → 🇬🇧 anglicky');
    await toggle.click();
    await expect(toggle).toContainText('🇬🇧 anglicky → 🇨🇿 česky');
    await page.reload();
    await page.getByTestId('settings-toggle').click();
    await expect(toggle).toContainText('🇬🇧 anglicky → 🇨🇿 česky');
  });
});

test.describe('results page', () => {
  // [query, medal, big score or time, what it counts, closing line]
  const CASES = [
    ['correct=10&total=10', '🥇', '10 / 10', 'správných odpovědí', 'Jsi šampion!'],
    ['correct=8&total=10', '🥈', '8 / 10', 'správných odpovědí', 'Ještě trochu trénuj!'],
    ['correct=3&total=10', '🥉', '3 / 10', 'správných odpovědí', 'Příště to bude ještě lepší.'],
    ['correct=6&total=6&time=100&mode=pexeso', '🥇', '⏱ 1:40', 'Všech 6 párů', 'Jsi šampion!'],
    [
      'correct=6&total=6&time=200&mode=pexeso',
      '🥈',
      '⏱ 3:20',
      'Všech 6 párů',
      'Ještě trochu trénuj!',
    ],
    [
      'correct=6&total=6&time=240&mode=pexeso',
      '🥉',
      '⏱ 4:00',
      'Všech 6 párů',
      'Příště to bude ještě lepší.',
    ],
    ['correct=3&total=3&time=29&mode=chain', '🥇', '⏱ 0:29', 'Správné pořadí', 'Jsi šampion!'],
    [
      'correct=3&total=3&time=30&mode=chain',
      '🥈',
      '⏱ 0:30',
      'Správné pořadí',
      'Ještě trochu trénuj!',
    ],
    [
      'correct=3&total=3&time=60&mode=chain',
      '🥉',
      '⏱ 1:00',
      'Správné pořadí',
      'Příště to bude ještě lepší.',
    ],
    // A time mode without a time falls back to the score tiers.
    ['correct=2&total=3&mode=chain', '🥈', '2 / 3', 'správných odpovědí', 'Ještě trochu trénuj!'],
  ] as const;

  for (const [query, medal, score, label, text] of CASES) {
    test(`?${query}`, async ({ page }) => {
      await page.goto(`/1/english/unit1/results?${query}`);
      await expect(page.getByTestId('done-medal')).toHaveText(medal);
      await expect(page.getByTestId('done-score')).toHaveText(score);
      await expect(page.getByTestId('done-label')).toHaveText(label);
      await expect(page.getByTestId('done-text')).toHaveText(text);
      // A URL without the game (as games wrote before) offers the menu only.
      await expect(page.getByTestId('done-restart')).toHaveCount(0);
      await page.getByTestId('done-home').click();
      await expect(page).toHaveURL('/1/english/unit1');
    });
  }

  test('play the game named in the URL again', async ({ page }) => {
    await page.goto('/1/english/unit1/results?correct=8&total=10&game=quiz');
    await expect(page.getByTestId('done-title')).toHaveText('Dobrá práce!');
    await page.getByTestId('done-restart').click();
    await expect(page).toHaveURL('/1/english/unit1/quiz');
  });

  test('an unknown game in the URL offers the menu only', async ({ page }) => {
    await page.goto('/1/english/unit1/results?correct=8&total=10&game=chess');
    await expect(page.getByTestId('done-medal')).toHaveText('🥈');
    await expect(page.getByTestId('done-restart')).toHaveCount(0);
  });

  test('Learn (no score) offers the menu only', async ({ page }) => {
    await page.goto('/1/english/unit1/results?correct=8&total=10&game=learn');
    await expect(page.getByTestId('done-medal')).toHaveText('🥈');
    await expect(page.getByTestId('done-restart')).toHaveCount(0);
  });
});

test.describe('results of a game the word set can no longer fill', () => {
  // One word: Quiz needs two, so playing it again would bounce back to the menu.
  test.use({ storage: { ...MINIMAL_SETTINGS, ...customSelection(unit1.words.slice(0, 1)) } });

  test('offer the menu only', async ({ page }) => {
    await page.goto('/1/english/custom/results?correct=1&total=1&game=quiz');
    await expect(page.getByTestId('done-medal')).toHaveText('🥇');
    await expect(page.getByTestId('done-restart')).toHaveCount(0);
  });
});

test.describe('custom selection results', () => {
  test.use({ storage: { ...MINIMAL_SETTINGS, ...customSelection(unit1.words.slice(0, 3)) } });

  test('lead back to the custom menu', async ({ page }) => {
    await page.goto('/1/english/custom/results?correct=3&total=3');
    await expect(page.getByTestId('done-medal')).toHaveText('🥇');
    await page.getByTestId('done-home').click();
    await expect(page).toHaveURL('/1/english/custom');
  });
});

// 1.8: a game needing more distinct words than the selection has is shown disabled.
test.describe('custom selection of one word', () => {
  test.use({ storage: { ...MINIMAL_SETTINGS, ...customSelection(unit1.words.slice(0, 1)) } });

  test('offers only the games one word can play', async ({ page }) => {
    await page.goto('/1/english/custom');
    for (const game of ['learn', 'speech']) {
      await expect(page.getByTestId(`menu-${game}`)).toHaveAttribute(
        'href',
        `/1/english/custom/${game}`,
      );
    }
    for (const game of ['pexeso', 'quiz', 'truefalse', 'chain']) {
      const card = page.getByTestId(`menu-${game}`);
      await expect(card).toHaveAttribute('aria-disabled', 'true');
      await expect(card).not.toHaveAttribute('href');
      await expect(card).toContainText('Potřebuje aspoň 2 různá slovíčka');
    }
  });

  for (const game of ['pexeso', 'quiz', 'truefalse', 'chain']) {
    test(`a direct ${game} URL goes back to the menu`, async ({ page }) => {
      await page.goto(`/1/english/custom/${game}`);
      await expect(page).toHaveURL('/1/english/custom');
    });
  }
});

test('the quiz card description follows the card language', async ({ page }) => {
  await page.goto('/1/english/unit1');
  await expect(page.getByTestId('menu-quiz')).toContainText('Vyber správné anglické slovo');
  await page.getByTestId('settings-toggle').click();
  await page.getByTestId('setting-en-language').click();
  await expect(page.getByTestId('menu-quiz')).toContainText('Vyber správné české slovo');
});

// The gold medal's confetti fell over the sticky header (both z-index 100, the pieces on <body>).
test('confetti falls under the header', async ({ page }) => {
  await page.goto('/1/english/unit1/results?correct=3&total=3&game=quiz');
  await expect(page.getByTestId('done-medal')).toHaveText('🥇');
  const piece = page.locator('.confetti-piece').first();
  await expect(piece).toBeAttached();
  const layers = await piece.evaluate((el) => {
    const header = document.querySelector('.sticky-header')!;
    return {
      // Same stacking context: the shell holds both.
      sameShell: el.parentElement === header.closest('.app'),
      piece: Number(getComputedStyle(el).zIndex),
      header: Number(getComputedStyle(header).zIndex),
    };
  });
  expect(layers.sameShell).toBe(true);
  expect(layers.piece).toBeLessThan(layers.header);
});

// Three stars always, the ones not earned drawn empty (not one ⭐ for bronze).
for (const [correct, earned] of [
  [3, 3],
  [2, 2],
  [1, 1],
] as const)
  test(`${correct} of 3 right: three stars, ${earned} earned`, async ({ page }) => {
    await page.goto(`/1/english/unit1/results?correct=${correct}&total=3&game=quiz`);
    const stars = page.getByTestId('done-stars');
    await expect(stars).toHaveAttribute('aria-label', `${earned} z 3 hvězd`);
    await expect(stars.locator('svg')).toHaveCount(3);
    await expect(stars.locator('svg.earned')).toHaveCount(earned);
  });
