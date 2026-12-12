import { category, categories, gradeCategories } from '../data';
import { audioLog, expect, gradeStorage, MINIMAL_SETTINGS, say, test } from '../fixtures';
import {
  expectRound,
  answerQuiz,
  answerTrueFalse,
  matchPexeso,
  skipPause,
  sortChain,
} from '../play';

/** Plan step 3.4: grade 2 has its own words (Shine Now 2). */

const grade2 = gradeCategories('2');
const unit1 = category('unit1', '2');
const grade2Ids = new Set(grade2.flatMap((c) => c.words.map((w) => w.id)));
const grade1Ids = new Set(categories.flatMap((c) => c.words.map((w) => w.id)));

test.use({
  storage: {
    ...MINIMAL_SETTINGS,
    'hrave-uceni:grade': '2',
    ...gradeStorage('2', {
      'en:max-game': '3',
      'en:max-pexeso': '4',
      'en:max-chain': '2',
      'math:cauldron-count': '1',
    }),
  },
});

test('the category grid shows grade 2 units', async ({ page }) => {
  await page.goto('/2/english');
  const cards = page.getByTestId('menu-category');
  await expect(cards).toHaveCount(grade2.length);
  // "Unit 1 – Narozeniny" shows as "Unit 1" above "Narozeniny".
  for (const part of grade2[0].name.split(' – ')) await expect(cards.first()).toContainText(part);
  await expect(page.getByTestId('header-subtitle')).toHaveText('2. třída');
  await cards.first().click();
  await expect(page).toHaveURL('/2/english/unit1');
  await expect(page.getByTestId('header-subtitle')).toHaveText(
    `2. třída · ${unit1.icon} ${unit1.name}`,
  );
  await expect(page.getByTestId('menu-quiz')).toBeVisible();
});

test("Learn shows grade 2's words and speaks their audio", async ({ page }) => {
  await page.goto('/2/english/unit1/learn');
  const cards = page.getByTestId('learn-card');
  await expect(cards).toHaveCount(unit1.words.length);
  const word = unit1.words[0];
  const card = page.locator(`[data-testid="learn-card"][data-word="${word.id}"]`);
  await card.click();
  // The pause between the two languages.
  await skipPause(page);
  await expect(card).not.toHaveClass(/speaking/);
  expect((await audioLog(page)).slice(-2)).toEqual([
    `/audio/words/${word.id}_cs.mp3`,
    `/audio/words/${word.id}_en.mp3`,
  ]);
});

test('Quiz asks grade 2 words', async ({ page }) => {
  // Telling the grades apart needs words only grade 2 has (D10 allows shared identical words).
  expect(unit1.words.filter((w) => grade1Ids.has(w.id))).toEqual([]);
  await page.goto('/2/english/unit1/quiz');
  const asked = await page.getByTestId('quiz-question').getAttribute('data-word');
  expect(grade2Ids.has(asked ?? '')).toBe(true);
  expect(grade1Ids.has(asked ?? '')).toBe(false);
  await answerQuiz(page, 3);
  await expect(page).toHaveURL('/2/english/unit1/results?correct=3&total=3&game=quiz');
});

test('True/False: all answers right', async ({ page }) => {
  await page.goto('/2/english/unit2/truefalse');
  await answerTrueFalse(page, 3);
  await expect(page).toHaveURL('/2/english/unit2/results?correct=3&total=3&game=truefalse');
});

test('Pexeso: all pairs found', async ({ page }) => {
  await page.goto('/2/english/unit3/pexeso');
  await expect(page.getByTestId('pexeso-card')).toHaveCount(8);
  await matchPexeso(page);
  await expect(page).toHaveURL(
    /\/2\/english\/unit3\/results\?correct=4&total=4&time=\d+&mode=pexeso&game=pexeso$/,
  );
});

test('Memory Chain: sorted by drag and drop', async ({ page }) => {
  await page.goto('/2/english/unit6/chain');
  await expect(page.getByTestId('chain-memorize-card')).toHaveCount(2);
  await sortChain(page);
  await page.getByTestId('chain-confirm').click();
  await page.getByTestId('chain-results').click();
  await expect(page).toHaveURL(
    /\/2\/english\/unit6\/results\?correct=2&total=2&time=\d+&mode=chain&game=chain$/,
  );
});

test('Speech: every word said right', async ({ page }) => {
  await page.goto('/2/english/unit8/speech');
  for (let i = 1; i <= 3; i++) {
    await expectRound(page, i, 3);
    await expect(page.getByTestId('speech-mic')).toBeEnabled();
    const word = await page.getByTestId('speech-card').getAttribute('data-answer');
    await page.getByTestId('speech-mic').click();
    await say(page, word ?? '');
    await expect(page.getByTestId('speech-mic')).toBeDisabled();
    await skipPause(page);
  }
  await expect(page).toHaveURL('/2/english/unit8/results?correct=3&total=3&game=speech');
});

