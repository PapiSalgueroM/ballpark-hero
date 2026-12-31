// Run with clubManagerCareerContinuity.mjs --italian-field.
// RSSSF tablesi/ital2011.html, fifth round. Independent of the game draw.
import assert from 'node:assert/strict';
import { foundClub } from './clubManagerFoundingCup.mjs';

const opening = [
  ['Juventus', 'Catania'], ['Roma', 'Lazio'], ['Napoli', 'Bologna'], ['Inter Milan', 'Genoa'],
  ['Sampdoria', 'Udinese'], ['AC Milan', 'Bari'], ['Palermo', 'Chievo Verona'], ['Parma', 'Fiorentina'],
];
const outside = ['Brescia', 'Cagliari', 'Cesena', 'Lecce'];

export function compareCoppaLive(s, { game, read, stats }) {
  const { cm } = game;
  const entry = s.calendar[s.week];
  const seed = 'Italy 2010 | ' + entry.cupRound + (entry.cupLeg ?? 0);
  const raw = JSON.stringify(s);
  const begin = () => {
    Math.random = game.keyedRng(seed);
    return cm.loadCareer(raw);
  };
  const quick = cm.playNextEntry(begin(), { skipHalftime: true, noCoach: true });
  const half = cm.playNextEntry(begin());
  assert.equal(half.kind, 'halftime');
  const h1 = read(cm.markLiveMinute(half.state, 45, half.state.live.added.h1));
  const h2 = read(cm.markLiveMinute(cm.startSecondHalf(h1), 90));
  const final = cm.isExtraTimeDue(h2) ? read(cm.markLiveMinute(cm.startExtraTime(h2), 105)) : h2;
  const { state, report } = cm.resumeMatch(final, true);
  const end = read(state);
  for (const key of ['home', 'away', 'homeGoals', 'awayGoals', 'myScorers', 'oppScorers', 'tie', 'decidedBy', 'shootout']) {
    assert.deepEqual(report[key], quick.report[key], key);
  }
  assert.deepEqual(end.cupBracket, quick.state.cupBracket);
  assert.deepEqual(end.domesticCupScorers, quick.state.domesticCupScorers);
  if (s.italianDates?.fixtures && game.isoDate(game.entryDatesOf(s)[s.week]) === '2011-05-10') {
    // The only game between Sunday's league round and Tuesday's semifinal
    // was Juventus vs Chievo on Monday. Account for both sides exactly.
    const pair = 'Juventus|Chievo Verona';
    assert.equal(s.pairResults.seriea2010[pair], undefined);
    const [h, a] = end.pairResults.seriea2010[pair];
    assert.deepEqual(end.pairResults.seriea2010, { ...s.pairResults.seriea2010, [pair]: [h, a] });
    const expected = s.table.map(row => {
      if (row.club !== 'Juventus' && row.club !== 'Chievo Verona') return row;
      const [gf, ga] = row.club === 'Juventus' ? [h, a] : [a, h];
      return { ...row, gf: row.gf + gf, ga: row.ga + ga, w: row.w + Number(gf > ga),
        d: row.d + Number(gf === ga), l: row.l + Number(gf < ga),
        pts: row.pts + (gf > ga ? 3 : Number(gf === ga)) };
    });
    assert.deepEqual(end.table, expected);
    assert.deepEqual(end.table, quick.state.table);
  } else {
    assert.deepEqual(end.table, s.table);
  }
  const tie = end.cupBracket.find(t => t.mine && t.round === entry.cupRound);
  if (entry.cupRound !== 'F') assert.equal(report.home, entry.cupLeg === 2 ? tie.away : tie.home);
  console.log('FIELD LIVE', entry.cupRound, entry.cupLeg ?? 0, report.home, report.homeGoals, report.awayGoals, report.away, report.decidedBy);
  stats.live++;
  return end;
}

