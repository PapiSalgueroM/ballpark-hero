// Play real seasons across both rule changes. Use a fixed clock and reload each summer.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { ensureEraRosters } from './src/lib/clubManagerEras';
    export { joinClubNow } from './src/lib/clubManagerCalendar';
    export { worldUclView } from './src/lib/clubManagerWorldView';
    export { slateFixtureOf } from './src/lib/uclLeaguePhase';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const samples = [];
const random = Math.random, now = Date.now;

function leaguePhase(state, plays, holder) {
  const view = cm.worldUclView(state);
  const draw = state.worldComps?.ucl;
  const label = [state.eraId, state.clubName, cm.worldYear(state)].join(' ');
  assert.equal(view?.format, 'l36', label);
  assert.equal(cm.worldUclFormatOf(state), 'l36');
  assert.equal(view.mode, plays ? 'in' : 'watching');
  assert.equal(view.eraField, false);
  assert.equal(view.standIn, undefined);
  assert.equal(state.uclGroup, null);
  assert.equal(state.uclWorld, undefined);
  assert.equal(state.worldComps.uel, undefined);
  assert.equal(view.clubs.length, 36);
  assert.equal(new Set(view.clubs).size, 36);
  assert.equal(view.clubs.includes(state.clubName), plays);
  assert.equal(draw.fx.length, 144);
  assert.equal(draw.breaks, 0);
  assert.equal(draw.overCap, 0);
  assert.equal(view.table.length, 36);
  assert.equal(state.calendar.filter(e => e.type === 'uclNight').length, plays ? 17 : 0);
  if (holder && cm.uclClubCountry(state, holder) !== 'Russia') assert.equal(draw.clubs[0], holder);
  const country = name => cm.uclClubCountry(state, name);
  for (const club of draw.clubs) {
    const seen = new Set(), pots = new Set(), countries = new Map();
    assert.ok(country(club));
    assert.notEqual(country(club), 'Russia');
    for (let md = 0; md < 8; md++) {
      const { opponent, home } = cm.slateFixtureOf(draw, club, md);
      assert.ok(draw.clubs.includes(opponent));
      assert.notEqual(country(opponent), country(club));
      seen.add(opponent);
      countries.set(country(opponent), 1 + (countries.get(country(opponent)) ?? 0));
      pots.add(Math.floor(draw.clubs.indexOf(opponent) / 9) + '|' + home);
    }
    assert.equal(seen.size, 8);
    assert.equal(pots.size, 8);
    assert.ok(Math.max(...countries.values()) <= 2);
  }
}

function reopen(state) {
  const raw = JSON.stringify(cm.trimCareer(state));
  const restored = cm.loadCareer(raw);
  assert.ok(restored);
  assert.deepEqual(restored.worldComps?.ucl, JSON.parse(raw).worldComps?.ucl);
  assert.deepEqual(restored.calendar, JSON.parse(raw).calendar);
  return restored;
}

const groupSamples = [];
const lateSamples = [];
const movedSamples = [];
const knockoutSamples = [];
const guests = {
  2022: ['Ajax', 'Rangers', 'Porto', 'Club Brugge', 'Viktoria Plzeň', 'Sporting CP', 'RB Salzburg',
    'Dinamo Zagreb', 'Shakhtar Donetsk', 'Celtic', 'Copenhagen', 'Benfica', 'Maccabi Haifa'],
  2023: ['Copenhagen', 'Galatasaray', 'PSV', 'Benfica', 'RB Salzburg', 'Braga', 'Feyenoord',
    'Celtic', 'Young Boys', 'Red Star Belgrade', 'Porto', 'Shakhtar Donetsk', 'Antwerp'],
};

