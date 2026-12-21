import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { careerPlayers } from '@/data/careerPlayers';
import type { TransferPathPuzzle } from '@/data/transferPathPuzzles';
import { useTransferPath } from '@/hooks/useTransferPath';
import { getTodayET } from '@/lib/dateUtils';
import { fetchCareerPlayers } from '@/lib/fetchCareerPlayers';
import { fetchTransferPathPuzzles } from '@/lib/fetchTransferPathPuzzles';
import { dedupeAndRank, normalizeName, TRANSFER_PATH_PLAYER_SOURCE } from '@/lib/playerSearch';
import { clubSeasonsOf, shareClub } from '@/lib/transferPathGraph';

vi.mock('@/lib/fetchCareerPlayers', () => ({ fetchCareerPlayers: vi.fn() }));
vi.mock('@/lib/fetchTransferPathPuzzles', () => ({ fetchTransferPathPuzzles: vi.fn() }));
vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

const ronaldo = 'Cristiano Ronaldo';
const felix = 'João Félix';
const hint = 'Two middle men at least. The first was at Barcelona with Pau Cubarsí; the last was at Real Madrid with Pepe.';
const puzzle: TransferPathPuzzle = {
  id: 'tpa-897', playerA: 'Pau Cubarsí', playerB: 'Pepe', minSteps: 3, hint,
  europe: { minSteps: 3, hint }, active: null,
};
const rows = careerPlayers.map(({ name, nationality, position }) => ({ player_name: name, nationality, position }));
const saved = () => localStorage.getItem(`transfer-path-daily-${getTodayET()}`);

beforeEach(() => localStorage.clear());

async function openDaily(entry = puzzle, fetched = true) {
  vi.mocked(fetchCareerPlayers).mockResolvedValue(fetched ? structuredClone(careerPlayers) : []);
  vi.mocked(fetchTransferPathPuzzles).mockResolvedValue([entry]);
  const game = renderHook(useTransferPath);
  await waitFor(() => expect(game.result.current.isLoadingPool || game.result.current.isLoading).toBe(false));
  expect(game.result.current.puzzle.id).toBe(entry.id);
  return game;
}

function suggestion(game: ReturnType<typeof useTransferPath>, query: string) {
  const exclude = new Set([...game.chain, game.puzzle.playerB].map(normalizeName));
  const matches = dedupeAndRank([rows], TRANSFER_PATH_PLAYER_SOURCE, normalizeName(query), { exclude, limit: 8 });
  expect(matches).toHaveLength(1);
  return matches[0].name;
}

