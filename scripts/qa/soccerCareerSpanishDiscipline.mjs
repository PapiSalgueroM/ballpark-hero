// TZ=UTC node scripts/qa/soccerCareerSpanishDiscipline.mjs
// Play a dated 2025/26 season and its generated successor through the career
// engine. Use the real save codec at each turn, including unconfirmed calls.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { act, clubs, game, saves, seed, view } from './soccerCareerSpanishFixture.mjs';
import { reviewGermanHistory as offseason } from './soccerCareerGermanSeason.mjs';

const team = 'Real Madrid';
const roles = { ST: 'forward', CM: 'midfield', CB: 'back', GK: 'keeper' };
let reloads = 0;

function sign(position, name, year) {
  const skills = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  seed(2311597295);
  const academy = game.initCareer(name, 'Spain', position, '2020s', skills, 81, year - 2, clubs, null, 88, null, null, team);
  seed(12309);
  const offers = game.advanceYouthYear(academy, clubs);
  const home = offers.pendingOffers.find(offer => offer.club.name === team);
  assert.ok(home, name + ' academy offer');
  seed(12310);
  return { ...game.acceptOffer(offers, home), historicalLeagueFields: 1, historicalPremier: 1,
    historicalBundesliga: 1, historicalLaLiga: 1, spanishCalendarEdition: 2, spanishMatchStats: 1 };
}

function open(state, year) {
  seed(1388345438 + year - 2025);
  return game.advanceProSeason(state, clubs, true, false, false, true);
}

function restore(raw) {
  const parsed = saves.parseSoccerCareerSave(raw);
  assert.ok(saves.isSoccerCareerSave(parsed));
  reloads++;
  return parsed;
}

function fast(day) {
  if (day.pending) return { kind: 'goal', id: day.pending.id, choice: 'fast' };
  if (day.defensePending) return { kind: 'defense', id: day.defensePending.id, choice: 'fast' };
  if (day.tiebreak) return { kind: 'tiebreak', id: day.tiebreak.id };
  return { kind: 'round' };
}

// Record only actual serialized states, including each summer. No timers,
// console text, inferred player rows or hand-edited results enter this hash.
function legacy() {
  const hash = createHash('sha256');
  let state, loads = 0;
  function save(next) {
    assert.notEqual(next, state);
    const raw = saves.serializeSoccerCareerSave(next, 1);
    hash.update(raw.length + ':' + raw, 'utf16le');
    state = restore(raw);
    loads++;
    assert.equal(state.spanishDiscipline, undefined);
  }
  save(sign('ST', 'Jo Fields', 2025));
  for (const year of [2025, 2026]) {
    save(open(state, year));
    assert.equal(view(state)?.year, year);
    assert.equal(view(state).discipline, undefined);
    for (let i = 0; i < 90 && view(state).state !== 'finished'; i++) save(act(state, clubs, fast(view(state))));
    assert.equal(view(state).roundsPlayed, 38);
    save(act(state, clubs, { kind: 'finish' }));
    const row = state.seasons.at(-1);
    assert.equal(row.playedSpanishDisciplineSeal, undefined);
    assert.equal(game.readCareerPlayedLeague(row).spanishDiscipline, undefined);
    for (let i = 0; state.phase !== 'playing' && i < 45; i++) save(offseason(game, state));
    assert.equal(state.phase, 'playing');
  }
  return { loads, sha256: hash.digest('hex') };
}

function boundary() {
  for (const year of [2023, 2024, 2025]) {
    const signed = sign('ST', 'Jo Fields', year);
    const prior = open(signed, year);
    const state = restore(saves.serializeSoccerCareerSave(open({ ...signed, spanishDiscipline: 1 }, year), 1));
    const held = state.pendingPlayedLeague;
    assert.equal(view(state)?.year, year);
    assert.equal(held.ledger.edition, prior.pendingPlayedLeague.ledger.edition);
    assert.deepEqual(held.ledger.player, prior.pendingPlayedLeague.ledger.player);
    assert.equal(held.ledger.spanishDiscipline?.v, year >= 2024 ? 1 : undefined);
    if (year < 2024) {
      assert.equal(view(state).discipline, undefined);
      assert.deepEqual(view(state), view(prior));
      continue;
    }
    assert.equal(view({ ...prior, spanishDiscipline: 1 }), null);
    assert.equal(view({ ...state, spanishDiscipline: undefined }), null);
    assert.equal(view({ ...state, spanishDiscipline: 2 }), null);
    for (const change of [{ spanishDiscipline: { v: 2 } }, { spanishDisciplineSeal: undefined },
      { spanishDiscipline: undefined, spanishDisciplineSeal: undefined }]) {
      const ledger = { ...held.ledger, ...change };
      assert.equal(view({ ...state, pendingPlayedLeague: { ...held, ledger } }), null);
    }
  }
}

