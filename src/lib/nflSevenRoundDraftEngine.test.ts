import { describe, expect, it } from 'vitest';
import { generateDraftClass, initLeague, runPlayoffs, type GmGame, type LeagueState } from './frontOffice';
import { movePicks, newLedger, NFL_PICK_RULES, pickKey } from './gmPicks';
import { leagueNames } from './foNames';
import { createNflDraftRoom, readNflDraftRoom } from './nflSevenRoundDraft';
import { nflDraftOrdersForSeason, runNflDraftToHuman } from './nflSevenRoundDraftEngine';

function fixture() {
  let seed = 0x20271204;
  const rng = () => ((seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0) / (2 ** 32));
  const league = initLeague(rng);
  for (const [index, team] of Object.values(league.teams).entries()) {
    team.wins = 2 + index % 13;
    team.losses = 17 - team.wins;
  }
  const playoffs = runPlayoffs(league.teams, rng);
  const ledger = newLedger(Object.keys(league.teams), league.season, NFL_PICK_RULES);
  return { league, ledger, playoffs, rng };
}

const loser = (game: GmGame) => game.winner === game.home ? game.away : game.home;

describe('seven-round NFL draft engine', () => {
  it('reads the played playoff exits and real schedule opposition before rotating tied records', () => {
    const { league, playoffs } = fixture();
    const { rounds } = playoffs;
    const played = new Set(rounds.flatMap(round => round.games.flatMap(game => [game.home, game.away])));
    const missed = Object.keys(league.teams).filter(team => !played.has(team));
    const [a, b] = missed;
    const stronger = league.teams[rounds.at(-1)!.games[0].home];
    const weaker = league.teams[rounds.at(-1)!.games[0].away];
    stronger.wins = 16; stronger.losses = 1;
    weaker.wins = 11; weaker.losses = 6;
    league.teams[a].wins = league.teams[b].wins = 1;
    league.teams[a].losses = league.teams[b].losses = 16;
    league.schedule = [[
      { week: 1, home: a, away: stronger.abbr, winner: stronger.abbr, homeScore: 10, awayScore: 24 },
      { week: 1, home: b, away: weaker.abbr, winner: weaker.abbr, homeScore: 10, awayScore: 24 },
    ]];
    const orders = nflDraftOrdersForSeason(league, rounds)!;
    expect(orders).toHaveLength(7);
    expect(orders[0].slice(0, 2)).toEqual([b, a]);
    expect(orders[1].slice(0, 2)).toEqual([a, b]);
    for (const order of orders) {
      expect(order.slice(0, 18).sort()).toEqual([...missed].sort());
      expect(order.slice(18, 24).sort()).toEqual(rounds.filter(r => r.name.endsWith('Wild Card')).flatMap(r => r.games.map(loser)).sort());
      expect(order.slice(24, 28).sort()).toEqual(rounds.filter(r => r.name.endsWith('Divisional')).flatMap(r => r.games.map(loser)).sort());
      expect(order.slice(28, 30).sort()).toEqual(rounds.filter(r => r.name.endsWith('Championship')).flatMap(r => r.games.map(loser)).sort());
      expect(order.slice(30)).toEqual([loser(rounds.at(-1)!.games[0]), playoffs.champion]);
    }
    expect(nflDraftOrdersForSeason(league, rounds.slice(0, -1))).toBeNull();
  });

  it('runs all 224 CPU picks, signs only the current right and preserves rookie provenance', () => {
    const { league, ledger, playoffs, rng } = fixture();
    const room = createNflDraftRoom(ledger, league.season, nflDraftOrdersForSeason(league, playoffs.rounds)!);
    const prospects = generateDraftClass(rng, 240, leagueNames(league));
    const openingRosters = new Map(Object.entries(league.teams).map(([team, roster]) => [team, roster.players.length]));
    const output = runNflDraftToHuman(league, room, prospects, null, rng)!;
    expect(output.choices).toHaveLength(224);
    expect(output.remaining).toHaveLength(16);
    expect(room.results).toEqual([]);
    expect(new Set(output.room.results.map(result => result.prospectId)).size).toBe(224);
    expect(output.choices.map(selection => selection.slot.overall)).toEqual(Array.from({ length: 224 }, (_, index) => index + 1));
    for (const { slot, result, player } of output.choices) {
      expect(result.key).toBe(pickKey(slot.pick));
      expect(result.detail).toMatchObject({ playerId: player.id, playerName: player.name, pos: player.pos });
      expect(league.teams[slot.pick.holder].players).toContain(player);
      expect(player.years).toBe(4);
      expect(player.rookieSeason).toBe(2027);
      expect(Boolean(player.rookieOptionEligible)).toBe(slot.round === 1);
    }
    for (const club of Object.values(league.teams)) {
      expect(club.players).toHaveLength(openingRosters.get(club.abbr)! + 7);
      expect(club.picks).toEqual([]);
    }
    const saved = JSON.parse(JSON.stringify(output.room));
    expect(readNflDraftRoom(saved, ledger, league.season)).toEqual(output.room);
    saved.results[1].detail.playerId = saved.results[0].detail.playerId;
    expect(readNflDraftRoom(saved, ledger, league.season)).toBeNull();
    expect(ledger.picks.filter(pick => pick.year > league.season).every(pick => pick.holder === pick.orig)).toBe(true);
  });

  it('drafts twice in a round at the same club when its acquired original pick comes first', () => {
    const { league, ledger, playoffs, rng } = fixture();
    const orders = nflDraftOrdersForSeason(league, playoffs.rounds)!;
    const [donor, , owner] = orders[0];
    const moved = movePicks(ledger, [pickKey({ year: league.season, round: 1, orig: donor })], owner);
    const room = createNflDraftRoom(moved, league.season, orders);
    const prospects = generateDraftClass(rng, 224, leagueNames(league));
    const humanProspect = prospects.at(-1)!;
    const openingLeague: LeagueState = structuredClone(league);
    expect(runNflDraftToHuman(league, room, prospects, donor, rng, humanProspect.id)).toBeNull();
    expect(league).toEqual(openingLeague);
    const first = runNflDraftToHuman(league, room, prospects, owner, rng, humanProspect.id)!;
    expect(first.choices).toHaveLength(2);
    expect(first.choices[0].slot).toMatchObject({ overall: 1, pick: { holder: owner, orig: donor } });
    expect(first.choices[0].result.prospectId).toBe(humanProspect.id);
    expect(first.room.queue[first.room.results.length]).toMatchObject({ overall: 3, pick: { holder: owner, orig: owner } });
    expect(league.teams[owner].picks).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(league.teams[donor].picks).toEqual([2, 3, 4, 5, 6, 7]);
    const restored = readNflDraftRoom(JSON.parse(JSON.stringify(first.room)), moved, league.season)!;
    expect(runNflDraftToHuman(league, restored, first.remaining, owner, rng, humanProspect.id)).toBeNull();
    const next = runNflDraftToHuman(league, restored, first.remaining, owner, rng, first.remaining[0].id)!;
    expect(next.choices[0].slot).toMatchObject({ overall: 3, pick: { holder: owner, orig: owner } });
    expect(next.room.queue[next.room.results.length].pick.holder).toBe(owner);
    expect(next.room.queue[next.room.results.length].round).toBe(2);
  });

  it('opens on the first human slot and rolls back an undersized class', () => {
    const { league, ledger, playoffs, rng } = fixture();
    const room = createNflDraftRoom(ledger, league.season, nflDraftOrdersForSeason(league, playoffs.rounds)!);
    const human = room.queue[5].pick.holder;
    const prospects = generateDraftClass(rng, 224, leagueNames(league));
    const openingLeague = structuredClone(league);
    expect(runNflDraftToHuman(league, room, prospects.slice(1), human, rng)).toBeNull();
    expect(league).toEqual(openingLeague);
    const opened = runNflDraftToHuman(league, room, prospects, human, rng)!;
    expect(opened.choices).toHaveLength(5);
    expect(opened.room.queue[opened.room.results.length]).toMatchObject({ overall: 6, pick: { holder: human } });
    expect(league.teams[human].players).toEqual(openingLeague.teams[human].players);
  });
});
