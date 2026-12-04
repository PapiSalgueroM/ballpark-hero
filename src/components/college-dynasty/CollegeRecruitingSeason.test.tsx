import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CfbDynastyBoard from '@/components/cfb-dynasty/CfbDynastyBoard';
import CbbDynastyBoard from '@/components/cbb-dynasty/CbbDynastyBoard';
import { initCfb, runCfbPostseason } from '@/lib/cfbDynasty';
import { cbbPlayerBadge, cbbTrailRecruitTrait, initCbb, poyRace, runMarch, type CbbRecruit } from '@/lib/cbbDynasty';
import { keyedRng } from '@/lib/keyedRng';
import type { TrailRecruit } from '@/lib/collegeRecruiting';
import { finishCollegeRecruiting, type CollegeRecruitingCycle } from '@/lib/collegeRecruitingCycle';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: vi.fn() }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));

const rng = () => keyedRng('closing-season');
const cbbTrait = (player: TrailRecruit) => cbbTrailRecruitTrait({
  ...player, pos: player.pos as CbbRecruit['pos'], grade: player.trueOvr, nilAsk: player.nilOffer,
});
const sports = [
  { id: 'cfb', Board: CfbDynastyBoard, seed: () => {
    const rolls = rng();
    const st = initCfb('ALA', rolls, { depth: true });
    st.teams.ALA.wins = 8;
    st.teams.ALA.losses = 4;
    const post = runCfbPostseason(st, rolls);
    st.natties.push({ season: st.season, team: post.champion });
    return { st, postseason: { ...post, heisman: [] } };
  } },
  { id: 'cbb', Board: CbbDynastyBoard, seed: () => {
    const rolls = rng();
    const st = initCbb('DUKE', rolls, { depth: true });
    st.teams.DUKE.wins = 16;
    st.teams.DUKE.losses = 4;
    const result = runMarch(st, rolls);
    st.titles.push({ season: st.season, team: result.champion });
    return { st, march: { result, poy: poyRace(st, rolls) } };
  } },
] as const;

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

describe.each(sports)('$id mounted recruiting season', ({ id, Board, seed }) => {
  const key = `${id}-dynasty-save-v1`;
  const raw = () => localStorage.getItem(key)!;
  const save = () => JSON.parse(raw());
  const cycle = (): CollegeRecruitingCycle => save().st.recruitingCycle;
  function start() {
    const prior = seed();
    localStorage.setItem(key, JSON.stringify({ ...prior, phase: 'recap', recruits: null, portal: null }));
    vi.spyOn(crypto, 'randomUUID').mockReturnValue('bbbbbbbb-1bbb-4bbb-9bbb-bbbbbbbbbbbb');
    const view = render(<Board />);
    fireEvent.click(screen.getByRole('button', { name: 'Open full recruiting office' }));
    return { ...view, prior };
  }

  it('signs both classes, enrolls them in the correct year, and restores their exact costs', async () => {
    const { unmount, prior } = start();
    const budget = save().st.nil;
    const list = screen.getByRole('list', { name: 'Prospects' });
    const original = raw();
    const position = cycle().highSchool.recruits[0].pos;
    fireEvent.change(screen.getByLabelText('Position'), { target: { value: position } });
    expect(within(list).getAllByRole('button')).toHaveLength(cycle().highSchool.recruits.filter(player => player.pos === position).length);
    expect(raw()).toBe(original);
    fireEvent.change(screen.getByLabelText('Position'), { target: { value: '' } });
    const prospect = id === 'cbb'
      ? cycle().highSchool.recruits.find(player => cbbPlayerBadge(cbbTrait(player)))!
      : cycle().highSchool.recruits[0];
    const specialty = id === 'cbb' ? cbbPlayerBadge(cbbTrait(prospect)) : null;
    fireEvent.click(within(list).getByRole('button', { name: `Open ${prospect.name}` }));
    if (specialty) {
      expect(screen.getByText(/evaluate this prospect to learn/i)).toBeVisible();
      expect(screen.queryByText(specialty.name, { exact: false })).not.toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole('button', { name: 'Queue contact' }));
    fireEvent.click(screen.getByRole('button', { name: 'Queue evaluation' }));
    for (let week = 0; week < cycle().highSchool.weeks; week++) {
      fireEvent.click(screen.getByRole('button', { name: /^Run (recruiting|signing) week$/ }));
      await waitFor(() => expect(cycle().highSchool.week).toBe(week + 1));
      if (week === 0) {
        expect(cycle().highSchool.recruits.find(player => player.id === prospect.id)?.known).toBe(1);
        expect(screen.getByRole('status', { name: 'Last recruiting week' })).toHaveTextContent('Week 1 results');
        if (specialty) fireEvent.click(screen.getByRole('button', { name: 'Queue evaluation' }));
      }
      if (specialty && week === 1) expect(screen.getByText(specialty.name, { exact: false })).toBeVisible();
    }
    const retention = screen.getAllByRole('checkbox').find(input => input.closest('fieldset')?.textContent?.startsWith('Retention meetings'))!;
    fireEvent.click(retention);
    fireEvent.click(screen.getByRole('button', { name: 'Open transfer portal' }));
    await waitFor(() => expect(cycle().portal?.nilLeft).toBe(cycle().highSchool.nilLeft));
    expect(cycle().retained).toHaveLength(1);
    for (let week = 0; week < cycle().portal!.weeks; week++) {
      const run = screen.getByRole('button', { name: /^Run (recruiting|signing) week$/ });
      await waitFor(() => expect(run).toBeEnabled());
      fireEvent.click(run);
      await waitFor(() => expect(cycle().portal?.week).toBe(week + 1));
    }
    const held = raw();
    const finished = finishCollegeRecruiting(cycle())!;
    expect(finished.signings.length).toBeGreaterThan(0);
    expect(finished.paid + finished.budgetLeft).toBe(budget);
    const lost = cycle().lost;
    unmount();
    render(<Board />);
    expect(raw()).toBe(held);
    fireEvent.click(screen.getByRole('button', { name: 'Start next season' }));
    const state = save().st;
    expect(state.season).toBe(prior.st.season + 1);
    expect(state.recruitingCycle).toBeUndefined();
    expect(state.nil).toBe(finished.budgetLeft);
    for (const { source, player } of finished.signings) {
      const cls = source === 'highSchool' ? 'FR' : 'SO';
      const expected = { name: player.name, ovr: player.trueOvr, cls };
      const badge = id === 'cbb' ? cbbTrait(player).badge : undefined;
      expect(state.teams[player.signedWith!].players).toContainEqual(expect.objectContaining(badge ? { ...expected, badge } : expected));
    }
    expect(state.teams[state.myTeam].players.some((p: { id: string }) => lost.includes(p.id))).toBe(false);
  });

  it('leaves the newest save intact if this board is stale', async () => {
    start();
    const newer = JSON.stringify({ ...save(), witness: 'newer tab' });
    localStorage.setItem(key, newer);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Run recruiting week' })); });
    expect(screen.getByText(/dynasty changed in another tab/)).toBeVisible();
    expect(raw()).toBe(newer);
  });
});
