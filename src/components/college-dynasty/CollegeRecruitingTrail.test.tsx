import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CBB_RECRUITING, CFB_RECRUITING, HOURS, PRIORITY_LABEL, openPortal, openTrail, runTrailWeek, signeesOf,
  type RecruitingSport, type TrailAction, type TrailWeekResult,
} from '@/lib/collegeRecruiting';
import { keyedRng } from '@/lib/keyedRng';
import { CollegeRecruitingTrail } from './CollegeRecruitingTrail';

const schools = [
  { id: 'my', prestige: 99, state: 'TX' },
  { id: 'rival', prestige: 55, state: 'FL' },
];
const ctx = { schoolId: 'my', prestige: 99, state: 'TX', winPct: 0.8, coachYears: 5, openSpots: {}, nilPot: 100 };
const schoolName = (id: string) => ({ my: 'Lake College', rival: 'Valley Tech' })[id] ?? id;
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const field = (name: string) => screen.getByRole('spinbutton', { name });
const status = (name: string) => screen.getByRole('status', { name });

function fixture(sport: RecruitingSport, nilPot = 100) {
  const rng = keyedRng(`trail UI ${sport.sport}`);
  let id = 0;
  const initial = openTrail(sport, schools, { ...ctx, nilPot }, 2027, {
    rng, newId: () => `recruit-${++id}`, genName: () => `Prospect ${id + 1}`,
  });
  let trail = initial;
  const advance = vi.fn((actions: TrailAction[]) => {
    trail = structuredClone(trail);
    return runTrailWeek(sport, trail, actions, { ...ctx, nilPot }, { home: true, won: true }, schools, rng);
  });
  const renderTrail = (write: () => boolean = () => true) => render(<Harness write={write} />);
  function Harness({ write }: { write: () => boolean }) {
    const [state, setState] = useState(initial);
    const [result, setResult] = useState<TrailWeekResult>();
    return <CollegeRecruitingTrail trail={state} schoolName={schoolName} result={result} onAdvance={actions => {
      if (!write()) return false;
      const nextResult = advance(actions);
      setState(trail);
      setResult(nextResult);
      return true;
    }} />;
  }
  return { initial, renderTrail, advance, current: () => trail };
}

afterEach(cleanup);

describe.each([CFB_RECRUITING, CBB_RECRUITING])('$sport recruiting trail', sport => {
  it('runs a staged evaluation, contact, pitch, offer and visit, then shows the exact signing receipt', async () => {
    const { initial, renderTrail, advance, current } = fixture(sport);
    const target = initial.recruits[0];
    const quote = target.nilAsk;
    renderTrail();

    expect(screen.getByText(`${target.lo} to ${target.hi} OVR`)).toBeInTheDocument();
    expect(screen.getByText('Contact this prospect to learn what matters to them.')).toBeInTheDocument();
    expect(status('Recruiting resources')).toHaveTextContent(`${sport.hoursPerWeek} of ${sport.hoursPerWeek} hours left`);
    fireEvent.click(button(/Queue evaluation/));
    fireEvent.click(button(/Queue contact/));
    fireEvent.change(screen.getByRole('combobox', { name: 'Pitch topic' }), { target: { value: 'winning' } });
    fireEvent.click(button(/Queue pitch/));
    fireEvent.change(field('NIL offer amount'), { target: { value: String(quote) } });
    fireEvent.click(button(/Queue NIL offer/));
    fireEvent.click(button(/Queue visit/));
    expect(screen.getByRole('combobox', { name: 'Pitch topic' })).toBeDisabled();
    expect(field('NIL offer amount')).toBeDisabled();

    const spent = HOURS.evaluate + HOURS.contact + HOURS.pitch + HOURS.nil + HOURS.visit;
    expect(status('Recruiting resources')).toHaveTextContent(`${sport.hoursPerWeek - spent} of ${sport.hoursPerWeek} hours left`);
    expect(status('Recruiting resources')).toHaveTextContent(`${sport.visitLimit - 1} visits left`);
    expect(status('Recruiting resources')).toHaveTextContent(`${100 - quote} NIL points left`);
    expect(advance).not.toHaveBeenCalled();
    expect(within(screen.getByRole('list', { name: 'Queued actions' })).getAllByRole('listitem')).toHaveLength(5);

    fireEvent.click(button('Run recruiting week'));
    await waitFor(() => expect(status('Last recruiting week')).toHaveTextContent(`${spent} hours used`));
    expect(advance).toHaveBeenCalledExactlyOnceWith([
      { kind: 'evaluate', recruitId: target.id }, { kind: 'contact', recruitId: target.id },
      { kind: 'pitch', recruitId: target.id, priority: 'winning' },
      { kind: 'nil', recruitId: target.id, amount: quote }, { kind: 'visit', recruitId: target.id },
    ]);
    const evaluated = current().recruits[0];
    expect(evaluated.hi - evaluated.lo).toBeLessThan(target.hi - target.lo);
    expect(screen.getByText(`${evaluated.lo} to ${evaluated.hi} OVR`)).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Discovered priorities' })).getByText(PRIORITY_LABEL[evaluated.priorities[0]])).toBeInTheDocument();
    expect(button(/Queue visit/)).toBeDisabled();
    expect(button(/Queue NIL offer/)).toBeDisabled();
    for (let week = 2; week <= sport.weeks; week++) {
      fireEvent.click(button(week === sport.weeks ? 'Run signing week' : 'Run recruiting week'));
      await waitFor(() => expect(current().week).toBe(week));
    }

    const completed = current();
    const signings = signeesOf(completed, completed.mySchool);
    expect(signings).toContainEqual(completed.recruits[0]);
    const receipt = screen.getByRole('region', { name: 'Signing day results' });
    expect(receipt).toHaveTextContent(`${signings.length} of ${sport.classCap} signed`);
    expect(receipt).toHaveTextContent(`${completed.nilPaid} NIL points paid`);
    expect(receipt).toHaveTextContent(`${completed.nilLeft} NIL points left`);
    const rows = within(receipt).getAllByRole('listitem');
    expect(rows.map(row => row.textContent)).toEqual(signings.map(recruit => expect.stringMatching(`${recruit.name}.*${recruit.trueOvr} OVR`)));
  });
});

