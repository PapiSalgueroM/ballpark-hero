// From the empty transfer market to the first cup tie, with no resupply.
import assert from 'node:assert/strict';

export function openDraft(game, storage, rules, era, funds, top = 'premier') {
  const { cm } = game;
  let tick = Date.UTC(2026, 7, 1);
  Date.now = () => tick++;
  Math.random = game.keyedRng('founder-cup|' + funds);
  game.saveFence.release(cm.SAVE_KEY);
  storage.clear();
  cm.registerCustomClub(null);
  cm.registerLeagueOverrides(null);
  const club = { name: 'Rowan Borough', stadium: 'Rowan Park', leagueId: era === 'now' ? top : top + era.slice(3), identity: 'balanced', budgetTier: 'mid',
    crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#ffffff', initials: 'RB' }, replacedClub: '' };
  club.replacedClub = cm.customBoardPreview(club, era).replaced;
  const draft = game.openFoundingMarket(club, era, funds, undefined, rules);
  assert.ok(draft, era);
  assert.equal(draft.players.length, 0);
  assert.equal(draft.budget, funds);
  assert.equal(draft.leagueTarget, null);
  return draft;
}

export function foundClub(game, storage, rules, record, era, funds, top = 'premier') {
  let draft = openDraft(game, storage, rules, era, funds, top);
  // The engine quotes to hundredths of a million. Subtract integer units
  // before converting back, so a fee like 0.6 has an exact balance check.
  const debit = (funds, fee) => (Math.round(funds * 100) - Math.round(fee * 100)) / 100;
  const plan = game.foundingBudgetPlan(draft);
  assert.ok(plan.fits);
  assert.equal(plan.picks.length, 15);
  for (const pick of plan.picks) {
    const before = draft.budget;
    draft = draft.sign(pick);
    assert.ok(draft);
    if (era === 'now') assert.equal(draft.budget, before - pick.fee);
    assert.equal(draft.budget, debit(before, pick.fee));
    record.signings++;
  }
  if (era === 'now') assert.equal(draft.budget, funds - plan.fee);
  assert.equal(draft.budget, debit(funds, plan.fee));
  const fresh = draft.finish();
  assert.equal(fresh.faCup2026, 1);
  const league = fresh.boardObjectives.find(o => o.id === 'league');
  assert.deepEqual(draft.leagueTarget, { target: league.target, label: league.label });
  assert.equal(fresh.budget, draft.budget);
  const names = plan.picks.map(p => p.name).sort();
  assert.deepEqual(fresh.squad.map(p => p.name).sort(), names);
  return { draft, fresh };
}

export function checkFounderCup({ game, storage, reopen }, rules) {
  const { cm } = game;
  const record = { reloads: 0, peakChars: 0, signings: 0 };
  const old = cm.engineRegistrations();
  try {
    for (const funds of [8, 150]) {
      const { draft, fresh } = foundClub(game, storage, rules, record, 'now', funds);
      const ids = fresh.squad.map(p => p.id).sort();
      let s = reopen(game.openTrainingYear(cm.beginLeagueCoachSeason(fresh)), record);
      assert.equal(s.budget, draft.budget);
      for (let n = 0; n < 20 && s.calendar[s.week].type !== 'cup'; n++) s = cm.playNextEntry(s, { skipHalftime: true }).state;
      assert.equal(s.calendar[s.week].type, 'cup');
      assert.deepEqual(s.squad.map(p => p.id).sort(), ids);
      const sheet = cm.faCupTeamSheet(s);
      assert.equal(sheet.starters.length, 11);
      const eligible = cm.withUpcomingMatchAvailability(s).squad.filter(cm.isAvailable).map(p => p.id);
      const reserves = eligible.filter(id => !sheet.starters.includes(id));
      assert.equal(reserves.length, funds === 8 ? 1 : 4);
      assert.deepEqual([...sheet.suggested].sort(), [...reserves].sort());
      const half = reopen(cm.playNextEntry(s, { faCupBench: reserves }).state, record);
      assert.deepEqual(half.live.faCupBench, reserves);
      assert.deepEqual(cm.benchFor(half).map(p => p.id).sort(), [...reserves].sort());
      const off = half.live.startXi[3];
      const sub = cm.changeLive(half, 46, { kind: 'sub', outId: off, inId: reserves[0] });
      assert.ok(sub);
      const changed = reopen(sub, record);
      assert.equal(cm.benchFor(changed).length, reserves.length - 1);
      const { report, state } = cm.resumeMatch(changed, true);
      const end = reopen(state, record);
      assert.deepEqual(end.table, s.table);
      assert.deepEqual(end.squad.map(p => p.id).sort(), ids);
      assert.ok(report.detail.subs.some(row => row.on === s.squad.find(p => p.id === reserves[0]).name));
      assert.equal(end.resultLog.at(-1).opp, half.live.opponent);
      console.log('Founding cup', funds, draft.budget, half.live.opponent, 'eligible reserves', reserves.length, 'used', report.detail.subs.length);
    }
    console.log('Founding cup checks', JSON.stringify(record));
  } finally {
    cm.restoreEngineRegistrations(old);
  }
}

// The no-sack setting isolates roster continuity from the manager's job security.
// Track actual matches before the summer intake can change the 15-player squad.
export function checkFounderMinutes({ game, storage, reopen, checkTable }, rules) {
  const { cm } = game;
  const old = cm.engineRegistrations();
  const record = { reloads: 0, peakChars: 0, signings: 0, matches: 0, seasons: 0, apps: 0, minutes: 0 };
  const cases = [['now', 8], ['now', 150], ['era2005', 8], ['era2010', 8], ['era2015', 8], ['era2020', 9]];
  const read = s => {
    const lines = x => JSON.stringify(x.squad.map(p => [p.id, p.apps, p.comp]));
    const before = lines(s);
    const after = reopen(s, record);
    assert.equal(lines(after), before);
    assert.equal(after.competitionMinutes, 1);
    return after;
  };
  try {
    for (const [era, funds] of cases) {
      const { fresh, draft } = foundClub(game, storage, rules, record, era, funds);
      let s = read(game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(fresh))));
      assert.equal(s.budget, draft.budget);
      const founders = s.squad.map(p => p.id).sort();
      for (let season = 1; season <= 2; season++) {
        const starters = s.squad.map(p => p.id).sort();
        const before = record.matches;
        for (let guard = 0; guard < 200; guard++) {
          const week = s.week;
          const tick = cm.playNextEntry(s, { skipHalftime: true });
          s = tick.state;
          if (tick.kind === 'seasonOver') break;
          assert.ok(s.week > week && guard < 199);
          if (season === 1) assert.deepEqual(s.squad.map(p => p.id).sort(), founders);
          if (tick.report?.detail) {
            assert.ok(tick.report.detail.myRatings.length >= 11);
            record.matches++;
            if ((record.matches - before) % 7 === 0) s = read(s);
          }
        }
        s = read(s);
        for (const p of s.squad) {
          const lines = Object.values(p.comp ?? {});
          assert.equal(lines.reduce((n, q) => n + q.apps, 0), p.apps ?? 0);
          for (const q of lines) {
            assert.ok(Number.isSafeInteger(q.minutes) && q.minutes >= 0 && q.minutes <= q.apps * 120);
            record.apps += q.apps;
            record.minutes += q.minutes;
          }
        }
        const result = cm.finishSeason(s);
        checkTable(result);
        const next = read(game.openTrainingYear(cm.startNextSeason(result.state)));
        assert.equal(next.clubName, fresh.clubName);
        assert.equal(next.eraId, era);
        assert.equal(next.season, season + 1);
        assert.ok(next.squad.every(p => !p.apps && !Object.keys(p.comp ?? {}).length));
        const arrivals = next.squad.filter(p => !starters.includes(p.id));
        if (season === 1 && era === 'now') {
          assert.equal(cm.careerLeagueOf(next).id, 'championship');
          assert.equal(arrivals.length, 3);
          assert.ok(arrivals.every(p => p.isYouth));
        }
        console.log('Founder minutes', era, funds, season, record.matches - before, 'matches, rank',
          result.summary.position, 'next league', cm.careerLeagueOf(next).id, 'arrivals', arrivals.length);
        s = next;
        record.seasons++;
      }
    }
    assert.equal(record.signings, 90);
    assert.equal(record.seasons, 12);
    assert.equal(record.matches, 484);
    console.log('Founding season audit', JSON.stringify(record));
  } finally {
    cm.restoreEngineRegistrations(old);
  }
}

