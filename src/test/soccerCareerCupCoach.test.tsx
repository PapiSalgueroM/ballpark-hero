import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { cupCoach, type CupCoachNote } from '@/lib/soccerCareerCupCoach';
import type { CoppaSheet } from '@/lib/soccerCareerCoppaMatch';
import { coppaMark } from '@/lib/soccerCareerCoppaMatch';
import { CupCoachNotes } from '@/components/soccer-career/CupCoachNotes';

afterEach(cleanup);
const base: CupCoachNote = { score: [0, 1], shots: [1, 2], onTarget: [1, 1], extra: false };

function display(notes: CupCoachNote[]) {
  const jump = vi.fn();
  render(<CupCoachNotes club="Them" opponent="Opponents" notes={notes} selected={0} select={vi.fn()} jump={jump} />);
  const panel = screen.getByRole('region', { name: 'Coach notes' });
  return { panel, jump };
}

function sheet(): CoppaSheet {
  return { fixture: 'second', home: true, role: 'Substitute', appearance: { onAt: 65, offAt: 81 }, position: 'CB',
    goals: [{ minute: 81, side: 'away' }], shots: [[66, 0, 'save'], [78, 1, 'wide'], [81, 1, 'goal']],
    plays: [
      { minute: 64, points: -3, label: 'Before', review: 'Too early' },
      { minute: 65, points: 0, label: 'You let play continue.' },
      { minute: 70, points: 2, label: 'Press', review: 'Good read.' },
      { minute: 78, points: -2, label: 'Cover', review: 'Try pressing.' },
      { minute: 81, points: -4, label: 'After', review: 'Too late' },
    ] };
}

it('selects an on-pitch decision over its same-minute shot and excludes both sides of a short appearance', () => {
  const saved = sheet();
  const notes: CupCoachNote[] = [];
  const consider = cupCoach({ notes, offset: 41, leg: 2 }, base, coppaMark(saved), saved.position, saved);
  consider({ minute: 78, at: 10, side: 1, kind: 'wide' });
  saved.plays.forEach((play, i) => consider({ play, at: 8 + i, minute: play.minute }));
  expect(notes[0].player).toMatchObject({ minutes: 16, grade: 6, assists: 0, goals: 0, clean: false });
  expect(notes[0].focus).toEqual({ at: 52, minute: 78, title: 'Cover', tip: 'Try pressing.' });
  const { panel, jump } = display(notes);
  expect(panel).toHaveTextContent('Leg 2');
  expect(panel).toHaveTextContent('CB · Substitute · 16 min · On 65′ · Off 81′');
  expect(panel).toHaveTextContent('6.0/10');
  fireEvent.click(screen.getByRole('button', { name: 'Watch this moment' }));
  expect(jump).toHaveBeenCalledWith(52);
});

it('offers only a team chance for a simulated leg even if a credit exists', () => {
  const notes: CupCoachNote[] = [];
  const consider = cupCoach({ notes, offset: 2 }, base);
  consider({ minute: 12, at: 1, side: 0, kind: 'save' });
  consider({ minute: 81, at: 2, side: 1, kind: 'goal', credit: 'player' });
  expect(notes[0].focus).toMatchObject({ at: 4, minute: 81, title: 'Goal conceded' });
  const { panel } = display(notes);
  expect(panel).toHaveTextContent('Team review only.');
  expect(panel).not.toHaveTextContent(/min|Your goal|\/10/);
});

it('never rates a suspension or converts a match stoppage into a dismissal', () => {
  const notes: CupCoachNote[] = [];
  const saved: CoppaSheet = { ...sheet(), role: 'Suspended', appearance: null, plays: [] };
  cupCoach({ notes, offset: 0 }, { ...base, interruptedAt: 44 }, coppaMark(saved), saved.position, saved);
  const { panel } = display(notes);
  expect(panel).toHaveTextContent('Suspended · 0 min');
  expect(panel).toHaveTextContent('Stopped at 44′ and resumed');
  expect(panel).not.toHaveTextContent(/sent off|red card|\/10/i);
});

it('skips fast-forwarded calls and offers no jump with no saved chance', () => {
  const notes: CupCoachNote[] = [];
  const saved = { ...sheet(), plays: [sheet().plays[1]], goals: [], shots: [] };
  const consider = cupCoach({ notes, offset: 0 }, { extra: false, shots: [0, 0], score: [0, 0], onTarget: [0, 0] },
    coppaMark(saved), saved.position, saved);
  consider({ minute: 65, at: 2, play: saved.plays[0] });
  expect(notes[0].focus).toBeUndefined();
  expect(display(notes).panel.querySelector('button')).toBeNull();
});
