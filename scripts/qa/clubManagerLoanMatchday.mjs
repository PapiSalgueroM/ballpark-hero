// TZ=UTC PORT=4173 node scripts/qa/clubManagerLoanMatchday.mjs [--webkit]
// Issue a real offer, then let the locally served build choose its team.
// Use an independent browser context for each match and allow only local GETs.
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const storage = new Map();
globalThis.localStorage = {
  get length() { return storage.size; },
  key(i) { return [...storage.keys()][i] ?? null; },
  getItem(k) { return storage.get(k) ?? null; },
  setItem(k, v) { storage.set(k, String(v)); },
  removeItem(k) { storage.delete(k); },
  clear() { storage.clear(); },
};
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { loanPlanPreview, agreeLoanPlan } from './src/lib/clubManagerLoanPlan';
    export * as cm from './src/lib/clubManager';
    export { CAREER_RULES } from './src/hooks/useClubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
    export { saveFence } from './src/lib/saveFence';
  ` }, platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { cm } = game;
await game.ensureAllEraRosters();

function opening(era, team, host, name, keeperExit) {
  const original = { now: Date.now, random: Math.random };
  try {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('loan sheet|' + era);
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    const start = game.turnOnNoSack(cm.startCareer(team, era, undefined, undefined, undefined, undefined,
      { ...game.CAREER_RULES, openingEnglishSeed: 143 }));
    const player = start.squad.find(p => p.name === name);
    const offer = game.loanPlanPreview(start, player.id, host, 'straight');
    assert.ok(offer);
    let state = game.agreeLoanPlan(start, offer);
    assert.ok(state);
    for (let i = 0; i < 10 && cm.nextFixture(state).opponent !== host; i++) {
      state = cm.playNextEntry(state, { skipHalftime: true }).state;
    }
    assert.equal(cm.nextFixture(state).opponent, host);
    assert.equal(cm.nextFixture(state).competition, 'league');
    assert.equal(cm.oppRosterFor(state, host).filter(row => row.n === name).length, 1);
    if (keeperExit) {
      // A real first-half injury. Keep the original three unseeded
      // browser kickoffs as well as this reproducible save at minute zero.
      const loaded = cm.loadCareer(JSON.stringify(cm.trimCareer(state)));
      Math.random = game.keyedRng('keeper-interval|18');
      state = cm.playNextEntry(loaded).state;
      assert.equal(state.live.minute, 0);
      const cover = cm.emergencyKeeperOptions(state, 46);
      assert.ok(cover?.choices.length);
      assert.ok(state.live.h1Injuries.some(i => i.id === cover.keeperId && i.minute === 36));
    }
    assert.equal(cm.saveCareer(state), true);
    return storage.get(cm.SAVE_KEY);
  } finally {
    Date.now = original.now;
    Math.random = original.random;
  }
}

const key = cm.SAVE_KEY;
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [era, team, host, name, eligible, width, height, keeperExit] of [
    ['era2015', 'Everton', 'Tottenham', 'Romelu Lukaku', false, 320, 568],
    ['now', 'Everton', 'Bournemouth', 'Brennan Johnson', false, 1080, 758],
    ['era2010', 'Udinese', 'Napoli', 'Antonio Di Natale', true, 375, 667],
    ['era2010', 'Udinese', 'Napoli', 'Antonio Di Natale', true, 375, 667, true],
  ]) {
    const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true,
      reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [
        { origin, localStorage: [{ name: key, value: opening(era, team, host, name, keeperExit) }, { name: 'cookie-consent', value: 'essential' }] },
      ] } });
    try {
      await ctx.routeWebSocket('**/*', socket => socket.close());
      await ctx.route('**/*', r => r.request().method() === 'GET' && new URL(r.request().url()).origin === origin
        ? r.continue() : r.abort());
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      const tap = name => page.getByRole('button', { name, exact: true }).tap();
      const start = async () => {
        await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
        await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).tap();
        await page.locator('[data-cm-way="live"]').first().tap();
      };
      await start();
      await page.locator('[data-cm-live-stage="first"]').waitFor({ state: 'attached' });
      await tap('Skip');
      await page.locator('[data-cm-live-stage="interval"]').waitFor();
      await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.live?.minute === 45, key);
      const half = await read();
      assert.equal(half.live.opponent, host);
      assert.equal(half.live.oppXi.length, 11);
      assert.equal(half.live.oppXi.some(p => p.n === name), eligible);
      assert.ok(!half.live.oppBench.some(p => p.n === name));
      assert.ok(!half.squad.some(p => p.name === name));
      await start();
      await page.locator('[data-cm-live-stage="interval"]').waitFor();
      await tap('Starting XIs');
      await page.getByRole('tab', { name: host, exact: true }).tap();
      const xi = half.live.oppXi.map(p => p.n);
      assert.deepEqual(await page.locator('[data-cm-halftime-name]').allTextContents(), xi);
      assert.deepEqual((await read()).live, half.live);
      await tap('Back');
      await tap('Second half');
      await page.locator('[data-cm-live-stage="second"]').waitFor({ state: 'attached' });
      // An injury or dismissal before the break opens Live tactics
      // automatically at 46. Closing it is an ordinary match action.
      // The clock stops and Skip is intentionally disabled until then.
      const cover = cm.emergencyKeeperOptions(half, 46);
      if (keeperExit) assert.ok(cover?.choices.length);
      if (cover?.choices.length) {
        const panel = page.locator('[data-cm-live-side="tactics"] [data-cm-emergency-keeper]');
        await panel.waitFor();
        const skip = page.getByRole('button', { name: 'Skip', exact: true });
        assert.equal(await skip.isDisabled(), true);
        assert.ok(await panel.locator('[data-cm-cover]').count() > 0);
        await tap('Close the panel');
        await panel.waitFor({ state: 'detached' });
        assert.equal(await skip.isEnabled(), true);
        console.log(engine.name(), era, cover.keeperId, 'emergency keeper panel closed, Skip enabled');
      }
      await tap('Skip');
      await tap('Full report');
      await page.locator('[data-cm-starting-shape] summary').tap();
      const board = page.locator('[data-cm-shape]');
      await board.waitFor();
      const slots = board.locator('[data-cm-start-slot]');
      assert.equal(await slots.count(), 11);
      await board.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      if (process.env.SHOTS) await page.screenshot({ scale: 'css', path: process.env.SHOTS + '/loan-' + era + (keeperExit ? '-keeper' : '') + '-' + engine.name() + '.png' });
      const recorded = [];
      for (let i = 0; i < 11; i++) {
        await slots.nth(i).tap();
        recorded.push(await board.locator('[data-cm-start-player] b').textContent());
      }
      assert.deepEqual(recorded, xi);
      const end = await read();
      assert.equal(end.week, half.week + 1);
      assert.equal(end.loanedOut.filter(l => l.player.name === name && l.club === host).length, 1);
      assert.deepEqual(errors, []);
      console.log(engine.name(), era, width, host, name, eligible ? 'started' : 'ineligible', '11 starters match after reload and at full time');
    } finally { await ctx.close(); }
  }
} finally { await browser.close(); }
