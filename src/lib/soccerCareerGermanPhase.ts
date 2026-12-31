import { germanPhaseDraws, phaseSlot, type LeaguePhaseDraw } from './soccerBundesligaCalendar';
import { knockoutPath, validKnockoutRoute } from './soccerCareerGermanKnockout';
import { verifiedContinentalFinalKick } from './soccerCareerContinentalShootout';
import { leaguePhaseFootnote, leaguePhaseZone, sortedLeaguePhaseTable } from './uclLeaguePhase';
import {
  emptyRow, gauss, OPPONENT_SPREAD, playMatch, record,
  type FirstStageResult, type GroupScoreChange, type GroupSnapshot, type Rng, type StageGame, type StageRow,
} from './soccerCareerContinental';
import { fourthDraws, leaguePathView, type LeaguePath } from './soccerEuropeanQualifying';
import type { UCLResult } from './soccerCareerEngine';

type PhaseDraw = Pick<LeaguePhaseDraw, 'clubs' | 'rounds'>;

// Re-seed after both playoff winners are known. Apply each substitution
// once, so a changed top three can even include the historical fourth.
export function frenchPhaseDraw(path: LeaguePath): PhaseDraw | undefined {
  const direct = path.frenchDirect;
  const edition = fourthDraws[path.year];
  const archive = germanPhaseDraws[path.year];
  if (!direct || !edition || !archive) return;
  const route = leaguePathView(path, true);
  const other = route.winners.find(name => name !== path.club);
  const delta = other && edition.phase[other];
  if (!route.through || !delta) return;
  const french = path.year === 2024 ? ['Paris Saint-Germain', 'AS Monaco', 'Brest', 'Lille']
    : ['Paris Saint-Germain', 'Marseille', 'AS Monaco', 'Nice'];
  const places = [...direct, path.club];
  const clubs = archive.clubs.map(slot => {
    const team = delta[slot] ?? slot;
    return places[french.indexOf(team)] ?? team;
  });
  const changes = new Map(edition.games.map(([day, home, away]) => [day * clubs.length + home, away]));
  const rounds = archive.rounds.map((games, day) => games.map(([home, away]) =>
    [home, changes.get(day * clubs.length + home) ?? away]));
  return { clubs, rounds };
}

// Substitute the qualifier in all 144 fixtures to preserve every home and away split.
function field(archive: LeaguePhaseDraw, archivedClub: string, club: string) {
  const slot = phaseSlot(archive, archivedClub);
  return archive.clubs.map(c => c === slot ? club : c);
}

// Sort only at the requested cutoff and the final whistle. Later results
// must never contribute to the live opponents' points or away-goal totals.
function standings(archive: PhaseDraw, names: string[], club: string, scores: number[], snapshot?: GroupSnapshot) {
  const rows = names.map(emptyRow);
  const pairs: Record<string, [number, number]> = {};
  const games: StageGame[] = [];
  let cursor = 0;
  if (snapshot?.through === 0) snapshot.table = sortedLeaguePhaseTable(rows).map(row => ({ ...row }));
  for (const [index, round] of archive.rounds.entries()) {
    const matchday = index + 1;
    for (const [h, a] of round) {
      const home = names[h], away = names[a];
      const hg = scores[cursor++], ag = scores[cursor++];
      record(rows, h, a, hg, ag, 3);
      pairs[home + '|' + away] = [hg, ag];
      if (home === club || away === club) {
        const own = home === club;
        games.push({ matchday, opponent: own ? away : home, home: own,
          goalsFor: own ? hg : ag, goalsAgainst: own ? ag : hg, playerGoals: 0 });
      } else if (snapshot && matchday <= snapshot.through) {
        snapshot.results.push({ home, away, homeGoals: hg, awayGoals: ag });
      }
    }
    if (snapshot?.through === matchday) {
      snapshot.table = sortedLeaguePhaseTable(rows, pairs).map(row => ({ ...row }));
    }
  }
  const table = sortedLeaguePhaseTable(rows, pairs);
  const position = table.findIndex(row => row.club === club) + 1;
  const cutoffs = { direct: table[7].pts, playoff: table[23].pts };
  return { table, games, position, cutoffs };
}

