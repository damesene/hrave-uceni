import { expect, test } from '../fixtures';
import { checkRoute, ROUTE_STORAGE, type RouteCase } from '../routes';

/**
 * The route table (plan step 0.8, updated in 1.9 and 2.2): what each URL renders,
 * where the header's back button leads and whether the game timer shows.
 */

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
    subtitle: 'Učení',
    sectionIcon: 'math-learn',
    back: '/1/math',
    timer: false,
  },
  {
    path: '/1/math/learn/addition',
    key: 'mathlearn-problem',
    title: 'Matematika',
    subtitle: 'Učení: Sčítání',
    sectionIcon: 'math-learn',
    back: '/1/math/learn',
    timer: true,
  },
  {
    path: '/1/math/learn/subtraction',
    key: 'mathlearn-problem',
    title: 'Matematika',
    subtitle: 'Učení: Odčítání',
    sectionIcon: 'math-learn',
    back: '/1/math/learn',
    timer: true,
  },
  {
    path: '/1/math/pyramids',
    key: 'menu-mixed',
    title: 'Matematika',
    subtitle: 'Pyramidy',
    sectionIcon: 'math-pyramids',
    back: '/1/math',
    timer: false,
  },
  ...['addition', 'subtraction', 'mixed'].map((kind) => ({
    path: `/1/math/pyramids/${kind}`,
    key: 'pyramid-cell',
    title: 'Matematika',
    // Mixed pyramids have no type name in the header.
    subtitle: `Pyramidy${kind === 'addition' ? ': Sčítání' : kind === 'subtraction' ? ': Odčítání' : ''}`,
    sectionIcon: 'math-pyramids',
    back: '/1/math/pyramids',
    timer: true,
  })),
  {
    path: '/1/math/cauldron',
    key: 'menu-play',
    title: 'Matematika',
    subtitle: 'Kotlík',
    sectionIcon: 'math-cauldron',
    back: '/1/math',
    timer: false,
  },
  {
    path: '/1/math/cauldron/play',
    key: 'cauldron',
    title: 'Matematika',
    subtitle: 'Kotlík',
    sectionIcon: 'math-cauldron',
    back: '/1/math/cauldron',
    timer: true,
  },
  {
    path: '/1/math/train',
    key: 'menu-play',
    title: 'Matematika',
    subtitle: 'Vlak',
    sectionIcon: 'math-train',
    back: '/1/math',
    timer: false,
  },
  {
    path: '/1/math/train/play',
    key: 'train',
    title: 'Matematika',
    subtitle: 'Vlak',
    sectionIcon: 'math-train',
    back: '/1/math/train',
    timer: true,
  },
];

// Plan 3.3 (D13): grade 2 math is Pyramids and Cauldron to 100; Příklady
// (docs/plans/math-problems.md) is grade 2 only.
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
    subtitle: 'Pyramidy',
    sectionIcon: 'math-pyramids',
    back: '/2/math',
    timer: false,
  },
  {
    path: '/2/math/pyramids/mixed',
    key: 'pyramid-cell',
    title: 'Matematika',
    subtitle: 'Pyramidy',
    sectionIcon: 'math-pyramids',
    back: '/2/math/pyramids',
    timer: true,
  },
  {
    path: '/2/math/cauldron/play',
    key: 'cauldron',
    title: 'Matematika',
    subtitle: 'Kotlík',
    sectionIcon: 'math-cauldron',
    back: '/2/math/cauldron',
    timer: true,
  },
  {
    path: '/2/math/problems',
    key: 'menu-play',
    title: 'Matematika',
    subtitle: 'Příklady',
    sectionIcon: 'math-problems',
    back: '/2/math',
    timer: false,
  },
  {
    path: '/2/math/problems/play',
    key: 'problems-game',
    title: 'Matematika',
    subtitle: 'Příklady',
    sectionIcon: 'math-problems',
    back: '/2/math/problems',
    timer: true,
  },
];

test.use({ storage: ROUTE_STORAGE });

test('grade 2 math menu has Pyramids, Cauldron and Příklady, in that order', async ({ page }) => {
  await page.goto('/2/math');
  await expect(page.getByTestId('menu-pyramids')).toBeVisible();
  const ids = await page
    .locator('.menu-grid a')
    .evaluateAll((links) => links.map((a) => a.getAttribute('data-testid')));
  expect(ids).toEqual(['menu-pyramids', 'menu-cauldron', 'menu-problems']);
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

// Příklady is not in grade 1 (D6): its pages go to the grade home.
for (const path of ['/1/math/problems', '/1/math/problems/play']) {
  test(`${path} is not in grade 1 and goes to its home`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL('/1');
  });
}

for (const r of [...MATH, ...GRADE_2_MATH]) {
  test(`route ${r.path}`, ({ page }) => checkRoute(page, r));
}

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

test('grade 2 math home leads to every section', async ({ page }) => {
  for (const [id, url] of [
    ['menu-pyramids', '/2/math/pyramids'],
    ['menu-cauldron', '/2/math/cauldron'],
    ['menu-problems', '/2/math/problems'],
  ]) {
    await page.goto('/2/math');
    await page.getByTestId(id).click();
    await expect(page).toHaveURL(url);
  }
});
