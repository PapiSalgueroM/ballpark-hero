import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Board from '@/components/club-manager/ClubManagerBoardPanel';
import { SackedCareerSummary } from '@/components/club-manager/SackedCareerSummary';
import { CAREER_RULES } from '@/hooks/useClubManager';
import { beginLeagueCoachSeason, clubDefFor, cupBoardMeeting, loadCareer, objectiveStatuses,
  playNextEntry, registerLeagueOverrides, replyToCupExit, startCareer, trimCareer, type CareerState } from '@/lib/clubManager';
import { readCupReply, settleCupReply, type CupTarget } from '@/lib/clubManagerCupReply';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { openTrainingYear } from '@/lib/clubManagerTrainingHistory';
import { retireCareer } from '@/lib/clubManagerRetire';
import { keyedRng } from '@/lib/keyedRng';

const reload = (c: CareerState) => loadCareer(JSON.stringify(trimCareer(c)))!;
const next = (c: CareerState) => playNextEntry(c, { skipHalftime: true });
const row = (c: CareerState) => c.table.find(t => t.club === c.clubName)!;
// Don't record millions of individual draws in spy histories. Restore both
// globals even on a failed assertion and start both runs on the same clock.
function seeded<T>(key: string, play: () => T) {
  const now = Date.now, random = Math.random;
  let time = Date.UTC(2026, 7, 1);
  try {
    Date.now = () => time++;
    Math.random = keyedRng(key);
    return play();
  } finally {
    Date.now = now;
    Math.random = random;
  }
}

// Play each opening once. Every test receives an independent real save.
const openings = new Map<string, string>();
beforeAll(async () => { await ensureAllEraRosters(); });
for (const [club, era, attempt] of [
  ['Reims', 'era2020', 5], ['Reims', 'era2020', 3],
  ['Borussia Dortmund', 'era2005', 1], ['Arsenal', 'now', 0],
] as const) {
  beforeAll(() => {
    const key = ['meeting', club, attempt].join('|');
    try {
      openings.set(key, seeded(key, () => {
        const fresh = startCareer(club, era, undefined, undefined, undefined, undefined, CAREER_RULES);
        let c = openTrainingYear(beginLeagueCoachSeason({ ...fresh, worldRatingSeason: fresh.season }));
        for (let i = 0; i < 22 && c.cupRound !== 'out' && !c.sacked; i++) c = next(c).state;
        expect(c.cupRound).toBe('out');
        return JSON.stringify(trimCareer(c));
      }));
    } finally {
      registerLeagueOverrides(null);
    }
  });
}
function exit(club = 'Reims', era = 'era2020', attempt = 5) {
  const c = loadCareer(openings.get(['meeting', club, attempt].join('|'))!)!;
  expect(c.eraId).toBe(era);
  return c;
}
afterEach(() => { cleanup(); registerLeagueOverrides(null); vi.restoreAllMocks(); });

it.each([
  ['Reims', 'era2020', 5, 0, 4, 'LWD', 3],
  ['Reims', 'era2020', 5, 0, 6, 'LWD', -4],
  ['Borussia Dortmund', 'era2005', 1, 0, 4, 'DLL', -2],
  ['Arsenal', 'now', 0, 1, 6, 'WLW', 6],
] as const)('settles %s %s exit %i draw %i target %i once on the third league match', (club, era, attempt, key, target, form, swing) => {
  const c = exit(club, era, attempt);
  expect(readCupReply(c)).toBeUndefined();
  const grade = () => objectiveStatuses(c).find(g => g.objective.id === 'cup')!;
  expect(grade().status).toBe('failed');
  const raw = JSON.stringify(c);
  const signed = replyToCupExit(c, target)!;
  expect(JSON.stringify(c)).toBe(raw);
  expect(signed.boardConfidence).toBe(c.boardConfidence);
  expect(replyToCupExit(reload(signed), 4)).toBeNull();
  function run(withReply: boolean) {
    let s = reload(withReply ? signed : c);
    let played = 0;
    const history = [];
    for (let i = 0; i < 12 && played < 4; i++) {
      const { state, report } = next(s);
      s = reload(state);
      if (!report) continue;
      const league = report.competition === 'league';
      if (league) played++;
      const events = report.events.filter(m => m.startsWith('Board promise'));
      expect(events.length).toBe(withReply && league && played <= 3 ? 1 : 0);
      if (withReply) {
        const receipt = readCupReply(s)!;
        expect(receipt.reply.results.join('')).toBe(form.slice(0, played));
        expect(receipt.swing).toBe(played < 3 ? 0 : swing);
        expect(objectiveStatuses(s).find(g => g.objective.id === 'cup')?.status).toBe('failed');
        expect(settleCupReply(s, s.resultLog!.at(-1)!, [])).toBe(0);
      } else if (played) expect(cupBoardMeeting(s)).toBeUndefined();
      history.push({ played, score: s.resultLog!.at(-1), confidence: s.boardConfidence });
    }
    expect(played).toBe(4);
    return { history, draw: Math.random() };
  }
  const control = seeded('points|' + key, () => run(false));
  const pledged = seeded('points|' + key, () => run(true));
  expect(pledged.draw).toBe(control.draw);
  if (club === 'Arsenal') expect(pledged.history.some(h => h.score?.competition === 'uclGroup')).toBe(true);
  expect(pledged.history.map(h => h.score)).toEqual(control.history.map(h => h.score));
  pledged.history.forEach(({ played, confidence }, i) => {
    if (played <= 3) expect(confidence - control.history[i].confidence).toBeCloseTo(played === 3 ? swing : 0);
  });
});

