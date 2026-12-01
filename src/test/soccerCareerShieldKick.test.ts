import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  acceptOffer, advanceProSeason, advanceYouthYear, applyEventChoice, applyRehabChoice, canRecoverPendingShieldKick, dismissAppealResult, dismissBallonDor,
  dismissDebut, dismissMoralDilemma, dismissNewspaper, dismissRivalryEvent, dismissSocialMediaPhase, dismissSummary,
  dismissWorldCup, FALLBACK_CLUBS, initCareer, readPendingShieldKick, repairCareer, resolvePendingShieldKick, stayAtClub,
  type CareerState,
} from '@/lib/soccerCareerEngine';
import { communityShieldAnnualStats, countCommunityShields, readCommunityShield, type ShieldKickDirection } from '@/lib/soccerCareerExtraCups';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';

const clubs = FALLBACK_CLUBS;
const shieldSeed = 1274150957;
const fixedTime = Date.parse('2026-10-31T12:00:00Z');
const latest = (career: CareerState) => career.seasons.at(-1)!;

function seeded<T>(seed: number, run: () => T, now = fixedTime) {
  const tape: number[] = [];
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    tape.push(seed);
    return seed / 4294967296;
  });
  try { return { result: run(), tape }; }
  finally { random.mockRestore(); clock.mockRestore(); }
}

function reload(career: CareerState) {
  const saved = parseSoccerCareerSave(serializeSoccerCareerSave(career, 1));
  expect(isSoccerCareerSave(saved)).toBe(true);
  return repairCareer(saved as CareerState);
}

