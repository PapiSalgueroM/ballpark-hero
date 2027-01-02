import { beforeAll, expect, it } from 'vitest';
import { bakedToCMPlayer } from '@/lib/clubManager';
import { italianDivision2010, italianSecondFinish2010 } from '@/lib/clubManagerItalianDivision';
import { bookItalianLoans2010, italianBorrowings2010, italianRegistrationDay2010 } from '@/lib/clubManagerItalianLoans';
import { italianLoanReturns2010, italianRestriction2010, italianSquad2010 } from '@/lib/clubManagerItalianRoster';
import { readWorldRoster, recordWorldRosterTransfer, type WorldRosterState } from '@/lib/clubManagerWorldRoster';

const start = { eraId: 'era2010', startYear: 2010, season: 1, week: 0, worldSeed: 0 };
let book: WorldRosterState;
beforeAll(() => { book = bookItalianLoans2010(start)!; });
const world = () => ({ ...start, worldRoster: JSON.parse(JSON.stringify(book)) as WorldRosterState });
const team = (club: string, round = 1) => italianSquad2010(club, 0, round)!;
const player = (club: string, name: string, round = 1) => team(club, round).find(p => p.n === name);
const active = (date: string) => italianBorrowings2010(world(), date)!;

it('uses the loan to Villacidrese instead of the stale Vicenza listings', () => {
  expect(italianRestriction2010('Vicenza', 'Nicola Dal Bosco', 1987)).toBe('away');
  expect(italianRestriction2010('Vicenza', 'Nicola Dal Bosco', 1988)).toBeNull();
  expect(player('Vicenza', 'Nicola Dal Bosco')).toBeUndefined();
  expect(team('Vicenza')).toHaveLength(24);
  expect(italianSecondFinish2010(0)!.playoffTeams.flatMap(c => c.players).some(p => p.name === 'Nicola Dal Bosco')).toBe(false);
});

it('does not give a sole owner to shared registrations, disputed loans or loans between co-owners', () => {
  const desk = italianRegistrationDay2010(world(), '2010-09-01')!;
  for (const [club, name, hold] of [
    ['Empoli', 'Flavio Lazzari', 'shared'], ['Crotone', 'Emmanuel Ledesma', 'shared'],
    ['Vicenza', 'Mattia Minesso', 'jointLoan'], ['Piacenza', 'Daniele Cacia', 'jointLoan'],
    ['Empoli', 'Diego Fabbrini', 'jointLoan'], ['Vicenza', 'Giacomo Tulli', 'jointLoan'],
    ['Ascoli', 'Milan Djuric', 'jointLoan'], ['Frosinone', 'Francesco Di Tacchio', 'review'],
  ]) {
    const p = player(club, name)!;
    expect(desk.transferHold(club, bakedToCMPlayer(p))).toBe(hold);
    expect(world().worldRoster.records.some(r => r.key === p.worldRosterKey)).toBe(false);
  }
  const duric = player('Crotone', 'Milan Djuric', 24)!;
  expect(desk.transferHold('Crotone', bakedToCMPlayer(duric))).toBe('jointLoan');
});

it('carries Immobile across the January boundary once and preserves parent ownership', () => {
  const source = world();
  const p = player('Siena', 'Ciro Immobile', 23)!;
  const next = player('Grosseto', 'Ciro Immobile', 24)!;
  expect(next.worldRosterKey).toBe(p.worldRosterKey);
  expect(next.originClub).toBe('Siena');
  expect(player('Siena', 'Ciro Immobile', 24)).toBeUndefined();
  expect(player('Grosseto', 'Ciro Immobile', 23)).toBeUndefined();
  expect(p.loan).toEqual({ from: 'Juventus', end: '2011-01-24', basis: 'winter' });
  expect(next.loan).toEqual({ from: 'Juventus', end: '2011-06-30', basis: 'season' });
  const before = JSON.stringify(source);
  for (const [date, club] of [['2011-01-23', 'Siena'], ['2011-01-24', 'Grosseto'],
    ['2011-06-29', 'Grosseto'], ['2011-06-30', 'Juventus']]) {
    const day = italianRegistrationDay2010(source, date)!;
    const rows = ['Siena', 'Grosseto', 'Juventus'].flatMap(c =>
      day.club(c, c === 'Siena' ? [bakedToCMPlayer(p)] : []).filter(a => a.worldRosterKey === p.worldRosterKey)
        .map(a => [c, a.onLoan ?? false, day.transferHold(c, a)]));
    expect(rows).toEqual([[club, club !== 'Juventus', club === 'Juventus' ? null : 'loan']]);
  }
  expect(JSON.stringify(source)).toBe(before);
});