function checkGroupDraw(s, qualified, earned) {
  const view = cm.worldUclView(s);
  const year = cm.worldYear(s);
  assert.equal(view.mode, qualified ? 'in' : 'watching');
  assert.equal(view.eraField, false);
  assert.equal(view.standIn, undefined);
  assert.equal(view.clubs.length, 32);
  assert.equal(new Set(view.clubs).size, 32);
  assert.equal(view.clubs.includes(s.clubName), qualified);
  assert.deepEqual([...s.uclField].sort(), [...view.clubs].sort());
  for (const name of [...earned, ...guests[year]]) {
    assert.ok(view.clubs.includes(name), year + ' missing ' + name);
  }
  assert.equal(view.groups.length, 8);
  for (const group of view.groups) {
    const countries = group.rows.map(t => cm.uclClubCountry(s, t.club));
    assert.ok(countries.every(c => c && c !== 'Russia'));
    assert.equal(new Set(countries).size, 4);
  }
  console.log(s.eraId, s.clubName, year, view.mode, 'all earned places and 13 visitors, zero clashes');
}

function checkGroupFinal(s) {
  const view = cm.worldUclView(s);
  const pairs = new Set();
  const games = view.nights.filter(n => n.stage === 'md').flatMap(n => n.fixtures);
  assert.ok(view.winner);
  assert.ok(view.clubs.includes(view.winner));
  assert.equal(games.length, 96);
  for (const game of games) {
    assert.ok(Number.isInteger(game.homeGoals) && Number.isInteger(game.awayGoals));
    pairs.add(game.home + '|' + game.away);
  }
  assert.equal(pairs.size, 96);
  for (const group of view.groups) {
    for (const team of group.rows) {
      assert.equal(team.w + team.d + team.l, 6);
      for (const other of group.rows) if (other.club !== team.club) {
        assert.ok(pairs.has(team.club + '|' + other.club));
      }
    }
  }
  for (const tie of view.ties) assert.ok(view.clubs.includes(tie.home) && view.clubs.includes(tie.away));
}

async function career(start, club, renew = false, legacy = false) {
  const era = 'era' + start;
  await cm.ensureEraRosters(era);
  Math.random = cm.keyedRng('36 clubs|' + start + '|' + club);
  let s = cm.turnOnNoSack(cm.startCareer(club, era, undefined, undefined, undefined, undefined, {
    historicUclField: true, ...(!legacy ? { europeanSeasonRules: true } : {}),
  }));
  let holder = null, qualified = false, earned = [];
  for (let year = start; year <= 2024; year++) {
    assert.equal(cm.worldYear(s), year);
    assert.equal(cm.europeanAwayGoalsApply(s), legacy || year < 2021);
    if (legacy || year < 2024) assert.equal(cm.worldUclView(s)?.format, 'g8');
    else {
      if (club === 'Real Madrid' && renew) assert.equal(qualified, true);
      if (club === 'Everton') assert.equal(qualified, false);
      leaguePhase(s, qualified, holder);
    }
    const checkGroups = !legacy && !!guests[year];
    if (checkGroups) checkGroupDraw(s, qualified, earned);
    if (start === 2020 && (year === 2021 || (legacy && year === 2022))) {
      const clubs = cm.worldUclView(s).clubs;
      const russian = clubs.filter(name => cm.uclClubCountry(s, name) === 'Russia');
      assert.ok(russian.length >= 2);
    }
    if (renew) {
      for (const player of s.squad.filter(p => !p.onLoan && p.contractYears === 1).sort((a,b) => b.rating - a.rating)) {
        s = cm.renewContract(s, player.id) ?? s;
      }
    }
    let saved = false;
    for (let n = 0; n < 160 && s.week < s.calendar.length; n++) {
      s = cm.playNextEntry(s, { skipHalftime: true, noCoach: true }).state;
      if (checkGroups && start === 2020 && year === 2022) {
        const nights = s.calendar.slice(0, s.week).filter(e => e.type === 'uclGroup' || e.type === 'uclKo').length;
        if (nights >= 6 && nights <= 12 && !knockoutSamples.some(t => t.clubName === club && cm.worldUclView(t).nightsDone === nights)) {
          knockoutSamples.push(reopen(s));
        }
      }
      if (checkGroups && start === 2020 && year === 2023) {
        const done = s.uclGroup?.matchday ?? cm.worldUclNightsDone(s);
        if ([1, 5].includes(done) && !lateSamples.some(t =>
          t.clubName === club && (t.uclGroup?.matchday ?? cm.worldUclNightsDone(t)) === done)) lateSamples.push(reopen(s));
      }
      if (checkGroups && !saved && (s.uclGroup?.matchday ?? cm.worldUclNightsDone(s)) === 4) {
        const before = cm.worldUclView(s);
        assert.equal(before.nightsDone, 4);
        s = reopen(s);
        assert.deepEqual(cm.worldUclView(s), before);
        if (start === 2020 && year === 2022) groupSamples.push(structuredClone(s));
        saved = true;
      }
      if (!legacy && year === 2024 && !saved && cm.worldUclNightsDone(s) === 4) {
        const before = cm.worldUclView(s);
        assert.equal(before.nightsDone, 4);
        s = reopen(s);
        assert.deepEqual(cm.worldUclView(s), before);
        if (start === 2020) samples.push(structuredClone(s));
        saved = true;
      }
    }
    assert.equal(s.week, s.calendar.length);
    if (!legacy && year === 2024) {
      assert.equal(saved, true);
      const view = cm.worldUclView(s);
      assert.ok(view.winner);
      assert.equal(view.nightsDone, 17);
      assert.equal(view.winner, cm.uclHolderOf(s));
      assert.equal(view.table.reduce((n,t) => n + t.w + t.d + t.l, 0), 288);
      for (const team of view.table) assert.equal(team.w + team.d + team.l, 8);
      console.log(start, club, '2024-25', view.mode, 'winner', view.winner);
    }
    if (checkGroups) {
      assert.equal(saved, true);
      checkGroupFinal(s);
    }
    const end = cm.finishSeason(s);
    qualified = end.summary.qualifiedUcl;
    holder = cm.uclHolderOf(end.state);
    if (!legacy && guests[year + 1]) {
      const tables = cm.finishedLeagueTables(end.state, l => !!l.euro);
      earned = cm.uclDirectQualifiersFromTables(tables, holder)
        .filter(c => cm.uclClubCountry(end.state, c) !== 'Russia');
      assert.equal(earned.includes(club), qualified);
    }
    s = reopen(cm.startNextSeason(end.state));
    if (!legacy && year === 2024) leaguePhase(s, qualified, holder);
  }
  if (legacy) assert.equal(cm.worldUclView(s)?.format, 'g8');
}

