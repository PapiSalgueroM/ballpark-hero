// Play both legs on the actual matchday route, including saves between screens.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { earlierRules } from './soccerCareerGermanHistory.mjs';
import { verifyGermanSeason, verifyGermanHistory } from './soccerCareerGermanSeason.mjs';

const bundle = {
  stdin: { resolveDir: process.cwd(), contents: `
    export { readWorldAttempts } from './src/lib/soccerClubWorldAttempts';
    export { clubWorldShootout } from './src/lib/soccerClubWorldCup';
    export { readPokalBracket } from './src/lib/soccerCareerPokal';
    export { scoreGroup, firstStageShape, playFirstStage } from './src/lib/soccerCareerContinental';
    export { simulateNeutralFinal } from './src/lib/soccerCareerDomesticFinal';
    export { readEuropeanFinal } from './src/lib/soccerCareerEuropeanFinal';
    export { playGermanPhase } from './src/lib/soccerCareerGermanPhase';
    export { planGroupScore } from './src/lib/soccerCareerGroupPlan';
    export { keyedRng } from './src/lib/keyedRng';
    export { playerClubPoints } from './src/lib/soccerEuropeanPoints';
    export { germanGroupPath } from './src/lib/soccerCareerGermanGroups';
    export { germanEuropeanDraw } from './src/lib/soccerCareerGermanDraw';
    export * as E from './src/lib/soccerCareerEngine';
    export * as saves from './src/lib/soccerCareerSave';
    export { historicalBundesligaMembers } from './src/lib/soccerCareerHistoricalBundesliga';
    export { clubCupEntry, currentCupClub, playCareerQualifier } from './src/lib/soccerCareerCupEntry';
    export { leaguePathView, germanLegDate, germanLegDay } from './src/lib/soccerEuropeanQualifying';
    export * as league from './src/lib/soccerCareerPlayedLeague';
    export { savedSeasonCompetitions } from './src/lib/soccerSeasonCompetitions';
    export { savedCupSteps, savedCupReplay, runningAggregate, recordedEuropeanFinalTotals } from './src/lib/soccerCareerCupPlayback';
    export { cupCalendar } from './src/lib/soccerSeasonCalendar';
    export { bundesligaCalendar } from './src/lib/soccerBundesligaCalendar';
    export { playedPokalOpening, pokalDateText, pokalWindow } from './src/lib/soccerCareerPokalCalendar';
    export { clubKeyOf } from './src/data/clubRivalries';
    export { playedLeagueFinalOrder } from './src/lib/soccerCareerPlayedLeague';
  ` },
  bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'error',
};
async function loadGame(plugins = []) {
  const { outputFiles } = await build({ ...bundle, plugins });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
}
const game = await loadGame();
const { E, historicalBundesligaMembers, leaguePathView, league, bundesligaCalendar, playedPokalOpening } = game;
const clubs = E.FALLBACK_CLUBS;
const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
const counts = { reads: 0, seasons: 0, matches: 0, legs: 0, ties: 0 };
function checkFinalStats(row, record) {
  const attempts = record.view.shots;
  const us = attempts.filter(([, side]) => side === 0);
  const saves = attempts.filter(([, side, kind]) => side === 1 && kind === 'save').length;
  const goals = us.filter(([, , kind]) => kind === 'goal').length;
  const onTarget = goals + us.filter(([, , kind]) => kind === 'save').length;
  assert.equal(goals, row.clubCupRun.matches.at(-1).goalsFor);
  assert.deepEqual(game.recordedEuropeanFinalTotals(row), { games: 1, shots: us.length, onTarget, goals, saves });
  console.log('Final stats', row.year, attempts.length, us.length, onTarget, goals, saves, record.game.shootout?.kicks.length ?? 0);
}

function seed(x) {
  Math.random = () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296);
}
let historicalSaves = createHash('sha256');
function scenario({ E, saves }, record) {
  const clubs = E.FALLBACK_CLUBS;
  function reload(career) {
    const raw = saves.serializeSoccerCareerSave(career, 1);
    const parsed = saves.parseSoccerCareerSave(raw);
    assert.ok(saves.isSoccerCareerSave(parsed));
    record(raw, parsed);
    return E.repairCareer(parsed);
  }
  function offersFor(start, age, club, calendars) {
    const era = String(start) + '-' + String(start + 4).slice(-2);
    seed(2311597295);
    let state = {
      ...E.initCareer('Jo Fields', 'Germany', 'ST', era, stats, 81, start, clubs, null, 88,
        null, null, club, age === 13 ? 13 : undefined),
      ...calendars,
      growthCurveVersion: 1, historicalLeagueFields: 1, historicalPremier: 1,
      historicalBundesliga: 1, historicalPokalPlayer: 1, historicalPokalPlay: 1,
      historicalPokalKicks: 1, historicalPokalExtraTime: 1, historicalPokalCalendar: 1,
      historicalPokalFrom: 2022, germanLeaguePhaseCalendar: 1, germanOpeningEntry: 1,
      germanOpeningFrom: 2005, historicalBundesligaCalendar: 1, historicalLaLiga: 1, historicalLigue1: 1, europeanAccess: 2,
      ...(start < 2020 && { europeanKnockoutRules: 1 }),
    };
    seed(12309);
    for (let i = age; i < 17; i++) state = reload(E.advanceYouthYear(state, clubs));
    assert.equal(state.phase, 'contract_offer');
    assert.equal(E.nextSeasonYear(state), start + 18 - age);
    return state;
  }

  function sign(club, start, age, calendars) {
    const offers = offersFor(start, age, club, calendars);
    const offer = offers.pendingOffers.find(o => o.club.name === club);
    assert.ok(offer, club);
    seed(12310);
    return reload(E.acceptOffer(offers, offer));
  }
  function begin(signed) {
    seed(1388345438);
    const state = reload(E.advanceProSeason(signed, clubs, true, false, false, true));
    assert.equal(state.phase, 'played_league', signed.currentClub);
    return state;
  }
  return { seed, reload, sign, begin };
}
function historical(raw) {
  historicalSaves.update(raw);
  counts.reads++;
}
const { reload, sign, begin } = scenario(game, historical);

