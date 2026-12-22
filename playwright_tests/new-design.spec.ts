import { test, expect, type Page } from '@playwright/test';
import { stubExternalAssets } from './support';

/**
 * A sanity pass over the new design (opted in through the `wp.design` key): each tab, a roster
 * page and the menu render on the seeded pool without a page error or an in-page error message.
 * It uses the seeded 2025-26 season, as the layout tests do: the test stack has no live NBA data for
 * the current one. Moving between pages keeps `?season=`, which this also checks.
 */
const POOL = 'sg';
const SEASON = '2025-26';
const HOME = `/pools/${POOL}?season=${SEASON}`;
const onSeason = (path: string) => new RegExp(`/pools/${POOL}${path}\\?season=${SEASON}$`);

test.describe('New design', () => {
  let errors: string[];

  test.beforeEach(async ({ context, page }) => {
    await stubExternalAssets(context);
    await context.addInitScript(() => {
      localStorage.setItem('wp.design', 'new');
      localStorage.setItem('wp.settings', JSON.stringify({ welcomeDismissed: true }));
    });
    errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
  });

  test.afterEach(async ({ page }) => {
    await expect(page.getByText('⚠️')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  const tab = (page: Page, name: string) =>
    page.getByRole('navigation', { name: 'Pool sections' }).getByRole('link', { name });

  test('opens every tab of a pool', async ({ page }) => {
    await page.goto(HOME);
    await expect(page.getByText('Leaderboard', { exact: true })).toBeVisible();

    await tab(page, 'Games').click();
    await expect(page).toHaveURL(onSeason('/games'));
    await expect(page.getByText('Games', { exact: true }).last()).toBeVisible();

    await tab(page, 'Stats').click();
    await expect(page).toHaveURL(onSeason('/stats'));
    // "Win Probability" on wide screens, "Win %" on phones
    await expect(
      page.getByText(/^Win (Probability|%)$/).locator('visible=true').first(),
    ).toBeVisible();

    await tab(page, 'Pool').click();
    await expect(page).toHaveURL(onSeason('/pool'));
    await expect(page.getByText('Careers', { exact: true })).toBeVisible();
  });

  test('opens a roster from the leaderboard', async ({ page }) => {
    await page.goto(HOME);
    // A roster's row expands to its teams and a Profile link
    await page.locator('tbody tr').first().click();
    await page.getByRole('link', { name: /'s profile$/ }).first().click();

    await expect(page).toHaveURL(onSeason('/participant/[^/?]+'));
    await expect(page.getByText('Season history', { exact: true })).toBeVisible();
  });

  test('opens the menu', async ({ page }) => {
    await page.goto(HOME);
    await page.getByRole('button', { name: 'Menu' }).click();

    const menu = page.getByRole('dialog');
    await expect(menu.getByText('Rules', { exact: true })).toBeVisible();
    await expect(menu.getByText('Manage', { exact: true })).toBeVisible();
    await expect(menu.getByText('Site settings (this browser only)')).toBeVisible();
    await expect(menu.getByText('Switch to the classic design')).toBeVisible();
  });
});