// A first-minute duel and a red share this scene. A player must be able
// to save before choosing without seeing their eventual time off the pitch.
function firstMinute() {
  let state = open({ ...sign('CB', 'Ezra Marsh', 2025), spanishDiscipline: 1 }, 2025);
  function turn(action) {
    const next = act(state, clubs, action);
    assert.notEqual(next, state);
    state = restore(saves.serializeSoccerCareerSave(next, 1));
    return view(state);
  }
  for (let i = 0; view(state).roundsPlayed < 7 && i < 14; i++) turn(fast(view(state)));
  assert.equal(view(state).roundsPlayed, 7);
  const fixture = view(state).nextOwn.id;
  const before = turn({ kind: 'kickoff', fixture }).live;
  assert.equal(before.stop.minute, 1);
  assert.deepEqual(before.personalDiscipline.cards, []);
  assert.equal(before.appearance.offAt, 91);
  const after = turn({ kind: 'match-call', id: before.stop.id, choice: 'support' }).live;
  assert.deepEqual(after.personalDiscipline.cards, [{ minute: 1, kind: 'red' }]);
  assert.equal(after.appearance.offAt, 2);
  assert.equal(after.stop, null);
  assert.equal(turn({ kind: 'whistle', fixture }).nextOwn.personalDiscipline.suspended, 'red');
}

// The multi-match shortcut must stop both when a ban is earned and
// when it is served, even if the player wasn't selected for that match.
function jumps(opening, load) {
  let state = opening;
  const stops = new Set([0]);
  for (let i = 0; i < 90; i++) {
    const day = view(state);
    stops.add(day.roundsPlayed);
    if (day.state === 'finished') {
      for (const { round, matches } of day.rounds) {
        if (matches.some(m => m.personalDiscipline?.suspended)) {
          assert.ok(stops.has(round - 1) && stops.has(round), 'Skipped a ban at round ' + round);
        }
      }
      return day;
    }
    const action = fast(day);
    const next = act(state, clubs, action.kind === 'round' ? { kind: 'next-decision' } : action);
    assert.notEqual(next, state);
    state = load(next);
  }
  assert.fail('Next decision never reached the season review');
}

// Independently count each reported event. A dismissal's two cautions
// appear in the season line but do not add to the accumulation cycle.
function countMatch(totals, stats, match, planned, position) {
  const { cards, suspended, yellowsBefore } = match.personalDiscipline;
  assert.equal(yellowsBefore, totals.cycle);
  assert.ok(['', 'yellow', 'red', 'yellow,second-yellow'].includes(cards.map(c => c.kind).join(',')));
  if (suspended) totals.suspensions++;
  const dismissal = cards.find(c => c.kind !== 'yellow');
  const expected = suspended ? null : dismissal ? { ...planned, offAt: dismissal.minute + 1 } : planned;
  assert.deepEqual(match.appearance, expected);
  const present = minute => expected && minute >= expected.onAt && minute < expected.offAt;
  for (const [i, card] of cards.entries()) {
    assert.ok(Number.isInteger(card.minute) && present(card.minute) && card.minute < planned.offAt);
    if (i) assert.ok(card.minute > cards[i - 1].minute);
    if (card.kind !== 'red') totals.yellowCards++;
    if (card.kind !== 'yellow') totals.redCards++;
  }
  if (cards.length === 1 && cards[0].kind === 'yellow') totals.cycle = (totals.cycle + 1) % 5;
  const us = match.home === team ? 'home' : 'away';
  for (const g of match.goals) {
    if (!g.credit) continue;
    assert.ok(present(g.minute));
    assert.equal(g.side, us);
    if (g.credit === 'player') stats.goals++;
    if (g.credit === 'assist') stats.assists++;
  }
  if (expected) {
    stats.apps++;
    if (expected.onAt === 1) stats.starts++;
    if (['CB', 'GK'].includes(position) && expected.offAt - expected.onAt >= 60
      && !match.goals.some(g => g.side !== us && present(g.minute))) stats.cleanSheets++;
  }
  if (dismissal) return dismissal.kind;
  if (cards.length && !totals.cycle && match.round !== 38) return 'five-yellows';
}

