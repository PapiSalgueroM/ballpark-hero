import { clubKeyOf } from '@/data/clubRivalries';
import { completeLeagueFinish, type LeagueFinish } from './clubManagerLeagueFinish';
import { entrants2024, frenchExpansion, frenchOpening } from './clubManagerFrenchMovement';
import { frenchTie, type FrenchPlayoffs } from './clubManagerFrenchPlayoffs';
import { frenchMeetingStandings } from './ligue1Meetings';
import type { SettleableTie } from './worldCompetition';
import { uclTieOutcome, type UclLegScore } from './uclTieRule';

export function nationalOrder<T extends { club: string; pts: number; gf: number; ga: number }>(rows: readonly T[]) {
  return [...rows].sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga)
    || b.gf - a.gf || a.club.localeCompare(b.club));
}

// The last round in one league is not proof the other has finished. Read
// the clubs, final scores and complete records of every participating league.
export function frenchRace(year: number, season: number, top: LeagueFinish, lower: LeagueFinish, national?: LeagueFinish) {
  if (!Number.isSafeInteger(year) || year < 2023 || !Number.isSafeInteger(season) || season < 1
    || !completeLeagueFinish(top, 18) || !completeLeagueFinish(lower, year === 2023 ? 20 : 18)
    || (year === 2023 ? !!national : !national || !completeLeagueFinish(national, 17))) return null;
  const all = [...top.clubs, ...lower.clubs, ...(national?.clubs ?? [])];
  if (new Set(all.map(clubKeyOf)).size !== all.length) return null;
  const a = frenchMeetingStandings([...top.table], top.results)?.map(row => row.club);
  const b = frenchMeetingStandings([...lower.table], lower.results)?.map(row => row.club);
  const c = national ? nationalOrder(national.table).map(row => row.club) : undefined;
  if (!a || !b) return null;
  const draw: FrenchPlayoffs = {
    season, third: b[2], topFlight: a[15], first: frenchTie(b[3], b[4]),
    ...(c ? { national: frenchTie(c[2], b[15]) } : {}),
  };
  return { year, draw, top: a, lower: b, national: c };
}

export type FrenchRace = NonNullable<ReturnType<typeof frenchRace>>;

function score(line?: UclLegScore) {
  return !!line && [line.homeGoals, line.awayGoals].every(n => Number.isSafeInteger(n) && n >= 0);
}

// Goals in the second leg are stored in first-leg club order. Penalties
// decide a level score only. Neither barrage counts away goals twice.
function validTie(tie: SettleableTie | undefined, home: string, away: string, two: boolean) {
  if (!tie || tie.home !== home || tie.away !== away || tie.byAwayGoals
    || (tie.legs !== undefined && tie.legs !== (two ? 2 : 1))) return false;
  if (tie.leg1 !== undefined && (!two || !score(tie.leg1))) return false;
  if (tie.winner === null) return tie.homeGoals === null && tie.awayGoals === null && !tie.leg2 && !tie.pens && !tie.aet;
  if (![home, away].includes(tie.winner) || !score(tie)) return false;
  if (two) {
    if (!score(tie.leg1) || !score(tie.leg2)) return false;
    const result = uclTieOutcome(tie, false);
    if (result.homeAgg !== tie.homeGoals || result.awayAgg !== tie.awayGoals) return false;
  } else if (tie.leg2 || tie.aet) return false;
  if (tie.homeGoals === tie.awayGoals) return tie.pens === true && (!two || tie.aet === true);
  return !tie.pens && tie.winner === (tie.homeGoals! > tie.awayGoals! ? home : away);
}

export function frenchRun(field: FrenchPlayoffs | undefined, club: string) {
  if (!field) return;
  if (field.national && [field.national.home, field.national.away].includes(club)) return 'national';
  if ([field.first.home, field.first.away, field.third, field.topFlight].includes(club)) return 'top';
}

// Check a partially played draw too. Each unfinished match must belong
// to the manager. The other bracket should already be decided by the AI.
export function validFrenchDraw(race: FrenchRace, field?: FrenchPlayoffs, manager?: string): boolean {
  const { draw } = race;
  if (!field || field.season !== draw.season || field.third !== draw.third || field.topFlight !== draw.topFlight
    || !validTie(field.first, draw.first.home, draw.first.away, false)) return false;
  const waiting = (tie: SettleableTie) => !!manager && [tie.home, tie.away].includes(manager);
  if (draw.national) {
    if (!validTie(field.national, draw.national.home, draw.national.away, true)
      || (!field.national!.winner && !waiting(field.national!))) return false;
  } else if (field.national) return false;
  if (!field.first.winner) return !field.second && !field.barrage && waiting(field.first);
  if (!validTie(field.second, field.third, field.first.winner, false)) return false;
  if (!field.second!.winner) return !field.barrage && waiting(field.second!);
  return validTie(field.barrage, field.second!.winner, field.topFlight, true)
    && (!!field.barrage!.winner || waiting(field.barrage!));
}

export function frenchPlayoffExchange(race: FrenchRace, field: FrenchPlayoffs | undefined, original: readonly string[]) {
  if (!field || !validFrenchDraw(race, field)) return null;
  const down = race.top.slice(16), up = race.lower.slice(0, 2);
  const final = field.barrage!;
  if (final.winner === final.home) {
    down.unshift(final.away);
    up.push(final.home);
  }
  const out = race.lower.slice(16);
  const incoming = race.national?.slice(0, 2) ?? [...entrants2024];
  const playoff = field.national;
  if (playoff && playoff.winner === playoff.home) {
    out.unshift(playoff.away);
    incoming.push(playoff.home);
  }
  let remaining: string[];
  if (race.national) {
    remaining = race.national.filter(c => !incoming.includes(c));
  } else {
    // The 2024/25 National field had 17 clubs. Keep all four 2022 exits
    // and all four new relegations in this world. The remaining nine places
    // go to unrepresented National clubs, independent of their results.
    const opening = frenchOpening(original);
    if (!opening) return null;
    const absent = opening.second.filter(c => !race.top.includes(c) && !race.lower.includes(c));
    if (absent.length !== 4) return null;
    remaining = [...absent, ...frenchExpansion(original).slice(2)];
  }
  const top = [...race.top.filter(c => !down.includes(c)), ...up].sort();
  const second = [...race.lower.filter(c => !out.includes(c) && !up.includes(c)), ...down, ...incoming].sort();
  const national = [...remaining, ...out].sort();
  if (top.length !== 18 || second.length !== 18 || national.length !== 17
    || new Set([...top, ...second, ...national].map(clubKeyOf)).size !== 53) return null;
  return { top, second, national, up, down, out, incoming };
}
