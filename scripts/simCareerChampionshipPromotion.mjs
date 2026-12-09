/**
 * Full Championship Season Centre replays and promotion settlement for 1,000 worlds.
 * Run independently with --seasons=100 --offset=1000.
 * Negative controls: --seasons=64 --control=top-three and --seasons=250 --control=league-scoring.
 * Historical benchmark: docs/audits/SOCCER-CAREER-CHAMPIONSHIP-PLAYOFFS-2026-12-09.md.
 */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';

const { values } = parseArgs({ options: {
  seasons: { type: 'string', default: '1000' },
  offset: { type: 'string', default: '0' },
  control: { type: 'string' },
} });
const sample = Number(values.seasons);
const offset = Number(values.offset);
assert(Number.isInteger(sample) && sample > 0 && Number.isInteger(offset) && offset >= 0);
const controls = {
  'top-three': ['soccerCareerLeagueWorld', 'up = [...receipt.automatic, winner];', 'up = lowerOrder.slice(0, p.count);'],
  'league-scoring': ['soccerCareerChampionshipPromotion', 'const scale = neutral ? 0.55 : leg === 1 ? 0.60 : leg === 2 ? 0.90 : 0.88;', 'const scale = 1;'],
};
const change = values.control ? controls[values.control] : null;
if (values.control) assert(change, 'unknown negative control');
let changed = false;

const totals = () => ({ games: 0, scored: 0, draws: 0, scoreless: 0, fives: 0, extraTime: 0, extraGoals: 0, penalties: 0 });
const stats = { eliminator: totals(), firstLeg: totals(), secondLeg: totals(), final: totals() };
const average = (x, n) => x / n;
const day = { fixtures: 0, goals: 0, draws: 0, gap: 0, replays: 0, resultsOnly: 0 };
const winners = Array(6).fill(0);
let highSeedAdvances = 0;

