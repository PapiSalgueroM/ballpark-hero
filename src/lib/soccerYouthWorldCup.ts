import {
  YOUTH_WORLD_CUPS_2025,
  type YouthWorldCupEdition,
  type YouthWorldCupGroup,
  type YouthWorldCupId,
} from '@/data/soccerYouthWorldCup2025';
import { YOUTH_WORLD_CUP_2011, YOUTH_WORLD_CUP_2011_GROUP_FIXTURES } from '@/data/soccerYouthWorldCup2011';
import { YOUTH_WORLD_CUP_U17_2011, YOUTH_WORLD_CUP_U17_2011_GROUP_FIXTURES } from '@/data/soccerYouthWorldCupU172011';
import { YOUTH_WORLD_CUP_2013, YOUTH_WORLD_CUP_2013_GROUP_FIXTURES } from '@/data/soccerYouthWorldCup2013';
import { YOUTH_WORLD_CUP_U17_2013, YOUTH_WORLD_CUP_U17_2013_GROUP_FIXTURES } from '@/data/soccerYouthWorldCupU172013';
import { YOUTH_WORLD_CUP_2015, YOUTH_WORLD_CUP_2015_GROUP_FIXTURES } from '@/data/soccerYouthWorldCup2015';
import { YOUTH_WORLD_CUP_U17_2015, YOUTH_WORLD_CUP_U17_2015_GROUP_FIXTURES } from '@/data/soccerYouthWorldCupU172015';
import { YOUTH_WORLD_CUP_2017, YOUTH_WORLD_CUP_2017_GROUP_FIXTURES } from '@/data/soccerYouthWorldCup2017';
import { YOUTH_WORLD_CUP_U17_2017, YOUTH_WORLD_CUP_U17_2017_GROUP_FIXTURES } from '@/data/soccerYouthWorldCupU172017';
import { YOUTH_WORLD_CUP_2019 } from '@/data/soccerYouthWorldCup2019';
import { YOUTH_WORLD_CUP_U17_2019, YOUTH_WORLD_CUP_U17_2019_GROUP_FIXTURES } from '@/data/soccerYouthWorldCupU172019';
import { YOUTH_WORLD_CUP_2023, YOUTH_WORLD_CUP_2023_GROUP_FIXTURES } from '@/data/soccerYouthWorldCup2023';
import { YOUTH_WORLD_CUP_U17_2023, YOUTH_WORLD_CUP_U17_2023_GROUP_FIXTURES } from '@/data/soccerYouthWorldCupU172023';
import { YOUTH_WORLD_CUP_U17_2026, YOUTH_WORLD_CUP_U17_2026_GROUP_FIXTURES } from '@/data/soccerYouthWorldCupU172026';

interface GroupFixture {
  readonly id: string;
  readonly group: YouthWorldCupGroup['id'];
  readonly round: number;
  readonly date: YouthWorldCupGroup['matchdays'][number];
  readonly home: string;
  readonly away: string;
}

const YOUTH_WORLD_CUP_EDITIONS = [
  YOUTH_WORLD_CUP_U17_2011, YOUTH_WORLD_CUP_2011, YOUTH_WORLD_CUP_2013, YOUTH_WORLD_CUP_U17_2013,
  YOUTH_WORLD_CUP_2015, YOUTH_WORLD_CUP_U17_2015, YOUTH_WORLD_CUP_2017, YOUTH_WORLD_CUP_U17_2017,
  YOUTH_WORLD_CUP_2019, YOUTH_WORLD_CUP_U17_2019,
  YOUTH_WORLD_CUP_2023, YOUTH_WORLD_CUP_U17_2023, ...YOUTH_WORLD_CUPS_2025, YOUTH_WORLD_CUP_U17_2026,
];
export const youthWorldCupEditionCount = YOUTH_WORLD_CUP_EDITIONS.length;
const NUMBERED_GROUP_FIXTURES = {
  'u17-2011': YOUTH_WORLD_CUP_U17_2011_GROUP_FIXTURES,
  'u20-2011': YOUTH_WORLD_CUP_2011_GROUP_FIXTURES,
  'u20-2013': YOUTH_WORLD_CUP_2013_GROUP_FIXTURES,
  'u17-2013': YOUTH_WORLD_CUP_U17_2013_GROUP_FIXTURES,
  'u20-2015': YOUTH_WORLD_CUP_2015_GROUP_FIXTURES,
  'u17-2015': YOUTH_WORLD_CUP_U17_2015_GROUP_FIXTURES,
  'u20-2017': YOUTH_WORLD_CUP_2017_GROUP_FIXTURES,
  'u17-2017': YOUTH_WORLD_CUP_U17_2017_GROUP_FIXTURES,
  'u17-2019': YOUTH_WORLD_CUP_U17_2019_GROUP_FIXTURES,
  'u20-2023': YOUTH_WORLD_CUP_2023_GROUP_FIXTURES,
  'u17-2023': YOUTH_WORLD_CUP_U17_2023_GROUP_FIXTURES,
  'u17-2026': YOUTH_WORLD_CUP_U17_2026_GROUP_FIXTURES,
};

