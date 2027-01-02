import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import '@/lib/clubManagerTactics';
import {
  benchFor, changeLive, liveGoneIds, loadCareer, trimCareer, engineRegistrations, liveStatsAt, playNextEntry, restoreEngineRegistrations, resumeMatch, startCareer, startSecondHalf,
  type CareerState, type PlayEvent,
} from '@/lib/clubManager';
import { isMarkingPlan, markingOptions, markingReady, type MarkingPlan } from '@/lib/clubManagerMarking';
import { drawFlankPlay, type FlankPlan, type FlankSegment } from '@/lib/clubManagerFlank';

function seeded<T>(seed: number, run: () => T) {
  const original = Math.random;
  Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  try { return run(); } finally { Math.random = original; }
}
const overlap = { side: 'left', support: 'overlap' } satisfies FlankPlan;
const protectedLeft = { side: 'left', support: 'hold' } satisfies FlankPlan;
const right: FlankPlan = { side: 'right', support: 'overlap' };
let halftime: CareerState, live: CareerState, registrations: ReturnType<typeof engineRegistrations>;
beforeAll(() => {
  registrations = engineRegistrations();
  const career = seeded(12207, () => startCareer('Brentford'));
  halftime = seeded(18031, () => playNextEntry(career)).state;
  live = seeded(85107, () => startSecondHalf(halftime))!;
  live.live!.minute = 46;
});
afterAll(() => restoreEngineRegistrations(registrations));
const copy = (career: CareerState, draw: number) => ({ ...career, live: { ...career.live!, flankDraw: draw } });
const change = (career: CareerState, minute: number, plan: FlankPlan | null) =>
  seeded(19, () => changeLive(career, minute, { kind: 'flank', plan }));
const plays = (s: CareerState) => [...(s.live!.h1Play ?? []), ...(s.live!.h2Play ?? [])];
const movements = (s: CareerState) => plays(s).filter(e => e.flankMove);
const scored = (play: PlayEvent[], side: 'me'|'opp') => play.filter(e => e.goal && e.side === side).length;
const empty = () => ({ entries: 0, losses: 0, shots: 0, counters: 0, goals: 0, conceded: 0 });

