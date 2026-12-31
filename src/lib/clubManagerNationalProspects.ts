import type { CareerState, CMPlayer } from './clubManager';
import type { NationalPlayer } from './clubManagerNationalXI';
import { intlName } from './intlNames';
import { keyedRng } from './keyedRng';
import { managerFormatYear, NATION_CONFED, tournamentForYear } from './soccerInternational';

// Fictional federation youth intakes. These pairs are part of the simulation,
// never a lookup against real names, the scout's location or an old club.
const pathways = [
  ['England', 'Ireland'], ['Scotland', 'England'], ['England', 'Nigeria'],
  ['Wales', 'England'], ['Northern Ireland', 'Scotland'], ['Jamaica', 'England'],
  ['France', 'Senegal'], ['France', 'Algeria'], ['Belgium', 'DR Congo'],
  ['France', 'Ivory Coast'], ['Morocco', 'Spain'], ['Netherlands', 'Morocco'],
  ['Netherlands', 'Suriname'], ['Germany', 'Turkey'], ['Germany', 'Poland'],
  ['Germany', 'Ghana'], ['Austria', 'Germany'], ['Switzerland', 'Kosovo'],
  ['Switzerland', 'Italy'], ['Argentina', 'Italy'], ['Argentina', 'Spain'],
  ['Portugal', 'Brazil'], ['Portugal', 'Cape Verde'], ['Uruguay', 'Spain'],
  ['USA', 'Mexico'], ['USA', 'Canada'], ['USA', 'Ghana'], ['Canada', 'Nigeria'],
  ['Mexico', 'Argentina'], ['Brazil', 'Italy'], ['Brazil', 'Japan'],
  ['Australia', 'New Zealand'], ['Australia', 'England'], ['Australia', 'South Korea'],
  ['Denmark', 'Norway'], ['Sweden', 'Finland'], ['Norway', 'Ghana'],
  ['Croatia', 'Germany'], ['Serbia', 'Switzerland'], ['Greece', 'Australia'],
  ['Colombia', 'Spain'], ['Chile', 'Argentina'], ['Peru', 'Italy'],
  ['Ecuador', 'Spain'], ['Venezuela', 'Colombia'], ['Paraguay', 'Argentina'],
] as const;
const roles: CMPlayer['position'][] = ['CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'];

export type NationalCommitment = {
  key: string;
  nation: string;
  year: number;
  stage: 'qualifying' | 'finals';
};

export interface NationalOrigin { birth: string; parent: string; intake: number; choice?: NationalCommitment }
export interface NationalProspect extends NationalPlayer {
  origin: NationalOrigin;
}

function newProfile(career: CareerState, birth: string, parent: string, intake: number, year: number): NationalProspect {
  const world = career.worldSeed ?? 'legacy';
  const key = ['dual1', world, birth, parent, intake].join('|');
  const random = keyedRng(key);
  const position = roles[Math.floor(random() * roles.length)];
  const age = 18 + year - intake;
  const debutRating = 62 + Math.floor(random() * 15);
  const ceiling = Math.min(89, debutRating + 6 + Math.floor(random() * 10));
  const rating = Math.round(debutRating + (ceiling - debutRating) * Math.min(1, (age - 18) / 8) - Math.max(0, age - 30) * 1.5);
  const offset = Math.floor(keyedRng(['dual-names', world, birth, parent].join('|'))() * 12);
  const index = offset + Math.floor(intake / 4);
  const base = intlName(birth, index);
  const surname = intlName(parent, index + 3).split(' ').at(-1)!;
  const name = base + '-' + (base.endsWith(surname) ? intlName(parent, index + 4).split(' ').at(-1)! : surname);
  return { key, name, position, age, rating, club: null, generated: true, origin: { birth, parent, intake } };
}

/** Only an explicitly selected, generated prospect can enter this system.
 * A call-up leaves the other route open. The first competitive start is the
 * career's binding decision. No caps or new club players are manufactured. */
export function nationalProspects(career: CareerState, year: number): NationalProspect[] {
  const nation = career.nationJob?.nation;
  const saved = career.nationalCommitments;
  if (career.worldSeed !== undefined && (!Number.isInteger(career.worldSeed) || career.worldSeed < 0 || career.worldSeed > 0xffffffff)) return [];
  if (!nation || !Number.isSafeInteger(year) || year < 2026 || year > 9999 || year % 2 !== 0
    || !NATION_CONFED[nation] || !tournamentForYear(nation, managerFormatYear(year))
    || (saved !== undefined && !Array.isArray(saved))) return [];
  const result: NationalProspect[] = [];
  for (const [birth, parent] of pathways) {
    if (birth !== nation && parent !== nation) continue;
    if (!NATION_CONFED[birth] || !NATION_CONFED[parent]) continue;
    // Two opportunities at ages 18 and 20. A committed international
    // stays with that country through age 34 and can be called up again.
    const first = 2026 + (keyedRng('intake|' + birth + '|' + parent)() < 0.5 ? 0 : 2);
    for (let intake = year - ((year - first + 4) % 4); intake >= Math.max(first, year - 16); intake -= 4) {
      const p = newProfile(career, birth, parent, intake, year);
      const choices = saved?.filter(c => c?.key === p.key) ?? [];
      if (!choices.length) {
        if (p.age <= 20) result.push(p);
        continue;
      }
      const choice = choices[0];
      if (choices.length !== 1 || choice.nation !== nation || ![intake, intake + 2].includes(choice.year)
        || choice.year > year || !['qualifying', 'finals'].includes(choice.stage)) continue;
      result.push({ ...p, origin: { ...p.origin, choice } });
    }
  }
  return result;
}

export function recordNationalStarts(career: CareerState, year: number, starters: readonly NationalPlayer[] | undefined,
  stage: NationalCommitment['stage']): CareerState {
  const job = career.nationJob;
  if (!job || starters?.length !== 11 || !starters.some(p => p.origin && !p.origin.choice) || job.squad?.year !== year || !Array.isArray(job.squad.keys)) return career;
  const keys = new Set(starters.map(p => p.key));
  const squad = new Set(job.squad.keys);
  if (keys.size !== starters.length || starters.some(p => !squad.has(p.key))) return career;
  const debuts = nationalProspects(career, year).filter(p => !p.origin.choice && keys.has(p.key));
  if (!debuts.length) return career;
  return { ...career, nationalCommitments: [...(career.nationalCommitments ?? []),
    ...debuts.map(({ key }) => ({ key, nation: job.nation, year, stage }))] };
}
