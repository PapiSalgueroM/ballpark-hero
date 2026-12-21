// Run against a local preview. All API traffic is intercepted, including
// completion writes. XI_2006 may name a JSONL snapshot of public market rows.
// For a different snapshot use CHECK_DRAWS_ONLY=1 XI_YEAR=2014 XI_ROWS=...
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const source = await build({
  stdin: { contents: `
    export { worldXiYearPool, worldXiClub } from '@/lib/worldXiYears';
    export { displayCountry, fitsSlot, worldXiPlayerKey, suggestCountryPlayers, drawCountries } from '@/lib/worldXi';
    export { FORMATIONS } from '@/lib/squadShape';
  `, resolveDir: process.cwd() },
  bundle: true, platform: 'node', format: 'cjs', write: false, logLevel: 'error',
  alias: { '@': resolve('src') },
  plugins: [{ name: 'no-data-access', setup(api) {
    api.onLoad({ filter: /integrations\/supabase\/client\.ts$/ }, () => ({
      contents: 'export const supabase = {}, SUPABASE_URL = "http://localhost", SUPABASE_PUBLISHABLE_KEY = "mock";',
    }));
  } }],
});
const module = { exports: {} };
new Function('module', 'exports', 'require', source.outputFiles[0].text)(module, module.exports, createRequire(import.meta.url));
const { worldXiYearPool, worldXiClub, displayCountry, fitsSlot, worldXiPlayerKey, suggestCountryPlayers, drawCountries, FORMATIONS } = module.exports;

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const roles = ['GK', 'LB', 'CB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'CF', 'ST'];
const fiction = year => Array.from({ length: 2129 }, (_, i) => ({
  id: i + 1, year, age: 21, player_name: 'Test ' + year + ' Player ' + (i + 10000),
  position: roles[i % roles.length], nationality: 'Test Nation ' + i % 30,
  club: 'Club ' + i % 37, market_value_usd: 1200000 + 2000 * i,
}));
const current = fiction(2026);
const year = process.env.CHECK_DRAWS_ONLY ? Number(process.env.XI_YEAR || 2006) : 2006;
const file = process.env.CHECK_DRAWS_ONLY && process.env.XI_ROWS || process.env.XI_2006;
const past = file ? readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line)) : fiction(year);
const pool = worldXiYearPool(past, year);
assert.ok(pool);
console.log(year, 'market rows', past.length, 'players', pool.players.length,
  'clubs', new Set(pool.players.map(p => worldXiClub(p.club)).filter(Boolean)).size, 'nations', pool.countries.length);
for (const formation of FORMATIONS) {
  for (let trial = 0; trial < 100; trial++) {
    const picks = drawCountries(formation, pool);
    assert.equal(new Set(picks).size, 11);
    assert.ok(picks.every((c, i) => pool.byCountry.get(c).some(p => fitsSlot(p, formation.slots[i]))));
  }
}
console.log(FORMATIONS.length * 100, 'playable draws');
if (process.env.CHECK_DRAWS_ONLY) process.exit(0);
const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [360, 1366]) {
    const mobile = width === 360;
    const context = await browser.newContext({ viewport: { width, height: 820 },
      hasTouch: mobile, reducedMotion: 'reduce', serviceWorkers: 'block' });
    const pages = [], errors = [];
    let failOne = true;
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin === origin && request.method() === 'GET') return route.continue();
      const headers = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range',
        'access-control-allow-methods': 'GET, OPTIONS', 'access-control-allow-headers': '*' };
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      if (request.method() === 'GET' && url.pathname.endsWith('/player_market_values')) {
        const year = url.searchParams.get('year');
        const rows = year === 'eq.2026' ? current : year === 'eq.2006' ? past : [];
        const first = Number(url.searchParams.get('offset') ?? 0);
        let data = rows.slice(first, first + 1000);
        if (year === 'eq.2006') {
          pages.push(first);
          if (first === 1000 && failOne) { data = data.slice(1); failOne = false; }
        }
        headers['content-range'] = (data.length ? first + '-' + (first + data.length - 1) : '*') + '/' + rows.length;
        return route.fulfill({ status: 200, headers, json: data });
      }
      if (request.method() === 'GET' && url.pathname.endsWith('/player_verified_positions'))
        return route.fulfill({ status: 200, headers, json: [] });
      return route.abort();
    });
    await context.addInitScript(() => {
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem('rules-gate-seen:/world-xi', '1');
    });
    const page = await context.newPage();
    page.setDefaultTimeout(70000);
    page.on('pageerror', err => errors.push(String(err)));
    const press = el => mobile ? el.tap() : el.click();
    const button = name => page.getByRole('button', { name, exact: true });
    const shot = async name => {
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'world-' + name + '-' + width + '.png') });
    };
    const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    try {
      await page.goto(origin + '/world-xi', { waitUntil: 'domcontentloaded' });
      assert.equal(await button('Classic').getAttribute('aria-pressed'), 'true');
      assert.deepEqual(pages, []);
      await press(button('Archive'));
      const retry = button('Retry 2006'), draw = button('Draw my 11 nations');
      await retry.waitFor();
      assert.equal(await draw.isEnabled(), false);
      await press(retry);
      await page.getByText(new RegExp(pool.countries.length + ' nations$')).waitFor();
      assert.equal(pages.length, 2 * Math.ceil(past.length / 1000));
      await button('Archive').evaluate(el => el.scrollIntoView({ block: 'center' }));
      await fits();
      await shot('setup');
      await press(draw);
      await press(button('Respin nation (3 left)'));
      await button('Respin nation (2 left)').waitFor();
      const used = new Set(), countries = new Set();
      for (let i = 0; i < 11; i++) {
        const hint = await page.getByText(/^Name a player from /).innerText();
        const [, title, role] = hint.match(/^Name a player from (.+) who can play (\w+)\./);
        const country = pool.countries.find(c => displayCountry(c) === title);
        const slot = FORMATIONS[0].slots.find(s => s.label === role);
        const player = pool.byCountry.get(country).find(p => fitsSlot(p, slot)
          && !used.has(worldXiPlayerKey(p)) && suggestCountryPlayers(pool, country, p.name, used).includes(p));
        assert.ok(player, 'No fitting searchable player for ' + title + ' ' + role);
        await page.getByRole('textbox', { name: 'Name a player for this slot' }).fill(player.name);
        const choice = page.getByRole('button').filter({ hasText: player.name }).filter({ hasText: player.club }).filter({ hasText: '(2006)' }).first();
        await press(choice);
        used.add(worldXiPlayerKey(player));
        countries.add(country);
      }
      assert.equal(countries.size, 11);
      await page.getByText('World XI complete!', { exact: true }).waitFor();
      await page.getByText('2006 archive pool', { exact: true }).waitFor();
      await fits();
      await press(button('Simulate Season'));
      await page.getByRole('heading', { name: 'Season Report', exact: true }).waitFor();
      await fits();
      await shot('results');
      await press(button('Play again'));
      assert.equal(await button('2006').getAttribute('aria-pressed'), 'true');
      assert.equal(pages.length, 2 * Math.ceil(past.length / 1000));
      await press(button('Classic'));
      assert.equal(await button('Classic').getAttribute('aria-pressed'), 'true');
      assert.deepEqual(errors, []);
      console.log(width, 'retry, 11 distinct nations, respin, season simulation, archive replay and Classic passed');
    } catch (error) {
      await shot('error');
      console.log((await page.locator('body').innerText()).slice(0, 500));
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
