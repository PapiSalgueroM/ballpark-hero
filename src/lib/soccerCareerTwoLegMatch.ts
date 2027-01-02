import { keyedRng } from './keyedRng';
import { penaltyHint, resolveSpotKick } from './soccerPenaltyDuel';
import { shootoutScore, type CupMoments } from './soccerCareerCupMoments';
import type { DomesticFinal } from './soccerCareerDomesticFinal';
import { playLiveDuels, type LiveCall, type LiveMatch } from './soccerCareerLiveMatch';
import type { PlayedLeague, PlayedLeagueRoundRecord } from './soccerCareerPlayedLeague';

type Game = CupMoments['ties'][number];
type Score = readonly [number, number];
export type PlayoffLeg = { cupNext?: true; copa?: true; interruptAt?: number; single?: true; round?: 'Round of 16' | 'Quarter-final' | 'Semi-final' | 'Final'; year: number; firstLeg?: Score; verdict?: string };
const sides = [0, 1] as const;

// Use the same goals as the unattended draw. Give them independent times
// and credits so an intervention can affect the score without redrawing it.
export function liveLeg(league: Pick<PlayedLeague, 'player'>, fixture: string, goals: Score, home: boolean, calls: LiveCall[], extra?: Score) {
  const { position, goalShare, assistShare } = league.player;
  const row: PlayedLeagueRoundRecord = { scores: [[0, 0]], goals: [], appearance: { onAt: 1, offAt: extra ? 121 : 91 } };
  function period(score: Score, start: number, length: number) {
    const rng = keyedRng(fixture + '|goals-' + start);
    const minutes = Array.from({ length }, (_, n) => start + n);
    for (const side of [0, 1] as const) {
      row.scores[0][side] += score[side];
      for (let i = 0; i < score[side]; i++) {
        const [minute] = minutes.splice(Math.floor(rng() * minutes.length), 1);
        const roll = rng();
        const credit = (side === 0) !== home ? undefined : roll < goalShare ? 'player'
          : roll < goalShare + assistShare ? 'assist' : undefined;
        row.goals.push({ minute, side: side ? 'away' : 'home', ...(credit && { credit }) });
      }
    }
    row.goals.sort((a, b) => a.minute - b.minute);
  }
  period(goals, 1, 90);
  if (extra) period(extra, 91, 30);
  const live = playLiveDuels(row, { home, index: 0 }, position, fixture, calls, extra ? 'extra' : 'regulation');
  if (!live) return null;
  const { plays, stop } = live;
  const match: LiveMatch = {
    fixture, position, home, round: home ? 1 : 2, opponent: '', appearance: row.appearance,
    goals: live.row.goals.filter(g => !stop || g.minute < stop.minute), plays, stop,
    startMinute: Math.max(extra ? 90 : 0, plays.at(-1)?.minute ?? 0),
  };
  return { match, score: live.row.scores[0], row };
}

export function penaltyDuel(f: Pick<DomesticFinal, 'position' | 'fixture' | 'aim'>, opening?: 0 | 1) {
  const keeper = f.position === 'GK';
  const hint = penaltyHint(f.fixture);
  if (!f.aim) return { keeper, hint };
  const rng = keyedRng(f.fixture + '|spot');
  const { other, scored } = resolveSpotKick(keeper, hint, f.aim, rng);
  const first: 0 | 1 = opening ?? (rng() < .5 ? 0 : 1);
  const mine = Number(first !== Number(keeper));
  let kicks = '';
  // In the extreme tail, condition pair 30 on resolving the tie.
  for (let n = 0; n < 60; n++) {
    const hit = n === mine ? scored : n === 59 ? kicks[58] === '0' : rng() < .76;
    kicks += hit ? '1' : '0';
    const tally = shootoutScore(first, kicks);
    if (tally?.finished) return { keeper, hint, result: { scored, other, mine, first: first as 0 | 1, kicks, score: tally.score } };
  }
  throw new Error('Domestic shootout did not settle');
}

export function shotsFor(f: Pick<DomesticFinal, 'position' | 'fixture' | 'extra'>, match: LiveMatch, row: PlayedLeagueRoundRecord): Game['shots'] {
  const shots: Game['shots'] = match.goals.map(g => [g.minute, g.side === 'home' ? 0 : 1, 'goal']);
  // Reserve every potential decision minute, including the ones the
  // player has not reached yet. The pool never changes with later calls.
  const schedule = playLiveDuels(row, { home: match.home, index: 0 }, f.position, f.fixture,
    (f.extra ? [1, 46, 91] : [1, 46]).filter(start => row.appearance
      && row.appearance.onAt < start + 45 && row.appearance.offAt > start).map(() => 'fast'),
    f.extra ? 'extra' : 'regulation')!;
  const taken = new Set([...row.goals, ...schedule.plays].map(p => p.minute));
  const defending = ['GK', 'CB', 'LB', 'RB', 'LWB', 'RWB'].includes(f.position);
  for (const p of match.plays) if (p.attempt) shots.push([p.minute, defending === match.home ? 1 : 0, p.attempt]);
  for (const extra of f.extra ? [false, true] : [false]) {
    const rng = keyedRng(f.fixture + (extra ? '|extra-attempts' : '|attempts'));
    const minutes = Array.from({ length: extra ? 30 : 90 }, (_, n) => (extra ? 91 : 1) + n).filter(m => !taken.has(m));
    for (const side of sides) {
      const count = extra ? 2 : 6 + Math.floor(rng() * 5);
      for (let n = 0; n < count && minutes.length; n++) {
        const [minute] = minutes.splice(Math.floor(rng() * minutes.length), 1);
        const roll = rng();
        shots.push([minute, side, roll < .32 ? 'save' : roll < .65 ? 'block' : 'wide']);
      }
    }
  }
  return shots.filter(([minute]) => !match.stop || minute < match.stop.minute).sort((a, b) => a[0] - b[0]);
}
