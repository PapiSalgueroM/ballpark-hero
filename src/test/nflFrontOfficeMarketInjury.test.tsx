import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import FrontOfficeBoard from '@/components/front-office/FrontOfficeBoard';
import { aiWeeklyMoves, initLeague, injuryPass, runOffseason, runPlayoffs, signPlayer, simGame, type LeagueState } from '@/lib/frontOffice';
import { keyedRng } from '@/lib/keyedRng';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: vi.fn() }));
vi.mock('@/lib/completions', () => ({ recordActivity: vi.fn() }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));

const key = 'front-office-save-v1';
const team = 'ARI';
const stored = () => localStorage.getItem(key)!;
const save = (league: LeagueState, seasonsPlayed = 0) => {
  const raw = JSON.stringify({ league, myTeam: team, phase: 'hub', titles: 0, seasonsPlayed, draftClass: null, picksLeft: 0 });
  localStorage.setItem(key, raw);
  return raw;
};
const roster = (id: string) => document.querySelector<HTMLElement>(`[data-roster-row="${id}"]`)!;
const market = (id: string) => document.querySelector<HTMLElement>(`[data-fa-row="${id}"]`)!;
const open = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));

function playWeek(league: LeagueState, rng: () => number) {
  const index = league.week - 1;
  league.schedule[index] = league.schedule[index].map(game => simGame(game, league.teams, rng));
  injuryPass(league.teams, rng);
  aiWeeklyMoves(league, team, rng);
  league.week++;
}

afterEach(() => { cleanup(); localStorage.clear(); });

it('keeps a genuine waived injury during the active season and clears it at the next opener', () => {
  const play = keyedRng('market-injury-NFL-0');
  const league = initLeague(play);
  while (league.week < 17) playWeek(league, play);
  const injured = league.teams[team].players.find(player => player.name === 'Isaac Seumalo')!;
  expect([injured.age, injured.out]).toEqual([32, 1]);
  const opening = save(league);
  const active = render(<FrontOfficeBoard />);
  open(/Roster 1 unavailable/);
  expect(roster(injured.id)).toHaveTextContent('Isaac Seumalo (out 1w)');
  expect(stored()).toBe(opening);
  fireEvent.click(within(roster(injured.id)).getByRole('button', { name: /^Cut, / }));
  fireEvent.click(within(roster(injured.id)).getByRole('button', { name: 'Cut him' }));
  const activeMarket = stored();
  const late: LeagueState = JSON.parse(activeMarket).league;
  expect(late.freeAgents.find(player => player.id === injured.id)).toMatchObject({ age: 32, out: 1 });
  expect(late.teams[team].releasedThisSeason).toContain(injured.id);
  active.unmount();
  const reopened = render(<FrontOfficeBoard />);
  open(/Free agency/);
  expect(within(market(injured.id)).getByRole('button', { name: 'Sign' })).toBeDisabled();
  expect(stored()).toBe(activeMarket);
  reopened.unmount();

  const rivalSigning = structuredClone(late);
  const rival = Object.values(rivalSigning.teams).find(club => club.abbr !== team
    && signPlayer(club, rivalSigning.freeAgents, injured.id, rivalSigning.cap));
  expect(rival?.players.find(player => player.id === injured.id)).toMatchObject({ age: 32, out: 1 });

  const close = keyedRng('market-injury-end-NFL-0');
  playWeek(late, close);
  const { champion } = runPlayoffs(late.teams, close);
  late.champions.push({ season: late.season, team: champion });
  expect(late.freeAgents.find(player => player.id === injured.id)?.out).toBe(1);
  runOffseason(late, close, team);
  expect(late).toMatchObject({ season: 2027, week: 1 });
  expect(late.freeAgents.find(player => player.id === injured.id)).toMatchObject({ age: 33, out: 0 });
  expect(late.champions).toEqual([{ season: 2026, team: champion }]);

  const beforeSign = save(late, 1);
  const next = render(<FrontOfficeBoard />);
  open(/Free agency/);
  const row = market(injured.id);
  expect(row).toHaveTextContent('33y');
  expect(stored()).toBe(beforeSign);
  fireEvent.click(within(row).getByRole('button', { name: 'Sign' }));
  const signed = stored();
  expect(JSON.parse(signed).league.teams[team].players.find((player: { id: string }) => player.id === injured.id))
    .toMatchObject({ age: 33, out: 0 });
  next.unmount();
  render(<FrontOfficeBoard />);
  open(/Roster .*under contract/);
  expect(roster(injured.id)).toHaveTextContent('Isaac Seumalo');
  expect(roster(injured.id)).not.toHaveTextContent('(out');
  expect(stored()).toBe(signed);
});
