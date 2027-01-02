// Run through clubManagerCareerContinuity.mjs --england. --england-long
// compares the exact same appointment with and without active management.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { historicalRules } from './clubManagerEraContinuity.mjs';
import { checkSurvivalBoundaries, manage } from './clubManagerHistoricBoard.mjs';

const rules = { ...historicalRules, historicalEnglishPyramid: 1, academyNameRules: 1,
  playerDestinations: 1, deadlineHistory: 1, exactSaleBalance: 1, exactTransferCosts: 1 };

// Start every direct Championship job, then follow four complete seasons
// through the first summer. Do not reuse a top-flight save or edit standings.
export function checkChampionshipJobs({ game, storage, reopen, checkTable, hash }) {
  const { cm } = game;
  const log = { reloads: 0, peakChars: 0 };
  const random = Math.random, clock = Date.now;
  const kickoff = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
  const fingerprint = s => hash([s.clubName, s.season, s.worldSeed, s.calendar, s.table, s.world,
    s.pairResults, s.cupBracket, s.championshipPlayoffs, s.squad.map(p => [p.worldRosterKey, p.nation, p.rating])]);
  const reload = s => {
    const expected = fingerprint(s);
    const opened = reopen(s, log);
    assert.equal(fingerprint(opened), expected);
    return opened;
  };
  try {
    for (const [year, chosen] of [[2010, 'Coventry City'], [2020, 'Sheffield Wednesday'],
      [2015, 'Ipswich Town'], [2005, 'Leeds United']]) {
      const era = 'era' + year, top = 'premier' + year, second = 'championship' + year;
      const field = cm.openingEnglishField(era);
      const seed = 143;
      const board = cm.englishOpeningBoard(era, seed);
      assert.equal(board.size, 24);
      const clubs = [...field[top], ...field[second]];
      const begin = (club, key) => {
        game.saveFence.release(cm.SAVE_KEY);
        storage.clear();
        let tick = Date.UTC(2026, 7, 1);
        Date.now = () => tick++;
        Math.random = game.keyedRng(key);
        return cm.startCareer(club, era, undefined, undefined, undefined, undefined,
          { ...rules, openingEnglishSeed: seed });
      };
      for (const club of field[second]) {
        const s = reload(kickoff(begin(club, 'first|' + year + '|' + club)));
        const expected = board.get(club);
        assert.equal(s.clubName, club);
        assert.equal(cm.careerLeagueOf(s).id, second);
        assert.equal(s.worldSeed, seed);
        assert.equal(s.transferWindow, 'summer');
        assert.equal(s.calendar.filter(e => e.type === 'league').length, 46);
        assert.equal(game.entryDatesOf(s).length, s.calendar.length);
        assert.deepEqual(s.leagueOverrides, field);
        assert.equal(s.world[top].table.length, 20);
        assert.ok(!s.world[second] && !s.uclGroup && !s.sacked);
        assert.equal(s.squad.length, 24);
        assert.equal(new Set(s.squad.map(p => p.worldRosterKey)).size, 24);
        assert.ok(s.squad.every(p => p.generated && p.name.endsWith(' (EFL)') && p.worldRosterKey && p.nation), club);
        const best = s.squad.map(p => p.rating).sort((a, b) => b - a).slice(0, 11);
        assert.equal(Math.round(best.reduce((sum, value) => sum + value) * 10 / 11) / 10, expected.rating);
        assert.equal(Math.round(best.reduce((sum, value) => sum + value) / 11), expected.displayRating);
        assert.equal(s.clubStrengths[club], expected.rating);
        const goal = s.boardObjectives.find(o => o.id === 'league');
        assert.deepEqual([goal.label, goal.target], [expected.label, expected.target]);
        assert.equal(cm.seasonExpectation(s, cm.eraClubDefFor(club, era, s)), expected.rank);
        const cup = s.cupBracket.flatMap(t => [t.home, t.away]);
        assert.equal(new Set(cup).size, 16);
        assert.equal(cup.filter(c => c === club).length, 1);
        assert.ok(cup.every(c => clubs.includes(c)));
        assert.ok(cup.some(c => field[top].includes(c)));
        const market = cm.marketForScreen(s);
        assert.ok(!market.some(p => p.club === club));
        assert.equal(market.filter(p => field[second].includes(p.club)).length, 23 * 24);
        const penalty = year === 2020 && club === 'Sheffield Wednesday' ? 6 : 0;
        assert.equal(cm.sortedLeagueTable(s).find(r => r.club === club).pts, penalty ? -6 : 0);
      }
      console.log('Championship openings', year, board.size, log.reloads);
      const initial = reload(kickoff(begin(chosen, 'market|' + year)));
      const prices = cm.marketForScreen(initial).filter(p => field[second].includes(p.club))
        .sort((a, b) => cm.listedTransferAsk(a) - cm.listedTransferAsk(b));
      const card = prices.find(p => !cm.doorRefusal(initial, p, 'buy') &&
        cm.wageBill(initial) + cm.wageFor(p) <= cm.wageCapOf(initial) && cm.listedTransferAsk(p) <= initial.budget);
      assert.ok(card, 'No affordable player in the opening window');
      const owned = p => p.worldRosterKey === card.worldRosterKey;
      assert.ok(cm.worldRosterFor(initial, card.club).some(owned));
      assert.equal(cm.buyPlayer(initial, { ...card, price: 0 }), null);
      const after = reload(cm.buyPlayer(initial, card));
      assert.equal(after.budget, Math.round((initial.budget - cm.listedTransferAsk(card)) * 100) / 100);
      assert.equal(after.squad.filter(owned).length, 1);
      assert.equal(after.squad.find(owned).nation, card.nation);
      assert.ok(!cm.worldRosterFor(after, card.club).some(owned));
      assert.ok(!cm.marketForScreen(after).some(owned));
      assert.equal(cm.buyPlayer(after, card), null);
      assert.equal(cm.seasonExpectation(after, cm.eraClubDefFor(chosen, era, after)), board.get(chosen).rank);
      console.log('Championship signing', year, card.club, chosen, initial.budget, after.budget);
      const inherited = reload(game.startMidSeason(begin(chosen, 'mid|' + year), 'newYear'));
      assert.ok(inherited.week > 0 && inherited.table.some(r => r.w + r.d + r.l > 0));
      assert.equal(cm.careerLeagueOf(inherited).id, second);
      let s = reload(game.turnOnNoSack(kickoff(begin(chosen, 'direct' + year))));
      const dates = game.entryDatesOf(s);
      assert.equal(dates[0].m, year === 2020 ? 9 : 8);
      for (let i = 0; i < 150; i++) {
        const turn = cm.playNextEntry(s, { skipHalftime: true });
        assert.ok(!turn.blocked && !turn.state.sacked, turn.blocked);
        s = turn.state;
        if (i === 10 || s.championshipPlayoffs) s = reload(s);
        if (turn.kind === 'seasonOver') break;
      }
      const movement = cm.historicEnglishChange(s);
      assert.equal(movement.up.length, 3);
      assert.equal(movement.down.length, 3);
      assert.equal(Object.keys(s.pairResults[top]).length, 380);
      assert.equal(Object.keys(s.pairResults[second]).length, 552);
      assert.equal(s.cupBracket.length, 15);
      assert.ok(s.cupBracket.every(t => t.winner));
      const review = cm.finishSeason(s);
      if (year === 2020) {
        const raw = s.table.find(t => t.club === chosen);
        assert.equal(raw.pts, 3 * raw.w + raw.d);
        assert.equal(review.summary.points, raw.pts - 6);
      } else checkTable(review);
      const next = reload(kickoff(cm.startNextSeason(review.state)));
      const promoted = movement.up.includes(chosen);
      assert.equal(next.season, 2);
      assert.equal(cm.careerLeagueOf(next).id, promoted ? top : second);
      assert.equal(next.calendar.filter(e => e.type === 'league').length, promoted ? 38 : 46);
      assert.ok(cm.sortedLeagueTable(next).every(r => r.pts === 0));
      console.log('Championship summer', year, chosen, review.summary.position, review.summary.points, cm.careerLeagueOf(next).id);
    }
    console.log('Championship jobs', log);
  } finally {
    Math.random = random;
    Date.now = clock;
  }
}

// In both recruiting runs, target the same roles, with the same deal limit
// and value ranking. Only the ability to convert fees into wages changes.
export function improveXI(game, s, policy, recruits, limit = 5) {
  const { cm } = game;
  const step = cm.WAGE_ROOM_STEP;
  for (let j = 0; j < Math.min(5, limit) && s.squad.length < 30; j++) {
    const weak = new Map();
    for (const p of s.squad.filter(q => s.xiIds.includes(q.id))) {
      weak.set(p.position, Math.min(weak.get(p.position) ?? 100, p.rating));
    }
    const room = cm.wageCapOf(s) - cm.wageBill(s);
    const best = game.marketForMe(s, cm.marketForScreen(s))
      .filter(p => p.club !== s.clubName && p.rating >= weak.get(p.position) + 2)
      .map(p => {
        const steps = Math.max(0, Math.ceil((cm.wageFor(p) - room) / step.weekly));
        const fee = cm.listedTransferAsk(p);
        return { p, fee, steps, gain: p.rating - weak.get(p.position), cost: fee + step.cost * steps };
      })
      .filter(t => (policy === 'flex' || policy === 'spread' || !t.steps) && t.cost <= s.budget)
      // A separate control for the 2015 board sample. The value ranking
      // can otherwise spend both windows on the same position.
      .filter(t => policy !== 'spread' || !recruits.some(r => r.position === t.p.position))
      .sort((a, b) => b.gain / (2 + b.cost) - a.gain / (2 + a.cost) || a.fee - b.fee)
      .find(t => !cm.doorRefusal(s, t.p, 'buy'));
    if (!best) break;
    const { p, steps, fee, gain } = best;
    const offered = steps ? cm.buyWageRoom(s, steps) : s;
    assert.ok(offered);
    assert.equal(offered.budget, Math.round((s.budget - step.cost * steps) * 100) / 100);
    const signed = cm.buyPlayer(offered, p);
    assert.ok(signed, p.name + ' refused');
    assert.equal(signed.budget, Math.round((offered.budget - fee) * 100) / 100);
    assert.ok(cm.wageBill(signed) <= cm.wageCapOf(signed));
    s = { ...signed, xiIds: cm.autoPickXI(cm.withUpcomingMatchAvailability(signed).squad, cm.FORMATIONS[signed.formationIndex], true) };
    recruits.push({ window: s.transferWindow, player: p.name, position: p.position, rating: p.rating,
      gain, fee, extraRoom: steps * step.weekly, xi: cm.xiAverageRating(s) });
  }
  return s;
}

