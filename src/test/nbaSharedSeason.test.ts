import { describe, expect, it, vi } from 'vitest';
import { mulberry32 } from '@/lib/leagueCore';
import { initNbaLeague, NBA_TIPOFF_MIN, nbaMinContract, nbaStrength, simRound } from '@/lib/nbaFrontOffice';
import { NBA_ROTATION_MINUTES } from '@/lib/nbaRotation';
import { nbaFoStats, nbaLiveStats, NBA_STAT_COLS } from '@/lib/nbaSeasonStats';
import { availableNbaSharedRehab, rehabNbaSharedAthlete } from '@/lib/nbaSharedRehab';
import {
  advanceNbaSharedSeason,
  createNbaSharedSeason,
  NBA_SHARED_ROUNDS,
  nbaSharedCompletedMatches,
  nbaSharedStandings,
  previewNbaSharedDraft,
  setNbaSharedRotation,
  startNextNbaSharedSeason,
  tradeNbaSharedPlayers,
  trainNbaSharedAthlete,
  type NbaSharedSeason,
} from '@/lib/nbaSharedSeason';

const options = { name: 'Riley Mercer', position: 'G', team: 'BOS', seed: 48219 } as const;

function clubSide(game: NbaSharedSeason['games'][number], team: string) {
  return [game.box.home, game.box.away].find(side => side.team === team);
}