const temp = await mkdtemp(join(tmpdir(), 'dukb-promotion-'));
try {
  const outfile = join(temp, 'promotion.mjs');
  await build({
    stdin: { contents: [
      'export { FALLBACK_CLUBS } from "./src/lib/soccerCareerEngine";',
      'export * from "./src/lib/soccerCareerLeagueWorld";',
      'export { CHAMPIONSHIP_PROMOTION_2026 } from "./src/lib/soccerCareerChampionshipPromotion";',
      'export { resolveSeasonDerbies } from "./src/lib/soccerCareerDerby";',
      'export { tableAt, deriveSeason } from "./src/lib/season/core";',
      'export { SOCCER, buildSoccerSeasonCtx } from "./src/lib/season/soccer";',
    ].join('\n'), resolveDir: process.cwd() },
    platform: 'node', format: 'esm', bundle: true, outfile, logLevel: 'silent',
    plugins: change ? [{
      name: 'broken-promotion',
      setup: ({ onLoad }) => onLoad({ filter: /soccerCareer(?:LeagueWorld|ChampionshipPromotion)\.ts$/ }, async ({ path }) => {
        if (!path.endsWith(`${change[0]}.ts`)) return;
        const source = await readFile(path, 'utf8');
        assert.equal(source.split(change[1]).length, 2, 'negative control failed to find its exact match');
        changed = true;
        return { contents: source.replace(change[1], change[2]), loader: 'ts' };
      }),
    }] : [],
  });
  assert(!change || changed, 'negative control never altered the build');
  const game = await import(pathToFileURL(outfile).href);
  const clubs = game.FALLBACK_CLUBS;
  for (let index = offset; index < offset + sample; index++) {
    const year = 2026 + index % 20;
    const career = {
      playerName: `Promotion audit ${index}`, position: 'CM', seasons: [], awards: [],
      currentClub: '', championshipPromotionRules: game.CHAMPIONSHIP_PROMOTION_2026,
    };
    const field = game.leagueWorldForYear(career, clubs, year).leagues.Championship;
    career.currentClub = field[Math.floor(index / 24) % field.length];
    const projected = game.prepareLeagueWorld(career, clubs, year);
    const finish = index % 24 + 1;
    const row = {
      year, age: 25, club: career.currentClub, clubCountry: career.currentClubCountry,
      clubTier: career.currentClubTier, type: 'playing', apps: 40, leagueApps: 38,
      goals: 5, assists: 4, rating: 6.8, yellowCards: 3, redCards: 0, cleanSheets: 0,
      leagueFinish: finish, leagueSize: 24, leagueTitle: finish === 1,
    };
    row.derbies = game.resolveSeasonDerbies({ club: row.club, league: 'Championship', year, clubs: projected,
      elite: [], position: 'CM', apps: row.apps, leagueApps: row.leagueApps, goals: row.goals,
      leagueTitle: row.leagueTitle, seedKey: `promotion-${index}` });
    game.recordLeagueWorldSeason(career, clubs, row);
    game.settleLeagueWorld(career, clubs, row);
    const archive = JSON.parse(JSON.stringify(row));
    const promotion = game.readChampionshipPromotion(archive);
    assert(promotion, `lost Championship office receipt in case ${index}`);
    const { playoffs, fixtures, automatic } = promotion;
    const qualified = [...automatic, ...playoffs.seeds];
    const final = playoffs.ties.find(tie => tie.stage === 'final');
    const winner = final.winner;
    const promoted = [...automatic, winner];
    const seed = playoffs.seeds.indexOf(winner);
    winners[seed]++;
    assert.deepEqual(archive.leagueWorld.movements.map(move => move.club), promoted, 'the three actual promoted clubs must match the receipt');
    if (finish <= 8) assert.equal(qualified[finish - 1], row.club);
    else assert(!qualified.includes(row.club));
    assert.equal(career.leagueWorld.leagues.Championship.length, 24);
    assert.equal(career.leagueWorld.leagues['Premier League'].length, 20);
    assert.equal(new Set(Object.values(career.leagueWorld.leagues).flat()).size, Object.values(career.leagueWorld.leagues).flat().length);
    for (const name of promoted) {
      assert(career.leagueWorld.leagues['Premier League'].includes(name));
      assert(!career.leagueWorld.leagues.Championship.includes(name));
    }
    for (const tie of playoffs.ties.filter(tie => tie.stage === 'semi')) highSeedAdvances += Number(tie.winner === tie.away);
    fixtures.forEach(match => {
      const stage = match.stage === 'semi' ? match.leg === 1 ? 'firstLeg' : 'secondLeg' : match.stage;
      const s = stats[stage];
      const [home, away] = match.regulation;
      const goals = home + away;
      s.games++;
      s.scored += goals;
      s.draws += Number(home === away);
      s.scoreless += Number(goals === 0);
      s.fives += Number(goals >= 5);
      s.extraTime += Number(!!match.extraTime);
      s.extraGoals += (match.extraTime ?? []).reduce((sum, n) => sum + n, 0);
      s.penalties += Number(!!match.penalties);
      if (match.penalties) assert(match.penalties[0] !== match.penalties[1]);
    });
    const context = game.buildSoccerSeasonCtx(career, clubs, archive);
    const replay = game.deriveSeason(game.SOCCER, archive, context);
    if (!replay || replay.mode !== 'table') {
      day.resultsOnly++;
      continue;
    }
    const table = game.tableAt(replay, replay.rounds.length);
    assert.deepEqual(table.slice(0, 8).map(standing => replay.labels[standing.slot].name), qualified, `replayed table changed a seed in case ${index}`);
    day.replays++;
    day.gap += table[0].pts - table.at(-1).pts;
    for (const round of replay.rounds) for (const [, , home, away] of round) {
      day.fixtures++;
      day.goals += home + away;
      day.draws += Number(home === away);
    }
  }

  // Sampling ranges allow for eleven observed finals and 22 observed legs per stage.
  const band = (value, [min, max], label) => assert(value >= min && value <= max, `${label} ${value} outside ${min} to ${max}`);
  const output = Object.fromEntries(Object.entries(stats).map(([stage, row]) => [stage, {
    games: row.games, goalRate: average(row.scored, row.games), drawRate: average(row.draws, row.games),
    scorelessRate: average(row.scoreless, row.games), fivePlusRate: average(row.fives, row.games),
    extraTimeRate: average(row.extraTime, row.games), penaltyRate: average(row.penalties, row.games),
    extraTimeGoalRate: row.extraTime ? average(row.extraGoals, row.extraTime) : null,
  }]));
  const semiAdvancement = average(highSeedAdvances, sample * 2);
  console.log(JSON.stringify({ seasons: sample, offset, winners, highSeedAdvances: semiAdvancement, stages: output,
    regularSeason: { ...day, goalsPerMatch: average(day.goals, day.fixtures), drawRate: average(day.draws, day.fixtures), pointsGap: average(day.gap, day.replays) },
  }, null, 2));
  if (sample >= 100) {
    band(output.firstLeg.goalRate, [1.24, 1.82], 'first leg regulation goals');
    band(output.secondLeg.goalRate, [1.95, 2.75], 'second leg regulation goals');
    band(output.final.goalRate, [1.0, 1.85], 'neutral final regulation goals');
    band(output.firstLeg.scorelessRate, [0.14, 0.36], 'first leg scoreless results');
    band(output.secondLeg.extraTimeRate, [0.13, 0.34], 'semifinals requiring extra time');
    band(output.final.penaltyRate, [0.11, 0.37], 'finals requiring penalties');
    band(semiAdvancement, [0.53, 0.82], 'higher-seed semifinal advancement');
    assert(winners[0] + winners[1] > winners[2] + winners[3] + winners[4] + winners[5], 'the two bye seeds should win a majority between them');
    assert(winners.every(count => count > 0), 'every qualifying position should have a route to promotion');
    assert(day.replays >= sample * 0.98, `too many table replays fall back to results only: ${day.resultsOnly}`);
  }
  console.log('PASS: promotion outcomes, playoff calibration and archived Championship tables');
} finally {
  await rm(temp, { force: true, recursive: true });
}
