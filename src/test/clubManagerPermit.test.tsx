import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { LoanPermit, WorkPermit } from '@/components/club-manager/WorkPermit';
import { ensureAllEraRosters, startCareer, loadCareer, historicalWorkPermit, playNextEntry, squadPlacesUsed,
  buildMarket, type CareerState } from '@/lib/clubManager';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { ASCOLI_2005 } from '@/data/clubManagerAscoli2005';
import { RACING_2005 } from '@/data/clubManagerRacing2005';
import { escMinimum, escPlaces, permitExceptions, faPermitWindow, permitSource, permitEstimate, permitPercent, weightedMinutes, type Band } from '@/lib/clubManagerPermit';
import { keyedRng } from '@/lib/keyedRng';

beforeAll(() => ensureAllEraRosters());
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('work permits')); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const start = (club: string) => startCareer(club, 'now', undefined, undefined, undefined, undefined, { latestRosters: true });

it('uses confirmed membership in the right season and never the default league of an unknown club', () => {
  const first = start('Arsenal');
  expect(faPermitWindow(first)).toBe(true);
  expect(faPermitWindow(start('West Ham'))).toBe(true);
  for (const club of ['Barcelona', 'Cardiff City', 'Swansea City', 'Wrexham']) expect(faPermitWindow(start(club))).toBe(false);
  expect(faPermitWindow({ ...first, week: first.calendar.length })).toBe(false);
  expect(faPermitWindow({ ...first, season: 2 })).toBe(false);
  expect(faPermitWindow({ ...first, startYear: 2020 })).toBe(false);
  expect(permitSource(first, 'Missing Club')).toEqual({ band: undefined, domesticLoan: false });
  for (const [club, band] of [['Liverpool', 1], ['Barcelona', 1], ['Wrexham', 2],
    ['Celtic', 3], ['Bayern Munich', 1]] as const) {
    expect(permitSource(first, club), club).toEqual({ band, domesticLoan: ['Liverpool', 'Wrexham'].includes(club) });
  }
});

it('rounds only the final percentage and agrees with every row of the international table', () => {
  expect(['0', '0.49', '0.50', '29.49', '29.50', '99.5', '100.00'].map(permitPercent)).toEqual([0, 0, 1, 29, 30, 100, 100]);
  for (const value of ['100.01', '-1', '1e2', '30%', '30.499', '', ' ']) expect(permitPercent(value)).toBeNull();
  const pass = -1;
  const rows = [
    [90, pass, pass, pass, pass, 2], [80, pass, pass, pass, pass, 1], [70, pass, pass, pass, pass, 0],
    [60, pass, pass, pass, 10, 0], [50, pass, pass, 10, 8, 0], [40, pass, pass, 9, 7, 0],
    [30, pass, 10, 8, 6, 0], [20, 10, 9, 7, 0, 0], [10, 9, 8, 0, 0, 0],
    [1, 8, 7, 0, 0, 0], [0, 0, 0, 0, 0, 0],
  ];
  for (let international = 0; international <= 100; international++) {
    const row = rows.find(r => international >= r[0])!;
    for (let rank = 0; rank < 5; rank++) {
      const result = permitEstimate({ international, rank });
      expect(result.automatic ? pass : result.international).toBe(row[rank + 1]);
    }
  }
  expect(permitEstimate({ international: 100 }).automatic).toBe(false);
});

