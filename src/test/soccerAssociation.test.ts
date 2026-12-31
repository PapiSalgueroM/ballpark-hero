import { afterEach, expect, it, vi } from 'vitest';
import { keyedRng } from '@/lib/keyedRng';
import {
  advanceProSeason, applyEventChoice, eventLedgerKey, FALLBACK_CLUBS as clubs, firstSeniorPlan,
  generateRandomEvents, getAllEvents,
  initCareer, repairCareer, setFirstSeniorPlan, tournamentForYear, type CareerState,
} from '@/lib/soccerCareerEngine';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { passportOffer } from '@/lib/soccerCareerRealismB';
import { fifaRankOf } from '@/lib/soccerInternational';

afterEach(() => vi.restoreAllMocks());

function prospect(year = 2026, nation = 'Scotland') {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('second passport ' + year));
  const club = clubs.find(c => c.name === 'Chelsea')!;
  const skills = { pace: 88, shooting: 88, passing: 88, dribbling: 88, defending: 88, physical: 88, reflexes: 88 };
  const state = initCareer('Jordan Silva', nation, 'ST', year < 2010 ? '2000s' : '2020-24', skills, 88, year - 3, clubs);
  state.seasons.push({ ...state.seasons[0], year: year - 1, club: club.name, clubCountry: club.country,
    clubTier: club.tier, type: 'playing', apps: 42, leagueApps: 33, rating: 7.7, age: 22, goals: 18 });
  Object.assign(state, { phase: 'playing', age: 22, overall: 88, contractYearsLeft: 4, currentClub: club.name,
    currentClubCountry: club.country, currentClubTier: club.tier, currentClubColor: club.color, currentLeague: club.league });
  return state;
}

function reload(s: CareerState) {
  const decoded = parseSoccerCareerSave(serializeSoccerCareerSave(s, 1));
  if (!isSoccerCareerSave(decoded)) throw Error('Save did not reopen');
  return repairCareer(decoded as CareerState);
}

function pending(s: CareerState): CareerState {
  const cards = getAllEvents(s);
  const offer = cards.find(c => c.id === 452)!;
  expect(offer).toBeDefined();
  return { ...s, phase: 'random_events', pendingEvents: [offer, cards.find(c => c.id !== 452)!] };
}

it.each([2005, 2015, 2026])('lets an uncapped player decide in %i without adding an appearance', year => {
  const stored = reload(pending(prospect(year)));
  const card = stored.pendingEvents[0];
  const nation = card.choices[0].label.replace('Declare for ', '');
  expect(fifaRankOf(nation)).toBeLessThanOrEqual(fifaRankOf('Scotland') - 12);
  expect(card.description).toContain('only offer');
  expect(card.description).toContain('call-up');
  for (const index of [0, 1, 2]) {
    const prior = JSON.stringify(stored);
    const result = reload(applyEventChoice(stored, index, clubs));
    expect(JSON.stringify(stored)).toBe(prior);
    expect(result.nationality).toBe(index === 0 ? nation : 'Scotland');
    expect(result.lifeFlags?.natSwitch).toBe(index + 1);
    expect(result.internationalCareer).toBe(false);
    expect(result.intStats).toEqual(stored.intStats);
    expect(result.seasons).toEqual(stored.seasons);
    expect(result.intStats).toMatchObject({ caps: 0, debutAge: null, debutYear: null });
    expect(result.pendingEvents).toEqual(stored.pendingEvents.slice(1));
    expect(passportOffer(result)).toBeNull();
    expect(firstSeniorPlan({ ...result, phase: 'playing' })?.nation).toBe(result.nationality);
  }
});

