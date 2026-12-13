/** Prove that losing one saved award edition leaves the recap and the next draft playable. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const { outputFiles } = await build({
  stdin: { contents: `
    import { initNbaLeague, nbaOffseason, NBA_ROUNDS, runNbaPlayoffs, simRound } from './src/lib/nbaFrontOffice';
    import { nbaCloseSeasonStats } from './src/lib/nbaSeasonStats';
    import { keyedRng } from './src/lib/keyedRng';

    const rng = keyedRng('nba front office saved award editions');
    const league = initNbaLeague(rng);
    const myTeam = 'BOS';
    function close() {
      for (let round = 1; round <= NBA_ROUNDS; round++) {
        league.round = round;
        simRound(league, myTeam, rng);
      }
      const postseason = runNbaPlayoffs(league, rng);
      league.champions.push({ season: league.season, team: postseason.champion });
      nbaCloseSeasonStats(league);
      return postseason;
    }
    close();
    nbaOffseason(league, rng);
    const postseason = close();
    export const saved = { league, myTeam, postseason: { ...postseason, gradeLine: 'Season closed', tax: null },
      phase: 'recap', titles: league.champions.filter(row => row.team === myTeam).length,
      seasonsPlayed: 2, draftClass: null, picksLeft: 0 };
  `, loader: 'ts', resolveDir: process.cwd() },
  tsconfig: 'tsconfig.app.json', platform: 'node', bundle: true, write: false, format: 'esm',
});
const bundle = 'data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64');
const { saved } = await import(bundle).catch(error => { throw new Error(`NBA award fixture did not run: ${error.message}`); });
const [previous, current] = saved.league.awards;
const final = saved.postseason.series.find(series => series.name === 'NBA Finals');
assert.deepEqual(saved.league.awards.map(award => award.season), [2026, 2027]);
assert(saved.league.awards.every(award => award.allLeague.length === 5 && typeof award.mvp?.ppg === 'number'));
assert.equal(final?.winner, saved.postseason.champion);
assert(saved.league.teams[saved.myTeam].picks.length > 0, 'The featured club must hold real draft picks.');
if (process.argv.includes('--fixture-only')) {
  console.log(`Fixture ready: ${previous.season} and ${current.season} awards, ${final.winner} Finals winner, ${saved.league.teams[saved.myTeam].picks.length} draft rights.`);
  process.exit(0);
}

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.NBA_FO_AWARDS_PORT || 45327);
const origin = `http://127.0.0.1:${port}`;
const key = 'nba-front-office-save-v1';
const notice = 'Some saved award details could not be read.';
const entry = (await readFile('dist/index.html', 'utf8')).match(/assets\/index-[^"']+\.js/)?.[0];
assert(entry, 'The exact build entry must be present.');
const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {
  stdio: 'inherit', windowsHide: true,
});
const button = (page, name) => page.getByRole('button', { name, exact: true });
const quoteRegex = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const armInputs = [
  ['original', () => {}],
  ['pre-awards', state => { delete state.league.awards; }],
  ['null player', state => { state.league.awards[1].allLeague[0] = null; }],
  ['numeric string', state => { state.league.awards[1].mvp.ppg = '999'; }],
];

let browser;
let context;
try {
  for (let attempt = 0; !(await fetch(origin + '/robots.txt').then(response => response.ok, () => false)); attempt++) {
    if (attempt >= 49) throw new Error('Loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.addInitScript(({ origin, key }) => {
    if (location.origin !== origin) return;
    localStorage.setItem('cookie-consent', 'essential');
    window.awardHistoryWrites = [];
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (address, value) {
      if (this === localStorage && address === key) window.awardHistoryWrites.push(JSON.parse(value).phase);
      return set.call(this, address, value);
    };
  }, { origin, key });

  const page = await context.newPage();
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const load = () => page.evaluate(key => localStorage.getItem(key), key);
  console.log(`NBA Front Office award history ${entry}, viewport ${width}px.`);
  let originalRecap;
  for (const [label, edit] of armInputs) {
    const state = structuredClone(saved);
    edit(state);
    const raw = JSON.stringify(state);
    if (label !== 'original') assert.notEqual(raw, JSON.stringify(saved), `${label} must change the original fixture.`);
    await page.goto(origin + '/robots.txt');
    await page.evaluate(([key, raw]) => localStorage.setItem(key, raw), [key, raw]);
    await page.goto(origin + '/nba-front-office');
    const recap = await page.getByText(/^Finals: /).innerText();
    if (label === 'original') {
      originalRecap = recap;
      await page.getByText('All-League First Team', { exact: true }).waitFor();
    }
    assert.equal(recap, originalRecap);
    if (label === 'pre-awards') await page.getByText('No awards this season.', { exact: true }).waitFor();
    const damaged = label === 'null player' || label === 'numeric string';
    if (damaged) {
      await page.getByText(notice, { exact: true }).waitFor();
      assert.equal(await page.getByText(/999 pts,/).count(), 0);
      assert.equal(await page.getByText('All-League First Team', { exact: true }).count(), 0);
    }
    assert.equal(await load(), raw);
    assert.deepEqual(await page.evaluate(() => window.awardHistoryWrites), []);
    if (!damaged) continue;

    await button(page, 'Go to the draft').click();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) ?? '{}').phase === 'draft', key);
    let pending = await load();
    let draft = JSON.parse(pending);
    assert.deepEqual(draft.league.awards, [previous]);
    assert.deepEqual(draft.league.champions, saved.league.champions);
    assert.deepEqual(draft.postseason, saved.postseason);
    const rights = draft.picksLeft;
    assert(rights > 0);
    for (let selection = 0; selection < rights; selection++) {
      const names = draft.draftClass.map(prospect => quoteRegex(prospect.name)).join('|');
      await page.getByRole('button', { name: new RegExp(`^(?:${names})(?:\\s|$)`) }).first().click();
      await page.waitForFunction(([key, prior]) => localStorage.getItem(key) !== prior, [key, pending]);
      pending = await load();
      draft = JSON.parse(pending);
    }
    assert.equal(draft.phase, 'hub');
    assert.equal(draft.league.season, current.season + 1);
    assert.deepEqual(draft.league.awards, [previous]);
    assert.deepEqual(draft.league.champions, saved.league.champions);
    await button(page, 'Continue to the hub').click();
    console.log(`${label}: held exact bytes on read, preserved ${previous.season} awards and the scored Finals, completed ${rights} draft picks.`);
  }
  assert.deepEqual(errors, []);
  console.log(`PASS ${width}px, two real award editions, both damaged cases and native draft completion.`);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await context?.close();
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const ended = once(server, 'exit');
    server.kill();
    await ended;
  }
}
