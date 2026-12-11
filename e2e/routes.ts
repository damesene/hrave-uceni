import type { Page } from '@playwright/test';
import { expect } from './fixtures';

/** One row of a route table: what a URL renders, where back leads, whether the timer shows. */
export interface RouteCase {
  path: string;
  /** data-testid of an element that only this screen renders. */
  key: string;
  title: string;
  /** Header subtitle after the grade ("1. třída · <this>"); empty: the grade alone. */
  subtitle: string;
  back: string;
  timer: boolean;
}

/** Opens the route, checks the screen and the header, then follows the back link. */
export async function checkRoute(page: Page, r: RouteCase): Promise<void> {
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
