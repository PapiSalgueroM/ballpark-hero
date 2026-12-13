import {
  initMlbLeague, mlbAiMoves, mlbOffseason, runMlbPlayoffs, simMlbRound, MLB_ROUNDS, type MlbLeague,
} from '@/lib/mlbFrontOffice';
import {
  initNhlLeague, nhlAiMoves, nhlOffseason, runNhlFoPlayoffs, simNhlRound, NHL_FO_ROUNDS, type NhlLeague,
} from '@/lib/nhlFrontOffice';
import { openMlbDesk } from '@/lib/mlbGmDesk';
import { openNhlDesk } from '@/lib/nhlGmDesk';
import { NHL_OPENING_RATINGS } from '@/data/nhlOpeningRatings';
import { keyedRng } from '@/lib/keyedRng';

type Clock = { season: number; round: number; champions: { season: number; team: string }[] };

function closeSeasons<L extends Clock, P extends { champion: string }>(
  league: L, rng: () => number, periods: number, before: number,
  play: (state: L, rng: () => number) => void, playoffs: (state: L, rng: () => number) => P,
  summer: (state: L, rng: () => number) => void,
): P {
  for (let finished = 0; ; finished++) {
    for (let round = 1; round <= periods; round++) {
      league.round = round;
      play(league, rng);
    }
    const result = playoffs(league, rng);
    league.champions.push({ season: league.season, team: result.champion });
    if (finished === before) return result;
    summer(league, rng);
  }
}

export function mlbMarketInjuryFixture() {
  const myTeam = 'ARI';
  const league: MlbLeague = { ...initMlbLeague(keyedRng('desk-availability:MLB:0')), inSeasonRatings: true };
  const postseason = closeSeasons(league, keyedRng('simulated-desk:MLB:0:ARI'), MLB_ROUNDS, 2,
    (state, rng) => { simMlbRound(state, myTeam, rng); mlbAiMoves(state, myTeam, rng); },
    runMlbPlayoffs, (state, rng) => mlbOffseason(state, rng, myTeam));
  const player = league.teams[myTeam].players.find(p => p.name === 'Gabriel Moreno')!;
  return { league, myTeam, player, postseason, gm: openMlbDesk(league, myTeam), summerSeed: 'desk-summer-availability:MLB:0:ARI:2' };
}

export function nhlMarketInjuryFixture() {
  const myTeam = 'CAR';
  const league: NhlLeague = { ...initNhlLeague(keyedRng('desk-availability:NHL:0'), NHL_OPENING_RATINGS), inSeasonRatings: true };
  const postseason = closeSeasons(league, keyedRng('simulated-desk:NHL:0:CAR'), NHL_FO_ROUNDS, 1,
    (state, rng) => { simNhlRound(state, myTeam, rng); nhlAiMoves(state, myTeam, rng); },
    runNhlFoPlayoffs, (state, rng) => nhlOffseason(state, rng, myTeam));
  const player = league.teams[myTeam].players.find(p => p.name === 'Nikolaj Ehlers')!;
  return { league, myTeam, player, postseason, gm: openNhlDesk(league, myTeam), summerSeed: 'desk-summer-availability:NHL:0:CAR:1' };
}
