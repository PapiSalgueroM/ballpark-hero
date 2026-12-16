import { drawNextPlayoffRound, openChampionshipPlayoffs, promotionWinner, recordPromotionResult, type ChampionshipPlayoffs, type PromotionTie } from './clubManagerChampionshipPlayoffs';
import { keyedRng } from './keyedRng';
import { goalLambda, LAW, poissonDraw } from './leagueScoreLaw';
import { clubKeyOf } from '../data/clubRivalries';
import type { PlayedLeagueAppearance, PlayedLeagueGoalEvent } from './soccerCareerPlayedLeague';
import { countContestStarts, sumContestMinutes } from './simulationStatistics';

export const CHAMPIONSHIP_PROMOTION_2026 = 'championship-promotion-2026-27-v1' as const;

type Score = [number, number];

export interface ChampionshipPlayoffMatch {
  stage: PromotionTie['stage'];
  leg?: 1 | 2;
  home: string;
  away: string;
  regulation: Score;
  extraTime?: Score;
  penalties?: Score;
}

export interface ChampionshipPromotionReceipt {
  rules: typeof CHAMPIONSHIP_PROMOTION_2026;
  season: number;
  automatic: string[];
  seeds: string[];
  fixtures: ChampionshipPlayoffMatch[];
}

export interface ChampionshipPromotion extends ChampionshipPromotionReceipt {
  playoffs: ChampionshipPlayoffs;
}

type Fixture = Pick<ChampionshipPlayoffMatch, 'stage' | 'home' | 'away' | 'leg'>;

function validClubs(value: unknown, length: number): value is string[] {
  return Array.isArray(value) && value.length === length
    && value.every(club => typeof club === 'string' && !!club.trim())
    && new Set(value.map(clubKeyOf)).size === length;
}

function isScore(value: unknown): value is Score {
  return Array.isArray(value) && value.length === 2 && value.every(n => Number.isSafeInteger(n) && n >= 0);
}

const margin = ([home, away]: Score) => home - away;
const isGoals = (score: unknown): score is Score => isScore(score) && score.every(n => n <= LAW.cap);

function isShootout(score: unknown): score is Score {
  if (!isScore(score)) return false;
  const gap = Math.abs(margin(score));
  const winner = Math.max(...score);
  return gap > 0 && gap <= (winner > 5 ? 1 : Math.min(3, 7 - winner));
}

function playBracket(season: number, seeds: string[], result: (fixture: Fixture, carriedMargin: number) => ChampionshipPlayoffMatch | undefined): ChampionshipPlayoffs | null {
  const playoffs = openChampionshipPlayoffs(season, seeds);
  for (const round of [0, 1, 2, 3]) {
    const stage = round === 0 ? 'eliminator' : round === 3 ? 'final' : 'semi';
    const ties = playoffs.ties.filter(tie => tie.stage === stage);
    if (ties.length !== (round === 3 ? 1 : 2)) return null;
    for (const tie of ties) {
      const secondLeg = round === 2;
      const home = secondLeg ? tie.away : tie.home;
      const away = secondLeg ? tie.home : tie.away;
      const leg = stage === 'semi' ? secondLeg ? 2 : 1 : undefined;
      const carriedMargin = secondLeg ? tie.leg1!.awayGoals - tie.leg1!.homeGoals : 0;
      const match = result({ stage, home, away, ...(leg ? { leg } : {}) }, carriedMargin);
      if (!match || match.stage !== stage || match.home !== home || match.away !== away || match.leg !== leg || !isGoals(match.regulation)) return null;

      const afterRegulation = carriedMargin + margin(match.regulation);
      const needsExtraTime = leg !== 1 && afterRegulation === 0;
      if (needsExtraTime ? !isGoals(match.extraTime) : match.extraTime !== undefined) return null;
      const [extraHome, extraAway] = match.extraTime ?? [0, 0];
      const afterExtraTime = afterRegulation + extraHome - extraAway;
      const needsPenalties = needsExtraTime && afterExtraTime === 0;
      if (needsPenalties ? !isShootout(match.penalties) : match.penalties !== undefined) return null;

      const won = (match.penalties ? margin(match.penalties) : afterExtraTime) > 0;
      recordPromotionResult(tie, round, home, match.regulation[0] + extraHome, match.regulation[1] + extraAway, won, needsExtraTime, needsPenalties);
    }
    drawNextPlayoffRound(playoffs, round);
  }
  return playoffs;
}

