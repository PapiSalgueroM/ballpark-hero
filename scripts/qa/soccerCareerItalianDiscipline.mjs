// TZ=UTC node scripts/qa/soccerCareerItalianDiscipline.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { clubs, game, seed } from './soccerCareerSerieA.mjs';
import { reviewGermanHistory as offseason } from './soccerCareerGermanSeason.mjs';

const view = game.readPendingPlayedLeague;
const advance = (state, action) => game.advanceCareerPlayedLeague(state, clubs, action);
const reload = state => read(game.serializeSoccerCareerSave(state, 1));

function sign(year, position, name, club) {
  seed(2311597295);
  const skills = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  const start = year - 2;
  const era = start < 2010 ? '2000s' : start < 2020 ? '2010s' : '2020s';
  const youth = game.initCareer(name, 'Italy', position, era, skills, 81, start, clubs, null, 88, null, null, club);
  seed(12309);
  const contracts = game.advanceYouthYear(youth, clubs);
  const home = contracts.pendingOffers.find(o => o.club.name === club);
  assert.ok(home, year + ' ' + club + ' academy offer');
  seed(12310);
  return { ...game.acceptOffer(contracts, home), historicalLeagueFields: 1, historicalSerieA: 1, italianMatchModel: 1,
    historicalCoppaThrough: 2025, ...(year < 2008 && { historicalCoppa: 1, historicalCoppaPlay: 1 }),
    historicalLigue1: 1, historicalLaLiga: 1, historicalPremier: 1, historicalBundesliga: 1, europeanAccess: 2 };
}

function open(player, offset = 0) {
  seed(1388345438 + offset);
  return game.advanceProSeason(player, clubs, true, false, false, true);
}

let reloads = 0;
function read(raw) {
  const state = game.parseSoccerCareerSave(raw);
  assert.ok(game.isSoccerCareerSave(state));
  reloads++;
  return state;
}

function fast(day) {
  if (day.coppaMatch?.due) return { kind: 'coppa', action: {
    fixture: day.coppaMatch.day.fixture, kind: day.coppaMatch.review ? 'continue' : 'sim',
  } };
  if (day.defensePending) return { kind: 'defense', id: day.defensePending.id, choice: 'fast' };
  if (day.pending) return { kind: 'goal', id: day.pending.id, choice: 'fast' };
  if (day.tiebreak) return { kind: 'tiebreak', id: day.tiebreak.id };
  return { kind: day.state === 'finished' ? 'finish' : 'next-decision' };
}

const references = new Map();
function legacy(profile) {
  const [year, position, name, club, offset = 0] = profile;
  const hash = createHash('sha256');
  let state, loads = 0;
  function save(next) {
    assert.notEqual(next, state);
    const raw = game.serializeSoccerCareerSave(next, 1);
    hash.update(raw.length + ':' + raw, 'utf16le');
    state = read(raw);
    loads++;
  }
  save(sign(year, position, name, club));
  save(open(state, offset));
  const initial = state.pendingPlayedLeague;
  const proposal = [initial.season.yellowCards, initial.season.redCards];
  let final;
  for (let step = 0; step < 90; step++) {
    const day = view(state);
    assert.equal(day.year, year);
    assert.equal(day.league, 'Serie A');
    assert.equal(day.discipline, undefined);
    const action = fast(day);
    if (action.kind === 'finish') {
      final = day;
      seed(44);
    }
    save(advance(state, action));
    if (final) break;
  }
  const row = state.seasons.at(-1);
  const ledger = game.readCareerPlayedLeague(row);
  assert.equal(row.year, year);
  assert.equal(ledger.rounds.length, 38);
  assert.equal(row.leagueApps, final.stats.apps);
  const own = game.playedLeagueOwnResults(ledger);
  assert.equal(own.length, 38);
  assert.ok(own.every(m => !m.personalDiscipline));
  assert.deepEqual([row.yellowCards, row.redCards], proposal);
  const sheets = year < 2026 ? game.coppaSheets(game.readCupRun(row).coppa) : [];
  if (year < 2026) assert.ok(sheets.length);
  assert.ok(sheets.every(sheet => sheet.personalDiscipline === undefined));
  references.set(profile, { ledger, sheets });
  return { year, loads, cards: proposal, cups: sheets.length, sha256: hash.digest('hex') };
}

