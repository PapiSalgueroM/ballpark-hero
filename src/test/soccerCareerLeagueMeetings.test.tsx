import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import { historicalPremierMembers } from '@/lib/soccerCareerHistoricalPremier';
import { leagueMeetings, meetingRecord } from '@/lib/soccerCareerLeagueMeetings';
import { openPlayedLeague, playedLeagueView } from '@/lib/soccerCareerPlayedLeague';
import type { SeasonRecord } from '@/lib/soccerCareerEngine';
import { cupSeason } from './fixtures/soccerSeasonCompetitions1173';

afterEach(cleanup);

function fixtures(year: number, club: string) {
  const names = historicalPremierMembers(year, club)!;
  const members = names.map(name => ({ club: name, strength: 60 }));
  const ledger = openPlayedLeague({ year, club, league: 'Premier League', members, seed: 48,
    player: { position: 'CM', goalShare: 0.2, assistShare: 0.1, appearances: Array(38).fill(null) } })!;
  const opening = playedLeagueView(ledger)!;
  const versus = opening.rounds.filter(r => r.matches.some(m => [m.home, m.away].includes('Man United') && [m.home, m.away].includes(club)));
  expect(versus).toHaveLength(2);
  const first = versus[0].round;
  const appearances = ledger.player.appearances.map((_, i) => i === first - 1 ? { onAt: 66, offAt: 91 } : null);
  const scheduled = openPlayedLeague({ ...ledger, player: { ...ledger.player, appearances } })!;
  const rounds = playedLeagueView(scheduled)!.rounds;
  expect(rounds[first - 1].matches.some(m => m.home === club && m.away === 'Man United' || m.away === club && m.home === 'Man United')).toBe(true);
  scheduled.rounds = rounds.map(({ round, matches }) => {
    const own = matches.find(m => m.home === club || m.away === club)!;
    const home = own.home === club;
    const playerSide: 'home' | 'away' = home ? 'home' : 'away';
    const scores = matches.map((m): [number, number] => {
      if (m !== own) return m.home < m.away ? [1, 0] : [0, 1];
      if (round === first) return home ? [2, 0] : [0, 2];
      if (round === versus[1].round) return [0, 0];
      return home ? [1, 0] : [0, 1];
    });
    return { scores, appearance: scheduled.player.appearances[round - 1], goals: round !== first
      ? round === versus[1].round ? [] : [{ minute: 62, side: playerSide }]
      : [
      { minute: 68, side: playerSide, credit: 'assist' },
      { minute: 86, side: playerSide, credit: 'player' },
    ] };
  });
  const result = playedLeagueView(scheduled)!;
  expect(result.ownPlace).toBe(1);
  const record: SeasonRecord = { ...cupSeason, year, club, leagueSize: 20, leagueFinish: 1, leagueTitle: true,
    leagueApps: 1, playedLeague: scheduled };
  return { result, record, first };
}

it('counts only the settled league fixtures and credits the substitute in either direction', () => {
  const { result, first } = fixtures(2015, 'Arsenal');
  const before = leagueMeetings({ ...result, roundsPlayed: first - 1 }, []);
  expect(meetingRecord(before, 'Manchester United').rows).toHaveLength(0);
  const after = leagueMeetings({ ...result, roundsPlayed: first }, []);
  const record = meetingRecord(after, 'Manchester United');
  expect(record).toMatchObject({ wins: 1, draws: 0, losses: 0, appearances: 1, goals: 1, assists: 1 });
  expect(record.rows[0]).toMatchObject({ scored: 2, conceded: 0, minutes: 25, goals: [86], assists: [68] });
  const all = meetingRecord(leagueMeetings(result, []), 'Man United');
  expect(all.draws).toBe(1);
  expect(all.appearances).toBe(1);
  expect(all.rows[0].minutes).toBe(0);
  expect(all.rows[0].home).not.toBe(all.rows[1].home);
});

it('filters a change of clubs, skips a damaged record and keeps the same cutoff in an earlier replay', () => {
  const a = fixtures(2015, 'Arsenal');
  const b = fixtures(2016, 'Chelsea');
  const c = fixtures(2017, 'Liverpool');
  const history = [a.record, b.record, c.record];
  const raw = JSON.stringify(history);
  const rows = leagueMeetings(b.result, [...history, a.record]);
  expect(rows).toHaveLength(76);
  expect(meetingRecord(rows, 'Man United').rows.map(r => r.year)).toEqual([2016, 2016, 2015, 2015]);
  expect(meetingRecord(rows, 'Man United', 'Chelsea').rows).toHaveLength(2);
  expect(leagueMeetings(a.result, history)).toHaveLength(38);
  const broken = { ...a.record, leagueFinish: 20 };
  expect(leagueMeetings(b.result, [broken, { ...a.record, playedLeague: undefined }])).toHaveLength(38);
  expect(JSON.stringify(history)).toBe(raw);
});

it('shows personal contributions and games missed without writing to the replay', async () => {
  const a = fixtures(2015, 'Arsenal');
  const b = fixtures(2016, 'Chelsea');
  const history = [a.record, b.record];
  const raw = JSON.stringify(history);
  render(<PlayedLeagueSeason view={b.result} readOnly seasons={history} disabled={false} />);
  expect(screen.queryByLabelText('League opponent')).toBeNull();
  fireEvent.click(screen.getByText('Head to head'));
  const selector = await screen.findByLabelText('League opponent');
  fireEvent.change(selector, { target: { value: 'manchester united' } });
  const matches = within(screen.getByRole('list', { name: 'Past league results' }));
  expect(matches.getAllByRole('listitem')).toHaveLength(4);
  expect(matches.getAllByText(/Didn’t play/)).toHaveLength(2);
  expect(matches.getAllByText(/Scored 86′/)).toHaveLength(2);
  expect(matches.getAllByText(/Assisted 68′/)).toHaveLength(2);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Only games with Chelsea' }));
  expect(matches.getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getByText(/W 1 · D 1 · L 0/)).toBeVisible();
  expect(JSON.stringify(history)).toBe(raw);
});
