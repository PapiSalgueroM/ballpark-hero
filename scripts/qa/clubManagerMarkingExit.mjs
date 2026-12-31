// PORT=4173 TZ=UTC node scripts/qa/clubManagerMarkingExit.mjs [--webkit]
// Real dismissals from a watched match. Replay from the saved clock.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
const bundle = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import './src/lib/clubManagerTactics';
    export { markingOptions } from './src/lib/clubManagerMarking';
    export * as cm from './src/lib/clubManager';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const { cm, markingOptions } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
function seeded(n, fn) {
  const original = Math.random;
  Math.random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
  try { return fn(); } finally { Math.random = original; }
}
const base = seeded(12207, () => cm.startCareer('Brentford'));
const half = seeded(18031, () => cm.playNextEntry(base)).state;
const id = 'p-dango-ouattara';
const job = { v: 1, lane: 'left', task: 'track', slot: half.live.onPitch.indexOf(id) };
assert(job.slot > 0);
const assigned = seeded(19, () => cm.changeLive(half, 0, { kind: 'marking', plan: job }));
function play(n) {
  return seeded(Math.imul(n, 2654435761) >>> 0, () => cm.startSecondHalf(assigned));
}
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const key = cm.SAVE_KEY;
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [seed, minute, width, height, injury] of [[731, 71, 320, 568, false], [572, 79, 390, 730, false], [48, 67, 328, 554, true]]) {
    const second = play(seed);
    const live = second.live;
    assert.deepEqual(live.markingPlan, job);
    const events = injury ? live.h2Injuries : live.h2Cards.filter(c => c.kind === 'red');
    assert(events.some(row => row.id === id && row.minute === minute));
    const before = markingOptions(second, live, minute - 1);
    assert.equal(before.preview(job).marker.p.id, id);
    const next = markingOptions(second, live, minute);
    const cover = next.preview(job);
    assert(cover.covering && cover.marker.p.id !== id);
    const another = next.options.find(o => o.player.id !== cover.marker.p.id);
    assert(another);
    const save = JSON.stringify(cm.trimCareer(cm.markLiveMinute(second, minute)));
    const context = await browser.newContext({
      viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
      serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: key, value: save },
      ] }] },
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)).live, key);
    const tag = [engine.name(), width, minute].join('-');
    const snap = async suffix => {
      if (process.env.SHOTS) await page.screenshot({ scale: 'css', path: join(process.env.SHOTS, tag + '-' + suffix + '.png') });
    };
    const panel = page.locator('details').filter({ has: page.locator('summary').filter({ hasText: 'Defending breaks' }) }).last();
    const marker = panel.getByLabel('Marker', { exact: false });
    const assignment = panel.getByRole('group', { name: 'Marking assignment' });
    const open = async () => {
      await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).tap();
      await page.getByRole('button', { name: 'Resume match', exact: true }).tap();
      await page.getByRole('button', { name: 'Tactics', exact: true }).tap();
      await panel.locator('summary').tap();
      await marker.waitFor();
      const readable = await panel.locator('select').evaluateAll(fields => fields.map(el => {
        const style = getComputedStyle(el);
        const luminance = colour => colour.match(/[0-9.]+/g).slice(0, 3).reduce((sum, channel, i) => {
          const value = Number(channel) / 255;
          return sum + [0.2126, 0.7152, 0.0722][i] * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
        }, 0);
        const ink = luminance(style.color), bg = luminance(style.backgroundColor);
        return style.appearance === 'none' && (Math.max(ink, bg) + 0.05) / (Math.min(ink, bg) + 0.05) >= 4.5;
      }));
      assert.deepEqual(readable, [true, true, true]);
      assert(!((await marker.innerText()).includes('Ouattara')));
      assert(!await page.locator('[data-cm-dot="' + id + '"]').count());
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert(await marker.evaluate(n => n.getBoundingClientRect().height >= 44 && n.getBoundingClientRect().right <= innerWidth));
    };
    try {
      await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
        ? r.continue() : r.abort());
      await page.goto(origin + '/club-manager');
      await open();
      await panel.getByText(/Your marker is off/).waitFor();
      assert.equal(await marker.inputValue(), '');
      assert((await assignment.innerText()).includes(cover.marker.p.name));
      await assignment.scrollIntoViewIfNeeded();
      await snap('covered');
      await marker.selectOption(String(another.slot));
      await page.waitForFunction(({ key, slot }) => JSON.parse(localStorage.getItem(key)).live?.markingPlan?.slot === slot,
        { key, slot: another.slot });
      const changed = await read();
      assert.equal(changed.subsUsed, live.subsUsed);
      assert.deepEqual(changed.onPitch, live.onPitch);
      assert(cm.liveGoneIds(changed, changed.minute).has(id));
      assert.deepEqual(changed.markingPlan, { ...job, slot: another.slot });
      await page.reload();
      await open();
      assert.equal(await marker.inputValue(), String(another.slot));
      assert((await assignment.innerText()).includes(another.player.name));
      const loaded = await read();
      for (const field of ['markingPlan', 'onPitch', 'subsUsed', 'h2Cards', 'h2Injuries', 'h2Play']) assert.deepEqual(loaded[field], changed[field]);
      await assignment.scrollIntoViewIfNeeded();
      await snap('reloaded');
      assert.deepEqual(errors, []);
      console.log('PASS', tag, injury ? 'injury' : 'red', cover.marker.p.name, 'then', another.player.name, 'after reload');
    } catch (err) {
      await snap('error');
      console.log((await page.locator('body').innerText()).slice(-800), errors);
      throw err;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
