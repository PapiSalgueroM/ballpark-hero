import { keyedRng } from './keyedRng';
import { shuffled } from './keyedShuffle';
import { playerMatchStats, poissonGoals, type PlayerForm } from './soccerInternational';
import { clubKeyOf } from '../data/clubRivalries';
import { CLUB_WORLD_CUP_2025_SCHEDULE, readClubWorldCup2025Schedule, type ClubWorldCup2025Schedule } from '../data/clubWorldCup2025Schedule';

// The final draw includes LAFC after the qualification playoff. Auckland City and Auckland FC are separate clubs.
// https://www.fifa.com/en/tournaments/mens/club-world-cup/usa-2025/articles/teams-dates-venue-groups-draw-matches-tickets
// https://www.skysports.com/football/news/11095/13270883/club-world-cup-2025-fixtures-uk-kick-off-times-chelsea-man-city-schedule-and-final-date
export const CLUB_WORLD_CUP_2025_GROUPS = {
  A: ['Palmeiras', 'Porto', 'Al Ahly', 'Inter Miami'],
  B: ['PSG', 'Atletico Madrid', 'Botafogo', 'Seattle Sounders'],
  C: ['Bayern Munich', 'Auckland City', 'Boca Juniors', 'Benfica'],
  D: ['Flamengo', 'Esperance', 'Chelsea', 'LAFC'],
  E: ['River Plate', 'Urawa Red Diamonds', 'Monterrey', 'Inter Milan'],
  F: ['Fluminense', 'Dortmund', 'Ulsan HD', 'Mamelodi Sundowns'],
  G: ['Man City', 'Wydad Casablanca', 'Al Ain', 'Juventus'],
  H: ['Real Madrid', 'Al Hilal', 'Pachuca', 'Red Bull Salzburg'],
} as const;

type Group = keyof typeof CLUB_WORLD_CUP_2025_GROUPS;
type GroupSlot = 0 | 1 | 2 | 3;

// Match numbers 1 to 48, recorded as [group, home slot, away slot] in the draw above.
const CLUB_WORLD_CUP_2025_GROUP_FIXTURES: readonly (readonly [Group, GroupSlot, GroupSlot])[] = [
  ['A', 2, 3], ['C', 0, 1], ['B', 0, 1], ['A', 0, 1],
  ['B', 2, 3], ['D', 2, 3], ['C', 2, 3], ['D', 0, 1],
  ['F', 0, 1], ['E', 0, 1], ['F', 2, 3], ['E', 2, 3],
  ['G', 0, 1], ['H', 0, 1], ['H', 2, 3], ['G', 2, 3],
  ['A', 0, 2], ['A', 3, 1], ['B', 3, 1], ['B', 0, 2],
  ['C', 3, 1], ['D', 0, 2], ['D', 3, 1], ['C', 0, 2],
  ['F', 3, 1], ['E', 3, 1], ['F', 0, 2], ['E', 0, 2],
  ['G', 3, 1], ['H', 0, 2], ['H', 3, 1], ['G', 0, 2],
  ['B', 3, 0], ['B', 1, 2], ['A', 3, 0], ['A', 1, 2],
  ['C', 1, 2], ['C', 3, 0], ['D', 3, 0], ['D', 1, 2],
  ['F', 1, 2], ['F', 3, 0], ['E', 3, 0], ['E', 1, 2],
  ['G', 3, 0], ['G', 1, 2], ['H', 1, 2], ['H', 3, 0],
];

type Stage = 'Group' | 'Round of 16' | 'Quarterfinal' | 'Semifinal' | 'Final';
type Score = { homeGoals: number; awayGoals: number };
type GroupRow = { club: string; played: number; points: number; gf: number; ga: number };
type Match = Score & { home: string; away: string; stage: Stage; group?: Group; extraTime?: Score; penalties?: string; winner?: string; schedule?: ClubWorldCup2025Schedule };
type PlayerMatch = ReturnType<typeof playerMatchStats> & { cleanSheet: boolean };
type SeasonStats = { apps: number; goals: number; assists: number; cleanSheets: number; rating: number };

