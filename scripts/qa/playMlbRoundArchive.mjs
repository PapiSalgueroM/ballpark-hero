// Run against a built loopback site. Use --fixture-only to verify the saved input without Chromium.
import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4271');
assert(base.protocol === 'http:' && base.hostname === '127.0.0.1');
const key = 'mlb-front-office-save-v1';
const source = buildSync({
  stdin: { resolveDir: process.cwd(), contents: `
    import { initMlbLeague, mlbBookSeason, mlbAiMoves, simMlbRound, runMlbPlayoffs, MLB_ROUNDS } from './src/lib/mlbFrontOffice';
    import { appendFoRoundHistory, foRatingChanges, readFoRoundHistory } from './src/lib/foRoundHistory';
    import { isSavedFrontOfficePostseason } from './src/lib/frontOfficeSave';
    import { keyedRng } from './src/lib/keyedRng';
    const myTeam = 'BOS';
    const league = initMlbLeague(keyedRng('MLB accepted outcome roster'));
    league.inSeasonRatings = true;
    league.schedule = mlbBookSeason(league, keyedRng('MLB accepted outcome schedule'));
    const rng = keyedRng('MLB outcome receipt 5');
    let lastRound = null, history = null;
    for (let round = 1; round <= MLB_ROUNDS; round++) {
      league.round = round;
      const opening = new Map(league.teams[myTeam].players.map(player => [player.id, player.ovr]));
      const report = simMlbRound(league, myTeam, rng, { recordGameOutcomes: true });
      const changes = foRatingChanges(league.teams[myTeam].players, opening);
      mlbAiMoves(league, myTeam, rng);
      const result = { team: myTeam, season: league.season, round, wins: report.myWins, losses: report.myLosses,
        notes: report.notes.slice(0, 4), gameOutcomes: report.gameOutcomes };
      history = appendFoRoundHistory(history, lastRound, result, changes);
      lastRound = result;
    }
    const postseason = { ...runMlbPlayoffs(league, rng, undefined, myTeam), gradeLine: 'Saved season verdict' };
    league.champions.push({ season: league.season, team: postseason.champion });
    const roundHistory = readFoRoundHistory(history, league, myTeam, MLB_ROUNDS, 'winner-only');
    export const fixture = { league, myTeam, phase: 'recap', postseason, roundHistory, lastRound,
      seasonsPlayed: 1, titles: Number(postseason.champion === myTeam), draftClass: null, picksLeft: 0, trust: 100 };
    export const validPostseason = isSavedFrontOfficePostseason(postseason, league, 'MLB');
  `, loader: 'ts' },
  bundle: true, platform: 'node', format: 'esm', write: false, tsconfig: 'tsconfig.app.json',
});
const { fixture, validPostseason } = await import('data:text/javascript;base64,' + Buffer.from(source.outputFiles[0].contents).toString('base64'));
const { season } = fixture.league;
const input = JSON.stringify(fixture);
const rounds = fixture.roundHistory.rounds.map(row => ({
  round: row.round, wins: row.wins, losses: row.losses,
  booked: row.gameOutcomes.map(game => [game.fixtureIndex, game.home, game.away]),
  winners: row.gameOutcomes.map(game => game.winner),
}));
assert(validPostseason && rounds.length === 27 && rounds.flatMap(row => row.winners).length === 162);
assert.deepEqual(rounds[0].winners, ['BOS', 'ATL', 'MIA', 'MIL', 'BOS', 'LAD']);
console.log(`MLB ${season}: 162 accepted Boston winners and the genuine postseason fixture`);
if (process.argv.includes('--fixture-only')) process.exit(0);

