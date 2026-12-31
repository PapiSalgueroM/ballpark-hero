// Exercise the exact localStorage contents created by Club Manager on the
// browser's first visit. This code only receives the isolated test slots.
import assert from 'node:assert/strict';

export function checkAppointmentCareers({ game, storage, reopen, checkTable, hash }, appointments) {
  const { cm } = game;
  assert.deepEqual(appointments.map(a => a.mode).sort(), ['2015', 'correct', 'named', 'quick', 'skip']);
  const person = s => [s.clubName, s.manager?.name ?? null, s.eraId, s.season,
    s.startOptions?.difficulty ?? 'normal', s.startOptions?.noSack ?? null];
  const record = s => s.history.map(h => [h.season, h.club, h.points, h.champion, h.position, h.leagueId, h.leagueSize]);
  const squad = s => s.squad.map(p => [p.id, p.name, p.age, p.rating, p.contractYears]);
  function run({ mode, raw, expected }) {
    const original = JSON.parse(raw);
    const historical = mode === '2015';
    const year = historical ? 2015 : 2026;
    const years = expected[5] === 1 ? 15 : 1;
    const stats = { mode, weeks: 0, seasons: 0, matches: 0, reloads: 0, peakChars: 0, checks: 0, fired: false };
    let stamp = Date.UTC(2026, 11, 26);
    Date.now = () => stamp++;
    Math.random = game.keyedRng('appointment|' + mode);
    storage.clear();
    game.saveFence.release(cm.SAVE_KEY);
    storage.set(cm.SAVE_KEY, raw);
    let s = cm.loadCareer();
    assert.ok(s, mode);
    assert.deepEqual(person(s), expected);
    assert.deepEqual(squad(s), squad(original));
    assert.deepEqual(s.calendar, original.calendar);
    assert.equal(s.calendar.filter(entry => entry.type === 'league').length, 38);
    assert.equal(s.history.length, 0);
    if (historical) assert.equal(s.squad.filter(p => p.name === 'Romelu Lukaku').length, 1);
    const results = [];
    function restore(state) {
      const shape = v => [person(v), v.calendar, v.week, v.sacked, v.startYear, v.managerXp,
        v.table.map(t => [t.club, t.w, t.d, t.l, t.pts, t.gf, t.ga])];
      const before = hash(shape(state));
      const loaded = reopen(state, stats);
      assert.equal(hash(shape(loaded)), before, mode + ' calendar, manager or table changed after reload');
      assert.equal(loaded.worldSeed, original.worldSeed);
      return loaded;
    }
    for (let i = 0; i < years; i++) {
      const label = mode + ' ' + (year + i);
      const identity = expected.slice();
      identity[3] = i + 1;
      s = restore(s);
      assert.deepEqual(person(s), identity);
      assert.equal(cm.worldYear(s), year + i);
      assert.equal(new Set(s.squad.map(p => p.id)).size, s.squad.length);
      const previous = record(s);
      assert.equal(previous.length, i);
      let complete = false;
      for (let j = 0; j < 400 && !s.sacked; j++) {
        const next = cm.playNextEntry(s, { skipHalftime: true });
        s = next.state;
        stats.weeks++;
        if (j === 0 || j === 14) s = restore(s);
        if (next.kind === 'seasonOver') {
          const season = cm.finishSeason(s);
          checkTable(season);
          s = restore(season.state);
          assert.deepEqual(record(s).slice(0, -1), previous, label);
          assert.equal(s.history.at(-1).points, season.summary.points);
          const games = (s.table.length - 1) * 2;
          for (const r of s.table) assert.equal(r.w + r.d + r.l, games, label + ' ' + r.club);
          stats.matches += games;
          stats.seasons++;
          results.push(hash([record(s), s.table, squad(s), s.budget]));
          complete = true;
          break;
        }
      }
      if (s.sacked) {
        assert.equal(expected[5], null, label + ' job protection was lost');
        s = restore(s);
        assert.ok(s.sacked);
        stats.fired = true;
        results.push(hash([s.clubName, s.week, s.table, s.budget]));
        break;
      }
      assert.ok(complete, label);
      const history = record(s);
      const division = cm.careerLeagueOf(s).id;
      const rounds = s.calendar.filter(e => e.type === 'league').length;
      assert.equal(game.entryDatesOf(s).length, s.calendar.length);
      console.log('Summer', label, division, rounds, 'rounds, position', s.history.at(-1).position);
      const next = cm.startNextSeason(s);
      assert.equal(next.season, i + 2, label);
      s = restore(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...next, worldRatingSeason: next.season })));
      assert.equal(cm.worldYear(s), year + i + 1);
      assert.equal(s.manager?.name ?? null, identity[1]);
      assert.deepEqual(record(s), history, label);
      stats.checks += history.length;
      assert.ok(Number.isFinite(s.budget));
      results.push(hash([person(s), s.calendar, squad(s), s.budget]));
    }
    if (expected[5] === 1) assert.equal(stats.seasons, years);
    console.log('Appointment history', JSON.stringify(stats));
    return { results, stats };
  }
  const clock = Date.now, random = Math.random;
  try {
    for (const initial of appointments) {
      const expected = run(initial);
      const replay = run(initial);
      assert.deepEqual(replay.results, expected.results, initial.mode + ' replay');
      assert.deepEqual(replay.stats, expected.stats, initial.mode + ' counts');
    }
  } finally {
    Date.now = clock;
    Math.random = random;
  }
}
