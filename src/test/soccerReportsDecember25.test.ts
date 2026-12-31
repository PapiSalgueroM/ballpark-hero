import { afterEach, expect, it, vi } from 'vitest';
import {
  acceptOffer, advanceProSeason, advanceYouthYear, applyRehabChoice, calculateLegacy, dismissRivalryEvent,
  FALLBACK_CLUBS as clubs, SOCCER_RIVALRY_EVENTS, initCareer, manualRetire, repairCareer, type CareerState, type RivalPlayer, type SeasonRecord,
} from '@/lib/soccerCareerEngine';
import { parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { keyedRng } from '@/lib/keyedRng';
import { clubKeyOf } from '@/lib/soccerCareerLeagueWorld';

afterEach(() => vi.restoreAllMocks());

function start() {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('dec25'));
  const skills = { pace: 99, shooting: 99, passing: 99, dribbling: 99, defending: 99, physical: 99, reflexes: 99 };
  const youth = initCareer('Nico Cruz', 'Spain', 'ST', '2005-09', skills, 99, 2032, clubs, null, 99, null, null, 'Barcelona');
  const ready = advanceYouthYear(youth, clubs, true);
  return acceptOffer(ready, ready.pendingOffers.find(o => o.isHomegrown)!);
}

function retire(wins: number) {
  const seasons = Array.from({ length: 24 }, (_, i) => ({
    type: 'playing', club: 'Barcelona', year: 2026 + i, age: 16 + i,
    apps: 40, goals: 35, assists: 12, cleanSheets: 9, rating: 8.7,
    leagueTitle: true, domesticCup: true, championsLeague: i < 5,
    ballonDor: i < wins, ballonDorRank: i < wins ? 1 : 2,
  } as SeasonRecord));
  return manualRetire({ ...start(), seasons, age: 39, overall: 83, startingOverall: 99, peakOverall: 99 });
}
it('recognises 20 different Ballon d’Or wins at 39 and repairs a saved ceremony once', () => {
  const s = retire(20);
  expect(s.legacy).toMatchObject({ tier: 'GOAT', score: 100 });
  expect(s.legacy!.breakdown).toContainEqual({ label: "Ballon d'Or record (20 wins)", points: 16 });
  const old = { ...s, phase: 'retirement_ceremony' as const, legacy: retire(3).legacy };
  expect(old.legacy!.score).toBe(84);
  const restored = repairCareer(structuredClone(old));
  expect(restored.legacy).toEqual(s.legacy);
  expect(repairCareer(structuredClone(restored)).legacy).toEqual(s.legacy);
  const retired = repairCareer({ ...old, phase: 'retired' as const, postRetirementChoice: 'retire' as const });
  expect(retired.phase).toBe('retired');
  expect(retired.legacy).toEqual(s.legacy);
  expect(restored.seasons).toEqual(old.seasons);
  expect(restored.overall).toBe(83);
});

it('keeps the climb and excludes duplicate seasons, academy honours and runners-up', () => {
  const s = retire(15);
  expect(s.legacy!.score).toBe(90);
  expect(retire(16).legacy!.score).toBe(92);
  expect(retire(19).legacy!.score).toBe(98);
  const row = s.seasons[14];
  for (const change of [{ year: row.year - 1 }, { type: 'youth' as const }, { ballonDorRank: 2 }]) {
    const seasons = s.seasons.map((v, i) => i === 14 ? { ...v, ...change } : v);
    expect(calculateLegacy({ ...s, seasons }).score).toBe(84);
  }
});

const rival: RivalPlayer = {
  name: 'Tom Torres', nationality: 'Argentina', position: 'ST', club: 'River Plate', clubTier: 1,
  overall: 94, careerGoals: 110, careerAssists: 40, careerApps: 170, leagueTitles: 2,
  championsLeagues: 2, worldCups: 0, ballonDors: 0, intCaps: 20, intGoals: 12, marketValue: 70, age: 23, retired: false,
};
const stale = { id: 107, title: 'Rival Wins Champions League', description: 'You were eliminated in the semis.',
  consequence: 'Morale -5', emoji: '⭐' };

