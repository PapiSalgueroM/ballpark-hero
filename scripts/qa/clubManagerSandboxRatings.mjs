// TZ=UTC PORT=4173 [PRIOR_PORT=4174] node scripts/qa/clubManagerSandboxRatings.mjs [--webkit]
// December 22. Simulate the reported week, then edit through Options.
// The report didn't identify a club in charge or a specific Villa player.
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { join } from 'node:path';
import { modernOpening } from './clubManagerOpeningInjuries.mjs';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { editSandbox, sandboxRoster } from './src/lib/clubManagerSandbox';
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
  return result.state;
}

const random = Math.random;
const clock = Date.now;
let now = Date.UTC(2026, 7, 1);
Date.now = () => now++;
Math.random = game.keyedRng('villa-ratings|1');
const start = modernOpening(game, 'Brighton');
now = Date.UTC(2026, 7, 2);
Math.random = game.keyedRng('villa-week2|61');
const state = advance(start);
const { startYear, promotion, ...table } = report(state);
assert.deepEqual(table, {
  phase: 'hub', save: { writeWarning: false, moved: false, restoredCheckpoint: false, slot: 'available' },
  competition: 'Premier League', season: 1, week: 2, leagueMatchesPlayed: 1, leagueMatchesRemaining: 37,
  rank: 1, points: 3, goalDifference: 5, automaticDropBoundary: { lastOutsideDropRank: 17, pointsGap: 3 },
  review: null,
});
const club = 'Aston Villa';
const name = 'Ian Maatsen';
const { id, player } = game.sandboxRoster(state, club).find(p => p.player.name === name);
const key = cm.SAVE_KEY;
const save = JSON.stringify(cm.trimCareer(state));
Math.random = random;
Date.now = clock;

// Run with --matrix for the whole club, including a controlled negative
// case. Keep the refusal for a rival missing from the eligible market.
function matrix() {
  for (const [manager, seed] of [['Aston Villa', 61], ['Brighton', 47]]) {
    let time = Date.UTC(2026, 7, 1);
    Date.now = () => time++;
    Math.random = game.keyedRng('villa-ratings|0');
    const opening = modernOpening(game, manager);
    time = Date.UTC(2026, 7, 2);
    Math.random = game.keyedRng('villa-week2|' + seed);
    const after = advance(opening);
    const second = advance(after);
    for (const world of [opening, after, second, advance(second)]) {
      const active = game.editSandbox(world, { kind: 'enable' });
      const mine = manager === club;
      const blocked = [];
      let changed = 0;
      const before = JSON.stringify(active);
      for (const { id, player: p } of game.sandboxRoster(active, club)) {
        const updated = game.editSandbox(active, { kind: 'rate', club, id, overall: 1 });
        if (!updated) {
          assert.ok(p.onLoan || !cm.buildMarket(active).some(row => row.club === club && row.name === p.name && row.age === p.age));
          blocked.push(p.name);
          continue;
        }
        for (const s of [updated, cm.loadCareer(JSON.stringify(cm.trimCareer(updated)))]) {
          assert.ok(s);
          const edited = game.sandboxRoster(s, club).find(x => x.id === id).player;
          const ref = mine ? { k: 'mine', id } : { k: 'man', name: p.name, club, pos: p.position };
          assert.equal(edited.rating, 1);
          assert.equal(game.playerCardOf(s, ref).rating, 1);
          if (mine) {
            const impact = cm.playerFormImpact(edited);
            if (impact.grades.length < 3) assert.equal(impact.matchOvr, 1);
            assert.ok(impact.matchOvr >= 1 && impact.matchOvr <= 3);
          } else {
            const rows = cm.marketForScreen(s).filter(x => x.club === club && x.name === p.name);
            assert.equal(rows.length, 1);
            assert.equal(rows[0].rating, 1);
          }
        }
        changed++;
      }
      assert.deepEqual(blocked, mine ? [] : ['Kaishu Sano']);
      assert.equal(changed, 26);
      assert.equal(JSON.stringify(active), before);
      console.log(manager, 'league games', report(world).leagueMatchesPlayed, 'edits and reloads', changed);
    }
  }
}

if (process.argv.includes('--matrix')) {
  try { matrix(); } finally { Math.random = random; Date.now = clock; }
} else await inspect();

async function inspect() {
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
    ? { executablePath: process.env.WEBKIT_PATH } : {});

  async function check(width, height, prior = false) {
    const origin = 'http://127.0.0.1:' + Number(prior ? process.env.PRIOR_PORT : process.env.PORT || 4173);
    const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block',
      hasTouch: true, isMobile: true, deviceScaleFactor: width === 1080 ? 2 : 1, reducedMotion: 'reduce' });
    const errors = [];
    const page = await context.newPage();
    const expected = prior ? 3 : 1;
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
      const desk = page.locator('[data-cm-sandbox]');
      const choice = desk.getByRole('combobox', { name: 'Player', exact: true });
      const value = desk.locator('input[name="rating"]');
      const saved = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      async function select(first) {
        await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).tap();
        await page.getByTestId('cm-show-slots').waitFor();
        await page.locator('[data-cm-hub-tiles]').getByText('Options', { exact: true }).tap();
        await page.locator('[data-cm-sandbox-open]').tap();
        if (first) await desk.getByRole('button', { name: 'Enable sandbox for this career' }).tap();
        await desk.getByRole('combobox', { name: 'Club', exact: true }).selectOption(club);
        await choice.selectOption(id);
        await value.waitFor();
      }
      await page.goto(origin + '/club-manager');
      await select(true);
      assert.equal(await value.inputValue(), String(player.rating));
      const before = await saved();
      assert.equal(before.sandbox, true);
      await value.fill('1');
      await desk.getByRole('button', { name: 'Set overall', exact: true }).tap();
      await desk.getByText(name + ' now has 1 overall.', { exact: true }).waitFor();
      for (let run = 0; run < 2; run++) {
        if (run) {
          await page.reload();
          await select(false);
        }
        assert.equal(await value.inputValue(), String(expected));
        assert.ok((await choice.locator('option:checked').innerText()).endsWith(' · ' + expected));
        // The old build stores 1, then previews it as 3. Read both versions
        // through this checkout to test an upgrade without rewriting that save.
        const career = cm.loadCareer(JSON.stringify(await saved()));
        assert.equal(career.budget, before.budget);
        assert.deepEqual(career.table, before.table);
        assert.equal(career.sandbox, true);
        assert.equal(game.sandboxRoster(career, club).find(r => r.id === id).player.rating, 1);
        assert.equal(cm.marketForScreen(career).find(p => p.club === club && p.name === name).rating, 1);
        assert.equal(game.playerCardOf(career, { k: 'man', club, name, pos: player.position }).rating, 1);
        await value.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        if (!run && process.env.SHOTS) await page.screenshot({
          path: join(process.env.SHOTS, 'villa-edit-' + (prior ? 'before-' : 'after-') + engine.name() + '-' + width + '.png'),
        });
      }
      console.log(engine.name(), width, prior ? 'prior' : 'fixed', name, 'input 1, current card/market 1, displayed on reload', expected);
      assert.deepEqual(errors, []);
    } catch (err) {
      console.error('Page errors', errors.slice(0, 2), (await page.locator('body').innerText()).slice(0, 640));
      throw err;
    } finally { await context.close(); }
  }

  try {
    if (process.env.PRIOR_PORT) await check(1080, 758, true);
    await check(1080, 758);
    await check(320, 568);
  } finally { await browser.close(); }
}
