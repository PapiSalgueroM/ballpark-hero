import { afterEach, expect, it, vi } from 'vitest';
import { BallotField } from '@/components/soccer-career/BallotField';
import { ballotLeague, ballotSchedule } from '@/lib/soccerBallotSeason';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PlayedLeagueOffer, PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import {
  acceptOffer, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear, careerPlayedDivision,
  FALLBACK_CLUBS as clubs, initCareer, readCareerPlayedLeague, readPendingPlayedLeague, type CareerState,
} from '@/lib/soccerCareerEngine';
import { historicalPremierMembers, historicalPremierStrength } from '@/lib/soccerCareerHistoricalPremier';
import { openPlayedLeague, playedLeagueFinalOrder, playedLeagueView, settlePlayedLeagueTiebreak } from '@/lib/soccerCareerPlayedLeague';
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
  const youth = initCareer('Jo Fields', 'England', 'ST', start < 2010 ? '2000s' : start < 2020 ? '2010s' : '2020s',
    stats, 81, start, clubs, null, 88, null, null, 'Arsenal');
  seed(12309);
  const offers = advanceYouthYear(youth, clubs);
  const home = offers.pendingOffers.find(offer => offer.club.name === 'Arsenal')!;
  seed(12310);
  return { ...acceptOffer(offers, home), historicalLeagueFields: 1, historicalPremier: 1 } satisfies CareerState;
}

function reload(state: CareerState): CareerState {
  const saved = parseSoccerCareerSave(serializeSoccerCareerSave(state, 1));
  if (!isSoccerCareerSave(saved)) throw Error('Save rejected after a historical match action');
  return saved as CareerState;
}

it('checks the field by season without backdating the modern division or adding a club to the market', () => {
  for (let year = 2005; year <= 2025; year++) {
    const field = historicalPremierMembers(year, 'Arsenal')!;
    expect(field).toHaveLength(20);
    expect(new Set(field).size).toBe(20);
    expect([...field].sort()).toEqual(field);
    for (const club of field) expect(historicalPremierMembers(year, club)).toEqual(field);
  }
  expect(historicalPremierMembers(2005, 'Wigan Athletic')).toContain('Birmingham City');
  expect(historicalPremierMembers(2010, 'Blackpool')).toContain('Wigan Athletic');
  expect(historicalPremierMembers(2015, 'Manchester United')).toContain('Leicester City');
  expect(historicalPremierMembers(2015, 'Manchester United')).not.toContain('Man United');
  expect(historicalPremierMembers(2013, 'Leicester City')).toBeNull();
  expect(historicalPremierMembers(2015, 'Brighton')).toBeNull();
  expect(historicalPremierMembers(2017, 'Brighton')).toContain('Huddersfield Town');
  expect(historicalPremierMembers(2023, 'Luton Town')).toContain('Sheffield United');
  for (const year of [2004, 2026, 2010.2, NaN]) expect(historicalPremierMembers(year, 'Arsenal')).toBeNull();
});

it('uses the previous finish and honors the table in the save before the reference positions', () => {
  expect(historicalPremierStrength(2005)('Chelsea')).toBe(4.5);
  expect(historicalPremierStrength(2005)('Wigan Athletic')).toBe(1);
  expect(historicalPremierStrength(2015)('Leicester City')).toBeLessThan(2.5);
  expect(historicalPremierStrength(2016)('Leicester City')).toBe(4.5);
  const custom = historicalPremierMembers(2015, 'Arsenal')!;
  expect(historicalPremierStrength(2016, custom)('Arsenal')).toBe(4.5);
  expect(historicalPremierStrength(2016, custom)('Leicester City')).toBeLessThan(4.5);
});

it('keeps historical saves on their own rules and rejects a modified field, post-2025 preparation or a missing date', () => {
  const signed = sign(2015);
  const old = { ...signed, historicalPremier: undefined };
  expect(careerPlayedDivision(reload(old), clubs)).toBeNull();
  expect(careerPlayedDivision({ ...signed, matchFixBanned: 2 }, clubs)).toBeNull();
  expect(careerPlayedDivision({ ...signed, seasons: [] }, clubs)).toBeNull();
  expect(careerPlayedDivision({ ...signed, currentClub: 'Brighton' }, clubs)).toBeNull();
  expect(careerPlayedDivision(signed, clubs)).toBe('Premier League');
  seed(1388345438);
  const held = advanceProSeason(signed, clubs, true, false, false, true);
  const ledger = held.pendingPlayedLeague!.ledger;
  expect(openPlayedLeague(ledger, false, [true, true, true])).toBeNull();
  expect(openPlayedLeague({ ...ledger, league: 'La Liga' })).toBeNull();
  expect(readPendingPlayedLeague({ ...held, historicalPremier: undefined })).toBeNull();
  const damage = structuredClone(held);
  damage.pendingPlayedLeague!.ledger.members[1].club = 'Brighton';
  expect(readPendingPlayedLeague(damage)).toBeNull();
  expect(openPlayedLeague(damage.pendingPlayedLeague!.ledger)).toBeNull();
  seed(1388345438);
  const fast = advanceProSeason(signed, clubs, true);
  expect(fast.pendingPlayedLeague).toBeUndefined();
  expect(fast.seasons.at(-1)?.playedLeague).toBeUndefined();
});