it('counts the better domestic route once and keeps the four different club and competition inputs separate', () => {
  const rows = [[12, 10, 8, 6, 4, 2], [11, 9, 7, 5, 3, 1], [10, 8, 6, 4, 2, 0],
    [9, 7, 5, 3, 1, 0], [8, 6, 4, 2, 0, 0], [7, 5, 3, 1, 0, 0], [6, 4, 2, 0, 0, 0]];
  for (const league of [1, 2, 3, 4, 5, 6] as Band[]) {
    const first = { league, eligibleClub: true };
    expect(permitEstimate({ league }).total).toBe(0);
    expect(permitEstimate(first).quality).toBe(rows[0][league - 1]);
    for (const [i, row] of rows.entries()) {
      const minutes = 90 - i * 10;
      expect(permitEstimate({ league, minutes }).domestic).toBe(row[league - 1]);
      expect(permitEstimate({ league, minutes, youthDebut: true }).domestic).toBe(Math.max(7 - league, row[league - 1]));
    }
    expect(permitEstimate({ league, minutes: 29 }).domestic).toBe(0);
    expect(permitEstimate({ lastLeague: league, finish: 7 }).position).toBe(Number(league > 1));
    expect(permitEstimate({ lastLeague: league, finish: 6 }).position).toBe(7 - league);
  }
  expect(permitEstimate({ competition: 2, continent: 80, lastCompetition: 3, progression: 5, lastLeague: 1, finish: 4 }))
    .toMatchObject({ continental: 4, progress: 1, position: 4, total: 9, short: 6 });
  expect(permitEstimate({ competition: 1, continent: 30, lastCompetition: 2, progression: 6 }))
    .toMatchObject({ continental: 4, progress: 7, short: 4 });
  expect(permitEstimate({ league: 2, eligibleClub: true, minutes: 39 }).short).toBe(1);
  expect(permitEstimate({ league: 2, eligibleClub: true, minutes: 40 }).short).toBe(0);
});

it('keeps an estimate separate from a signing and discards evidence on changing targets', () => {
  const career = start('Arsenal');
  const players = ['Liverpool', 'Barcelona'].map(club => buildMarket(career).find(p => p.club === club)!);
  const before = JSON.stringify(career);
  const view = render(<WorkPermit career={career} players={players} />);
  const choose = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByText('Check work permit'));
  choose('Work status to check', '2');
  expect(screen.getByText(/permanent move needs/)).toBeTruthy();
  choose('Player on this page', '1');
  expect(screen.getByLabelText('Work status to check')).toHaveValue('0');
  choose('Work status to check', '2');
  expect(screen.getByText(/overseas loan/)).toBeTruthy();
  fireEvent.click(screen.getByLabelText(/Made a league/));
  expect(screen.getByRole('status')).toHaveTextContent('12 points');
  choose(/League minutes played/, '29,50');
  expect(screen.getByRole('status')).toHaveTextContent('18 points');
  choose(/League minutes played/, '120');
  expect(screen.getByRole('status')).toHaveTextContent('highlighted');
  expect(screen.getByRole('status')).not.toHaveTextContent('18 points');
  view.rerender(<WorkPermit career={career} players={[players[0]]} />);
  expect(screen.getByLabelText('Work status to check')).toHaveValue('0');
  expect(JSON.stringify(career)).toBe(before);
});

const old = (club: string, historicalRoster: typeof ASCOLI_2005 | typeof RACING_2005 = ASCOLI_2005) =>
  turnOnNoSack(startCareer(club, 'era2005', undefined, undefined, undefined, undefined,
    { historicalMatchdayCover: 1, historicalTransferCover: 1, inSeasonRatings: true, historicalRoster }));

it('hides the 2005 loan on older editions, other teams and a second season', () => {
  expect(historicalWorkPermit(old('Ascoli', RACING_2005))).toBeUndefined();
  expect(historicalWorkPermit(old('Arsenal'))).toBeUndefined();
  expect(historicalWorkPermit({ ...old('Udinese'), season: 2 })).toBeUndefined();
});

it.each(['Ascoli', 'Udinese'])('shows %s the permit on the same day the playing registration changes', club => {
  let state = old(club);
  const loan = (s: CareerState) => s.squad.filter(p => p.name === 'Abel Aguilar').length;
  const borrowing = club === 'Ascoli';
  const view = render(<LoanPermit career={state} />);
  expect(screen.getByLabelText('Loan permit')).toHaveTextContent('Neither club can pick him');
  expect(historicalWorkPermit(state)).toMatchObject({ pending: true, held: borrowing, clearance: '2005-10-15', end: '2006-01-04' });
  const phases = new Set<string>();
  for (let week = 0; week < 40; week++) {
    const permit = historicalWorkPermit(state);
    if (!permit) break;
    const pending = permit.day < '2005-10-15';
    expect(permit.pending).toBe(pending);
    expect(loan(state)).toBe(Number(borrowing && !pending));
    if (borrowing) expect(squadPlacesUsed(state)).toBe(state.squad.length + Number(pending));
    const phase = pending ? 'waiting' : 'cleared';
    if (!phases.has(phase)) {
      const saved = loadCareer(JSON.stringify(state))!;
      expect(historicalWorkPermit(saved)).toEqual(permit);
      view.rerender(<LoanPermit career={saved} />);
      expect(screen.getByLabelText('Loan permit')).toHaveTextContent(pending ? 'Waiting for' : 'Work permit cleared');
      phases.add(phase);
    }
    const next = playNextEntry(state, { skipHalftime: true });
    expect(next.blocked).toBeFalsy();
    state = next.state;
  }
  expect([...phases]).toEqual(['waiting', 'cleared']);
  expect(loan(state)).toBe(Number(!borrowing));
  expect(historicalWorkPermit(state)).toBeUndefined();
  view.rerender(<LoanPermit career={state} />);
  expect(screen.queryByLabelText('Loan permit')).toBeNull();
});

