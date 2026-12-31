// TZ=UTC node scripts/qa/clubManagerCareerContinuity.mjs --efl-jobs [--browser] [--webkit]
import assert from 'node:assert/strict';
import { historicalRules } from './clubManagerEraContinuity.mjs';

export function checkEflJobs({ game, storage, reopen, hash }) {
  const { cm } = game;
  const options = { ...historicalRules, historicalEnglishPyramid: 1, historicalEfl: 1, academyNameRules: 1,
    openingEnglishSeed: 143, playerDestinations: 1, deadlineHistory: 1, exactSaleBalance: 1, exactTransferCosts: 1 };
  const begin = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
  const record = { reloads: 0, peakChars: 0, jobs: 0, out: 0, matches: 0, checks: 0 };
  const fired = new Set();
  let browserSave;
  const saved = s => {
    const stamp = v => hash([v.week, v.wilderness, v.sacked, v.leagueOverrides, v.eflSummer, v.pairResults, v.table]);
    const before = stamp(s);
    const after = reopen(s, record);
    assert.equal(stamp(after), before);
    return after;
  };
  function play(s, weak = false) {
    assert.ok(!s.startOptions?.noSack && !s.sacked);
    for (let i = 0; i < 160 && !s.sacked && s.week < s.calendar.length; i++) {
      if (weak) s.xiIds = cm.withUpcomingMatchAvailability(s).squad.filter(p => !p.injuryWeeks && !p.suspendedMatches)
        .sort((a, b) => a.rating - b.rating).slice(0, 11).map(p => p.id);
      const turn = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!turn.blocked, turn.blocked);
      s = turn.state;
    }
    assert.ok(s.sacked || s.week === s.calendar.length);
    return s;
  }
  function checkOpening(next) {
    for (let i = 0; i < 8 && !next.table.some(t => t.w + t.d + t.l); i++) {
      const turn = cm.playNextEntry(next, { skipHalftime: true });
      assert.ok(!turn.blocked);
      next = turn.state;
    }
    assert.ok(saved(next).table.some(t => t.w + t.d + t.l));
    record.matches++;
  }
  function rehire(s, lost = false, survival = false) {
    assert.ok(s.sacked && !s.startOptions?.noSack);
    fired.add(cm.careerLeagueOf(s).id);
    let state = saved(cm.enterWilderness(s));
    const witness = hash(state), random = Math.random;
    Math.random = () => assert.fail('Viewing jobs consumed the next match’s randomness');
    const out = cm.closedNationalJobs(state);
    Math.random = random;
    assert.equal(hash(state), witness);
    assert.equal(out.includes(s.clubName), lost);
    if (s.season >= 2) {
      assert.equal(out.length, s.season === 2 ? 3 : 4);
      assert.ok(out.every(c => s.leagueOverrides.conference2020.includes(c)));
      // Complete a second copy with an independent random stream.
      Math.random = game.keyedRng('after-dismissal|' + s.clubName);
      const closed = cm.finishAfterDismissal(state);
      Math.random = random;
      assert.deepEqual(cm.closedNationalJobs(closed), out);
      assert.equal(cm.needsEnglishJob(closed), lost);
      if (survival) {
        assert.equal(s.clubName, 'Weymouth');
        assert.equal(cm.leaguePosition(s), 24);
        assert.equal(cm.leaguePosition(closed), 20);
      }
      record.checks++;
    }
    if (s.clubName === 'Grimsby Town') {
      assert.deepEqual(out, ['Wrexham', 'Dover Athletic', 'Notts County']);
      const rng = game.keyedRng('out145|105');
      let waiting = state;
      for (let week = 1; week <= 8; week++) {
        waiting = cm.wildernessWeek(waiting, rng);
        assert.ok(!waiting.wilderness.offers.some(o => out.includes(o.club)));
        assert.equal(cm.acceptWildernessJob(waiting, 'Wrexham'), null);
      }
      assert.ok(waiting.wilderness.offers.length);
    }
    for (let i = 0; i < 8 && !state.wilderness.offers.length; i++) {
      state = saved(cm.wildernessWeek(state));
      assert.equal(state.wilderness.weeksOut, i + 1);
      assert.deepEqual(state.history, s.history);
      assert.ok(!state.wilderness.offers.some(o => out.includes(o.club)));
    }
    const target = state.wilderness.offers[0]?.club;
    assert.ok(target && target !== s.clubName);
    assert.equal(cm.acceptWildernessJob(state, s.clubName), null);
    if (lost && !browserSave) browserSave = storage.get(cm.SAVE_KEY);
    const before = hash(state);
    const hired = cm.acceptWildernessJob(state, target);
    assert.equal(hash(state), before);
    assert.equal(hired?.clubName, target, s.clubName + ' to ' + target);
    assert.equal(hired.season, s.season + 1);
    assert.equal(hired.worldSeed, s.worldSeed);
    assert.deepEqual(hired.history, s.history);
    assert.ok(!hired.sacked && !hired.wilderness && !hired.startOptions?.noSack);
    assert.equal(cm.acceptWildernessJob(hired, target), null);
    const next = saved(begin(hired));
    const fields = ['premier2020', 'championship2020', 'leagueOne2020', 'leagueTwo2020', 'conference2020'];
    const clubs = fields.flatMap(id => next.leagueOverrides[id]);
    assert.equal(new Set(clubs).size, s.season === 1 ? 115 : 116);
    assert.deepEqual(s.leagueOverrides.conference2020?.filter(c => !clubs.includes(c)).sort() ?? [], [...out].sort());
    assert.ok(next.table.some(t => t.club === target));
    console.log('Appointment', s.clubName, s.season, s.week, target, next.season, lost);
    record.jobs++;
    if (lost) record.out++;
    return next;
  }
  const random = Math.random, clock = Date.now;
  try {
    for (const club of ['Grimsby Town', 'Everton', 'Sheffield Wednesday', 'AFC Wimbledon', 'Newport County',
      'Reading', 'Ipswich Town', 'Derby County', 'Barnsley', 'Leicester City']) {
      let tick = Date.UTC(2026, 7, 1);
      Date.now = () => tick++;
      Math.random = game.keyedRng('summer|' + club);
      game.saveFence.release(cm.SAVE_KEY);
      storage.clear();
      let s = begin(cm.startCareer(club, 'era2020', undefined, undefined, undefined, undefined, options));
      for (let season = 1; season <= 3; season++) {
        assert.equal(s.season, season);
        s = saved(play(saved(s)));
        if (s.sacked) break;
        const review = saved(cm.finishSeason(s).state);
        s = begin(cm.startNextSeason(review));
      }
      const next = rehire(s);
      if (club === 'Barnsley' || club === 'Ipswich Town') {
        assert.equal(next.clubName, club === 'Barnsley' ? 'Weymouth' : 'Torquay United');
        // Keep four actual drops per club and the Weymouth comeback.
        const runs = next.clubName === 'Weymouth' ? 5 : 4;
        for (let seed = 1; seed <= runs; seed++) {
          Math.random = game.keyedRng('fifth|' + seed);
          const survival = next.clubName === 'Weymouth' && seed === 4;
          checkOpening(rehire(play(structuredClone(next), true), !survival, survival));
        }
      }
      checkOpening(next);
    }
    assert.equal(fired.size, 5);
    assert.equal(record.out, 8);
    assert.equal(record.jobs, 19);
    assert.equal(record.matches, record.jobs);
    assert.ok(browserSave);
    console.log('English dismissals', JSON.stringify(record));
    return browserSave;
  } finally {
    Math.random = random;
    Date.now = clock;
  }
}

