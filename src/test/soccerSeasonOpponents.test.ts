import { describe, expect, it } from 'vitest';
import { CAREER_LEAGUE_SEASONS } from '@/data/careerLeagueSeasons';
import { advanceProSeason, FALLBACK_CLUBS, initCareer, type CareerState, type SeasonRecord } from '@/lib/soccerCareerEngine';
import { deriveSeason, disagreements, planMoments, tableAt, type DerivedSeason } from '@/lib/season/core';
import { buildSoccerSeasonCtx, SOCCER } from '@/lib/season/soccer';
import { decodeSoccerCareerSave, isSoccerCareerSave } from '@/lib/soccerCareerSave';

// Fictional saved seasons. Membership comes from the game's verified league data.
function seasonRow(extra: Partial<SeasonRecord> = {}): SeasonRecord {
  return {
    year: 2027, age: 26, club: 'Anderlecht', clubCountry: 'Belgium', clubTier: 3,
    apps: 32, leagueApps: 30, goals: 10, assists: 6, cleanSheets: 0,
    yellowCards: 2, redCards: 0, rating: 7.2, injury: null, injuryWeeks: 0,
    injurySevere: false, leagueTitle: false, domesticCup: false,
    championsLeague: false, worldCup: false, ballonDor: false, ballonDorRank: null,
    type: 'playing', intApps: 0, intGoals: 0, intAssists: 0, intRating: 0,
    tournament: null, tournamentResult: null, ...extra,
  };
}

function careerFor(row: SeasonRecord): CareerState {
  return {
    playerName: 'Opponent fixture', position: 'ST', seasons: [row], awards: [],
    phone: { world: { year: row.year, leagues: {}, ucl: '' } },
  } as unknown as CareerState;
}

function derive(row: SeasonRecord) {
  const career = careerFor(row);
  const before = JSON.stringify(career);
  const ctx = buildSoccerSeasonCtx(career, FALLBACK_CLUBS, row);
  const season = deriveSeason(SOCCER, row, ctx);
  expect(season).not.toBeNull();
  expect(JSON.stringify(career)).toBe(before);
  return { career, ctx, season: season! };
}

function withoutLabels(season: DerivedSeason) {
  return { ...season, labels: undefined };
}

function earlierClubSave(year: number, era: string, spelling: string, name: string, playerName: string, academyClub?: string) {
  const club = FALLBACK_CLUBS.find(c => c.name === name)!;
  const stats = { pace: 87, shooting: 87, passing: 87, dribbling: 87, defending: 87, physical: 87, reflexes: 87 };
  const random = Math.random, clock = Date.now;
  let seed = 12334;
  Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  Date.now = () => Date.parse(`${year}-08-01T12:00:00Z`);
  try {
    const academy = initCareer(playerName, club.country, 'ST', era, stats, 87,
      year - 1, FALLBACK_CLUBS, null, 95, null, null, academyClub);
    const start: CareerState = { ...academy, phase: 'playing', age: 21, currentClub: spelling,
      currentClubCountry: club.country, currentClubTier: club.tier, currentClubColor: club.color,
      currentLeague: club.league, contractYearsLeft: 3 };
    seed = 1388345441;
    return JSON.stringify(advanceProSeason(start, FALLBACK_CLUBS));
  } finally {
    Math.random = random;
    Date.now = clock;
  }
}

function expectNamesOnly(row: SeasonRecord, ctx: ReturnType<typeof buildSoccerSeasonCtx>, season: DerivedSeason) {
  const controlCtx = { ...ctx, named: [] };
  const control = deriveSeason(SOCCER, row, controlCtx);
  expect(control).not.toBeNull();
  // The control must remove real names, otherwise it would prove nothing.
  expect(control!.labels).not.toEqual(season.labels);
  expect(withoutLabels(season)).toEqual(withoutLabels(control!));
  expect(planMoments(SOCCER, row, ctx, season)).toEqual(planMoments(SOCCER, row, controlCtx, control!));
  expect(disagreements(SOCCER, row, ctx, season)).toEqual([]);
}