// A new medal can change the next event and the rest of a career. Run the
// complete scenario twice, including every decision and real save reload.
// The original byte and count assertions below still cover the earlier rules.
// Browser checks always exercise the current game.
let previous;
async function both(verify, currentDigest, options = {}) {
  previous ??= await loadGame([earlierRules]);
  const start = counts.reads;
  const play = options.play ?? ((engine, tools, browser) => verify(engine, tools, browser));
  const prior = scenario(previous, (raw, parsed) => {
    historical(raw);
    options.inspect?.(raw, parsed, false);
  });
  await play(previous, prior, false);
  const live = createHash('sha256');
  let reads = 0;
  const tools = scenario(game, (raw, parsed) => {
    live.update(raw);
    options.inspect?.(raw, parsed, true);
    reads++;
    const last = parsed.rival?.lastSeason;
    if (last?.championsLeague) {
      assert.equal(parsed.phone.world.year, last.year);
      assert.equal(parsed.phone.world.ucl, last.club);
    }
    const cup = parsed.seasons.at(-1)?.clubWorldCup;
    cup?.matches.forEach((match, index) => {
      assert.ok(game.readWorldAttempts(cup, index));
      if (match.penalties) assert.ok(game.clubWorldShootout(match));
    });
  });
  await play(game, tools, process.argv.includes('--browser'));
  const digest = live.digest('hex');
  console.log('Current career saves', verify.name, reads, digest);
  assert.equal(reads, options.reads ?? counts.reads - start);
  assert.equal(digest, currentDigest);
}

const read = file => JSON.parse(readFileSync('scripts/data/' + file + '.json'));
const source = read('germanQualifyingLeague');
const domestic = read('germanQualifyingDomesticDates');
const qualifiers = read('germanQualifyingCalendar');
const sha = raw => createHash('sha256').update(JSON.stringify(raw).replace(/[^\x00-\x7f]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4,'0'))).digest('hex');
let moved = 0, cupMoves = 0, checked = 0, late = 0;
for (const field of domestic) {
  const { year } = field;
  const reference = source.find(row => row.year === year);
  const order = historicalBundesligaMembers(year, 'Bayern Munich');
  assert.deepEqual(order, Object.keys(field.clubs), 'Club slots ' + year);
  const members = order.map(club => ({ club, strength: 61 }));
  const player = { position: 'ST', goalShare: 0.2, assistShare: 0.1, appearances: Array(34).fill(null) };
  for (const [club, original] of Object.entries(field.clubs)) {
    const config = { league: 'Bundesliga', year, seed: 7, members, club, player };
    const old = league.openPlayedLeague(config);
    const base = league.openPlayedLeague({ ...config, germanCalendar: 'bundesliga-v1' });
    assert.notEqual(base.edition, old.edition);
    assert.equal(league.readPlayedLeague({ ...base, germanCalendar: undefined }), null);
    assert.equal(league.readPlayedLeague({ ...old, germanCalendar: 'bundesliga-v1' }), null);
    const view = league.playedLeagueView(base);
    const groups = Array.from({ length: 34 }, () => []);
    const ownDates = [];
    for (const { matches } of view.rounds) {
      const own = matches.filter(m => m.home === club || m.away === club);
      assert.equal(own.length, 1);
      ownDates.push(own[0].date);
      for (const match of matches) {
        assert.equal(match.homeGoals, null);
        assert.equal(match.awayGoals, null);
        assert.ok(match.date <= own[0].date && (!ownDates.at(-2) || match.date > ownDates.at(-2)));
        groups[match.sourceRound - 1].push([match.date, match.home, match.away]);
      }
    }
    assert.equal(sha(groups), reference.sha256, year + ' ' + club);
    assert.deepEqual(groups.slice(0, 4).map(round => round.find(([, a, b]) => club === a || club === b)[0]), original.leagueDates);
    assert.deepEqual([...ownDates].sort(), ownDates);
    const cup = playedPokalOpening(base, false);
    assert.deepEqual([cup.date, cup.opponent], [original.cup[0], original.cup.find((n, i) => i && n !== club)]);
    assert.equal(cup.afterLeague, ownDates.filter(day => day < cup.date).length);
    const alternate = league.openPlayedLeague({ ...config, germanCalendar: 'bundesliga-qualifying-v1' });
    const scheduled = bundesligaCalendar(alternate);
    const changed = scheduled.matches.flat().filter(m => m.movedForQualifying);
    const conflict = year === 2013 && ['Freiburg','Bayern Munich'].includes(club);
    assert.equal(changed.length, Number(conflict));
    moved += changed.length;
    if (conflict) {
      assert.equal(changed[0].date, '2013-08-31');
      assert.deepEqual(changed[0].pair.map(i => order[i]), ['Freiburg', 'Bayern Munich']);
      assert.equal(scheduled.matches.flat().filter(m => String(m.pair) === String(changed[0].pair)).length, 1);
    }
    const opener = playedPokalOpening(alternate, false);
    if (opener.movedForQualifying) cupMoves++;
    const q = qualifiers.find(r => r.year === year);
    for (let leg = 1; leg <= 2; leg++) {
      const day = game.germanLegDay(year, leg);
      if (club === q.club) {
        assert.equal(scheduled.dates.filter(d => d < day).length, q.afterLeague.qualifying[leg - 1]);
        assert.equal(opener.afterLeague, q.afterLeague.cup);
        assert.equal(opener.date, q.cup[0]);
      }
      for (const d of [...scheduled.dates, opener.date]) {
        assert.ok(Math.abs(Date.parse(d) - Date.parse(day)) >= 2 * 86400000, [club, d, day].join(' '));
      }
    }
    if (reference.playedOutOfOrder.some(([name]) => name === club)) {
      const own = view.rounds.map(r => r.matches.find(m => m.home === club || m.away === club));
      for (const [name, n, day] of reference.playedOutOfOrder) {
        if (name !== club) continue;
        assert.ok(own.findIndex(m => m.sourceRound === n) > own.findIndex(m => m.sourceRound === n + 1));
        assert.equal(own.find(m => m.sourceRound === n).date, day);
        late++;
      }
    }
    checked++;
  }
}
assert.deepEqual({checked, moved, cupMoves, late}, {checked:234, moved:2, cupMoves:5, late:16});
console.log('Year and club checks', {checked, moved, cupMoves, late});

