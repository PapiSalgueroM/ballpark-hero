import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { acceptOffer, advanceProSeason, FALLBACK_CLUBS, initCareer, type CareerState, type SeasonRecord } from '@/lib/soccerCareerEngine';
import { keyedRng } from '@/lib/keyedRng';
import { parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { careerCompetitionRecords, careerRecordBook } from '@/lib/soccerCareerRecords';
import { recordedClubGoals } from '@/lib/soccerCareerClubGoals';
import CareerRecordsSheet from '@/components/soccer-career/CareerRecordsSheet';

function row(extra: Partial<SeasonRecord> = {}): SeasonRecord {
  return { year: 2026, age: 25, club: 'Test City', clubCountry: 'England', clubTier: 3,
    apps: 30, goals: 12, assists: 4, cleanSheets: 0, yellowCards: 2, redCards: 0, rating: 7.2,
    leagueTitle: false, domesticCup: false, championsLeague: false, worldCup: false,
    ballonDor: false, ballonDorRank: null, type: 'playing', intApps: 0, intGoals: 0,
    intAssists: 0, intRating: 0, tournament: null, tournamentResult: null, ...extra };
}
const source = (seasons: SeasonRecord[], position = 'ST') => ({ seasons, position });
const career = (seasons: SeasonRecord[]) => source(seasons) as CareerState;
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Soccer Career record book', () => {
  it('uses a matching older campaign without changing the save or adding it to an already sufficient total', () => {
    const season = Object.freeze(row({ year: 2018, club: 'Liverpool', goals: 0 }));
    const match = { opponent: 'PSG', round: 'Final', leg: 1, home: false, goalsFor: 3, goalsAgainst: 0, playerGoals: 3, won: true };
    const run = { qualified: true, seasonYear: 2018, club: 'Liverpool', result: 'Winner', playerGoals: 3, isTopScorer: false, matches: [match] };
    const c = Object.freeze({ ...source([season]), lastUCLResult: run });
    expect(careerRecordBook(c).totals.goals).toBe(3);
    expect(recordedClubGoals(c, { ...season, goals: 14 })).toBe(14);
    expect(recordedClubGoals(c, { ...season, year: 2019 })).toBe(0);
    expect(recordedClubGoals(c, { ...season, club: 'Chelsea' })).toBe(0);
    expect(recordedClubGoals({}, season)).toBe(0);
    expect(recordedClubGoals({ lastUCLResult: { ...run, playerGoals: 4 } }, season)).toBe(0);
    expect(recordedClubGoals({ lastUCLResult: { ...run, matches: [{ ...match, goalsFor: 2 }] } }, season)).toBe(0);
    expect(season.goals).toBe(0);
  });

  it.each([
    { scenario: 'a long injury', seed: 38, apps: 25, league: 25, injuryWeeks: 20 },
    { scenario: 'a short injury', seed: 0, apps: 45, league: 32, injuryWeeks: 5 },
    { scenario: 'a healthy season', seed: 1, apps: 51, league: 37, injuryWeeks: 0 },
  ])('keeps the club appearance split after $scenario and reload', ({ seed, apps, league, injuryWeeks }) => {
    const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('career-apps-start'));
    const stats = { pace: 90, shooting: 90, passing: 90, dribbling: 90, defending: 90, physical: 90, reflexes: 90 };
    const initial = initCareer('Appearance Tester', 'Brazil', 'ST', '2020s', stats, 90, 2020, FALLBACK_CLUBS, null, 99);
    const club = FALLBACK_CLUBS.find(c => c.name === 'Real Madrid')!;
    const signed = acceptOffer(initial, { club, contractYears: 5, wage: 400000, transferFee: 0 });
    random.mockImplementation(keyedRng('appearance-season-' + seed));
    const next = advanceProSeason(signed, FALLBACK_CLUBS, true);
    const saved = parseSoccerCareerSave(serializeSoccerCareerSave(next)) as CareerState;
    const season = saved.seasons[saved.seasons.length - 1];
    expect(season).toMatchObject({ type: 'playing', year: 2021, apps, leagueApps: league, injuryWeeks });
    render(<CareerRecordsSheet career={saved} onClose={() => {}} />);
    const actions = screen.getByText('Club history', { selector: 'button' }).parentElement!;
    fireEvent.click(within(actions).getByRole('button', { name: 'Club history' }));
    const history = screen.getByText('Real Madrid').closest('[data-record-stint]')!.parentElement!;
    fireEvent.click(within(history).getByRole('button', { name: /Real Madrid/ }));
    expect(screen.getByText(`${league} league apps · ${apps - league} other club apps`)).toBeVisible();
  });
  it('counts only saved senior club stats and never academy or manager seasons', () => {
    const book = careerRecordBook(source([row({ type: 'youth', goals: 90 }), row(), row({ type: 'manager', goals: 99 }), row({ type: 'retired', goals: 99 }), row({ club: 'BANNED', clubTier: 99, clubCountry: '', apps: 0, goals: 0, assists: 0 })]));
    expect(book.totals).toEqual({ apps: 30, goals: 12, assists: 4, cleanSheets: 0 });
    expect(book.rows.map(r => r.index)).toEqual([1]);
  });
  it('keeps a return to the club separate from the first spell', () => {
    const book = careerRecordBook(source([row(), row({ year: 2027 }), row({ year: 2028, club: 'Other Town' }), row({ year: 2029 })]));
    expect(book.stints.map(s => [s.club, s.rows.length, s.apps])).toEqual([['Test City', 2, 60], ['Other Town', 1, 30], ['Test City', 1, 30]]);
    expect(book.totals.goals).toBe(48);
  });
  it('separates a loan from a permanent spell and preserves the parent', () => {
    const book = careerRecordBook(source([row({ onLoanFrom: 'Parent United' }), row({ year: 2027 })]));
    expect(book.stints).toHaveLength(2);
    expect(book.stints[0].parent).toBe('Parent United');
    expect(book.stints[1].parent).toBeNull();
  });
  it('does not merge years that the save does not hold', () => {
    const book = careerRecordBook(source([row(), row({ year: 2028 })]));
    expect(book.stints.map(s => s.firstYear)).toEqual([2026, 2028]);
  });
  it('uses actual records, keeps ties earliest and requires ten apps for rating', () => {
    const book = careerRecordBook(source([row({ goals: 58, rating: 8.4 }), row({ year: 2027, goals: 61, rating: 10, apps: 2 }), row({ year: 2028, goals: 61, rating: 8.4 })]));
    expect(book.bests.find(b => b.label === 'Most goals')).toMatchObject({ value: 61, index: 1, ties: 2 });
    expect(book.bests.find(b => b.label === 'Best season rating')).toMatchObject({ value: 8.4, index: 0, ties: 2 });
  });
  it('gives keepers clean-sheet records without inventing attacking records', () => {
    const book = careerRecordBook(source([row({ cleanSheets: 16 })], 'GK'));
    expect(book.bests.map(b => b.label)).toEqual(['Most appearances', 'Most clean sheets', 'Best season rating']);
    expect(book.bests[1].value).toBe(16);
  });
  it('handles no appearances without inventing a best season', () => {
    const book = careerRecordBook(source([row({ apps: 0, goals: 0, assists: 0, rating: 0 })]));
    expect(book.bests).toEqual([]);
    expect(book.totals.apps).toBe(0);
  });
  it('reads a save without adding records or changing frozen data', () => {
    const state = source([row(), row({ year: 2027, ovr: 83 })]);
    const before = JSON.stringify(state);
    expect(careerRecordBook(state)).toEqual(careerRecordBook(state));
    expect(JSON.stringify(state)).toBe(before);
  });
  it('opens the actual best season and leaves an old unknown overall unstated', () => {
    render(<CareerRecordsSheet career={career([row()])} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Most goals/ }));
    expect(screen.getByText('2026/27 · Test City')).toBeInTheDocument();
    expect(screen.queryByText(/OVR/)).not.toBeInTheDocument();
    expect(document.querySelector('[data-season-ambition-result]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Back/ }));
    expect(screen.getByRole('button', { name: 'Club history' })).toBeInTheDocument();
  });
  it('drills into a club spell and shows the loan parent and played overall', () => {
    render(<CareerRecordsSheet career={career([row({ onLoanFrom: 'Parent United', ovr: 81 }), row({ year: 2027 })])} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Club history' }));
    fireEvent.click(screen.getByRole('button', { name: /loan from Parent United/ }));
    expect(screen.getByText('On loan from Parent United')).toBeInTheDocument();
    expect(screen.getByText('Rating 7.2 · OVR 81')).toBeInTheDocument();
  });
  it.each([
    { outcome: 'achieved' as const, actual: 13, rewardStat: 'shooting' as const },
    { outcome: 'missed' as const, actual: 11 },
    { outcome: 'interrupted' as const, actual: 2 },
  ])('reopens the $outcome target in its own season after reload', receipt => {
    const saved = JSON.stringify(career([
      row({ goals: receipt.actual, ambition: { label: 'Score 13 club goals', target: 13, ...receipt } }),
      row({ year: 2027, goals: 0 }),
    ]));
    const book = render(<CareerRecordsSheet career={JSON.parse(saved)} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Most goals/ }));
    const resultText = `Score 13 club goals. Finished on ${receipt.actual}.`;
    expect(screen.getByText(resultText)).toBeVisible();
    expect(!!screen.queryByText(/Earned \+1 Shooting/)).toBe(receipt.outcome === 'achieved');
    expect(book.container.querySelector(`[data-season-ambition-result="${receipt.outcome}"]`)).toBeInTheDocument();
    book.unmount();
    const restored = JSON.parse(saved);
    const reopened = render(<CareerRecordsSheet career={restored} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Club history' }));
    fireEvent.click(screen.getByRole('button', { name: /Test City/ }));
    expect(within(reopened.container.querySelector<HTMLElement>('[data-record-season="2026"]')!).getByText(resultText)).toBeVisible();
    expect(reopened.container.querySelector('[data-record-season="2027"] [data-season-ambition-result]')).toBeNull();
    expect(JSON.stringify(restored)).toBe(saved);
  });
  it('shows a zero league count and compares it with the last recorded senior season', () => {
    render(<CareerRecordsSheet career={career([
      row({ year: 2024, club: 'Old City', leagueApps: 14 }),
      row({ year: 2025, club: 'Prior City', leagueApps: 24 }),
      row({ year: 2026, club: 'Unrecorded City' }),
      row({ year: 2026, type: 'youth', leagueApps: 25 }),
      row({ year: 2027, club: 'Test City', onLoanFrom: 'Parent United', apps: 9, leagueApps: 0, intApps: 6 }),
    ])} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Club history' }));
    fireEvent.click(screen.getByRole('button', { name: /loan from Parent United/ }));
    expect(screen.getByText('2027/28 · Test City')).toBeInTheDocument();
    expect(screen.getByText('On loan from Parent United')).toBeInTheDocument();
    expect(screen.getByText('0 league apps · 9 other club apps')).toBeInTheDocument();
    expect(screen.getByText('-24 league apps vs. 2025/26 · Prior City')).toBeInTheDocument();
  });
  it('leaves the league split unavailable for missing or invalid saved counts', () => {
    const seasons = [undefined, -1, 31, 12.5, NaN].map((leagueApps, index) => row({ year: 2026 + index, leagueApps }));
    seasons.push(row({ year: 2031, apps: 8.5, leagueApps: 6 }));
    render(<CareerRecordsSheet career={career(seasons)} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Club history' }));
    fireEvent.click(screen.getByRole('button', { name: /Test City/ }));
    const savedSeasons = within(screen.getByRole('list'));
    expect(savedSeasons.getAllByText('League split not recorded')).toHaveLength(seasons.length);
    expect(savedSeasons.queryByText(/other club apps|league apps vs\./)).not.toBeInTheDocument();
  });
  it('shows a comparison on a personal best when both seasons have the same league count', () => {
    render(<CareerRecordsSheet career={career([
      row({ year: 2026, leagueApps: 24 }),
      row({ year: 2027, goals: 20, leagueApps: 24 }),
    ])} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Most goals/ }));
    expect(screen.getByText('24 league apps · 6 other club apps')).toBeInTheDocument();
    expect(screen.getByText('Same league apps as 2026/27 · Test City')).toBeInTheDocument();
  });
  it('keeps help, worked example, close and Escape reachable', () => {
    let closed = 0;
    render(<CareerRecordsSheet career={career([row()])} onClose={() => closed++} />);
    fireEvent.click(screen.getByRole('button', { name: 'Record book help' }));
    expect(screen.getByText(/Example: 12 goals/)).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(closed).toBe(1);
  });
  it('restores body scrolling when the sheet closes', () => {
    document.body.style.overflow = 'scroll';
    const shown = render(<CareerRecordsSheet career={career([row()])} onClose={() => {}} />);
    expect(document.body.style.overflow).toBe('hidden');
    shown.unmount();
    expect(document.body.style.overflow).toBe('scroll');
    document.body.style.overflow = '';
  });
  it('keeps domestic cup exits and older wins without attributing team goals to the player', () => {
    const c = career([
      row({ year: 2024, domesticCup: true }),
      row({ year: 2025, cupRun: { cup: 'FA Cup', stages: [{ stage: 'early', won: false }] } }),
      row({ year: 2026 }),
    ]);
    render(<CareerRecordsSheet career={c} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Competitions' }));
    const openRun = (name: string) => {
      const open = screen.getByLabelText(`View campaigns for ${name}`);
      fireEvent.click(open);
      return within(open.closest('li')!);
    };
    const faCup = openRun('FA Cup');
    expect(faCup.getByText('2025/26 · Test City · Early rounds')).toBeVisible();
    expect(faCup.getByText('Individual stats not recorded')).toBeVisible();
    expect(faCup.queryByText(/0 goals/)).toBeNull();
    expect(openRun('Domestic cup').getByText('2024/25 · Test City · Club won')).toBeVisible();
    expect(screen.queryByText('2026/27 · Test City')).toBeNull();
  });
  it('groups exact recorded goals and assists, keeps missing totals separate and leaves the save alone', () => {
    const first = row({ club: 'Chelsea', year: 2025, clubCupRun: {
      qualified: true, seasonYear: 2025, club: 'Chelsea', result: 'Final', competition: 'Champions League', playerGoals: 2, isTopScorer: false,
      matches: [{ opponent: 'Arsenal', round: 'Final', leg: 1, home: false, goalsFor: 3, goalsAgainst: 4, playerGoals: 2, won: false }],
    } });
    const second = row({ club: 'Chelsea', year: 2026, clubCupRun: { ...first.clubCupRun!, seasonYear: 2026, playerAssists: 1, isTopScorer: true } });
    const damaged = row({ club: 'Chelsea', year: 2027, clubCupRun: { ...first.clubCupRun!, seasonYear: 2027, playerGoals: 25 } });
    const c: CareerState = { ...career([first, second, damaged]), intlHistory: [
      { year: 2026, short: 'World Cup', nation: 'England', champion: 'France', myResult: 'Quarter-final', apps: 5, goals: 4 },
      { year: 2030, short: 'World Cup', nation: 'England', champion: 'England', myResult: 'Winner', apps: 7, goals: 6, assists: 3 },
      { year: 2034, short: 'World Cup', nation: 'England', champion: 'England', myResult: '', apps: 0, goals: 0, assists: 0 },
    ] };
    const before = JSON.stringify(c);
    const ledger = careerCompetitionRecords(c);
    expect(ledger.club).toMatchObject([{ name: 'Champions League', campaigns: 2, goals: 4, apps: null, assists: 1, campaignsWithAssists: 1 }]);
    expect(ledger.international).toMatchObject([{ name: 'World Cup', campaigns: 2, goals: 10, apps: 12, assists: 3, campaignsWithAssists: 1 }]);
    render(<CareerRecordsSheet career={c} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Competitions' }));
    expect(screen.getByText('2 campaigns · 4 goals')).toBeVisible();
    expect(screen.getByText('3 assists in 1 of 2 campaigns')).toBeVisible();
    const clubRuns = screen.getByLabelText('View campaigns for Champions League');
    fireEvent.click(clubRuns);
    const clubYears = within(clubRuns.closest('details')!).getAllByRole('listitem');
    expect(clubYears.map(entry => entry.textContent)).toEqual([
      '2026/27 · Chelsea · Final2 goals · 1 assistCompetition top scorer',
      '2025/26 · Chelsea · Final2 goals · Assists not recorded',
    ]);
    const worldCups = screen.getByLabelText('View campaigns for World Cup');
    fireEvent.click(worldCups);
    const internationalYears = within(worldCups.closest('details')!).getAllByRole('listitem');
    expect(internationalYears.map(entry => entry.textContent)).toEqual([
      '2030 · England · Winner7 apps · 6 goals · 3 assists',
      '2026 · England · Quarter-final5 apps · 4 goals · Assists not recorded',
    ]);
    expect(JSON.stringify(c)).toBe(before);
  });
});
