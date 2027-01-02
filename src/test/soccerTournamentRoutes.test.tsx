import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { advanceProSeason, canOfferContinentalFinal, FALLBACK_CLUBS, initCareer, repairCareer, simulateUCL,
  type CareerState, type UCLResult } from '@/lib/soccerCareerEngine';
import { parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { clubCupEntry, currentCupClub } from '@/lib/soccerCareerCupEntry';
import { prepareLeagueWorld, recordLeagueWorldSeason } from '@/lib/soccerCareerLeagueWorld';
import { pressRoomView } from '@/lib/soccerCareerPress';
import { pickSquad, runInternationalSummer, spectatorSummer, squadOutlook } from '@/lib/soccerInternationalSquads';
import { toHistoryEntry } from '@/lib/soccerInternational';
import { keyedRng } from '@/lib/keyedRng';
import { soccerProgressReport } from '@/lib/soccerDecisionRecovery';
import { buildReportContext, registerSoccerProgressReport } from '@/lib/reportContext';
import { soccerProgressSummary } from '@/lib/soccerProgressSummary';
import { tournamentReport, tournamentReportSummary } from '@/lib/soccerTournamentReport';
import { LastSummer, OfferCupRoute, TournamentRoutes } from '@/components/soccer-career/TournamentRoutes';
import { ClubCupReport } from '@/components/soccer-career/ClubCupReport';
import { clubCampaign, cupSeason, firstStageCampaign, neutralFinalCampaign, twoLegFinalCampaign } from './fixtures/soccerSeasonCompetitions1173';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function player() {
  const stats = { pace: 78, shooting: 78, passing: 78, dribbling: 78, defending: 78, physical: 78, reflexes: 78 };
  const start = initCareer('Tournament proof', 'England', 'ST', '2020s', stats, 78, 2026, FALLBACK_CLUBS, null, 90, null, null, 'Arsenal');
  return { ...start, phase: 'playing', currentClub: 'Arsenal', currentClubCountry: 'England', currentLeague: 'Premier League',
    currentClubTier: 1, age: 23, contractYearsLeft: 3, seasons: [structuredClone(cupSeason)] } as CareerState;
}

function winner(): CareerState {
  const state = player();
  const run: UCLResult = { ...neutralFinalCampaign, result: 'Winner', cup: 'ucl',
    matches: [{ ...neutralFinalCampaign.matches[0], aggFor: 2, aggAgainst: 0 }] };
  state.seasons[0] = { ...cupSeason, championsLeague: true, clubCupRun: run };
  state.lastUCLResult = structuredClone(run);
  return state;
}

describe('Club cup entry follows the saved club', () => {
  it('protects only the defending club from a failed qualification roll and keeps the draw count for a successful entry', () => {
    const held = winner();
    const prior = player();
    const year = 2028;
    const line = { ...cupSeason, year };
    const random = vi.spyOn(Math, 'random');
    const run = (state: CareerState, roll: number) => {
      random.mockClear().mockImplementation(keyedRng('continental')).mockReturnValueOnce(roll);
      const campaign = simulateUCL(state, line);
      return { campaign, draws: random.mock.calls.length };
    };
    expect(run(prior, 0.99999)).toMatchObject({ campaign: { qualified: false }, draws: 1 });
    expect(run(held, 0.99999).campaign.qualified).toBe(true);
    expect(run(held, 0.15)).toEqual(run(prior, 0.15));
    const transfer = { ...held, currentClub: 'Barcelona', currentClubCountry: 'Spain', currentLeague: 'La Liga' };
    expect(run(transfer, 0.99999).campaign.qualified).toBe(false);
    expect(clubCupEntry(held, 2029, currentCupClub(held)).reason).toBe('draw');
  });

  it('aligns the underdog final, the public promise and the transfer offer without simulating another season', () => {
    const held = { ...winner(), currentClubTier: 3 };
    const before = structuredClone(held);
    vi.spyOn(Math, 'random').mockImplementation(() => { throw Error('forecast consumed a draw'); });
    expect(canOfferContinentalFinal(held)).toBe(true);
    expect(pressRoomView(held).options.map(option => option.id)).toContain('champions-league');
    const { container, rerender } = render(<TournamentRoutes career={held} />);
    expect(container.textContent).toContain('Defending champions');
    expect(container.textContent).toContain('European Championship · 2028');
    rerender(<OfferCupRoute career={held} club={{ ...currentCupClub(held), name: 'Twente', country: 'Netherlands' }} />);
    expect(container.textContent).toContain('No place');
    expect(held).toEqual(before);
  });

  it.each(['season', 'club', 'cup', 'score', 'flag', 'round', 'decision'] as const)('refuses an inconsistent title with a damaged %s', key => {
    const held = winner();
    const row = held.seasons[0], run = row.clubCupRun!, match = run.matches[0];
    if (key === 'season') run.seasonYear = 2026;
    if (key === 'club') run.club = 'Barcelona';
    if (key === 'cup') run.cup = twoLegFinalCampaign.cup;
    if (key === 'score') match.goalsFor = 0;
    if (key === 'flag') row.championsLeague = false;
    if (key === 'round') match.round = 'R16';
    if (key === 'decision') match.decidedBy = 'penalties';
    expect(clubCupEntry(held, 2028, currentCupClub(held)).reason).toBe('draw');
  });

  it('honours recorded top-flight champions only, without treating membership as a league order', () => {
    const held = player();
    prepareLeagueWorld(held, FALLBACK_CLUBS, 2027);
    const row = held.seasons[0];
    Object.assign(row, { leagueTitle: true, leagueFinish: 1, leagueSize: 20 });
    recordLeagueWorldSeason(held, FALLBACK_CLUBS, row);
    const own = currentCupClub(held);
    expect(clubCupEntry(held, 2028, own)).toMatchObject({ status: 'in', reason: 'champions', league: 'Premier League' });
    const other = row.leagueWorld!.members.find(name => name !== row.club)!;
    expect(clubCupEntry(held, 2028, { ...own, name: other }).status).toBe('draw');
    row.leagueWorld!.members.pop();
    expect(clubCupEntry(held, 2028, own).status).toBe('draw');
  });

  it('keeps historical names, separate confederations and ineligible countries', () => {
    const held = winner(), own = currentCupClub(held);
    expect(clubCupEntry(held, 1990, own).competition).toBe('European Cup');
    expect(clubCupEntry(held, 2028, { ...own, country: 'Brazil' })).toMatchObject({ competition: 'Copa Libertadores', status: 'draw' });
    expect(clubCupEntry(held, 2028, { ...own, country: 'Russia' }).reason).toBe('unavailable');
  });
});

describe('Reading saved knockout matches', () => {
  it('keeps the recorded team on both legs, then labels the previous campaign after an injury', () => {
    const career = { ...player(), currentClub: 'Chelsea', lastUCLResult: clubCampaign };
    const { container, rerender } = render(<ClubCupReport career={career} />);
    expect(container.textContent).toContain('Arsenal · 2027-28');
    expect(container.textContent).toContain('2-3 on aggregate');
    expect(container.textContent).not.toContain('Chelsea');
    const injury = { ...cupSeason, year: 2028, club: 'Chelsea', injurySevere: true };
    rerender(<ClubCupReport career={{ ...career, seasons: [...career.seasons, injury] }} />);
    expect(container.textContent).toContain('Previous campaign');
    expect(container.textContent).not.toContain('Chelsea');
  });

  it('reports single-leg shootouts from the original club’s perspective', () => {
    const final: UCLResult = { ...neutralFinalCampaign, matches: [{ ...neutralFinalCampaign.matches[0], goalsAgainst: 2,
      decidedBy: 'penalties', pensFor: 5, pensAgainst: 3 }] };
    const { container } = render(<ClubCupReport career={{ ...player(), currentClub: 'Chelsea', lastUCLResult: final }} />);
    expect(container.textContent).toContain('Arsenal · 5-3 on penalties');
    expect(container.textContent).not.toContain('aggregate');
  });

  it('keeps unanchored campaigns undated and refuses unreadable score rows', () => {
    const old = { ...clubCampaign, club: undefined, seasonYear: undefined };
    const state = { ...player(), currentClub: 'Chelsea', lastUCLResult: old };
    const { container, rerender } = render(<ClubCupReport career={state} />);
    expect(container.textContent).toContain('Your club · Season unrecorded');
    expect(container.textContent).not.toContain('Chelsea');
    rerender(<ClubCupReport career={{ ...state, lastUCLResult: { ...old, firstStage: firstStageCampaign.firstStage } }} />);
    expect(container.textContent).toContain('Arsenal · Season unrecorded');
    rerender(<ClubCupReport career={{ ...state, lastUCLResult: { ...old, matches: null } as unknown as UCLResult }} />);
    expect(container.textContent).toContain('incomplete');
  });

  it('shows a missed draw only for the matching saved season', () => {
    const state = { ...player(), lastUCLResult: { ...clubCampaign, qualified: false, matches: [] } };
    const { container, rerender } = render(<ClubCupReport career={state} />);
    expect(container.textContent).toContain('missed out in simulated qualification');
    rerender(<ClubCupReport career={{ ...state, seasons: [{ ...cupSeason, year: 2028 }] }} />);
    expect(container.textContent).toBe('');
  });
});

describe('International summers away from football', () => {
  it.each([['BANNED', 2030, 'World Cup'], ['PRISON', 2028, 'European Championship']] as const)('runs the summer once during a %s season without giving the player a place', (club, year, name) => {
    const input = player();
    input.seasons[0].year = year - 1;
    if (club === 'BANNED') input.matchFixBanned = 2;
    else input.prisonSeasons = 1;
    input.internationalCareer = true;
    const before = structuredClone(input);
    const played = advanceProSeason(input, FALLBACK_CLUBS);
    expect(input).toEqual(before);
    expect(played.pendingSummary).toMatchObject({ year, club, tournament: name, tournamentResult: null, intApps: 0, worldCup: false });
    expect(played.intStats).toEqual(input.intStats);
    expect(played.pendingTournament).toBeFalsy();
    expect(played.lastTournament?.champion).toBeTruthy();
    expect(played.lastTournament?.bracket.at(-1)?.round).toBe('F');
    expect(played.intlHistory).toHaveLength((input.intlHistory?.length ?? 0) + 1);
    const reloaded = repairCareer(parseSoccerCareerSave(serializeSoccerCareerSave(played, 1)) as CareerState);
    expect(reloaded.intlHistory).toEqual(played.intlHistory);
    expect(reloaded.intlHistory?.at(-1)).toMatchObject({ year, apps: 0, goals: 0, myResult: '' });
    const { container } = render(<LastSummer career={reloaded} />);
    expect(container.textContent).toContain(club === 'BANNED' ? 'serving a ban' : 'in prison');
  });

  it.each([['England', 2030], ['Argentina', 2028], ['Japan', 2027]] as const)('matches an ordinary spectator summer for %s without touching the career stream', (nation, year) => {
    const spy = vi.spyOn(Math, 'random').mockImplementation(keyedRng('tournament'));
    const baseline = runInternationalSummer(nation, year, null);
    spy.mockClear().mockImplementation(() => { throw Error('player stream changed'); });
    expect(spectatorSummer(nation, year, keyedRng('tournament'))).toEqual(baseline);
    expect(spy).not.toHaveBeenCalled();
  });

  it('distinguishes missing qualification from being left out and avoids linking an unrelated squad', () => {
    const playerState = player();
    const summer = spectatorSummer('England', 2030, keyedRng('England'))!;
    const missed = { ...summer, qualified: false, myResult: 'Did Not Qualify', qualifying: { ...summer.qualifying, automatic: false, myPosition: 4, through: 2 } };
    const { container, rerender } = render(<LastSummer career={{ ...playerState, lastTournament: missed, intlHistory: [toHistoryEntry(missed)] }} />);
    expect(container.textContent).toContain('The top 2 advanced');
    const left = { ...summer, qualified: true, myResult: 'Not Selected', squad: { ...summer.squad!, called: false, myRank: 6, places: 5, myScore: 79, cutScore: 81 } };
    const state = { ...playerState, lastTournament: left, intlHistory: [toHistoryEntry(left)] };
    rerender(<LastSummer career={state} />);
    expect(container.textContent).toContain('Ranked 6 for 5');
    rerender(<LastSummer career={{ ...state, lastTournament: { ...left, year: 2026 } }} />);
    expect(container.textContent).toBe('');
  });
});

describe('Selection forecast', () => {
  it.each(['GK', 'CB', 'CDM', 'ST'])('bounds actual selection scores and cutoffs across role, age and captaincy for %s', position => {
    const observed = new Set<string>();
    for (let n = 0; n < 120; n++) {
      const form = { overall: 60 + n % 40, age: 30 + n % 8, position, isCaptain: n % 2 === 0,
        lastRating: 5 + (n % 41) / 10, lastGoals: n % 48 };
      const preview = squadOutlook('England', form);
      const actual = pickSquad('England', form, 2030, keyedRng(position + n));
      observed.add(preview.status);
      expect(actual.places).toBe(preview.places);
      expect(actual.myScore).toBe(Math.round(preview.score));
      expect(actual.cutScore).toBeGreaterThanOrEqual(Math.round(preview.low));
      expect(actual.cutScore).toBeLessThanOrEqual(Math.round(preview.high));
      if (preview.status !== 'close') expect(actual.called).toBe(preview.status === 'above');
    }
    expect(observed).toEqual(new Set(['below', 'close', 'above']));
  });

  it('updates an estimate for the tournament year and resets it without changing the career or drawing a squad', () => {
    const held = { ...player(), internationalCareer: true, age: 32, overall: 78 };
    held.seasons[0].year = 2028;
    held.intStats.isCaptain = true;
    const before = JSON.stringify(held);
    const { container, rerender } = render(<TournamentRoutes career={held} />);
    const summary = container.querySelector('summary')!;
    fireEvent.click(summary);
    expect(container).toHaveTextContent('World Cup · 2030');
    expect(container).toHaveTextContent('Age 34 at selection');
    expect(container).toHaveTextContent('Captain +3.0 · Age -2.5');
    const form = screen.getByRole('slider', { name: 'Trial average rating' });
    const goals = screen.getByRole('slider', { name: 'Trial club goals' });
    const draw = vi.spyOn(Math, 'random');
    fireEvent.change(form, { target: { value: '4.5' } });
    fireEvent.change(goals, { target: { value: '0' } });
    expect(summary).toHaveTextContent('Below the cutoff range');
    fireEvent.change(form, { target: { value: '9' } });
    fireEvent.change(goals, { target: { value: '40' } });
    expect(summary).toHaveTextContent('Above the cutoff range');
    expect(draw).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Reset preview' }));
    expect(form).toHaveValue('7.2');
    expect(goals).toHaveValue('14');
    expect(JSON.stringify(held)).toBe(before);
    rerender(<TournamentRoutes career={{ ...held, intStats: { ...held.intStats, isRetired: true } }} />);
    expect(container.querySelector('summary')).toBeNull();
  });
});

describe('Optional tournament details in the admin queue', () => {
  it.each(['game-report-button', 'footer-report-button'] as const)('limits %s to game outcomes and honours opt-out before reading the career', source => {
    const previous = location.pathname;
    window.history.replaceState(null, '', '/soccer-career');
    const held = winner();
    const summer = spectatorSummer('England', 2030, keyedRng('tournament'))!;
    held.lastTournament = summer;
    held.intlHistory = [toHistoryEntry(summer, false)];
    const before = structuredClone(held);
    const reader = vi.fn(() => soccerProgressReport(held, 'ready', true));
    const dispose = registerSoccerProgressReport(reader);
    try {
      expect(buildReportContext({}, source, false)).not.toHaveProperty('soccerProgress');
      expect(buildReportContext({}, source, true, 'club-manager')).not.toHaveProperty('soccerProgress');
      expect(reader).not.toHaveBeenCalled();
      const context = buildReportContext({}, source, true, 'soccer-career');
      expect(reader).toHaveBeenCalledTimes(1);
      expect(context.contextTruncated).toBe(false);
      expect(context.soccerProgress).toMatchObject({ tournaments: {
        cup: 'winner', legs: 1, goals: 1, summer: 'unavailable', summerYear: 2030,
      } });
      expect(JSON.stringify(context)).not.toMatch(/Arsenal|Barcelona|England|Tournament proof|seed|opponent/);
      expect(soccerProgressSummary('soccer-career', context)?.details).toContain('Club won · 1 knockout leg · 1 cup goal');
      expect(soccerProgressSummary('soccer-career', context)?.details).toContain('International 2030 · Outside the international squad');
      expect(held).toEqual(before);
    } finally {
      dispose();
      window.history.replaceState(null, '', previous);
    }
  });

  it('does not forward names or unrecognised results, attach a previous campaign to the wrong year or accept unknown labels', () => {
    const held = winner();
    held.lastUCLResult!.result = 'private text';
    delete held.seasons[0].clubCupRun;
    expect(tournamentReport(held)).toEqual({ tournaments: { cup: 'missing', legs: 1, goals: 1 } });
    held.seasons[0].year++;
    expect(tournamentReport(held)).toEqual({});
    expect(tournamentReportSummary({ cup: '__proto__', goals: 1, summer: 'constructor', summerYear: 2029 })).toEqual([]);
    expect(tournamentReportSummary({ cup: 'winner', goals: 'private text', legs: 1000, summer: 'unused', summerYear: -1 })).toEqual(['Continental cup · Club won']);
  });
});
