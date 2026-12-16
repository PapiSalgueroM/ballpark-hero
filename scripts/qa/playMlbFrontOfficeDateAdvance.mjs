import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildSync } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4271');
assert(base.protocol === 'http:' && base.hostname === '127.0.0.1');
const bundle = process.env.MLB_DATE_ADVANCE_BUNDLE;
assert(/^index-[\w-]+\.js$/.test(bundle), 'Pin the exact built asset.');
const predecessor = process.argv.includes('--predecessor');
const key = 'mlb-front-office-save-v1';
const read = page => page.evaluate(key => localStorage.getItem(key), key);
const digest = raw => createHash('sha256').update(raw).digest('hex');
const play = page => page.getByText('Play', { exact: true }).click();
const picker = page => page.getByRole('combobox', { name: 'Advance through date' });
const selectDate = (page, round) => picker(page).selectOption(String(round));
const dateButton = page => page.getByRole('button', { name: 'Play through date', exact: true });

const harness = buildSync({ stdin: { resolveDir: process.cwd(), contents: `
  import { mlbAiMoves, simMlbRound } from './src/lib/mlbFrontOffice';
  import { keyedRng } from './src/lib/keyedRng';
  import { foRegularRoundWindow } from './src/lib/foRegularCalendar';
  import { shortDate } from './src/lib/calDate';
  export { MLB_ROUNDS } from './src/lib/mlbFrontOffice';
  export { mlbTradeWindow, openMlbDesk } from './src/lib/mlbGmDesk';
  export const labelFor = (calendar, round) => shortDate(foRegularRoundWindow(calendar, round).end) + ' · Round ' + round;
  export function tapeFor(league, team, pattern) {
    for (let trial = 0; trial < 48; trial++) {
      const snapshot = structuredClone(league), tape = [], next = keyedRng('MLB native date rolls ' + trial);
      const rng = () => { const draw = next(); tape.push(draw); return draw; };
      if (pattern.every(injury => {
        const result = simMlbRound(snapshot, team, rng, { recordGameOutcomes: true, recordInjuries: true });
        mlbAiMoves(snapshot, team, rng);
        snapshot.round += 1;
        return Boolean(result.injuryReport) === injury;
      })) return tape;
    }
    throw new Error('Could not find a deterministic injury witness.');
  }
`, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', write: false, tsconfig: 'tsconfig.app.json' });
const { labelFor, tapeFor, mlbTradeWindow, openMlbDesk, MLB_ROUNDS } = await import(
  'data:text/javascript;base64,' + Buffer.from(harness.outputFiles[0].contents).toString('base64'));

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
async function visit(width, exercise, raw) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: base.origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' }, { name: 'dukb-guest-handle', value: 'StatsScout-42' },
      ...(raw ? [{ name: key, value: raw }] : []),
    ] }] } });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.addInitScript(key => {
      const set = Storage.prototype.setItem;
      window.dateAdvanceProbe = { hold: false, writes: [], draws: 0 };
      Storage.prototype.setItem = function (name, value) {
        if (this === localStorage && name === key) {
          window.dateAdvanceProbe.writes.push(value);
          if (window.dateAdvanceProbe.hold) return;
        }
        return set.call(this, name, value);
      };
    }, key);
    const page = await context.newPage();
    await page.goto(new URL('/mlb-front-office', base).href);
    assert.equal(await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src'), '/assets/' + bundle);
    return await exercise(page);
  } finally {
    await context.close();
  }
}

const setTape = (page, tape) => page.evaluate(tape => {
  window.dateAdvanceProbe.draws = 0;
  const ambient = Math.random;
  Math.random = () => {
    const caller = new Error().stack?.split('\n')[2] ?? '';
    // Supabase's lazy client names a browser storage probe with two ambient draws.
    if (/\/assets\/client-[\w-]+\.js/.test(caller)) return ambient();
    return tape[window.dateAdvanceProbe.draws++] ?? .73;
  };
}, tape);
const waitRound = (page, round) => page.waitForFunction(({ key, round }) => JSON.parse(localStorage.getItem(key))?.league.round === round, { key, round });

