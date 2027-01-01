import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  acceptOffer, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear, applyEventChoice, applyRehabChoice, canOfferContinentalFinal,
  canRecoverPendingContinentalFinal, dismissAppealResult, dismissBallonDor, dismissDebut, dismissMoralDilemma,
  dismissNewspaper, dismissRivalryEvent, dismissSocialMediaPhase, dismissSummary, dismissWorldCup, FALLBACK_CLUBS,
  getCareerTotals, initCareer, playedLeagueChampionsLeagueEntry, readCareerPlayedLeague, readContinentalFinalKick,
  readPendingContinentalFinal, readPendingPlayedLeague, repairCareer, resolvePendingContinentalFinal, simulateUCL, stayAtClub, type CareerState,
} from '@/lib/soccerCareerEngine';
import { readProvisional } from '@/lib/soccerProvisionalSquad';
import { previewContinentalFinal } from '@/lib/soccerCareerContinentalShootout';
import { clubCupEntry, currentCupClub } from '@/lib/soccerCareerCupEntry';
import { pressRoomView } from '@/lib/soccerCareerPress';
import { playedLeagueView } from '@/lib/soccerCareerPlayedLeague';
import { recordedClubGoals } from '@/lib/soccerCareerClubGoals';
import { readCupRun } from '@/lib/soccerCareerCup';
import { archiveLastCup, cupRecording } from '@/lib/soccerCareerCupArchive';
import { recordedCupTotals } from '@/lib/soccerCareerCupPlayback';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';

const clubs = FALLBACK_CLUBS;
const finalSeed = 1388345438;
const last = (career: CareerState) => career.seasons.at(-1)!;
let opening: CareerState;

function seeded<T>(seed: number, run: () => T, time = Date.parse('2026-10-31T12:00:00Z')) {
  const tape: number[] = [];
  const clock = vi.spyOn(Date, 'now').mockReturnValue(time);
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    tape.push(seed);
    return seed / 4294967296;
  });
  try { return { result: run(), tape }; }
  finally { random.mockRestore(); clock.mockRestore(); }
}

function reload(career: CareerState): CareerState {
  const saved = parseSoccerCareerSave(serializeSoccerCareerSave(career, 1));
  expect(isSoccerCareerSave(saved)).toBe(true);
  return repairCareer(saved as CareerState);
}

function stayAtArsenal(annual: CareerState, seed: number): CareerState {
  const handlers: Partial<Record<CareerState['phase'], (state: CareerState) => CareerState>> = {
    newspaper: dismissNewspaper, season_summary: state => dismissSummary(state, clubs),
    ballon_dor: state => dismissBallonDor(state, clubs), world_cup: state => dismissWorldCup(state, clubs),
    international_debut: state => dismissDebut(state, clubs), transfer_window: stayAtClub,
    social_media_action: state => dismissSocialMediaPhase(state, clubs), moral_dilemma: state => dismissMoralDilemma(state, clubs),
    random_events: state => applyEventChoice(state, -1, clubs), rivalry_event: state => dismissRivalryEvent(state, clubs),
    red_card_appeal_result: state => dismissAppealResult(state, clubs), rehab_choice: state => applyRehabChoice(state, 0, clubs),
  };
  return seeded(seed, () => {
    let state = reload(annual);
    for (let step = 0; step < 15 && state.phase !== 'playing'; step++) {
      const progress = handlers[state.phase];
      expect(progress, `Continue from ${state.phase}`).toBeDefined();
      state = progress!(state);
    }
    expect(state).toMatchObject({ phase: 'playing', currentClub: 'Arsenal' });
    return state;
  }).result;
}

beforeAll(() => {
  const overall = 67;
  const stats = { pace: overall, shooting: overall, passing: overall, dribbling: overall, defending: overall, physical: overall, reflexes: overall };
  const academy = seeded(2311597295, () => initCareer('Cup Route Proof', 'England', 'ST', '2020s', stats,
    overall, 2026, clubs, null, 88), 1793000000000).result;
  const window = seeded(12309, () => advanceYouthYear(academy, clubs), 1793000000000).result;
  const offer = window.pendingOffers.find(item => item.isHomegrown)!;
  expect(offer.club.name).toBe('Arsenal');
  opening = seeded(12310, () => acceptOffer(window, offer), 1793000000000).result;
  for (const seed of [1274149178, 1274149771, 1274150364]) {
    const annual = seeded(seed, () => advanceProSeason(reload(opening), clubs)).result;
    opening = stayAtArsenal(annual, seed + 2);
  }
  expect(last(opening)).toMatchObject({ year: 2030, club: 'Arsenal' });
  expect(canOfferContinentalFinal(opening)).toBe(true);
});

