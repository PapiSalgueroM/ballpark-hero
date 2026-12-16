import { describe, expect, it } from 'vitest';
import { advanceNbaSharedPostseasonStage, advanceNbaSharedSeason, createNbaSharedSeason, nbaSharedStandings, tradeNbaSharedPlayers } from '@/lib/nbaSharedSeason';

const options = { name: 'Probe Guard', position: 'G' } as const;

describe('NBA Shared Season game availability', () => {
  it('carries the nine-player floor and game-count recovery across accepted postseason stages', () => {
    const opening = createNbaSharedSeason({ ...options, team: 'PHI', seed: 7070, stagedPostseason: true });
    const ready = advanceNbaSharedSeason(opening, 41);
    const [top, , , , , , seven] = nbaSharedStandings(ready, 'East');
    for (const club of Object.values(ready.league.teams)) for (const player of club.players) player.out = 0;
    top.players[0].out = 3;
    seven.players.forEach((player, index) => { player.out = index < 8 ? 0 : index === 8 ? 1 : 3; });
    const readyBytes = JSON.stringify(ready);
    const first = advanceNbaSharedPostseasonStage(ready, { stage: 1, role: 'front-office' });
    expect(first.results[ready.results.length]).toMatchObject({
      id: 'p1', home: seven.abbr, availabilityDelay: { required: 9, recoveryRounds: 1, clubs: expect.arrayContaining([{ team: seven.abbr, available: 8 }]) },
    });
    expect(first.postseason).toHaveLength(6);
    expect(first.champion).toBeNull();
    expect(first.league.teams[top.abbr].players[0].out).toBe(3);
    expect(JSON.stringify(ready)).toBe(readyBytes);
    const second = advanceNbaSharedPostseasonStage(first, { stage: 2, role: 'career' });
    const topGames = second.results.slice(first.results.length).filter(game => game.home === top.abbr || game.away === top.abbr);
    expect(topGames.length).toBeGreaterThanOrEqual(4);
    expect(second.league.teams[top.abbr].players[0].out).toBe(Math.max(0, 3 - Math.floor(topGames.length / 2)));
    expect(second.results.slice(0, first.results.length)).toEqual(first.results);
    expect(second.postseason).toHaveLength(14);
  });

  it('waits for contracted players before settling a four-player roster after trades', () => {
    const swaps = [
      ['IND', 'ATL-11', 'IND-13'], ['SAC', 'ATL-12', 'SAC-13'], ['WAS', 'ATL-13', 'WAS-11'],
      ['POR', 'ATL-8', 'POR-7'], ['PHI', 'ATL-9', 'PHI-10'], ['LAC', 'ATL-7', 'LAC-6'],
      ['POR', 'ATL-6', 'POR-3'], ['HOU', 'ATL-2', 'HOU-6'], ['NYK', 'ATL-1', 'NYK-6'],
      ['DAL', 'ATL-5', 'DAL-3'],
    ] as const;
    let beforeRound = advanceNbaSharedSeason(createNbaSharedSeason({ ...options, team: 'ATL', seed: 16 }), 2);
    for (const [partner, outgoing, incoming] of swaps) {
      const traded = tradeNbaSharedPlayers(beforeRound, partner, outgoing, incoming);
      expect(traded, `${partner} trade`).not.toBe(beforeRound);
      beforeRound = traded;
    }

    const previousResults = JSON.stringify(beforeRound.results);
    const previousGames = JSON.stringify(beforeRound.games);
    const scheduled = beforeRound.league.schedule![2];
    const settled = advanceNbaSharedSeason(beforeRound);
    const thirdRound = settled.results.filter(result => result.round === 3);
    const atlGames = settled.games.filter(game => game.round === 3);
    const delay = { recoveryRounds: 1, required: 8, clubs: [{ team: 'ATL', available: 4 }] };

    expect(thirdRound.map(result => `${result.home}-${result.away}`)).toEqual(scheduled);
    expect(JSON.stringify(settled.results.slice(0, beforeRound.results.length))).toBe(previousResults);
    expect(JSON.stringify(settled.games.slice(0, beforeRound.games.length))).toBe(previousGames);
    expect(atlGames).toHaveLength(2);
    expect(atlGames[0]).toMatchObject({ id: 'r3-6', availabilityDelay: delay });
    expect(thirdRound[5]).toMatchObject({ id: 'r3-6', availabilityDelay: delay });
    expect(atlGames[1].availabilityDelay).toBeUndefined();
    expect(settled.league.teams.ATL.players.find(player => player.id === 'DAL-3')?.out).toBe(1);
    for (const game of atlGames) {
      const side = [game.box.home, game.box.away].find(club => club.team === 'ATL')!;
      expect(side.men).toHaveLength(8);
      expect(side.men.reduce((total, player) => total + game.minutes[player.id], 0)).toBe(240);
      expect(game.minutes['DAL-3']).toBeUndefined();
    }
  });

  it('applies the nine-player floor to the first affected playoff game only', () => {
    const beforePlayoffs = advanceNbaSharedSeason(createNbaSharedSeason({ ...options, team: 'PHI', seed: 7070 }), 41);
    const settled = advanceNbaSharedSeason(beforePlayoffs);
    const playoffGames = settled.games.filter(game => game.stage === 'postseason');
    const affected = playoffGames.find(game => game.id === 'p15');
    const delay = { recoveryRounds: 1, required: 9, clubs: [{ team: 'PHI', available: 8 }] };

    expect(settled.phase).toBe('complete');
    expect(settled.results.slice(0, beforePlayoffs.results.length)).toEqual(beforePlayoffs.results);
    expect(affected).toMatchObject({ id: 'p15', availabilityDelay: delay });
    expect(settled.results.find(result => result.id === affected?.id)?.availabilityDelay).toEqual(delay);
    expect(playoffGames.filter(game => game.availabilityDelay).map(game => game.id)).toEqual(['p15']);
  });

  it('waits only as long as both booked clubs need without accelerating the rest of the league', () => {
    const opening = createNbaSharedSeason({ ...options, team: 'BOS', seed: 48219 });
    const slate = opening.league.schedule![0];
    const index = slate.findIndex(fixture => fixture.split('-').includes(opening.team));
    const [fixture] = slate.splice(index, 1);
    slate.unshift(fixture);
    const [home, away] = fixture.split('-');
    const homeRoster = opening.league.teams[home].players;
    const awayRoster = opening.league.teams[away].players;
    homeRoster.forEach((player, slot) => { player.out = slot < 6 ? 1 : slot < 8 ? 2 : 4; });
    awayRoster.forEach((player, slot) => { player.out = slot < 7 ? 1 : slot < 8 ? 3 : 4; });
    const unrelated = Object.values(opening.league.teams).find(team => team.abbr !== home && team.abbr !== away)!;
    unrelated.players[0].out = 4;

    const settled = advanceNbaSharedSeason(opening);
    const game = settled.games[0];
    expect(game.id).toBe('r1-1');
    expect(game.availabilityDelay).toEqual({
      recoveryRounds: 2, required: 8, clubs: [{ team: home, available: 6 }, { team: away, available: 7 }],
    });
    expect(game.box.home.men.map(player => player.id).sort()).toEqual(homeRoster.slice(0, 8).map(player => player.id).sort());
    expect(game.box.away.men.map(player => player.id).sort()).toEqual(awayRoster.slice(0, 8).map(player => player.id).sort());
    expect(settled.league.teams[home].players[8].out).toBe(1);
    expect(settled.league.teams[away].players[8].out).toBe(1);
    expect(settled.league.teams[unrelated.abbr].players[0].out).toBe(3);
    expect(opening.league.teams[home].players[8].out).toBe(4);
  });
});