it('weights days, not pooled minutes, and rounds once across registration changes and gaps', () => {
  const spells = [
    { days: '100', available: '900', played: '450', band: 4 },
    { days: '250', available: '300', played: '180', band: 2 },
  ];
  expect(weightedMinutes(spells, '15', false)).toEqual({ percent: 55, band: 2, singleCup: false });
  expect(weightedMinutes(spells.slice().reverse(), '15', false)).toEqual(weightedMinutes(spells, '15', false));
  const once = (played: string) => weightedMinutes([{ days: '365', available: '10000', played, band: 1 }], '0', false);
  expect(once('2949')).toMatchObject({ percent: 29 });
  expect(once('2950')).toMatchObject({ percent: 30 });
  const fraction = (days: string, played: string) => ({ days, played, available: '200', band: 1 });
  expect(weightedMinutes([fraction('182', '59'), fraction('183', '58')], '0', false)).toMatchObject({ percent: 29 });
  expect(weightedMinutes([fraction('182', '59'), fraction('183', '59')], '0', false)).toMatchObject({ percent: 30 });
  expect(weightedMinutes([fraction('180', '0'), { ...fraction('185', '180'), band: 5 }], '0', false))
    .toMatchObject({ percent: 46, band: 5 });
});

it('counts continental minutes in full at the sole participating club, including a free agent gap', () => {
  const first = { days: '100', available: '90', played: '72', band: 2 };
  const inactive = { days: '200', available: '', played: '', band: 0 };
  const second = { ...inactive, played: '0', available: '900', band: 1 };
  expect(weightedMinutes([first, inactive], '65', true)).toEqual({ percent: 80, band: 2, singleCup: true });
  expect(weightedMinutes([first, second], '65', true)).toEqual({ percent: 22, band: 2, singleCup: false });
  expect(weightedMinutes([first, { ...second, played: '450' }], '65', true))
    .toEqual({ percent: 49, band: 1, singleCup: false });
  expect(weightedMinutes([inactive], '165', true)).toMatchObject({ percent: 0, singleCup: false });
  expect(weightedMinutes([inactive], '165', false)).toHaveProperty('error');
});

it('rejects overbooking, missing days, malformed minutes and impossible bands without retaining a result', () => {
  const club = { days: '352', available: '90', played: '90', band: 2 };
  for (const patch of [{ days: '351' }, { days: '353' }, { days: '-1' }, { played: '91' }, { played: '89.9' },
    { played: '' }, { available: '00' }, { available: '1e2' }, { band: 7 }, { band: 1.5 }, { band: NaN }]) {
    expect(weightedMinutes([{ ...club, ...patch }], '13', false)).toHaveProperty('error');
  }
  for (const gap of ['-1', '', '366', '13.0']) expect(weightedMinutes([club], gap, false)).toHaveProperty('error');
  expect(weightedMinutes([], '365', false)).toHaveProperty('error');
  expect(weightedMinutes([{ ...club, band: 4 }], '13', true)).toHaveProperty('error');
});