// Replay the same two seasons on either side of an unrelated legacy intake.
// Never let a session counter change injuries and match results in a new save.
export function checkFounderOrder({ game, storage, reopen, checkTable, hash }, rules) {
  const { cm } = game;
  const old = cm.engineRegistrations();
  const record = { reloads: 0, peakChars: 0, signings: 0, matches: 0 };
  const fingerprint = s => hash([s.week, s.season, s.budget, s.table, s.resultLog,
    s.squad.map(p => [p.id, p.name, p.age, p.rating, p.apps, p.comp, p.injuryWeeks, p.suspendedMatches])]);
  const read = s => {
    const stamp = fingerprint(s);
    const next = reopen(s, record);
    assert.equal(fingerprint(next), stamp);
    return next;
  };
  const run = (era, funds, timed) => {
    const { fresh } = foundClub(game, storage, timed ? { ...rules, foundingAcademyIds: 1 } : rules, record, era, funds);
    const marker = timed ? 1 : undefined;
    let s = read(game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(fresh))));
    const checks = [fingerprint(s)];
    const founders = s.squad.map(p => p.id);
    for (let year = 1; year <= (timed ? 2 : 1); year++) {
      assert.equal(s.customClub.foundingAcademyIds, marker);
      const entrants = s.squad.map(p => p.id);
      for (let guard = 0; guard < 200; guard++) {
        const tick = cm.playNextEntry(s, { skipHalftime: true });
        s = tick.state;
        if (tick.kind === 'seasonOver') break;
        assert.ok(guard < 199);
        checks.push(fingerprint(s));
        if (tick.report?.detail) record.matches++;
        if (guard % 11 === 0) s = read(s);
      }
      if (year === 1) assert.deepEqual(s.squad.map(p => p.id), founders);
      const end = cm.finishSeason(read(s));
      checkTable(end);
      s = read(game.openTrainingYear(cm.startNextSeason(end.state)));
      assert.equal(s.customClub.foundingAcademyIds, marker);
      assert.equal(s.season, year + 1);
      assert.equal(new Set(s.squad.map(p => p.id)).size, s.squad.length);
      const intake = s.squad.filter(p => p.isYouth && !entrants.includes(p.id));
      assert.ok(intake.length > 0);
      for (const p of intake) assert.equal(p.id.includes('-' + s.worldSeed.toString(36) + '-rowan-borough-'), timed);
      checks.push(fingerprint(s));
    }
    return checks;
  };
  try {
    const cases = [['now', 150], ['now', 8], ['era2005', 8], ['era2010', 8], ['era2015', 8], ['era2020', 9]];
    const first = cases.map(([era, funds]) => run(era, funds, true));
    run('now', 150, false);
    for (let i = cases.length - 1; i >= 0; i--) {
      const [era, funds] = cases[i];
      const again = run(era, funds, true);
      assert.equal(again.length, first[i].length);
      for (const [week, value] of again.entries()) assert.equal(value, first[i][week], [era, funds, week].join(' '));
      console.log('Founding order', era, funds, again.length, hash(again));
    }
    console.log('Founding order audit', JSON.stringify(record));
  } finally {
    cm.restoreEngineRegistrations(old);
  }
}