it('refreshes an old promise of caps and waits for the actual first call-up', () => {
  const offer = pending(prospect());
  offer.pendingEvents[0].choices[0].consequence = 'Caps +6';
  offer.pendingEvents[0].choices[2].consequence = 'Caps +2';
  const old = reload(offer);
  const card = passportOffer(old, old.pendingEvents[0])!;
  expect(JSON.stringify(card)).not.toMatch(/Caps \+/);
  const accepted = reload(applyEventChoice(old, 0, clubs));
  const ready = { ...accepted, phase: 'playing' as const, pendingEvents: [] };
  expect(ready.intStats.caps).toBe(0);
  const wait = setFirstSeniorPlan(ready, 2026, true);
  expect(firstSeniorPlan(wait)).toMatchObject({ nation: accepted.nationality, deferred: true });
  const season = (state: CareerState) => {
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('intake play 48'));
    return reload(advanceProSeason(state, clubs, true));
  };
  expect(season(wait).intStats.caps).toBe(0);
  const played = season(ready);
  expect(played.intStats.caps).toBeGreaterThan(0);
  expect(played.intStats.caps).toBe(played.seasons.at(-1)!.intApps);
  expect(played.intStats.debutYear).toBe(2026);
});

it('closes expired offers before and after reload without changing the national record', () => {
  const p = pending(prospect());
  const run = vi.fn(p.pendingEvents[0].choices[0].apply);
  p.pendingEvents[0].choices[0].apply = run;
  for (const patch of [
    { intStats: { ...p.intStats, caps: 1 } }, { intStats: { ...p.intStats, debutYear: 2025 } },
    { intStats: { ...p.intStats, isRetired: true } }, { internationalCareer: true },
    { age: 28 }, { nationality: 'Argentina' }, { lifeFlags: { natSwitch: 2 } },
  ]) {
    const changed = { ...p, ...patch };
    for (const held of [changed, reload(changed)]) {
      expect(passportOffer(held, held.pendingEvents[0])).toBeNull();
      const result = applyEventChoice(held, 0, clubs);
      expect(result.nationality).toBe(held.nationality);
      expect(result.intStats).toEqual(held.intStats);
      expect(result.events).toEqual(held.events);
      expect(result.lifeFlags).toEqual(held.lifeFlags);
      expect(result.pendingEvents).toEqual(held.pendingEvents.slice(1));
    }
  }
  expect(run).not.toHaveBeenCalled();
});

it('only replaces a closed offer when drawn and never stamps an unseen story', () => {
  const base = prospect();
  const draw = (playerName: string, caps: number) => {
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('matching summer'));
    const state = { ...base, playerName, intStats: { ...base.intStats, caps } };
    const keys = generateRandomEvents(state).map(eventLedgerKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(Object.keys(state.eventLastFired ?? {}).sort()).toEqual([...keys].sort());
    return keys;
  };
  let replacements = 0;
  for (let i = 0; i < 256; i++) {
    const name = 'Jordan Silva ' + i;
    const before = draw(name, 0);
    const after = draw(name, 1);
    expect(after).not.toContain('452');
    expect(after).toHaveLength(before.length);
    const slot = before.indexOf('452');
    if (slot >= 0) {
      expect(draw(name, 1)).toEqual(after);
      before[slot] = after[slot];
      replacements++;
    }
    expect(after).toEqual(before);
  }
  expect(replacements).toBeGreaterThan(0);
  expect(replacements).toBeLessThan(256);
});

function seniorQueue(id: number) {
  const state = prospect();
  state.internationalCareer = id !== 456;
  state.seasons.at(-1)!.intApps = 12;
  state.intStats = { ...state.intStats, isRetired: id === 456, debutAge: 22, debutYear: 2025, caps: 12 };
  const cards = getAllEvents(state);
  const story = cards.find(e => e.id === id)!;
  expect(story).toBeDefined();
  state.phase = 'random_events';
  state.pendingEvents = [story, cards.find(e => e.id === 1)!];
  return state;
}