// unit7 has 'chicken' as food; unit6 has it as the animal (different ids, D10).
test('a custom selection mixing both chickens plays', async ({ page }) => {
  const chick = category('unit6', '2').words.find((w) => w.id === 'chicken')!;
  const meat = category('unit7', '2').words.find((w) => w.id === 'chicken-meat')!;
  await page.goto('/2/english/custom/select');
  for (const [unit, w] of [
    ['unit6', chick],
    ['unit7', meat],
    ['unit1', unit1.words[0]],
    ['unit1', unit1.words[1]],
  ] as const) {
    const header = page.locator(`[data-testid="picker-category"][data-category="${unit}"]`);
    const word = page.locator(`[data-testid="picker-word"][data-word="${w.id}"]`);
    if (!(await word.isVisible())) await header.click();
    await word.check();
  }
  await page.getByTestId('picker-confirm').click();
  await expect(page).toHaveURL('/2/english/custom');
  await page.getByTestId('menu-quiz').click();
  await answerQuiz(page, 3);
  await expect(page).toHaveURL('/2/english/custom/results?correct=3&total=3&game=quiz');
  // Grade 1 has no selection of its own.
  await page.goto('/1/english/custom');
  await expect(page).toHaveURL('/1/english/custom/select');
});

test('grade 2 settings are its own', async ({ page }) => {
  await page.goto('/2/english/unit1');
  await page.getByTestId('settings-toggle').click();
  await page.getByTestId('setting-en-max-chain-inc').click();
  await expect(page.getByTestId('setting-en-max-chain-value')).toHaveValue('3');
  const keys = await page.evaluate(() => ({
    two: localStorage.getItem('hrave-uceni:grade-2:en:max-chain'),
    one: localStorage.getItem('hrave-uceni:grade-1:en:max-chain'),
  }));
  expect(keys).toEqual({ two: '3', one: '2' });
});

test.describe('a phone-width screen', { tag: '@touch' }, () => {
  test.use({
    viewport: { width: 430, height: 932 },
    storage: {
      ...MINIMAL_SETTINGS,
      'hrave-uceni:grade': '2',
      ...gradeStorage('2', { 'en:max-chain': '6' }),
    },
  });

  // Two-keycap emoji (1️⃣1️⃣) make wide cards: six of them wrap instead of running off screen.
  // 430px (a large phone) would fit 4 + 2 if the row simply wrapped; the grid keeps 3 + 3.
  test('Memory Chain with six number cards fits, three per line', async ({ page }) => {
    await page.goto('/2/english/unit8/chain');
    const cards = page.getByTestId('chain-memorize-card');
    await expect(cards).toHaveCount(6);
    const boxes = await cards.evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top };
      }),
    );
    // Reading order: cards 1-3 on the first line, 4-6 on the second, in the same columns.
    const tops = boxes.map((b) => Math.round(b.top));
    expect(new Set(tops.slice(0, 3)).size).toBe(1);
    expect(new Set(tops.slice(3)).size).toBe(1);
    expect(tops[3]).toBeGreaterThan(tops[0]);
    expect(Math.round(boxes[3].left)).toBe(Math.round(boxes[0].left));
    for (const { left, right } of boxes) {
      expect(left).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThanOrEqual(430);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      430,
    );
  });

  // Learn put two keycaps and "DEVATENÁCT" side by side: the page scrolled sideways (478px).
  test('Learn with number words fits without scrolling sideways', async ({ page }) => {
    await page.goto('/2/english/unit8/learn');
    await expect(page.getByTestId('learn-card').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      430,
    );
  });
});

// The narrowest phone the app supports: Learn's widest unit still fits.
test.describe('a 360px screen', { tag: '@touch' }, () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test('Learn with number words fits without scrolling sideways', async ({ page }) => {
    await page.goto('/2/english/unit8/learn');
    await expect(page.getByTestId('learn-card').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
  });
});

// A unit's emoji on white in the light themes (a pale shirt vanished on the pale
// blue disc), ringed in the disc colour; the dark themes keep the subject disc.
for (const [theme, white] of [
  ['morning', true],
  ['afternoon', true],
  ['evening', false],
  ['night', false],
] as const)
  test(`${theme}: a unit's emoji disc is ${white ? 'white' : 'the subject disc'}`, async ({
    page,
  }) => {
    await page.addInitScript((t) => localStorage.setItem('hrave-uceni:theme', t), theme);
    await page.goto('/2/english');
    const tile = page.locator('[data-category] .tile').first();
    await expect(tile).toBeVisible();
    const look = await tile.evaluate((el) => {
      const probe = document.createElement('div');
      probe.style.background = 'var(--subject-icon-bg)';
      el.parentElement!.append(probe);
      const disc = getComputedStyle(probe).backgroundColor;
      probe.remove();
      const s = getComputedStyle(el);
      return { bg: s.backgroundColor, disc, ring: s.boxShadow };
    });
    expect(look.bg).toBe(white ? 'rgb(255, 255, 255)' : look.disc);
    expect(look.ring).toContain(look.disc);
  });