try {
  for (const width of [390, 1280]) {
    const opening = await visit(width, async page => {
      await page.getByRole('button', { name: /Boston Red Sox/ }).click();
      await waitRound(page, 1);
      await play(page);
      await page.getByRole('combobox', { name: 'Pitching plan for Round 1' }).selectOption('protect');
      await page.waitForFunction(key => !!JSON.parse(localStorage.getItem(key))?.league.rotationPlan, key);
      return read(page);
    });
    const start = JSON.parse(opening);
    const tape = tapeFor(start.league, start.myTeam, [false, false, false]);
    const ordinary = await visit(width, async page => {
      await play(page);
      await setTape(page, tape);
      for (const round of predecessor ? [1] : [1, 2, 3]) {
        await page.getByRole('button', { name: `Play Round ${round}`, exact: true }).click();
        await waitRound(page, round + 1);
      }
      if (!predecessor) assert.equal(await page.evaluate(() => window.dateAdvanceProbe.draws), tape.length);
      return read(page);
    }, opening);
    assert.equal(JSON.parse(ordinary).league.roundRuns.rounds.flatMap(row => row.games).length, predecessor ? 6 : 18);

    await visit(width, async page => {
      await play(page);
      await page.getByRole('button', { name: 'Play Round 1', exact: true }).waitFor();
      assert.equal(await picker(page).count(), 1, 'MLB_DATE_ADVANCE_REQUIRED on a franchise with a saved calendar.');
      assert.equal(await picker(page).getByRole('option', { name: labelFor(start.league.regularCalendar, 3) }).count(), 1);
      await selectDate(page, 3);
      await setTape(page, tape);
      await page.evaluate(() => { window.dateAdvanceProbe.hold = true; window.dateAdvanceProbe.writes = []; });
      await dateButton(page).click();
      await page.getByRole('alert').getByText(/Franchise progress is not saved/).waitFor();
      assert.equal(await read(page), opening);
      assert.deepEqual((await page.evaluate(() => window.dateAdvanceProbe.writes)).map(digest), [digest(ordinary)]);
      assert.equal(await page.evaluate(() => window.dateAdvanceProbe.draws), tape.length);
      await page.evaluate(() => { window.dateAdvanceProbe.hold = false; });
      await page.getByRole('button', { name: 'Retry save', exact: true }).click();
      await waitRound(page, 4);
      assert.equal(digest(await read(page)), digest(ordinary));
      assert.deepEqual((await page.evaluate(() => window.dateAdvanceProbe.writes)).map(digest), [digest(ordinary), digest(ordinary)]);
      assert.equal(await page.evaluate(() => window.dateAdvanceProbe.draws), tape.length);
      await page.reload();
      await play(page);
      await page.getByRole('button', { name: 'Play Round 4', exact: true }).waitFor();
      assert.equal(digest(await read(page)), digest(ordinary));
    }, opening);

    await visit(width, async page => {
      await play(page);
      await selectDate(page, 4);
      await setTape(page, tapeFor(start.league, start.myTeam, [false, true]));
      await dateButton(page).click();
      await waitRound(page, 3);
      await page.getByText('Stopped after Round 2 for an injury.', { exact: true }).waitFor();
      assert(JSON.parse(await read(page)).lastRound.injuryReport.entries.length > 0);
    }, opening);

    const deadline = mlbTradeWindow(start.league).deadlineAfter;
    const closing = { ...start, league: { ...start.league, round: deadline - 1 } };
    closing.gm = openMlbDesk(closing.league, closing.myTeam);
    await visit(width, async page => {
      await play(page);
      assert.deepEqual(await picker(page).getByRole('option').evaluateAll(items => items.map(option => option.value)), ['', String(deadline)]);
    }, JSON.stringify(closing));
    await visit(width, async page => {
      await play(page);
      await page.getByRole('button', { name: 'Final stretch + October', exact: true }).waitFor();
      assert.equal(await picker(page).count(), 0);
    }, JSON.stringify({ ...start, league: { ...start.league, round: MLB_ROUNDS } }));
    delete start.league.regularCalendar;
    await visit(width, async page => {
      await play(page);
      const firstRound = page.getByRole('button', { name: 'Play Round 1', exact: true });
      await firstRound.waitFor();
      assert.equal(await picker(page).count(), 0);
      await firstRound.click();
      await waitRound(page, 2);
      assert.equal(JSON.parse(await read(page)).league.regularCalendar, undefined);
    }, JSON.stringify(start));
    console.log(`${width}px: 18 regular scores, ${tape.length} identical draws, exact date retry and injury, deadline, October and legacy boundaries ${digest(ordinary)}.`);
  }
} finally {
  await browser.close();
}