export function readPromotionReceipt(value: unknown, season: number): ChampionshipPromotion | null {
  if (!value || typeof value !== 'object' || season < 2026 || !Number.isInteger(season)) return null;
  const receipt = value as ChampionshipPromotionReceipt;
  if (receipt.rules !== CHAMPIONSHIP_PROMOTION_2026 || receipt.season !== season || !validClubs(receipt.automatic, 2)
    || !validClubs(receipt.seeds, 6) || !validClubs([...receipt.automatic, ...receipt.seeds], 8)
    || !Array.isArray(receipt.fixtures) || receipt.fixtures.length !== 7) return null;
  let index = 0;
  const playoffs = playBracket(season, receipt.seeds, () => receipt.fixtures[index++]);
  return playoffs ? { ...receipt, playoffs } : null;
}

function shootout(rng: () => number): Score {
  let home = 0;
  let away = 0;
  for (let taken = 0; taken < 5; taken++) {
    home += Number(rng() < 0.76);
    if (home - away > 5 - taken || away - home > 4 - taken) return [home, away];
    away += Number(rng() < 0.76);
    if (Math.abs(home - away) > 4 - taken) return [home, away];
  }
  while (home === away) {
    home += Number(rng() < 0.76);
    away += Number(rng() < 0.76);
  }
  return [home, away];
}

/** Season rank is a small strength prior. Goals are game estimates on the league's scoring law. */
function drawPromotionMatch(fixture: Fixture, carriedMargin: number, seeds: string[], key: string, homeLoad = 1, awayLoad = 1): ChampionshipPlayoffMatch {
    const { stage, home, away, leg } = fixture;
    const rng = keyedRng(`${key}|${stage}|${leg ?? 0}|${home}|${away}`);
    const rankEdge = (seeds.indexOf(away) - seeds.indexOf(home)) * 0.8;
    const chase = -Math.sign(carriedMargin) * 0.15;
    const neutral = stage === 'final';
    const scale = neutral ? 0.55 : leg === 1 ? 0.60 : leg === 2 ? 0.90 : 0.88;
    const homeRate = goalLambda(rankEdge, (neutral ? 0 : LAW.home) + chase) * scale * homeLoad;
    const awayRate = goalLambda(-rankEdge, (neutral ? 0 : LAW.away) - chase) * scale * awayLoad;
    const regulation: Score = [poissonDraw(homeRate, rng), poissonDraw(awayRate, rng)];
    const match: ChampionshipPlayoffMatch = { ...fixture, regulation };
    if (leg !== 1 && carriedMargin + margin(regulation) === 0) {
      match.extraTime = [poissonDraw(homeRate / 3, rng), poissonDraw(awayRate / 3, rng)];
      if (margin(match.extraTime) === 0) match.penalties = shootout(rng);
    }
    return match;
}

export function simulateChampionshipPromotion(order: string[], playerName: string, season: number): ChampionshipPromotionReceipt | null {
  if (season < 2026 || !Number.isInteger(season) || !validClubs(order, 24)) return null;
  const seeds = order.slice(2, 8);
  const fixtures: ChampionshipPlayoffMatch[] = [];
  playBracket(season, seeds, (fixture, carriedMargin) => {
    const match = drawPromotionMatch(fixture, carriedMargin, seeds, `${playerName}|${season}|${CHAMPIONSHIP_PROMOTION_2026}`);
    fixtures.push(match);
    return match;
  });
  return { rules: CHAMPIONSHIP_PROMOTION_2026, season, automatic: order.slice(0, 2), seeds, fixtures };
}

export type PlayedChampionshipChoice = 'positive' | 'balanced';
export interface PlayedChampionshipDecision { id: string; choice: PlayedChampionshipChoice }

interface PlayedChampionshipInput {
  order: string[];
  year: number;
  seed: number;
  club: string;
  position: string;
  recentAppearances: readonly (PlayedLeagueAppearance | null)[];
  goalShare: number;
  assistShare: number;
}

type PlayoffPlayerLine = { minutes: number; goals: number; assists: number; cleanSheet: boolean };
export interface PlayedChampionshipFixture extends ChampionshipPlayoffMatch {
  id: string;
  player?: PlayoffPlayerLine;
  appearance?: PlayedLeagueAppearance | null;
  goals: PlayedLeagueGoalEvent[];
}
export interface PlayedChampionshipView {
  fixtures: PlayedChampionshipFixture[];
  nextOwn: (Fixture & { id: string; minutes: number; appearance: PlayedLeagueAppearance | null }) | null;
  playerTotals: { apps: number; goals: number; assists: number; cleanSheets: number };
  playerParticipation: { starts: number | null; minutes: number } | null;
  receipt: ChampionshipPromotionReceipt | null;
  winner: string | null;
}

/** Only the player's own fixture consumes a decision. Opponent scores and player credit
 *  use distinct keyed streams, so showing or reopening the bracket moves nothing. */
