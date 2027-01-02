import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PlayedLeagueOffer, PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import {
  acceptOffer, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear, careerPlayedDivision,
  domesticFinalView, getCareerTotals, FALLBACK_CLUBS as clubs, initCareer, readCareerPlayedLeague, readPendingPlayedLeague, type CareerState,
} from '@/lib/soccerCareerEngine';
import { readCupRun } from '@/lib/soccerCareerCup';
import { readDomesticFinal, type DomesticAction } from '@/lib/soccerCareerDomesticFinal';
import { savedCupSteps } from '@/lib/soccerCareerCupPlayback';
import { savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';
import { copaField, copaDivision, copaRouteNote, quarterRule } from '@/lib/soccerCareerCopaField';
import { copaFinalDate } from '@/lib/soccerCareerCopa';
import { spanishCalendar } from '@/lib/soccerCareerSpanishCalendar';
import { historicalLaLigaMembers, historicalLaLigaStrength } from '@/lib/soccerCareerHistoricalLaLiga';
import { leagueShots } from '@/lib/soccerCareerLiveMatch';
import { openPlayedLeague, playedLeagueView, readPlayedLeague } from '@/lib/soccerCareerPlayedLeague';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function seed(value: number) {
  vi.spyOn(Date, 'now').mockReturnValue(1800000000000);
  vi.spyOn(Math, 'random').mockImplementation(() => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  });
}

function sign(year: number) {
  seed(2311597295);
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  const start = year - 2;
  const youth = initCareer('Jo Fields', 'Spain', 'ST', start < 2010 ? '2000s' : start < 2020 ? '2010s' : '2020s',
    stats, 81, start, clubs, null, 88, null, null, 'Real Madrid');
  seed(12309);
  const offers = advanceYouthYear(youth, clubs);
  const home = offers.pendingOffers.find(offer => offer.club.name === 'Real Madrid')!;
  seed(12310);
  return { ...acceptOffer(offers, home), historicalLeagueFields: 1, historicalPremier: 1, historicalBundesliga: 1, historicalLaLiga: 1 } satisfies CareerState;
}

function reload(state: CareerState): CareerState {
  const saved = parseSoccerCareerSave(serializeSoccerCareerSave(state, 1));
  if (!isSoccerCareerSave(saved)) throw Error('Save rejected after a historical match action');
  return saved as CareerState;
}

function spanishStart(year: number, enabled: boolean, draw = 1388345438) {
  const signed = { ...sign(year), spanishCalendarEdition: 2 as const, ...(enabled && { spanishMatchStats: 1 as const }) };
  seed(draw);
  return reload(advanceProSeason(signed, clubs, true, false, false, true));
}

it.each([2019, 2020, 2024, 2025, 2026])('keeps the %i kickoff fixed and applies the Spanish profile only to eligible new careers', year => {
  const prior = spanishStart(year, false);
  const next = spanishStart(year, true);
  const fixture = readPendingPlayedLeague(prior)!.nextOwn!.id;
  const kickoff = { kind: 'kickoff', fixture } as const;
  const live = (career: CareerState) => readPendingPlayedLeague(reload(advanceCareerPlayedLeague(career, clubs, kickoff)))!.live!;
  const current = live(next);
  const previous = live(prior);
  expect(current.spanishShots).toBe(year >= 2020 ? 'laliga-1' : undefined);
  expect(previous.spanishShots).toBeUndefined();
  const copy = structuredClone(current);
  delete copy.spanishShots;
  expect(copy).toEqual(previous);
  expect(current.fixture).toBe(fixture);
  expect(next.pendingPlayedLeague!.checkpoint).toBe(prior.pendingPlayedLeague!.checkpoint);
  expect(next.pendingPlayedLeague!.ledger.edition).toBe(prior.pendingPlayedLeague!.ledger.edition);
  if (year >= 2020) expect(leagueShots(current)).not.toEqual(leagueShots(previous));
  else expect(leagueShots(current)).toEqual(leagueShots(previous));
});

it('refuses a changed model, stale marker, wrong league and a stripped live save', () => {
  const opening = spanishStart(2024, true);
  const prior = spanishStart(2024, false);
  const ledger = opening.pendingPlayedLeague!.ledger;
  expect(ledger.spanishShotsSeal).toBeTruthy();
  expect(readPlayedLeague({ ...ledger, spanishShots: 'laliga-2' })).toBeNull();
  expect(readPlayedLeague({ ...ledger, spanishShots: undefined })).toBeNull();
  expect(readPlayedLeague({ ...ledger, spanishShotsSeal: undefined })).toBeNull();
  expect(readPlayedLeague({ ...ledger, spanishShotsSeal: spanishStart(2025, true).pendingPlayedLeague!.ledger.spanishShotsSeal })).toBeNull();
  expect(readPlayedLeague({ ...prior.pendingPlayedLeague!.ledger, spanishShots: 'laliga-1' })).toBeNull();
  const { members, player, seed, club } = ledger;
  const generic = { league: 'Premier League' as const, year: 2031, members, player, seed, club };
  expect(openPlayedLeague(generic)).not.toBeNull();
  expect(openPlayedLeague({ ...generic, spanishShots: 'laliga-1' })).toBeNull();
  const earlier = spanishStart(2019, true).pendingPlayedLeague!.ledger;
  expect(openPlayedLeague({ ...earlier, spanishShots: 'laliga-1' })).toBeNull();
  const live = reload(advanceCareerPlayedLeague(opening, clubs, { kind: 'kickoff', fixture: readPendingPlayedLeague(opening)!.nextOwn!.id }));
  const damaged = structuredClone(live);
  delete damaged.pendingPlayedLeague!.ledger.spanishShots;
  delete damaged.pendingPlayedLeague!.ledger.spanishShotsSeal;
  expect(readPendingPlayedLeague(damaged)).toBeNull();
  expect(readPendingPlayedLeague({ ...live, spanishMatchStats: undefined })).toBeNull();
  expect(readPendingPlayedLeague({ ...prior, spanishMatchStats: 1 })).toBeNull();
  expect(readPendingPlayedLeague(live)!.live!.spanishShots).toBe('laliga-1');
});