it('dismisses a stale River Plate card on an old save without a morale penalty or a free boost', () => {
  const s: CareerState = { ...start(), rival, rivalCreated: true, phase: 'rivalry_event', pendingRivalryEvent: stale };
  const title = SOCCER_RIVALRY_EVENTS.find(e => e.id === 107)!;
  expect(title.when(s, rival)).toBe(false);
  const fixed = repairCareer(structuredClone(s));
  expect(fixed.pendingRivalryEvent?.description).not.toMatch(/semis|wins the Champions League/);
  const next = dismissRivalryEvent(fixed, clubs);
  expect(next.phase).not.toBe('rivalry_event');
  expect(next.pendingRivalryEvent).toBeNull();
  expect(next.morale).toBe(s.morale);
  expect(next.statBoostNextSeason).toEqual(s.statBoostNextSeason);
  expect(next.rival?.championsLeagues).toBe(2);
  expect(repairCareer({ ...s, phase: 'season_summary' }).pendingRivalryEvent).toBeNull();
});

it('awards the actual world winner once and never awards River Plate a European title', () => {
  const s = start();
  let wins = 0, river = 0;
  for (let i = 0; i < 36; i++) {
    vi.mocked(Math.random).mockImplementation(keyedRng('river|' + i));
    const club = i % 2 ? 'Real Madrid' : 'River Plate';
    const opening = advanceProSeason({ ...structuredClone(s), phone: { ...s.phone!, seed: 100 + i },
      rival: { ...rival, club }, rivalCreated: true }, clubs, true);
    const played = opening.phase === 'rehab_choice' ? applyRehabChoice(opening, 1, clubs) : opening;
    if (opening.phase === 'rehab_choice') {
      expect(played.rival?.championsLeagues).toBe(2);
      expect(played.pendingRivalryEvent).toBeNull();
      expect(played.seasons.at(-1)?.injurySevere).toBe(true);
      continue;
    }
    const last = played.rival!.lastSeason!;
    const world = played.phone!.world!;
    expect(world, `${i} ${played.phase}`).toBeTruthy();
    const won = clubKeyOf(world.ucl) === clubKeyOf(last.club);
    if (last.club === 'River Plate') { river++; expect(won).toBe(false); }
    expect(played.rival!.championsLeagues).toBe(2 + Number(won));
    expect(!!last.championsLeague).toBe(won);
    if (played.pendingRivalryEvent?.id === 107) expect(won).toBe(true);
    if (!won || last.club === played.currentClub) continue;
    wins++;
    const title = SOCCER_RIVALRY_EVENTS.find(e => e.id === 107)!;
    expect(title.when(played, played.rival!)).toBe(true);
    const forged = { ...rival, lastSeason: { ...last, club: rival.club } };
    expect(title.when({ ...played, phone: { ...played.phone!, world: { ...world, ucl: rival.club } } }, forged)).toBe(false);
    const saved = repairCareer({ ...played, phase: 'rivalry_event', pendingRivalryEvent: stale });
    expect(saved.pendingRivalryEvent?.description).toContain(last.club);
    expect(saved.pendingRivalryEvent?.description).not.toContain('semis');
    const later = repairCareer({ ...saved, phase: 'playing', phone: { ...played.phone!, world: { ...world, year: world.year + 1 } } });
    expect(later.pendingRivalryEvent).toBeNull();
  }
  expect(river).toBeGreaterThan(10);
  expect(wins).toBeGreaterThan(0);
});

it.each([7, 10])('keeps a former Ajax season and Spain vs Argentina honest after reload, draw %i', i => {
  const s = start();
  vi.mocked(Math.random).mockImplementation(keyedRng('river|' + i));
  const played = advanceProSeason({
    ...s, phone: { ...s.phone!, seed: 100 + i }, internationalCareer: true,
    rival: { ...rival, standoutSeason: { year: 2033, club: 'Ajax' } }, rivalCreated: true,
  }, clubs, true);
  expect(played.rival?.club).toBe('River Plate');
  expect(played.rival?.championsLeagues).toBe(2);
  const raw = serializeSoccerCareerSave({ ...played, phase: 'rivalry_event' }, 1);
  const saved = repairCareer(parseSoccerCareerSave(raw) as CareerState);
  const card = saved.pendingRivalryEvent!;
  expect(card.description).not.toMatch(/Champions League|national team|semis/);
  const next = dismissRivalryEvent(saved, clubs);
  expect(next.pendingRivalryEvent).toBeNull();
  expect(next.lastRivalryEventId).toBe(card.id);
  expect(next.rival?.championsLeagues).toBe(2);
  if (i === 7) {
    expect(card.id).toBe(119);
    expect(card.description).toContain('Ajax');
    expect(next.morale).toBe(saved.morale - 5);
    expect(next.statBoostNextSeason.physical).toBe(1);
  } else {
    expect(card).toMatchObject({ id: 106, fanVote: true });
    expect(next.events).toContain('You won the fan vote!');
    expect(next.morale).toBe(saved.morale + 5);
    expect(next.statBoostNextSeason.physical).toBeUndefined();
  }
});
