// @vitest-environment node
// These are engine and pitch-data checks. The eleven-match simulation
// needs no DOM. Browser coverage lives in clubManagerLiveCup.mjs.
import { afterEach, expect, it } from 'vitest';
import { stagePitchInput } from '@/components/club-manager/LiveSimScreen';
import * as cm from '@/lib/clubManager';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { openTrainingYear } from '@/lib/clubManagerTrainingHistory';
import { modelMatchInjury, readMatchInjury } from '@/lib/clubManagerInjuries';
import { addDays } from '@/lib/calDate';
import { keyedRng } from '@/lib/keyedRng';
import { modernOpening } from '../../scripts/qa/clubManagerOpeningInjuries.mjs';

// A match advances the whole world. Keep the same clock and seeded
// draws without recording a spy call and result for every random number.
const now = Date.now;
const random = Math.random;
afterEach(() => {
  Date.now = now;
  Math.random = random;
});

it('reduces the chance of a long absence while keeping long diagnoses and recovery dates possible', () => {
  const date = { y: 2026, m: 8, d: 15 };
  const sample = (roll: number, weight?: number) => {
    const draws = [roll, 0.999, 0.999];
    const injury = modelMatchInjury(date, () => draws.shift()!, 1, weight).matchInjury;
    expect(readMatchInjury(injury)).toEqual(addDays(date, injury.days + 1));
    return injury.days;
  };
  expect(sample(0.96)).toBe(190);
  expect(sample(0.96, 0.3)).toBe(89);
  expect(sample(0.99, 0.3)).toBe(190);
  expect(sample(0.99, 0.1)).toBe(89);
  expect(sample(0.999, 0.1)).toBe(190);
});

it.each(['Brighton', 'Crystal Palace', 'Manchester United', 'Tottenham'])(
  'keeps the same opening cover IDs at %s after another manager start', club => {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    const start = () => {
      Math.random = keyedRng('dec25|79');
      const state: cm.CareerState = modernOpening({ cm, turnOnNoSack, openTrainingYear }, club);
      const ids = state.squad.map(p => p.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.some(id => id.startsWith('youth-'))).toBe(true);
      const restored = cm.loadCareer(JSON.stringify(state))!;
      expect(restored.squad.map(p => p.id)).toEqual(ids);
      return state;
    };
    const first = start();
    // A separate legacy job can still create time-based IDs. Opening a new
    // slot must never rewrite those IDs or carry their counter into this one.
    const old = cm.startCareer('Tottenham', 'now', undefined, undefined, undefined, undefined,
      { premierLeagueReserves: cm.PL_OPENING_RESERVES_2026, opening2026Transfers: true,
        openingContractTerms: cm.OPENING_CONTRACT_EDITION, opening2026Loans: true });
    const original = old.squad.map(p => p.id);
    expect(original.some(id => id.startsWith('youth-'))).toBe(true);
    tick += 60000;
    const second = start();
    expect(second.squad).toEqual(first.squad);
    expect(cm.loadCareer(JSON.stringify(old))!.squad.map(p => p.id)).toEqual(original);
  },
);

it('separates six injuries across the opening schedule from absences for the next fixture', () => {
  let tick = Date.UTC(2026, 7, 1);
  Date.now = () => tick++;
  Math.random = keyedRng('dec25|98');
  let state: cm.CareerState = modernOpening({ cm, turnOnNoSack, openTrainingYear }, 'Sunderland');
  const history = new Set<string>();
  const absent = (s: cm.CareerState) => s.squad.filter(p => p.injuryWeeks > 0)
    .map(p => [p.id, p.injuryWeeks, p.matchInjury, p.majorInjury] as const);
  let league = 0, cups = 0, peak = 0, missing = 0;
  for (let i = 0; i < 35 && league < 10; i++) {
    const turn = cm.playNextEntry(state, { skipHalftime: true });
    state = turn.state;
    if (turn.kind !== 'match') continue;
    const competition = state.resultLog!.at(-1)!.competition;
    if (competition === 'league') league++;
    if (competition === 'cup') cups++;
    const today = absent(state);
    const next = absent(cm.withUpcomingMatchAvailability(state));
    expect(absent(state)).toEqual(today);
    peak = Math.max(peak, today.length);
    missing = Math.max(missing, next.length);
    for (const [id] of today) history.add(id);
    if (competition === 'cup') {
      expect(today.some(([id, weeks, injury]) => id === 'p-robin-roefs' && weeks > 0 && !injury)).toBe(true);
    }
    if (league === 8) {
      expect(today).toHaveLength(3);
      expect(next.map(([id]) => id)).toEqual(['p-robin-roefs']);
    }
    const loaded = cm.loadCareer(JSON.stringify(state))!;
    expect(absent(loaded)).toEqual(today);
    expect(absent(cm.withUpcomingMatchAvailability(loaded))).toEqual(next);
  }
  expect([league, cups, history.size, peak, missing]).toEqual([10, 1, 6, 3, 2]);
  expect(absent(state).map(([, , injury]) => injury!.days).sort((a, b) => a - b)).toEqual([23, 154]);
  expect(absent(state).find(([, , injury]) => injury?.days === 154)?.[2]).toEqual({
    injuredOn: '2026-11-07', days: 154, returnDate: '2027-04-11',
  });
});

it('keeps Coventry’s actual FA Cup XI and replays recorded changes without inventing missing players', () => {
  let tick = Date.UTC(2026, 7, 1);
  Date.now = () => tick++;
  Math.random = keyedRng('dec25|35');
  let s: cm.CareerState = modernOpening({ cm, turnOnNoSack, openTrainingYear }, 'Manchester United');
  for (let k = 0; k < 22; k++) {
    const entry = cm.playNextEntry(s);
    const live = entry.live;
    if (!live || s.calendar[live.week]?.type !== 'cup') {
      s = live ? cm.resumeMatch(entry.state).state : entry.state;
      continue;
    }
    expect(s.resultLog.filter(row => row.competition === 'league')).toHaveLength(7);
    expect(live.opponent).toBe('Coventry City');
    expect(cm.FORMATIONS[live.oppFormationIndex!].name).toBe('4-4-2');
    const xi = live.oppXi!, on = live.oppBench![0];
    expect(new Set(xi.map(p => p.n)).size).toBe(11);
    expect(live.oppBench).toHaveLength(7);
    expect(stagePitchInput(s, live, null, 'first', 0, 0, 45).theirs.map(f => f.name)).toEqual(xi.map(p => p.n));
    const report = cm.resumeMatch(entry.state, true).report!;
    const detail = report.detail!;
    expect(detail.oppXi).toEqual(xi);
    const saved = { ...detail,
      oppSubs: [{ off: xi[3].n, offId: xi[3].key, on: on.n, onId: on.key, minute: 90, plus: 1 }],
      oppCards: [{ name: xi[1].n, id: xi[1].key, kind: 'red' as const, minute: 90, plus: 2 }] };
    const names = (plus: number, d = saved) => stagePitchInput(s, null, { ...report, detail: d }, 'done', 90, plus, 90)
      .theirs.map(f => f.name);
    expect(names(0)).toEqual(xi.map(p => p.n));
    expect(names(1)).toEqual(xi.map((p, i) => i === 3 ? on.n : p.n));
    expect(names(2)).toEqual(names(1).filter(n => n !== xi[1].n));
    expect(names(2, { ...saved, oppXi: undefined })).toEqual([]);
    expect(names(2, { ...saved, oppXi: xi.slice(0, 3) })).toEqual([xi[0].n, xi[2].n]);
    return;
  }
  throw Error('Missing FA Cup tie');
}, 30000);