const bremen = sign('Werder Bremen', 2000, 13);
function alternate(year, club) {
  const previous = { ...bremen.seasons.at(-1), type: 'playing', year: year - 1, club, clubCountry: 'Germany',
    leagueSize: 18, leagueFinish: 4, leagueTitle: false };
  return { ...bremen, age: 23, currentClub: club, seasons: [previous] };
}
function fullSeason(signed, live = false, actions = ['attack', 'contain']) {
  let state = begin(signed);
  const held = state.pendingPlayedLeague;
  const record = held.ledger;
  const { club, year } = record;
  const key = year + ' ' + club;
  assert.equal(record.germanCalendar, 'bundesliga-qualifying-v1', key);
  const damaged = structuredClone(state);
  damaged.pendingPlayedLeague.qualifier.path.calls.push('attack');
  assert.equal(E.readPendingPlayedLeague(damaged), null);
  const history = [];
  const completed = [];
  const expected = game.clubCupEntry(signed, year, game.currentCupClub(signed)).path;
  assert.ok(expected?.german, key);
  const outcome = leaguePathView({ ...expected, calls: actions });
  const reject = action => assert.ok(E.advanceCareerPlayedLeague(state, clubs, action) === state, key + ' accepted ' + action.kind);
  let legs = 0;
  for (let i = 0; i < 140; i++) {
    const view = E.readPendingPlayedLeague(state);
    assert.ok(view, key + ' failed to read ' + i);
    const q = view.qualifier;
    const cup = E.pokalMatchView(state);
    const mine = view.nextOwn;
    let action;
    if (q?.due) {
      assert.equal(cup, null);
      reject({ kind: 'round' });
      reject({ kind: 'next-decision' });
      reject({ kind: 'finish' });
      reject({ kind: 'qualifier', fixture: 'stale', call: 'balance' });
      if (q.review) {
        assert.equal(q.path.calls.length, legs);
        const scores = leaguePathView(q.path).rounds[0][0].legs;
        assert.deepEqual(scores, outcome.rounds[0][0].legs.slice(0, legs));
        action = { kind: 'qualifier-continue', fixture: q.fixture };
      } else {
        const game = leaguePathView(q.path).next;
        assert.equal(game.leg, legs + 1);
        assert.equal(q.leg, legs + 1);
        assert.equal(q.path.calls.length, legs);
        history.push([q.day, game.home, game.away]);
        action = { kind: 'qualifier', fixture: q.fixture, call: actions[legs++] };
        counts.legs++;
      }
    } else if (cup) {
      reject({ kind: 'next-decision' });
      if (q) reject({ kind: 'qualifier', fixture: q.fixture, call: 'attack' });
      if (cup.step === 'ready') {
        if (cup.opening) history.push([cup.opening.date, cup.opponent, club]);
        counts.ties++;
      } else assert.equal(cup.step, 'result');
      action = { kind: 'pokal', fixture: cup.fixture, step: cup.step === 'ready' ? 'sim' : 'confirm' };
    } else if (view.live) {
      const stop = view.live.stop;
      action = stop ? { kind: 'match-call', id: stop.id, choice: 'fast' } : { kind: 'whistle', fixture: view.live.fixture };
    } else if (view.pending) action = { kind: 'goal', id: view.pending.id, choice: 'fast' };
    else if (view.tiebreak) action = { kind: 'tiebreak', id: view.tiebreak.id };
    else if (view.state === 'finished') {
      assert.equal(legs, 2);
      seed(17844);
      action = { kind: 'finish' };
    } else {
      if (q) reject({ kind: 'qualifier', fixture: q.fixture, call: 'contain' });
      if (view.roundsPlayed < 4) history.push([mine.date, mine.home, mine.away]);
      action = live && view.roundsPlayed < 4 ? { kind: 'kickoff', fixture: mine.id }
        : { kind: view.roundsPlayed < 4 ? 'round' : 'next-decision' };
    }
    const before = state.pendingPlayedLeague.ledger.rounds.length;
    const next = E.advanceCareerPlayedLeague(state, clubs, action);
    assert.ok(next !== state, key + ' ' + JSON.stringify(action));
    state = reload(next);
    if (action.kind === 'finish') break;
    if (action.kind.startsWith('qualifier') || action.kind === 'pokal') {
      reject(action);
      assert.equal(state.pendingPlayedLeague.ledger.rounds.length, before);
    }
    if (state.pendingPlayedLeague.ledger.rounds.length !== before) completed.push(before);
  }
  assert.equal(legs, 2);
  assert.ok(completed.length >= 4);
  assert.deepEqual(history.map(g => g[0]), history.map(g => g[0]).sort(), key);
  if (year === 2005) assert.deepEqual(history.slice(0, 6), [
    ['2005-08-06', club, 'Arminia Bielefeld'], ['2005-08-10', 'Basel', club],
    ['2005-08-14', 'Mainz', club], ['2005-08-20', 'SG Wattenscheid 09', club],
    ['2005-08-24', club, 'Basel'], ['2005-08-27', club, 'Stuttgart'],
  ]);
  const row = state.seasons.at(-1);
  assert.equal(row.year, year);
  assert.equal(state.qualifyingPath, undefined);
  assert.deepEqual(row.clubCupRun.qualifying, { ...expected, calls: actions });
  assert.equal(row.clubCupRun.qualified, outcome.through);
  assert.deepEqual(state.lastUCLResult, row.clubCupRun);
  const saved = E.readCareerPlayedLeague(row);
  assert.ok(saved, key + ' lost table');
  const final = league.playedLeagueView(saved);
  assert.equal(final.roundsPlayed, 34);
  assert.equal(final.stats.apps, row.leagueApps);
  assert.ok(final.table.every(t => t.played === 34 && t.wins + t.draws + t.losses === 34));
  const fixtures = final.rounds.flatMap(r => r.matches);
  const list = fixtures.map(m => m.home + '/' + m.away);
  assert.equal(list.length, 306);
  assert.equal(new Set(list).size, 306);
  assert.equal(new Set(fixtures.map(m => m.id)).size, 306);
  for (const t of final.table) {
    let gf = 0, ga = 0, points = 0;
    for (const m of fixtures.filter(m => m.home === t.club || m.away === t.club)) {
      const [f, a] = m.home === t.club ? [m.homeGoals, m.awayGoals] : [m.awayGoals, m.homeGoals];
      gf += f;
      ga += a;
      points += f > a ? 3 : f === a ? 1 : 0;
    }
    assert.deepEqual([t.goalsFor, t.goalsAgainst, t.points], [gf, ga, points]);
  }
  const competitions = game.savedSeasonCompetitions(state, row);
  const calendar = game.cupCalendar(competitions, 34);
  const replay = calendar.filter(g => g.match.qualifyingDay || g.match.pokalOpening);
  assert.equal(replay.length, 3, key + ' ' + JSON.stringify(competitions.map(c => c.name)));
  assert.deepEqual(replay.map(g => g.match.qualifyingDay ?? g.match.pokalOpening.date),
    history.filter(([, a, b]) => !saved.members.some(m => m.club === a) || !saved.members.some(m => m.club === b)).map(g => g[0]));
  const qualifying = competitions.find(c => c.id === 'qualifying');
  for (const [index, match] of qualifying.matches.entries()) {
    assert.equal(match.playerGoals, undefined);
    const leg = outcome.rounds[0][0].legs[index];
    const side = leg.home === club ? 0 : 1;
    assert.equal(match.goalsFor, leg.goals[side] + (leg.extra?.[side] || 0));
    assert.equal(match.goalsAgainst, leg.goals[1 - side] + (leg.extra?.[1 - side] || 0));
    const steps = game.savedCupSteps(state, row, qualifying, index);
    assert.ok(steps.length >= index + 1);
    assert.equal(steps.at(-1).shootout === true, !!leg.shootout);
    const review = game.savedCupReplay(state, row, qualifying, index);
    assert.deepEqual(review.steps, steps);
    if (index === 0) {
      assert.equal(review.returnLeg, undefined);
      continue;
    }
    const tie = outcome.rounds[0][0];
    const mine = tie.teams.indexOf(club);
    const goals = [tie.aggregate[mine], tie.aggregate[1 - mine]];
    assert.deepEqual(review.notes, []);
    assert.equal(review.returnLeg.qualifier.home, side === 0);
    assert.equal(game.runningAggregate(steps, review.returnLeg, 0), null);
    assert.deepEqual(game.runningAggregate(steps, review.returnLeg, 1),
      goals.map((n, i) => n - (leg.extra?.[i ? 1 - side : side] ?? 0)));
    for (let frame = 2; frame < steps.length; frame++) {
      assert.deepEqual(game.runningAggregate(steps, review.returnLeg, frame), goals);
    }
  }
  counts.seasons++;
  counts.matches += list.length;
  console.log(key, outcome.through ? 'through' : 'out', 'table and cups matched', history.map(row => row[0]).join(' '));
  return state;
}
const bremenResult = fullSeason(bremen, true);
for (const record of qualifiers.slice(1)) {
  const { year, club } = record;
  const real = { 2007: [2005, 16], 2010: [2005, 13], 2015: [2010, 13] }[year];
  const signed = real ? sign(club, ...real) : {
    ...bremen, currentClub: club, seasons: bremen.seasons.map(s => ({...s, year: s.year + year - 2005})),
  };
  fullSeason(signed);
}
for (const [year, club] of [[2013,'Freiburg'],[2013,'Bayern Munich'],[2012,'Bayern Munich'],[2014,'Hamburg'],[2014,'Schalke 04'],[2017,'Hertha Berlin'],[2017,'Schalke 04']]) {
  fullSeason(alternate(year, club));
}
assert.equal(counts.seasons, 20);
console.log('Bundesliga calendars', JSON.stringify(counts));

