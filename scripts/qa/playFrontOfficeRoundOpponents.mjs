import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.FO_ROUND_PORT || 45309);
const site = `http://127.0.0.1:${port}`;
const control = process.env.FO_ROUND_TEST_CONTROL;
assert(control === undefined || control === 'unbooked', 'Unknown opponent control');

const { outputFiles } = await build({
  entryPoints: ['src/test/fixtures/foRoundOpponents.ts'], tsconfig: 'tsconfig.app.json',
  platform: 'node', bundle: true, write: false, format: 'esm',
});
const { expectedFoOpponentRows, foRoundOpponentFixture } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64')
);

const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'inherit', windowsHide: true });
let browser;

try {
  for (let attempt = 0; !(await fetch(site + '/robots.txt').then(res => res.ok, () => false)); attempt++) {
    assert(attempt < 60, 'The built site did not start');
    await delay(200);
  }
  browser = await chromium.launch();
  for (const width of [390, 1280]) for (const sport of ['MLB', 'NHL']) {
    const slug = sport.toLowerCase() + '-front-office';
    const key = slug + '-save-v1';
    const modes = control ? ['control'] : ['booked', 'legacy', ...(sport === 'MLB' ? ['bullpen'] : [])];
    for (const mode of modes) {
      const saved = foRoundOpponentFixture(sport, mode === 'bullpen');
      const expected = expectedFoOpponentRows(sport, saved);
      assert.equal(expected.length, sport === 'MLB' ? 6 : 4, 'The fixture must contain a full booked round');
      assert(expected.some(row => row.label.startsWith('at ')) && expected.some(row => row.label.startsWith('vs ')));
      if (sport === 'NHL') assert(expected.some(row => /[1-9] OT loss/.test(row.record)), 'NHL fixture requires overtime losses');
      if (mode === 'legacy' || mode === 'control') {
        delete saved.league.schedule;
        delete saved.worldId;
        assert.deepEqual(expectedFoOpponentRows(sport, saved), [], 'Unbooked control must remove actual fixture coordinates');
      }
      const bytes = JSON.stringify(saved);
      const context = await browser.newContext({
        viewport: { width, height: 844 }, hasTouch: width === 390, reducedMotion: 'reduce', serviceWorkers: 'block',
        storageState: { cookies: [], origins: [{ origin: site, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: key, value: bytes },
        ] }] },
      });
      try {
        await context.route('**/*', request => new URL(request.request().url()).origin === site ? request.continue() : request.abort());
        await context.routeWebSocket('**/*', socket => socket.close());
        await context.addInitScript(storageKey => {
          window.__roundOpponentWrites = 0;
          const setItem = Storage.prototype.setItem;
          Storage.prototype.setItem = function (key, value) {
            if (this === localStorage && key === storageKey) window.__roundOpponentWrites++;
            return setItem.call(this, key, value);
          };
        }, key);
        const page = await context.newPage();
        page.setDefaultTimeout(15000);
        const failures = [];
        page.on('pageerror', error => failures.push(error.message));
        const raw = () => page.evaluate(storageKey => localStorage.getItem(storageKey), key);
        const writes = () => page.evaluate(() => window.__roundOpponentWrites);
        const panel = page.getByRole('region', { name: 'Round opponents' });
        const bullpen = page.locator('details').filter({ has: page.getByText('Bullpen matchup card', { exact: true }) });
        const open = async round => {
          await page.getByRole('button', { name: new RegExp(`Play Round ${round} of`) }).click();
          const play = page.getByRole('button', { name: `Play Round ${round}`, exact: true });
          await play.waitFor();
          return play;
        };
        const checkRows = async expectedRows => {
          assert.equal(await panel.count(), 1, 'Booked round opponents must be present');
          const rows = await panel.getByRole('listitem').evaluateAll(items =>
            items.map(item => [...item.children].map(cell => cell.textContent.trim())));
          assert.deepEqual(rows, expectedRows.map(({ label, record }) => [label, record]));
        };
        await page.goto(site + '/' + slug, { waitUntil: 'domcontentloaded' });
        const play = await open(saved.league.round);
        assert.equal(await raw(), bytes);
        assert.equal(await writes(), 0);
        if (mode === 'booked' || mode === 'control') {
          assert.equal(await bullpen.count(), 0);
          await checkRows(expected);
        } else {
          assert.equal(await panel.count(), 0);
          if (mode === 'bullpen') {
            await bullpen.getByText('Bullpen matchup card', { exact: true }).click();
            assert.equal(await bullpen.getByRole('combobox').count(), 3);
            const matchups = (await bullpen.locator('label span').allTextContents()).join(' / ');
            for (const { label, opponent } of expected) {
              const homeAway = label.startsWith('at ') ? 'at ' : 'vs ';
              const { wins, losses } = saved.league.teams[opponent];
              assert(matchups.includes(`${homeAway}${opponent} (${wins}-${losses}`));
            }
          }
        }
        if (mode !== 'bullpen') {
          await play.click();
          await page.waitForFunction(({ storageKey, round }) =>
            JSON.parse(localStorage.getItem(storageKey)).league.round === round, { storageKey: key, round: saved.league.round + 1 });
          const accepted = await raw();
          assert.equal(await writes(), 1);
          const next = JSON.parse(accepted);
          await page.reload({ waitUntil: 'domcontentloaded' });
          await open(next.league.round);
          assert.equal(await raw(), accepted);
          assert.equal(await writes(), 0);
          if (mode === 'legacy') {
            assert.equal(next.league.schedule, undefined);
            assert.equal(next.worldId, undefined);
            assert.equal(await panel.count(), 0);
          } else {
            assert.equal(next.worldId, saved.worldId);
            const nextRows = expectedFoOpponentRows(sport, next);
            assert.notDeepEqual(nextRows.map(row => row.opponent), expected.map(row => row.opponent));
            await checkRows(nextRows);
          }
        }
        assert.deepEqual(failures, []);
        console.log(`${slug} ${width}px ${mode}: opponent order, records and exact saved turns verified`);
      } finally {
        await context.close();
      }
    }
  }
} finally {
  try { await browser?.close(); } finally { host.kill(); }
}
