import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { LiveTacticsPanel } from '@/components/club-manager/LiveTacticsPanel';
import { beginLeagueCoachSeason, benchFor, changeLive, defensiveCornerPlayers, emergencyKeeperId,
  emergencyKeeperOptions, fitPenalty, FORMATIONS, liveGoneIds, loadCareer, markLiveMinute,
  callLivePenalty, livePenaltyProgress, startLivePenaltyCalls, matchKeeperAt, myOnPitchAt, playNextEntry, resumeMatch, shootoutSides, startCareer,
  startSecondHalf, stopsUsed, subsLeftOf, trimCareer, type CareerState, type LiveMatch } from '@/lib/clubManager';
import { phasePositions } from '@/lib/clubManagerPhaseShapes';

afterEach(cleanup);

function seeded<T>(seed: number, fn: () => T) {
  const original = Math.random;
  Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  try { return fn(); } finally { Math.random = original; }
}

function fixture(injury = false) {
  const start = seeded(7162, () => beginLeagueCoachSeason(startCareer('Everton', 'now', undefined, undefined,
    undefined, undefined, { latestRosters: true, historicalMatchdayCover: 1, marketFit: true, inSeasonRatings: true })));
  let base = seeded(171, () => playNextEntry(start, {}).state);
  const keeper = base.live!.onPitch[0];
  expect(base.live!.h1Cards).toContainEqual(expect.objectContaining({ id: keeper, kind: 'yellow' }));
  for (let i = 0; i < 5; i++) {
    const outId = base.live!.onPitch[10 - i];
    const incoming = benchFor(base, outId).find(p => p.position !== 'GK')!;
    base = changeLive(base, 46, { kind: 'sub', outId, inId: incoming.id })!;
  }
  expect(subsLeftOf(base)).toBe(0);
  const state = seeded(injury ? 10 : 286, () => startSecondHalf(base)!);
  const live = state.live!;
  expect(injury ? live.h2Injuries : live.h2Cards).toContainEqual(expect.objectContaining({
    minute: 77, id: keeper, ...(injury ? {} : { kind: 'red', second: true }),
  }));
  return markLiveMinute(state, 77);
}

function command(live: LiveMatch, index = 1) {
  return { kind: 'keeperCover' as const, keeperId: live.onPitch[0], playerId: live.onPitch[index] };
}

function active(live: LiveMatch, minute = 77) {
  const gone = liveGoneIds(live, minute, 0);
  return live.onPitch.filter(id => !gone.has(id));
}

function reload(career: CareerState) {
  const read = loadCareer(JSON.stringify(trimCareer(career)))!;
  expect(read.live).toEqual(career.live);
  return read;
}

it.each([false, true])('uses a real keeper exit with every sub spent, injury %s', injury => {
  const base = fixture(injury);
  const held = JSON.stringify(base);
  const before = base.live!;
  const pick = command(before);
  const offer = emergencyKeeperOptions(base, 77)!;
  expect(offer.red).toBe(!injury);
  expect(offer.choices.map(c => c.player.id)).toEqual(active(before));
  expect(offer.choices).toHaveLength(10);
  expect(offer.choices[0].penalty).toBe(14);
  const next = seeded(88, () => changeLive(base, 77, pick))!;
  expect(JSON.stringify(base)).toBe(held);
  const saved = reload(next);
  const after = saved.live!;
  expect(saved.xiIds).toEqual(base.xiIds);
  expect(saved.squad).toEqual(base.squad);
  expect(after.startXi).toEqual(before.startXi);
  expect(after.subs).toEqual(before.subs);
  expect([after.subsUsed, subsLeftOf(saved), stopsUsed(after)]).toEqual([5, 0, stopsUsed(before)]);
  expect(active(after).sort()).toEqual(active(before).sort());
  expect(after.onPitch.slice(0, 2)).toEqual([pick.playerId, pick.keeperId]);
  expect(after.onPitch.slice(2)).toEqual(before.onPitch.slice(2));
  expect(myOnPitchAt(after, 77)).toEqual(before.onPitch);
  expect(myOnPitchAt(after, 78)).toEqual(after.onPitch);
  expect(matchKeeperAt(saved, after, 76)?.id).toBe(pick.keeperId);
  expect(matchKeeperAt(saved, after, 78)?.id).toBe(pick.playerId);
  expect(emergencyKeeperId(after)).toBe(pick.playerId);
  expect(emergencyKeeperOptions(saved, 78)).toBeNull();
  expect(changeLive(saved, 78, pick)).toBeNull();
  expect(defensiveCornerPlayers(saved, 77).map(p => p.id)).not.toContain(pick.playerId);
  const positions = phasePositions(saved, after, { minute: 78 }, {
    v: 1, withBall: 'secure-3-2-5', withoutBall: 'screen-4-1-4-1', outlet: 'near', recovery: 'screen',
  });
  expect(positions.keeper?.playerId).toBe(pick.playerId);
  expect(positions.missingSlots).toEqual([1]);
  const formation = FORMATIONS[after.formationIndex!];
  const pairs = after.onPitch.flatMap((id, i) => active(after).includes(id)
    ? [{ p: saved.squad.find(p => p.id === id)!, slot: formation.slots[i], duty: null }] : []);
  const team = shootoutSides(saved, [], pairs, [], 70).mine;
  expect(team.keeperRating).toBe(pairs[0].p.rating - fitPenalty(pairs[0].p, pairs[0].slot));
  expect(team.takers.at(-1)?.name).toBe(pairs[0].p.name);
  const moved = changeLive(saved, 78, { kind: 'formation', formationIndex: (after.formationIndex! + 1) % FORMATIONS.length })!;
  expect(emergencyKeeperId(moved.live!)).toBe(pick.playerId);
  expect(active(moved.live!, 78).sort()).toEqual(active(before).sort());
  const finished = seeded(37, () => resumeMatch(reload(moved)));
  expect(finished.state.live).toBeFalsy();
  expect(finished.state.xiIds).toEqual(base.xiIds);
});

