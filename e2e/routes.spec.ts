import { category, customSelection } from './data';
import type { Page } from '@playwright/test';
import { expect, MINIMAL_SETTINGS, test } from './fixtures';

/**
 * The route table (plan step 0.8, updated in 1.9 and 2.2): what each URL renders,
 * where the header's back button leads and whether the game timer shows.
 */
interface RouteCase {
  path: string;
  /** data-testid of an element that only this screen renders. */
  key: string;
  title: string;
  /** Header subtitle after the grade ("1. třída · <this>"); empty: the grade alone. */
  subtitle: string;
  back: string;
  timer: boolean;
}

const unit1 = category('unit1');
const unit1Subtitle = `${unit1.icon} ${unit1.name}`;

const ENGLISH_GAMES: [string, string][] = [
  ['learn', 'learn-card'],
  ['pexeso', 'pexeso-card'],
  ['quiz', 'quiz-question'],
  ['truefalse', 'truefalse-card'],
  ['chain', 'chain-memorize-card'],
  ['speech', 'speech-card'],
];

const ENGLISH: RouteCase[] = [
  {
    path: '/1/english',
    key: 'menu-category',
    title: 'Angličtina',
    subtitle: '',
    back: '/1',
    timer: false,
  },
  {
    path: '/1/english/unit1',
    key: 'menu-learn',
    title: 'Angličtina',
    subtitle: unit1Subtitle,
    back: '/1/english',
    timer: false,
  },
  ...ENGLISH_GAMES.map(([game, key]) => ({
    path: `/1/english/unit1/${game}`,
    key,
    title: 'Angličtina',
    subtitle: unit1Subtitle,
    back: '/1/english/unit1',
    timer: true,
  })),
  {
    path: '/1/english/unit1/results?correct=8&total=10',
    key: 'results',
    title: 'Angličtina',
    subtitle: unit1Subtitle,
    back: '/1/english/unit1',
    timer: false,
  },
  {
    path: '/1/english/custom/results?correct=3&total=3',
    key: 'results',
    title: 'Angličtina',
    subtitle: '✨ Vlastní výběr',
    back: '/1/english/custom',
    timer: false,
  },
  {
    path: '/1/english/custom/select',
    key: 'picker-all',
    title: 'Angličtina',
    subtitle: '✨ Vlastní výběr',
    back: '/1/english',
    timer: false,
  },
  {
    path: '/1/english/custom',
    key: 'menu-learn',
    title: 'Angličtina',
    subtitle: '✨ Vlastní výběr',
    back: '/1/english/custom/select',
    timer: false,
  },
  ...ENGLISH_GAMES.map(([game, key]) => ({
    path: `/1/english/custom/${game}`,
    key,
    title: 'Angličtina',
    subtitle: '✨ Vlastní výběr',
    back: '/1/english/custom',
    timer: true,
  })),
];

const MATH: RouteCase[] = [
  {
    path: '/1/math',
    key: 'menu-learn',
    title: 'Matematika',
    subtitle: '',
    back: '/1',
    timer: false,
  },
  {
    path: '/1/math/learn',
    key: 'menu-addition',
    title: 'Matematika',
    subtitle: '📖 Učení',
    back: '/1/math',
    timer: false,
  },
  {
    path: '/1/math/learn/addition',
    key: 'mathlearn-problem',
    title: 'Matematika',
    subtitle: '📖 Učení: Sčítací',
    back: '/1/math/learn',
    timer: false,
  },
  {
    path: '/1/math/learn/subtraction',
    key: 'mathlearn-problem',
    title: 'Matematika',
    subtitle: '📖 Učení: Odčítací',
    back: '/1/math/learn',
    timer: false,
  },
  {
    path: '/1/math/pyramids',
    key: 'menu-mixed',
    title: 'Matematika',
    subtitle: '▲ Pyramidy',
    back: '/1/math',
    timer: false,
  },
  ...['addition', 'subtraction', 'mixed'].map((kind) => ({
    path: `/1/math/pyramids/${kind}`,
    key: 'pyramid-cell',
    title: 'Matematika',
    // Mixed pyramids have no type name in the header.
    subtitle: `▲ Pyramidy${kind === 'addition' ? ': Sčítací' : kind === 'subtraction' ? ': Odčítací' : ''}`,
    back: '/1/math/pyramids',
    timer: false,
  })),
  {
    path: '/1/math/cauldron',
    key: 'menu-play',
    title: 'Matematika',
    subtitle: '🧙 Kotlík',
    back: '/1/math',
    timer: false,
  },
  {
    path: '/1/math/cauldron/play',
    key: 'cauldron',
    title: 'Matematika',
    subtitle: '🧙 Kotlík',
    back: '/1/math/cauldron',
    timer: false,
  },
  {
    path: '/1/math/train',
    key: 'menu-play',
    title: 'Matematika',
    subtitle: '🚂 Vlak',
    back: '/1/math',
    timer: false,
  },
  {
    path: '/1/math/train/play',
    key: 'train',
    title: 'Matematika',
    subtitle: '🚂 Vlak',
    back: '/1/math/train',
    timer: false,
  },
];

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

