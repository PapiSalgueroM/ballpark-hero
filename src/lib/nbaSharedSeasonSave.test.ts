import { fireEvent, render, screen, within } from '@testing-library/react';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { advanceNbaSharedSeason, createNbaSharedSeason, NBA_SHARED_ROUNDS, previewNbaSharedDraft, startNextNbaSharedSeason, type NbaSharedResult } from './nbaSharedSeason';
import { commitNbaSharedSeason, loadNbaSharedSeason, NbaSharedSeasonConflict } from './nbaSharedSeasonSave';
import { NBA_ROSTER_MAX, nbaCapRoom, nbaCapUsed, nbaMinContract, nbaSign } from './nbaFrontOffice';
import { nbaSharedMinimumAgents, signNbaSharedMinimum } from './nbaSharedSigning';

const options = { name: 'Riley Mercer', position: 'G', team: 'BOS', seed: 48219 } as const;
const unreadable = 'This shared season could not be read. Its saved data is still on this device.';

function storedWorld(initial: unknown) {
  let world = structuredClone(initial);
  let refusal = false;
  const put = vi.fn();
  vi.stubGlobal('indexedDB', {
    open: () => {
      const request = {
        onsuccess: () => {},
        result: {
          close: () => {},
          transaction: () => {
            let aborted = false;
            let updated: unknown = undefined;
            const transaction = {
              oncomplete: () => {},
              onabort: () => {},
              abort: () => { aborted = true; },
              objectStore: () => ({
                get: () => {
                  const read = { result: structuredClone(world), onsuccess: () => {} };
                  queueMicrotask(() => {
                    read.onsuccess();
                    if (aborted) transaction.onabort();
                    else {
                      if (updated !== undefined) world = updated;
                      transaction.oncomplete();
                    }
                  });
                  return read;
                },
                put: (next: unknown, key: string) => {
                  put(next, key);
                  if (refusal) throw new DOMException('Storage quota exhausted', 'QuotaExceededError');
                  updated = structuredClone(next);
                },
              }),
            };
            return transaction;
          },
        },
      };
      queueMicrotask(() => request.onsuccess());
      return request;
    },
  });
  return { bytes: () => JSON.stringify(world), put, refuse: (blocked: boolean) => { refusal = blocked; } };
}

afterEach(() => vi.unstubAllGlobals());

function nextYearMarket(team = 'OKC', seed = 1956) {
  const opening = createNbaSharedSeason({ ...options, team, seed });
  const finished = advanceNbaSharedSeason(advanceNbaSharedSeason(opening, NBA_SHARED_ROUNDS));
  return startNextNbaSharedSeason(finished, previewNbaSharedDraft(finished)?.prospects[0]?.id);
}

it('offers a minimum signing from the linked market only in Front office', async () => {
  const opening = nextYearMarket();
  const storage = storedWorld(opening);
  const [selected, other] = nbaSharedMinimumAgents(opening);
  expect(other).toBeDefined();
  const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
  const office = render(createElement(MemoryRouter, null, createElement(Board, { role: 'front-office' })));
  const market = await office.findByRole('button', { name: /free agents/i });
  fireEvent.click(market);
  const selector = office.getByRole('combobox', { name: 'Free agent' });
  expect(selector).toBeEnabled();
  expect(storage.put).not.toHaveBeenCalled();
  fireEvent.change(selector, { target: { value: selected.id } });
  fireEvent.click(office.getByRole('button', { name: 'Sign for one year' }));
  await office.findByText(text => text.startsWith(`Signed ${selected.name} ·`));
  const signedBytes = storage.bytes();
  expect(storage.put).toHaveBeenCalledTimes(1);
  office.unmount();

  const athlete = render(createElement(MemoryRouter, null, createElement(Board, { role: 'career' })));
  await athlete.findByText('2027 season');
  expect(athlete.getByText(text => text.startsWith(`Signed ${selected.name} ·`))).toBeVisible();
  expect(athlete.queryByRole('button', { name: /free agents/i })).toBeNull();
  expect(athlete.queryByRole('button', { name: 'Sign for one year' })).toBeNull();
  expect(storage.bytes()).toBe(signedBytes);
  athlete.unmount();
});

