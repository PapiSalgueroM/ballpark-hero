import assert from 'node:assert/strict';

export const rivalAuditControls = ['missing-rival-team', 'wrong-rival-round', 'wrong-rival-date', 'wrong-rival-fixture',
  'forged-rival-starter', 'unavailable-rival', 'missing-rival-load', 'missing-rival-injury', 'missing-rival-goals', 'unused-rival-scorer'];

const realSelection = {
  '2024/25': { changes: 2.278, unchangedShare: 0.1216, fourPlusShare: 0.2041,
    changesAfter1To4Days: 2.567, changesAfter5PlusDays: 2.219, shortRestRotationGap: 0.348,
    substitutes: 4.220, uniqueStarters: 25.00, uniqueParticipants: 28.70, starterShare: 0.8731, fullLineupShare: 1 },
  '2025/26': { changes: 2.193, unchangedShare: 0.1351, fourPlusShare: 0.1973,
    changesAfter1To4Days: 2.482, changesAfter5PlusDays: 2.128, shortRestRotationGap: 0.354,
    substitutes: 4.121, uniqueStarters: 24.15, uniqueParticipants: 27.55, starterShare: 0.8794, fullLineupShare: 1 },
};

// Screens for the 1,000 seasons and independent sample. Allow room around both
// observed editions for simulated date spacing and manager/team differences.
// Starter share compares use relative to the participating player pool. Raw
// squad totals need equivalent coverage before they can decide a pass.
const selectionWindows = {
  changes: [2.0, 2.5],
  unchangedShare: [0.09, 0.18],
  fourPlusShare: [0.15, 0.25],
  changesAfter1To4Days: [2.2, 3.0],
  changesAfter5PlusDays: [1.9, 2.45],
  shortRestRotationGap: [0.10, 0.85],
  substitutes: [3.8, 4.5],
  starterShare: [0.83, 0.92],
  fullLineupShare: [0.995, 1],
  // FA senior men's English leagues player-hour comparison, as for the managed side.
  injuriesPer1000MatchPlayerHours: [18, 32],
};

export function createRivalAudit() {
  return {
    latest: new Map(), rounds: 0, teamMatches: 0, fullElevens: 0, realElevens: 0, transitions: 0, changes: 0,
    unchanged: 0, fourPlus: 0, shortGaps: 0, shortGapChanges: 0, longGaps: 0, longGapChanges: 0,
    substitutes: 0, playerMinutes: 0, injuries: 0, unavailable: 0, backgroundGoals: 0, namedBackgroundGoals: 0,
  };
}

