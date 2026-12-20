import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  acceptOffer, advanceProSeason, canRecoverPendingShieldKick, FALLBACK_CLUBS as clubs, getCareerTotals, initCareer,
  openingKickCompetition, readPendingShieldKick, repairCareer, resolvePendingShieldKick, type CareerState,
} from '@/lib/soccerCareerEngine';
import {
  captureCommunityShield, captureGermanSupercup, communityShieldSeasonStats, countGermanSupercups, openingCupShootout,
  playCommunityShield, readGermanSupercup, type ShieldKickDirection,
} from '@/lib/soccerCareerExtraCups';
import { savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';
import { parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { ShieldKickCard, ShieldKickOffer, ShieldKickReview } from '@/components/soccer-career/ShieldKickCard';
import SeasonCompetitionPanel from '@/components/soccer-career/SeasonCompetitionPanel';

function seeded<T>(seed: number, work: () => T) {
  const draws: number[] = [];
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1793000000000);
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    draws.push(seed);
    return seed / 4294967296;
  });
  try { return { outcome: work(), draws }; }
  finally { random.mockRestore(); clock.mockRestore(); }
}

// Synthetic qualification tables. Both cup editions are present but the
// player can represent only one club, even after a reload.
function opening(seed = 12): CareerState {
  const stats = { pace: 92, shooting: 92, passing: 92, defending: 92, physical: 92, reflexes: 92, dribbling: 92 };
  const club = clubs.find(c => c.name === 'Bayern Munich')!;
  const signed = seeded(123, () => {
    const initial = initCareer('Ari Sommer', 'Germany', 'ST', '2020s', stats, 92, 2026, clubs, null, 95);
    return acceptOffer(initial, { club, contractYears: 5, wage: 300000, transferFee: 0 });
  }).outcome;
  const season = { qualifyingYear: 2026, worldYear: 2026, seed, cupSource: 'phone-world' as const };
  const germanOrder = [club.name, 'Dortmund', ...Array.from({ length: 16 }, (_, i) => 'Demo club ' + i)];
  const englishOrder = ['Arsenal', 'Newcastle', ...Array.from({ length: 18 }, (_, i) => 'Demo UK club ' + i)];
  return { ...signed, phase: 'playing', age: 23, rival: null, competitiveAwards: true,
    germanSupercupQualification: captureGermanSupercup({ ...season, germanOrder, leagueWinner: club.name, cupWinner: 'Dortmund' })!,
    extraCupQualification: captureCommunityShield({ ...season, englishOrder, leagueWinner: 'Arsenal', cupWinner: 'Newcastle' })! };
}

const reload = (career: CareerState) => repairCareer(parseSoccerCareerSave(serializeSoccerCareerSave(career, 1)) as CareerState);
const start = (career: CareerState) => advanceProSeason(structuredClone(career), clubs, true, true);
const finish = (career: CareerState, direction: ShieldKickDirection | 'fast') => seeded(54321, () => {
  const pending = reload(start(career));
  const preview = readPendingShieldKick(pending)!;
  return resolvePendingShieldKick(pending, clubs, preview.id, direction);
});

