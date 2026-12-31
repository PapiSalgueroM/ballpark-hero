// Only the historical comparison imports this calculation. Before batch
// 309, a second substitution didn't shorten the credit for the first one.
// This is the original windowEntry(false, on, lastMinute).
export function substituteShare(on, _off, lastMinute) {
  return Math.round(Math.min(1, Math.max(0, (lastMinute - on + 1) / lastMinute)) * 100) / 100;
}