function stayThroughAnnualScreens(annual: CareerState, seed: number): CareerState {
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

const saves = new Map<number, CareerState>();
const opening = (year = 2031) => reload(saves.get(year)!);

beforeAll(() => {
  const overall = 67;
  const stats = { pace: overall, shooting: overall, passing: overall, dribbling: overall, defending: overall, physical: overall, reflexes: overall };
  const academy = seeded(2311597295, () => initCareer('Cup Route Proof', 'England', 'ST', '2020s', stats,
    overall, 2026, clubs, null, 88), 1793000000000).result;
  const window = seeded(12309, () => advanceYouthYear(academy, clubs), 1793000000000).result;
  const offer = window.pendingOffers.find(item => item.isHomegrown)!;
  expect(offer.club.name).toBe('Arsenal');
  let career = seeded(12310, () => acceptOffer(window, offer), 1793000000000).result;
  const seasonSeeds = [1274149178, 1274149771, 1274150364, shieldSeed];
  for (const [index, seed] of seasonSeeds.entries()) {
    const year = 2028 + index;
    saves.set(year, reload(career));
    const annual = seeded(seed, () => advanceProSeason(reload(career), clubs)).result;
    expect(latest(annual)).toMatchObject({ year, club: 'Arsenal', type: 'playing' });
    if (year === 2030) expect(latest(annual).domesticCup).toBe(true);
    career = stayThroughAnnualScreens(annual, seed + 2);
  }
  saves.set(2032, reload(career));
  expect(opening()).toMatchObject({
    currentClub: 'Arsenal', position: 'ST', overall: 75,
    extraCupQualification: {
      eventYear: 2031, qualifyingYear: 2030, leagueWinner: 'Newcastle', cupWinner: 'Arsenal',
      proof: { league: { kind: 'league-world-close' }, cup: { kind: 'validated-player-fa-cup' } },
    },
  });
}, 20000);

function finish(choice: 'covered' | 'open' | 'centre' | 'fast', inSeasonRatings = false) {
  return seeded(shieldSeed, () => {
    const before = opening();
    const pending = advanceProSeason(before, clubs, inSeasonRatings, true);
    expect(pending.phase).toBe('shield_kick');
    expect(pending.seasons).toEqual(before.seasons);
    const loaded = reload(pending);
    const preview = readPendingShieldKick(loaded)!;
    expect(preview).toEqual(readPendingShieldKick(pending));
    expect(preview).toMatchObject({
      eventYear: 2031, club: 'Arsenal', opponent: 'Newcastle', side: 1, round: 5, score: [0, 0], penaltiesBefore: [4, 3],
    });
    expect(preview).not.toHaveProperty('keeperRead');
    const direction = choice === 'covered' ? preview.keeperLean
      : choice === 'open' ? preview.keeperLean === 'left' ? 'right' : 'left'
      : choice;
    const result = resolvePendingShieldKick(loaded, clubs, preview.id, direction);
    expect(readPendingShieldKick(result)).toBeNull();
    expect(latest(result).year).toBe(2031);
    return { result, preview, direction };
  });
}

describe('Soccer Career Community Shield kick', () => {
  it('replays the naturally qualified 2031 Arsenal opening under the existing fast rules', () => {
    const a = seeded(shieldSeed, () => advanceProSeason(opening(), clubs));
    const b = seeded(shieldSeed, () => advanceProSeason(opening(), clubs, false));
    expect(a).toEqual(b);
    const row = latest(a.result);
    const match = readCommunityShield(row)!;
    expect(match).toMatchObject({
      eventYear: 2031, minutes: 90, score: [0, 0], decidedBy: 'penalties', penalties: [4, 5], winner: 'Arsenal',
      player: { selected: true, apps: 1, goals: 0, assists: 0, rating: 6.5, title: true },
    });
    expect(countCommunityShields(a.result.seasons)).toBe(2);
    expect(communityShieldAnnualStats(row)).not.toBeNull();
  });

  it.each([false, true])('uses the exact fast path after a saved prompt is skipped with season ratings %s', inSeasonRatings => {
    const playedFast = seeded(shieldSeed, () => advanceProSeason(opening(), clubs, inSeasonRatings));
    const skipped = finish('fast', inSeasonRatings);
    expect(skipped.tape).toEqual(playedFast.tape);
    expect(skipped.result.result).toEqual(playedFast.result);
    expect(readCommunityShield(latest(skipped.result.result))).not.toHaveProperty('playerKick');
  });

  it('keeps the morale at the original season press when the phone has already lowered it', () => {
    const atPress = () => ({ ...opening(), morale: 60 });
    const fast = seeded(shieldSeed, () => advanceProSeason(atPress(), clubs));
    const resumed = seeded(shieldSeed, () => {
      const pending = advanceProSeason(atPress(), clubs, false, true);
      expect(pending.morale).toBe(57);
      expect(pending.pendingShieldKick?.moraleAtPress).toBe(60);
      const loaded = reload(pending);
      return resolvePendingShieldKick(loaded, clubs, readPendingShieldKick(loaded)!.id, 'fast');
    });
    expect(resumed).toEqual(fast);
  });

  it('changes the real Shield winner on the fifth kick while all ninety-minute and annual statistics hold', () => {
    const fast = seeded(shieldSeed, () => advanceProSeason(opening(), clubs));
    const farSide = finish('open'), covered = finish('covered'), centre = finish('centre');
    const normal = latest(reload(fast.result));
    const { extraCups: ordinaryShield, ...ordinaryAnnual } = normal;
    expect(ordinaryShield).toHaveLength(1);
    for (const { result, tape } of [farSide, covered, centre]) {
      expect(tape).toEqual(fast.tape);
      const saved = latest(reload(result.result));
      const match = readCommunityShield(saved)!;
      const won = result.direction !== result.preview.keeperLean;
      expect(match).toMatchObject({
        score: [0, 0], minutes: 90, decidedBy: 'penalties', penalties: won ? [4, 5] : [4, 3],
        winner: won ? 'Arsenal' : 'Newcastle',
        player: { selected: true, apps: 1, goals: 0, assists: 0, cleanSheets: 0, rating: 6.5, title: won },
        playerKick: { version: 1, direction: result.direction, keeperLean: result.preview.keeperLean, keeperRead: result.preview.keeperLean,
          side: 1, round: 5, penaltiesBefore: [4, 3], scored: won },
      });
      const { extraCups, ...withoutChosenShield } = saved;
      expect(extraCups).toHaveLength(1);
      expect(withoutChosenShield).toEqual(ordinaryAnnual);
      expect(communityShieldAnnualStats(saved)).toEqual(communityShieldAnnualStats(normal));
      expect(countCommunityShields(result.result.seasons)).toBe(won ? 2 : 1);
    }
  });

  it('leaves wrong identities, invalid directions and repeated callbacks inert', () => {
    const pending = seeded(shieldSeed, () => advanceProSeason(opening(), clubs, false, true)).result;
    const loaded = reload(pending);
    const preview = readPendingShieldKick(loaded)!;
    const badId = seeded(shieldSeed, () => resolvePendingShieldKick(loaded, clubs, preview.id + '-other', 'left'));
    const badDirection = seeded(shieldSeed, () => resolvePendingShieldKick(
      loaded, clubs, preview.id, 'top-corner' as ShieldKickDirection,
    ));
    expect(badId).toEqual({ result: loaded, tape: [] });
    expect(badDirection).toEqual({ result: loaded, tape: [] });
    expect(seeded(shieldSeed, () => advanceProSeason(loaded, clubs))).toEqual({ result: loaded, tape: [] });
    const chosen = finish('open').result;
    const settled = reload(chosen.result);
    const repeated = seeded(shieldSeed, () => resolvePendingShieldKick(settled, clubs, chosen.preview.id, 'right'));
    expect(repeated).toEqual({ result: settled, tape: [] });
    expect(settled.seasons.filter(row => row.year === 2031)).toHaveLength(1);
    expect(countCommunityShields(settled.seasons)).toBe(2);
  });

  it('allows a damaged known prompt to resume fast explicitly and preserves opaque future prompts', () => {
    const ordinary = seeded(shieldSeed, () => advanceProSeason(opening(), clubs));
    const recovered = seeded(shieldSeed, () => {
      const pending = advanceProSeason(opening(), clubs, false, true);
      const id = readPendingShieldKick(pending)!.id;
      pending.pendingShieldKick!.id += '-broken';
      const damaged = reload(pending);
      expect(readPendingShieldKick(damaged)).toBeNull();
      expect(canRecoverPendingShieldKick(damaged)).toBe(true);
      expect(resolvePendingShieldKick(damaged, clubs, id, 'fast')).toBe(damaged);
      expect(resolvePendingShieldKick(damaged, clubs, null, 'left')).toBe(damaged);
      return resolvePendingShieldKick(damaged, clubs, null, 'fast');
    });
    expect(recovered).toEqual(ordinary);

    const pending = seeded(shieldSeed, () => advanceProSeason(opening(), clubs, false, true)).result;
    const known = pending.pendingShieldKick!;
    const opaque = { ...known, version: 99, future: { held: true } };
    Object.assign(pending, { pendingShieldKick: opaque });
    const loaded = reload(pending);
    expect(loaded.pendingShieldKick).toEqual(opaque);
    expect(readPendingShieldKick(loaded)).toBeNull();
    expect(canRecoverPendingShieldKick(loaded)).toBe(false);
    expect(seeded(shieldSeed, () => resolvePendingShieldKick(loaded, clubs, null, 'fast'))).toEqual({ result: loaded, tape: [] });
    expect(seeded(shieldSeed, () => resolvePendingShieldKick(loaded, clubs, known.id, 'right'))).toEqual({ result: loaded, tape: [] });
    expect(loaded.pendingShieldKick).toEqual(opaque);
  });

  it('rejects forged keeper, kick prefix and final shootout evidence without damaging the real save', () => {
    const settled = finish('open').result.result;
    const real = readCommunityShield(latest(reload(settled)))!;
    expect(real.playerKick).toBeDefined();
    for (const change of [
      { keeperRead: 'centre' }, { penaltiesBefore: [3, 3] }, { scored: false }, { round: 4 }, { version: 99 },
    ]) {
      const changed = latest(reload(settled));
      Object.assign(changed.extraCups![0].playerKick!, change);
      expect(readCommunityShield(changed)).toBeNull();
    }
    const alternateTally = latest(reload(settled));
    alternateTally.extraCups![0].penalties = [3, 5];
    expect(readCommunityShield(alternateTally)).toBeNull();
    expect(readCommunityShield(latest(reload(settled)))).toEqual(real);
  });

  it.each([2028, 2029, 2030, 2031, 2032])('leaves ordinary play intact when no selected fifth kick is legal in %s', year => {
    const seed = 1274149178 + (year - 2028) * 593;
    const before = opening(year);
    if (year === 2031) before.pendingSuspensionMatches = 1;
    const fast = seeded(seed, () => advanceProSeason(reload(before), clubs));
    const asked = seeded(seed, () => advanceProSeason(reload(before), clubs, false, true));
    expect(asked).toEqual(fast);
    expect(readPendingShieldKick(asked.result)).toBeNull();
    const match = readCommunityShield(latest(asked.result));
    if (year === 2028) expect(match).toBeNull();
    if (year === 2029) expect(match?.player.selected).toBe(false);
    if (year === 2030) expect(match?.decidedBy).toBe('normal-time');
    if (year === 2031) expect(match?.player).toMatchObject({ selected: false, reason: 'pending-generic-suspension' });
    if (year === 2032) expect(match).toMatchObject({ score: [1, 1], penalties: [1, 3], player: { selected: true } });
  });
});