// A built squad takes a real place in both divisions. Check actual matches,
// including the points earned before a job change and next year's budget.
export function checkEnglishFounders({ game, storage, reopen, checkTable, hash }, rules) {
  const { cm } = game;
  const old = cm.engineRegistrations();
  const record = { signings: 0, reloads: 0, peakChars: 0, seasons: 0, games: 0, moves: 0 };
  const read = s => {
    const stamp = a => hash([a.leagueOverrides, a.leagueClubs, a.table, a.pairResults,
      a.customClub, a.calendar, a.budget, a.worldSeed, a.cupBracket]);
    const before = stamp(s);
    const after = reopen(s, record);
    assert.equal(stamp(after), before);
    return after;
  };
  function verify(s, original, slot) {
    const [top, lower] = ['premier' + s.startYear, 'championship' + s.startYear];
    const ids = [top, lower];
    const own = cm.careerLeagueOf(s).id;
    const active = !!s.customClub;
    const members = ids.flatMap(id => s.leagueOverrides[id]);
    const expected = Object.values(original).flat().map(c => active && c === slot.replacedClub ? slot.name : c);
    assert.deepEqual([...members].sort(), expected.sort());
    assert.equal(new Set(members).size, 44);
    if (active) {
      assert.equal(s.customClub.leagueId, own);
      assert.equal(s.customClub.replacedClub, slot.replacedClub);
      assert.equal(s.customClub.foundingEnglishLeague, 1);
    }
    for (const id of ids) {
      const names = s.leagueOverrides[id];
      assert.equal(names.length, id === top ? 20 : 24);
      const row = s.world[id];
      const fixtures = own === id ? s.leagueClubs : row.fixtureClubs ?? names;
      const table = own === id ? s.table : row.table;
      const round = own === id ? s.calendar.slice(0, s.week).filter(q => q.type === 'league').length : row.round;
      assert.ok(cm.checkPlayedLeagueScores(s, id, fixtures, round, table, s.pairResults?.[id] ?? {}, true), id);
      if (own !== id) continue;
      const schedule = s.calendar.filter(q => q.type === 'league').map(q => cm.fixtureFor(s, q));
      const opponents = names.filter(name => name !== s.clubName).sort();
      for (const home of [true, false]) {
        assert.deepEqual(schedule.filter(f => f.home === home).map(f => f.opponent).sort(), opponents);
      }
    }
  }
  function leave(s, club, original, slot) {
    const input = { ...s, jobHunt: { open: { club, league: club === 'Barcelona' ? 'La Liga' : 'Premier League',
      tier: 1, season: s.season, week: 0, matchesLeft: 0, roll: 0, status: 'accepted' },
      cooldowns: [], sentSeason: s.season, sent: 1, summerMove: null } };
    const before = hash(input);
    const joined = game.joinClubNow(input);
    assert.ok(joined, club);
    assert.equal(hash(input), before);
    const moved = read(joined);
    assert.equal(moved.clubName, club);
    assert.equal(moved.customClub, undefined);
    verify(moved, original, slot);
    const id = s.customClub.leagueId;
    assert.ok(moved.leagueOverrides[id].includes(slot.replacedClub));
    const rename = c => c === slot.name ? slot.replacedClub : c;
    for (const [pair, score] of Object.entries(s.pairResults[id])) {
      assert.deepEqual(moved.pairResults[id][pair.split('|').map(rename).join('|')], score);
    }
    const field = club === 'Barcelona' ? moved.englishAwayCup.bracket : moved.cupBracket;
    const ties = bracket => bracket.map(t => [rename(t.home), rename(t.away), t.homeGoals, t.awayGoals, rename(t.winner)]);
    assert.deepEqual(ties(field), ties(s.cupBracket));
    assert.ok(!field.some(t => [t.home, t.away, t.winner].includes(slot.name)));
    assert.ok(!game.worldRosterView(moved).records.some(r => r.owner === slot.name));
    record.moves++;
  }
  try {
    for (const year of [2020, 2005, 2010, 2015]) {
      const era = 'era' + year;
      const original = cm.openingEnglishField(era);
      const { fresh, draft } = foundClub(game, storage, { ...rules, foundingAcademyIds: 1, foundingEnglishLeague: 1 },
        record, era, year === 2020 ? 9 : 8);
      const slot = fresh.customClub;
      let s = read(game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(fresh))));
      assert.equal(s.budget, draft.budget);
      const ids = s.squad.map(p => p.id);
      const moves = [];
      let summer;
      for (let season = 1; season <= 2; season++) {
        verify(s, original, slot);
        for (let guard = 0; guard < 200; guard++) {
          const tick = cm.playNextEntry(s, { skipHalftime: true });
          s = tick.state;
          if (tick.kind === 'seasonOver') break;
          assert.ok(guard < 199);
          if (tick.report?.detail) record.games++;
          if (guard % 8 === 4) s = read(s);
          if (guard === 16) moves.push(structuredClone(s));
        }
        s = read(s);
        verify(s, original, slot);
        const end = cm.finishSeason(s);
        checkTable(end);
        const quote = game.summerFinanceQuote(end.state, end.summary.position);
        assert.equal(quote.divisionBasis, 'settled');
        if (season === 1) {
          assert.equal(end.summary.position, 20);
          assert.equal(end.summary.fate, 'down');
          assert.equal(quote.division, 'Championship');
          const report = game.clubManagerSeasonReport({ phase: 'hub', career: end.state, slots: [] });
          assert.equal(report.review.outcome, 'down');
          assert.equal(report.review.nextLeague, 'Championship');
          assert.equal(report.automaticDropBoundary.lastOutsideDropRank, 17);
          assert.equal(report.automaticDropBoundary.pointsGap, end.summary.points - cm.sortedLeagueTable(s)[16].pts);
          assert.equal(report.leagueMatchesRemaining, 0);
          assert.equal(JSON.stringify(report).includes(slot.name), false);
          summer = structuredClone(end.state);
        }
        s = read(game.openTrainingYear(cm.startNextSeason(end.state)));
        assert.equal(s.season, season + 1);
        assert.equal(s.budget, quote.opening);
        assert.equal(cm.careerLeagueOf(s).name, quote.division);
        if (season === 1) {
          assert.equal(s.customClub.leagueId, 'championship' + year);
          assert.ok(ids.every(id => s.squad.some(p => p.id === id)));
        }
        verify(s, original, slot);
        record.seasons++;
        console.log('English founder', year, season, end.summary.position, end.summary.points, s.customClub.leagueId, s.budget);
      }
      assert.equal(moves.length, 2);
      for (const state of moves) for (const club of ['Arsenal', 'Barcelona']) leave(read(state), club, original, slot);
      const moved = read(cm.startNextSeason(read(summer), 'Arsenal'));
      assert.equal(moved.clubName, 'Arsenal');
      assert.equal(moved.customClub, undefined);
      assert.ok(moved.leagueOverrides['championship' + year].includes(slot.replacedClub));
      assert.ok(!game.worldRosterView(moved).records.some(r => r.owner === slot.name));
      assert.equal(moved.history.at(-1).club, slot.name);
      verify(moved, original, slot);
      assert.deepEqual(cm.openingEnglishField(era), original);
      record.moves++;
    }
    assert.equal(record.moves, 20);
    assert.equal(record.signings, 60);
    assert.equal(record.seasons, 8);
    console.log('English founder audit', JSON.stringify(record));
  } finally {
    cm.restoreEngineRegistrations(old);
  }
}