for (const [year, club] of [[2015,'Bayer Leverkusen'],[2005,'Borussia Dortmund'],[2005,'Eintracht Frankfurt']]) {
  const state = begin({ ...bremen, currentClub: club, seasons: bremen.seasons.map(row => ({...row, year: row.year+year-2005})) });
  const held = state.pendingPlayedLeague;
  const view = E.readPendingPlayedLeague(state);
  assert.ok(view, club);
  assert.equal(view.club, club);
  const name = bundesligaCalendar(held.ledger).archivedClub;
  const { cup } = domestic.find(r => r.year === year).clubs[name];
  assert.equal(held.pokal.opening.date, cup[0]);
  assert.equal(held.pokal.opening.opponent, cup[1]);
  console.log('Saved name', club, name, cup[0]);
}

// The batch 78 reference includes the older undated careers above, a
// 2007 entry without the extended calendar, then the first 68 seasons
// and the two paths per year below. Hash the same serialized bytes as
// the save system, before any parsing or repair.
fullSeason({ ...sign('Werder Bremen', 2005, 16), germanCupCalendar: 1 });
function compareOlderSaves(paths) {
  for (const [year, playerName, win, loss, second] of paths) {
    const { club } = qualifiers.find(r => r.year === year);
    const input = { ...bremen, playerName, germanCupCalendar: 1, germanCupCalendarThrough: 2007, currentClub: club,
      seasons: bremen.seasons.map(row => ({ ...row, year: row.year + year - 2005 })) };
    for (const first of [win, loss]) {
      const result = fullSeason(input, false, [first, second]);
      assert.equal(result.seasons.at(-1).clubCupRun.qualified, first === win);
    }
  }
  const digest = historicalSaves.copy().digest('hex');
  assert.equal(counts.reads, 2247);
  assert.equal(digest, '63a7133a90aaf9526394e64f24563c13618d49ea0cf3c22e4a350efd4b1edbb4');
  console.log('Earlier calendar saves', counts.reads, digest);
}
// Replay the complete pre-2017 calendar sample before we add any newer
// saves to the digest. Includes the original pair of twelve-year careers.
function compareAnnualSaves() {
  if (!process.argv.includes('--long')) return;
  verifyGermanHistory(game, { sign, seed, reload }, 2014);
  const digest = historicalSaves.copy().digest('hex');
  assert.equal(counts.reads, 5499);
  assert.equal(digest, '65b648333a466c38b5297da106271970cbb8b27c29ee4a176403be3e31d56575');
  console.log('Extended histories', counts.reads, digest);
}
await verifyGermanSeason(game, bremen, {
  begin, seed, reload, sign, compareOlderSaves, compareAnnualSaves,
}, process.argv.includes('--browser'));

if (process.argv.includes('--long')) {
  verifyGermanHistory(game, { sign, seed, reload }, 2017);
  const digest = historicalSaves.copy().digest('hex');
  assert.equal(counts.reads, 7981);
  assert.equal(digest, '6b369c17d72f273c905beb2ed8b6c15b024df1769e92790b8fbad68cbf9a38e9');
  console.log('All earlier histories', counts.reads, digest);
}

// Browser-only saves stay outside the common compatibility sample.
if (process.argv.includes('--browser')) {
  const { verifyBundesliga } = await import('./soccerCareerGermanEntryBrowser.mjs');
  await verifyBundesliga(game, begin(bremen), bremenResult);
}
const { verifyEarlierGroups } = await import('./soccerCareerGermanGroups.mjs');
await verifyEarlierGroups(game, bremen, { begin, sign, seed, reload }, process.argv.includes('--browser'));

// Start a fresh sample after the older calendar hashes. Keep every
// pre-existing 2018-22 state in this independent comparison.
const { verifyLaterLeague } = await import('./soccerCareerGermanLater.mjs');
historicalSaves = createHash('sha256');
const startReads = counts.reads;
const sample = () => ({ reads: counts.reads - startReads, digest: historicalSaves.copy().digest('hex') });
await verifyLaterLeague(game, { begin, sign, seed, reload, sample }, process.argv.includes('--browser'));

const { verifyLaterPokal, verifyPokalHistory } = await import('./soccerCareerPokal2018.mjs');
// Snapshot from the local version with dated domestic ties but no
// European dates. Compare it independently of the older league checks.
historicalSaves = createHash('sha256');
const beforePokal = counts.reads;
await verifyLaterPokal(game, { begin, sign, seed, reload }, process.argv.includes('--browser'));
assert.equal(counts.reads - beforePokal, 3640);
assert.equal(historicalSaves.copy().digest('hex'), 'b44dad490d75700eeefa7ee3b94a67d688093794bdde295f05425f8f60df3b89');
verifyPokalHistory(game, { sign, seed, reload });
assert.equal(counts.reads - beforePokal, 4199);
assert.equal(historicalSaves.copy().digest('hex'), 'b222c44044db121644715e1f875f72d1e4d5159ffb27c9f6c4affb7a4e2e6b6f');
console.log('German cup and academy saves', counts.reads - beforePokal, historicalSaves.copy().digest('hex'));

