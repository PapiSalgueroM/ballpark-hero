import { keyedRng } from './keyedRng';
import { shuffled } from './keyedShuffle';
import { cupShotTotals, type CupShot } from './soccerCareerCupMoments';
import type { ClubWorldCupCampaign } from './soccerClubWorldCup';

type Game = ClubWorldCupCampaign['matches'][number];

export interface ClubWorldAttempts {
  v: 1;
  fixture: string;
  count: number;
  shots: CupShot[]; // Bracket order, even when the career club is away.
  goals: number[]; // Minutes of the player's goals and assists.
  assists: number[];
}

const fixtureKey = (game: Game) => [game.stage, game.home, game.away].join('|');

// The bracket already settled the regulation and extra-time scores separately.
// Draw once, independently of selection, player stats and the shootout.
export function recordWorldAttempts(game: Game, club: string, seed: string): ClubWorldAttempts {
  const fixture = fixtureKey(game);
  const random = keyedRng(`club-world-cup|2025|${seed}|${fixture}|attempts-v1`);
  const shots: CupShot[] = [];
  function period(start: number, length: number, goals: [number, number]) {
    const minutes = shuffled(Array.from({ length }, (_, i) => start + i), random);
    for (const side of [0, 1] as const) {
      // The score generator caps each side at 11 goals. Even at that limit
      // both teams still have room for four other attempts in extra time.
      for (let i = 0; i < goals[side]; i++) shots.push([minutes.pop()!, side, 'goal']);
      const other = length === 90 ? 5 + Math.floor(random() * 10) : 1 + Math.floor(random() * 4);
      for (let i = 0; i < other; i++) {
        const chance = random();
        shots.push([minutes.pop()!, side, chance < .27 ? 'save' : chance < .56 ? 'block' : 'wide']);
      }
    }
  }
  period(1, 90, [game.homeGoals, game.awayGoals]);
  if (game.extraTime) period(91, 30, [game.extraTime.homeGoals, game.extraTime.awayGoals]);
  shots.sort((a, b) => a[0] - b[0]);
  const mine = club === game.home ? 0 : 1;
  const times = shuffled(shots.filter(([, side, kind]) => side === mine && kind === 'goal').map(([m]) => m), random);
  const goals = game.player?.goals ?? 0;
  const assists = game.player?.assists ?? 0;
  return { v: 1, fixture, count: shots.length, shots, goals: times.slice(0, goals), assists: times.slice(goals, goals + assists) };
}

// Validate only the optional event record. A damaged log cannot erase a
// result or award, create player credit or invalidate another match's log.
export function readWorldAttempts(cup: ClubWorldCupCampaign, index: number) {
  const game = cup.matches[index];
  const log = game?.attempts;
  if (!log || log.v !== 1 || log.fixture !== fixtureKey(game) || !Array.isArray(log.shots)
    || log.shots.length !== log.count || !log.count || log.count > (game.extraTime ? 120 : 90)) return null;
  const home = cup.club === game.home;
  const goals = [0, 0], extra = [0, 0];
  const shots: CupShot[] = [];
  const teamGoals = new Set<number>();
  let last = 0;
  for (const shot of log.shots) {
    if (!Array.isArray(shot) || shot.length !== 3) return null;
    const [minute, side, result] = shot;
    if (!Number.isSafeInteger(minute) || minute <= last || minute > (game.extraTime ? 120 : 90)
      || (side !== 0 && side !== 1) || !['goal', 'wide', 'save', 'block'].includes(result)) return null;
    last = minute;
    const ourSide = (side === 0) === home;
    if (result === 'goal') {
      (minute <= 90 ? goals : extra)[side]++;
      if (ourSide) teamGoals.add(minute);
    }
    shots.push([minute, ourSide ? 0 : 1, result]);
  }
  if (goals[0] !== game.homeGoals || goals[1] !== game.awayGoals
    || (game.extraTime && (last <= 90 || extra[0] !== game.extraTime.homeGoals || extra[1] !== game.extraTime.awayGoals))) return null;
  if (!Array.isArray(log.goals) || log.goals.length !== (game.player?.goals ?? 0)
    || !Array.isArray(log.assists) || log.assists.length !== (game.player?.assists ?? 0)) return null;
  for (const minute of [...log.goals, ...log.assists]) if (!teamGoals.delete(minute)) return null;
  const opponent = home ? game.away : game.home;
  return { game: { opponent, shots, ...(game.extraTime && { extra: true as const }) }, opponent,
    credits: { goals: log.goals, assists: log.assists }, ...cupShotTotals(shots) };
}