// Normal dismissal rules. Reserve £8m and £40k a week for the bench,
// then spend an equal share of the remaining money on each open slot.
export function checkFounderBoard({ game, storage, reopen, checkTable, improveXI }, rules) {
  const { cm } = game;
  const old = cm.engineRegistrations();
  const log = { reloads: 0, peakChars: 0 };
  const goal = s => s.boardObjectives.find(o => o.id === 'league');
  const read = s => {
    const row = s.table.find(t => t.club === s.clubName);
    return [row.w + row.d + row.l, row.pts, cm.leaguePosition(s), Math.round(s.boardConfidence * 10) / 10];
  };
  function resume(s) {
    const held = reopen(s, log);
    assert.deepEqual(goal(held), goal(s));
    assert.deepEqual(read(held), read(s));
    assert.equal(held.sacked, s.sacked);
    return held;
  }
  try {
    let baseline;
    const windowTier = rules.foundingWindowTier === 1;
    for (const [year, rating, target, route] of windowTier ? [
      [2020, 81, 10, 'straight'], [2020, 81, 10, 'resumed'],
      [2015, 80, 5, 'straight'], [2015, 80, 5, 'resumed'],
    ] : [
      [2020, 81, 10, 'legacy'], [2020, 81, 10, 'straight'], [2020, 81, 10, 'resumed'], [2015, 80, 5, 'resumed'],
    ]) {
      let draft = openDraft(game, storage, { ...rules, foundingAcademyIds: 1, foundingEnglishLeague: 1 }, 'era' + year, 150);
      for (let left = 11; left > 0; left--) {
        const slot = draft.formation.slots[draft.starters.indexOf(null)];
        assert.equal(draft.leagueTarget, null);
        const pick = draft.offers.filter(p => p.positions.some(pos => slot.allowed.includes(pos))
          && p.fee <= (draft.budget - 8) / left && p.wage <= (draft.wageCap - draft.wages - 40) / left)
          .sort((a, b) => b.rating - a.rating || a.age - b.age || a.fee - b.fee).find(p => !draft.refusal(p));
        assert.ok(pick);
        draft = draft.sign(pick);
      }
      assert.ok(draft.leagueTarget);
      assert.equal(draft.ready, false);
      const reserves = game.foundingBudgetPlan(draft);
      assert.equal(reserves.picks.length, 4);
      for (const pick of reserves.picks) draft = draft.sign(pick);
      assert.equal(draft.leagueTarget.target, target);
      const fresh = draft.finish();
      assert.deepEqual(goal(fresh), { id: 'league', ...draft.leagueTarget });
      assert.equal(fresh.customClub.boardOpeningXI, cm.squadXIAvg(fresh.squad));
      if (windowTier) assert.equal(fresh.customClub.marketTier, cm.openingBoardClub(fresh).tier);
      if (route === 'legacy') delete fresh.customClub.boardOpeningXI;
      const history = [];
      let s = resume(game.openTrainingYear(cm.beginLeagueCoachSeason(fresh)));
      assert.ok(!s.startOptions?.noSack);
      assert.equal(cm.xiAverageRating(s), rating);
      assert.equal(s.boardConfidence, 69);
      const windows = new Set(), recruits = [];
      for (let guard = 0; guard < 140 && !s.sacked; guard++) {
        s = { ...s, xiIds: cm.autoPickXI(cm.withUpcomingMatchAvailability(s).squad, cm.FORMATIONS[s.formationIndex], true) };
        if (s.transferWindow && !windows.has(s.transferWindow)) {
          windows.add(s.transferWindow);
          s = improveXI(game, s, 'flex', recruits);
        }
        if (windowTier && route === 'resumed' && guard % 5 === 4) s = resume(s);
        if (year === 2020 && route !== 'straight' && [46, 48, 49].includes(s.week)) s = resume(s);
        if (year === 2020 && s.week === 50) {
          s = resume(s);
          if (route === 'legacy') assert.deepEqual(read(s), [34, 37, 15, 2.5]);
          else assert.deepEqual(read(s), [34, 37, 15, 1.6]);
        }
        const tick = cm.playNextEntry(s, { skipHalftime: true });
        s = tick.state;
        history.push([s.week, ...read(s), s.budget, s.sacked]);
        if (tick.kind === 'seasonOver') break;
        assert.ok(guard < 139);
      }
      s = resume(s);
      assert.equal(s.sacked, year === 2020);
      assert.deepEqual(read(s), year === 2020 ? [35, 37, 16, 0] : [38, 57, 8, 39]);
      assert.equal(goal(s).target, target);
      if (year === 2020) {
        assert.equal(s.week, 52);
        assert.equal(s.budget, route === 'legacy' ? 13.45 : 13.44);
      }
      if (windowTier || year === 2020) {
        if (route === 'straight') baseline = history;
        if (route === 'resumed') assert.deepEqual(history, baseline);
      }
      console.log(windowTier ? 'Window target' : 'Founding target', year, route, rating, draft.leagueTarget.label, ...read(s), s.sacked ? 'dismissed' : 'kept');
      if (!s.sacked) checkTable(cm.finishSeason(s));
    }
    console.log(windowTier ? 'Window target audit' : 'Board target audit', JSON.stringify(log));
  } finally {
    cm.restoreEngineRegistrations(old);
  }
}