function reportInputs(game, before, state, report, round, date, control) {
  const clubs = state.rivalAvailability?.clubs;
  const players = state.rivalAvailability?.players;
  const teams = report.rivalTeams;
  assert(Array.isArray(clubs) && Array.isArray(players) && Array.isArray(teams), `missing rival settlement records in round ${round + 1}`);
  assert.equal(state.rivalAvailability.season, state.season, 'rival availability season agrees with the active career');
  const records = new Map(clubs.map(row => [row[0], row]));
  const previous = new Map((before.rivalAvailability?.players ?? []).map(row => [row[0], row]));
  const current = new Map(players.map(row => [row[0], row]));
  assert.equal(records.size, clubs.length, 'duplicate rival club settlement');
  assert.equal(current.size, players.length, 'duplicate rival player load record');
  if (round !== 0 || !control) return { records, previous, current, teams, applied: false };

  const first = teams[0];
  const key = first?.starters?.[0]?.key;
  const row = records.get(first?.club);
  assert(key && row, `negative control ${control} has no rival settlement to change`);
  if (control === 'missing-rival-team') return { records, previous, current, teams: teams.slice(1), applied: true };
  if (control === 'wrong-rival-round') records.set(first.club, [row[0], row[1] + 1, row[2], row[3]]);
  if (control === 'wrong-rival-date') {
    const moved = game.isoDate(game.addDays(game.parseIsoDate(row[2]), 1));
    assert.notEqual(moved, row[2], 'rival date control must change the saved date');
    records.set(first.club, [row[0], row[1], moved, row[3]]);
  }
  if (control === 'wrong-rival-fixture') {
    assert(first.opponent !== first.club, 'rival fixture control must change the opponent');
    return { records, previous, current, teams: [{ ...first, opponent: first.club }, ...teams.slice(1)], applied: true };
  }
  if (control === 'forged-rival-starter') {
    const forged = 'rival-audit-non-roster-player';
    assert(!row[3].includes(forged), 'forged starter control must change a key');
    records.set(first.club, [row[0], row[1], row[2], row[3].map(id => id === key ? forged : id)]);
    const starters = [{ ...first.starters[0], key: forged }, ...first.starters.slice(1)];
    return { records, previous, current, teams: [{ ...first, starters }, ...teams.slice(1)], applied: true };
  }
  if (control === 'unavailable-rival') {
    assert(!previous.has(key), 'unavailable starter control needs an untouched opening load record');
    const kickoff = game.parseIsoDate(date);
    const injuredOn = game.isoDate(game.addDays(kickoff, -1));
    const returnDate = game.isoDate(game.addDays(kickoff, 7));
    previous.set(key, [key, injuredOn, 90, { injuredOn, returnDate, days: 7 }]);
  }
  if (control === 'missing-rival-load') assert(current.delete(key), 'load control must remove the starter record');
  if (control === 'missing-rival-injury') {
    const index = teams.findIndex(team => team.injuries.length > 0);
    assert(index >= 0, 'injury control needs a recorded rival injury');
    const team = teams[index];
    return { records, previous, current, teams: teams.with(index, { ...team, injuries: team.injuries.slice(1) }), applied: true };
  }
  if (control === 'missing-rival-goals') {
    const index = teams.findIndex(team => team.opponent !== before.clubName && team.goals?.length);
    assert(index >= 0, 'goal control needs a background side that scored');
    return { records, previous, current, teams: teams.with(index, { ...teams[index], goals: undefined }), applied: true };
  }
  if (control === 'unused-rival-scorer') {
    const index = teams.findIndex(team => team.goals?.some(goal => goal.scorerKey)
      && team.bench.some(player => !team.substitutions.some(sub => sub.onId === player.key)));
    assert(index >= 0, 'scorer control needs a credited goal and an unused substitute');
    const team = teams[index];
    const scorer = team.bench.find(player => !team.substitutions.some(sub => sub.onId === player.key));
    const goalIndex = team.goals.findIndex(goal => goal.scorerKey);
    const goals = team.goals.map((goal, i) => i === goalIndex ? { ...goal, scorerKey: scorer.key } : goal);
    return { records, previous, current, teams: teams.with(index, { ...team, goals }), applied: true };
  }
  return { records, previous, current, teams, applied: true };
}

