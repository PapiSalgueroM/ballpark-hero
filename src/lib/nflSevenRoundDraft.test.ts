import { describe, expect, it } from 'vitest';
import { movePicks, newLedger, NFL_PICK_RULES, pickKey } from './gmPicks';
import { createNflDraftRoom, nflDraftOriginalRounds, takeNflDraftSlot, readNflDraftRoom } from './nflSevenRoundDraft';

const ids = Array.from({ length: 32 }, (_, index) => `T${String(index + 1).padStart(2, '0')}`);

describe('seven-round NFL draft', () => {
  it('seals every pick identity, original club and holder in all seven rounds', () => {
    const ledger = newLedger(ids, 2026, NFL_PICK_RULES);
    const orders = Array.from({ length: 7 }, (_, index) => [...ids.slice(index), ...ids.slice(0, index)]);
    const room = createNflDraftRoom(ledger, 2026, orders)!;
    expect(room.queue).toHaveLength(224);
    for (const [index, originalOrder] of orders.entries()) {
      const round = index + 1;
      const selections = room.queue.filter(slot => slot.round === round);
      expect(new Set(selections.map(slot => slot.pick.holder)).size).toBe(32);
      expect(selections.map((slot) => [slot.overall, slot.slot, slot.pick.orig, slot.pick.holder, pickKey(slot.pick)])).toEqual(
        originalOrder.map((team, offset) => [index * 32 + offset + 1, offset + 1, team, team, `2026:${round}:${team}`]),
      );
    }
    expect(readNflDraftRoom(room, ledger, 2026)).toEqual(room);
  });

  it('refuses incomplete, duplicated, extra or unrecognized originals in the saved order before opening the draft', () => {
    const ledger = newLedger(ids, 2026, NFL_PICK_RULES);
    const orders = Array.from({ length: 7 }, () => ids);
    expect(createNflDraftRoom(ledger, 2026, orders)).not.toBeNull();
    expect(createNflDraftRoom(ledger, 2026, orders.slice(1))).toBeNull();
    expect(createNflDraftRoom(ledger, 2026, [...orders, ids])).toBeNull();
    expect(createNflDraftRoom(ledger, 2026, [...orders.slice(0, 6), ids.slice(1)])).toBeNull();
    expect(createNflDraftRoom(ledger, 2026, [...orders.slice(0, 6), [ids[1], ...ids.slice(1)]])).toBeNull();
    expect(createNflDraftRoom(ledger, 2026, [...orders.slice(0, 6), ['unknown', ...ids.slice(1)]])).toBeNull();
  });

  it('moves the original slot rather than relocating it to the trading team', () => {
    const next = movePicks(newLedger(ids, 2026, NFL_PICK_RULES), ['2026:1:T01', '2026:6:T20'], 'T32');
    const room = createNflDraftRoom(next, 2026, Array.from({ length: 7 }, () => ids));
    expect(room.queue).toHaveLength(224);
    expect(new Set(room.queue.map(slot => pickKey(slot.pick))).size).toBe(224);
    expect(room.queue[0]).toMatchObject({ overall: 1, round: 1, slot: 1, pick: { orig: 'T01', holder: 'T32' } });
    expect(room.queue[179]).toMatchObject({ overall: 180, round: 6, slot: 20, pick: { orig: 'T20', holder: 'T32' } });
    expect(room.queue.at(-1)).toMatchObject({ overall: 224, round: 7, slot: 32, pick: { orig: 'T32' } });
    expect(next.picks.filter(pick => pick.year > 2026).every(pick => pick.holder === pick.orig)).toBe(true);
  });

  it('keeps finish groups in order and rotates equal records across the seven rounds', () => {
    const standings = ids.map((team, index) => ({ team, wins: index < 3 ? 3 : index, losses: index < 3 ? 14 : 0,
      scheduleStrength: index * 0.01, finish: index < 18 ? 'missed' as const : index < 24 ? 'wildcard' as const :
        index < 28 ? 'divisional' as const : index < 30 ? 'conference' as const : index === 30 ? 'runnerUp' as const : 'champion' as const }));
    const rounds = nflDraftOriginalRounds(standings);
    expect(rounds).toHaveLength(7);
    expect(rounds[0].slice(0, 3)).toEqual(['T01', 'T02', 'T03']);
    expect(rounds[1].slice(0, 3)).toEqual(['T02', 'T03', 'T01']);
    expect(rounds[2].slice(0, 3)).toEqual(['T03', 'T01', 'T02']);
    expect(rounds[3].slice(0, 3)).toEqual(['T01', 'T02', 'T03']);
    for (const round of rounds) {
      expect(round.slice(0, 18).sort()).toEqual(ids.slice(0, 18));
      expect(round.slice(18, 24).sort()).toEqual(ids.slice(18, 24));
      expect(round.slice(24, 28).sort()).toEqual(ids.slice(24, 28));
      expect(round.slice(28, 30).sort()).toEqual(ids.slice(28, 30));
      expect(round.slice(30)).toEqual(ids.slice(30));
    }
  });

  it('resumes on the exact owned slot and refuses stale or duplicated picks', () => {
    const ledger = newLedger(ids, 2026, NFL_PICK_RULES);
    const original = createNflDraftRoom(ledger, 2026, Array.from({ length: 7 }, () => ids));
    expect(takeNflDraftSlot(original, 'T02', 'rookie')).toBeNull();
    const next = takeNflDraftSlot(original, 'T01', 'rookie')!;
    expect(original.results).toHaveLength(0);
    expect(readNflDraftRoom(JSON.parse(JSON.stringify(next)), ledger, 2026)).toEqual(next);
    expect(takeNflDraftSlot(next, 'T02', 'rookie')).toBeNull();
    const damaged = structuredClone(next);
    damaged.queue[1].pick.holder = 'T03';
    expect(readNflDraftRoom(damaged, ledger, 2026)).toBeNull();
  });
});