it.each([450, 451, 454, 455, 456])('keeps caps and goals tied to matches on all answers to %i', id => {
  const state = seniorQueue(id);
  for (const [index, option] of state.pendingEvents[0].choices.entries()) {
    expect(option.consequence).not.toMatch(/Caps \+/i);
    option.consequence = 'Caps +7';
    const old = vi.fn(option.apply);
    option.apply = old;
    for (const source of [state, reload(state)]) {
      const before = JSON.stringify(source);
      const result = reload(applyEventChoice(source, index, clubs));
      expect(JSON.stringify(source)).toBe(before);
      expect(result.pendingEvents[0].id).toBe(1);
      expect(result.seasons).toEqual(source.seasons);
      expect(result.intStats).toMatchObject({ caps: 12, goals: 0, assists: 0, debutYear: 2025 });
      expect(result.events.length).toBeGreaterThan(source.events.length);
      if (id === 456) {
        const agreed = index === 0 || (index === 2 && result.chanceWheel?.result);
        expect(result.intStats.isRetired).toBe(!agreed);
        expect(result.internationalCareer).toBe(Boolean(agreed));
      }
    }
    expect(old).not.toHaveBeenCalled();
  }
});

it('requires an actual appearance before negotiating the national captaincy', () => {
  const state = prospect();
  state.intStats.isRetired = true;
  const offer = getAllEvents(state).find(e => e.id === 456)!;
  expect(offer.choices).toHaveLength(2);
  const held = reload({ ...state, phase: 'random_events', pendingEvents: [offer, getAllEvents(state)[0]] });
  const next = reload(applyEventChoice(held, 0, clubs));
  expect(next.intStats).toMatchObject({ caps: 0, isRetired: false, isCaptain: false, debutYear: null });
  expect(next.internationalCareer).toBe(false);
  expect(firstSeniorPlan({ ...next, phase: 'playing' })?.nation).toBe('Scotland');
});

it('does not run a saved international decision after retirement, or after a previous return', () => {
  for (const id of [450, 454, 455, 456]) {
    const s = seniorQueue(id);
    s.internationalCareer = id === 456;
    s.intStats.isRetired = !s.internationalCareer;
    const old = vi.fn(s.pendingEvents[0].choices[0].apply);
    s.pendingEvents[0].choices[0].apply = old;
    for (const source of [s, reload(s)]) {
      const next = applyEventChoice(source, 0, clubs);
      expect(next.intStats).toEqual(source.intStats);
      expect(next.events).toEqual(source.events);
      expect(next.pendingEvents[0].id).toBe(1);
    }
    expect(old).not.toHaveBeenCalled();
  }
});

it('offers a response to a real omission once and respects the prior cooldown', () => {
  const state = seniorQueue(454);
  const year = 2026;
  const name = tournamentForYear(state.nationality, year)!.name;
  Object.assign(state.seasons.at(-1)!, { year, tournament: name, tournamentResult: 'Not Selected' });
  state.lastTournament = { year, name, nation: state.nationality, kind: 'World Cup', qualified: true,
    squad: { called: false }, myResult: 'Not Selected' } as CareerState['lastTournament'];
  const first = reload(state);
  const expected = generateRandomEvents(first).filter(e => e.id === 19);
  expect(expected).toHaveLength(1);
  expect(expected[0].description).toContain(name);
  expect(first.eventLastFired?.['19']).toBe(year);
  expect(generateRandomEvents(reload(first)).some(e => e.id === 19)).toBe(false);
  const missed = reload(state);
  missed.seasons.at(-1)!.tournamentResult = 'Did Not Qualify';
  expect(generateRandomEvents(missed).some(e => e.id === 19)).toBe(false);
});

it('does not substitute another country for the one named on the saved card', () => {
  const held = reload(pending(prospect()));
  held.pendingEvents[0].choices[0].label = 'Declare for Atlantis';
  expect(passportOffer(held, held.pendingEvents[0])).toBeNull();
  expect(applyEventChoice(held, 0, clubs).nationality).toBe('Scotland');
});
