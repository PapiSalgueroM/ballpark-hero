import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MarkingReview } from '@/components/club-manager/MarkingReview';
import type { PlayEvent } from '@/lib/clubManager';
import { MatchCentre } from '@/components/club-manager/MatchCentre';
import { setDuty, effectiveXIWithSlots, isAvailable, matchFacts, playNextEntry, startCareer } from '@/lib/clubManager';
import { kickoffFlankPlayers } from '@/lib/clubManagerFlank';

// A full Match Centre has a large squad and dozens of unrelated buttons.
// Keep role and accessible name checks local to the two kickoff controls.
function kickoffActions() {
  return within(screen.getByText('Play Live').parentElement!);
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('sends the same cover to both match paths and clears it for ordinary kickoff', () => {
  let seed = 151;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  let career = startCareer('Brentford');
  while (!matchFacts(career)) career = playNextEntry(career).state;
  const live = vi.fn(), quick = vi.fn();
  const old = JSON.stringify(career);
  render(<MatchCentre career={career} facts={matchFacts(career)!} clubColor="#fff"
    onBack={vi.fn()} onLive={live} onQuickSim={quick} onTone={vi.fn()} talkRead={null} talkStale={false} tone={null} />);
  const actions = kickoffActions();
  const marking = screen.getByText('Defending breaks');
  const instructions = within(marking.closest('details')!);
  fireEvent.click(marking);
  const stay = instructions.getByRole('checkbox', { name: /Stay forward on counters/ });
  fireEvent.click(stay);
  expect(screen.queryByLabelText('Marker')).toBeNull();
  fireEvent.click(actions.getByRole('button', { name: 'Quick Sim' }));
  expect(quick.mock.calls[0][8]).toEqual({ v: 1, task: 'zone', lane: 'centre', stayForward: true });
  fireEvent.change(screen.getByLabelText('Marking job'), { target: { value: 'tight' } });
  fireEvent.change(screen.getByLabelText('Cover this lane'), { target: { value: 'right' } });
  const marker = screen.getByLabelText('Marker');
  const option = within(marker).getAllByRole('option')[1] as HTMLOptionElement;
  fireEvent.change(marker, { target: { value: option.value } });
  const slot = Number(option.value);
  expect(screen.getByLabelText('Marking assignment')).toHaveTextContent(effectiveXIWithSlots(career)[slot].p.name);
  const plan = { v: 1, task: 'tight', lane: 'right', stayForward: true, slot };
  fireEvent.click(actions.getByRole('button', { name: 'Play Live' }));
  fireEvent.click(actions.getByRole('button', { name: 'Quick Sim' }));
  expect(live.mock.calls[0][7]).toEqual(plan);
  expect(quick.mock.calls[1][8]).toEqual(plan);
  fireEvent.click(instructions.getByRole('button', { name: 'Clear these instructions' }));
  expect(screen.queryByLabelText('Marking assignment')).toBeNull();
  expect(stay).not.toBeChecked();
  fireEvent.click(actions.getByRole('button', { name: 'Play Live' }));
  expect(live.mock.calls[1]).toEqual([undefined]);
  expect(JSON.stringify(career)).toBe(old);
});

it('only shows the latest visible duel live and counts both duels after the whistle', () => {
  const first: PlayEvent = { minute: 12, kind: 'buildup', who: 'Davis', side: 'opp',
    markingMove: { id: 'one', line: 0, outcome: 'won', marker: { id: 'p1', name: 'Hall' },
      runner: { name: 'Davis' }, plan: { v: 1, task: 'track', lane: 'centre' } } };
  const second: PlayEvent = { ...first, minute: 56, markingMove: { ...first.markingMove!, id: 'two',
    covering: true, outcome: 'beaten', marker: { id: 'p2', name: 'Bell' }, chance: 'overturned' } };
  const { rerender } = render(<MarkingReview live play={[first]} />);
  expect(screen.getByLabelText('Latest marking job')).toHaveTextContent('Hall tracked Davis and won it.');
  expect(screen.queryByText(/Bell/)).toBeNull();
  rerender(<MarkingReview live play={[second, first]} />);
  expect(screen.getByLabelText('Latest marking job')).toHaveTextContent(/Bell took over and\s+tracked Davis but got beaten/);
  expect(screen.queryByText(/Hall|ruled out/)).toBeNull();
  rerender(<MarkingReview play={[second, first]} />);
  fireEvent.click(screen.getByText(/1 won · 0 stopped · 1 beaten/));
  expect(screen.getByText(/ruled out/)).toBeVisible();
  expect(screen.getByText(/Hall tracked Davis/)).toBeVisible();
});

it('warns when the fullback and inside forward have conflicting jobs and keeps their saved duties', () => {
  let seed = 151;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  let career = startCareer('Brentford');
  while (!matchFacts(career)) career = playNextEntry(career).state;
  career = { ...career, formationIndex: 0 };
  const pair = kickoffFlankPlayers(career, 'left')!;
  const xi = effectiveXIWithSlots(career);
  career = setDuty(career, xi.findIndex(p => p.p.id === pair.fullback.id), 'holdingFullBack')!;
  career = setDuty(career, xi.findIndex(p => p.p.id === pair.winger.id), 'insideForward')!;
  const before = JSON.stringify(career);
  const live = vi.fn(), quick = vi.fn();
  render(<MatchCentre career={career} facts={matchFacts(career)!} clubColor="#fff"
    onBack={vi.fn()} onLive={live} onQuickSim={quick} onTone={vi.fn()} talkRead={null} talkStale={false} tone={null} />);
  const actions = kickoffActions();
  fireEvent.click(screen.getByText('Kickoff buildup'));
  const select = screen.getByLabelText('Buildup route');
  fireEvent.change(select, { target: { value: 'left/farPost' } });
  expect(screen.getByText(/Keep the winger wide for a better crossing angle/)).toBeInTheDocument();
  expect(screen.getByText(/inside forward cuts in early.*Hold width for a better crossing angle/)).toBeInTheDocument();
  const far = kickoffFlankPlayers(career, 'left', 'farPost')!.runner!;
  expect(screen.getByLabelText('Starting flank pair')).toHaveTextContent(far.name);
  fireEvent.click(actions.getByRole('button', { name: 'Play Live' }));
  expect(live).toHaveBeenCalledWith({ side: 'left', support: 'farPost' });
  fireEvent.change(select, { target: { value: 'left/short' } });
  const short = kickoffFlankPlayers(career, 'left', 'short')!.runner!;
  expect(short.id).not.toBe(far.id);
  expect(screen.getByLabelText('Starting flank pair')).toHaveTextContent(short.name);
  fireEvent.click(actions.getByRole('button', { name: 'Quick Sim' }));
  expect(quick).toHaveBeenCalledWith(undefined, { side: 'left', support: 'short' });
  fireEvent.change(select, { target: { value: 'left/underlap' } });
  expect(screen.getByText(/usually stays back/)).toBeInTheDocument();
  expect(screen.getByText(/cuts into the fullback/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox', { name: /Hold width/ }));
  expect(screen.queryByText(/cuts into the fullback/)).toBeNull();
  expect(screen.getByText(/inside forward will stay wide/)).toBeInTheDocument();
  const call = { side: 'left', support: 'underlap', holdWidth: true };
  fireEvent.click(actions.getByRole('button', { name: 'Play Live' }));
  expect(live).toHaveBeenCalledWith(call);
  fireEvent.click(actions.getByRole('button', { name: 'Quick Sim' }));
  expect(quick).toHaveBeenCalledWith(undefined, call);
  fireEvent.change(select, { target: { value: 'left/overlap' } });
  expect(screen.getByText(/Both players want the touchline/)).toBeInTheDocument();
  fireEvent.change(select, { target: { value: '' } });
  expect(screen.queryByText(/Both players want the touchline/)).toBeNull();
  expect(JSON.stringify(career)).toBe(before);
});

it('shows the current flank pair and sends the draft only through the chosen kickoff button', () => {
  let seed = 151;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  let career = startCareer('Brentford');
  while (!matchFacts(career)) career = playNextEntry(career).state;
  const before = JSON.stringify(career);
  const live = vi.fn(), quick = vi.fn();
  render(<MatchCentre career={career} facts={matchFacts(career)!} clubColor="#fff"
    onBack={vi.fn()} onLive={live} onQuickSim={quick} onTone={vi.fn()} talkRead={null} talkStale={false} tone={null} />);
  const actions = kickoffActions();
  fireEvent.click(screen.getByText('Kickoff buildup'));
  const select = screen.getByLabelText('Buildup route');
  fireEvent.change(select, { target: { value: 'left/overlap' } });
  const pair = kickoffFlankPlayers(career, 'left')!;
  const preview = within(screen.getByLabelText('Starting flank pair'));
  expect(preview.getByText(pair.fullback.name)).toBeInTheDocument();
  expect(preview.getByText(pair.winger.name)).toBeInTheDocument();
  expect(live).not.toHaveBeenCalled();
  expect(quick).not.toHaveBeenCalled();
  fireEvent.click(actions.getByRole('button', { name: 'Play Live' }));
  expect(live).toHaveBeenCalledWith({ side: 'left', support: 'overlap' });

  fireEvent.change(select, { target: { value: 'right/hold' } });
  const protectedRight = { side: 'right', support: 'hold' };
  fireEvent.click(actions.getByRole('button', { name: 'Quick Sim' }));
  expect(quick).toHaveBeenLastCalledWith(undefined, protectedRight);
  fireEvent.click(screen.getByRole('button', { name: 'Quick Sim bench order' }));
  const xi = effectiveXIWithSlots(career).map(row => row.p);
  const off = xi.find(player => player.position === 'ST')!;
  const on = career.squad.find(player => player.position === off.position && isAvailable(player) && xi.every(p => p.id !== player.id))!;
  fireEvent.change(screen.getByLabelText('Player coming off'), { target: { value: off.id } });
  fireEvent.change(screen.getByLabelText('Player coming on'), { target: { value: on.id } });
  fireEvent.click(screen.getByRole('button', { name: 'Sim with this order' }));
  expect(quick).toHaveBeenLastCalledWith({ outId: off.id, inId: on.id, window: 'hour', when: 'any' }, protectedRight);
  fireEvent.change(select, { target: { value: '' } });
  expect(screen.queryByLabelText('Starting flank pair')).toBeNull();
  fireEvent.click(actions.getByRole('button', { name: 'Play Live' }));
  expect(live).toHaveBeenLastCalledWith(undefined);
  expect(JSON.stringify(career)).toBe(before);
});