it('commits one modeled minimum while over the cap, refusing a failed, stale or late offer', async () => {
  const opening = nextYearMarket();
  const storage = storedWorld(opening);
  const original = storage.bytes();
  const [first, second] = nbaSharedMinimumAgents(opening);
  const team = opening.league.teams[opening.team];
  const minimum = nbaMinContract(opening.league.cap);
  expect(first.salary).toBe(minimum);
  expect(second.id).not.toBe(first.id);
  expect(team.players).toHaveLength(NBA_ROSTER_MAX - 1);
  expect(nbaCapRoom(team, opening.league.cap)).toBeLessThan(0);
  const classicTeam = structuredClone(team), classicMarket = structuredClone(opening.league.freeAgents);
  expect(nbaSign(classicTeam, classicMarket, first.id, opening.league.cap)).toBe(false);
  expect(classicTeam).toEqual(team);
  expect(classicMarket).toEqual(opening.league.freeAgents);

  const receipt = signNbaSharedMinimum(opening, first.id).openingSigning;
  await expect(commitNbaSharedSeason(opening, current => ({ ...current!, openingSigning: receipt })))
    .rejects.toThrow('The signing must match the opening roster and market.');
  expect(storage.put).not.toHaveBeenCalled();
  expect(storage.bytes()).toBe(original);

  storage.refuse(true);
  await expect(commitNbaSharedSeason(opening, current => signNbaSharedMinimum(current!, first.id))).rejects.toMatchObject({ name: 'QuotaExceededError' });
  expect(storage.bytes()).toBe(original);
  storage.refuse(false);
  const saved = (await commitNbaSharedSeason(opening, current => signNbaSharedMinimum(current!, first.id)))!;
  const signed = saved.league.teams[opening.team];
  expect(saved.revision).toBe(opening.revision + 1);
  expect(saved.openingSigning).toEqual({ season: 2027, team: opening.team, playerId: first.id, name: first.name, position: first.pos, years: 1, salary: minimum });
  expect(signed.players).toEqual([...team.players, { ...first, years: 1 }]);
  expect(signed.rotation).toEqual(team.rotation);
  expect(signed.players).toHaveLength(NBA_ROSTER_MAX);
  expect(nbaCapUsed(signed)).toBeCloseTo(nbaCapUsed(team) + minimum, 8);
  expect(saved.league.freeAgents).toEqual(opening.league.freeAgents.filter(agent => agent.id !== first.id));
  expect(saved.league.schedule).toEqual(opening.league.schedule);
  expect(saved.league.stats).toEqual(opening.league.stats);
  expect(saved.results).toEqual(opening.results);
  expect(saved.games).toEqual(opening.games);
  expect(JSON.stringify(saved.seasonArchive)).toBe(JSON.stringify(opening.seasonArchive));
  expect(JSON.stringify(opening)).toBe(original);
  const committed = storage.bytes();
  const stale = vi.fn(current => signNbaSharedMinimum(current!, second.id));
  await expect(commitNbaSharedSeason(opening, stale)).rejects.toBeInstanceOf(NbaSharedSeasonConflict);
  expect(stale).not.toHaveBeenCalled();
  await expect(commitNbaSharedSeason(saved, current => signNbaSharedMinimum(current!, first.id))).resolves.toEqual(saved);
  expect(storage.put).toHaveBeenCalledTimes(2);
  expect(storage.bytes()).toBe(committed);
  expect(await loadNbaSharedSeason()).toEqual(saved);

  const late = advanceNbaSharedSeason(opening);
  expect(late.results.length).toBeGreaterThan(0);
  expect(late.league.teams[opening.team].players).toHaveLength(NBA_ROSTER_MAX - 1);
  expect(signNbaSharedMinimum(late, second.id)).toBe(late);
});

