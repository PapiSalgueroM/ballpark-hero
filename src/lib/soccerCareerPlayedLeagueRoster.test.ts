import { describe, expect, it } from 'vitest';
import { PREMIER_FIXTURES_2026 } from '@/data/clubManagerPremierFixtures2026';
import { livingSquad } from './soccerClubSquad';
import { playedLeagueRoster } from './soccerCareerPlayedLeagueRoster';

const save = 'A Player|CM|2025|Chelsea';
const request = (club: string, year = 2026) => ({ club, year, tier: 2 });
const roster = (club: string, year = 2026) => playedLeagueRoster(save, request(club, year))!;

describe('played Premier League roster sources', () => {
  it('resolves all 20 exact opening clubs with a usable and bounded starting pool', () => {
    expect(PREMIER_FIXTURES_2026.clubs).toHaveLength(20);
    const league = PREMIER_FIXTURES_2026.clubs.map(club => roster(club));
    for (const squad of league) {
      expect(squad.players.length).toBeGreaterThanOrEqual(11);
      expect(squad.players.length).toBeLessThanOrEqual(31);
      expect(squad.players.some(player => player.pos === 'GK')).toBe(true);
      expect(new Set(squad.players.map(player => player.id)).size).toBe(squad.players.length);
    }
    const ids = league.flatMap(squad => squad.players.map(player => player.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(league.filter(squad => squad.source === 'verified-opening')).toHaveLength(2);
    for (const club of ['Coventry City', 'Hull City', 'Ipswich Town']) {
      const squad = roster(club);
      expect(squad.source).toBe('roles');
      expect(squad.players).toHaveLength(22);
      expect(squad.players.every(player => player.source === 'roles' && /choice/.test(player.name))).toBe(true);
    }
  });

  it('normalizes exact cross-game aliases and gives Chelsea and United the same players as Squad', () => {
    expect(roster('Manchester United').players).toEqual(roster('Man United').players);
    expect(roster('Chelsea FC').players).toEqual(roster('Chelsea').players);
    const chelsea = roster('Chelsea');
    expect(chelsea.openingSnapshot).toBe('2026-09-03');
    expect(chelsea.players).toHaveLength(31);
    expect(chelsea.players.filter(player => player.pos === 'GK').map(player => player.name).sort())
      .toEqual(['Emiliano Martínez', 'Gabriel Slonina', 'Mike Penders', 'Teddy Sharman-Lowe']);
    expect(chelsea.players.some(player => ['Mathis Eboué', 'Shumaira Mheuka', 'Kendry Páez', 'Robert Sánchez'].includes(player.name))).toBe(false);
    for (const club of ['Chelsea', 'Man United']) {
      const source = livingSquad(save, { ...request(club), country: 'England' }, 'book')!;
      expect(source.men.map(({ name, pos, ovr }) => ({ name, pos, ovr })))
        .toEqual(roster(club).players.map(({ name, pos, ovr }) => ({ name, pos, ovr })));
    }
    const early = playedLeagueRoster(save, { ...request('Chelsea'), beforeOpeningSnapshot: true })!;
    expect(early.source).toBe('roles');
    expect(early.openingSnapshot).toBeUndefined();
    expect(early.players.every(player => player.source === 'roles')).toBe(true);
    const opening = livingSquad(save, { ...request('Chelsea'), country: 'England' }, 'book')!;
    const ages = Object.fromEntries(opening.men.map(({ name, age }) => [name, age]));
    expect(ages).toMatchObject({
      'Emiliano Martínez': 33, 'Jamie Gittens': 21, 'Reece James': 26, 'Wesley Fofana': 25, 'Danny Welbeck': 35,
    });
  });

  it('keeps archived identities separate and labels each carried or newly generated player', () => {
    const oldChelsea = roster('Chelsea', 2025);
    expect(oldChelsea.source).toBe('historical');
    expect(oldChelsea.players.some(player => player.name === 'Robert Sánchez')).toBe(true);
    const currentChelsea = roster('Chelsea');
    const futureChelsea = roster('Chelsea', 2027);
    expect(futureChelsea.source).toBe('projected');
    const rowsCarried = futureChelsea.players.filter(player => player.source === 'verified-opening');
    expect(rowsCarried.length).toBeGreaterThan(0);
    for (const carried of rowsCarried) expect(currentChelsea.players.find(player => player.id === carried.id)).toEqual(carried);
    expect(futureChelsea.players.some(player => player.source === 'projected')).toBe(true);
    const oldArsenal = roster('Arsenal', 2025);
    const projectedArsenal = roster('Arsenal', 2027);
    const knownArsenal = projectedArsenal.players.filter(player => player.source === 'historical');
    expect(knownArsenal.length).toBeGreaterThan(0);
    for (const carried of knownArsenal) expect(oldArsenal.players.find(player => player.id === carried.id)).toEqual(carried);
    const generated = roster('Hull City', 2028);
    expect(generated.players.every(player => player.source === 'projected')).toBe(true);
    expect(playedLeagueRoster('another save', request('Hull City', 2028))?.players.every(({ id }) =>
      generated.players.every(player => player.id !== id))).toBe(true);
  });

  it('reopens the same roster after restoring the compact query', () => {
    const stored = JSON.stringify({ save, at: request('Man United', 2029) });
    const reopened = JSON.parse(stored);
    expect(playedLeagueRoster(reopened.save, reopened.at)).toEqual(roster('Man United', 2029));
    expect(playedLeagueRoster(save, request('', 2029))).toBeNull();
  });
});
