import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CupsPanel } from '@/components/club-manager/WorldCompScreen';
import { AFC_2027_CLUBS, AFC_2027_FINALS_WINDOW } from '@/data/clubManagerAfc2027Fixtures';
import { CAF_2027_FINAL_WINDOW } from '@/data/clubManagerCaf2027Fixtures';
import { isoDate } from '@/lib/calDate';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { finishSeason, loadCareer, playNextEntry, startCareer, startNextSeason, worldSeedOf, type CareerState } from '@/lib/clubManager';
import { simulateAfc2027 } from '@/lib/clubManagerAfc2027';
import { ANNUAL_INTERCONTINENTAL_EDITION } from '@/lib/clubIntercontinentalCup';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { keyedRng } from '@/lib/keyedRng';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function openCups(career: CareerState) {
  render(<CupsPanel career={career} onClubClick={vi.fn()} cupTitle="FA Cup" cupValue="Round of 16" uclHeading="Champions League" />);
  fireEvent.click(screen.getByRole('button', { name: /Intercontinental Cup/ }));
}

it('settles Asia during the played season and reopens its scorebook together with the later qualifiers', () => {
  vi.spyOn(Date, 'now').mockReturnValue(1793000000000);
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('cm-annual-icc-qualifier'));
  const initial = turnOnNoSack(startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
    { intercontinentalEdition: ANNUAL_INTERCONTINENTAL_EDITION }))!;
  const afc = simulateAfc2027(String(worldSeedOf(initial)));
  const qualifierLabel = `${afc.champion} qualified for the 2027 Intercontinental Cup from Asia`;
  const planted = { ...initial, annualIntercontinental: { ...initial.annualIntercontinental, afc2027: afc } };
  const openedEarly = loadCareer(JSON.stringify(planted))!;
  expect(openedEarly.annualIntercontinental).toEqual(initial.annualIntercontinental);
  openCups(openedEarly);
  expect(screen.queryByText(qualifierLabel)).toBeNull();
  cleanup();

  let state = initial;
  let asianOnly: CareerState | undefined;
  for (let i = 0; i < 240 && state.week < state.calendar.length; i++) {
    state = playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
    if (state.week === 0) continue;
    const reached = isoDate(entryDatesOf(state)[state.week - 1]);
    if (reached < AFC_2027_FINALS_WINDOW.end) expect(state.annualIntercontinental?.afc2027).toBeUndefined();
    else {
      expect(state.annualIntercontinental?.afc2027).toEqual(afc);
      if (reached < CAF_2027_FINAL_WINDOW.end) asianOnly ??= state;
    }
  }
  expect(asianOnly).toBeDefined();
  const openedMay = loadCareer(JSON.stringify(asianOnly))!;
  expect(JSON.stringify(openedMay.annualIntercontinental?.afc2027)).toBe(JSON.stringify(afc));
  expect(openedMay.annualIntercontinental?.caf2027).toBeUndefined();
  expect(openedMay.annualIntercontinental?.ofc2027).toBeUndefined();
  openCups(openedMay);
  expect(screen.getByText(qualifierLabel)).toBeVisible();
  expect(screen.queryByText(/qualified for the 2027 Intercontinental Cup from Africa/)).toBeNull();
  cleanup();

  expect(state.week).toBe(state.calendar.length);
  const next = startNextSeason(finishSeason(state).state);
  const archive = next.annualIntercontinental!;
  expect(archive.openingMatches).toEqual(state.annualIntercontinental?.openingMatches);
  expect(archive.afc2027).toEqual(afc);
  expect(archive.caf2027?.knockout).toHaveLength(7);
  expect(archive.ofc2027?.knockout).toHaveLength(7);
  const reopened = loadCareer(JSON.stringify(next))!;
  expect(JSON.stringify(reopened.annualIntercontinental)).toBe(JSON.stringify(archive));

  const priorEdition = { ...archive };
  delete priorEdition.afc2027;
  const recovered = loadCareer(JSON.stringify({ ...next, annualIntercontinental: priorEdition }))!.annualIntercontinental!;
  expect(recovered.afc2027).toEqual(afc);
  expect(JSON.stringify(recovered.caf2027)).toBe(JSON.stringify(priorEdition.caf2027));
  expect(JSON.stringify(recovered.ofc2027)).toBe(JSON.stringify(priorEdition.ofc2027));
  const damaged = { ...archive, afc2027: { ...afc, leagueMatches: [] } };
  expect(loadCareer(JSON.stringify({ ...next, annualIntercontinental: damaged }))?.annualIntercontinental).toEqual(archive);

  openCups(reopened);
  expect(screen.getByText('The Concacaf and CONMEBOL places are pending.')).toBeVisible();
  const card = screen.getByText(qualifierLabel).closest('details')!;
  card.open = true;
  for (const [region, record] of Object.entries(afc.regions)) {
    within(card).getByText(`${region} region`, { exact: true }).closest('details')!.open = true;
    within(card).getByText(`${region} league scores`, { exact: true }).closest('details')!.open = true;
    const table = within(card).getByRole('table', { name: `${region} league table` });
    expect(within(table).getAllByRole('rowheader').map(row => row.textContent)).toEqual(record.table.map(row => row.club));
    expect(within(within(card).getByRole('list', { name: `${region} league results` })).getAllByRole('listitem')).toHaveLength(64);
  }
  const derby = afc.leagueMatches.find(match => match.home === AFC_2027_CLUBS.B2 && match.away === AFC_2027_CLUBS.C3)!;
  const rescheduled = within(card).getByText(`${derby.home} ${derby.homeGoals}:${derby.awayGoals} ${derby.away}`);
  expect(rescheduled).toHaveTextContent('Matchday 3 · Sun 27 Dec');
  within(card).getByText('Asian knockout scores', { exact: true }).closest('details')!.open = true;
  const knockout = within(card).getByRole('list', { name: 'AFC Champions League Elite knockout results' });
  expect(knockout.children).toHaveLength(15);
  expect(knockout.querySelectorAll('ul > li')).toHaveLength(23);
  expect(within(knockout).getByRole('list', { name: 'Final scores' })).toHaveTextContent('Fri 23 Apr to Sat 1 May');
}, 30000);
