/* Use the existing host-like server for the exact app build under test. */
import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert(site.protocol === 'http:' && site.hostname === '127.0.0.1' && !site.username && !site.password);
const fixture = await build({
  stdin: {
    contents: "export { nbaConnectionsPuzzles } from './src/data/nbaConnectionsPuzzles'; export { nhlConnectionsPuzzles } from './src/data/nhlConnectionsPuzzles';",
    resolveDir: fileURLToPath(new URL('../..', import.meta.url)),
  },
  bundle: true, platform: 'node', format: 'esm', write: false,
});
const { nbaConnectionsPuzzles, nhlConnectionsPuzzles } = await import(
  'data:text/javascript;base64,' + Buffer.from(fixture.outputFiles[0].contents).toString('base64')
);
const sports = [
  { sport: 'nba', puzzle: nbaConnectionsPuzzles[0], date: '2026-10-05' },
  { sport: 'nhl', puzzle: nhlConnectionsPuzzles[0], date: '2026-10-03' },
];

const button = (page, name) => page.getByRole('button', { name, exact: true });
const notesWarning = page => page.getByRole('alert').filter({ hasText: /could not be saved/i });
const raw = (page, key) => page.evaluate(k => localStorage.getItem(k), key);
const draft = async (page, key) => JSON.parse(await raw(page, key)).groups[0];
const refuse = (page, key) => page.evaluate(k => { window.__connectionsNotesQA.refuseKey = k; }, key);
const attempts = (page, key) => page.evaluate(k => window.__connectionsNotesQA.attempts.filter(row => row.key === k), key);

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  for (const { sport, puzzle, date } of sports) for (const width of [390, 1280]) for (const mode of ['daily', 'unlimited']) {
    const route = '/' + sport + '-connections';
    const key = name => sport + '-connections-notes-v1:' + name;
    const dailyKey = sport + '-connections-daily-' + date;
    const dailyBytes = JSON.stringify({ v: 1, date, puzzleIndex: 0, puzzleId: puzzle.id, guesses: [], gameStatus: 'playing' });
    const otherSportKey = (sport === 'nba' ? 'nhl' : 'nba') + '-connections-notes-v1:daily';
    const players = puzzle.groups.flatMap(group => group.players);
    assert.equal(new Set(players).size, 20);
    const context = await browser.newContext({
      viewport: { width, height: 844 }, hasTouch: width === 390, serviceWorkers: 'block', reducedMotion: 'reduce',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' },
        { name: 'rules-gate-seen:' + route, value: '1' },
        { name: sport + 'conn-planning-rules-seen-v1', value: '1' },
        { name: dailyKey, value: dailyBytes }, { name: otherSportKey, value: 'unrelated held notes' },
      ] }] },
    });
    try {
      const scoreWrites = [], errors = [];
      await context.route('**/*', requestRoute => {
        const request = requestRoute.request();
        const url = new URL(request.url());
        if (url.origin === site.origin) return requestRoute.continue();
        if (url.pathname === '/rest/v1/' + sport + '_connections_puzzles') {
          const headers = { 'access-control-allow-origin': site.origin, 'access-control-allow-methods': 'GET, OPTIONS',
            'access-control-allow-headers': request.headers()['access-control-request-headers'] ?? 'apikey, authorization, content-type, x-client-info' };
          if (request.method() === 'OPTIONS') return requestRoute.fulfill({ status: 204, headers });
          if (request.method() === 'GET') return requestRoute.fulfill({ headers, json: [{ puzzle_id: puzzle.id, groups_json: puzzle.groups }] });
        }
        if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method()) && /score|completion|record_auth/.test(url.pathname)) {
          scoreWrites.push(request.method() + ' ' + url.pathname);
        }
        return requestRoute.abort();
      });
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.addInitScript(({ date, keys }) => {
        const RealDate = Date;
        const now = new RealDate(date + 'T16:00:00Z').getTime();
        window.Date = class extends RealDate {
          constructor(...args) { super(...(args.length ? args : [now])); }
          static now() { return now; }
        };
        window.__connectionsNotesQA = { refuseKey: null, attempts: [] };
        const setItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, bytes) {
          if (this === localStorage && keys.includes(key)) {
            const receipt = window.__connectionsNotesQA;
            const refused = key === receipt.refuseKey;
            receipt.attempts.push({ key, refused });
            if (refused) throw new DOMException('Fixture notes quota', 'QuotaExceededError');
          }
          return setItem.call(this, key, bytes);
        };
      }, { date, keys: [key('daily'), key('unlimited')] });
      const open = async () => {
        const page = await context.newPage();
        page.setDefaultTimeout(12000);
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(new URL(route, site).href, { waitUntil: 'domcontentloaded' });
        await button(page, 'Draft A').waitFor();
        return page;
      };
      const activate = locator => width === 390 ? locator.tap() : locator.click();
      const pick = (page, index) => activate(button(page, players[index]));
      const show = async (page, name) => {
        await activate(button(page, name === 'daily' ? '📅 Daily' : '∞ Unlimited'));
        await button(page, 'Draft A').waitFor();
      };
      const page = await open();
      const alternate = mode === 'daily' ? 'unlimited' : 'daily';
      if (mode === 'unlimited') await show(page, mode);
      await pick(page, 0);
      const accepted = await raw(page, key(mode));
      assert.deepEqual(await draft(page, key(mode)), [players[0]]);
      await refuse(page, key(mode));
      await pick(page, 1);
      await notesWarning(page).waitFor();
      assert.equal(await button(page, players[1]).getAttribute('aria-pressed'), 'true');
      assert.equal(await raw(page, key(mode)), accepted);

      await show(page, alternate);
      const alternateWarning = await notesWarning(page).count();
      await pick(page, 3);
      const alternateBytes = await raw(page, key(alternate));
      assert.deepEqual(await draft(page, key(alternate)), [players[3]]);
      await show(page, mode);
      assert.equal(await button(page, players[1]).getAttribute('aria-pressed'), 'true', 'The refused note remains selected after a mode change');
      await notesWarning(page).waitFor();
      assert.equal(alternateWarning, 0, 'Warning belongs to the refused mode');
      assert.equal(await raw(page, key(mode)), accepted);
      assert.equal((await attempts(page, key(mode))).filter(row => row.refused).length, 1);
      await refuse(page, null);
      await pick(page, 2);
      await notesWarning(page).waitFor({ state: 'hidden' });
      assert.deepEqual(await draft(page, key(mode)), players.slice(0, 3));
      assert.equal(await raw(page, key(alternate)), alternateBytes);
      const saved = await raw(page, key(mode));

      if (mode === 'daily') {
        const newer = await open();
        await refuse(page, key(mode));
        await pick(page, 4);
        await notesWarning(page).waitFor();
        await pick(newer, 5);
        const newerBytes = await raw(newer, key(mode));
        assert.notEqual(newerBytes, saved);
        assert.deepEqual(await draft(newer, key(mode)), [...players.slice(0, 3), players[5]]);
        await refuse(page, null);
        const beforeRetry = await attempts(page, key(mode));
        await pick(page, 6);
        assert.deepEqual(await attempts(page, key(mode)), beforeRetry);
        assert.equal(await raw(page, key(mode)), newerBytes, 'Older refused draft cannot replace the newer accepted notes');
        assert.equal(await button(page, players[5]).getAttribute('aria-pressed'), 'true');
      }
      assert.equal(await raw(page, dailyKey), dailyBytes);
      assert.equal(await raw(page, otherSportKey), 'unrelated held notes');
      assert.deepEqual(scoreWrites, []);
      assert.deepEqual(errors, []);
      console.log('PASS ' + sport.toUpperCase() + ' ' + mode + ' refused notes at ' + width + 'px');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
