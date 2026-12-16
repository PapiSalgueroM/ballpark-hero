import type { YouthWorldCupId, YouthWorldCupStage } from '@/data/soccerYouthWorldCup2025';
import { keyedRng } from '@/lib/keyedRng';
import { eligibleYouthWorldCups, findYouthWorldCupEdition, readYouthWorldCupEntry, youthWorldCupEditionCount, youthWorldCupGroupFixtures } from '@/lib/soccerYouthWorldCup';
import { drawHistoricalYouthWorldCupKnockout, drawYouthWorldCupKnockout2025 } from '@/lib/soccerYouthWorldCupKnockout';
import { drawU17WorldCupKnockout } from '@/lib/soccerYouthWorldCupU17Knockout';
import { settleYouthWorldCupGroups } from '@/lib/soccerYouthWorldCupStandings';
import type { CareerState } from '@/lib/soccerCareerEngine';

const tactics = ['balanced', 'attack', 'defend'] as const;
export type YouthTactic = typeof tactics[number];
type Fixture = ReturnType<typeof youthWorldCupGroupFixtures>[number];
type YouthEntry = NonNullable<ReturnType<typeof readYouthWorldCupEntry>>;
type YouthCareer = Pick<CareerState, 'playedMatchArchive' | 'playerName' | 'nationality' | 'position' | 'overall' | 'phase' | 'seasons'>;
type KnockoutStage = Exclude<YouthWorldCupStage, 'group'>;
type KnockoutFixture = NonNullable<ReturnType<typeof drawYouthWorldCupKnockout2025> | ReturnType<typeof drawU17WorldCupKnockout>>[number];
type KnockoutWinners = Readonly<Partial<Record<number, string>>>;
const knockoutStages: KnockoutStage[] = ['round-of-32', 'round-of-16', 'quarterfinal', 'semifinal', 'third-place', 'final'];

export interface YouthInternationalResult {
  id: string;
  homeGoals: number;
  awayGoals: number;
  homeConduct: number;
  awayConduct: number;
  playerGoals?: number;
}

export interface YouthInternationalRun {
  v: 1;
  editionId: YouthWorldCupId;
  nationality: string;
  birthYear: number;
  rounds: { tactic: YouthTactic; results: YouthInternationalResult[] }[];
  lotOrder?: string[];
  knockout?: { stage: KnockoutStage; tactic: YouthTactic; results: YouthKnockoutResult[] }[];
}

export interface YouthKnockoutResult extends Omit<YouthInternationalResult, 'homeConduct' | 'awayConduct'> {
  number: number;
  homeRegulation: number;
  awayRegulation: number;
  homePenalties?: number;
  awayPenalties?: number;
  extraTime?: true;
}

function cohort(career: YouthCareer) {
  const first = career.seasons[0];
  return first && Number.isSafeInteger(first.year) && Number.isSafeInteger(first.age) ? first.year - first.age : null;
}

function scoreRound(entry: YouthEntry, career: YouthCareer, round: number, tactic: YouthTactic) {
  const identity = career.playedMatchArchive?.worldId ?? JSON.stringify([career.playerName, entry.nationality, entry.birthYear]);
  return youthWorldCupGroupFixtures(entry.edition).filter(fixture => fixture.round === round).map(fixture => {
    const homePlayer = fixture.home === entry.nationality;
    const awayPlayer = fixture.away === entry.nationality;
    const random = keyedRng(`${identity}|${fixture.id}`);
    const goals = (ownsPlayer: boolean, facesPlayer: boolean) => {
      const attacking = tactic === 'attack' ? (ownsPlayer ? 0.5 : 0.3) : 0;
      const defending = tactic === 'defend' ? (ownsPlayer ? -0.25 : -0.4) : 0;
      const effect = ownsPlayer || facesPlayer ? attacking + defending : 0;
      return Math.max(0, Math.min(7, Math.floor(random() * random() * 6 + effect + 0.3)));
    };
    const result: YouthInternationalResult = {
      id: fixture.id, homeGoals: goals(homePlayer, awayPlayer), awayGoals: goals(awayPlayer, homePlayer),
      homeConduct: Math.floor(random() * 5), awayConduct: Math.floor(random() * 5),
    };
    if (homePlayer || awayPlayer) {
      const teamGoals = homePlayer ? result.homeGoals : result.awayGoals;
      const forward = ['ST', 'CF', 'LW', 'RW'].includes(career.position);
      const chance = career.position === 'GK' ? 0 : (forward ? 0.34 : 0.12) + Math.max(-0.08, Math.min(0.18, (career.overall - 55) / 100));
      result.playerGoals = Array.from({ length: teamGoals }, () => random() < chance).filter(Boolean).length;
    }
    return result;
  });
}

