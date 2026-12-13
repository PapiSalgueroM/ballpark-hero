// Run against a built loopback site. FO_ROUND_OUTCOME_SPORT=mlb selects the baseball board.
// Set NHL_ROUND_OUTCOME_CONTROL or MLB_ROUND_OUTCOME_CONTROL to wrong-winner for the selected sport.
import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4271');
assert.equal(base.protocol, 'http:');
assert.equal(base.hostname, '127.0.0.1');
const sport = process.env.FO_ROUND_OUTCOME_SPORT ?? 'nhl';
assert(['nhl', 'mlb'].includes(sport), 'Unknown Front Office sport');
const nhl = sport === 'nhl';
const control = (nhl ? process.env.NHL_ROUND_OUTCOME_CONTROL : process.env.MLB_ROUND_OUTCOME_CONTROL) ?? '';
assert(['', 'wrong-winner'].includes(control), 'Unknown round outcome control');
const key = `${sport}-front-office-save-v1`;
const team = 'BOS';
const engine = nhl ? 'nhlFrontOffice' : 'mlbFrontOffice';
const seed = nhl ? 'NHL outcome receipt 4' : 'MLB outcome receipt 5';
const invalidWinner = nhl ? 'NYR' : 'ATL';
const tally = nhl ? 'Won 2 · Lost 1 · OT losses 1' : 'Won 2 · Lost 4';
const source = buildSync({
  stdin: { resolveDir: process.cwd(), contents: `
    export { ${nhl ? 'initNhlLeague' : 'initMlbLeague'} as initLeague, ${nhl ? 'nhlBookSeason' : 'mlbBookSeason'} as bookSeason } from './src/lib/${engine}';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  bundle: true, format: 'esm', platform: 'node', write: false, tsconfig: 'tsconfig.app.json',
});
const { initLeague, bookSeason, keyedRng } = await import(`data:text/javascript;base64,${Buffer.from(source.outputFiles[0].text).toString('base64')}`);
const league = initLeague(keyedRng(nhl ? 'NHL accepted outcome team' : 'MLB accepted outcome roster'));
league.inSeasonRatings = true;
league.schedule = bookSeason(league, keyedRng(nhl ? 'NHL accepted outcome fixtures' : 'MLB accepted outcome schedule'));
const initial = JSON.stringify({ league, myTeam: team, phase: 'hub', titles: 0, seasonsPlayed: 0, draftClass: null, picksLeft: 0 });
const outcomes = nhl ? [
  { fixtureIndex: 11, home: 'BOS', away: 'DAL', winner: 'BOS', overtime: false },
  { fixtureIndex: 30, home: 'NYR', away: 'BOS', winner: 'NYR', overtime: true },
  { fixtureIndex: 38, home: 'VGK', away: 'BOS', winner: 'VGK', overtime: false },
  { fixtureIndex: 50, home: 'BOS', away: 'NSH', winner: 'BOS', overtime: false },
] : [
  { fixtureIndex: 3, home: 'COL', away: 'BOS', winner: 'BOS' },
  { fixtureIndex: 22, home: 'BOS', away: 'ATL', winner: 'ATL' },
  { fixtureIndex: 44, home: 'BOS', away: 'MIA', winner: 'MIA' },
  { fixtureIndex: 55, home: 'MIL', away: 'BOS', winner: 'MIL' },
  { fixtureIndex: 73, home: 'LAA', away: 'BOS', winner: 'BOS' },
  { fixtureIndex: 75, home: 'BOS', away: 'LAD', winner: 'LAD' },
];
assert.deepEqual(outcomes.map(game => league.schedule[0][game.fixtureIndex]), outcomes.map(game => `${game.home}-${game.away}`));
const rng = keyedRng(seed);
const draws = Array.from({ length: 2048 }, rng);
const labels = nhl ? [
  ['Home vs Dallas Stars', 'Win'], ['Away at New York Rangers', 'OT loss'],
  ['Away at Vegas Golden Knights', 'Loss'], ['Home vs Nashville Predators', 'Win'],
] : [
  ['Away at Colorado Rockies', 'Win'], ['Home vs Atlanta Braves', 'Loss'], ['Home vs Miami Marlins', 'Loss'],
  ['Away at Milwaukee Brewers', 'Loss'], ['Away at Los Angeles Angels', 'Win'], ['Home vs Los Angeles Dodgers', 'Loss'],
];

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    try {
      await context.addInitScript(({ key, initial }) => {
        if (sessionStorage.getItem('front-office-outcome-proof')) return;
        sessionStorage.setItem('front-office-outcome-proof', '1');
        localStorage.setItem(key, initial);
        localStorage.setItem('cookie-consent', 'essential');
        localStorage.setItem('cookie-consent-v2', JSON.stringify({ version: 2, advertising: false, analytics: false, updatedAt: Date.now() }));
      }, { key, initial });
      await context.routeWebSocket('**/*', ws => ws.close());
      await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const raw = () => page.evaluate(key => localStorage.getItem(key), key);
      const open = () => page.getByText('Play', { exact: true }).click();
      const round = page.getByRole('region', { name: 'Round results' });
      const lines = round.getByRole('list', { name: 'Game outcomes' });
      const displayed = () => lines.getByRole('listitem').evaluateAll(items =>
        items.map(item => Array.from(item.children, node => node.textContent.trim())));
      const waitForSavedRound = number => page.waitForFunction(({ key, number }) =>
        JSON.parse(localStorage.getItem(key))?.lastRound?.round === number, { key, number });

      await page.goto(`${base.origin}/${sport}-front-office`);
      await open();
      assert.equal(await raw(), initial);
      await page.evaluate(sequence => {
        const random = Math.random;
        let next = 0;
        Math.random = () => next < sequence.length ? sequence[next++] : random();
      }, draws);
      await page.getByRole('button', { name: /^Play Round 1\b/ }).click();
      await waitForSavedRound(1);
      assert.deepEqual(JSON.parse(await raw()).roundHistory.rounds[0].gameOutcomes, outcomes);
      assert.deepEqual(await displayed(), labels);
      await page.getByRole('button', { name: /^Play Round 2\b/ }).click();
      await waitForSavedRound(2);
      let accepted = await raw();
      if (control) {
        const broken = JSON.parse(accepted);
        assert(broken.roundHistory.rounds[0].gameOutcomes[0].winner === team);
        broken.roundHistory.rounds[0].gameOutcomes[0].winner = invalidWinner;
        const changed = JSON.stringify(broken);
        assert.notEqual(changed, accepted);
        accepted = changed;
        await page.evaluate(({ key, changed }) => localStorage.setItem(key, changed), { key, changed });
      }
      await page.reload();
      await open();
      await round.getByRole('combobox', { name: 'Played round' }).selectOption('1');
      await round.getByText(tally).waitFor();
      if (control) assert.equal(await lines.count(), 0, 'Invalid winner leaves only the older aggregate view');
      else assert.deepEqual(await displayed(), labels);
      assert.equal(await raw(), accepted);
      assert.deepEqual(errors, []);
      console.log(`${width}px ${control || 'positive'} ${sport.toUpperCase()} outcome receipts passed`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
