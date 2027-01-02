// From an academy signing through the match calendar, saved season and cup replay.
import assert from 'node:assert/strict';
import { checkCoach } from './soccerCareerCupCoach.mjs';
import { checkLegReplay } from './soccerCareerCupAttempts.mjs';
import { game, signed, clubs, seed } from './soccerCareerSerieA.mjs';

export function liveSeason(year, club = 'Inter Milan', play = 'fast', n = 1388345438, through = year > 2018 ? 2025 : year > 2008 ? 2018 : 2008, frenchStart) {
  const start = frenchStart ?? { ...signed(year, club), ...(through && { historicalCoppaThrough: through }),
    ...(year <= 2007 && { historicalCoppa: 1, historicalCoppaPlay: 1 }) };
  seed(n);
  let reads = 0;
  function reload(c) {
    reads++;
    const save = game.parseSoccerCareerSave(game.serializeSoccerCareerSave(c, 1));
    assert.ok(game.isSoccerCareerSave(save));
    return save;
  }
  let state = reload(game.advanceProSeason(start, clubs, true, false, false, true));
  const initial = state.pendingPlayedLeague;
  const { baseline: base } = initial;
  const original = frenchStart ? { field: game.datedCupField(initial.ledger) } : game.drawCoppa(initial.ledger, start.historicalCoppaThrough).coppa;
  let beforePlayoff;
  const rounds = [], sheets = [], waiting = [];
  const advance = (c, a) => game.advanceCareerPlayedLeague(c, clubs, a);
  for (let turn = 0; turn < 140; turn++) {
    const view = game.readPendingPlayedLeague(state);
    assert.ok(view, [year, club, turn, state.phase].join(' '));
    const match = view.coppaMatch;
    if (view.coppaWaiting) {
      assert.equal(match, undefined);
      assert.ok(!view.coppa.flat().some(t => t.teams.includes(club) && t.games.some(g => !g.score)));
      waiting.push(state);
    }
    let action;
    if (view.survivalOffer?.cupDate) {
      assert.equal(view.ownPlace, year === 2016 ? 18 : 16);
      assert.equal(match.due, false);
      assert.equal(advance(state, { kind: 'finish' }), state);
      assert.equal(advance(state, { kind: 'coppa', action: { kind: 'sim', fixture: match.day.fixture } }), state);
      beforePlayoff = state;
      action = { kind: 'sim-barrage', fixture: view.survivalOffer.fixture };
    } else if (match?.due) {
      const { day, review, live } = match;
      const { fixture, role } = day;
      assert.equal(day.afterLeague, view.roundsPlayed);
      assert.equal(advance(state, { kind: 'finish' }), state);
      assert.equal(advance(state, { kind: 'next-decision' }), state);
      const ownGames = view.coppa.flat().filter(t => t.teams.includes(club)).flatMap(t => t.games);
      assert.equal(ownGames.filter(g => g.score).length, sheets.length + Number(!!review));
      const canPlay = role === 'Starter' || role === 'Substitute';
      if (!live && !review) {
        rounds.push({ state, day });
        if (!canPlay) assert.equal(advance(state, { kind: 'coppa', action: { kind: 'cup-start', fixture } }), state);
      }
      if (review) {
        sheets.push(review.sheet);
        assert.deepEqual(review.score, [0, 1].map(i => review.sheet.shots.filter(s => i === s[1] && s[2] === 'goal').length));
        const a = review.sheet.appearance;
        const mark = game.coppaMark(review.sheet);
        assert.equal(!!mark, canPlay);
        assert.equal(!!a, canPlay);
        assert.equal(review.sheet.role, role);
        if (a) {
          assert.equal(mark.minutes, a.offAt - a.onAt);
          assert.ok(a.offAt <= (review.extra ? 121 : 91));
        }
        for (const e of [...review.sheet.plays, ...review.sheet.goals.filter(g => g.credit)]) {
          assert.ok(a && a.onAt <= e.minute && a.offAt > e.minute);
        }
        assert.equal(new Set(review.sheet.shots.map(s => s[0])).size, review.sheet.shots.length);
      }
      const kind = review ? 'continue' : live ? live.extraNeeded ? 'cup-extra' : live.duel && !live.duel.result
        ? 'cup-kick' : 'cup-confirm' : canPlay && play !== 'sim' ? 'cup-start' : 'sim';
      action = { kind: 'coppa', action: live?.match.stop
        ? { kind: 'cup-call', id: live.match.stop.id, choice: play }
        : { kind, fixture, ...(kind === 'cup-kick' && { aim: 'left' }) } };
    } else {
      action = view.pending ? { kind: 'goal', id: view.pending.id, choice: 'fast' }
        : view.defensePending ? { kind: 'defense', id: view.defensePending.id, choice: 'fast' }
          : view.tiebreak ? { kind: 'tiebreak', id: view.tiebreak.id }
            : view.state === 'finished' ? { kind: 'finish' } : { kind: 'next-decision' };
    }
    if (action.kind === 'finish') seed(44);
    const next = advance(state, action);
    assert.notEqual(next, state, JSON.stringify([year, club, action]));
    if (action.kind === 'coppa') {
      assert.equal(advance(next, action), next, 'stale ' + action.action.kind);
      assert.deepEqual(next.pendingPlayedLeague.ledger, state.pendingPlayedLeague.ledger);
    }
    const before = state;
    state = reload(next);
    if (action.kind !== 'finish') continue;
    const row = state.seasons.at(-1);
    const run = game.readCupRun(row);
    assert.equal(run?.coppa?.v, 2, JSON.stringify([year, club, row.apps, row.leagueApps, initial.coppa.plan]));
    const cup = run.coppa;
    assert.deepEqual(game.coppaSheets(cup), sheets);
    assert.equal(cup.champion, state.phone.world.cups[frenchStart ? 'Ligue 1' : 'Serie A']);
    assert.equal(cup.champion === club, row.domesticCup);
    assert.equal(row.leagueFinish, view.ownPlace);
    if (play === 'sim') {
      const field = structuredClone(cup.field);
      for (const tie of field.flat()) for (const leg of tie.legs) delete leg.sheet;
      assert.deepEqual(field, original.field);
    }
    const marks = sheets.map(game.coppaMark).filter(Boolean);
    const left = value => base.otherApps ? Math.round(value * Math.max(0, base.otherApps - marks.length) / base.otherApps) : 0;
    const total = key => marks.reduce((sum, m) => sum + Number(m[key]), 0);
    // The summer 2025 World Cup sits outside the annual estimate. Its own
    // validated match log must account for every extra appearance and credit.
    const world = game.readClubWorldCup(row);
    if (frenchStart) assert.equal(!!world, year === 2024 && club === 'PSG');
    else assert.equal(!!world, year === 2024 && ['Inter Milan', 'Juventus'].includes(club));
    const annual = game.clubWorldCupAnnualStats(row);
    assert.ok(annual);
    for (const key of ['apps', 'goals', 'assists', 'cleanSheets']) {
      assert.equal(row[key], annual[key] + (world?.[key] ?? 0));
    }
    assert.equal(annual.apps, Math.max(marks.length, base.otherApps) + view.stats.apps);
    assert.equal(annual.goals, left(base.otherGoals) + view.stats.goals + total('scored'));
    assert.equal(annual.assists, left(base.otherAssists) + view.stats.assists + total('assists'));
    assert.equal(annual.cleanSheets, left(base.otherSheets) + view.stats.cleanSheets + total('clean'));
    const totals = game.recordedCupTotals(row);
    assert.equal(totals?.games ?? 0, sheets.length);
    assert.equal(totals?.shots ?? 0, sheets.flatMap(s => s.shots).filter(s => s[1] === 0).length);
    const ties = game.coppaTies(cup);
    const competition = game.savedSeasonCompetitions(state, row).find(c => c.id === 'domestic');
    assert.equal(competition.matches.length, ties.length);
    const steps = competition.matches.map((m, i) => {
      const replay = game.savedCupSteps(state, row, competition, i);
      const last = replay.filter(step => !step.shootout).at(-1);
      assert.deepEqual(last.score, [m.goalsFor, m.goalsAgainst]);
      const penalties = replay.filter(step => step.shootout);
      const tie = ties[i];
      const review = game.savedCupReplay(state, row, competition, i);
      assert.deepEqual(review.steps, replay);
      assert.equal(review.notes.length, tie.legs.length);
      let noteIndex = 0;
      assert.equal(penalties.length, tie.pens ? tie.pens.kicks.length + 1 : 0);
      if (tie.pens) assert.deepEqual(penalties.at(-1).score, [run.stages[i].pensFor, run.stages[i].pensAgainst]);
      assert.equal(replay.filter(s => s.label === 'Kickoff').length, tie.legs.length);
      assert.equal(replay.filter(s => s.label.endsWith(' · Goal')).length, m.goalsFor + m.goalsAgainst);
      assert.equal(replay.filter(s => s.detail?.includes('You scored')).length, m.playerGoals ?? 0);
      let from = 0;
      for (const { sheet, extra } of tie.legs) {
        const start = replay.findIndex((s, at) => at >= from && s.label === 'Kickoff');
        const end = replay.findIndex((s, at) => at >= start && (s.label === 'Full-time' || s.label === 'After extra time'));
        assert.ok(start >= from && end > start);
        assert.ok(replay.slice(from, start).every(step => !step.attempts));
        checkLegReplay(replay.slice(start, end + 1), { shots: sheet.shots, extra });
        checkCoach(review, review.notes[noteIndex], { ...sheet, extra }, game.coppaMark(sheet),
          review.steps.slice(start, end + 1), tie.legs.length === 1 ? undefined : noteIndex + 1);
        noteIndex++;
        from = end + 1;
        assert.ok(m.note.includes(sheet.role));
        if (sheet.appearance) assert.ok(m.note.includes(game.coppaMark(sheet).minutes + ' min'));
        if (sheet.aim) assert.ok(penalties.some(s => s.detail?.includes('You aimed ' + sheet.aim)));
      }
      assert.ok(replay.slice(from).every(step => !step.attempts));
      // Build the running score from recorded shots, not the replay's own
      // scoreboard. The shots in a sheet are always in the player's order.
      const goals = [0, 0];
      const second = replay.findIndex(s => s.label === 'Second leg');
      if (tie.legs.length === 2) {
        assert.ok(second > 0);
        assert.deepEqual(review.returnLeg, { kickoff: second, verdict: from });
      } else assert.equal(review.returnLeg, undefined);
      const scorers = tie.legs.flatMap(l => l.sheet.shots.filter(s => s[2] === 'goal').map(s => s[1]));
      for (const [at, frame] of replay.entries()) {
        if (frame.label.endsWith(' · Goal')) goals[scorers.shift()]++;
        const expected = second >= 0 && at >= second && at !== from ? goals : null;
        assert.deepEqual(game.runningAggregate(replay, review.returnLeg, at), expected, frame.label);
      }
      assert.equal(scorers.length, 0);
      assert.deepEqual(goals, [m.goalsFor, m.goalsAgainst]);
      return replay;
    });
    return { rounds, waiting, beforePlayoff, before, state, row, cup, sheets, steps, ties, reads, original };
  }
  throw Error('Unfinished ' + year + ' ' + club);
}

