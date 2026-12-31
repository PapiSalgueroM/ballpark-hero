// TZ=UTC PORT=4173 node scripts/qa/clubManagerParentLoans.mjs [--webkit]
// Borrow from the next opponent and reopen a previously selected XI.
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


function opening(era, team, parent, name) {
  const original = { now: Date.now, random: Math.random };
  try {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('incoming loan|' + era + '|0');
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    const start = game.turnOnNoSack(cm.startCareer(team, era, undefined, undefined, undefined, undefined,
      { ...game.CAREER_RULES, openingEnglishSeed: 143 }));
    assert.equal(cm.nextFixture(start).opponent, parent);
    const item = cm.marketForScreen(start).find(m => m.name === name && m.club === parent);
    const state = cm.loanIn(start, item);
    const p = state.squad.find(p => p.name === name && p.onLoan && p.loanFrom === parent);
    const slot = cm.resolveXI(state).findIndex(x => x?.position === p.position);
    assert.ok(slot >= 0);
    const xiIds = [...state.xiIds];
    xiIds[slot] = p.id;
    assert.equal(cm.saveCareer({ ...state, xiIds }), true);
    return { save: storage.get(cm.SAVE_KEY), id: p.id };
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
  for (const [era, team, parent, name, eligible, width, height] of [
    ['now', 'Everton', 'Crystal Palace', 'Dwight McNeil', false, 320, 568],
    ['era2015', 'Everton', 'Watford', 'Troy Deeney', false, 1080, 758],
    ['era2010', 'Udinese', 'Fiorentina', 'Stevan Jovetić', true, 375, 667],
  ]) {
    const { save, id } = opening(era, team, parent, name);
    const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true,
      reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [
        { origin, localStorage: [{ name: key, value: save }, { name: 'cookie-consent', value: 'essential' }] },
      ] } });
    try {
      await ctx.routeWebSocket('**/*', socket => socket.close());
      await ctx.route('**/*', r => r.request().method() === 'GET' && new URL(r.request().url()).origin === origin
        ? r.continue() : r.abort());
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      const resume = async () => {
        await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
        await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).tap();
        await page.getByTestId('cm-show-slots').waitFor();
      };
      await resume();
      await page.getByRole('tab', { name: 'Tactics', exact: true }).tap();
      await page.locator('[data-cm-pitch]').waitFor();
      const notice = page.locator('[data-cm-parent-loans]');
      assert.equal(await notice.count(), Number(!eligible));
      assert.ok((await read()).xiIds.includes(id));
      if (!eligible) {
        const reason = await notice.innerText();
        assert.ok(reason.includes(name) && reason.includes(parent) && reason.includes('kickoff'));
        await notice.evaluate(n => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        if (process.env.SHOTS) await page.screenshot({ scale: 'css', path: process.env.SHOTS + '/reason-' + era + '-' + engine.name() + '.png' });
        for (const button of ['Auto Pick', 'Fresh XI']) {
          await page.getByRole('button', { name: button, exact: true }).tap();
          await page.waitForFunction(({ key, id }) => {
            const s = JSON.parse(localStorage.getItem(key));
            return s?.xiIds?.length === 11 && s.xiIds.every(Boolean) && !s.xiIds.includes(id);
          }, { key, id });
          assert.ok(!(await notice.innerText()).includes('kickoff'));
        }
        const list = page.locator('[data-cm-bench-list]');
        if (!await list.count()) await page.locator('[data-cm-bench-count]').tap();
        const row = list.locator('[data-cm-bench]').filter({ hasText: name });
        await row.waitFor();
        assert.ok(await row.isDisabled());
        assert.ok((await row.innerText()).includes('On loan from ' + parent));
        const saved = await read();
        assert.equal(saved.squad.filter(p => p.id === id && p.loanFrom === parent).length, 1);
        assert.equal(saved.budget, JSON.parse(save).budget);
      }
      await resume();
      await page.locator('[data-cm-way="live"]').first().tap();
      await page.locator('[data-cm-live-stage="first"]').waitFor({ state: 'attached' });
      await page.getByRole('button', { name: 'Skip', exact: true }).tap();
      await page.locator('[data-cm-live-stage="interval"]').waitFor();
      await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.live?.minute === 45, key);
      const half = await read();
      assert.equal(half.live.opponent, parent);
      assert.equal(half.live.startXi.includes(id), eligible);
      assert.equal(new Set(half.live.startXi).size, 11);
      assert.deepEqual(errors, []);
      console.log(engine.name(), era, width, name, eligible ? 'available in Italy' : 'reason, two picks and bench block', '11 starters after reload');
    } finally { await ctx.close(); }
  }
} finally { await browser.close(); }
