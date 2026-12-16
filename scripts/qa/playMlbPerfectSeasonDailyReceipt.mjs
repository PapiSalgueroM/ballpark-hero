// Drive the built MLB Daily with the archive adapter's own slot and pagination rules.
import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const path = '/perfect-season-mlb';
const date = '2026-11-12';
const key = 'perfect-season-mlb-daily-' + date;
const bestKey = 'perfect-season-mlb-best';
const batterSlots = { C: 'g_c', '1B': 'g_1b', '2B': 'g_2b', '3B': 'g_3b', SS: 'g_ss', LF: 'g_lf', CF: 'g_cf', RF: 'g_rf' };
const positions = ['DH', ...Object.keys(batterSlots), 'SP', 'RP'];
// Fictional archive rows with the same one-player-per-slot lineup as the mounted test.
const archive = {
  lahman_teams: Array.from({ length: 500 }, (_, i) => ({ yearid: 2001, teamid: 'FXR' + i, name: 'Fixture Club', w: 82, l: 80, g: 162 })),
  lahman_batting: positions.slice(0, -2).map(playerid => ({ playerid, ab: 500, h: 155, doubles: 27, triples: 4, hr: 22, bb: 60, hbp: 4, sf: 5 })),
  lahman_pitching: [
    { playerid: 'SP', ipouts: 600, er: 75, so: 170, bb: 55, w: 15, sv: 0, g: 32, gs: 32, era: 3.38 },
    { playerid: 'RP', ipouts: 180, er: 22, so: 60, bb: 18, w: 2, sv: 20, g: 54, gs: 0, era: 3.30 },
  ],
  lahman_appearances: Object.entries(batterSlots).map(([playerid, slot]) => ({ playerid, g_all: 120, [slot]: 120 })),
  lahman_people: positions.map(playerid => ({ playerid, namefirst: 'Fixture', namelast: playerid })),
};
assert.equal(new Set(positions).size, 11);
assert.equal(new Set(archive.lahman_teams.map(row => row.teamid)).size, 500);

const base = new URL(process.env.BASE);
assert(base.protocol === 'http:' && base.hostname === '127.0.0.1');
const entry = process.env.MLB_DAILY_RECEIPT_BUNDLE;
assert.match(entry ?? '', /^index-[A-Za-z0-9_-]+\.js$/);
const pageResponse = await fetch(new URL(path, base));
assert(pageResponse.ok);
assert((await pageResponse.text()).includes('/assets/' + entry), 'Built route did not serve the pinned entry.');
const asset = await fetch(new URL('/assets/' + entry, base));
assert(asset.ok);
const sha = createHash('sha256').update(Buffer.from(await asset.arrayBuffer())).digest('hex');
assert.equal(sha, process.env.MLB_DAILY_RECEIPT_SHA256?.toLowerCase());
console.log('Exact MLB Perfect Season entry', entry, sha);

const { chromium } = await import('../lib/playwrightLoader.mjs');
const browser = await chromium.launch({ args: ['--no-proxy-server', '--disk-cache-size=1048576', '--media-cache-size=1048576'] });
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    try {
      const completions = [];
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.route('**/*', async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin === base.origin && request.method() === 'GET') return route.continue();
        if (!url.hostname.endsWith('.supabase.co')) return route.abort();
        const headers = {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-allow-headers': request.headers()['access-control-request-headers'] ?? 'apikey,authorization,content-type,x-client-info',
        };
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        const table = url.pathname.split('/').at(-1);
        if (request.method() === 'GET') {
          let json = archive[table] ?? [];
          if (table === 'lahman_teams') {
            const offset = Number(url.searchParams.get('offset') ?? request.headers().range?.split('-')[0] ?? 0);
            json = offset === 0 ? json : [];
          }
          return route.fulfill({ status: 200, headers, json });
        }
        if (table === 'game_completions' && request.method() === 'POST') {
          completions.push(...[request.postDataJSON()].flat().filter(row => row.game === 'perfect-season-mlb'));
          return route.fulfill({ status: 201, headers });
        }
        return route.fulfill({ status: 200, headers, json: {} });
      });
      await context.addInitScript(key => {
        localStorage.setItem('cookie-consent-v2', JSON.stringify({ version: 2, advertising: false, analytics: false, updatedAt: Date.now() }));
        const set = Storage.prototype.setItem;
        window.mlbDailyProbe = { hold: true, attempts: [] };
        Storage.prototype.setItem = function (name, value) {
          if (this === window.localStorage && name === key) {
            window.mlbDailyProbe.attempts.push(value);
            if (window.mlbDailyProbe.hold) return;
          }
          return set.call(this, name, value);
        };
      }, key);
      const page = await context.newPage();
      page.setDefaultTimeout(12000);
      await page.clock.install({ time: new Date('2026-11-12T17:00:00Z') });
      const read = name => page.evaluate(name => localStorage.getItem(name), name);
      const attempts = () => page.evaluate(() => window.mlbDailyProbe.attempts);
      const openDaily = () => page.getByRole('button', { name: /^Daily Everyone gets the same wheel/ }).click();
      await page.goto(new URL(path, base).href);
      await openDaily();
      for (const [index, slot] of positions.entries()) {
        await page.getByRole('button', { name: index ? 'Next spin' : 'Spin the wheel', exact: true }).click();
        await page.getByRole('button', { name: new RegExp('\\bFixture ' + slot + '(?:\\s|$)') }).click();
      }

      await page.waitForFunction(() => window.mlbDailyProbe.attempts.length > 0);
      const [proposal] = await attempts();
      assert.equal(await read(key), null);
      assert.equal(await read(bestKey), null, 'The refused Daily result must never set a Best.');
      assert.equal(completions.length, 0);
      assert.equal(await page.getByRole('button', { name: 'Skip to result', exact: true }).count(), 0);
      const prepared = JSON.parse(proposal);
      assert(prepared.v === 1 && prepared.date === date && prepared.spins === 11 && prepared.sim.games.length === 162);
      assert.match(prepared.receiptId, /^[a-f0-9-]{36}$/);

      const completion = page.waitForResponse(response => response.url().endsWith('/rest/v1/game_completions') && response.request().method() === 'POST');
      await page.evaluate(() => { window.mlbDailyProbe.hold = false; });
      await page.getByRole('button', { name: 'Retry save', exact: true }).click();
      await completion;
      assert.deepEqual(await attempts(), [proposal, proposal]);
      assert.equal(await read(key), proposal);
      assert.equal(JSON.parse(await read(bestKey)).wins, prepared.sim.wins);
      assert.deepEqual(completions.map(row => row.score), [prepared.sim.wins]);

      await page.reload();
      await openDaily();
      const recap = page.getByRole('heading', { name: "Today's daily is done", exact: true });
      await recap.waitFor();
      assert.match(await recap.locator('..').locator(':scope > pre').innerText(), /Verified: PS-MLB/);
      assert.equal(await read(key), proposal);
      assert.deepEqual(await attempts(), []);
      assert.equal(completions.length, 1);
      console.log(width + 'px MLB Perfect Season withheld the ignored Daily, retried exact bytes, credited one completion and reopened the accepted result.');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
