import { expect, test } from '../fixtures';
import { checkRoute, ROUTE_STORAGE, type RouteCase } from '../routes';

/**
 * The route table (plan step 0.8, updated in 1.9 and 2.2): what each URL renders,
 * where the header's back button leads and whether the game timer shows.
 */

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
    subtitle: 'Kolik je hodin?',
    sectionIcon: 'world-clock',
    back: '/2/world',
    timer: false,
  },
  ...[
    ['digital', 'digitální hodiny'],
    ['analog', 'ručičkové hodiny'],
  ].map(([kind, name]) => ({
    path: `/2/world/clock/${kind}`,
    key: 'clock-game',
    title: 'Prvouka',
    subtitle: `Kolik je hodin? · ${name}`,
    sectionIcon: 'world-clock',
    back: '/2/world/clock',
    timer: true,
  })),
];

test.use({ storage: ROUTE_STORAGE });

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

for (const r of GRADE_2_WORLD) {
  test(`route ${r.path}`, ({ page }) => checkRoute(page, r));
}
