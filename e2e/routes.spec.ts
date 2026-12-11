import { category, customSelection } from './data';
import type { Page } from '@playwright/test';
import { expect, MINIMAL_SETTINGS, test } from './fixtures';

/**
 * The route table (plan step 0.8, updated in 1.9): what each URL renders,
 * where the header's back button leads and whether the game timer shows.
 */
interface RouteCase {
  path: string;
  /** data-testid of an element that only this screen renders. */
  key: string;
  title: string;
  /** Header subtitle; empty string means the subtitle is hidden. */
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
    path: '/english',
    key: 'menu-category',
    title: 'Angličtina',
    subtitle: '',
    back: '/',
    timer: false,
  },
  {
    path: '/english/unit1',
    key: 'menu-learn',
    title: 'Angličtina',
    subtitle: unit1Subtitle,
    back: '/english',
    timer: false,
  },
  ...ENGLISH_GAMES.map(([game, key]) => ({
    path: `/english/unit1/${game}`,
    key,
    title: 'Angličtina',
    subtitle: unit1Subtitle,
    back: '/english/unit1',
    timer: true,
  })),
  {
    path: '/english/unit1/results?correct=8&total=10',
    key: 'results',
    title: 'Angličtina',
    subtitle: unit1Subtitle,
    back: '/english/unit1',
    timer: false,
  },
  {
    path: '/english/custom/results?correct=3&total=3',
    key: 'results',
    title: 'Angličtina',
    subtitle: '✨ Vlastní výběr',
    back: '/english/custom',
    timer: false,
  },
  {
    path: '/english/custom/select',
    key: 'picker-all',
    title: 'Angličtina',
    subtitle: '✨ Vlastní výběr',
    back: '/english',
    timer: false,
  },
  {
    path: '/english/custom',
    key: 'menu-learn',
    title: 'Angličtina',
    subtitle: '✨ Vlastní výběr',
    back: '/english/custom/select',
    timer: false,
  },
  ...ENGLISH_GAMES.map(([game, key]) => ({
    path: `/english/custom/${game}`,
    key,
    title: 'Angličtina',
    subtitle: '✨ Vlastní výběr',
    back: '/english/custom',
    timer: true,
  })),
];

const MATH: RouteCase[] = [
  { path: '/math', key: 'menu-learn', title: 'Matematika', subtitle: '', back: '/', timer: false },
  {
    path: '/math/learn',
    key: 'menu-addition',
    title: 'Matematika',
    subtitle: '📖 Učení',
    back: '/math',
    timer: false,
  },
  {
    path: '/math/learn/addition',
    key: 'mathlearn-problem',
    title: 'Matematika',
    subtitle: '📖 Učení: Sčítací',
    back: '/math/learn',
    timer: false,
  },
  {
    path: '/math/learn/subtraction',
    key: 'mathlearn-problem',
    title: 'Matematika',
    subtitle: '📖 Učení: Odčítací',
    back: '/math/learn',
    timer: false,
  },
  {
    path: '/math/pyramids',
    key: 'menu-mixed',
    title: 'Matematika',
    subtitle: '▲ Pyramidy',
    back: '/math',
    timer: false,
  },
  ...['addition', 'subtraction', 'mixed'].map((kind) => ({
    path: `/math/pyramids/${kind}`,
    key: 'pyramid-cell',
    title: 'Matematika',
    // Mixed pyramids have no type name in the header.
    subtitle: `▲ Pyramidy${kind === 'addition' ? ': Sčítací' : kind === 'subtraction' ? ': Odčítací' : ''}`,
    back: '/math/pyramids',
    timer: false,
  })),
  {
    path: '/math/cauldron',
    key: 'menu-play',
    title: 'Matematika',
    subtitle: '🧙 Kotlík',
    back: '/math',
    timer: false,
  },
  {
    path: '/math/cauldron/play',
    key: 'cauldron',
    title: 'Matematika',
    subtitle: '🧙 Kotlík',
    back: '/math/cauldron',
    timer: false,
  },
  {
    path: '/math/train',
    key: 'menu-play',
    title: 'Matematika',
    subtitle: '🚂 Vlak',
    back: '/math',
    timer: false,
  },
  {
    path: '/math/train/play',
    key: 'train',
    title: 'Matematika',
    subtitle: '🚂 Vlak',
    back: '/math/train',
    timer: false,
  },
];