export function playedChampionshipPromotion(input: PlayedChampionshipInput, decisions: unknown): PlayedChampionshipView | null {
  const { order, year, seed, club, position, recentAppearances, goalShare, assistShare } = input;
  if (year < 2026 || !Number.isInteger(year) || !validClubs(order, 24) || !order.includes(club)
    || !Array.isArray(decisions) || decisions.length > 4 || !recentAppearances.length) return null;
  const seeds = order.slice(2, 8);
  const fixtures: PlayedChampionshipFixture[] = [];
  const records: ChampionshipPlayoffMatch[] = [];
  const key = `${seed}|${year}|played-championship-promotion-1`;
  const back = ['GK', 'CB', 'LB', 'RB'].includes(position);
  const playerTotals = { apps: 0, goals: 0, assists: 0, cleanSheets: 0 };
  let nextOwn: PlayedChampionshipView['nextOwn'] = null;
  let used = 0;
  const playoffs = playBracket(year, seeds, (fixture, margin) => {
    const { home, away, stage, leg } = fixture;
    const ownSide = home === club ? 0 : away === club ? 1 : null;
    const id = `${key}|${stage}|${leg ?? 0}|${home}|${away}`;
    const appearance = ownSide === null ? null : recentAppearances[Math.floor(keyedRng(id + '|selection')() * recentAppearances.length)];
    const minutes = appearance ? appearance.offAt - appearance.onAt : 0;
    let ownLoad = 1;
    let otherLoad = 1;
    if (ownSide !== null) {
      // Recent participation determines the mix of starts, subs and games missed.
      if (used === decisions.length) {
        nextOwn = { ...fixture, id, minutes, appearance };
        return undefined;
      }
      const move = decisions[used++] as PlayedChampionshipDecision | undefined;
      if (!move || move.id !== id || (move.choice !== 'positive' && move.choice !== 'balanced')) return undefined;
      if (move.choice === 'positive') {
        if (minutes === 0) return undefined;
        ownLoad += (minutes / 90) * (back ? 0.12 : 0.24);
        otherLoad += (minutes / 90) * (back ? 0.24 : 0.12);
      }
    }
    const match = drawPromotionMatch(fixture, margin, seeds, key,
      ownSide === 0 ? ownLoad : otherLoad, ownSide === 1 ? ownLoad : otherLoad);
    records.push(match);
    const extraMinutes = match.extraTime && appearance?.offAt === 91 ? 30 : 0;
    const end = appearance ? appearance.offAt + extraMinutes : 0;
    const minutesPlayed = minutes + extraMinutes;
    const player = ownSide === null ? undefined : {
      minutes: minutesPlayed, goals: 0, assists: 0, cleanSheet: back && minutesPlayed >= 60,
    };
    const goals: PlayedLeagueGoalEvent[] = [];
    const goalTimes = keyedRng(id + '|goal-times');
    const credit = keyedRng(id + '|credits');
    const recordGoals = (score: Score, start: number, duration: number) => {
      for (const side of [0, 1]) {
        for (let index = 0; index < score[side]; index++) {
          const minute = start + Math.floor(goalTimes() * duration);
          const goal: PlayedLeagueGoalEvent = { minute, side: side === 0 ? 'home' : 'away' };
          goals.push(goal);
          if (!player || !appearance || minute < appearance.onAt || minute >= end) continue;
          if (side !== ownSide) {
            player.cleanSheet = false;
            continue;
          }
          const draw = credit();
          if (draw < goalShare) {
            player.goals++;
            goal.credit = 'player';
          } else if (draw < goalShare + assistShare) {
            player.assists++;
            goal.credit = 'assist';
          }
        }
      }
    };
    recordGoals(match.regulation, 1, 90);
    if (match.extraTime) recordGoals(match.extraTime, 91, 30);
    if (player) {
      playerTotals.apps += Number(minutes > 0);
      playerTotals.goals += player.goals;
      playerTotals.assists += player.assists;
      playerTotals.cleanSheets += Number(player.cleanSheet);
    }
    fixtures.push({
      ...match, id, goals: goals.sort((a, b) => a.minute - b.minute),
      ...(player ? { player, appearance: appearance && { ...appearance, offAt: end } } : {}),
    });
    return match;
  });
  if (used !== decisions.length || (!playoffs && !nextOwn)) return null;
  const receipt = playoffs ? { rules: CHAMPIONSHIP_PROMOTION_2026, season: year, automatic: order.slice(0, 2), seeds, fixtures: records } : null;
  const settled = fixtures.filter(match => match.player !== undefined);
  const appearances = settled.flatMap(({ id, player, appearance }) => player?.minutes
    ? [{ fixtureId: id, minutes: player.minutes, started: appearance ? appearance.onAt === 1 : undefined }]
    : []);
  const playerParticipation = settled.length ? { starts: countContestStarts(appearances), minutes: sumContestMinutes(appearances) } : null;
  return { fixtures, nextOwn, playerTotals, playerParticipation, receipt, winner: promotionWinner(playoffs ?? undefined) ?? null };
}