it('keeps different prospects inside the same hours, visit and NIL limits and restores room when a queued action is removed', () => {
  const { initial, renderTrail } = fixture({ ...CBB_RECRUITING, hoursPerWeek: 6, visitLimit: 1 }, 35);
  const [target, other] = initial.recruits;
  renderTrail();
  fireEvent.change(field('NIL offer amount'), { target: { value: '36' } });
  expect(button(/Queue NIL offer/)).toBeDisabled();
  fireEvent.change(field('NIL offer amount'), { target: { value: '34' } });
  fireEvent.click(button(/Queue NIL offer/));
  fireEvent.click(button(/Queue visit/));
  fireEvent.click(button(/Queue contact/));
  fireEvent.click(button(`Open ${other.name}`));
  expect(button(/Queue visit/)).toBeDisabled();
  expect(button(/Queue evaluation/)).toBeDisabled();
  expect(status('Recruiting resources')).toHaveTextContent('0 of 6 hours left');
  expect(status('Recruiting resources')).toHaveTextContent('0 visits left');
  expect(status('Recruiting resources')).toHaveTextContent('1 NIL points left');
  fireEvent.click(button(`Remove Visit for ${target.name}`));
  expect(button(/Queue visit/)).toBeEnabled();
  expect(button(/Queue evaluation/)).toBeEnabled();
  expect(status('Recruiting resources')).toHaveTextContent('4 of 6 hours left');
  expect(status('Recruiting resources')).toHaveTextContent('1 visit left');
});

it.each([CFB_RECRUITING, CBB_RECRUITING])('distinguishes two $sport recruits with the same name in the prospect list and queue', async sport => {
  const { initial, renderTrail, advance } = fixture(sport);
  const [first, second] = initial.recruits;
  second.name = first.name;
  const description = (recruit: typeof first, number: number) =>
    `${recruit.name}, ${recruit.pos}, ${recruit.stars} stars, prospect ${number} of 2`;
  renderTrail();
  fireEvent.click(button('Open ' + description(first, 1)));
  fireEvent.click(button('Queue contact'));
  fireEvent.click(button('Open ' + description(second, 2)));
  fireEvent.click(button('Queue contact'));
  fireEvent.click(button('Remove Contact for ' + description(first, 1)));
  fireEvent.click(button('Run recruiting week'));
  await waitFor(() => expect(advance).toHaveBeenCalledExactlyOnceWith([{ kind: 'contact', recruitId: second.id }]));
});

it('retains the staged plan when saving a week fails and applies it exactly once on retry', async () => {
  const { initial, renderTrail, advance, current } = fixture(CBB_RECRUITING);
  const write = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
  renderTrail(write);
  fireEvent.click(button(/Queue contact/));
  fireEvent.click(button('Run recruiting week'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Your plan is still queued.');
  expect(current().week).toBe(0);
  expect(within(screen.getByRole('list', { name: 'Queued actions' })).getAllByRole('listitem')).toHaveLength(1);
  fireEvent.click(button('Run recruiting week'));
  await waitFor(() => expect(current().week).toBe(1));
  expect(advance).toHaveBeenCalledExactlyOnceWith([{ kind: 'contact', recruitId: initial.recruits[0].id }]);
  expect(screen.queryByRole('list', { name: 'Queued actions' })).not.toBeInTheDocument();
});

it('opens the transfer portal with exact tape, its own NIL and visit limits, and the full school-interest list', () => {
  let id = 0;
  const { trail } = openPortal(CFB_RECRUITING, [], [], schools, { ...ctx, nilPot: 33 }, 2027, {
    rng: keyedRng('portal trail UI'), newId: () => `portal-${++id}`, genName: () => `Transfer ${id}`,
  });
  const recruit = trail.recruits[0];
  render(<CollegeRecruitingTrail trail={trail} schoolName={schoolName} onAdvance={() => false} />);
  expect(screen.getByRole('heading', { name: 'Transfer portal' })).toBeInTheDocument();
  expect(screen.getByText(`${recruit.trueOvr} OVR`)).toBeInTheDocument();
  expect(button('Queue evaluation')).toBeDisabled();
  const resources = status('Recruiting resources');
  expect(resources).toHaveTextContent(`${CFB_RECRUITING.portalHours} of ${CFB_RECRUITING.portalHours} hours left`);
  expect(resources).toHaveTextContent('33 NIL points left');
  expect(resources).toHaveTextContent('1 visit left');
  fireEvent.click(screen.getByText(/Interest in your program/));
  const interest = within(screen.getByRole('list', { name: 'Interest by school' }));
  expect(interest.getAllByRole('listitem')).toHaveLength(Object.keys(recruit.interest).length);
  expect(interest.getByText(`Lake College · ${Number(recruit.interest.my.toFixed(1))} pts`)).toBeInTheDocument();
});