function scenesBeforeWhistle(scenes, match, planned, counters) {
  const record = match.personalDiscipline;
  const dismissal = record.cards.find(c => c.kind !== 'yellow');
  for (const scene of scenes) {
    const minute = scene.stop?.minute ?? 91;
    const visible = record.cards.filter(c => c.minute < minute);
    assert.deepEqual(scene.personalDiscipline, { ...record, cards: visible });
    if (visible.length < record.cards.length) counters.hiddenCards++;
    const hidden = dismissal && dismissal.minute >= minute;
    if (hidden && planned.offAt !== match.appearance.offAt) counters.hiddenDismissals++;
    assert.deepEqual(scene.appearance, hidden ? planned : match.appearance);
    if (scene.stop) assert.ok(match.appearance && minute >= match.appearance.onAt && minute < match.appearance.offAt);
    if (record.suspended) assert.equal(scene.stop, null);
  }
  assert.deepEqual(scenes.at(-1).goals, match.goals);
  assert.deepEqual(scenes.at(-1).plays, match.plays ?? []);
}

function checkInventedBan(opening) {
  const forged = { ...opening, pendingSpanishDismissal: 'red' };
  const day = restore(saves.serializeSoccerCareerSave(open(forged, 2026), 1));
  assert.equal(day.pendingSpanishDismissal, undefined);
  assert.equal(day.pendingPlayedLeague.ledger.spanishDiscipline.openingBan, undefined);
  assert.equal(view(day).nextOwn.personalDiscipline.suspended, undefined);
  seed(1388345439);
  const annual = restore(saves.serializeSoccerCareerSave(game.advanceProSeason(forged, clubs), 1));
  assert.equal(annual.seasons.at(-1).year, 2026);
  assert.equal(annual.seasons.at(-1).leagueSuspensions, undefined);
  assert.equal(annual.pendingSpanishDismissal, undefined);
}