function score(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max;
}

function readResult(result: YouthInternationalResult, fixture: Fixture, nationality: string) {
  if (!result || result.id !== fixture.id || !score(result.homeGoals, 7) || !score(result.awayGoals, 7)
    || !score(result.homeConduct, 4) || !score(result.awayConduct, 4)) return false;
  if (fixture.home === nationality) return score(result.playerGoals, result.homeGoals);
  if (fixture.away === nationality) return score(result.playerGoals, result.awayGoals);
  return result.playerGoals === undefined;
}

export function youthInternationalStandings(run: YouthInternationalRun) {
  return run.rounds.length === 3
    ? settleYouthWorldCupGroups(run.editionId, run.rounds.flatMap(round => round.results), run.lotOrder)
    : null;
}

function knockoutWinner(result: YouthKnockoutResult, fixture: KnockoutFixture) {
  const home = result.homePenalties ?? result.homeGoals;
  const away = result.awayPenalties ?? result.awayGoals;
  return home > away ? fixture.home : fixture.away;
}

function needsExtraTime(fixture: KnockoutFixture, edition: YouthEntry['edition'], home: number, away: number) {
  const tie = ('tie' in fixture ? fixture.tie : undefined) ?? edition.knockoutTie;
  return home === away && tie === 'extra-time-then-penalties';
}

function knockoutFixtures(run: YouthInternationalRun) {
  const group = youthInternationalStandings(run);
  const edition = findYouthWorldCupEdition(run.editionId);
  if (!group || !edition) return null;
  const draw = (winners: KnockoutWinners): readonly KnockoutFixture[] | null => {
    if (group.editionId === 'u17-2025' || group.editionId === 'u17-2026') return drawU17WorldCupKnockout(group, winners);
    if (group.editionId === 'u17-2011' || group.editionId === 'u20-2011' || group.editionId === 'u20-2013' || group.editionId === 'u17-2013'
      || group.editionId === 'u20-2015' || group.editionId === 'u17-2015' || group.editionId === 'u20-2017' || group.editionId === 'u17-2017'
      || group.editionId === 'u20-2019' || group.editionId === 'u17-2019' || group.editionId === 'u20-2023' || group.editionId === 'u17-2023') {
      return drawHistoricalYouthWorldCupKnockout(group.editionId, group.groupFinishes, group.bestThirdGroups, winners);
    }
    return drawYouthWorldCupKnockout2025(group.editionId, group.groupFinishes, group.bestThirdGroups, winners);
  };
  const winners: Partial<Record<number, string>> = {};
  let fixtures = draw(winners);
  for (const round of run.knockout ?? []) {
    if (!fixtures || !round || !tactics.includes(round.tactic)) return null;
    const expected = nextKnockoutFixtures(fixtures, winners);
    if (!expected.length || round.stage !== expected[0].stage
      || !Array.isArray(round.results) || round.results.length !== expected.length) return null;
    for (const [index, fixture] of expected.entries()) {
      const result = round.results[index];
      if (!result || result.number !== fixture.number || result.id !== fixture.id || !score(result.homeGoals, 8) || !score(result.awayGoals, 8)) return null;
      if (!score(result.homeRegulation, 7) || !score(result.awayRegulation, 7)) return null;
      const extraTime = needsExtraTime(fixture, edition, result.homeRegulation, result.awayRegulation);
      if (result.extraTime !== (extraTime ? true : undefined)
        || result.homeGoals < result.homeRegulation || result.homeGoals > result.homeRegulation + Number(extraTime)
        || result.awayGoals < result.awayRegulation || result.awayGoals > result.awayRegulation + Number(extraTime)) return null;
      if (result.homeGoals === result.awayGoals) {
        if (!score(result.homePenalties, 5) || !score(result.awayPenalties, 5) || result.homePenalties === result.awayPenalties) return null;
      } else if (result.homePenalties !== undefined || result.awayPenalties !== undefined) return null;
      const ownGoals = fixture.home === run.nationality ? result.homeGoals : fixture.away === run.nationality ? result.awayGoals : null;
      if (ownGoals === null ? result.playerGoals !== undefined : !score(result.playerGoals, ownGoals)) return null;
      winners[fixture.number] = knockoutWinner(result, fixture);
    }
    fixtures = draw(winners);
  }
  return fixtures ? { fixtures, winners } : null;
}