// Two opening draws in each edition. Sample clubs across the range of
// strength. Fork only after promotion, with the same draw and real budget.
export function checkChampionshipBalance({ game, storage, reopen, hash, checkTable }, before309 = false) {
  const entries = {};
  console.log('Playing time edition', before309 ? 'before 309' : 'current');
  const { cm } = game;
  const clock = Date.now, random = Math.random;
  const log = { reloads: 0, peakChars: 0, jobs: 0, up: 0, dismissed: 0, stayed: { none: 0, flex: 0 } };
  const kickoff = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
  const setup = key => {
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng(key);
  };
  const exits = [];
  function season(initial, policy) {
    let s = initial;
    const windows = new Set(), recruits = [];
    assert.ok(!s.startOptions?.noSack);
    const goal = s.boardObjectives.find(o => o.id === 'league');
    const rank = cm.seasonExpectation(s, cm.eraClubDefFor(s.clubName, s.eraId, s));
    const opening = { rank, goal: goal.target, xi: cm.xiAverageRating(s), budget: s.budget };
    for (let step = 0; step < 160 && !s.sacked; step++) {
      s = { ...s, xiIds: cm.autoPickXI(cm.withUpcomingMatchAvailability(s).squad, cm.FORMATIONS[s.formationIndex], true) };
      if (policy === 'flex' && s.transferWindow && !windows.has(s.transferWindow)) {
        windows.add(s.transferWindow);
        s = improveXI(game, s, policy, recruits);
        assert.equal(cm.seasonExpectation(s, cm.eraClubDefFor(s.clubName, s.eraId, s)), rank);
      }
      const turn = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!turn.blocked, turn.blocked);
      s = turn.state;
      if (turn.kind === 'seasonOver') break;
    }
    const table = cm.sortedLeagueTable(s);
    const row = table.find(r => r.club === s.clubName);
    const games = row.w + row.d + row.l;
    const position = cm.leaguePosition(s);
    const safetyGap = s.season === 2 ? row.pts - table[position <= 17 ? 17 : 16].pts : undefined;
    const dismissedInPlay = !!s.sacked;
    if (dismissedInPlay) assert.equal(s.boardConfidence, 0);
    assert.ok(games > 0);
    if (!s.sacked) {
      assert.equal(games, s.season === 1 ? 46 : 38);
      const review = cm.finishSeason(s);
      const raw = s.table.find(t => t.club === s.clubName);
      if (s.startYear === 2020 && s.clubName === 'Sheffield Wednesday' && s.season === 1) {
        assert.equal(review.summary.points, raw.pts - 6);
      } else checkTable(review);
      assert.equal(review.summary.position, position);
      s = review.state;
    }
    const result = { ...opening, policy, position, games, points: row.pts, sacked: !!s.sacked, signings: recruits.length,
      safetyGap, confidence: s.boardConfidence, dismissal: dismissedInPlay ? 'in play' : s.sacked ? 'review' : undefined };
    if (s.sacked) {
      const saved = reopen(s, log);
      assert.ok(saved.sacked);
      exits.push({ s: saved, policy });
      return { result };
    }
    const change = cm.historicEnglishChange(s);
    assert.ok(change);
    for (const { player } of cm.expiringDeals(s).sort((a, b) => b.player.rating - a.player.rating)) {
      s = cm.renewContract(s, player.id) ?? s;
    }
    const next = reopen(kickoff(cm.startNextSeason(s)), log);
    const premier = change.top.includes(s.clubName);
    assert.equal(cm.careerLeagueOf(next).id, (premier ? 'premier' : 'championship') + s.startYear);
    assert.equal(next.season, initial.season + 1);
    return { result: { ...result, premier }, next };
  }
  try {
    for (const year of [2005, 2010, 2015, 2020]) {
      const era = 'era' + year;
      for (const draw of [143, 902]) {
        const board = cm.englishOpeningBoard(era, draw);
        for (const slot of [0, 6, 16]) {
          const club = [...board.keys()][slot];
          const key = [year, draw, club].join('|');
          setup('direct|' + key);
          const start = reopen(kickoff(cm.startCareer(club, era, undefined, undefined, undefined, undefined,
            { ...rules, openingEnglishSeed: draw })), log);
          const { next, result } = season(start, 'none');
          assert.equal(result.rank, board.get(club).rank);
          assert.equal(result.goal, board.get(club).target);
          entries[key] = result;
          if (key === '2020|143|Rotherham United') {
            assert.deepEqual([result.position, result.points, result.premier], before309 ? [6, 70, true] : [14, 63, false]);
          }
          log.jobs++;
          if (result.sacked) log.dismissed++;
          console.log('Championship board', JSON.stringify({ key, ...result }));
          if (!result.premier) continue;
          log.up++;
          const snapshot = JSON.stringify(next);
          const identity = s => hash([s.worldSeed, s.squad, s.world, s.table, s.calendar, s.budget, s.boardObjectives]);
          for (const policy of ['none', 'flex']) {
            setup('promoted|' + key);
            const loaded = cm.loadCareer(snapshot);
            assert.equal(identity(loaded), identity(next));
            const branch = season(loaded, policy);
            if (branch.result.premier) log.stayed[policy]++;
            console.log('Promoted board', JSON.stringify({ key, ...branch.result }));
          }
        }
      }
    }
    assert.equal(log.jobs, 24);
    assert.ok(log.up > 0, 'The sample never reached the top division');
    console.log('Championship balance', JSON.stringify(log));

    assert.equal(log.up, before309 ? 10 : 9);
    assert.equal(log.dismissed, 6);
    assert.deepEqual(log.stayed, { none: 0, flex: 4 });
    if (!before309) {
      // Batch 116, draw 143, before shortened substitute appearances were
      // credited correctly. Read the actual promotion save from that build.
      // Keep this cohort separate from the 24 live jobs and their results.
      const archived = readFileSync(new URL('./fixtures/rotherham-2020-promoted.json', import.meta.url), 'utf8');
      const key = '2020|143|Rotherham United';
      for (const policy of ['none', 'flex']) {
        setup('promoted|' + key);
        const opening = cm.loadCareer(archived);
        const prior = opening.history.at(-1);
        assert.deepEqual([prior.club, prior.position, prior.points, prior.fate], ['Rotherham United', 6, 70, 'up']);
        assert.deepEqual([opening.season, cm.careerLeagueOf(opening).id, opening.budget], [2, 'premier2020', 25.5]);
        const { result } = season(opening, policy);
        assert.deepEqual([result.games, result.position, result.points, result.sacked],
          policy === 'none' ? [24, 20, 3, true] : [26, 20, 5, true]);
        console.log('Archived promotion', JSON.stringify({ key, ...result }));
      }
    }
    const rehired = { count: 0, inSpain: 0, jobs: {}, reloads: 0, peakChars: 0 };
    const playAppointment = start => {
      let current = start;
      const windows = new Set(), recruits = [];
      const goal = current.boardObjectives.find(o => o.id === 'league');
      for (let k = 0; k < 160 && !current.sacked; k++) {
        current = { ...current, xiIds: cm.autoPickXI(cm.withUpcomingMatchAvailability(current).squad,
          cm.FORMATIONS[current.formationIndex], true) };
        if (current.transferWindow && !windows.has(current.transferWindow)) {
          windows.add(current.transferWindow);
          current = improveXI(game, current, 'flex', recruits);
        }
        const turn = cm.playNextEntry(current, { skipHalftime: true });
        assert.ok(!turn.blocked, turn.blocked);
        current = turn.state;
        if (k === 20 || turn.kind === 'seasonOver') current = reopen(current, rehired);
        if (turn.kind === 'seasonOver') break;
      }
      assert.ok(current.sacked || current.table.every(r =>
        r.w + r.d + r.l === 2 * (current.leagueClubs.length - 1)));
      return { state: current, goal, recruits };
    };
    let derby;
    for (const { s, policy } of exits) {
      setup('after dismissal|' + s.startYear + '|' + s.clubName + '|' + policy);
      const pair = ['premier' + s.startYear, 'championship' + s.startYear];
      const members = state => pair.flatMap(id => state.leagueOverrides[id]).sort();
      const original = hash([s.table, s.world, s.pairResults, s.cupBracket, s.championshipPlayoffs]);
      let out = reopen(cm.enterWilderness(s), rehired);
      for (let week = 0; week < 20 && !out.wilderness.offers.length; week++) {
        out = cm.wildernessWeek(out);
      }
      out = reopen(out, rehired);
      assert.equal(hash([out.table, out.world, out.pairResults, out.cupBracket, out.championshipPlayoffs]), original);
      const offer = out.wilderness.offers[0];
      assert.ok(offer, s.clubName + ' never received another offer');
      const hired = cm.acceptWildernessJob(out, offer.club);
      assert.ok(hired, s.startYear + ' ' + s.clubName + ' to ' + offer.club);
      const next = reopen(hired, rehired);
      assert.equal(next.season, s.season + 1);
      assert.equal(next.clubName, offer.club);
      assert.ok(!next.sacked && !next.wilderness);
      assert.equal(cm.acceptWildernessJob(next, offer.club), null);
      assert.equal(hash([out.table, out.world, out.pairResults, out.cupBracket, out.championshipPlayoffs]), original);
      assert.deepEqual(members(next), members(s));
      assert.equal(new Set(members(next)).size, 44);
      const id = cm.careerLeagueOf(next).id;
      assert.equal(next.calendar.filter(e => e.type === 'league').length, 2 * (next.leagueClubs.length - 1));
      assert.ok(!next.boardObjectives.find(o => o.id === 'league')?.openingRank);
      const first = cm.playNextEntry(next, { skipHalftime: true });
      assert.ok(!first.blocked && first.state.week > next.week);
      assert.equal(reopen(first.state, rehired).clubName, offer.club);
      if (s.startYear === 2020 && s.clubName === 'Rotherham United' && offer.club === 'Alavés') {
        assert.equal(id, 'laliga2020');
        assert.equal(next.season, 3);
        assert.equal(next.englishAwayCup.bracket.length, 8);
        let abroad = game.turnOnNoSack(reopen(first.state, rehired));
        for (let k = 0; k < 150; k++) {
          const turn = cm.playNextEntry(abroad, { skipHalftime: true });
          assert.ok(!turn.blocked);
          abroad = turn.state;
          if (k === 20 || turn.kind === 'seasonOver') abroad = reopen(abroad, rehired);
          if (turn.kind === 'seasonOver') break;
        }
        const change = cm.historicEnglishChange(abroad);
        assert.ok(change);
        assert.equal(Object.keys(abroad.pairResults[pair[0]]).length, 380);
        assert.equal(Object.keys(abroad.pairResults[pair[1]]).length, 552);
        assert.equal(abroad.englishAwayCup.bracket.length, 15);
        assert.ok(abroad.englishAwayCup.bracket.every(tie => tie.winner));
        assert.equal(abroad.englishAwayCup.scorers.nights, 4);
        const review = cm.finishSeason(abroad);
        checkTable(review);
        const { wins, draws, losses, position, points } = review.summary;
        assert.equal(wins + draws + losses, 38);
        const again = reopen(kickoff(cm.startNextSeason(review.state)), rehired);
        assert.equal(again.season, 4);
        assert.equal(again.clubName, offer.club);
        assert.deepEqual(again.leagueOverrides[pair[0]], change.top);
        assert.deepEqual(again.leagueOverrides[pair[1]], change.second);
        assert.equal(again.englishAwayCup.bracket.length, 8);
        assert.equal(again.englishAwayCup.scorers.nights, 0);
        rehired.inSpain++;
        assert.deepEqual([position, points, wins, draws, losses], [15, 33, 7, 12, 19]);
        console.log('Alavés after Rotherham', { position, points, wins, draws, losses });
        // Branch again at the appointment with the normal board. Renew
        // contracts and shop through the same rules as the promoted jobs.
        setup('Alavés after Rotherham|board');
        let current = reopen(cm.loadCareer(JSON.stringify(next)), rehired);
        for (let year = 3; year <= 5; year++) {
          assert.equal(current.season, year);
          assert.equal(current.clubName, offer.club);
          assert.ok(!current.startOptions?.noSack && !current.sacked);
          const { state, goal, recruits } = playAppointment(current);
          current = state;
          console.log('Alavés board', year, goal.target, current.week, cm.leaguePosition(current),
            current.boardConfidence, recruits.length, !!current.sacked);
          if (current.sacked) {
            assert.equal(year, 5);
            assert.equal(current.week, 46);
            assert.equal(cm.leaguePosition(current), 16);
            assert.equal(current.boardConfidence, 0);
            const lost = reopen(current, rehired);
            const freeze = state => hash([state.table, state.world, state.pairResults, state.history, state.cupBracket, state.englishAwayCup]);
            const before = freeze(lost);
            let search = reopen(cm.enterWilderness(lost), rehired);
            for (let week = 0; week < 20 && !search.wilderness.offers.length; week++) {
              search = cm.wildernessWeek(search);
            }
            search = reopen(search, rehired);
            assert.equal(freeze(search), before);
            const destination = search.wilderness.offers[0]?.club;
            assert.equal(destination, 'Derby County');
            const vacancy = cm.acceptWildernessJob(search, destination);
            assert.ok(vacancy);
            current = reopen(vacancy, rehired);
            assert.equal(current.clubName, destination);
            assert.equal(current.season, 6);
            assert.ok(!current.sacked && !current.wilderness && !current.startOptions?.noSack);
            assert.deepEqual(members(current), members(lost));
            assert.equal(cm.acceptWildernessJob(current, destination), null);
            const opening = cm.playNextEntry(current, { skipHalftime: true });
            assert.ok(!opening.blocked && opening.state.week > current.week);
            assert.equal(reopen(opening.state, rehired).clubName, destination);
            assert.equal(freeze(search), before);
            derby = JSON.stringify(current);
            console.log('Alavés next job', destination, current.season, cm.careerLeagueOf(current).id);
            const closed = cm.finishAfterDismissal(search);
            assert.equal(freeze(search), before);
            assert.equal(hash(closed.history), hash(search.history));
            assert.equal(Object.keys(closed.pairResults[pair[0]]).length, 380);
            assert.equal(Object.keys(closed.pairResults[pair[1]]).length, 552);
            assert.ok(closed.table.every(r => r.w + r.d + r.l === 38));
            for (const key of ['cupBracket', 'englishAwayCup']) {
              const ties = state => key === 'cupBracket' ? state.cupBracket : state.englishAwayCup.bracket;
              assert.equal(ties(search).filter(t => t.winner).length, 14);
              console.log('After dismissal', key, ties(search).filter(t => t.winner).length, ties(closed).filter(t => t.winner).length);
              for (const played of ties(search).filter(t => t.winner)) {
                assert.deepEqual(ties(closed).find(t => t.round === played.round && t.slot === played.slot), played);
              }
              assert.equal(ties(closed).length, 15);
              assert.ok(ties(closed).every(tie => tie.winner));
            }
            assert.equal(closed.englishAwayCup.scorers.nights, 4);
            assert.equal(closed.domesticCupScorers.nights, 4);
            const settled = cm.finishAfterDismissal(closed);
            assert.equal(freeze(settled), freeze(closed));
            assert.deepEqual(settled.domesticCupScorers, closed.domesticCupScorers);
            break;
          }
          const move = cm.historicEnglishChange(current);
          assert.ok(move);
          assert.equal(Object.keys(current.pairResults[pair[0]]).length, 380);
          assert.equal(Object.keys(current.pairResults[pair[1]]).length, 552);
          assert.equal(current.englishAwayCup.bracket.length, 15);
          assert.ok(current.englishAwayCup.bracket.every(tie => tie.winner));
          assert.equal(current.englishAwayCup.scorers.nights, 4);
          const end = cm.finishSeason(current);
          checkTable(end);
          const summary = end.summary;
          assert.equal(summary.wins + summary.draws + summary.losses, 38);
          if (before309) {
            assert.deepEqual([summary.position, summary.points], year === 3 ? [15, 40] : [13, 46]);
          } else {
            assert.deepEqual([summary.position, summary.points], [[12, 52], [15, 34], [10, 56]][year - 3]);
          }
          console.log('Alavés review', year, summary.position, summary.points, !!end.state.sacked);
          current = reopen(end.state, rehired);
          assert.ok(!current.sacked);
          for (const { player } of cm.expiringDeals(current).sort((a, b) => b.player.rating - a.player.rating)) {
            current = cm.renewContract(current, player.id) ?? current;
          }
          current = reopen(kickoff(cm.startNextSeason(current)), rehired);
          assert.deepEqual(current.leagueOverrides[pair[0]], move.top);
          assert.deepEqual(current.leagueOverrides[pair[1]], move.second);
          assert.equal(current.englishAwayCup.bracket.length, 8);
          assert.equal(current.englishAwayCup.scorers.nights, 0);
        }
        assert.equal(current.season, 6);
        if (before309) assert.notEqual(current.clubName, offer.club);
        else {
          assert.equal(current.clubName, offer.club);
          assert.ok(!current.sacked && !current.startOptions?.noSack);
          assert.equal(cm.careerLeagueOf(current).id, 'laliga2020');
        }
      }
      // Run the standalone settlement last so finishing the world a second
      // time never consumes draws from the existing appointment scenario.
      if (out.cupBracket?.some(tie => !tie.winner)) {
        // The former club may still be in the cup. Its new manager
        // decides nothing in this save, and the old manager earns nothing.
        const closed = cm.finishAfterDismissal(out);
        assert.equal(closed.cupBracket.length, 15);
        assert.ok(closed.cupBracket.every(tie => tie.winner));
        assert.deepEqual(closed.history, out.history);
        assert.equal(hash([out.table, out.world, out.pairResults, out.cupBracket, out.championshipPlayoffs]), original);
      }
      rehired.count++;
      rehired.jobs[id] = (rehired.jobs[id] ?? 0) + 1;
      console.log('Rehired', s.startYear, s.season, s.clubName, policy, offer.club, id);
    }
    assert.equal(rehired.inSpain, 1);
    assert.equal(rehired.count, 20);
    console.log('After dismissal', JSON.stringify(rehired));
    // Today's Alavés board renewed the manager. Derby's appointment and
    // all subsequent exact comparisons follow the original playing time.
    if (!before309) {
      assert.equal(derby, undefined);
      return entries;
    }
    setup('Derby County|year six');
    const sixth = reopen(cm.loadCareer(derby), rehired);
    assert.equal(sixth.clubName, 'Derby County');
    assert.equal(cm.careerLeagueOf(sixth).id, 'championship2020');
    assert.equal(sixth.calendar.filter(e => e.type === 'league').length, 46);
    assert.ok(!sixth.startOptions?.noSack && !sixth.sacked);
    const { state: last, goal, recruits } = playAppointment(sixth);
    assert.ok(!last.sacked);
    assert.equal(goal.target, 12);
    assert.equal(recruits.length, 5);
    assert.equal(Object.keys(last.pairResults.premier2020).length, 380);
    assert.equal(Object.keys(last.pairResults.championship2020).length, 552);
    const playoff = last.championshipPlayoffs;
    assert.deepEqual(playoff.seeds, cm.sortedLeagueTable(last).slice(2, 6).map(r => r.club));
    assert.equal(playoff.seeds[3], sixth.clubName);
    const [one, two, final] = playoff.ties;
    for (const tie of [one, two]) assert.ok(tie.leg1 && tie.leg2 && tie.winner);
    assert.deepEqual([final.home, final.away].sort(), [one.winner, two.winner].sort());
    assert.ok([final.home, final.away].includes(final.winner));
    assert.deepEqual([one.home, one.away, one.leg1, one.leg2, one.winner],
      ['Derby County', 'Luton Town', { homeGoals: 2, awayGoals: 0 }, { homeGoals: 0, awayGoals: 3 }, 'Luton Town']);
    assert.deepEqual([final.homeGoals, final.awayGoals, final.aet, final.pens, final.winner], [1, 1, true, true, 'Burnley']);
    const moves = cm.historicEnglishChange(last);
    assert.equal(moves.up[2], final.winner);
    const result = cm.finishSeason(last);
    checkTable(result);
    const { position, points, wins, draws, losses } = result.summary;
    assert.deepEqual([position, points, wins, draws, losses], [6, 78, 22, 12, 12]);
    assert.ok(!result.state.sacked);
    const end = reopen(result.state, rehired);
    assert.deepEqual(end.championshipPlayoffs, playoff);
    const again = reopen(kickoff(cm.startNextSeason(end)), rehired);
    assert.equal(again.season, 7);
    assert.equal(again.clubName, sixth.clubName);
    const promoted = final.winner === again.clubName;
    assert.equal(cm.careerLeagueOf(again).id, promoted ? 'premier2020' : 'championship2020');
    assert.equal(again.calendar.filter(e => e.type === 'league').length, promoted ? 38 : 46);
    assert.deepEqual(again.leagueOverrides.premier2020, moves.top);
    assert.deepEqual(again.leagueOverrides.championship2020, moves.second);
    assert.ok(!again.championshipPlayoffs);
    const entry = cm.playNextEntry(again, { skipHalftime: true });
    assert.ok(!entry.blocked && entry.state.week > again.week);
    assert.equal(reopen(entry.state, rehired).clubName, sixth.clubName);
    console.log('Derby review', JSON.stringify({ position, points, playoff, promoted, reloads: rehired.reloads }));
    const yearSeven = playAppointment(reopen(entry.state, rehired));
    const club = yearSeven.state;
    assert.ok(!club.sacked && !club.startOptions?.noSack);
    assert.equal(yearSeven.goal.target, 6);
    assert.equal(yearSeven.recruits.length, 8);
    assert.equal(Object.keys(club.pairResults.premier2020).length, 380);
    assert.equal(Object.keys(club.pairResults.championship2020).length, 552);
    assert.equal(club.startYear + club.season - 1, 2026);
    const modern = club.championshipPlayoffs;
    assert.deepEqual(modern.seeds, cm.sortedLeagueTable(club).slice(2, 8).map(r => r.club));
    assert.equal(modern.seeds[4], 'Derby County');
    assert.deepEqual(modern.ties.map(t => t.stage), ['eliminator', 'eliminator', 'semi', 'semi', 'final']);
    const [firstExit, secondExit, firstSemi, secondSemi, decider] = modern.ties;
    assert.deepEqual([secondExit.home, secondExit.away, secondExit.homeGoals, secondExit.awayGoals, secondExit.aet],
      ['Bristol City', 'Derby County', 1, 2, true]);
    assert.equal(secondExit.winner, club.clubName);
    assert.equal(firstExit.winner, 'Reading');
    // The lowest remaining seed draws the team that finished third.
    assert.deepEqual([firstSemi.home, firstSemi.away, secondSemi.home, secondSemi.away],
      [secondExit.winner, modern.seeds[0], firstExit.winner, modern.seeds[1]]);
    assert.deepEqual([firstSemi.leg1, firstSemi.leg2, firstSemi.winner],
      [{ homeGoals: 0, awayGoals: 0 }, { homeGoals: 0, awayGoals: 3 }, 'Cardiff City']);
    assert.deepEqual([decider.home, decider.away].sort(), [firstSemi.winner, secondSemi.winner].sort());
    assert.deepEqual([decider.homeGoals, decider.awayGoals, decider.pens, decider.winner], [1, 1, true, 'Cardiff City']);
    const promotion = cm.historicEnglishChange(club);
    assert.equal(promotion.up[2], decider.winner);
    const finished = cm.finishSeason(club);
    checkTable(finished);
    assert.ok(!finished.state.sacked);
    const review = finished.summary;
    assert.deepEqual([review.position, review.points, review.wins, review.draws, review.losses], [7, 71, 19, 14, 13]);
    const seven = reopen(finished.state, rehired);
    assert.deepEqual(seven.championshipPlayoffs, modern);
    const eighth = reopen(kickoff(cm.startNextSeason(seven)), rehired);
    assert.equal(eighth.season, 8);
    assert.equal(eighth.clubName, 'Derby County');
    assert.equal(cm.careerLeagueOf(eighth).id, 'championship2020');
    assert.deepEqual(eighth.leagueOverrides.premier2020, promotion.top);
    assert.deepEqual(eighth.leagueOverrides.championship2020, promotion.second);
    assert.ok(!eighth.championshipPlayoffs && !eighth.sacked);
    const began = cm.playNextEntry(eighth, { skipHalftime: true });
    assert.ok(!began.blocked && began.state.week > eighth.week);
    assert.equal(reopen(began.state, rehired).clubName, eighth.clubName);
    console.log('Derby seventh', review.position, review.points, decider.winner, 'reloads', rehired.reloads);
    const yearEight = playAppointment(reopen(began.state, rehired));
    const seasonEight = yearEight.state;
    assert.ok(!seasonEight.sacked && !seasonEight.startOptions?.noSack);
    assert.equal(yearEight.goal.target, 6);
    assert.equal(yearEight.recruits.length, 7);
    assert.equal(Object.keys(seasonEight.pairResults.premier2020).length, 380);
    assert.equal(Object.keys(seasonEight.pairResults.championship2020).length, 552);
    const bracket = seasonEight.championshipPlayoffs;
    assert.deepEqual(bracket.seeds, cm.sortedLeagueTable(seasonEight).slice(2, 8).map(r => r.club));
    assert.equal(bracket.seeds[1], seasonEight.clubName);
    const [fifth, sixthSeed, top, fourth, wembley] = bracket.ties;
    assert.deepEqual([fifth.winner, sixthSeed.winner], ['Preston North End', 'Wycombe Wanderers']);
    assert.deepEqual([top.home, top.away, fourth.home, fourth.away],
      [fifth.winner, bracket.seeds[0], sixthSeed.winner, bracket.seeds[1]]);
    assert.deepEqual([fourth.leg1, fourth.leg2, fourth.winner],
      [{ homeGoals: 1, awayGoals: 2 }, { homeGoals: 0, awayGoals: 2 }, 'Derby County']);
    assert.deepEqual([wembley.home, wembley.away], [top.winner, fourth.winner]);
    assert.deepEqual([wembley.homeGoals, wembley.awayGoals, wembley.aet, wembley.winner], [1, 0, true, 'QPR']);
    const changes = cm.historicEnglishChange(seasonEight);
    assert.equal(changes.up[2], wembley.winner);
    const closedEight = cm.finishSeason(seasonEight);
    checkTable(closedEight);
    const report = closedEight.summary;
    assert.deepEqual([report.position, report.points, report.wins, report.draws, report.losses, report.gf, report.ga],
      [4, 85, 25, 10, 11, 87, 46]);
    assert.ok(report.objectives.find(o => o.label === yearEight.goal.label)?.hit);
    const eight = reopen(closedEight.state, rehired);
    assert.deepEqual(eight.championshipPlayoffs, bracket);
    assert.equal(eight.cupBracket.filter(t => t.winner).length, 15);
    const ninth = reopen(kickoff(cm.startNextSeason(eight)), rehired);
    assert.equal(ninth.season, 9);
    assert.equal(ninth.clubName, 'Derby County');
    assert.equal(cm.careerLeagueOf(ninth).id, 'championship2020');
    assert.equal(ninth.calendar.filter(e => e.type === 'league').length, 46);
    assert.deepEqual(ninth.leagueOverrides.premier2020, changes.top);
    assert.deepEqual(ninth.leagueOverrides.championship2020, changes.second);
    assert.ok(!ninth.championshipPlayoffs && !ninth.sacked);
    const startedNine = cm.playNextEntry(ninth, { skipHalftime: true });
    assert.ok(!startedNine.blocked && startedNine.state.week > ninth.week);
    assert.equal(reopen(startedNine.state, rehired).clubName, ninth.clubName);
    console.log('Derby eighth', report.position, report.points, wembley.winner, 'reloads', rehired.reloads);
    const yearNine = playAppointment(reopen(startedNine.state, rehired));
    const seasonNine = yearNine.state;
    assert.ok(!seasonNine.sacked && !seasonNine.startOptions?.noSack);
    assert.equal(yearNine.goal.target, 2);
    assert.equal(yearNine.recruits.length, 7);
    assert.equal(Object.keys(seasonNine.pairResults.premier2020).length, 380);
    assert.equal(Object.keys(seasonNine.pairResults.championship2020).length, 552);
    assert.equal(seasonNine.cupBracket.filter(t => t.winner).length, 15);
    const standings = cm.sortedLeagueTable(seasonNine);
    const playoffsNine = seasonNine.championshipPlayoffs;
    assert.deepEqual(playoffsNine.seeds, standings.slice(2, 8).map(r => r.club));
    assert.ok(!playoffsNine.seeds.includes(seasonNine.clubName));
    const [lowest, higher, semiOne, semiTwo, playoffFinal] = playoffsNine.ties;
    assert.deepEqual([lowest.winner, higher.winner], ['Brentford', 'Sheffield Wednesday']);
    assert.deepEqual([semiOne.home, semiOne.away, semiTwo.home, semiTwo.away],
      [lowest.winner, playoffsNine.seeds[0], higher.winner, playoffsNine.seeds[1]]);
    assert.deepEqual([semiTwo.homeGoals, semiTwo.awayGoals, semiTwo.pens, semiTwo.winner],
      [3, 3, true, higher.winner]);
    assert.deepEqual([playoffFinal.home, playoffFinal.away, playoffFinal.winner],
      [semiOne.winner, semiTwo.winner, 'Brentford']);
    const movesNine = cm.historicEnglishChange(seasonNine);
    assert.deepEqual(movesNine.up, ['Sheffield United', 'Derby County', 'Brentford']);
    const closedNine = cm.finishSeason(seasonNine);
    checkTable(closedNine);
    const earned = closedNine.summary;
    assert.deepEqual([earned.position, earned.points, earned.wins, earned.draws, earned.losses, earned.gf, earned.ga],
      [2, 80, 22, 14, 10, 81, 53]);
    assert.ok(earned.objectives.find(o => o.label === yearNine.goal.label)?.hit);
    const nine = reopen(closedNine.state, rehired);
    assert.deepEqual(nine.championshipPlayoffs, playoffsNine);
    const tenth = reopen(kickoff(cm.startNextSeason(nine)), rehired);
    assert.equal(tenth.season, 10);
    assert.equal(tenth.clubName, 'Derby County');
    assert.equal(cm.careerLeagueOf(tenth).id, 'premier2020');
    assert.equal(tenth.calendar.filter(e => e.type === 'league').length, 38);
    assert.deepEqual(tenth.leagueOverrides.premier2020, movesNine.top);
    assert.deepEqual(tenth.leagueOverrides.championship2020, movesNine.second);
    assert.equal(new Set([...movesNine.top, ...movesNine.second]).size, 44);
    assert.ok(movesNine.up.every(c => movesNine.top.includes(c) && !movesNine.second.includes(c)));
    assert.ok(!tenth.championshipPlayoffs && !tenth.sacked && !tenth.startOptions?.noSack);
    const startedTen = cm.playNextEntry(tenth, { skipHalftime: true });
    assert.ok(!startedTen.blocked && startedTen.state.week > tenth.week);
    const promotedStart = reopen(startedTen.state, rehired);
    assert.equal(promotedStart.clubName, tenth.clubName);
    assert.equal(cm.careerLeagueOf(promotedStart).id, 'premier2020');
    console.log('Derby ninth', earned.position, earned.points, movesNine.up, 'reloads', rehired.reloads);

    // Normal board, real summer and winter windows, then the manager's third dismissal.
    const yearTen = playAppointment(promotedStart);
    const lostTen = reopen(yearTen.state, rehired);
    assert.ok(lostTen.sacked && !lostTen.startOptions?.noSack);
    assert.equal(yearTen.goal.target, 17);
    assert.equal(yearTen.recruits.length, 5);
    assert.equal(cm.leaguePosition(lostTen), 20);
    assert.equal(lostTen.boardConfidence, 0);
    const derbyRow = state => cm.sortedLeagueTable(state).find(r => r.club === 'Derby County');
    assert.deepEqual(derbyRow(lostTen), { club: 'Derby County', w: 2, d: 6, l: 20, gf: 11, ga: 54, pts: 12 });
    assert.equal(Object.keys(lostTen.pairResults.premier2020).length, 280);
    assert.equal(Object.keys(lostTen.pairResults.championship2020).length, 408);
    assert.equal(lostTen.cupBracket.filter(t => t.winner).length, 14);
    const snapshot = state => hash([state.table, state.pairResults, state.world, state.history,
      state.cupBracket, state.championshipPlayoffs]);
    const atDismissal = snapshot(lostTen);
    let hunt = reopen(cm.enterWilderness(lostTen), rehired);
    for (let week = 0; week < 20 && !hunt.wilderness.offers.length; week++) hunt = cm.wildernessWeek(hunt);
    hunt = reopen(hunt, rehired);
    assert.equal(snapshot(hunt), atDismissal);
    const job = hunt.wilderness.offers[0]?.club;
    assert.equal(job, 'Sandhausen');

    // Use the same future for both branches. Other leagues still have
    // unplayed fixtures and take random draws while finishing their seasons.
    const settlement = 'Derby County|year ten|settlement';
    Math.random = game.keyedRng(settlement);
    const complete = cm.finishAfterDismissal(hunt);
    assert.equal(snapshot(hunt), atDismissal);
    assert.deepEqual(complete.history, hunt.history);
    assert.deepEqual(derbyRow(complete), { club: 'Derby County', w: 3, d: 6, l: 29, gf: 17, ga: 74, pts: 15 });
    for (const [league, total] of [['premier2020', 380], ['championship2020', 552]]) {
      assert.equal(Object.keys(complete.pairResults[league]).length, total);
      for (const [fixture, result] of Object.entries(hunt.pairResults[league])) {
        assert.deepEqual(complete.pairResults[league][fixture], result);
      }
    }
    for (const tie of hunt.cupBracket.filter(t => t.winner)) {
      assert.deepEqual(complete.cupBracket.find(t => t.round === tie.round && t.slot === tie.slot), tie);
    }
    const finalTen = complete.cupBracket.at(-1);
    assert.equal(complete.cupBracket.filter(t => t.winner).length, 15);
    assert.deepEqual([finalTen.round, finalTen.home, finalTen.away, finalTen.homeGoals, finalTen.awayGoals, finalTen.pens, finalTen.winner],
      ['F', 'Wolves', 'Southampton', 2, 2, true, 'Southampton']);
    const changesTen = cm.historicEnglishChange(complete);
    assert.deepEqual(changesTen.down, ['Burnley', 'Brentford', 'Derby County']);
    assert.equal(complete.championshipPlayoffs.ties.length, 5);
    assert.equal(changesTen.up[2], complete.championshipPlayoffs.ties.at(-1).winner);
    assert.deepEqual(cm.finishAfterDismissal(complete), complete);

    Math.random = game.keyedRng(settlement);
    const offerTen = cm.acceptWildernessJob(hunt, job);
    assert.ok(offerTen);
    const eleven = reopen(offerTen, rehired);
    assert.equal(snapshot(hunt), atDismissal);
    assert.equal(eleven.season, 11);
    assert.equal(eleven.clubName, job);
    assert.equal(cm.careerLeagueOf(eleven).id, 'zweite2020');
    assert.equal(eleven.calendar.filter(e => e.type === 'league').length, 34);
    assert.deepEqual(eleven.history, hunt.history);
    assert.deepEqual(eleven.leagueOverrides.premier2020, changesTen.top);
    assert.deepEqual(eleven.leagueOverrides.championship2020, changesTen.second);
    assert.ok(!eleven.sacked && !eleven.wilderness && !eleven.startOptions?.noSack);
    assert.equal(cm.acceptWildernessJob(eleven, job), null);
    const startedEleven = cm.playNextEntry(eleven, { skipHalftime: true });
    assert.ok(!startedEleven.blocked && startedEleven.state.week > eleven.week);
    assert.equal(reopen(startedEleven.state, rehired).clubName, job);
    console.log('Derby tenth', changesTen.up, changesTen.down, job, 'reloads', rehired.reloads);

    // The original job changes from England to Spain, back to England,
    // then to Germany. All four divisions must keep their recorded scores.
    const yearEleven = playAppointment(reopen(startedEleven.state, rehired));
    const lostEleven = reopen(yearEleven.state, rehired);
    assert.ok(lostEleven.sacked && !lostEleven.startOptions?.noSack);
    assert.equal(yearEleven.goal.target, 9);
    assert.equal(yearEleven.recruits.length, 6);
    assert.equal(cm.leaguePosition(lostEleven), 17);
    assert.equal(lostEleven.boardConfidence, 0);
    const sandhausen = state => state.table.find(r => r.club === job);
    assert.deepEqual(sandhausen(lostEleven), { club: job, w: 5, d: 8, l: 17, gf: 27, ga: 51, pts: 23 });
    const freezeEleven = state => hash([snapshot(state), state.bundesligaPlayoff, state.englishAwayCup]);
    const beforeEleven = freezeEleven(lostEleven);
    let searchEleven = reopen(cm.enterWilderness(lostEleven), rehired);
    for (let week = 0; week < 20 && !searchEleven.wilderness.offers.length; week++) {
      searchEleven = cm.wildernessWeek(searchEleven);
    }
    searchEleven = reopen(searchEleven, rehired);
    assert.equal(freezeEleven(searchEleven), beforeEleven);
    const nextJob = searchEleven.wilderness.offers[0]?.club;
    assert.equal(nextJob, 'Saint-Étienne');
    const closeEleven = 'Sandhausen|year eleven|settlement';
    Math.random = game.keyedRng(closeEleven);
    const settledEleven = cm.finishAfterDismissal(searchEleven);
    assert.equal(freezeEleven(searchEleven), beforeEleven);
    assert.deepEqual(settledEleven.history, lostEleven.history);
    assert.deepEqual(sandhausen(settledEleven), { club: job, w: 6, d: 9, l: 19, gf: 31, ga: 60, pts: 27 });
    let retained = 0;
    for (const [league, size] of [['bundesliga2020', 18], ['zweite2020', 18], ['premier2020', 20], ['championship2020', 24]]) {
      const table = league === 'zweite2020' ? settledEleven.table : settledEleven.world[league].table;
      assert.equal(table.length, size);
      assert.ok(table.every(r => r.w + r.d + r.l === 2 * (size - 1)));
      assert.equal(Object.keys(settledEleven.pairResults[league]).length, size * (size - 1));
      for (const [fixture, result] of Object.entries(lostEleven.pairResults[league])) {
        assert.deepEqual(settledEleven.pairResults[league][fixture], result);
        retained++;
      }
    }
    assert.equal(retained, 1372);
    for (const [before, after, winner] of [
      [lostEleven.cupBracket, settledEleven.cupBracket, 'Freiburg'],
      [lostEleven.englishAwayCup.bracket, settledEleven.englishAwayCup.bracket, 'Newcastle'],
    ]) {
      assert.equal(before.filter(t => t.winner).length, 14);
      for (const played of before.filter(t => t.winner)) {
        assert.deepEqual(after.find(t => t.round === played.round && t.slot === played.slot), played);
      }
      assert.equal(after.filter(t => t.winner).length, 15);
      assert.equal(after.find(t => t.round === 'F').winner, winner);
    }
    assert.deepEqual(cm.finishAfterDismissal(settledEleven), settledEleven);
    const english = cm.historicEnglishChange(settledEleven);
    const german = cm.historicGermanRace(settledEleven);
    assert.equal(german.year, 2030);
    assert.equal(german.awayGoals, false);
    const germanTieEleven = settledEleven.bundesligaPlayoff.tie;
    assert.deepEqual([germanTieEleven.home, germanTieEleven.away, germanTieEleven.homeGoals, germanTieEleven.awayGoals, germanTieEleven.aet, germanTieEleven.winner],
      ['Augsburg', 'Greuther Fürth', 1, 2, true, 'Greuther Fürth']);
    const promotedGerman = [...german.up, germanTieEleven.away], relegatedGerman = [...german.down, germanTieEleven.home];
    Math.random = game.keyedRng(closeEleven);
    const signedTwelve = cm.acceptWildernessJob(searchEleven, nextJob);
    assert.ok(signedTwelve);
    const twelve = reopen(signedTwelve, rehired);
    assert.equal(freezeEleven(searchEleven), beforeEleven);
    assert.equal(twelve.season, 12);
    assert.equal(twelve.clubName, nextJob);
    assert.ok(!twelve.sacked && !twelve.wilderness && !twelve.startOptions?.noSack);
    assert.deepEqual(twelve.history, lostEleven.history);
    assert.equal(cm.careerLeagueOf(twelve).id, 'ligue12020');
    assert.equal(twelve.calendar.filter(e => e.type === 'league').length, 34);
    assert.deepEqual(twelve.leagueOverrides.premier2020, english.top);
    assert.deepEqual(twelve.leagueOverrides.championship2020, english.second);
    assert.deepEqual(twelve.leagueOverrides.bundesliga2020, [...german.top.filter(c => !relegatedGerman.includes(c)), ...promotedGerman]);
    assert.deepEqual(twelve.leagueOverrides.zweite2020, [...german.second.filter(c => !promotedGerman.includes(c)), ...relegatedGerman]);
    assert.equal(cm.acceptWildernessJob(twelve, nextJob), null);
    const startedTwelve = cm.playNextEntry(twelve, { skipHalftime: true });
    assert.ok(!startedTwelve.blocked && startedTwelve.state.week > twelve.week);
    assert.equal(reopen(startedTwelve.state, rehired).clubName, nextJob);
    console.log('Sandhausen eleventh', retained, 'results retained', promotedGerman, relegatedGerman, nextJob, 'reloads', rehired.reloads);

    const yearTwelve = playAppointment(reopen(startedTwelve.state, rehired));
    const france = yearTwelve.state;
    assert.ok(!france.sacked && !france.startOptions?.noSack);
    assert.equal(yearTwelve.goal.target, 16);
    assert.equal(yearTwelve.recruits.length, 6);
    assert.equal(cm.leaguePosition(france), 5);
    assert.deepEqual(france.table.find(r => r.club === nextJob),
      { club: nextJob, w: 14, d: 13, l: 7, gf: 50, ga: 39, pts: 55 });
    const order = (id, size) => {
      const rows = id === 'ligue12020' ? france.table : france.world[id].table;
      assert.equal(rows.length, size);
      assert.equal(Object.keys(france.pairResults[id]).length, size * (size - 1));
      assert.ok(rows.every(r => r.w + r.d + r.l === 2 * (size - 1)));
      assert.equal(rows.reduce((n, r) => n + r.gf - r.ga, 0), 0);
      return cm.sortedWorldTable(france, id, [...rows]).map(r => r.club);
    };
    const topFrance = order('ligue12020', 18);
    const lowerFrance = order('ligue22020', 18);
    const thirdFrance = order('national2020', 17);
    const field = france.frenchPlayoffs;
    assert.deepEqual([field.first.home, field.first.away, field.third, field.topFlight],
      [lowerFrance[3], lowerFrance[4], lowerFrance[2], topFrance[15]]);
    assert.deepEqual([field.first.pens, field.first.winner, field.second.home, field.second.away, field.second.winner],
      [true, 'Valenciennes', 'Troyes', 'Valenciennes', 'Valenciennes']);
    const { barrage, national } = field;
    assert.deepEqual([barrage.home, barrage.away, barrage.leg1, barrage.leg2, barrage.winner],
      [field.second.winner, 'Reims', { homeGoals: 3, awayGoals: 0 }, { homeGoals: 0, awayGoals: 0 }, 'Valenciennes']);
    assert.deepEqual([national.home, national.away, national.leg1, national.leg2, national.winner],
      [thirdFrance[2], lowerFrance[15], { homeGoals: 2, awayGoals: 0 }, { homeGoals: 0, awayGoals: 4 }, 'Niort']);
    assert.equal(national.winner, national.away);
    const frenchFinal = france.cupBracket.at(-1);
    assert.deepEqual([frenchFinal.round, frenchFinal.home, frenchFinal.away, frenchFinal.homeGoals, frenchFinal.awayGoals],
      ['F', nextJob, 'PSG', 0, 2]);
    assert.equal(france.englishAwayCup.bracket.at(-1).winner, 'Arsenal');
    const germanTwelve = cm.historicGermanRace(france);
    const playoffTwelve = france.bundesligaPlayoff.tie;
    assert.deepEqual([playoffTwelve.home, playoffTwelve.away, playoffTwelve.winner], ['Union Berlin', 'Augsburg', 'Union Berlin']);
    const englishTwelve = cm.historicEnglishChange(france);
    for (const [id, size] of [['premier2020', 20], ['championship2020', 24], ['bundesliga2020', 18], ['zweite2020', 18]]) order(id, size);
    const reviewTwelve = cm.finishSeason(france);
    checkTable(reviewTwelve);
    assert.equal(reviewTwelve.summary.position, 5);
    const endTwelve = reopen(reviewTwelve.state, rehired);
    assert.deepEqual(endTwelve.frenchPlayoffs, field);
    assert.deepEqual(endTwelve.pairResults, france.pairResults);
    const thirteen = reopen(kickoff(cm.startNextSeason(endTwelve)), rehired);
    assert.equal(thirteen.season, 13);
    assert.equal(thirteen.clubName, nextJob);
    assert.equal(thirteen.calendar.filter(e => e.type === 'league').length, 34);
    assert.ok(!thirteen.sacked && !thirteen.frenchPlayoffs);
    const sameMembers = (league, expected) => {
      assert.equal(new Set(expected).size, expected.length);
      assert.deepEqual([...thirteen.leagueOverrides[league]].sort(), [...expected].sort());
    };
    sameMembers('ligue12020', [...topFrance.slice(0, 15), ...lowerFrance.slice(0, 2), barrage.winner]);
    sameMembers('ligue22020', [...lowerFrance.slice(2, 16).filter(c => c !== barrage.winner), ...topFrance.slice(15), ...thirdFrance.slice(0, 2)]);
    sameMembers('national2020', [...thirdFrance.slice(2), ...lowerFrance.slice(16)]);
    sameMembers('premier2020', englishTwelve.top);
    sameMembers('championship2020', englishTwelve.second);
    sameMembers('bundesliga2020', [...germanTwelve.top.filter(c => !germanTwelve.down.includes(c)), ...germanTwelve.up]);
    sameMembers('zweite2020', [...germanTwelve.second.filter(c => !germanTwelve.up.includes(c)), ...germanTwelve.down]);
    const startedThirteen = cm.playNextEntry(thirteen, { skipHalftime: true });
    assert.ok(!startedThirteen.blocked && startedThirteen.state.week > thirteen.week);
    assert.equal(reopen(startedThirteen.state, rehired).clubName, nextJob);
    console.log(nextJob, 'twelfth', reviewTwelve.summary.position, reviewTwelve.summary.points,
      'seven divisions checked, reloads', rehired.reloads);

    // A dismissal leaves both the manager's history and each score already
    // played intact, even when the new club is in another country.
    const yearThirteen = playAppointment(reopen(startedThirteen.state, rehired));
    const lostThirteen = reopen(yearThirteen.state, rehired);
    assert.ok(lostThirteen.sacked && !lostThirteen.startOptions?.noSack);
    assert.equal(yearThirteen.goal.target, 9);
    assert.equal(yearThirteen.recruits.length, 7);
    assert.equal(cm.leaguePosition(lostThirteen), 17);
    assert.equal(lostThirteen.boardConfidence, 0);
    const saintEtienne = state => state.table.find(r => r.club === nextJob);
    assert.deepEqual(saintEtienne(lostThirteen), { club: nextJob, w: 4, d: 9, l: 14, gf: 27, ga: 44, pts: 21 });
    const freezeThirteen = state => hash([snapshot(state), state.bundesligaPlayoff, state.frenchPlayoffs, state.englishAwayCup]);
    const beforeThirteen = freezeThirteen(lostThirteen);
    let search = reopen(cm.enterWilderness(lostThirteen), rehired);
    for (let step = 0; step < 20 && !search.wilderness.offers.length; step++) search = cm.wildernessWeek(search);
    search = reopen(search, rehired);
    assert.equal(freezeThirteen(search), beforeThirteen);
    const jobFourteen = search.wilderness.offers[0]?.club;
    assert.equal(jobFourteen, 'Birmingham City');
    const closeThirteen = 'Saint-Étienne|year thirteen|settlement';
    Math.random = game.keyedRng(closeThirteen);
    const settled = cm.finishAfterDismissal(search);
    assert.equal(freezeThirteen(search), beforeThirteen);
    assert.deepEqual(settled.history, lostThirteen.history);
    assert.deepEqual(cm.finishAfterDismissal(settled), settled);
    assert.deepEqual(saintEtienne(settled), { club: nextJob, w: 8, d: 10, l: 16, gf: 35, ga: 51, pts: 34 });
    const auditStandings = (before, after, ownLeague) => {
      let retainedScores = 0;
      const table = (id, size) => {
        const rows = id === ownLeague ? after.table : after.world[id].table;
        const scores = after.pairResults[id];
        assert.equal(rows.length, size);
        assert.equal(new Set(rows.map(row => row.club)).size, size);
        assert.equal(Object.keys(scores).length, size * (size - 1));
        for (const [match, score] of Object.entries(before.pairResults[id])) {
          assert.deepEqual(scores[match], score);
          retainedScores++;
        }
        for (const row of rows) {
          const tally = { w: 0, d: 0, l: 0, gf: 0, ga: 0 };
          for (const { club } of rows) {
            if (club === row.club) continue;
            const home = scores[row.club + '|' + club];
            const away = scores[club + '|' + row.club];
            for (const [gf, ga] of [home, [away[1], away[0]]]) {
              tally[gf > ga ? 'w' : gf < ga ? 'l' : 'd']++;
              tally.gf += gf;
              tally.ga += ga;
            }
          }
          assert.deepEqual(row, { club: row.club, ...tally, pts: 3 * tally.w + tally.d });
        }
        return cm.sortedWorldTable(after, id, [...rows]).map(r => r.club);
      };
      return { table, retained: () => retainedScores };
    };
    const audit13 = auditStandings(lostThirteen, settled, 'ligue12020');
    const settledTable = audit13.table;
    const firstDivision = settledTable('ligue12020', 18), lower = settledTable('ligue22020', 18), third = settledTable('national2020', 17);
    for (const [id, size] of [['premier2020', 20], ['championship2020', 24], ['bundesliga2020', 18], ['zweite2020', 18]]) {
      settledTable(id, size);
    }
    const preserved = audit13.retained();
    assert.equal(preserved, 1932);
    for (const [earlier, later, winner] of [
      [lostThirteen.cupBracket, settled.cupBracket, 'Laval'],
      [lostThirteen.englishAwayCup.bracket, settled.englishAwayCup.bracket, 'Chelsea'],
    ]) {
      assert.equal(earlier.filter(t => t.winner).length, 14);
      for (const played of earlier.filter(t => t.winner)) {
        assert.deepEqual(later.find(t => t.round === played.round && t.slot === played.slot), played);
      }
      assert.equal(later.find(t => t.round === 'F').winner, winner);
    }
    const french = settled.frenchPlayoffs;
    assert.deepEqual([french.first.home, french.first.away, french.first.pens, french.first.winner],
      [lower[3], lower[4], true, 'Reims']);
    assert.deepEqual([french.second.home, french.second.away, french.second.winner], [lower[2], 'Reims', 'Angers']);
    const promotionThirteen = french.barrage, nationalTie = french.national;
    assert.deepEqual([promotionThirteen.home, promotionThirteen.away, promotionThirteen.homeGoals, promotionThirteen.awayGoals, promotionThirteen.winner],
      ['Angers', firstDivision[15], 4, 2, 'Angers']);
    assert.deepEqual([nationalTie.home, nationalTie.away, nationalTie.homeGoals, nationalTie.awayGoals, nationalTie.winner],
      [third[2], lower[15], 3, 2, 'Guingamp']);
    assert.equal(nationalTie.winner, nationalTie.home);
    const newEngland = cm.historicEnglishChange(settled);
    const newGermany = cm.historicGermanRace(settled);
    const deciderThirteen = settled.bundesligaPlayoff.tie;
    assert.deepEqual([deciderThirteen.home, deciderThirteen.away, deciderThirteen.winner],
      ['Osnabrück', 'Greuther Fürth', 'Greuther Fürth']);
    Math.random = game.keyedRng(closeThirteen);
    const fourteen = reopen(cm.acceptWildernessJob(search, jobFourteen), rehired);
    assert.equal(freezeThirteen(search), beforeThirteen);
    assert.ok(!fourteen.sacked && !fourteen.wilderness && !fourteen.startOptions?.noSack);
    assert.equal(fourteen.season, 14);
    assert.equal(fourteen.clubName, jobFourteen);
    assert.deepEqual(fourteen.history, lostThirteen.history);
    assert.equal(cm.careerLeagueOf(fourteen).id, 'championship2020');
    assert.equal(fourteen.calendar.filter(e => e.type === 'league').length, 46);
    const checkMembers = (id, clubs, state = fourteen) => {
      assert.equal(new Set(clubs).size, clubs.length);
      assert.deepEqual([...state.leagueOverrides[id]].sort(), [...clubs].sort());
    };
    checkMembers('ligue12020', [...firstDivision.slice(0, 15), ...lower.slice(0, 3)]);
    checkMembers('ligue22020', [...lower.slice(3, 15), ...firstDivision.slice(15), ...third.slice(0, 3)]);
    checkMembers('national2020', [...third.slice(3), ...lower.slice(15)]);
    checkMembers('premier2020', newEngland.top);
    checkMembers('championship2020', newEngland.second);
    const downThirteen = [...newGermany.down, deciderThirteen.home];
    const upThirteen = [...newGermany.up, deciderThirteen.away];
    checkMembers('bundesliga2020', [...newGermany.top.filter(c => !downThirteen.includes(c)), ...upThirteen]);
    checkMembers('zweite2020', [...newGermany.second.filter(c => !upThirteen.includes(c)), ...downThirteen]);
    assert.equal(cm.acceptWildernessJob(fourteen, jobFourteen), null);
    const firstFourteen = cm.playNextEntry(fourteen, { skipHalftime: true });
    assert.ok(!firstFourteen.blocked && firstFourteen.state.week > fourteen.week);
    assert.equal(reopen(firstFourteen.state, rehired).clubName, jobFourteen);
    console.log(nextJob, 'thirteenth', preserved, 'results retained', jobFourteen, 'reloads', rehired.reloads);

    const yearFourteen = playAppointment(reopen(firstFourteen.state, rehired));
    const lost14 = reopen(yearFourteen.state, rehired);
    assert.equal(yearFourteen.goal.target, 12);
    assert.equal(yearFourteen.recruits.length, 4);
    assert.ok(lost14.sacked && !lost14.startOptions?.noSack);
    assert.equal(cm.leaguePosition(lost14), 23);
    assert.equal(lost14.boardConfidence, 0);
    const birmingham = state => state.table.find(row => row.club === jobFourteen);
    assert.deepEqual(birmingham(lost14), { club: jobFourteen, w: 3, d: 7, l: 12, gf: 17, ga: 29, pts: 16 });
    const snapshot14 = freezeThirteen(lost14);
    Math.random = game.keyedRng('Birmingham City|year fourteen|search');
    let hunt14 = reopen(cm.enterWilderness(lost14), rehired);
    for (let step = 0; step < 20 && !hunt14.wilderness.offers.length; step++) hunt14 = cm.wildernessWeek(hunt14);
    hunt14 = reopen(hunt14, rehired);
    const job15 = hunt14.wilderness.offers[0]?.club;
    assert.equal(job15, 'Coventry City');
    assert.equal(freezeThirteen(hunt14), snapshot14);
    const seed14 = 'Birmingham City|year fourteen|settlement';
    Math.random = game.keyedRng(seed14);
    const end14 = cm.finishAfterDismissal(hunt14);
    assert.deepEqual(cm.finishAfterDismissal(end14), end14);
    assert.equal(freezeThirteen(hunt14), snapshot14);
    assert.deepEqual(end14.history, lost14.history);
    assert.deepEqual(birmingham(end14), { club: jobFourteen, w: 12, d: 8, l: 26, gf: 54, ga: 74, pts: 44 });
    const audit14 = auditStandings(lost14, end14, 'championship2020');
    const englishTop = audit14.table('premier2020', 20);
    const division14 = audit14.table('championship2020', 24);
    const top14 = audit14.table('ligue12020', 18);
    const lower14 = audit14.table('ligue22020', 18);
    const third14 = audit14.table('national2020', 17);
    for (const [id, size] of [['laliga2020', 20], ['seriea2020', 20], ['bundesliga2020', 18], ['zweite2020', 18]]) {
      audit14.table(id, size);
    }
    assert.equal(audit14.retained(), 1508);
    assert.equal(division14[22], jobFourteen);
    const played14 = lost14.cupBracket.filter(t => t.winner);
    assert.equal(played14.length, 12);
    for (const match of played14) {
      assert.deepEqual(end14.cupBracket.find(t => t.round === match.round && t.slot === match.slot), match);
    }
    assert.equal(end14.cupBracket.filter(t => t.winner).length, 15);
    const final14 = end14.cupBracket.find(t => t.round === 'F');
    assert.deepEqual([final14.home, final14.away, final14.homeGoals, final14.awayGoals], ['Tottenham', 'Everton', 1, 0]);
    assert.deepEqual(end14.championshipPlayoffs.seeds, division14.slice(2, 8));
    const playoff14 = end14.championshipPlayoffs.ties.at(-1);
    assert.deepEqual([playoff14.home, playoff14.away, playoff14.winner], ['Sheffield United', 'Sheffield Wednesday', 'Sheffield United']);
    const french14 = end14.frenchPlayoffs;
    assert.deepEqual([french14.barrage.home, french14.barrage.away, french14.barrage.winner], [lower14[2], top14[15], 'Reims']);
    assert.deepEqual([french14.national.home, french14.national.away, french14.national.pens, french14.national.winner],
      [third14[2], lower14[15], true, 'AC Ajaccio']);
    const german14 = cm.historicGermanRace(end14);
    const tie14 = end14.bundesligaPlayoff.tie;
    assert.deepEqual([tie14.home, tie14.away, tie14.aet, tie14.winner], ['Hamburg', 'Jahn Regensburg', true, 'Hamburg']);
    Math.random = game.keyedRng(seed14);
    const start15 = reopen(cm.acceptWildernessJob(hunt14, job15), rehired);
    assert.equal(freezeThirteen(hunt14), snapshot14);
    assert.deepEqual(start15.history, lost14.history);
    assert.equal(start15.season, 15);
    assert.ok(!start15.sacked && !start15.wilderness && !start15.startOptions?.noSack);
    assert.equal(start15.clubName, job15);
    assert.equal(cm.careerLeagueOf(start15).id, 'championship2020');
    assert.equal(start15.calendar.filter(e => e.type === 'league').length, 46);
    // The historical England save links its two playable divisions.
    const up14 = [...division14.slice(0, 2), playoff14.winner];
    checkMembers('premier2020', [...englishTop.slice(0, 17), ...up14], start15);
    checkMembers('championship2020', [...division14.filter(c => !up14.includes(c)), ...englishTop.slice(17)], start15);
    checkMembers('ligue12020', [...top14.slice(0, 15), ...lower14.slice(0, 3)], start15);
    checkMembers('ligue22020', [...lower14.slice(3, 16), ...top14.slice(15), ...third14.slice(0, 2)], start15);
    checkMembers('national2020', [...third14.slice(2), ...lower14.slice(16)], start15);
    checkMembers('bundesliga2020', [...german14.top.filter(c => !german14.down.includes(c)), ...german14.up], start15);
    checkMembers('zweite2020', [...german14.second.filter(c => !german14.up.includes(c)), ...german14.down], start15);
    assert.equal(cm.acceptWildernessJob(start15, job15), null);
    const first15 = cm.playNextEntry(start15, { skipHalftime: true });
    assert.ok(!first15.blocked && first15.state.week > start15.week);
    assert.equal(reopen(first15.state, rehired).clubName, job15);
    console.log(jobFourteen, 'fourteenth', audit14.retained(), 'results retained across nine divisions', job15, 'reloads', rehired.reloads);

    const expectedArchive = (start, finished, reviewed) => {
      // The original save remains intact. A new completed season rolls the
      // five-season detail window forward but retains every award winner.
      assert.deepEqual(finished.history, start.history);
      const past = structuredClone(start.history);
      const xiYears = [...past, reviewed.history.at(-1)].filter(row => row.awards)
        .map(row => row.season).sort((a, b) => b - a).slice(0, 5);
      assert.equal(xiYears.length, 5);
      for (const row of past) {
        if (row.season <= finished.season - 5) {
          delete row.ballonDorShortlist;
          if (row.leagueCoachAward) delete row.leagueCoachAward.standings;
          if (row.worldCoachAward) delete row.worldCoachAward.shortlist;
          if (row.clubSeasonAward) delete row.clubSeasonAward.runnersUp;
          if (row.awards) delete row.awards.gloveShortlist;
        }
        if (row.awards && !xiYears.includes(row.season)) delete row.awards.xi;
      }
      assert.deepEqual(reviewed.history.slice(0, -1), past);
      return past;
    };

    // Rebuild each table from the match log before checking the summer exchanges.
    // Use the separately recorded standings, targets and scores below for each season.
    const seasonTables = audit => {
      const premier = audit.table('premier2020', 20);
      const division = audit.table('championship2020', 24);
      const france = audit.table('ligue12020', 18);
      const lower = audit.table('ligue22020', 18);
      const third = audit.table('national2020', 17);
      for (const [id, size] of [['laliga2020', 20], ['seriea2020', 20], ['bundesliga2020', 18], ['zweite2020', 18]]) {
        audit.table(id, size);
      }
      return [premier, division, france, lower, third];
    };
    const championshipYear = (start, first, expected) => {
      const { season, club, target, signings, position, record, points, cup, playoff, barrage, national, germany } = expected;
      const { state: played, goal, recruits } = playAppointment(reopen(first.state, rehired));
      assert.ok(!played.sacked && !played.startOptions?.noSack);
      assert.equal(goal.target, target);
      assert.equal(recruits.length, signings);
      assert.equal(cm.leaguePosition(played), position);
      const row = played.table.find(r => r.club === club);
      assert.deepEqual(row, { club, ...record, pts: points });
      const review = cm.finishSeason(played);
      checkTable(review);
      assert.deepEqual([review.summary.position, review.summary.points], [position, points]);
      const end = reopen(review.state, rehired);
      const archive = expectedArchive(start, played, end);
      const last = end.history.at(-1);
      assert.equal(last.club, club);
      assert.equal(last.season, season);
      assert.deepEqual(end.pairResults, played.pairResults);
      const audit = auditStandings(played, end, 'championship2020');
      const [premier, division, france, lower, third] = seasonTables(audit);
      assert.equal(audit.retained(), 3188);
      const fa = end.cupBracket.at(-1);
      assert.deepEqual([fa.home, fa.away, fa.homeGoals, fa.awayGoals, fa.pens, fa.winner], cup);
      const race = end.championshipPlayoffs;
      if (season !== 15) assert.deepEqual(race, played.championshipPlayoffs);
      assert.deepEqual(race.seeds, division.slice(2, 8));
      assert.equal(race.ties.length, 5);
      const final = race.ties.at(-1);
      assert.deepEqual([final.home, final.away, final.homeGoals, final.awayGoals, final.winner], playoff);
      assert.equal(division[position - 1], club);
      const semi = race.ties.find(t => t.stage === 'semi' && (t.home === club || t.away === club));
      if (season === 16) {
        assert.equal(race.seeds[0], club);
        assert.ok(semi.leg1 && semi.leg2);
        assert.notEqual(semi.winner, club);
        assert.ok([final.home, final.away].includes(semi.winner));
        assert.deepEqual([final.aet, final.pens], [true, true]);
      } else if (season === 19) {
        assert.deepEqual(division.slice(0, 2), ['Coventry City', 'West Brom']);
        assert.equal(race.seeds[1], club);
        assert.deepEqual([semi.home, semi.away, semi.leg1, semi.leg2, semi.homeGoals, semi.awayGoals, semi.winner],
          ['Middlesbrough', club, { homeGoals: 1, awayGoals: 1 }, { homeGoals: 1, awayGoals: 3 }, 2, 4, club]);
      } else if (season === 20) {
        assert.deepEqual(division.slice(0, 2), ['Crystal Palace', 'Sheffield United']);
        assert.equal(race.seeds[1], club);
        assert.deepEqual([semi.home, semi.away, semi.leg1, semi.leg2, semi.homeGoals, semi.awayGoals, semi.winner],
          ['Wycombe Wanderers', club, { homeGoals: 2, awayGoals: 1 }, { homeGoals: 0, awayGoals: 3 }, 2, 4, club]);
        assert.deepEqual([final.aet, final.pens], [true, true]);
      } else assert.ok(!race.seeds.includes(club));

      const fr = end.frenchPlayoffs;
      assert.deepEqual([fr.barrage.home, fr.barrage.away, fr.barrage.winner],
        [season === 15 ? fr.second.winner : barrage[0], france[15], barrage[1]]);
      if (season !== 15) assert.equal(fr.barrage.winner, fr.barrage.away);
      assert.deepEqual([fr.national.home, fr.national.away, fr.national.winner], [third[2], lower[15], national]);
      assert.equal(fr.national.winner, fr.national.away);
      const german = cm.historicGermanRace(end);
      const tie = end.bundesligaPlayoff.tie;
      assert.deepEqual([tie.home, tie.away, tie.winner], germany);
      const down = [...german.down], up = [...german.up];
      if (season === 17) {
        assert.deepEqual([tie.leg1, tie.leg2, tie.homeGoals, tie.awayGoals],
          [{ homeGoals: 1, awayGoals: 0 }, { homeGoals: 2, awayGoals: 4 }, 3, 4]);
        assert.equal(tie.winner, tie.away);
        down.push(tie.home);
        up.push(tie.away);
      }

      const next = reopen(kickoff(cm.startNextSeason(end)), rehired);
      assert.equal(next.season, season + 1);
      assert.equal(next.clubName, club);
      assert.equal(cm.careerLeagueOf(next).id, position <= 2 ? 'premier2020' : 'championship2020');
      assert.deepEqual(next.history, [...archive, { ...last, leagueRecord: record }]);
      assert.ok(!next.sacked && !next.startOptions?.noSack && !next.championshipPlayoffs);
      assert.equal(next.calendar.filter(e => e.type === 'league').length, position <= 2 ? 38 : 46);
      const promoted = [...division.slice(0, 2), final.winner];
      checkMembers('premier2020', [...premier.slice(0, 17), ...promoted], next);
      checkMembers('championship2020', [...division.filter(c => !promoted.includes(c)), ...premier.slice(17)], next);
      if (season === 15) {
        checkMembers('ligue12020', [...france.slice(0, 15), ...lower.slice(0, 2), fr.barrage.winner], next);
        checkMembers('ligue22020', [...lower.slice(2, 16).filter(c => c !== fr.barrage.winner), ...france.slice(15), ...third.slice(0, 2)], next);
      } else {
        checkMembers('ligue12020', [...france.slice(0, 16), ...lower.slice(0, 2)], next);
        checkMembers('ligue22020', [...lower.slice(2, 16), ...france.slice(16), ...third.slice(0, 2)], next);
      }
      checkMembers('national2020', [...third.slice(2), ...lower.slice(16)], next);
      checkMembers('bundesliga2020', [...german.top.filter(c => !down.includes(c)), ...up], next);
      checkMembers('zweite2020', [...german.second.filter(c => !up.includes(c)), ...down], next);
      const entry = cm.playNextEntry(next, { skipHalftime: true });
      assert.ok(!entry.blocked && entry.state.week > next.week);
      assert.equal(reopen(entry.state, rehired).clubName, club);
      console.log(club, season, semi ?? row, 'scores checked', audit.retained(), 'season', next.season, 'reloads', rehired.reloads);
      return [next, entry];
    };

    const [next16, first16] = championshipYear(start15, first15, {
      club: job15, season: 15, target: 12, signings: 6, position: 17, points: 60,
      record: { w: 17, d: 9, l: 20, gf: 53, ga: 61 },
      cup: ['Liverpool', 'Arsenal', 1, 0, undefined, 'Liverpool'], playoff: ['Reading', 'QPR', 0, 1, 'QPR'],
      barrage: [null, 'Nîmes'], national: 'Dijon', germany: ['Mainz', 'Jahn Regensburg', 'Mainz'],
    });
    const [next17, first17] = championshipYear(next16, first16, {
      club: job15, season: 16, target: 6, signings: 6, position: 3, points: 97,
      record: { w: 30, d: 7, l: 9, gf: 74, ga: 52 },
      cup: ['Chelsea', 'Tottenham', 0, 0, true, 'Chelsea'], playoff: ['Derby County', 'Brentford', 0, 0, 'Derby County'],
      barrage: ['Le Havre', 'Nantes'], national: 'Auxerre', germany: ['Paderborn', 'Stuttgart', 'Paderborn'],
    });
    const [, first18] = championshipYear(next17, first17, {
      club: job15, season: 17, target: 6, signings: 7, position: 1, points: 95,
      record: { w: 29, d: 8, l: 9, gf: 82, ga: 44 },
      cup: ['Everton', 'Tottenham', 3, 0, undefined, 'Everton'], playoff: ['Burnley', 'QPR', 2, 0, 'Burnley'],
      barrage: ['Montpellier', 'Brest'], national: 'Aubagne', germany: ['Köln', 'Heidenheim', 'Heidenheim'],
    });

    const year18 = playAppointment(reopen(first18.state, rehired));
    const lost18 = reopen(year18.state, rehired);
    assert.deepEqual([year18.goal.target, year18.recruits.length, cm.leaguePosition(lost18)], [17, 10, 20]);
    assert.ok(lost18.sacked && !lost18.startOptions?.noSack);
    assert.equal(lost18.boardConfidence, 0);
    const coventry18 = state => state.table.find(row => row.club === job15);
    assert.deepEqual(coventry18(lost18), { club: job15, w: 3, d: 6, l: 21, gf: 20, ga: 70, pts: 15 });
    const snapshot18 = freezeThirteen(lost18);
    Math.random = game.keyedRng('Coventry City|year eighteen|search');
    let hunt18 = reopen(cm.enterWilderness(lost18), rehired);
    for (let step = 0; step < 20 && !hunt18.wilderness.offers.length; step++) hunt18 = cm.wildernessWeek(hunt18);
    hunt18 = reopen(hunt18, rehired);
    const job19 = hunt18.wilderness.offers[0]?.club;
    assert.equal(job19, 'Norwich City');
    const seed18 = 'Coventry City|year eighteen|settlement';
    Math.random = game.keyedRng(seed18);
    const end18 = cm.finishAfterDismissal(hunt18);
    assert.deepEqual(cm.finishAfterDismissal(end18), end18);
    assert.equal(freezeThirteen(hunt18), snapshot18);
    assert.deepEqual(end18.history, lost18.history);
    assert.deepEqual(coventry18(end18), { club: job15, w: 4, d: 7, l: 27, gf: 23, ga: 83, pts: 19 });
    const audit18 = auditStandings(lost18, end18, 'premier2020');
    const [top18, league18, france18, lower18, third18] = seasonTables(audit18);
    assert.equal(top18[18], job15);
    const played18 = lost18.cupBracket.filter(t => t.winner);
    assert.equal(played18.length, 14);
    for (const match of played18) assert.deepEqual(end18.cupBracket.find(t => t.round === match.round && t.slot === match.slot), match);
    const cup18 = end18.cupBracket.at(-1);
    assert.deepEqual([cup18.home, cup18.away, cup18.homeGoals, cup18.awayGoals, cup18.pens, cup18.winner],
      ['Everton', 'Burnley', 0, 0, true, 'Burnley']);
    const playoff18 = end18.championshipPlayoffs;
    assert.deepEqual(playoff18.seeds, league18.slice(2, 8));
    const final18 = playoff18.ties.at(-1);
    assert.deepEqual([final18.home, final18.away, final18.homeGoals, final18.awayGoals, final18.aet, final18.pens, final18.winner],
      ['Derby County', 'Swansea City', 0, 0, true, true, 'Swansea City']);
    const fr18 = end18.frenchPlayoffs;
    assert.deepEqual([fr18.barrage.home, fr18.barrage.away, fr18.barrage.winner], ['Montpellier', france18[15], 'Strasbourg']);
    assert.equal(fr18.barrage.winner, fr18.barrage.away);
    assert.deepEqual([fr18.national.home, fr18.national.away, fr18.national.winner], [third18[2], lower18[15], 'Troyes']);
    assert.equal(fr18.national.winner, fr18.national.home);
    const german18 = cm.historicGermanRace(end18);
    const tie18 = end18.bundesligaPlayoff.tie;
    assert.deepEqual([tie18.home, tie18.away, tie18.winner], ['Bayer Leverkusen', 'Freiburg', 'Bayer Leverkusen']);
    Math.random = game.keyedRng(seed18);
    const next19 = reopen(cm.acceptWildernessJob(hunt18, job19), rehired);
    assert.equal(freezeThirteen(hunt18), snapshot18);
    assert.deepEqual(next19.history, lost18.history);
    assert.equal(next19.season, 19);
    assert.ok(!next19.sacked && !next19.wilderness && !next19.startOptions?.noSack);
    assert.equal(next19.clubName, job19);
    assert.equal(cm.careerLeagueOf(next19).id, 'championship2020');
    assert.equal(next19.calendar.filter(e => e.type === 'league').length, 46);
    const up18 = [...league18.slice(0, 2), final18.winner];
    checkMembers('premier2020', [...top18.slice(0, 17), ...up18], next19);
    checkMembers('championship2020', [...league18.filter(c => !up18.includes(c)), ...top18.slice(17)], next19);
    checkMembers('ligue12020', [...france18.slice(0, 16), ...lower18.slice(0, 2)], next19);
    checkMembers('ligue22020', [...lower18.slice(2, 15), ...france18.slice(16), ...third18.slice(0, 3)], next19);
    checkMembers('national2020', [...third18.slice(3), ...lower18.slice(15)], next19);
    checkMembers('bundesliga2020', [...german18.top.filter(c => !german18.down.includes(c)), ...german18.up], next19);
    checkMembers('zweite2020', [...german18.second.filter(c => !german18.up.includes(c)), ...german18.down], next19);
    const first19 = cm.playNextEntry(next19, { skipHalftime: true });
    assert.ok(!first19.blocked && first19.state.week > next19.week);
    assert.equal(reopen(first19.state, rehired).clubName, job19);
    console.log(job15, 'eighteenth', audit18.retained(), 'scores retained, next job', job19, 'reloads', rehired.reloads);

    const [next20, first20] = championshipYear(next19, first19, {
      club: job19, season: 19, target: 12, signings: 6, position: 4, points: 79,
      record: { w: 23, d: 10, l: 13, gf: 67, ga: 55 },
      cup: ['Manchester United', 'West Ham', 2, 1, undefined, 'Manchester United'], playoff: ['QPR', job19, 3, 0, 'QPR'],
      barrage: ['Nîmes', 'Reims'], national: 'Bourg-en-Bresse', germany: ['Werder Bremen', 'Union Berlin', 'Werder Bremen'],
    });
    championshipYear(next20, first20, {
      club: job19, season: 20, target: 12, signings: 8, position: 4, points: 81,
      record: { w: 23, d: 12, l: 11, gf: 72, ga: 49 },
      cup: ['Leicester City', 'Newcastle', 2, 1, undefined, 'Leicester City'], playoff: ['Preston North End', job19, 1, 1, 'Preston North End'],
      barrage: ['Nîmes', 'Paris FC'], national: 'Toulouse', germany: ['Werder Bremen', 'Hamburg', 'Werder Bremen'],
    });
    return entries;
  } finally {
    Date.now = clock;
    Math.random = random;
  }
}

