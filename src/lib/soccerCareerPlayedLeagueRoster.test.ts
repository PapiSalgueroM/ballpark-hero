import { describe, expect, it } from 'vitest';
import { PREMIER_FIXTURES_2026 } from '@/data/clubManagerPremierFixtures2026';
import { VERIFIED_FIELD_OPENING_2026 } from '@/data/soccerCareerVerifiedFieldOpening2026';
import { livingSquad } from './soccerClubSquad';
import { PLAYED_PREMIER_DEPTH_V2 } from './soccerCareerPlayedLeagueBook';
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
    expect(playedLeagueRoster(save, { ...request('constructor'), depth: true })).toBeNull();
  });

  it('offers three more dated, proof-backed rosters only in the depth edition', () => {
    for (const [club, count, academy, absent] of [
      ['Arsenal', 26, ['Andre Harriman-Annous', 'Marli Salmon'], ['Tommy Setford', 'Valentín Serrano']],
      ['Man City', 25, ['Kaden Braithwaite', 'Ryan McAidoo'], ['Jeremy Monga', 'Stephen Mfuni']],
      ['Liverpool', 30, ['Jayden Danns'], ['Vítězslav Jaroš']],
    ] as const) {
      const query = { ...request(club), depth: true };
      const opened = playedLeagueRoster(save, query)!;
      const early = playedLeagueRoster(save, { ...query, beforeOpeningSnapshot: true })!;
      expect(roster(club).source).toBe('roles');
      expect(opened.source).toBe('verified-opening');
      expect(opened.openingSnapshot).toBe('2026-09-03');
      expect(opened.players).toHaveLength(count);
      expect(opened.players.filter(row => row.academy).map(row => row.name).sort()).toEqual(academy);
      for (const bad of absent) expect(opened.players.some(row => row.name === bad)).toBe(false);
      expect(early.players.every(row => row.source === 'roles' && !row.academy)).toBe(true);
    }
    expect(playedLeagueRoster(save, { ...request('Manchester City'), depth: true })?.players)
      .toEqual(playedLeagueRoster(save, { ...request('Man City'), depth: true })?.players);
    expect(playedLeagueRoster(save, { ...request('Liverpool'), depth: true })?.players.some(player => player.name === 'Ronald Araújo')).toBe(true);
    expect(playedLeagueRoster(save, { ...request('Liverpool', 2027), depth: true })?.players.some(player => player.name === 'Ronald Araújo')).toBe(false);
    for (const club of ['Chelsea', 'Man United']) {
      const same = playedLeagueRoster(save, { ...request(club), depth: true })!;
      expect(same.players.map(({ id, name, pos, ovr }) => ({ id, name, pos, ovr })))
        .toEqual(roster(club).players.map(({ id, name, pos, ovr }) => ({ id, name, pos, ovr })));
    }
  });

  it('adds a stable, distinctly named academy pool to future simulated squads', () => {
    for (const club of PREMIER_FIXTURES_2026.clubs) {
      const query = { ...request(club, 2028), depth: true };
      const squad = playedLeagueRoster(save, query)!;
      const reopened = playedLeagueRoster(save, JSON.parse(JSON.stringify(query)))!;
      expect(squad).toEqual(reopened);
      expect(squad.players.length).toBeGreaterThanOrEqual(29);
      expect(squad.players.length).toBeLessThanOrEqual(31);
      expect(new Set(squad.players.map(row => row.id)).size).toBe(squad.players.length);
      expect(new Set(squad.players.map(row => row.name)).size).toBe(squad.players.length);
      expect(squad.players.filter(row => row.pos === 'GK').length).toBeGreaterThanOrEqual(2);
      const academy = squad.players.filter(row => row.academy);
      expect(academy.every(row => row.source === 'projected' && row.id.startsWith('academy:'))).toBe(true);
      const ahead = playedLeagueRoster(save, { ...query, year: 2029 })!;
      const known = new Map(academy.map(({ id, name }) => [id, name]));
      for (const row of ahead.players.filter(row => known.has(row.id))) expect(row.name).toBe(known.get(row.id));
    }
    const legacy = roster('Hull City', 2028);
    const deeper = playedLeagueRoster(save, { ...request('Hull City', 2028), depth: true })!;
    expect(deeper.players.filter(row => !row.id.startsWith('academy:'))).toEqual(legacy.players);
    expect(deeper.players.some(row => row.id.startsWith('academy:') && !row.academy && row.ovr >= 64)).toBe(true);
    expect(deeper.players.some(row => row.academy)).toBe(true);
  });

  it('keeps the earlier opening field sealed and shows verified names for every club after September 3 in v2', () => {
    const clubs = PREMIER_FIXTURES_2026.clubs;
    expect(clubs.filter(club => playedLeagueRoster(save, { ...request(club), depth: true })?.source === 'verified-opening')).toHaveLength(5);
    const ids = new Set<string>();
    for (const club of clubs) {
      const query = { ...request(club), depth: PLAYED_PREMIER_DEPTH_V2 } as const;
      const current = playedLeagueRoster(save, query)!;
      const early = playedLeagueRoster(save, { ...query, beforeOpeningSnapshot: true })!;
      expect(current.openingSnapshot, club).toBe('2026-09-03');
      expect(current.players.some(player => player.source === 'verified-opening'), club).toBe(true);
      expect(current.players.every(player => player.source === 'verified-opening' || player.source === 'roles'), club).toBe(true);
      expect(current.players.length, club).toBeLessThanOrEqual(32);
      expect(current.players.filter(player => player.pos === 'GK').length, club).toBeGreaterThanOrEqual(2);
      expect(early.players.every(player => player.source === 'roles'), club).toBe(true);
      for (const player of current.players) {
        expect(ids.has(player.id)).toBe(false);
        ids.add(player.id);
      }
    }
  });

  it('reads the same dated records and ratings in Squad and the v2 book, and ends opening-only availability', () => {
    const additions = Object.entries(VERIFIED_FIELD_OPENING_2026);
    expect(additions).toHaveLength(15);
    let ended = 0;
    let carried = 0;
    for (const [club, players] of additions) {
      const query = { ...request(club), country: 'England' };
      const preview = livingSquad(save, query, 'verified-field')!;
      const book = playedLeagueRoster(save, { ...query, depth: PLAYED_PREMIER_DEPTH_V2 })!;
      const real = book.players.filter(player => player.source === 'verified-opening');
      expect(preview.openingCoverage).toEqual({ verified: players.length, unnamed: preview.men.filter(player => player.role).length });
      expect(real.map(player => player.id).sort()).toEqual(players.map(player => `opening:2026-09-03:${club}:${player.sourceId}`).sort());
      for (const row of players) {
        const man = preview.men.find(player => player.name === row.name)!;
        expect(man).toMatchObject({ pos: row.pos, ovr: row.rating,
          age: 2026 - Number(row.birthDate.slice(0, 4)) - Number(row.birthDate.slice(5) > '08-01') });
      }
      const later = playedLeagueRoster(save, { ...query, year: 2028, depth: PLAYED_PREMIER_DEPTH_V2 })!;
      const laterPreview = livingSquad(save, { ...query, year: 2028 }, 'verified-field')!;
      for (const row of later.players.filter(player => player.source === 'verified-opening')) {
        const original = real.find(player => player.id === row.id)!;
        const age = preview.men.find(player => player.name === row.name)!.age! + 2;
        expect(original.name).toBe(row.name);
        expect(laterPreview.men.find(player => player.name === row.name)?.age).toBe(age);
        expect(row.academy).toBe(original.academy && age <= 21 ? true : undefined);
        carried++;
      }
      for (const row of players.filter(player => player.endsAfterOpeningSeason)) {
        const id = `opening:2026-09-03:${club}:${row.sourceId}`;
        for (const year of [2027, 2028]) {
          const future = playedLeagueRoster(save, { ...query, year, depth: PLAYED_PREMIER_DEPTH_V2 })!;
          expect(future.players.some(player => player.id === id), `${club} ${row.name} ${year}`).toBe(false);
        }
        ended++;
      }
    }
    expect(ended).toBeGreaterThan(0);
    expect(carried).toBeGreaterThan(0);
  });

  it('keeps a graduating academy player on the same name and identity', () => {
    let graduates = 0;
    for (const club of PREMIER_FIXTURES_2026.clubs) {
      for (let year = 2027; year < 2033; year++) {
        const old = playedLeagueRoster(save, { ...request(club, year), depth: true })!;
        const now = playedLeagueRoster(save, { ...request(club, year + 1), depth: true })!;
        for (const previous of old.players.filter(row => row.id.startsWith('academy:') && row.academy)) {
          const same = now.players.find(row => row.id === previous.id);
          if (!same) continue;
          expect(same.name).toBe(previous.name);
          if (!same.academy) graduates++;
        }
      }
    }
    expect(graduates).toBeGreaterThan(0);
  });
});
