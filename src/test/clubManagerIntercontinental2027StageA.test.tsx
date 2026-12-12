import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CupsPanel } from '@/components/club-manager/WorldCompScreen';
import { isoDate } from '@/lib/calDate';
import { ANNUAL_INTERCONTINENTAL_EDITION } from '@/lib/clubIntercontinentalCup';
import { finishSeason, loadCareer, playNextEntry, startCareer, startNextSeason, type CareerState } from '@/lib/clubManager';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { keyedRng } from '@/lib/keyedRng';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function openCups(career: CareerState) {
  render(<CupsPanel career={career} onClubClick={vi.fn()} cupTitle="FA Cup" cupValue="Round of 16" uclHeading="Champions League" />);
  fireEvent.click(screen.getByRole('button', { name: /Intercontinental Cup/ }));
  return screen.getByRole('list', { name: '2027 Intercontinental Cup fixtures' });
}

function next(career: CareerState): CareerState {
  return playNextEntry(career, { skipHalftime: true, noCoach: true }).state;
}

it('routes the three saved qualifiers and reveals each opening-round score only on its own date', () => {
  vi.spyOn(Date, 'now').mockReturnValue(1793000000000);
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('cm-annual-icc-qualifier'));
  let career = turnOnNoSack(startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
    { intercontinentalEdition: ANNUAL_INTERCONTINENTAL_EDITION }))!;
  while (career.week < career.calendar.length) career = next(career);
  career = startNextSeason(finishSeason(career).state);
  const archive = career.annualIntercontinental!;
  const playoffDate = '2027-09-18';
  const cupDate = '2027-10-09';
  expect(archive.stageA2027).toEqual({ version: 1, playoff: { date: playoffDate, home: archive.caf2027!.champion, away: archive.ofc2027!.qualifier },
    cup: { date: cupDate, home: archive.afc2027!.champion }, matches: [] });

  let beforePlayoff: CareerState | undefined;
  let afterPlayoff: CareerState | undefined;
  let beforeCup: CareerState | undefined;
  do {
    const before = career;
    const countBefore = before.annualIntercontinental!.stageA2027!.matches.length;
    career = next(career);
    const day = isoDate(entryDatesOf(career)[career.week - 1]);
    const countAfter = career.annualIntercontinental!.stageA2027!.matches.length;
    expect(countAfter).toBe([playoffDate, cupDate].filter(date => date <= day).length);
    if (countBefore === 0 && countAfter === 1) { beforePlayoff = before; afterPlayoff = career; }
    if (countBefore === 1 && countAfter === 2) { beforeCup = before; break; }
  } while (career.week < career.calendar.length);
  expect(beforePlayoff).toBeDefined();
  expect(afterPlayoff).toBeDefined();
  expect(beforeCup).toBeDefined();
  const accepted = career.annualIntercontinental!;
  const fullStage = accepted.stageA2027!;
  const [playoff, cup] = fullStage.matches;
  expect(playoff).toMatchObject({ home: archive.caf2027!.champion, away: archive.ofc2027!.qualifier });
  expect(cup).toMatchObject({ home: archive.afc2027!.champion, away: playoff.winner });
  expect([cup.home, cup.away]).toContain(cup.winner);
  expect({ ...accepted, stageA2027: undefined }).toEqual({ ...archive, stageA2027: undefined });
  expect(JSON.stringify(loadCareer(JSON.stringify(career))!.annualIntercontinental)).toBe(JSON.stringify(accepted));

  const earlySave = { ...beforePlayoff!, annualIntercontinental: { ...beforePlayoff!.annualIntercontinental, stageA2027: fullStage } };
  expect(earlySave.annualIntercontinental.stageA2027.matches).toHaveLength(2);
  const cleanedEarly = loadCareer(JSON.stringify(earlySave))!;
  expect(cleanedEarly.annualIntercontinental).toEqual(beforePlayoff!.annualIntercontinental);
  expect(next(cleanedEarly).annualIntercontinental!.stageA2027!.matches).toEqual([playoff]);
  let bracket = openCups(cleanedEarly);
  expect(screen.getByText('Official 2027 match dates are pending.')).toBeVisible();
  expect(Array.from(bracket.querySelectorAll('time')).map(time => time.dateTime)).toEqual([playoffDate, cupDate]);
  expect(within(bracket).getByText(`${playoff.home} vs ${playoff.away}`)).toBeVisible();
  expect(within(bracket).getByText(`${cup.home} vs Winner of the play-off`)).toBeVisible();
  expect(bracket.querySelectorAll('[data-cm-icc-stage-a-result]')).toHaveLength(0);
  cleanup();

  const earlySecond = { ...beforeCup!, annualIntercontinental: { ...beforeCup!.annualIntercontinental, stageA2027: fullStage } };
  const cleanedSecond = loadCareer(JSON.stringify(earlySecond))!;
  expect(cleanedSecond.annualIntercontinental).toEqual(beforeCup!.annualIntercontinental);
  expect(next(cleanedSecond).annualIntercontinental!.stageA2027).toEqual(fullStage);
  bracket = openCups(cleanedSecond);
  expect(bracket.querySelectorAll('[data-cm-icc-stage-a-result]')).toHaveLength(1);
  expect(within(bracket).getByText(`${cup.home} vs ${playoff.winner}`)).toBeVisible();
  cleanup();

  bracket = openCups(career);
  expect(bracket.querySelectorAll('[data-cm-icc-stage-a-result]')).toHaveLength(2);
  expect(within(bracket).getByText('Concacaf qualifier vs CONMEBOL qualifier')).toBeVisible();
  expect(within(bracket).getByText(`Winner of the Derby of the Americas vs ${cup.winner}`)).toBeVisible();
  expect(within(bracket).getByText(`${archive.uefaQualifiers.find(row => row.year === 2027)!.club} vs Winner of the Challenger Cup`)).toBeVisible();
  cleanup();

  const laterOnly = { ...fullStage, matches: [cup] };
  const reversedSave = { ...beforeCup!, annualIntercontinental: { ...beforeCup!.annualIntercontinental, stageA2027: laterOnly } };
  expect(loadCareer(JSON.stringify(reversedSave))!.annualIntercontinental?.stageA2027?.matches).toEqual([playoff]);
  const legacy = { ...career };
  delete legacy.annualIntercontinental;
  expect(loadCareer(JSON.stringify(legacy))!.annualIntercontinental).toBeUndefined();

  while (career.week < career.calendar.length) career = next(career);
  const followingSeason = startNextSeason(finishSeason(career).state);
  expect(JSON.stringify(loadCareer(JSON.stringify(followingSeason))!.annualIntercontinental?.stageA2027)).toBe(JSON.stringify(fullStage));
}, 30000);