describe('Opening cup shootouts', () => {
  it('resumes a German fifth kick, skips it with full simulation parity and never rewrites an English match', () => {
    const career = opening();
    expect(openingKickCompetition(career)).toBe('german-supercup');
    const pending = seeded(54321, () => start(career)).outcome;
    const held = readPendingShieldKick(pending);
    expect(held).toMatchObject({ competition: 'german-supercup', club: 'Bayern Munich', opponent: 'Dortmund',
      side: 0, keeperLean: 'right', score: [1, 1], penaltiesBefore: [4, 3] });
    expect(readPendingShieldKick(reload(pending))).toEqual(held);
    expect(pending.seasons).toEqual(career.seasons);
    expect(advanceProSeason(pending, clubs)).toBe(pending);
    const auto = seeded(54321, () => advanceProSeason(structuredClone(career), clubs, true));
    expect(finish(career, 'fast')).toEqual(auto);
    expect(auto.outcome.seasons.at(-1)!.extraCups?.[0].player.selected).toBe(false);
  });

  it('changes the winner, trophy and ballot on the same stream without a career goal for the kick', () => {
    const career = opening();
    const hit = finish(career, 'left'), miss = finish(career, 'right');
    const win = reload(hit.outcome), loss = reload(miss.outcome);
    const a = win.seasons.at(-1)!, b = loss.seasons.at(-1)!;
    expect(hit.draws).toEqual(miss.draws);
    expect(readGermanSupercup(a)).toMatchObject({ playerKick: { scored: true }, penalties: [5, 3], winner: 'Bayern Munich' });
    expect(readGermanSupercup(b)).toMatchObject({ playerKick: { scored: false }, penalties: [7, 8], winner: 'Dortmund' });
    expect([countGermanSupercups(win.seasons), countGermanSupercups(loss.seasons)]).toEqual([1, 0]);
    expect(win.pendingBallonDor!.vote!.trophies).toContain('Supercup');
    expect(loss.pendingBallonDor!.vote!.trophies).not.toContain('Supercup');
    expect(win.pendingBallonDor!.playerPoints).toBe(loss.pendingBallonDor!.playerPoints + 1);
    expect(getCareerTotals(win.seasons).goals).toBe(getCareerTotals(loss.seasons).goals);
    expect([a.goals, a.assists, a.apps, a.rating, a.extraCups]).toEqual([b.goals, b.assists, b.apps, b.rating, b.extraCups]);
    expect(resolvePendingShieldKick(win, clubs, 'old', 'right')).toBe(win);
    const damaged = structuredClone(a);
    damaged.germanSupercup!.playerKick!.scored = false;
    expect(readGermanSupercup(damaged)).toBeNull();
    expect(openingCupShootout(damaged, 'german-supercup')).toBeNull();
    expect(countGermanSupercups([damaged])).toBe(0);
  });

  it('protects unavailable players, stale IDs, damaged choices and unknown saved competitions', () => {
    const career = opening();
    expect(openingKickCompetition({ ...career, pendingSuspensionMatches: 1 })).toBeNull();
    expect(openingKickCompetition({ ...career, currentClub: 'Another club' })).toBeNull();
    const pending = seeded(54321, () => reload(start(career))).outcome;
    expect(resolvePendingShieldKick(pending, clubs, 'shield-kick|another', 'left')).toBe(pending);
    const broken = structuredClone(pending);
    broken.pendingShieldKick!.id += '-bad';
    expect(readPendingShieldKick(broken)).toBeNull();
    expect(resolvePendingShieldKick(broken, clubs, null, 'right')).toBe(broken);
    const recovered = seeded(123, () => resolvePendingShieldKick(broken, clubs, null, 'fast')).outcome;
    expect(recovered.seasons).toHaveLength(career.seasons.length + 1);
    expect(recovered.seasons.at(-1)?.germanSupercup?.playerKick).toBeUndefined();
    Object.assign(broken.pendingShieldKick!, { competition: 'future' });
    expect(canRecoverPendingShieldKick(reload(broken))).toBe(false);
    expect(resolvePendingShieldKick(broken, clubs, null, 'fast')).toBe(broken);
  });
});