if (process.argv.includes('--matrix')) {
  const counts = { careers: 0, reloads: 0, legs: 0, subs: 0, withdrawn: 0, rested: 0, injured: 0, shootouts: 0,
    extra: 0, awayGoals: 0, exits: 0, wins: 0, changedWinners: 0, replayFrames: 0, beyondEstimate: 0 };
  for (const year of [2005, 2006, 2007]) {
    for (const club of game.historicalSerieAMembers(year, 'Inter Milan')) {
      for (const play of ['sim', 'fast', 'commit', 'support']) {
        const { cup, sheets, reads, ties, row, steps, original, before } = liveSeason(year, club, play);
        counts.careers++;
        counts.beyondEstimate += Number(row.apps > row.leagueApps + before.pendingPlayedLeague.baseline.otherApps);
        counts.reloads += reads;
        counts.legs += sheets.length;
        counts.subs += sheets.filter(s => s.role === 'Substitute').length;
        counts.withdrawn += sheets.filter(s => s.appearance?.offAt <= 90).length;
        counts.rested += sheets.filter(s => s.role === 'Rested').length;
        counts.injured += sheets.filter(s => s.role === 'Injured').length;
        counts.shootouts += ties.filter(t => t.pens).length;
        counts.extra += ties.flatMap(t => t.legs).filter(l => l.extra).length;
        counts.awayGoals += ties.filter(t => t.awayGoals).length;
        counts.exits += Number(!row.domesticCup);
        counts.wins += Number(row.domesticCup);
        counts.changedWinners += Number(cup.champion !== original.champion);
        counts.replayFrames += steps.flat().length;
      }
      console.log(year, club, counts.careers);
    }
  }
  console.log(counts);
  for (const key of ['subs', 'withdrawn', 'shootouts', 'extra', 'awayGoals', 'exits', 'wins', 'changedWinners', 'beyondEstimate']) assert.ok(counts[key], key);
}