test('grade 2 math menu has only Pyramids and Cauldron', async ({ page }) => {
  await page.goto('/2/math');
  await expect(page.getByTestId('menu-pyramids')).toBeVisible();
  await expect(page.getByTestId('menu-cauldron')).toBeVisible();
  await expect(page.getByTestId('menu-learn')).toHaveCount(0);
  await expect(page.getByTestId('menu-train')).toHaveCount(0);
});

test('grade 2 math limits go to 100 (D13)', async ({ page }) => {
  await page.goto('/2/math/pyramids');
  await page.getByTestId('settings-toggle').click();
  const pyramid = page.getByTestId('setting-math-pyramid-max-value');
  await expect(pyramid).toHaveValue('100');
  await expect(pyramid).toHaveAttribute('min', '20');
  await page.goto('/2/math/cauldron');
  await page.getByTestId('settings-toggle').click();
  const cauldron = page.getByTestId('setting-math-cauldron-max-value');
  await expect(cauldron).toHaveValue('50');
  await expect(cauldron).toHaveAttribute('min', '20');
  await expect(cauldron).toHaveAttribute('max', '100');
});

// D6 (2.2): a game or variant the grade does not enable goes to the grade home. A disabled
// subject has unit tests (grade-guard.test.ts); no configured grade lacks one now.
for (const path of [
  '/2/math/learn',
  '/2/math/learn/addition',
  '/2/math/train',
  '/2/math/train/play',
]) {
  test(`${path} is not in grade 2 and goes to its home`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL('/2');
  });
}

// Prvouka is not in grade 1 (D6): its pages go to the grade home.
for (const path of [
  '/1/world',
  '/1/world/clock',
  '/1/world/clock/digital',
  '/1/world/clock/analog',
]) {
  test(`${path} is not in grade 1 and goes to its home`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL('/1');
  });
}

async function checkRoute(page: Page, r: RouteCase): Promise<void> {
  await page.goto(r.path);
  await expect(page.getByTestId(r.key).first()).toBeVisible();
  await expect(page.getByTestId('header-title')).toContainText(r.title);
  const subtitle = page.getByTestId('header-subtitle');
  const grade = `${r.path.split('/')[1]}. třída`;
  await expect(subtitle).toHaveText(r.subtitle ? `${grade} · ${r.subtitle}` : grade);

  const timer = page.getByTestId('header-timer');
  if (r.timer) await expect(timer).toBeVisible();
  else await expect(timer).toHaveCount(0);

  await page.getByTestId('header-back').click();
  await expect(page).toHaveURL(r.back);
  // Leaving a game hides the timer.
  await expect(page.getByTestId('header-timer')).toHaveCount(0);
}

// Plan 3.3 (D13): grade 2 math is Pyramids and Cauldron only.
const GRADE_2_MATH: RouteCase[] = [
  {
    path: '/2/math',
    key: 'menu-pyramids',
    title: 'Matematika',
    subtitle: '',
    back: '/2',
    timer: false,
  },
  {
    path: '/2/math/pyramids',
    key: 'menu-mixed',
    title: 'Matematika',
    subtitle: '▲ Pyramidy',
    back: '/2/math',
    timer: false,
  },
  {
    path: '/2/math/pyramids/mixed',
    key: 'pyramid-cell',
    title: 'Matematika',
    subtitle: '▲ Pyramidy',
    back: '/2/math/pyramids',
    timer: false,
  },
  {
    path: '/2/math/cauldron/play',
    key: 'cauldron',
    title: 'Matematika',
    subtitle: '🧙 Kotlík',
    back: '/2/math/cauldron',
    timer: false,
  },
];

