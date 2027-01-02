import { keyedRng } from './keyedRng';
import { simulateNeutralFinal, type NeutralFinal } from './soccerCareerDomesticFinal';
import type { PlayedLeague } from './soccerCareerPlayedLeague';
import type { SeasonRecord, UCLKnockoutMatch, UCLResult } from './soccerCareerEngine';
import type { FirstStageResult, StageRow } from './soccerCareerContinental';
import { germanFinalField } from './soccerCareerGermanGroups';
import { germanGroupDrawYear } from './soccerBundesligaCalendar';

const key = (value: unknown) => Math.floor(keyedRng(JSON.stringify(value))() * 0x100000000).toString(36);

export function europeanFinalField(league: PlayedLeague, first?: FirstStageResult) {
  if (!first) return;
  return germanGroupDrawYear(league) ? germanFinalField(first, league) : first.stages?.[0]?.table;
}

// Draw the two finalists from the completed bracket. Neither gets a home edge.
// Use the same league-phase form measure as the other ties in the draw.
export function europeanKickoff(league: PlayedLeague, table: StageRow[] | undefined, opponent: string) {
  const groups = germanGroupDrawYear(league);
  if (league.league !== 'Bundesliga' || league.germanGroupStatus !== 'groups' || league.rounds.length !== 34
    || (!groups && league.year !== 2024 && league.year !== 2025)
    || !Array.isArray(table) || table.length !== (groups ? 32 : 36) || !opponent || opponent === league.club) return null;
  const ours = table.find(r => r?.club === league.club);
  const theirs = table.find(r => r?.club === opponent);
  if (!ours || !theirs) return null;
  const rating = (row: StageRow) => (row.pts - 12) / 12 + (row.gf - row.ga) / 32;
  const game: NeutralFinal = {
    v: 1, fixture: 'europe-final-' + key([league.edition, opponent]), year: league.year,
    ...(league.year === 2019 && { restart: true as const }),
    club: league.club, cup: 'Champions League', opponent, position: league.player.position,
    gap: Math.min(3, Math.max(-3, rating(ours) - rating(theirs))),
    goalShare: league.player.goalShare, assistShare: league.player.assistShare, calls: [],
  };
  return game;
}

export function playEuropeanFinal(league: PlayedLeague, table: StageRow[] | undefined, opponent: string, game: NeutralFinal) {
  const base = europeanKickoff(league, table, opponent);
  if (!base || !game || (Object.keys(base) as (keyof NeutralFinal)[]).some(k => k !== 'calls' && base[k] !== game[k])) return null;
  const played = simulateNeutralFinal(game, 'ucl');
  if (!played?.result) return null;
  const { final, mark, won } = played.result;
  const { match } = played.view;
  const kicks = played.view.duel?.result;
  const extra = match.goals.filter(g => g.minute > 90);
  const row: UCLKnockoutMatch = {
    opponent, round: 'Final', leg: 1, home: false, goalsFor: final.for, goalsAgainst: final.against,
    aggFor: final.for, aggAgainst: final.against, playerGoals: mark.scored, won,
    decidedBy: kicks ? 'penalties' : game.extra ? 'extraTime' : 'aggregate',
    ...(game.extra && { afterExtraTime: true, etFor: extra.filter(g => g.side === 'home').length,
      etAgainst: extra.filter(g => g.side === 'away').length }),
    ...(kicks && { pensFor: kicks.score[0], pensAgainst: kicks.score[1] }),
  };
  return { row, mark, game: played.result.game, view: played.view, seal: key(['europe-final-1', game, row, mark]) };
}

// Reconstruct from saved decisions only. The ordinary simulated final and the
// separate fifth-kick feature never inherit these live events.
export function readEuropeanFinal(season: SeasonRecord, run = season.clubCupRun) {
  const game = season.playedEuropeanFinal;
  const ledger = season.playedLeague;
  if (!game || !ledger || !run?.liveFinalSeal || run.finalKick !== undefined || run.cup !== 'ucl'
    || run.club !== season.club || run.seasonYear !== season.year || !Array.isArray(run.matches)
    || ledger.club !== season.club || ledger.year !== season.year || !Array.isArray(ledger.rounds) || !ledger.player) return null;
  const last = run.matches.at(-1);
  const stage = run.firstStage?.stages?.[0];
  if (!last || !stage || !Array.isArray(stage.games)) return null;
  const played = playEuropeanFinal(ledger, europeanFinalField(ledger, run.firstStage), last.opponent, game);
  if (!played || played.seal !== run.liveFinalSeal || played.row.won !== season.championsLeague
    || run.result !== (played.row.won ? 'Winner' : 'Final')
    || (Object.keys(played.row) as (keyof UCLKnockoutMatch)[]).some(k => played.row[k] !== last[k])) return null;
  const goals = [...stage.games, ...run.matches].reduce((sum, g) => sum + g?.playerGoals, 0);
  if (run.playerGoals !== goals || run.isTopScorer !== (goals > (run.leadingRivalGoals ?? Infinity))
    || !Number.isSafeInteger(run.playerAssists) || run.playerAssists! < played.mark.assists) return null;
  return played;
}
