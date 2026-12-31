// Resume two 2015 saves across the 2018, 2020, 2021 and 2022 rule changes.
// Each test reads the career's final league tables before advancing the clock.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export * from './src/lib/soccerEuropeanQualifying';
    export { ensureEraRosters } from './src/lib/clubManagerEras';
    export { joinClubNow } from './src/lib/clubManagerCalendar';
    export { worldUclView } from './src/lib/clubManagerWorldView';
    export { historicalGroupVisitors } from './src/lib/clubManagerEuropeanVisitors';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const bundle = 'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64');
let cm;

function reopen(state) {
  const raw = JSON.stringify(cm.trimCareer(state));
  const restored = cm.loadCareer(raw);
  assert.ok(restored);
  assert.deepEqual(restored.pendingSummary?.qualifyingPath, JSON.parse(raw).pendingSummary?.qualifyingPath);
  assert.deepEqual(restored.europeanPlayoff, JSON.parse(raw).europeanPlayoff);
  return restored;
}

// Access version 1 retained the starting pool through 2020. Keep the
// original differences from those careers to detect accidental redraws.
const originals = {
  'Lyon 2018': ["AC Milan","Napoli","Borussia Dortmund","Hoffenheim","Marseille"],
  'Lyon 2019': ["Villarreal","AC Milan","Lazio","Borussia Dortmund","Bordeaux"],
  'Lyon 2020': ["Tottenham","Lazio","Napoli","Inter Milan","Borussia Dortmund","Bordeaux"],
  'Arsenal 2018': ["Tottenham","Inter Milan","Napoli","Borussia Dortmund","Schalke 04"],
  'Arsenal 2019': ["Tottenham","Sunderland","Napoli","Lazio","Borussia Dortmund","Marseille"],
  'Arsenal 2020': ["Aston Villa","Athletic Club","Inter Milan","Napoli","Bordeaux"],
};
const europa = ['Atlético Madrid','Chelsea','Sevilla','Villarreal','Eintracht Frankfurt','Sevilla'];
const reference = createHash('sha256');
const totals = { missedBefore: 0, corrected: 0, later: 0, groupGames: 0, vacancies: 0, qualifiers: 0, through: 0 };

function checkDraw(state, tables, holder, year) {
  const view = cm.worldUclView(state);
  const field = view.clubs;
  assert.equal(field.length, 32);
  assert.equal(new Set(field).size, 32);
  const fr = tables.find(t => cm.LEAGUE_NATIONS[t.league.id] === 'France');
  const direct = tables.flatMap(t => t.clubs.slice(0, t === fr ? 2 : 4));
  assert.equal(new Set(direct).size, 18);
  const missed = direct.filter(c => !field.includes(c));
  if (state.europeanAccess === 1) {
    assert.deepEqual(missed, originals[state.clubName + ' ' + year] ?? []);
    totals.missedBefore += missed.length;
    const winner = europa[year - 2018];
    const french = fr.clubs[2];
    const domestic = tables.flatMap(t => t.clubs);
    reference.update(JSON.stringify({
      club: state.clubName, year, holder, holderIn: field.includes(holder), europa: winner,
      ua: direct.includes(winner), ui: field.includes(winner), french, fi: field.includes(french), missed,
      visitors: year < 2021 ? field.filter(c => !domestic.includes(c)) : undefined,
    }) + '\n');
    return;
  }
  assert.equal(state.europeanAccess, 2);
  assert.deepEqual(missed, []);
  assert.ok(holder && field.includes(holder));
  assert.equal(view.groups.length, 8);
  assert.equal(view.mode === 'in', field.includes(state.clubName));
  const country = c => cm.uclClubCountry(state, c);
  for (const group of view.groups) {
    const countries = group.rows.map(row => country(row.club));
    assert.ok(countries.every(Boolean));
    assert.equal(new Set(countries).size, 4);
    if (countries.includes('Russia')) assert.ok(year < 2022 && !countries.includes('Ukraine'));
  }
  for (const club of field) assert.ok(field.filter(c => country(c) === country(club)).length <= 5);
  const path = state.europeanPlayoff;
  const third = fr.clubs[2];
  const winner = europa[year - 2018];
  assert.equal(path.year, year);
  assert.equal(path.club, third);
  assert.ok(field.includes(winner));
  const promoted = direct.includes(winner) || third === holder;
  assert.equal(path.exempt === third, promoted);
  const played = cm.leaguePathView(path, true);
  const admitted = new Set([...direct,holder,winner,...played.winners]);
  if (promoted) {
    admitted.add(third);
    assert.ok(!played.rounds.flat().some(t => t.teams.includes(third)));
    totals.vacancies++;
  } else {
    totals.qualifiers++;
    if (played.through) totals.through++;
    assert.ok(played.rounds[0].some(t => t.teams.includes(third)));
  }
  const allowed = new Set([...admitted, ...cm.historicalGroupVisitors(year, 2)]);
  for (const c of field) assert.ok(allowed.has(c), year + ' unexpected ' + c);
  for (const c of admitted) assert.ok(field.includes(c), year + ' missing ' + c);
  for (const tie of played.rounds.flat()) {
    assert.ok(tie.winner);
    for (const c of tie.teams) assert.equal(field.includes(c), admitted.has(c));
  }
  if (year < 2021) totals.corrected += direct.length;
  else totals.later += direct.length;
  console.log(state.clubName, year, 'all 18 places, France third', third, promoted ? 'direct' : played.through ? 'qualified' : 'out');
}