// Replay validation must isolate a damaged cup and preserve the league record.
if (process.argv.includes('--integrity')) {
  let checks = 0;
  for (const [year, pick, n] of [[2005, 'commit'], [2005, 'fast', 95], [2007, 'fast']]) {
    const { row, state, rounds, before } = liveSeason(year, 'Inter Milan', pick, n);
    const { ledger } = before.pendingPlayedLeague;
    const changed = structuredClone(rounds[0].state);
    changed.pendingPlayedLeague.coppa.plan.injuryStart++;
    assert.equal(game.readPendingPlayedLeague(changed), null);
    const legacy = structuredClone(before);
    delete legacy.historicalCoppaPlay;
    assert.equal(game.readPendingPlayedLeague(legacy), null);
    assert.ok(game.readPendingPlayedLeague(before));
    const corrupt = change => {
      const copy = structuredClone(row);
      const cup = copy.cupRun.coppa;
      const leg = game.coppaTies(cup)[0].legs[0];
      change(copy, cup, leg);
      assert.equal(game.readCupRun(copy), null);
      assert.equal(game.recordedCupTotals(copy), null);
      assert.deepEqual(game.readPlayedLeague(copy.playedLeague), ledger);
      const records = game.savedSeasonCompetitions(state, copy);
      assert.ok(!records.some(record => record.id === 'domestic' && record.matches.length));
      checks++;
    };
    corrupt((r, c) => { c.record.entries.pop(); });
    corrupt((r, c) => { c.record.entries.push(c.record.entries.at(-1)); });
    corrupt((r, c) => { c.record.plan.injuryLength++; });
    corrupt((r, c) => { c.record.entries[0].fixture += '-stale'; });
    corrupt((r, c) => { c.record.entries[0].calls[0] = 'invalid'; });
    corrupt((r, c, l) => { l.sheet.shots.shift(); });
    corrupt((r, c, l) => { l.sheet.appearance.offAt--; });
    corrupt((r, c, l) => { l.sheet.position = 'GK'; });
    corrupt((r, c, l) => { l.score[0]++; });
    corrupt((r, c, l) => { l.sheet.plays[0].points += 100; });
    corrupt((r, c) => { c.record.entries[0].clock = { minute: 12, paused: true }; });
    corrupt(r => { r.apps = r.leagueApps; });
    corrupt(r => { r.goals = -1; });
    corrupt(r => { r.domesticCup = !r.domesticCup; });
    if (n === 95) corrupt((r, c) => { c.record.entries[1].aim = 'right'; });
    assert.deepEqual(game.readCupRun(row), row.cupRun);
    console.log(year, pick, n, 'ledger intact, original cup intact');
  }
  console.log(checks, 'damaged cup records isolated, 6 interrupted saves rejected');
}
