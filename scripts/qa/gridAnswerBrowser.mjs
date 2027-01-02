// Exercise the production UI against isolated replies. Only loopback assets leave Chromium.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from '../lib/playwrightLoader.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const headers = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'POST, GET, HEAD, OPTIONS', 'Content-Type': 'application/json' };
const roster = Array.from({ length: 2002 }, (_, id) => ({
  id, player_name: id ? 'Skater ' + id : 'Test Skater', teams: 'ZZZ', position: 'C', games: 12, goals: 0, assists: 0, points: 0,
}));
const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [360, 1366]) {
    const touch = width === 360;
    const ctx = await browser.newContext({ viewport: { width, height: 890 }, hasTouch: touch, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    const reports = [], checks = [], picks = [];
    let simulateCrash = false;
    await ctx.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url()), path = url.pathname;
      const send = data => route.fulfill({ status: 200, headers, body: JSON.stringify(data) });
      if (url.origin === origin && request.method() === 'GET') {
        if (simulateCrash && /^\/assets\/SoccerGrid-[\w-]+\.js$/.test(path)) {
          const response = await route.fetch();
          return route.fulfill({ response, body: (await response.text()) + '\nthrow new TypeError("private fixture exception");' });
        }
        return route.continue();
      }
      if (request.method() === 'OPTIONS') return send({});
      if (path === '/functions/v1/report-relay') {
        reports.push(request.postDataJSON());
        return send({ ok: true });
      }
      if (path === '/functions/v1/soccer-grid-validate') {
        const body = request.postDataJSON();
        checks.push(body);
        if (checks.length === 1) return send({ error: 'private checker message', valid: false });
        if (checks.length === 2) return route.abort();
        if (checks.length === 3) return send({ valid: false, reason: 'Player does not satisfy "' + body.colAttribute + '".' });
        return send({ valid: true, fullName: 'Cafu' });
      }
      if (path === '/rest/v1/soccer_grid_selections') {
        if (request.method() === 'POST') picks.push(request.postDataJSON());
        return send([]);
      }
      if (path === '/rest/v1/nhl_player_stats') {
        if (!url.searchParams.get('select')?.includes('teams')) return send([roster[0]]);
        const offset = Number(url.searchParams.get('offset') || 0);
        return send(roster.slice(offset, offset + 1000));
      }
      if (path === '/rest/v1/soccer_grid_puzzles' || path === '/rest/v1/career_players') return send([]);
      return route.abort();
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(50000);
    await p.addInitScript(() => {
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem('sg-rules-seen', '1');
      localStorage.setItem('soccer-grid-mode', 'classic');
    });
    const press = el => touch ? el.tap() : el.press('Enter');
    const button = name => p.getByRole('button', { name, exact: true });
    const review = p.getByRole('region', { name: 'Answer review' });
    const shoot = async (el, name) => {
      await el.scrollIntoViewIfNeeded();
      await el.evaluate(node => node.scrollIntoView({ block: 'center' }));
      assert(await el.evaluate(node => node.scrollWidth <= node.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1));
      if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'grid-' + name + '-' + width + '.png') });
    };
    const report = async crash => {
      await press(crash ? button('Report a problem with this page') : p.locator('#dukb-report-problem'));
      const dialog = p.getByRole('dialog', { name: 'Report a problem' });
      await press(dialog.getByRole('button', { name: 'Bug', exact: true }));
      await dialog.getByLabel('Describe the problem').fill('Isolated browser test.');
      await press(dialog.getByRole('button', { name: 'Send report', exact: true }));
      await dialog.getByText('Got it, thank you!').waitFor();
      await dialog.waitFor({ state: 'hidden' });
      return reports.at(-1).game_context;
    };
    try {
      const first = p.getByRole('button', { name: /^Answer for/ }).first();
      await p.goto(origin + '/soccer-grid', { waitUntil: 'domcontentloaded' });
      await press(first);
      const input = p.getByRole('combobox', { name: 'Search for a player' });
      await input.fill('private test entry');
      await input.press('Enter');
      await review.getByText('No guess used').waitFor();
      await shoot(review, 'retry');
      assert.equal(reports.length, 0);
      const context = await report(false);
      assert.equal(context.gameScreen.outcome, 'unavailable');
      assert.equal(context.gameScreen.cell, 1);
      assert(!JSON.stringify(context).toLowerCase().includes('private'));
      await press(button('Retry answer'));
      await p.waitForFunction(() => document.querySelector('[aria-label="Answer review"]'));
      await press(button('Retry answer'));
      await review.getByText(/don’t match the column/).waitFor();
      assert.deepEqual(checks, [checks[0], checks[0], checks[0]]);
      assert.equal(picks.length, 0);
      await p.getByText('Guesses left: 14').waitFor();
      await press(button('Choose another player'));
      await input.fill('Cafu');
      await input.press('Enter');
      await p.locator('[data-grid-cell-status="correct"]').getByText('Cafu').waitFor();
      assert.equal(picks.length, 1);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.getByText('Guesses left: 13').waitFor();
      await p.locator('[data-grid-cell-status="correct"]').getByText('Cafu').waitFor();
      assert.equal(await review.count(), 0);
      console.log(width, 'malformed reply, private report, offline retry, charged miss, correct pick, reload');
      await p.goto(origin + '/hockey-grid', { waitUntil: 'domcontentloaded' });
      await press(first);
      await p.getByPlaceholder('Type an NHL player...').fill('Test Skater');
      await press(p.getByRole('option').filter({ hasText: 'Test Skater' }).first());
      await review.getByText('One guess used').waitFor();
      await shoot(review, 'hockey');
      const hockey = await report(false);
      assert.equal(hockey.gameScreen.player, 'Test Skater');
      assert.equal(hockey.gameScreen.outcome, 'neither');
      await press(p.getByRole('button', { name: /Unlimited/ }));
      assert.equal(await review.count(), 0);
      console.log(width, 'hockey record, failed clues, roster-only report, unlimited reset');
      simulateCrash = true;
      await p.goto(origin + '/soccer-grid', { waitUntil: 'domcontentloaded' });
      const code = await p.getByLabel('Error code', { exact: true }).inputValue();
      assert.match(code, /^TypeError SoccerGrid-[\w-]+\.js:\d+:\d+$/);
      await press(button('Copy error code'));
      await p.getByText('Error code copied.').waitFor();
      assert.equal(await p.evaluate(() => navigator.clipboard.readText()), code);
      assert.equal(reports.length, 2);
      await shoot(p.getByRole('region', { name: 'Error reference' }), 'recovery');
      const crash = await report(true);
      assert.equal(crash.diagnostics.renderFailure, code);
      assert(!JSON.stringify(crash).includes('private fixture'));
      assert.equal(reports.length, 3);
      console.log(width, 'simulated crash, exact reference copy, explicit report, no exception text');
    } catch (error) {
      if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'grid-error-' + width + '.png') });
      console.error(width, checks.length, (await p.locator('body').innerText()).slice(0, 730));
      throw error;
    } finally { await ctx.close(); }
  }
} finally { await browser.close(); }
