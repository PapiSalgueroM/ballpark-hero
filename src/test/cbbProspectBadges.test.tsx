import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CbbDynastyBoard from '@/components/cbb-dynasty/CbbDynastyBoard';
import {
  cbbOffseason, cbbPlayerBadge, cbbPortalPool, cbbRecruitClass, cbbSignRecruit, cbbUnits,
  cbbWinProb, initCbb, simCbbRound, type CbbRecruit, type CbbState, type CbbTeam,
} from '@/lib/cbbDynasty';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const key = 'cbb-dynasty-save-v1';
const specialist: CbbRecruit = {
  id: 'portal-anchor', name: 'Sample Portal Center', pos: 'C', stars: 4,
  grade: 86, trueOvr: 86, nilAsk: 28, badge: 'rim-anchor',
};

function seeded(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());

describe('CBB recruit badges', () => {
  it('assigns compatible, varied badges to new high-school and portal classes without consuming extra draws', () => {
    for (const pool of [cbbRecruitClass, cbbPortalPool]) {
      const baseline = seeded(87), updated = seeded(87);
      const previous = pool(baseline, 15);
      const prospects = pool(updated, 15, true);
      expect(prospects.map(({ id: _id, badge: _badge, ...prospect }) => prospect))
        .toEqual(previous.map(({ id: _id, ...prospect }) => prospect));
      expect(updated()).toEqual(baseline());
      const knownBadges = prospects.filter(prospect => !!cbbPlayerBadge(prospect));
      expect(knownBadges.length).toBeGreaterThan(7);
      expect(new Set(knownBadges.map(prospect => prospect.badge)).size).toBeGreaterThan(2);
      expect(previous.some(prospect => prospect.badge)).toBe(false);
    }
  });

  it('carries a paid portal signing onto the proper unit, with no effect when outside the rotation', () => {
    const state = initCbb('DUKE', seeded(114));
    state.nil = specialist.nilAsk;
    const team = state.teams.DUKE;
    team.players = team.players.map(p => ({ ...p, ovr: 78 }));
    expect(cbbSignRecruit(state, specialist, 'SO', seeded(90))).toBe(true);
    const player = team.players.at(-1)!;
    expect(state.nil).toBe(0);
    expect(player).toMatchObject({ name: specialist.name, badge: specialist.badge, cls: 'SO' });
    const unbadged: CbbTeam = { ...team, players: team.players.map(p => ({ ...p, badge: undefined })) };
    expect(cbbUnits(team).off).toEqual(cbbUnits(unbadged).off);
    expect(cbbUnits(team).def - cbbUnits(unbadged).def).toBeCloseTo(0.42);
    expect(cbbWinProb(team, unbadged)).toBeGreaterThan(0.5);
    expect(cbbPlayerBadge({ ...player, pos: 'PG' })).toBeUndefined();
    player.ovr = unbadged.players.at(-1)!.ovr = 60;
    expect(cbbUnits(team)).toEqual(cbbUnits(unbadged));
    expect(cbbSignRecruit(state, specialist, 'SO', seeded(90))).toBe(false);
  });

  it('takes points off the opponent in otherwise identical games with a rotation rim anchor', () => {
    const withoutBadge = initCbb('DUKE', seeded(169), { depth: true });
    const center = withoutBadge.teams.DUKE.players.find(p => p.pos === 'C')!;
    center.ovr = 99;
    let affected = 0;
    for (let seed = 80; seed < 104; seed += 1) {
      const withBadge = structuredClone(withoutBadge);
      withBadge.teams.DUKE.players.find(p => p.id === center.id)!.badge = 'rim-anchor';
      const real = simCbbRound(withBadge, seeded(seed));
      const neutral = simCbbRound(structuredClone(withoutBadge), seeded(seed));
      expect(real.games.filter(game => game.home !== 'DUKE' && game.away !== 'DUKE'))
        .toEqual(neutral.games.filter(game => game.home !== 'DUKE' && game.away !== 'DUKE'));
      for (const [index, match] of real.myGames.entries()) {
        const base = neutral.myGames[index];
        if (match.winner !== base.winner) continue;
        const pointsAllowed = match.home === 'DUKE' ? match.as : match.hs;
        const baselineAllowed = base.home === 'DUKE' ? base.as : base.hs;
        expect(pointsAllowed).toBeLessThanOrEqual(baselineAllowed);
        if (pointsAllowed < baselineAllowed) affected += 1;
      }
    }
    expect(affected).toBeGreaterThan(15);
  });

  it('keeps existing unbadged athletes intact and gives new AI replacements the same feature', () => {
    const old = initCbb('DUKE', seeded(57), { depth: true });
    expect(Object.values(old.teams).flatMap(team => team.players).every(p => !p.badge)).toBe(true);
    const started = initCbb('DUKE', seeded(57), { depth: true, badges: true });
    expect(started.teams.DUKE.players.some(player => !!cbbPlayerBadge(player))).toBe(true);
    expect(cbbSignRecruit(old, specialist, 'SO', seeded(90))).toBe(true);
    const ids = new Set(Object.values(old.teams).flatMap(team => team.players.map(player => player.id)));
    cbbOffseason(old, seeded(232), true, true);
    expect(old.teams.DUKE.players.find(p => p.name === specialist.name)?.badge).toBe(specialist.badge);
    expect(Object.values(old.teams).flatMap(team => team.players).some(p => !ids.has(p.id) && !!cbbPlayerBadge(p))).toBe(true);
  });

  it('shows the same badge when signing and after the roster is saved and reopened', () => {
    const st = initCbb('DUKE', seeded(28), { depth: true });
    localStorage.setItem(key, JSON.stringify({ st, phase: 'recruit', recruits: [], portal: [specialist] }));
    const view = render(<CbbDynastyBoard />);
    const sign = screen.getByRole('button', { name: /Sample Portal Center.*Rim anchor.*Defense \+2\.8.*Sign/ });
    fireEvent.click(sign);
    fireEvent.click(screen.getByRole('button', { name: /Close the class/ }));
    const saved = JSON.parse(localStorage.getItem(key)!) as { st: CbbState };
    expect(saved.st.teams.DUKE.players.find(p => p.name === specialist.name)?.badge).toBe(specialist.badge);
    view.unmount();
    render(<CbbDynastyBoard />);
    fireEvent.click(screen.getByRole('button', { name: 'Roster' }));
    expect(screen.getByText('Sample Portal Center').parentElement).toHaveTextContent('Rim anchor');
  });
});