// Switch to whole-season simulation after earning a last-day dismissal.
// Only the comparison copy opts out of the new rules. In a marked career,
// editing or deleting the reminder must not erase a recorded dismissal.
function annualBranch(opening, reason) {
  const before = reloads;
  const reload = state => restore(saves.serializeSoccerCareerSave(state, 1));
  function advance(state, year) {
    seed(1388345438 + year - 2025);
    const end = reload(game.advanceProSeason(reload(state), clubs));
    assert.equal(end.pendingPlayedLeague, undefined);
    assert.equal(end.seasons.at(-1).year, year);
    assert.equal(end.seasons.at(-1).club, state.currentClub);
    assert.equal(end.seasons.at(-1).playedLeague, undefined);
    return end;
  }
  assert.equal(opening.pendingSpanishDismissal, reason);
  const control = reload(opening);
  delete control.pendingSpanishDismissal;
  delete control.spanishDiscipline;
  const ordinary = advance(control, 2026).seasons.at(-1);
  let served = advance(opening, 2026);
  const row = served.seasons.at(-1);
  assert.ok(ordinary.leagueApps > 0);
  assert.equal(ordinary.leagueSuspensions, undefined);
  assert.equal(row.leagueApps, ordinary.leagueApps - 1);
  assert.equal(row.apps, ordinary.apps - 1);
  assert.equal(row.leagueSuspensions, 1);
  assert.equal(row.suspensionMatches, ordinary.suspensionMatches);
  assert.equal(served.pendingSpanishDismissal, undefined);
  for (const changed of [undefined, 'invalid', reason === 'red' ? 'second-yellow' : 'red']) {
    const edited = { ...opening, pendingSpanishDismissal: changed };
    const corrected = advance(edited, 2026);
    assert.deepEqual(corrected.seasons.at(-1), row);
    assert.equal(corrected.pendingSpanishDismissal, undefined);
    const played = reload(open(reload(edited), 2026));
    assert.equal(played.pendingSpanishDismissal, reason);
    assert.equal(played.pendingPlayedLeague.ledger.spanishDiscipline.openingBan, reason);
    assert.equal(view(played).nextOwn.personalDiscipline.suspended, reason);
  }

  // Force a severe injury on the normal opening path. It goes straight
  // to rehab, so there will be no played fixture left to serve the ban.
  const random = Math.random;
  let injury;
  try {
    Math.random = () => 0.01;
    injury = reload(game.advanceProSeason(reload(opening), clubs, true, false, false, true));
  } finally {
    Math.random = random;
  }
  assert.equal(injury.phase, 'rehab_choice');
  assert.equal(injury.pendingRehab.year, 2026);
  assert.equal(injury.seasons.at(-1).injurySevere, true);
  assert.equal(injury.seasons.at(-1).leagueSuspensions, 1);
  assert.equal(injury.pendingSpanishDismissal, undefined);
  assert.equal(injury.pendingPlayedLeague, undefined);
  const recovered = reload(game.applyRehabChoice(injury, 1, clubs));
  assert.equal(recovered.seasons.at(-1).leagueSuspensions, 1);
  assert.equal(recovered.pendingSpanishDismissal, undefined);
  for (let i = 0; served.phase !== 'playing' && i < 45; i++) served = reload(offseason(game, served));
  assert.equal(served.phase, 'playing');
  const following = advance(served, 2027);
  assert.equal(following.pendingSpanishDismissal, undefined);
  assert.equal(following.seasons.at(-1).leagueSuspensions, undefined);
  assert.equal(following.seasons.at(-2).leagueSuspensions, 1);
  assert.equal(following.seasons.at(-2).leagueApps, row.leagueApps);
  const stale = advance({ ...served, pendingSpanishDismissal: reason }, 2027);
  assert.equal(stale.pendingSpanishDismissal, undefined);
  assert.deepEqual(stale.seasons.at(-1), following.seasons.at(-1));

  // A general club sanction and the Spanish league sanction are distinct.
  // The first three fixtures are all unavailable, never the same game twice.
  let stacked = reload(open({ ...reload(opening), pendingSuspensionMatches: 2 }, 2026));
  assert.equal(stacked.pendingPlayedLeague.season.suspensionMatches, 2);
  assert.equal(view(stacked).nextOwn.personalDiscipline.suspended, reason);
  for (let i = 0; view(stacked).roundsPlayed < 3 && i < 6; i++) {
    stacked = reload(act(stacked, clubs, fast(view(stacked))));
  }
  const day = view(stacked);
  assert.equal(day.roundsPlayed, 3);
  assert.equal(day.discipline.suspensions, 1);
  assert.equal(day.stats.apps, 0);
  for (const { matches } of day.rounds.slice(0, 3)) {
    const mine = matches.find(m => m.home === team || m.away === team);
    assert.equal(mine.appearance, null);
    assert.ok(mine.goals.every(g => !g.credit));
  }

  // Change associations using generated offers. A season abroad can't
  // consume the ban. The first Spanish season after returning must do so.
  function transfer(state, league) {
    seed(24);
    const [offer] = game.generateContractOffers(clubs.filter(c => c.league === league), state.overall, state.age);
    const moved = reload(game.acceptOffer(reload(state), offer));
    assert.equal(moved.currentLeague, league);
    assert.equal(moved.pendingSpanishDismissal, reason);
    return moved;
  }
  let abroad = advance(transfer(opening, 'Premier League'), 2026);
  assert.equal(abroad.pendingSpanishDismissal, reason);
  assert.equal(abroad.seasons.at(-1).leagueSuspensions, undefined);
  for (let i = 0; abroad.phase !== 'playing' && i < 45; i++) abroad = reload(offseason(game, abroad));
  assert.equal(abroad.phase, 'playing');
  const returned = advance(transfer(abroad, 'La Liga'), 2027);
  assert.equal(returned.pendingSpanishDismissal, undefined);
  assert.equal(returned.seasons.at(-1).leagueSuspensions, 1);
  assert.equal(opening.pendingSpanishDismissal, reason);
  console.log('Whole season', reason, '2026 league appearances', ordinary.leagueApps, 'to', row.leagueApps,
    'served once, three stacked absences, preserved abroad and served on return, reloads', reloads - before);
}