// Keep job security out of the promotion test. Make no other changes to
// the save. Start spending again only once the club has gone down.
export function checkFounderReturn({ game, storage, reopen, checkTable, improveXI }, rules, legacy = false, follow) {
  const accounts = [];
  const { cm } = game;
  const old = cm.engineRegistrations();
  const log = { signings: 0, reloads: 0, peakChars: 0, seasons: 0, purchases: 0, playoffs: 0, promotions: 0 };
  const guarded = rules.buyerSquadLimit === 1;
  const paths = guarded ? [
    [2020, [[20, 3], [23, 39], [6, 73]]],
    [2015, [[20, 11], [23, 40], [1, 90]]],
    [2005, [[20, 10], [10, 65], [19, 52], [24, 40], [5, 79], [1, 86]]],
    [2010, [[20, 6], [7, 72], [14, 62], [10, 63], [6, 73], [2, 88]]],
  ] : follow ? [
    [2020, [[20, 3], [23, 39], [6, 73]]],
    [2015, [[20, 11], [23, 40], [1, 90]]],
    [2005, [[20, 10], [10, 65], [19, 52], [23, 38], [3, 80]]],
    [2010, [[20, 6], [7, 72], [14, 62], [10, 63], [11, 62], [1, 100]]],
  ] : [
    [2020, [[20, 3], [6, 72], [1, 94]]],
    [2015, [[20, 11], [23, 40], [1, 90]]],
    [2005, [[20, 10], [4, 76]]],
    [2010, [[20, 6], [7, 72], [14, 65], [4, 76]]],
  ];
  try {
    for (const [year, path] of paths) {
      const { fresh } = foundClub(game, storage, { ...rules, foundingAcademyIds: 1, foundingEnglishLeague: 1 },
        log, 'era' + year, year === 2020 ? 9 : 8);
      if (legacy) delete fresh.customClub.boardOpeningXI;
      let promotionSave;
      const slot = fresh.customClub.replacedClub;
      const top = 'premier' + year, second = 'championship' + year;
      let s = reopen(game.turnOnNoSack(game.openTrainingYear(cm.beginLeagueCoachSeason(fresh))), log);
      for (const [k, expected] of path.entries()) {
        const recruits = [], windows = new Set();
        const opening = s.budget;
        for (let guard = 0; guard < 160; guard++) {
          if (k > 0) {
            s = { ...s, xiIds: cm.autoPickXI(cm.withUpcomingMatchAvailability(s).squad, cm.FORMATIONS[s.formationIndex], true) };
            if (s.transferWindow && !windows.has(s.transferWindow)) {
              windows.add(s.transferWindow);
              s = improveXI(game, s, 'flex', recruits);
            }
          }
          const tick = cm.playNextEntry(s, { skipHalftime: true });
          s = tick.state;
          if (guard % 8 === 4) s = reopen(s, log);
          if (tick.kind === 'seasonOver') break;
          assert.ok(guard < 159);
        }
        const end = cm.finishSeason(reopen(s, log));
        checkTable(end);
        const { position, points, fate } = end.summary;
        assert.deepEqual([position, points], expected, year + ' year ' + (k + 1));
        assert.equal(fate, k === 0 ? 'down' : k + 1 === path.length ? 'up' : undefined);
        if (fate === 'up') {
          log.promotions++;
          if (position > 2) {
            const final = s.championshipPlayoffs.ties.find(t => t.stage === 'final');
            assert.equal(final.winner, s.clubName);
            log.playoffs++;
          }
        }
        const quote = game.summerFinanceQuote(end.state, position);
        assert.equal(quote.divisionBasis, 'settled');
        const priorStrength = end.state.customClub.boardOpeningXI;
        const next = reopen(game.openTrainingYear(cm.startNextSeason(end.state)), log);
        if (follow && fate === 'up') promotionSave = storage.get(cm.SAVE_KEY);
        assert.equal(end.state.customClub.boardOpeningXI, priorStrength);
        if (legacy) assert.equal(next.customClub.boardOpeningXI, undefined);
        else {
          assert.equal(next.customClub.boardOpeningXI, cm.squadXIAvg(next.squad));
          assert.equal(cm.engineRegistrations().custom.xi, next.customClub.boardOpeningXI);
        }
        assert.equal(next.season, k + 2);
        assert.equal(next.budget, quote.opening);
        assert.equal(next.clubName, fresh.clubName);
        assert.equal(cm.careerLeagueOf(next).id, fate === 'up' ? top : second);
        assert.equal(next.customClub.replacedClub, slot);
        assert.equal(next.calendar.filter(e => e.type === 'league').length, fate === 'up' ? 38 : 46);
        const field = [...next.leagueOverrides[top], ...next.leagueOverrides[second]];
        assert.equal(new Set(field).size, 44);
        assert.equal(field.filter(name => name === s.clubName).length, 1);
        assert.ok(!field.includes(slot));
        log.purchases += recruits.length;
        log.seasons++;
        accounts.push({ year, season: s.season, opening, shirts: s.books.season.shirts.paidPence,
          gate: s.finance.seasonGate, closing: s.budget, next: next.budget });
        console.log(guarded ? 'Sale campaign' : follow ? 'Window campaign' : legacy ? 'Previous campaign' : 'Return campaign', year, s.season, position, points, recruits.length, next.customClub.leagueId, next.budget);
        s = next;
      }
      for (let i = 0; i < 10 && !s.table.some(t => t.w + t.d + t.l > 0); i++) {
        s = cm.playNextEntry(s, { skipHalftime: true }).state;
      }
      const first = reopen(s, log);
      const row = first.table.find(t => t.club === s.clubName);
      assert.equal(row.w + row.d + row.l, 1);
      assert.equal(cm.careerLeagueOf(first).id, top);
      if (follow) follow(year, promotionSave);
    }
    assert.equal(log.promotions, 4);
    if (guarded) assert.equal(log.playoffs, 1);
    else assert.equal(log.playoffs, 2);
    console.log(guarded ? 'Sale promotion audit' : follow ? 'Window promotion audit' : legacy ? 'Previous promotion audit' : 'Promotion audit', JSON.stringify(log));
    return accounts;
  } finally {
    cm.restoreEngineRegistrations(old);
  }
}
