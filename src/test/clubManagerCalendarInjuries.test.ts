import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDays, daysBetween, isoDate } from '@/lib/calDate';
import {
  finishSeason, fixtureFor, isAvailable, loadCareer, loanOutPlayer, playNextEntry, recallLoanedPlayer, resumeMatch, startCareer,
  startNextSeason, withUpcomingMatchAvailability, type CareerState, type StartCareerOptions,
} from '@/lib/clubManager';
import { entryDatesOf, kickoffOf } from '@/lib/clubManagerCalendar';
import { modelMatchInjury, readMatchInjury } from '@/lib/clubManagerInjuries';
import { injuryDurationMultiplier } from '@/lib/clubManagerFacilities';
import { keyedRng } from '@/lib/keyedRng';

const availability = 'premier-league-availability-2026-v1';
const options = { premierLeagueAvailability: availability } as StartCareerOptions;

afterEach(() => vi.restoreAllMocks());

function start(settings?: StartCareerOptions, club = 'Everton') {
  vi.spyOn(Date, 'now').mockReturnValue(1793800800000);
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('calendar-injury-start'));
  return startCareer(club, 'now', undefined, undefined, undefined, undefined, settings);
}

function kick(career: CareerState, seed: string) {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng(seed));
  const result = playNextEntry(career);
  expect(result.kind).toBe('halftime');
  expect(result.live).toBeDefined();
  return result.state;
}

function reload(career: CareerState) {
  const loaded = loadCareer(JSON.stringify(career));
  expect(loaded).not.toBeNull();
  return loaded!;
}

function player(career: CareerState, id: string) {
  const found = career.squad.find(p => p.id === id);
  expect(found).toBeDefined();
  return found!;
}

