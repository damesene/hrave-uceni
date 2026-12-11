import { category, customSelection } from '../data';
import { expect, MINIMAL_SETTINGS, test } from '../fixtures';
import { nudge } from '../play';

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
  const STEPPERS: [string, string[]][] = [
    ['/1/english/unit1', ['setting-en-max-game', 'setting-en-max-pexeso', 'setting-en-max-chain']],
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

  test('typed stepper value is clamped to its limits', async ({ page }) => {
    await page.goto('/1/english/unit1');
    await page.getByTestId('settings-toggle').click();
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
  const CASES = [
    { query: 'correct=10&total=10', medal: '🥇', text: 'Správně 10 z 10. Jsi šampion!' },
    { query: 'correct=8&total=10', medal: '🥈', text: 'Správně 8 z 10. Ještě trochu trénuj!' },
    { query: 'correct=3&total=10', medal: '🥉', text: 'Správně 3 z 10. Zkus to znovu!' },
    {
      query: 'correct=6&total=6&time=100&mode=pexeso',
      medal: '🥇',
      text: 'Všech 6 párů za 1:40. Jsi šampion!',
    },
    {
      query: 'correct=6&total=6&time=200&mode=pexeso',
      medal: '🥈',
      text: 'Všech 6 párů za 3:20. Ještě trochu trénuj!',
    },
    {
      query: 'correct=6&total=6&time=240&mode=pexeso',
      medal: '🥉',
      text: 'Všech 6 párů za 4:00. Zkus to znovu!',
    },
    {
      query: 'correct=3&total=3&time=29&mode=chain',
      medal: '🥇',
      text: 'Správné pořadí za 0:29. Jsi šampion!',
    },
    {
      query: 'correct=3&total=3&time=30&mode=chain',
      medal: '🥈',
      text: 'Správné pořadí za 0:30. Ještě trochu trénuj!',
    },
    {
      query: 'correct=3&total=3&time=60&mode=chain',
      medal: '🥉',
      text: 'Správné pořadí za 1:00. Zkus to znovu!',
    },
    // A time mode without a time falls back to the score tiers.
    {
      query: 'correct=2&total=3&mode=chain',
      medal: '🥈',
      text: 'Správně 2 z 3. Ještě trochu trénuj!',
    },
  ];

  for (const c of CASES) {
    test(`?${c.query}`, async ({ page }) => {
      await page.goto(`/1/english/unit1/results?${c.query}`);
      await expect(page.getByTestId('results-medal')).toHaveText(c.medal);
      await expect(page.getByTestId('results-text')).toHaveText(c.text);
      await page.getByTestId('results-menu').click();
      await expect(page).toHaveURL('/1/english/unit1');
    });
  }
});

test.describe('custom selection results', () => {
  test.use({ storage: { ...MINIMAL_SETTINGS, ...customSelection(unit1.words.slice(0, 3)) } });

  test('lead back to the custom menu', async ({ page }) => {
    await page.goto('/1/english/custom/results?correct=3&total=3');
    await expect(page.getByTestId('results-medal')).toHaveText('🥇');
    await page.getByTestId('results-menu').click();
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