export function playGermanPhase(year: number, archivedClub: string, club: string, seed: number, strength: number,
  rng: Rng, playerGoals: (goals: number) => number, snapshot?: GroupSnapshot, change?: GroupScoreChange) {
  const archive = germanPhaseDraws[year]!;
  return playDrawnPhase({ clubs: field(archive, archivedClub, club), rounds: archive.rounds },
    club, seed, strength, rng, playerGoals, snapshot, change);
}

export function playDrawnPhase(archive: PhaseDraw, club: string, seed: number, strength: number,
  rng: Rng, playerGoals: (goals: number) => number, snapshot?: GroupSnapshot, change?: GroupScoreChange) {
  const names = archive.clubs;
  const ratings = names.map(name => name === club ? strength : gauss(rng) * OPPONENT_SPREAD);
  const leagueScores: number[] = [];
  // Use the same 144 base scores either way. Only the selected match
  // changes, before the standings, player credits and knockout draw are read.
  for (const [index, round] of archive.rounds.entries()) {
    for (const [h, a] of round) {
      const score = playMatch(ratings[h], ratings[a], rng);
      const home = names[h] === club;
      leagueScores.push(...(change && (home || names[a] === club) ? change(index + 1, home, score) : score));
    }
  }
  const { table, games, position, cutoffs } = standings(archive, names, club, leagueScores, snapshot);
  for (const game of games) game.playerGoals = Math.min(game.goalsFor, playerGoals(game.goalsFor));
  const zone = leaguePhaseZone(position);
  const stage: FirstStageResult = {
    kind: 'leaguePhase', through: zone === 'r16', playoff: zone === 'playoff',
    stages: [{ label: 'League phase', position, of: names.length, myRow: table[position - 1],
      games, table, leagueScores, cutoffs, footnote: leaguePhaseFootnote() }],
  };
  const path: ReturnType<typeof knockoutPath> = zone === 'out' ? {} : knockoutPath(table, club, seed);
  return { stage, path };
}

export function validGermanPhase(run: UCLResult, year: number, archivedClub: string, club: string, seed: number) {
  const archive = germanPhaseDraws[year];
  return !!archive && validDrawnPhase(run, year, club, seed,
    { clubs: field(archive, archivedClub, club), rounds: archive.rounds });
}

export function validDrawnPhase(run: UCLResult, year: number, club: string, seed: number, archive: PhaseDraw) {
  const first = run.firstStage;
  if (!run.qualified || run.club !== club || run.seasonYear !== year || first?.kind !== 'leaguePhase'
    || !Array.isArray(first.stages) || first.stages.length !== 1 || !Array.isArray(run.matches)) return false;
  const stage = first.stages[0];
  const scores = stage?.leagueScores;
  if (!Array.isArray(scores) || scores.length !== 288 || scores.some(n => !Number.isSafeInteger(n) || n < 0 || n > 99)
    || stage.label !== 'League phase' || stage.of !== 36 || !Array.isArray(stage.table) || stage.table.length !== 36
    || !Array.isArray(stage.games) || stage.games.length !== 8) return false;
  const { table, games, position, cutoffs } = standings(archive, archive.clubs, club, scores);
  const zone = leaguePhaseZone(position);
  const equals = (row: StageRow, stored?: StageRow) => !!stored && row.club === stored.club && row.w === stored.w
    && row.d === stored.d && row.l === stored.l && row.gf === stored.gf && row.ga === stored.ga && row.pts === stored.pts;
  if (stage.position !== position || !equals(table[position - 1], stage.myRow)
    || !table.every((row, i) => equals(row, stage.table?.[i]))
    || first.through !== (zone === 'r16') || first.playoff !== (zone === 'playoff')
    || stage.cutoffs?.direct !== cutoffs.direct || stage.cutoffs.playoff !== cutoffs.playoff) return false;
  for (const [i, game] of games.entries()) {
    const saved = stage.games[i];
    if (saved?.matchday !== game.matchday || saved.opponent !== game.opponent || saved.home !== game.home
      || saved.goalsFor !== game.goalsFor || saved.goalsAgainst !== game.goalsAgainst
      || !Number.isSafeInteger(saved.playerGoals) || saved.playerGoals < 0 || saved.playerGoals > game.goalsFor) return false;
  }
  if (run.finalKick !== undefined && !verifiedContinentalFinalKick(run, year, club)) return false;
  if (zone === 'out') return run.matches.length === 0 && run.result === 'League Phase';
  return validKnockoutRoute(run, knockoutPath(table, club, seed), zone === 'playoff');
}
