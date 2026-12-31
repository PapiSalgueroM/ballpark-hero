import { afterEach, expect, it, vi } from 'vitest';
import { acceptOffer, advanceYouthYear, advanceProSeason, readPendingPlayedLeague, FALLBACK_CLUBS as clubs, frenchAcademyClubs, initCareer } from '@/lib/soccerCareerEngine';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { openPlayedLeague, playedLeagueView, replayFrenchTable } from '@/lib/soccerCareerPlayedLeague';
import { frenchAcademyPool, historicalLigue1Members, historicalLigue1Strength } from '@/lib/soccerCareerHistoricalLigue1';
import { clubLedgerSeason, leagueSeasonLine } from '@/lib/soccerCareerLeague';
import { adjustClubsForYear } from '@/lib/careerEras';
import { frenchOrder } from '@/data/ligue1Seasons';

afterEach(() => vi.restoreAllMocks());

function intake(club: string, year: number, age: 13 | 16, enabled = true) {
  let value = 2311597295;
  vi.spyOn(Math, 'random').mockImplementation(() => ((value = (Math.imul(value, 1664525) + 1013904223) >>> 0) / 4294967296));
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  return initCareer('Jo Fields', 'France', 'ST', '2010s', stats, 81, year, clubs, null, 88, null, null,
    club, age === 13 ? 13 : undefined, enabled);
}

it.each([13, 16] as const)('shows only the debut field at age %i without giving away the finishing order', age => {
  for (let year = 2005; year <= 2025; year++) {
    const options = frenchAcademyClubs(year - 18 + age, age);
    const names = options.map(c => c.name);
    expect(names).toEqual([...frenchOrder[year]].sort((a, b) => a.localeCompare(b, 'fr')));
    expect(new Set(options.map(c => c.id)).size).toBe(names.length);
    for (const name of names) expect(leagueSeasonLine({ name, league: 'Ligue 1' }, year))
      .toBe('Ligue 1, ' + year + '-' + String(year + 1).slice(-2));
  }
  expect(frenchAcademyClubs(2004 - 18 + age, age)).toEqual([]);
  expect(frenchAcademyClubs(2026 - 18 + age, age)).toEqual([]);
  expect(frenchAcademyClubs(NaN, age)).toEqual([]);
});

it('shows the shorter Division 1 names on dated French cards only', () => {
  const options = frenchAcademyClubs(2000, 13, clubs, 'from2003');
  for (const name of ['Bordeaux', 'Guingamp', 'Sedan']) {
    const card = { name, league: 'Ligue 1' };
    expect(leagueSeasonLine(card, 2000)).toBe('Division 1, 2000-01');
    expect(leagueSeasonLine(card, 2001)).toBe('Division 1, 2001-02');
    expect(leagueSeasonLine({ name, league: 'La Liga' }, 2000)).toBeNull();
    expect(clubLedgerSeason(name, 2000)).toBeNull();
  }
  expect(options.find(c => c.name === 'Bordeaux')?.league).toBe('Ligue 1');
  expect(options.find(c => c.name === 'Sochaux')?.league).toBe('');
  expect(leagueSeasonLine({ name: 'Montpellier', league: 'Ligue 1' }, 2000)).toBeNull();
  expect(frenchAcademyClubs(2000, 16, clubs, 'from2003')).toEqual([]);
});

it('requires the new intake to open 2003 and checks each club against the smaller 2001 field', () => {
  const options = frenchAcademyClubs(2001, 16, clubs, 'from2003');
  expect(options).toHaveLength(20);
  expect(options.map(c => c.name)).toEqual([...frenchOrder[2003]].sort((a, b) => a.localeCompare(b, 'fr')));
  expect(options.filter(c => c.league !== 'Ligue 1').map(c => c.name).sort()).toEqual(['AC Ajaccio', 'Le Mans', 'Nice', 'Strasbourg', 'Toulouse']);
  for (const club of options) {
    const line = leagueSeasonLine(club, 2001);
    expect(line).toBe(club.league ? 'Division 1, 2001-02' : null);
    expect(leagueSeasonLine({ ...club, league: 'Ligue 1' }, 2003)).toBe('Ligue 1, 2003-04');
  }
  expect(frenchAcademyClubs(2001, 16, clubs)).toEqual([]);
  expect(frenchAcademyClubs(2001, 16, clubs, true)).toEqual([]);
  expect(historicalLigue1Members(2003, 'Monaco', true)).toBeNull();
  expect(historicalLigue1Members(2003, 'Monaco', 'from2003')).toEqual([...frenchOrder[2003]].sort());
  const strength = historicalLigue1Strength(2003);
  expect(strength('Marseille')).toBeGreaterThan(strength('PSG'));
  for (const name of ['Metz', 'Le Mans', 'Toulouse']) expect(strength(name)).toBe(1);
});

