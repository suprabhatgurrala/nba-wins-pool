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

  test('shows an empty banner and the rosters until the first season ends', async ({ page }) => {
    await page.route('**/history', async (route) => {
      const history = await (await route.fetch()).json();
      const season = history.seasons.find((s: { season: string }) => s.season === SEASON);
      await route.fulfill({ json: { ...history, seasons: [{ ...season, in_progress: true }] } });
    });
    await page.goto(`/pools/${POOL}/pool?season=${SEASON}`);
    await expect(page.getByText('No champion yet')).toBeVisible();
    await expect(page.getByText('Rosters', { exact: true })).toBeVisible();
    await expect(page.getByText('Seasons', { exact: true })).toBeVisible();
    await expect(page.getByText('In progress', { exact: true })).toBeVisible();
    await expect(page.getByText('Careers', { exact: true })).toHaveCount(0);
  });

  test("doesn't offer pinning in a past season", async ({ page }) => {
    await page.goto(HOME);
    await expect(page.getByRole('list', { name: "Today's games" }).getByRole('listitem').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /^(Pin|Unpin) / })).toHaveCount(0);

    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(page.getByRole('dialog').getByText('Reset site settings')).toBeVisible();
    await expect(page.getByRole('dialog').getByText('Auto-pin games')).toHaveCount(0);
  });

  test('opens a game before its stats load', async ({ page }) => {
    await page.goto(HOME);
    const games = page.getByRole('list', { name: "Today's games" });
    await expect(games.getByRole('listitem').first()).toBeVisible();

    // From here nothing the page asks for answers, as on a very slow connection
    await page.route('**/*', () => {});
    await games.getByRole('link').first().click();

    await expect(page).toHaveURL(onSeason('/games/[^/?]+'));
    await expect(page.getByRole('link', { name: 'Overview' }).first()).toBeVisible();
    await expect(page.getByText('Team stats', { exact: true })).toBeVisible();
    // The quarters, team stats, then each team's players
    await expect(page.getByRole('status', { name: /^Loading / })).toHaveCount(4);
  });

  test('goes back to a date without waiting for it again', async ({ page }) => {
    await page.goto(`/pools/${POOL}/games?season=${SEASON}&date=2026-04-10`);
    const games = page.getByRole('link', { name: /, open game$/ });
    await games.first().click();
    await expect(page).toHaveURL(/\/games\/\d+\?/);

    await page.route('**/*', () => {});
    await page.getByRole('link', { name: 'All games' }).click();
    await expect(games.first()).toBeVisible();
  });

  test('responds to a tab before its page has downloaded', async ({ page }) => {
    await page.route(/StatsView/, () => {});
    await page.goto(HOME);
    await expect(page.getByText('Leaderboard', { exact: true })).toBeVisible();

    await tab(page, 'Stats').click();
    await expect(tab(page, 'Stats')).toHaveClass(/border-primary/);
    await expect(page.getByRole('status', { name: 'Loading page' })).toBeVisible();

    // Changing your mind returns to the page that was open
    await tab(page, 'Overview').click();
    await expect(page.getByText('Leaderboard', { exact: true })).toBeVisible();
    await expect(tab(page, 'Overview')).toHaveClass(/border-primary/);
  });

  test('reloads into a page whose code a deploy replaced', async ({ page }) => {
    let deployed = false;
    await page.route(/StatsView/, (route) =>
      deployed ? route.continue() : route.fulfill({ status: 404 }),
    );
    await page.goto(HOME);
    await expect(page.getByText('Leaderboard', { exact: true })).toBeVisible();

    page.on('request', (request) => {
      if (request.isNavigationRequest()) deployed = true;
    });
    await tab(page, 'Stats').click();
    await expect(
      page.getByText(/^Win (Probability|%)$/).locator('visible=true').first(),
    ).toBeVisible();
    await expect(page).toHaveURL(onSeason('/stats'));
    expect(deployed).toBe(true);
  });

  test("shows the missing page when reloading doesn't bring a page's code back", async ({ page }) => {
    await page.route(/StatsView/, (route) => route.fulfill({ status: 404 }));
    await page.goto(HOME);
    await expect(page.getByText('Leaderboard', { exact: true })).toBeVisible();

    let loads = 0;
    page.on('request', (request) => {
      if (request.isNavigationRequest()) loads++;
    });
    await tab(page, 'Stats').click();
    await expect(page.getByText('Page Not Found')).toBeVisible();
    expect(loads).toBe(1);
    expect(errors.filter((e) => !/module/.test(e))).toEqual([]);
    errors = [];
  });

  test('shows the home pool while the pools list loads', async ({ page }) => {
    await page.addInitScript((slug) => {
      localStorage.setItem('wp.starredPools', JSON.stringify([slug]));
      localStorage.setItem('wp.homePool', slug);
    }, POOL);
    await page.route(/\/api\/pools\?include_seasons/, () => {});
    await page.goto(HOME);
    await expect(page.getByText('Leaderboard', { exact: true })).toBeVisible();
    await page.locator('main button[aria-haspopup="dialog"]').click();

    const picker = page.getByRole('dialog');
    await expect(picker.getByText('Viewing')).toBeVisible();
    await expect(picker.getByRole('button', { name: new RegExp(` ${SEASON}$`) })).toBeVisible();
    await expect(picker.getByRole('status', { name: 'Loading pools' })).toBeVisible();
  });

  test('names a pool as soon as it is picked', async ({ page }) => {
    await page.goto(HOME);
    const header = page.locator('main button[aria-haspopup="dialog"]');
    const current = (await header.innerText()).trim();
    await header.click();
    // A season of another pool, labelled "<pool> <season>"
    const other = page
      .getByRole('dialog')
      .locator(`button[aria-label$="${SEASON}"]:not([aria-label^="${current}"])`)
      .first();
    const label = (await other.getAttribute('aria-label'))!;

    await page.route(/\/api\//, () => {});
    await other.click();
    await expect(header).toHaveText(label.replace(` ${SEASON}`, ''));
  });

  test('goes to the home pool from a missing page', async ({ page }) => {
    await page.addInitScript((slug) => localStorage.setItem('wp.homePool', slug), POOL);
    await page.goto('/no/such/page');
    await page.getByRole('button', { name: 'Home' }).click();
    await expect(page.getByText('Leaderboard', { exact: true })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/pools/${POOL}(\\?|$)`));
  });

  test("opens the latest season when the pool doesn't have the current one", async ({ page }) => {
    // Whatever today's date, the pool has only the seeded season
    await page.route(/\/api\/pools\/slug\/[^/]+\/seasons\/[^/]+$/, (route) =>
      route.request().url().endsWith(SEASON) ? route.continue() : route.fulfill({ status: 404 }),
    );
    await page.goto(`/pools/${POOL}`);
    await expect(page).toHaveURL(HOME);
    await expect(page.getByText('Leaderboard', { exact: true })).toBeVisible();
  });

  test("shows the missing page for a season the pool doesn't have", async ({ page }) => {
    await page.goto(`/pools/${POOL}?season=1999-00`);
    await expect(page.getByText('Page Not Found')).toBeVisible();
  });

  test('goes to the pools list when the home pool is what was missing', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('wp.homePool', 'no-such-pool'));
    await page.goto('/pools/no-such-pool');
    await page.getByRole('button', { name: 'Home' }).click();
    await expect(page).toHaveURL(/\/pools$/);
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