// Branch off a midseason save. A job change should never create a second
// draw or lose the completed matchdays, even when the new club is in it.
function testMove(s) {
  const draw = s.worldComps.ucl;
  const league = cm.ERA_LEAGUES[s.eraId].find(l => !l.clubs.includes(s.clubName) && l.clubs.some(c => draw.clubs.includes(c)));
  const club = league.clubs.find(c => draw.clubs.includes(c));
  const open = { club, league: league.id, tier: 3, season: s.season, week: s.week, matchesLeft: 0, roll: 0, status: 'accepted' };
  const joined = cm.joinClubNow({ ...s, jobHunt: { open, cooldowns: [], sentSeason: s.season, sent: 1, summerMove: null } });
  assert.ok(joined);
  const restored = reopen(joined);
  assert.equal(restored.clubName, club);
  assert.equal(restored.europeanSeasonRules, true);
  assert.equal(restored.uclGroup, null);
  assert.equal(cm.worldUclView(restored).format, 'l36');
  assert.deepEqual(restored.worldComps.ucl.clubs, draw.clubs);
  assert.deepEqual(restored.worldComps.ucl.fx, draw.fx);
  assert.deepEqual(cm.evalWorldUcl(restored, 4), cm.evalWorldUcl(s, 4));
  assert.ok(cm.worldUclNightsDone(restored) >= 4);
  console.log('Midseason draw preserved', s.clubName, 'to', club);
}