const { verifyEurope2018 } = await import('./soccerCareerEurope2018.mjs');
historicalSaves = createHash('sha256');
const beforeEurope = counts.reads;
await verifyEurope2018(game, { sign, begin, seed, reload }, process.argv.includes('--browser'));
assert.equal(counts.reads - beforeEurope, 3655);
assert.equal(historicalSaves.copy().digest('hex'), '188f70e278c66655c344c6a3bd31fde08e5dd4b3c31407142570c154debf47f5');
console.log('Direct entries through 2019-20', counts.reads - beforeEurope, historicalSaves.copy().digest('hex'));

const { verifyEurope2020 } = await import('./soccerCareerEurope2020.mjs');
historicalSaves = createHash('sha256');
const before2020 = counts.reads;
await both(verifyEurope2020, '492e913f4bc99d29454fdbf1f7af367e21031317c5e15c93cd33718d6de393d1');
assert.equal(counts.reads - before2020, 4025);
assert.equal(historicalSaves.copy().digest('hex'), '3c2cda0851138ee476d9e81ef0b4b13e105646be394638d401f63e2bb70447b7');
console.log('Through 2021-22', counts.reads - before2020, historicalSaves.copy().digest('hex'));

const { checkPreviousCalendars, verifyEurope2022 } = await import('./soccerCareerEurope2022.mjs');
historicalSaves = createHash('sha256');
const before2022 = counts.reads;
checkPreviousCalendars(game, { sign, begin, seed, reload });
assert.equal(counts.reads - before2022, 1575);
assert.equal(historicalSaves.copy().digest('hex'), '9ad4a20e6d537f74fc1385d307b02d8f60418f45289fa9f97cdbb15cd1dd9066');
console.log('Old 2022 and 2023 saves', counts.reads - before2022, historicalSaves.copy().digest('hex'));
historicalSaves = createHash('sha256');
const beforeFinalGroups = counts.reads;
await both(verifyEurope2022, '681011f5110864e6e362ad226bf26c4663f6d100da7d17b99f02cf99dae3cc98');
assert.equal(counts.reads - beforeFinalGroups, 3807);
assert.equal(historicalSaves.copy().digest('hex'), '5cf2f82232f7d98bfcdfddcc2694ef9d4fbe541f681ac0912be7c3ded7ceff97');
console.log('Last group calendars', counts.reads - beforeFinalGroups, historicalSaves.copy().digest('hex'));

historicalSaves = createHash('sha256');
const beforePhase = counts.reads;
await both(checkPreviousCalendars, '869e17cb09442cdd4a8534b2e71616c858e44f71f697fbaa3bc858122422c309', {
  play: (engine, tools) => checkPreviousCalendars(engine, tools, [2024, 2025]),
});
assert.equal(counts.reads - beforePhase, 1533);
assert.equal(historicalSaves.copy().digest('hex'), 'e4aba633be4cfd3e1e97a42a5b1f1922260da0dcc0a927ea0b22a042b6c86659');
console.log('Earlier phase rules', counts.reads - beforePhase, historicalSaves.copy().digest('hex'));
const { verifyEurope2024, verifyEurope2025 } = await import('./soccerCareerEurope2024.mjs');
historicalSaves = createHash('sha256');
const prior = counts.reads;
await both(verifyEurope2024, 'ba666450bed66fd6c84b71b73383c7f90f0fa737a2d1afb1b38c6e14b548208b');
assert.equal(counts.reads - prior, 3284);
assert.equal(historicalSaves.copy().digest('hex'), '5ee739e14ddcae6b9cecba04a1c95bb6c30c49a9d3688354babf16e1a616ec7d');
console.log('Original league-phase histories', counts.reads - prior, historicalSaves.copy().digest('hex'));

historicalSaves = createHash('sha256');
const before2025 = counts.reads;
checkPreviousCalendars(game, {
  begin, seed, reload,
  sign: (club, year, age) => sign(club, year, age, { germanCalendar2024: 1, germanCalendar2022: 1 }),
}, [2025]);
assert.equal(counts.reads - before2025, 763);
assert.equal(historicalSaves.copy().digest('hex'), 'aa1605056f1f4210efaa686d682ac7034a2cec0a1cb3ba61ed11e7e29e736a90');
console.log('Pre-existing 2025 rules', counts.reads - before2025, historicalSaves.copy().digest('hex'));

historicalSaves = createHash('sha256');
const beforeKnockoutDraw = counts.reads;
await both(verifyEurope2025, '1b331715c72728f6170bbbe7663b8b9b6d05232cd5086492743704614c60bb2b');
assert.equal(counts.reads - beforeKnockoutDraw, 3306);
assert.equal(historicalSaves.copy().digest('hex'), '41abe8cfa3a4f8b37f4b0ba980c3cd4d4c51b1f5e0235203e4c7ed345f451687');
console.log('Original 2025 draw histories', counts.reads - beforeKnockoutDraw, historicalSaves.copy().digest('hex'));

const { verifyGroups2023, checkAll2023Groups, verifyGroups2022, checkAll2022Groups } = await import('./soccerCareerGroups2023.mjs');
// Captured from the existing 2023 field before adding 2022 or live tables.
historicalSaves = createHash('sha256');
const beforeAllGroups = counts.reads;
checkAll2023Groups(game);
await verifyGroups2023(game, { sign, seed, begin, reload }, process.argv.includes('--browser'));
assert.equal(counts.reads - beforeAllGroups, 976);
assert.equal(historicalSaves.copy().digest('hex'), '358f29d667b5c337099bd8576f8c07f3042818ceea6452a73e14a6abe0afc2fa');
// Independent 2022-23 history recorded before extending the draw back to 2021.
historicalSaves = createHash('sha256');
const before2022Groups = counts.reads;
checkAll2022Groups(game);
await verifyGroups2022(game, { sign, seed, begin, reload }, process.argv.includes('--browser'));
assert.equal(counts.reads - before2022Groups, 1027);
assert.equal(historicalSaves.copy().digest('hex'), 'c7f74a49d22840844b5f1618d4cf64fc77dfb63cbcded014721625537d368b2c');
const { checkAll2021Groups, verifyGroups2021 } = await import('./soccerCareerGroups2023.mjs');
checkAll2021Groups(game);
historicalSaves = createHash('sha256');
const before2021Groups = counts.reads;
await both(verifyGroups2021, '0d89031b50b46617de73635cc15d1fda967740fc4f0b4d6cf73743da02fa4693');
assert.equal(counts.reads - before2021Groups, 1609);
assert.equal(historicalSaves.copy().digest('hex'), 'a650c766cbf0ef0c8e63facbcb885a73bea67ed72b1a9e25e65478f6416afb8a');