async function play(club, seed, access) {
  Math.random = cm.keyedRng('31|' + seed);
  let state = cm.turnOnNoSack(cm.startCareer(club, 'era2015', undefined, undefined, undefined, undefined,
    { historicUclField: true, europeanSeasonRules: true, europeanAccess: access }));
  for (let year = 2015; year <= 2022; year++) {
    assert.equal(cm.worldYear(state), year);
    assert.equal(state.europeanAccess, access);
    for (let n = 0; n < 160 && state.week < state.calendar.length; n++) {
      state = cm.playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
    }
    assert.equal(state.week, state.calendar.length);
    if (access === 2 && year >= 2018) checkPlayed(state);
    const end = cm.finishSeason(state).state;
    const tables = cm.finishedLeagueTables(end, l => !!l.euro);
    const holder = cm.uclHolderOf(end);
    state = reopen(cm.startNextSeason(end));
    if (year >= 2017 && year < 2023) checkDraw(state, tables, holder, year + 1);
  }
  return { state, random: Math.random };
}

function checkPlayed(state) {
  const view = cm.worldUclView(state);
  const fixtures = view.nights.filter(n => n.stage === 'md').flatMap(n => n.fixtures);
  assert.equal(fixtures.length, 96);
  assert.ok(view.winner);
  assert.equal(view.winner, cm.uclHolderOf(state));
  totals.groupGames += fixtures.length;
}

function finishGroupEra(saved) {
  let { state } = saved;
  Math.random = saved.random;
  for (let n = 0; n < 160 && state.week < state.calendar.length; n++) {
    state = cm.playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
  }
  assert.equal(state.week, state.calendar.length);
  checkPlayed(state);
  state = reopen(cm.startNextSeason(cm.finishSeason(state).state));
  assert.equal(cm.worldUclView(state).clubs.length, 36);
  assert.equal(state.europeanPlayoff, undefined);
}

async function compareOpening() {
  await cm.ensureEraRosters('era2020');
  for (const club of ['Real Madrid', 'Everton']) {
    const create = access => {
      Math.random = cm.keyedRng('identical opening ' + club);
      const state = reopen(cm.startCareer(club, 'era2020', undefined, undefined, undefined, undefined,
        { historicUclField: true, europeanSeasonRules: true, europeanAccess: access }));
      assert.equal(state.europeanAccess, access);
      assert.equal(state.europeanPlayoff, undefined);
      return cm.worldUclView(state);
    };
    const original = create(1);
    assert.equal(original.clubs.length, 32);
    assert.equal(original.mode, club === 'Everton' ? 'watching' : 'in');
    assert.deepEqual(create(2), original);
  }
}