test.use({ storage: { ...MINIMAL_SETTINGS, ...customSelection(unit1.words.slice(0, 4)) } });

test('landing page links to both subjects', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hravé');
  await expect(page.getByTestId('subject-english')).toHaveAttribute('href', '/english');
  await expect(page.getByTestId('subject-math')).toHaveAttribute('href', '/math');
});

async function checkRoute(page: Page, r: RouteCase): Promise<void> {
  await page.goto(r.path);
  await expect(page.getByTestId(r.key).first()).toBeVisible();
  await expect(page.getByTestId('header-title')).toContainText(r.title);
  const subtitle = page.getByTestId('header-subtitle');
  if (r.subtitle) await expect(subtitle).toHaveText(r.subtitle);
  else await expect(subtitle).toHaveText('');

  const timer = page.getByTestId('header-timer');
  if (r.timer) await expect(timer).toBeVisible();
  else await expect(timer).toHaveCount(0);

  await page.getByTestId('header-back').click();
  await expect(page).toHaveURL(r.back);
  // Leaving a game hides the timer.
  await expect(page.getByTestId('header-timer')).toHaveCount(0);
}

for (const r of [...ENGLISH, ...MATH]) {
  test(`route ${r.path}`, ({ page }) => checkRoute(page, r));
}

// Fixed in 1.7 (results.ts): a results URL no game writes used to leave the page blank.
for (const [results, menu] of [
  ['/english/unit1/results', '/english/unit1'],
  ['/english/custom/results', '/english/custom'],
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
  await page.goto('/english');
  await expect(page.getByTestId('menu-category')).toHaveCount(8);
  await expect(page.getByTestId('menu-custom')).toBeVisible();
  await page.locator('[data-testid="menu-category"][data-category="unit3"]').click();
  await expect(page).toHaveURL('/english/unit3');
});

test('math home leads to every section', async ({ page }) => {
  for (const [id, url] of [
    ['menu-learn', '/math/learn'],
    ['menu-pyramids', '/math/pyramids'],
    ['menu-cauldron', '/math/cauldron'],
    ['menu-train', '/math/train'],
  ]) {
    await page.goto('/math');
    await page.getByTestId(id).click();
    await expect(page).toHaveURL(url);
  }
});

test('game menu leads to every game', async ({ page }) => {
  for (const [game] of ENGLISH_GAMES) {
    await page.goto('/english/unit1');
    await page.getByTestId(`menu-${game}`).click();
    await expect(page).toHaveURL(`/english/unit1/${game}`);
  }
});

// D5 (1.9): the old custom selection URLs redirect in one hop, query kept.
for (const [from, to] of [
  ['/english/custom/latest', '/english/custom'],
  ['/english/custom/latest/quiz', '/english/custom/quiz'],
  ['/english/custom/latest/results?correct=3&total=3', '/english/custom/results?correct=3&total=3'],
]) {
  test(`legacy ${from} → ${to}`, async ({ page }) => {
    await page.goto(from);
    await expect(page).toHaveURL(to);
  });
}

// D6 (1.8): unknown category, math type or game is the 404 page (they used to redirect).
test.describe('unknown values are not found', () => {
  for (const path of [
    '/english/nope',
    ...['learn', 'pexeso', 'quiz', 'truefalse', 'chain', 'speech'].map((g) => `/english/nope/${g}`),
    '/english/unit1/nope',
    '/math/learn/nope',
    '/math/learn/mixed',
    '/math/pyramids/nope',
  ]) {
    test(path, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByTestId('error-page')).toHaveAttribute('data-status', '404');
      await expect(page).toHaveURL(path);
    });
  }
});