export function observeRivalRound(game, audit, before, state, report, round, date, control) {
  const pairs = game.careerRoundPairs(before, round);
  assert.equal(pairs.length * 2, before.leagueClubs.length, 'complete current fixture round');
  const opponents = new Map();
  for (const [home, away] of pairs) {
    const key = `${home}|${away}`;
    assert(!Object.hasOwn(before.pairResults?.premier ?? {}, key), `rival fixture was already settled: ${key}`);
    const score = state.pairResults?.premier?.[key];
    assert(Array.isArray(score), `rival receipt has no settled fixture: ${key}`);
    if (home !== before.clubName) opponents.set(home, { club: away, goals: score[0] });
    if (away !== before.clubName) opponents.set(away, { club: home, goals: score[1] });
  }
  assert.equal(round, audit.rounds, 'consecutive rival rounds');
  assert.equal(opponents.size, before.leagueClubs.length - 1, 'complete rival fixture sides');
  const { records, previous, current, teams, applied } = reportInputs(game, before, state, report, round, date, control);
  assert.equal(teams.length, opponents.size, 'complete rival team receipts');
  assert.equal(records.size, opponents.size, 'complete saved rival lineups');
  const managedKeys = new Set(before.squad?.map(player => player.worldRosterKey).filter(Boolean));
  const managedNamesWithoutKey = new Set(before.squad?.filter(player => !player.worldRosterKey).map(player => player.name));

  for (const team of teams) {
    const label = `${team.club} in round ${round + 1}`;
    const opponent = opponents.get(team.club);
    assert(opponent && team.opponent === opponent.club, `wrong or duplicate rival fixture for ${label}`);
    opponents.delete(team.club);
    const saved = records.get(team.club);
    const keys = team.starters.map(player => player.key);
    assert.equal(saved?.[1], round, `wrong saved rival round for ${label}`);
    assert.equal(saved[2], date, `wrong saved rival date for ${label}`);
    assert.deepEqual(saved[3], keys, `rival starting keys differ from settlement for ${label}`);
    assert(keys.length >= 7 && keys.length <= 11, `illegal rival starter count for ${label}`);
    assert.equal(team.starters.filter(player => player.p === 'GK').length, 1, `rival lineup needs one goalkeeper for ${label}`);
    assert(team.bench.length <= 9, `too many rival substitutes for ${label}`);
    const eligible = new Set([...keys, ...team.bench.map(player => player.key)]);
    assert.equal(eligible.size, keys.length + team.bench.length, `duplicate rival team sheet key for ${label}`);
    const roster = new Map();
    for (const player of game.worldRosterFor(before, team.club, undefined, undefined, game.parseIsoDate(date))) {
      const key = player.worldRosterKey ?? game.worldRosterKey(before, team.club, game.bakedToCMPlayer(player), player.since);
      if (key && !managedKeys.has(key) && !managedNamesWithoutKey.has(player.n)) roster.set(key, player);
    }
    for (const player of [...team.starters, ...team.bench]) {
      const known = roster.get(player.key);
      assert(player.key && known?.n === player.n, `rival team sheet names an unregistered player for ${label}`);
      const prior = previous.get(player.key);
      const returns = prior?.[3]?.returnDate ?? prior?.[4]?.returnDate;
      assert(!returns || returns <= date, `unavailable rival selected for ${label}`);
    }
    let unavailable = 0;
    for (const [key] of roster) {
      const prior = previous.get(key);
      const returns = prior?.[3]?.returnDate ?? prior?.[4]?.returnDate;
      if (returns && returns > date) unavailable += 1;
    }
    if (keys.length < 11) assert.equal(roster.size - unavailable, keys.length, `short rival lineup despite available players for ${label}`);
    audit.unavailable += unavailable;

    const appearances = new Map();
    let minutesPlayed = 0;
    for (const { key, minutes } of team.appearances) {
      assert(eligible.has(key) && !appearances.has(key), `invalid rival appearance for ${label}`);
      assert(Number.isInteger(minutes) && minutes >= 0 && minutes <= 90, `invalid rival minutes for ${label}`);
      appearances.set(key, minutes);
      if (minutes > 0) {
        const held = current.get(key);
        assert(held?.[1] === date && Number.isFinite(held[2]) && held[2] > 0, `missing same-day rival player load for ${label}`);
      }
      minutesPlayed += minutes;
    }
    assert(keys.every(key => (appearances.get(key) ?? 0) > 0), `rival starter has no appearance for ${label}`);
    assert(minutesPlayed <= 11 * 90, `rival exposure exceeds available match minutes for ${label}`);
    const substitutes = team.substitutions;
    assert(Array.isArray(substitutes) && substitutes.length <= 5, `invalid rival substitution ledger for ${label}`);
    const onPitch = new Set(keys);
    const unusedBench = new Set(team.bench.map(player => player.key));
    let lastChange = 0;
    for (const { minute, on, off, onId, offId } of substitutes) {
      assert(Number.isInteger(minute) && minute >= Math.max(1, lastChange) && minute <= 90,
        `invalid rival substitution minute for ${label}`);
      assert(onPitch.delete(offId) && unusedBench.delete(onId),
        `rival substitution does not match the team sheet for ${label} at ${minute}: ${offId ?? off} off, ${onId ?? on} on`);
      assert(minute === 90 || (appearances.get(onId) ?? 0) > 0, `rival substitute has no appearance for ${label}`);
      lastChange = minute;
      onPitch.add(onId);
    }
    assert([...appearances.keys()].every(key => !unusedBench.has(key)), `unused rival substitute has an appearance for ${label}`);
    if (state.leagueBook && team.opponent !== before.clubName) {
      assert(Array.isArray(team.goals), `missing background goal receipts for ${label}`);
    }
    if (team.goals) {
      assert.equal(team.goals.length, opponent.goals, `background goals differ from the score for ${label}`);
      for (const { minute, scorerKey, assistKey } of team.goals) {
        assert(Number.isInteger(minute) && minute >= 1 && minute <= 90, `invalid background goal minute for ${label}`);
        const onAtGoal = new Set(keys);
        for (const { minute: at, onId, offId } of substitutes) {
          if (at >= minute) break;
          onAtGoal.delete(offId);
          onAtGoal.add(onId);
        }
        assert(!scorerKey || onAtGoal.has(scorerKey), `background scorer was not on the pitch for ${label}`);
        assert(!assistKey || (scorerKey && assistKey !== scorerKey && onAtGoal.has(assistKey)),
          `background assister was not an eligible participant for ${label}`);
        if (scorerKey) audit.namedBackgroundGoals += 1;
      }
      audit.backgroundGoals += team.goals.length;
    }
    const injuryKeys = new Set();
    for (const { key, matchInjury, majorInjury } of team.injuries) {
      assert((appearances.get(key) ?? 0) > 0 && !injuryKeys.has(key), `invalid rival injury recipient for ${label}`);
      injuryKeys.add(key);
      assert(matchInjury?.injuredOn === date && Number.isInteger(matchInjury.days) && matchInjury.days > 0,
        `missing rival time loss for ${label}`);
      assert.equal(matchInjury.returnDate, game.isoDate(game.addDays(game.parseIsoDate(date), matchInjury.days + 1)),
        `rival return does not agree with time loss for ${label}`);
      assert.deepEqual(current.get(key)?.[3], matchInjury, `rival injury was not saved for ${label}`);
      assert.deepEqual(current.get(key)?.[4] ?? undefined, majorInjury, `rival diagnosis differs from settlement for ${label}`);
    }
    for (const key of appearances.keys()) {
      assert(current.get(key)?.[3]?.injuredOn !== date || injuryKeys.has(key), `rival same-day injury has no receipt for ${label}`);
    }

    const last = audit.latest.get(team.club);
    const startersUsed = last?.startersUsed ?? new Set();
    const participants = last?.participants ?? new Set();
    let openingRoster = last?.openingRoster;
    let openingRealRoster = last?.openingRealRoster;
    if (last) {
      const gap = game.daysBetween(game.parseIsoDate(last.date), game.parseIsoDate(date));
      assert(gap > 0, `non-increasing rival fixture dates for ${label}`);
      const changes = keys.filter(key => !last.keys.has(key)).length;
      audit.transitions += 1;
      audit.changes += changes;
      if (changes === 0) audit.unchanged += 1;
      if (changes >= 4) audit.fourPlus += 1;
      if (gap <= 4) {
        audit.shortGaps += 1;
        audit.shortGapChanges += changes;
      } else {
        audit.longGaps += 1;
        audit.longGapChanges += changes;
      }
    } else {
      openingRoster = roster.size;
      openingRealRoster = [...roster.values()].filter(player => !player.g).length;
    }
    for (const key of keys) {
      startersUsed.add(key);
      participants.add(key);
    }
    for (const { onId } of substitutes) participants.add(onId);
    audit.latest.set(team.club, { date, keys: new Set(keys), startersUsed, participants, openingRoster, openingRealRoster });
    if (keys.length === 11) {
      audit.fullElevens += 1;
      if (team.starters.every(player => !roster.get(player.key).g)) audit.realElevens += 1;
    }
    audit.teamMatches += 1;
    audit.substitutes += substitutes.length;
    audit.playerMinutes += minutesPlayed;
    audit.injuries += injuryKeys.size;
  }
  audit.rounds += 1;
  return applied;
}