describe('Club Manager Premier League calendar injuries', () => {
  it('retains all four day ranges and applies medical upgrades within the sampled range', () => {
    const date = { y: 2028, m: 2, d: 29 };
    const career = start(options);
    const upgraded = { ...career, facilities: { ...career.facilities!, medical: 10 } };
    const outcomes = [
      { roll: 0.1, low: 1, high: 7 }, { roll: 0.4, low: 8, high: 28 },
      { roll: 0.7, low: 29, high: 89 }, { roll: 0.98, low: 90, high: 190 },
    ];
    for (const { roll, low, high } of outcomes) {
      const sample = (multiplier: number) => {
        const draws = [roll, 0.999, 0.999];
        return modelMatchInjury(date, () => draws.shift()!, multiplier).matchInjury;
      };
      const base = sample(1);
      const improved = sample(injuryDurationMultiplier(upgraded));
      expect(base.days).toBe(high);
      expect(improved.days).toBeGreaterThanOrEqual(low);
      expect(improved.days).toBeLessThan(base.days);
      expect(readMatchInjury(improved)).toEqual(addDays(date, improved.days + 1));
    }
  });

  it('pins the new edition through a real match injury and preserves the event on live reload', () => {
    const career = start(options);
    expect(career.premierLeagueAvailability).toBe(availability);
    let played = kick(career, 'dated-injury-0');
    for (let seed = 1; !played.live?.h1Injuries?.length && seed <= 30; seed += 1) {
      played = kick(career, `dated-injury-${seed}`);
    }
    expect(played.live?.premierLeagueAvailability).toBe(availability);
    const first = played.live!.h1Injuries![0];
    const onset = entryDatesOf(played)[played.live!.week];
    expect(first.matchInjury?.injuredOn).toBe(isoDate(onset));
    expect(first.matchInjury?.days).toBeGreaterThan(0);
    expect(first.matchInjury?.returnDate).toBe(isoDate(addDays(onset, first.matchInjury!.days + 1)));
    const resumed = reload(played);
    expect(resumed.live?.premierLeagueAvailability).toBe(availability);
    expect(resumed.live?.h1Injuries).toEqual(played.live?.h1Injuries);
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('dated-injury-settlement'));
    const result = resumeMatch(resumed);
    expect(result.report?.detail?.injuries).toContainEqual(first);
    expect(player(result.state, first.id!).matchInjury).toEqual(first.matchInjury);
    expect(player(result.state, first.id!).injuryWeeks).toBe(first.weeks);
    expect(isAvailable(player(result.state, first.id!))).toBe(false);
  });

  it('keeps a short event through the whistle and a midweek game, then clears it at the next kickoff', () => {
    const career = start(options);
    const league = career.calendar.filter(entry => entry.type === 'league');
    career.calendar = [league[0], { ...league[1], night: { k: 'uel', n: 0 } }, league[2]];
    const [firstDate, midweek, next] = entryDatesOf(career);
    const gap = daysBetween(firstDate, midweek);
    const returnDate = isoDate(addDays(midweek, 1));
    expect(gap).toBeGreaterThan(0);
    expect(daysBetween(midweek, next)).toBeGreaterThanOrEqual(1);
    const open = kick(career, 'short-match');
    const victim = open.live!.startXi[0];
    const matchInjury = { injuredOn: isoDate(firstDate), returnDate, days: gap };
    open.live!.h1Injuries = [{ id: victim, name: player(open, victim).name, minute: 45, weeks: Math.ceil((gap + 1) / 7), matchInjury }];
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('short-match-settled'));
    const first = resumeMatch(open);
    expect(player(first.state, victim)).toMatchObject({ matchInjury, injuryWeeks: Math.ceil((gap + 1) / 7) });
    const night = kick(reload(first.state), 'short-night');
    expect(isAvailable(player(night, victim))).toBe(false);
    expect(night.live!.startXi).not.toContain(victim);
    const settled = resumeMatch(night);
    expect(player(settled.state, victim)).toMatchObject({ matchInjury, injuryWeeks: 1 });
    const preview = withUpcomingMatchAvailability(settled.state);
    expect(isAvailable(player(preview, victim))).toBe(true);
    expect(isAvailable(player(settled.state, victim))).toBe(false);
    const cleared = kick(reload(settled.state), 'short-cleared');
    expect(player(cleared, victim).matchInjury).toBeUndefined();
    expect(isAvailable(player(cleared, victim))).toBe(true);
  });

  it('carries a long injury across loan recall and summer using the same return date', () => {
    const career = start(options);
    const victim = career.squad.filter(p => !p.isYouth && !p.loanFrom && p.position !== 'GK').sort((a, b) => a.age - b.age)[0];
    const ownMedicalRecord = { injuredOn: '2027-05-12', returnDate: '2027-10-10', days: 150 };
    const last = entryDatesOf(career).at(-1)!;
    career.week = career.calendar.length;
    victim.matchInjury = ownMedicalRecord;
    victim.injuryWeeks = 22;
    victim.contractYears = 6;
    const next = startNextSeason(reload(finishSeason(career).state));
    expect(next.premierLeagueAvailability).toBe(availability);
    expect(player(next, victim.id).matchInjury).toEqual(ownMedicalRecord);
    expect(isAvailable(player(next, victim.id))).toBe(false);
    expect(daysBetween(last, kickoffOf(next))).toBeGreaterThan(0);
    const loaned = loanOutPlayer(next, victim.id, 'Leeds United', undefined, 'straight');
    expect(loaned?.loanedOut?.find(row => row.player.id === victim.id)?.player.matchInjury).toEqual(ownMedicalRecord);
    const returned = recallLoanedPlayer(reload(loaned!), victim.id);
    expect(player(returned!, victim.id).matchInjury).toEqual(ownMedicalRecord);
    expect(isAvailable(player(returned!, victim.id))).toBe(false);
  });

  it('leaves an unmarked career, ordinary week injury and other leagues on legacy rules', () => {
    const old = start();
    const victim = old.squad.at(-1)!;
    victim.injuryWeeks = 3;
    const open = kick(reload(old), 'legacy-weeks');
    expect(open.live?.premierLeagueAvailability).toBeUndefined();
    const done = resumeMatch(open);
    expect(player(done.state, victim.id)).toMatchObject({ injuryWeeks: 2 });
    expect(done.report?.detail?.injuries.every(injury => injury.matchInjury === undefined)).toBe(true);
    expect(start(options, 'Real Madrid').premierLeagueAvailability).toBeUndefined();
    const marked = start(options);
    marked.week = marked.calendar.findIndex(entry => fixtureFor(marked, entry)?.competition === 'cup');
    expect(marked.week).toBeGreaterThanOrEqual(0);
    expect(kick(marked, 'cup-week-rules').live?.premierLeagueAvailability).toBeUndefined();
  });
});