function leagueOpponents(league: string, own: string) {
  return FALLBACK_CLUBS.filter(c => c.league === league && c.name !== own).map(c => c.name);
}

function expectBelgianNames(season: DerivedSeason) {
  const opponents = season.labels.slice(1);
  expect(season.labels[0].name).toBe('Anderlecht');
  expect(opponents).toHaveLength(17);
  expect(opponents.every(l => l.named)).toBe(true);
  expect(new Set(opponents.map(l => l.name))).toEqual(new Set(leagueOpponents('Belgian Pro League', 'Anderlecht')));
  for (const label of opponents) {
    const slot = season.labels.indexOf(label);
    const games = season.games.filter(g => g.opp === slot);
    expect(games).toHaveLength(2);
    expect(games.filter(g => g.home)).toHaveLength(1);
  }
}

describe('Soccer Career Season Centre opponent names', () => {
  it.each([
    ['Cremonese', 2022, 20], ['Cremonese', 2025, 20], ['Benevento', 2017, 20], ['Benevento', 2020, 20],
    ['Empoli', 2002, 18], ['Empoli', 2005, 20], ['Empoli', 2024, 20],
  ] as const)('names verified %s without changing settled %i results', (opponent, year, leagueSize) => {
    const row = seasonRow({ year, club: 'Lazio', clubCountry: 'Italy', leagueFinish: 7, leagueSize });
    const { ctx, season } = derive(row);
    expect(ctx.mode).toBe('table');
    expect(season.labels.filter(label => label.name === opponent)).toHaveLength(1);
    const slot = season.labels.findIndex(label => label.name === opponent);
    expect(season.games.filter(game => game.opp === slot).map(game => Number(game.home)).sort()).toEqual([0, 1]);
    const previousCtx = { ...ctx, named: ctx.named.filter(name => name !== opponent) };
    expect(previousCtx.named).toHaveLength(ctx.named.length - 1);
    const previous = deriveSeason(SOCCER, row, previousCtx)!;
    expect(previous.labels.some(label => label.name === opponent)).toBe(false);
    expect(withoutLabels(previous)).toEqual(withoutLabels(season));
    expect(planMoments(SOCCER, row, previousCtx, previous)).toEqual(planMoments(SOCCER, row, ctx, season));
    expect(tableAt(season, season.games.length).findIndex(entry => entry.slot === 0) + 1).toBe(7);
  });

  it.each([1997, 2001, 2024])('names Montpellier twice without changing PSG replay results in %i', year => {
    const row = seasonRow({ year, club: 'PSG', clubCountry: 'France', leagueFinish: 7, leagueSize: 18 });
    const { ctx, season } = derive(row);
    expect(ctx.mode).toBe('table');
    expect(season.labels.filter(label => label.name === 'Montpellier')).toHaveLength(1);
    const slot = season.labels.findIndex(label => label.name === 'Montpellier');
    expect(season.games.filter(game => game.opp === slot).map(game => game.home).sort()).toEqual([false, true]);
    const oldCtx = { ...ctx, named: ctx.named.filter(name => name !== 'Montpellier') };
    const old = deriveSeason(SOCCER, row, oldCtx)!;
    expect(old.labels.some(label => label.name === 'Montpellier')).toBe(false);
    expect(withoutLabels(old)).toEqual(withoutLabels(season));
    expect(planMoments(SOCCER, row, oldCtx, old)).toEqual(planMoments(SOCCER, row, ctx, season));
  });

  it.each([
    ['Cremonese', 2025, 'Lazio', 'Italy', 20], ['Benevento', 2020, 'Lazio', 'Italy', 20],
    ['Empoli', 2002, 'Lazio', 'Italy', 18], ['Montpellier', 1997, 'PSG', 'France', 18],
  ] as const)('labels an unidentified opponent as %s without moving already named %i fixtures', (opponent, year, club, clubCountry, leagueSize) => {
    const row = seasonRow({ year, club, clubCountry, leagueSize, leagueFinish: 7 });
    const { ctx, season } = derive(row);
    const newlyLinked = [
      'Cremonese', 'Benevento', 'Empoli', 'Montpellier', 'Sampdoria', 'Metz', 'Saint-Etienne', 'Guingamp', 'Palermo', 'Sochaux',
      'Nancy', 'Grenoble', 'Boulogne', 'Dijon', 'Reims', 'Ascoli', 'Cesena', 'Modena', 'Padova', 'Pisa', 'Verona',
    ];
    const previousCtx = { ...ctx, named: ctx.named.filter(name => !newlyLinked.includes(name)), historicalLinkedNames: undefined };
    const previous = deriveSeason(SOCCER, row, previousCtx)!;
    const slot = season.labels.findIndex(label => label.name === opponent);
    expect(slot).toBeGreaterThan(0);
    expect(previous.labels[slot]?.named).toBe(false);
    for (const [index, label] of previous.labels.entries()) {
      if (label.named) expect(season.labels[index]).toEqual(label);
    }
    expect(withoutLabels(season)).toEqual(withoutLabels(previous));
    expect(planMoments(SOCCER, row, ctx, season)).toEqual(planMoments(SOCCER, row, previousCtx, previous));
    expect(season.games.filter(game => game.opp === slot).map(game => game.home).sort()).toEqual([false, true]);

    const unordered = deriveSeason(SOCCER, row, { ...ctx, historicalLinkedNames: undefined })!;
    expect(previous.labels.some((label, index) => label.named && label.name !== unordered.labels[index]?.name)).toBe(true);
  });

  it.each(['title', 'rivalry'])('does not duplicate a newly linked club identified by a saved %s', detail => {
    const spelling = 'US Cremonese';
    const row = seasonRow({ year: 2025, club: 'Lazio', clubCountry: 'Italy', leagueSize: 20, leagueFinish: 7 });
    const career = careerFor(row);
    if (detail === 'title') {
      career.phone!.world!.leagues['Serie A'] = spelling;
    } else {
      row.derbies = [{ rival: spelling, name: 'Saved rivalry', kind: 'rivalry', meetings: [
        { home: true, gf: 2, ga: 1, played: true, goals: 1 },
        { home: false, gf: 1, ga: 1, played: true, goals: 0 },
      ] }];
    }
    const bytes = JSON.stringify(career);
    const ctx = buildSoccerSeasonCtx(career, FALLBACK_CLUBS, row);
    const season = deriveSeason(SOCCER, row, ctx)!;
    expect(season.labels.filter(label => label.name.endsWith('Cremonese')).map(label => label.name)).toEqual([spelling]);
    if (detail === 'title') {
      expect(season.labels[tableAt(season, 38)[0].slot].name).toBe(spelling);
    } else {
      expect(season.games.filter(game => game.fixedKey === spelling).map(game => [game.home, game.us, game.them]).sort())
        .toEqual([[false, 1, 1], [true, 2, 1]]);
    }
    expect(JSON.stringify(career)).toBe(bytes);
  });

  it.each([
    [1997, '90s', 'Montpellier HSC', 16], [1998, '90s', 'Montpellier Hérault SC', 13],
    [1999, '90s', 'Montpellier-Hérault SC', 14], [2001, '2000-04', 'Montpellier HSC', 10],
  ] as const)('keeps archived Division 1 results and the original Montpellier name in %i', (year, era, spelling, finish) => {
    const raw = earlierClubSave(year, era, spelling, 'Montpellier', 'Historical Montpellier Fixture');
    const decoded = decodeSoccerCareerSave(raw);
    expect(decoded.version).toBe(0);
    if (!isSoccerCareerSave(decoded.value)) throw new Error('The earlier archive must be a readable career save.');
    const career = decoded.value as CareerState;
    const row = career.seasons.at(-1)!;
    expect(row).toMatchObject({ year, club: spelling, leagueFinish: finish, leagueSize: 18 });
    const ctx = buildSoccerSeasonCtx(career, FALLBACK_CLUBS, row);
    expect(ctx.mode).toBe('table');
    expect(ctx.league).toEqual({ key: 'Ligue 1', name: 'Division 1' });
    const season = deriveSeason(SOCCER, row, ctx)!;
    expect(season.labels[0].name).toBe(spelling);
    expect(season.labels.slice(1).map(label => label.name)).not.toContain('Montpellier');
    expect(season.games).toHaveLength(34);
    expect(tableAt(season, 34).findIndex(entry => entry.slot === 0) + 1).toBe(finish);
    expect(JSON.stringify(career)).toBe(raw);

    const reserveRow = { ...row, club: 'Montpellier Hérault B' };
    const reserve = buildSoccerSeasonCtx(career, FALLBACK_CLUBS, reserveRow);
    expect(reserve).toMatchObject({ league: null, mode: 'results' });
    expect(JSON.stringify(career)).toBe(raw);
  });

  it.each([
    ['Sampdoria', 'US Sampdoria', 1998, '90s', 'Serie A', 10, 18],
    ['Sampdoria', 'UC Sampdoria', 2005, '2005-09', 'Serie A', 14, 20],
    ['Sampdoria', 'UC Sampdoria', 2020, '2020s', 'Serie A', 13, 20],
    ['Metz', 'FC Metz', 1997, '90s', 'Ligue 1', 10, 18],
    ['Metz', 'FC Metz', 2023, '2020s', 'Ligue 1', 12, 18],
    ['Saint-Etienne', 'St Etienne', 1995, '90s', 'Ligue 1', 14, 20],
    ['Saint-Etienne', 'St Etienne', 2020, '2020s', 'Ligue 1', 17, 20],
    ['Guingamp', 'En Avant Guingamp', 1997, '90s', 'Ligue 1', 11, 18],
    ['Guingamp', 'En Avant Guingamp', 2000, '2000-04', 'Ligue 1', 13, 18],
    ['Guingamp', 'En Avant Guingamp', 2001, '2000-04', 'Ligue 1', 11, 18],
    ['Palermo', 'US Città di Palermo', 2005, '2005-09', 'Serie A', 18, 20],
    ['Palermo', 'US Città di Palermo', 2016, '2015-19', 'Serie A', 15, 20],
    ['Sochaux', 'FC Sochaux-Montbéliard', 1998, '90s', 'Ligue 1', 11, 18],
    ['Sochaux', 'FC Sochaux-Montbéliard', 2001, '2000-04', 'Ligue 1', 15, 18],
    ['Nancy', 'AS Nancy-Lorraine', 1998, '90s', 'Ligue 1', 12, 18],
    ['Grenoble', 'Grenoble Foot 38', 2009, '2005-09', 'Ligue 1', 15, 20],
    ['Boulogne', 'US Boulogne-sur-mer CO', 2009, '2005-09', 'Ligue 1', 14, 20],
    ['Boulogne', "U.S. Boulogne Cote d'Opale", 2009, '2005-09', 'Ligue 1', 16, 20],
    ['Dijon', 'Dijon FCO', 2020, '2020s', 'Ligue 1', 12, 20],
    ['Reims', 'Stade de Reims', 2020, '2020s', 'Ligue 1', 11, 20],
    ['Ascoli', 'Ascoli Calcio', 2005, '2005-09', 'Serie A', 11, 20],
    ['Cesena', 'AC Cesena', 2014, '2010-14', 'Serie A', 15, 20],
    ['Modena', 'Modena FC', 2002, '2000-04', 'Serie A', 11, 18],
    ['Padova', 'Calcio Padova', 1995, '90s', 'Serie A', 13, 18],
    ['Verona', 'Hellas Verona', 2001, '2000-04', 'Serie A', 11, 18],
    ['Verona', 'Hellas Verona FC', 2014, '2010-14', 'Serie A', 14, 20],
  ] as const)('keeps the accepted %s archive under %s in %i', (name, spelling, year, era, league, finish, size) => {
    const player = name === 'Saint-Etienne' || name === 'Guingamp' ? 'Historical Ligue Fixture' : 'Historical League Fixture';
    const raw = earlierClubSave(year, era, spelling, name, player);
    const { version, value } = decodeSoccerCareerSave(raw);
    expect(version).toBe(0);
    if (!isSoccerCareerSave(value)) throw new Error('The earlier archive must be a readable career save.');
    const career = value as CareerState;
    const row = career.seasons.at(-1)!;
    expect(row).toMatchObject({ year, club: spelling, leagueFinish: finish, leagueSize: size });
    const ctx = buildSoccerSeasonCtx(career, FALLBACK_CLUBS, row);
    const replay = deriveSeason(SOCCER, row, ctx)!;
    expect(ctx.mode).toBe('table');
    expect(ctx.league?.key).toBe(league);
    expect(replay.labels[0].name).toBe(spelling);
    expect(replay.labels.slice(1).map(label => label.name)).not.toContain(name);
    expect(replay.games).toHaveLength((size - 1) * 2);
    expect(tableAt(replay, replay.games.length).findIndex(entry => entry.slot === 0) + 1).toBe(finish);
    expect(JSON.stringify(career)).toBe(raw);
  });

  it.each([
    ['Sampdoria', 'Benevento', 'Lazio', 'Italy', 2020, 20],
    ['Metz', 'Montpellier', 'PSG', 'France', 1997, 18],
  ] as const)('adds %s without moving %s or another established replay opponent', (opponent, alreadyLinked, club, country, year, leagueSize) => {
    const row = seasonRow({ club, clubCountry: country, year, leagueSize, leagueFinish: 7 });
    const { ctx: current } = derive(row);
    const earlierLink = (name: string) => name !== 'Saint-Etienne' && name !== 'Guingamp' && name !== 'Verona';
    const ctx = { ...current, named: current.named.filter(earlierLink), historicalLinkedNames: current.historicalLinkedNames?.filter(earlierLink) };
    const season = deriveSeason(SOCCER, row, ctx)!;
    const previousCtx = { ...ctx, named: ctx.named.filter(name => name !== opponent) };
    const previous = deriveSeason(SOCCER, row, previousCtx)!;
    expect(ctx.historicalLinkedNames).toEqual([alreadyLinked, opponent]);
    const slot = season.labels.findIndex(label => label.name === opponent);
    expect(previous.labels[slot].named).toBe(false);
    expect(previous.labels.findIndex(label => label.name === alreadyLinked)).toBeGreaterThan(0);
    expect(season.labels.filter((label, index) => index !== slot || label.name !== opponent))
      .toEqual(previous.labels.filter((_, index) => index !== slot));
    expect(season.games.filter(game => game.opp === slot).map(game => game.home).sort()).toEqual([false, true]);
    expect(withoutLabels(season)).toEqual(withoutLabels(previous));

    const oldOrder = deriveSeason(SOCCER, row, { ...ctx, historicalLinkedNames: [opponent, alreadyLinked] })!;
    expect(oldOrder.labels[slot].name).toBe(alreadyLinked);
  });

  it.each([
    ['Guingamp', 1997, 18], ['Saint-Etienne', 2020, 20],
  ] as const)('adds %s after previously named PSG fixtures in %i', (opponent, year, leagueSize) => {
    const row = seasonRow({ club: 'PSG', clubCountry: 'France', year, leagueSize, leagueFinish: 7 });
    const { ctx: current } = derive(row);
    const earlierLink = (name: string) => name !== 'Dijon' && name !== 'Reims';
    const ctx = { ...current, named: current.named.filter(earlierLink), historicalLinkedNames: current.historicalLinkedNames?.filter(earlierLink) };
    const season = deriveSeason(SOCCER, row, ctx)!;
    expect(ctx.historicalLinkedNames).toEqual(['Montpellier', 'Metz', opponent]);
    const previousCtx = { ...ctx, named: ctx.named.filter(name => name !== opponent) };
    const previous = deriveSeason(SOCCER, row, previousCtx)!;
    const slot = season.labels.findIndex(label => label.name === opponent);
    expect(slot).toBeGreaterThan(0);
    expect(previous.labels[slot].named).toBe(false);
    expect(season.labels.filter((_, index) => index !== slot)).toEqual(previous.labels.filter((_, index) => index !== slot));
    expect(season.games.filter(game => game.opp === slot).map(game => game.home).sort()).toEqual([false, true]);
    expect(withoutLabels(season)).toEqual(withoutLabels(previous));

    const early = deriveSeason(SOCCER, row, { ...ctx, historicalLinkedNames: [opponent, 'Montpellier', 'Metz'] })!;
    expect(early.labels[slot].name).toBe('Metz');
  });

  it.each([
    ['Palermo', 'Lazio', 'Italy', 2005, 20, ['Empoli', 'Sampdoria']],
    ['Sochaux', 'PSG', 'France', 2001, 18, ['Montpellier', 'Metz', 'Guingamp']],
  ] as const)('adds %s without moving earlier linked opponents or results in the %s replay', (opponent, club, country, year, leagueSize, earlier) => {
    const row = seasonRow({ club, clubCountry: country, year, leagueSize, leagueFinish: 7 });
    const { ctx: current } = derive(row);
    const beforeAscoli = (name: string) => name !== 'Ascoli';
    const ctx = { ...current, named: current.named.filter(beforeAscoli), historicalLinkedNames: current.historicalLinkedNames?.filter(beforeAscoli) };
    const season = deriveSeason(SOCCER, row, ctx)!;
    expect(ctx.historicalLinkedNames).toEqual([...earlier, opponent]);
    const previousCtx = { ...ctx, named: ctx.named.filter(name => name !== opponent) };
    const previous = deriveSeason(SOCCER, row, previousCtx)!;
    const slot = season.labels.findIndex(label => label.name === opponent);
    expect(slot).toBeGreaterThan(0);
    expect(previous.labels[slot].named).toBe(false);
    expect(season.labels.filter((_, index) => index !== slot)).toEqual(previous.labels.filter((_, index) => index !== slot));
    expect(season.games.filter(game => game.opp === slot).map(game => game.home).sort()).toEqual([false, true]);
    expect(withoutLabels(season)).toEqual(withoutLabels(previous));

    const early = deriveSeason(SOCCER, row, { ...ctx, historicalLinkedNames: [opponent, ...earlier] })!;
    expect(early.labels[slot].name).toBe(earlier.at(-1));
  });

  it.each([
    [2009, '2005-09', 'PSG', 'Historical Montpellier Fixture', [['Nancy', '1 H,20 A'], ['Grenoble', '17 H,36 A'], ['Boulogne', '5 H,24 A']], 'Marseille', [13, 3, 0]],
    [2020, '2020s', 'PSG', 'Historical Montpellier Fixture', [['Dijon', '8 A,27 H'], ['Reims', '5 H,24 A']], 'Marseille', [4, 3, 1]],
    [2014, '2010-14', 'Lazio', 'Historical Lazio Fixture', [['Cesena', '13 H,32 A'], ['Verona', '5 H,24 A']], 'Roma', [3, 2, 3]],
    [2025, '2020s', 'Lazio', 'Historical Lazio Fixture', [['Pisa', '11 H,30 A'], ['Verona', '9 H,28 A']], 'Roma', [13, 2, 1]],
  ] as const)('fills only unidentified fixture slots in %i', (year, era, club, player, opponents, rival, derby) => {
    const raw = earlierClubSave(year, era, club, club, player, rival === 'Roma' ? 'Roma' : undefined);
    const { value } = decodeSoccerCareerSave(raw);
    if (!isSoccerCareerSave(value)) throw new Error('The earlier archive must be a readable career save.');
    const career = value as CareerState;
    const row = career.seasons.at(-1)!;
    const ctx = buildSoccerSeasonCtx(career, FALLBACK_CLUBS, row);
    const matches = deriveSeason(SOCCER, row, ctx)!;
    const added = new Set<string>(opponents.map((pair: readonly [string, string]) => pair[0]));
    const previousCtx = { ...ctx, named: ctx.named.filter(name => !added.has(name)) };
    const previous = deriveSeason(SOCCER, row, previousCtx)!;
    for (const [name, rounds] of opponents) {
      const slot = matches.labels.findIndex(label => label.name === name);
      expect(slot).toBeGreaterThan(0);
      expect(previous.labels[slot].named).toBe(false);
      expect(matches.games.filter(game => game.opp === slot).map(game => game.md + (game.home ? ' H' : ' A')).join(',')).toBe(rounds);
    }
    for (const [index, label] of matches.labels.entries()) {
      if (!added.has(label.name)) expect(label).toEqual(previous.labels[index]);
    }
    expect(withoutLabels(matches)).toEqual(withoutLabels(previous));
    expect(tableAt(matches, matches.games.length)).toEqual(tableAt(previous, previous.games.length));
    expect(planMoments(SOCCER, row, ctx, matches)).toEqual(planMoments(SOCCER, row, previousCtx, previous));
    const recorded = matches.games.find(game => game.md === derby[0] && game.fixedKey === rival);
    expect([recorded?.md, recorded?.us, recorded?.them]).toEqual(derby);
    expect(JSON.stringify(career)).toBe(raw);

    const reordered = deriveSeason(SOCCER, row, { ...ctx, historicalLinkedNames: undefined })!;
    expect(previous.labels.some((label, index) => label.named && label.name !== reordered.labels[index]?.name)).toBe(true);
  });

  it('keeps the older Pisa results and does not add a reconstructed table to the old points format', () => {
    const raw = earlierClubSave(1990, '90s', 'Pisa SC', 'Pisa', 'Historical League Fixture');
    const { value } = decodeSoccerCareerSave(raw);
    if (!isSoccerCareerSave(value)) throw new Error('The earlier archive must be a readable career save.');
    const career = value as CareerState;
    const row = career.seasons.at(-1)!;
    const ctx = buildSoccerSeasonCtx(career, FALLBACK_CLUBS, row);
    const replay = deriveSeason(SOCCER, row, ctx)!;
    expect(row).toMatchObject({ year: 1990, club: 'Pisa SC', leagueFinish: 11, leagueSize: 18 });
    expect(ctx).toMatchObject({ mode: 'results', why: 'format' });
    expect(replay.labels[0].name).toBe('Pisa SC');
    expect(replay.labels.slice(1).some(label => label.name === 'Pisa')).toBe(false);
    expect(replay.games).toHaveLength(34);
    expect(tableAt(replay, replay.games.length)).toEqual([]);
    expect(JSON.stringify(career)).toBe(raw);
  });

  it('names every Anderlecht opponent on an old save without a league finish or size', () => {
    const row = seasonRow({ leagueApps: undefined });
    const { ctx, season } = derive(row);
    expect(ctx.mode).toBe('results');
    expect(ctx.why).toBe('nofinish');
    expect(season.games).toHaveLength(34);
    expect(tableAt(season, season.games.length)).toEqual([]);
    expectBelgianNames(season);
    expectNamesOnly(row, ctx, season);
  });

  it('keeps real opponent names when a severe injury removes the final table', () => {
    const row = seasonRow({ apps: 14, leagueApps: 14, goals: 4, assists: 3,
      injury: 'ACL', injuryWeeks: 28, injurySevere: true });
    const { ctx, season } = derive(row);
    expect(ctx.mode).toBe('results');
    expect(ctx.why).toBe('severe');
    expect(tableAt(season, season.games.length)).toEqual([]);
    expectBelgianNames(season);
    expect(season.games.some(g => g.why === 'injured')).toBe(true);
    expectNamesOnly(row, ctx, season);
  });

  it('names real opponents in a conference league without claiming a full table', () => {
    const row = seasonRow({ club: 'Inter Miami', clubCountry: 'USA', clubTier: 2 });
    const { ctx, season } = derive(row);
    expect(ctx.mode).toBe('results');
    expect(season.games).toHaveLength(38);
    expect(tableAt(season, season.games.length)).toEqual([]);
    const allowed = new Set(leagueOpponents('MLS', row.club));
    const opponents = season.labels.slice(1);
    expect(opponents).toHaveLength(19);
    expect(opponents.every(l => l.named && allowed.has(l.name))).toBe(true);
    expect(new Set(opponents.map(l => l.name)).size).toBe(opponents.length);
    expectNamesOnly(row, ctx, season);
  });

  it('uses the known split-league clubs without inventing additional real members', () => {
    const row = seasonRow({ club: 'Red Bull Salzburg', clubCountry: 'Austria' });
    const { ctx, season } = derive(row);
    expect(ctx.mode).toBe('results');
    expect(tableAt(season, season.games.length)).toEqual([]);
    const allowed = new Set(leagueOpponents('Austrian Bundesliga', row.club));
    const named = season.labels.slice(1).filter(l => l.named);
    expect(named).toHaveLength(11);
    expect(new Set(named.map(l => l.name))).toEqual(allowed);
    expectNamesOnly(row, ctx, season);
  });

  it('keeps a table season on its saved finish while naming its complete league', () => {
    const row = seasonRow({ leagueFinish: 5, leagueSize: 18 });
    const { ctx, season } = derive(row);
    expect(ctx.mode).toBe('table');
    expectBelgianNames(season);
    expect(tableAt(season, season.games.length).findIndex(r => r.slot === 0) + 1).toBe(5);
    expectNamesOnly(row, ctx, season);
  });

  it('names only the historical members when a past season has no saved finish', () => {
    const row = seasonRow({ year: 2017, club: 'Newcastle', clubCountry: 'England' });
    const { ctx, season } = derive(row);
    expect(ctx.mode).toBe('results');
    const allowed = new Set(CAREER_LEAGUE_SEASONS['Premier League'][2017].clubs);
    const named = season.labels.slice(1).filter(l => l.named);
    expect(named.length).toBeGreaterThan(0);
    expect(named.every(l => allowed.has(l.name) && l.name !== row.club)).toBe(true);
    expect(named.map(l => l.name)).not.toContain('Sunderland');
    expect(named.map(l => l.name)).not.toContain('Coventry City');
    expect(new Set(named.map(l => l.name)).size).toBe(named.length);
    expectNamesOnly(row, ctx, season);
  });

  it('recognises an existing club spelling without making that club its own opponent', () => {
    const row = seasonRow({ club: 'Manchester City', clubCountry: 'England', clubTier: 1 });
    const { ctx, season } = derive(row);
    expect(ctx.mode).toBe('results');
    expect(season.labels[0].name).toBe('Manchester City');
    const opponents = season.labels.slice(1);
    expect(opponents).toHaveLength(19);
    expect(opponents.every(l => l.named)).toBe(true);
    expect(new Set(opponents.map(l => l.name))).toEqual(new Set(leagueOpponents('Premier League', 'Man City')));
    expect(opponents.map(l => l.name)).not.toContain('Man City');
    expect(opponents.map(l => l.name)).not.toContain('Manchester City');
    expectNamesOnly(row, ctx, season);
  });

  it('does not backfill current Belgian members into an unverified historical season', () => {
    const { ctx, season } = derive(seasonRow({ year: 2015 }));
    expect(ctx.mode).toBe('results');
    expect(ctx.named).toEqual([]);
    expect(season.labels.slice(1).every(l => !l.named)).toBe(true);
    expect(tableAt(season, season.games.length)).toEqual([]);
  });
});