function checkRecordedDraw(earlier, later) {
  const known = new Map(later.nights.flatMap(n => n.fixtures.map(f => [n.id + '|' + f.home + '|' + f.away, f])));
  let count = 0;
  for (const night of earlier.nights) {
    for (const fixture of night.fixtures) {
      const key = night.id + '|' + fixture.home + '|' + fixture.away;
      assert.ok(known.has(key), 'Lost pairing ' + key);
      if (fixture.homeGoals === null) continue;
      assert.deepEqual(known.get(key), fixture, 'Replayed ' + key);
      count++;
    }
  }
  for (const tie of earlier.ties) {
    const held = later.ties.find(t => t.round === tie.round && t.slot === tie.slot);
    assert.ok(held);
    for (const key of ['home', 'away', 'leg1', 'leg2', 'agg', 'winner', 'pens', 'aet', 'byAwayGoals']) {
      if (tie[key] !== undefined) assert.deepEqual(held[key], tie[key], tie.round + ' changed ' + key);
    }
  }
  return count;
}

function checkScorerTotals(state) {
  const race = cm.championsLeagueScorerRace(state);
  assert.notEqual(race.status, 'unavailable', 'A transfer lost the scorer race');
  const goals = cm.worldUclView(state).nights.flatMap(n => n.fixtures)
    .reduce((sum, fixture) => sum + (fixture.homeGoals ?? 0) + (fixture.awayGoals ?? 0), 0);
  assert.equal(race.rows.reduce((sum, r) => sum + r.goals, race.unresolved + race.ownGoals), goals);
}

function testGroupMove(s, entrant) {
  const view = cm.worldUclView(s);
  const other = cm.ERA_LEAGUES[s.eraId].find(l => !l.clubs.includes(s.clubName) && l.euro
    && l.clubs.some(name => view.clubs.includes(name) === entrant));
  const club = other.clubs.find(name => view.clubs.includes(name) === entrant);
  const open = { club, league: other.id, tier: 3, season: s.season, week: s.week, matchesLeft: 0, roll: 0, status: 'accepted' };
  const original = JSON.stringify(s);
  const race = cm.championsLeagueScorerRace(s);
  const joined = cm.joinClubNow({ ...s, jobHunt: { open, cooldowns: [], sentSeason: s.season, sent: 1, summerMove: null } });
  assert.ok(joined, club);
  assert.equal(JSON.stringify(s), original, 'Taking a job changed the source career');
  const restored = reopen(joined);
  assert.equal(restored.clubName, club);
  assert.equal(cm.hasHistoricalGroupField(restored), true);
  const after = cm.worldUclView(restored);
  assert.equal(after.mode, entrant ? 'in' : 'watching');
  const membership = v => v.groups.map(g => g.rows.map(r => r.club).sort().join('|')).sort();
  assert.deepEqual(membership(after), membership(view));
  assert.equal(after.standIn, undefined);
  assert.equal(after.eraField, false);
  const nights = v => v.nights.filter(n => n.stage === 'md');
  const schedule = v => nights(v).map(n => n.fixtures.map(f => f.home + '|' + f.away).sort());
  const results = v => nights(v).slice(0, view.nightsDone).flatMap(n => n.fixtures.map(f =>
    [f.home, f.away, f.homeGoals, f.awayGoals])).sort();
  const tables = v => v.groups.map(g => [g.letter, g.rows.map(t => [t.club, t.w, t.d, t.l, t.gf, t.ga])]);
  assert.equal(after.nightsDone, view.nightsDone);
  assert.equal(results(view).length, 16 * Math.min(6, view.nightsDone));
  const count = checkRecordedDraw(view, after);
  assert.ok(count >= results(view).length);
  assert.deepEqual(schedule(after), schedule(view), 'All six matchdays must retain their original home teams');
  assert.deepEqual(results(after), results(view), 'An accepted appointment must never redraw past scores');
  assert.deepEqual(tables(after), tables(view), 'Group letters, table totals and ordering must survive the switch');
  const credited = cm.championsLeagueScorerRace(restored);
  const recorded = after.nights.flatMap(n => n.fixtures).filter(f => f.homeGoals !== null).length;
  if (recorded === count) {
    assert.deepEqual(credited, race, 'Changing clubs cannot award goals twice');
  } else {
    assert.ok(recorded > count && s.uclGroup && [7, 9, 11].includes(view.nightsDone));
    for (const row of race.rows) assert.ok(credited.rows.find(r => r.id === row.id)?.goals >= row.goals);
  }
  checkScorerTotals(restored);
  for (const n of nights(after).slice(after.nightsDone)) {
    for (const f of n.fixtures) assert.ok(f.homeGoals === null && f.awayGoals === null);
  }
  if (cm.worldYear(s) === 2022 && s.clubName === 'Real Madrid' && view.nightsDone === 4) movedSamples.push(structuredClone(restored));
  let end = restored;
  for (let i = 0; i < 160 && end.week < end.calendar.length; i++) {
    end = cm.playNextEntry(end, { skipHalftime: true, noCoach: true }).state;
  }
  assert.equal(end.week, end.calendar.length);
  const final = reopen(end);
  checkGroupFinal(final);
  checkScorerTotals(final);
  const played = cm.worldUclView(final);
  checkRecordedDraw(after, played);
  assert.deepEqual(schedule(played), schedule(view));
  assert.deepEqual(results(played), results(view));
  assert.equal(played.winner, cm.uclHolderOf(final));
  console.log(cm.worldYear(s), 'group membership preserved', s.clubName, 'to', club, after.mode,
    'night', view.nightsDone, count, 'scores kept and all 96 games settled once, winner', played.winner);
}