it.each([[2020, 1388345442], [2021, 1388345447], [2024, 1388345438]])(
  'replays the same %i domestic final and season after upgrading only the presentation of league stats', (year, draw) => {
    function season(enabled: boolean) {
      let state = spanishStart(year, enabled, draw);
      for (let i = 0; i < 76; i++) {
        const v = readPendingPlayedLeague(state)!;
        if (v.state === 'finished') break;
        state = advanceCareerPlayedLeague(state, clubs, v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
          : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
            : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' });
      }
      const offer = domesticFinalView(state, clubs);
      if (offer?.kind !== 'offer') throw Error('Missing cup final');
      const { fixture } = offer;
      function turn(action: DomesticAction) {
        const next = advanceCareerPlayedLeague(state, clubs, action);
        expect(next).not.toBe(state);
        state = reload(next);
      }
      turn({ kind: 'cup-start', fixture });
      for (let i = 0; i < 6; i++) {
        const view = domesticFinalView(state, clubs);
        if (view?.kind !== 'playing') throw Error('Lost cup final');
        if (view.match.stop) turn({ kind: 'cup-call', id: view.match.stop.id, choice: 'commit' });
        else if (view.extraNeeded) turn({ kind: 'cup-extra', fixture });
        else if (view.duel && !view.aim) turn({ kind: 'cup-kick', fixture, aim: 'left' });
        else break;
      }
      seed(44);
      turn({ kind: 'cup-confirm', fixture });
      return { fixture, row: state.seasons.at(-1)! };
    }
    const prior = season(false);
    const next = season(true);
    expect(next.fixture).toEqual(prior.fixture);
    expect(readDomesticFinal(next.row)).toEqual(readDomesticFinal(prior.row));
    expect(readCareerPlayedLeague(next.row)?.spanishShots).toBe('laliga-1');
    expect(readCareerPlayedLeague({ ...next.row, playedSpanishShotsSeal: undefined })).toBeNull();
    expect(readCareerPlayedLeague({ ...next.row, playedLeague: prior.row.playedLeague })).toBeNull();
    expect(readCareerPlayedLeague({ ...prior.row, playedLeague: next.row.playedLeague })).toBeNull();
    const record = structuredClone(next.row);
    delete record.playedSpanishShotsSeal;
    delete record.playedLeague!.spanishShotsSeal;
    delete record.playedLeague!.spanishShots;
    expect(record).toEqual(prior.row);
  },
);

it.each([
  [2008, 'Real Unión', 'Real Betis', 'away goals'],
  [2009, 'Alcorcón', 'Racing Santander', '4-1 on aggregate'],
] as const)('keeps the original %i draw separate from a Madrid career', (year, team, opponent, result) => {
  const original = copaField(year, opponent, 8)!;
  const alternate = copaField(year, 'Real Madrid', 8)!;
  expect(original.fixtures.flat()).toContain(team);
  expect(original.fixtures.flat()).not.toContain('Real Madrid');
  expect(alternate.fixtures.flat()).not.toContain(team);
  expect(alternate.replaced).toBe(team);
  expect(copaRouteNote(year, 'Real Madrid', alternate.replaced)).toContain(result);
  expect(copaRouteNote(year, opponent, original.replaced)).toBeNull();
  expect(copaDivision(year, team)).toBe(3);
});

it.each([
  [2016, 4, 5, 'Sevilla', ['2017-01-04', '2017-01-12'], '1-1', 11606, true, 'Out'],
  [2015, 5, 6, 'Celta Vigo', ['2016-01-07', '2016-01-13'], '4-4', 11606, true, 'Out'],
  [2014, 5, 6, 'Atletico Madrid', ['2015-01-07', '2015-01-15'], '4-4', 11420, false, 'Out'],
  [2013, 5, 6, 'Osasuna', ['2014-01-09', '2014-01-15'], '1-1', 11606, true, 'Through'],
  [2005, 9, 10, 'Athletic Bilbao', ['2006-01-03', '2006-01-12'], '1-1', 11593, false, 'Through'],
  [2006, 8, 9, 'Real Betis', ['2007-01-11', '2007-01-18'], '3-1', 11422, false, 'Through'],
  [2007, 7, 8, 'Mallorca', ['2008-01-10', '2008-01-16'], '2-2', 11450, false, 'Through'],
  [2008, 7, 8, 'Real Betis', ['2009-01-07', '2009-01-14'], '1-1', 11606, true, 'Out'],
  [2009, 7, 8, 'Racing Santander', ['2010-01-06', '2010-01-13'], '3-4', 11420, true, 'Out'],
  [2010, 6, 7, 'Levante', ['2010-12-22', '2011-01-06'], '1-1', 11471, true, 'Through'],
  [2011, 6, 7, 'Malaga', ['2012-01-03', '2012-01-10'], '3-2', 11606, true, 'Through'],
  [2012, 5, 6, 'Celta Vigo', ['2012-12-12', '2013-01-09'], '5-4', 11422, false, 'Through'],
] as const)('reopens the %i Copa tie without changing a saved edition %i campaign',
  (year, original, edition, opponent, dates, aggregate, draw, homeFirst, outcome) => {
    const career: CareerState = { ...sign(year), spanishCalendarEdition: 2,
      historicalCopaDraw: original, historicalCopaCalendar: 1, historicalCopaLegs: 2 };
    seed(draw);
    const old = reload(advanceProSeason(career, clubs, true, false, false, true));
    const league = readPendingPlayedLeague(old)!;
    expect(league.year).toBe(year);
    expect(league.copa).toBeUndefined();
    seed(draw);
    let s = reload(advanceProSeason({ ...career, historicalCopaDraw: edition }, clubs, true, false, false, true));
    const take = (action: Parameters<typeof advanceCareerPlayedLeague>[2]) => advanceCareerPlayedLeague(s, clubs, action);
    const view = () => readPendingPlayedLeague(s)!;
    expect(view().table).toEqual(league.table);
    for (const [index, date] of dates.entries()) {
      for (let step = 0; step < 38 && !view().copa?.due; step++) {
        const v = view();
        s = take(v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
          : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' } : { kind: 'next-decision' });
      }
      const { next, due, canPlayLeg, done } = view().copa!;
      expect(due && canPlayLeg).toBe(true);
      expect(next).toMatchObject({ date, opponent, ground: (index === 0) === homeFirst ? 'Home' : 'Away' });
      expect(next?.firstLeg).toBe(done[0]?.score);
      expect(next).not.toHaveProperty('score');
      const fixture = next!.fixture;
      s = reload(take({ kind: 'copa-sim', fixture }));
      expect(take({ kind: 'copa-sim', fixture })).toBe(s);
      expect(view().copa?.done).toHaveLength(index + 1);
      s = reload(take({ kind: 'copa-continue', fixture }));
    }
    const result = view().copa!;
    expect(result.done[1]).toMatchObject({ aggregate, outcome });
    if (year === 2005) {
      expect(result.done.map(tie => tie.afterLeague)).toEqual([17, 18]);
      expect(result.done[1].decision).toBe('Away goals');
    } else if (year === 2006) {
      expect(result.done.map(tie => tie.afterLeague)).toEqual([17, 18]);
      expect(result.done[1].decision).toBeUndefined();
    } else if (year < 2010) {
      const played = year === 2007 ? 18 : year === 2008 ? 17 : 16;
      expect(result.done.map(tie => tie.afterLeague)).toEqual([played, played + 1]);
      expect(result.done[1].decision).toBe(year === 2007 ? '4-2 on penalties' :
        year === 2008 ? 'Away goals' : 'After extra time');
    } else if (year <= 2011) {
      expect(result.done[1].decision).toBe(year === 2011 ? 'After extra time' : 'Away goals');
      expect(result.done.map(tie => tie.afterLeague)).toEqual([16, 17]);
    } else if (year === 2012) {
      expect(result.done[1].decision).toBeUndefined();
      expect(result.done[1].afterLeague).toBeGreaterThan(result.done[0].afterLeague);
    } else expect(result.done[1].decision).toBe('Away goals');
    if (outcome === 'Out') expect(result.next).toBeUndefined();
    else expect(result.next?.round).toBe('Quarter-final · Leg 1');
    expect(readPendingPlayedLeague(reload(old))).toEqual(league);
  });

it('keeps the Cádiz walkover in the real 2015 field and explains the alternate Madrid route', () => {
  const real = copaField(2015, 'Celta Vigo', 6)!;
  const madrid = copaField(2015, 'Real Madrid', 6)!;
  expect(real.fixtures).toContainEqual([7, 'Cádiz', 'Celta Vigo']);
  expect(real.fixtures.flat()).not.toContain('Real Madrid');
  expect(madrid.fixtures).toContainEqual([7, 'Real Madrid', 'Celta Vigo']);
  expect(madrid.replaced).toBe('Cádiz');
  expect(new Set(madrid.fixtures.flatMap(([, a, b]) => [a, b])).size).toBe(16);
  expect(copaRouteNote(2015, 'Real Madrid', madrid.replaced)).toMatch(/Cádiz went through.*your career, Madrid/);
  expect(copaRouteNote(2015, 'Celta Vigo', real.replaced)).toBeNull();
  expect(copaDivision(2015, 'Cádiz')).toBe(3);
  expect(copaDivision(2015, 'Mirandés')).toBe(2);
  expect(quarterRule(2015)).toBe('open');
  expect(copaField(2015, 'Real Madrid', 5)).toBeNull();
  expect(copaField(2011, 'Real Madrid', 6)).toBeNull();
  expect(copaField(2010, 'Real Madrid', 6)).toBeNull();
  expect(copaField(2009, 'Real Madrid', 7)).toBeNull();
  expect(copaField(2006, 'Real Madrid', 8)).toBeNull();
  expect(copaField(2011, 'Villarreal', 7)?.replaced).toBe('Mirandés');
  expect(copaField(2010, 'Real Zaragoza', 7)?.replaced).toBe('Real Betis');
});

it.each([
  [2019, 11424, 38, '2021-04-05', 'Real Sociedad'],
  [2020, 11420, 30, '2021-04-16', 'Villarreal'],
  [2023, 11427, 30, '2024-04-06', 'Barcelona'],
  [2025, 11427, 31, '2026-04-18', 'Barcelona'],
] as const)('stops on each %i Copa date with no return score before kickoff', (year, draw, cutoff, date, opponent) => {
  const career: CareerState = { ...sign(year), spanishCalendarEdition: 2, historicalCopaDraw: 2, historicalCopaCalendar: 1 };
  seed(draw);
  let s = reload(advanceProSeason(career, clubs, true, false, false, true));
  const take = (action: Parameters<typeof advanceCareerPlayedLeague>[2]) => advanceCareerPlayedLeague(s, clubs, action);
  const view = () => readPendingPlayedLeague(s)!;
  expect(view().copa?.next?.opponent).toBe(year === 2019 ? 'Real Zaragoza' : year === 2020 ? 'Athletic Bilbao'
    : year === 2023 ? 'Atletico Madrid' : 'Albacete');
  const dates: string[] = [];
  for (let step = 0; step < 90; step++) {
    const v = view();
    const { next, done, due } = v.copa!;
    if (due) {
      const match = next!;
      expect(v.roundsPlayed).toBe(match.afterLeague);
      expect(match).not.toHaveProperty('score');
      expect(take({ kind: 'finish' })).toBe(s);
      expect(take({ kind: 'round' })).toBe(s);
      expect(take({ kind: 'next-decision' })).toBe(s);
      const invalid = structuredClone(s);
      invalid.pendingPlayedLeague!.copa!.done++;
      expect(readPendingPlayedLeague(invalid)).toBeNull();
      if (done.length === 3) expect(match.firstLeg).toBe(done[2].score);
      if (done.length === 4) {
        expect(match).toMatchObject({ date, opponent, ground: 'Neutral', afterLeague: cutoff });
        expect(domesticFinalView(s, clubs)).toMatchObject({ kind: 'offer', copa: { year, opponent } });
      } else expect(domesticFinalView(s, clubs)).toBeNull();
      dates.push(match.date);
      const sim = { kind: 'copa-sim' as const, fixture: match.fixture };
      s = reload(take(sim));
      expect(take(sim)).toBe(s);
      const receipt = view().copa!;
      expect(receipt.review).toBe(true);
      expect(receipt.done.at(-1)?.fixture).toBe(match.fixture);
      expect(receipt.done.slice(0, -1)).toEqual(done);
      const advance = { kind: 'copa-continue' as const, fixture: match.fixture };
      s = reload(take(advance));
      expect(take(advance)).toBe(s);
    } else if (v.state === 'finished') break;
    else s = take(v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
      : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' } : { kind: 'next-decision' });
  }
  expect(dates).toEqual([...new Set(dates)].sort());
  expect(dates).toHaveLength(5);
  expect(view().roundsPlayed).toBe(38);
  expect(domesticFinalView(s, clubs)).toBeNull();
  const row = reload(take({ kind: 'finish' })).seasons.at(-1)!;
  expect(row.cupRun?.copa).toMatchObject({ year, calendar: 1 });
  expect(row.playedDomesticFinal).toBeUndefined();
  expect(row.cupRun?.stages.at(-1)?.opp).toBe(opponent);
  const corrupt = structuredClone(row);
  Object.assign(corrupt.cupRun!.copa!, { calendar: 99 });
  expect(readCupRun(corrupt)).toBeNull();
});

it('leaves a pre-calendar draw alone and never replays the cup after an early loss', () => {
  const career: CareerState = { ...sign(2025), spanishCalendarEdition: 2, historicalCopaDraw: 2 };
  seed(11428);
  const old = reload(advanceProSeason(career, clubs, true, false, false, true));
  expect(readPendingPlayedLeague(old)?.copa).toBeUndefined();
  expect(readPendingPlayedLeague({ ...old, historicalCopaCalendar: 1 })).toBeNull();
  let eliminated = false;
  for (let draw = 11428; draw < 11450 && !eliminated; draw++) {
    seed(draw);
    let s = advanceProSeason({ ...career, historicalCopaCalendar: 1 }, clubs, true, false, false, true);
    if (s.phase !== 'played_league') continue;
    for (let step = 0; step < 85; step++) {
      const v = readPendingPlayedLeague(s)!;
      if (v.copa!.due) {
        const fixture = v.copa!.next!.fixture;
        s = advanceCareerPlayedLeague(s, clubs, { kind: 'copa-sim', fixture });
        if (readPendingPlayedLeague(s)!.copa!.done[0].outcome !== 'Out') break;
        s = reload(advanceCareerPlayedLeague(s, clubs, { kind: 'copa-continue', fixture }));
        eliminated = true;
      } else if (v.state === 'finished') {
        expect(v.copa!.done).toHaveLength(1);
        expect(v.copa!.next).toBeUndefined();
        const end = reload(advanceCareerPlayedLeague(s, clubs, { kind: 'finish' }));
        expect(end.seasons.at(-1)!.cupRun?.stages).toHaveLength(1);
        expect(end.seasons.at(-1)!.domesticCup).toBe(false);
        return;
      } else s = advanceCareerPlayedLeague(s, clubs, v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
        : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' } : { kind: 'next-decision' });
    }
  }
  throw Error('No completed early exit');
});

it('reads all 21 real club lists without adding jobs or leaking that year’s finish', () => {
  for (let year = 2005; year <= 2025; year++) {
    const members = historicalLaLigaMembers(year, 'Real Madrid')!;
    expect(new Set(members).size).toBe(20);
    expect(members).toEqual([...members].sort());
    for (const club of members) expect(historicalLaLigaMembers(year, club)).toEqual(members);
    expect(historicalLaLigaMembers(year, 'Liverpool')).toBeNull();
  }
  expect(historicalLaLigaMembers(2008, 'Real Madrid')).toContain('Numancia');
  expect(historicalLaLigaMembers(2025, 'Real Madrid')).not.toContain('Numancia');
  expect(historicalLaLigaMembers(2025, 'Real Madrid')).toContain('Real Oviedo');
  expect(historicalLaLigaMembers(2008, 'Real Oviedo')).toBeNull();
  for (const year of [2004, 2026, 2005.2, NaN]) expect(historicalLaLigaMembers(year, 'Real Madrid')).toBeNull();
  expect(historicalLaLigaStrength(2011)('Levante')).toBe(4.5 - 3.5 * 13 / 19);
  expect(historicalLaLigaStrength(2011)('Real Sociedad')).toBe(4.5 - 3.5 * 14 / 19);
  expect(historicalLaLigaStrength(2011, ['Levante'])('Levante')).toBe(4.5);
  expect(historicalLaLigaStrength(2025)('Real Oviedo')).toBe(1);
});

it('requires the Spanish opt-in both to offer and to resume a historical season', () => {
  const signed = sign(2009);
  expect(careerPlayedDivision({ ...signed, historicalLaLiga: undefined }, clubs)).toBeNull();
  expect(careerPlayedDivision(signed, clubs)).toBe('La Liga');
  seed(1388345438);
  const state = reload(advanceProSeason(signed, clubs, true, false, false, true));
  expect(readPendingPlayedLeague({ ...state, historicalLaLiga: undefined })).toBeNull();
  const ledger = state.pendingPlayedLeague!.ledger;
  expect(openPlayedLeague({ ...ledger, year: 2010 })).toBeNull();
  expect(openPlayedLeague({ ...ledger, league: 'Premier League' })).toBeNull();
  expect(openPlayedLeague({ ...ledger, members: [...ledger.members].reverse() })).toBeNull();
  const corrupt = structuredClone(state);
  corrupt.pendingPlayedLeague!.ledger.members[1].strength++;
  expect(readPendingPlayedLeague(corrupt)).toBeNull();
});

const years = Array.from({ length: 21 }, (_, i) => 2005 + i);

it('keeps unmarked and first-edition 2019 saves and distinguishes the two April finals', () => {
  const old = sign(2019);
  seed(1388345438);
  const legacy = reload(advanceProSeason(old, clubs, true, false, false, true));
  seed(1388345438);
  const v1 = reload(advanceProSeason({ ...old, spanishCalendarV1: 1 }, clubs, true, false, false, true));
  expect(readPendingPlayedLeague(v1)).toEqual(readPendingPlayedLeague(legacy));
  seed(1388345438);
  const v2 = reload(advanceProSeason({ ...old, spanishCalendarEdition: 2 }, clubs, true, false, false, true));
  const view = readPendingPlayedLeague(v2)!;
  expect(view.nextOwn?.id).not.toBe(readPendingPlayedLeague(v1)!.nextOwn?.id);
  expect(readPendingPlayedLeague({ ...v2, spanishCalendarEdition: undefined })).toBeNull();
  const games = view.rounds.flatMap(round => round.matches);
  const own = games.filter(g => g.home === 'Real Madrid' || g.away === 'Real Madrid');
  expect(own[26]).toMatchObject({ date: '2020-03-08', home: 'Real Betis' });
  expect(own[27]).toMatchObject({ date: '2020-06-14', away: 'Eibar' });
  expect(own[37]).toMatchObject({ date: '2020-07-19', home: 'Leganés' });
  expect(games.filter(g => g.date! > '2020-03-10' && g.date! < '2020-06-11')).toEqual([]);
  expect(copaFinalDate(2019)).toBe('3 Apr 2021');
  expect(copaFinalDate(2020)).toBe('17 Apr 2021');
});

it.each([
  [2005, 'Alaves', 'Deportivo', 38, '2006-05-13'],
  [2007, 'Real Murcia', 'Real Zaragoza', 1, '2007-08-25'],
  [2008, 'Sevilla', 'Sporting Gijón', 2, '2008-09-13'],
  [2011, 'Granada', 'Mallorca', 13, '2011-12-07'],
  [2019, 'Espanyol', 'Real Madrid', 32, '2020-06-28'],
  [2023, 'Granada', 'Athletic Bilbao', 16, '2023-12-11'],
] as const)('counts the disputed %i %s fixture once, on its completion date', (year, home, away, sourceRound, date) => {
  const clubs = historicalLaLigaMembers(year, home)!;
  for (const club of [home, away]) {
    const games = spanishCalendar(year, club)!.flat();
    const actual = games.filter(g => clubs[g.pair[0]] === home && clubs[g.pair[1]] === away);
    expect(actual).toHaveLength(1);
    expect(actual[0]).toMatchObject({ sourceRound, date });
  }
});

it('plays the delayed 2011 opening round in January', () => {
  for (const club of historicalLaLigaMembers(2011, 'Real Madrid')!) {
    const games = spanishCalendar(2011, club)!.flat();
    expect(games.find(g => g.sourceRound === 1)!.date.startsWith('2012-01-')).toBe(true);
  }
});

it.each(years)('accounts for every match as of each Spanish club’s own kickoff in %i', year => {
  const names = historicalLaLigaMembers(year, 'Real Madrid')!;
  for (const club of names) {
    const days = spanishCalendar(year, club)!;
    expect(days).toHaveLength(38);
    const games = days.flat();
    expect(new Set(games.map(g => g.pair.join('/'))).size).toBe(380);
    expect(games.map(g => g.date)).toEqual(games.map(g => g.date).sort());
    for (const [i, day] of days.entries()) {
      const mine = day.filter(g => g.pair.includes(names.indexOf(club)));
      if (mine.length !== 1 || (i < 37 && (day.at(-1)!.date !== mine[0].date || days[i + 1][0].date <= mine[0].date))) {
        throw Error(club + ' has incorrect fixtures on game ' + (i + 1));
      }
    }
  }
});

it('keeps the old draw intact and plays Madrid’s postponed opener in February in new saves', () => {
  const old = sign(2020);
  seed(1388345438);
  const legacy = reload(advanceProSeason(old, clubs, true, false, false, true));
  seed(1388345438);
  const current = reload(advanceProSeason({ ...old, spanishCalendarV1: 1 }, clubs, true, false, false, true));
  const first = readPendingPlayedLeague(current)!;
  const prior = readPendingPlayedLeague(legacy)!;
  expect(prior.nextOwn!.date).toBeUndefined();
  expect(first.nextOwn!.id).not.toBe(prior.nextOwn!.id);
  expect(first.nextOwn).toMatchObject({ date: '2020-09-20', sourceRound: 2, home: 'Real Sociedad', away: 'Real Madrid' });
  expect(first.rounds.flatMap(r => r.matches).find(m => m.home === 'Real Madrid' && m.away === 'Getafe'))
    .toMatchObject({ date: '2021-02-09', sourceRound: 1 });
  expect(first.rounds.flatMap(r => r.matches).find(m => m.home === 'Getafe' && m.away === 'Real Madrid'))
    .toMatchObject({ date: '2021-04-18', sourceRound: 33 });
  expect(readPendingPlayedLeague({ ...current, spanishCalendarV1: undefined })).toBeNull();
  expect(readPendingPlayedLeague({ ...legacy, spanishCalendarV1: 1 })).toBeNull();
  expect(advanceCareerPlayedLeague(current, clubs, { kind: 'kickoff', fixture: prior.nextOwn!.id })).toBe(current);
});

it.each([
  ...[2005, 2008, 2010, 2015, 2016, 2017, 2020, 2021, 2023, 2024, 2025].map(year => [year, 1] as const),
  ...years.map(year => [year, 2] as const),
])('plays and reopens a full %i season in edition %i with a live kickoff and no inferred relegations', (year, edition) => {
  const dated = edition === 2 || [2010, 2015, 2020, 2021].includes(year);
  const signed = { ...sign(year), ...(edition === 2 ? { spanishCalendarEdition: 2 as const } : { spanishCalendarV1: 1 as const }) };
  const initial = JSON.stringify(signed);
  seed(1388345438);
  let state = reload(advanceProSeason(signed, clubs, true, false, false, true));
  expect(JSON.stringify(signed)).toBe(initial);
  const view = () => readPendingPlayedLeague(state)!;
  const start = view();
  expect(start).toMatchObject({ year, totalRounds: 38, league: 'La Liga' });
  expect(start.book).toBeUndefined();
  expect(!!start.nextOwn?.date).toBe(dated);
  expect(start.table.map(row => row.club).sort()).toEqual(historicalLaLigaMembers(year, 'Real Madrid'));
  const fixture = start.nextOwn!.id;
  const kickoff = { kind: 'kickoff', fixture } as const;
  state = reload(advanceCareerPlayedLeague(state, clubs, kickoff));
  expect(view().live?.fixture).toBe(fixture);
  expect(advanceCareerPlayedLeague(state, clubs, kickoff)).toBe(state);
  for (let step = 0; step < 3 && view().live?.stop; step++) {
    const stop = view().live!.stop!;
    const call = { kind: 'match-call', id: stop.id, choice: 'fast' } as const;
    state = reload(advanceCareerPlayedLeague(state, clubs, call));
    expect(advanceCareerPlayedLeague(state, clubs, call)).toBe(state);
  }
  const whistle = { kind: 'whistle', fixture } as const;
  state = reload(advanceCareerPlayedLeague(state, clubs, whistle));
  expect(view().roundsPlayed).toBe(1);
  expect(advanceCareerPlayedLeague(state, clubs, whistle)).toBe(state);
  for (let i = 0; i < 76; i++) {
    const v = view();
    if (v.state === 'finished') break;
    state = reload(advanceCareerPlayedLeague(state, clubs,
      v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
        : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
          : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' }));
  }
  const final = view();
  expect(final.state).toBe('finished');
  const matches = final.rounds.flatMap(round => round.matches);
  expect(new Set(matches.map(m => m.home + '|' + m.away)).size).toBe(380);
  seed(44);
  const done = reload(advanceCareerPlayedLeague(state, clubs, { kind: 'finish' }));
  expect(advanceCareerPlayedLeague(done, clubs, { kind: 'finish' })).toBe(done);
  const row = done.seasons.at(-1)!;
  expect(playedLeagueView(readCareerPlayedLeague(row)!)).toEqual(final);
  expect(row).toMatchObject({ leagueApps: final.stats.apps, leagueSize: 20,
    leagueFinish: final.ownPlace, leagueTitle: final.ownPlace === 1 });
  expect(row.leagueWorld).toBeUndefined();
  expect(done.leagueWorld?.year).toBe(year === 2025 ? 2026 : undefined);
  expect(done.phone?.world?.leagues['La Liga']).toBe(final.table[0].club);
  expect(readCareerPlayedLeague({ ...row, leagueTitle: !row.leagueTitle })).toBeNull();
  const offer = render(<PlayedLeagueOffer historicalYear={year} league="La Liga" roundCount={38} onStart={() => {}} />);
  expect(screen.getByText(/simulated fixtures/)).toHaveTextContent(year === 2025 ? 'takes over' : 'real club list');
  expect(screen.getByText(/simulated fixtures/)).toHaveTextContent(year < 2008 ? 'Third and fourth'
    : year < 2017 ? 'Fourth plays' : year < 2024 ? 'top four' : 'top five');
  offer.rerender(<PlayedLeagueSeason view={final} disabled={false} />);
  if (dated) expect(screen.getByText(/Play in date order/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Table' }));
  expect(screen.getByRole('table').querySelectorAll('tbody tr')).toHaveLength(20);
  expect(screen.queryByText(/go down|qualify for the Champions League/)).toBeNull();
  fireEvent.click(screen.getByText('How do ties work?'));
  expect(screen.getByText(/compare their meetings again/)).toBeVisible();
});

it.each([
  [2005, 1388345444, 'Valencia', true, 90],
  [2006, 1388345438, 'Barcelona', false, 90],
  [2007, 1388345446, 'Valencia', false, 120],
  [2008, 1388345438, 'Sevilla', false, 90],
  [2009, 1388345442, 'Barcelona', false, 90],
  [2011, 1388345442, 'Barcelona', true, 90],
  [2012, 1388345440, 'Barcelona', false, 90],
  [2013, 1388345439, 'Atletico Madrid', true, 90],
  [2014, 1388345447, 'Barcelona', false, 90],
  [2016, 1388345447, 'Villarreal', true, 90],
  [2017, 1388345447, 'Real Sociedad', true, 90],
  [2018, 1388345439, 'Atletico Madrid', true, 120],
  [2019, 1388345438, 'Barcelona', false, 90],
  [2022, 1388345444, 'Atletico Madrid', true, 90],
  [2023, 1388345440, 'Barcelona', false, 90],
  [2024, 1388345438, 'Real Sociedad', true, 90],
  [2025, 1388345439, 'Villarreal', true, 90],
  [2010, 1388345442, 'Barcelona', false, 120],
  [2015, 1388345438, 'Levante', true, 90],
  [2020, 1388345442, 'Barcelona', false, 90],
  [2020, 1388345447, 'Elche', true, 90],
  [2021, 1388345447, 'Villarreal', false, 120],
] as const)('saves every call, leg and award in the %i Copa final, draw %i', (year, draw, opponent, won, minutes) => {
  const signed = { ...sign(year), spanishCalendarEdition: 2 as const };
  seed(draw);
  let state = reload(advanceProSeason(signed, clubs, true, false, false, true));
  for (let i = 0; i < 76; i++) {
    const v = readPendingPlayedLeague(state)!;
    if (v.state === 'finished') break;
    state = advanceCareerPlayedLeague(state, clubs,
      v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
        : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
          : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' });
  }
  state = reload(state);
  const before = JSON.stringify(state);
  const offer = domesticFinalView(state, clubs);
  if (offer?.kind !== 'offer') throw Error('Missing cup final');
  expect(offer.cup).toBe('Copa del Rey');
  expect(offer.copa).toMatchObject({ opponent, year, date: copaFinalDate(year) });
  const { fixture } = offer;
  seed(44);
  const auto = reload(advanceCareerPlayedLeague(state, clubs, { kind: 'finish' }));
  const simulated = auto.seasons.at(-1)!;
  expect(simulated.cupRun!.stages.at(-1)!.opp).toBe(opponent);
  expect(simulated.playedDomesticFinal).toBeUndefined();
  expect(auto.phone?.world?.cups?.['La Liga']).toBe(simulated.domesticCup ? 'Real Madrid' : opponent);
  expect(JSON.stringify(state)).toBe(before);
  function play(action: DomesticAction) {
    const next = advanceCareerPlayedLeague(state, clubs, action);
    expect(next).not.toBe(state);
    state = reload(next);
    expect(advanceCareerPlayedLeague(state, clubs, action)).toBe(state);
  }
  play({ kind: 'cup-start', fixture });
  expect(advanceCareerPlayedLeague(state, clubs, { kind: 'finish' })).toBe(state);
  expect(advanceCareerPlayedLeague(state, clubs, { kind: 'cup-confirm', fixture })).toBe(state);
  for (let i = 0; i < 6; i++) {
    const v = domesticFinalView(state, clubs);
    if (v?.kind !== 'playing') throw Error('Lost the final on reload');
    if (v.match.stop) play({ kind: 'cup-call', id: v.match.stop.id, choice: 'commit' });
    else if (v.extraNeeded) play({ kind: 'cup-extra', fixture });
    else if (v.duel && !v.aim) play({ kind: 'cup-kick', fixture, aim: 'left' });
    else break;
  }
  seed(44);
  play({ kind: 'cup-confirm', fixture });
  const row = state.seasons.at(-1)!;
  const cup = readCupRun(row)!;
  expect(row.domesticCup).toBe(won);
  expect(readCareerPlayedLeague(row)).toEqual(readCareerPlayedLeague(simulated));
  expect(row.apps).toBe(simulated.apps);
  expect(cup.copa).toEqual(simulated.cupRun!.copa);
  expect(cup.stages.slice(0, -1)).toEqual(simulated.cupRun!.stages.slice(0, -1));
  expect(cup.copa!.legs.map(leg => leg.stage)).toEqual(year < 2019 ? ['early', 'QF', 'SF'] : ['SF']);
  expect(readDomesticFinal(row)?.mark.minutes).toBe(minutes);
  expect(getCareerTotals([row]).domesticCups).toBe(Number(won));
  expect(state.phone?.world?.cups?.['La Liga']).toBe(won ? row.club : opponent);
  const report = savedSeasonCompetitions(state, row).find(c => c.id === 'domestic')!;
  expect(report.matches).toHaveLength(4);
  expect(report.matches[3]).toMatchObject({ opponent, neutral: true });
  for (const [i, tie] of cup.stages.entries()) {
    const steps = savedCupSteps(state, row, report, i);
    expect(steps.length).toBeGreaterThan(1);
    const legs = cup.copa!.legs.find(l => l.stage === tie.stage);
    if (legs) {
      expect(steps.map(s => s.label)).toEqual(['First leg', 'Second leg', 'On aggregate']);
      expect(steps.map(s => s.score)).toEqual([legs.first, legs.second,
        [report.matches[i].goalsFor, report.matches[i].goalsAgainst]]);
    }
    if (i === 3 && year === 2021) expect(steps.some(step => step.shootout)).toBe(true);
  }
  const bad = structuredClone(row);
  bad.cupRun!.copa!.legs[0].first[0]++;
  expect(readCupRun(bad)).toBeNull();
  expect(readDomesticFinal(bad)).toBeNull();
  expect(savedCupSteps(state, bad, report, 3)).toEqual([]);
  const mismatch = structuredClone(row);
  mismatch.playedDomesticFinal!.opponent = 'River Plate';
  expect(readDomesticFinal(mismatch)).toBeNull();
});

// All three finish on nine points. The six meetings mirror 2010/11.
// Sociedad's overall goal difference is deliberately better than Levante's.
it('restarts a three-club tiebreak with the two clubs still level', () => {
  const year = 2010;
  const club = 'Real Madrid';
  const mini = ['Real Zaragoza', 'Levante', 'Real Sociedad'];
  const teams = historicalLaLigaMembers(year, club)!;
  const rest = [club, ...teams.filter(t => t !== club && !mini.includes(t))];
  const league = openPlayedLeague({ league: 'La Liga', year, club, seed: 35,
    members: teams.map(name => ({ club: name, strength: 61 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } })!;
  const meetings: Record<string, [number, number]> = {
    '0-1': [1, 0], '1-0': [1, 2], '0-2': [2, 1], '2-0': [2, 1], '1-2': [2, 1], '2-1': [1, 1],
  };
  function pair(home: string, away: string): [number, number] {
    const h = mini.indexOf(home), a = mini.indexOf(away);
    if (h >= 0 && a >= 0) return meetings[h + '-' + a];
    if (a >= 0) return pair(away, home).reverse() as [number, number];
    if (h < 0) return rest.indexOf(home) < rest.indexOf(away) ? [1, 0] : [0, 1];
    if (h > 0 && away === rest[2]) return [0, 0];
    return [0, h === 1 && away !== club ? 2 : 1];
  }
  league.rounds = playedLeagueView(league)!.rounds.map(({ matches }) => {
    const scores = matches.map(({ home, away }): [number, number] => {
      if (home === rest[1] && mini.indexOf(away) > 0) return [0, 1];
      return pair(home, away);
    });
    const own = matches.findIndex(m => m.home === club || m.away === club);
    return { scores, appearance: null, goals: [{ minute: 77, side: scores[own][0] ? 'home' : 'away' }] };
  });
  const tied = playedLeagueView(league)!.table.slice(-3);
  expect(tied.map(t => t.points)).toEqual([9, 9, 9]);
  expect(tied[2].goalDifference).toBeGreaterThan(tied[1].goalDifference);
  expect(tied.map(t => t.club)).toEqual(mini);
  render(<PlayedLeagueSeason view={playedLeagueView(league)!} disabled={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'Table' }));
  fireEvent.click(screen.getByText('How the table breaks ties'));
  const level = screen.getByText('3 clubs on 9 points').parentElement!;
  expect(level).toHaveTextContent('Only these clubs');
  expect(level).toHaveTextContent('Levante4 pts · +1 GD');
  expect(level).toHaveTextContent('Real Sociedad1 pt · -1 GD');
});
