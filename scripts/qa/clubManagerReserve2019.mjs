// Run from the 2018 Serie C career control after earning promotion. The
// opener supplies the actual draw, squads and fixtures. No recorded scores.
import assert from 'node:assert/strict';

const reserve = 'Juventus U23', serieA = 'seriea2010', serieB = 'serieb2010';
const scores = s => s.pairResults?.[serieB] ?? {};

function checkTable(state) {
  const rows = new Map(state.leagueClubs.map(club => [club, { club, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }]));
  for (const [key, [h, a]] of Object.entries(scores(state))) {
    const [home, away] = key.split('|');
    assert.ok(home !== away && rows.has(home) && rows.has(away));
    for (const [club, gf, ga] of [[home, h, a], [away, a, h]]) {
      const row = rows.get(club);
      row.gf += gf;
      row.ga += ga;
      row.pts += gf > ga ? 3 : gf === ga ? 1 : 0;
      row[gf > ga ? 'w' : gf === ga ? 'd' : 'l']++;
    }
  }
  assert.equal(rows.size, 20);
  assert.equal(new Set(state.table.map(r => r.club)).size, 20);
  for (const row of state.table) {
    for (const [key, value] of Object.entries(rows.get(row.club))) assert.equal(row[key], value, row.club + ' ' + key);
  }
}

function checkCup(s) {
  const first = s.cupBracket.filter(t => t.round === 'R16');
  assert.equal(first.length, 8);
  const clubs = first.flatMap(t => [t.home, t.away]);
  assert.equal(new Set(clubs).size, 16);
  assert.ok(clubs.includes(s.clubName));
  assert.ok(clubs.every(c => s.leagueOverrides[serieA].includes(c) || s.leagueOverrides[serieB].includes(c)));
  assert.ok(!s.cupBracket.some(t => [t.home, t.away, t.winner].includes(reserve)));
  assert.ok(!Object.values(s.cupDraw ?? {}).includes(reserve));
  assert.ok(!s.domesticCupScorers?.players.some(p => p[2] === reserve));
  return clubs;
}

function checkRoster(cm, s) {
  const players = cm.worldRosterFor(s, reserve);
  const keys = new Set(players.map(p => p.worldRosterKey));
  const parent = new Set(cm.worldRosterFor(s, 'Juventus').map(p => p.worldRosterKey));
  const own = new Set(s.squad.map(p => p.name));
  assert.equal(players.length, 23);
  assert.equal(keys.size, 23);
  assert.equal(new Set(players.map(p => p.n)).size, 23);
  assert.equal(players.filter(p => p.p === 'GK').length, 3);
  assert.ok(parent.size >= 11);
  for (const p of players) {
    assert.ok(p.g && p.a >= 18 && p.a <= 22 && p.worldRosterKey && !parent.has(p.worldRosterKey), p.n);
    assert.ok(!own.has(p.n), p.n);
  }
  assert.equal(cm.managerJobAvailable(s, reserve), false);
  assert.ok(!cm.buildMarket(s).some(p => p.club === reserve || keys.has(p.worldRosterKey)));
  return players;
}

// syncWorld settles other leagues at kickoff. None of their recorded
// scores may change, and no Serie B game may settle before the whistle.
function kickoffLedger(before, first, quick, control, league) {
  const held = structuredClone(first.pairResults);
  assert.deepEqual(held[serieB], scores(before));
  assert.deepEqual(Object.keys(held).sort(), Object.keys(before.pairResults).sort());
  const changes = {};
  for (const [id, records] of Object.entries(before.pairResults)) {
    for (const [key, value] of Object.entries(records)) assert.deepEqual(held[id][key], value, id + ' ' + key);
    const additions = Object.keys(held[id]).filter(key => !Object.hasOwn(records, key));
    if (additions.length) {
      changes[id] = additions.length;
      assert.equal(new Set(additions.flatMap(key => key.split('|'))).size, 20, id);
    }
    if (id !== serieB) {
      assert.deepEqual(held[id], quick.pairResults[id], id);
      assert.deepEqual(held[id], control.pairResults[id], id);
    }
  }
  assert.deepEqual(changes, league ? { premier2010: 10, laliga2010: 10, seriea2010: 10 } : {});
  return held;
}