it('settles an FA Cup shootout with the same emergency keeper and every kick seen before the final report', () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1950000000000);
  try {
    let state = seeded(7162, () => beginLeagueCoachSeason(startCareer('Everton', 'now', undefined, undefined,
      undefined, undefined, { latestRosters: true, historicalMatchdayCover: 1, marketFit: true, inSeasonRatings: true })));
    const untilWeek = state.calendar.findIndex(x => x.type === 'cup');
    expect(untilWeek).toBeGreaterThan(0);
    for (let i = 0; state.week < untilWeek && i < 50; i++) {
      state = seeded(267 + i, () => playNextEntry(state, { skipHalftime: true, untilWeek })).state;
    }
    expect(state.week).toBe(untilWeek);
    let half = seeded(1, () => playNextEntry(state, {})).state;
    for (let n = 0; n < 5; n++) {
      const outId = half.live!.onPitch[10 - n];
      const replacement = benchFor(half, outId).find(p => p.position !== 'GK')!;
      half = changeLive(half, 46, { kind: 'sub', outId, inId: replacement.id })!;
    }
    const before = seeded(10, () => startSecondHalf(half)!);
    const pick = command(before.live!);
    expect(before.live!.h2Injuries).toContainEqual(expect.objectContaining({ minute: 77, id: pick.keeperId }));
    const covered = seeded(6, () => changeLive(before, 77, pick))!;
    covered.live!.callPenalties = true;
    const ready = seeded(103, () => startLivePenaltyCalls(covered))!;
    // This draw changes the result of an individual kick if the keeper
    // loses the off-role cost when resumeMatch releases state.live.
    ready.live!.penaltyCalls!.draw = 0;
    let pending = reload(ready);
    const committed = livePenaltyProgress(pending)!.full;
    expect([committed.mine, committed.theirs]).toEqual([5, 3]);
    for (let n = 0; n < 12; n++) {
      const turn = livePenaltyProgress(pending)!;
      expect(turn.full).toEqual(committed);
      expect(turn.kicks).toEqual(committed.kicks.slice(0, turn.kicks.length));
      if (turn.done) break;
      expect(turn.options.map(p => p.id)).not.toContain(pick.keeperId);
      pending = reload(callLivePenalty(pending, turn.options[0].id)!);
    }
    expect(livePenaltyProgress(pending)!.kicks).toEqual(committed.kicks);
    const finished = seeded(201, () => resumeMatch(pending, true));
    expect(finished.state.live).toBeNull();
    expect(finished.report!.shootout).toEqual(committed);
    expect(finished.report!.shootoutWon).toBe(true);
    expect(livePenaltyProgress(finished.state, pending.live)).toBeNull();
    expect(livePenaltyProgress({ ...pending, live: null }, pending.live)?.full).toEqual(committed);
  } finally { clock.mockRestore(); }
});