it('refuses a full, duplicate, previously cut or higher-asking market candidate', () => {
  const full = nextYearMarket('BOS', 15);
  const min = nbaMinContract(full.league.cap);
  const validAsk = full.league.freeAgents.find(player => player.salary === min)!;
  expect(validAsk).toBeDefined();
  expect(full.league.teams.BOS.players).toHaveLength(NBA_ROSTER_MAX);
  expect(signNbaSharedMinimum(full, validAsk.id)).toBe(full);

  const opening = nextYearMarket();
  const [eligible] = nbaSharedMinimumAgents(opening);
  const higher = opening.league.freeAgents.find(player => player.salary > nbaMinContract(opening.league.cap))!;
  expect(signNbaSharedMinimum(opening, higher.id)).toBe(opening);
  const duplicate = structuredClone(opening);
  duplicate.league.freeAgents.push(eligible);
  expect(signNbaSharedMinimum(duplicate, eligible.id)).toBe(duplicate);
  duplicate.league.freeAgents.pop();
  duplicate.league.teams.BOS.players[0] = eligible;
  expect(signNbaSharedMinimum(duplicate, eligible.id)).toBe(duplicate);
  const released = structuredClone(opening);
  released.league.teams[opening.team].releasedThisSeason = [eligible.id];
  expect(signNbaSharedMinimum(released, eligible.id)).toBe(released);
});

it('keeps the accepted signing in its completed season beside the exact previous draft archive', async () => {
  const opening = nextYearMarket();
  const [player] = nbaSharedMinimumAgents(opening);
  const signed = signNbaSharedMinimum(opening, player.id);
  const finished = advanceNbaSharedSeason(advanceNbaSharedSeason(signed, NBA_SHARED_ROUNDS));
  const storage = storedWorld(finished);
  const rolled = (await commitNbaSharedSeason(finished, current => startNextNbaSharedSeason(current!)))!;

  expect(rolled.openingSigning).toBeUndefined();
  expect(rolled.seasonArchive?.at(-1)?.openingSigning).toEqual(signed.openingSigning);
  expect(JSON.stringify(rolled.seasonArchive?.[0])).toBe(JSON.stringify(opening.seasonArchive?.[0]));
  expect(rolled.seasonArchive?.[0]?.draft).toEqual(opening.seasonArchive?.[0]?.draft);
  expect(storage.put).toHaveBeenCalledTimes(1);
  expect(await loadNbaSharedSeason()).toEqual(rolled);
});

function updateFirst(rows: NbaSharedResult[], changes: Record<string, unknown>) {
  return [{ ...rows[0], ...changes }, ...rows.slice(1)];
}

