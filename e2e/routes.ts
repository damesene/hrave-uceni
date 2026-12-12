import type { Page } from '@playwright/test';
import { category, customSelection } from './data';
import { expect, MINIMAL_SETTINGS } from './fixtures';

/** Storage every route table starts from: quiet settings and a custom selection of four words. */
export const ROUTE_STORAGE = {
  ...MINIMAL_SETTINGS,
  ...customSelection(category('unit1').words.slice(0, 4)),
};

/** One row of a route table: what a URL renders, where back leads, whether the timer shows. */
export interface RouteCase {
  path: string;
  /** data-testid of an element that only this screen renders. */
  key: string;
  title: string;
  /** Header subtitle after the grade ("1. třída · <this>"); empty: the grade alone. */
  subtitle: string;
  /** The icon drawn before the subtitle (a game's or section's icon id); left out: none. */
  sectionIcon?: string;
  back: string;
  timer: boolean;
}

/** Each subject's icon, drawn before its name in the header. */
const SUBJECT_ICONS: Record<string, string> = {
  Angličtina: 'subject-english',
  Matematika: 'subject-math',
  Prvouka: 'subject-world',
};

/** Opens the route, checks the screen and the header, then follows the back link. */
export async function checkRoute(page: Page, r: RouteCase): Promise<void> {
  await page.goto(r.path);
  await expect(page.getByTestId(r.key).first()).toBeVisible();
  await expect(page.getByTestId('header-title')).toContainText(r.title);
  const subtitle = page.getByTestId('header-subtitle');
  const grade = `${r.path.split('/')[1]}. třída`;
  await expect(subtitle).toHaveText(r.subtitle ? `${grade} · ${r.subtitle}` : grade);
  await expect(page.getByTestId('header-title').locator('[data-icon]')).toHaveAttribute(
    'data-icon',
    SUBJECT_ICONS[r.title],
  );
  const sectionIcon = subtitle.locator('[data-icon]');
  if (r.sectionIcon) await expect(sectionIcon).toHaveAttribute('data-icon', r.sectionIcon);
  else await expect(sectionIcon).toHaveCount(0);

  const timer = page.getByTestId('header-timer');
  if (r.timer) await expect(timer).toBeVisible();
  else await expect(timer).toHaveCount(0);

  await page.getByTestId('header-back').click();
  await expect(page).toHaveURL(r.back);
  // Leaving a game hides the timer.
  await expect(page.getByTestId('header-timer')).toHaveCount(0);
}
