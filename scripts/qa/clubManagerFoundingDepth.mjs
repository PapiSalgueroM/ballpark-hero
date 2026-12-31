// Compare carrying spare cash with filling the bench on the same £150m
// opening. Keep the exact starting eleven and compare at equal games played.
import assert from 'node:assert/strict';
import { openDraft } from './clubManagerFoundingCup.mjs';

function buildPair(game, storage, year) {
  const era = year === 2026 ? 'now' : 'era' + year;
  let draft = openDraft(game, storage, game.CAREER_RULES, era, 150);
  for (let left = 11; left > 0; left--) {
    const slot = draft.formation.slots[draft.starters.indexOf(null)];
    const candidates = draft.offers.filter(p => p.positions.some(pos => slot.allowed.includes(pos))
      && p.fee <= (draft.budget - 20) / left && p.wage <= (draft.wageCap - draft.wages - 100) / left);
    const pick = candidates.sort((a, b) => b.rating - a.rating || a.age - b.age || a.fee - b.fee)
      .find(p => !draft.refusal(p));
    assert.ok(pick, year + ' ' + slot.label);
    draft = draft.sign(pick);
    assert.ok(draft);
  }
  assert.ok(!draft.ready && !draft.finish());
  const plan = game.foundingBudgetPlan(draft);
  assert.ok(plan.fits);
  for (const pick of plan.picks) draft = draft.sign(pick);
  assert.equal(draft.players.length, 15);
  assert.ok(draft.ready);
  const small = draft;
  const snapshot = d => [d.starters, d.budget, d.wages, d.leagueTarget, d.players.map(p => p.name)];
  const original = snapshot(small);
  const extras = [];
  for (let left = 7; left > 0; left--) {
    const candidates = draft.offers.filter(p => p.fee <= draft.budget / left && p.wage <= (draft.wageCap - draft.wages) / left)
      .sort((a, b) => b.rating - a.rating || a.age - b.age || a.fee - b.fee);
    let signed;
    for (const pick of candidates) {
      const next = draft.sign(pick);
      if (!next || next.starters.some((name, i) => name !== small.starters[i])) continue;
      signed = next;
      extras.push(pick);
      break;
    }
    assert.ok(signed, year + ' missing a reserve');
    draft = signed;
  }
  assert.deepEqual(snapshot(small), original);
  assert.equal(draft.players.length, 22);
  assert.deepEqual(draft.leagueTarget, small.leagueTarget);
  let restored = draft;
  for (const player of extras.reverse()) restored = restored.remove(player);
  assert.deepEqual(snapshot(restored), original);
  return [small, draft];
}

