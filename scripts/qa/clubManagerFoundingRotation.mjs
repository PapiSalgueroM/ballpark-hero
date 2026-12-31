// Compare automatic selection with explicitly choosing a fresh XI from
// exactly the same save. Stop at the first dismissal, even in midweek.
import assert from 'node:assert/strict';

export function compareFoundingRotation(cm, opening, year, leagueId) {
  const raw = JSON.stringify(cm.trimCareer(opening));
  const key = ['rotation', year, leagueId].join('|');
  const previous = cm.engineRegistrations();
  const random = Math.random, clock = Date.now;
  function play(rotate) {
    let now = Date.UTC(2026, 7, 1);
    Date.now = () => now++;
    Math.random = cm.keyedRng(key);
    cm.restoreEngineRegistrations(previous);
    let state = cm.loadCareer(raw);
    assert.ok(state && cm.boardMaySack(state));
    assert.equal(state.squad.length, 15);
    assert.deepEqual(state.xiIds, opening.xiIds);
    assert.deepEqual(state.squad, opening.squad);
    assert.equal(state.budget, opening.budget);
    let changes = 0;
    const snapshots = [];
    for (let i = 0; i < 180 && !state.sacked && state.week < state.calendar.length; i++) {
      if (rotate && cm.nextFixture(state).kind === 'match') {
        const xiIds = cm.fitStartingSlots(state.squad, cm.FORMATIONS[state.formationIndex], true);
        if (!xiIds.includes(null) && xiIds.some((id, index) => id !== state.xiIds[index])) {
          assert.equal(new Set(xiIds).size, 11);
          changes++;
          state = { ...state, xiIds };
        }
      }
      state = cm.playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
      const row = state.table.find(t => t.club === state.clubName);
      snapshots[row.w + row.d + row.l] = row.pts;
    }
    assert.ok(state.sacked || state.week === state.calendar.length);
    const loaded = cm.loadCareer(JSON.stringify(cm.trimCareer(state)));
    assert.ok(loaded && cm.boardMaySack(loaded));
    assert.equal(loaded.sacked, state.sacked);
    assert.equal(loaded.boardConfidence, state.boardConfidence);
    assert.deepEqual(loaded.table, state.table);
    return { changes, snapshots, dismissed: state.sacked };
  }
  try {
    const standard = play(false), fresh = play(true);
    const played = Math.min(standard.snapshots.length, fresh.snapshots.length) - 1;
    assert.ok(played > 0);
    const result = { played, standard: standard.snapshots[played], fresh: fresh.snapshots[played],
      changes: fresh.changes, dismissed: standard.dismissed, freshDismissed: fresh.dismissed };
    if (!fresh.changes) assert.deepEqual(fresh, standard);
    console.log('ROTATION', year, leagueId, JSON.stringify(result));
    return result;
  } finally {
    Date.now = clock;
    Math.random = random;
    cm.restoreEngineRegistrations(previous);
  }
}