// Play five years, keeping experienced players and rotating the starting XI.
// No table edits or manufactured qualifying calls.
async function lyonReview() {
  await cm.ensureEraRosters('era2015');
  Math.random = cm.keyedRng('31|5');
  let s = cm.turnOnNoSack(cm.startCareer('Lyon', 'era2015', undefined, undefined, undefined, undefined,
    { historicUclField: true, europeanSeasonRules: true, europeanAccess: 2 }));
  for (let year = 2015; year <= 2019; year++) {
    for (const { player } of cm.expiringDeals(s)) {
      if (player.rating >= 73) s = cm.renewContract(s, player.id) ?? s;
    }
    if (year === 2019) Math.random = cm.keyedRng('2019 draw 0');
    for (let n = 0; n < 160 && s.week < s.calendar.length; n++) {
      s.xiIds = cm.autoPickXI(s.squad, cm.FORMATIONS[s.formationIndex], true);
      s = cm.playNextEntry(s, { skipHalftime: true, noCoach: true }).state;
    }
    assert.equal(s.week, s.calendar.length);
    s = cm.finishSeason(s).state;
    if (year < 2019) s = reopen(cm.startNextSeason(s));
  }
  assert.equal(s.pendingSummary.position, 3);
  const tables = cm.finishedLeagueTables(s, league => !!league.euro);
  const spain = tables.find(t => cm.LEAGUE_NATIONS[t.league.id] === 'Spain');
  assert.equal(spain.clubs.indexOf('Sevilla'), 5);
  assert.equal(s.pendingSummary.qualifyingPath.year, 2020);
  assert.equal(s.pendingSummary.qualifiedUcl, false);
  const open = reopen(s);
  const attack = cm.playManagerQualifier(open, 0, 'attack');
  assert.equal(cm.leaguePathView(attack.pendingSummary.qualifyingPath).next, undefined);
  assert.equal(attack.pendingSummary.qualifiedUcl, false);
  let played = open;
  for (let i = 0; i < 3; i++) {
    played = reopen(cm.playManagerQualifier(played, i, 'balance'));
    assert.equal(cm.playManagerQualifier(played, i, 'balance'), null);
    assert.equal(played.pendingSummary.qualifyingPath.calls.length, i + 1);
  }
  const completed = cm.leaguePathView(played.pendingSummary.qualifyingPath);
  const first = completed.rounds[0].find(t => t.teams.includes('Lyon'));
  assert.equal(first.legs.length, 1);
  assert.deepEqual(first.legs[0].extra, [0,1]);
  assert.equal(first.winner, 'Lyon');
  const second = completed.rounds[1].find(t => t.teams.includes('Lyon'));
  assert.equal(second.legs.length, 2);
  assert.deepEqual(second.aggregate, [2,6]);
  assert.equal(second.winner, 'Benfica');
  assert.equal(played.pendingSummary.qualifiedUcl, false);
  const next = reopen(cm.startNextSeason(played));
  assert.deepEqual(next.europeanPlayoff, played.pendingSummary.qualifyingPath);
  assert.ok(!next.uclField.includes('Lyon') && next.uclField.includes('Benfica'));
  assert.ok(next.uclField.includes('Sevilla'));
  console.log('Lyon 2020 single match through extra time, both playoff legs and the reopened group draw matched');
  return open;
}

