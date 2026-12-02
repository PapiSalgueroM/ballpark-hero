import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import UsCareerProgramme from '@/components/us-career/UsCareerProgramme';
import { killLook, killReadLabel, type KillRead } from '@/lib/nhlPenaltyKill';
import { NHL_ARCHETYPES, startNhlCareer } from '@/lib/nhlMyCareer';
import type { ProgrammeCareer } from '@/lib/usCareerProgramme';

const makeCareer = () => startNhlCareer('Rink Drill', 'RW', NHL_ARCHETYPES.RW[0], () => 0.25);
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
function mounted(initial: ProgrammeCareer = makeCareer(), saveMoved = false) {
  const save = vi.fn();
  function App() {
    const [career, setCareer] = useState(initial);
    return <UsCareerProgramme career={career} sport="nhl" saveMoved={saveMoved} onChange={next => { setCareer(next); save(next); }} />;
  }
  render(<App />);
  click('Plan your season');
  expect(screen.getByText(/Fifteen clears earn first-unit/)).toBeInTheDocument();
  click('Continue to programme');
  return save;
}
function audition(correct: boolean) {
  click(/^Tactical approach/);
  click(/^Penalty-kill audition/);
  const reads: KillRead[] = [];
  for (let i = 0; i < 3; i++) {
    const look = killLook(makeCareer(), reads);
    const read = correct ? look : look === 'point' ? 'seam' : 'point';
    reads.push(read);
    click(killReadLabel[read]);
    expect(screen.getByRole('heading', { name: 'Penalty-kill audition' })).toHaveFocus();
    expect(screen.getByText(correct ? /You clear the puck/ : /The power play scores/)).toBeInTheDocument();
    click(i === 2 ? 'See audition result' : 'Next practice shift');
  }
  return reads;
}
afterEach(cleanup);

describe('Penalty-kill audition in the NHL season planner', () => {
  it('requires two practice clears and writes nothing for a missed audition', () => {
    const save = mounted();
    audition(false);
    expect(screen.getByText('0/3 practice clears.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /in games$/ })).toBeNull();
    click('Back to tactics');
    expect(screen.getByRole('button', { name: /^Penalty-kill audition/ })).toHaveFocus();
    expect(save).not.toHaveBeenCalled();
  });
  it('keeps preview isolated, then books a coverage, restores it and allows a change of mind', () => {
    const save = mounted();
    click('Try a plan');
    const reads = audition(true);
    click('Protect the seam in games');
    expect(save).not.toHaveBeenCalled();
    click('Apply plan');
    expect(save).toHaveBeenCalledOnce();
    const held = JSON.parse(JSON.stringify(save.mock.calls[0][0]));
    expect(held.programme.penaltyKill).toEqual({ reads, coverage: 'seam' });
    cleanup();
    const reopened = mounted(held);
    click(/^Tactical approach/);
    expect(screen.getByRole('button', { name: /Penalty-kill audition.*Protect the seam selected/ })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(document.querySelector('[data-us-programme-choice="tactics:normal"]')!);
    expect(reopened.mock.calls[0][0].programme).toBeUndefined();
  });
  it('keeps the controls disabled when another tab changed this career', () => {
    const save = mounted(makeCareer(), true);
    click(/^Tactical approach/);
    expect(screen.getByRole('button', { name: /^Penalty-kill audition/ })).toBeDisabled();
    expect(save).not.toHaveBeenCalled();
  });
});
