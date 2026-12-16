/* Verify the saved 2025 schedule through both soccer games on a loopback build. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { decodeManager, managerRaw, MANAGER_SAVE_KEY as managerKey } from '../lib/clubManagerGoldenPath.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.CWC_SCHEDULE_PORT || 4374);
const site = new URL(process.env.BASE || `http://127.0.0.1:${port}`);
assert(['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use a loopback build.');
const legacy = process.env.CWC_SCHEDULE_CONTROL === 'legacy';
const knockoutArchive = process.env.CWC_KNOCKOUT_ARCHIVE === '1';
const knockoutControl = process.env.CWC_KNOCKOUT_CONTROL || '';
assert(!knockoutControl || (knockoutArchive && ['earlier', 'conflicting'].includes(knockoutControl)));
assert(!knockoutArchive || !legacy);
const playerKey = 'soccerCareerSave';
const bundle = await build({ stdin: { resolveDir: process.cwd(), loader: 'ts', contents: `
  import { finishSeason, loadCareer, startCareer, startNextSeason } from './src/lib/clubManager';
  import { ensureEraRosters } from './src/lib/clubManagerEras';
  import { advanceProSeason, FALLBACK_CLUBS, initCareer, repairCareer } from './src/lib/soccerCareerEngine';
  import { parseSoccerCareerSave, serializeSoccerCareerSave } from './src/lib/soccerCareerSave';
  import { wonClubWorldCup } from './src/lib/soccerClubWorldCup';
  import { keyedRng } from './src/lib/keyedRng';

  export { parseSoccerCareerSave, serializeSoccerCareerSave };
  export async function fixture() {
    const random = Math.random;
    const clock = Date.now;
    try {
      Date.now = () => 1793000000000;
      Math.random = keyedRng('cm-cwc-date-receipts');
      await ensureEraRosters('era2020');
      const base = startCareer('Chelsea', 'era2020');
      const closed = finishSeason({ ...base, season: 5, week: base.calendar.length, worldSeed: 34 }).state;
      const manager = loadCareer(JSON.stringify({ ...startNextSeason(closed), inSeasonRatings: true }));
      const club = FALLBACK_CLUBS.find(row => row.name === 'Chelsea')!;
      const attrs = { pace: 90, shooting: 90, passing: 90, dribbling: 90, defending: 90, physical: 90, reflexes: 90 };
      for (let i = 0; i < 25; i++) {
        Math.random = keyedRng('verified club world cup fixture');
        const state = initCareer('Chelsea Cup Fixture ' + i, 'England', 'ST', '2020-24', attrs, 90, 2020, FALLBACK_CLUBS);
        Object.assign(state, { phase: 'playing', age: 24, overall: 90, contractYearsLeft: 4,
          currentClub: club.name, currentClubCountry: club.country, currentClubTier: club.tier, currentClubColor: club.color, currentLeague: club.league });
        state.seasons.push({ ...state.seasons[0], year: 2023, age: 24, club: club.name, clubCountry: club.country, clubTier: club.tier,
          type: 'playing', apps: 40, leagueApps: 32, rating: 7.8, goals: 24 });
        const finished = advanceProSeason(state, FALLBACK_CLUBS, true);
        if (wonClubWorldCup(finished.seasons.at(-1)!)) {
          const player = repairCareer({ ...finished, phase: 'playing', pendingSummary: null });
          return { manager, player };
        }
      }
      throw Error('The simulated Soccer Career fixture did not win the cup.');
    } finally { Math.random = random; Date.now = clock; }
  }
` }, bundle: true, write: false, format: 'esm', platform: 'node', define: { 'import.meta.env': '{}' } });
const { fixture, parseSoccerCareerSave, serializeSoccerCareerSave } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const { manager, player } = await fixture();
const season = player.seasons.find(row => row.year === 2024 && row.clubWorldCup);
const cups = [manager.clubWorldCup2025, season.clubWorldCup];
assert.equal(manager.clubWorldCup2025.club, 'Chelsea');
assert.equal(season.clubWorldCup.result, 'Winner');
assert.deepEqual(manager.clubWorldCup2025.matches.slice(0, 3).map(match => match.schedule.matchNumber), [6, 22, 40]);
assert.deepEqual(season.clubWorldCup.matches.at(-1).schedule, { matchNumber: 63, date: '2025-07-13', venue: 'MetLife Stadium' });
const withoutSchedule = ({ schedule, ...match }) => match;
if (legacy) {
  for (const cup of cups) {
    const before = JSON.stringify(cup);
    cup.matches = cup.matches.map(withoutSchedule);
    assert.notEqual(JSON.stringify(cup), before);
    assert.ok(cup.matches.every(match => !('schedule' in match)));
  }
}
if (knockoutArchive) {
  for (const cup of cups) {
    const other = cup.otherKnockoutMatches;
    assert(Array.isArray(other));
    const own = cup.matches.filter(match => match.stage !== 'Group');
    assert.deepEqual([...own, ...other].map(match => match.schedule.matchNumber).sort(), Array.from({ length: 15 }, (_, index) => 49 + index));
    assert(other.some(match => match.extraTime) && other.some(match => match.penalties), 'Use actual extra time and penalty results.');
    const before = JSON.stringify(cup);
    if (knockoutControl === 'earlier') delete cup.otherKnockoutMatches;
    if (knockoutControl === 'conflicting') {
      const game = other.find(match => match.stage === 'Round of 16' && match.extraTime === undefined);
      assert(game?.winner && game.homeGoals !== game.awayGoals);
      [game.homeGoals, game.awayGoals] = [game.awayGoals, game.homeGoals];
      game.winner = game.winner === game.home ? game.away : game.home;
    }
    assert.equal(JSON.stringify(cup) !== before, !!knockoutControl);
  }
}
console.log(`Engine fixtures: ${manager.clubWorldCup2025.matches.length} Manager matches, ${season.clubWorldCup.matches.length} Soccer Career matches. Legacy control: ${legacy}.`);
if (process.env.CWC_SCHEDULE_FIXTURE_ONLY === '1') process.exit(0);

const server = process.env.BASE ? null : spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)],
  { stdio: 'inherit', windowsHide: true });
const readPlayer = page => page.evaluate(key => localStorage.getItem(key), playerKey);
const score = (match, club) => {
  const home = match.homeGoals + (match.extraTime?.homeGoals ?? 0);
  const away = match.awayGoals + (match.extraTime?.awayGoals ?? 0);
  return club === match.home ? `${home}-${away}` : `${away}-${home}`;
};
async function verifySchedule(row, match) {
  const time = row.locator('time');
  assert.equal(await time.count(), legacy ? 0 : 1);
  if (!legacy) {
    assert.equal(await time.getAttribute('datetime'), match.schedule.date);
    assert.ok((await row.innerText()).includes(match.schedule.venue));
  }
}
async function verifyOtherKnockouts(scope, cup) {
  if (!knockoutArchive) return;
  const details = scope.locator('[data-cwc-other-knockouts]');
  if (knockoutControl) {
    assert.equal(await details.count(), 0, 'Only a coherent saved knockout book can open.');
    return;
  }
  await details.locator('summary').click();
  const rows = details.getByRole('list', { name: 'Other knockout games' }).getByRole('listitem');
  assert.equal(await rows.count(), cup.otherKnockoutMatches.length);
  for (const [index, match] of cup.otherKnockoutMatches.entries()) {
    const row = rows.nth(index);
    assert.equal(await row.getAttribute('data-cwc-knockout-slot'), String(match.schedule.matchNumber));
    const text = await row.innerText();
    assert(text.includes(match.stage));
    assert(text.includes(`${match.home} ${score(match, match.home)} ${match.away}`));
    if (match.penalties) assert(text.includes(`${match.winner} won on penalties.`));
    else if (match.extraTime) assert(text.includes(`${match.winner} won after extra time.`));
    await verifySchedule(row, match);
  }
}
async function managerCup(page) {
  await page.locator('[data-testid="cm-slot-1"]').getByRole('button', { name: 'Resume Career', exact: true }).click();
  await page.locator('[data-cm-hub]').waitFor();
  await page.getByRole('button').filter({ has: page.getByText('Cups', { exact: true }) }).click();
  await page.locator('[data-cm-world-tile="cwc"]').click();
  const card = page.locator('[data-cm-club-world-cup]');
  await card.waitFor();
  const rows = card.locator('ol > li');
  assert.equal(await rows.count(), manager.clubWorldCup2025.matches.length);
  for (const [index, match] of manager.clubWorldCup2025.matches.entries()) {
    const row = rows.nth(index);
    assert.ok((await row.innerText()).includes(`${match.home} ${score(match, match.home)} ${match.away}`));
    await verifySchedule(row, match);
  }
  await verifyOtherKnockouts(card, manager.clubWorldCup2025);
}
async function playerCup(page) {
  const replay = page.locator('[data-open-season-replays]');
  await replay.waitFor();
  const stored = await readPlayer(page);
  await replay.click();
  await page.locator(`[data-replay-row="${player.seasons.indexOf(season)}"]`).click();
  await page.locator('[data-centre-competition="club-world-cup"]:visible').click();
  const tiles = page.locator('[data-centre-cup-open]');
  await tiles.first().waitFor();
  assert.equal(await tiles.count(), season.clubWorldCup.matches.length);
  for (const [index, match] of season.clubWorldCup.matches.entries()) {
    assert.ok((await tiles.nth(index).innerText()).includes(score(match, season.club)));
    await verifySchedule(tiles.nth(index), match);
  }
  await verifyOtherKnockouts(page, season.clubWorldCup);
  await tiles.last().click();
  const final = season.clubWorldCup.matches.at(-1);
  const detail = page.locator(`[data-centre-cup-game="${season.clubWorldCup.matches.length - 1}"]`);
  await verifySchedule(detail, final);
  assert.equal(await detail.locator('[data-centre-cup-score]').innerText(), score(final, season.club));
  await page.keyboard.press('Escape');
  if (await page.locator('[data-centre-competition="club-world-cup"]:visible').count()) await page.keyboard.press('Escape');
  await page.locator('[data-trophy-category="club-world-cup"]').click();
  await page.locator('[data-trophy-win="2024"]').click();
  const trophy = page.getByRole('region', { name: 'Saved 2025 Club World Cup campaign' });
  const rows = trophy.getByRole('listitem');
  assert.equal(await rows.count(), season.clubWorldCup.matches.length);
  for (const [index, match] of season.clubWorldCup.matches.entries()) {
    assert.ok((await rows.nth(index).innerText()).includes(score(match, season.club)));
    await verifySchedule(rows.nth(index), match);
  }
  assert.equal(await readPlayer(page), stored, 'Both Soccer Career review surfaces preserve the open save bytes.');
  assert.deepEqual(parseSoccerCareerSave(stored).seasons.find(row => row.year === 2024).clubWorldCup, season.clubWorldCup);
  return stored;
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
        { name: managerKey, value: JSON.stringify(manager) }, { name: playerKey, value: serializeSoccerCareerSave(player) },
        { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
      ] }] } });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(new URL('/club-manager', site).href, { waitUntil: 'domcontentloaded' });
      await managerCup(page);
      const managerBytes = await managerRaw(page);
      assert.deepEqual(decodeManager(managerBytes).clubWorldCup2025, manager.clubWorldCup2025);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await managerCup(page);
      assert.equal(await managerRaw(page), managerBytes, 'Exact Club Manager bytes survive a second open.');
      await page.goto(new URL('/soccer-career', site).href, { waitUntil: 'domcontentloaded' });
      const playerBytes = await playerCup(page);
      await page.reload({ waitUntil: 'domcontentloaded' });
      assert.equal(await playerCup(page), playerBytes, 'Exact Soccer Career bytes survive a second open.');
      assert.deepEqual(errors, []);
      console.log(`${width}px: Club Manager Cups, Soccer Career Season Centre and Trophy Cabinet pass preserved scores, ${legacy ? 'absent old fields' : 'saved local dates and venues'}, and byte-exact reopen.`);
      if (knockoutArchive) console.log(`${width}px: ${knockoutControl || 'complete'} knockout archive passed in both games before and after reload.`);
    } finally { await context.close(); }
  }
} finally {
  await browser?.close();
  server?.kill();
}