export function checkItalianField({ game, storage, reopen, checkTable, hash }) {
  const { cm } = game;
  const old = cm.engineRegistrations(), random = Math.random, now = Date.now;
  const stats = { reloads: 0, peakChars: 0, signings: 0, clubs: 0, moves: 0, live: 0, summers: 0 };
  const bracket = s => s.italianAwayCup?.bracket ?? s.cupBracket;
  const ledger = s => s.italianAwayCup?.scorers ?? s.domesticCupScorers;
  const snapshot = s => hash([s.cupRound, s.cupDraw, s.cupExit, s.live, s.pairResults, bracket(s), ledger(s)]);
  function read(s) {
    const before = snapshot(s);
    const save = reopen(s, stats);
    assert.equal(snapshot(save), before);
    assert.equal(save.italianCupField, 1);
    const ties = bracket(save);
    let field = opening;
    for (const stage of ['R16', 'QF', 'SF', 'F']) {
      const round = ties.filter(t => t.round === stage);
      assert.deepEqual(round.map(t => [t.home, t.away]), field);
      const winners = round.map(t => t.winner).filter(Boolean);
      field = Array.from({ length: winners.length >> 1 }, (_, i) => winners.slice(2 * i, 2 * i + 2));
    }
    return save;
  }
  function start(club) {
    cm.restoreEngineRegistrations(old);
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    let clock = Date.UTC(2026, 7, 1);
    Date.now = () => clock++;
    Math.random = game.keyedRng('field|' + club);
    const s = club === 'Rowan Borough'
      ? foundClub(game, storage, game.CAREER_RULES, stats, 'era2010', 150, 'seriea').fresh
      : cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined, game.CAREER_RULES);
    return read(game.openTrainingYear(cm.beginLeagueCoachSeason(game.turnOnNoSack(s))));
  }
  function step(s, untilWeek) {
    const next = cm.playNextEntry(s, { skipHalftime: true, noCoach: true, untilWeek }).state;
    assert.ok(next.week > s.week && !next.sacked);
    return read(next);
  }
  function move(s, club, league = 'seriea2010') {
    const offer = game.germanOfferRecord(s, club);
    if (outside.includes(club)) assert.equal(offer?.cup, 'Outside the last 16');
    const open = { club, league, tier: 1, season: 1, week: s.week, matchesLeft: 1, roll: 0, status: 'accepted' };
    const before = snapshot(s);
    const joined = game.joinClubNow({ ...s, jobHunt: { open, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } });
    assert.equal(before, snapshot(s));
    assert.equal(joined?.clubName, club);
    const next = read(joined);
    assert.deepEqual(bracket(next), bracket(s).map(t => ({ ...t, mine: t.home === club || t.away === club })));
    assert.deepEqual(ledger(next), ledger(s));
    assert.deepEqual(next.pairResults.seriea2010, s.pairResults.seriea2010);
    stats.moves++;
    console.log('MOVE', s.clubName, club, offer?.cup, ledger(s).nights, 'nights kept');
    return next;
  }
  function finish(s) {
    while (s.week < s.calendar.length) s = step(s);
    assert.equal(bracket(s).filter(t => t.winner).length, 15);
    assert.equal(ledger(s).nights, 5);
    const goals = bracket(s).reduce((total, t) => total + t.homeGoals + t.awayGoals, 0);
    const book = ledger(s);
    assert.equal(book.players.reduce((total, p) => total + p[3], book.ownGoals + book.unresolved), goals);
    assert.equal(Object.keys(s.pairResults.seriea2010).length, 380);
    const review = cm.finishSeason(s);
    checkTable(review);
    const next = reopen(cm.startNextSeason(read(review.state)), stats);
    assert.equal(next.italianCupField, undefined);
    assert.equal(next.italianCupLegs, undefined);
    assert.equal(next.season, 2);
    console.log('SUMMER', s.clubName, 'winner', bracket(s).at(-1).winner, goals, 'goals, 380 league fixtures');
    stats.summers++;
    return s;
  }
  const live = s => compareCoppaLive(s, { game, read, stats });

  try {
    for (const club of [...opening.flat(), ...outside, 'Rowan Borough']) {
      const s = start(club);
      const slot = s.customClub?.replacedClub ?? club;
      const pair = opening.find(p => p.includes(slot));
      if (s.customClub) assert.equal(slot, 'Cesena');
      assert.equal(s.cupDraw.R16, pair?.find(name => name !== slot));
      assert.equal(s.boardObjectives.some(o => o.id === 'cup'), !!pair);
      assert.equal(s.cupRound, pair ? 'R16' : 'out');
      assert.equal(s.cupExit, null);
      assert.equal(s.cupBracket.filter(t => t.mine).length, Number(!!pair));
      stats.clubs++;
      if (club === 'Rowan Borough' || club === 'Cesena') {
        const end = finish(s);
        assert.equal(end.cupExit, null);
        assert.equal(end.resultLog.filter(row => row.competition === 'cup').length, 0);
      }
    }
    let s = start('Real Madrid');
    while (!s.italianAwayCup.bracket.some(t => t.round === 'QF')) s = step(s);
    const cesena = move(s, 'Cesena');
    assert.equal(cesena.cupExit, null);
    assert.equal(cesena.boardObjectives.some(o => o.id === 'cup'), false);
    assert.equal(cesena.resultLog.filter(row => row.competition === 'cup').length, 0);
    const first = cesena.cupBracket.find(t => t.round === 'R16');
    const lost = first.winner === first.home ? first.away : first.home;
    s = move(cesena, lost);
    assert.equal(s.cupExit, 'R16');
    assert.equal(s.resultLog.filter(row => row.competition === 'cup').length, 1);
    s = move(s, first.winner);
    assert.equal(s.cupRound, 'QF');
    finish(s);

    s = start('Lazio');
    for (const round of ['R16', 'QF', 'SF', 'SF', 'F']) {
      const ties = s.cupBracket.filter(tie => tie.round === round);
      const t = ties.find(tie => tie.mine) ?? ties[0];
      assert.ok(t && !t.winner);
      if (!t.mine) s = move(s, t.home);
      // An idle European final can now precede the Coppa final. Stop at the
      // tie even if the quick sim would otherwise skip through both dates.
      const target = s.calendar.findIndex((e, i) => i >= s.week && e.type === 'cup');
      while (s.week < target) s = step(s, target);
      assert.equal(s.week, target);
      assert.equal(s.calendar[s.week]?.cupRound, round);
      s = live(s);
      if (s.cupBracket.some(tie => tie.round === 'SF' && tie.leg1 && !tie.winner)) {
        const mine = s.cupBracket.find(tie => tie.round === 'SF' && tie.mine);
        const other = mine.away === s.clubName ? mine.home : mine.away;
        s = move(s, 'Real Madrid', 'laliga2010');
        s = move(s, other);
      }
    }
    finish(s);
    assert.equal(stats.clubs, 21);
    assert.equal(stats.signings, 15);
    assert.equal(stats.live, 5);
    assert.equal(stats.summers, 4);
    console.log('COPPA FIELD', JSON.stringify(stats));
  } finally {
    cm.restoreEngineRegistrations(old);
    Math.random = random;
    Date.now = now;
  }
}
