import { category, customSelection } from '../data';
import { expect, MINIMAL_SETTINGS, test } from '../fixtures';
import { checkRoute, type RouteCase } from '../routes';

/**
 * The route table (plan step 0.8, updated in 1.9 and 2.2): what each URL renders,
 * where the header's back button leads and whether the game timer shows.
 */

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

test.use({ storage: { ...MINIMAL_SETTINGS, ...customSelection(unit1.words.slice(0, 4)) } });

for (const r of [...ENGLISH, ...GRADE_2_ENGLISH]) {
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

test('game menu leads to every game', async ({ page }) => {
  for (const [game] of ENGLISH_GAMES) {
    await page.goto('/1/english/unit1');
    await page.getByTestId(`menu-${game}`).click();
    await expect(page).toHaveURL(`/1/english/unit1/${game}`);
  }
});