describe('covering the run', () => {
  const track = { v: 1, task: 'track', lane: 'left' } satisfies MarkingPlan;
  const order = (state: CareerState, minute: number, plan: MarkingPlan | null) =>
    seeded(19, () => changeLive(state, minute, { kind: 'marking', plan }));
  const moves = (state: CareerState) => plays(state).filter(e => e.markingMove);

  it('leaves normal halves untouched and rejects corrupt, ineligible and repeated changes', () => {
    expect(moves(live)).toEqual([]);
    expect(live.live).not.toHaveProperty('markingDraw');
    const before = JSON.stringify(live);
    const invalid = [null, [], { ...track, v: 2 }, { ...track, lane: 'near' }, { ...track, task: 'zone' },
      { ...track, slot: 1.5 }, { ...track, slot: -1 }, { ...track, slot: 11 }, { ...track, stayForward: false },
      { ...track, assist: 1 }, { ...track, task: 'zone', stayForward: true, slot: 2 }];
    for (const value of invalid) {
      expect(isMarkingPlan(value)).toBe(false);
      expect(order(live, 46, value as MarkingPlan)).toBeNull();
    }
    expect(order(live, 46, { ...track, slot: 0 })).toBeNull();
    const active = order(live, 46, track)!;
    expect(order(active, 46, { ...track })).toBeNull();
    const revised = order(active, 47, { v: 1, lane: 'right', task: 'zone', stayForward: true })!;
    expect(revised.live!.markingDraw).toBe(active.live!.markingDraw);
    expect(JSON.stringify(live)).toBe(before);
  });

  it('hands a job to the sub and preserves the first duel on reload, clear and completion', () => {
    const { options, preview } = markingOptions(live, live.live!, 46);
    const outgoing = preview(track)!.marker.p;
    const slot = options.find(o => o.player.id === outgoing.id)!.slot;
    const plan = { ...track, slot, stayForward: true as const };
    const active = order(live, 46, plan)!;
    const first = moves(active)[0];
    expect(first.minute).toBeGreaterThan(46);
    expect(first.markingMove!.marker.id).toBe(outgoing.id);
    expect(first.markingMove!.outlet!.id).not.toBe(outgoing.id);
    const bench = benchFor(active, outgoing.id).find(p => !p.onLoan && p.position !== 'GK')!;
    const sub = seeded(913, () => changeLive(active, first.minute, { kind: 'sub', outId: outgoing.id, inId: bench.id }))!;
    const restored = loadCareer(JSON.stringify(trimCareer(sub)))!;
    expect(restored.live!.markingPlan).toEqual(plan);
    expect(restored.live!.onPitch[slot]).toBe(bench.id);
    expect(moves(restored)[0]).toEqual(first);
    const later = moves(restored).slice(1);
    expect(later.length).toBeGreaterThan(1);
    expect(later.every(e => e.markingMove!.marker.id === bench.id && e.minute > first.minute)).toBe(true);
    const cleared = order(restored, later[0].minute, null)!;
    expect(cleared.live).not.toHaveProperty('markingPlan');
    expect(moves(cleared)).toEqual([first, later[0]]);
    const finished = seeded(111, () => resumeMatch(cleared));
    expect(finished.report!.detail!.play!.filter(e => e.markingMove)).toEqual(moves(cleared));
    expect(finished.state.live).toBeFalsy();
  });

  it.each([[48, 67, 0], [122, 90, 2]])('switches to cover only when the unavailable player has actually left in %i', (n, minute, plus) => {
    const second = seeded(Math.imul(n, 2654435761) >>> 0, () => startSecondHalf(halftime))!;
    const state = loadCareer(JSON.stringify(trimCareer(second)))!;
    const match = state.live!;
    const id = 'p-dango-ouattara';
    const plan = { ...track, slot: match.onPitch.indexOf(id) };
    expect(plan.slot).toBeGreaterThan(0);
    const earlier = markingOptions(state, match, plus ? minute : minute - 1, Math.max(0, plus - 1));
    expect(earlier.preview(plan)!.marker.p.id).toBe(id);
    const now = markingOptions(state, match, minute, plus);
    expect(now.options.some(o => o.player.id === id)).toBe(false);
    expect(now.preview(plan)!.covering).toBe(true);
    expect(now.preview(plan)!.marker.p.id).not.toBe(id);
    expect(markingReady(state, plan, match, minute, plus)).toBe(false);
    expect(markingReady(state, track, match, minute, plus)).toBe(true);
  });

  it('carries the same job through quick sim and a watched second half', async () => {
    const plan = { ...track, task: 'tight' as const, stayForward: true as const };
    const prepared = order(halftime, 0, plan)!;
    const replay = async (watch: boolean) => {
      vi.resetModules();
      await import('@/lib/clubManagerTactics');
      const engine = await import('@/lib/clubManager');
      const saved = JSON.parse(JSON.stringify(prepared));
      return seeded(333, () => watch
        ? engine.resumeMatch(JSON.parse(JSON.stringify(engine.startSecondHalf(saved))))
        : engine.resumeMatch(saved));
    };
    const quick = await replay(false), watched = await replay(true);
    expect(watched.report).toEqual(quick.report);
    expect(watched.state).toEqual(quick.state);
    expect(quick.report!.detail!.play!.some(e => e.markingMove)).toBe(true);
  });
});