// Compare earlier versions to the engine before the 2021-22 extension.
// Each digest spans the academy, four seasons and all intermediate saves.
const { verifyGroupTransition } = await import('./soccerCareerGroups2023.mjs');
for (const [flags, expected, current] of [
  [{}, 'bdaac7a08fad7cd107bad682e74acc0944d2e40ab567b097673511c423ce381f', 'c277048acf0bf7e764f087d46771dc5392652361a5aee4366401a0bf7c985937'],
  [{ germanGroups2023: 1 }, '6b703976da5129bd59f30876b34877bcb76ff9c24f6a3420d16175c07baf5adf', '8da797c27747d3de209364fcea2028e1adc3503c6d9c7579da96e47625f0146c'],
  [{ germanGroups2023: 1, germanGroupDrawFrom: 2022 }, '266aae6872a99ae06b693f833924200bb55e43de6a6dc426277d6ef8b85dc458', '217d4ff58e1da6d520d3eb83c0b36b9aa7b3bad30339cf8fbdeeb308fd583d95'],
]) {
  historicalSaves = createHash('sha256');
  const before = counts.reads;
  await both(verifyGroupTransition, current, {
    play: (engine, tools) => verifyGroupTransition(engine, tools, flags),
  });
  assert.equal(counts.reads - before, 648);
  assert.equal(historicalSaves.copy().digest('hex'), expected);
  console.log('Earlier four-season saves matched', flags, counts.reads - before);
}

// These saves start a year earlier and include six non-qualifying seasons.
const { verifyEarlierGermanAccess } = await import('./soccerCareerGroups2023.mjs');
historicalSaves = createHash('sha256');
const beforeAccess = counts.reads;
await both(verifyEarlierGermanAccess, '962d47f793c6a2e948af430d5142a9e0e6ae881269fd96e15fa92b3f3cb14e5f');
assert.equal(counts.reads - beforeAccess, 787);
assert.equal(historicalSaves.copy().digest('hex'), '5f78acfc5219650fe18299452b4b712d9e7c47723ae1e1893ba0a36b51bbc3f6');
console.log('Earlier 2020-25 qualification and archive replay matched', counts.reads - beforeAccess);

// The last season with away goals has its own opt-in. Run this after
// comparing the older saves, including the six missed qualifications.
const { checkAll2020Groups, verifyGroups2020 } = await import('./soccerCareerGroups2023.mjs');
checkAll2020Groups(game);
historicalSaves = createHash('sha256');
const before2020Groups = counts.reads;
await verifyGroups2020(game, { sign, seed, begin, reload }, process.argv.includes('--browser'));
assert.equal(counts.reads - before2020Groups, 1356);
assert.equal(historicalSaves.copy().digest('hex'), '5f2718f5fc2bb30ca477e9fba89cbc6c0c056d1bf7ea46cc4dd4d75911e617c7');
console.log('2020-21 away goals and archive replay matched', counts.reads - before2020Groups);

// The earlier 3,655-save comparison still uses the pre-existing calendar.
// Only a new 2019-20 field can run a complete neutral last eight.
const { checkAll2019Groups, verifyGroups2019, verifyLisbonHistory } = await import('./soccerCareerGroups2023.mjs');
checkAll2019Groups(game);
historicalSaves = createHash('sha256');
const before2019Groups = counts.reads;
await verifyGroups2019(game, { sign, seed, begin, reload }, process.argv.includes('--browser'));
assert.equal(counts.reads - before2019Groups, 1119);
assert.equal(historicalSaves.copy().digest('hex'), '7784843bdd3e5a6d9c2f8499964ee6f871212bced21c69f9efb2bbd3c66bd578');
console.log('Lisbon and delayed last-16 saves matched', counts.reads - before2019Groups);

historicalSaves = createHash('sha256');
const beforeLisbonHistory = counts.reads;
await both(verifyLisbonHistory, '753f8f947deb59945ce5e167fb44123556057677e667b8266b58e1ac4def0d76', {
  play: (engine, tools) => verifyLisbonHistory(engine, tools),
});
assert.equal(counts.reads - beforeLisbonHistory, 854);
assert.equal(historicalSaves.copy().digest('hex'), '047b203d156d0d8c4026fa78ac1405662fcc6255da2b06ae30288f1814af12a3');
console.log('Academy to 2026-27 with the Lisbon draw matched', counts.reads - beforeLisbonHistory);

// The 2018-19 edition has its own references. Preserve the 2019 start
// above as a separate control even when both careers begin in 2015.
const { checkAll2018Groups, verifyGroups2018 } = await import('./soccerCareerGroups2023.mjs');
checkAll2018Groups(game);
historicalSaves = createHash('sha256');
const before2018Groups = counts.reads;
await verifyGroups2018(game, { sign, seed, begin, reload }, process.argv.includes('--browser'));
assert.equal(counts.reads - before2018Groups, 1191);
assert.equal(historicalSaves.copy().digest('hex'), 'f1870457aded57db7e5ff91b4c702d4f9f6c9a906aa708e253f35ec048598295');
console.log('Madrid, April fixture and seeded returns matched', counts.reads - before2018Groups);

historicalSaves = createHash('sha256');
const beforeMadridHistory = counts.reads;
await both(verifyLisbonHistory, '7ecb53304eaf5c6a5dee0e00d25fa10cb5286aed3e75f2e9a9122a04f014f8ee', {
  play: (engine, tools) => verifyLisbonHistory(engine, tools, true),
});
assert.equal(counts.reads - beforeMadridHistory, 854);
assert.equal(historicalSaves.copy().digest('hex'), 'be0f488eca6c3002766f99c1b8dce261f2f4417ca4ff4e9407c3cf2fa527e89d');
console.log('Academy to 2026-27 with the Madrid draw matched', counts.reads - beforeMadridHistory);

// Independent references only for careers created with the 2017 draw.
const { checkAll2017Groups, verifyGroups2017 } = await import('./soccerCareerGroups2023.mjs');
checkAll2017Groups(game);
historicalSaves = createHash('sha256');
const beforeKyiv = counts.reads;
await verifyGroups2017(game, { sign, seed, begin, reload }, process.argv.includes('--browser'));
assert.equal(counts.reads - beforeKyiv, 761);
assert.equal(historicalSaves.copy().digest('hex'), '44eccd53f5760afb981b426a2193d8b4e285367a2331f6707170362ff01a1e9d');
console.log('Liverpool qualifier, Kyiv and fourth-place handover matched', counts.reads - beforeKyiv);