function nextKnockoutFixtures(fixtures: readonly KnockoutFixture[], winners: KnockoutWinners) {
  const stage = knockoutStages.find(stage => fixtures.some(fixture => fixture.stage === stage && !winners[fixture.number]));
  return fixtures.filter(fixture => fixture.stage === stage && !winners[fixture.number])
    .sort((a, b) => a.date.localeCompare(b.date) || a.number - b.number);
}

export function youthKnockoutProgress(run: YouthInternationalRun) {
  const book = knockoutFixtures(run);
  if (!book) return null;
  return {
    next: nextKnockoutFixtures(book.fixtures, book.winners),
    played: book.fixtures.flatMap(fixture => {
      const result = run.knockout?.flatMap(round => round.results).find(row => row.id === fixture.id);
      return result ? [{ fixture, result, winner: book.winners[fixture.number] }] : [];
    }),
    winner: book.fixtures.flatMap(fixture => fixture.stage === 'final' && book.winners[fixture.number] ? [book.winners[fixture.number]!] : [])[0],
  };
}

export function readYouthInternationalRuns(career: YouthCareer, saved: unknown): YouthInternationalRun[] | null {
  if (saved === undefined) return [];
  if (!Array.isArray(saved) || saved.length > youthWorldCupEditionCount) return null;
  const birthYear = cohort(career);
  if (birthYear === null) return null;
  const seen = new Set<YouthWorldCupId>();
  let finishedThrough = '';
  let priorRun: YouthInternationalRun | undefined;
  for (const run of saved as YouthInternationalRun[]) {
    const entry = readYouthWorldCupEntry(run);
    const eligible = entry && eligibleYouthWorldCups(entry.edition.year, career.nationality, birthYear)
      .find(option => option.edition.id === entry.edition.id);
    if (!entry || entry.nationality !== eligible?.nationality || run.birthYear !== birthYear || run.v !== 1 || seen.has(run.editionId)
      || !Array.isArray(run.rounds) || run.rounds.length < 1 || run.rounds.length > 3) return null;
    if (entry.edition.calendar[0].from <= finishedThrough || !career.seasons.some(season => season.year === entry.edition.year)) return null;
    if (entry.edition.requiresFirstYouthFinals && priorRun) return null;
    if (priorRun && findYouthWorldCupEdition(priorRun.editionId)?.year === entry.edition.year
      && !youthKnockoutProgress(priorRun)?.winner) return null;
    const fixtures = youthWorldCupGroupFixtures(entry.edition);
    for (const [index, round] of run.rounds.entries()) {
      const expected = fixtures.filter(fixture => fixture.round === index + 1);
      if (!round || !tactics.includes(round.tactic) || !Array.isArray(round.results) || round.results.length !== expected.length
        || !round.results.every((result, i) => readResult(result, expected[i], entry.nationality))) return null;
    }
    if (run.lotOrder !== undefined) {
      const teams = new Set(entry.edition.groups.flatMap(group => [...group.teams]));
      if (run.rounds.length !== 3 || !Array.isArray(run.lotOrder) || run.lotOrder.length !== teams.size
        || new Set(run.lotOrder).size !== teams.size || !run.lotOrder.every(nation => teams.has(nation))) return null;
    }
    if (run.rounds.length === 3 && !youthInternationalStandings(run)) return null;
    if (run.knockout !== undefined && (!Array.isArray(run.knockout) || !knockoutFixtures(run))) return null;
    finishedThrough = entry.edition.calendar.at(-1)!.through;
    priorRun = run;
    seen.add(run.editionId);
  }
  return saved as YouthInternationalRun[];
}

export function youthInternationalOptions(career: YouthCareer) {
  const birthYear = cohort(career);
  const current = career.seasons.at(-1);
  if (birthYear === null || !current || !['youth', 'playing'].includes(career.phase)) return [];
  return eligibleYouthWorldCups(current.year, career.nationality, birthYear);
}

