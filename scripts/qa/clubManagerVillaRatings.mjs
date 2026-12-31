// TZ=UTC PORT=4173 [PRIOR_PORT=4174] node scripts/qa/clubManagerVillaRatings.mjs [--webkit]
// Two reconstructions. The report does not identify the manager or player.
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { join } from 'node:path';
import { modernOpening } from './clubManagerOpeningInjuries.mjs';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { playerCardOf } from './src/lib/clubManagerCards';
    export * as cm from './src/lib/clubManager';
    export { clubManagerSeasonReport } from './src/lib/clubManagerSeasonReport';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
    export { worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { cm } = game;
await game.ensureAllEraRosters();

function report(state) {
  return game.clubManagerSeasonReport({ phase: 'hub', career: state, slots: [], saveFailed: false, saveMoved: false });
}

function advance(s) {
  const squad = cm.withUpcomingMatchAvailability(s).squad;
  const xiIds = cm.autoPickXI(squad, cm.FORMATIONS[s.formationIndex], true);
  const result = cm.playNextEntry({ ...s, xiIds }, { skipHalftime: true });
  assert.ok(!result.blocked, result.blocked);
  assert.notEqual(result.kind, 'seasonOver');
  return result;
}


const random = Math.random;
const clock = Date.now;
function play(club, seed) {
  let now = Date.UTC(2026, 7, 1);
  Date.now = () => now++;
  Math.random = game.keyedRng('villa-ratings|0');
  const start = modernOpening(game, club);
  now = Date.UTC(2026, 7, 2);
  Math.random = game.keyedRng('villa-week2|' + seed);
  const { state, report: result } = advance(start);
  const { startYear, promotion, ...fields } = report(state);
  assert.deepEqual(fields, {
    phase: 'hub', save: { writeWarning: false, moved: false, restoredCheckpoint: false, slot: 'available' },
    competition: 'Premier League', season: 1, week: 2, leagueMatchesPlayed: 1, leagueMatchesRemaining: 37,
    rank: 1, points: 3, goalDifference: 5, automaticDropBoundary: { lastOutsideDropRank: 17, pointsGap: 3 },
    review: null,
  });
  const mine = club === 'Aston Villa';
  assert.equal(state.resultLog[0].opp, mine ? 'Brighton' : 'Aston Villa');
  assert.equal(state.resultLog[0].score, mine ? '5-0' : '6-1');
  const { myRatings, oppRatings } = result.detail;
  const saved = JSON.stringify(cm.trimCareer(state));
  const reloaded = cm.loadCareer(saved);
  for (const line of myRatings) {
    const p = reloaded.squad.find(x => x.name === line.name);
    const card = game.playerCardOf(reloaded, { k: 'mine', id: p.id });
    assert.equal(p.apps, 1);
    assert.equal(p.ratingSum, line.rating);
    assert.equal(card.now.average, line.rating);
    assert.equal(card.league.average, line.rating);
    assert.equal(card.rating, p.rating);
    assert.equal(cm.matchOvr(p), p.rating);
  }
  const grades = (mine ? myRatings : oppRatings).map(p => p.rating);
  assert.ok(grades.length >= 11 && grades.every(g => g >= 4.5 && g <= 10));
  console.log(club, state.resultLog[0].score, 'Villa grades', grades.length, Math.min(...grades), Math.max(...grades));
  return { state, saved, top: myRatings[0] };
}
const first = play('Aston Villa', 61);
play('Brighton', 47);
assert.equal(first.top.name, 'Nicolas Jackson');
assert.equal(first.top.rating, 9.5);
let later = first.state;
let form;
for (let i = 0; i < 10 && !form; i++) {
  later = advance(later).state;
  form = later.squad.find(p => cm.matchOvr(p) !== p.rating && p.recentGrades?.length >= 3);
}
assert.ok(form);
Math.random = random;
Date.now = clock;

const key = cm.SAVE_KEY;
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
  ? { executablePath: process.env.WEBKIT_PATH } : {});
