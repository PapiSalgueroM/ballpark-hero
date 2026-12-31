import { coppaAwayGoals, cupGoals, cupLegsPlayed, twoCoppaLegs, validCupResult } from './clubManagerItalianCup';
import { extraCoppaNights, openingDatesPlayed } from './clubManagerItalianSchedule';
import { spanishCalendar } from './clubManagerSpanishCalendar';
import { italianCalendar } from './clubManagerItalianCalendar';
import { openingFields, type OpeningNation } from './clubManagerOpeningCalendar';
import type { CareerState, CupTie } from '@/lib/clubManager';
import { isCupScorerLedger, newCupScorerLedger, type CupScorerLedger } from '@/lib/clubManagerCupScorers';
import { keyedRng } from '@/lib/keyedRng';

export const openingLeagues = { spain: spanishCalendar, italy: italianCalendar };
type OpeningField = ReturnType<typeof openingLeagues[OpeningNation]['field']>;

export interface AwayCup {
  nation: 'france' | 'germany' | 'england' | OpeningNation;
  season: number;
  bracket: CupTie[];
  scorers?: CupScorerLedger;
}

type CupField = Pick<CareerState, 'startYear' | 'season' | 'clubName' | 'leagueOverrides'
  | 'historicalEnglishPyramid' | 'historicalEfl' | 'historicalGermanPyramid' | 'historicalFrenchPyramid' | 'historicalFrenchPlayoffs'>;

export function divisionsOf(state: CupField, french: boolean) {
  const year = state.startYear, members = state.leagueOverrides;
  if (!year || !members || state.historicalGermanPyramid !== 1) return;
  if (french && state.historicalFrenchPyramid !== 1) return;
  const ids = french
    ? ['ligue1' + year, 'ligue2' + year, ...(members['national' + year] ? ['national' + year] : [])]
    : ['bundesliga' + year, 'zweite' + year];
  if (ids.some(id => !Array.isArray(members[id]))) return;
  const nation: AwayCup['nation'] = french ? 'france' : 'germany';
  return { french, ids, members, nation, name: french ? 'Coupe de France' : 'DFB-Pokal' };
}

export function englishDivisions(state: CupField) {
  const members = state.leagueOverrides;
  const ids = ['premier' + state.startYear, 'championship' + state.startYear];
  if (state.historicalEfl === 1) {
    ids.push('leagueOne2020', 'leagueTwo2020');
    if (state.season >= 2) ids.push('conference2020');
  }
  if (state.historicalEnglishPyramid !== 1 || !members || ids.some(id => !Array.isArray(members[id]))) return;
  return { members, ids, french: false, nation: 'england' as const, name: 'FA Cup' };
}

export function linkedDivisions(state: CupField, club = state.clubName) {
  for (const french of [false, true]) {
    const group = divisionsOf(state, french);
    if (group?.ids.some(id => group.members[id].includes(club))) return group;
  }
}

export function foreignDivisions(state: CupField) {
  if (state.historicalFrenchPlayoffs !== 1) return;
  const here = linkedDivisions(state);
  return here && divisionsOf(state, !here.french);
}

