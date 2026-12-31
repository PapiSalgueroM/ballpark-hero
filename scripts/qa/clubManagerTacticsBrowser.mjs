// TZ=UTC PORT=... node scripts/qa/clubManagerTacticsBrowser.mjs [--webkit]
// Add --founding to follow a 15-player custom club after its first save.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export { openFoundingMarket } from './src/lib/clubManagerFoundingMarket';
    export { foundingBudgetPlan } from './src/lib/clubManagerFoundingBudget';
    export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await game.ensureAllEraRosters();
const { cm } = game;
const key = cm.SAVE_KEY;
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const engine = process.argv.includes('--webkit') ? webkit : chromium;

function setup(year, team, shape, fresh) {
  const old = Math.random;
  let state;
  try {
    Math.random = game.keyedRng('opening cover|' + year + '|' + team);
    state = cm.startCareer(team, 'era' + year, undefined, undefined, undefined, undefined, {
      latestRosters: true, historicalMatchdayCover: 1, marketFit: true, inSeasonRatings: true,
    });
  } finally { Math.random = old; }
  const index = cm.FORMATIONS.findIndex(f => f.name === shape);
  const formation = cm.FORMATIONS[index];
  const squad = cm.withUpcomingMatchAvailability(state).squad;
  const before = cm.autoPickXI(squad, formation, fresh);
  const after = cm.pickTacticsXI(squad, formation, fresh);
  const count = ids => ids.filter((id, i) => cm.heldPositions(squad.find(p => p.id === id))
    .some(pos => formation.slots[i].allowed.includes(pos))).length;
  assert.ok(count(before) < 11, team);
  assert.equal(count(after), 11);
  const save = JSON.stringify(cm.trimCareer({ ...state, formationIndex: index, xiIds: before }));
  assert.deepEqual(cm.loadCareer(save).xiIds, before);
  return { save, before, after };
}


// Build from zero real signings, with the same constraints as Start empty.
// Never edit the saved XI or the formation to put the wingers on the pitch.
function setupFounders(year) {
  const era = year === 2026 ? 'now' : 'era' + year;
  const leagueId = year === 2026 ? 'premier' : 'premier' + year;
  const spec = {
    name: 'Rowan Borough', stadium: 'Rowan Park', leagueId, identity: 'wingplay', budgetTier: 'mid',
    crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#ffffff', initials: 'RB' },
  };
  const old = Math.random;
  const registries = cm.engineRegistrations();
  try {
    Math.random = game.keyedRng('founding-market|' + year);
    const { replaced } = cm.customBoardPreview(spec, era);
    let draft = game.openFoundingMarket({ ...spec, replacedClub: replaced }, era, 12, undefined, {
      latestRosters: true, inSeasonRatings: true, worldRatingTiming: true, europeanSeasonRules: true,
      exactSaleBalance: 1, deadlineHistory: 1, academyNameRules: 1,
    });
    assert.equal(draft.players.length, 0);
    for (let i = 0; i < 15; i++) {
      const plan = game.foundingBudgetPlan(draft);
      assert.ok(plan?.fits, [year, i].join(' '));
      draft = draft.sign(plan.picks[0]);
      assert.ok(draft);
    }
    const team = draft.finish();
    const state = game.openTrainingYear(cm.beginLeagueCoachSeason({ ...team, worldRatingSeason: team.season }));
    const save = JSON.stringify(cm.trimCareer(state));
    const loaded = cm.loadCareer(save);
    assert.equal(loaded.budget, draft.budget);
    assert.equal(loaded.squad.length, 15);
    assert.ok(loaded.squad.every(p => !p.generated));
    const formation = cm.FORMATIONS[loaded.formationIndex];
    const before = loaded.xiIds;
    assert.equal(new Set(before).size, 11);
    assert.ok(before.every((id, i) => {
      const player = loaded.squad.find(p => p.id === id);
      return player && cm.heldPositions(player).some(pos => formation.slots[i].allowed.includes(pos));
    }));
    const left = formation.slots.findIndex(s => s.label === 'LW');
    const right = formation.slots.findIndex(s => s.label === 'RW');
    assert.ok(left > 0 && right > 0);
    const after = [...before];
    [after[left], after[right]] = [before[right], before[left]];
    return { save, before, after, left, right, formation };
  } finally {
    Math.random = old;
    cm.restoreEngineRegistrations(registries);
  }
}