function career(position, name, live) {
  const counts = { loads: 0, decisions: 0, hiddenCards: 0, hiddenDismissals: 0, forks: 0 };
  let state, ban;
  const seasons = [];
  const archived = [];
  function load(next) {
    counts.loads++;
    return restore(saves.serializeSoccerCareerSave(next, 1));
  }
  function save(next) {
    assert.notEqual(next, state, name + ' stalled at ' + state?.phase);
    state = load(next);
  }
  function submit(action) {
    const next = act(state, clubs, action);
    save(next);
    if (['kickoff', 'match-call', 'whistle', 'goal', 'defense'].includes(action.kind)) {
      assert.equal(act(state, clubs, action), state, 'Duplicate ' + action.kind);
      assert.deepEqual(view(state).live, view(next).live);
    }
    return view(state);
  }
  save({ ...sign(position, name, 2025), spanishDiscipline: 1 });
  for (const year of [2025, 2026]) {
    save(open(state, year));
    const { season, ledger, baseline } = state.pendingPlayedLeague;
    let day = view(state);
    assert.equal(day.year, year);
    assert.equal(day.league, 'La Liga');
    assert.equal(day.position, position);
    assert.equal(day.totalRounds, 38);
    assert.equal(!!day.nextOwn.date, year === 2025);
    assert.equal(ledger.spanishDiscipline.v, 1);
    assert.equal(ledger.spanishDiscipline.openingBan, ban);
    assert.ok(ledger.spanishDisciplineSeal);
    const skipped = live ? undefined : jumps(state, load);
    const totals = { yellowCards: 0, redCards: 0, cycle: 0, suspensions: 0 };
    const stats = { apps: 0, starts: 0, goals: 0, assists: 0, cleanSheets: 0 };
    const matches = [];
    let back;
    for (let i = 0; i < 38; i++) {
      const { id: fixture, personalDiscipline } = day.nextOwn;
      const planned = ledger.player.appearances[i];
      assert.equal(day.roundsPlayed, i);
      assert.deepEqual(day.discipline, totals);
      assert.deepEqual(personalDiscipline, { yellowsBefore: totals.cycle, cards: [],
        ...(ban && { suspended: ban }), ...(back && { back }) });
      for (const round of day.rounds.slice(i + 1)) {
        assert.ok(round.matches.every(m => m.personalDiscipline === undefined));
      }
      const scenes = [];
      if (live) {
        day = submit({ kind: 'kickoff', fixture });
        while (day.live) {
          const { stop } = day.live;
          assert.deepEqual(day.discipline, totals);
          assert.deepEqual(day.nextOwn.personalDiscipline, personalDiscipline);
          scenes.push(day.live);
          if (!stop) break;
          if (stop.kind === 'duel') {
            assert.equal(stop.role, roles[position]);
            // Independently play both choices until they have a different
            // outcome. Reload each branch before inspecting its next scene.
            if (!counts.forks) {
              const forks = ['commit', 'support'].map(choice =>
                view(load(act(state, clubs, { kind: 'match-call', id: stop.id, choice }))).live);
              assert.deepEqual(forks[0].personalDiscipline, forks[1].personalDiscipline);
              if (forks[0].plays.at(-1).points !== forks[1].plays.at(-1).points) counts.forks++;
            }
          }
          assert.ok(scenes.length <= 4);
          counts.decisions++;
          day = submit({ kind: 'match-call', id: stop.id, choice: 'fast' });
        }
        day = submit({ kind: 'whistle', fixture });
      } else {
        day = submit({ kind: 'round' });
        if (day.pending || day.defensePending) day = submit(fast(day));
      }
      assert.equal(day.roundsPlayed, i + 1);
      const match = day.rounds[i].matches.find(m => m.id === fixture);
      assert.equal(day.rounds[i].matches.filter(m => m.personalDiscipline).length, 1);
      assert.deepEqual(match.personalDiscipline, { ...personalDiscipline, cards: match.personalDiscipline.cards });
      back = ban ? true : undefined;
      ban = countMatch(totals, stats, match, planned, position);
      assert.deepEqual(day.discipline, totals);
      assert.deepEqual(day.stats, stats);
      if (live) scenesBeforeWhistle(scenes, match, planned, counts);
      matches.push({ fixture, goals: match.goals, appearance: match.appearance, record: match.personalDiscipline });
    }
    if (day.tiebreak) day = submit(fast(day));
    assert.equal(day.state, 'finished');
    if (skipped) assert.deepEqual(day, skipped);
    seed(44 + year);
    submit({ kind: 'finish' });
    const row = state.seasons.at(-1);
    assert.equal(row.year, year);
    assert.equal(row.playedSpanishDisciplineSeal, ledger.spanishDisciplineSeal);
    for (const change of [{ playedSpanishDisciplineSeal: undefined }, { yellowCards: totals.yellowCards + 1 },
      { leagueApps: stats.apps + 1 }, { apps: stats.apps - 1 }, { goals: stats.goals - 1 },
      { assists: stats.assists - 1 }, { cleanSheets: stats.cleanSheets - 1 },
      { redCards: totals.redCards + 1 }, { leagueSuspensions: totals.suspensions + 1 }]) {
      assert.equal(game.readCareerPlayedLeague({ ...row, ...change }), null);
    }
    assert.equal(state.pendingSpanishDismissal, ban);
    assert.deepEqual(game.playedLeagueView(game.readCareerPlayedLeague(row)), day);
    assert.equal(row.yellowCards, totals.yellowCards);
    assert.equal(row.redCards, totals.redCards);
    assert.equal(row.leagueSuspensions, totals.suspensions || undefined);
    assert.equal(row.suspensionMatches, season.suspensionMatches);
    assert.equal(row.leagueApps, stats.apps);
    assert.equal(row.apps, baseline.otherApps + stats.apps);
    assert.equal(row.goals, baseline.otherGoals + stats.goals);
    assert.equal(row.assists, baseline.otherAssists + stats.assists);
    assert.equal(row.cleanSheets, baseline.otherSheets + stats.cleanSheets);
    assert.equal(row.leagueFinish, day.ownPlace);
    seasons.push({ year, matches, stats, totals, table: day.table, rating: row.rating });
    archived.push(day);
    for (let i = 0; state.phase !== 'playing' && i < 45; i++) save(offseason(game, state));
    assert.equal(state.phase, 'playing');
    assert.equal(state.currentClub, team);
    if (live && year === 2025 && ban) annualBranch(state, ban);
    if (live && year === 2025 && name === 'Jordan West') checkInventedBan(state);
  }
  for (const day of archived) {
    const row = state.seasons.find(r => r.year === day.year);
    assert.deepEqual(game.playedLeagueView(game.readCareerPlayedLeague(row)), day);
  }
  return { counts, seasons };
}

