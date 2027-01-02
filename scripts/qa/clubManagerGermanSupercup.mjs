import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(), contents: `
    export { superCupView } from './src/lib/clubManagerWorldView';
    export { germanOpeningEdition } from './src/data/soccerGermanSupercup';
    export { isoDate } from './src/lib/calDate';
    export { entryDatesOf, seasonDays, fixtureAdjustments, joinClubNow } from './src/lib/clubManagerCalendar';
    export * from './src/lib/clubManager';
    export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

function reload(state) {
  const raw = JSON.stringify(cm.trimCareer(state));
  const input = JSON.parse(raw);
  const next = cm.loadCareer(raw);
  assert.ok(next, 'Unreadable season ' + state.season + ', week ' + state.week);
  assert.deepEqual(next.table, input.table);
  assert.deepEqual(next.leagueOverrides, input.leagueOverrides);
  assert.deepEqual(next.pairResults, input.pairResults);
  assert.deepEqual(next.bundesligaPlayoff, input.bundesligaPlayoff);
  return next;
}

const rules = {
  europeanAccess: 2, europeanKnockoutRules: 1, europeanVisitorScorers: 1,
  marketFit: true, inSeasonRatings: true, worldRatingTiming: true,
};
function kickoff(s) {
  return cm.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
}
function nextSummer(s) {
  return kickoff(cm.startNextSeason(s));
}

function play(state) {
  for (let n = 0; n < 180 && state.week < state.calendar.length && !state.sacked; n++) {
    state = cm.playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
  }
  return state;
}

async function open(year, name) {
  const era = 'era' + year;
  await cm.ensureEraRosters(era);
  Math.random = cm.keyedRng('first-german|' + year + '|' + name);
  const state = cm.startCareer(name, era, undefined, undefined, undefined, undefined, {
    historicalGermanTier: 1, historicalGermanPyramid: 1, historicalGermanSeasons: 1, historicalMatchdayCover: 1,
    historicUclField: true, europeanSeasonRules: true, ...rules,
  });
  return cm.turnOnNoSack(kickoff(state));
}
const games = [];
const awayWins = [];
const totals = { years: 0, results: 0, participants: 0, doubles: 0, medals: 0, shootouts: 0, lower: 0, reloads: 0 };
const realTime = Date.now, realRandom = Math.random;
const clubs = ['Bayern Munich', 'Borussia Dortmund'];
const medals = state => state.trophies.filter(t => t.season === state.season && t.name === 'German Supercup');
const matches = state => (state.resultLog ?? []).filter(r => r.competition === 'oneOff');
const calendar = state => state.calendar.filter(e => e.night?.k === 'dsc');
function resume(state) {
  const saved = reload(state);
  assert.deepEqual(saved.worldComps?.dsc, JSON.parse(JSON.stringify(state.worldComps ?? {})).dsc);
  assert.deepEqual(saved.calendar, JSON.parse(JSON.stringify(state.calendar)));
  assert.deepEqual(cm.superCupView(saved), cm.superCupView(state));
  assert.deepEqual(medals(saved), medals(state));
  totals.reloads++;
  return saved;
}
function advance(state) {
  const next = cm.playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
  assert.ok(next.week > state.week && !next.sacked);
  return next;
}
async function september() {
  for (const club of [...clubs, 'Werder Bremen', 'St. Pauli']) {
    const participant = clubs.includes(club);
    let s = resume(await open(2020, club));
    const view = cm.superCupView(s);
    const dates = cm.entryDatesOf(s).map(cm.isoDate);
    assert.equal(dates[0], '2020-09-19');
    assert.equal(dates[s.calendar.findIndex(e => e.type === 'uclGroup')], '2020-10-07');
    assert.equal(cm.isoDate(view.matches[0].date), '2020-09-30');
    assert.equal(view.matches[0].home, clubs[0]);
    assert.equal(view.matches[0].away, clubs[1]);
    assert.equal(view.ground, 'Played at Allianz Arena.');
    assert.equal(view.winner, undefined);
    assert.equal(calendar(s).length, +participant);
    assert.equal(s.windowWeeksLeft, 4);
    if (club === 'St. Pauli') games.push([s, 320, 'ahead', 'Allianz Arena', '30 September 2020']);
    for (let i = 0; i < 3; i++) {
      assert.equal(cm.nextFixture(s).competition, 'league');
      assert.equal(cm.oneOffNightsDone(s), 0);
      s = resume(advance(s));
    }
    assert.equal(s.windowWeeksLeft, 1);
    if (participant) {
      assert.equal(cm.nextFixture(s).competition, 'oneOff');
      assert.equal(cm.nextFixture(s).opponent, clubs.find(c => c !== club));
      assert.equal(cm.superCupView(s).winner, undefined);
      assert.equal(medals(s).length, 0);
      s = resume(advance(s));
      assert.equal(s.windowWeeksLeft, 1);
    }
    const changes = cm.fixtureAdjustments(s, cm.seasonDays(s));
    if (participant) {
      assert.equal(changes.length, 1);
      assert.equal(cm.isoDate(changes[0].first.day), '2020-09-30');
      assert.equal(cm.isoDate(changes[0].fixture.date), '2020-10-07');
      assert.equal(changes[0].reservedFor, 'German Supercup');
    } else assert.equal(changes.length, 0);
    const winner = cm.superCupView(s).winner;
    assert.ok(clubs.includes(winner));
    assert.equal(cm.oneOffNightsDone(s), 1);
    assert.equal(matches(s).length, +participant);
    assert.equal(medals(s).length, +(winner === club));
    if (club === clubs[1]) games.push([s, 1366, 'done', 'Allianz Arena', '30 September 2020']);
    assert.equal(cm.nextFixture(s).competition, 'league');
    s = resume(advance(s));
    assert.equal(s.windowWeeksLeft, 0);
    assert.equal(matches(s).length, +participant);
    assert.equal(cm.superCupView(s).winner, winner);
    console.log('September', club, participant ? 'managed' : 'followed', winner, dates[0]);
  }
}

async function journey(start, end) {
  let s = resume(await open(start, 'Bayern Munich'));
  let earned;
  for (let year = start; year <= end; year++) {
    assert.equal(s.startYear + s.season - 1, year);
    assert.equal(s.historicalGermanSeasons, 1);
    const slice = s.worldComps?.dsc, row = cm.oneOffRowOf(s);
    const view = cm.superCupView(s);
    const record = cm.germanOpeningEdition(year);
    assert.equal(s.calendar.filter(e => e.type === 'league').length, 34);
    if (year < 2010) {
      assert.equal(row, null);
      assert.equal(slice, undefined);
      assert.equal(calendar(s).length, 0);
      if (year === 2009) games.push([s, 320, 'stub', 'returns in 2010', 'unofficial']);
    } else if (year === start && start !== 2020) {
      assert.equal(slice.skip, 'seasonOne');
      assert.equal(calendar(s).length, 0);
    } else {
      const expected = earned?.clubs ?? clubs;
      assert.deepEqual(slice.clubs, expected, 'draw ' + year);
      assert.equal(!!slice.dbl, earned?.doubled ?? true);
      const mine = expected.includes(s.clubName);
      assert.equal(calendar(s).length, +mine);
      assert.equal(row.venue, record?.venue ?? 'c');
      assert.equal(row.decider, 'pens');
      const home = row.venue === 'w' ? 1 : 0;
      assert.equal(view.matches[0].home, expected[home]);
      assert.equal(view.matches[0].away, expected[1 - home]);
      if (year === 2020) assert.equal(cm.isoDate(view.matches[0].date), '2020-09-30');
      if (record) {
        const host = home === 0 ? record.champion : record.champion === record.cup ? record.runnerUp : record.cup;
        assert.equal(view.ground, row.venue === 'n' || host === expected[home]
          ? 'Played at ' + record.ground + '.' : "At " + expected[home] + "'s ground.");
      }
      if (year === 2010) games.push([s, 1366, 'done', 'Impuls Arena', '7 August 2010']);
      totals.doubles += +!!slice.dbl;
      totals.participants += +mine;
      totals.lower += +(earned?.lower ?? false);
      if (mine) assert.equal(view.winner, undefined);
    }
    let played = 0;
    for (let step = 0; step < 180 && s.week < s.calendar.length; step++) {
      const fx = cm.nextFixture(s);
      if (fx.competition === 'oneOff') {
        s = resume(s);
        assert.equal(matches(s).length, 0);
        const left = s.windowWeeksLeft;
        s = resume(advance(s));
        assert.equal(s.windowWeeksLeft, left);
        assert.equal(matches(s).length, 1);
        played++;
      } else s = advance(s);
    }
    assert.equal(s.week, s.calendar.length);
    const final = cm.superCupView(s);
    if (slice?.clubs) {
      assert.equal(played, +view.mine);
      assert.equal(final.matches.length, 1);
      const m = final.matches[0];
      assert.ok(slice.clubs.includes(m.winner) && m.winner === final.winner);
      assert.equal(!!m.pens, m.homeGoals === m.awayGoals);
      assert.ok(!m.aet);
      assert.equal(medals(s).length, +(m.winner === s.clubName));
      if (medals(s).length) assert.equal(medals(s)[0].minor, true);
      if (view.winner) assert.equal(final.winner, view.winner);
      totals.results++;
      totals.shootouts += +!!m.pens;
      totals.medals += medals(s).length;
    } else {
      assert.equal(played, 0);
      assert.equal(medals(s).length, 0);
    }
    totals.years++;
    const table = cm.oneOffTablesOf(s);
    assert.equal(table.table.length, 18);
    const trophy = s.cupBracket.find(t => t.round === 'F')?.winner;
    assert.ok(trophy && trophy === table.cupWinner);
    const [champion, second] = table.table;
    const doubled = champion === trophy;
    earned = { clubs: [champion, doubled ? second : trophy], doubled, lower: !table.table.includes(trophy) };
    console.log('Closed', start, year, final.winner ?? slice?.skip ?? 'no edition', 'next', earned.clubs.join(' v '));
    if (year < end) s = resume(nextSummer(s));
  }
}

// Run copies of one opening in a single JS process. The gap and the
// intervening intake both used to get into IDs used by match selection.
async function separateSlots() {
  const time = Date.now;
  try {
    const start = await open(2005, 'Bayern Munich');
    const bytes = JSON.stringify(cm.trimCareer(start));
    let a = cm.loadCareer(bytes), b = cm.loadCareer(bytes);
    const career = s => ({
      club: s.clubName, worldSeed: s.worldSeed, squad: s.squad, xi: s.xiIds, results: s.pairResults, table: s.table,
      cup: s.cupBracket, world: s.world, euro: s.uclWorld, academy: s.academy, calendar: s.calendar, dsc: s.worldComps?.dsc,
    });
    let elapsed = 0;
    for (let year = 0; year < 6; year++) {
      const run = (s, summer) => {
        Math.random = cm.keyedRng('club-pair|' + year + '|' + summer);
        return reload(summer ? nextSummer(s) : play(s));
      };
      a = run(a, false);
      b = run(b, false);
      assert.deepEqual(career(a), career(b), 'season ' + (year + 2005));
      Date.now = () => 1786302500000 + elapsed;
      elapsed += 100;
      a = run(a, true);
      elapsed += 200;
      b = run(b, true);
      assert.deepEqual(career(a), career(b), 'summer ' + (year + 2006));
      assert.equal(new Set(b.squad.map(p => p.id)).size, b.squad.length);
      if (year === 0) assert.ok(a.squad.some(p => p.isYouth && p.id.startsWith('youth-de-')));
      if (year === 4) assert.ok(a.worldComps?.dsc?.clubs?.length === 2);
    }
    console.log('Paired saves, six seasons and six summers, same players, lineups, results, cups and tables');
  } finally { Date.now = time; }
}

async function liveFinals() {
  let s = await open(2020, 'Bayern Munich');
  for (let i = 0; i < 3; i++) s = advance(s);
  assert.equal(cm.nextFixture(s).competition, 'oneOff');
  const saved = JSON.stringify(cm.trimCareer(s));
  const reached = new Set();
  for (let n = 0; n < 100 && reached.size < 3; n++) {
    Math.random = cm.keyedRng('live-final|' + n);
    const start = cm.playNextEntry(cm.loadCareer(saved));
    assert.equal(start.kind, 'halftime');
    const half = reload(start.state);
    assert.ok(cm.livePenaltyEligible(half));
    half.live.callPenalties = true;
    const both = cm.startSecondHalf(half);
    assert.ok(both && !both.live.et);
    const h = both.live.myGoals + both.live.h2My.length, a = both.live.oppGoals + both.live.h2Opp.length;
    if (h !== a) continue;
    assert.equal(cm.startExtraTime(both), null);
    let called = resume(cm.startLivePenaltyCalls(reload(both)));
    assert.equal(called.live.minute, 90);
    const draw = called.live.penaltyCalls.draw;
    let status = cm.livePenaltyProgress(called);
    for (let j = 0; j < 64 && !status.done; j++) {
      const savedKicks = status.kicks;
      const choice = status.options[0];
      assert.ok(choice && cm.callLivePenalty(called, 'unknown') === null);
      called = resume(cm.callLivePenalty(called, choice.id));
      assert.equal(called.live.penaltyCalls.draw, draw);
      status = cm.livePenaltyProgress(called);
      assert.deepEqual(status.kicks.slice(0, savedKicks.length), savedKicks);
      assert.equal(status.kicks.filter(k => k.side === 'me').at(-1).taker, choice.name);
    }
    assert.ok(status.done);
    const settled = cm.resumeMatch(called, true);
    assert.deepEqual(settled.report.shootout, status.full);
    const after = resume(settled.state);
    const winner = status.mine > status.theirs ? clubs[0] : clubs[1];
    assert.equal(cm.superCupView(after).winner, winner);
    assert.equal(medals(after).length, +(winner === clubs[0]));
    assert.equal(matches(after).length, 1);
    assert.equal(after.windowWeeksLeft, s.windowWeeksLeft);
    assert.equal(cm.superCupView(after).matches[0].pens, true);
    const replay = cm.superCupView(after).matches[0].penalties;
    assert.equal(replay.margin, Math.max(status.mine, status.theirs) + '-' + Math.min(status.mine, status.theirs));
    assert.deepEqual(replay.turns, status.kicks.map(kick => ({
      home: kick.side === 'me', result: kick.result.charAt(0).toUpperCase() + kick.result.slice(1),
      tally: kick.mine + '-' + kick.theirs,
    })));
    const old = structuredClone(after);
    delete old.worldComps.dsc.mine[0].kicks;
    const before = cm.superCupView(resume(old));
    assert.equal(before.winner, winner);
    assert.equal(before.matches[0].penalties, undefined);
    const next = resume(advance(after));
    assert.equal(medals(next).length, medals(after).length);
    assert.equal(matches(next).length, 1);
    if (!reached.has(winner)) {
      const atHome = winner === clubs[0];
      (atHome ? games : awayWins).push([after, atHome ? 320 : 1366, 'done', 'Allianz Arena', replay.margin + ' on penalties']);
    }
    reached.add(winner);
    if (status.kicks.length > 10) reached.add('sudden death');
    console.log('Live', n, h, a, status.kicks.length, status.mine, status.theirs, winner);
  }
  assert.equal(reached.size, 3);
}

async function transfer() {
  const year = 2020;
  const kickoff = await open(year, 'Hamburg');
  let s = kickoff;
  for (const after of [1, 2, 6, 12]) {
    while (cm.myLeagueMatchesLeft(s) > 34 - after) s = advance(s);
    Math.random = cm.keyedRng('takeover|bundesliga2020');
    const target = 'Bayern Munich';
    const previous = Math.random, rolls = [.4, .001];
    Math.random = () => rolls.shift() ?? previous();
    let offered = cm.applyForJob(s, target);
    Math.random = previous;
    assert.equal(offered?.jobHunt?.open?.status, 'pending');
    for (let i = 0; i < 4 && offered.jobHunt.open.status === 'pending'; i++) offered = advance(offered);
    assert.equal(offered.jobHunt.open.status, 'accepted');
    const before = resume(offered);
    const view = cm.superCupView(before);
    const now = resume(cm.joinClubNow(before));
    assert.equal(now.historicalGermanSeasons, 1);
    assert.equal(now.clubName, target);
    assert.equal(medals(now).length, 0);
    assert.equal(calendar(now).length, 0);
    const newView = cm.superCupView(now);
    console.log('Transfer', after, before.week, now.week, view.winner, newView.winner, now.worldComps?.dsc?.skip, newView.matches?.[0]?.date);
    if (view.winner) {
      assert.equal(newView.winner, view.winner);
      assert.deepEqual(now.worldComps.dsc.clubs, before.worldComps.dsc.clubs);
      assert.equal(cm.isoDate(newView.matches[0].date), '2020-09-30');
    } else {
      assert.equal(now.worldComps.dsc.skip, 'joined');
    }
    const next = resume(advance(now));
    assert.equal(medals(next).length, 0);
    assert.equal(cm.superCupView(next).winner, newView.winner);
    assert.equal(matches(next).length, 0);
  }
}

try {
  Date.now = () => 1786302500000;
  await september();
  await liveFinals();
  await transfer();
  await separateSlots();
  for (const [year, club, stadium, score] of [
    [2010, 'Werder Bremen', 'Impuls Arena', 'beat Schalke 04 2-0'],
    [2015, 'Wolfsburg', 'Volkswagen Arena', 'won 5-4 on penalties'],
  ]) {
    const before = resume(await open(year, club));
    const reference = cm.superCupView(before);
    assert.ok(reference.stub.includes(score));
    assert.equal(reference.matches.length, 0);
    assert.equal(reference.mine, year === 2015);
    assert.equal(cm.evalOneOff(before), null);
    assert.equal(medals(before).length, 0);
    games.push([before, 320, 'stub', stadium, score]);
  }
  await journey(2005, 2027);
  await journey(2010, 2012);
  await journey(2015, 2017);
  await journey(2020, 2022);
  assert.equal(totals.years, 32);
  assert.equal(totals.results, 25);
  assert.ok(totals.doubles && totals.lower && totals.participants && totals.shootouts);
  assert.equal(games.length, 7);
  assert.equal(awayWins.length, 1);
  const shootouts = games.concat(awayWins).filter(g => g[4].includes('on penalties'));
  assert.deepEqual(shootouts.filter(g => g[2] === 'stub').map(g => g[4]), ['won 5-4 on penalties']);
  assert.deepEqual(shootouts.filter(g => g[2] === 'done').map(g => g[4]),
    ['8-7 on penalties', '5-4 on penalties']);
  console.log('German manager', totals);
} catch (err) {
  console.error(err.message.slice(0, 600), err.stack.split('\n').slice(-5).map(l => l.slice(0, 154)));
  process.exitCode = 1;
} finally {
  Date.now = realTime;
  Math.random = realRandom;
}
if (!process.exitCode && process.argv.includes('--browser')) await inspect(games.concat(awayWins));

async function inspect(games) {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const { join } = await import('node:path');
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = cm.SAVE_KEY;
  const browser = await chromium.launch({ timeout: 150000 });
  try {
    for (const [state, width, expect, ground, when] of games) {
      const year = state.startYear + state.season - 1;
      const touch = width === 320;
      const context = await browser.newContext({
        viewport: { width, height: 840 }, hasTouch: touch, reducedMotion: 'reduce',
        serviceWorkers: 'block', storageState: {
          cookies: [], origins: [{
            origin, localStorage: [
              { name: key, value: JSON.stringify(cm.trimCareer(state)) },
              { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
            ]
          }]
        }
      });
      await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
        ? r.continue() : r.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(60000);
      const errors = [];
      page.on('pageerror', err => errors.push(err.message));
      const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      const press = async node => {
        await node.waitFor();
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (touch) await node.tap(); else await node.press('Enter');
      };
      const resume = async (tab = page) => {
        await press(tab.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
        await tab.getByTestId('cm-show-slots').waitFor();
      };
      try {
        await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
        await resume();
        await press(page.getByRole('button').filter({ has: page.getByText('Cups', { exact: true }) }));
        await press(page.locator('[data-cm-world-tile="dsc"]'));
        const card = page.locator('[data-cm-super-cup="' + expect + '"]');
        await card.waitFor();
        const content = await card.innerText();
        assert.ok(content.includes(ground) && content.includes(when), content);
        assert.doesNotMatch(content, /keeps its era|apart from 2026/);
        if (expect !== 'stub') {
          const view = cm.superCupView(state);
          for (const { club, why } of view.clubs) assert.ok(content.includes(club) && content.includes(why));
          if (view.winner) assert.ok(content.includes(view.winner + ' won'));
          const penalties = view.matches[0]?.penalties;
          const disclosure = card.locator('[data-cm-cup-kicks]');
          if (penalties) {
            await press(disclosure.locator('summary'));
            const turns = disclosure.getByRole('listitem');
            assert.equal(await turns.count(), penalties.turns.length);
            assert.ok((await turns.last().innerText()).includes(penalties.turns.at(-1).tally));
          } else assert.equal(await disclosure.count(), 0);
        }
        await card.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        assert.ok(await card.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'manager-' + year + '-' + expect + '-' + width + (when.includes('on penalties') ? '-kicks' : '') + '.png') });
        const after = await read();
        assert.deepEqual(after.worldComps?.dsc, JSON.parse(JSON.stringify(state.worldComps ?? {})).dsc);
        assert.deepEqual(after.calendar, JSON.parse(JSON.stringify(state.calendar)));
        assert.equal(after.week, state.week);
        assert.deepEqual(errors, []);
        console.log('Manager cup', year, expect, width, ground, when);
      } catch (error) {
        console.log('Browser failure', year, width, errors, (await page.locator('body').innerText()).slice(0, 1200));
        throw error;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