// Plan 3.4: grade 2 English, the same pages with grade 2's words.
const g2unit1 = category('unit1', '2');
const g2Subtitle = `${g2unit1.icon} ${g2unit1.name}`;
const GRADE_2_ENGLISH: RouteCase[] = [
  {
    path: '/2/english',
    key: 'menu-category',
    title: 'Angličtina',
    subtitle: '',
    back: '/2',
    timer: false,
  },
  {
    path: '/2/english/unit1',
    key: 'menu-learn',
    title: 'Angličtina',
    subtitle: g2Subtitle,
    back: '/2/english',
    timer: false,
  },
  ...ENGLISH_GAMES.map(([game, key]) => ({
    path: `/2/english/unit1/${game}`,
    key,
    title: 'Angličtina',
    subtitle: g2Subtitle,
    back: '/2/english/unit1',
    timer: true,
  })),
  {
    path: '/2/english/custom/select',
    key: 'picker-all',
    title: 'Angličtina',
    subtitle: '✨ Vlastní výběr',
    back: '/2/english',
    timer: false,
  },
];

// Prvouka (grade 2): the menu, the clock's faces and the games.
const GRADE_2_WORLD: RouteCase[] = [
  {
    path: '/2/world',
    key: 'menu-clock',
    title: 'Prvouka',
    subtitle: '',
    back: '/2',
    timer: false,
  },
  {
    path: '/2/world/clock',
    key: 'menu-analog',
    title: 'Prvouka',
    subtitle: '🕒 Kolik je hodin?',
    back: '/2/world',
    timer: false,
  },
  ...[
    ['digital', 'digitální'],
    ['analog', 'ručičkové'],
  ].map(([kind, name]) => ({
    path: `/2/world/clock/${kind}`,
    key: 'clock-game',
    title: 'Prvouka',
    subtitle: `🕒 Kolik je hodin? · ${name}`,
    back: '/2/world/clock',
    timer: true,
  })),
];

for (const r of [...ENGLISH, ...MATH, ...GRADE_2_ENGLISH, ...GRADE_2_MATH, ...GRADE_2_WORLD]) {
  test(`route ${r.path}`, ({ page }) => checkRoute(page, r));
}

// Fixed in 1.7 (results.ts): a results URL no game writes used to leave the page blank.
for (const [results, menu] of [
  ['/1/english/unit1/results', '/1/english/unit1'],
  ['/1/english/custom/results', '/1/english/custom'],
]) {
  for (const query of [
    'correct=0&total=0',
    'correct=4&total=3',
    'correct=1&total=3&mode=x',
    'correct=1&total=3&time=abc',
  ]) {
    test(`results ${results}?${query} go back to the menu`, async ({ page }) => {
      await page.goto(`${results}?${query}`);
      await expect(page).toHaveURL(menu);
    });
  }
}

test('english home lists every category and the custom selection', async ({ page }) => {
  await page.goto('/1/english');
  await expect(page.getByTestId('menu-category')).toHaveCount(8);
  await expect(page.getByTestId('menu-custom')).toBeVisible();
  await page.locator('[data-testid="menu-category"][data-category="unit3"]').click();
  await expect(page).toHaveURL('/1/english/unit3');
});

test('math home leads to every section', async ({ page }) => {
  for (const [id, url] of [
    ['menu-learn', '/1/math/learn'],
    ['menu-pyramids', '/1/math/pyramids'],
    ['menu-cauldron', '/1/math/cauldron'],
    ['menu-train', '/1/math/train'],
  ]) {
    await page.goto('/1/math');
    await page.getByTestId(id).click();
    await expect(page).toHaveURL(url);
  }
});

test('game menu leads to every game', async ({ page }) => {
  for (const [game] of ENGLISH_GAMES) {
    await page.goto('/1/english/unit1');
    await page.getByTestId(`menu-${game}`).click();
    await expect(page).toHaveURL(`/1/english/unit1/${game}`);
  }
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