// Reproduce the 31-point escape without editing an outcome. Rewind just
// the final match to isolate each decision. Keep these variations outside
// the multi-year samples so they cannot change their draws or save state.
export function checkSurvivalDecisions({ game, storage, reopen, hash }) {
  const { cm } = game;
  const clock = Date.now, random = Math.random;
  const log = { reloads: 0, peakChars: 0 };
  try {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('manager-2015|West Brom|2');
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    const setup = { ...rules, historicalEfl: 1, historicalRoster: 20150904, historicalTransferCover: 1, survivalReview: 1 };
    const start = cm.startCareer('West Brom', 'era2015', undefined, undefined, undefined, undefined, setup);
    let s = reopen(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...start, worldRatingSeason: start.season })), log);
    const windows = new Set();
    for (let k = 0; k < 40; k++) {
      s = { ...s, xiIds: cm.autoPickXI(cm.withUpcomingMatchAvailability(s).squad, cm.FORMATIONS[s.formationIndex], true) };
      if (s.transferWindow && !windows.has(s.transferWindow)) {
        windows.add(s.transferWindow);
        s = improveXI(game, s, 'flex', []);
      }
      if (k === 39) break;
      const turn = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!turn.blocked && !turn.state.sacked);
      s = turn.state;
    }
    assert.equal(s.calendar[s.week].type, 'league');
    assert.equal(s.boardObjectives.find(o => o.id === 'league').target, 17);
    assert.equal(Math.round(s.boardConfidence * 10), 19);
    assert.equal(s.survivalReview, 1);
    const before = reopen(s, log);
    assert.equal(cm.loadCareer(JSON.stringify({ ...before, survivalReview: 2 })), null);
    const digest = hash(before);
    const draws = [], seeded = Math.random, time = tick;
    const play = (label, change, kept, credit, split = false) => {
      const input = structuredClone(before);
      change(input);
      let i = 0;
      tick = time;
      Math.random = () => {
        if (i === draws.length) draws.push(seeded());
        return draws[i++];
      };
      let turn = cm.playNextEntry(input, { skipHalftime: !split });
      if (split) {
        assert.equal(turn.kind, 'halftime');
        // Save-fence IDs and loader defaults are not match actions. Replay the
        // same match draws across the pause, independent of storage.
        const matchRandom = Math.random;
        Math.random = game.keyedRng('storage');
        const resumed = reopen(turn.state, log);
        Math.random = matchRandom;
        turn = cm.resumeMatch(cm.coachQuickMatch(resumed));
      }
      assert.equal(turn.kind, 'match', label);
      const { state, report } = turn;
      const result = state.resultLog.at(-1);
      assert.equal(result.score, '0-2', label);
      assert.equal(!state.sacked, kept, label);
      assert.equal(report.events.filter(e => e.includes('You kept the club up.')).length, Number(credit), label);
      assert.equal(report.events.some(e => e.includes('relieved of your duties')), !kept, label);
      assert.equal(hash(before), digest);
      console.log('Board decision', label, cm.leaguePosition(state), result.score, state.boardConfidence, state.sacked ? 'dismissed' : 'kept');
      return turn;
    };
    const pass = () => {};
    const full = play('played straight through', pass, true, true);
    assert.equal(cm.leaguePosition(full.state), 17);
    assert.equal(full.state.table.find(r => r.club === 'West Brom').pts, 31);
    assert.equal(full.report.confidenceDelta, -0.9);
    assert.equal(reopen(full.state, log).boardConfidence, 1);
    const race = game.premierRunIn(before, cm.sortedLeagueTable(before), 'premier2015');
    assert.equal(race.opponent, 'Arsenal');
    assert.deepEqual(race.gap, { club: 'Bournemouth', position: 18, points: 1 });
    assert.deepEqual(race.scenarios.map(s => [s.points, s.verdict]), [[34, 'above'], [32, 'open'], [31, 'open']]);
    const finish = game.premierRunIn(full.state, cm.sortedLeagueTable(full.state), 'premier2015');
    assert.equal(finish.status, 'finishedAbove');
    assert.equal(finish.tiebreak, 'Goal difference put West Brom above Norwich City (-39 to -41).');
    assert.equal(hash(before), digest);
    console.log('West Brom final day', race.opponent, race.status, finish.status, finish.tiebreak);
    const fixture = { key: cm.SAVE_KEY, raw: JSON.stringify(before), draws: [...draws], table: full.state.table };
    const half = play('resumed half', pass, true, true, true);
    assert.deepEqual(half.state.table, full.state.table);
    const legacy = play('legacy', a => { delete a.survivalReview; }, false, false);
    assert.deepEqual(legacy.state.table, full.state.table);
    assert.equal(reopen(legacy.state, log).survivalReview, undefined);
    play('promised a win', a => { a.press.promised = true; }, false, false);
    play('over wages', a => { a.wageCap -= 12; }, false, false);
    play('no sacking', a => { a.startOptions = { ...a.startOptions, noSack: a.season }; }, true, false);
    play('top half expected', a => { a.boardObjectives.find(o => o.id === 'league').target = 10; }, false, false);
    play('in the bottom three', a => { a.table.find(r => r.club === 'West Brom').pts = 0; }, false, false);
    play('still another league game', a => { a.calendar.push(a.calendar[a.week]); }, false, false);
    play('incomplete round', a => { a.table.find(r => r.w > 0).w--; }, false, false);
    play('cup to come', a => { a.calendar.push(a.calendar.find(e => e.type === 'cup')); }, true, true);
    const low = play('under one point', a => { a.boardConfidence = 0.4; }, true, true);
    assert.equal(low.report.confidenceDelta, 0);
    assert.equal(low.state.boardConfidence, 0.4);
    const normal = play('confidence remaining', a => { a.boardConfidence = 20; }, true, false);
    assert.equal(normal.report.confidenceDelta, legacy.report.confidenceDelta);
    checkSurvivalBoundaries(game, rules);
    // A change of club follows the edition of the manager's career.
    // Run the same application under both rules and reopen the new job.
    for (const enabled of [true, false]) {
      tick = Date.UTC(2026, 7, 1);
      Math.random = game.keyedRng('england|11');
      game.saveFence.release(cm.SAVE_KEY);
      storage.clear();
      const appointment = { ...setup };
      if (!enabled) delete appointment.survivalReview;
      const opening = cm.startCareer('Everton', 'era2015', undefined, undefined, undefined, undefined, appointment);
      let current = game.openTrainingYear(cm.beginLeagueCoachSeason({ ...opening, worldRatingSeason: opening.season }));
      for (let week = 0; week < 16; week++) current = cm.playNextEntry(current, { skipHalftime: true }).state;
      assert.ok(!current.sacked);
      const rng = game.keyedRng('testjob Hull City'), rolls = [0.4, 0.001];
      Math.random = () => rolls.shift() ?? rng();
      let offer = cm.applyForJob(current, 'Hull City');
      Math.random = rng;
      for (let i = 0; i < 7 && offer.jobHunt.open.status === 'pending'; i++) {
        offer = cm.playNextEntry(offer, { skipHalftime: true }).state;
      }
      assert.equal(offer.jobHunt.open.status, 'accepted');
      const joined = reopen(game.joinClubNow(reopen(offer, log)), log);
      assert.equal(joined.clubName, 'Hull City');
      assert.equal(joined.survivalReview, enabled ? 1 : undefined);
      console.log('Hull City retained', enabled ? 'new' : 'original', 'board rules');
    }
    const daily = cm.startCareer('Everton', 'now', undefined, undefined, undefined, undefined,
      { ...cm.DAILY_START, survivalReview: 1 });
    assert.equal(daily.survivalReview, undefined);
    console.log('Survival decisions passed', log);
    return fixture;
  } finally {
    Math.random = random;
    Date.now = clock;
  }
}