describe('Shootout review', () => {
  it('shows the German choice, calls the pending decision and replays the signed kick once', () => {
    const career = opening();
    const preview = readPendingShieldKick(seeded(54321, () => start(career)).outcome)!;
    const begin = vi.fn(), resolve = vi.fn();
    const view = render(<ShieldKickOffer german onStart={begin} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play the Supercup' }));
    expect(begin).toHaveBeenCalledOnce();
    view.rerender(<ShieldKickCard preview={preview} canRecover disabled={false} onResolve={resolve} />);
    expect(screen.getByText('German Supercup')).toBeVisible();
    const take = screen.getByRole('button', { name: 'Take the kick' });
    expect(take).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Aim left' }));
    fireEvent.click(take);
    expect(resolve).toHaveBeenCalledExactlyOnceWith(preview.id, 'left');
    const settled = reload(finish(career, 'left').outcome);
    const row = settled.seasons.at(-1)!;
    const before = JSON.stringify(settled);
    view.rerender(<ShieldKickReview season={row} />);
    expect(screen.getByText('German Supercup shootout')).toBeVisible();
    expect(screen.getByText(/You aimed left and scored/)).toBeVisible();
    const competition = savedSeasonCompetitions(settled, row).find(c => c.id === 'german-supercup')!;
    expect(competition.matches[0].note).toContain('You aimed left and scored');
    view.rerender(<SeasonCompetitionPanel career={settled} row={row} competition={competition}
      navigation={null} exitLabel="Exit" onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Opening match/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Replay shootout' }));
    const panel = within(screen.getByRole('region', { name: 'Penalty shootout' }));
    const status = panel.getByRole('status');
    expect(status).toHaveTextContent('Bayern Munich take the first kick');
    expect(panel.getByRole('button', { name: 'Previous kick' })).toBeDisabled();
    for (let i = 1; i <= 8; i++) fireEvent.click(panel.getByRole('button', { name: 'Next kick' }));
    expect(status).toHaveTextContent('4–3');
    expect(status).not.toHaveTextContent('You aimed');
    fireEvent.click(panel.getByRole('button', { name: 'Next kick' }));
    expect(status).toHaveTextContent('Kick 9 · You scored · 5–3');
    expect(status).toHaveTextContent('The keeper went right');
    expect(status).toHaveTextContent('Bayern Munich won on penalties');
    expect(panel.getAllByText(/your kick/)).toHaveLength(1);
    fireEvent.click(panel.getByRole('button', { name: 'Previous kick' }));
    expect(status).not.toHaveTextContent('won');
    fireEvent.click(panel.getByRole('button', { name: 'Show all kicks' }));
    expect(status).toHaveTextContent('5–3');
    fireEvent.click(panel.getByRole('button', { name: 'Replay again' }));
    expect(status).toHaveTextContent('first kick');
    fireEvent.click(panel.getByRole('button', { name: 'Close shootout replay' }));
    expect(panel.queryByRole('status')).toBeNull();
    expect(JSON.stringify(settled)).toBe(before);
  });

  it('shows every sudden death kick including misses, preserves team order and never draws from the career stream', () => {
    const career = finish(opening(), 'right').outcome;
    const row = career.seasons.at(-1)!;
    const before = JSON.stringify(row);
    const { outcome: replay, draws } = seeded(7, () => openingCupShootout(row, 'german-supercup'));
    expect(draws).toEqual([]);
    expect(replay!.kicks[8]).toEqual({ side: 0, round: 5, scored: false, tally: [4, 3] });
    expect(replay!.kicks.at(-1)!.round).toBeGreaterThan(5);
    expect(replay!.kicks.at(-1)!.tally).toEqual([7, 8]);
    const tally = [0, 0];
    replay!.kicks.forEach((kick, i) => {
      expect(kick.side).toBe(i % 2);
      if (kick.scored) tally[kick.side]++;
      expect(kick.tally).toEqual(tally);
      if (i >= 9 && i % 2 === 1 && i < replay!.kicks.length - 1) expect(tally[0]).toBe(tally[1]);
    });
    expect(JSON.stringify(row)).toBe(before);
  });

  it('replays the same English shootout for either side and suppresses a log when the saved tally disagrees', () => {
    for (const [side, club] of ['Arsenal', 'Newcastle'].entries()) {
      const match = playCommunityShield({
        qualification: { version: 1, competition: 'community-shield', status: 'ready', qualifyingYear: 2026, eventYear: 2027, seed: 6,
          leagueWinner: 'Arsenal', cupWinner: 'Newcastle',
          entrants: [{ club: 'Arsenal', via: 'league-winner' }, { club: 'Newcastle', via: 'fa-cup-winner' }],
          proof: { league: { kind: 'league-world-close', year: 2026 }, cup: { kind: 'phone-world', year: 2026 } } },
        eventYear: 2027, playerName: 'Shield pure probe', club, position: 'ST', overall: 80,
        selectionChance: 1, unavailableReason: null, teamStrengths: [4, 4],
      })!;
      const annual = { apps: 30, goals: 10, assists: 5, cleanSheets: 0, rating: 7.2 };
      const row = { type: 'playing', year: 2027, club, extraCups: [match], ...communityShieldSeasonStats(annual, match) };
      const log = openingCupShootout(row, 'shield')!;
      expect(log.side).toBe(side);
      expect(log.teams[side]).toBe(club);
      expect(log.kicks.at(-1)!.tally).toEqual([8, 9]);
      expect(log.playerKick).toBeUndefined();
      match.penalties = [7, 8];
      expect(openingCupShootout(row, 'shield')).toBeNull();
      expect(match.penalties).toEqual([7, 8]);
    }
  });
});