// Cross two divisions and leave England with the same FA Cup still in progress.
export function checkEnglishMoves({ game, storage, reopen }) {
  const { cm } = game;
  const ids = ['premier2020', 'championship2020', 'leagueOne2020', 'leagueTwo2020'];
  const options = { ...historicalRules, historicalEnglishPyramid: 1, historicalEfl: 1, academyNameRules: 1,
    openingEnglishSeed: 143, playerDestinations: 1, deadlineHistory: 1, exactSaleBalance: 1, exactTransferCosts: 1 };
  const begin = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
  const totals = { reloads: 0, peakChars: 0, scores: 0, inherited: 0 };
  const ties = s => (ids.includes(cm.careerLeagueOf(s).id) ? s.cupBracket : s.englishAwayCup?.bracket)
    .map(t => [t.home, t.away, t.round, t.slot, t.homeGoals, t.awayGoals, t.winner, t.pens, t.upset]);
  const clock = Date.now, random = Math.random;
  try {
    for (const [club, destination, expected] of [
      ['Everton', 'leagueOne2020', 'AFC Wimbledon'], ['Everton', 'laliga2020', 'Alavés'],
      ['Ipswich Town', 'leagueTwo2020', 'Cambridge United'],
    ]) {
      let tick = Date.UTC(2026, 7, 1);
      Date.now = () => tick++;
      Math.random = game.keyedRng('move145|' + club + '|' + destination);
      game.saveFence.release(cm.SAVE_KEY);
      storage.clear();
      let s = begin(cm.startCareer(club, 'era2020', undefined, undefined, undefined, undefined, options));
      for (let i = 0; i < 36 && !s.sacked; i++) {
        if (s.week > 6 && !s.jobHunt?.open) {
          const target = cm.applyTargets(s).filter(t => t.leagueId === destination && !cm.jobApplyRefusal(s, t.club))
            .map(t => ({ name: t.club, odds: cm.applicationOdds(s, t.club) })).sort((a, b) => b.odds - a.odds)[0];
          if (target) s = reopen(cm.applyForJob(s, target.name), totals);
        }
        if (s.jobHunt?.open?.status === 'accepted') break;
        s = cm.playNextEntry(s, { skipHalftime: true }).state;
      }
      s = reopen(s, totals);
      assert.equal(s.jobHunt?.open?.status, 'accepted');
      assert.equal(s.jobHunt.open.club, expected);
      const previous = ties(s);
      assert.equal(previous.length, 12);
      let next = reopen(game.joinClubNow(s), totals);
      assert.equal(next.clubName, expected);
      assert.equal(cm.careerLeagueOf(next).id, destination);
      assert.equal(next.historicalEfl, 1);
      assert.equal(next.worldSeed, s.worldSeed);
      assert.deepEqual(next.leagueOverrides, s.leagueOverrides);
      assert.deepEqual(ties(next), previous);
      assert.equal(game.joinClubNow(next), null);
      for (const id of ids) {
        const old = Object.entries(s.pairResults[id]);
        assert.ok(old.length);
        for (const [name, score] of old) assert.deepEqual(next.pairResults[id][name], score, name);
        totals.scores += old.length;
      }
      const squad = cm.worldRosterFor(s, expected);
      const remaining = new Set(next.squad);
      for (const p of squad) {
        const match = [...remaining].find(r => r.name === p.n && r.position === p.p && r.age === p.a
          && r.worldRosterKey === p.worldRosterKey);
        assert.ok(match, expected + ' lost ' + p.n);
        remaining.delete(match);
      }
      assert.equal(squad.length, expected === 'Alavés' ? 16 : 24);
      assert.equal(remaining.size, expected === 'Alavés' ? 2 : 0);
      for (const p of remaining) assert.match(p.name, /\(Youth\)$/);
      totals.inherited += squad.length;
      const stages = [];
      let size = previous.length;
      for (let n = 0; n < 110 && next.week < next.calendar.length && !next.sacked; n++) {
        const step = cm.playNextEntry(next, { skipHalftime: true });
        assert.ok(!step.blocked);
        next = step.state;
        const cup = ties(next);
        if (cup.length !== size) {
          size = cup.length;
          stages.push(size);
          next = reopen(next, totals);
          assert.deepEqual(ties(next), cup);
        }
      }
      assert.deepEqual(stages, [14, 15]);
      assert.ok(!next.sacked && next.week === next.calendar.length);
      next = reopen(next, totals);
      assert.ok(ties(next).every(t => t[6]));
      const fields = cm.historicEnglishChange(next).fields;
      const review = reopen(cm.finishSeason(next).state, totals);
      const second = reopen(begin(cm.startNextSeason(review)), totals);
      assert.equal(second.season, 2);
      for (const id of [...ids, 'conference2020']) assert.deepEqual(second.leagueOverrides[id], fields[id]);
      console.log('Midseason', club, expected, s.week, second.season);
    }
    console.log('English moves', JSON.stringify(totals));
  } finally {
    Math.random = random;
    Date.now = clock;
  }
}