async function checkFounders({ page, press, saved, resume, snap, fixture, initial }) {
  const { before, after, left, right, formation } = fixture;
  const button = name => page.getByRole('button', { name, exact: true });
  const slot = i => page.locator('[data-cm-slot="' + i + '"]');
  const partner = initial.squad.find(p => p.id === before[left]);
  const undo = button('Undo lineup edit');
  const swap = async () => {
    await press(slot(right));
    const pick = page.getByRole('dialog').getByRole('button').filter({ hasText: partner.name });
    assert.match(await pick.innerText(), /Swaps places/);
    await press(pick);
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    const current = await saved(after);
    assert.deepEqual({ ...current, xiIds: before }, initial);
    assert.equal(await slot(right).getAttribute('data-cm-pid'), before[left]);
    assert.equal(await slot(left).getAttribute('data-cm-pid'), before[right]);
    return current;
  };
  await swap();
  await press(undo);
  assert.deepEqual(await saved(before), initial);
  await undo.waitFor({ state: 'hidden' });
  const swapped = await swap();
  await press(button('Move players'));
  await press(slot(right));
  await press(button('Move left'));
  await page.waitForFunction(k => !!JSON.parse(localStorage.getItem(k)).customShape, key);
  const moved = await saved(after);
  const points = formation.slots.map(({ x, y }) => ({ x, y }));
  points[right].x -= 2;
  assert.deepEqual(moved, { ...swapped, customShape: { v: 1, formationIndex: initial.formationIndex, points } });
  assert.deepEqual(cm.loadCareer(JSON.stringify(moved)).customShape, moved.customShape);
  await page.reload();
  await resume();
  await button('Move players').waitFor();
  assert.deepEqual(await saved(after), moved);
  assert.ok(!await undo.count());
  await press(button('Move players'));
  await press(slot(right));
  assert.equal(await slot(right).getAttribute('data-cm-pid'), before[left]);
  assert.equal(await slot(left).getAttribute('data-cm-pid'), before[right]);
  await page.locator('[data-cm-pitch]').evaluate(el => el.scrollIntoView({ block: 'center' }));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  const markers = page.locator('[data-cm-pitch] [data-cm-position-number]');
  const numbered = await markers.evaluateAll(nodes => nodes.map(node => [
    node.textContent, node.nextElementSibling.textContent,
    node.parentElement.getBoundingClientRect().width <= node.parentElement.parentElement.clientWidth + 1,
  ]));
  assert.deepEqual(numbered, formation.slots.map((s, i) => [String(i + 1), s.label, true]));
  await snap('wingers');
  const mirror = button('Mirror flanks');
  const flipped = formation.slots.map(({ x, y }) => ({ x, y }));
  flipped[left].x += 2;
  const reflect = async (check, expected) => {
    await press(mirror);
    await page.waitForFunction(([k, i, x]) => JSON.parse(localStorage.getItem(k)).customShape.points[i].x === x,
      [key, check, expected[check].x]);
    const next = await saved(after);
    assert.deepEqual(next, { ...moved, customShape: { ...moved.customShape, points: expected } });
    assert.deepEqual(cm.loadCareer(JSON.stringify(next)).customShape, next.customShape);
    assert.equal(await slot(right).getAttribute('data-cm-pid'), before[left]);
    assert.equal(await slot(left).getAttribute('data-cm-pid'), before[right]);
    return next;
  };
  const mirrored = await reflect(left, flipped);
  await mirror.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  assert.ok(await mirror.evaluate(el => el.clientHeight >= 42 && el.scrollWidth <= el.clientWidth + 1));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await snap('mirror');
  await page.reload();
  await resume();
  await button('Move players').waitFor();
  assert.deepEqual(await saved(after), mirrored);
  await press(button('Move players'));
  await reflect(right, points);
  console.log(engine.name(), initial.startYear, 'mirrored flanks, reloaded and mirrored back');

  await press(button('Swap players'));
  assert.equal(await markers.count(), 0);
  assert.deepEqual(await saved(after), moved);
  // Make two vacancies from a real saved lineup. A one-step undo brings
  // back only the last player. The full XI must still be available after it.
  const open = async index => {
    await press(slot(index));
    await press(page.getByRole('dialog').getByRole('button', {
      name: 'Leave ' + formation.slots[index].label + ' open', exact: true,
    }));
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
  };
  const full = button('Restore full XI');
  const one = [...after];
  one[left] = null;
  const two = [...one];
  two[right] = null;
  await open(left);
  assert.deepEqual(await saved(one), { ...moved, xiIds: one });
  await open(right);
  assert.deepEqual(await saved(two), { ...moved, xiIds: two });
  await full.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await snap('restore');
  await press(undo);
  assert.deepEqual(await saved(one), { ...moved, xiIds: one });
  await undo.waitFor({ state: 'hidden' });
  await press(full);
  assert.deepEqual(await saved(after), moved);
  await full.waitFor({ state: 'hidden' });
  assert.equal(await undo.count(), 0);
  assert.equal(await slot(right).getAttribute('data-cm-pid'), before[left]);
  assert.equal(await slot(left).getAttribute('data-cm-pid'), before[right]);
  await page.reload();
  await resume();
  await button('Move players').waitFor();
  assert.deepEqual(await saved(after), moved);
  assert.equal(await full.count(), 0);
  assert.equal(await undo.count(), 0);
  console.log(engine.name(), initial.startYear, 'two empty slots, one undo, full XI restored and reloaded');
  if (process.argv.includes('--rename')) {
    const plans = page.locator('[data-cm-tile-btn="plans"]');
    const name = page.locator('[data-cm-plan-name]');
    const rename = page.locator('[data-cm-plan-rename]');
    const title = page.locator('[data-cm-plan-title]');
    const label = 'Inverted wingers ' + initial.startYear;
    await press(plans);
    await name.fill('First XI');
    await press(page.locator('[data-cm-plan-save]'));
    await title.filter({ hasText: 'First XI' }).waitFor();
    const beforeRename = await saved(after);
    assert.equal(beforeRename.matchPlans.length, 1);
    assert.deepEqual(beforeRename.matchPlans[0].xiIds, after);
    assert.deepEqual(beforeRename.matchPlans[0].customShape, moved.customShape);
    await press(plans);
    await open(left);
    const current = await saved(one);
    assert.deepEqual(current.matchPlans, beforeRename.matchPlans);
    await press(plans);
    await name.waitFor();
    assert.equal(await name.inputValue(), 'First XI');
    assert.equal(await rename.isDisabled(), true);
    await name.fill(label);
    await rename.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    assert.ok(await rename.evaluate(el => el.clientHeight >= 42 && el.scrollWidth <= el.clientWidth + 1));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await snap('name');
    await press(rename);
    await title.filter({ hasText: label }).waitFor();
    const changed = { ...current, matchPlans: [{ ...current.matchPlans[0], name: label }] };
    assert.deepEqual(await saved(one), changed);
    assert.equal(await rename.isDisabled(), true);
    await page.reload();
    await resume();
    await press(plans);
    await title.filter({ hasText: label }).waitFor();
    assert.deepEqual(await saved(one), changed);
    await press(page.locator('[data-cm-plan-apply]'));
    const applied = await saved(after);
    assert.deepEqual(applied.matchPlans, changed.matchPlans);
    assert.deepEqual(applied.customShape, moved.customShape);
    console.log(engine.name(), initial.startYear, 'renamed without replacing an open XI, restored all 11 positions after reload');
  }
}

