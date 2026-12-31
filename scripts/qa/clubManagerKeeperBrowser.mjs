// PORT=4173 TZ=UTC node scripts/qa/clubManagerKeeperBrowser.mjs [--webkit] [--bench]
// The two half seeds produce a keeper exit in ordinary play without editing a card or injury.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import './src/lib/clubManagerTactics';
    export * as cm from './src/lib/clubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await game.ensureAllEraRosters();
const { cm } = game;
const key = cm.SAVE_KEY;
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const engine = process.argv.includes('--webkit') ? webkit : chromium;

function seeded(n, fn) {
  const original = Math.random;
  Math.random = () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
  try { return fn(); } finally { Math.random = original; }
}

function fixture(era, first, injury) {
  const start = seeded(7162, () => cm.beginLeagueCoachSeason(cm.startCareer('Everton', era, undefined,
    undefined, undefined, undefined, { latestRosters: true, historicalMatchdayCover: 1, marketFit: true, inSeasonRatings: true })));
  let base = seeded(first, () => cm.playNextEntry(start, {}).state);
  assert.ok(base.live.h1Cards.some(c => c.id === base.live.onPitch[0] && c.kind === 'yellow'));
  while (cm.subsLeftOf(base) > 0) {
    const outId = base.live.onPitch[10 - base.live.subsUsed];
    const incoming = cm.benchFor(base, outId).find(p => p.position !== 'GK');
    base = cm.changeLive(base, 46, { kind: 'sub', outId, inId: incoming.id });
    assert.ok(base);
  }
  const half = seeded(injury ? 10 : 286, () => cm.startSecondHalf(base));
  const state = cm.markLiveMinute(half, 76);
  const { live } = state;
  const events = injury ? live.h2Injuries : live.h2Cards.filter(c => c.kind === 'red' && c.second);
  assert.ok(events.some(e => e.id === live.onPitch[0] && e.minute === 77));
  assert.equal(live.subsUsed, era === 'now' ? 5 : 3);
  assert.equal(cm.emergencyKeeperOptions(state, 76), null);
  const choice = cm.emergencyKeeperOptions(state, 77);
  assert.equal(choice.choices.length, 10);
  assert.equal(choice.red, !injury);
  const save = JSON.stringify(cm.trimCareer(state));
  assert.deepEqual(cm.loadCareer(save).live, JSON.parse(save).live);
  return { save, state, choice };
}

// The first keeper is injured before halftime. In the repeat scenario a
// second, independent match segment injures the outfielder now in goal.
function benchFixture(era, first, scenario) {
  const [matchSeed, early] = {
    now: [170, 13], era2005: [125, 11], era2010: [6, 23], era2015: [119, 10], era2020: [49, 24],
  }[era];
  const red = scenario === 'bench-red';
  const minute = red ? (era === 'era2010' ? 63 : 77) : scenario === 'early' ? early : 77;
  const start = seeded(7162, () => cm.beginLeagueCoachSeason(cm.startCareer('Everton', era, undefined,
    undefined, undefined, undefined, { latestRosters: true, historicalMatchdayCover: 1, marketFit: true, inSeasonRatings: true })));
  let base = seeded(red ? first : matchSeed, () => cm.playNextEntry(start, {}).state);
  const starter = base.live.onPitch[0];
  if (red) base = seeded(era === 'era2010' ? 2296 : 286, () => cm.startSecondHalf(base));
  else if (scenario === 'repeat') {
    const firstPick = cm.emergencyKeeperOptions(base, early);
    assert.ok(firstPick && !firstPick.red);
    const assigned = seeded(77, () => cm.changeLive(base, early, {
      kind: 'keeperCover', keeperId: starter, playerId: firstPick.choices[0].player.id,
    }));
    const held = cm.loadCareer(JSON.stringify(cm.trimCareer(assigned)));
    base = seeded(10, () => cm.startSecondHalf(held));
    assert.equal(cm.emergencyKeeperId(base.live), firstPick.choices[0].player.id);
  }
  const state = cm.markLiveMinute(base, minute - 1);
  assert.equal(cm.emergencyKeeperOptions(state, minute - 1), null);
  assert.equal(state.live.subsUsed, 0);
  assert.equal(cm.subsLeftOf(state), era === 'now' ? 5 : 3);
  const choice = cm.emergencyKeeperOptions(state, minute);
  assert.equal(choice.red, red);
  assert.equal(choice.choices.length, scenario === 'repeat' ? 9 : 10);
  assert.ok(choice.choices.every(c => c.player.id !== starter && c.player.id !== choice.keeperId));
  return { save: JSON.stringify(cm.trimCareer(state)), state, choice, minute };
}

