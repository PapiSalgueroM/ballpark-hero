import {
  YOUTH_WORLD_CUPS_2025,
  type YouthWorldCupEdition,
  type YouthWorldCupGroup,
  type YouthWorldCupId,
} from '@/data/soccerYouthWorldCup2025';

const GROUP_MATCHUPS = [
  [[0, 1], [2, 3]],
  [[0, 2], [3, 1]],
  [[3, 0], [1, 2]],
] as const;

const NATION_ALIASES = new Map([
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

export function youthWorldCupGroupFixtures(edition: YouthWorldCupEdition) {
  return edition.groups.flatMap(group => groupFixtures(edition.id, group));
}

function eligibleEntry(edition: YouthWorldCupEdition, nationality: string, birthYear: number) {
  const [oldest, youngest] = edition.birthYears;
  if (!Number.isSafeInteger(birthYear) || birthYear < oldest || birthYear > youngest) return null;
  const name = nationality.trim().toLowerCase();
  const key = NATION_ALIASES.get(name) ?? name;
  for (const group of edition.groups) {
    const nation = group.teams.find(team => team.toLowerCase() === key);
    if (nation) {
      const fixtures = groupFixtures(edition.id, group)
        .filter(fixture => fixture.home === nation || fixture.away === nation);
      return { edition, birthYear, nationality: nation, group: group.id, fixtures };
    }
  }
  return null;
}

/** Nationality and the fictional player's birth year establish entry eligibility. */
export function eligibleYouthWorldCups(year: number, nationality: string, birthYear: number) {
  return YOUTH_WORLD_CUPS_2025.flatMap(edition => {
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
  const edition = YOUTH_WORLD_CUPS_2025.find(candidate => candidate.id === editionId);
  return edition ? eligibleEntry(edition, nationality, birthYear) : null;
}