const playToFinal = () => seeded(finalSeed, () => advanceProSeason(reload(opening), clubs, true, false, true)).result;

it('retains the earlier England squad through a saved European final and the 2032 summer', () => {
  const annual = seeded(finalSeed, () => advanceProSeason(reload(opening), clubs)).result;
  const next = stayAtArsenal(annual, finalSeed + 2);
  const held = seeded(298, () => advanceProSeason(reload(next), clubs, true, false, true)).result;
  expect(held.phase).toBe('continental_final');
  const early = held.pendingContinentalFinal!.draft.provisional!;
  expect(early).toMatchObject({ v: 1, nation: 'England', year: 2032, position: 'ST', selection: { myRank: 6 } });
  const finish = (state: CareerState) => seeded(301, () =>
    resolvePendingContinentalFinal(state, clubs, readPendingContinentalFinal(state)!.id, 'fast'));
  const direct = finish(held);
  const saved = finish(reload(held));
  expect(saved.tape).toEqual(direct.tape);
  expect(JSON.stringify(saved.result)).toBe(JSON.stringify(direct.result));
  const summary = reload(dismissNewspaper(saved.result));
  expect(summary.phase).toBe('season_summary');
  expect(summary.pendingTournament?.provisional).toEqual(early);
  expect(readProvisional(summary.pendingTournament)?.call).toEqual(early.selection);
  expect(summary.lastTournament?.provisional).toBeUndefined();
});

it('resumes the keeper decision from a saved career and carries its receipt through season review', () => {
  const rating = 76;
  const skills = { pace: rating, shooting: rating, passing: rating, dribbling: rating, defending: rating, physical: rating, reflexes: rating };
  const youth = seeded(2311597295, () => initCareer('League Keeper', 'England', 'GK', '2020s', skills, rating, 2026, clubs, null, 88)).result;
  const offers = seeded(12309, () => advanceYouthYear(youth, clubs)).result;
  const offer = offers.pendingOffers.find(item => item.club.league === 'Premier League')!;
  expect(offer).toBeDefined();
  const pro = seeded(12310, () => acceptOffer(offers, offer)).result;
  const active = seeded(finalSeed, () => advanceProSeason(reload(pro), clubs, true, false, false, true)).result;
  const held = reload(advanceCareerPlayedLeague(active, clubs, { kind: 'next-decision' }));
  const moment = readPendingPlayedLeague(held)!.defensePending!;
  expect(moment).toMatchObject({ role: 'keeper' });
  const downgraded = reload(held);
  downgraded.pendingPlayedLeague!.ledger.version = 1;
  delete downgraded.pendingPlayedLeague!.ledger.pending;
  expect(readPendingPlayedLeague(downgraded)).toBeNull();
  const choice = { kind: 'defense' as const, id: moment.id, choice: 'guard-cutback' as const };
  const decided = reload(advanceCareerPlayedLeague(held, clubs, choice));
  expect(advanceCareerPlayedLeague(decided, clubs, choice)).toBe(decided);
  let state = decided;
  for (let i = 0; i < 10; i++) {
    state = advanceCareerPlayedLeague(state, clubs, { kind: 'next-decision' });
    const view = readPendingPlayedLeague(state)!;
    if (view.defensePending) state = advanceCareerPlayedLeague(state, clubs, { kind: 'defense', id: view.defensePending.id, choice: 'fast' });
    else if (view.tiebreak) state = advanceCareerPlayedLeague(state, clubs, { kind: 'tiebreak', id: view.tiebreak.id });
    else break;
  }
  const final = readPendingPlayedLeague(state)!;
  expect(final.state).toBe('finished');
  const season = reload(seeded(19, () => advanceCareerPlayedLeague(state, clubs, { kind: 'finish' })).result);
  const record = last(season);
  expect(season.playedLeagueCareer).toBe(true);
  expect(record.leagueApps).toBe(final.stats.apps);
  expect(record.cleanSheets).toBe(active.pendingPlayedLeague!.baseline.otherSheets + final.stats.cleanSheets);
  const archived = playedLeagueView(readCareerPlayedLeague(record)!)!;
  expect(archived).toEqual(final);
  const fixture = archived.rounds[moment.round - 1].matches.find(m => m.defense);
  expect(fixture?.defense).toMatchObject({ id: moment.id, choice: choice.choice, role: 'keeper' });
  expect(archived.table.find(row => row.club === archived.club)?.place).toBe(record.leagueFinish);
});

