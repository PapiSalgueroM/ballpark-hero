import { describe, expect, it } from 'vitest';
import { coppaSession, type CoppaTie } from '@/lib/soccerCareerCoppa';
import { coppaMark, runCoppaMatch, selection, updateCoppa, type CoppaDay, type CoppaProgress } from '@/lib/soccerCareerCoppaMatch';
import { historicalSerieAMembers } from '@/lib/soccerCareerHistoricalSerieA';
import { openPlayedLeague } from '@/lib/soccerCareerPlayedLeague';

const club = 'Inter Milan';
const fixture = 'rome-2008';
const plan = { injuryStart: 4, injuryLength: 3, unavailable: 2 };
const day: CoppaDay = { opponent: 'Roma', ground: 'Rome', fixture, round: 'Final',
  date: '24 May 2008', leg: 1, role: 'Starter', afterLeague: 38 };
const tie: CoppaTie = { teams: [club, day.opponent], winner: club, total: [0, 0],
  legs: [{ date: '2008-05-24', score: [0, 0], goals: [], extra: true }] };
function league(position = 'ST') {
  const members = historicalSerieAMembers(2007, club)!.map(club => ({ club, strength: 64 }));
  return openPlayedLeague({ year: 2007, members, club, league: 'Serie A', seed: 28, italianCalendar: 'serie-a-v1',
    player: { position, goalShare: .3, assistShare: .2, appearances: Array(38).fill(null) } })!;
}
const starter = { role: 'Starter' as const, appearance: { onAt: 1, offAt: 91 } };

describe('Coppa Italia matchdays', () => {
  it('keeps a future fixture private and rejects a premature call or a broken window', () => {
    const l = league();
    const saved = { entries: [], plan };
    const next = coppaSession(l, saved)!;
    expect(next.view?.due).toBe(false);
    expect(next.board.flat()).toHaveLength(8);
    expect(next.board.flat().every(t => !t.result && t.games.every(g => !g.score))).toBe(true);
    const fixture = next.view!.day.fixture;
    expect(updateCoppa(saved, next.view!, { kind: 'sim', fixture }, false)).toBeNull();
    expect(coppaSession(l, { ...saved, active: { fixture, calls: [] } })).toBeNull();
    expect(coppaSession(l, { ...saved, entries: [{ fixture, sim: true }] })).toBeNull();
    expect(coppaSession(l, { ...saved, plan: { ...plan, injuryStart: 37 } })).toBeNull();
    expect(coppaSession(l, { ...saved, review: true })).toBeNull();
  });

  it('makes an injury or a suspension apply on the actual match date', () => {
    const l = league();
    for (const [after, role] of [[1, 'Suspended'], [4, 'Injured'], [6, 'Injured']] as const) {
      const pick = selection(l, plan, fixture, after, 0);
      expect(pick).toEqual({ role, appearance: null });
      expect(runCoppaMatch(l, tie, day, pick, 0, { fixture, calls: [] })).toBeNull();
      const result = runCoppaMatch(l, tie, day, pick, 0, 'sim')!.result!;
      expect(result.sheet.plays).toHaveLength(0);
      expect(coppaMark(result.sheet)).toBeNull();
    }
    expect(selection(l, plan, fixture, 7, 0).role).not.toBe('Injured');
  });

  it('restores a pause without skipping a call, repeats or a different next shot', () => {
    const l = league();
    const progress: CoppaProgress = { entries: [], plan, active: { fixture, calls: [] } };
    const live = runCoppaMatch(l, tie, day, starter, 0, progress.active!)!.view;
    const view = { day, due: true, live };
    const minute = live.match.stop!.minute - 1;
    const clock = { kind: 'clock' as const, fixture, paused: true, minute };
    expect(updateCoppa(progress, view, { ...clock, minute: minute + 1 }, false)).toBeNull();
    const paused = updateCoppa(progress, view, clock, false)!;
    const read = runCoppaMatch(l, tie, day, starter, 0, JSON.parse(JSON.stringify(paused.active)))!.view;
    expect(read.paused).toBe(true);
    expect(read.match).toEqual({ ...live.match, startMinute: minute });
    const call = { kind: 'cup-call' as const, id: read.match.stop!.id, choice: 'commit' as const };
    expect(updateCoppa(paused, { ...view, live: read }, call, false)).toBeNull();
    expect(updateCoppa(paused, { ...view, live: read }, clock, false)).toBeNull();
    const back = updateCoppa(paused, { ...view, live: read }, { ...clock, paused: false }, false)!;
    const next = updateCoppa(back, view, call, false)!;
    const after = runCoppaMatch(l, tie, day, starter, 0, next.active!)!.view;
    expect(after.shots.filter(s => s[0] <= minute)).toEqual(live.shots);
    expect(updateCoppa(next, { ...view, live: after }, call, false)).toBeNull();
    expect(updateCoppa(next, view, { kind: 'cup-confirm', fixture }, false)).toBeNull();
  });

  it('keeps a substitute on for extra time and gives a withdrawn player no kick', () => {
    const l = league();
    const bench = { role: 'Substitute' as const, appearance: { onAt: 77, offAt: 91 } };
    const regular = runCoppaMatch(l, tie, day, bench, 0, { fixture, calls: ['fast'] })!;
    expect(regular.view.extraNeeded).toBe(true);
    expect(regular.result).toBeNull();
    const extra = runCoppaMatch(l, tie, day, bench, 0, { fixture, calls: ['fast', 'fast'], extra: true, aim: 'left' })!;
    expect(extra.result!.sheet.plays.map(p => p.minute).every(m => m >= 77)).toBe(true);
    expect(coppaMark(extra.result!.sheet)?.minutes).toBe(44);
    const off = { ...starter, appearance: { onAt: 1, offAt: 65 } };
    const withdrawn = runCoppaMatch(l, tie, day, off, 0, { fixture, calls: ['fast', 'fast'], extra: true })!;
    expect(withdrawn.view.duel).toBeUndefined();
    expect(coppaMark(withdrawn.result!.sheet)?.minutes).toBe(64);
    expect(runCoppaMatch(l, tie, day, off, 0, { fixture, calls: ['fast', 'fast'], extra: true, aim: 'left' })).toBeNull();
  });

  it('records keeper decisions and never counts penalties as goals', () => {
    const l = league('GK');
    const played = runCoppaMatch(l, tie, day, starter, 0, { fixture, calls: ['fast', 'fast', 'fast'], extra: true, aim: 'right' })!;
    expect(played.view.duel?.keeper).toBe(true);
    expect(played.result!.pens?.score).toEqual(played.view.duel!.result!.score);
    expect(played.result!.sheet.shots.some(s => s[2] === 'goal')).toBe(false);
    expect(coppaMark(played.result!.sheet)).toMatchObject({ scored: 0, minutes: 120, clean: true });
    expect(runCoppaMatch(l, tie, day, starter, 0, { fixture, calls: ['fast'], extra: true })).toBeNull();
  });
});