function result(before, { kind, state, report }, fixture) {
  assert.equal(kind, 'match');
  assert.equal(state.week, before.week + 1);
  assert.ok(!state.live);
  assert.equal(report.competition, fixture.competition);
  const home = report.home === before.clubName;
  assert.equal(home ? report.away : report.home, fixture.opponent);
  if (fixture.home !== null) assert.equal(home, fixture.home);
  const [mine, theirs] = home ? [report.homeGoals, report.awayGoals] : [report.awayGoals, report.homeGoals];
  assert.equal(report.myScorers.length, mine);
  assert.equal(report.oppScorers.length, theirs);
  const row = state.resultLog.at(-1);
  assert.equal(row.week, before.week);
  assert.equal(row.opp, fixture.opponent);
  assert.equal(row.score, mine + '-' + theirs);
  if (fixture.competition === 'league') {
    assert.equal(Object.keys(scores(state)).length, Object.keys(scores(before)).length + 10);
    assert.deepEqual(scores(state)[report.home + '|' + report.away], [report.homeGoals, report.awayGoals]);
    assert.equal(report.decidedBy, 'regular');
    checkTable(state);
  } else {
    assert.deepEqual(state.table, before.table);
    const entry = before.calendar[before.week];
    const tie = state.cupBracket.find(t => t.round === entry.cupRound && t.mine);
    assert.ok(tie);
    if (entry.cupLeg !== 1) assert.equal(tie.winner, report.won ? before.clubName : fixture.opponent);
  }
  checkCup(state);
  return row.score;
}

