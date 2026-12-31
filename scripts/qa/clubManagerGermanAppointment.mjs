import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { checkDeparture, checkOldRecords, checkRunIn, creditCheck } from './clubManagerGermanCredits.mjs';

const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(), contents: `
    export { bookFits, bookRows } from './src/lib/clubManagerLeagueBook';
    export { recordedLeaguePlayers } from './src/lib/clubManagerLeagueBoards';
    export * from './src/lib/clubManager';
    export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
    export { germanOfferRecord } from './src/lib/clubManagerGermanAppointment';
    export { joinClubNow } from './src/lib/clubManagerCalendar';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

function reload(state) {
  const raw = JSON.stringify(cm.trimCareer(state));
  const held = JSON.parse(raw);
  const next = cm.loadCareer(raw);
  assert.ok(next, 'Unreadable season ' + state.season + ', week ' + state.week);
  assert.deepEqual(next.table, held.table);
  assert.deepEqual(next.leagueOverrides, held.leagueOverrides);
  assert.deepEqual(next.pairResults, held.pairResults);
  assert.deepEqual(next.bundesligaPlayoff, held.bundesligaPlayoff);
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

async function start(year, club, seed) {
  const era = 'era' + year;
  await cm.ensureEraRosters(era);
  Math.random = cm.keyedRng(seed);
  const opening = cm.startCareer(club, era, undefined, undefined, undefined, undefined, {
    historicalGermanTier: 1, historicalGermanPyramid: 1, historicalMatchdayCover: 1,
    historicUclField: true, europeanSeasonRules: true, ...rules,
  });
  assert.equal(opening.historicalGermanPyramid, 1);
  assert.equal(opening.historicalGermanOpening, 1);
  return cm.turnOnNoSack(kickoff(opening));
}

function play(state, stop = () => false) {
  for (let n = 0; n < 180 && state.week < state.calendar.length && !state.sacked && !stop(state); n++) {
    state = cm.playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
  }
  return state;
}

const getLeague = (s, id) => cm.careerLeagueOf(s).id === id ? s.table : s.world?.[id]?.table;
function stateOf(s) {
  const field = cm.worldLeagueDefs(s);
  return Object.fromEntries(field.map(l => [l.id, { table: getLeague(s, l.id), results: s.pairResults?.[l.id] }]));
}
function apply(s, name) {
  const prev = Math.random, rolls = [.4, .001];
  let sent;
  try {
    Math.random = () => rolls.shift() ?? prev();
    sent = cm.applyForJob(reload(s), name);
  } finally { Math.random = prev; }
  assert.equal(sent?.jobHunt?.open?.status, 'pending');
  const ans = reload(play(reload(sent), x => x.jobHunt?.open?.status !== 'pending'));
  assert.equal(ans.jobHunt.open.status, 'accepted'); return ans;
}
function ties(state) {
  return state.cupBracket.map(t => ({ ...t, mine: false }));
}

function corruption(answered, name, id) {
  const other = Object.keys(answered.leagueOverrides).find(key => key !== id);
  for (const change of [
    s => { delete s.pairResults[id][Object.keys(s.pairResults[id])[0]]; },
    s => { Object.values(s.pairResults[other])[0][0]++; },
    s => { s.table[0].pts++; },
    s => { s.cupBracket[0].homeGoals = null; },
    s => { s.cupBracket[0].winner = 'Arsenal'; },
  ]) {
    const broken = structuredClone(answered);
    change(broken);
    const original = JSON.stringify(broken);
    assert.equal(cm.germanOfferRecord(broken, name), null);
    assert.equal(cm.joinClubNow(broken), null);
    assert.equal(JSON.stringify(broken), original);
  }
}

function accept(answered, id) {
  const was = stateOf(answered);
  const name = answered.jobHunt.open.club;
  const rounds = answered.calendar.slice(0, answered.week).filter(e => e.type === 'league').length;
  const offer = cm.germanOfferRecord(answered, name);
  const row = was[id].table.find(r => r.club === name);
  assert.equal(offer.games, rounds);
  assert.equal(offer.points, row.pts);
  const saved = JSON.stringify(answered);
  cm.registerLeagueOverrides(null);
  const raw = cm.joinClubNow(answered);
  assert.ok(raw, name);
  assert.equal(JSON.stringify(answered), saved);
  const now = reload(raw);
  creditCheck(cm, answered, now, offer);
  const rows = stateOf(now);
  assert.deepEqual(rows, was, name);
  assert.deepEqual(now.leagueOverrides, answered.leagueOverrides);
  assert.equal(now.handover.played, rounds);
  assert.equal(cm.careerLeagueOf(now).id, id);
  assert.equal(now.worldSeed, answered.worldSeed);
  assert.equal(now.clubName, name);
  assert.deepEqual(ties(now), ties(answered));
  assert.deepEqual(now.domesticCupScorers, answered.domesticCupScorers);
  const myTies = now.cupBracket.filter(t => t.home === name || t.away === name);
  assert.deepEqual(now.cupBracket.filter(t => t.mine), myTies);
  const recorded = myTies.filter(t => t.winner);
  const cupGames = now.resultLog.filter(e => e.competition === 'cup');
  if (now.cupRound === 'SF') checkTournament(now, 'cup');
  assert.equal(cupGames.length, recorded.length);
  for (const tie of recorded) {
    const game = cupGames.find(g => now.calendar[g.week].cupRound === tie.round);
    assert.equal(game.opp, tie.home === name ? tie.away : tie.home);
    assert.equal(game.res, tie.winner === name ? 'W' : 'L');
    assert.equal(game.score, tie.home === name ? tie.homeGoals + '-' + tie.awayGoals : tie.awayGoals + '-' + tie.homeGoals);
  }
  const games = now.resultLog.filter(e => e.competition === 'league');
  assert.equal(games.length, rounds);
  for (const g of games) {
    const [a, b] = was[id].results[g.home ? name + '|' + g.opp : g.opp + '|' + name];
    assert.equal(g.score, g.home ? a + '-' + b : b + '-' + a);
  }
  console.log('Joined', now.startYear, name, offer, 'cup', now.cupRound, 'penalties', recorded.some(t => t.pens));
  return now;
}

function finish(now) {
  const name = now.clubName;
  let playing = now;
  for (let i = 0; i < 180 && playing.week < playing.calendar.length; i++) {
    const tie = playing.cupBracket.find(t => t.mine && !t.winner);
    if (tie) {
      const fixture = playing.calendar.find(e => e.cupRound === tie.round);
      const preview = cm.fixtureFor(playing, fixture);
      assert.equal(preview.home, tie.round === 'F' ? null : tie.home === name);
      assert.equal(preview.opponent, tie.home === name ? tie.away : tie.home);
    }
    playing = cm.playNextEntry(playing, { skipHalftime: true, noCoach: true }).state;
  }
  const next = reload(playing);
  assert.equal(next.week, next.calendar.length);
  checkRunIn(cm, now, next);
  assert.equal(next.cupBracket.length, 15);
  for (const tie of now.cupBracket.filter(t => t.winner)) {
    assert.deepEqual(next.cupBracket.find(t => t.slot === tie.slot && t.round === tie.round), tie);
  }
  assert.ok(next.cupBracket.every(t => t.winner));
  assert.ok(cm.historicGermanRace(next), name + ' cannot finish');
  for (const league of Object.keys(now.leagueOverrides)) {
    const final = next.pairResults[league];
    assert.equal(Object.keys(final).length, 306);
    for (const [k, res] of Object.entries(now.pairResults[league])) assert.deepEqual(final[k], res, k);
  }
  const following = reload(nextSummer(reload(cm.finishSeason(next).state)));
  assert.equal(following.season, now.season + 1);
  for (const l of Object.values(following.world)) {
    assert.equal(l.fixtureClubs, undefined);
    assert.equal(l.recordedBook, undefined);
  }
  console.log('Completed', now.startYear, name);
}

async function audit() {
  let moves = 0, controls = 0;
  for (const [year, club] of [[2005, '1860 München'], [2010, '1860 München'], [2015, '1860 München'], [2020, 'Hamburg']]) {
    const lower = 'zweite' + year, top = 'bundesliga' + year;
    const startJob = () => start(year, club, 'history|' + year);
    const before = reload(play(await startJob(), x => cm.myLeagueMatchesLeft(x) <= 22));
    for (const id of [lower, top]) {
      Math.random = cm.keyedRng('takeover|' + id);
      const name = cm.applyTargets(before).find(x => x.leagueId === id && x.club !== club).club;
      const answered = apply(before, name);
      const now = accept(answered, id);
      finish(now);
      moves++;
      corruption(answered, name, id);
      controls += 5;
      if (id === lower) checkDeparture(cm, reload, answered);
      if (id === top) {
        checkOldRecords(cm, reload, answered, id);
        Math.random = cm.keyedRng('return|' + year);
        const target = cm.applyTargets(now).find(x => x.leagueId === lower && x.club !== club);
        const second = accept(apply(now, target.club), lower);
        finish(second);
        moves++;
      }
    }
    const semis = reload(play(await startJob(), x => x.cupBracket.some(t => t.round === 'SF')));
    const remaining = semis.cupBracket.filter(t => t.round === 'SF').flatMap(t => [t.away, t.home]).filter(name => name !== club);
    assert.ok(remaining.length >= 3);
    for (const name of remaining.slice(0, 2)) {
      const id = cm.applyTargets(semis).find(x => x.club === name).leagueId;
      Math.random = cm.keyedRng('takeover|' + name);
      const now = accept(apply(semis, name), id);
      assert.equal(now.cupRound, 'SF');
      finish(now);
      moves++;
    }
  }
  assert.equal(moves, 20);
  assert.equal(controls, 40);
  console.log({ moves, controls });
}

function checkTournament(s, key) {
  const race = key === 'cup' ? cm.domesticCupScorerRace(s) : cm.championsLeagueScorerRace(s);
  const players = race.rows.filter(r => r.club === s.clubName);
  assert.ok(players.length > 0, s.clubName);
  for (const record of players) {
    const player = s.squad.find(p => p.name === record.name);
    assert.equal(player?.comp?.[key]?.goals, record.goals, record.name);
  }
  console.log('Cup goals', s.startYear, s.clubName, key, players.length, players.reduce((n, r) => n + r.goals, 0));
}

function watchedGroups(state) {
  const tournament = cm.evalWorldUcl(state);
  assert.equal(tournament.f, 'g8');
  assert.ok(tournament.nightsDone >= 6);
  const scores = Object.fromEntries(tournament.nights.slice(0, 6).flatMap(night =>
    night.fixtures.map(game => [game.home + '|' + game.away, [game.hg, game.ag]])));
  assert.equal(Object.keys(scores).length, 96);
  return scores;
}

// A club in the second division watches Europe. A move to Bayern should
// make the watched tournament playable without drawing it a second time.
async function europeanMoves() {
  const neutral = rows => rows.map(tie => ({ ...tie, mine: false }));
  for (const year of [2005, 2010, 2015, 2020]) {
    const club = year === 2020 ? 'Hamburg' : '1860 München';
    const league = 'bundesliga' + year;
    const opening = await start(year, club, 'history|' + year);
    const ready = reload(play(opening, c => cm.myLeagueMatchesLeft(c) <= 22));
    const draw = ready.worldComps.ucl;
    assert.ok(draw.clubs.includes('Bayern Munich'));
    Math.random = cm.keyedRng('takeover|' + league);
    const answered = apply(ready, 'Bayern Munich');
    const scores = watchedGroups(answered);
    const original = cm.groupHistoryAtMove(answered, 'Bayern Munich');
    assert.equal(original.bracket.length, 8);
    const bayern = accept(answered, league);
    assert.deepEqual(bayern.pairResults.uclGroups, scores);
    checkTournament(bayern, 'ucl');
    const games = bayern.resultLog.filter(r => r.competition === 'uclGroup');
    assert.equal(games.length, 6);
    for (const game of games) {
      const pair = game.home ? [bayern.clubName, game.opp] : [game.opp, bayern.clubName];
      const [home, away] = scores[pair.join('|')];
      assert.equal(game.score, game.home ? home + '-' + away : away + '-' + home);
    }
    assert.equal(bayern.uclGroup.matchday, 6);
    const managed = cm.groupHistoryAtMove(bayern);
    assert.deepEqual(managed.scores, scores);
    assert.deepEqual(managed.clubs, draw.clubs);
    assert.deepEqual(neutral(managed.bracket), neutral(original.bracket));
    const next = cm.applyTargets(bayern).find(t => t.leagueId === 'zweite' + year && t.club !== club);
    const leaving = apply(bayern, next.club);
    const prior = cm.groupHistoryAtMove(leaving, next.club);
    const watching = accept(leaving, next.leagueId);
    assert.ok(!watching.uclGroup);
    assert.deepEqual(watching.worldComps.ucl.clubs, draw.clubs);
    assert.equal(cm.worldUclNightsDone(watching), prior.nights);
    assert.deepEqual(watchedGroups(watching), scores);
    const opponents = ties => ties.filter(t => t.round === 'R16').map(t => [t.home, t.away]);
    assert.deepEqual(opponents(cm.evalWorldUcl(watching).ties), opponents(managed.bracket));
    console.log('Watched and managed', year, club, next.club, prior.nights, 'nights');
    finish(watching);
  }
}

function competitionLog(s) {
  const watched = cm.evalWorldUcl(s);
  return watched.nights.slice(0, watched.nightsDone).flatMap(night => night.fixtures)
    .filter(f => f.home === 'Bayern Munich' || f.away === 'Bayern Munich')
    .map(f => {
      const home = f.home === 'Bayern Munich';
      assert.ok(Number.isInteger(f.hg) && Number.isInteger(f.ag));
      return [home ? f.away : f.home, home, home ? f.hg + '-' + f.ag : f.ag + '-' + f.hg];
    });
}

function clubLog(s) {
  return s.resultLog.filter(g => g.competition === 'uclGroup' || g.competition === 'uclKo')
    .map(g => [g.opp, g.home, g.score]);
}

async function checkEuropeanCalendar() {
  let groups = 0, firstLegs = 0, exits = 0, total = 0;
  for (const year of [2005, 2010, 2015, 2020]) {
    const from = year === 2020 ? 'Hamburg' : '1860 München';
    let ready = await start(year, from, 'history|' + year);
    for (const round of [2, 14, 15, 16, 17, 20, 22, 25]) {
      ready = reload(play(ready, c => cm.myLeagueMatchesLeft(c) <= 34 - round));
      Math.random = cm.keyedRng('takeover|bundesliga' + year);
      // A competing approach must be answered before another application.
      if (ready.approach) {
        assert.equal(cm.jobApplyRefusal(ready, 'Bayern Munich'), 'approach');
        assert.equal(cm.applyForJob(ready, 'Bayern Munich'), null);
        console.log('Declined', year, round, ready.approach.club);
        ready = reload(cm.respondApproach(ready, false));
      }
      assert.equal(cm.jobApplyRefusal(ready, 'Bayern Munich'), null);
      const offer = apply(ready, 'Bayern Munich');
      const expected = competitionLog(offer);
      const old = cm.groupHistoryAtMove(offer, 'Bayern Munich');
      const now = reload(cm.joinClubNow(offer));
      const inherited = cm.groupHistoryAtMove(now);
      assert.deepEqual(clubLog(now), expected);
      assert.equal(inherited.nights, old.nights);
      assert.deepEqual(inherited.scores, old.scores);
      if (inherited.nights < 6) groups++;
      if (inherited.bracket?.some(t => t.mine && t.leg1 && !t.winner)) firstLegs++;
      if (now.uclKoRound === 'out') exits++;
      total++;
      const end = reload(play(now));
      assert.deepEqual(clubLog(end).slice(0, expected.length), expected);
      assert.equal(end.week, end.calendar.length);
      assert.equal(end.uclGroup.matchday, 6);
      assert.equal(end.resultLog.filter(g => g.competition === 'uclGroup').length, 6);
      console.log('Champions League', year, round, inherited.nights, expected.length, clubLog(end).length);
    }
  }
  console.log({ groups, firstLegs, exits, total });
  assert.equal(total, 32);
  assert.ok(groups > 0 && firstLegs > 0 && exits > 0);
}

async function inspectAppointment(recovery = false) {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const { join } = await import('node:path');
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = cm.SAVE_KEY;
  const browser = await chromium.launch({ timeout: 150000 });
  try {
    for (const [year, club, name] of [[2005, '1860 München', 'Hansa Rostock'], [2020, 'Hamburg', 'Bochum']]) {
      if (recovery && year !== 2020) continue;
      Date.now = () => 1800000000000;
      const opening = await start(year, club, 'history|' + year);
      const ready = play(opening, s => year === 2005
        ? s.cupBracket.some(t => t.round === 'SF') : cm.myLeagueMatchesLeft(s) <= 22);
      if (year === 2005) Math.random = cm.keyedRng('takeover|' + name);
      const answered = apply(reload(ready), name);
      const offer = cm.germanOfferRecord(answered, name);
      Math.random = original;
      Date.now = clock;
      if (year === 2005) assert.match(offer.cup, /Semi-final vs 1860 München/);
      if (year === 2020) assert.equal(offer.points, 21);
      for (const width of [320, 1366]) {
        const touch = width === 320;
        const context = await browser.newContext({
          viewport: { width, height: 840 }, hasTouch: touch, reducedMotion: 'reduce',
          serviceWorkers: 'block', storageState: {
            cookies: [], origins: [{
              origin, localStorage: [
                { name: key, value: JSON.stringify(cm.trimCareer(answered)) },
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
          const tile = page.locator('[data-cm-hub-tiles]').getByText(touch ? 'Inbox' : 'Manager', { exact: true });
          await press(tile.locator('xpath=ancestor::button[1]'));
          const preview = page.getByRole('region', { name: 'Season you’ll inherit' });
          await preview.waitFor();
          assert.ok((await preview.innerText()).includes(offer.points + ' pts from ' + offer.games + ' games'));
          assert.ok((await preview.innerText()).includes(offer.cup));
          assert.ok(offer.player);
          assert.ok((await preview.innerText()).includes(offer.player.name));
          assert.ok((await preview.innerText()).includes(offer.player.goals + ' league goal'));
          assert.ok(await preview.evaluate(e => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth + 1));
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          await preview.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          if (!recovery && process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'offer-' + year + '-' + width + '.png') });
          assert.equal((await read()).clubName, club);
          const bytes = () => page.evaluate(k => localStorage.getItem(k), key);
          const joinNow = page.getByRole('button', { name: new RegExp('Join ' + name + ' now') });
          if (recovery && !touch) {
            // Two tabs see the same job. Accept it for summer in the second one.
            const other = await context.newPage();
            other.setDefaultTimeout(60000);
            other.on('pageerror', err => errors.push(err.message));
            await other.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
            await resume(other);
            const manager = other.locator('[data-cm-hub-tiles]').getByText('Manager', { exact: true });
            await press(manager.locator('xpath=ancestor::button[1]'));
            await press(other.getByRole('button', { name: /Join in the summer/ }));
            await other.waitForFunction(([k, c]) => JSON.parse(localStorage.getItem(k))?.jobHunt?.summerMove?.club === c, [key, name]);
            const summer = await other.evaluate(k => localStorage.getItem(k), key);
            assert.equal(JSON.parse(summer).clubName, club);
            assert.deepEqual(stateOf(JSON.parse(summer)), stateOf(answered));
            await page.bringToFront();
            const notice = page.getByTestId('save-moved-notice');
            await notice.waitFor();
            assert.match(await notice.innerText(), /career moved on in another tab/);
            // The old button is still mounted but cannot be focused or activated.
            const stale = page.locator('button').filter({ hasText: 'Join ' + name + ' now' });
            assert.ok(await stale.evaluate(el => {
              el.focus();
              return el.closest('[inert]') !== null && document.activeElement !== el;
            }));
            assert.equal(await bytes(), summer);
            await Promise.all([
              page.waitForEvent('domcontentloaded'),
              press(notice.getByRole('button', { name: 'Reload', exact: true })),
            ]);
            await resume();
            const restored = await read();
            assert.equal(restored.jobHunt.summerMove.club, name);
            assert.equal(restored.clubName, club);
            assert.deepEqual(stateOf(restored), stateOf(answered));
            assert.deepEqual(errors, []);
            console.log('Second tab kept the summer move', width, club, name);
            continue;
          }
          if (recovery) {
            const prior = await bytes();
            await page.evaluate(k => {
              const write = Storage.prototype.setItem;
              window.restoreCareerWrites = () => { Storage.prototype.setItem = write; };
              Storage.prototype.setItem = function (key, value) {
                if (key === k) throw new DOMException('Storage full', 'QuotaExceededError');
                return write.call(this, key, value);
              };
            }, key);
            await press(joinNow);
            const warning = page.getByTestId('cm-save-failed');
            await warning.waitFor();
            assert.equal(await bytes(), prior);
            assert.equal((await read()).jobHunt.open.club, name);
            await page.evaluate(() => window.restoreCareerWrites());
            await press(warning.getByRole('button', { name: 'Retry saving' }));
            await warning.waitFor({ state: 'detached' });
            console.log('Refused save and retried', width, club, name);
          } else await press(joinNow);
          await page.waitForFunction(([k, c]) => JSON.parse(localStorage.getItem(k))?.clubName === c, [key, name]);
          const after = await read();
          assert.deepEqual(stateOf(after), stateOf(answered));
          creditCheck(cm, answered, after, offer);
          assert.deepEqual(ties(after), ties(answered));
          assert.deepEqual(after.domesticCupScorers, answered.domesticCupScorers);
          assert.equal(after.handover.played, offer.games);
          assert.equal(after.table.find(t => t.club === name).pts, offer.points);
          await page.reload({ waitUntil: 'domcontentloaded' });
          await resume();
          await press(page.getByRole('tab', { name: 'Table', exact: true }));
          await page.getByRole('region', { name: 'German promotion race' }).waitFor();
          const saved = await read();
          assert.equal(saved.clubName, name);
          assert.equal(saved.jobHunt.open, null);
          assert.deepEqual(saved.pairResults, after.pairResults);
          assert.deepEqual(saved.cupBracket, after.cupBracket);
          creditCheck(cm, answered, saved, offer);
          assert.deepEqual(errors, []);
          console.log('Accepted, reloaded', width, club, name, offer, JSON.stringify(saved).length);
        } catch (e) {
          console.log('Offer check failed', width, errors, (await page.locator('body').innerText()).slice(0, 950));
          throw e;
        } finally { await context.close(); }
      }
    }
  } finally { await browser.close(); }
}

const original = Math.random, clock = Date.now;
try {
  Date.now = () => 1800000000000;
  if (process.argv.includes('--browser')) await inspectAppointment();
  else if (process.argv.includes('--recovery')) await inspectAppointment(true);
  else if (process.argv.includes('--european-calendar')) await checkEuropeanCalendar();
  else {
    await audit();
    await europeanMoves();
  }
} catch (error) {
  console.error(error.message.slice(0, 640), String(error.stack).split('\n').map(l => l.length < 300 ? l : l.slice(0, 60) + '...' + l.slice(-44)).slice(0, 10));
  process.exitCode = 1;
} finally {
  Math.random = original;
  Date.now = clock;
}