it('keeps the original stats when registrations change and separates playoff starts', () => {
  const before = italianDivision2010(19, 23)!;
  const after = italianDivision2010(19, 42)!;
  const first = before.teams.find(c => c.club === 'Siena')!.players.find(p => p.name === 'Ciro Immobile')!;
  const later = after.teams.flatMap(c => c.players.filter(p => p.name === first.name));
  expect(first.minutes).toBeGreaterThan(0);
  expect(later.find(p => !p.registered)).toEqual({ ...first, registered: false });
  expect(later.filter(p => p.registered)).toHaveLength(1);
  expect(after.reports.slice(0, 23)).toEqual(before.reports);
  const final = italianSecondFinish2010(19)!;
  expect(final.playoffTeams.find(c => c.club === 'Siena')!.players.some(p => p.name === first.name)).toBe(false);
});

it('keeps Adiyiah at Partizan instead of making him selectable by Milan in February', () => {
  const id = player('Reggina', 'Dominic Adiyiah')!.worldRosterKey;
  expect(active('2011-01-30').find(l => l.key === id)?.club).toBe('Reggina');
  expect(active('2011-01-31').find(l => l.key === id)?.club).toBe('Partizan');
  expect(active('2011-02-01')).toHaveLength(77);
  const day = italianRegistrationDay2010(world(), '2011-02-01')!;
  expect(day.club('AC Milan', []).some(p => p.worldRosterKey === id)).toBe(false);
  expect(day.club('Partizan', []).find(p => p.worldRosterKey === id)?.loanFrom).toBe('AC Milan');
});

it.each(['release', 'retire', 'permanent'] as const)('never revives a player after a %s record', kind => {
  const old = world();
  const record = old.worldRoster.records.find(r => r.player.name === 'Ciro Immobile')!;
  const next = recordWorldRosterTransfer({ ...old, clubName: 'Juventus', squad: [] }, {
    from: 'Juventus', to: kind === 'permanent' ? 'Bologna' : null, kind, player: record.player,
  });
  const loaded = JSON.parse(JSON.stringify(next));
  expect(readWorldRoster(loaded)!.records.find(r => r.key === record.key)!.owner)
    .toBe(kind === 'permanent' ? 'Bologna' : null);
  for (const date of ['2010-09-01', '2011-01-24', '2011-06-29']) {
    expect(italianBorrowings2010(loaded, date)!.some(l => l.key === record.key)).toBe(false);
  }
  const day = italianRegistrationDay2010(loaded, '2011-01-24')!;
  const stale = bakedToCMPlayer(player('Siena', 'Ciro Immobile')!);
  const visible = ['Juventus', 'Siena', 'Grosseto', 'Bologna'].filter(team =>
    day.club(team, [stale]).some(p => p.worldRosterKey === record.key));
  expect(visible).toEqual(kind === 'permanent' ? ['Bologna'] : []);
  expect(bookItalianLoans2010(loaded)).toBeNull();
});

it('rejects a partial book, a late attempt to open one, invalid dates and malformed copies', () => {
  const source = world();
  const corrupt = world();
  corrupt.worldRoster.records[0].key = 'wrong';
  expect(bookItalianLoans2010(corrupt)).toBeNull();
  expect(italianBorrowings2010(corrupt, '2010-09-01')).toBeNull();
  source.worldRoster.records.splice(0, 77);
  const old = JSON.stringify(source);
  expect(bookItalianLoans2010(source)).toBeNull();
  expect(italianRegistrationDay2010(source, '2010-09-01')).toBeNull();
  expect(italianBorrowings2010(source, '2011-06-30')).toBeNull();
  expect(JSON.stringify(source)).toBe(old);
  for (const invalid of [{ season: 2 }, { eraId: 'era2015' }, { week: 1 }, { worldSeed: -1 }, { startYear: 2005 }]) {
    expect(bookItalianLoans2010({ ...start, ...invalid })).toBeNull();
  }
  for (const date of ['2010-08-31', '2011-02-29', '2011-06-31', '2011-07-01', '2011-1-8', '']) {
    expect(italianBorrowings2010(world(), date)).toBeNull();
  }
  for (const bad of [-1, 2.1, NaN, Infinity, 0x100000000]) {
    expect(italianSquad2010('Siena', bad, 1)).toBeNull();
    expect(italianLoanReturns2010(bad)).toBeNull();
  }
  expect(italianSquad2010('Bari', 0, 1)).toBeNull();
  for (const round of [0, 1.5, 44]) expect(italianSquad2010('Siena', 0, round)).toBeNull();
});