// Source 0ae169927a7805284e958f15c59cc4c9e8b964a9. Each digest covers the
// length and exact UTF-16 bytes of every save, through season settlement.
// Year, role, player, academy, draw offset, loads, yellows, reds, cup legs, digest.
const history = [
  [2005, 'ST', 'Gio Ferri', 'Inter Milan', 0, 30, 2, 0, 8,
    '35ac2b02e6ae534ccec5de7ccfcc818f0aed4199be25c18a8acade7a14f1f130'],
  [2008, 'GK', 'Paolo Serra', 'Juventus', 0, 18, 1, 0, 4,
    'ba01c5b68059762fb7e67af6c730a91891e41cae2f7ee6f32807ae675f1e4ea2'],
  [2014, 'CB', 'Franco Corsi', 'AC Milan', 0, 24, 5, 0, 5,
    'f467c7a5ef0ece35b0680f46a92f1b8a05333570e63e61b802e8cb233d6616d5'],
  [2015, 'CM', 'Elia Marino', 'Roma', 0, 20, 6, 0, 5,
    'c031e7955ae5468d82c9b810449926ca2403a7b2da3c8e5adf2e755c8ef58e56'],
  [2020, 'ST', 'Gio Ferri', 'Inter Milan', 0, 10, 2, 0, 2,
    'b58137349942534f419e9fac2e28a82990686f158f7f8dd8eb0fa3f888673de8'],
  [2022, 'CB', 'Leo Romano', 'Juventus', 0, 22, 4, 0, 4,
    'eb5192e71a3b64cdbfe960f83527b72487aea9739de5d81163fe6cb46f555a0b'],
  [2023, 'CM', 'Dario Conti', 'Inter Milan', 0, 12, 2, 0, 2,
    '5228bea756b9d64397faf9fe48fbfd9adbbaf53f4bfac039d1536ef152c01fd6'],
  [2024, 'GK', 'Paolo Serra', 'Juventus', 0, 20, 1, 0, 4,
    '5712c8013f093f902217a326d2aceb8a4b2c53e34a62776398305f35a4c9614f'],
  [2025, 'ST', 'Gio Ferri', 'Inter Milan', 0, 18, 2, 0, 4,
    '3211be3c41977580bcaf1ee56127019f268564d6e9449186e2b7490bf9e71232'],
  [2025, 'ST', 'Gio Ferri', 'Inter Milan', 9, 11, 7, 1, 2,
    'ccd2e917c4b3bb5564039adaeb5eca0139aa1035b9ccb74335f05ade1d420f85'],
  [2026, 'CB', 'Leo Romano', 'Juventus', 0, 9, 4, 0, 0,
    '333fe53656072de868c3f9586ba054b0f170ba5c3489fcd5d71f5a06f7bfe34c'],
];

function checkHistory() {
  for (const profile of history) {
    const [year, , , , , loads, yellow, red, cups, sha256] = profile;
    assert.deepEqual(legacy(profile), { year, loads, cards: [yellow, red], cups, sha256 });
  }
  console.log('Original Italian career replays', history.length, 'verified saves', reloads);
}

export { sign as signItalianPlayer, open as openItalianSeason, fast as fastItalianAction };

function summer(state) {
  for (let i = 0; state.phase !== 'playing' && i < 45; i++) state = reload(offseason(game, state));
  assert.equal(state.phase, 'playing');
  return state;
}

// Real final-day suspensions. Enzo Ferri earns his fifth single caution,
// Francesco Romano a second yellow. The caller can enable additional rules
// before the season starts, never by changing a completed match.
export function italianSummer(name = 'Enzo Ferri', rules = {}) {
  const player = { ...sign(2025, 'CB', name, 'Inter Milan'), italianDiscipline: 1, ...rules };
  return summer(play(reload(open(reload(player)))).state);
}