const { chromium } = await import('../lib/playwrightLoader.mjs');
const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: base.origin, localStorage: [{ name: key, value: input }, { name: 'cookie-consent', value: 'essential' }] }] } });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.addInitScript(({ key, nextSeason }) => {
        const write = Storage.prototype.setItem;
        window.archiveProbe = { hold: true, refused: [], accepted: [] };
        Storage.prototype.setItem = function(storageKey, value) {
          if (this !== localStorage || storageKey !== key || JSON.parse(value).league.season !== nextSeason) {
            return write.call(this, storageKey, value);
          }
          if (window.archiveProbe.hold) {
            window.archiveProbe.refused.push(value);
            throw new DOMException('archive rollover control', 'QuotaExceededError');
          }
          write.call(this, storageKey, value);
          window.archiveProbe.accepted.push(value);
        };
      }, { key, nextSeason: season + 1 });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const savedString = () => page.evaluate(key => localStorage.getItem(key), key);
      const open = () => page.getByText('Play', { exact: true }).click();
      const view = page.getByRole('region', { name: 'Round results' });
      const readFirst = async () => {
        await view.getByRole('combobox', { name: 'Played round' }).selectOption('1');
        await view.getByText('Won 2 · Lost 4', { exact: true }).waitFor();
      };
      await page.goto(new URL('/mlb-front-office', base).href);
      await page.getByRole('button', { name: 'Go to the draft', exact: true }).waitFor();
      assert.equal(await savedString(), input);
      await page.getByRole('button', { name: 'Go to the draft', exact: true }).click();
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.phase === 'draft', key);
      const draft = JSON.parse(await savedString());
      assert.deepEqual(draft.postseason, fixture.postseason);
      assert.deepEqual(draft.roundHistory, fixture.roundHistory);
      let before;
      for (let i = 0; i < 12; i++) {
        before = await savedString();
        await page.getByRole('button', { name: /· age \d+/ }).first().click();
        await page.waitForFunction(({ key, before }) => localStorage.getItem(key) !== before || window.archiveProbe.refused.length, { key, before });
        if (await page.evaluate(() => window.archiveProbe.refused.length)) break;
      }
      const refused = await page.evaluate(() => window.archiveProbe.refused);
      assert.equal(refused.length, 1);
      assert.equal(await savedString(), before);
      assert.deepEqual(JSON.parse(refused[0]).league.roundArchive, [{ v: 1, season, team: 'BOS', rounds }],
        'The retry payload must preserve all 162 recorded club outcomes.');
      await page.evaluate(() => { window.archiveProbe.hold = false; });
      await page.getByRole('button', { name: 'Retry save', exact: true }).click();
      await page.waitForFunction(({ key, value }) => localStorage.getItem(key) === value, { key, value: refused[0] });
      assert.deepEqual(await page.evaluate(() => window.archiveProbe.accepted), refused);
      const rolled = await savedString();
      const next = JSON.parse(rolled);
      assert(next.phase === 'hub' && next.league.season === season + 1 && next.league.round === 1);
      assert.deepEqual(next.league.roundArchive, [{ v: 1, season, team: 'BOS', rounds }]);
      await page.reload();
      await open();
      await readFirst();
      const matches = view.getByRole('list', { name: 'Game outcomes' }).getByRole('listitem');
      assert.match(await matches.filter({ hasText: 'Atlanta Braves' }).innerText(), /Loss/);
      assert.match(await matches.filter({ hasText: 'Los Angeles Angels' }).innerText(), /Win/);
      assert.equal(await savedString(), rolled);
      next.league.roundArchive[0].rounds[0].winners[0] = 'ATL';
      const altered = JSON.stringify(next);
      assert.notEqual(altered, rolled);
      await page.evaluate(({ key, altered }) => {
        window.archiveProbe.hold = false;
        localStorage.setItem(key, altered);
      }, { key, altered });
      await page.reload();
      await open();
      await readFirst();
      assert.equal(await view.getByRole('list', { name: 'Game outcomes' }).count(), 0);
      assert.equal(await savedString(), altered);
      console.log(`${width}px MLB winter retained all 162 winners through exact refusal and retry, reopened Boston’s original results and isolated the changed winner`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
