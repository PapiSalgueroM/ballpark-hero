import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CupsPanel } from '@/components/club-manager/WorldCompScreen';
import { careerLeagueOf, cupSatOutBy, loadCareer, registerLeagueOverrides, startCareer, type CareerState } from '@/lib/clubManager';
import { ensureEraRosters } from '@/lib/clubManagerEras';
import { dateKey, entryDatesOf } from '@/lib/clubManagerCalendar';
import { ANNUAL_INTERCONTINENTAL_EDITION } from '@/lib/clubIntercontinentalCup';
import type { ReactNode } from 'react';

beforeEach(() => { vi.spyOn(window, 'scrollTo').mockImplementation(() => {}); });
afterEach(() => { cleanup(); registerLeagueOverrides(null); vi.restoreAllMocks(); });

function fictional(leagueId: string): CareerState {
  return startCareer('Harbour Cup Test', undefined, {
    name: 'Harbour Cup Test', stadium: 'Harbour Test Ground', budgetTier: 'mid', leagueId, replacedClub: '',
    crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#ffffff', initials: 'HCT' },
  });
}

const SavedCupBracket = () => <div data-test-cup-bracket>Saved cup bracket</div>;

function panel(career: CareerState, cupLine: ReactNode = undefined) {
  const league = careerLeagueOf(career);
  return <MemoryRouter><CupsPanel career={career} onClubClick={() => {}}
    cupTitle="Domestic cup" cupValue={league.cupName ?? cupSatOutBy(career) ?? 'No domestic cup'}
    cupLine={cupLine} uclHeading={<div>Champions League</div>}
    cupBracket={league.cupName === null ? undefined : <SavedCupBracket />} />
  </MemoryRouter>;
}

function cupText(view: ReturnType<typeof render>): string {
  const cup = view.container.querySelector('[data-cm-cups-view="cup"]');
  expect(cup).not.toBeNull();
  return cup!.textContent!.replace(/\s+/g, ' ').trim();
}