// Count straight and second-yellow dismissals independently of the engine.
// Both cautions are reported, neither adds to the accumulation ladder.
function cycle(year, n) {
  const era = year < 2008 ? 2005 : year < 2015 ? 2008 : year < 2019 ? 2015 : 2019;
  const thresholds = {
    2005: [4, 4, 3, 2], 2008: [4, 4, 4, 3, 2],
    2015: [5, 5, 5, 4, 3, 2], 2019: [5, 5, 4, 3, 2],
  };
  return { era, cycles: n, threshold: thresholds[era][n] ?? 1 };
}

function audit(matches, ledger, stops, scenes) {
  const { year, player, club } = ledger;
  const totals = { yellowCards: 0, redCards: 0, cycle: 0, suspensions: 0, italy: cycle(year, 0) };
  const stats = { apps: 0, starts: 0, goals: 0, assists: 0, cleanSheets: 0 };
  let ban = ledger.italianDiscipline.openingBan, back, hidden = 0;
  for (const [i, match] of matches.entries()) {
    const planned = player.appearances[i];
    const report = match.personalDiscipline;
    const { cards, suspended } = report;
    const before = { italy: totals.italy, yellowsBefore: totals.cycle, cards: [],
      ...(ban && { suspended: ban }), ...(back && { back }) };
    assert.deepEqual(report, { ...before, cards });
    const stop = stops.get(i);
    if (stop) {
      assert.deepEqual(stop.discipline, totals);
      assert.deepEqual(stop.next, before);
    }
    if (suspended) {
      assert.ok(stop && stops.has(i + 1), 'Skipped the ban at ' + match.round);
      totals.suspensions++;
    }
    assert.ok(['', 'yellow', 'red', 'yellow,second-yellow'].includes(cards.map(c => c.kind).join(',')));
    const dismissal = cards.find(c => c.kind !== 'yellow');
    const shift = suspended ? null : dismissal ? { ...planned, offAt: dismissal.minute + 1 } : planned;
    assert.deepEqual(match.appearance, shift);
    const present = minute => shift && minute >= shift.onAt && minute < shift.offAt;
    for (const [ix, card] of cards.entries()) {
      assert.ok(Number.isInteger(card.minute) && present(card.minute) && card.minute < planned.offAt);
      if (ix) assert.ok(card.minute > cards[ix - 1].minute);
      if (card.kind !== 'red') totals.yellowCards++;
      if (card.kind !== 'yellow') totals.redCards++;
    }
    for (const scene of scenes.get(i) ?? []) {
      const minute = scene.stop?.minute ?? 91;
      const visible = cards.filter(c => c.minute < minute);
      assert.deepEqual(scene.personalDiscipline, { ...before, cards: visible });
      const pending = dismissal && dismissal.minute >= minute;
      if (pending && planned.offAt !== shift.offAt) hidden++;
      assert.deepEqual(scene.appearance, pending ? planned : shift);
      if (scene.stop) assert.ok(present(minute));
    }
    back = !!ban;
    ban = dismissal?.kind;
    if (!ban && cards.length) totals.cycle++;
    if (totals.cycle === totals.italy.threshold) {
      ban = 'accumulation';
      totals.cycle = 0;
      totals.italy = cycle(year, totals.italy.cycles + 1);
    }
    const us = match.home === club ? 'home' : 'away';
    for (const g of match.goals) {
      if (!g.credit) continue;
      assert.ok(present(g.minute));
      assert.equal(g.side, us);
      if (g.credit === 'player') stats.goals++;
      if (g.credit === 'assist') stats.assists++;
    }
    if (shift) {
      stats.apps++;
      if (shift.onAt === 1) stats.starts++;
      if (['CB', 'GK'].includes(player.position) && shift.offAt - shift.onAt >= 60
        && !match.goals.some(g => g.side !== us && present(g.minute))) stats.cleanSheets++;
    }
  }
  return { totals, stats, ban, hidden };
}