export function finishRivalAudit(audit, matchesPerClub, rivals) {
  assert.equal(audit.rounds, matchesPerClub, 'whole season of rival rounds');
  assert.equal(audit.latest.size, rivals, 'whole season of rival clubs');
  assert.equal(audit.teamMatches, rivals * matchesPerClub, 'whole season of rival club matches');
  assert.equal(audit.transitions, rivals * (matchesPerClub - 1), 'whole season of rival lineup transitions');
  const { latest, ...counts } = audit;
  const coverage = { uniqueStarters: 0, uniqueParticipants: 0, starterShareSum: 0, openingRoster: 0, openingRealRoster: 0 };
  for (const team of latest.values()) {
    coverage.uniqueStarters += team.startersUsed.size;
    coverage.uniqueParticipants += team.participants.size;
    coverage.starterShareSum += team.startersUsed.size / team.participants.size;
    coverage.openingRoster += team.openingRoster;
    coverage.openingRealRoster += team.openingRealRoster;
  }
  return { ...counts, ...coverage, clubs: latest.size };
}

export function summarizeRivalAudit(samples, rules) {
  const counts = Object.fromEntries(Object.keys(samples[0]).map(field => [field, samples.reduce((sum, row) => sum + row[field], 0)]));
  const changesAfter1To4Days = counts.shortGaps ? counts.shortGapChanges / counts.shortGaps : null;
  const changesAfter5PlusDays = counts.longGaps ? counts.longGapChanges / counts.longGaps : null;
  return {
    rules, counts,
    metrics: {
      changes: counts.changes / counts.transitions,
      unchangedShare: counts.unchanged / counts.transitions,
      fourPlusShare: counts.fourPlus / counts.transitions,
      changesAfter1To4Days,
      changesAfter5PlusDays,
      shortRestRotationGap: changesAfter1To4Days === null || changesAfter5PlusDays === null
        ? null : changesAfter1To4Days - changesAfter5PlusDays,
      substitutes: counts.substitutes / counts.teamMatches,
      uniqueStarters: counts.uniqueStarters / counts.clubs,
      uniqueParticipants: counts.uniqueParticipants / counts.clubs,
      starterShare: counts.starterShareSum / counts.clubs,
      openingRoster: counts.openingRoster / counts.clubs,
      openingRealRoster: counts.openingRealRoster / counts.clubs,
      fullLineupShare: counts.fullElevens / counts.teamMatches,
      allRealPlayerLineupShare: counts.realElevens / counts.teamMatches,
      injuriesPer1000MatchPlayerHours: counts.injuries * 60_000 / counts.playerMinutes,
    },
    observed: realSelection,
    windows: selectionWindows,
    source: 'https://github.com/ethankaufman/PL-History-Dashboard/tree/721d866cee82b6ee4eb6b24eccbfc07f26e61d63/data',
    injuryComparator: { injuriesPer1000MatchPlayerHours: 24.9, source: 'https://doi.org/10.1111/sms.70378' },
    scope: 'Rival sides in the managed Premier League. Start changes and rest gaps cover league matches. Minutes are nominal match participation, exclusive of stoppage time.',
    coverage: 'Unique participants include starters and substitutes who came on, including added-time appearances. Starter share averages the individual club-season ratios. Opening roster size is measured before injury screening in the first league round. Raw totals depend on projected roster coverage and in-season moves.',
  };
}

export function rivalScreeningFailures(report) {
  const failures = [];
  for (const [field, [low, high]] of Object.entries(report.windows)) {
    const value = report.metrics[field];
    if (!Number.isFinite(value)) failures.push(`Rival ${field} has no comparable observations`);
    else if (value < low || value > high) failures.push(`Rival ${field} ${value} outside ${low} to ${high}`);
  }
  return failures;
}