historicalSaves = createHash('sha256');
const beforeKyivHistory = counts.reads;
await both(verifyLisbonHistory, 'e8b547d8a16c83f3914ba8218aacac364bad2f24e15cd73423bf1d3db687004f', {
  play: (engine, tools) => verifyLisbonHistory(engine, tools, true, true),
});
assert.equal(counts.reads - beforeKyivHistory, 854);
assert.equal(historicalSaves.copy().digest('hex'), 'e66270e01585cd08f42d4d5cb4a168bac4997cad070a217f98095341cbcc68a1');
console.log('Academy to 2026-27 with the Kyiv draw matched', counts.reads - beforeKyivHistory);

// Earlier German playoffs. Keep every prior comparison, including Kyiv.
const { checkQualifyingGroups, verifyEarlierPlayoffs } = await import('./soccerCareerGroups2023.mjs');
checkQualifyingGroups(game);
historicalSaves = createHash('sha256');
const beforeEarlierPlayoffs = counts.reads;
await verifyEarlierPlayoffs(game, { sign, seed, begin, reload }, process.argv.includes('--browser'));
assert.equal(counts.reads - beforeEarlierPlayoffs, 1568);
assert.equal(historicalSaves.copy().digest('hex'), 'ca14f8efd943098fb9c0ecb28b7b0b626af06997708f3c9ec7afcd72b9a6b036');
console.log('Gladbach and Leverkusen qualifiers, Cardiff and Milan matched', counts.reads - beforeEarlierPlayoffs);

// Before 2015, coefficient pots and the July 2014 association restriction.
const { checkCoefficientGroups, verifyCoefficientPlayoffs } = await import('./soccerCareerGroups2023.mjs');
checkCoefficientGroups(game);
historicalSaves = createHash('sha256');
const beforeCoefficientPlayoffs = counts.reads;
await verifyCoefficientPlayoffs(game, { sign, seed, begin, reload }, process.argv.includes('--browser'));
assert.equal(counts.reads - beforeCoefficientPlayoffs, 4186);
assert.equal(historicalSaves.copy().digest('hex'), '3e38f68729ed7072269247ffce5993fcb8627fda898b65f27a5b457414dc0629');
console.log('PAOK and Copenhagen playoffs, Lisbon and Berlin matched', counts.reads - beforeCoefficientPlayoffs);

// German access changed from three places to four. A win over Kyiv also
// changes two seed boundaries. Preserve earlier saves before reading these.
const { checkWembleyGroups, verifyWembleyPlayoffs } = await import('./soccerCareerGroups2023.mjs');
checkWembleyGroups(game);
historicalSaves = createHash('sha256');
const beforeWembleyPlayoffs = counts.reads;
await verifyWembleyPlayoffs(game, { sign, seed, begin, reload }, process.argv.includes('--browser'));
assert.equal(counts.reads - beforeWembleyPlayoffs, 6016);
assert.equal(historicalSaves.copy().digest('hex'), 'cac79aac98bff93045c50e4458d08ef33c02ba2f1e22e4461f34e4dbefb4e0e2');
console.log('Kyiv and Zürich playoffs, Wembley and Munich matched', counts.reads - beforeWembleyPlayoffs);

// In 2009-10 and 2010-11 third place qualified for the following summer.
// Keep the original schedules and every later-edition comparison above.
const { checkThirdPlaceGroups, verifyThirdPlacePlayoffs } = await import('./soccerCareerGroups2023.mjs');
checkThirdPlaceGroups(game);
historicalSaves = createHash('sha256');
const beforeThirdPlace = counts.reads;
await verifyThirdPlacePlayoffs(game, { sign, seed, begin, reload }, process.argv.includes('--browser'));
assert.equal(counts.reads - beforeThirdPlace, 6249);
assert.equal(historicalSaves.copy().digest('hex'), 'a2ed9bb5c3e15da9d1bb22f2a848c531d23df652d5560fd0a84fd15ee361beaa');
console.log('Sampdoria and Timișoara, Wembley and Madrid matched', counts.reads - beforeThirdPlace);

// Before 2009-10 one pair of dates covers the last 16 except for
// shared stadiums. Keep every earlier save comparison independent.
const { checkSingleWindowGroups, verifySingleWindowPlayoffs } = await import('./soccerCareerGroups2023.mjs');
checkSingleWindowGroups(game);
historicalSaves = createHash('sha256');
const beforeSingleWindow = counts.reads;
await verifySingleWindowPlayoffs(game, { sign, seed, begin, reload }, process.argv.includes('--browser'));
assert.equal(counts.reads - beforeSingleWindow, 6300);
assert.equal(historicalSaves.copy().digest('hex'), '4c33fb7b40797cbae7e4ee16794b41d9a906087db4d75050669f3b7be491f8dc');
console.log('Atlético and Dinamo Zagreb, Rome and Moscow matched', counts.reads - beforeSingleWindow);

// Preserve the older quick seasons and one-group draws above before
// checking the final two historical editions for new careers.
const { checkEarlyPlayoffGroups, verifyEarlyPlayoffs } = await import('./soccerCareerGroups2023.mjs');
checkEarlyPlayoffGroups(game);
historicalSaves = createHash('sha256');
const beforeEarlyPlayoffs = counts.reads;
await verifyEarlyPlayoffs(game, { sign, seed, begin, reload }, process.argv.includes('--browser'));
assert.equal(counts.reads - beforeEarlyPlayoffs, 6210);
assert.equal(historicalSaves.copy().digest('hex'), 'b9c51c436d6d31168b45ee8a546ebcffaafdd0279075ebc7bfc4b3987f443845');
console.log('Osasuna and Basel, Athens and Saint-Denis matched', counts.reads - beforeEarlyPlayoffs);

// Keep the two full academy saves separate from all individual edition
// comparisons above. Include a real year out of the top division.
if (process.argv.includes('--long')) {
  const { verifyGermanGraduates } = await import('./soccerCareerGroups2023.mjs');
  historicalSaves = createHash('sha256');
  const beforeGraduates = counts.reads;
  // Independent careers. A new decision in Munich must not shift the Bremen
  // comparison. Pin the last common byte stream and the first changed card.
  const replay = [[], []];
  function compareGraduate(raw, state, live) {
    const history = replay[live ? 1 : 0];
    const position = history.length;
    const startBremen = live ? 498 : 495;
    history.push(createHash('sha256').update(raw).digest('hex'));
    if (position === 358) {
      assert.equal(state.phase, 'newspaper');
      assert.equal(state.currentClub, 'Bayern Munich');
      assert.equal(state.phone.world.year, 2020);
      assert.equal(state.phone.world.ucl, 'Arsenal');
      assert.equal(state.rival.club, 'Arsenal');
      assert.equal(state.rival.championsLeagues, live ? 1 : 0);
      assert.equal(state.pendingRivalryEvent.title, live ? 'Surpassed Your Rival!' : 'The Armband Snub');
    }
    if (position === startBremen - 1) {
      assert.equal(state.currentClub, 'Bayern Munich');
      assert.equal(state.phase, 'playing');
      assert.equal(state.seasons.at(-1).year, 2025);
    }
  }
  await both(verifyGermanGraduates, 'd61e88b36b97bd7fee0b45db3a7f63088c9dbe5ccae9ae661a0a33ad3c6a9a7a', {
    reads: 979, inspect: compareGraduate,
  });
  assert.deepEqual(replay[0].slice(0, 358), replay[1].slice(0, 358));
  assert.notEqual(replay[0][358], replay[1][358]);
  assert.deepEqual(replay[0].slice(495), replay[1].slice(498));
  console.log('Independent Munich and Bremen comparisons', 358, replay[0].length - 495);
  assert.equal(counts.reads - beforeGraduates, 976);
  assert.equal(historicalSaves.copy().digest('hex'), '134d9f44544d5fca4eb2cd95795c8125f2e82cc5fcfe1598646a4f5d5228a4b9');
  console.log('Academy graduate histories', counts.reads - beforeGraduates, historicalSaves.copy().digest('hex'));
}