it('carries a late goal from its league fixture into the archive and the following Champions League field', () => {
  const active = seeded(finalSeed, () => advanceProSeason(reload({ ...opening, playerName: 'League Proof 26' }), clubs, true, false, false, true)).result;
  expect(active.phase).toBe('played_league');
  expect(readPendingPlayedLeague(active)).toMatchObject({ roundsPlayed: 0, totalRounds: 38 });
  const held = reload(advanceCareerPlayedLeague(active, clubs, { kind: 'next-decision' }));
  const decision = readPendingPlayedLeague(held)?.pending;
  expect(decision).toMatchObject({ round: 34, minute: 82, score: [1, 1], opponent: 'Tottenham' });
  expect(advanceProSeason(held, clubs, true)).toBe(held);
  expect(advanceCareerPlayedLeague(held, clubs, { kind: 'goal', id: 'a previous season', choice: 'left' })).toBe(held);
  const damaged = reload(held);
  damaged.pendingPlayedLeague!.season.goals++;
  expect(readPendingPlayedLeague(damaged)).toBeNull();
  expect(advanceCareerPlayedLeague(damaged, clubs, { kind: 'goal', id: decision!.id, choice: 'left' })).toBe(damaged);
  const outcomes = (['right', 'left'] as const).map(choice => {
    const decided = advanceCareerPlayedLeague(reload(held), clubs, { kind: 'goal', id: decision!.id, choice });
    const closed = advanceCareerPlayedLeague(decided, clubs, { kind: 'next-decision' });
    const final = readPendingPlayedLeague(closed)!;
    expect(final.rounds.flatMap(round => round.matches).filter(match => match.homeGoals !== null)).toHaveLength(380);
    expect(advanceCareerPlayedLeague(closed, clubs, { kind: 'goal', id: decision!.id, choice })).toBe(closed);
    const settled = reload(seeded(19, () => advanceCareerPlayedLeague(reload(closed), clubs, { kind: 'finish' })).result);
    const row = last(settled);
    expect(settled.playedLeagueCareer).toBe(true);
    expect(settled.seasons).toHaveLength(opening.seasons.length + 1);
    expect(playedLeagueView(readCareerPlayedLeague(row)!)).toEqual(final);
    expect(row.leagueApps).toBe(final.stats.apps);
    expect(row.leagueWorld?.champion).toBe(final.table[0].club);
    expect(row.leagueWorld?.movements?.map(move => move.club)).toEqual(final.table.slice(-3).map(entry => entry.club));
    expect(settled.phone?.world?.leagues['Premier League']).toBe(row.leagueWorld?.champion);
    const derby = row.derbies?.find(match => match.rival === 'Tottenham')?.meetings.find(match => !match.home);
    expect([derby?.gf, derby?.ga]).toEqual(final.receipt?.finalScore);
    const year = row.year + 1;
    const next = seeded(1, () => simulateUCL(settled, { ...row, year })).result;
    expect(next.qualified).toBe(playedLeagueChampionsLeagueEntry(settled, year));
    const active = { ...settled, phase: 'playing' as const };
    expect(clubCupEntry(active, year, currentCupClub(active))).toMatchObject({
      reason: 'table', rank: row.leagueFinish, status: next.qualified ? 'in' : 'out',
    });
    expect(canOfferContinentalFinal(active)).toBe(next.qualified);
    expect(pressRoomView(active).options.some(option => option.id === 'champions-league')).toBe(next.qualified);
    const fourth = final.table[3].club;
    expect(clubCupEntry(active, year, { ...currentCupClub(active), name: fourth, tier: 3 })).toMatchObject({ status: 'in', rank: 4 });
    expect(clubCupEntry(active, year, { ...currentCupClub(active), name: final.table[4].club })).toMatchObject({ status: 'out', rank: 5 });
    return [final.receipt?.finalScore, row.leagueFinish, row.goals, next.qualified];
  });
  expect(outcomes).toEqual([[[2, 1], 4, 20, true], [[1, 1], 5, 19, false]]);
});