async function checkScreens() {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  assert.equal(samples.length, 2);
  assert.equal(groupSamples.length, 2);
  const browser = await chromium.launch({ timeout: 150000 });
  try {
    assert.equal(movedSamples.length, 2);
    for (const width of [320, 1366]) for (const career of [...groupSamples, ...movedSamples, ...samples]) {
      const view = cm.worldUclView(career);
      const context = await browser.newContext({ viewport: { width, height: 850 }, reducedMotion: 'reduce',
        hasTouch: width < 500, serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: cm.SAVE_KEY, value: JSON.stringify(career) },
        ] }] } });
      await context.route('**/*', route => route.request().method() === 'GET' && new URL(route.request().url()).origin === origin
        ? route.continue() : route.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(60000);
      const errors = [];
      page.on('pageerror', err => errors.push(String(err)));
      const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), cm.SAVE_KEY);
      const press = async node => {
        await node.waitFor();
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (width < 500) await node.tap(); else await node.press('Enter');
      };
      const resume = async () => {
        await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
        await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
        await page.getByTestId('cm-show-slots').waitFor();
      };
      const europe = async () => {
        await press(page.locator('[data-cm-hub-tiles]').getByRole('button', { name: /\bCups\b/ }));
        const ucl = page.locator('[data-cm-world-tile="ucl"]');
        await ucl.waitFor();
        assert.equal(await page.locator('[data-cm-world-tile="uel"]').count(), 0);
        await press(ucl);
      };
      const inspect = async (region, tag) => {
        await region.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Page overflow');
        assert(await region.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'Panel overflow');
        if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + tag + '-' + width + '.png', animations: 'disabled' });
      };
      try {
        await resume();
        const before = await read();
        if (view.format === 'g8') {
          assert.equal(cm.worldYear(before), 2022);
          assert.equal(cm.worldUclView(before).nightsDone, 4);
          await europe();
          const screen = page.locator('[data-cm-world-comp="ucl"][data-cm-world-format="g8"]');
          await screen.waitFor();
          assert.equal(await screen.getAttribute('data-cm-world-mode'), view.mode);
          assert.match(await screen.innerText(), /real qualifiers/);
          assert.doesNotMatch(await screen.innerText(), /stand in for|32 clubs from 2020/);
          await press(screen.locator('[data-cm-world-help-toggle]'));
          await screen.getByText(/Russian clubs are out of the draw/).waitFor();
          const prefix = career.handover ? 'takeover-2022-' : 'groups-2022-';
          const mine = career.uclGroup?.inherited?.letter ?? 'A';
          if (career.handover) {
            assert.match(await screen.innerText(), /groups and scores carry over/);
            if (view.mode === 'in') assert.match(await screen.innerText(), new RegExp("You're in Group " + mine));
          }
          await inspect(screen, prefix + view.mode);
          await press(screen.locator('[data-cm-world-tile="table"]'));
          assert.equal(view.groups.length, 8);
          for (const group of view.groups) {
            const control = page.getByRole('button', { name: new RegExp('Group ' + group.letter + '$') });
            await press(control);
            const table = view.mode === 'in'
              ? page.getByText('UCL Group ' + group.letter + ' · MD4/6', { exact:false }).locator('..')
              : page.locator('[data-cm-world-table="4"]');
            await table.locator('button[data-club]').filter({ hasText: group.rows[0].club }).first().waitFor();
            const rows = await table.locator('button[data-club]').evaluateAll(items =>
              items.map(btn => Array.from(btn.children, el => el.textContent)));
            assert.deepEqual(rows, group.rows.map((t, j) => [String(j+1), t.club, String(t.w), String(t.d), String(t.l),
              ...(view.mode === 'in' ? [t.gf + '-' + t.ga] : []),
              (t.gf > t.ga ? '+' : '') + (t.gf - t.ga), String(t.pts)]));
            if (group.letter === mine) await inspect(table, prefix + 'table-' + view.mode);
          }
          assert.deepEqual(await read(), before);
          assert.deepEqual(errors, []);
          console.log(width, career.clubName, view.mode, '2022 all 8 group tables and saved draw matched');
          continue;
        }
        assert.equal(cm.worldYear(before), 2024);
        assert.equal(cm.worldUclNightsDone(before), 4);
        await europe();
        const screen = page.locator('[data-cm-world-comp="ucl"][data-cm-world-format="l36"]');
        await screen.waitFor();
        assert.equal(await screen.getAttribute('data-cm-world-mode'), view.mode);
        assert.match(await screen.innerText(), /The holders qualify/);
        assert.doesNotMatch(await screen.innerText(), /same 32 clubs|stand in for|real 2026-27/);
        await press(screen.locator('[data-cm-world-help-toggle]'));
        await screen.getByText(/one at home and one away against each pot/i).waitFor();
        await inspect(screen, 'phase-' + view.mode);
        await press(screen.locator('[data-cm-world-tile="table"]'));
        const table = page.locator('[data-cm-world-table="36"]');
        await table.waitFor();
        const rows = await table.locator('button[data-club]').evaluateAll(items => items.map(btn =>
          Array.from(btn.children, el => el.textContent)));
        assert.deepEqual(rows, view.table.map((t, i) => [String(i+1), t.club, String(t.w), String(t.d), String(t.l),
          (t.gf > t.ga ? '+' : '') + (t.gf - t.ga), String(t.pts)]));
        await inspect(table, 'standings-' + view.mode);
        assert.deepEqual(await read(), before);
        assert.deepEqual(errors, []);
        console.log(width, career.clubName, view.mode, '36 rows and 4 matchdays matched, storage unchanged');
      } catch (error) {
        console.error(width, errors, (await page.locator('body').innerText()).slice(0, 780));
        throw error;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}

try {
  Date.now = () => 1800000000000;
  await career(2020, 'Real Madrid', true);
  await career(2020, 'Everton');
  assert.equal(samples.length, 2);
  for (const sample of samples) testMove(structuredClone(sample));
  assert.equal(groupSamples.length, 2);
  for (const sample of groupSamples) for (const entrant of [true, false]) {
    testGroupMove(structuredClone(sample), entrant);
  }
  assert.equal(lateSamples.length, 4);
  for (const sample of lateSamples) for (const entrant of [true, false]) {
    testGroupMove(structuredClone(sample), entrant);
  }
  assert.equal(knockoutSamples.length, 14);
  for (const sample of knockoutSamples) for (const entrant of [true, false]) {
    testGroupMove(structuredClone(sample), entrant);
  }
  if (process.argv.includes('--browser')) await checkScreens();
  await career(2020, 'Real Madrid', true, true);
  await career(2015, 'Arsenal');
  await career(2010, 'Barcelona');
  await career(2005, 'Liverpool');
  console.log('Historical league phases and unchanged older saves passed');
} finally {
  Date.now = now;
  Math.random = random;
}