export function youthRoundAvailable(entry: YouthEntry, runs: YouthInternationalRun[]) {
  return !runs.some(run => {
    const started = readYouthWorldCupEntry(run);
    if (!started || started.edition.id === entry.edition.id) return false;
    return started.edition.calendar[0].from > entry.edition.calendar[0].from
      || entry.edition.requiresFirstYouthFinals === true
      || (started.edition.year === entry.edition.year && !youthKnockoutProgress(run)?.winner);
  });
}

export function playYouthInternationalRound(career: YouthCareer, saved: unknown, id: YouthWorldCupId, round: number, tactic: YouthTactic) {
  const past = readYouthInternationalRuns(career, saved);
  const entry = youthInternationalOptions(career).find(option => option.edition.id === id);
  if (!past || !entry || !tactics.includes(tactic)) return null;
  const prior = past.find(run => run.editionId === id);
  if (round < 1 || round > 3 || round !== (prior?.rounds.length ?? 0) + 1) return null;
  if (!youthRoundAvailable(entry, past)) return null;
  const updated: YouthInternationalRun = {
    v: 1, editionId: id, nationality: entry.nationality, birthYear: entry.birthYear,
    rounds: [...(prior?.rounds ?? []), { tactic, results: scoreRound(entry, career, round, tactic) }],
  };
  if (round === 3 && !youthInternationalStandings(updated)) {
    const random = keyedRng(JSON.stringify([career.playedMatchArchive?.worldId, career.playerName, id, 'official-lots']));
    const teams = entry.edition.groups.flatMap(group => [...group.teams]);
    const lots = teams.map(nation => ({ nation, draw: random() }));
    updated.lotOrder = lots.sort((a, b) => a.draw - b.draw).map(draw => draw.nation);
    if (!youthInternationalStandings(updated)) return null;
  }
  return prior ? past.map(run => run.editionId === id ? updated : run) : [...past, updated];
}

export function playYouthInternationalKnockout(career: YouthCareer, saved: unknown, id: YouthWorldCupId,
  stage: KnockoutStage, tactic: YouthTactic) {
  const past = readYouthInternationalRuns(career, saved);
  const entry = youthInternationalOptions(career).find(option => option.edition.id === id);
  const run = past?.find(run => run.editionId === id);
  if (!past || !entry || !run || !tactics.includes(tactic) || !youthRoundAvailable(entry, past)) return null;
  const progress = youthKnockoutProgress(run);
  if (!progress?.next.length || progress.next[0].stage !== stage) return null;
  const identity = career.playedMatchArchive?.worldId ?? JSON.stringify([career.playerName, run.nationality, run.birthYear]);
  const results = progress.next.map(fixture => {
    const random = keyedRng(`${identity}|${fixture.id}`);
    const home = fixture.home === run.nationality;
    const away = fixture.away === run.nationality;
    const tacticSwing = home || away ? (tactic === 'attack' ? 0.4 : tactic === 'defend' ? -0.4 : 0) : 0;
    const homeRegulation = Math.max(0, Math.floor(random() * random() * 6 + (home ? tacticSwing : away ? tacticSwing / 2 : 0) + 0.25));
    const awayRegulation = Math.max(0, Math.floor(random() * random() * 6 + (away ? tacticSwing : home ? tacticSwing / 2 : 0) + 0.25));
    const result: YouthKnockoutResult = {
      id: fixture.id, number: fixture.number, homeRegulation, awayRegulation,
      homeGoals: homeRegulation, awayGoals: awayRegulation,
    };
    if (needsExtraTime(fixture, entry.edition, result.homeGoals, result.awayGoals)) {
      result.extraTime = true;
      if (random() < 0.35) result.homeGoals += 1;
      if (random() < 0.35) result.awayGoals += 1;
    }
    if (result.homeGoals === result.awayGoals) {
      const homeWins = random() < 0.5;
      result.homePenalties = homeWins ? 5 : 4;
      result.awayPenalties = homeWins ? 4 : 5;
    }
    if (home || away) {
      const teamGoals = home ? result.homeGoals : result.awayGoals;
      result.playerGoals = career.position === 'GK' ? 0 : Array.from({ length: teamGoals }, () => random() < 0.25).filter(Boolean).length;
    }
    return result;
  });
  const updated = { ...run, knockout: [...(run.knockout ?? []), { stage, tactic, results }] };
  return past.map(item => item === run ? updated : item);
}