it('combines verified league and European goals without changing the archived match or season', () => {
  const { result } = seeded(3, () => {
    const stats = { pace: 79, shooting: 79, passing: 79, dribbling: 79, defending: 79, physical: 79, reflexes: 79 };
    const academy = initCareer('Goal consistency witness', 'England', 'CB', '2026', stats, 79, 2026, clubs, null, 86, null, null, 'Arsenal');
    const offers = advanceYouthYear(academy, clubs, true);
    const offer = offers.pendingOffers.find(item => item.isHomegrown)!;
    let career = advanceProSeason(acceptOffer(offers, offer), clubs, true, false, false, true);
    const prior = career.seasons;
    for (let step = 0; step < 12; step++) {
      const view = readPendingPlayedLeague(career)!;
      if (view.state === 'finished') {
        return { career: advanceCareerPlayedLeague(career, clubs, { kind: 'finish' }), prior, leagueGoals: view.stats.goals };
      }
      if (view.pending) career = advanceCareerPlayedLeague(career, clubs, { kind: 'goal', id: view.pending.id, choice: 'fast' });
      else if (view.defensePending) career = advanceCareerPlayedLeague(career, clubs, { kind: 'defense', id: view.defensePending.id, choice: 'fast' });
      else if (view.tiebreak) career = advanceCareerPlayedLeague(career, clubs, { kind: 'tiebreak', id: view.tiebreak.id });
      else career = advanceCareerPlayedLeague(career, clubs, { kind: 'next-decision' });
    }
    throw new Error('Seeded Premier League season did not finish');
  });
  const career = reload(result.career);
  const season = last(career);
  expect(season).toMatchObject({ goals: 5, clubCupRun: { playerGoals: 3 } });
  expect(result.leagueGoals).toBe(4);
  expect(playedLeagueView(readCareerPlayedLeague(season)!)).toMatchObject({ stats: { goals: 4 } });
  expect(career.seasons.slice(0, -1)).toEqual(result.prior);
  const before = serializeSoccerCareerSave(career, 1);
  const draws = vi.spyOn(Math, 'random');
  try {
    expect(recordedClubGoals(career, season)).toBe(7);
    expect(recordedClubGoals(career, { ...season, playedLeagueStrengthSeal: 'damaged' })).toBe(5);
    expect(serializeSoccerCareerSave(career, 1)).toBe(before);
    expect(draws).not.toHaveBeenCalled();
  } finally { draws.mockRestore(); }
});

it('moves the club to the Championship only if its completed table puts it in the bottom three', () => {
  const club = clubs.find(item => item.name === 'Portsmouth')!;
  const active = seeded(finalSeed, () => {
    const prospect = acceptOffer(reload({ ...opening, playerName: 'League Proof 35' }), { club, contractYears: 3, wage: 14000, transferFee: 4 });
    return advanceProSeason(prospect, clubs, true, false, false, true);
  }).result;
  const held = reload(advanceCareerPlayedLeague(active, clubs, { kind: 'next-decision' }));
  const moment = readPendingPlayedLeague(held)?.pending;
  expect(moment).toMatchObject({ round: 35, minute: 82, score: [0, 0], opponent: 'Brighton' });
  for (const [choice, place, division] of [['left', 16, 'Premier League'], ['right', 18, 'Championship']] as const) {
    const decided = advanceCareerPlayedLeague(reload(held), clubs, { kind: 'goal', id: moment!.id, choice });
    const closed = advanceCareerPlayedLeague(decided, clubs, { kind: 'next-decision' });
    const result = reload(seeded(19, () => advanceCareerPlayedLeague(closed, clubs, { kind: 'finish' })).result);
    expect(last(result).leagueFinish).toBe(place);
    expect(result.currentLeague).toBe(division);
    expect(result.leagueWorld?.leagues[division]).toContain('Portsmouth');
    expect(last(result).leagueWorld?.movement?.kind).toBe(place > 17 ? 'relegated' : undefined);
  }
});

