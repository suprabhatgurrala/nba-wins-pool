import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const SEASON = '2025-26';
const VALUATION = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/auction-valuation.json'), 'utf8'));

test.describe('auction draft page', () => {
  let poolId = '';
  let auctionId = '';
  let lots: string[] = [];
  let who: Record<string, string> = {};

  // A fresh live auction per test, since tests and devices run in parallel
  test.beforeEach(async ({ page, request }) => {
    const slug = `auction-${Math.random().toString(36).slice(2, 10)}`;
    poolId = (await api(request, 'post', '/pools', { slug, name: 'Auction Test' })).id;
    await api(request, 'post', `/pools/${poolId}/seasons`, { pool_id: poolId, season: SEASON });
    for (const name of ['Alice', 'Ben', 'Cam']) {
      await api(request, 'post', '/rosters', { name, pool_id: poolId, season: SEASON });
    }
    auctionId = (
      await api(request, 'post', '/auctions', {
        pool_id: poolId,
        season: SEASON,
        max_lots_per_participant: 5,
        starting_participant_budget: 200,
      })
    ).id;
    await api(request, 'post', '/auction-participants/batch', { source: 'pool', auction_id: auctionId });
    await api(request, 'post', '/auction-lots/batch', { source: 'league', source_id: 'nba', auction_id: auctionId });
    await api(request, 'patch', `/auctions/${auctionId}`, { status: 'active' });

    const overview = await api(request, 'get', `/auctions/${auctionId}/overview`);
    lots = overview.lots.map((l: any) => l.id);
    who = Object.fromEntries(overview.participants.map((p: any) => [p.name, p.id]));

    const fetchedAt = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    await page.route('**/valuation-data', (route) =>
      route.fulfill({ json: { ...VALUATION, projection_fetched_at: fetchedAt } }),
    );
  });

  test.afterEach(async ({ request }) => {
    if (auctionId) await api(request, 'delete', `/auctions/${auctionId}`);
    if (poolId) await api(request, 'delete', `/pools/${poolId}`);
  });

  test('shows a loading state, not the setup panel, while the auction loads', async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/overview', async (route) => {
      await held;
      await route.continue();
    });

    await page.goto(`/auctions/${auctionId}`);
    await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible();
    await expect(page.getByText('Configure Your Auction')).toHaveCount(0);
    await expect(page.getByRole('status', { name: 'Loading auction' })).toBeVisible();

    release();
    await expect(page.getByText('Participants', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('status', { name: 'Loading auction' })).toHaveCount(0);
  });

  test('keeps counting from the last bid when someone joins', async ({ page, request }) => {
    await bid(request, lots[0], who.Ben, 10);
    await page.goto(`/auctions/${auctionId}`);
    await expect(page.getByText('LIVE', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect.poll(() => secondsSinceLastBid(page), { timeout: 15_000 }).toBeGreaterThanOrEqual(5);

    await api(request, 'post', `/auctions/${auctionId}/participants/${who.Alice}/join`);
    await expect(page.getByText('joined', { exact: true })).toBeVisible();
    expect(await secondsSinceLastBid(page)).toBeGreaterThanOrEqual(5);
  });

  test('clears the entered bid when the next team is nominated', async ({ page, request }) => {
    await bid(request, lots[0], who.Ben, 10);
    await participateAs(page, auctionId, 'Alice');

    const input = page.getByPlaceholder('Enter bid amount');
    await input.fill('50');
    await input.blur();
    await expect(input).toHaveValue(/50/);

    await api(request, 'patch', `/auction-lots/${lots[0]}`, { status: 'closed' });
    await expect(input).toHaveCount(0);
    await bid(request, lots[1], who.Ben, 5);
    await expect(input).toBeVisible();
    await expect(input).toHaveValue('');
  });

  test('keeps the entered bid but blocks it once someone else bids higher', async ({ page, request }) => {
    await bid(request, lots[0], who.Ben, 10);
    await participateAs(page, auctionId, 'Alice');

    const input = page.getByPlaceholder('Enter bid amount');
    const submit = page.getByRole('button', { name: 'Submit Bid' });
    const preview = page.getByTestId('budget-preview');
    await input.pressSequentially('20');
    await expect(submit).toBeEnabled();

    await bid(request, lots[0], who.Cam, 24);
    await expect(preview).toHaveText('Below the $25 minimum');
    await expect(submit).toBeDisabled();
    await expect(input).toHaveValue('20');
    await input.blur();
    await expect(input).toHaveValue('20');
    await expect(submit).toBeDisabled();

    await input.press('ControlOrMeta+a');
    await input.pressSequentially('30');
    await submit.click();
    await expect(page.getByText('You are the current high bidder')).toBeVisible();
  });

  test('fades participants who are out of the bidding', async ({ page, request }) => {
    const row = (initials: string) => page.getByTestId('auction-participant').filter({ hasText: initials });
    const close = (lot: string) => api(request, 'patch', `/auction-lots/${lot}`, { status: 'closed' });

    // Ben's $196 is the most anyone can bid while keeping $1 for each of their other 4 teams
    await bid(request, lots[0], who.Ben, 196);
    await page.goto(`/auctions/${auctionId}`);
    await expect(row('AL')).toContainText('Max $196');
    await expect(row('AL')).toHaveCSS('opacity', '0.45');
    await expect(row('CA')).toContainText('Max $196');
    await expect(row('BE')).not.toContainText('Max');
    await expect(row('BE')).toHaveCSS('opacity', '1');

    // Between lots nobody is priced out
    await expect(page.getByText('LIVE', { exact: true })).toBeVisible({ timeout: 15_000 });
    await close(lots[0]);
    await expect(row('AL')).toHaveCSS('opacity', '1');
    await expect(row('BE')).toHaveCSS('opacity', '1');

    await bid(request, lots[1], who.Alice, 2);
    await expect(row('BE')).toContainText('Max $1');
    await expect(row('CA')).toHaveCSS('opacity', '1');
    await close(lots[1]);

    for (const lot of lots.slice(2, 6)) {
      await bid(request, lot, who.Ben, 1);
      await close(lot);
    }
    await expect(row('BE')).toContainText('Roster full');
    await expect(row('BE')).toHaveCSS('opacity', '0.45');
  });

  test('previews what a bid leaves in the budget', async ({ page, request }) => {
    const preview = page.getByTestId('budget-preview');
    await bid(request, lots[0], who.Ben, 10);
    await participateAs(page, auctionId, 'Alice');

    const input = page.getByPlaceholder('Enter bid amount');
    await expect(input).toBeVisible();
    await expect(preview).toHaveCount(0);
    await input.pressSequentially('88');
    await expect(preview).toHaveText('Leaves $112 for 4 more teams');
    await input.pressSequentially('8');
    await expect(preview).toHaveText('Over the $196 maximum');
    await input.blur();
    await api(request, 'post', `/auctions/${auctionId}/participants/${who.Cam}/join`);
    await expect(page.getByText('joined', { exact: true })).toHaveCount(2);
    await expect(input).toHaveValue('888');
    await expect(page.getByRole('button', { name: 'Submit Bid' })).toBeDisabled();

    // With one spot left, a win fills the roster
    await api(request, 'patch', `/auction-lots/${lots[0]}`, { status: 'closed' });
    for (const lot of lots.slice(1, 5)) {
      await bid(request, lot, who.Alice, 10);
      await api(request, 'patch', `/auction-lots/${lot}`, { status: 'closed' });
    }
    await bid(request, lots[5], who.Ben, 5);
    await expect(page.getByRole('button', { name: 'Max: $160' })).toBeVisible();
    await input.pressSequentially('60');
    await expect(preview).toHaveText('Leaves $100 with a full roster');
  });

  test('previews the budget when nominating', async ({ page, request }) => {
    await useSeededTeamIds(page, request, auctionId);
    await participateAs(page, auctionId, 'Alice');
    await openNomination(page);

    const preview = page.getByTestId('budget-preview');
    await expect(preview).toHaveText('Leaves $199 for 4 more teams');
    const input = page.getByPlaceholder('Enter opening bid');
    await input.press('ControlOrMeta+a');
    await input.pressSequentially('50');
    await expect(preview).toHaveText('Leaves $150 for 4 more teams');
    const nominate = page.getByRole('button', { name: 'Nominate', exact: true });
    await expect(nominate).toBeEnabled();

    await input.pressSequentially('0');
    await expect(preview).toHaveText('Over the $196 maximum');
    await input.blur();
    await expect(input).toHaveValue('500');
    await expect(nominate).toBeDisabled();
  });

  test('explains a rejected nomination in plain words', async ({ page, request }) => {
    await useSeededTeamIds(page, request, auctionId);
    // This page hasn't heard yet that Ben nominated a team first
    await page.route('**/events*', (route) => route.abort());
    await participateAs(page, auctionId, 'Alice');
    await openNomination(page);
    await bid(request, lots[0], who.Ben, 10);
    await page.getByRole('button', { name: 'Nominate', exact: true }).click();
    await expect(page.getByRole('dialog')).toContainText('Current lot must be closed before opening a new lot');
    await expect(page.getByRole('dialog')).not.toContainText('detail');
  });

  test('shows how old the valuations are during the draft', async ({ page }) => {
    await page.goto(`/auctions/${auctionId}`);
    await expect(page.getByText(/1 hour ago|1h ago/).first()).toBeVisible();
  });
});