export interface ClubWorldCupCampaign {
  edition: 2025;
  club: string;
  group: Group;
  table: GroupRow[];
  qualificationDraw?: string[];
  otherGroupMatches?: Match[];
  otherKnockoutMatches?: Match[];
  matches: (Match & { player?: PlayerMatch })[];
  result: Stage | 'Winner';
  champion: string;
  apps: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  annualRating?: number;
}

// The numbered 2025 tournament bracket. Each later slot refers to the two earlier winners.
type KnockoutSlot =
  | { stage: 'Round of 16'; groups: readonly [Group, Group] }
  | { stage: 'Quarterfinal' | 'Semifinal' | 'Final'; previous: readonly [number, number] };
const FIRST_KNOCKOUT_MATCH = 49;
const KNOCKOUT_SLOTS: readonly KnockoutSlot[] = [
  { stage: 'Round of 16', groups: ['A', 'B'] },
  { stage: 'Round of 16', groups: ['C', 'D'] },
  { stage: 'Round of 16', groups: ['B', 'A'] },
  { stage: 'Round of 16', groups: ['D', 'C'] },
  { stage: 'Round of 16', groups: ['E', 'F'] },
  { stage: 'Round of 16', groups: ['G', 'H'] },
  { stage: 'Round of 16', groups: ['H', 'G'] },
  { stage: 'Round of 16', groups: ['F', 'E'] },
  { stage: 'Quarterfinal', previous: [53, 54] },
  { stage: 'Quarterfinal', previous: [49, 50] },
  { stage: 'Quarterfinal', previous: [51, 52] },
  { stage: 'Quarterfinal', previous: [55, 56] },
  { stage: 'Semifinal', previous: [57, 58] },
  { stage: 'Semifinal', previous: [59, 60] },
  { stage: 'Final', previous: [61, 62] },
];
const WORLD_CUP_CLUBS = new Set<string>(Object.values(CLUB_WORLD_CUP_2025_GROUPS).flat());
const isScore = (value: number) => Number.isSafeInteger(value) && value >= 0;

function groupTotals(clubs: readonly string[], matches: readonly Match[]) {
  const members = new Set(clubs);
  return new Map(clubs.map(club => {
    const row: GroupRow = { club, played: 0, points: 0, gf: 0, ga: 0 };
    for (const match of matches) {
      const isHome = match.home === club;
      if (!isHome && match.away !== club || !members.has(isHome ? match.away : match.home)) continue;
      const forGoals = isHome ? match.homeGoals : match.awayGoals;
      const against = isHome ? match.awayGoals : match.homeGoals;
      row.played++;
      row.points += forGoals > against ? 3 : forGoals === against ? 1 : 0;
      row.gf += forGoals;
      row.ga += against;
    }
    return [club, row];
  }));
}

