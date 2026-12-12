import { fireEvent, render, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CupsPanel } from '@/components/club-manager/WorldCompScreen';
import { CONCACAF_2027_PREVIEW, concacaf2027PreviewOn } from '@/data/clubManagerConcacaf2027Preview';
import { isoDate, parseIsoDate } from '@/lib/calDate';
import { startCareer, type CareerState } from '@/lib/clubManager';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { ANNUAL_INTERCONTINENTAL_EDITION } from '@/lib/clubIntercontinentalCup';

beforeEach(() => { vi.spyOn(window, 'scrollTo').mockImplementation(() => {}); });
afterEach(() => { vi.restoreAllMocks(); });

it('keeps the named field and all published round windows separate from unknown match assignments', () => {
  const preview = concacaf2027PreviewOn(parseIsoDate('2026-12-07'))!;
  expect(concacaf2027PreviewOn(parseIsoDate('2026-12-06'))).toBeUndefined();
  const names = preview.field.flatMap(([, clubs]) => [...clubs]);
  expect(names).toHaveLength(26);
  expect(new Set(names).size).toBe(26);
  expect(preview.entrants).toBe(27);
  expect(preview.byes).toEqual(['Cruz Azul', 'Deportivo Toluca FC', 'LD Alajuelense', 'Mount Pleasant FA']);
  expect(preview.byes.every(club => names.includes(club))).toBe(true);
  expect(preview.field.find(([path]) => path === 'Concacaf Caribbean Cup')?.[1]).toEqual(['Mount Pleasant FA', 'Portmore United FC', 'Violette AC']);
  expect(preview.field.find(([path]) => path === 'MLS')?.[1]).toEqual(['Nashville SC', 'Vancouver Whitecaps FC', 'Inter Miami CF', 'New England Revolution']);
  expect(preview.draw).toBe('2026-12-21');
  expect(preview.rounds).toEqual([
    ['Round One', [['2027-02-02', '2027-02-04'], ['2027-02-09', '2027-02-11'], ['2027-02-16', '2027-02-18'], ['2027-02-23', '2027-02-25']]],
    ['Round of 16', [['2027-03-09', '2027-03-11'], ['2027-03-16', '2027-03-18']]],
    ['Quarterfinals', [['2027-04-06', '2027-04-08'], ['2027-04-13', '2027-04-15']]],
    ['Semifinals', [['2027-04-27', '2027-04-29'], ['2027-05-04', '2027-05-06']]],
    ['Final', [['2027-06-05', '2027-06-05']]],
  ]);
});

it('reveals the preview from the last reached save date and keeps both annual and older archives untouched', () => {
  const initial = startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
    { intercontinentalEdition: ANNUAL_INTERCONTINENTAL_EDITION });
  const calendar = entryDatesOf(initial);
  const publication = calendar.findIndex(day => isoDate(day) >= CONCACAF_2027_PREVIEW.publishedOn);
  expect(publication).toBeGreaterThan(0);
  expect(isoDate(calendar[publication - 1]) < CONCACAF_2027_PREVIEW.publishedOn).toBe(true);
  const scheduled = { ...initial, week: publication };
  const announced = { ...scheduled, week: publication + 1 };
  const earlier = { ...announced, annualIntercontinental: undefined, intercontinentalCup2025: [] };
  const acceptedBytes = JSON.stringify(announced);
  const earlierBytes = JSON.stringify(earlier);
  const panel = (career: CareerState) => <MemoryRouter>
    <CupsPanel career={career} onClubClick={() => {}} cupTitle="Domestic cup" cupValue="FA Cup" uclHeading={<div>Champions League</div>} />
  </MemoryRouter>;

  const view = render(panel(scheduled));
  fireEvent.click(view.container.querySelector('[data-cm-world-tile="icc"]')!);
  expect(view.container.querySelector('[data-cm-concacaf-preview]')).toBeNull();
  view.rerender(panel(announced));
  const card = view.container.querySelector('[data-cm-concacaf-preview]')!;
  fireEvent.click(within(card as HTMLElement).getByText('2027 Concacaf Champions Cup preview'));
  fireEvent.click(within(card as HTMLElement).getByText('Announced clubs'));
  expect(card).toHaveTextContent('named 26 of 27 clubs');
  expect(card).toHaveTextContent('One berth and the bracket were pending.');
  expect(card).toHaveTextContent('Mount Pleasant FA, Portmore United FC, Violette AC');
  expect(card).toHaveTextContent('Confirmed Round of 16 byes went to Cruz Azul, Deportivo Toluca FC, LD Alajuelense, Mount Pleasant FA.');
  expect(card.querySelector('time[datetime="2027-06-05"]')).toHaveTextContent('Jun 5');
  expect(card.querySelectorAll('time')).toHaveLength(23);
  expect(JSON.stringify(announced)).toBe(acceptedBytes);
  view.rerender(panel(earlier));
  expect(view.container.querySelector('[data-cm-concacaf-preview]')).toBeNull();
  expect(JSON.stringify(earlier)).toBe(earlierBytes);
});