it('compares the parent and borrower once without boosting debut, minutes or cup points', () => {
  const bands = [1, 2, 3, 4, 5, 6] as Band[];
  for (const league of bands) for (const parentAppearance of bands) {
    const base = { league, minutes: 40, youthDebut: true, eligibleClub: true, competition: 2 as const, continent: 75 };
    const without = permitEstimate(base);
    const result = permitEstimate({ ...base, parentAppearance });
    expect(result.quality).toBe(14 - 2 * Math.min(league, parentAppearance));
    expect(result.domestic).toBe(without.domestic);
    expect(result.continental).toBe(without.continental);
    expect(result.total - without.total).toBe(result.quality - without.quality);
  }
  expect(permitEstimate({ parentAppearance: 1 }).quality).toBe(0);
  expect(permitEstimate({ league: 5, minutes: 40, minutesLeague: 1, eligibleClub: true, youthDebut: true }))
    .toMatchObject({ quality: 4, domestic: 7, total: 11 });
});

it('replaces manual figures only while a valid split is active and resets on a different player', () => {
  const career = start('Arsenal');
  const players = ['Liverpool', 'Barcelona'].map(club => buildMarket(career).find(p => p.club === club)!);
  const before = JSON.stringify(career);
  render(<WorkPermit career={career} players={players} />);
  const click = (label: string) => fireEvent.click(screen.getByText(label));
  const set = (label: string | RegExp, value: string, index = 0) =>
    fireEvent.change(screen.getAllByLabelText(label)[index], { target: { value } });
  click('Check work permit');
  set('Work status to check', '2');
  set('Current club’s league', '5');
  set('League minutes played (%)', '90');
  set(/On loan and played/, '1');
  expect(screen.getByRole('status')).toHaveTextContent('16 points');
  click('Split league minutes by club');
  expect(screen.getByRole('status')).toHaveTextContent('Finish the league');
  set('Days', '100'); set('Played', '450'); set('Available', '900');
  set('League', '2', 1); set('Days', '250', 1); set('Played', '180', 1); set('Available', '300', 1);
  set('Days without a club', '15');
  expect(screen.getByRole('status')).toHaveTextContent('18 points');
  click('Add another club');
  expect(screen.getByRole('status')).not.toHaveTextContent('18 points');
  click('Remove Club 3');
  expect(screen.getByRole('status')).toHaveTextContent('18 points');
  click('Use one league percentage');
  expect(screen.getByRole('status')).toHaveTextContent('16 points');
  set('Player on this page', '1'); set('Work status to check', '2');
  expect(screen.getByRole('status')).toHaveTextContent('0 points');
  expect(screen.getByLabelText(/On loan and played/)).toHaveValue('0');
  expect(JSON.stringify(career)).toBe(before);
});

it('separates the 10-point panel, youth panel and 24-month appearance tests from a grant', () => {
  const score = (total: number, automatic = false) => ({ total, automatic });
  for (let points = 0; points <= 20; points++) {
    const review = permitExceptions(score(points), 3, 5, 5);
    expect(review.panel).toBe(points >= 10 && points <= 14);
    expect(review.youth).toBe(points < 15);
    expect(review.canShowEvidence).toBe(points < 15);
    expect(permitExceptions(score(points, true), 3, 5, 5)).toMatchObject({
      ordinary: true, panel: false, youth: false, canShowEvidence: false,
    });
  }
  expect(permitExceptions(score(11), 0, 3, 1).ageEligible).toBeUndefined();
  expect(permitExceptions(score(11), 1, 3, 1)).toMatchObject({ panel: true, youth: false, ageEligible: false, canShowEvidence: false });
  expect(permitExceptions(score(9), 2, 3, 1)).toMatchObject({ panel: false, youth: false, canShowEvidence: true });
  expect(permitExceptions(score(9), 3, 3, 0)).toMatchObject({ panel: false, youth: true, canShowEvidence: false });
  for (const rank of [0, 1, 2, 3, 4]) for (const group of [1, 2, 3, 4, 5, 6]) {
    const required = group >= 5 || (group <= 2 && rank === 4) ? 5 : 1;
    expect(escMinimum(group, rank)).toBe(required);
    for (const games of [0, 1, 4, 5, 6]) {
      expect(permitExceptions(score(7), 2, group, games, rank).canShowEvidence).toBe(games >= required);
    }
  }
  for (const rank of [undefined, -1, 0.1, 5, Infinity]) expect(escMinimum(1, rank)).toBeUndefined();
  for (const games of [undefined, -1, 0.5, NaN, Infinity]) expect(permitExceptions(score(8), 3, 4, games).enough).toBeUndefined();
  expect(permitExceptions(score(8), 3, 0, 5).enough).toBeUndefined();
});