/** Teams get new IDs on every seed, so give the fixture's teams this database's IDs to make them nominatable. */
async function useSeededTeamIds(page: Page, request: APIRequestContext, auctionId: string) {
  const overview = await api(request, 'get', `/auctions/${auctionId}/overview`);
  const ids = Object.fromEntries(overview.lots.map((l: any) => [l.team.name, l.team.id]));
  const data = VALUATION.data.map((t: any) => ({ ...t, team_id: ids[t.team_name] }));
  await page.route('**/valuation-data', (route) => route.fulfill({ json: { ...VALUATION, data } }));
}

async function openNomination(page: Page) {
  await page.getByRole('button', { name: 'Nominate team' }).first().click();
  // The dialog moves focus to itself as it opens, which would interrupt typing or a click
  await expect(page.getByRole('dialog').locator(':focus')).toHaveCount(1);
}

async function participateAs(page: Page, auctionId: string, name: string) {
  await page.goto(`/auctions/${auctionId}`);
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Participate' }).click();
  await page.getByRole('dialog').getByRole('button', { name: new RegExp(name) }).click();
  await page.keyboard.press('Escape');
}

async function secondsSinceLastBid(page: Page): Promise<number> {
  const text = await page.getByText(/Time since last bid/).innerText();
  const [, minutes, seconds] = text.match(/(\d+):(\d+)/)!;
  return Number(minutes) * 60 + Number(seconds);
}

const bid = (request: APIRequestContext, lot: string, participant: string, amount: number) =>
  api(request, 'post', '/bids', { lot_id: lot, participant_id: participant, amount });

async function api(request: APIRequestContext, method: 'get' | 'post' | 'patch' | 'delete', url: string, data?: unknown) {
  const res = await request[method](`/api${url}`, { data });
  if (!res.ok()) throw new Error(`${method} ${url}: ${res.status()} ${await res.text()}`);
  return res.status() === 204 ? null : res.json();
}