describe('open-play flank buildup in Club Manager', () => {
  it('keeps ordinary saves bare and refuses repeated instructions, malformed plans and absent matches', () => {
    expect(halftime.live).not.toHaveProperty('flankPlan');
    expect(live.live).not.toHaveProperty('flankDraw');
    expect(change(live, 46, null)).toBeNull();
    expect(changeLive({ ...live, live: null }, 46, { kind: 'flank', plan: overlap })).toBeNull();
    expect(changeLive(live, 46, { kind: 'flank', plan: { side: 'centre', support: 'hold' } as never })).toBeNull();
    const normalReport = seeded(17, () => resumeMatch(halftime)).report!;
    expect(normalReport.detail!.play!.filter(e => e.flankMove || e.flankChance)).toHaveLength(0);
    const a = change(live, 46, overlap)!;
    expect(Number.isInteger(a.live!.flankDraw)).toBe(true);
    expect(change(a, 46, overlap)).toBeNull();
    expect(live.live).not.toHaveProperty('flankPlan');
    const pending = { ...a, live: { ...a.live!, penaltyCalls: { fixture: 'pending', draw: 1, picks: [] } } };
    expect(change(pending, 85, right)).toBeNull();
  });

  it('the opponent shifts only after three observed entries and a switch preserves the exact old incident lists', () => {
    const active = change(copy(live, 1), 46, overlap)!;
    const seen = movements(active), response = seen.find(e => e.flankMove!.response)!;
    expect(response).toBeTruthy();
    expect(seen.filter(e => e.minute <= response.minute && e.flankMove!.outcome === 'entry')).toHaveLength(3);
    expect(seen.filter(e => e.minute <= response.minute).every(e => !e.flankMove!.covered)).toBe(true);
    expect(seen.filter(e => e.minute > response.minute).every(e => e.flankMove!.covered)).toBe(true);
    const at = response.minute;
    const changed = change(JSON.parse(JSON.stringify(active)), at, right)!;
    for (const k of ['h1Play','h2Play','h1My','h2My','h1Opp','h2Opp','h1Cards','h2Cards','h1Injuries','h2Injuries','oppSubs'] as const) {
      const past = (s: CareerState) => (s.live![k] ?? []).filter(e => e.minute <= at);
      expect(past(changed), k).toEqual(past(active));
    }
    const later = movements(changed).filter(e => e.minute > at);
    expect(later.length).toBeGreaterThan(0);
    expect(later[0].flankMove).toMatchObject({ side:'right', covered:false });
    expect(later.every(e => e.flankMove!.side === 'right')).toBe(true);
    expect(changed.live!.flankDraw).toBe(active.live!.flankDraw);
    const off = change(changed, later[0].minute, null)!;
    expect(movements(off).filter(e => e.minute > later[0].minute)).toHaveLength(0);
    expect(movements(off)).toEqual(movements(changed).filter(e => e.minute <= later[0].minute));
  });

  it('holds width after a reload, then switches in play without changing past decisions', () => {
    const plan = { side: 'right', support: 'underlap', holdWidth: true } satisfies FlankPlan;
    const current = change(copy(live, 19), 46, plan)!;
    const restored: CareerState = JSON.parse(JSON.stringify(current));
    expect(restored.live!.flankPlan).toEqual(plan);
    expect(change(restored, 46, plan)).toBeNull();
    expect(change(restored, 46, { ...plan, holdWidth: 'yes' } as unknown as FlankPlan)).toBeNull();
    const first = movements(restored)[0];
    expect(first.flankMove).toMatchObject(plan);
    const next = change(restored, first.minute, { side: 'right', support: 'underlap' })!;
    const before = (state: CareerState) => plays(state).filter(e => e.minute <= first.minute);
    expect(before(next)).toEqual(before(restored));
    const later = movements(next).filter(e => e.minute > first.minute);
    expect(later.length).toBeGreaterThan(0);
    expect(later.every(e => e.flankMove!.support === 'underlap' && !e.flankMove!.holdWidth)).toBe(true);
    expect(next.live!.flankDraw).toBe(current.live!.flankDraw);
  });

  it('records the actual inside runner and the winger who played the final ball', () => {
    const plan: FlankPlan = { side: 'left', support: 'underlap', holdWidth: true };
    let goals = 0;
    for (let draw = 0; draw < 90 && goals < 3; draw++) {
      const active = change(copy(live, draw), 46, plan)!;
      const { state, report } = seeded(747, () => resumeMatch(JSON.parse(JSON.stringify(active))));
      const all = report!.detail!.play!;
      for (const shot of all.filter(e => e.flankChance === 'entry' && e.goal)) {
        const pass = all.find(e => e.flankMove && e.minute === shot.minute)!;
        expect(pass.flankMove).toMatchObject({ ...plan, receiver: shot.who, outcome: 'entry' });
        expect(pass.who).not.toBe(shot.who);
        expect(report!.myScorers).toContainEqual(expect.objectContaining({ name: shot.who, assist: pass.who, minute: shot.minute }));
        expect(state.squad.find(p => p.name === pass.who)!.seasonAssists).toBeGreaterThan(0);
        expect(state.squad.find(p => p.name === shot.who)!.seasonGoals).toBeGreaterThan(0);
        goals++;
      }
    }
    expect(goals).toBeGreaterThanOrEqual(3);
  });

  it('observes a sustained pattern across seeds, with real scorers, shot counts, table points and result log', () => {
    const totals = { hold: empty(), overlap: empty() };
    let changedResults = 0;
    for (let draw = 1; draw <= 100; draw++) {
      const outcomes: string[] = [];
      for (const plan of [overlap, protectedLeft]) {
        const active = change(copy(live, draw), 46, plan)!;
        const played = seeded(747, () => resumeMatch(active)), report = played.report!, all = report.detail!.play!;
        const row = totals[plan.support];
        for (const e of all) {
          if (e.flankMove?.outcome === 'entry') row.entries++;
          if (e.flankMove?.outcome === 'turnover') row.losses++;
          if (e.flankChance === 'entry') { row.shots++; if (e.goal) row.goals++; }
          if (e.flankChance === 'counter') { row.counters++; if (e.goal) row.conceded++; }
          if (e.flankChance) {
            const pass = all.find(m => m.minute === e.minute && !!m.flankMove);
            expect(pass?.flankMove?.outcome).toBe(e.flankChance === 'entry' ? 'entry' : 'turnover');
            expect(e.who.length).toBeGreaterThan(0);
          }
        }
        const home = report.home === active.clubName, gf = scored(all, 'me'), ga = scored(all, 'opp');
        expect([gf, ga]).toEqual(home ? [report.homeGoals,report.awayGoals] : [report.awayGoals,report.homeGoals]);
        expect(report.myScorers).toHaveLength(gf); expect(report.oppScorers).toHaveLength(ga);
        expect(report.detail!.stats).toEqual(liveStatsAt(active.live!,90));
        const table = played.state.table.find(team => team.club === active.clubName)!;
        expect([table.gf,table.ga,table.pts]).toEqual([gf,ga,gf > ga ? 3 : gf === ga ? 1 : 0]);
        const match = played.state.resultLog!.at(-1)!;
        expect(match.score).toBe(gf + '-' + ga);
        outcomes.push(match.res);
      }
      if (outcomes[0] !== outcomes[1]) changedResults++;
    }
    expect(totals.overlap.entries).toBeGreaterThan(totals.hold.entries * 1.25);
    expect(totals.overlap.shots).toBeGreaterThan(totals.hold.shots * 1.4);
    expect(totals.overlap.counters).toBeGreaterThan(totals.hold.counters * 1.8);
    expect(totals.overlap.goals).toBeGreaterThan(0); expect(totals.overlap.conceded).toBeGreaterThan(0);
    expect(changedResults).toBeGreaterThan(5);
  }, 30000);

  it('watched and skipped second halves settle one ledger, including after a reload', async () => {
    const prepared = change(copy(halftime, 29), 46, overlap)!;
    // Fresh sessions start the existing inbox and press counters at the same serial.
    const replay = async (watch: boolean) => {
      vi.resetModules();
      await import('@/lib/clubManagerTactics');
      const engine = await import('@/lib/clubManager');
      const saved = JSON.parse(JSON.stringify(prepared));
      return seeded(333, () => watch
        ? engine.resumeMatch(JSON.parse(JSON.stringify(engine.startSecondHalf(saved))))
        : engine.resumeMatch(saved));
    };
    const skipped = await replay(false);
    const watched = await replay(true);
    expect(watched.report).toEqual(skipped.report);
    expect(watched.state).toEqual(skipped.state);
    expect(skipped.report!.detail!.play!.some(e => e.flankMove)).toBe(true);
    expect(skipped.state.week).toBe(halftime.week + 1);
  });

  it.each(['short', 'farPost'] as const)('changes the %s receiver on a substitution and preserves the earlier moves', support => {
    const plan = { side: 'left' as const, support };
    const active = change(copy(live, 20), 46, plan)!;
    const first = movements(active).find(e => e.minute > 46)!;
    const outgoing = active.squad.find(p => p.name === first.flankMove!.receiver)!;
    const bench = benchFor(active, outgoing.id).find(p => !p.onLoan && p.position !== 'GK')!;
    const changed = seeded(913, () => changeLive(active, first.minute, { kind: 'sub', outId: outgoing.id, inId: bench.id }))!;
    const restored = loadCareer(JSON.stringify(trimCareer(changed)))!;
    expect(restored.live!.flankPlan).toEqual(plan);
    expect(movements(restored).filter(e => e.minute <= first.minute)).toEqual(movements(active).filter(e => e.minute <= first.minute));
    const later = movements(restored).filter(e => e.minute > first.minute);
    expect(later.length).toBeGreaterThan(2);
    expect(later.some(e => e.flankMove!.receiver === bench.name)).toBe(true);
    expect(later.some(e => e.who === outgoing.name || e.flankMove!.receiver === outgoing.name)).toBe(false);
    expect(restored.live!.onPitch).not.toContain(outgoing.id);
  });

  it.each([[48, 67, 0], [122, 90, 2]])('drops an unavailable striker from both routes at the actual incident in %i', (n, minute, plus) => {
    const start = seeded(12207, () => startCareer('Brentford'));
    const interval = seeded(18031, () => playNextEntry(start)).state;
    const second = seeded(Math.imul(n, 2654435761) >>> 0, () => startSecondHalf(interval))!;
    const state = loadCareer(JSON.stringify(trimCareer(second)))!;
    const match = state.live!;
    const players = state.squad.filter(p => match.onPitch.includes(p.id) && p.position !== 'GK');
    const runner = players.find(p => p.id === 'p-dango-ouattara')!;
    const available = players.filter(p => !liveGoneIds(match, minute, plus).has(p.id));
    expect(available).not.toContain(runner);
    expect(liveGoneIds(match, plus ? minute : minute - 1, Math.max(0, plus - 1)).has(runner.id)).toBe(false);
    for (const support of ['short', 'farPost'] as const) {
      const [back, winger, backup] = available.slice(0, 3);
      const pairs = [back, winger, runner, backup].map((p, i) => ({ p, duty: null,
        slot: { label: 'Attack', x: [14, 14, support === 'short' ? 50 : 83, 60][i], y: [73, 30, 18, 45][i], allowed: [p.position] } }));
      const receivers = (on: typeof players) => drawFlankPlay({
        live: { ...match, flankPlan: { support, side: 'left' }, flankDraw: 21 },
        from: 0, to: 90, pairs, play: [], mineAt: () => on, theirsAt: () => null,
        oppStrength: 76, reviewGoals: false, reviewKey: 'eligibility',
      }).play.filter(e => e.flankMove).map(e => e.flankMove!.receiver);
      expect(new Set(receivers([...available, runner]))).toEqual(new Set([runner.name]));
      expect(new Set(receivers(available))).toEqual(new Set([backup.name]));
      expect(receivers([back, winger])).toEqual([]);
    }
  });

  it('an unsuitable flank pair completes fewer entries and a weak opponent converts fewer interceptions into shots', () => {
    const players = live.squad.filter(p => !p.onLoan && p.position !== 'GK').slice(0, 3);
    const setup = (draw: number, matched: boolean, outletRating: number): FlankSegment => ({
      live: { ...live.live!, flankPlan: overlap, flankDraw: draw }, from: 0, to: 90, play: [], oppStrength: outletRating,
      reviewGoals: false, reviewKey: 'controlled-flank', mineAt: () => players,
      theirsAt: () => [{ n: 'Test outlet', p: 'ST', r: outletRating, g: true }],
      pairs: players.map((p,i) => ({ p, duty: null,
        slot: { label: 'Test slot', x: matched ? [14,14,50][i] : 66, y: [73,30,19][i], allowed: [matched ? p.position : 'GK'] } })),
    });
    let clean=0, narrow=0, strong=0, weak=0;
    for (let draw=0; draw<100; draw++) {
      const a=drawFlankPlay(setup(draw,true,91)).play;
      const b=drawFlankPlay(setup(draw,false,91)).play;
      const c=drawFlankPlay(setup(draw,true,55)).play;
      clean+=a.filter(e=>e.flankMove?.outcome==='entry').length; narrow+=b.filter(e=>e.flankMove?.outcome==='entry').length;
      strong+=a.filter(e=>e.flankChance==='counter').length; weak+=c.filter(e=>e.flankChance==='counter').length;
      expect(a.filter(e=>e.flankMove)).toEqual(c.filter(e=>e.flankMove));
    }
    expect(clean).toBeGreaterThan(narrow*1.15);
    expect(strong).toBeGreaterThan(weak*1.25);
  });
});
