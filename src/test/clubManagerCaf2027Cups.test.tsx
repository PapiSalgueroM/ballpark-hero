import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CupsPanel } from '@/components/club-manager/WorldCompScreen';
import { CAF_2027_FINAL_WINDOW } from '@/data/clubManagerCaf2027Fixtures';
import { isoDate } from '@/lib/calDate';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { finishSeason, loadCareer, playNextEntry, startCareer, startNextSeason, worldSeedOf } from '@/lib/clubManager';
import { simulateCaf2027 } from '@/lib/clubManagerCaf2027';
import { simulateOfc2027 } from '@/lib/clubManagerOfc2027';
import { ANNUAL_INTERCONTINENTAL_EDITION } from '@/lib/clubIntercontinentalCup';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { keyedRng } from '@/lib/keyedRng';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('saves the African qualifier after the finals window and reopens the complete scorebook alongside Oceania', () => {
  vi.spyOn(Date, 'now').mockReturnValue(1793000000000);
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('cm-annual-icc-qualifier'));
  const open = turnOnNoSack(startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
    { intercontinentalEdition: ANNUAL_INTERCONTINENTAL_EDITION }))!;
  const sourceSeed = String(worldSeedOf(open));
  const caf = simulateCaf2027(sourceSeed);
  const ofc = simulateOfc2027(sourceSeed);
  const injected = { ...open, annualIntercontinental: { ...open.annualIntercontinental!, caf2027: caf } };
  expect(loadCareer(JSON.stringify(injected))?.annualIntercontinental).toEqual(open.annualIntercontinental);

  let state = open;
  for (let i = 0; i < 240 && state.week < state.calendar.length; i++) {
    state = playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
    if (state.week === 0) continue;
    const played = isoDate(entryDatesOf(state)[state.week - 1]);
    if (played < CAF_2027_FINAL_WINDOW.end) expect(state.annualIntercontinental?.caf2027).toBeUndefined();
    else expect(state.annualIntercontinental?.caf2027).toEqual(caf);
    if (played < '2027-06-06') expect(state.annualIntercontinental?.ofc2027).toBeUndefined();
  }
  expect(state.week).toBe(state.calendar.length);
  const summer = startNextSeason(finishSeason(state).state);
  const pinned = summer.annualIntercontinental!;
  expect(pinned.openingMatches).toEqual(state.annualIntercontinental?.openingMatches);
  expect(pinned.uefaQualifiers).toHaveLength(1);
  expect(pinned.caf2027).toEqual(caf);
  expect(pinned.ofc2027).toEqual(ofc);
  const reloaded = loadCareer(JSON.stringify(summer))!;
  expect(JSON.stringify(reloaded.annualIntercontinental)).toBe(JSON.stringify(pinned));

  const ofcOnly = { ...pinned };
  delete ofcOnly.caf2027;
  const recovered = loadCareer(JSON.stringify({ ...summer, annualIntercontinental: ofcOnly }))!.annualIntercontinental!;
  expect(recovered.caf2027).toEqual(caf);
  expect(JSON.stringify(recovered.ofc2027)).toBe(JSON.stringify(ofcOnly.ofc2027));
  const damaged = { ...pinned, caf2027: { ...caf, groupMatches: [] } };
  expect(loadCareer(JSON.stringify({ ...summer, annualIntercontinental: damaged }))?.annualIntercontinental).toEqual(pinned);

  render(<CupsPanel career={reloaded} onClubClick={vi.fn()} cupTitle="FA Cup" cupValue="Round of 16" uclHeading="Champions League" />);
  fireEvent.click(screen.getByRole('button', { name: /Intercontinental Cup/ }));
  expect(screen.getByText('The AFC, Concacaf and CONMEBOL places are pending.')).toBeVisible();
  expect(screen.getByText(`${ofc.qualifier} qualified for the 2027 Intercontinental Cup`, { exact: true })).toBeVisible();
  const summary = screen.getByText(`${caf.champion} qualified for the 2027 Intercontinental Cup from Africa`);
  expect(summary).toBeVisible();
  const card = summary.closest('details')!;
  card.open = true;
  for (const [name, table] of Object.entries(caf.groups)) {
    within(card).getByText(`Group ${name}`, { exact: true }).closest('details')!.open = true;
    expect(within(within(card).getByRole('table', { name: `Group ${name} standings` })).getAllByRole('row')).toHaveLength(5);
    expect(within(within(card).getByRole('list', { name: `Group ${name} scores` })).getAllByRole('listitem')).toHaveLength(12);
    expect(within(within(card).getByRole('table', { name: `Group ${name} standings` })).getAllByRole('rowheader').map(row => row.textContent))
      .toEqual(table.map(row => row.club));
  }
  expect(within(card).getByRole('list', { name: 'Group A scores' })).toHaveTextContent('Fri 8 Jan to Sun 10 Jan');
  within(card).getByText('Knockout scores', { exact: true }).closest('details')!.open = true;
  const knockout = within(card).getByRole('list', { name: 'CAF Champions League knockout results' });
  expect(knockout.children).toHaveLength(7);
  expect(within(knockout).getByRole('list', { name: 'Final legs' })).toHaveTextContent('Sun 9 May to Mon 31 May');
  expect(knockout.lastElementChild).toHaveTextContent(`${caf.champion} won on ${caf.knockout.at(-1)!.decidedBy}`);
}, 30000);
