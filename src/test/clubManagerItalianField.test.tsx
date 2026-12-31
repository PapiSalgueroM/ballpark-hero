import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { CupBracketCard } from '@/components/club-manager/CupBracketCard';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  engineRegistrations, ensureAllEraRosters, fixtureFor, loadCareer, playNextEntry, restoreEngineRegistrations,
  startCareer, trimCareer, type CareerState, type CustomClubSpec,
} from '@/lib/clubManager';
import { openingCoppaField, outsideCoppaField } from '@/lib/clubManagerItalianCup';
import { germanOfferRecord } from '@/lib/clubManagerGermanAppointment';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { keyedRng } from '@/lib/keyedRng';

const engine = engineRegistrations();
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 7, 1));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('2010 Italy'));
});
afterEach(() => {
  cleanup();
  restoreEngineRegistrations(engine);
  vi.restoreAllMocks();
});
const open = (club: string, rules = CAREER_RULES, era = 'era2010', spec?: CustomClubSpec) =>
  startCareer(club, era, spec, undefined, undefined, undefined, rules);
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
const draw = [
  ['Juventus', 'Catania'], ['Roma', 'Lazio'], ['Napoli', 'Bologna'], ['Inter Milan', 'Genoa'],
  ['Sampdoria', 'Udinese'], ['AC Milan', 'Bari'], ['Palermo', 'Chievo Verona'], ['Parma', 'Fiorentina'],
];
function offer(s: CareerState, club: string): CareerState {
  const application = { club, league: 'seriea2010', tier: 1 as const, season: 1, week: s.week,
    matchesLeft: 0, roll: 0, status: 'accepted' as const };
  return { ...s, jobHunt: { open: application, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } };
}

it.each(['Roma', 'Lazio'].flatMap(club => [1, 6].map(nights => ({ club, nights }))))(
  'starts $club on the correct side of the derby and keeps all eight ties on reload ($nights nights)', ({ club, nights }) => {
  const s = reload(open(club, nights === 1 ? { ...CAREER_RULES, italianCupDates: undefined } : CAREER_RULES))!;
  expect(s.italianCupField).toBe(1);
  expect(s.cupBracket?.map(t => [t.home, t.away])).toEqual(draw);
  expect(s.cupBracket?.filter(t => t.mine)).toEqual([s.cupBracket![1]]);
  const dates = s.calendar.filter(e => e.type === 'cup' && (e.cupRound === 'R16' || (e.coppaDate && [1214, 112, 113, 118, 119, 120].includes(e.coppaDate))));
  expect(dates).toHaveLength(nights);
  for (const date of dates.filter(e => e.coppaDate)) expect(fixtureFor(s, date)).toBeNull();
  const derby = nights === 1 ? s.calendar.find(e => e.type === 'cup')! : dates.find(e => e.cupRound === 'R16')!;
  expect(fixtureFor(s, derby))
    .toMatchObject({ home: club === 'Roma', opponent: club === 'Roma' ? 'Lazio' : 'Roma' });
  expect(s.boardObjectives?.some(o => o.id === 'cup')).toBe(true);
  render(<CupBracketCard career={s} />);
  expect(screen.getByText(/2010\/11 draw from the last 16/)).toBeTruthy();
});

it.each(['Brescia', 'Cagliari', 'Cesena', 'Lecce'])('does not assign %s a tie, a loss or an impossible board target', club => {
  const s = reload(open(club))!;
  expect(outsideCoppaField(s)).toBe(true);
  expect(s.cupRound).toBe('out');
  expect(s.cupExit).toBeNull();
  expect(s.cupDraw).toEqual({});
  expect(s.boardObjectives?.some(o => o.id === 'cup')).toBe(false);
  expect(s.cupBracket?.map(t => [t.home, t.away])).toEqual(draw);
  expect(s.cupBracket?.some(t => t.mine)).toBe(false);
  for (const e of s.calendar.filter(e => e.type === 'cup')) expect(fixtureFor(s, e)).toBeNull();
});

