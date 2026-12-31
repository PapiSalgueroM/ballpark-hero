import assert from 'node:assert/strict';

// Compare every replay moment with the original shot list. A separate tally
// catches a stale count at a pause, a reversed venue or any look ahead.
export function checkLegReplay(events, sheet, leg) {
  const prefix = leg === undefined ? '' : 'Leg ' + (leg + 1) + ' · ';
  const goals = [0, 0];
  const tally = { shots: [0, 0], onTarget: [0, 0], blocks: [0, 0], saves: [0, 0] };
  const labels = { goal: 'Goal', save: 'Shot saved', wide: 'Shot wide', block: 'Shot blocked' };
  assert.equal(events[0].label, prefix + 'Kickoff');
  assert.equal(events.at(-1).label, prefix + (sheet.extra ? 'After extra time' : 'Full-time'));
  let used = 0;
  for (const event of events) {
    assert.ok(!event.shootout);
    const text = event.label.slice(prefix.length);
    if (/^\d+′ · (?:Goal|Shot saved|Shot wide|Shot blocked)$/.test(text)) {
      const [minute, team, kind] = sheet.shots[used++];
      assert.equal(text, minute + '′ · ' + labels[kind]);
      tally.shots[team]++;
      if (kind === 'goal' || kind === 'save') tally.onTarget[team]++;
      if (kind === 'goal') goals[team]++;
      if (kind === 'save') tally.saves[1 - team]++;
      if (kind === 'block') tally.blocks[1 - team]++;
    }
    assert.deepEqual(event.score, goals, event.label);
    assert.deepEqual(event.attempts, tally, event.label);
  }
  assert.equal(used, sheet.shots.length);
}
