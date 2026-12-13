/* Verify both saved 2025 group scorebooks on a loopback build. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { decodeManager, managerRaw, MANAGER_SAVE_KEY as managerKey } from '../lib/clubManagerGoldenPath.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.CWC_GROUP_PORT || 4377);
const site = new URL(process.env.BASE || `http://127.0.0.1:${port}`);
assert(['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use a loopback build.');
const control = process.env.CWC_GROUP_CONTROL ?? '';
assert(['', 'legacy', 'score'].includes(control), 'Choose an existing group scorebook control.');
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
  export function reopenManager(raw: string) { return encodeManager(loadCareer(raw)!); }
  export function reopenPlayer(raw: string) { return encodePlayer(repairCareer(parseSoccerCareerSave(raw) as PlayerCareer)); }
  export async function fixture() {
    const random = Math.random;
    const clock = Date.now;
    try {
      Date.now = () => 1793000000000;
      Math.random = keyedRng('cm-cwc-date-receipts');
      await ensureEraRosters('era2020');
      const base = startCareer('Chelsea', 'era2020');
      const closed = finishSeason({ ...base, season: 5, week: base.calendar.length, worldSeed: 213 }).state;
      const manager = loadCareer(JSON.stringify({ ...startNextSeason(closed), inSeasonRatings: true }));
      const club = FALLBACK_CLUBS.find(row => row.name === 'Chelsea')!;
      const attrs = { pace: 90, shooting: 90, passing: 90, dribbling: 90, defending: 90, physical: 90, reflexes: 90 };
      Math.random = keyedRng('verified club world cup fixture');
      const state = initCareer('Chelsea Cutoff Fixture 60', 'England', 'ST', '2020-24', attrs, 90, 2020, FALLBACK_CLUBS);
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
const { manager, player } = await fixture();
const season = player.seasons.find(row => row.year === 2024 && row.clubWorldCup);
const managerCup = manager.clubWorldCup2025;
const playerCup = season.clubWorldCup;
for (const cup of [managerCup, playerCup]) {
  assert.deepEqual(cup.matches.filter(match => match.stage === 'Group').map(match => match.schedule.matchNumber), [6, 22, 40]);
  assert.deepEqual(cup.otherGroupMatches.map(match => match.schedule.matchNumber), [8, 23, 39]);
  if (control === 'legacy') {
    assert.ok(Object.hasOwn(cup, 'otherGroupMatches'));
    delete cup.otherGroupMatches;
    assert.ok(!Object.hasOwn(cup, 'otherGroupMatches'));
  }
  if (control === 'score') {
    const first = cup.otherGroupMatches[0];
    const savedScore = first.homeGoals;
    first.homeGoals += 1;
    assert.notEqual(first.homeGoals, savedScore);
  }
}
const managerInput = encodeManager(manager);
const playerInput = encodePlayer(player);
assert.equal(reopenManager(managerInput), managerInput);
assert.equal(reopenPlayer(playerInput), playerInput);
console.log(`Engine fixtures contain three own-club and three complementary group matches before the ${control || 'normal'} arm.`);
if (process.env.CWC_GROUP_FIXTURE_ONLY === '1') process.exit(0);

const server = process.env.BASE ? null : spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)],
  { stdio: 'inherit', windowsHide: true });
const readPlayer = page => page.evaluate(key => localStorage.getItem(key), playerKey);
const nominalScore = match => `${match.home} ${match.homeGoals}-${match.awayGoals} ${match.away}`;
async function verifyMatch(row, match, label) {
  await row.waitFor();
  assert.ok((await row.innerText()).includes(label));
  assert.equal(await row.locator('time').getAttribute('datetime'), match.schedule.date);
  assert.ok((await row.innerText()).includes(match.schedule.venue));
}
async function verifyGroup(scope, ownRows, cup, renderOwnScore) {
  const mine = cup.matches.filter(match => match.stage === 'Group');
  assert.equal(mine.length, 3);
  const table = scope.getByRole('table', { name: `Group ${cup.group}` });
  const standings = await table.locator('tbody tr').evaluateAll(rows => rows.map(row =>
    Array.from(row.cells, cell => cell.textContent.trim())));
  assert.deepEqual(standings, cup.table.map(({ club, played, gf, ga, points }) =>
    [club, played, gf - ga, points].map(String)));
  assert.equal(await ownRows.count(), cup.matches.length);
  for (const [index, match] of mine.entries()) await verifyMatch(ownRows.nth(index), match, renderOwnScore(match));
  const list = scope.getByRole('list', { name: 'Other group games' });
  assert.equal(await list.count(), control ? 0 : 1, 'Only a complete scorebook agreeing with the saved table appears');
  if (!control) {
    const rows = list.getByRole('listitem');
    assert.equal(await rows.count(), 3);
    for (const [index, match] of cup.otherGroupMatches.entries()) await verifyMatch(rows.nth(index), match, nominalScore(match));
  }
}
async function openManager(page) {
  await page.locator('[data-testid="cm-slot-1"]').getByRole('button', { name: 'Resume Career', exact: true }).click();
  await page.locator('[data-cm-hub]').waitFor();
  await page.getByRole('button').filter({ has: page.getByText('Cups', { exact: true }) }).click();
  await page.locator('[data-cm-world-tile="cwc"]').click();
  const card = page.locator('[data-cm-club-world-cup]');
  await card.waitFor();
  await verifyGroup(card, card.locator('ol > li'), managerCup, nominalScore);
  const bytes = await managerRaw(page);
  assert.deepEqual(decodeManager(bytes).clubWorldCup2025, managerCup);
  return bytes;
}
async function openPlayer(page) {
  await page.locator('[data-open-season-replays]').click();
  await page.locator(`[data-replay-row="${player.seasons.indexOf(season)}"]`).click();
  await page.locator('[data-centre-competition="club-world-cup"]:visible').click();
  const panel = page.locator('[data-centre-saved-competition]');
  await panel.waitFor();
  const tiles = panel.locator('[data-centre-cup-open]');
  await verifyGroup(panel, tiles, playerCup, match => match.home === 'Chelsea'
    ? `${match.homeGoals}-${match.awayGoals}` : `${match.awayGoals}-${match.homeGoals}`);
  await tiles.first().click();
  await panel.locator('[data-centre-cup-game="0"] [data-centre-cup-score]').waitFor();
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
      for (const [path, open, input] of [['/club-manager', openManager, managerInput], ['/soccer-career', openPlayer, playerInput]]) {
        await page.goto(new URL(path, site).href, { waitUntil: 'domcontentloaded' });
        assert.ok(await open(page) === input, `${path} holds the original campaign bytes while reading the group.`);
        await page.reload({ waitUntil: 'domcontentloaded' });
        assert.ok(await open(page) === input, `${path} reopens the original campaign bytes.`);
      }
      assert.deepEqual(errors, []);
      console.log(`${width}px: both games kept ${control ? 'three saved own matches without added scores' : 'all six saved group scores and dates'}, with exact saves on open and reopen.`);
    } finally { await context.close(); }
  }
} finally {
  await browser?.close();
  server?.kill();
}