export function checkReserve2019({ game, storage, hash, raw }) {
  const { cm, keyedRng, saveFence } = game;
  const previous = cm.engineRegistrations(), clock = Date.now, random = Math.random;
  const stored = new Map(storage);
  const log = { reloads: 0, peakChars: 0, league: 0, fixtures: [], cup: [] };
  const stamp = s => hash([s.eraId, s.startYear, s.season, s.week, s.clubName, s.budget, s.worldSeed, s.leagueOverrides,
    s.italianLega2018, s.italianReserveExit, s.italianThirdTier, s.italianLowerPool, s.italianReserveClubs,
    s.calendar, s.live, s.table, s.resultLog, s.pairResults, s.cupBracket, s.cupDraw, s.cupRound, s.domesticCupScorers,
    s.squad.map(p => [p.id, p.name, p.age, p.rating, p.contractYears, p.apps, p.comp, p.fitness]), s.history]);
  function read(s) {
    const held = stamp(s);
    assert.equal(cm.saveCareer(s), true);
    const saved = storage.get(cm.SAVE_KEY);
    assert.ok(saved?.length);
    log.peakChars = Math.max(log.peakChars, saved.length);
    const next = cm.loadCareer();
    assert.ok(next);
    assert.equal(stamp(next), held, '2019 career changed on reload');
    log.reloads++;
    return next;
  }

  function play(state, fixture) {
    const s = read(state);
    const frozen = storage.get(cm.SAVE_KEY);
    const seed = ['Serie B 2019', s.worldSeed, s.clubName, s.week, fixture.opponent].join('|');
    const begin = () => {
      Math.random = keyedRng(seed);
      const copy = cm.loadCareer(frozen);
      assert.ok(copy);
      return copy;
    };
    // Quick Sim can coach. Watching without interventions must agree
    // with the same engine's no-coach control on goals and every scorer.
    const quick = cm.playNextEntry(begin(), { skipHalftime: true });
    const quickScore = result(s, quick, fixture);
    read(quick.state);
    const control = cm.playNextEntry(begin(), { skipHalftime: true, noCoach: true });
    const controlScore = result(s, control, fixture);
    const first = cm.playNextEntry(begin());
    assert.equal(first.kind, 'halftime');
    const opening = first.state.live;
    assert.equal(opening.opponent, fixture.opponent);
    assert.equal(opening.home, fixture.home);
    const league = fixture.competition === 'league';
    const held = kickoffLedger(s, first.state, quick.state, control.state, league);
    if (league) {
      const players = checkRoster(cm, s);
      const sheet = [...opening.oppXi, ...opening.oppBench];
      assert.equal(opening.oppXi.length, 11);
      assert.equal(opening.oppBench.length, 7);
      assert.equal(new Set(sheet.map(p => p.n)).size, 18);
      assert.equal(opening.oppXi.filter(p => p.p === 'GK').length, 1);
      const formation = cm.FORMATIONS[opening.oppFormationIndex];
      assert.ok(formation && opening.oppXi.every((p, i) => formation.slots[i].allowed.includes(p.p)));
      for (const p of sheet) {
        const source = players.find(r => r.n === p.n);
        assert.ok(source && source.r === p.r && source.p === p.p && p.g, p.n);
      }
      assert.deepEqual(quick.report.detail.oppXi, opening.oppXi);
      assert.deepEqual(control.report.detail.oppXi, opening.oppXi);
    }
    function pause(state, minute, plus) {
      const saved = read(cm.markLiveMinute(state, minute, plus));
      assert.equal(saved.week, s.week);
      assert.equal(saved.live.minute, minute);
      for (const key of ['table', 'cupBracket', 'resultLog']) assert.deepEqual(saved[key], s[key], key);
      assert.deepEqual(saved.pairResults, held);
      assert.deepEqual(scores(saved), scores(s));
      assert.deepEqual(saved.live.oppXi, opening.oppXi);
      assert.deepEqual(saved.live.oppBench, opening.oppBench);
      if (minute !== 26 && minute !== 63) return saved;
      const resumed = cm.playNextEntry(saved);
      assert.equal(resumed.kind, 'halftime');
      assert.deepEqual(resumed.state.live, saved.live);
      assert.deepEqual(resumed.state.pairResults, held);
      return resumed.state;
    }
    const half = pause(pause(first.state, 26), 45, opening.added.h1);
    const full = pause(pause(cm.startSecondHalf(half), 63), 90);
    const extra = cm.isExtraTimeDue(full);
    if (extra) assert.ok(!league && fixture.extraTime);
    const whistle = extra ? pause(cm.startExtraTime(full), 105) : full;
    const live = cm.resumeMatch(whistle, true);
    const score = result(s, live, fixture);
    const end = read(live.state);
    assert.equal(score, controlScore);
    for (const key of ['home', 'away', 'homeGoals', 'awayGoals', 'myScorers', 'oppScorers', 'decidedBy', 'shootout'])
      assert.deepEqual(live.report[key], control.report[key], key);
    for (const key of ['table', 'pairResults', 'cupBracket', 'domesticCupScorers'])
      assert.deepEqual(end[key], control.state[key], key);
    if (league) {
      assert.deepEqual(live.report.detail.oppXi, opening.oppXi);
      assert.equal(live.report.detail.oppFormationIndex, opening.oppFormationIndex);
      for (const g of live.report.oppScorers) if (!g.og) {
        assert.ok([...opening.oppXi, ...opening.oppBench].some(p => p.n === g.name), g.name);
        assert.ok(live.report.detail.timeline.some(e => e.kind === 'goal' && e.side === 'opp'
          && e.minute === g.minute && e.text.includes(g.name)), g.name);
      }
    }
    (league ? log.fixtures : log.cup).push({ week: s.week, home: fixture.home, opponent: fixture.opponent,
      quickScore, controlScore, live: score, decision: live.report.decidedBy });
    return end;
  }

  try {
    let ticks = Date.UTC(2026, 7, 1);
    Date.now = () => ticks++;
    Math.random = keyedRng('Serie B 2019|open|' + JSON.parse(raw).worldSeed);
    saveFence.release(cm.SAVE_KEY);
    storage.set(cm.SAVE_KEY, raw);
    let state = cm.loadCareer();
    assert.ok(state);
    assert.equal(state.eraId, 'era2010');
    assert.equal(state.season, 10);
    assert.equal(state.week, 0);
    assert.equal(state.italianLega2018, 1);
    assert.ok(!state.italianReserveExit && !state.live && !state.pendingSummary);
    assert.equal(cm.careerLeagueOf(state).id, serieB);
    assert.ok(state.leagueOverrides[serieA].includes('Juventus'));
    assert.ok(state.leagueOverrides[serieB].includes(reserve));
    assert.equal(state.leagueClubs.length, 20);
    state = read(state);
    checkRoster(cm, state);
    const field = checkCup(state);
    const meetings = state.calendar.filter(e => e.type === 'league' && cm.fixtureFor(state, e)?.opponent === reserve);
    assert.equal(meetings.length, 2);
    assert.equal(new Set(meetings.map(e => cm.fixtureFor(state, e).home)).size, 2);
    while (state.week < state.calendar.length) {
      const week = state.week, entry = state.calendar[week], fixture = cm.fixtureFor(state, entry);
      if (fixture && (entry.type === 'cup' || entry.type === 'league' && fixture.opponent === reserve)) {
        state = play(state, fixture);
      } else {
        Math.random = keyedRng(['Serie B 2019|other', state.worldSeed, state.clubName, week].join('|'));
        const tick = cm.playNextEntry(state, { skipHalftime: true, untilWeek: week + 1 });
        assert.ok(!tick.blocked, tick.blocked);
        state = tick.state;
      }
      assert.equal(state.week, week + 1);
      assert.ok(!state.sacked && !state.retired);
      if (entry.type === 'league') log.league++;
      checkCup(state);
    }
    const closed = read(state);
    checkTable(closed);
    assert.equal(log.fixtures.length, 2);
    assert.equal(new Set(log.fixtures.map(f => f.home)).size, 2);
    assert.ok(log.cup.length >= 1);
    assert.equal(log.league, 38);
    assert.equal(Object.keys(scores(closed)).length, 380);
    assert.ok(closed.table.every(t => t.w + t.d + t.l === 38));
    const done = read(cm.finishSeason(closed).state);
    assert.equal(done.cupBracket.length, 15);
    assert.ok(done.cupBracket.every(t => t.winner));
    assert.ok(!done.pendingSummary.offers.some(o => o.club === reserve));
    assert.deepEqual(checkCup(done), field);
    console.log('RESERVE 2019', JSON.stringify({ ...log, club: done.clubName, games: Object.keys(scores(done)).length,
      reserveTable: done.table.find(r => r.club === reserve), cupWinner: done.cupBracket.find(t => t.round === 'F').winner }));
    return log;
  } finally {
    Date.now = clock;
    Math.random = random;
    cm.restoreEngineRegistrations(previous);
    saveFence.release(cm.SAVE_KEY);
    storage.clear();
    for (const [key, value] of stored) storage.set(key, value);
  }
}
