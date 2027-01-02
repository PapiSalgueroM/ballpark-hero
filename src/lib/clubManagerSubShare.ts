/** A substitute earns the minutes before the next restart. Keep a
 * same-minute change distinct from a missed match. The caller accounts
 * for forced exits and interval changes before passing the restart. */
export function substituteShare(on: number, off: number, lastMinute: number): number {
  return Math.round(Math.max(1, off - on) / lastMinute * 100) / 100;
}
