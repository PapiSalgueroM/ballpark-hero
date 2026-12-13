/* Open the simulated qualifying draw in both soccer games on a loopback build. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { decodeManager, managerRaw, MANAGER_SAVE_KEY as managerKey } from '../lib/clubManagerGoldenPath.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.CWC_DRAW_PORT || 4375);
const site = new URL(process.env.BASE || `http://127.0.0.1:${port}`);
assert(['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use a loopback build.');
const control = process.env.CWC_DRAW_CONTROL || '';
assert(['', 'legacy', 'conflicting'].includes(control), 'Unknown draw control.');
const legacy = control === 'legacy';
const conflicting = control === 'conflicting';
const playerKey = 'soccerCareerSave';
const bundle = await build({ stdin: { resolveDir: process.cwd(), loader: 'ts', contents: `
  import { finishSeason, loadCareer, startCareer, startNextSeason, trimCareer, type CareerState as ManagerCareer } from './src/lib/clubManager';
  import { ensureEraRosters } from './src/lib/clubManagerEras';
  import { advanceProSeason, FALLBACK_CLUBS, initCareer, repairCareer, type CareerState as PlayerCareer } from './src/lib/soccerCareerEngine';
  import { parseSoccerCareerSave, serializeSoccerCareerSave, SOCCER_CAREER_SAVE_VERSION } from './src/lib/soccerCareerSave';
  import { keyedRng } from './src/lib/keyedRng';

  export { parseSoccerCareerSave };
  export const encodeManager = (career: ManagerCareer) => JSON.stringify(trimCareer(career));
  export const encodePlayer = (career: PlayerCareer) => serializeSoccerCareerSave(career, SOCCER_CAREER_SAVE_VERSION);
  export const reopenManager = (raw: string) => encodeManager(loadCareer(raw)!);
  export const reopenPlayer = (raw: string) => encodePlayer(repairCareer(parseSoccerCareerSave(raw) as PlayerCareer));
  export async function fixture(conflicting: boolean) {
    const random = Math.random;
    const clock = Date.now;
    try {
      Date.now = () => 1793000000000;
      Math.random = keyedRng('cm-cwc-date-receipts');
      await ensureEraRosters('era2020');
      const base = startCareer('Chelsea', 'era2020');
      const closed = finishSeason({ ...base, season: 5, week: base.calendar.length, worldSeed: conflicting ? 261 : 213 }).state;
      const manager = loadCareer(JSON.stringify({ ...startNextSeason(closed), inSeasonRatings: true }));
      const club = FALLBACK_CLUBS.find(row => row.name === 'Chelsea')!;
      const attrs = { pace: 90, shooting: 90, passing: 90, dribbling: 90, defending: 90, physical: 90, reflexes: 90 };
      Math.random = keyedRng('verified club world cup fixture');
      const name = conflicting ? 'Chelsea Head-to-Head Fixture 269' : 'Chelsea Cutoff Fixture 60';
      const state = initCareer(name, 'England', 'ST', '2020-24', attrs, 90, 2020, FALLBACK_CLUBS);
      Object.assign(state, { phase: 'playing', age: 24, overall: 90, contractYearsLeft: 4,
        currentClub: club.name, currentClubCountry: club.country, currentClubTier: club.tier, currentClubColor: club.color, currentLeague: club.league });
      state.seasons.push({ ...state.seasons[0], year: 2023, age: 24, club: club.name, clubCountry: club.country, clubTier: club.tier,
        type: 'playing', apps: 40, leagueApps: 32, rating: 7.8, goals: 24 });
      const finished = advanceProSeason(state, FALLBACK_CLUBS, true);
      const player = repairCareer({ ...finished, phase: 'playing', pendingSummary: null });
      return { manager, player };
    } finally { Math.random = random; Date.now = clock; }
  }
` }, bundle: true, write: false, format: 'esm', platform: 'node', define: { 'import.meta.env': '{}' } });
const { fixture, parseSoccerCareerSave, encodeManager, encodePlayer, reopenManager, reopenPlayer } =
  await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const { manager, player } = await fixture(conflicting);
const season = player.seasons.find(row => row.year === 2024 && row.clubWorldCup);
const managerCup = manager.clubWorldCup2025;
const playerCup = season.clubWorldCup;
if (conflicting) {
  for (const [cup, loser, winnerGoals, loserGoals] of [[managerCup, 'Flamengo', 1, 0], [playerCup, 'LAFC', 3, 2]]) {
    assert.deepEqual(cup.table.slice(1, 3).map(row => row.club), ['Esperance', loser]);
    assert.equal(cup.qualificationDraw, undefined);
    const match = [...cup.matches, ...(cup.otherGroupMatches ?? [])].find(row =>
      (row.home === 'Esperance' && row.away === loser) || (row.away === 'Esperance' && row.home === loser));
    assert.ok(match, `The ${loser} control needs a recorded head-to-head result.`);
    assert.deepEqual(match.home === 'Esperance' ? [match.homeGoals, match.awayGoals] : [match.awayGoals, match.homeGoals],
      [winnerGoals, loserGoals]);
    cup.qualificationDraw = ['Esperance', loser];
  }
} else {
  assert.deepEqual(managerCup.qualificationDraw, ['Flamengo', 'Esperance']);
  assert.deepEqual(playerCup.qualificationDraw, ['LAFC', 'Chelsea']);
  assert.equal(playerCup.result, 'Group');
}
if (legacy) for (const cup of [managerCup, playerCup]) {
  assert.ok(Object.hasOwn(cup, 'qualificationDraw'));
  delete cup.qualificationDraw;
  assert.ok(!Object.hasOwn(cup, 'qualificationDraw'));
}
const managerInput = encodeManager(manager);
const playerInput = encodePlayer(player);
assert.equal(reopenManager(managerInput), managerInput, 'Use an established Club Manager record.');
assert.equal(reopenPlayer(playerInput), playerInput, 'Use an established Soccer Career record.');
console.log(conflicting ? 'Engine fixtures: both head-to-head wins precede their conflicting draw notes.'
  : `Engine fixtures: Flamengo and LAFC won their existing qualifying draws. Legacy control: ${legacy}.`);
if (process.env.CWC_DRAW_FIXTURE_ONLY === '1') process.exit(0);

const server = process.env.BASE ? null : spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)],
  { stdio: 'inherit', windowsHide: true });
const readPlayer = page => page.evaluate(key => localStorage.getItem(key), playerKey);
async function inspect(table, scope, cup, advanced) {
  await table.waitFor();
  assert.deepEqual(await table.locator('tbody th').allInnerTexts(), cup.table.map(row => row.club));
  const draw = scope.locator('[data-cwc-qualification-draw]');
  const expected = legacy || conflicting ? 0 : 1;
  assert.equal(await draw.count(), expected, 'The draw display must agree with the recorded group results.');
  if (expected) assert.equal(await draw.innerText(), `${advanced} advanced from a simulated draw for group qualification. Team conduct points unavailable.`);
}
async function openManager(page) {
  await page.locator('[data-testid="cm-slot-1"]').getByRole('button', { name: 'Resume Career', exact: true }).click();
  await page.locator('[data-cm-hub]').waitFor();
  await page.getByRole('button').filter({ has: page.getByText('Cups', { exact: true }) }).click();
  await page.locator('[data-cm-world-tile="cwc"]').click();
  const card = page.locator('[data-cm-club-world-cup]');
  await inspect(card.getByRole('table', { name: 'Group D' }), card, managerCup, 'Flamengo');
  const bytes = await managerRaw(page);
  assert.deepEqual(decodeManager(bytes).clubWorldCup2025, managerCup);
  return bytes;
}
async function openPlayer(page) {
  await page.locator('[data-open-season-replays]').click();
  await page.locator(`[data-replay-row="${player.seasons.indexOf(season)}"]`).click();
  await page.locator('[data-centre-competition="club-world-cup"]:visible').click();
  const panel = page.locator('[data-centre-saved-competition]');
  await inspect(panel.getByRole('table', { name: 'Group D' }), panel, playerCup, 'LAFC');
  const bytes = await readPlayer(page);
  assert.deepEqual(parseSoccerCareerSave(bytes).seasons.find(row => row.year === 2024).clubWorldCup, playerCup);
  return bytes;
}

let browser;
try {
  for (let i = 0; !(await fetch(new URL('/robots.txt', site)).then(response => response.ok, () => false)); i++) {
    if (i === 49) throw Error('The loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  for (const width of (process.env.WIDTH ? [Number(process.env.WIDTH)] : [390, 1280])) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: managerKey, value: managerInput }, { name: playerKey, value: playerInput },
        { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
      ] }] } });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      for (const [path, open, original] of [['/club-manager', openManager, managerInput], ['/soccer-career', openPlayer, playerInput]]) {
        await page.goto(new URL(path, site).href, { waitUntil: 'domcontentloaded' });
        const stored = await open(page);
        assert.ok(stored === original, `${path} preserves the established full save on first open.`);
        await page.reload({ waitUntil: 'domcontentloaded' });
        assert.equal(await open(page), stored);
      }
      assert.deepEqual(errors, []);
      const note = conflicting ? 'conflicting notes stayed hidden' : legacy ? 'earlier receipts remained absent' : 'the two simulated qualifiers were labeled';
      console.log(`${width}px: both saved group tables held their exact rankings, ${note}, and both reopened byte for byte.`);
    } finally { await context.close(); }
  }
} finally {
  await browser?.close();
  server?.kill();
}