function auditCup(state, row, base, stats, sheets) {
  if (sheets.length) {
    const cup = game.readCupRun(row)?.coppa;
    assert.ok(cup);
    assert.deepEqual(game.coppaSheets(cup), sheets);
    const domestic = game.savedSeasonCompetitions(state, row).find(c => c.id === 'domestic');
    assert.equal(domestic.matches.length, game.coppaTies(cup).length);
    for (const [i, m] of domestic.matches.entries()) {
      const { steps } = game.savedCupReplay(state, row, domestic, i);
      assert.deepEqual(steps.filter(step => !step.shootout).at(-1).score, [m.goalsFor, m.goalsAgainst]);
      assert.equal(steps.filter(s => s.detail?.includes('You scored')).length, m.playerGoals ?? 0);
    }
  }
  const marks = sheets.map(game.coppaMark).filter(Boolean);
  const left = value => base.otherApps ? Math.round(value * Math.max(0, base.otherApps - marks.length) / base.otherApps) : 0;
  const total = key => marks.reduce((sum, m) => sum + Number(m[key]), 0);
  const annual = game.clubWorldCupAnnualStats(row);
  const world = game.readClubWorldCup(row);
  for (const key of ['apps', 'goals', 'assists', 'cleanSheets']) {
    assert.equal(row[key], annual[key] + (world?.[key] ?? 0));
  }
  assert.equal(annual.apps, Math.max(marks.length, base.otherApps) + stats.apps);
  assert.equal(annual.goals, left(base.otherGoals) + stats.goals + total('scored'));
  assert.equal(annual.assists, left(base.otherAssists) + stats.assists + total('assists'));
  assert.equal(annual.cleanSheets, left(base.otherSheets) + stats.cleanSheets + total('clean'));
}

function cupAction({ day, live, review }) {
  if (live?.match.stop) return { kind: 'cup-call', id: live.match.stop.id, choice: 'fast' };
  const kind = review ? 'continue' : !live ? 'cup-start' : live.extraNeeded ? 'cup-extra'
    : live.duel && !live.duel.result ? 'cup-kick' : 'cup-confirm';
  return { kind, fixture: day.fixture, ...(kind === 'cup-kick' && { aim: 'left' }) };
}

// Full engine, every action through the real save codec. The live arm
// makes the same decisions as the skip-to-next-decision arm.
function play(state, live = false) {
  const held = state.pendingPlayedLeague;
  const { ledger, baseline } = held;
  assert.equal(ledger.italianDiscipline.v, 1);
  assert.ok(ledger.italianDisciplineSeal);
  const stops = new Map(), scenes = new Map(), sheets = [];
  let cupStarts = 0, final;
  for (let i = 0; i < 420; i++) {
    const day = view(state);
    assert.equal(day.year, ledger.year);
    const index = day.roundsPlayed;
    const next = day.nextOwn?.personalDiscipline;
    stops.set(index, { next, discipline: day.discipline });
    const cup = day.coppaMatch;
    let action = fast(day);
    if (cup?.due) {
      assert.equal(cup.day.afterLeague, index);
      if (cup.review) {
        const sheet = cup.review.sheet;
        sheets.push(sheet);
        assert.equal(sheet.personalDiscipline, undefined);
        if (next?.suspended && sheet.role === 'Starter') {
          assert.equal(sheet.appearance.onAt, 1);
          cupStarts++;
        }
      }
      if (live && next?.suspended) action = { kind: 'coppa', action: cupAction(cup) };
    } else if (live && day.nextOwn) {
      for (const round of day.rounds.slice(index + 1)) {
        assert.ok(round.matches.every(m => !m.personalDiscipline));
      }
      const fixture = day.nextOwn.id;
      if (!day.live) {
        action = { kind: 'kickoff', fixture };
        scenes.set(index, []);
      } else {
        scenes.get(index).push(day.live);
        const stop = day.live.stop;
        action = stop ? { kind: 'match-call', id: stop.id, choice: 'fast' } : { kind: 'whistle', fixture };
      }
    } else if (action.kind === 'finish') {
      final = day;
      seed(44);
    }
    const changed = advance(state, action);
    assert.notEqual(changed, state, JSON.stringify([ledger.year, ledger.club, index, action]));
    if (action.kind === 'coppa') assert.deepEqual(changed.pendingPlayedLeague.ledger, state.pendingPlayedLeague.ledger);
    state = reload(changed);
    if (action.kind === 'coppa' || action.kind === 'match-call') {
      assert.equal(advance(state, action), state, 'Replayed ' + action.kind);
    }
    if (final) break;
  }
  assert.equal(final?.roundsPlayed, 38);
  const row = state.seasons.at(-1);
  const saved = game.readCareerPlayedLeague(row);
  assert.ok(saved);
  const matches = game.playedLeagueOwnResults(saved);
  assert.equal(matches.length, 38);
  if (live) assert.equal(scenes.size, 38);
  const { totals, stats, ban, hidden } = audit(matches, ledger, stops, scenes);
  assert.deepEqual(final.discipline, totals);
  assert.deepEqual(final.stats, stats);
  assert.deepEqual(game.playedLeagueView(saved).discipline, totals);
  assert.equal(row.leagueApps, stats.apps);
  assert.equal(row.playedItalianDisciplineSeal, ledger.italianDisciplineSeal);
  assert.equal(row.leagueSuspensions, totals.suspensions || undefined);
  assert.equal(row.suspensionMatches, held.season.suspensionMatches);
  assert.equal(state.pendingItalianBan, ban);
  if (ledger.league === 'Serie A') {
    assert.equal(row.yellowCards, totals.yellowCards);
    assert.equal(row.redCards, totals.redCards);
    for (const change of [{ playedItalianDisciplineSeal: undefined }, { yellowCards: totals.yellowCards + 1 },
      { redCards: totals.redCards + 1 }, { leagueSuspensions: totals.suspensions + 1 }]) {
      assert.equal(game.readCareerPlayedLeague({ ...row, ...change }), null);
    }
    auditCup(state, row, baseline, stats, sheets);
  }
  const reports = matches.map(({ id, appearance, personalDiscipline, goals }) => ({ id, appearance, personalDiscipline, goals }));
  return { state, sheets, stats, totals, reports, cupStarts, hidden, table: final.table };
}