// Independent samples. The historical comparisons above never select a plan.
const { verifyGroupPlans, verifyPlanEditions, verifyGroupPlanBalance } = await import('./soccerCareerGroupPlans.mjs');
historicalSaves = createHash('sha256');
const beforePlans = counts.reads;
await verifyGroupPlans(game, { sign, seed, begin, reload }, process.argv.includes('--browser'));
assert.equal(counts.reads - beforePlans, 495);
assert.equal(historicalSaves.copy().digest('hex'), '32aef4fe80e169fd6c62e352ae5ff4046d559a52c081816f72f354cb1114bcce');

historicalSaves = createHash('sha256');
const beforeEditions = counts.reads;
await both(verifyPlanEditions, 'bbea1ca0868cccdaa0e841b88033becb5058321b54ed4aa460e228e255f3ecff');
assert.equal(counts.reads - beforeEditions, 1055);
assert.equal(historicalSaves.copy().digest('hex'), 'f37e6dbfcd39aba6777e4fc0d6dd2ef6d5d65519d7fd31e2ec78ec35ced51345');
console.log('Group plans, replay and format cutover', counts.reads - beforePlans);
if (process.argv.includes('--long')) verifyGroupPlanBalance(game);

// Optional choices start with the 36-club field. Keep the earlier draws,
// unmodified league phases and six-game plan controls independent.
const { verifyPhasePlans, verifyPhaseBalance } = await import('./soccerCareerPhasePlans.mjs');
historicalSaves = createHash('sha256');
const beforePhasePlans = counts.reads;
await verifyPhasePlans(game, { sign, seed, begin, reload }, process.argv.includes('--browser'));
assert.equal(counts.reads - beforePhasePlans, 1659);
assert.equal(historicalSaves.copy().digest('hex'), 'bc10df7dd4388ff9ed7f87a72986daa1e36c012c86e3418e22e550c6dd0fcc6a');
console.log('League phase plans, cutoffs and replay', counts.reads - beforePhasePlans);
if (process.argv.includes('--long')) verifyPhaseBalance(game);

// Check two-leg plans independently. All earlier saves keep their original stop dates.
const { verifyTiePlans } = await import('./soccerCareerTiePlans.mjs');
historicalSaves = createHash('sha256');
const beforeTiePlans = counts.reads;
await verifyTiePlans(game, { sign, seed, begin, reload }, process.argv.includes('--browser'));
assert.equal(counts.reads - beforeTiePlans, 1605);
assert.equal(historicalSaves.copy().digest('hex'), 'c6cbdcfeb31a4536ec66a3909ae8014dea64eb5f07d838b07a9e1f5a45edef7f');
console.log('Champions League knockout plans and replays', counts.reads - beforeTiePlans);

const { verifyCombinedPlans } = await import('./soccerCareerTiePlans.mjs');
historicalSaves = createHash('sha256');
const beforeCombined = counts.reads;
verifyCombinedPlans(game, { sign, begin, seed, reload });
assert.equal(counts.reads - beforeCombined, 133);
assert.equal(historicalSaves.copy().digest('hex'), '98575177a92f4a17cc52b686f3a9ae28e4e2117bf137a49351fbcdd7e2aeb628');

const { verifyEuropeanFinals } = await import('./soccerCareerEuropeanFinal.mjs');
historicalSaves = createHash('sha256');
const beforeLiveFinals = counts.reads;
await verifyEuropeanFinals(game, { sign, begin, seed, reload, checkFinalStats }, process.argv.includes('--browser'));
assert.equal(counts.reads - beforeLiveFinals, 231);
assert.equal(historicalSaves.copy().digest('hex'), 'bea84afb72ace3c48943438040d1888e5b5e0a911f477eed86b951271774e60f');
console.log('Live European final save comparisons', counts.reads - beforeLiveFinals);

const { verifyGroupFinals } = await import('./soccerCareerGroupFinals.mjs');
historicalSaves = createHash('sha256');
const beforeGroupFinals = counts.reads;
await verifyGroupFinals(game, { sign, begin, seed, reload, checkFinalStats }, process.argv.includes('--browser'));
assert.equal(counts.reads - beforeGroupFinals, 417);
assert.equal(historicalSaves.copy().digest('hex'), 'bd93b38157e85b49c311f7b810213c991cf2fa4f0c6ac355db5783c83e62b6b3');
console.log('Group format final save comparisons', counts.reads - beforeGroupFinals);

const { verifyLisbon } = await import('./soccerCareerLisbonFinal.mjs');
historicalSaves = createHash('sha256');
const beforeLisbon = counts.reads;
await verifyLisbon(game, { sign, begin, seed, reload, checkFinalStats }, process.argv.includes('--browser'));
assert.equal(counts.reads - beforeLisbon, 110);
assert.equal(historicalSaves.copy().digest('hex'), '6ddfa86e49f6de226877102623e941779aa2f2566f6ca95d570d017640680ed7');
console.log('Lisbon restart save comparisons', counts.reads - beforeLisbon);

const { verifyMarchReturns } = await import('./soccerCareerLisbonFinal.mjs');
historicalSaves = createHash('sha256');
const beforeMarch = counts.reads;
verifyMarchReturns(game, { sign, begin, seed, reload });
assert.equal(counts.reads - beforeMarch, 208);
assert.equal(historicalSaves.copy().digest('hex'), '54f1132f76e37a9bda766b50e69a0090122428f55d4a6cd0c41c4716553f685e');
console.log('March to August save comparisons', counts.reads - beforeMarch);

// Extra cases run outside the historical byte comparisons.
if (process.argv.includes('--qualifier-replays')) {
  const { verifyQualifyingReplays } = await import('./soccerCareerGermanReplay.mjs');
  await verifyQualifyingReplays(game, bremen, fullSeason);
}
