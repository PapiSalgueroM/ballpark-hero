import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(), contents: `
    export { bookFits, bookRows, readBook, bookSalt } from './src/lib/clubManagerLeagueBook';
    export * from './src/lib/clubManager';
    export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
    export { historicGermanData } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { germanExchange } from './src/lib/clubManagerGermanMovement';
    export { germanChallengers } from './src/lib/clubManagerGermanMembership';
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

function checkField(state, year, changes) {
  const { top, second } = changes;
  const leagues = cm.worldLeagueDefs(state);
  const all = leagues.flatMap(l => l.clubs);
  assert.equal(new Set(all).size, 116);
  assert.equal(all.length, 116);
  const list = names => names.slice().sort();
  const clubs = id => leagues.find(l => l.id === id).clubs;
  const a = clubs('bundesliga' + year), b = clubs('zweite' + year);
  assert.deepEqual(list(a), list(top));
  assert.deepEqual(list(b), list(second));
  const startClubs = cm.ERA_LEAGUES['era' + year].find(l => l.id === 'bundesliga' + year).clubs;
  assert.deepEqual(list([...a, ...b]), list([...startClubs, ...cm.germanChallengers(year)]));
  assert.equal(state.calendar.filter(e => e.type === 'league').length, state.leagueClubs.length === 18 ? 34 : 38);
  assert.equal(cm.applyTargets(state).length, 115);
  const mine = cm.mySquadNames(state);
  for (const club of [...a, ...b]) if (state.clubName !== club) {
    const xi = cm.leagueBookEleven(state, club);
    assert.equal(xi?.length, 11, club);
    assert.equal(new Set(xi.map(p => p.n)).size, 11);
    assert.ok(xi.some(p => p.p === 'GK') && xi.every(p => !mine.has(p.n)));
  }
}

async function open(year, name) {
  const era = 'era' + year;
  await cm.ensureEraRosters(era);
  Math.random = cm.keyedRng('first-german|' + year + '|' + name);
  const state = cm.startCareer(name, era, undefined, undefined, undefined, undefined, {
    historicalGermanTier: 1, historicalGermanPyramid: 1, historicalMatchdayCover: 1,
    historicUclField: true, europeanSeasonRules: true, ...rules,
  });
  return cm.turnOnNoSack(kickoff(state));
}
function field(s, year) {
  const second = 'zweite' + year, top = 'bundesliga' + year;
  assert.equal(s.historicalGermanOpening, 1);
  assert.equal(s.historicalGermanPyramid, 1);
  const expected = cm.openingGermanField('era' + year);
  assert.deepEqual(s.leagueOverrides, expected);
  assert.equal(cm.careerLeagueOf(s).id, second);
  assert.equal(s.calendar.filter(e => e.type === 'league').length, 34);
  assert.equal(s.leagueClubs.length, 18);
  assert.equal(s.world[top].table.length, 18);
  assert.ok(!s.world[second]);
  assert.equal(s.uclGroup, null);
  assert.equal(cm.applyTargets(s).length, 115);
  assert.equal(new Set(s.squad.map(p => p.name)).size, s.squad.length);
  assert.equal(new Set(s.squad.map(p => p.id)).size, s.squad.length);
  const records = cm.historicGermanData.germanSide(year, s.worldSeed, s.clubName, 0);
  assert.ok(records.length >= 17);
  assert.ok(s.squad.length <= 30);
  assert.ok(s.squad.every(p => records.some(row => row.n === p.name) || p.isYouth));
  const missing = records.filter(p => !s.squad.some(t => p.n === t.name && t.age === p.a && t.rating === p.r && t.worldRosterKey === p.worldRosterKey));
  assert.ok(!missing.length, s.clubName + ' missing ' + JSON.stringify(missing.slice(0, 1)));
  const games = s.cupBracket.filter(t => t.round === 'R16');
  const teams = games.flatMap(t => [t.home, t.away]);
  assert.equal(teams.length, 16);
  assert.equal(new Set(teams).size, 16);
  assert.ok(teams.every(team => [...expected[top], ...expected[second]].includes(team)));
  const lower = teams.filter(t => expected[second].includes(t));
  assert.ok(lower.length === 3 || lower.length === 4);
  assert.ok(lower.includes(s.clubName));
  assert.equal(games.filter(t => t.mine).length, 1);
  const offer = cm.buildMarket(s);
  const mine = cm.mySquadNames(s);
  assert.ok(!offer.some(p => mine.has(p.name) || p.club === s.clubName));
  assert.equal(new Set(offer.filter(p => expected[second].includes(p.club)).map(p => p.club)).size, 17);
  for (const name of [...expected[top], ...expected[second]]) if (name !== s.clubName) {
    const xi = cm.leagueBookEleven(s, name);
    assert.equal(xi.length, 11);
    assert.ok(xi.some(p => p.p === 'GK') && xi.every(p => !mine.has(p.n)));
    assert.equal(new Set(xi.map(p => p.n)).size, 11);
  }
  return [records.length, s.squad.length, lower.length];
}
async function openingAudit() {
  const total = [0, 0, 0];
  for (const year of [2005, 2010, 2015, 2020]) {
    const count = [0, 0, 0];
    for (const name of cm.germanChallengers(year)) {
      let s = reload(await open(year, name));
      const seen = field(s, year);
      seen.forEach((n, i) => { count[i] += n; total[i] += n; });
      const next = nextYear(s, year);
      if (name === cm.germanChallengers(year)[0]) nextYear(next, year);
      const rollover = cm.playNextEntry(s, { skipHalftime: true, noCoach: true }).state;
      assert.ok(rollover.week > 0, name);
      s = reload(rollover);
      assert.equal(cm.careerLeagueOf(s).id, 'zweite' + year);
    }
    console.log('Opening jobs', year, count);
  }
  console.log('All 72 jobs', total);
  assert.equal(total[0], 1572);
  assert.equal(total[1] - total[0], 39);
}
function finishedCup(state, year) {
  const bracket = state.cupBracket;
  const top = state.leagueOverrides['bundesliga' + year], lower = state.leagueOverrides['zweite' + year];
  assert.equal(bracket.length, 15);
  const exchanges = [];
  let prior;
  for (const [round, count] of [['R16', 8], ['QF', 4], ['SF', 2], ['F', 1]]) {
    const ties = bracket.filter(t => t.round === round);
    assert.equal(ties.length, count);
    const entrants = ties.flatMap(t => [t.home, t.away]);
    assert.equal(new Set(entrants).size, count * 2);
    if (prior) assert.deepEqual([...entrants].sort(), prior.slice().sort());
    prior = ties.map(t => t.winner);
    for (const t of ties) {
      assert.ok(t.winner && [t.home, t.away].includes(t.winner));
      const loser = t.home === t.winner ? t.away : t.home;
      if (top.includes(t.winner) && lower.includes(loser)) {
        assert.ok(!t.upset);
        exchanges.push('top');
      } else if (lower.includes(t.winner) && top.includes(loser)) {
        assert.ok(t.upset, JSON.stringify([year, t]));
        exchanges.push('lower');
      }
    }
  }
  return exchanges;
}
function nextYear(s, year, log = true) {
  const done = reload(play(reload(s)));
  assert.equal(done.week, done.calendar.length);
  // Read played scores from both divisions, never a fresh simulation.
  for (const id of ['bundesliga' + year, 'zweite' + year]) {
    const results = done.pairResults[id];
    assert.equal(Object.keys(results).length, 306);
    const changed = { ...results };
    delete changed[Object.keys(changed)[0]];
    assert.equal(cm.historicGermanRace({ ...done, pairResults: { ...done.pairResults, [id]: changed } }), null);
  }
  const race = cm.historicGermanRace(done);
  assert.ok(race, year + ' ' + s.clubName);
  const change = cm.germanExchange(race, done.bundesligaPlayoff?.tie);
  assert.ok(change);
  const other = cm.careerLeagueOf(done).id === 'zweite' + year ? 'bundesliga' + year : 'zweite' + year;
  const world = done.world[other];
  const stored = cm.readBook(world.recordedBook, other + '|' + cm.bookSalt(world.fixtureClubs ?? done.leagueOverrides[other]));
  assert.ok(stored);
  assert.ok(cm.bookFits(stored, world.table));
  assert.equal(stored.r0, undefined);
  console.log('stats', year, JSON.stringify(stored).length, cm.bookRows(stored).length, JSON.stringify(cm.trimCareer(done)).length);
  const cups = finishedCup(done, year);
  const notes = {
    year, club: done.clubName, season: done.season, pos: cm.leaguePosition(done),
    direct: race.up.includes(done.clubName), playoff: race.tie?.away === done.clubName,
    promoted: change.up.includes(done.clubName), down: change.down.includes(done.clubName),
    upsets: cups.filter(c => c === 'lower').length, top: cups.filter(c => c === 'top').length,
    ownCup: done.cupBracket.find(t => t.round === 'F').winner === done.clubName,
  };
  const closed = reload(cm.finishSeason(done).state);
  const next = reload(nextSummer(closed));
  assert.equal(new Set(next.squad.map(p => p.id)).size, next.squad.length);
  assert.equal(next.season, s.season + 1);
  assert.equal(next.historicalGermanOpening, 1);
  assert.equal(next.clubName, done.clubName);
  assert.equal(next.worldSeed, done.worldSeed);
  for (const l of Object.values(next.world)) assert.equal(l.recordedBook, undefined);
  checkField(next, year, change);
  const expected = change.top.includes(s.clubName) ? 'bundesliga' : 'zweite';
  assert.equal(cm.careerLeagueOf(next).id, expected + year);
  assert.ok(next.squad.length >= 16);
  const held = next.cupBracket.flatMap(t => [t.home, t.away]);
  assert.equal(new Set(held).size, 16);
  assert.ok(held.some(team => change.top.includes(team)) && held.some(team => change.second.includes(team)));
  if (log) console.log(JSON.stringify(notes));
  return next;
}

function substitute(s, minute) {
  const live = s.live;
  const gone = cm.liveGoneIds(live, minute);
  const sentOff = new Set([...(live.h1Cards ?? []), ...(live.h2Cards ?? [])].filter(c => c.minute <= minute && c.kind === 'red').map(c => c.id));
  const outId = live.onPitch.find(id => !gone.has(id) && !sentOff.has(id) && !live.subs?.some(change => change.onId === id)
    && s.squad.find(p => p.id === id)?.position !== 'GK');
  const inId = cm.benchFor(s).find(p => !gone.has(p.id) && p.position !== 'GK')?.id;
  assert.ok(inId && outId, 'Available substitute at ' + minute);
  return cm.changeLive(s, minute, { kind: 'sub', outId, inId });
}
async function substitutions() {
  for (const [year, name] of [[2005, '1860 München'], [2010, '1860 München'], [2015, '1860 München'], [2020, 'St. Pauli']]) {
    let s = await open(year, name);
    for (let n = 0; n < 12 && !s.live; n++) s = cm.playNextEntry(s).state;
    assert.ok(s.live);
    const live = reload(s);
    const rule = cm.matchRuleOf(live);
    console.log('Rule', year, name, rule, cm.benchFor(live).length);
    if (year < 2020) {
      assert.deepEqual(rule, { subs: 3, stops: null, partial: false });
      let a = cm.startSecondHalf(substitute(live, 46));
      a = substitute(substitute(a, 60), 70);
      assert.equal(a.live.subsUsed, 3);
      assert.equal(substitute(a, 80), null);
    } else {
      assert.deepEqual(rule, { subs: 5, stops: 3, partial: false });
      let a = cm.startSecondHalf(live);
      for (const minute of [65, 77, 77, 83, 83]) a = substitute(a, minute);
      assert.equal(a.live.subsUsed, 5);
      assert.equal(cm.stopsUsed(a.live), 3);
      assert.equal(substitute(a, 85), null);
      let b = cm.startSecondHalf(substitute(live, 46));
      for (const minute of [60, 70, 80]) b = substitute(b, minute);
      assert.equal(substitute(b, 83), null);
      assert.equal(substitute(b, 80).live.subsUsed, 5);
    }
  }
}

// Compare complete tables and knockout results after opening a different
// slot and advancing the wall clock. IDs are part of the match simulation.
async function repeat(year, name, summers) {
  const read = async () => {
    let s = reload(await open(year, name));
    if (summers) s = nextYear(s, year, false);
    const done = play(reload(s));
    return { xi: s.xiIds, squad: s.squad, table: done.table, cup: done.cupBracket, scores: done.pairResults };
  };
  const a = await read();
  await open(2015, '1860 München');
  Date.now = () => 1800001000000;
  const b = await read();
  assert.deepEqual(a, b);
  Date.now = () => 1800000000000;
  console.log('Identical squad, eleven, results, table and cup', year, name, 1 + Number(summers));
}

const original = Math.random, clock = Date.now;
try {
  Date.now = () => 1800000000000;
  await repeat(2005, 'Energie Cottbus', false);
  await repeat(2005, '1860 München', true);
  await substitutions();
  await openingAudit();
} catch (error) {
  // Suppress the bundled module's base64 URL from engine frames.
  console.error(error.message.slice(0, 2400), String(error.stack).split('\n').map(l => l.length < 300 ? l : l.slice(0, 60) + '...' + l.slice(-44)).slice(0, 10));
  process.exitCode = 1;
} finally {
  Math.random = original;
  Date.now = clock;
}