describe('Soccer Career continental final shootout', () => {
  it('keeps the established compact save on a retirement offer before play starts', () => {
    const prior = reload(opening);
    const skills = { pace: 65, shooting: 65, passing: 65, dribbling: 65, defending: 65, physical: 65, reflexes: 65 };
    const veteran = { ...prior, ...skills, overall: 65, age: 33, retirementSuggested: false };
    const compact = archiveLastCup(veteran.seasons);
    expect(compact.at(-1)?.cupRun).toHaveProperty('roundsV1');
    for (const retirementSuggested of [false, true]) {
      const offer = seeded(1, () => advanceProSeason({ ...veteran, retirementSuggested }, clubs)).result;
      expect(offer.phase).toBe('retirement_suggestion');
      expect(reload(offer).seasons).toEqual(compact);
    }
    expect(last(veteran).cupRun).toHaveProperty('moments');
  });

  it('keeps the full prior cup until settlement and still accepts an already packed checkpoint', () => {
    const held = reload(playToFinal());
    const original = JSON.stringify(held);
    const prior = last(opening);
    expect(prior.cupRun).toHaveProperty('moments');
    expect(last(held).cupRun).toEqual(prior.cupRun);
    const earlier = reload({ ...held, seasons: archiveLastCup(held.seasons) });
    expect(last(earlier).cupRun).toHaveProperty('roundsV1');
    const finish = (state: CareerState) => seeded(8109, () =>
      resolvePendingContinentalFinal(state, clubs, readPendingContinentalFinal(state)!.id, 'right'));
    const current = finish(held);
    const legacy = finish(earlier);
    expect(current.tape).toEqual(legacy.tape);
    expect(JSON.stringify(current.result)).toBe(JSON.stringify(legacy.result));
    expect(JSON.stringify(held)).toBe(original);
    const archived = reload(current.result).seasons.at(-2)!;
    expect(archived.cupRun).toHaveProperty('roundsV1');
    expect(recordedCupTotals(archived)).toEqual(recordedCupTotals(prior));
    expect(readCupRun(archived)).toEqual(readCupRun(prior));
    expect(cupRecording(archived, readCupRun(archived)!)).toEqual(cupRecording(prior, readCupRun(prior)!));
  });

  it('holds one genuine fifth kick, reloads it unchanged, and Fast follows the exact usual season tape', () => {
    const fast = seeded(finalSeed, () => advanceProSeason(reload(opening), clubs, true));
    const skipped = seeded(finalSeed, () => {
      const hold = advanceProSeason(reload(opening), clubs, true, false, true);
      expect(hold.phase).toBe('continental_final');
      expect(hold.seasons).toEqual(opening.seasons);
      expect(hold.age).toBe(opening.age + 1);
      expect(canOfferContinentalFinal(hold)).toBe(false);
      const loaded = reload(hold);
      const preview = readPendingContinentalFinal(loaded)!;
      expect(preview).toEqual(readPendingContinentalFinal(hold));
      expect(preview).toMatchObject({
        year: 2031, club: 'Arsenal', opponent: 'Napoli', round: 5,
        scoreAt90: [2, 2], scoreAfterExtraTime: [2, 2], penaltiesBefore: [3, 3],
      });
      expect(preview).not.toHaveProperty('keeperRead');
      expect(advanceProSeason(loaded, clubs, true, false, true)).toBe(loaded);
      return resolvePendingContinentalFinal(loaded, clubs, preview.id, 'fast');
    });
    expect(skipped.tape).toEqual(fast.tape);
    expect(JSON.stringify(skipped.result)).toBe(JSON.stringify(fast.result));
    expect(last(skipped.result).clubCupRun?.matches.at(-1)).toMatchObject({ won: true, pensFor: 4, pensAgainst: 3 });
    expect(readContinentalFinalKick(last(skipped.result))).toBeNull();
  });

  it('settles both winners from one draft and uses the same winner in the cabinet, phone and season record', () => {
    const held = playToFinal();
    const before = JSON.stringify(held);
    const preview = readPendingContinentalFinal(held)!;
    const settle = (choice: 'left' | 'right', seed: number) => seeded(seed,
      () => resolvePendingContinentalFinal(reload(held), clubs, preview.id, choice)).result;
    const win = settle('right', 8109);
    const loss = settle('left', 8109);
    expect(JSON.stringify(held)).toBe(before);
    const initialTrophies = getCareerTotals(opening.seasons).championsLeagues;
    for (const [result, direction, champion, pens] of [
      [win, 'right', 'Arsenal', [4, 3]], [loss, 'left', 'Napoli', [7, 8]],
    ] as const) {
      const row = last(result);
      const won = champion === 'Arsenal';
      expect(result.seasons).toHaveLength(opening.seasons.length + 1);
      expect(result.age).toBe(held.age);
      expect(result.contractYearsLeft).toBe(held.contractYearsLeft);
      expect(result.pendingContinentalFinal).toBeUndefined();
      expect(result.phone?.world).toMatchObject({ year: 2031, ucl: champion });
      expect(row).toMatchObject({ year: 2031, club: 'Arsenal', championsLeague: won });
      expect(result.events).toContain(won ? '⭐ Won the Champions League!' : '⭐ Reached the Champions League Final');
      expect(result.pendingSummary?.clubCupRun).toEqual(row.clubCupRun);
      expect(result.lastUCLResult).toEqual(row.clubCupRun);
      expect(getCareerTotals(result.seasons).championsLeagues).toBe(initialTrophies + Number(won));
      expect(readContinentalFinalKick(last(reload(result)))).toMatchObject({ choice: direction, won, penalties: pens, scored: won });
      expect(row.clubCupRun?.matches.at(-1)).toMatchObject({ goalsFor: 2, goalsAgainst: 2, playerGoals: 1, won });
      const next = reload(result);
      const defending = { ...next, currentClub: champion, currentClubCountry: won ? 'England' : 'Italy', currentLeague: won ? 'Premier League' : 'Serie A' };
      expect(clubCupEntry(defending, 2032, currentCupClub(defending))).toMatchObject({ status: 'in', reason: 'holders' });
      expect(clubCupEntry(next, 2032, currentCupClub(next)).reason === 'holders').toBe(won);
      expect(seeded(1, () => simulateUCL({ ...defending, currentClubTier: 3 }, { ...row, year: 2032, club: champion })).result.qualified).toBe(true);
      last(next).clubCupRun!.finalKick!.scored = !won;
      expect(clubCupEntry(next, 2032, currentCupClub(defending)).reason).not.toBe('holders');
      expect(resolvePendingContinentalFinal(result, clubs, preview.id, direction)).toBe(result);
    }
    expect([last(win).apps, last(win).leagueApps, last(win).goals]).toEqual([last(loss).apps, last(loss).leagueApps, last(loss).goals]);
    expect(readContinentalFinalKick(last(settle('left', 31040)))).toEqual(readContinentalFinalKick(last(loss)));
  });

  it('refuses a stale choice, unsupported edition or damaged checkpoint and verifies the saved receipt', () => {
    const held = playToFinal();
    const preview = readPendingContinentalFinal(held)!;
    expect(resolvePendingContinentalFinal(held, clubs, 'old-final', 'left')).toBe(held);
    const wrongDisplay = reload(held);
    wrongDisplay.pendingContinentalFinal!.id = 'old-final';
    expect(readPendingContinentalFinal(wrongDisplay)).toBeNull();
    expect(canRecoverPendingContinentalFinal(wrongDisplay)).toBe(true);
    expect(resolvePendingContinentalFinal(wrongDisplay, clubs, null, 'left')).toBe(wrongDisplay);
    expect(seeded(900, () => resolvePendingContinentalFinal(wrongDisplay, clubs, null, 'fast')).result.phase).not.toBe('continental_final');

    const damaged = reload(held);
    damaged.pendingContinentalFinal!.draft.season.goals += 10;
    expect(canRecoverPendingContinentalFinal(damaged)).toBe(false);
    expect(resolvePendingContinentalFinal(damaged, clubs, null, 'fast')).toBe(damaged);
    const future = reload(held);
    Object.assign(future.pendingContinentalFinal!, { version: 2, futureData: 'kept' });
    const opaque = reload(future);
    expect(opaque.pendingContinentalFinal).toEqual(future.pendingContinentalFinal);
    expect(readPendingContinentalFinal(opaque)).toBeNull();
    expect(resolvePendingContinentalFinal(opaque, clubs, null, 'fast')).toBe(opaque);
    const campaign = held.pendingContinentalFinal!.campaign;
    expect(previewContinentalFinal({ ...campaign, cup: 'libertadores' }, preview.year, preview.club, 0)).toBeNull();
    expect(previewContinentalFinal({ ...campaign, matches: campaign.matches.slice(0, -1) }, preview.year, preview.club, 0)).toBeNull();
    const settled = seeded(8109, () => resolvePendingContinentalFinal(held, clubs, preview.id, 'right')).result;
    const fake = last(reload(settled));
    fake.clubCupRun!.finalKick!.scored = false;
    expect(readContinentalFinalKick(fake)).toBeNull();
  });
});