function checkEras() {
  let cups = 0, bookings = 0, served = 0;
  for (const profile of history) {
    const [year, position, name, club, offset] = profile;
    const player = sign(year, position, name, club);
    const state = reload(open(reload({ ...player, italianDiscipline: 1 }), offset));
    const held = state.pendingPlayedLeague;
    const reference = references.get(profile);
    assert.equal(view(state).year, year);
    assert.equal(held.ledger.edition, reference.ledger.edition);
    assert.deepEqual(held.ledger.player, reference.ledger.player);
    assert.equal(view({ ...state, italianDiscipline: undefined }), null);
    assert.equal(view({ ...state, italianDiscipline: 2 }), null);
    for (const change of [{ italianDiscipline: { v: 2 } }, { italianDisciplineSeal: undefined },
      { italianDiscipline: undefined, italianDisciplineSeal: undefined }]) {
      const ledger = { ...held.ledger, ...change };
      assert.equal(view({ ...state, pendingPlayedLeague: { ...held, ledger } }), null);
    }
    const actual = play(state);
    assert.deepEqual(actual.sheets, reference.sheets);
    if (year === 2025 && offset === 9) {
      assert.deepEqual([held.season.yellowCards, held.season.redCards], [7, 1]);
      assert.notDeepEqual([actual.totals.yellowCards, actual.totals.redCards], [7, 1]);
    }
    cups += actual.sheets.length;
    bookings += actual.totals.yellowCards;
    served += actual.totals.suspensions;
  }
  console.log('Dated and generated Serie A', history.length, 'seasons, unchanged Coppa sheets', cups,
    'reported cautions', bookings, 'bans served', served);
}

function checkLive() {
  const player = { ...sign(2025, 'CB', 'Federico Serra', 'Inter Milan'), italianDiscipline: 1 };
  const initial = reload(open(reload(player)));
  const fastRun = play(reload(initial));
  const live = play(reload(initial), true);
  assert.deepEqual(live.reports, fastRun.reports);
  assert.deepEqual(live.stats, fastRun.stats);
  assert.deepEqual(live.totals, fastRun.totals);
  assert.deepEqual(live.table, fastRun.table);
  assert.equal(live.cupStarts, 1);
  assert.equal(fastRun.cupStarts, 1);
  assert.ok(live.hidden > 0);
  assert.deepEqual(live.reports[12].personalDiscipline.cards.at(-1), { kind: 'second-yellow', minute: 13 });
  assert.equal(live.reports[13].personalDiscipline.suspended, 'second-yellow');
  assert.equal(live.reports[14].personalDiscipline.back, true);
  assert.equal(live.sheets[0].role, 'Starter');
  console.log('Round 13 dismissal, Coppa start, round 14 ban and round 15 return, hidden dismissal stops', live.hidden);
}

