/* Use the existing host-like server for the exact app build under test.
   Pass --refresh for the actual update prompt and reload path instead of the mode-switch journeys. */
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
const modes = process.argv.includes('--refresh') ? ['refresh'] : ['daily', 'unlimited'];
const sports = [
  { sport: 'nba', puzzle: nbaConnectionsPuzzles[0], date: '2026-10-05' },
  { sport: 'nhl', puzzle: nhlConnectionsPuzzles[0], date: '2026-10-03' },
];

const button = (page, name) => page.getByRole('button', { name, exact: true });
const notesWarning = page => page.getByRole('alert').filter({ hasText: /could not be saved/i });
const raw = (page, key) => page.evaluate(k => localStorage.getItem(k), key);
const draft = async (page, key) => JSON.parse(await raw(page, key)).groups[0];
const refuse = (page, ...keys) => page.evaluate(slots => { window.__connectionsNotesQA.refuseKeys = slots; }, keys.filter(Boolean));
const attempts = (page, key) => page.evaluate(k => window.__connectionsNotesQA.attempts.filter(row => row.key === k), key);

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  for (const { sport, puzzle, date } of sports) for (const width of [390, 1280]) for (const mode of modes) {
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
        window.__connectionsNotesQA = { now, refuseKeys: [], attempts: [] };
        window.Date = class extends RealDate {
          constructor(...args) { super(...(args.length ? args : [window.__connectionsNotesQA.now])); }
          static now() { return window.__connectionsNotesQA.now; }
        };
        const setItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, bytes) {
          if (this === localStorage && keys.includes(key)) {
            const receipt = window.__connectionsNotesQA;
            const refused = receipt.refuseKeys.includes(key);
            receipt.attempts.push({ key, bytes, refused });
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
      const checkIndependent = async page => {
        assert.equal(await raw(page, dailyKey), dailyBytes);
        assert.equal(await raw(page, otherSportKey), 'unrelated held notes');
        assert.deepEqual(scoreWrites, []);
        assert.deepEqual(errors, []);
      };
      const page = await open();
      if (mode === 'refresh') {
        const daily = key('daily'), unlimited = key('unlimited');
        await pick(page, 0);
        const acceptedDaily = await raw(page, daily);
        assert.deepEqual(JSON.parse(acceptedDaily).groups[0], [players[0]]);
        await refuse(page, daily);
        await pick(page, 1);
        await notesWarning(page).waitFor();
        await show(page, 'unlimited');
        await pick(page, 2);
        const acceptedUnlimited = await raw(page, unlimited);
        assert.deepEqual(JSON.parse(acceptedUnlimited).groups[0], [players[2]]);
        await refuse(page, daily, unlimited);
        await pick(page, 3);
        await notesWarning(page).waitFor();
        const pending = {
          [daily]: (await attempts(page, daily)).find(row => row.refused)?.bytes,
          [unlimited]: (await attempts(page, unlimited)).find(row => row.refused)?.bytes,
        };
        assert(pending[daily] && pending[unlimited], 'Both real notes edits must reach the refusing storage fixture');
        assert.deepEqual(JSON.parse(pending[daily]).groups[0], players.slice(0, 2));
        assert.deepEqual(JSON.parse(pending[unlimited]).groups[0], players.slice(2, 4));

        await page.bringToFront();
        let version = 0;
        const rootDocument = new URL('/', site).href;
        // Only the UpdateNudge metadata GET sees the advertised entry. Document navigations
        // and freshBuild's separate /?fresh= probe still read the exact served app.
        await page.route(rootDocument, updateRoute => {
          const request = updateRoute.request();
          if (!version || request.method() !== 'GET' || request.resourceType() !== 'fetch') return updateRoute.fallback();
          return updateRoute.fulfill({ contentType: 'text/html', headers: { 'x-connections-refresh-fixture': String(version) },
            body: '<script type="module" src="/assets/index-connections-refresh-qa-' + version + '.js"></script>' });
        });
        const refresh = page.locator('[data-sonner-toast]').filter({ hasText: 'DoUKnowBall just got an update' })
          .getByRole('button', { name: 'Refresh', exact: true });
        const prompt = async () => {
          version++;
          await Promise.all([
            page.waitForResponse(res => res.url() === rootDocument && res.ok()
              && res.headers()['x-connections-refresh-fixture'] === String(version)),
            page.evaluate(() => {
              if (document.visibilityState !== 'visible') throw new Error('The real update check needs a visible tab');
              // Advance only the existing fixture clock past UpdateNudge's focus cooldown.
              window.__connectionsNotesQA.now += 121_000;
              document.dispatchEvent(new Event('visibilitychange'));
            }),
          ]);
          await refresh.waitFor();
        };
        const nextDocument = () => page.waitForEvent('framenavigated', {
          predicate: frame => frame === page.mainFrame(),
        });
        await prompt();
        const [paused] = await Promise.all([
          Promise.race([
            page.getByText('Not refreshed yet', { exact: true }).waitFor().then(() => true),
            nextDocument().then(() => false),
          ]),
          activate(refresh),
        ]);
        assert.equal(paused, true, 'The real Refresh action must stay put after both drafts are refused again');
        assert.equal(await raw(page, daily), acceptedDaily);
        assert.equal(await raw(page, unlimited), acceptedUnlimited);
        for (const slot of [daily, unlimited]) {
          const refused = (await attempts(page, slot)).filter(row => row.refused);
          assert.deepEqual(refused.map(row => row.bytes), [pending[slot], pending[slot]], 'Refresh retried the exact held draft once');
        }

        // The first action dismisses its toast. A second advertised version gives
        // the player the same normal action after storage becomes writable.
        await refresh.waitFor({ state: 'hidden' });
        await refuse(page);
        await prompt();
        await Promise.all([nextDocument(), activate(refresh)]);
        await button(page, 'Draft A').waitFor();
        assert.equal(await raw(page, daily), pending[daily]);
        assert.equal(await raw(page, unlimited), pending[unlimited]);
        assert.equal(await button(page, players[1]).getAttribute('aria-pressed'), 'true');
        await show(page, 'unlimited');
        assert.equal(await button(page, players[3]).getAttribute('aria-pressed'), 'true');
        await checkIndependent(page);
        console.log('PASS ' + sport.toUpperCase() + ' app Refresh at ' + width + 'px held and reopened both exact drafts');
        continue;
      }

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
      await checkIndependent(page);
      console.log('PASS ' + sport.toUpperCase() + ' ' + mode + ' refused notes at ' + width + 'px');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