it('requires a failed grade, a matching knockout, an active manager and three games left', () => {
  const c = exit();
  expect(cupBoardMeeting(c)?.opponent).toBe('PSG');
  expect(cupBoardMeeting(c, [])).toBeUndefined();
  const win = exit('Reims', 'era2020', 3);
  expect(objectiveStatuses(win).find(g => g.objective.id === 'cup')?.status).toBe('done');
  expect(cupBoardMeeting(win)).toBeUndefined();
  const retired = retireCareer(c)!;
  expect(retired.retired?.when).toBe('midSeason');
  expect(replyToCupExit(retired, 4)).toBeNull();
  for (const changes of [{ sacked: true }, { boardConfidence: 0 }, { resultLog: [] },
    { cupBracket: [] }, { calendar: c.calendar.slice(0, c.week + 2) },
    { cupBracket: c.cupBracket!.map(t => ({ ...t, winner: c.clubName })) }]) {
    expect(replyToCupExit({ ...c, ...changes }, 4)).toBeNull();
  }
  expect(replyToCupExit(c, 5 as CupTarget)).toBeNull();
  const bad = reload(replyToCupExit(c, 4)!);
  row(bad).cupReply!.club = 'PSG';
  expect(readCupReply(bad)).toBeUndefined();
  expect(replyToCupExit(bad, 6)).toBeNull();
  expect(seeded('bad reply', () => next(bad)).report!.events.some(x => x.startsWith('Board promise'))).toBe(false);
});

it('shows the decision on penalties only when the draw and bracket agree', () => {
  const c = exit();
  const tie = c.cupBracket!.find(t => t.mine && t.round === c.cupExit)!;
  const game = c.resultLog!.at(-1)!;
  Object.assign(tie, { homeGoals: 1, awayGoals: 1, pens: true });
  Object.assign(game, { score: '1-1', res: 'D', tie: 'L' });
  expect(cupBoardMeeting(c)?.pens).toBe(true);
  tie.pens = false;
  expect(cupBoardMeeting(c)).toBeUndefined();
});

it('previews, cancels and checks for a stale or refused save before making a promise', () => {
  const c = exit();
  const club = clubDefFor(c.clubName, c);
  let current = reload(c);
  const commit = vi.fn((make: (s: CareerState) => CareerState | null) => {
    const result = make(current);
    if (!result) return false;
    current = result;
    return true;
  });
  const panel = (s: CareerState) => <Board club={club} career={s} commit={commit} objStatuses={objectiveStatuses(s)} />;
  const ui = render(panel(c));
  const press = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));
  expect(screen.getByText(/Reims 0-3 PSG/)).toBeTruthy();
  press(/Back the players/);
  press(/Cancel/);
  expect(commit).not.toHaveBeenCalled();
  press(/Take responsibility/);
  press(/Make promise/);
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(readCupReply(current)).toBeUndefined();
  current = c;
  press(/Make promise/);
  ui.rerender(panel(reload(current)));
  expect(screen.queryByRole('button', { name: /Make promise/ })).toBeNull();
  expect(screen.getByText(/Target 6 pts/)).toBeTruthy();
  ui.rerender(<SackedCareerSummary c={{ ...current, sacked: true }} g={{ startNew: vi.fn(), takeJob: vi.fn(), waitAWeek: vi.fn() }} />);
  expect(screen.getByText(/Unfinished/)).toBeTruthy();
});