async function checkLyonBrowser(review) {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const browser = await chromium.launch({ timeout: 150000 });
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = cm.SAVE_KEY;
  const raw = JSON.stringify(cm.trimCareer(review));
  try {
    for (const width of [320, 1366]) {
      const context = await browser.newContext({ viewport: { width, height: 850 }, reducedMotion: 'reduce',
        hasTouch: width === 320, serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' }, { name: key, value: raw },
        ] }] } });
      await context.route('**/*', r => r.request().method() === 'GET' && new URL(r.request().url()).origin === origin
        ? r.continue() : r.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(45000);
      const errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      const section = page.getByRole('region', { name: 'Champions League qualifying' });
      const press = async node => {
        await node.waitFor();
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (width === 320) await node.tap(); else await node.press('Enter');
      };
      const fit = async () => assert.ok(await section.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      const resume = async () => {
        await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
        const slot = page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true });
        await slot.or(section).first().waitFor();
        if (!await section.isVisible()) await press(slot);
        await section.waitFor();
        await fit();
      };
      const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      try {
        await resume();
        await section.getByText('Third qualifying round · Single match').waitFor();
        await section.getByText('Away at Krasnodar').waitFor();
        assert.equal(await section.getByText(/on aggregate/).count(), 0);
        let expected = review.pendingSummary.qualifyingPath;
        for (const [index, name] of ['Play match', 'Play leg 1', 'Play leg 2'].entries()) {
          const play = section.getByRole('button', { name, exact: true });
          assert.ok(await play.isDisabled());
          await press(section.getByRole('button', { name: 'Balanced', exact: true }));
          await press(play);
          expected = cm.callLeaguePath(expected, index, 'balance');
          await page.waitForFunction(([k,n]) => JSON.parse(localStorage.getItem(k)).pendingSummary.qualifyingPath?.calls.length === n,
            [key, index + 1]);
          assert.deepEqual((await read()).pendingSummary.qualifyingPath, expected);
          if (index === 0) {
            await resume();
            assert.deepEqual((await read()).pendingSummary.qualifyingPath, expected);
            await section.getByText(/After extra time/).waitFor();
            await section.getByText('Home to Benfica').waitFor();
            await section.getByText(/Away goals break a tie/).waitFor();
          }
          await fit();
        }
        await section.getByText(/Benfica through/).waitFor();
        const contracts = page.locator('[data-cm-deals-rest]');
        if (await contracts.count() && await contracts.isEnabled()) {
          await press(contracts);
          await page.locator('[data-cm-deals-open]').filter({ hasText: 'Every deal has an answer.' }).waitFor();
        }
        await press(page.getByRole('button', { name: /Continue to Season 6/ }).first());
        await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).season === 6, key);
        const next = await read();
        assert.deepEqual(next.europeanPlayoff, expected);
        assert.ok(!next.uclField.includes('Lyon') && next.uclField.includes('Benfica') && next.uclField.includes('Sevilla'));
        await page.getByTestId('cm-show-slots').waitFor();
        await press(page.locator('[data-cm-hub-tiles]').getByRole('button', { name: /\bCups\b/ }));
        await press(page.locator('[data-cm-world-tile="ucl"]'));
        await section.getByText(/Benfica through/).waitFor();
        await fit();
        assert.deepEqual((await read()).europeanPlayoff, expected);
        assert.deepEqual(errors, []);
        console.log(width, 'Lyon qualifying, reload and season 6 draw passed');
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}

const original = Math.random, clock = Date.now;
try {
  Date.now = () => 1800000000000;
  if (process.argv.includes('--lyon') || process.argv.includes('--browser')) {
    cm = await import(bundle);
    const review = await lyonReview();
    if (process.argv.includes('--browser')) await checkLyonBrowser(review);
  } else await compareVersions();
} finally { Math.random = original; Date.now = clock; }

async function compareVersions() {
  // A new module per version keeps the same starting rosters and ID counters.
  // Keep the two original careers in their original order before playing 2023.
  for (const access of [1, 2]) {
    cm = await import(bundle + '#access-' + access);
    await cm.ensureEraRosters('era2015');
    const lyon = await play('Lyon', 5, access);
    const arsenal = await play('Arsenal', 6, access);
    if (access === 2) {
      finishGroupEra(lyon);
      finishGroupEra(arsenal);
    }
  }
  await compareOpening();
  assert.equal(reference.digest('hex'), 'a7704083cde981775d581ca4dc0d8a9f741d1d603e36b002e8d20f54d1c486fc');
  assert.equal(totals.missedBefore, 32);
  assert.equal(totals.corrected, 108);
  assert.equal(totals.later, 108);
  assert.equal(totals.groupGames, 1152);
  assert.ok(totals.vacancies && totals.through && totals.qualifiers > totals.through);
  console.log(totals);
}