const bench = process.argv.includes('--bench');
const browser = await engine.launch({
  ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }),
  timeout: 120000,
});
try {
  for (const [era, first, width, height] of [
    ['now', 171, 320, 568], ['era2005', 304, 328, 554], ['era2010', 106, 390, 730],
    ['era2015', 133, 1080, 758], ['era2020', 304, 1408, 791],
  ]) for (const scenario of bench ? ['early', 'repeat', 'bench-red'] : ['red', 'injury']) {
    const injury = scenario !== 'red' && scenario !== 'bench-red';
    const { save, state, choice, minute = 77 } = bench ? benchFixture(era, first, scenario) : fixture(era, first, injury);
    const touch = width <= 390;
    const context = await browser.newContext({
      viewport: { width, height }, hasTouch: touch, isMobile: touch,
      serviceWorkers: 'block', reducedMotion: 'reduce',
      storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: key, value: save },
      ] }] },
    });
    const page = await context.newPage();
    const errors = [];
    const name = [engine.name(), era, width, scenario].join('-');
    page.on('pageerror', e => errors.push(e.message));
    const press = el => touch ? el.tap() : el.press('Enter');
    const snap = async label => {
      if (process.env.SHOTS) await page.screenshot({ scale: 'css', path: join(process.env.SHOTS, name + '-' + label + '.png') });
    };
    const resume = async () => {
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await press(page.getByRole('button', { name: 'Resume match', exact: true }));
      await page.locator('[data-cm-live-view]').first().waitFor();
    };
    const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const pitch = page.locator('[data-cm-dot]');
    try {
      await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
        ? r.continue() : r.abort());
      await page.goto(origin + '/club-manager');
      await resume();
      const panel = page.locator('[data-cm-emergency-keeper]');
      await panel.waitFor();
      assert.match(await panel.innerText(), injury ? /Keeper injured/ : /Keeper sent off/);
      const buttons = panel.locator('[data-cm-cover]');
      const offered = await buttons.evaluateAll(els => els.map(el => {
        if (el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().height < 44) throw Error('Keeper button size');
        return el.dataset.cmCover;
      }));
      assert.deepEqual(offered, choice.choices.map(c => c.player.id));
      assert.equal(await pitch.count(), scenario === 'repeat' ? 9 : 10);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await snap('options');
      const index = injury ? offered.length - 1 : 0;
      const selected = choice.choices[index];
      assert.ok((await buttons.nth(index).innerText()).includes(selected.rating + ' in goal'));
      await press(buttons.nth(index));
      const active = page.locator('[data-cm-cover-active]');
      await active.waitFor();
      assert.ok((await active.innerText()).includes(selected.player.name));
      await page.waitForFunction(([k,id]) => JSON.parse(localStorage.getItem(k)).live?.onPitch[0] === id, [key, selected.player.id]);
      const saved = await read();
      const { live } = saved;
      assert.equal(live.minute, minute);
      assert.deepEqual(live.subs, state.live.subs);
      assert.equal(live.subsUsed, state.live.subsUsed);
      assert.equal(cm.subsLeftOf(saved), bench ? (era === 'now' ? 5 : 3) : 0);
      assert.deepEqual(saved.xiIds, state.xiIds);
      assert.deepEqual(live.startXi, state.live.startXi);
      assert.equal(live.onPitch[selected.index], choice.keeperId);
      assert.equal(cm.emergencyKeeperId(live), selected.player.id);
      assert.equal(cm.matchKeeperAt(saved, live, minute + 1).id, selected.player.id);
      assert.ok(cm.liveGoneIds(live, minute).has(choice.keeperId));
      assert.deepEqual(await pitch.evaluateAll(nodes => nodes.map(n => n.dataset.cmDot).sort()), [...offered].sort());
      assert.equal(await pitch.first().getAttribute('data-cm-dot'), selected.player.id);
      await snap('covered');
      await page.reload();
      await resume();
      await press(page.getByRole('button', { name: 'Tactics', exact: true }));
      await active.waitFor();
      assert.ok((await active.innerText()).includes(selected.player.name));
      assert.equal(await panel.count(), 0);
      const reopened = (await read()).live;
      for (const field of ['onPitch', 'subs', 'formChanges', 'h1Injuries', 'h1Cards', 'h2Cards', 'h2Injuries', 'h2My', 'h2Opp']) {
        assert.deepEqual(reopened[field], live[field], field);
      }
      assert.deepEqual(errors, []);
      if (bench) console.log(name, minute, offered.length, 'active, bench untouched, saved and resumed');
      else console.log(name, selected.from, selected.player.name, live.subsUsed, 'subs spent, ten remain, saved and resumed');
    } catch (error) {
      console.log(name, errors, (await page.locator('body').innerText()).slice(0, 750));
      await snap('failed');
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