describe('Transfer Path Al-Nassr teammates', () => {
  it.each([true, false])('completes the locked tpa-897 chain after a reload (fetched careers: %s)', async fetched => {
    const first = await openDaily(puzzle, fetched);
    const pick = suggestion(first.result.current, 'Joao Felix');
    expect(pick).toBe(felix);
    act(() => expect(first.result.current.addPlayer(pick)).toEqual({ ok: true, club: 'Barcelona' }));
    const before = saved();
    first.unmount();

    const { result } = await openDaily(puzzle, fetched);
    expect(saved()).toBe(before);
    expect(result.current).toMatchObject({ chain: [puzzle.playerA, felix], ruleLocked: true, activeRule: 'classic', optimal: 3 });
    // Morata via Atlético Madrid and Ronaldo via Al-Nassr are equally short.
    expect(result.current.hint).toMatch(/From João Félix one more.*(Atlético Madrid|Al-Nassr).*Real Madrid/);
    const next = suggestion(result.current, ronaldo);
    expect(next).toBe(ronaldo);
    act(() => expect(result.current.addPlayer(next)).toEqual({ ok: true, club: 'Al-Nassr' }));
    expect(result.current).toMatchObject({
      status: 'won', score: 1000, chain: [puzzle.playerA, felix, ronaldo, puzzle.playerB],
      connections: [null, 'Barcelona', 'Al-Nassr', 'Real Madrid'],
    });
  });

  it('keeps a locked Europe daily outside the Al-Nassr link', async () => {
    const { result } = await openDaily();
    act(() => result.current.setRule('europe'));
    act(() => expect(result.current.addPlayer(felix)).toEqual({ ok: true, club: 'Barcelona' }));
    const before = saved();
    act(() => expect(result.current.addPlayer(ronaldo)).toEqual({ ok: false, club: null, reason: 'outside-europe' }));
    expect(saved()).toBe(before);
  });

  it.each([true, false])('updates the Active route on tpa-589 without changing its Classic minimum (fetched: %s)', async fetched => {
    const { result } = await openDaily({
      id: 'tpa-589', playerA: ronaldo, playerB: 'Enzo Fernández', minSteps: 2,
      hint: 'One middle man does it. He was at Real Madrid with Cristiano Ronaldo and at Benfica with Enzo Fernández.',
      active: { minSteps: 3, hint: 'Two middle men at least. The first was at Manchester United with Cristiano Ronaldo; the last was at Chelsea with Enzo Fernández.' },
    }, fetched);
    expect(result.current.hint).toContain('Real Madrid');
    act(() => result.current.setRule('active'));
    expect(result.current.optimal).toBe(2);
    expect(result.current.hint).toContain('Al-Nassr');
    act(() => expect(result.current.addPlayer(felix)).toEqual({ ok: true, club: 'Al-Nassr' }));
    expect(result.current).toMatchObject({ status: 'won', score: 1000, connections: [null, 'Al-Nassr', 'Chelsea'] });
  });

  it('requires both anchored identities and leaves the source career rows alone', () => {
    const pair = careerPlayers.filter(player => player.name === ronaldo || player.name === felix);
    expect(shareClub(clubSeasonsOf(pair), ronaldo, felix)).toBeNull();
    for (const player of pair) {
      const duplicate = [...pair, player];
      const missingAnchor = pair.map(p => p === player ? { ...p, career: p.career.slice(0, -1) } : p);
      for (const pool of [duplicate, missingAnchor]) {
        expect(shareClub(clubSeasonsOf(pool, 'classic'), ronaldo, felix)).toBeNull();
      }
    }
  });
});

describe('Transfer Path Classic routes', () => {
  it('offers the Liverpool and Barcelona clue after Firmino on tpa-894', async () => {
    const { result } = await openDaily({
      id: 'tpa-894', playerA: 'Darwin Núñez', playerB: 'Ousmane Dembélé', minSteps: 3,
      hint: 'Two middle men at least. The first was at Liverpool with Darwin Núñez; the last was at Barcelona with Ousmane Dembélé.',
    });
    act(() => result.current.addPlayer('Roberto Firmino'));
    expect(result.current.hint).toMatch(/From Roberto Firmino one more.*Liverpool.*Barcelona/);
    const neymar = suggestion(result.current, 'Neymar');
    act(() => expect(result.current.addPlayer(neymar)).toEqual({ ok: false, club: null }));
    act(() => result.current.addPlayer('Philippe Coutinho'));
    expect(result.current).toMatchObject({ status: 'won', score: 1000, connections: [null, 'Liverpool', 'Liverpool', 'Barcelona'] });
  });

  it('finishes tpa-762 through Liverpool and Real Sociedad', async () => {
    const { result } = await openDaily({
      id: 'tpa-762', playerA: 'Alisson Becker', playerB: 'Mikel Oyarzabal', minSteps: 3,
      hint: 'Two middle men at least. The first was at Liverpool with Alisson Becker; the last was at Real Sociedad with Mikel Oyarzabal.',
    });
    act(() => result.current.addPlayer('Alexis Mac Allister'));
    expect(result.current.stranded).toBe(false);
    expect(result.current.hint).toMatch(/Liverpool.*Real Sociedad/);
    act(() => result.current.addPlayer('Alexander Isak'));
    expect(result.current).toMatchObject({ status: 'won', score: 1000, connections: [null, 'Liverpool', 'Liverpool', 'Real Sociedad'] });
  });
});