// Normal board decisions. Leave lower division seasons unchanged so the same
// promoted squads reach the Premier League in all three runs.
export function checkEnglishBalance({ game, storage, reopen, checkTable, hash }, policy = 'none', september = false, active = false, firstYearEdition, useEraBoard = false) {
  const openings = [];
  const { cm } = game;
  const kickoff = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
  const clock = Date.now, random = Math.random;
  const log = { reloads: 0, peakChars: 0 };
  const age = s => Number((s.squad.reduce((a, p) => a + p.age, 0) / s.squad.length).toFixed(2));
  try {
    // Keep the original jobs on their existing rosters. Test the September
    // registrations separately with the board still making the decisions.
    // Retain the original four-year runs. A separate matched opening-season
    // sample compares the same policies before and after the German changes.
    const expanded = firstYearEdition === 20150906;
    if (useEraBoard) assert.ok(expanded && september);
    if (firstYearEdition) assert.ok(september && [20150904, 20150905, 20150906].includes(firstYearEdition));
    const survival = september && (!!firstYearEdition || process.argv.includes('--survival-review'));
    const setup = september ? { ...rules, historicalEfl: 1, historicalRoster: firstYearEdition ?? 20150904, historicalTransferCover: 1,
      ...(survival && { survivalReview: 1 }), ...(useEraBoard && { eraMatchBoard: 1 }) } : rules;
    const begin = club => kickoff(cm.startCareer(club, 'era2015', undefined, undefined, undefined, undefined, setup));
    const clubs = firstYearEdition ? ['Norwich City', 'Aston Villa']
      : september ? ['Arsenal', 'West Brom', 'Norwich City', 'Aston Villa']
      : ['Everton', 'Bournemouth', 'Leicester City', 'Hull City', 'Ipswich Town'];
    for (const club of clubs) {
      for (let seed = 0; seed < (expanded ? 12 : 3); seed++) {
        let tick = Date.UTC(2026, 7, 1);
        Date.now = () => tick++;
        Math.random = game.keyedRng('manager-2015|' + club + '|' + seed);
        game.saveFence.release(cm.SAVE_KEY);
        storage.clear();
        // The second tier is available through job offers. Enter through a real
        // Everton application, fixing only the waiting time and acceptance.
        const lower = club === 'Hull City' || club === 'Ipswich Town';
        let s;
        if (lower) {
          const rng = Math.random;
          Math.random = game.keyedRng('england|11');
          s = begin('Everton');
          for (let week = 0; week < 16; week++) s = cm.playNextEntry(s, { skipHalftime: true }).state;
          assert.ok(!s.sacked);
          const interview = [0.4, 0.001];
          Math.random = () => interview.shift() ?? rng();
          s = cm.applyForJob(s, club);
          Math.random = rng;
          for (let i = 0; i < 7 && s.jobHunt.open.status === 'pending'; i++) {
            s = cm.playNextEntry(s, { skipHalftime: true }).state;
          }
          assert.equal(s.jobHunt.open.status, 'accepted');
          s = game.joinClubNow(s);
        } else s = begin(club);
        s = reopen(s, log);
        assert.equal(cm.careerLeagueOf(s).id, lower ? 'championship2015' : 'premier2015');
        for (let season = 1; season <= (firstYearEdition ? 1 : september ? 4 : 2); season++) {
          if (september) assert.equal(s.historicalRoster, firstYearEdition ?? 20150904);
          assert.equal(s.survivalReview, survival ? 1 : undefined);
          assert.equal(s.eraMatchBoard, useEraBoard ? 1 : undefined);
          const league = cm.careerLeagueOf(s).id;
          const openingAge = age(s);
          const def = cm.eraClubDefFor(club, s.eraId, s);
          const rivals = s.leagueClubs.filter(c => c !== club).map(c => cm.strengthOf(s, c)).sort((a, b) => a - b);
          const stats = { xi: cm.xiAverageRating(s), goal: s.boardObjectives.find(o => o.id === 'league')?.target,
            expectation: cm.seasonExpectation(s, def), level: cm.strengthOf(s, club), medianOpponent: rivals[Math.floor(rivals.length / 2)],
            budget: s.budget, wageRoom: cm.wageCapOf(s) - cm.wageBill(s) };
          if (firstYearEdition) {
            assert.ok(Number.isFinite(stats.goal) && Number.isFinite(stats.wageRoom));
            const ratingRank = 1 + rivals.filter(v => v > stats.level).length;
            console.log('Opening comparison', JSON.stringify({ edition: firstYearEdition, club, seed, policy, active,
              rank: ratingRank, confidence: s.boardConfidence, ...stats }));
          }
          if (season === 1 || lower) {
            const first = [club, seed, league, hash([stats, s.squad, s.table, s.worldSeed])];
            if (september) first.push(hash([s.calendar, s.boardObjectives, s.boardConfidence, s.training]));
            openings.push(first);
          }
          const choices = { answers: 0, promises: 0, changed: 0, light: 0 };
          const windows = new Set(), recruits = [];
          let priorConfidence, stayed;
          const inherited = s.table.find(row => row.club === club);
          const priorGames = inherited.w + inherited.d + inherited.l, priorPoints = inherited.pts;
          assert.equal(s.season, season);
          assert.ok(!s.startOptions?.noSack);
          assert.equal(s.clubName, club);
          for (let k = 0; k < 170 && !s.sacked; k++) {
            // Keep the same fresh XI routine on both sides. Only the active
            // coach adjusts training and answers questions in the press room.
            if (active) s = manage(cm, s, choices);
            else s = { ...s, xiIds: cm.autoPickXI(cm.withUpcomingMatchAvailability(s).squad, cm.FORMATIONS[s.formationIndex], true) };
            if (policy !== 'none' && league === 'premier2015' && s.transferWindow && !windows.has(s.transferWindow)) {
              windows.add(s.transferWindow);
              s = improveXI(game, s, policy, recruits);
            }
            priorConfidence = s.boardConfidence;
            const turn = cm.playNextEntry(s, { skipHalftime: true });
            assert.ok(!turn.blocked, turn.blocked);
            if (turn.report?.events.some(e => e.includes('You kept the club up.'))) {
              assert.ok(survival && !stayed && !turn.state.sacked);
              assert.equal(turn.state.calendar.slice(turn.state.week).some(e => e.type === 'league'), false);
              assert.equal(turn.report.confidence, Math.min(priorConfidence, 1));
              assert.ok(!turn.report.events.some(e => /relieved of your duties|running out of patience/.test(e)));
              stayed = { week: s.week, before: priorConfidence, delta: turn.report.confidenceDelta, after: turn.report.confidence };
              console.log('Survival review', club, seed, season, active, policy, JSON.stringify(stayed));
            }
            s = turn.state;
            if (turn.kind === 'seasonOver') break;
          }
          if (policy === 'spread') assert.equal(new Set(recruits.map(r => r.position)).size, recruits.length);
          const team = s.table.find(row => row.club === club);
          const games = team.w + team.d + team.l;
          assert.ok(games > 0 && games <= (league === 'premier2015' ? 38 : 46));
          assert.equal(team.pts, 3 * team.w + team.d);
          const result = { policy, stats, recruits, club, seed, season, league, openingAge, games: games - priorGames,
            points: team.pts - priorPoints, rank: cm.leaguePosition(s) };
          // League rank alone cannot distinguish a last-match dismissal
          // from a decision at the season review. Keep the evidence for both.
          if (september) {
            if (club === 'West Brom' && seed === 2 && season === 1 && !active && ['flex', 'spread'].includes(policy)) {
              const survived = policy === 'flex';
              assert.deepEqual([games, stats.goal, team.pts, result.rank], [38, 17, survived ? 31 : 28, survived ? 17 : 20]);
              assert.equal(!!s.sacked, survived && !survival);
              assert.equal(!!stayed, survived && survival);
              if (stayed) assert.deepEqual([stayed.delta, stayed.after], [-0.9, 1]);
            }
            if (active) result.choices = choices;
            const last = s.resultLog.at(-1);
            result.board = {
              before: priorConfidence, after: s.boardConfidence, dismissedInPlay: !!s.sacked,
              opponent: last?.opp, score: last?.score, competition: last?.competition,
              form: s.resultLog.slice(-10).map(row => row.res).join(''),
              bill: cm.wageBill(s), cap: cm.wageCapOf(s),
            };
          }
          if (!s.sacked) {
            const review = cm.finishSeason(s);
            checkTable(review);
            s = review.state;
          }
          if (s.sacked) {
            const dismissed = reopen(s, log);
            assert.ok(dismissed.sacked);
            assert.equal(dismissed.eraMatchBoard, useEraBoard ? 1 : undefined);
            console.log('English balance', JSON.stringify({ ...result, sacked: true }));
            break;
          }
          assert.equal(games, league === 'premier2015' ? 38 : 46);
          const change = cm.historicEnglishChange(s);
          const expiring = cm.expiringDeals(s);
          for (const { player } of expiring) s = cm.renewContract(s, player.id) ?? s;
          const next = reopen(kickoff(cm.startNextSeason(s)), log);
          const nextLeague = cm.careerLeagueOf(next).id;
          assert.equal(next.survivalReview, survival ? 1 : undefined);
          assert.equal(next.eraMatchBoard, useEraBoard ? 1 : undefined);
          if (stayed) assert.equal(nextLeague, league);
          assert.equal(nextLeague, change.top.includes(club) ? 'premier2015' : 'championship2015');
          assert.equal(next.season, season + 1);
          assert.ok(Number.isFinite(next.budget) && Number.isFinite(age(next)));
          const lost = expiring.filter(({ player }) => !next.squad.some(p => p.id === player.id)
            && !(next.loanedOut ?? []).some(l => l.player.id === player.id)
            && !(next.retiredLastSummer ?? []).some(p => p.name === player.name));
          console.log('English balance', JSON.stringify({ ...result, nextLeague, budget: next.budget,
            postAge: age(next), expiring: expiring.length, lost: lost.length }));
          if (useEraBoard && nextLeague === 'championship2015' && process.argv.includes('--follow-relegation')) {
            followRelegation({ cm, state: s, result, next, active, reopen, checkTable, log });
          }
          s = next;
        }
      }
    }
    console.log('English balance reloads', policy, log.reloads, log.peakChars);
    if (expanded) assert.equal(openings.length, 24);
    else if (firstYearEdition) assert.equal(openings.length, 6);
    else if (september) assert.equal(openings.length, 12);
    return openings;
  } finally {
    Math.random = random;
    Date.now = clock;
  }
}


