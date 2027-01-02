import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { StatsScreen } from '@/components/club-manager/StatsScreen';
import type { CareerState } from '@/lib/clubManager';

afterEach(cleanup);
const career = (): CareerState => JSON.parse(readFileSync('scripts/data/cmBookSaveEvertonFixture.json', 'utf8'));

it('sorts the selected competition by recorded minutes and puts gaps below a zero-minute appearance', () => {
  const s = career();
  const game = { apps: 1, goals: 0, assists: 0, yellows: 0, reds: 0, ratingSum: 7 };
  s.competitionMinutes = 1;
  s.squad = s.squad.map((p, i) => i < 4
    ? { ...p, apps: 2, comp: { league: { ...game, minutes: i === 0 ? 90 : 8 }, cup: { ...game, minutes: [45, 120, undefined, 0][i] } } }
    : { ...p, apps: 0, comp: undefined });
  const view = render(<StatsScreen career={s} />);
  const sort = view.getByRole('button', { name: 'Sort by minutes' });
  const minutes = () => [...view.container.querySelectorAll('[data-cm-minutes]')].map(el => el.textContent);
  fireEvent.click(sort);
  expect(sort.getAttribute('aria-pressed')).toBe('true');
  expect(minutes().slice(0, 3)).toEqual(['135 min', '128 min', '8 min']);
  expect(minutes().at(-1)).toBe('No time data');
  fireEvent.click(view.getByText('FA Cup', { selector: 'button' }));
  expect(minutes()).toEqual(['120 min', '45 min', '0 min', 'No time data']);
  fireEvent.click(view.getByText('League', { selector: 'button' }));
  expect(minutes()).toEqual(['90 min', '8 min', '8 min', '8 min']);
  fireEvent.click(view.getByText('Apps', { selector: 'button' }));
  expect(sort.getAttribute('aria-pressed')).toBe('false');
});

it('keeps the original stats view for a save with no minutes ledger', () => {
  const view = render(<StatsScreen career={career()} />);
  expect(view.queryByText('Sort by minutes')).toBeNull();
  expect(view.queryByText('Sort by starts')).toBeNull();
  expect(view.container.querySelector('[data-cm-minutes]')).toBeNull();
});

it('sorts starters by competition, counts substitute appearances and separates unknown from zero', () => {
  const s = career();
  const game = { apps: 1, goals: 0, assists: 0, yellows: 0, reds: 0, ratingSum: 7 };
  s.competitionMinutes = 1;
  s.competitionStarts = 1;
  s.squad = s.squad.map((p, i) => i < 4
    ? { ...p, apps: 3, comp: {
        league: { ...game, apps: 2, starts: [0, 1, 2, 0][i], minutes: [18, 99, 174, 16][i] },
        cup: { ...game, starts: [1, 0, 1, undefined][i], minutes: [90, 30, 45, 70][i] },
      } }
    : { ...p, apps: 0, comp: undefined });
  const before = JSON.stringify(s.squad);
  const view = render(<StatsScreen career={s} />);
  const button = view.getByRole('button', { name: 'Sort by starts' });
  const values = () => [...view.container.querySelectorAll('[data-cm-starts]')].map(el => el.textContent);
  fireEvent.click(button);
  expect(button.getAttribute('aria-pressed')).toBe('true');
  expect(values()).toEqual(['3 starts · 0 off the bench', '1 start · 2 off the bench', '1 start · 2 off the bench', 'Starts unavailable']);
  fireEvent.click(view.getByText('League', { selector: 'button' }));
  expect(values()).toEqual(['2 starts · 0 off the bench', '1 start · 1 off the bench', '0 starts · 2 off the bench', '0 starts · 2 off the bench']);
  fireEvent.click(view.getByText('FA Cup', { selector: 'button' }));
  expect(values()).toEqual(['1 start · 0 off the bench', '1 start · 0 off the bench', '0 starts · 1 off the bench', 'Starts unavailable']);
  fireEvent.click(view.getByRole('button', { name: 'Sort by minutes' }));
  expect(button.getAttribute('aria-pressed')).toBe('false');
  expect(values()[1]).toBe('Starts unavailable');
  expect(JSON.stringify(s.squad)).toBe(before);
});