it('checks every published whole weighted percentage, both bonuses and over-allocation without cancelling an existing place', () => {
  for (let percent = 0; percent <= 100; percent++) for (let used = 0; used <= 4; used++) {
    for (const senior of [false, true]) for (const youth of [false, true]) {
      const base = [20, 25, 30, 35].filter(n => percent >= n).length;
      const limit = Math.min(4, base + [senior, youth].filter(Boolean).length);
      expect(escPlaces(percent, used, senior, youth)).toEqual({
        base, limit, used, open: Math.max(0, limit - used), afterSigning: used < limit ? used + 1 : null,
      });
    }
  }
  for (const n of [NaN, -1, 99.5, 101, Infinity]) expect(escPlaces(n, 0, false, false)).toBeUndefined();
  for (const n of [NaN, -1, 0.5, 5, Infinity]) expect(escPlaces(40, n, true, true)).toBeUndefined();
});

it('keeps loan places, the youth cutoff and panel evidence local to one target and discards invalid calculations', () => {
  const career = start('Arsenal');
  const players = ['Liverpool', 'Barcelona'].map(club => buildMarket(career).find(p => p.club === club)!);
  const snapshot = JSON.stringify(career);
  render(<WorkPermit career={career} players={players} />);
  const click = (label: string | RegExp) => fireEvent.click(screen.getByText(label));
  const set = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  click('Check work permit');
  set('Work status to check', '2');
  click('Check other routes');
  click(/Borrowing a player/);
  expect(screen.getByText(/parent keeps its place/)).toBeVisible();
  set('Weighted EQP minutes (%)', '25');
  set('ESC places in use', '4');
  expect(screen.getByText('0 free out of 2 · 3 in use')).toBeVisible();
  expect(screen.getByText(/Existing players keep/)).toBeVisible();
  click(/Senior bonus/);
  expect(screen.getByText('0 free out of 3 · 3 in use')).toBeVisible();
  click(/Youth bonus/);
  expect(screen.getByText(/this loan would leave 0/)).toBeVisible();
  set('Weighted EQP minutes (%)', '34.5');
  expect(screen.getByText(/Enter a whole number/)).toBeVisible();
  expect(screen.queryByText(/loan would leave/)).toBeNull();
  click(/Borrowing a player/);
  set('Birth year', '2');
  set('Qualifying match type', '1');
  set('Appearances in that group', '2');
  expect(screen.getByText(/ranking above/)).toBeVisible();
  set('FA average world ranking', '5');
  expect(screen.getByText(/needs five appearances/)).toBeVisible();
  set('FA average world ranking', '4');
  expect(screen.getByText(/meets this match minimum/)).toBeVisible();
  set('Qualifying match type', '6');
  expect(screen.getByLabelText('Appearances in that group')).toHaveValue('0');
  expect(screen.queryByText(/Youth panel/)).toBeNull();
  set('Birth year', '3');
  expect(screen.getByText(/Youth panel/)).toBeVisible();
  click(/Made a league or continental squad/);
  expect(screen.getByText(/Exceptions panel/)).toBeVisible();
  set('League minutes played (%)', '30');
  expect(screen.getByRole('status')).toHaveTextContent('18 points');
  expect(screen.queryByText(/Exceptions panel/)).toBeNull();
  set('Player on this page', '1');
  set('Work status to check', '2');
  click('Check other routes');
  expect(screen.queryByText(/Borrowing a player/)).toBeNull();
  expect(screen.getByLabelText('Birth year')).toHaveValue('0');
  set('Birth year', '3');
  expect(screen.getByLabelText('Weighted EQP minutes (%)')).toHaveValue('');
  expect(screen.getByLabelText('ESC places in use')).toHaveValue('0');
  set('League minutes played (%)', '101');
  expect(screen.queryByText('Check other routes')).toBeNull();
  expect(JSON.stringify(career)).toBe(snapshot);
});