it('separates the 2002 intake from the 2004 field and never uses the finishing order for opening strength', () => {
  const names = frenchAcademyClubs(2002, 16, clubs, true);
  expect(names.map(c => c.name)).toEqual([...frenchOrder[2004]].sort((a, b) => a.localeCompare(b, 'fr')));
  expect(names.filter(c => c.league !== 'Ligue 1').map(c => c.name).sort()).toEqual(['Caen', 'Istres', 'Metz', 'Saint-Étienne', 'Toulouse']);
  expect(frenchAcademyClubs(2002, 16, clubs)).toEqual([]);
  expect(historicalLigue1Members(2004, 'PSG')).toBeNull();
  const field = historicalLigue1Members(2004, 'PSG', true)!;
  expect(field).toEqual([...frenchOrder[2004]].sort());
  const strength = historicalLigue1Strength(2004);
  expect(strength('PSG')).toBeGreaterThan(strength('Lille'));
  for (const team of ['Caen', 'Istres', 'Saint-Étienne']) expect(strength(team)).toBe(1);
  const regular = { league: 'Ligue 1' as const, year: 2004, club: 'PSG', seed: 56,
    members: field.map(club => ({ club, strength: 60 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } };
  expect(openPlayedLeague(regular)).toBeNull();
  const dated = { ...regular, frenchCalendar: 'ligue-1-v1' as const };
  expect(playedLeagueView(openPlayedLeague(dated)!)?.totalRounds).toBe(38);
  expect(openPlayedLeague({ ...dated, frenchDiscipline: 1 })).toBeNull();
  expect(openPlayedLeague({ ...dated, members: [...regular.members].reverse() })).toBeNull();
  expect(openPlayedLeague({ ...dated, year: 2003 })).toBeNull();
});

it('keeps archived card spellings out of unqualified and wrong-division lookups', () => {
  for (const [name, year] of [['Nancy', 2005], ['Metz', 2019], ['Dijon', 2019], ['Reims', 2019]] as const) {
    expect(clubLedgerSeason(name, year)).toBeNull();
    expect(leagueSeasonLine({ name, league: 'Ligue 2' }, year)).toBeNull();
    expect(leagueSeasonLine({ name, league: 'Ligue 1' }, year)).toMatch(/^Ligue 1,/);
  }
  expect(leagueSeasonLine({ name: 'Dijon', league: 'Ligue 1' }, 2025)).toBeNull();
});

it('separates academy membership at intake from a later promotion', () => {
  let state = intake('Brest', 2014, 13);
  expect(state.currentLeague).toBe('');
  for (let i = 0; i < 4; i++) state = advanceYouthYear(state, clubs);
  expect(state.currentLeague).toBe('');
  const offers = state.pendingOffers.filter(o => o.club.name === 'Brest');
  expect(offers).toHaveLength(1);
  expect(offers[0]).toMatchObject({ isHomegrown: true, club: { league: 'Ligue 1' } });
  const signed = acceptOffer(state, offers[0]);
  expect(signed.currentClub).toBe('Brest');
  expect(signed.currentLeague).toBe('Ligue 1');
});

it('only adds the parent to the right intake and never mutates the market', () => {
  const youth = intake('Saint-Étienne', 2017, 16);
  const market = adjustClubsForYear(clubs, 2019);
  const original = structuredClone(market);
  const pool = frenchAcademyPool(youth, market);
  expect(pool.filter(c => c.name === 'Saint-Étienne')).toHaveLength(1);
  expect(pool).toHaveLength(market.length + 1);
  expect(market).toEqual(original);
  for (const change of [{ frenchAcademyYear: undefined }, { frenchAcademyYear: 2018 }, { age: 17 },
    { nationality: 'Italy' }, { academyClubName: 'PSG' }, { currentClubCountry: 'France', currentClub: 'Nantes Youth' }]) {
    expect(frenchAcademyPool({ ...youth, ...change }, market)).toBe(market);
  }
});

it('uses the period league for Nantes while keeping the modern profile and old save untouched', () => {
  const old = intake('Nantes', 2017, 16, false);
  expect(old.frenchAcademyYear).toBeUndefined();
  const youth = intake('Nantes', 2017, 16);
  expect(youth.currentLeague).toBe('Ligue 1');
  const parent = advanceYouthYear(youth, clubs).pendingOffers.find(o => o.isHomegrown)!;
  expect(parent.club).toMatchObject({ name: 'Nantes', league: 'Ligue 1' });
  expect(clubs.find(c => c.name === 'Nantes')?.league).toBe('Ligue 2');
  expect(advanceYouthYear(old, clubs).pendingOffers.find(o => o.isHomegrown)?.club.league).toBe('Ligue 2');
});

it.each([2015, 2016])('uses %i goals scored before meetings and keeps the Bastia ruling out of simulated matches', year => {
  const club = 'PSG';
  const ledger = openPlayedLeague({ league: 'Ligue 1', year, club, seed: 35, frenchCalendar: 'ligue-1-v1',
    members: historicalLigue1Members(year, club)!.map(name => ({ club: name, strength: 61 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } })!;
  const rounds = playedLeagueView(ledger)!.rounds;
  expect(rounds.flatMap(r => r.matches).filter(m => m.rescheduled).map(m => m.sourceRound))
    .toEqual(year === 2015 ? [7, 9, 27, 28, 35, 35] : [17, 21, 24, 16, 31, 31]);
  const scores = rounds.map(r => r.matches.map(({ home, away }): [number, number] => {
    if (home === 'PSG' && away === 'Lyon') return [0, 1];
    if (home === 'PSG' && away === (year === 2015 ? 'Troyes' : 'Nancy')) return [4, 3];
    if (home === 'Marseille' && away === 'Lyon') return [1, 0];
    return [0, 0];
  }));
  const normal = replayFrenchTable(ledger, scores)!;
  // PSG and Lyon have equal points and difference. PSG lost the meeting but scored more.
  expect(normal.slice(1, 3).map(t => [t.club, t.points, t.goalDifference, t.goalsFor]))
    .toEqual([['PSG', 39, 0, 4], ['Lyon', 39, 0, 1]]);
  if (year === 2015) {
    expect(replayFrenchTable(ledger, scores, 'Bastia-Lyon')).toBeNull();
    expect(ledger.rounds).toEqual([]);
    return;
  }
  const withRuling = replayFrenchTable(ledger, scores, 'Bastia-Lyon')!;
  expect(withRuling.find(t => t.club === 'Lyon')).toMatchObject({ points: 41, wins: 2, goalsFor: 1 });
  expect(withRuling.find(t => t.club === 'Bastia')).toMatchObject({ points: 37, losses: 1, goalsAgainst: 0 });
  expect(replayFrenchTable(ledger, scores.slice(0, 1), 'Bastia-Lyon')).toBeNull();
  expect(replayFrenchTable(ledger, scores)).toEqual(normal);
  expect(ledger.rounds).toEqual([]);
});

it.each([2015, 2016] as const)('preserves the old French opening and rejects a schedule switch in %i', year => {
  const key = year === 2015 ? 'frenchCalendar2015' : 'frenchCalendar2016';
  const youth = intake('PSG', year - 2, 16);
  const entry = advanceYouthYear(youth, clubs);
  const signed = { ...acceptOffer(entry, entry.pendingOffers.find(o => o.isHomegrown)!),
    historicalLeagueFields: 1 as const, historicalLigue1: 1 as const };
  for (const flag of [undefined, 1] as const) {
    const career = advanceProSeason({ ...signed, [key]: flag }, clubs, true, false, false, true);
    const parsed = parseSoccerCareerSave(serializeSoccerCareerSave(career, 1));
    if (!isSoccerCareerSave(parsed)) throw Error('Invalid French season after reload');
    const saved = parsed as typeof career;
    const active = readPendingPlayedLeague(saved)!;
    expect(active.nextOwn!.date).toBe(flag ? year === 2015 ? '2015-08-07' : '2016-08-12' : undefined);
    if (year === 2015 && flag) {
      const moved = active.rounds.flatMap(r => r.matches).filter(m => m.rescheduled);
      expect(moved.map(m => m.sourceRound)).toEqual([7, 9, 27, 28, 35, 35]);
      expect(moved[4]).toMatchObject({ date: '2016-04-27', home: 'Lille', away: 'Angers' });
    }
    expect(readPendingPlayedLeague({ ...saved, [key]: flag ? undefined : 1 })).toBeNull();
  }
});
