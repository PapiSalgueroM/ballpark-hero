import type { DerivedGame } from './core';
import { SOCCER_FULL_TIME } from './soccerEvents';

type Role = 'GK' | 'DEF' | 'ATT';

/**
 * A running estimate from visible match events. The official grade is part
 * of a saved season average, so never interpolate towards it or expose it
 * before the whistle. Re-evaluate after a playable moment changes the feed.
 */
export function soccerLiveRating(game: DerivedGame, minute: number, role: Role) {
  if (!game.played || !Number.isFinite(minute)) return null;
  if (minute >= SOCCER_FULL_TIME) {
    const rating = game.line.rating;
    return Number.isFinite(rating) && rating > 0 ? { rating, reason: 'Full time', final: true } : null;
  }
  const from = game.onAt ?? 1;
  if (minute < from) return null;
  const until = Math.min(Math.floor(minute), (game.offAt ?? SOCCER_FULL_TIME + 1) - 1);
  const defensive = role !== 'ATT';
  let score = 60;
  let reason = 'Starting grade';
  let conceded = false;
  let left = false;
  const apply = (change: number, text: string) => {
    score += change;
    reason = text + ' ' + (change > 0 ? '+' : '−') + (Math.abs(change) / 10).toFixed(1);
  };
  for (const e of game.events) {
    if (e.min < from || e.min > minute) continue;
    // A dismissal happens at offAt. The player is already off for goals at that minute.
    if (e.kind === 'red' && e.mine && e.min <= until + 1) { apply(-15, 'Sent off'); left = true; break; }
    if (e.min > until) continue;
    if (e.kind === 'goal') {
      if (e.side === 'them') {
        conceded = true;
        if (e.ownGoalBy === 'you') apply(-10, 'Own goal');
        else if (defensive) apply(role === 'GK' ? -4 : -3, 'Conceded');
      } else if (e.mine && !e.ownGoalBy) apply(10, 'Goal');
    } else if (e.mine && e.kind === 'assist') apply(7, 'Assist');
    else if (e.mine && e.kind === 'yellow') apply(-3, 'Booked');
  }
  const played = until - from + 1;
  if (defensive && !conceded && played >= 30) {
    score += played >= 60 ? 5 : 2;
    if (reason === 'Starting grade') reason = played >= 60 ? '60 min without conceding +0.5' : '30 min without conceding +0.2';
  }
  if (game.offAt && minute >= game.offAt && !left) reason = 'Off the pitch';
  return { rating: Math.max(30, Math.min(100, score)) / 10, reason, final: false };
}

/** Count displayed events inside the same pitch window as the live grade.
 * Count a sending-off or injury at the exit minute, but no subsequent goals. */
export function soccerVisibleStats(game: DerivedGame, minute: number) {
  const shown = Math.min(SOCCER_FULL_TIME, Math.floor(minute));
  const start = game.onAt ?? 1;
  if (!game.played || !Number.isFinite(shown) || shown < start) return null;
  const last = Math.min(shown, (game.offAt ?? SOCCER_FULL_TIME + 1) - 1);
  const stats = {
    minutes: Math.max(0, last - start + 1), goals: 0, assists: 0, ownGoals: 0, scored: 0, conceded: 0,
    yellows: 0, reds: 0, injured: false, off: game.offAt != null && shown >= game.offAt,
  };
  for (const e of game.events) {
    if (e.min < start || e.min > shown) continue;
    if (e.mine && e.min <= last + 1) {
      if (e.kind === 'injury') stats.injured = true;
      if (e.kind === 'red') stats.reds++;
    }
    if (e.min > last) continue;
    if (e.kind === 'goal') {
      if (e.side === 'us') {
        stats.scored++;
        if (e.mine && !e.ownGoalBy) stats.goals++;
      } else {
        stats.conceded++;
        if (e.ownGoalBy === 'you') stats.ownGoals++;
      }
    } else if (e.mine && e.kind === 'assist') stats.assists++;
    else if (e.mine && e.kind === 'yellow') stats.yellows++;
  }
  return stats;
}