// Model the same last 16 even if a different club offers the manager a job.
// Draw once from this season's entrants, without consuming a career roll.
export function drawAwayCup(state: CupField, seed: string,
  group: ReturnType<typeof foreignDivisions> | ReturnType<typeof englishDivisions> | OpeningField = foreignDivisions(state)): AwayCup | undefined {
  if (!group) return;
  const random = keyedRng(seed + '|' + group.nation + '|draw');
  const shuffled = (names: string[]) => {
    const result = [...names].sort();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  const [top, ...lower] = group.ids.map(id => group.members[id]);
  const count = !lower.length ? 0 : random() < 0.5 ? 2 : 3;
  const clubs = shuffled([...shuffled(top).slice(0, 16 - count), ...shuffled(lower.flat()).slice(0, count)]);
  if (new Set(clubs).size !== 16) return;
  const bracket = Array.from({ length: 8 }, (_, slot): CupTie => ({
    round: 'R16', slot, home: clubs[2 * slot], away: clubs[2 * slot + 1],
    homeGoals: null, awayGoals: null, winner: null, mine: false,
  }));
  return { nation: group.nation, season: state.season, bracket, scorers: newCupScorerLedger() };
}

// Validate a background FA Cup against all of this season's divisions before
// using it. It cannot have a managed tie or participants from another cup.
export function validAwayFaCup(state: CareerState) {
  const field = englishDivisions(state);
  const cup = state.englishAwayCup;
  if (!field || field.ids.some(id => field.members[id].includes(state.clubName))) return cup === undefined;
  return validBackgroundCup(state, cup, field);
}

export function validOpeningCup(state: CareerState, nation: OpeningNation) {
  const { flag, background, awayCup } = openingFields[nation];
  if (state[background] === undefined) return state[awayCup] === undefined;
  if (state[background] !== 1 || state[flag] !== undefined) return false;
  const field = openingLeagues[nation].field(state);
  if (!field) return false;
  const id = field.ids[0], members = field.members[id];
  const order = state.world?.[id]?.fixtureClubs;
  return !members.includes(state.clubName) && Array.isArray(order) && order.length === members.length
    && members.every(name => order.includes(name)) && validBackgroundCup(state, state[awayCup], field);
}

function validBackgroundCup(state: CareerState, cup: AwayCup | undefined,
  field: NonNullable<ReturnType<typeof englishDivisions> | OpeningField>) {
  if (cup?.nation !== field.nation || cup.season !== state.season || !Array.isArray(cup.bracket)
    || cup.bracket.some(t => !t || t.mine !== false)) return false;
  const entrants = new Set(field.ids.flatMap(id => field.members[id]));
  let winners: string[] | undefined;
  let played = 0, count = 0;
  for (const stage of ['R16', 'QF', 'SF', 'F']) {
    const ties = cup.bracket.filter(t => t.round === stage).sort((a, b) => a.slot - b.slot);
    if (ties.length !== 8 >> played) return false;
    count += ties.length;
    const split = cup.nation === 'italy' && (stage === 'R16' ? state.italianDates?.split : state.italianDates?.knockout);
    if (split && stage === 'R16' && !openingDatesPlayed(state, cup.bracket)) return false;
    const finished = split ? ties.every(t => t.winner) : ties[0].winner !== null;
    for (const [i, t] of ties.entries()) {
      if (t.slot !== i || !winners && (!entrants.delete(t.home) || !entrants.delete(t.away))
        || winners && (winners[2 * i] !== t.home || winners[2 * i + 1] !== t.away)) return false;
      const paired = twoCoppaLegs(state, t.round, cup.nation);
      if ((!split && (!!t.winner !== finished || !!t.leg1 !== !!ties[0].leg1)) || !validCupResult(t, paired, paired && coppaAwayGoals(state))) return false;
    }
    if (!finished) break;
    winners = ties.map(t => t.winner!);
    played++;
  }
  return cup.bracket.length === count && !!cup.scorers && cupCreditsFit(cup.bracket, cup.scorers, played + (cup.nation === 'italy' && state.italianDates?.split ? extraCoppaNights(cup.bracket, state.italianDates.knockout) : 0));
}

// A single scorer can have played for two clubs. Reconcile their running
// total to the competition, not just the last club on their ledger row.
export function cupCreditsFit(bracket: CupTie[], ledger: CupScorerLedger, nights: number) {
  if (!isCupScorerLedger(ledger) || ledger.nights !== nights + cupLegsPlayed(bracket)) return false;
  const entrants = new Set(bracket.flatMap(t => [t.home, t.away]));
  const scored = bracket.reduce((n, t) => n + cupGoals(t), 0);
  return ledger.players.every(row => entrants.has(row[2]))
    && scored === ledger.players.reduce((n, row) => n + row[3], ledger.ownGoals + ledger.unresolved);
}