// Every retained relegation gets a full Championship attempt. Do not give
// these managers extra funds, a reset squad or protection from the board.
function followRelegation({ cm, state, result, next, active, reopen, checkTable, log }) {
  const summary = state.pendingSummary;
  const goalIndex = state.boardObjectives.findIndex(o => o.id === 'league');
  assert.ok(goalIndex >= 0 && summary.objectives.length === state.boardObjectives.length);
  assert.equal(summary.objectives[goalIndex].hit, false);
  assert.ok(result.rank >= 18 && result.games === 38);
  assert.ok(Number.isFinite(next.boardConfidence));
  assert.equal(next.calendar.filter(e => e.type === 'league').length, 46);
  const target = next.boardObjectives.find(o => o.id === 'league');
  assert.ok(target && target.target >= 1 && target.target <= 24);
  const choices = { answers: 0, promises: 0, changed: 0, light: 0 };
  let s = next;
  for (let k = 0; k < 170 && !s.sacked; k++) {
    if (active) s = manage(cm, s, choices);
    else s = { ...s, xiIds: cm.autoPickXI(cm.withUpcomingMatchAvailability(s).squad, cm.FORMATIONS[s.formationIndex], true) };
    const turn = cm.playNextEntry(s, { skipHalftime: true });
    assert.ok(!turn.blocked, turn.blocked);
    s = turn.state;
    if (turn.kind === 'seasonOver') break;
  }
  const team = s.table.find(r => r.club === result.club);
  const games = team.w + team.d + team.l;
  assert.equal(team.pts, 3 * team.w + team.d);
  assert.ok(games >= 1 && games <= 46);
  const dismissed = !!s.sacked;
  if (!dismissed) {
    assert.equal(games, 46);
    const review = cm.finishSeason(s);
    checkTable(review);
    s = review.state;
  }
  const held = reopen(s, log);
  assert.equal(held.eraMatchBoard, 1);
  assert.equal(!!held.sacked, !!s.sacked);
  assert.equal(held.boardConfidence, s.boardConfidence);
  assert.deepEqual(held.table, s.table);
  console.log('Relegation follow', JSON.stringify({
    club: result.club, seed: result.seed, policy: result.policy, active,
    rank: result.rank, points: result.points, grade: summary.verdictGrade,
    trophies: summary.trophies, oldGoal: summary.objectives[goalIndex],
    opening: next.boardConfidence, goal: target.target, goalLabel: target.label,
    nextRank: cm.leaguePosition(held), nextPoints: team.pts, games, dismissed,
    returned: !s.sacked && cm.historicEnglishChange(s).top.includes(result.club),
  }));
}