// A second cycle is where two pairs of adjacent rulebooks first diverge.
// Play both sides of every boundary with enough single cautions to reach it.
function checkRuleChanges() {
  const cases = [
    [2007, 'Leo Rossi', 3], [2008, 'Leo Rossi', 4],
    [2014, 'Vito Rossi', 4], [2015, 'Paolo Rossi', 5],
    [2018, 'Jacopo Rossi', 5], [2019, 'Jacopo Serra', 4],
  ];
  for (const [year, name, threshold] of cases) {
    const player = { ...sign(year, 'CB', name, 'Inter Milan'), italianDiscipline: 1 };
    const closing = play(reload(open(reload(player))));
    assert.equal(closing.totals.italy.cycles, 2);
    assert.equal(closing.totals.italy.threshold, threshold);
    if (year !== 2007 && year !== 2018) continue;
    assert.equal(closing.state.pendingItalianBan, 'accumulation');
    const opening = reload(open(summer(closing.state), 1));
    const first = view(opening).nextOwn.personalDiscipline;
    assert.equal(first.suspended, 'accumulation');
    assert.deepEqual(first.italy, cycle(year + 1, 0));
    const next = play(opening);
    assert.equal(next.reports[0].appearance, null);
    assert.equal(next.reports[1].personalDiscipline.back, true);
    const archived = next.state.seasons.find(row => row.year === year);
    assert.deepEqual(game.playedLeagueView(game.readCareerPlayedLeague(archived)).discipline, closing.totals);
  }
  console.log('Six seasons across three rule changes reached the third threshold, two closing bans served under new rules');
}

function direct(player, reason) {
  function season(opening, year) {
    seed(1388345438 + year - 2025);
    const end = reload(game.advanceProSeason(reload(opening), clubs));
    assert.equal(end.pendingPlayedLeague, undefined);
    assert.equal(end.seasons.at(-1).year, year);
    return end;
  }
  const control = reload(player);
  delete control.italianDiscipline;
  delete control.pendingItalianBan;
  const ordinary = season(control, 2026).seasons.at(-1);
  const end = season(player, 2026);
  const row = end.seasons.at(-1);
  assert.equal(row.playedLeague, undefined);
  assert.equal(row.servedItalianBan, reason);
  assert.equal(row.leagueSuspensions, 1);
  assert.equal(row.leagueApps, ordinary.leagueApps - 1);
  assert.equal(end.pendingItalianBan, undefined);
  const next = season({ ...summer(end), pendingItalianBan: reason }, 2027);
  assert.equal(next.seasons.at(-1).servedItalianBan, undefined);
  assert.equal(next.seasons.at(-1).leagueSuspensions, undefined);
  assert.equal(next.pendingItalianBan, undefined);
}

