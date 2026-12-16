/** Terminal Footle drafts retry their exact refused bytes on the built route. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { FIXED_DAY, FIXED_TIME, RUN_KEY } from './footle995-fixtures.mjs';

const { outputFiles } = await build({
  stdin: { contents: `
    import { practicePlayers } from './src/test/fixtures/footlePracticePlayers';
    import { createPracticeRun, guessPractice, nextPractice, parsePracticeRun } from './src/lib/footlePracticeRun';
    import { createUnlimitedSession, guessUnlimited, parseUnlimitedSession, selectUnlimitedTier } from './src/lib/footleUnlimitedSession';
    let run = createPracticeRun(practicePlayers, 'easy', 'Excluded fixture', () => 0);
    for (const answer of run.targets.slice(0, 4)) run = nextPractice(guessPractice(run, answer));
    const practiceAnswer = run.targets[4];
    run = guessPractice(run, run.pool.find(player => player.name !== practiceAnswer).name);
    const easy = practicePlayers.find(player => player.difficulty === 'easy');
    const pool = [easy, ...practicePlayers.filter(player => player.difficulty !== 'easy')];
    let session = { ...selectUnlimitedTier(createUnlimitedSession(), 'easy', pool, 'Excluded fixture', () => 0), active: true };
    const unlimitedAnswer = session.decks.easy.current.target;
    session = guessUnlimited(session, pool.find(player => player.name !== unlimitedAnswer).name);
    export const practice = { prior: JSON.stringify(run), refused: JSON.stringify(guessPractice(run, practiceAnswer)), answer: practiceAnswer };
    export const unlimited = { prior: JSON.stringify(session), refused: JSON.stringify(guessUnlimited(session, unlimitedAnswer)), answer: unlimitedAnswer };
    export const admitted = [
      parsePracticeRun(practice.prior)?.rounds[4]?.status, parsePracticeRun(practice.refused)?.rounds[4]?.status,
      parseUnlimitedSession(unlimited.prior)?.decks.easy?.current.status, parseUnlimitedSession(unlimited.refused)?.decks.easy?.current.status,
    ];
  `, resolveDir: process.cwd(), loader: 'ts' },
  tsconfig: 'tsconfig.app.json', bundle: true, platform: 'node', format: 'esm', write: false,
});
const { practice, unlimited, admitted } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
assert.deepEqual(admitted, ['playing', 'won', 'playing', 'won']);
assert.notEqual(practice.refused, practice.prior);
assert.notEqual(unlimited.refused, unlimited.prior);
console.log('Both earlier and terminal Footle fixtures pass the real save readers.');
if (process.argv.includes('--fixture-only')) process.exit(0);

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.FOOTLE_RETRY_PORT || 45392);
const origin = 'http://127.0.0.1:' + port;
const html = await readFile('dist/index.html', 'utf8');
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert(entry, 'Exact built entry required.');
const { chromium } = await import('../lib/playwrightLoader.mjs');
const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'ignore', windowsHide: true });
const unlimitedKey = 'footle-unlimited-session-v1';
const daily = 'footle-daily-' + FIXED_DAY;
const moved = process.argv.includes('--moved');
let browser;
try {
  let served;
  for (let tries = 0; tries < 50 && served !== html; tries++) {
    served = await fetch(origin + '/').then(response => response.text(), () => null);
    if (served !== html) await delay(150);
  }
  assert.equal(served, html, 'Loopback must serve the exact built manifest.');
  console.log(`Footle retry build ${entry}, ${width}px.`);
  browser = await chromium.launch({ headless: true });
  for (const [mode, fixture, key, sibling, siblingRecord, panel, terminal] of [
    ['practice', practice, RUN_KEY, unlimitedKey, unlimited, '[data-footle-practice]', '5 of 5 solved'],
    ['unlimited', unlimited, unlimitedKey, RUN_KEY, practice, '[data-footle-unlimited]', 'Deck complete'],
  ]) {
    if (moved && mode !== 'unlimited') continue;
    const siblingRaw = JSON.stringify({ ...JSON.parse(siblingRecord.prior), active: false });
    const context = await browser.newContext({
      viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: key, value: fixture.prior }, { name: sibling, value: siblingRaw },
        { name: 'cookie-consent', value: 'essential' }, { name: 'footle-rules-seen', value: '1' },
      ] }] },
    });
    try {
      const outboundScores = [];
      await context.route('**/*', route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin === origin) return route.continue();
        if (request.method() !== 'GET' && /\/(daily_completions|game_completions|user_game_scores|user_best_scores)$/.test(url.pathname)) outboundScores.push(url.pathname);
        return route.abort();
      });
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.addInitScript(({ fixed, key }) => {
        const NativeDate = Date;
        globalThis.Date = class extends NativeDate {
          constructor(...args) { super(...(args.length ? args : [fixed])); }
          static now() { return new NativeDate(fixed).getTime(); }
        };
        const put = Storage.prototype.setItem;
        window.footleRetry = { block: false, denied: [], written: [] };
        Storage.prototype.setItem = function (name, value) {
          if (this === localStorage && name === key) {
            if (window.footleRetry.block) {
              window.footleRetry.denied.push(value);
              throw new DOMException('Temporary fixture quota refusal', 'QuotaExceededError');
            }
            window.footleRetry.written.push(value);
          }
          return put.call(this, name, value);
        };
      }, { fixed: FIXED_TIME, key });
      const page = await context.newPage();
      page.setDefaultTimeout(16000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(origin + '/footle', { waitUntil: 'domcontentloaded' });
      const active = page.locator(panel);
      await active.waitFor();
      const input = page.getByRole('combobox', { name: 'Search for a player' });
      await input.waitFor();
      const raw = name => page.evaluate(name => localStorage.getItem(name), name);
      await page.evaluate(() => { window.footleRetry.block = true; });
      await input.fill(fixture.answer);
      await page.getByRole('option').filter({ hasText: fixture.answer }).click();
      await active.getByText(terminal, { exact: mode === 'practice' }).waitFor();
      const alert = active.getByRole('alert');
      await alert.waitFor();
      assert.equal(await raw(key), fixture.prior);
      assert.deepEqual(await page.evaluate(() => window.footleRetry.denied), [fixture.refused]);
      const retry = active.getByRole('button', { name: 'Retry save' });
      assert(await retry.isVisible(), mode + ' must offer Retry save for the refused terminal result');
      await page.evaluate(() => { window.footleRetry.block = false; });

      if (moved) {
        const peer = await context.newPage();
        try {
          await peer.goto(origin + '/footle', { waitUntil: 'domcontentloaded' });
          await peer.getByRole('button', { name: /^hard$/i }).click();
          await peer.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.tier === 'hard', key);
        } finally {
          await peer.close();
        }
        const newer = await raw(key);
        assert.notEqual(newer, fixture.prior);
        assert.notEqual(newer, fixture.refused);
        await retry.click();
        await alert.getByText(/changed in another tab/).waitFor();
        assert.equal(await raw(key), newer);
        assert.deepEqual(await page.evaluate(() => window.footleRetry.written), []);
        console.log('The older tab reported the moved save and held the newer Hard session.');
      } else {
        await retry.click();
        assert.equal(await raw(key), fixture.refused);
        assert.deepEqual(await page.evaluate(() => window.footleRetry.written), [fixture.refused]);
        await alert.waitFor({ state: 'detached' });
        await page.reload({ waitUntil: 'domcontentloaded' });
        await active.getByText(terminal, { exact: mode === 'practice' }).waitFor();
        assert.equal(await raw(key), fixture.refused);
        console.log(`${mode}: final action refused, identical retry committed, terminal receipt held after reload.`);
      }
      assert.equal(await raw(sibling), siblingRaw);
      assert.equal(await raw(daily), null);
      assert.deepEqual(outboundScores, []);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser?.close();
  if (host.exitCode === null && host.signalCode === null) {
    const closed = once(host, 'exit');
    host.kill();
    await closed;
  }
}
