import { fireEvent, render, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CupsPanel } from '@/components/club-manager/WorldCompScreen';
import { CONCACAF_2027_PREVIEW, concacaf2027PreviewOn } from '@/data/clubManagerConcacaf2027Preview';
import { isoDate, parseIsoDate } from '@/lib/calDate';
import { applyForJob, loadCareer, playNextEntry, startCareer, trimCareer, type CareerState } from '@/lib/clubManager';
import { entryDatesOf, joinClubNow, kickoffOf } from '@/lib/clubManagerCalendar';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { keyedRng } from '@/lib/keyedRng';
import { ANNUAL_INTERCONTINENTAL_EDITION } from '@/lib/clubIntercontinentalCup';

beforeEach(() => { vi.spyOn(window, 'scrollTo').mockImplementation(() => {}); });
afterEach(() => { vi.restoreAllMocks(); });

const cupsPanel = (career: CareerState) => <MemoryRouter>
  <CupsPanel career={career} onClubClick={() => {}} cupTitle="Domestic cup" cupValue="FA Cup" uclHeading={<div>Champions League</div>} />
</MemoryRouter>;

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
  const view = render(cupsPanel(scheduled));
  fireEvent.click(view.container.querySelector('[data-cm-world-tile="icc"]')!);
  expect(view.container.querySelector('[data-cm-concacaf-preview]')).toBeNull();
  view.rerender(cupsPanel(announced));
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
  view.rerender(cupsPanel(earlier));
  expect(view.container.querySelector('[data-cm-concacaf-preview]')).toBeNull();
  expect(JSON.stringify(earlier)).toBe(earlierBytes);
});

it('keeps both published announcements after a real accepted inbox move rolls the home calendar backward', () => {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('cm-annual-icc-qualifier'));
  vi.spyOn(Date, 'now').mockReturnValue(1793000000000);
  let career = turnOnNoSack(startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
    { intercontinentalEdition: ANNUAL_INTERCONTINENTAL_EDITION }));
  const reached = (state: CareerState) => isoDate(entryDatesOf(state)[state.week - 1] ?? kickoffOf(state));
  const through = (date: string) => {
    while (reached(career) < date) {
      const next = playNextEntry(career, { skipHalftime: true, noCoach: true }).state;
      expect(next.week).toBeGreaterThan(career.week);
      career = next;
    }
    expect(reached(career)).toBe(date);
  };
  through('2026-11-28');
  random.mockReturnValue(0);
  career = applyForJob(career, 'Nantes')!;
  expect(career.jobHunt?.open?.status).toBe('pending');
  random.mockImplementation(keyedRng('cm-annual-icc-qualifier'));
  through('2026-12-05');
  const view = render(cupsPanel(career));
  fireEvent.click(view.container.querySelector('[data-cm-world-tile="icc"]')!);
  const fixtures = '[data-cm-libertadores-calendar]';
  const draw = `${fixtures} time[datetime="2026-12-17"]`;
  expect(view.container.querySelector('[data-cm-concacaf-preview]')).toBeNull();
  expect(view.container.querySelector(fixtures)).toBeInTheDocument();
  expect(view.container.querySelector(draw)).toBeNull();

  through('2026-12-12');
  expect(career.jobHunt?.open).toMatchObject({ club: 'Nantes', status: 'accepted' });
  expect(career.inbox.some(message => message.options.some(option => option.effect === 'joinNow'))).toBe(true);
  view.rerender(cupsPanel(career));
  expect(view.container.querySelector('[data-cm-concacaf-preview]')).toBeInTheDocument();
  expect(view.container.querySelector(draw)).toBeInTheDocument();
  const original = JSON.stringify(career);
  const joined = joinClubNow(career)!;
  expect(JSON.stringify(career)).toBe(original);
  expect(joined.clubName).toBe('Nantes');
  expect(reached(joined)).toBe('2026-12-05');
  expect(joined.annualIntercontinental?.publicationThrough).toBe('2026-12-12');
  const saved = JSON.stringify(trimCareer(loadCareer(JSON.stringify(joined))!));
  const restored = loadCareer(saved)!;
  expect(JSON.stringify(trimCareer(restored))).toBe(saved);
  view.rerender(cupsPanel(restored));
  expect(view.container.querySelector('[data-cm-concacaf-preview]')).toBeInTheDocument();
  expect(view.container.querySelector(draw)).toBeInTheDocument();
  expect(JSON.stringify(restored.annualIntercontinental)).toBe(JSON.stringify(joined.annualIntercontinental));
  const { publicationThrough, ...earlier } = restored.annualIntercontinental!;
  expect(publicationThrough).toBeDefined();
  view.rerender(cupsPanel({ ...restored, annualIntercontinental: earlier }));
  expect(view.container.querySelector('[data-cm-concacaf-preview]')).toBeNull();
  expect(view.container.querySelector(draw)).toBeNull();
});