it.each([2005, 2015, 2019, 2025])('plays and reopens a full %i season with a live kickoff and no inferred relegations', year => {
  const signed = sign(year);
  const initial = JSON.stringify(signed);
  seed(1388345438);
  let state = reload(advanceProSeason(signed, clubs, true, false, false, true));
  expect(JSON.stringify(signed)).toBe(initial);
  const view = () => readPendingPlayedLeague(state)!;
  const start = view();
  expect(start).toMatchObject({ year, totalRounds: 38, league: 'Premier League' });
  expect(start.book).toBeUndefined();
  expect(start.table.map(row => row.club).sort()).toEqual(historicalPremierMembers(year, 'Arsenal'));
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
  expect(done.phone?.world?.leagues['Premier League']).toBe(final.table[0].club);
  expect(readCareerPlayedLeague({ ...row, leagueTitle: !row.leagueTitle })).toBeNull();
  const league = ballotLeague(row)!;
  expect(league.own.club).toBe('Arsenal');
  expect(league.clubs.map(t => t.club)).toEqual(row.playedLeague!.members.map(t => t.club));
  const arsenal = row.playedLeague!.members.find(t => t.club === 'Arsenal')!;
  const opponents = row.playedLeague!.members.filter(t => t.club !== arsenal.club);
  const rate = (edge: number) => Math.max(0.12, Math.min(4.2, 1.25 + 0.055 * edge));
  expect(league.own.scored).toBeCloseTo(opponents.reduce((sum, t) => sum + rate(arsenal.strength - t.strength), 0) / 19, 9);
  expect(league.own.allowed).toBeCloseTo(opponents.reduce((sum, t) => sum + rate(t.strength - arsenal.strength), 0) / 19, 9);
  expect(ballotSchedule(row)).toBeUndefined();
  expect(ballotLeague({ ...row, leagueFinish: 0 })).toBeUndefined();
  const review = render(<BallotField night={done.pendingBallonDor!} season={row} against={0} compare={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Season dates, keepers and teammates' }));
  const select = screen.getByRole('combobox', { name: 'Compare clubs in this season' });
  expect(select.querySelectorAll('option')).toHaveLength(19);
  const alternative = opponents.find(t => t.club !== (select as HTMLSelectElement).value)!;
  fireEvent.change(select, { target: { value: alternative.club } });
  expect(screen.getByRole('table', { name: 'Neutral ground estimates' })).toHaveTextContent(alternative.club);
  expect(screen.getByText('Premier League strength · ' + year)).toBeVisible();
  review.unmount();
  const offer = render(<PlayedLeagueOffer historicalYear={year} league="Premier League" roundCount={38} onStart={() => {}} />);
  expect(screen.getByText(/simulated fixtures/)).toHaveTextContent(year === 2025 ? 'takes over' : 'real club list');
  offer.rerender(<PlayedLeagueSeason view={final} disabled={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'Table' }));
  expect(screen.getByRole('table').querySelectorAll('tbody tr')).toHaveLength(20);
  expect(screen.queryByText(/go down|qualify for the Champions League/)).toBeNull();
  fireEvent.click(screen.getByText('How do ties work?'));
  expect(screen.getByText(year < 2019 ? /skip head-to-head/ : /head-to-head points and away goals/)).toBeVisible();
});

it.each([2018, 2019])('applies the %i tiebreak rule to identical results in a title race', year => {
  const field = historicalPremierMembers(year, 'Arsenal')!;
  const members = field.map(club => ({ club, strength: 64 }));
  const club = field[19];
  const league = openPlayedLeague({ league: 'Premier League', club, members, year, seed: 9,
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } })!;
  // The leaders win 2-1 and 1-0 at home and beat every other club 1-0.
  // Same points, goal difference and goals scored. Only the second has an away goal.
  league.rounds = playedLeagueView(league)!.rounds.map(({ matches }) => {
    const scores = matches.map(({ home, away }): [number, number] => {
      const h = field.indexOf(home), a = field.indexOf(away);
      if (h + a === 1) return h === 0 ? [2, 1] : [1, 0];
      return h < a ? [1, 0] : [0, 1];
    });
    const own = matches.findIndex(m => m.home === club || m.away === club);
    return { scores, appearance: null, goals: [{ minute: 65, side: scores[own][0] ? 'home' : 'away' }] };
  });
  const final = playedLeagueView(league)!;
  for (const row of final.table.slice(0, 2)) expect(row).toMatchObject({ points: 111, goalsFor: 38, goalsAgainst: 2 });
  if (year === 2018) {
    expect(playedLeagueFinalOrder(league)).toBeNull();
    expect(final.tiebreak?.clubs).toEqual(field.slice(0, 2));
    const resolved = settlePlayedLeagueTiebreak(league, final.tiebreak!.id);
    expect(playedLeagueFinalOrder(resolved)![0]).toBe(playedLeagueView(resolved)!.tiebreakResults[0].winner);
    expect(resolved.rounds).toEqual(league.rounds);
  } else {
    expect(final.tiebreak).toBeFalsy();
    expect(playedLeagueFinalOrder(league)![0]).toBe(field[1]);
  }
});
