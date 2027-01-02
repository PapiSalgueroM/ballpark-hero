// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ERA_LEAGUES, bakedToCMPlayer } from '@/lib/clubManager';
import { ITALIAN_OPENING_2010 } from '@/data/clubManagerItalianOpening';
import { italianEntrantIdentity2011, italianIntake2011 } from '@/lib/clubManagerItalianIntake';
import { italianSquad2010, italianLoanReturns2010 } from '@/lib/clubManagerItalianRoster';
import { bookItalianLoans2010, italianRegistrationDay2010 } from '@/lib/clubManagerItalianLoans';
import { recordWorldRosterTransfer, type WorldRosterState } from '@/lib/clubManagerWorldRoster';

const fixture = (name: string) => readFileSync('scripts/qa/fixtures/italy2010/' + name + '.tsv', 'utf8')
  .trim().split(/\r?\n/).slice(1).map(s => s.split('\t'));
const claims = fixture('agreements');
const start = { eraId: 'era2010', startYear: 2010, season: 1, worldSeed: 0, week: 0 };
const opening = { ...start, worldRoster: bookItalianLoans2010(start)! };

it('ties the three announcements to the original sheet IDs, dates and birth years', () => {
  expect(claims.map(r => r[0])).toEqual(['142910', '89360', '164210']);
  for (const [id, club, name, born, day, reported, , , , source] of claims) {
    expect(source).toMatch(/^https:\/\/archivio\.tuttomercatoweb\.com\//);
    expect(reported < day).toBe(true);
    const later = day.startsWith('2011');
    const rows = fixture(later ? 'entrants' : 'sheets').filter(r => r[2] === id);
    expect(rows).toHaveLength(1);
    const [row] = rows;
    expect([row[0], row[4], row[6]]).toEqual([club, name, born]);
    const dates = later ? fixture('entrant-matches').filter(r => r[0] === club).map(r => [r[5], r[6]])
      : fixture('clubs').find(r => r[0] === club)![4].split(',').map(pair => pair.split(':'));
    expect(dates.filter(([, match]) => row[7].split(',').includes(match)).map(([date]) => date).sort()[0]).toBe(day);
  }
});

it('separates the three-year purchase report and share renewal from any automatic sale or loan return', () => {
  const previous = JSON.stringify(opening);
  for (const [id, club, name, , , reported, kind, years, other] of claims.slice(0, 2)) {
    const row = italianSquad2010(club, 0, 1)!.find(p => p.n === name)!;
    const player = bakedToCMPlayer(row);
    const expected = { id: +id, kind, reported, ...(years ? { from: other, years: +years } : { with: other }) };
    expect(italianLoanReturns2010(0)!.some(r => r.key === row.worldRosterKey)).toBe(false);
    for (const date of ['2010-09-01', '2011-01-31', '2011-06-30']) {
      const desk = italianRegistrationDay2010(JSON.parse(previous), date)!;
      expect(desk.reportedAgreement(row.worldRosterKey)).toEqual(expected);
      expect(desk.reportedAgreement(row.worldRosterKey + ':copy')).toBeUndefined();
      expect(desk.transferHold(club, player)).toBe('review');
    }
    const moved = recordWorldRosterTransfer({ ...opening, clubName: club, squad: [player] },
      { from: club, to: 'Bologna', player, kind: 'permanent', since: 0 });
    const desk = italianRegistrationDay2010(JSON.parse(JSON.stringify(moved)), '2010-09-02')!;
    expect(desk.reportedAgreement(row.worldRosterKey)).toBeUndefined();
    expect(desk.club('Bologna', []).filter(p => p.name === name)).toHaveLength(1);
  }
  expect(JSON.stringify(opening)).toBe(previous);
});

it('leaves Mário Rui out until his first September sheet and respects a prior sale', () => {
  const up = ['Atalanta', 'Siena', 'Novara'], down = ['Brescia', 'Bari', 'Sampdoria'];
  const out = ['Piacenza', 'Triestina', 'Portogruaro', 'Frosinone'];
  const moves = { up, down, out,
    top: ERA_LEAGUES.era2010.find(l => l.id === 'seriea2010')!.clubs.filter(c => !down.includes(c)).concat(up),
    retainedSecond: ITALIAN_OPENING_2010.map(t => t.club).filter(c => !up.includes(c) && !out.includes(c)).concat(down),
  };
  const book: WorldRosterState = { eraId: 'era2010', version: 1, records: [] };
  const year = { ...start, season: 2, worldRoster: book };
  const [id, club, name, born, day, reported, kind, years] = claims[2];
  const at = (date: string, state = year) =>
    italianIntake2011(state, moves, date)!.clubs.find(c => c.club === club)!.rows.find(r => r.id === +id);
  expect(at('2011-09-09')).toBeUndefined();
  expect(at(day)).toMatchObject({ name, status: 'review', other: 'Parma',
    reportedAgreement: { id: +id, kind, years: +years, reported } });
  expect(at(day)?.reportedLoan).toBeUndefined();
  expect(at(day)?.player).toBeUndefined();
  const player = bakedToCMPlayer({ n: name, a: 2010 - +born, p: 'LB', r: 69, v: 1 });
  expect(italianEntrantIdentity2011(year, moves, day, club, +id, player)).toBeNull();
  const bought = recordWorldRosterTransfer({ ...year, clubName: 'Bologna', squad: [] },
    { from: 'Parma', to: 'Bologna', player, kind: 'permanent', since: 0, marketPurchase: true });
  const saved = JSON.parse(JSON.stringify(bought));
  expect(at(day, saved)).toMatchObject({ status: 'elsewhere', owner: 'Bologna' });
  expect(at(day, saved)?.reportedAgreement).toBeUndefined();
  expect(book.records).toEqual([]);
});