export { sign as signSpanishPlayer, open as openSpanishSeason, fast as fastSpanishAction };

function run() {
  // Measured twice on f0b8850f5dd3509d0f7581c37f00ded21367b8b6 before the new rules.
  const old = legacy();
  assert.deepEqual(old, { loads: 103, sha256: '6ef45b6ad871a10a6be05b205cc7c538a318d0206bfeb28debd53cc301a2872d' });
  console.log('Legacy', old);
  boundary();
  firstMinute();
  console.log('Boundary and first-minute reloads', reloads - old.loads);
  // Actual draws, selected only by academy name and position. Test both
  // last-day dismissals across summer and the last-day fifth yellow exception.
  for (const [position, name] of [['ST', 'Max Smith'], ['CM', 'Milo Young'], ['CB', 'Drew Young'],
    ['CB', 'Jordan West'], ['GK', 'Ari Nova']]) {
    const quick = career(position, name, false);
    const live = career(position, name, true);
    assert.deepEqual(live.seasons, quick.seasons);
    assert.ok(live.counts.forks && live.counts.decisions);
    const [first, next] = live.seasons;
    const at = round => first.matches[round - 1].record;
    if (name === 'Max Smith') {
      assert.equal(at(24).suspended, 'red');
      assert.equal(at(35).suspended, 'five-yellows');
      assert.ok(at(25).back && at(36).back);
    } else if (name === 'Jordan West') {
      assert.equal(at(11).suspended, 'second-yellow');
      assert.equal(at(38).yellowsBefore, 4);
      assert.equal(at(38).cards[0].kind, 'yellow');
      assert.equal(next.matches[0].record.suspended, undefined);
    } else if (position === 'GK') assert.equal(at(9).suspended, 'second-yellow');
    else {
      const reason = position === 'CB' ? 'red' : 'second-yellow';
      assert.equal(at(38).cards.at(-1).kind, reason);
      assert.equal(next.matches[0].record.suspended, reason);
      assert.equal(next.matches[1].record.back, true);
    }
    console.log(position, name, { ...live.counts, quickLoads: quick.counts.loads, seasons: live.seasons.map(s => s.totals) });
  }
  console.log('Total career save reloads across all paths', reloads);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const original = { now: Date.now, random: Math.random };
  try {
    Date.now = () => 1800000000000;
    run();
  } catch (error) {
    console.error(error.stack?.replace(/data:text\/javascript;base64,[^: )]+/g, 'engine').slice(0, 1500) || error);
    process.exitCode = 1;
  } finally {
    Date.now = original.now;
    Math.random = original.random;
  }
}
