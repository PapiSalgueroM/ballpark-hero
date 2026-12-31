// Run against a local production preview on port 45904. Saves and trade
// probes are limited to isolated Chromium contexts with external traffic blocked.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from './lib/playwrightLoader.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.CAREER_PORT || 45904);
const output = join(await mkdtemp(join(tmpdir(), 'dukb-trade-targets-')), 'teams.mjs');
await build({
  stdin: { contents: `
    import { initLeague } from '@/lib/frontOffice';
    import { initNbaLeague } from '@/lib/nbaFrontOffice';
    import { initMlbLeague } from '@/lib/mlbFrontOffice';
    import { initNhlLeague } from '@/lib/nhlFrontOffice';
    import { keyedRng } from '@/lib/keyedRng';
    export default [initLeague, initNbaLeague, initMlbLeague, initNhlLeague].map((init, i) => init(keyedRng('trade-browser-' + i)));
  `, resolveDir: process.cwd() },
  platform: 'node', bundle: true, format: 'esm', outfile: output,
  banner: { js: 'const localStorage = { getItem: () => null };' },
});
const { default: leagues } = await import(pathToFileURL(output).href);
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  for (const [i, slug] of ['front-office', 'nba-front-office', 'mlb-front-office', 'nhl-front-office'].entries()) {
    const width = [320, 390, 768, 1366][i];
    const context = await browser.newContext({ viewport: { width, height: 880 }, serviceWorkers: 'block', hasTouch: i < 2 });
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', err => errors.push(String(err)));
    page.setDefaultTimeout(10000);
    const league = leagues[i];
    const [mine, partner] = Object.keys(league.teams);
    const outgoing = league.teams[mine].players[0];
    const incoming = league.teams[partner].players[0];
    const guard = league.teams[mine].players[1];
    guard.name = 'Ari Captain';
    const others = Object.keys(league.teams).slice(2, 4).map(id => league.teams[id].players[0]);
    others[0].name = 'Luka Higgins';
    others[1].name = 'Tariq Fraser';
    Object.assign(outgoing, { age: 22, ovr: 99, out: 0, years: 3 });
    Object.assign(incoming, { name: 'André Garcia', age: 33, ovr: 65, salary: outgoing.salary, out: 0, years: 2 });
    const key = slug + '-save-v1';
    const bytes = JSON.stringify({ league, myTeam: mine, phase: 'hub', titles: 1, seasonsPlayed: 3, draftClass: null, picksLeft: 0 });
    await page.addInitScript(({ key, bytes }) => {
      localStorage.setItem('cookie-consent', 'essential');
      if (!localStorage.getItem(key)) localStorage.setItem(key, bytes);
    }, { key, bytes });
    const read = () => page.evaluate(k => localStorage.getItem(k), key);
    const panel = page.getByRole('region', { name: 'Target a player' });
    const button = name => panel.getByRole('button', { name, exact: true });
    const activate = async el => {
      if (i < 2) await el.tap();
      else { await el.focus(); await el.press('Enter'); }
    };
    const check = async name => {
      assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1), slug + ' overflow at ' + name);
      if (process.env.TARGET_SHOTS) await panel.screenshot({ path: process.env.TARGET_SHOTS + '/' + slug + '-' + name + '.png' });
    };
    const open = async () => {
      await page.getByText('Trades', { exact: true }).first().click().catch(async err => {
        console.error(errors, (await page.locator('body').innerText()).slice(0, 400));
        throw err;
      });
      await activate(button('Target a player'));
      await panel.getByLabel('Find a trade target').fill('andre garcia');
    };
    const review = async () => {
      await activate(button('Check deals for André Garcia from ' + partner));
      await panel.getByLabel('Rank packages by').selectOption('lineup');
      await panel.getByLabel('Keep all picks').check();
      const gaps = panel.getByLabel('No new lineup gaps');
      await gaps.check();
      assert.ok(await gaps.isChecked());
      await gaps.uncheck();
      await check('deals');
      await activate(panel.getByRole('button', { name: /^Review trade for/ }).first());
      await panel.getByText(/Remaining salary/).click();
      await check('review');
    };
    await page.goto(origin + '/' + slug, { waitUntil: 'domcontentloaded' });
    await open();
    const original = await read();
    await check('search');
    await review();
    assert.equal(await read(), original);
    if (i === 0) {
      const peer = await context.newPage();
      await peer.route(origin + '/peer', route => route.fulfill({ contentType: 'text/html', body: '<title>Other tab</title>' }));
      await peer.goto(origin + '/peer');
      await peer.evaluate(k => localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), titles: 2 })), key);
      await panel.getByText(/Your save changed in another tab/).waitFor();
      assert.equal(await button('Confirm trade').count(), 0);
      await peer.close();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await open();
      await review();
    }
    const beforeLists = await read();
    await activate(button('All deals'));
    await activate(button('All targets'));
    await activate(button('Shortlist André Garcia from ' + partner));
    for (const target of others) {
      await panel.getByLabel('Find a trade target').fill(target.name);
      await activate(panel.getByRole('button', { name: 'Shortlist ' + target.name + ' from' }));
    }
    await activate(panel.locator('summary').filter({ hasText: 'Protect players' }));
    await panel.getByLabel('Search your roster').fill('captain');
    await panel.getByLabel('Protect Ari Captain').check();
    await check('shortlist');
    assert.equal(await read(), beforeLists);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await open();
    assert.equal(await panel.getByRole('button', { name: /^Remove .* from shortlist/ }).count(), 3);
    await activate(button('Compare shortlist'));
    await panel.getByLabel('Rank packages by').selectOption('cost');
    await panel.getByLabel('Keep all picks').check();
    await check('compare');
    assert.equal(await panel.getByRole('article').count(), 3);
    if (i === 0) {
      await panel.getByText(/^New lineup gap/).first().waitFor();
      const protect = panel.getByLabel('No new lineup gaps');
      await protect.check();
      assert.equal(await panel.getByText(/^New lineup gap/).count(), 0);
      await protect.uncheck();
    }
    const candidate = panel.getByRole('article').filter({ hasText: 'André Garcia' });
    const sent = await candidate.locator('p').filter({ hasText: /^Send / }).locator('b').innerText();
    const sentId = league.teams[mine].players.find(p => p.name === sent).id;
    assert.notEqual(sentId, guard.id);
    await activate(button('Review best deal for André Garcia'));
    await panel.getByText(sent, { exact: true }).waitFor();
    assert.equal(await read(), beforeLists);
    await activate(button('Confirm trade'));
    await panel.getByText(/^Acquired André Garcia/).waitFor();
    const saved = JSON.parse(await read());
    assert.equal(saved.titles, i === 0 ? 2 : 1);
    assert.equal(saved.league.teams[mine].players.filter(p => p.id === incoming.id).length, 1);
    assert.ok(!saved.league.teams[partner].players.some(p => p.id === incoming.id));
    assert.ok(saved.league.teams[mine].players.some(p => p.id === guard.id));
    assert.ok(saved.league.teams[partner].players.some(p => p.id === sentId));
    assert.deepEqual(saved.league.teams[mine].picks, league.teams[mine].picks);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await open();
    await panel.getByText(/^No matches/).waitFor();
    assert.equal(await panel.getByRole('button', { name: /^Remove .* from shortlist/ }).count(), 2);
    const plan = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), 'trade-plan-v1:' + key + ':' + mine);
    assert.deepEqual(plan.targets, others.map(p => p.id));
    assert.deepEqual(plan.protected, [guard.id]);
    if (i === 1) {
      await activate(button('Compare shortlist'));
      const peer = await context.newPage();
      await peer.route(origin + '/lists', route => route.fulfill({ contentType: 'text/html', body: '<title>Other list</title>' }));
      await peer.goto(origin + '/lists');
      await peer.evaluate(k => localStorage.removeItem(k), 'trade-plan-v1:' + key + ':' + mine);
      await panel.getByText(/trade lists were updated/).waitFor();
      assert.equal(await panel.getByRole('article').count(), 0);
      assert.deepEqual(JSON.parse(await read()), saved);
      await peer.close();
    }
    assert.deepEqual(errors, []);
    console.log('PASS', slug, width, 'search, protected roster, shortlist, comparison, confirmation and reload');
    await context.close();
  }
} finally {
  await browser.close();
}
