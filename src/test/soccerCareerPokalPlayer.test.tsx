import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import {
  acceptOffer, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear, FALLBACK_CLUBS as clubs,
  initCareer, pokalMatchView, readPendingPlayedLeague, type CareerState, type SeasonRecord,
} from '@/lib/soccerCareerEngine';
import { parseSoccerCareerSave, serializeSoccerCareerSave, isSoccerCareerSave } from '@/lib/soccerCareerSave';
import { getCorruptionEvents } from '@/lib/soccerCareerCorruption';
import { readCupRun } from '@/lib/soccerCareerCup';
import { savedCupReplay, savedCupSteps } from '@/lib/soccerCareerCupPlayback';
import { readPokalPlayer, savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';
import { PokalMatch } from '@/components/soccer-career/PokalMatch';
import type { PokalAction } from '@/lib/soccerCareerPokalMatch';
import { pokalPenalty } from '@/lib/soccerCareerPokalShootout';
import { shootoutScore } from '@/lib/soccerCareerCupMoments';
import SeasonCompetitionPanel from '@/components/soccer-career/SeasonCompetitionPanel';

function reload(state: CareerState) {
  const save = parseSoccerCareerSave(serializeSoccerCareerSave(state, 1));
  if (!isSoccerCareerSave(save)) throw Error('Could not restore the German career');
  return save as CareerState;
}

function play2005(interactive = false) {
  return bayernStart(interactive, false);
}

function bayernStart(interactive: boolean, dresden: boolean, extraTime = false) {
  const seed = (value: number) => vi.spyOn(Math, 'random').mockImplementation(() =>
    ((value = (Math.imul(1664525, value) + 1013904223) >>> 0) / 4294967296));
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  vi.spyOn(Date, 'now').mockReturnValue(1639145249445);
  try {
    seed(2311597295);
    const youth = initCareer('Jo Fields', 'Germany', 'ST', dresden ? '2010-14' : '2000-04', stats, 81, dresden ? 2010 : 2003, clubs,
      null, 88, null, null, 'Bayern Munich');
    seed(12309);
    const offers = advanceYouthYear(youth, clubs);
    seed(12310);
    const signed = acceptOffer(offers, offers.pendingOffers.find(o => o.club.name === 'Bayern Munich')!);
    seed(dresden || extraTime ? 1388345438 : 1388345445);
    let c = reload(advanceProSeason({ ...signed, historicalLeagueFields: 1, historicalPremier: 1,
      historicalBundesliga: 1, europeanAccess: 2, historicalPokalPlayer: 1,
      ...((dresden || extraTime) && { historicalPokalKicks: 1 as const }),
      ...(extraTime && { historicalPokalExtraTime: 1 as const }),
      ...(interactive && { historicalPokalPlay: 1 as const }) }, clubs, true, false, false, true));
    if (interactive) return c;
    for (let i = 0; i < 76; i++) {
      const v = readPendingPlayedLeague(c)!;
      if (v.state === 'finished') return reload(advanceCareerPlayedLeague(c, clubs, { kind: 'finish' }));
      c = reload(advanceCareerPlayedLeague(c, clubs, v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
        : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
          : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' }));
    }
    throw Error('Season did not finish');
  } finally { vi.restoreAllMocks(); }
}

let career: CareerState;
beforeAll(() => { career = play2005(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const domestic = (row: SeasonRecord) => savedSeasonCompetitions(career, row).find(c => c.id === 'domestic')!;

it('shows the actual spell on the pitch, a goal after coming on, and the missed semifinal', () => {
  const row = career.seasons.at(-1)!;
  const before = JSON.stringify(career);
  const cup = domestic(row);
  expect(cup.pokalTotals).toEqual({ apps: 5, starts: 2, minutes: 273, goals: 1, assists: 1, cleanSheets: 0 });
  const steps = savedCupSteps(career, row, cup, 0);
  expect(steps.filter(s => s.label.includes('You come on') || s.detail?.includes('You scored')).map(s => s.label))
    .toEqual(['59′ · You come on', '76′ · Goal']);
  expect(savedCupSteps(career, row, cup, 2).find(s => s.detail?.includes('Your assist'))?.label).toBe('12′ · Goal');
  expect(savedCupSteps(career, row, cup, 4)[0].detail).toBe('You’re out injured');
  expect(cup.matches[5].pokalAppearance).toMatchObject({ onAt: 79, offAt: 121, goals: [], assists: [] });
  const view = render(<SeasonCompetitionPanel career={career} row={row} competition={cup}
    navigation={null} exitLabel="Back" onClose={() => {}} />);
  expect(screen.getByRole('region', { name: 'Your DFB-Pokal stats' })).toHaveTextContent('Minutes273');
  fireEvent.click(view.container.querySelector('[data-centre-cup-open="4"]')!);
  expect(view.container.querySelector('[data-pokal-appearance]')).toHaveTextContent('Out injured');
  expect(JSON.stringify(career)).toBe(before);
});

it('coaches the saved German substitute and never rates an ungraded appearance', () => {
  const row = reload(career).seasons.at(-1)!;
  const cup = domestic(row);
  const [first, injured, extra] = [0, 4, 5].map(index => savedCupReplay(career, row, cup, index));
  expect(first.notes).toHaveLength(1);
  const [note] = first.notes;
  expect(note.player).toMatchObject({ role: 'Substitute', position: 'ST', onAt: 59, offAt: 91, minutes: 32, goals: 1, assists: 0 });
  expect(note.player?.grade).toBeUndefined();
  expect(note.focus).toMatchObject({ title: 'Your goal', minute: 76 });
  expect(first.steps[note.focus!.at].detail).toContain('You scored');
  expect(injured.notes[0].player).toMatchObject({ minutes: 0, role: 'Injured' });
  expect(extra.notes[0]).toMatchObject({ extra: true, player: { minutes: 42, onAt: 79, offAt: 121 } });
  const before = JSON.stringify(row);
  const view = render(<SeasonCompetitionPanel career={career} row={row} competition={cup}
    navigation={null} exitLabel="Back" onClose={() => {}} />);
  fireEvent.click(view.container.querySelector('[data-centre-cup-open="0"]')!);
  const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  tap('Coach notes');
  expect(screen.getByRole('region', { name: 'Coach notes' })).toHaveTextContent('Substitute · 32 min · On 59′');
  tap('Watch this moment');
  expect(screen.getByRole('status')).toHaveTextContent('76′ · Goal');
  tap('Close cup replay');
  tap('Back to report');
  expect(screen.getByRole('button', { name: 'Coach notes' })).toHaveFocus();
  expect(JSON.stringify(row)).toBe(before);
});

it('keeps the same tally through a substitution and credits later attempts only once', () => {
  const row = reload(career).seasons.at(-1)!;
  const cup = domestic(row);
  const steps = savedCupSteps(career, row, cup, 0);
  const sub = steps.findIndex(step => step.label === '59′ · You come on');
  const shot = steps.findIndex(step => step.label === '76′ · Goal');
  expect(sub).toBeGreaterThan(0);
  expect(shot).toBeGreaterThan(sub);
  expect(steps[sub].attempts).toBeDefined();
  expect(steps[sub].attempts).toEqual(steps[sub - 1].attempts);
  expect(steps[shot].attempts!.shots[0]).toBe(steps[shot - 1].attempts!.shots[0] + 1);
  expect(steps[shot].attempts!.onTarget[0]).toBe(steps[shot - 1].attempts!.onTarget[0] + 1);
  for (const [i] of cup.matches.entries()) {
    const replay = savedCupSteps(career, row, cup, i);
    for (const [n, step] of replay.entries()) {
      if (/You come (on|off)$/.test(step.label)) {
        expect(step.attempts).toBeDefined();
        expect(step.attempts).toEqual(replay[n - 1].attempts);
      }
      if (step.shootout) expect(step.attempts).toBeUndefined();
    }
  }
});

const damaged: [string, (row: SeasonRecord) => void][] = [
  ['missing record', row => { delete row.pokalPlayer; }],
  ['wrong edition', row => { row.pokalPlayer!.edition += '2'; }],
  ['goal before entry', row => { row.pokalPlayer!.ties[0].goals = [1]; }],
  ['both credits', row => { row.pokalPlayer!.ties[0].assists = [76]; }],
  ['altered substitution', row => { row.pokalPlayer!.ties[0].onAt--; }],
  ['appearance while injured', row => { row.pokalPlayer!.ties[4].role = 'starter'; }],
  ['second European entry', row => { row.pokalPlayer!.europe.push(0); }],
  ['extra goal', row => { row.goals++; }],
  ['extra appearance', row => { row.apps++; }],
];
it.each(damaged)('keeps team results and hides personal credits after a %s', (_, edit) => {
  const row = reload(career).seasons.at(-1)!;
  edit(row);
  const before = JSON.stringify(row);
  expect(readPokalPlayer(row)).toBeNull();
  expect(readCupRun(row)?.pokal).toBeDefined();
  const cup = domestic(row);
  expect(cup.pokalTotals).toBeUndefined();
  expect(cup.matches).toHaveLength(6);
  const steps = savedCupSteps(career, row, cup, 0);
  expect(steps.at(-1)?.label).toBe('Full-time');
  expect(steps.some(s => s.detail?.includes('You scored'))).toBe(false);
  expect(JSON.stringify(row)).toBe(before);
});

it('requires the original shots even if totals are plausible', () => {
  const row = reload(career).seasons.at(-1)!;
  delete row.cupRun!.moments;
  expect(readPokalPlayer(row)).toBeNull();
  expect(domestic(row).matches).toHaveLength(6);
  expect(savedCupSteps(career, row, domestic(row), 0)).toEqual([]);
});

it('keeps the post-season four-goal offer away from a recorded season', () => {
  vi.spyOn(Math, 'random').mockReturnValue(.1);
  const c = reload(career);
  const offered = () => getCorruptionEvents(c).some(e => e.id === 333);
  expect(offered()).toBe(false);
  delete c.seasons.at(-1)!.pokalPlayer;
  expect(offered()).toBe(true);
});

function decide(c: CareerState, step: PokalAction['step']) {
  const view = pokalMatchView(c)!;
  const action = { kind: 'pokal', fixture: view.fixture, step,
    ...(view.step === 'extra' && { extraMinute: view.minute }) } as const;
  const before = JSON.stringify(c);
  const next = advanceCareerPlayedLeague(c, clubs, action);
  expect(next).not.toBe(c);
  expect(JSON.stringify(c)).toBe(before);
  const saved = reload(next);
  expect(advanceCareerPlayedLeague(saved, clubs, action)).toBe(saved);
  return saved;
}

it('seals the first round, shows no future score and refuses stale or wrong-position choices', () => {
  const c = play2005(true);
  const ready = pokalMatchView(c)!;
  expect(ready).toMatchObject({ score: [0, 0], step: 'ready', role: 'sub', events: [], opponent: 'MSV Neuruppin' });
  expect(ready.result).toBeUndefined();
  expect(ready.chance).toBeUndefined();
  const stop = decide(c, 'play');
  const chance = pokalMatchView(stop)!;
  expect(chance).toMatchObject({ score: [4, 0], minute: 76, step: 'chance' });
  expect(chance.events.at(-1)).toEqual({ minute: 59, label: 'You come on' });
  expect(chance.result).toBeUndefined();
  for (const step of ['sim', 'confirm', 'press', 'hold', 'rush'] as const) {
    expect(advanceCareerPlayedLeague(stop, clubs, { kind: 'pokal', fixture: ready.fixture, step })).toBe(stop);
  }
  expect(advanceCareerPlayedLeague(stop, clubs, { kind: 'pokal', fixture: 'old', step: 'shoot' })).toBe(stop);
  expect(advanceCareerPlayedLeague(stop, clubs, { kind: 'next-decision' })).toBe(stop);
  expect(advanceCareerPlayedLeague(stop, clubs, { kind: 'finish' })).toBe(stop);
  const damaged = reload(stop);
  damaged.pendingPlayedLeague!.pokal!.step = 'ready';
  expect(pokalMatchView(damaged)).toBeNull();
  expect(readPendingPlayedLeague(damaged)).toBeNull();
  expect(advanceCareerPlayedLeague(damaged, clubs, { kind: 'round' })).toBe(damaged);
});

it('keeps the player choice locked after a reload and shows its effect in the saved replay', () => {
  const chance = decide(play2005(true), 'play');
  const shot = decide(chance, 'shoot'), pass = decide(chance, 'pass');
  expect(pokalMatchView(shot)).toMatchObject({ score: [5, 1], result: { appearance: { goals: [76] }, nextOpponent: 'Jahn Regensburg' } });
  expect(pokalMatchView(pass)).toMatchObject({ score: [4, 1], result: { appearance: { goals: [], assists: [] }, nextOpponent: 'Jahn Regensburg' } });
  let c = decide(shot, 'confirm');
  const weeks: number[] = [];
  for (let n = 0; n < 90 && c.phase === 'played_league'; n++) {
    const turn = pokalMatchView(c);
    if (turn) {
      weeks.push(c.pendingPlayedLeague!.ledger.rounds.length);
      c = decide(decide(c, 'sim'), 'confirm');
    } else {
      const v = readPendingPlayedLeague(c)!;
      c = advanceCareerPlayedLeague(c, clubs, v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
        : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : v.state === 'finished' ? { kind: 'finish' } : { kind: 'next-decision' });
    }
  }
  expect(weeks).toEqual([9, 14, 21, 29, 34]);
  const saved = reload(c);
  const row = saved.seasons.at(-1)!;
  expect(row.domesticCup).toBe(false);
  expect(readPokalPlayer(row)?.ties[0].goals).toEqual([76]);
  const cup = savedSeasonCompetitions(saved, row).find(q => q.id === 'domestic')!;
  expect(savedCupSteps(saved, row, cup, 0).find(s => s.label === '76′ · Goal')?.detail)
    .toBe('Bayern Munich · You scored · Take the shot');
  const review = savedCupReplay(saved, row, cup, 0);
  const focus = review.notes[0].focus!;
  expect(focus).toMatchObject({ title: 'Take the shot · Goal', minute: 76 });
  expect(review.steps[focus.at].detail).toBe('Bayern Munich · You scored · Take the shot');
  const record = row.cupRun!.pokal!;
  if (record.v !== 2) throw Error('Missing decisions');
  record.calls[0].pick = 'pass';
  expect(readCupRun(row)).toBeNull();
  expect(readPokalPlayer(row)).toBeNull();
  expect(savedCupSteps(saved, row, cup, 0)).toEqual([]);
});

it('blocks interactions until the save is acknowledged and sends only the current fixture action', () => {
  const stop = decide(play2005(true), 'play');
  const view = pokalMatchView(stop)!;
  const onAction = vi.fn();
  const panel = render(<PokalMatch view={view} disabled onAction={onAction} />);
  const shoot = screen.getByRole('button', { name: 'Take the shot' });
  expect(shoot).toBeDisabled();
  fireEvent.click(shoot);
  expect(onAction).not.toHaveBeenCalled();
  expect(screen.getByText('You come on')).toBeVisible();
  expect(screen.queryByText(/Jahn Regensburg/)).toBeNull();
  panel.rerender(<PokalMatch view={view} disabled={false} onAction={onAction} />);
  fireEvent.click(screen.getByRole('button', { name: 'Square it' }));
  expect(onAction).toHaveBeenCalledWith({ kind: 'pokal', fixture: view.fixture, step: 'pass' });
});

function skipTie(start: CareerState) {
  let c = decide(decide(start, 'sim'), 'confirm');
  for (let i = 0; i < 32 && !pokalMatchView(c); i++) {
    const v = readPendingPlayedLeague(c)!;
    c = reload(advanceCareerPlayedLeague(c, clubs, v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
      : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' } : { kind: 'next-decision' }));
  }
  return c;
}

function atDresden(extraTime = false) {
  const c = skipTie(bayernStart(true, true, extraTime));
  expect(c.pendingPlayedLeague!.ledger.rounds).toHaveLength(9);
  return decide(decide(c, 'play'), 'shoot');
}

it('holds the cup after 120 minutes and never discloses the pending kick or winner', () => {
  const c = atDresden();
  const view = pokalMatchView(c)!;
  expect(view).toMatchObject({ step: 'kick', score: [1, 1], minute: 120, opponent: 'Dynamo Dresden' });
  expect(view.kick).toEqual({ keeper: false, hint: 'right', first: 1, before: [0, 1], kicks: '1' });
  expect(view.result).toBeUndefined();
  expect(pokalMatchView(reload(c))).toEqual(view);
  for (const step of ['shoot', 'confirm', 'sim', 'play', 'cover'] as const) {
    expect(advanceCareerPlayedLeague(c, clubs, { kind: 'pokal', fixture: view.fixture, step })).toBe(c);
  }
  expect(advanceCareerPlayedLeague(c, clubs, { kind: 'pokal', fixture: 'different', step: 'left' })).toBe(c);
  expect(advanceCareerPlayedLeague(c, clubs, { kind: 'finish' })).toBe(c);
  expect(advanceCareerPlayedLeague(c, clubs, { kind: 'next-decision' })).toBe(c);
  expect(pokalMatchView({ ...c, historicalPokalKicks: undefined })).toBeNull();
  const stale = reload(c);
  stale.pendingPlayedLeague!.pokal!.step = 'result';
  expect(pokalMatchView(stale)).toBeNull();
  expect(readPendingPlayedLeague(stale)).toBeNull();
});

it('settles a kick once, stops early on a win and keeps all original sudden death kicks on a miss', () => {
  const c = atDresden();
  const won = decide(c, 'left'), lost = decide(c, 'right');
  const win = pokalMatchView(won)!, loss = pokalMatchView(lost)!;
  expect(win.score).toEqual([1, 1]);
  expect(loss.score).toEqual(win.score);
  expect(loss.events).toEqual(win.events);
  expect(win.result?.appearance).toEqual(loss.result?.appearance);
  expect(win.result).toMatchObject({ won: true, penalties: [5, 4], nextOpponent: 'Braunschweig',
    shootout: { first: 1, kicks: '1111111101', player: { mine: 1, aim: 'left', other: 'right', scored: true } } });
  expect(loss.result).toMatchObject({ won: false, penalties: [5, 6],
    shootout: { first: 1, kicks: '1011111101001110', player: { mine: 1, aim: 'right', other: 'right', scored: false } } });
  expect(loss.result?.nextOpponent).toBeUndefined();
  const tampered = reload(lost);
  tampered.pendingPlayedLeague!.pokal!.calls[1].kick!.aim = 'left';
  expect(pokalMatchView(tampered)).toBeNull();
  expect(pokalMatchView(decide(won, 'confirm'))).toBeNull();
});

it('locks the three directions while saving and labels the personal kick in the result', () => {
  const c = atDresden();
  const view = pokalMatchView(c)!, onAction = vi.fn();
  const panel = render(<PokalMatch view={view} disabled onAction={onAction} />);
  expect(screen.getByText('Penalties 0-1')).toBeVisible();
  expect(screen.queryByText('Shootout')).toBeNull();
  for (const name of ['Left', 'Centre', 'Right']) {
    const button = screen.getByRole('button', { name });
    expect(button).toBeDisabled();
    fireEvent.click(button);
  }
  expect(onAction).not.toHaveBeenCalled();
  panel.rerender(<PokalMatch view={view} disabled={false} onAction={onAction} />);
  fireEvent.click(screen.getByRole('button', { name: 'Left' }));
  expect(onAction).toHaveBeenCalledWith({ kind: 'pokal', fixture: view.fixture, step: 'left' });
  panel.rerender(<PokalMatch view={pokalMatchView(decide(c, 'left'))!} disabled={false} onAction={onAction} />);
  expect(screen.getByRole('list', { name: 'Shootout kicks' }).children).toHaveLength(10);
  expect(screen.getByText('Bayern Munich · Your kick')).toBeVisible();
  expect(screen.getByText('Penalties 5-4')).toBeVisible();
});

it('excludes absent and substituted players and only extends a shootout if the score requires it', () => {
  const appearance = { stage: 'R32' as const, opponent: 'Dynamo Dresden', role: 'starter' as const,
    onAt: 1, offAt: 121, goals: [], assists: [], clean: false };
  const first = 0 as const, original = { first, kicks: '101111111' };
  expect(shootoutScore(first, original.kicks)?.finished).toBe(true);
  expect(pokalPenalty('test', 'CB', { ...appearance, offAt: 77 }, original)).toBeNull();
  expect(pokalPenalty('test', 'ST', { ...appearance, onAt: 0, offAt: 0, role: 'rested' }, original)).toBeNull();
  expect(pokalPenalty('test', 'GK', appearance, { first, kicks: original.kicks + '0' })).toBeNull();
  let longer = 0;
  for (let i = 0; i < 25; i++) {
    const duel = pokalPenalty('keeper-' + i, 'GK', appearance, original)!;
    expect(duel.preview).toMatchObject({ keeper: true, before: [1, 0], kicks: '1' });
    const result = duel.take('left')!;
    expect(result.kick.mine).toBe(1);
    expect(result).toEqual(duel.take('left'));
    expect(shootoutScore(first, result.shootout.kicks)).toEqual({ score: result.score, finished: true });
    if (result.shootout.kicks.length > original.kicks.length) longer++;
  }
  expect(longer).toBeGreaterThan(0);
});

function atLeverkusen() {
  const ready = skipTie(skipTie(skipTie(bayernStart(true, false, true))));
  expect(pokalMatchView(ready)?.round).toBe('Quarter-final');
  return decide(decide(ready, 'play'), 'shoot');
}

it('requires a fresh choice at 106 minutes and keeps a repeated regulation tap out of extra time', () => {
  const c = atLeverkusen();
  const v = pokalMatchView(c)!;
  expect(v).toMatchObject({ step: 'extra', opponent: 'Leverkusen', minute: 106, score: [0, 0],
    previousChoice: '77′ · Take the shot · Saved', chance: { options: ['shoot', 'pass'] }, events: [] });
  expect(v.kick).toBeUndefined();
  expect(v.result).toBeUndefined();
  expect(pokalMatchView(reload(c))).toEqual(v);
  expect(pokalMatchView({ ...c, historicalPokalExtraTime: undefined })).toBeNull();
  for (const extraMinute of [undefined, 77, 105, 107]) {
    expect(advanceCareerPlayedLeague(c, clubs, { kind: 'pokal', fixture: v.fixture, step: 'shoot', extraMinute })).toBe(c);
  }
  for (const step of ['sim', 'confirm', 'play', 'rush', 'left'] as const) {
    expect(advanceCareerPlayedLeague(c, clubs, { kind: 'pokal', fixture: v.fixture, step, extraMinute: 106 })).toBe(c);
  }
  expect(advanceCareerPlayedLeague(c, clubs, { kind: 'next-decision' })).toBe(c);
  const won = decide(c, 'pass');
  const result = pokalMatchView(won)!;
  expect(result).toMatchObject({ minute: 120, score: [1, 0], step: 'result',
    events: [{ minute: 106, label: 'Your assist · Bayern Munich' }],
    result: { won: true, extraChoice: '106′ · Square it · Goal', appearance: { goals: [], assists: [106] } } });
  expect(result.result?.shootout).toBeUndefined();
  expect(result.result?.penalties).toBeUndefined();
  expect(advanceCareerPlayedLeague(won, clubs, { kind: 'pokal', fixture: v.fixture, step: 'left' })).toBe(won);
  const miss = decide(c, 'shoot');
  expect(pokalMatchView(miss)).toMatchObject({ step: 'kick', minute: 120, score: [0, 0], previousChoice: '106′ · Take the shot · Saved' });
  expect(pokalMatchView(decide(miss, 'left'))!.result?.penalties).toEqual([5, 4]);
  expect(won.pendingPlayedLeague!.ledger).toEqual(miss.pendingPlayedLeague!.ledger);
});

it('shows the prior decision and makes the extra-time controls wait for the save', () => {
  const c = atLeverkusen(), view = pokalMatchView(c)!, onAction = vi.fn();
  const panel = render(<PokalMatch view={view} disabled onAction={onAction} />);
  expect(screen.getByText('106′ · Extra time')).toBeVisible();
  expect(screen.getByText('77′ · Take the shot · Saved')).toBeVisible();
  expect(screen.queryByText(/Penalties|Your assist/)).toBeNull();
  const rules = screen.getByText('How a draw works');
  fireEvent.click(rules);
  expect(screen.getByText(/two more halves of 15 minutes each/)).toBeVisible();
  expect(screen.getByText(/Shootout kicks don’t count/)).toBeVisible();
  fireEvent.click(rules);
  for (const name of ['Take the shot', 'Square it']) {
    const button = screen.getByRole('button', { name });
    expect(button).toBeDisabled();
    fireEvent.click(button);
  }
  expect(onAction).not.toHaveBeenCalled();
  panel.rerender(<PokalMatch view={view} disabled={false} onAction={onAction} />);
  fireEvent.click(screen.getByRole('button', { name: 'Square it' }));
  expect(onAction).toHaveBeenCalledWith({ kind: 'pokal', fixture: view.fixture, step: 'pass', extraMinute: 106 });
  panel.rerender(<PokalMatch view={pokalMatchView(decide(c, 'pass'))!} disabled={false} onAction={onAction} />);
  expect(screen.getByText('77′ · Take the shot · Saved')).toBeVisible();
  expect(screen.getByText('106′ · Square it · Goal')).toBeVisible();
  expect(screen.getByText('Your assist · Bayern Munich')).toBeVisible();
});

it('keeps the older Dresden shootout and every kick on either extra-time miss', () => {
  const old = atDresden(), c = atDresden(true);
  expect(pokalMatchView(old)!.step).toBe('kick');
  expect(pokalMatchView(c)).toMatchObject({ step: 'extra', minute: 106, score: [1, 1] });
  const baseline = pokalMatchView(decide(old, 'right'))!.result!;
  expect(baseline.shootout?.kicks).toBe('1011111101001110');
  for (const pick of ['shoot', 'pass'] as const) {
    const shot = decide(c, pick);
    expect(pokalMatchView(shot)?.kick).toEqual(pokalMatchView(old)?.kick);
    const end = pokalMatchView(decide(shot, 'right'))!.result!;
    expect(end.shootout).toEqual(baseline.shootout);
    expect(end.appearance).toEqual(baseline.appearance);
    const corrupted = reload(shot);
    corrupted.pendingPlayedLeague!.pokal!.calls[1].extra!.minute++;
    expect(pokalMatchView(corrupted)).toBeNull();
  }
});