export function findYouthWorldCupEdition(id: unknown) {
  return YOUTH_WORLD_CUP_EDITIONS.find(edition => edition.id === id);
}

const GROUP_MATCHUPS = [
  [[0, 1], [2, 3]],
  [[0, 2], [3, 1]],
  [[3, 0], [1, 2]],
] as const;

const NATION_ALIASES = new Map([
  ['china pr', 'china'],
  ['côte d’ivoire', 'ivory coast'],
  ["côte d'ivoire", 'ivory coast'],
  ['czechia', 'czech republic'],
  ['korea dpr', 'north korea'],
  ['korea republic', 'south korea'],
  ['republic of ireland', 'ireland'],
  ['united states', 'usa'],
]);

function groupFixtures(editionId: YouthWorldCupId, { id: group, matchdays, teams }: YouthWorldCupGroup) {
  return GROUP_MATCHUPS.flatMap((pairs, round) => pairs.map(([first, second], slot) => ({
    id: `${editionId}:${group}:${round + 1}:${slot + 1}`,
    group,
    round: round + 1,
    date: matchdays[round],
    home: teams[first],
    away: teams[second],
  })));
}

export function youthWorldCupGroupFixtures(edition: YouthWorldCupEdition): GroupFixture[] {
  if (edition.id === 'u17-2011' || edition.id === 'u20-2011' || edition.id === 'u20-2013' || edition.id === 'u17-2013'
    || edition.id === 'u20-2015' || edition.id === 'u17-2015' || edition.id === 'u20-2017' || edition.id === 'u17-2017'
    || edition.id === 'u17-2019' || edition.id === 'u20-2023' || edition.id === 'u17-2023' || edition.id === 'u17-2026') {
    const numbered: readonly (Omit<GroupFixture, 'id'> & { readonly number: number })[] = NUMBERED_GROUP_FIXTURES[edition.id];
    return numbered.map(({ number, ...fixture }) => ({
      id: `${edition.id}:group:${number}`, ...fixture,
    }));
  }
  if (edition.id === 'u20-2019') return GROUP_MATCHUPS.flatMap((pairs, round) =>
    edition.groups.flatMap(({ id: group, teams, matchdays }, groupIndex) => pairs.map(([home, away], index) => ({
      id: `${edition.id}:group:${round * 12 + groupIndex * 2 + index + 1}`,
      group,
      round: round + 1,
      date: matchdays[round],
      home: teams[home],
      away: teams[away],
    }))),
  );
  return edition.groups.flatMap(group => groupFixtures(edition.id, group));
}

function eligibleEntry(edition: YouthWorldCupEdition, nationality: string, birthYear: number) {
  const [oldest, youngest] = edition.birthYears;
  if (!Number.isSafeInteger(birthYear) || birthYear < oldest || birthYear > (youngest ?? edition.year)) return null;
  const name = nationality.trim().toLowerCase();
  const key = NATION_ALIASES.get(name) ?? name;
  for (const group of edition.groups) {
    const nation = group.teams.find(team => team.toLowerCase() === key);
    if (nation) {
      const fixtures = youthWorldCupGroupFixtures(edition).filter(fixture => fixture.home === nation || fixture.away === nation);
      return { edition, birthYear, nationality: nation, group: group.id, fixtures };
    }
  }
  return null;
}

/** Nationality and the fictional player's birth year establish entry eligibility. */
export function eligibleYouthWorldCups(year: number, nationality: string, birthYear: number) {
  return YOUTH_WORLD_CUP_EDITIONS.flatMap(edition => {
    if (edition.year !== year) return [];
    const entry = eligibleEntry(edition, nationality, birthYear);
    return entry ? [entry] : [];
  });
}

/** Rebuild the entry from its saved identity with the published fixtures. */
export function readYouthWorldCupEntry(saved: unknown) {
  if (!saved || typeof saved !== 'object') return null;
  const { editionId, nationality, birthYear } = saved as Record<string, unknown>;
  if (typeof nationality !== 'string' || typeof birthYear !== 'number') return null;
  const edition = findYouthWorldCupEdition(editionId);
  return edition ? eligibleEntry(edition, nationality, birthYear) : null;
}