export function checkEnglishCareers({ game, storage, reopen, checkTable, hash }, long = false, year = 2015) {
  const { cm } = game;
  const kickoff = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
  const begin = (club, opts = rules) => game.turnOnNoSack(kickoff(
    cm.startCareer(club, 'era' + year, undefined, undefined, undefined, undefined, opts)));
  function report(s, tier, status) {
    const details = game.clubManagerSeasonReport({
      phase: 'hub', career: s, slots: [], saveFailed: false, saveMoved: false,
    });
    assert.doesNotMatch(JSON.stringify(details), /worldSeed|clubName|squad|EFL\)|Everton|Bournemouth|Ipswich|Hull City/);
    assert.equal(details.promotion.tier, tier);
    assert.equal(details.promotion.format, 'championship');
    assert.equal(details.promotion.partnerTable, status);
    if (tier === 1) assert.equal(details.automaticDropBoundary.lastOutsideDropRank, 17);
    return details;
  }
  const top = 'premier' + year, second = 'championship' + year;
  const entrants = s => [...s.leagueOverrides[top], ...s.leagueOverrides[second]].sort();
  const clubNames = rows => rows.map(t => t.club).sort();
  const closing = s => [s.table, s.world, s.history, s.pairResults, s.championshipPlayoffs, s.budget,
    s.squad.map(p => [p.id, p.name, p.rating, p.age, p.contractYears])];
  const clock = Date.now, random = Math.random;
  function setup(key = 'england|11') {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng(key);
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
  }
  function run(club, years, manage) {
    setup();
    const log = { club, manage, reloads: 0, peakChars: 0, renewals: 0,
      down: 0, up: 0, seasons: 0, top: 0, points: 0, promotionGames: 0, fixtures: 0 };
    const reload = state => {
      const opened = reopen(state, log);
      assert.equal(hash(closing(opened)), hash(closing(state)));
      return opened;
    };
    let s = reload(begin(club));
    const opening = hash(closing(s));
    const teams = entrants(s);
    assert.equal(new Set(teams).size, 44);
    assert.equal(s.historicalEnglishPyramid, 1);
    const outcomes = [];
    for (let season = 1; season <= years; season++) {
      const id = cm.careerLeagueOf(s).id;
      const size = id === top ? 20 : 24;
      assert.equal(s.season, season);
      report(s, id === top ? 1 : 2, 'unfinished');
      assert.equal(cm.worldYear(s), year + season - 1);
      assert.equal(s.leagueClubs.length, size);
      if (id === second) assert.doesNotMatch(s.boardObjectives.find(o => o.id === 'league').label, /relegation/i);
      assert.equal(s.calendar.filter(e => e.type === 'league').length, 2 * (size - 1));
      assert.equal(game.entryDatesOf(s).length, s.calendar.length);
      assert.deepEqual(entrants(s), teams);
      const cup = s.cupBracket.flatMap(t => [t.home, t.away]);
      assert.equal(new Set(cup).size, 16);
      assert.ok(cup.every(c => teams.includes(c)));
      assert.ok([top, second].every(k => s.leagueOverrides[k].some(c => cup.includes(c))));
      assert.ok(!s.championshipPlayoffs);
      assert.equal(new Set(s.squad.map(p => p.id)).size, s.squad.length);
      for (let j = 0; j < 170; j++) {
        if (manage) s = { ...s, xiIds: cm.autoPickXI(cm.withUpcomingMatchAvailability(s).squad, cm.FORMATIONS[s.formationIndex], true) };
        const action = s.calendar[s.week];
        const next = cm.playNextEntry(s, { skipHalftime: true });
        assert.ok(!next.blocked && !next.state.sacked, next.blocked);
        s = next.state;
        if (next.kind === 'seasonOver') break;
        if (action?.type === 'promotion' && next.kind === 'match') log.promotionGames++;
        if (j === 14 || s.championshipPlayoffs) s = reload(s);
      }
      const race = cm.historicEnglishRace(s), change = cm.historicEnglishChange(s);
      assert.ok(race && change, club + ' ' + season);
      assert.equal(race.playoff.seeds.length, year + season - 1 < 2026 ? 4 : 6);
      assert.equal(s.championshipPlayoffs.ties.length, year + season - 1 < 2026 ? 3 : 5);
      for (const [division, expected] of [[top, 380], [second, 552]]) {
        assert.equal(Object.keys(s.pairResults[division]).length, expected);
        log.fixtures += expected;
      }
      assert.deepEqual(clubNames(s.table), [...s.leagueOverrides[id]].sort());
      assert.equal(change.up.length, 3);
      assert.equal(change.down.length, 3);
      const review = cm.finishSeason(s);
      checkTable(review);
      s = reload(review.state);
      const pos = review.summary.position;
      assert.equal(report(s, id === top ? 1 : 2, 'complete').rank, pos);
      assert.equal(change.down.includes(club), id === top && pos > 17);
      assert.equal(change.up.includes(club), id === second && (pos <= 2 || s.championshipPlayoffs.ties.at(-1).winner === club));
      if (manage) {
        for (const { player } of cm.expiringDeals(s).sort((a, b) => b.player.rating - a.player.rating)) {
          const renewed = cm.renewContract(s, player.id);
          if (renewed) { s = renewed; log.renewals++; }
        }
      }
      const next = cm.startNextSeason(s);
      assert.equal(next.season, season + 1);
      assert.deepEqual(next.leagueOverrides[top], change.top);
      assert.deepEqual(next.leagueOverrides[second], change.second);
      assert.equal(cm.careerLeagueOf(next).id, change.top.includes(club) ? top : second);
      assert.ok(Number.isFinite(next.budget));
      log.seasons++;
      log.top += Number(id === top);
      log.down += Number(change.down.includes(club));
      log.up += Number(change.up.includes(club));
      log.points += review.summary.points;
      outcomes.push(hash([closing(s), closing(next), next.calendar]));
      console.log('English summer', club, manage, year + season - 1, id, pos, review.summary.points, cm.careerLeagueOf(next).id);
      s = reload(kickoff(next));
    }
    console.log('English campaign', JSON.stringify(log));
    return { opening, outcomes, log };
  }
  function transfer() {
    setup();
    const s = begin('Everton');
    const clubs = s.leagueOverrides[second];
    const players = clubs.flatMap(club => {
      const squad = cm.worldRosterFor(s, club);
      assert.equal(squad.length, 24);
      assert.ok(squad.every(p => p.g && p.n.endsWith(' (EFL)') && p.worldRosterKey));
      assert.equal(squad.filter(p => p.p === 'GK').length, 3);
      return squad;
    });
    const keys = new Set(players.map(p => p.worldRosterKey));
    assert.equal(keys.size, 576);
    const offers = cm.marketForScreen(s).filter(p => clubs.includes(p.club)).sort((a, b) => a.price - b.price);
    assert.deepEqual(new Set(offers.map(p => p.worldRosterKey)), keys);
    assert.ok(offers.every(p => p.nation), 'Missing country on the historical market');
    const nations = new Set(offers.map(p => p.nation));
    assert.ok(nations.has('England') && nations.size > 2);
    const market = offers.map(p => [p.worldRosterKey, p.nation]).sort();
    const resumed = cm.loadCareer(JSON.stringify(s));
    const reloaded = cm.marketForScreen(resumed).filter(p => clubs.includes(p.club));
    assert.deepEqual(reloaded.map(p => [p.worldRosterKey, p.nation]).sort(), market);
    console.log('English market', year, offers.length, nations.size);
    for (const clubName of clubs) {
      const home = ['Cardiff City', 'Swansea City'].includes(clubName) ? 'Wales' : 'England';
      const field = structuredClone(s.leagueOverrides);
      const side = { ...s, clubName, leagueOverrides: field };
      assert.equal(cm.careerPlace(side).home, home);
      const index = field[second].indexOf(clubName);
      [field[top][0], field[second][index]] = [clubName, field[top][0]];
      assert.equal(cm.careerLeagueOf(side).id, top);
      assert.equal(cm.careerPlace(side).home, home);
      assert.equal(cm.madeUpNationAt('Local intake', cm.careerPlace(side), s.eraId, true), home);
    }
    const card = offers[0];
    assert.equal(cm.buyPlayer(s, { ...card, price: card.price + 1 }), null);
    assert.equal(cm.buyPlayer(s, { ...card, club: 'Arsenal' }), null);
    const hasKey = p => p.worldRosterKey === card.worldRosterKey;
    const next = reopen(cm.buyPlayer(s, card), { reloads: 0, peakChars: 0 });
    assert.equal(next.budget, s.budget - card.price);
    assert.equal(next.squad.filter(hasKey).length, 1);
    assert.equal(next.squad.find(hasKey).nation, card.nation);
    assert.ok(!cm.worldRosterFor(next, card.club).some(hasKey));
    assert.ok(!cm.marketForScreen(next).some(hasKey));
    assert.equal(cm.buyPlayer(next, card), null);
    console.log(year + ' signing', card.name, card.club, card.price, next.budget);
  }
  function dismissal() {
    setup('manager-2015|Bournemouth|0');
    const club = 'Bournemouth';
    let s = kickoff(cm.startCareer(club, 'era2015', undefined, undefined, undefined, undefined, rules));
    for (let i = 0; i < 48 && !s.sacked; i++) {
      const step = cm.playNextEntry(s, { skipHalftime: true });
      assert.notEqual(step.kind, 'seasonOver');
      s = step.state;
    }
    assert.equal(s.sacked, true);
    assert.equal(cm.leaguePosition(s), 20);
    assert.ok(s.calendar.slice(s.week).some(e => e.type === 'league'));
    const log = { reloads: 0, peakChars: 0 };
    let out = reopen(cm.enterWilderness(s), log);
    const frozen = hash(closing(out));
    const cup = hash(out.cupBracket);
    for (let week = 0; week < 12 && !out.wilderness.offers.length; week++) {
      out = reopen(cm.wildernessWeek(out), log);
      assert.equal(hash(closing(out)), frozen);
      assert.equal(hash(out.cupBracket), cup);
    }
    const job = out.wilderness.offers[0].club;
    assert.equal(job, 'Derby County');
    assert.equal(cm.acceptWildernessJob(out, club), null);
    const damaged = structuredClone(out);
    delete damaged.pairResults[second][Object.keys(damaged.pairResults[second])[0]];
    assert.equal(cm.acceptWildernessJob(damaged, job), null);
    const hired = reopen(cm.acceptWildernessJob(out, job), log);
    assert.equal(hash(closing(out)), frozen);
    assert.equal(hash(out.cupBracket), cup);
    assert.equal(hired.clubName, job);
    assert.equal(hired.season, 2);
    assert.equal(hired.sacked, false);
    assert.equal(hired.wilderness, null);
    assert.equal(cm.acceptWildernessJob(hired, job), null);
    assert.equal(cm.careerLeagueOf(hired).id, second);
    assert.deepEqual(entrants(hired), entrants(s));
    assert.equal(hired.calendar.filter(e => e.type === 'league').length, 46);
    assert.equal(hired.cupBracket.length, 8);
    assert.ok(hired.cupBracket.every(t => !t.winner));
    assert.ok(hired.table.every(row => !(row.w + row.d + row.l)));
    console.log('2015 dismissal', club, s.week, job, log.reloads);
  }
  function overseas() {
    const table = (s, id) => cm.careerLeagueOf(s).id === id ? s.table : s.world[id].table;
    const draw = s => (s.englishAwayCup?.bracket ?? s.cupBracket).map(({ mine, ...tie }) => tie);
    const credits = s => s.englishAwayCup?.scorers ?? s.domesticCupScorers;
    const log = { reloads: 0, peakChars: 0 };
    const read = s => {
      const loaded = cm.loadCareer(JSON.stringify(s));
      assert.ok(loaded);
      return loaded;
    };
    function take(source, club) {
      const rng = game.keyedRng('testjob ' + club), rolls = [0.4, 0.001];
      Math.random = () => rolls.shift() ?? rng();
      let t = cm.applyForJob(read(source), club);
      Math.random = rng;
      for (let step = 0; step < 7 && t.jobHunt.open.status === 'pending'; step++) {
        t = cm.playNextEntry(t, { skipHalftime: true }).state;
      }
      assert.equal(t.jobHunt.open.status, 'accepted');
      const accepted = read(t);
      const moved = game.joinClubNow(accepted);
      assert.ok(moved);
      const next = reopen(moved, log);
      assert.equal(next.clubName, club);
      for (const id of [top, second]) {
        assert.deepEqual(next.pairResults[id], accepted.pairResults[id]);
        assert.deepEqual(table(next, id), table(accepted, id));
      }
      assert.deepEqual(draw(next), draw(accepted));
      assert.deepEqual(credits(next), credits(accepted));
      return next;
    }
    setup();
    let origin = begin('Everton');
    for (let i = 0; i < 16; i++) origin = cm.playNextEntry(origin, { skipHalftime: true }).state;
    for (const club of ['Bologna', 'Empoli', 'Mainz', 'Getafe', 'Lorient']) {
      setup();
      let s = take(origin, club);
      assert.equal(Object.keys(s.pairResults[top]).length, 180);
      assert.equal(Object.keys(s.pairResults[second]).length, 264);
      const corrupt = structuredClone(s);
      corrupt.englishAwayCup.bracket[0].winner = 'Bologna';
      assert.equal(cm.loadCareer(JSON.stringify(corrupt)), null);
      if (club !== 'Bologna') continue;
      const copy = take(s, 'Ipswich Town');
      assert.equal(copy.cupRound, 'out');
      assert.ok(!copy.englishAwayCup);
      for (let i = 0; i < 110; i++) {
        const step = cm.playNextEntry(s, { skipHalftime: true });
        s = step.state;
        if (step.kind === 'seasonOver') break;
      }
      assert.ok(cm.historicEnglishChange(s));
      assert.equal(s.englishAwayCup.bracket.length, 15);
      assert.ok(s.englishAwayCup.bracket.every(t => t.winner));
      assert.equal(credits(s).nights, 4);
      s = reopen(kickoff(cm.startNextSeason(cm.finishSeason(read(s)).state)), log);
      assert.equal(s.season, 2);
      assert.equal(s.englishAwayCup.bracket.length, 8);
      assert.equal(credits(s).nights, 0);
      for (let j = 0; j < 13; j++) s = cm.playNextEntry(s, { skipHalftime: true }).state;
      const back = take(s, 'Ipswich Town');
      assert.equal(back.season, 2);
      assert.ok(!back.englishAwayCup);
      assert.equal(credits(back).nights, 1);
    }
    console.log('2015 overseas appointments, five departures and two returns', log.reloads);
  }
  function appointments() {
    setup();
    const old = cm.loadCareer(JSON.stringify(begin('Everton', historicalRules)));
    assert.ok(old && !old.historicalEnglishPyramid && !old.world[second]);
    setup();
    let origin = begin('Everton');
    for (let week = 0; week < 16; week++) origin = cm.playNextEntry(origin, { skipHalftime: true }).state;
    const frozen = hash(origin);
    const cup = s => s.cupBracket.map(({ home, away, winner, homeGoals, awayGoals }) => [home, away, winner, homeGoals, awayGoals]);
    // Fix only the interview wait and acceptance rolls. Advance real fixtures
    // while the new club considers the application. Do not edit the standings.
    const cases = year === 2005 ? [[4, 'Sheffield Wednesday', 9, 0, false]]
      : year === 2010 ? [[4, 'Coventry City', 12, 0, false]]
      : year === 2020 ? [[4, 'Sheffield Wednesday', 23, 0, false]] : [
      [4, 'Ipswich Town', 3, 2, false], [1, 'Hull City', 2, 0, true],
      [5, 'Hull City', 6, 3, true], [17, 'Hull City', 3, 3, false],
    ];
    for (const [seed, club, place, games, promoted] of cases) {
      setup('offer ' + seed);
      const log = { reloads: 0, peakChars: 0 };
      const rng = Math.random, rolls = [0.4, 0.001];
      Math.random = () => rolls.shift() ?? rng();
      let application = cm.applyForJob(cm.loadCareer(JSON.stringify(origin)), club);
      Math.random = rng;
      assert.equal(application.jobHunt.open.status, 'pending');
      for (let i = 0; i < 7 && application.jobHunt.open.status === 'pending'; i++) {
        application = cm.playNextEntry(application, { skipHalftime: true }).state;
      }
      assert.equal(application.jobHunt.open.status, 'accepted');
      const accepted = cm.loadCareer(JSON.stringify(application));
      const corrupt = structuredClone(accepted);
      delete corrupt.pairResults[second][Object.keys(corrupt.pairResults[second])[0]];
      assert.equal(game.joinClubNow(corrupt), null);
      assert.equal(cm.loadCareer(JSON.stringify(corrupt)), null);
      const edited = structuredClone(accepted);
      edited.table[0].pts++;
      assert.equal(cm.loadCareer(JSON.stringify(edited)), null);
      const offer = game.germanOfferRecord(accepted, club);
      const deduction = year === 2020 && club === 'Sheffield Wednesday' ? 6 : 0;
      assert.equal(offer.league, 'Championship');
      assert.equal(offer.cupName, 'FA Cup');
      assert.equal(offer.points, accepted.world[second].table.find(t => t.club === club).pts - deduction);
      let s = game.joinClubNow(accepted);
      assert.equal(offer.place, cm.leaguePosition(s));
      assert.equal(offer.points, report(s, 2, 'unfinished').points);
      assert.equal(s.clubName, club);
      assert.equal(s.handover.played, accepted.world[second].round);
      assert.equal(s.handover.played, year === 2015 ? 22 : 21);
      assert.deepEqual(s.table, accepted.world[second].table);
      assert.deepEqual(s.world[top].table, accepted.table);
      assert.deepEqual(s.pairResults, accepted.pairResults);
      assert.deepEqual(cup(s), cup(accepted));
      assert.equal(cm.careerLeagueOf(s).id, second);
      assert.ok(s.squad.some(p => p.name.endsWith(' (EFL)')));
      s = reopen(s, log);
      Math.random = game.keyedRng('run in ' + seed);
      for (let step = 0; step < 120; step++) {
        const n = cm.playNextEntry(s, { skipHalftime: true });
        assert.ok(!n.blocked && !n.state.sacked);
        s = n.state;
        if (n.kind === 'seasonOver') break;
        if (s.championshipPlayoffs) {
          const expected = hash(closing(s));
          s = reopen(s, log);
          assert.equal(hash(closing(s)), expected);
        }
      }
      assert.equal(s.resultLog.filter(row => row.competition === 'promotion').length, games);
      assert.equal(cm.leaguePosition(s), place);
      assert.equal(cm.historicEnglishChange(s).up.includes(club), promoted);
      assert.equal(s.championshipPlayoffs.ties.at(-1).winner === club, games === 3 && promoted);
      assert.equal(report(s, 2, 'complete').promotion.outcome, games === 3 ? promoted ? 'won' : 'lost' : 'other');
      for (const damage of ['seed', 'winner', 'fixture', ...(games ? ['log'] : [])]) {
        const copy = structuredClone(s);
        if (damage === 'seed') copy.championshipPlayoffs.seeds.reverse();
        if (damage === 'winner') copy.championshipPlayoffs.ties.at(-1).winner = 'Everton';
        if (damage === 'fixture') delete copy.pairResults[top][Object.keys(copy.pairResults[top])[0]];
        if (damage === 'log') copy.resultLog.find(row => row.competition === 'promotion').score = '99-99';
        assert.equal(cm.loadCareer(JSON.stringify(copy)), null, damage);
      }
      const review = cm.finishSeason(s);
      if (deduction) {
        const raw = s.table.find(t => t.club === club);
        assert.equal(raw.pts, raw.w * 3 + raw.d);
        assert.equal(review.summary.points, raw.pts - deduction);
        assert.equal(report(s, 2, 'complete').points, review.summary.points);
        assert.deepEqual([review.summary.wins, review.summary.draws, review.summary.losses, review.summary.gf, review.summary.ga],
          [raw.w, raw.d, raw.l, raw.gf, raw.ga]);
        assert.equal(raw.w + raw.d + raw.l, 46);
        assert.equal(review.summary.position, place);
        assert.equal(review.summary.club, club);
        assert.equal(review.summary.season, 1);
      } else checkTable(review);
      const next = reopen(kickoff(cm.startNextSeason(review.state)), log);
      if (deduction) assert.equal(report(next, 2, 'unfinished').points, 0);
      assert.equal(next.season, 2);
      assert.equal(cm.careerLeagueOf(next).id, promoted ? top : second);
      assert.equal(next.calendar.filter(e => e.type === 'league').length, promoted ? 38 : 46);
      assert.equal(hash(origin), frozen);
      console.log(year + ' takeover', club, place, games, promoted, log.reloads);
    }
  }
  try {
    transfer();
    if (year !== 2015) {
      appointments();
      // Eight summers take the 2020 save through the playoff expansion.
      run('Everton', 8, true);
      return;
    }
    dismissal();
    appointments();
    overseas();
    const years = long ? 16 : 2;
    const club = long ? 'Everton' : 'Bournemouth';
    const passive = run(club, years, false);
    assert.ok(passive.log.down > 0);
    if (long) {
      assert.deepEqual(run(club, years, false), passive);
      const active = run(club, years, true);
      assert.equal(passive.opening, active.opening);
      assert.ok(active.log.renewals > 0);
      assert.deepEqual(run(club, years, true), active);
    }
  } finally {
    Date.now = clock;
    Math.random = random;
  }
}
