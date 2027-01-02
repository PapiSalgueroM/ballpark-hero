import { expect, it } from 'vitest';
import type { CareerState, SeasonRecord } from '@/lib/soccerCareerEngine';
import { answerSoccerPress, pressRoomView } from '@/lib/soccerCareerPress';
import {
  acceptCoachPromiseRepair, chooseProgramme, coachPromiseRepairView, settleSoccerProgramme,
} from '@/lib/soccerCareerProgramme';

function season(year: number, patch: Partial<SeasonRecord> = {}): SeasonRecord {
  return { year, age: year - 2002, type: 'playing', club: 'Sevilla', clubCountry: 'Spain', clubTier: 2,
    apps: 29, leagueApps: 25, goals: 7, assists: 5, cleanSheets: 0, yellowCards: 5, redCards: 0, rating: 7.1,
    injury: null, injuryWeeks: 0, injurySevere: false, leagueTitle: false, domesticCup: false,
    championsLeague: false, worldCup: false, ballonDor: false, ballonDorRank: null, intApps: 0, intGoals: 0,
    intAssists: 0, intRating: 0, tournament: null, tournamentResult: null, ...patch };
}

function promise(patch: Partial<SeasonRecord> = {}) {
  const player = { playerName: 'Alex', position: 'ST', age: 23, currentClub: 'Sevilla', currentClubCountry: 'Spain',
    currentLeague: 'La Liga', currentClubTier: 2, contractYearsLeft: 3, phase: 'playing', retired: false,
    seasons: [season(2025)], morale: 50, popularity: 50, events: [], pendingOffers: [], transferSituation: null } as CareerState;
  const state = chooseProgramme(player, 'promise', 'starter');
  const row = season(2026, patch);
  state.seasons.push(row);
  settleSoccerProgramme(state, row);
  return state;
}

function windowAfterMiss() {
  const state = promise();
  state.phase = 'transfer_window';
  state.transferSituation = { type: 'no_interest' };
  expect(coachPromiseRepairView(state)?.status).toBe('available');
  return state;
}

it.each([{ leagueSuspensions: 1 }, { suspensionMatches: 2 }, { suspensionMatches: 2, leagueSuspensions: 1 }])(
  'excuses a missed appearance target and records the press evidence for %j', patch => {
    const state = promise(patch);
    expect(state.seasons.at(-1)?.programme?.promise).toBe('excused');
    expect(state.morale).toBe(50);
    expect(pressRoomView(state)).toMatchObject({ eligible: true, topic: 'discipline' });
    const answered = answerSoccerPress(state, 'accountable');
    expect(pressRoomView(JSON.parse(JSON.stringify(answered))).history[0].topic).toBe('discipline');
  },
);

it('keeps fulfilled targets and higher-priority press topics even when the player missed a league game', () => {
  const state = promise({ leagueApps: 26, leagueSuspensions: 1, leagueTitle: true });
  expect(state.seasons.at(-1)?.programme?.promise).toBe('met');
  expect(state.morale).toBe(53);
  expect(pressRoomView(state).topic).toBe('league_champion');
  expect(pressRoomView(promise({ redCards: 1 })).topic).toBe('discipline');
});

it.each([0, -1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '1', null])(
  'requires positive recorded counts and refuses uncertain past availability for %s', value => {
    for (const field of ['leagueSuspensions', 'suspensionMatches'] as const) {
      const state = promise({ [field]: value });
      expect(state.seasons.at(-1)?.programme?.promise).toBe('broken');
      expect(state.morale).toBe(45);
      expect(pressRoomView(state).topic).toBe('normal');
      state.phase = 'transfer_window';
      state.transferSituation = { type: 'no_interest' };
      expect(coachPromiseRepairView(state)?.status).toBe(value === 0 ? 'available' : undefined);
    }
  },
);

it('blocks a contradictory broken-promise receipt after a league suspension appears in the old record', () => {
  const state = windowAfterMiss();
  state.seasons.at(-1)!.leagueSuspensions = 1;
  expect(coachPromiseRepairView(state)).toBeNull();
  expect(acceptCoachPromiseRepair(state)).toBe(state);
});

it.each([[17, 'excused', 'suspension'], [18, 'repaired', undefined]] as const)(
  'checks the revised target before excusing a league suspension at %i appearances', (leagueApps, status, reason) => {
    const state = acceptCoachPromiseRepair(windowAfterMiss());
    state.phase = 'playing';
    state.transferSituation = null;
    const row = season(2027, { leagueApps, leagueSuspensions: 1 });
    state.seasons.push(row);
    settleSoccerProgramme(state, row);
    const saved = JSON.stringify(state);
    const report = coachPromiseRepairView(JSON.parse(saved));
    expect(report).toMatchObject({ status, reviewAppearances: leagueApps });
    expect(report?.reason).toBe(reason);
    settleSoccerProgramme(state, row);
    expect(JSON.stringify(state)).toBe(saved);
  },
);