describe('Italian cup rule changes', () => {
  it.each([
    [2019, 'Quarter-final', false], [2019, 'Final', true], [2020, 'Final', false],
    [2023, 'Round of 16', false], [2024, 'Round of 16', true], [2024, 'Quarter-final', true],
    [2025, 'Quarter-final', true], [2025, 'Final', false],
  ] as const)('checks the shootout clock in %i %s', (year, round, direct) => {
    const l = { ...league(), year };
    const d = { ...day, round, single: true as const };
    const live = runCoppaMatch(l, tie, d, starter, 0, { fixture, calls: ['fast', 'fast'] })!;
    expect(live.view.extraNeeded).toBe(!direct);
    expect(!!live.view.duel).toBe(direct);
    expect(live.result).toBeNull();
    const kick = runCoppaMatch(l, tie, d, starter, 0, { fixture, calls: ['fast', 'fast'], aim: 'left' });
    if (!direct) return expect(kick).toBeNull();
    expect(kick?.view.match.startMinute).toBe(90);
    expect(kick?.result?.pens).toBeDefined();
    expect(kick?.result?.leg.extra).toBeUndefined();
    expect(kick?.result?.sheet.shots.every(([minute]) => minute <= 90)).toBe(true);
    expect(coppaMark(kick!.result!.sheet)?.minutes).toBe(90);
    expect(runCoppaMatch(l, tie, d, starter, 0, { fixture, calls: ['fast', 'fast'], extra: true })).toBeNull();
    expect(runCoppaMatch(l, tie, d, starter, 0, { fixture, calls: ['fast', 'fast'], clock: { paused: true, minute: 90 } })).toBeNull();
    const withdrawn = { ...starter, appearance: { onAt: 1, offAt: 80 } };
    expect(runCoppaMatch(l, tie, d, withdrawn, 0, { fixture, calls: ['fast', 'fast'], aim: 'left' })).toBeNull();
  });

  it('keeps away goals through 2021/22 and stops counting them in 2022/23', () => {
    // Inter draw 1-1 at home and 0-0 away. Roma have the only away goal.
    const two: CoppaTie = { ...tie, legs: [{ date: '2022-03-01', score: [1, 1], goals: [[10, 0], [25, 1]] },
      { date: '2022-04-19', score: [0, 0], goals: [] }] };
    const d: CoppaDay = { ...day, ground: 'Away', round: 'Semi-final', leg: 2, first: [1, 1] };
    const play = (year: number, input = d) => runCoppaMatch({ ...league(), year }, two, input, starter, 0,
      { fixture, calls: ['fast', 'fast'] })!;
    expect(play(2021).result).toMatchObject({ won: false, awayGoals: true });
    expect(play(2022).view.extraNeeded).toBe(true);
    expect(play(2019).result).toMatchObject({ won: false, awayGoals: true });
    expect(play(2019, { ...d, first: [0, 0] }).view.duel).toBeDefined();
    expect(play(2020, { ...d, first: [0, 0] }).view.extraNeeded).toBe(true);
  });
});