// Neither Juventus in 2006/07 nor Monza in 2025/26 has a Serie A
// calendar. There are still domestic league appearances to serve a ban.
function checkRelegationGap() {
  for (const [year, club, name, reason, titleDraw] of [
    [2005, 'Juventus', 'Federico Serra', 'red', 7],
    [2024, 'Monza', 'Elia Ferri', 'accumulation', 10],
  ]) {
    const player = { ...sign(year, 'CB', name, club), italianDiscipline: 1, internationalDiscipline: 1 };
    const closing = play(reload(open(reload(player))));
    const off = summer(closing.state);
    assert.equal(off.pendingItalianBan, reason);
    assert.equal(off.currentClub, club);
    assert.equal(game.canOfferPlayedLeague(off, clubs), false);
    const control = reload(off);
    delete control.italianDiscipline;
    delete control.pendingItalianBan;
    const ordinary = reload(open(control, 1)).seasons.at(-1);
    const served = reload(open(reload(off), 1));
    const row = served.seasons.at(-1);
    assert.equal(row.year, year + 1);
    assert.equal(row.club, club);
    assert.equal(row.playedLeague, undefined);
    assert.equal(row.leagueTitle, false);
    assert.equal(row.leagueFinish, undefined);
    assert.equal(row.servedItalianBan, reason, club + ' ' + row.year);
    assert.equal(row.leagueSuspensions, 1);
    assert.equal(row.leagueApps, ordinary.leagueApps - 1);
    assert.equal(served.pendingItalianBan, undefined);
    // Replay a draw where the old projection would award a league title
    // in the missing year. A top-flight finish would be invented too.
    const alternate = reload(open(reload(off), titleDraw)).seasons.at(-1);
    assert.equal(alternate.leagueTitle, false);
    assert.equal(alternate.leagueFinish, undefined);
    assert.equal(alternate.servedItalianBan, reason);
    const returned = reload(open(summer(served), 2));
    const day = view(returned);
    assert.equal(day.year, year + 2);
    assert.equal(day.league, 'Serie A');
    assert.equal(day.club, club);
    assert.equal(day.nextOwn.personalDiscipline.suspended, undefined);
    assert.equal(returned.pendingItalianBan, undefined);
    assert.equal(returned.seasons.at(-1).servedItalianBan, reason);
    console.log(club, row.year, reason, 'served without a top-flight calendar, clear on return');
  }
}

function checkCarry() {
  function opener(state, league, reason) {
    assert.equal(state.pendingItalianBan, reason);
    direct(state, reason);
    for (const reminder of [reason, undefined, 'unknown', 'red']) {
      const next = reload(open(reload({ ...state, pendingItalianBan: reminder }), 1));
      const day = view(next);
      assert.equal(day.year, 2026);
      assert.equal(day.league, league);
      assert.equal(day.nextOwn.personalDiscipline.suspended, reason);
      assert.equal(day.nextOwn.personalDiscipline.yellowsBefore, 0);
      assert.deepEqual(day.discipline.italy, cycle(2026, 0));
    }
    const run = play(reload(open(reload(state), 1)));
    assert.equal(run.reports[0].appearance, null);
    assert.equal(run.reports[1].personalDiscipline.back, true);
    assert.ok(run.totals.suspensions >= 1);
    assert.equal(run.state.pendingItalianBan, undefined);
    console.log('2026', state.currentClub, league, reason, 'served on played and automatic paths');
  }

  opener(italianSummer('Enzo Ferri'), 'Serie A', 'accumulation');
  const inter = italianSummer('Francesco Romano');
  assert.equal(inter.pendingItalianBan, 'second-yellow');
  seed(24);
  const [offer] = game.generateContractOffers(clubs.filter(c => c.league === 'Serie A' && c.name !== inter.currentClub),
    inter.overall, inter.age);
  const moved = reload(game.acceptOffer(inter, offer));
  assert.notEqual(moved.currentClub, inter.currentClub);
  opener(moved, 'Serie A', 'second-yellow');

  // Pisa was in Serie A for the dated season, but starts the generated
  // 2026/27 season in Serie B. No synthetic promotion or offer is needed.
  const player = { ...sign(2025, 'CB', 'Gio Serra', 'Pisa'), italianDiscipline: 1 };
  const closing = play(reload(open(reload(player))));
  assert.equal(closing.totals.yellowCards, 10);
  assert.deepEqual(closing.totals.italy, { era: 2019, cycles: 2, threshold: 4 });
  opener(summer(closing.state), 'Serie B', 'accumulation');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const original = { random: Math.random, now: Date.now };
  try {
    Date.now = () => 1800000000000;
    checkHistory();
    checkEras();
    checkRuleChanges();
    checkLive();
    checkCarry();
    checkRelegationGap();
    console.log('Italian career save reloads', reloads);
  } catch (error) {
    console.error(error.stack?.replace(/data:text\/javascript;base64,[^: )]+/g, 'engine').slice(0, 1800) || error);
    process.exitCode = 1;
  } finally {
    Date.now = original.now;
    Math.random = original.random;
  }
}