const founding = process.argv.includes('--founding');
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
  ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  const routes = founding
    ? [[2005, 320], [2010, 375], [2015, 328], [2020, 1366], [2026, 1272]].map(([year, width]) => [year, 'Rowan-' + year, '4-3-3', width])
    : [[2005, 'Chelsea', '4-2-2-2', 320], [2010, 'Liverpool', '4-1-2-1-2', 1366]];
  for (const [year, team, shape, width] of routes) {
    for (const fresh of founding ? [false] : [false, true]) {
      const action = fresh ? 'Fresh XI' : 'Auto Pick';
      const fixture = founding ? setupFounders(year) : setup(year, team, shape, fresh);
      const { save, before, after } = fixture;
      const touch = width <= 375;
      const context = await browser.newContext({
        viewport: { width, height: 740 }, hasTouch: touch, isMobile: touch,
        serviceWorkers: 'block', reducedMotion: 'reduce',
        storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: key, value: save },
        ] }] },
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      const press = el => touch ? el.tap() : el.press('Enter');
      const snap = async label => {
        if (process.env.SHOTS) await page.screenshot({
          path: join(process.env.SHOTS, ['lineup', label, team, engine.name(), width, Number(fresh)].join('-') + '.png'),
        });
      };
      try {
        await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
          ? r.continue() : r.abort());
        const resume = async () => {
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
          await page.getByTestId('cm-show-slots').waitFor();
          await press(page.getByRole('tab', { name: 'Tactics', exact: true }));
        };
        const saved = async ids => {
          await page.waitForFunction(({ key, ids }) => JSON.stringify(JSON.parse(localStorage.getItem(key)).xiIds)
            === JSON.stringify(ids), { key, ids });
          return page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
        };
        await page.goto(origin + '/club-manager');
        await resume();
        const button = page.getByRole('button', { name: action, exact: true });
        await button.waitFor();
        const initial = await saved(before);
        if (founding) {
          await checkFounders({ page, press, saved, resume, snap, fixture, initial });
          assert.deepEqual(errors, []);
          console.log(engine.name(), width, year, fixture.formation.name, '15 real players, wingers swapped, XI restored, moved RW and reloaded');
          continue;
        }
        await press(button);
        const picked = await saved(after);
        assert.deepEqual({ ...picked, xiIds: before }, initial);
        const undo = page.getByRole('button', { name: 'Undo lineup edit' });
        await press(undo);
        assert.deepEqual(await saved(before), initial);
        await press(button);
        assert.deepEqual(await saved(after), picked);
        await page.reload();
        await resume();
        await button.waitFor();
        assert.deepEqual(await saved(after), picked);
        await button.evaluate(el => el.scrollIntoView({ block: 'center' }));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        await snap('saved');
        assert.deepEqual(errors, []);
        console.log(engine.name(), width, team, shape, action, 'fit, undo, repeat, reload');
      } catch (e) {
        await snap('error');
        console.log((await page.locator('body').innerText()).slice(0, 440), errors.slice(0, 2));
        throw e;
      } finally { await context.close(); }
    }
  }
} finally { await browser.close(); }
