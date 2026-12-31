import { keyedRng } from './keyedRng';
import { validCall, type PathCall } from './soccerEuropeanQualifying';
import { planGroupScore } from './soccerCareerGroupPlan';
import type { EuropeanProgress } from './soccerCareerPokalCalendar';
import type { PlayedLeague } from './soccerCareerPlayedLeague';

const rounds = ['PO', 'R16', 'QF', 'SF'] as const;
type TwoLegRound = typeof rounds[number];
export type TiePlan = { round: TwoLegRound; leg: 1 | 2; opponent: string; home: boolean; call: PathCall };
export type TieOffer = Omit<TiePlan, 'call'> & { call?: PathCall; fixture: string; index: number; first?: [number, number] };

export function tiePlanSeal(edition: string, plans: TiePlan[]) {
  return Math.floor(keyedRng(JSON.stringify(['tie-plan-1', edition, plans]))() * 0x100000000).toString(36);
}

export function validTiePlans(edition: string, plans: TiePlan[], seal?: string) {
  if (!Array.isArray(plans) || !plans.length || plans.length > 8) return false;
  let last = 0;
  for (const p of plans) {
    if (!p || !rounds.includes(p.round) || (p.leg !== 1 && p.leg !== 2) || !validCall(p.call)
      || typeof p.home !== 'boolean' || typeof p.opponent !== 'string' || !p.opponent.trim()) return false;
    const slot = 2 * rounds.indexOf(p.round) + p.leg;
    if (slot <= last) return false;
    last = slot;
  }
  return seal === tiePlanSeal(edition, plans);
}

type Match = { round: string; leg: number; opponent: string; home: boolean };
export function planForLeg(plans: TiePlan[] | undefined, match: Match) {
  return plans?.find(p => p.round === match.round && p.leg === match.leg && p.opponent === match.opponent && p.home === match.home);
}

export function tiePlanScore(league: PlayedLeague, match: Match, score: [number, number]): [number, number] {
  const plan = planForLeg(league.tiePlans, match);
  if (!plan) return score;
  // The knockout engine already passes goals in club order, even away from home.
  const key = [league.edition, 'tie-plan-1', match.round, match.opponent].join('|');
  return planGroupScore(key, [{ game: plan.leg, call: plan.call }])(match.leg, true, score);
}

// Only use the public draw. A seed waiting for its play-off winner cannot
// see or target the eventual opponent. A first leg never settles the tie.
export function nextTiePlan(league: PlayedLeague, progress: EuropeanProgress): TieOffer | undefined {
  const board = progress.bracket?.at(-1);
  if (!board || board.round === 'Final' || progress.out) return;
  const tie = board.ties.find(t => t.home === league.club || t.away === league.club);
  if (!tie || tie.winner || tie.scores.length > 1) return;
  const index = progress.games.findIndex(g => !g.score);
  const game = progress.games[index];
  if (!game || index < 8 || game.after <= league.rounds.length) return;
  const host = tie.home === league.club;
  const leg = tie.scores.length ? 2 : 1;
  const opponent = host ? tie.away : tie.home;
  const home = leg === 1 ? host : !host;
  if (game.opponent !== opponent || game.home !== home) return;
  const match = { round: board.round, leg, opponent, home } as const;
  const first: [number, number] | undefined = leg === 1 ? undefined
    : [tie.scores[0][host ? 0 : 1], tie.scores[0][host ? 1 : 0]];
  const fixture = [league.edition, 'knockout', board.round, leg, opponent, game.date].join('|');
  return { ...match, fixture, index, first, call: planForLeg(league.tiePlans, match)?.call };
}
