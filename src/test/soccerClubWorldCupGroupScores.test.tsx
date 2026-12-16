import { fireEvent, render, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ClubWorldCupCard } from '@/components/club-manager/ClubWorldCupCard';
import SeasonCompetitionPanel from '@/components/soccer-career/SeasonCompetitionPanel';
import type { CareerState, SeasonRecord } from '@/lib/soccerCareerEngine';
import { clubWorldCup2025Campaign, clubWorldCup2025TeamCampaign, readClubWorldCup, readClubWorldCupOtherGroupMatches, readClubWorldCupOtherKnockouts, simulateClubWorldCup2025 } from '@/lib/soccerClubWorldCup';
import { savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';
import { cupSeason } from './fixtures/soccerSeasonCompetitions1173';

const seed = 'metadata-2025-43';
const club = 'Inter Milan';
const tier = (name: string) => 1 + ([...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 5);
const expected = [
  ['River Plate 0-4 Urawa Red Diamonds', 10, '2025-06-17', 'Lumen Field'],
  ['River Plate 1-3 Monterrey', 28, '2025-06-21', 'Rose Bowl Stadium'],
  ['Urawa Red Diamonds 2-1 Monterrey', 44, '2025-06-25', 'Rose Bowl Stadium'],
] as const;

it('saves the remaining three exact previously simulated fixtures beside the three own-club games', () => {
  const tournament = simulateClubWorldCup2025(seed, tier);
  const team = clubWorldCup2025TeamCampaign(club, seed, tier)!;
  const player = clubWorldCup2025Campaign(club, seed, tier, null, 0)!;
  expect(team.otherGroupMatches).toEqual(player.otherGroupMatches);
  expect(team.otherGroupMatches?.map(match => [`${match.home} ${match.homeGoals}-${match.awayGoals} ${match.away}`,
    match.schedule?.matchNumber, match.schedule?.date, match.schedule?.venue])).toEqual(expected);
  const group = [...team.matches.filter(match => match.stage === 'Group'), ...team.otherGroupMatches!]
    .sort((a, b) => a.schedule!.matchNumber - b.schedule!.matchNumber);
  expect(group).toEqual(tournament.matches.filter(match => match.group === 'E'));
  expect(group).toHaveLength(6);
  expect(team.table).toEqual(tournament.tables.E);
  expect(team.qualificationDraw).toEqual(['Inter Milan', 'Monterrey']);
});

it('holds a conflicting scorebook apart from the saved standings', () => {
  const team = clubWorldCup2025TeamCampaign(club, seed, tier)!;
  const { matches, otherGroupMatches, table } = team;
  expect(readClubWorldCupOtherGroupMatches(team)).toEqual(otherGroupMatches);
  const savedBytes = JSON.stringify(team);
  const damaged = [
    { ...team, otherGroupMatches: [{ ...otherGroupMatches![0], homeGoals: 1 }, ...otherGroupMatches!.slice(1)] },
    { ...team, matches: [{ ...matches[0], awayGoals: matches[0].awayGoals + 1 }, ...matches.slice(1)] },
    { ...team, table: [{ ...table[0], points: table[0].points + 1 }, ...table.slice(1)] },
    { ...team, matches: [matches[1], matches[0], ...matches.slice(2)] },
  ];
  for (const cup of damaged) {
    const raw = JSON.stringify(cup);
    expect(raw).not.toBe(savedBytes);
    const reopened = JSON.parse(raw);
    expect(readClubWorldCupOtherGroupMatches(reopened)).toBeUndefined();
    expect(JSON.stringify(reopened)).toBe(raw);
  }
  expect(JSON.stringify(team)).toBe(savedBytes);
});

it('shows the saved complementary scores in both cup screens and preserves the own-match reports on older saves', () => {
  const manager = clubWorldCup2025TeamCampaign(club, seed, tier)!;
  const player = clubWorldCup2025Campaign(club, seed, tier, null, 0)!;
  const row: SeasonRecord = { ...cupSeason, year: 2024, club, clubWorldCup: player };
  const career = { lastUCLResult: null } as CareerState;
  const playerPanel = (season: SeasonRecord) => <SeasonCompetitionPanel career={career} row={season}
    competition={savedSeasonCompetitions(career, season).find(cup => cup.id === 'club-world-cup')!}
    navigation={null} exitLabel="Back" onClose={() => {}} />;
  const managerView = render(<ClubWorldCupCard cup={manager} />);
  const playerView = render(playerPanel(row));
  for (const view of [managerView, playerView]) {
    const scores = within(view.container).getByRole('list', { name: 'Other group games' });
    expect(scores.children).toHaveLength(3);
    for (const [index, [score, , date, venue]] of expected.entries()) {
      const match = scores.children[index];
      expect(match).toHaveTextContent(score);
      expect(match).toHaveTextContent(venue);
      expect(match.querySelector('time')).toHaveAttribute('datetime', date);
      expect(match).not.toHaveTextContent(club);
    }
  }
  expect(managerView.container.querySelectorAll('ol > li')).toHaveLength(manager.matches.length);
  expect(playerView.container.querySelectorAll('[data-centre-cup-open]')).toHaveLength(player.matches.length);

  const { otherGroupMatches: managerOthers, ...earlierManager } = manager;
  const { otherGroupMatches: playerOthers, ...earlierPlayer } = player;
  expect(managerOthers).toHaveLength(3);
  expect(playerOthers).toHaveLength(3);
  const earlierRow = { ...row, clubWorldCup: earlierPlayer };
  const earlierBytes = JSON.stringify(earlierRow);
  expect(readClubWorldCup(JSON.parse(earlierBytes))).toEqual(earlierPlayer);
  managerView.rerender(<ClubWorldCupCard cup={earlierManager} />);
  playerView.rerender(playerPanel(earlierRow));
  expect(within(managerView.container).queryByRole('list', { name: 'Other group games' })).toBeNull();
  expect(within(playerView.container).queryByRole('list', { name: 'Other group games' })).toBeNull();
  expect(managerView.container.querySelector('ol > li')).toHaveTextContent('Monterrey 1-1 Inter Milan');
  fireEvent.click(playerView.container.querySelector('[data-centre-cup-open="0"]')!);
  expect(playerView.container.querySelector('[data-centre-cup-score]')).toHaveTextContent('1-1');
  expect(JSON.stringify(earlierRow)).toBe(earlierBytes);

  const damaged = { ...manager, otherGroupMatches: [managerOthers![1], managerOthers![0], managerOthers![2]] };
  managerView.rerender(<ClubWorldCupCard cup={damaged} />);
  expect(within(managerView.container).queryByRole('list', { name: 'Other group games' })).toBeNull();
  const badDate = { ...managerOthers![0], schedule: { ...managerOthers![0].schedule!, date: '2025-06-18' } };
  managerView.rerender(<ClubWorldCupCard cup={{ ...manager, otherGroupMatches: [badDate, ...managerOthers!.slice(1)] }} />);
  expect(within(managerView.container).queryByRole('list', { name: 'Other group games' })).toBeNull();
});

it('opens the exact complementary knockout scorebook in both modes and isolates an invalid bracket', () => {
  const cup = clubWorldCup2025Campaign(club, seed, tier, null, 0)!;
  const simulated = simulateClubWorldCup2025(seed, tier);
  const book = readClubWorldCupOtherKnockouts(cup)!;
  expect(book).toHaveLength(14);
  expect(book).toEqual(simulated.matches.filter(match => match.stage !== 'Group' && match.home !== club && match.away !== club));
  const career = { lastUCLResult: null } as CareerState;
  const playerPanel = (played: typeof cup) => {
    const row: SeasonRecord = { ...cupSeason, year: 2024, club, clubWorldCup: played };
    const competition = savedSeasonCompetitions(career, row).find(item => item.id === 'club-world-cup')!;
    return <SeasonCompetitionPanel career={career} row={row} competition={competition}
      navigation={null} exitLabel="Back" onClose={() => {}} />;
  };
  const managerView = render(<ClubWorldCupCard cup={cup} />);
  const playerView = render(playerPanel(cup));
  for (const view of [managerView, playerView]) {
    const details = view.container.querySelector<HTMLDetailsElement>('[data-cwc-other-knockouts]')!;
    details.open = true;
    expect(within(details).getByRole('list', { name: 'Other knockout games' }).children).toHaveLength(14);
    const penalties = details.querySelector('[data-cwc-knockout-slot="51"]')!;
    expect(penalties).toHaveTextContent('Seattle Sounders 1-1 Porto');
    expect(penalties).toHaveTextContent('Porto won on penalties.');
    const extra = details.querySelector('[data-cwc-knockout-slot="63"]')!;
    expect(extra).toHaveTextContent('Man City 1-2 Boca Juniors');
    expect(extra).toHaveTextContent('Boca Juniors won after extra time.');
    expect(extra).toHaveTextContent('MetLife Stadium');
    expect(extra.querySelector('time')).toHaveAttribute('datetime', '2025-07-13');
  }
  const originalBytes = JSON.stringify(cup);
  const { otherKnockoutMatches, ...older } = cup;
  expect(otherKnockoutMatches).toEqual(book);
  const first = book[0];
  expect(first).toMatchObject({ home: 'Palmeiras', away: 'PSG', winner: 'Palmeiras', homeGoals: 2, awayGoals: 1 });
  const reversed = { ...first, awayGoals: 3, winner: first.away };
  const wrongProgression = { ...cup, otherKnockoutMatches: [reversed, ...book.slice(1)] };
  const wrongOrder = { ...cup, otherKnockoutMatches: [book[1], book[0], ...book.slice(2)] };
  for (const input of [older, wrongProgression, wrongOrder]) {
    const saved = JSON.stringify(input);
    const reopened = JSON.parse(saved);
    expect(readClubWorldCupOtherKnockouts(reopened)).toBeUndefined();
    managerView.rerender(<ClubWorldCupCard cup={reopened} />);
    playerView.rerender(playerPanel(reopened));
    expect(managerView.container.querySelector('[data-cwc-other-knockouts]')).toBeNull();
    expect(playerView.container.querySelector('[data-cwc-other-knockouts]')).toBeNull();
    expect(managerView.container.querySelectorAll('ol > li')).toHaveLength(cup.matches.length);
    fireEvent.click(playerView.container.querySelector('[data-centre-cup-open="0"]')!);
    expect(playerView.container.querySelector('[data-centre-cup-score]')).toHaveTextContent('1-1');
    fireEvent.click(within(playerView.container).getByRole('button', { name: /All games/ }));
    expect(JSON.stringify(reopened)).toBe(saved);
  }
  expect(JSON.stringify(cup)).toBe(originalBytes);
  const badOwn = { ...cup, matches: cup.matches.map(match => match.stage === 'Round of 16' ? { ...match, awayGoals: 4 } : match) };
  managerView.rerender(<ClubWorldCupCard cup={badOwn} />);
  expect(managerView.container.querySelector('ol')).not.toHaveTextContent('Dortmund');
  expect(managerView.container).not.toHaveTextContent('Winner: Boca Juniors');
  expect(managerView.container).toHaveTextContent('Knockout results unavailable');
});
