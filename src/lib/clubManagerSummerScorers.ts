import { clubKeyOf } from '@/data/clubRivalries';
import {
  CLUB_WORLD_CUP_2025_GROUPS, simulateClubWorldCup2025, type clubWorldCup2025TeamCampaign,
} from './soccerClubWorldCup';
import { cupScorerRace, newCupScorerLedger, recordCupScorerRound, type CupScorerCredit } from './clubManagerCupScorers';

const clubs: string[] = Object.values(CLUB_WORLD_CUP_2025_GROUPS).flat();
type Tournament = ReturnType<typeof simulateClubWorldCup2025>;
type Fixture = Tournament['matches'][number];
type Campaign = NonNullable<ReturnType<typeof clubWorldCup2025TeamCampaign>>;

export interface WorldCupScorers {
  v: 1;
  seed: string;
  tiers: number[];
  names: [club: number, name: string, generated?: 1][];
  // Every goal has a slot, home first. -1 is an own goal, -2 is unknown.
  goals: number[][];
}

export type SummerCup = Campaign & { scorers?: WorldCupScorers };

export function finishScore(match: Fixture) {
  return {
    hg: match.homeGoals + (match.extraTime?.homeGoals ?? 0),
    ag: match.awayGoals + (match.extraTime?.awayGoals ?? 0),
  };
}

/** Capture the draw, club levels and goal credits at the final whistle.
 * Future transfers, retirements and new squads must not change this screen. */
export function worldGoalBook(
  seed: string, tiers: ReadonlyMap<string, number>, tournament: Tournament,
  credits: (match: Fixture, index: number) => CupScorerCredit[] | null,
): WorldCupScorers | undefined {
  const names: WorldCupScorers['names'] = [];
  const ids = new Map<string, number>();
  const levels = clubs.map(club => tiers.get(club)!);
  if (!levels.every(level => Number.isInteger(level) && level >= 1 && level <= 4)) return;
  const goals = tournament.matches.map((match, index) => {
    const { hg, ag } = finishScore(match);
    const list = credits(match, index);
    return Array.from({ length: hg + ag }, (_, n) => {
      const entry = list?.[n];
      if (entry === 'own-goal') return -1;
      const club = n < hg ? match.home : match.away;
      if (!entry || clubKeyOf(entry.club) !== clubKeyOf(club)) return -2;
      const key = club + '|' + entry.id;
      const old = ids.get(key);
      if (old !== undefined) return names[old][1] === entry.name ? old : -2;
      const slot = names.length;
      ids.set(key, slot);
      names.push(entry.generated ? [clubs.indexOf(club), entry.name, 1] : [clubs.indexOf(club), entry.name]);
      return slot;
    });
  });
  return { v: 1, seed, tiers: levels, names, goals };
}

function fixtureMatches(a: Fixture, b: Fixture) {
  return a && a.home === b.home && a.away === b.away && a.group === b.group && a.stage === b.stage
    && a.homeGoals === b.homeGoals && a.awayGoals === b.awayGoals && a.winner === b.winner
    && a.extraTime?.homeGoals === b.extraTime?.homeGoals && a.extraTime?.awayGoals === b.extraTime?.awayGoals
    && a.penalties === b.penalties;
}

export function summerScorers(cup: SummerCup) {
  const book = cup.scorers;
  if (cup.edition !== 2025 || book?.v !== 1 || typeof book.seed !== 'string' || book.seed.length > 256
    || !Array.isArray(book.tiers) || book.tiers.length !== clubs.length
    || !book.tiers.every(level => Number.isInteger(level) && level >= 1 && level <= 4)
    || !Array.isArray(book.goals) || book.goals.length !== 63 || !Array.isArray(book.names)
    || book.names.length > 1000 || !Array.isArray(cup.matches) || !clubs.includes(cup.club)) return;
  const fixtureList = simulateClubWorldCup2025(book.seed, club => book.tiers[clubs.indexOf(club)]);
  const mine = fixtureList.matches.filter(match => match.home === cup.club || match.away === cup.club);
  const table = fixtureList.tables[cup.group];
  if (!Array.isArray(table) || !Array.isArray(cup.table) || table.length !== cup.table.length ||
    table.some(({ club, played, points, gf, ga }, i) => {
      const row = cup.table[i];
      return !row || club !== row.club || played !== row.played || points !== row.points || gf !== row.gf || ga !== row.ga;
    })) return;
  if (mine.length !== cup.matches.length || fixtureList.champion !== cup.champion || mine[0].group !== cup.group
    || cup.result !== (cup.champion === cup.club ? 'Winner' : mine.at(-1)!.stage)
    || mine.some((match, i) => !fixtureMatches(cup.matches[i], match))) return;
  const seen = new Set<number>();
  let ledger = newCupScorerLedger();
  const fixtures: { match: Fixture; credits: CupScorerCredit[] }[] = [];
  for (const [i, match] of fixtureList.matches.entries()) {
    const { hg, ag } = finishScore(match);
    const ids = book.goals[i];
    if (!Array.isArray(ids) || ids.length !== hg + ag) return;
    const credits: CupScorerCredit[] = [];
    for (const [n, id] of ids.entries()) {
      if (id === -1 || id === -2) {
        credits.push(id === -1 ? 'own-goal' : null);
        continue;
      }
      if (!Number.isInteger(id) || id < 0 || id >= book.names.length) return;
      const item = book.names[id];
      if (!Array.isArray(item) || !(item.length === 2 || (item.length === 3 && item[2] === 1))
        || !Number.isInteger(item[0]) || clubs[item[0]] !== (n < hg ? match.home : match.away)
        || typeof item[1] !== 'string' || !item[1].trim()) return;
      seen.add(id);
      credits.push({ id: String(id), club: clubs[item[0]], name: item[1], ...(item[2] ? { generated: true as const } : {}) });
    }
    fixtures.push({ match, credits });
    ledger = recordCupScorerRound(ledger, i, credits);
  }
  if (seen.size !== book.names.length) return;
  return { race: cupScorerRace(ledger, fixtures.length, true), fixtures };
}