describe('NBA Shared Season saved results', () => {
  it.each([
    ['a repeated result ID', (rows: NbaSharedResult[]) => [...rows, rows[0]]],
    ['a second ID for the same fixture', (rows: NbaSharedResult[]) => [...rows, { ...rows[0], id: 'r1-99' }]],
    ['a score string', (rows: NbaSharedResult[]) => updateFirst(rows, { homePoints: '100' })],
    ['a tied score', (rows: NbaSharedResult[]) => updateFirst(rows, { homePoints: 100, awayPoints: 100 })],
    ['an unknown club', (rows: NbaSharedResult[]) => updateFirst(rows, { home: 'FAKE' })],
    ['an unplayed regular round', (rows: NbaSharedResult[]) => updateFirst(rows, { round: 2, id: 'r2-1' })],
    ['a playoff result before the playoffs', (rows: NbaSharedResult[]) => [...rows, { ...rows[0], stage: 'postseason', id: 'p1', round: 42 }]],
    ['a missing fixture from a completed round', (rows: NbaSharedResult[]) => rows.slice(1)],
  ] as const)('does not load or write over a season with %s', async (_, damaged) => {
    const world = advanceNbaSharedSeason(createNbaSharedSeason(options));
    const storage = storedWorld({ ...world, results: damaged(world.results) });
    const original = storage.bytes();
    const change = vi.fn(advanceNbaSharedSeason);

    await expect(loadNbaSharedSeason()).rejects.toThrow(unreadable);
    await expect(commitNbaSharedSeason(world, change)).rejects.toThrow(unreadable);
    expect(change).not.toHaveBeenCalled();
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.bytes()).toBe(original);
  });

  it.each([
    ['a table total', (world: ReturnType<typeof createNbaSharedSeason>) => ({
      ...world, league: {
        ...world.league, teams: { ...world.league.teams, BOS: { ...world.league.teams.BOS, wins: world.league.teams.BOS.wins + 1 } },
      },
    })],
    ['a premature postseason', (world: ReturnType<typeof createNbaSharedSeason>) => ({ ...world, phase: 'postseason' })],
    ['a different featured-box score', (world: ReturnType<typeof createNbaSharedSeason>) => ({
      ...world, games: world.games.map((game, index) => index > 0 ? game : ({
        ...game, box: { ...game.box, home: { ...game.box.home, pts: game.box.home.pts + 1 } },
      })),
    })],
    ['a missing featured box', (world: ReturnType<typeof createNbaSharedSeason>) => ({ ...world, games: world.games.slice(1) })],
  ] as const)('preserves the saved bytes when %s contradicts the results', async (_, makeInvalid) => {
    const world = advanceNbaSharedSeason(createNbaSharedSeason(options));
    const storage = storedWorld(makeInvalid(world));
    const original = storage.bytes();
    const failure = await loadNbaSharedSeason().then(() => null, (error: unknown) => error);
    expect(failure instanceof Error ? failure.message : failure).toBe(unreadable);
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.bytes()).toBe(original);
  });

  it('rejects a bad result before committing the new revision', async () => {
    const world = advanceNbaSharedSeason(createNbaSharedSeason(options));
    const storage = storedWorld(world);
    const original = storage.bytes();

    await expect(commitNbaSharedSeason(world, current => current && ({
      ...current,
      results: [{ ...current.results[0], awayPoints: -1 }, ...current.results.slice(1)],
    }))).rejects.toThrow(unreadable);
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.bytes()).toBe(original);
    await expect(loadNbaSharedSeason()).resolves.toEqual(world);
  });

  it('keeps the same eligibility delay on a settled fixture and its featured report', async () => {
    const world = advanceNbaSharedSeason(createNbaSharedSeason(options));
    const first = world.games[0];
    const delay = { recoveryRounds: 1, required: 8, clubs: [{ team: first.box.home.team, available: 7 }] } as const;
    const delayedWorld = {
      ...world,
      results: world.results.map(result => result.id === first.id ? { ...result, availabilityDelay: delay } : result),
      games: [{ ...first, availabilityDelay: delay }, ...world.games.slice(1)],
    };
    const intact = storedWorld(delayedWorld);
    await expect(loadNbaSharedSeason()).resolves.toEqual(delayedWorld);
    expect(intact.put).not.toHaveBeenCalled();

    const damaged = storedWorld({
      ...delayedWorld,
      games: [{ ...first, availabilityDelay: { ...delay, recoveryRounds: 2 } }, ...world.games.slice(1)],
    });
    const original = damaged.bytes();
    const failure = await loadNbaSharedSeason().then(() => null, (error: unknown) => error);
    expect(failure instanceof Error ? failure.message : failure).toBe(unreadable);
    expect(damaged.put).not.toHaveBeenCalled();
    expect(damaged.bytes()).toBe(original);
  });

  it('loads opening, regular-season and playoff version 1 saves without rewriting them', async () => {
    const opening = createNbaSharedSeason(options);
    const storage = storedWorld(opening);
    await expect(loadNbaSharedSeason()).resolves.toEqual(opening);
    expect(storage.put).not.toHaveBeenCalled();

    const regular = await commitNbaSharedSeason(opening, world => world && advanceNbaSharedSeason(world, NBA_SHARED_ROUNDS));
    const regularBytes = storage.bytes();
    expect(regular).toMatchObject({ phase: 'postseason', revision: 1 });
    expect(regular?.results).toHaveLength(1230);
    await expect(loadNbaSharedSeason()).resolves.toEqual(regular);
    expect(storage.bytes()).toBe(regularBytes);

    const complete = await commitNbaSharedSeason(regular, world => world && advanceNbaSharedSeason(world));
    const completeBytes = storage.bytes();
    expect(complete).toMatchObject({ phase: 'complete', revision: 2 });
    expect(complete?.results.some(row => row.stage === 'postseason')).toBe(true);
    await expect(loadNbaSharedSeason()).resolves.toEqual(complete);
    expect(storage.bytes()).toBe(completeBytes);
    expect(storage.put).toHaveBeenCalledTimes(2);
  });

  it('commits one exact complete archive with the next edition and rejects lost or stale history', async () => {
    const complete = { ...advanceNbaSharedSeason(advanceNbaSharedSeason(createNbaSharedSeason(options), NBA_SHARED_ROUNDS)), revision: 42 };
    const storage = storedWorld(complete);
    const before = storage.bytes();
    const rollover = (world: typeof complete | null) => world && startNextNbaSharedSeason(world);
    await expect(loadNbaSharedSeason()).resolves.toEqual(complete);
    expect(storage.bytes()).toBe(before);
    expect(storage.put).not.toHaveBeenCalled();

    const refused = await commitNbaSharedSeason(complete, world => {
      const next = rollover(world)!;
      return { ...next, seasonArchive: [] };
    }).then(() => '', (error: Error) => error.message);
    expect(refused).toBe('The previous shared season must be archived before advancing.');
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.bytes()).toBe(before);

    const next = (await commitNbaSharedSeason(complete, rollover))!;
    const saved = storage.bytes();
    expect(next).toMatchObject({ id: complete.id, revision: 43, league: { season: 2027, round: 1 }, phase: 'regular' });
    expect(next.seasonArchive).toHaveLength(1);
    expect(JSON.stringify(next.seasonArchive![0].results)).toBe(JSON.stringify(complete.results));
    expect(JSON.stringify(next.seasonArchive![0].games)).toBe(JSON.stringify(complete.games));
    expect(JSON.stringify(next.seasonArchive![0].league.stats)).toBe(JSON.stringify(complete.league.stats));
    await expect(loadNbaSharedSeason()).resolves.toEqual(next);
    await expect(commitNbaSharedSeason(complete, rollover)).rejects.toBeInstanceOf(NbaSharedSeasonConflict);
    expect(storage.bytes()).toBe(saved);
    expect(storage.put).toHaveBeenCalledTimes(1);

    const turned = (await commitNbaSharedSeason(next, world => world && advanceNbaSharedSeason(world)))!;
    expect(turned.seasonArchive).toEqual(next.seasonArchive);
    expect(turned.results).toHaveLength(30);
    await expect(loadNbaSharedSeason()).resolves.toEqual(turned);

    const yearTwo = (await commitNbaSharedSeason(turned, world => world &&
      advanceNbaSharedSeason(advanceNbaSharedSeason(world, NBA_SHARED_ROUNDS))))!;
    expect(yearTwo.results.filter(game => game.stage === 'regular')).toHaveLength(1230);
    expect(yearTwo.phase).toBe('complete');
    const yearThree = (await commitNbaSharedSeason(yearTwo, rollover))!;
    expect(yearThree.league.season).toBe(2028);
    expect(yearThree.seasonArchive?.map(archive => archive.league.season)).toEqual([2026, 2027]);
    expect(yearThree.seasonArchive?.[0]).toEqual(next.seasonArchive?.[0]);
    expect(yearThree.seasonArchive?.[1].results).toEqual(yearTwo.results);
    await expect(loadNbaSharedSeason()).resolves.toEqual(yearThree);
    expect(storage.put).toHaveBeenCalledTimes(4);
  });

  it('refuses a damaged archive while keeping the full saved record on the device', async () => {
    const end = advanceNbaSharedSeason(advanceNbaSharedSeason(createNbaSharedSeason(options), NBA_SHARED_ROUNDS));
    const next = startNextNbaSharedSeason(end);
    const archived = next.seasonArchive![0];
    const final = archived.results.at(-1)!;
    for (const invalid of [
      { ...archived, results: archived.results.slice(1) },
      { ...archived, postseason: archived.postseason.slice(0, -1) },
      { ...archived, results: [...archived.results.slice(0, -1), { ...final, homePoints: final.awayPoints, awayPoints: final.homePoints }] },
    ]) {
      const storage = storedWorld({ ...next, seasonArchive: [invalid] });
      const saved = storage.bytes();
      const failure = await loadNbaSharedSeason().then(() => '', (error: Error) => error.message);
      expect(failure).toBe(unreadable);
      expect(storage.bytes()).toBe(saved);
      expect(storage.put).not.toHaveBeenCalled();
    }
  });

  it('retains the older club-only history bytes without treating them as a league archive', async () => {
    const end = advanceNbaSharedSeason(advanceNbaSharedSeason(createNbaSharedSeason(options), NBA_SHARED_ROUNDS));
    const { seasonArchive: [archive] = [], ...active } = startNextNbaSharedSeason(end);
    const history = [{
      season: archive.league.season, champion: archive.champion,
      wins: archive.league.teams[archive.team].wins, losses: archive.league.teams[archive.team].losses,
      games: archive.games, postseason: archive.postseason,
    }];
    const prototype = { ...active, history };
    const storage = storedWorld(prototype);
    const saved = storage.bytes();
    await expect(loadNbaSharedSeason()).resolves.toEqual(prototype);
    expect(storage.bytes()).toBe(saved);
    expect(storage.put).not.toHaveBeenCalled();
  });

  it('refuses a missing rookie, quota failure and stale revision without losing a completed draft source', async () => {
    const complete = { ...advanceNbaSharedSeason(advanceNbaSharedSeason(createNbaSharedSeason(options), NBA_SHARED_ROUNDS)), revision: 12 };
    const storage = storedWorld(complete);
    const before = storage.bytes();
    const choice = previewNbaSharedDraft(complete)!.prospects[1];
    const draft = (world: typeof complete | null) => world && startNextNbaSharedSeason(world, choice.id);

    await expect(commitNbaSharedSeason(complete, world => world && startNextNbaSharedSeason(world, 'gone'))).resolves.toEqual(complete);
    const missing = await commitNbaSharedSeason(complete, world => {
      const next = draft(world)!;
      const pick = next.seasonArchive![0].draft!.picks[0];
      const club = next.league.teams[pick.team];
      club.players = club.players.filter(player => player.id !== pick.playerId);
      club.players.push(next.league.freeAgents.pop()!);
      return next;
    }).then(() => '', (error: Error) => error.message);
    expect(missing).toBe('The previous shared season must be archived before advancing.');
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.bytes()).toBe(before);

    storage.put.mockImplementationOnce(() => { throw new DOMException('Disk full', 'QuotaExceededError'); });
    await expect(commitNbaSharedSeason(complete, draft)).rejects.toThrow('Disk full');
    expect(storage.bytes()).toBe(before);
    const committed = (await commitNbaSharedSeason(complete, draft))!;
    const saved = storage.bytes();
    expect(committed).toMatchObject({ revision: 13, id: complete.id, league: { season: 2027, round: 1 } });
    const archive = committed.seasonArchive![0];
    expect(JSON.stringify(archive.results)).toBe(JSON.stringify(complete.results));
    expect(JSON.stringify(archive.postseason)).toBe(JSON.stringify(complete.postseason));
    expect(archive.draft?.picks.find(pick => pick.selectedBy === 'manager')?.playerId).toBe(choice.id);
    await expect(commitNbaSharedSeason(complete, draft)).rejects.toBeInstanceOf(NbaSharedSeasonConflict);
    expect(storage.bytes()).toBe(saved);
    expect(storage.put).toHaveBeenCalledTimes(2);
    await expect(loadNbaSharedSeason()).resolves.toEqual(committed);
  });

  it('lets Front office pick once and shares the saved read-only draft in Player career', async () => {
    const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
    const complete = advanceNbaSharedSeason(advanceNbaSharedSeason(createNbaSharedSeason(options), NBA_SHARED_ROUNDS));
    const storage = storedWorld(complete);
    const before = storage.bytes();
    const choice = previewNbaSharedDraft(complete)!.prospects[1];
    const athlete = render(createElement(MemoryRouter, null, createElement(Board, { role: 'career' })));
    await screen.findByRole('button', { name: 'Start next season' });
    expect(screen.queryByRole('button', { name: 'Draft a player' })).toBeNull();
    athlete.unmount();

    const manager = render(createElement(MemoryRouter, null, createElement(Board, { role: 'front-office' })));
    fireEvent.click(await screen.findByRole('button', { name: 'Draft a player' }));
    const picker = screen.getByLabelText('Draft prospect');
    fireEvent.change(picker, { target: { value: choice.id } });
    expect(storage.bytes()).toBe(before);
    expect(storage.put).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Draft and start next season' }));
    await screen.findByText('2027 season');
    const saved = storage.bytes();

    function checkDraft() {
      fireEvent.click(screen.getByRole('button', { name: 'Season archive' }));
      fireEvent.click(screen.getByText('Draft results'));
      const picks = within(screen.getByRole('list', { name: 'Draft picks' }));
      expect(picks.getAllByRole('listitem')).toHaveLength(60);
      expect(picks.getByText(`${choice.name} · ${choice.position} · Your pick`)).toBeVisible();
      expect(storage.bytes()).toBe(saved);
    }

    checkDraft();
    manager.unmount();
    render(createElement(MemoryRouter, null, createElement(Board, { role: 'career' })));
    await screen.findByText('2027 season');
    checkDraft();
    expect(screen.queryByLabelText('Draft prospect')).toBeNull();
    expect(storage.put).toHaveBeenCalledTimes(1);
  });

  it('commits the rollover from Player career and lets both roles review every archived league round', async () => {
    const { default: Board } = await import('@/components/nba-shared-season/NbaSharedSeasonBoard');
    const complete = advanceNbaSharedSeason(advanceNbaSharedSeason(createNbaSharedSeason(options), NBA_SHARED_ROUNDS));
    const storage = storedWorld(complete);
    const athlete = render(createElement(MemoryRouter, null, createElement(Board, { role: 'career' })));
    fireEvent.click(await screen.findByRole('button', { name: 'Start next season' }));
    await screen.findByText('2027 season');
    const saved = storage.bytes();
    const leagueScore = (result: NbaSharedResult) => `${result.away} ${result.awayPoints}, ${result.home} ${result.homePoints}`;
    const openingScore = complete.results.find(result => result.round === 1 && result.home !== complete.team && result.away !== complete.team)!;
    const finalScore = complete.results.at(-1)!;

    function checkArchive() {
      fireEvent.click(screen.getByRole('button', { name: 'Season archive' }));
      expect(screen.getByLabelText('Archived season')).toHaveValue('2026');
      const games = screen.getByLabelText('Completed games');
      expect(within(games).getAllByRole('option')).toHaveLength(complete.games.length);
      fireEvent.change(games, { target: { value: complete.games[0].id } });
      expect(screen.getByText(leagueScore(complete.results.find(game => game.id === complete.games[0].id)!), { selector: 'p' })).toBeVisible();
      fireEvent.click(screen.getByText('League scores'));
      const results = within(screen.getByRole('list', { name: 'League results' }));
      expect(results.getAllByRole('listitem')).toHaveLength(30);
      expect(results.getByText(leagueScore(openingScore))).toBeVisible();
      fireEvent.change(screen.getByLabelText('League round'), { target: { value: String(NBA_SHARED_ROUNDS + 1) } });
      expect(results.getAllByRole('listitem')).toHaveLength(complete.results.filter(game => game.stage === 'postseason').length);
      expect(results.getByText(leagueScore(finalScore))).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Play next round' })).toBeNull();
      expect(storage.bytes()).toBe(saved);
    }

    checkArchive();
    athlete.unmount();
    const office = render(createElement(MemoryRouter, null, createElement(Board, { role: 'front-office' })));
    await screen.findByText('2027 season');
    checkArchive();
    office.unmount();
    expect(storage.put).toHaveBeenCalledTimes(1);
  });
});