it('refuses future exits, stale commands, a bench player, a used sub, a second dismissal and an unregistered player without drawing', () => {
  const base = fixture();
  const live = base.live!;
  const pick = command(live);
  const changed = (patch: Partial<LiveMatch>) => ({ ...base, live: { ...live, ...patch } });
  const random = vi.spyOn(Math, 'random').mockImplementation(() => { throw Error('rejection drew randomness'); });
  try {
    expect(emergencyKeeperOptions(base, 76)).toBeNull();
    expect(changeLive(changed({ minute: 76 }), 76, pick)).toBeNull();
    expect(changeLive(base, 76, pick)).toBeNull();
    expect(changeLive(base, 77, { ...pick, keeperId: 'stale' })).toBeNull();
    expect(changeLive(base, 77, command(live, 0))).toBeNull();
    expect(changeLive(base, 77, { ...pick, playerId: benchFor(base)[0].id })).toBeNull();
    expect(changeLive(base, 77, { ...pick, playerId: live.subs![0].offId! })).toBeNull();
    expect(changeLive(changed({ uclSquad: live.onPitch.filter(id => id !== pick.playerId) }), 77, pick)).toBeNull();
    expect(changeLive(changed({ h2Cards: [...live.h2Cards!, { name: 'Second', id: pick.playerId, minute: 76, kind: 'red' }] }), 77, pick)).toBeNull();
    expect(changeLive(changed({ onPitch: [...live.onPitch.slice(0, 10), pick.playerId] }), 77, pick)).toBeNull();
    expect(changeLive(base, 90, pick, live.added?.h2 ?? 0)).toBeNull();
    expect(random).not.toHaveBeenCalled();
  } finally { random.mockRestore(); }
});

it('does not reveal a future red on the board and keeps the keeper at each save in stoppage time', () => {
  const state = fixture();
  const live = state.live!;
  const pick = command(live);
  const board = { ...state, live: { ...live, minute: 90, added: { ...live.added!, h2: 5 },
    h2Cards: live.h2Cards!.map(c => c.id === pick.keeperId && c.kind === 'red' ? { ...c, minute: 90, plus: 2 } : c) } };
  expect(emergencyKeeperOptions(board, 90, 1)).toBeNull();
  expect(changeLive(board, 90, pick, 1)).toBeNull();
  const saved = reload(changeLive(board, 90, pick, 2)!);
  expect(matchKeeperAt(saved, saved.live!, 90, 1)?.id).toBe(pick.keeperId);
  expect(matchKeeperAt(saved, saved.live!, 90, 3)?.id).toBe(pick.playerId);
  expect(saved.live!.formChanges?.at(-1)).toMatchObject({ minute: 90, plus: 2, keeperCover: true });
});

it('keeps a custom shape and active player IDs while assigning a substitute to goal', () => {
  const state = fixture();
  const live = state.live!;
  const formationIndex = live.formationIndex ?? state.formationIndex;
  const points = FORMATIONS[formationIndex].slots.map(({ x, y }) => ({ x, y }));
  points[2].x += 3;
  const shape = { v: 1, formationIndex, points };
  const duties = points.map(() => null);
  const held = { ...state, live: { ...live, formationIndex, duties, positionRules: 1 as const, customShape: shape,
    kickoffShape: { formationIndex, duties, customShape: shape } } };
  const pick = command(live, 10);
  expect(pick.playerId).toBe(live.subs![0].onId);
  const result = reload(changeLive(held, 77, pick)!);
  expect(result.live!.formChanges?.at(-1)?.customShape).toEqual(shape);
  expect(result.live!.kickoffShape!.customShape).toEqual(shape);
  expect(result.live!.customShape).toEqual(shape);
  expect(result.live!.onPitch[0]).toBe(pick.playerId);
});

it('only offers active players, explains their fit and reports the saved selection', () => {
  const career = fixture();
  const live = career.live!;
  const change = vi.fn();
  const ui = render(<LiveTacticsPanel career={career} live={live} minute={76} onChange={change} />);
  expect(screen.queryByLabelText('Emergency keeper')).toBeNull();
  ui.rerender(<LiveTacticsPanel career={career} live={live} minute={77} onChange={change} />);
  const list = screen.getByLabelText('Emergency keeper');
  const choices = within(list).getAllByRole('button');
  expect(choices).toHaveLength(10);
  expect(choices[0]).toHaveTextContent('−14 off role');
  fireEvent.click(choices[0]);
  expect(change).toHaveBeenCalledWith(command(live));
  const updated = changeLive(career, 77, command(live))!;
  ui.rerender(<LiveTacticsPanel career={updated} live={updated.live!} minute={77} onChange={change} />);
  expect(screen.queryByLabelText('Emergency keeper')).toBeNull();
  expect(screen.getByText(/is in goal. No sub used/)).toBeVisible();
});