describe('NBA shared season', () => {
  it('commits a manager choice and every CPU pick into legal year-two rosters', () => {
    const opening = createNbaSharedSeason(options);
    const completed = advanceNbaSharedSeason(advanceNbaSharedSeason(opening, NBA_SHARED_ROUNDS));
    const saved = JSON.stringify(completed);
    expect(previewNbaSharedDraft(opening)).toBeNull();
    const preview = previewNbaSharedDraft(completed)!;
    expect(preview).toMatchObject({ year: 2027, overall: 19 });
    expect(preview.prospects).toHaveLength(46);
    const chosen = preview.prospects[1];
    expect(startNextNbaSharedSeason(completed, 'taken-player')).toBe(completed);
    const next = startNextNbaSharedSeason(completed, chosen.id);
    const archive = next.seasonArchive![0];
    expect(archive.league).toEqual(completed.league);
    expect(archive.results).toEqual(completed.results);
    expect(archive.games).toEqual(completed.games);
    expect(next).toEqual(startNextNbaSharedSeason(JSON.parse(saved), chosen.id));
    expect(JSON.stringify(completed)).toBe(saved);
    expect(next.league.schedule).toHaveLength(41);
    expect(next.league.schedule?.every(slate => slate.length === 30)).toBe(true);
    const { picks } = archive.draft!;
    expect(archive.draft!.year).toBe(2027);
    expect(picks).toHaveLength(60);
    expect(new Set(picks.map(pick => pick.playerId)).size).toBe(60);
    expect(startNextNbaSharedSeason(completed, picks[0].playerId)).toBe(completed);
    expect(picks.filter(pick => pick.selectedBy === 'manager')).toEqual([
      expect.objectContaining({ overall: 19, team: 'BOS', playerId: chosen.id, name: chosen.name }),
    ]);
    expect(picks.filter(pick => pick.selectedBy === 'staff')).toEqual([
      expect.objectContaining({ overall: 48, team: 'BOS' }),
    ]);
    expect(picks.slice(0, 18).every(pick => pick.selectedBy === 'cpu')).toBe(true);
    for (const pick of picks) {
      const club = next.league.teams[pick.team];
      expect(club.players.length).toBeGreaterThanOrEqual(14);
      expect(club.players.length).toBeLessThanOrEqual(15);
      const rookie = club.players.find(player => player.id === pick.playerId);
      expect(rookie).toMatchObject({
        name: pick.name, age: pick.age, pos: pick.position, years: pick.round === 1 ? 4 : 1, out: 0, rookieSeason: 2027,
      });
      if (pick.round === 2) expect(rookie?.salary).toBe(nbaMinContract(next.league.cap));
    }
    const managed = setNbaSharedRotation(next, 0, chosen.id);
    const played = advanceNbaSharedSeason(managed);
    expect(played.games.some(game => game.minutes[chosen.id] === NBA_ROTATION_MINUTES[0])).toBe(true);
    expect(played.seasonArchive).toEqual(next.seasonArchive);

    const incompleteRights = structuredClone(completed);
    incompleteRights.league.teams.BOS.picks = [2];
    expect(previewNbaSharedDraft(incompleteRights)).toBeNull();
    expect(startNextNbaSharedSeason(incompleteRights, chosen.id)).toBe(incompleteRights);
    expect(startNextNbaSharedSeason(incompleteRights).phase).toBe('regular');
  });

  it('retains the complete edition and opens a deterministic, balanced next season with the same athlete', () => {
    const opening = createNbaSharedSeason(options);
    expect(startNextNbaSharedSeason(opening)).toBe(opening);
    const season = advanceNbaSharedSeason(advanceNbaSharedSeason(trainNbaSharedAthlete(opening), NBA_SHARED_ROUNDS));
    const completedBytes = JSON.stringify(season);
    const first = startNextNbaSharedSeason(season);
    const old = first.seasonArchive![0];

    expect(season.results.filter(row => row.stage === 'regular')).toHaveLength(1230);
    expect(season.results.some(row => row.stage === 'postseason')).toBe(true);
    expect(first).toMatchObject({
      id: season.id, athleteId: season.athleteId, team: season.team, revision: season.revision, version: 1,
      phase: 'regular', champion: null, games: [], results: [], postseason: [], trainingSessions: 0, trainedRound: null,
      league: { season: 2027, round: 1, champions: season.league.champions, awards: season.league.awards },
    });
    expect(first.seed).not.toBe(season.seed);
    expect(first.league.schedule).not.toEqual(season.league.schedule);
    expect(first.league.schedule).toHaveLength(NBA_SHARED_ROUNDS);
    expect(startNextNbaSharedSeason(JSON.parse(completedBytes))).toEqual(first);
    expect(startNextNbaSharedSeason(first)).toBe(first);
    expect(JSON.stringify(season)).toBe(completedBytes);
    expect(old).toEqual({
      team: season.team, athleteId: season.athleteId, champion: season.champion, league: season.league,
      results: season.results, games: season.games, postseason: season.postseason, calendar: season.calendar,
      trainingEvents: season.trainingEvents,
    });
    expect(nbaSharedCompletedMatches({ ...old, id: first.id })).toEqual(nbaSharedCompletedMatches(season));
    expect(nbaSharedStandings(old)).toEqual(nbaSharedStandings(season));
    const booked = first.league.schedule!.flat();
    for (const club of Object.values(first.league.teams)) {
      expect(booked.filter(game => game.startsWith(club.abbr + '-'))).toHaveLength(41);
      expect(booked.filter(game => game.endsWith('-' + club.abbr))).toHaveLength(41);
      expect(club).toMatchObject({ wins: 0, losses: 0 });
      expect(club.players).toHaveLength(NBA_TIPOFF_MIN);
      expect(club.players.every(player => player.out === 0)).toBe(true);
    }
    const players = [...Object.values(first.league.teams).flatMap(team => team.players), ...first.league.freeAgents];
    expect(new Set(players.map(player => player.id)).size).toBe(players.length);
    expect(players.some(player => player.id.startsWith('shared-2027-reserve-'))).toBe(true);
    const athleteBefore = season.league.teams[season.team].players.find(player => player.id === season.athleteId)!;
    const athlete = first.league.teams[first.team].players.find(player => player.id === first.athleteId);
    expect(athlete).toMatchObject({ name: athleteBefore.name, age: athleteBefore.age + 1, years: athleteBefore.years - 1 });

    const next = advanceNbaSharedSeason(first);
    expect(next.games).toHaveLength(2);
    expect(next.results).toHaveLength(30);
    expect(next.seasonArchive).toEqual(first.seasonArchive);
    expect(nbaSharedCompletedMatches(next).get('r1-1')?.edition.startYear).toBe(2027);
    expect(nbaSharedCompletedMatches({ ...old, id: first.id }).get('r1-1')?.edition.startYear).toBe(2026);
  });

  it('replays a held world and its JSON reload with identical fixtures, scores and player lines', () => {
    const source = { ...createNbaSharedSeason(options), revision: 7 };
    expect(source).toMatchObject({ version: 1, team: options.team, phase: 'regular', champion: null, games: [] });
    expect(source.league.teams[options.team].players.filter(player => player.id === source.athleteId))
      .toEqual([expect.objectContaining({ name: options.name, pos: options.position })]);

    const original = JSON.stringify(source);
    const held = advanceNbaSharedSeason(source);
    expect(JSON.stringify(source)).toBe(original);
    expect(held.revision).toBe(source.revision);
    expect(held.games.length).toBeGreaterThan(0);
    expect(advanceNbaSharedSeason(held, 2))
      .toEqual(advanceNbaSharedSeason(JSON.parse(JSON.stringify(held)), 2));

    const replay = advanceNbaSharedSeason(advanceNbaSharedSeason(createNbaSharedSeason(options)), 2);
    const batched = advanceNbaSharedSeason(source, 3);
    expect(batched.games).toEqual(replay.games);
    expect(batched.results).toEqual(replay.results);
    expect(batched.league).toEqual(replay.league);
  });

  it('observes an existing franchise round without changing its records or random draws', () => {
    const ordinary = initNbaLeague(mulberry32(options.seed));
    const observed = structuredClone(ordinary);
    const ordinaryRng = mulberry32(options.seed + 1);
    const observedRng = mulberry32(options.seed + 1);
    const avoidInjuries = { injuryRounds: () => 0 };
    const fixtures = observed.schedule![0];
    let boxesObserved = 0;
    const expectedReport = simRound(ordinary, options.team, ordinaryRng, avoidInjuries);
    const observedReport = simRound(observed, options.team, observedRng, {
      ...avoidInjuries,
      onGame(box, minutes, index) {
        expect(`${box.home.team}-${box.away.team}`).toBe(fixtures[index]);
        expect(Object.values(minutes).reduce((total, minute) => total + minute, 0)).toBe(480);
        boxesObserved += 1;
      },
    });

    expect(boxesObserved).toBe(60);
    expect(observedReport).toEqual(expectedReport);
    expect(observed).toEqual(ordinary);
    expect(observedRng()).toBe(ordinaryRng());
  });

  it('refuses a missing second slate without committing any part of a two-round advance', () => {
    const source = createNbaSharedSeason(options);
    source.league.schedule!.length = 1;
    const before = JSON.stringify(source);

    expect(() => advanceNbaSharedSeason(source, 2)).toThrow('Shared season schedule has an invalid slate for round 2.');
    expect(JSON.stringify(source)).toBe(before);
  });

  it('rejects repeated matchups even when every club is booked for two games', () => {
    const source = createNbaSharedSeason(options);
    const slate = source.league.schedule![0];
    const firstMatching = slate.slice(0, slate.length / 2);
    source.league.schedule![0] = [...firstMatching, ...firstMatching];
    const before = JSON.stringify(source);

    expect(() => advanceNbaSharedSeason(source)).toThrow('Shared season schedule has an invalid slate for round 1.');
    expect(JSON.stringify(source)).toBe(before);
  });

  it('uses the selected rotation for the same athlete in the box score and the minutes ledger', () => {
    const source = createNbaSharedSeason(options);
    const original = JSON.stringify(source);
    const slotLine = (slot: number) => {
      const configured = setNbaSharedRotation(source, slot, source.athleteId);
      expect(configured.league.teams[source.team].rotation?.[slot]).toBe(source.athleteId);
      expect(configured.revision).toBe(source.revision);
      const game = advanceNbaSharedSeason(configured).games.find(entry => clubSide(entry, source.team));
      expect(game).toBeDefined();
      expect(game!.minutes[source.athleteId]).toBe(NBA_ROTATION_MINUTES[slot]);
      const line = clubSide(game!, source.team)?.men.find(player => player.id === source.athleteId);
      expect(line).toMatchObject({ name: options.name, starter: slot < 5 });
      return line;
    };

    expect(slotLine(0)?.starter).toBe(true);
    expect(slotLine(7)?.starter).toBe(false);
    expect(setNbaSharedRotation(source, 0, 'missing-player')).toEqual(source);
    expect(setNbaSharedRotation(source, -1, source.athleteId)).toEqual(source);
    expect(JSON.stringify(source)).toBe(original);
  });

  it('records one training action per round and preserves the untrained snapshot', () => {
    const source = createNbaSharedSeason(options);
    const original = JSON.stringify(source);
    const athlete = source.league.teams[source.team].players.find(player => player.id === source.athleteId)!;
    const trained = trainNbaSharedAthlete(source);
    expect(trained.trainedRound).toBe(source.league.round);
    expect(trained.trainingSessions).toBe(1);
    expect(trained.revision).toBe(source.revision);
    expect(trained.league.teams[source.team].players.find(player => player.id === source.athleteId)?.ovr).toBe(athlete.ovr + 1);
    expect(trainNbaSharedAthlete(trained)).toEqual(trained);
    expect(JSON.stringify(source)).toBe(original);

    const nextRound = advanceNbaSharedSeason(trained);
    const trainedAgain = trainNbaSharedAthlete(nextRound);
    expect(trainedAgain.trainedRound).toBe(nextRound.league.round);
    expect(trainedAgain.trainingSessions).toBe(2);
    expect(trainedAgain.revision).toBe(nextRound.revision);
  });

  it.each([
    { seed: 26, playedRounds: 1, injury: 2, minutesAfter: [30, 30] },
    { seed: 4, playedRounds: 6, injury: 3, minutesAfter: [0, 0] },
  ])('spends one session with no random draws and shortens a $injury-round injury', ({ seed, playedRounds, injury, minutesAfter }) => {
    const opening = createNbaSharedSeason({ ...options, seed });
    const before = advanceNbaSharedSeason(opening, playedRounds);
    const round = before.league.round;
    const command = { worldId: before.id, season: before.league.season, round, role: 'career' } as const;
    const player = (world: NbaSharedSeason) => world.league.teams[world.team].players.find(row => row.id === world.athleteId)!;
    expect(player(before).out).toBe(injury);
    expect(availableNbaSharedRehab(opening)).toBeNull();
    expect(availableNbaSharedRehab({ ...before, trainingSessions: 6 })).toBeNull();
    expect(availableNbaSharedRehab({ ...before, phase: 'postseason' })).toBeNull();
    expect(availableNbaSharedRehab({ ...before, trainedRound: round })).toBeNull();
    expect(rehabNbaSharedAthlete(before, { ...command, role: 'front-office' })).toBe(before);
    expect(rehabNbaSharedAthlete(before, { ...command, worldId: 'different-world' })).toBe(before);
    expect(rehabNbaSharedAthlete(before, { ...command, season: command.season - 1 })).toBe(before);
    expect(rehabNbaSharedAthlete(before, { ...command, round: round - 1 })).toBe(before);

    const raw = JSON.stringify(before);
    const random = vi.spyOn(Math, 'random');
    const entropy = vi.spyOn(crypto, 'getRandomValues');
    let rehabbed: NbaSharedSeason;
    try {
      rehabbed = rehabNbaSharedAthlete(before, command);
      expect(random).not.toHaveBeenCalled();
      expect(entropy).not.toHaveBeenCalled();
    } finally {
      random.mockRestore();
      entropy.mockRestore();
    }
    expect(JSON.stringify(before)).toBe(raw);
    expect(rehabbed.games).toBe(before.games);
    expect(rehabbed.results).toBe(before.results);
    expect(rehabbed.league.schedule).toBe(before.league.schedule);
    expect(rehabbed.league.teams[before.team].rotation).toBe(before.league.teams[before.team].rotation);
    expect(player(rehabbed)).toEqual({ ...player(before), out: injury - 1 });
    expect(rehabbed.trainedRound).toBe(round);
    expect(rehabbed.trainingSessions).toBe(before.trainingSessions + 1);
    expect(rehabNbaSharedAthlete(rehabbed, command)).toBe(rehabbed);
    expect(trainNbaSharedAthlete(rehabbed)).toBe(rehabbed);

    const next = (world: NbaSharedSeason) => advanceNbaSharedSeason(world).games.slice(-2).map(game => game.minutes[world.athleteId] ?? 0);
    expect(next(before)).toEqual([0, 0]);
    expect(next(rehabbed)).toEqual(minutesAfter);
  });

  it('commits a legal roster swap once while keeping the already played games fixed', () => {
    const partner = 'NYK';
    const held = advanceNbaSharedSeason(createNbaSharedSeason(options));
    const owned = held.league.teams[held.team];
    const other = held.league.teams[partner];
    const outgoing = owned.players.find(player => player.id === owned.rotation?.[0])!;
    const incoming = other.players[0];
    Object.assign(outgoing, { age: 24, ovr: 85, salary: 10 });
    Object.assign(incoming, { age: 30, ovr: 79, salary: 10 });
    const before = JSON.stringify(held);

    const tooExpensive = structuredClone(held);
    tooExpensive.league.teams[partner].players[0].salary = 2 * held.league.cap;
    expect(tradeNbaSharedPlayers(tooExpensive, partner, outgoing.id, incoming.id)).toBe(tooExpensive);
    expect(tradeNbaSharedPlayers(held, partner, held.athleteId, incoming.id)).toBe(held);
    expect(tradeNbaSharedPlayers(held, partner, outgoing.id, 'missing-player')).toBe(held);

    const traded = tradeNbaSharedPlayers(held, partner, outgoing.id, incoming.id);
    expect(traded).not.toBe(held);
    expect(traded.revision).toBe(held.revision);
    expect(JSON.stringify(held)).toBe(before);
    expect(traded.league.teams[held.team].players.map(player => player.id)).toContain(incoming.id);
    expect(traded.league.teams[partner].players.map(player => player.id)).toContain(outgoing.id);
    expect(traded.league.teams[held.team].players.map(player => player.id)).not.toContain(outgoing.id);
    expect(traded.league.teams[partner].players.map(player => player.id)).not.toContain(incoming.id);
    expect(traded.games).toEqual(held.games);
    expect(traded.results).toEqual(held.results);
    expect(traded.league.stats).toEqual(held.league.stats);
    expect(tradeNbaSharedPlayers(traded, partner, outgoing.id, incoming.id)).toBe(traded);

    const after = advanceNbaSharedSeason(traded);
    expect(after.games.length).toBeGreaterThan(held.games.length);
    expect(after.games.slice(0, held.games.length)).toEqual(held.games);
    expect(after.results.slice(0, held.results.length)).toEqual(held.results);
    for (const game of after.games.slice(held.games.length)) {
      expect(clubSide(game, held.team)?.men.map(player => player.id)).not.toContain(outgoing.id);
    }
  });

  it('seeds tied clubs from regular scores even when a playoff rotation reverses their strength', () => {
    const source = createNbaSharedSeason(options);
    source.phase = 'postseason';
    source.league.round = NBA_SHARED_ROUNDS + 1;
    const boston = source.league.teams.BOS;
    const newYork = source.league.teams.NYK;
    Object.assign(boston, { wins: 1, losses: 1 });
    Object.assign(newYork, { wins: 1, losses: 1 });
    source.results = [
      { id: 'first', stage: 'regular', round: 1, home: 'BOS', away: 'NYK', homePoints: 103, awayPoints: 106 },
      { id: 'second', stage: 'regular', round: 2, home: 'NYK', away: 'BOS', homePoints: 96, awayPoints: 111 },
    ];
    for (const player of boston.players) player.ovr = 79;
    for (const player of newYork.players) player.ovr = 80;
    const reserve = boston.players.find(player => !boston.rotation?.includes(player.id))!;
    reserve.ovr = 99;

    expect(nbaStrength(boston)).toBeLessThan(nbaStrength(newYork));
    const rotated = setNbaSharedRotation(source, 0, reserve.id);
    expect(nbaStrength(rotated.league.teams.BOS)).toBeGreaterThan(nbaStrength(newYork));

    const withPlayoffScore = {
      ...rotated,
      results: [
        ...rotated.results,
        { id: 'playoff', stage: 'postseason' as const, round: source.league.round, home: 'BOS', away: 'NYK', homePoints: 60, awayPoints: 140 },
      ],
    };
    for (const world of [source, rotated, withPlayoffScore]) {
      expect(nbaSharedStandings(world, 'East').slice(0, 2).map(club => club.abbr)).toEqual(['BOS', 'NYK']);
    }
    for (const world of [source, rotated]) {
      const postseason = advanceNbaSharedSeason(world).postseason;
      const topSeedSeries = postseason.find(series => series.name === 'East R1');
      expect(topSeedSeries?.home).toBe('BOS');
    }
  });

  it('books an 82-game balanced season and reconciles its regular and playoff records', () => {
    const source = createNbaSharedSeason(options);
    const afterRegular = advanceNbaSharedSeason(setNbaSharedRotation(source, 0, source.athleteId), 100);
    expect(afterRegular.phase).toBe('postseason');
    expect(afterRegular.champion).toBeNull();
    expect(afterRegular.results).toHaveLength(30 * 82 / 2);
    expect(afterRegular.results.every(result => result.stage === 'regular')).toBe(true);

    const held = JSON.stringify(afterRegular);
    const settled = advanceNbaSharedSeason(afterRegular);
    expect(JSON.stringify(afterRegular)).toBe(held);
    expect(settled.phase).toBe('complete');
    expect(Object.keys(settled.league.teams)).toContain(settled.champion);
    expect(settled.league.champions).toContainEqual({ season: settled.league.season, team: settled.champion });
    expect(advanceNbaSharedSeason(settled)).toEqual(settled);

    const saved = nbaLiveStats(settled.league);
    expect(saved).not.toBeNull();
    const stats = nbaFoStats(saved!);
    const clubs = Object.values(settled.league.teams);
    expect(clubs).toHaveLength(30);
    for (const club of clubs) {
      const home = afterRegular.results.filter(result => result.home === club.abbr);
      const away = afterRegular.results.filter(result => result.away === club.abbr);
      const wins = home.filter(result => result.homePoints > result.awayPoints).length
        + away.filter(result => result.awayPoints > result.homePoints).length;
      expect(home).toHaveLength(41);
      expect(away).toHaveLength(41);
      expect(club.wins).toBe(wins);
      expect(club.losses).toBe(82 - wins);
      expect(stats.teams[club.abbr]).toMatchObject({
        g: 82,
        w: wins,
        pts: home.reduce((points, result) => points + result.homePoints, 0)
          + away.reduce((points, result) => points + result.awayPoints, 0),
        opp: home.reduce((points, result) => points + result.awayPoints, 0)
          + away.reduce((points, result) => points + result.homePoints, 0),
      });
    }
    expect(clubs.reduce((wins, club) => wins + club.wins, 0)).toBe(30 * 82 / 2);
    expect(new Set(settled.results.map(result => result.id)).size).toBe(settled.results.length);
    expect(settled.results.every(result => result.home !== result.away && result.homePoints !== result.awayPoints)).toBe(true);
    expect(new Set(settled.games.map(game => game.id)).size).toBe(settled.games.length);

    const regular = settled.games.filter(game => game.stage === 'regular' && clubSide(game, source.team));
    const playoffs = settled.results.filter(result => result.stage === 'postseason');
    expect(regular).toHaveLength(82);
    expect(regular.filter(game => game.box.home.team === source.team)).toHaveLength(41);
    expect(playoffs.length).toBeGreaterThan(0);
    const final = playoffs[playoffs.length - 1];
    const finalSeries = settled.postseason[settled.postseason.length - 1];
    expect(final.homePoints > final.awayPoints ? final.home : final.away).toBe(settled.champion);
    expect(finalSeries.winner).toBe(settled.champion);
    expect(Math.max(finalSeries.homeWins, finalSeries.awayWins)).toBe(4);
    expect(Math.min(finalSeries.homeWins, finalSeries.awayWins)).toBeLessThan(4);
    const resultsById = new Map(settled.results.map(result => [result.id, result]));

    let clubPoints = 0;
    let allowedPoints = 0;
    let clubWins = 0;
    let athletePoints = 0;
    let athleteGames = 0;
    let athleteStarts = 0;
    for (const game of regular) {
      const isHome = game.box.home.team === source.team;
      const own = isHome ? game.box.home : game.box.away;
      const other = isHome ? game.box.away : game.box.home;
      const athlete = own.men.find(player => player.id === source.athleteId);
      clubPoints += own.pts;
      allowedPoints += other.pts;
      clubWins += Number(own.pts > other.pts);
      athletePoints += athlete?.pts ?? 0;
      athleteGames += Number(athlete !== undefined);
      athleteStarts += Number(athlete?.starter === true);
    }
    for (const game of settled.games) {
      expect(resultsById.get(game.id)).toMatchObject({
        stage: game.stage,
        round: game.round,
        home: game.box.home.team,
        away: game.box.away.team,
        homePoints: game.box.home.pts,
        awayPoints: game.box.away.pts,
      });
      expect(game.box.home.team).not.toBe(game.box.away.team);
      expect(Math.abs(game.box.home.pts - game.box.away.pts)).toBe(game.box.margin);
      expect(game.box.margin).toBeGreaterThan(0);
      for (const side of [game.box.home, game.box.away]) {
        expect(new Set(side.men.map(player => player.id)).size).toBe(side.men.length);
        for (const stat of NBA_STAT_COLS) {
          expect(side.men.reduce((total, player) => total + player[stat], 0)).toBe(side[stat]);
        }
        expect(side.men.every(player => game.minutes[player.id] > 0)).toBe(true);
        expect(side.men.reduce((total, player) => total + game.minutes[player.id], 0)).toBe(240);
      }
    }

    expect(athleteGames).toBeGreaterThan(0);
    expect(athletePoints).toBeGreaterThan(0);
    expect(stats.teams[source.team]).toMatchObject({ g: 82, w: clubWins, pts: clubPoints, opp: allowedPoints });
    expect(stats.lines[`${source.team}|${source.athleteId}`])
      .toMatchObject({ g: athleteGames, gs: athleteStarts, tot: { pts: athletePoints } });
    expect(settled.league.teams[source.team].wins).toBe(clubWins);
  });
});