describe('Club Manager lazy domestic cup summary', () => {
  it('keeps the entered-cup summary, bracket order and explicit overrides', () => {
    const career = fictional('premier'), before = JSON.stringify(career);
    const cup = careerLeagueOf(career).cupName;
    expect(cup).not.toBeNull();
    const alive = { ...career, cupRound: 'F' as const, cupDraw: { ...career.cupDraw, F: 'Harbour Cup Opponent' } };
    const view = render(panel(alive));
    expect(view.container.querySelector('[data-cm-cups-view="cup"]')).toBeNull();
    fireEvent.click(view.container.querySelector('[data-cm-world-tile="cup"]')!);
    expect(cupText(view)).toContain(`${cup}: still alive. Next up, the final against Harbour Cup Opponent.`);
    const detail = view.container.querySelector('[data-cm-cups-view="cup"]')!;
    expect(detail.querySelector('[data-test-cup-bracket]')).not.toBeNull();
    expect(detail.textContent!.indexOf('still alive')).toBeLessThan(detail.textContent!.indexOf('Saved cup bracket'));
    view.rerender(panel({ ...career, cupRound: 'won' }));
    expect(cupText(view)).toContain(`${cup}: WON. It is in the cabinet.`);
    view.rerender(panel({ ...career, cupRound: 'out', cupExit: 'SF' }));
    expect(cupText(view)).toContain(`${cup}: out at the semi-final. Next year.`);
    view.rerender(panel(career, <p>Explicit saved cup summary</p>));
    expect(cupText(view)).toContain('Explicit saved cup summary');
    expect(cupText(view)).not.toContain('Next year.');
    for (const override of [null, false]) {
      view.rerender(panel(career, override));
      expect(cupText(view)).toContain('Top scorers');
      expect(cupText(view)).toContain('Saved cup bracket');
      expect(cupText(view)).not.toContain(`${cup}:`);
    }
    expect(JSON.stringify(career)).toBe(before);
  });

  it('keeps separate no-cup and nonparticipant summaries without a bracket', () => {
    const noCup = fictional('ligamx'), before = JSON.stringify(noCup);
    const league = careerLeagueOf(noCup);
    expect(league.cupName).toBeNull(); expect(cupSatOutBy(noCup)).toBeNull();
    const view = render(panel(noCup));
    fireEvent.click(view.container.querySelector('[data-cm-world-tile="cup"]')!);
    expect(cupText(view)).toBe(`Cups🏅 Your ${league.name} season has no domestic cup. You play league fixtures${league.euro ? ' and can qualify for Europe' : ''}.`);
    expect(view.container.querySelector('[data-test-cup-bracket]')).toBeNull();
    const satOut = startCareer('Auckland FC'), satBefore = JSON.stringify(satOut);
    expect(careerLeagueOf(satOut).cupName).toBeNull(); expect(cupSatOutBy(satOut)).toBe('Australia Cup');
    view.rerender(panel(satOut));
    expect(cupText(view)).toBe('Cups🏅 Auckland FC do not enter the Australia Cup, so the season is the league.');
    expect(view.container.querySelector('[data-test-cup-bracket]')).toBeNull();
    expect(JSON.stringify(noCup)).toBe(before); expect(JSON.stringify(satOut)).toBe(satBefore);
  });

  it('keeps the published opening bracket and identifies the saved next UEFA qualifier', () => {
    const initial = startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
      { intercontinentalEdition: ANNUAL_INTERCONTINENTAL_EDITION });
    const view = render(panel(initial));
    fireEvent.click(view.container.querySelector('[data-cm-world-tile="icc"]')!);
    expect(view.getByRole('heading', { name: '2026 Intercontinental Cup' })).toBeVisible();
    expect(view.getByText('Al Ahli vs Auckland FC')).toBeVisible();
    expect(view.getByText('Palmeiras vs Toluca')).toBeVisible();
    view.rerender(panel({ ...initial, season: 2, annualIntercontinental: {
      ...initial.annualIntercontinental!, uefaQualifiers: [{ year: 2027, club: 'Arsenal' }],
    } }));
    expect(view.getByRole('heading', { name: '2027 Intercontinental Cup' })).toBeVisible();
    expect(view.getByText('Arsenal qualified for the final as Champions League winner.')).toBeVisible();
    expect(view.getByText('The other five qualifying places are pending.')).toBeVisible();
    expect(view.getByRole('heading', { name: '2026 Intercontinental Cup' })).toBeVisible();
  });

  it('opens the inaugural field in 2024 and keeps its completed report selectable beside the 2025 Cup', async () => {
    await ensureEraRosters('era2020');
    const initial = { ...startCareer('Real Madrid', 'era2020', undefined, undefined, undefined, undefined,
      { historicalIntercontinental: true }), season: 5 };
    const view = render(panel(initial));
    fireEvent.click(view.getByRole('button', { name: /2024 Intercontinental Cup/ }));
    expect(view.getByRole('heading', { name: '2024 Intercontinental Cup' })).toBeVisible();
    expect(view.getByText('Al Ain vs Auckland City')).toBeVisible();
    expect(view.getByText('Botafogo vs Pachuca')).toBeVisible();
    expect(view.getAllByRole('listitem').map(item => item.children[1]?.textContent)).toEqual([
      'Sun 22 Sep · Al Ain', 'Tue 29 Oct · Cairo', 'Wed 11 Dec · Doha', 'Sat 14 Dec · Doha', 'Wed 18 Dec · Lusail',
    ]);
    expect(view.queryByText(/Winner:/)).toBeNull();

    const december = entryDatesOf(initial).findIndex(date => dateKey(date) >= 20241218) + 1;
    const completed = loadCareer(JSON.stringify({ ...initial, week: december }))!;
    const champion = completed.intercontinentalCup2024?.at(-1)?.winner;
    expect(champion).toBeTruthy();
    view.rerender(panel({ ...completed, season: 6, week: 0 }));
    expect(view.getByText(`Winner: ${champion}`)).toBeVisible();
    fireEvent.click(view.getByRole('button', { name: /Cups/ }));
    expect(view.getByRole('button', { name: /2024 Intercontinental Cup/ })).toBeVisible();
    fireEvent.click(view.getByRole('button', { name: /2025 Intercontinental Cup/ }));
    expect(view.getByRole('heading', { name: '2025 Intercontinental Cup' })).toBeVisible();
    expect(view.queryByRole('heading', { name: '2024 Intercontinental Cup' })).toBeNull();
  });
});