async function check(width, height, changed = false, prior = false) {
  const touch = width <= 1080;
  const origin = 'http://127.0.0.1:' + Number(prior ? process.env.PRIOR_PORT : process.env.PORT || 4173);
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block',
    hasTouch: touch, isMobile: touch, deviceScaleFactor: width === 1080 ? 2 : 1, reducedMotion: 'reduce' });
  const errors = [];
  const page = await context.newPage();
  const target = changed ? form : first.state.squad.find(p => p.name === first.top.name);
  const save = changed ? JSON.stringify(cm.trimCareer(later)) : first.saved;
  const ovr = cm.matchOvr(target);
  const recent = target.recentGrades;
  const rating = (recent.at(-1) / 10).toFixed(1);
  try {
    await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    await context.addInitScript(({ origin, key, save }) => {
      if (window !== window.top || location.origin !== origin || sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', 'yes');
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem(key, save);
    }, { origin, key, save });
    page.setDefaultTimeout(30000);
    page.on('pageerror', err => errors.push(String(err)));
    const press = el => touch ? el.tap() : el.press('Enter');
    const saved = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const shot = async (el, name) => {
      await el.evaluate(n => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      if (process.env.SHOTS) await page.screenshot({
        path: join(process.env.SHOTS, 'villa-' + name + '-' + engine.name() + '-' + width + '.png'),
      });
    };
    const resume = async () => {
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.getByTestId('cm-show-slots').waitFor();
    };
    await page.goto(origin + '/club-manager');
    await resume();
    await press(page.getByRole('tab', { name: 'Squad', exact: true }));
    const row = page.locator('[data-cm-squad-row="' + target.id + '"]');
    await row.waitFor();
    assert.equal(await row.getAttribute('data-cm-rating'), String(ovr));
    const before = await saved();
    await press(row.locator('button[aria-expanded]').first());
    const details = row.locator('[data-cm-squad-detail]');
    await details.getByText('Match OVR ' + ovr + ' · Base ' + target.rating, { exact: true }).waitFor();
    await press(details.locator('[data-cm-card-link]'));
    const card = page.locator('[data-cm-card="mine"]');
    await card.waitFor();
    const body = await card.innerText();
    if (prior) {
      assert.ok(body.includes('Rated ' + target.rating) && !body.includes('Match OVR ' + ovr));
    } else {
      assert.ok(body.includes('Base OVR ' + target.rating + ' · Match OVR ' + ovr));
      assert.ok(body.includes('Latest game rating ' + rating + '/10'));
      if (!changed) for (const label of ['This season', 'League']) {
        const line = card.locator('[data-cm-card-line="' + label + '"]');
        assert.ok((await line.innerText()).includes('Averaging 9.5/10'));
      }
      await shot(card.locator('[data-cm-card-form]'), changed ? 'form' : 'opener');
    }
    assert.deepEqual((await saved()).squad, before.squad);
    console.log(engine.name(), width, prior ? 'prior' : 'current', target.name, 'base', target.rating, 'match', ovr, 'grade', rating);
    if (!prior && !changed) {
      await page.reload();
      await resume();
      const restored = await saved();
      assert.deepEqual(restored.squad, before.squad);
      await press(page.locator('[data-cm-way="quick"]'));
      await press(page.getByRole('button', { name: 'All player ratings', exact: true }));
      await page.getByText(/Match ratings are out of 10/).waitFor();
      for (const side of ['mine', 'opponent']) {
        const lines = page.locator('[data-cm-match-grade="' + side + '"]');
        const grades = await lines.allTextContents();
        assert.ok(grades.length >= 11 && grades.every(t => /[0-9]+\.[0-9] out of 10$/.test(t)));
        console.log(engine.name(), width, 'next report', side, grades.length);
        if (side === 'mine') await shot(lines.first(), 'report');
      }
    }
    assert.deepEqual(errors, []);
  } catch (err) {
    console.error('Page errors', errors.slice(0, 2), (await page.locator('body').innerText()).slice(0, 320));
    throw err;
  } finally { await context.close(); }
}
try {
  if (process.env.PRIOR_PORT) await check(1080, 758, true, true);
  await check(1080, 758);
  await check(320, 568);
  await check(320, 568, true);
} finally { await browser.close(); }