it('substitutes a created club in a qualifying slot without changing the next career', () => {
  const spec: CustomClubSpec = { name: 'Porto Lago', leagueId: 'seriea2010', stadium: 'Park', replacedClub: 'Bari',
    budgetTier: 'mid', identity: 'balanced', crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#aaaaaa', initials: 'PL' } };
  const s = reload(open(spec.name, CAREER_RULES, 'era2010', spec))!;
  // Normal creation always uses the lowest ranked side, even if the
  // caller suggests a different team. Check a qualifying slot separately.
  expect(s.customClub?.replacedClub).toBe('Cesena');
  expect(s.cupDraw).toEqual({});
  expect(s.cupBracket?.some(t => t.mine)).toBe(false);
  const qualifying = openingCoppaField({ ...s, customClub: spec });
  expect(qualifying[5]).toMatchObject({ home: 'AC Milan', away: spec.name, mine: true });
  expect(qualifying.map(t => [t.home, t.away])).toEqual(draw.map(([a, b]) => [a, b === 'Bari' ? spec.name : b]));
  const next = reload(open('AC Milan'))!;
  expect(openingCoppaField(next).map(t => [t.home, t.away])).toEqual(draw);
});

it('leaves a foreign league alone and transfers the actual cup field across two job changes', () => {
  let s = reload(open('Real Madrid'))!;
  expect(outsideCoppaField(s)).toBe(false);
  expect(s.italianAwayCup?.bracket.map(t => [t.home, t.away])).toEqual(draw);
  expect(s.italianAwayCup?.bracket.every(t => !t.mine)).toBe(true);
  while (s.week < 10) s = playNextEntry(s, { skipHalftime: true }).state;
  expect(germanOfferRecord(s, 'Cesena')?.cup).toBe('Outside the last 16');
  const cesena = reload(joinClubNow(offer(s, 'Cesena'))!)!;
  expect(outsideCoppaField(cesena)).toBe(true);
  expect(cesena.boardObjectives?.some(o => o.id === 'cup')).toBe(false);
  expect(cesena.cupBracket).toEqual(s.italianAwayCup!.bracket);
  const bari = reload(joinClubNow(offer(cesena, 'Bari'))!)!;
  expect(bari.cupDraw.R16).toBe('AC Milan');
  expect(bari.cupBracket?.filter(t => t.round === 'R16').map(t => [t.home, t.away])).toEqual(draw);
  expect(bari.cupBracket).toEqual(cesena.cupBracket!.map(t => ({ ...t, mine: t.home === 'Bari' || t.away === 'Bari' })));
  expect(bari.domesticCupScorers).toEqual(cesena.domesticCupScorers);
});

it('rejects the wrong slot, host, participant, opponent or winner path without repairing the save', () => {
  const s = open('Lazio');
  for (const change of [{ slot: 0 }, { home: 'Lazio', away: 'Roma' }, { away: 'Lecce' }, { mine: false }]) {
    const edited = { ...s, cupBracket: s.cupBracket!.map(t => t.slot === 1 ? { ...t, ...change } : t) };
    expect(reload(edited)).toBeNull();
  }
  expect(reload({ ...s, cupDraw: { R16: 'Palermo' } })).toBeNull();
  expect(reload({ ...s, cupBracket: s.cupBracket!.slice(1) })).toBeNull();
  let next = s;
  while (next.cupBracket!.length === 8) {
    const old = next.week;
    next = playNextEntry(next, { skipHalftime: true }).state;
    expect(next.week).toBeGreaterThan(old);
  }
  expect(reload(next)).toBeTruthy();
  const qf = next.cupBracket!.filter(t => t.round === 'QF');
  [qf[0].home, qf[1].home] = [qf[1].home, qf[0].home];
  expect(reload(next)).toBeNull();
});

it('refuses a redrawn foreign tie at offer time and leaves the old save intact', () => {
  const s = offer(open('Real Madrid'), 'Roma');
  const t = s.italianAwayCup!.bracket[0];
  [t.home, t.away] = [t.away, t.home];
  const before = JSON.stringify(s);
  expect(germanOfferRecord(s, 'Roma')).toBeNull();
  expect(joinClubNow(s)).toBeNull();
  expect(reload(s)).toBeNull();
  expect(JSON.stringify(s)).toBe(before);
});

it('preserves original simulated draws and keeps the archive off in other seasons', () => {
  const legacy = open('Cesena', { ...CAREER_RULES, italianCupField: undefined });
  expect(legacy.cupRound).toBe('R16');
  expect(reload(legacy)?.cupBracket).toEqual(legacy.cupBracket);
  expect(reload({ ...legacy, italianCupField: 1 })).toBeNull();
  for (const year of [2005, 2015, 2020]) {
    const s = open('Roma', CAREER_RULES, 'era' + year);
    expect(reload(s)?.italianCupField).toBeUndefined();
    expect(reload({ ...s, italianCupField: 1 })).toBeNull();
  }
});
