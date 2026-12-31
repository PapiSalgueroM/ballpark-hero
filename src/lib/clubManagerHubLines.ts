import { expiringDeals, type CareerState, type CareerStats } from '@/lib/clubManager';
import type { FinanceProjection } from '@/lib/clubManagerFinances';
import { deskOf } from '@/lib/clubManagerDecisions';
import { formatNumber } from '@/lib/formatNumber';

/* ─── Club Manager hub tile lines (Round 1328) ───
   The words on the hub's tiles, worked out in one pure place so a tile can
   never say something its own screen contradicts. Each function reads only
   what the save already holds; nothing here draws, saves or rolls a number.

   The tile that started it: the Inbox tile read "1 new" over "No messages yet"
   on a New year takeover, because the count included the open desk card and
   the line only read messages. Same class: the League tile printed a rank at
   week 0 under a header that said the season had not started, and the Manager
   tile counted wins and losses but forgot draws. */

/** Count players once. A ban can continue after the injury clears. */
export function treatmentTile(out: CareerState['squad']) {
  if (!out.length) return { value: 'All fit', sub: 'No injuries or bans' };
  const injured = out.filter(p => p.injuryWeeks > 0).length;
  const banned = out.filter(p => p.suspendedMatches > 0).length;
  const both = injured + banned - out.length;
  const reasons = [
    injured > both && `${injured - both} injured`,
    banned > both && `${banned - both} banned`,
    both > 0 && `${both} injured and banned`,
  ].filter(Boolean).join(' · ');
  if (out.length === 1) {
    const reason = both ? 'Injured and banned' : injured ? 'Injured' : 'Banned';
    return { value: '1 out now', sub: `${out[0].name} · ${reason}` };
  }
  return { value: `${out.length} out now`, sub: reasons };
}

/** What the inbox and the desk hold, as the tile's count and its line. */
export function inboxTile(c: Pick<CareerState, 'inbox' | 'decisions'>): { count: number; value: string; sub: string } {
  const inbox = c.inbox ?? [];
  const desk = deskOf(c);
  const openMessages = inbox.filter(m => !m.resolved);
  const openDesk = desk.filter(d => !d.resolved);
  /* Round 979's count, unchanged: open messages plus open desk cards. */
  const count = openMessages.length + openDesk.length;
  const value = count > 0 ? `${formatNumber(count)} new` : 'All quiet';
  const line = (sub: string) => ({ count, value, sub });
  /* The line names the first thing waiting. A desk card's sender is a role by
     its kind ("A role, never a real person"), so this switches on kind and
     never on a card id. */
  const appeal = openDesk.find(d => d.kind === 'appeal');
  if (appeal) return line('Red card appeal');
  if (openDesk[0]) return line(openDesk[0].from);
  const sender = (m: { from?: string; playerName: string }) => m.from ?? m.playerName;
  if (openMessages[0]) return line(sender(openMessages[0]));
  if (inbox[0]) return line(sender(inbox[0]));
  /* The desk is newest first, like the inbox (settleDecisionDesk puts fresh cards in front). */
  const newestCard = desk[0];
  if (newestCard) return line(newestCard.kind === 'appeal' ? 'Red card appeal' : newestCard.from);
  /* The inbox panel's own empty rule: nothing in the inbox AND nothing on the desk. */
  return line('No messages yet');
}

/** "5W 2D 6L", the way the Manager panel prints the record. An old save
 *  without a field reads it as 0, never "undefinedD". */
export function recordLine(s: Partial<Pick<CareerStats, 'wins' | 'draws' | 'losses'>> | null | undefined): string {
  return `${formatNumber(s?.wins ?? 0)}W ${formatNumber(s?.draws ?? 0)}D ${formatNumber(s?.losses ?? 0)}L`;
}

/** Show the league position and settled points once league play starts. */
export function leagueTileValue(week: number, position: number | null | undefined, points?: number): string {
  if (week === 0) return 'Not started';
  const rank = `#${position || '-'}`;
  return points === undefined ? rank : `${rank} · ${formatNumber(points)} pts`;
}

/**
 * What the season does to the transfer kitty, actual and projected, by Round
 * 1326's rule: the season's result plus the running costs the board covers,
 * which are exactly the spend lines whose own `kitty` flag is false. The flag
 * says whether a line moves the kitty, so an income line with the flag false
 * is money the kitty never sees and comes back out of the result the same
 * way (every income line moves the kitty today). Read off the flags, never
 * off line ids, so a new line on either side lands right by itself.
 * Worked example: income 64.8, spend 72.4, so a result of -7.6; the board
 * covers 71.3 of running costs; the kitty changes by +63.7.
 */
export function kittyChange(p: Pick<FinanceProjection, 'resultActual' | 'resultProjected' | 'income' | 'spend'>): { actual: number; projected: number } {
  let coverActual = 0;
  let coverProjected = 0;
  for (const line of p.spend) {
    if (line.kitty) continue;
    coverActual += line.actual;
    coverProjected += line.projected;
  }
  for (const line of p.income) {
    if (line.kitty) continue;
    coverActual -= line.actual;
    coverProjected -= line.projected;
  }
  const round2 = (n: number) => Math.round(n * 100) / 100;
  return { actual: round2(p.resultActual + coverActual), projected: round2(p.resultProjected + coverProjected) };
}

/** Round 1597: how many league weeks before the end of the season the hub starts naming the deals that run out. */
export const DEALS_WARN_WEEKS = 6;

/**
 * Round 1597, the owner: "if u dont resign a player in time then they just dissapear". The hub's line for the
 * last DEALS_WARN_WEEKS league weeks of a season: every man in the final year of his deal (expiringDeals: the
 * contracts desk's own list plus the men out on loan from me, best first). Null before that stretch, once the
 * league is done, and when nobody's deal runs out. Read off the save alone and drawn from no stream: never an inbox
 * message, because the inbox stops at its first message of a week and one more there would change which other
 * message fires.
 */
export function expiringDealsLine(c: Pick<CareerState, 'squad' | 'loanedOut' | 'week' | 'calendar'>): { count: number; text: string; real: boolean } | null {
  const cal = Array.isArray(c.calendar) ? c.calendar : [];
  const left = cal.slice(Math.max(0, c.week)).filter(e => e.type === 'league').length;
  if (left === 0 || left > DEALS_WARN_WEEKS) return null;
  const men = expiringDeals(c);
  if (!men.length) return null;
  const named = men.slice(0, 3).map(d => (d.loanClub ? `${d.player.name} (on loan)` : d.player.name)).join(', ');
  const more = men.length > 3 ? ` and ${formatNumber(men.length - 3)} more` : '';
  const count = men.length;
  /* Round 1325's rule (isRealPlayer, SquadScreen): a real man's deal printed beside his name is labelled as this
     game's. The rule is restated here because a lib cannot import a screen, and the page loads that one lazily. */
  const real = men.slice(0, 3).some(d => !d.player.generated && !d.player.isYouth && !d.player.academyGrad);
  return { count, real, text: `${formatNumber(count)} deal${count === 1 ? ' ends' : 's end'} this summer: ${named}${more}.` };
}