const goalsOrder = (a: GroupRow, b: GroupRow) => (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf;
const tableOrder = (a: GroupRow, b: GroupRow) => b.points - a.points || goalsOrder(a, b);

function splitTies(rows: GroupRow[], compare: (a: GroupRow, b: GroupRow) => number) {
  const ties: GroupRow[][] = [];
  for (const row of rows.sort(compare)) {
    const last = ties.at(-1);
    if (last && compare(last[0], row) === 0) last.push(row);
    else ties.push([row]);
  }
  return ties;
}

// Repeat head-to-head for smaller tied subsets. The simulation uses lots after its sporting criteria.
// https://digitalhub.fifa.com/m/18848e4224efbd91/original/FCWC25_Regulations_EN.pdf#page=23
function rankGroup(overall: readonly GroupRow[], matches: readonly Match[], seed?: string) {
  const drawTies: GroupRow[][] = [];
  const rankTied = (rows: GroupRow[]): GroupRow[] => {
    if (rows.length < 2) return rows;
    const mini = groupTotals(rows.map(row => row.club), matches);
    const ties = splitTies(rows, (a, b) => tableOrder(mini.get(a.club)!, mini.get(b.club)!));
    if (ties.length > 1) return ties.flatMap(rankTied);
    const ordered = splitTies(seed === undefined ? rows : shuffled(rows, keyedRng(seed)), goalsOrder);
    drawTies.push(...ordered.filter(tie => tie.length > 1));
    return ordered.flat();
  };
  const table = splitTies([...overall], (a, b) => b.points - a.points).flatMap(rankTied);
  const qualificationDraw = drawTies.find(tie => tie.includes(table[1]) && tie.includes(table[2]))?.map(row => row.club);
  return { table, qualificationDraw };
}

type GroupScorebook = Pick<ClubWorldCupCampaign, 'club' | 'group' | 'matches' | 'otherGroupMatches' | 'table'>;
type DrawRecord = Pick<ClubWorldCupCampaign, 'table' | 'qualificationDraw'> & Partial<GroupScorebook>;

export function clubWorldCupQualificationDrawNote(cup: DrawRecord): string | undefined {
  const { table, qualificationDraw } = cup;
  if (!Array.isArray(qualificationDraw) || qualificationDraw.length < 2 || qualificationDraw.length > table.length) return;
  const start = table.findIndex(row => row.club === qualificationDraw[0]);
  if (start < 0 || start >= 2 || start + qualificationDraw.length <= 2
    || qualificationDraw.some((club, index) => {
      const row = table[start + index];
      return !row || row.club !== club || tableOrder(table[start], row) !== 0;
    })) return;
  const tiedClubs = new Set(table.filter(row => row.points === table[start].points).map(row => row.club));
  const deciding = readGroupHeadToHead(cup, tiedClubs);
  if (deciding) {
    const actual = rankGroup(table, deciding).qualificationDraw;
    if (!actual || actual.length !== qualificationDraw.length || !actual.every(club => qualificationDraw.includes(club))) return;
  }
  const advanced = qualificationDraw.slice(0, 2 - start).join(' and ');
  return `${advanced} advanced from a simulated draw for group qualification. Team conduct points unavailable.`;
}

function groupFixtures(group: Group) {
  const clubs = CLUB_WORLD_CUP_2025_GROUPS[group];
  return CLUB_WORLD_CUP_2025_GROUP_FIXTURES.flatMap(([drawnGroup, homeSlot, awaySlot], index) =>
    drawnGroup === group ? [{ home: clubs[homeSlot], away: clubs[awaySlot], number: index + 1 }] : []);
}

function matchesGroupFixtures(rows: readonly Match[], expected: ReturnType<typeof groupFixtures>, group: Group) {
  return rows.length === expected.length && expected.every(({ home, away, number }, index) => {
    const match = rows[index];
    return match && match.stage === 'Group' && match.group === group && match.home === home && match.away === away
      && isScore(match.homeGoals) && isScore(match.awayGoals) && readClubWorldCup2025Schedule(match.schedule)?.matchNumber === number;
  });
}

export function readClubWorldCupOtherGroupMatches({ club, group, matches, otherGroupMatches, table }: GroupScorebook): Match[] | undefined {
  const clubs: readonly string[] | undefined = CLUB_WORLD_CUP_2025_GROUPS[group];
  if (!Array.isArray(otherGroupMatches) || otherGroupMatches.length !== 3 || !Array.isArray(clubs) || !clubs.includes(club)
    || !Array.isArray(matches) || !Array.isArray(table) || table.length !== clubs.length) return;
  const fixtures = groupFixtures(group);
  const featuresClub = ({ home, away }: Pick<Match, 'home' | 'away'>) => home === club || away === club;
  const ownGroupMatches = matches.filter(match => match?.stage === 'Group');
  if (!matchesGroupFixtures(ownGroupMatches, fixtures.filter(featuresClub), group)
    || !matchesGroupFixtures(otherGroupMatches, fixtures.filter(fixture => !featuresClub(fixture)), group)) return;
  const totals = groupTotals(clubs, [...ownGroupMatches, ...otherGroupMatches]);
  return clubs.every(member => {
    const saved = table.find(row => row?.club === member), actual = totals.get(member)!;
    return saved && saved.played === actual.played && saved.points === actual.points && saved.gf === actual.gf && saved.ga === actual.ga;
  }) ? otherGroupMatches : undefined;
}

function readGroupHeadToHead(cup: DrawRecord, tiedClubs: ReadonlySet<string>): Match[] | undefined {
  const { club, group, matches, table } = cup;
  const clubs: readonly string[] | undefined = group && CLUB_WORLD_CUP_2025_GROUPS[group];
  if (!club || !group || !Array.isArray(clubs) || !clubs.includes(club) || !Array.isArray(matches)) return;
  const fixtures = groupFixtures(group);
  const own = matches.filter(match => match?.stage === 'Group');
  if (!matchesGroupFixtures(own, fixtures.filter(match => match.home === club || match.away === club), group)) return;
  const ownTotal = groupTotals(clubs, own).get(club)!;
  const ownTable = table.find(row => row.club === club);
  if (!ownTable || ownTable.played !== ownTotal.played || ownTable.points !== ownTotal.points
    || ownTable.gf !== ownTotal.gf || ownTable.ga !== ownTotal.ga) return;
  const other = readClubWorldCupOtherGroupMatches({ club, group, matches, table, otherGroupMatches: cup.otherGroupMatches });
  const bySlot = new Map([...own, ...(other ?? [])].map(match => [match.schedule!.matchNumber, match]));
  const deciding = fixtures.filter(match => tiedClubs.has(match.home) && tiedClubs.has(match.away));
  if (!deciding.every(match => bySlot.has(match.number))) return;
  return deciding.map(match => bySlot.get(match.number)!);
}

function carriesKnockoutWinner(match: Match) {
  if (match.home === match.away || !WORLD_CUP_CLUBS.has(match.home) || !WORLD_CUP_CLUBS.has(match.away)
    || !isScore(match.homeGoals) || !isScore(match.awayGoals)) return false;
  let margin = match.homeGoals - match.awayGoals;
  if (margin === 0) {
    const extra = match.extraTime;
    if (!extra || !isScore(extra.homeGoals) || !isScore(extra.awayGoals)) return false;
    margin = extra.homeGoals - extra.awayGoals;
  } else if (match.extraTime !== undefined) return false;
  if (margin === 0) return (match.penalties === match.home || match.penalties === match.away) && match.winner === match.penalties;
  return match.penalties === undefined && match.winner === (margin > 0 ? match.home : match.away);
}

type SavedKnockoutPath = Pick<ClubWorldCupCampaign, 'club' | 'group' | 'table' | 'matches' | 'champion' | 'result'>;

export function readClubWorldCupOwnKnockouts(cup: SavedKnockoutPath): Match[] | undefined {
  const { club, group, table, matches, champion, result } = cup;
  const groupClubs: readonly string[] | undefined = CLUB_WORLD_CUP_2025_GROUPS[group];
  if (!Array.isArray(groupClubs) || !groupClubs.includes(club) || !Array.isArray(table) || table.length !== groupClubs.length
    || !Array.isArray(matches) || matches.some(match => !match) || !WORLD_CUP_CLUBS.has(champion)) return;
  const place = table.findIndex(team => team?.club === club);
  if (place < 0) return;
  const own = matches.filter(match => match.stage !== 'Group');
  if (place >= 2) return own.length === 0 && result === 'Group' && champion !== club ? own : undefined;
  let previousNumber = 0;
  for (const [index, match] of own.entries()) {
    const slotIndex = KNOCKOUT_SLOTS.findIndex(slot => previousNumber === 0
      ? slot.stage === 'Round of 16' && slot.groups[place] === group
      : slot.stage !== 'Round of 16' && slot.previous.includes(previousNumber));
    const slot = KNOCKOUT_SLOTS[slotIndex];
    const number = FIRST_KNOCKOUT_MATCH + slotIndex;
    if (!slot || match.stage !== slot.stage || !carriesKnockoutWinner(match)
      || (match.schedule !== undefined && readClubWorldCup2025Schedule(match.schedule)?.matchNumber !== number)
      || (index > 0 && own[index - 1].winner !== club)) return;
    const side = slot.stage === 'Round of 16' ? place : slot.previous.indexOf(previousNumber);
    if ((side === 0 ? match.home : match.away) !== club) return;
    if (slot.stage === 'Round of 16') {
      const opponents: readonly string[] = CLUB_WORLD_CUP_2025_GROUPS[slot.groups[1 - side]];
      if (!opponents.includes(side === 0 ? match.away : match.home)) return;
    }
    previousNumber = number;
  }
  const last = own.at(-1);
  if (!last) return;
  if (last.winner === club) return last.stage === 'Final' && result === 'Winner' && champion === club ? own : undefined;
  return result === last.stage && champion !== club && (last.stage !== 'Final' || champion === last.winner) ? own : undefined;
}

export function readClubWorldCupOtherKnockouts(cup: SavedKnockoutPath & Pick<ClubWorldCupCampaign, 'otherKnockoutMatches'>): Match[] | undefined {
  const own = readClubWorldCupOwnKnockouts(cup);
  const other = cup.otherKnockoutMatches;
  if (!own || !Array.isArray(other) || own.length + other.length !== KNOCKOUT_SLOTS.length) return;
  const matches = new Map<number, Match>();
  for (const match of [...own, ...other]) {
    const number = readClubWorldCup2025Schedule(match?.schedule)?.matchNumber;
    if (number === undefined || matches.has(number)) return;
    matches.set(number, match);
  }
  const ordered = KNOCKOUT_SLOTS.map((_, index) => matches.get(FIRST_KNOCKOUT_MATCH + index));
  let earlier = FIRST_KNOCKOUT_MATCH - 1;
  for (const match of other) {
    const number = match.schedule!.matchNumber;
    if (number <= earlier || match.home === cup.club || match.away === cup.club) return;
    earlier = number;
  }
  const seeded = new Set<string>();
  for (const [index, slot] of KNOCKOUT_SLOTS.entries()) {
    const match = ordered[index];
    if (!match || match.stage !== slot.stage || !carriesKnockoutWinner(match)) return;
    if (slot.stage === 'Round of 16') {
      for (const [side, club] of [match.home, match.away].entries()) {
        const group = slot.groups[side];
        const members: readonly string[] = CLUB_WORLD_CUP_2025_GROUPS[group];
        if (!members.includes(club) || seeded.has(club) || (group === cup.group && cup.table[side]?.club !== club)) return;
        seeded.add(club);
      }
    } else if (match.home !== matches.get(slot.previous[0])?.winner || match.away !== matches.get(slot.previous[1])?.winner) return;
  }
  return ordered.at(-1)?.winner === cup.champion ? other : undefined;
}

// Slots 49 to 63 follow the published 2025 bracket.
// https://www.fifa.com/en/tournaments/mens/club-world-cup/usa-2025/articles/knockout-stage-bracket-play-offs-match-schedule
export function simulateClubWorldCup2025(seed: string, tierOf: (club: string) => number) {
  const matches: Match[] = [];
  const play = (home: string, away: string, stage: Stage, group?: Group) => {
    const random = keyedRng(`club-world-cup|2025|${seed}|${stage}|${home}|${away}`);
    const edge = (tierOf(away) - tierOf(home)) * 0.22;
    const score = (length: number) => ({
      homeGoals: poissonGoals(Math.max(0.2, 1.35 + edge) * length, random),
      awayGoals: poissonGoals(Math.max(0.2, 1.35 - edge) * length, random),
    });
    const match: Match = { home, away, stage, ...score(1) };
    if (group) match.group = group;
    if (stage !== 'Group') {
      let margin = match.homeGoals - match.awayGoals;
      if (margin === 0) {
        match.extraTime = score(1 / 3);
        margin = match.extraTime.homeGoals - match.extraTime.awayGoals;
      }
      if (margin === 0) match.penalties = random() < 0.5 ? home : away;
      match.winner = match.penalties ?? (margin > 0 ? home : away);
    }
    matches.push(match);
    return match;
  };
  for (const [group, home, away] of CLUB_WORLD_CUP_2025_GROUP_FIXTURES) {
    const clubs = CLUB_WORLD_CUP_2025_GROUPS[group];
    if (home < away) {
      play(clubs[home], clubs[away], 'Group', group);
    } else {
      // Simulate in the original draw order to retain each club's seeded score.
      const match = play(clubs[away], clubs[home], 'Group', group);
      [match.home, match.away] = [match.away, match.home];
      [match.homeGoals, match.awayGoals] = [match.awayGoals, match.homeGoals];
    }
  }
  const tables = {} as Record<Group, GroupRow[]>;
  const qualificationDraws: Partial<Record<Group, string[]>> = {};
  for (const group of Object.keys(CLUB_WORLD_CUP_2025_GROUPS) as Group[]) {
    const clubs = CLUB_WORLD_CUP_2025_GROUPS[group];
    const fixtures = matches.filter(match => match.group === group);
    const ranked = rankGroup([...groupTotals(clubs, fixtures).values()], fixtures, `club-world-cup|2025|${seed}|${group}|lots`);
    tables[group] = ranked.table;
    if (ranked.qualificationDraw) qualificationDraws[group] = ranked.qualificationDraw;
  }
  for (const slot of KNOCKOUT_SLOTS) {
    const home = slot.stage === 'Round of 16' ? tables[slot.groups[0]][0].club : matches[slot.previous[0] - 1].winner!;
    const away = slot.stage === 'Round of 16' ? tables[slot.groups[1]][1].club : matches[slot.previous[1] - 1].winner!;
    play(home, away, slot.stage);
  }
  const champion = matches.at(-1)!.winner!;
  const scheduled = matches.map((match, index) => {
    const [date, venue] = CLUB_WORLD_CUP_2025_SCHEDULE[index];
    return { ...match, schedule: { matchNumber: index + 1, date, venue } };
  });
  return { tables, matches: scheduled, champion, qualificationDraws };
}

export function clubWorldCup2025TeamCampaign(club: string, seed: string, tierOf: (club: string) => number): Omit<ClubWorldCupCampaign, 'apps' | 'goals' | 'assists' | 'cleanSheets' | 'annualRating'> | undefined {
  const enteredClub = Object.values(CLUB_WORLD_CUP_2025_GROUPS).flat().find(entrant => clubKeyOf(entrant) === clubKeyOf(club));
  if (!enteredClub) return;
  const group = (Object.keys(CLUB_WORLD_CUP_2025_GROUPS) as Group[]).find(key => (CLUB_WORLD_CUP_2025_GROUPS[key] as readonly string[]).includes(enteredClub));
  if (!group) return;
  const tournament = simulateClubWorldCup2025(seed, tierOf);
  const matches = tournament.matches.filter(match => match.home === enteredClub || match.away === enteredClub);
  const otherGroupMatches = tournament.matches.filter(match => match.group === group && match.home !== enteredClub && match.away !== enteredClub);
  const otherKnockoutMatches = tournament.matches.filter(match => match.stage !== 'Group' && match.home !== enteredClub && match.away !== enteredClub);
  const qualificationDraw = tournament.qualificationDraws[group];
  return { edition: 2025, club: enteredClub, group, table: tournament.tables[group], matches, otherGroupMatches, otherKnockoutMatches, champion: tournament.champion,
    ...(qualificationDraw ? { qualificationDraw } : {}),
    result: tournament.champion === enteredClub ? 'Winner' : matches.at(-1)!.stage };
}

export function clubWorldCup2025Campaign(club: string, seed: string, tierOf: (club: string) => number, form: PlayerForm | null, selectionChance: number): ClubWorldCupCampaign | undefined {
  const team = clubWorldCup2025TeamCampaign(club, seed, tierOf);
  if (!team) return;
  const random = keyedRng(`club-world-cup|2025|${seed}|${club}|player`);
  let apps = 0, goals = 0, assists = 0, cleanSheets = 0;
  const matches = team.matches.map(match => {
    if (!form || random() >= selectionChance) return match;
    const home = match.home === team.club;
    const scoreHome = match.homeGoals + (match.extraTime?.homeGoals ?? 0);
    const scoreAway = match.awayGoals + (match.extraTime?.awayGoals ?? 0);
    const line = playerMatchStats(form, home ? scoreHome : scoreAway, random, true);
    const cleanSheet = ['GK', 'CB', 'LB', 'RB'].includes(form.position) && (home ? scoreAway : scoreHome) === 0;
    apps++;
    goals += line.goals;
    assists += line.assists;
    if (cleanSheet) cleanSheets++;
    return { ...match, player: { ...line, cleanSheet } };
  });
  return { ...team, matches, apps, goals, assists, cleanSheets };
}

export function clubWorldCupSeasonStats(annual: SeasonStats, cup: ClubWorldCupCampaign): SeasonStats {
  const apps = annual.apps + cup.apps;
  const ratingPoints = cup.matches.reduce((sum, match) => sum + (match.player?.rating ?? 0), 0);
  const rating = apps ? Math.round((annual.rating * annual.apps + ratingPoints) * 10 / apps) / 10 : 0;
  return { apps, goals: annual.goals + cup.goals, assists: annual.assists + cup.assists, cleanSheets: annual.cleanSheets + cup.cleanSheets, rating };
}

export function readClubWorldCup(row: { year: number; club: string; clubWorldCup?: ClubWorldCupCampaign }): ClubWorldCupCampaign | undefined {
  const cup = row.clubWorldCup;
  if (row.year !== 2024 || cup?.edition !== 2025 || typeof cup.club !== 'string' || clubKeyOf(cup.club) !== clubKeyOf(row.club)
    || !Array.isArray(cup.table) || cup.table.length !== 4 || !Array.isArray(cup.matches) || cup.matches.length < 3 || cup.matches.length > 7) return;
  const group = CLUB_WORLD_CUP_2025_GROUPS[cup.group] as readonly string[] | undefined;
  if (!Array.isArray(group) || !group.includes(cup.club) || cup.table.some(team => !team || !group.includes(team.club))
    || new Set(cup.table.map(team => team.club)).size !== 4) return;
  if (cup.matches.some(match => !match || (match.home !== cup.club && match.away !== cup.club)
    || !Number.isInteger(match.homeGoals) || !Number.isInteger(match.awayGoals)
    || (match.player && !Number.isFinite(match.player.rating)))) return;
  if (!readClubWorldCupOwnKnockouts(cup)) return;
  const appearances = cup.matches.flatMap(match => match.player ? [match.player] : []);
  if (cup.apps !== appearances.length
    || cup.goals !== appearances.reduce((sum, player) => sum + player.goals, 0)
    || cup.assists !== appearances.reduce((sum, player) => sum + player.assists, 0)
    || cup.cleanSheets !== appearances.filter(player => player.cleanSheet).length) return;
  return cup;
}

export function clubWorldCupAnnualStats(row: SeasonStats & { year: number; club: string; clubWorldCup?: ClubWorldCupCampaign }): SeasonStats | null {
  const stats = { apps: row.apps, goals: row.goals, assists: row.assists, cleanSheets: row.cleanSheets, rating: row.rating };
  if (row.clubWorldCup === undefined) return stats;
  const cup = readClubWorldCup(row);
  if (!cup) return null;
  if (cup.apps === 0) return stats;
  if (typeof cup.annualRating !== 'number' || !Number.isFinite(cup.annualRating)) return null;
  const annual = { apps: row.apps - cup.apps, goals: row.goals - cup.goals, assists: row.assists - cup.assists,
    cleanSheets: row.cleanSheets - cup.cleanSheets, rating: cup.annualRating };
  if (Object.values(annual).some(stat => !Number.isFinite(stat) || stat < 0)) return null;
  const merged = clubWorldCupSeasonStats(annual, cup);
  return (['apps', 'goals', 'assists', 'cleanSheets', 'rating'] as const).every(stat => merged[stat] === stats[stat]) ? annual : null;
}

export function wonClubWorldCup(row: { year: number; club: string; clubWorldCup?: ClubWorldCupCampaign }) {
  const cup = readClubWorldCup(row);
  return cup?.result === 'Winner' && cup.champion === cup.club && cup.matches.some(match => match.player)
    && cup.matches.at(-1)?.stage === 'Final' && cup.matches.at(-1)?.winner === cup.club;
}
