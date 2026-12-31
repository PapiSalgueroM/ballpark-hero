import assert from 'node:assert/strict';

// Recount the original sheet independently, then check the selected moment
// by reference so a jump into the other leg cannot pass even on the same score.
export function checkCoach(review, note, sheet, mark, events, leg, interruptedAt) {
  assert.equal(note.leg, leg);
  assert.equal(note.interruptedAt, interruptedAt);
  assert.equal(note.extra, !!sheet.extra);
  const count = (...results) => [0, 1].map(side => sheet.shots.filter(([, team, kind]) => side === team && results.includes(kind)).length);
  assert.deepEqual(note.score, count('goal'));
  assert.deepEqual(note.shots, count('goal', 'save', 'block', 'wide'));
  assert.deepEqual(note.onTarget, count('goal', 'save'));
  assert.equal(note.player?.grade, mark?.value);
  if (!sheet.role && !mark) assert.equal(note.player, undefined);
  else {
    assert.equal(note.player.role, sheet.role ?? 'Starter');
    assert.equal(note.player.position, sheet.position ?? sheet.player.position);
    assert.equal(note.player.minutes, mark?.minutes ?? 0);
    assert.equal(note.player.goals, mark?.scored ?? 0);
    assert.equal(note.player.assists, mark?.assists ?? 0);
    assert.equal(note.player.onAt, sheet.appearance?.onAt ?? (mark ? 1 : 0));
    assert.equal(note.player.offAt, sheet.appearance?.offAt ?? (mark ? 1 + (sheet.extra ? 120 : 90) : 0));
  }
  const decisions = (sheet.plays ?? sheet.player?.plays ?? []).filter(play => play.review &&
    note.player && play.minute >= note.player.onAt && play.minute < note.player.offAt);
  if (!sheet.shots.length && !decisions.length) return assert.equal(note.focus, undefined);
  const { at, minute, title, tip } = note.focus;
  const step = review.steps[at];
  assert.ok(events.includes(step) && !step.shootout && step.label.includes(minute + '′'));
  if (decisions.length) {
    const chosen = decisions.find(play => play.points < 0) ?? decisions[0];
    assert.equal(title, chosen.label);
    assert.equal(tip, chosen.review);
    assert.equal(step.detail, chosen.review);
    assert.equal(minute, chosen.minute);
  } else assert.ok(sheet.shots.some(([m]) => m === minute));
}