export function checkFoundingDepth({ game, storage, reopen, checkTable }) {
  const { cm } = game;
  const initial = cm.engineRegistrations();
  const dismissed = [];
  const log = { pairs: 0, reloads: 0, peakChars: 0 };
  function play(draft, year, seed) {
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    let now = Date.UTC(2026, 7, 1);
    Date.now = () => now++;
    Math.random = game.keyedRng('founding-depth|' + year + '|' + seed);
    const fresh = draft.finish();
    assert.equal(fresh.squad.length, draft.players.length);
    assert.equal(fresh.budget, draft.budget);
    assert.equal(cm.wageBill(fresh), draft.wages);
    assert.ok(!fresh.startOptions?.noSack);
    assert.deepEqual(fresh.xiIds.map(id => fresh.squad.find(p => p.id === id).name), draft.starters);
    let s = reopen(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...fresh, worldRatingSeason: fresh.season })), log);
    const schedule = s.calendar.filter(e => e.type === 'league').map(e => cm.fixtureFor(s, e).opponent);
    const points = [0];
    let peak = 0;
    for (let step = 0; step < 180 && !s.sacked && s.week < s.calendar.length; step++) {
      if (cm.nextFixture(s).kind === 'match') {
        const xiIds = cm.fitStartingSlots(s.squad, cm.FORMATIONS[s.formationIndex], true);
        if (!xiIds.includes(null)) s = { ...s, xiIds };
      }
      s = cm.playNextEntry(s, { skipHalftime: true }).state;
      if (step % 8 === 4) s = reopen(s, log);
      const row = s.table.find(t => t.club === s.clubName);
      const played = row.w + row.d + row.l;
      points[played] = row.pts;
      if (played <= 5) peak = Math.max(peak, s.squad.filter(p => p.injuryWeeks > 0).length);
    }
    const end = reopen(s, log);
    assert.equal(end.sacked, s.sacked);
    assert.equal(end.boardConfidence, s.boardConfidence);
    if (s.sacked) {
      assert.equal(s.boardConfidence, 0);
      dismissed.push({ year, seed, size: fresh.squad.length, raw: storage.get(cm.SAVE_KEY) });
    }
    else {
      assert.equal(s.week, s.calendar.length);
      assert.equal(points.length, schedule.length + 1);
      checkTable(cm.finishSeason(s));
    }
    return { schedule, points, peak, dismissed: s.sacked };
  }
  try {
    for (const year of [2005, 2010, 2015, 2020, 2026]) {
      const [short, full] = buildPair(game, storage, year);
      for (const seed of [1, 2, 3]) {
        const a = play(short, year, seed), b = play(full, year, seed);
        assert.deepEqual(a.schedule, b.schedule);
        const games = Math.min(a.points.length, b.points.length) - 1;
        assert.ok(games > 0);
        log.pairs++;
        console.log('DEPTH', year, seed, JSON.stringify({ games, points: [a.points[games], b.points[games]],
          budgets: [short.budget, full.budget], dismissed: [a.dismissed, b.dismissed], injuries: [a.peak, b.peak] }));
      }
    }
    assert.equal(log.pairs, 15);
    console.log('Paired clubs', JSON.stringify(log));
    // Revisit each dismissal after all comparisons, using the actual offers.
    // Changing a preference on one branch must leave the original save alone.
    assert.ok(dismissed.length);
    const jobs = { reloads: 0, peakChars: 0 };
    function resume(state) {
      const loaded = reopen(state, jobs);
      assert.equal(game.nationJobsOn(loaded), false);
      assert.equal(cm.nationOfferFor(loaded), null);
      assert.equal(cm.nationApplicationFor(loaded), null);
      return loaded;
    }
    for (const { year, seed, size, raw } of dismissed) {
      game.saveFence.release(cm.SAVE_KEY);
      storage.clear();
      Math.random = game.keyedRng(['rejoin', year, seed, size].join('|'));
      const old = cm.loadCareer(raw);
      assert.ok(old.sacked && game.nationJobsOn(old));
      const out = resume(game.setStartOption(old, 'nationJobs', false));
      assert.ok(game.nationJobsOn(old));
      let searching = resume(cm.enterWilderness(out)), next;
      for (let week = 0; week <= 26; week++) {
        for (const { club } of searching.wilderness.offers) {
          next = cm.acceptWildernessJob(searching, club);
          if (next) {
            assert.equal(next.clubName, club);
            break;
          }
        }
        if (next) break;
        searching = resume(cm.wildernessWeek(searching));
      }
      assert.ok(next, [year, seed, size].join(' ') + ' did not get a job');
      const joined = resume(next);
      assert.ok(!joined.customClub && !joined.sacked && !joined.wilderness);
      assert.equal(joined.season, old.season + 1);
      assert.ok(!game.worldRosterView(joined).records.some(r => r.owner === old.clubName));
      assert.equal(resume(cm.playNextEntry(joined, { skipHalftime: true }).state).clubName, joined.clubName);
      console.log('REHIRED', year, seed, size, joined.clubName);
    }
    console.log('Rehired managers', dismissed.length, JSON.stringify(jobs));
  } finally {
    cm.restoreEngineRegistrations(initial);
  }
}
