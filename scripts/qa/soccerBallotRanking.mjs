/** Run the two award modes on paired, reproducible careers and reload every
 * ballot. A title count alone cannot compare awards with different weights. */
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { bundleTransferBrief } from './careerTransferBriefKit.mjs';

const { value: { engine, saves } } = await bundleTransferBrief();
const { outputFiles } = await build({
  stdin: { contents: "export * from './src/lib/soccerBallotComparison';export { ballotField } from './src/lib/soccerBallotSeason';export { ballotAmbition } from './src/lib/soccerCareerAmbitions';",
    resolveDir: process.cwd() },
  platform: 'node', bundle: true, format: 'esm', write: false,
});
const { ballotComparison, ballotSummary, scoringGap, ballotAmbition, ballotField } =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
let comparisons = 0;
let chases = 0;
let withKeepers = 0, withTeammates = 0;
const seasonYears = new Set();
function checkField(night, row, label) {
  assert.equal(night.year, row.year, label);
  const { team, total, keepers, seasonRow } = ballotField(night, row);
  assert.equal(seasonRow, row, label);
  const ownClub = night.nominees.filter(n => n.club === row.club);
  assert.deepEqual(team, ownClub, label + ' shortlist club');
  assert.deepEqual(keepers, night.nominees.filter(n => n.position === 'GK'), label + ' goalkeepers');
  assert.equal(total, ownClub.reduce((sum, n) => sum + n.points, 0), label + ' shortlist club points');
  return { keepers: keepers.map(n => [n.name, n.points, n.rolePoints, n.performance]), total,
    team: team.map(n => [n.name, n.isPlayer, n.points]) };
}
const panels = [
  ['Real Madrid', 2023],
  ['Liverpool', 2003],
  ['Ajax', 2013],
  ['Flamengo', 2023],
  ['Celtic', 2023],
  ['Everton', 2023],
];
// Add one ballot year from the missing half-decade pools, plus the real
// cancellation year and the transition to the summer 2025 tournament.
const historyPanels = [
  ['Liverpool', 1993], ['Real Madrid', 1997], ['Liverpool', 2007],
  ['Real Madrid', 2018], ['Liverpool', 2019], ['Chelsea', 2023], ['Liverpool', 2024],
];
const positions = ['ST', 'LW', 'RW', 'CAM', 'CM', 'CDM', 'LB', 'RB', 'CB', 'GK'];
const savedRandom = Math.random;
// Independent scoring table, so a change in engine weights cannot silently
// change the explanation for a fourth place finish. Do not import its scorer.
const titles = new Map(Object.entries({
  'World Cup': 22, UCL: 18, Continental: 11, League: 9, ClubCup: 6,
  'Club World Cup': 6, 'Nations League': 4, Cup: 3, Shield: 1, Supercup: 1,
}));
const reviews = [];
function line(vote) {
  const achieved = [...new Set(vote.trophies)];
  for (const title of achieved) assert(titles.has(title), 'Unexpected title ' + title);
  const honours = achieved.reduce((n, title) => n + titles.get(title), 0);
  const production = vote.goals + vote.assists / 2;
  const performance = Math.max(production, vote.rolePoints);
  return { goals: vote.goals, assists: vote.assists, titles: achieved.length, production,
    performance, honours, raw: performance + honours };
}
function reviewBallot(night, label) {
  const own = line(night.vote);
  const rivals = night.nominees.filter(n => !n.isPlayer).map(n => {
    const rival = line(n);
    assert.equal(rival.raw, n.points, label + ' rival point breakdown');
    return rival;
  });
  assert.equal(night.playerPoints, night.vote.eligible ? own.raw : 0, label + ' raw score');
  if (!night.vote.eligible) return;
  const leader = rivals[0];
  const player = night.nominees.find(n => n.isPlayer);
  const awarded = player?.points ?? own.raw;
  for (const [i, nominee] of night.nominees.entries()) {
    const card = ballotComparison(night, i + 1);
    if (nominee.isPlayer) {
      assert.equal(card, null, label + ' self comparison');
      continue;
    }
    assert.ok(card && ballotSummary(card), label + ' missing comparison with #' + (i + 1));
    assert.equal(card.you.points, awarded);
    assert.equal(card.rival.points, nominee.points);
    assert.equal(card.against, i + 1);
    assert.equal(card.rank, night.playerRank);
    const gap = scoringGap(card.you, nominee.points);
    for (const stat of ['goals', 'assists']) {
      const trial = extra => line({ ...night.vote, [stat]: own[stat] + extra }).raw;
      assert(Number.isInteger(gap[stat]) && gap[stat] >= 0);
      assert(trial(gap[stat]) > nominee.points, label + ' insufficient ' + stat);
      if (gap[stat]) assert(trial(gap[stat] - 1) <= nominee.points, label + ' overstated ' + stat);
    }
    comparisons++;
  }
  const ahead = rivals.filter(n => n.raw >= awarded).length;
  if (player) assert.equal(night.playerRank, ahead + 1, label + ' result disagrees with displayed scores or tie order');
  else assert.equal(ahead, 10, label + ' omitted despite beating the cutoff');
  const leadsAll = rivals.every(r => own.goals > r.goals && own.assists > r.assists && own.titles > r.titles);
  const beatsWinnerCounts = own.goals > leader.goals && own.assists > leader.assists && own.titles > leader.titles;
  const leadsWeighted = own.performance >= leader.performance && own.honours >= leader.honours && own.raw > leader.raw;
  if (leadsWeighted) assert.equal(night.playerRank, 1, label + ' better performance and honours lost');
  if (night.playerRank !== 1 && beatsWinnerCounts) {
    assert(leader.honours > own.honours || leader.performance > own.performance || leader.raw === own.raw, label);
  }
  if (night.playerRank === 4 && beatsWinnerCounts) {
    const finalists = night.nominees.slice(0, 4).map(p => ({
      position: p.position, goals: p.goals, assists: p.assists, trophies: p.trophies, stats: p.performance, role: p.rolePoints, points: p.points,
    }));
    console.log('Fourth vs first', JSON.stringify({ label, year: night.year, finalists }));
  }
  reviews.push({ label, rank: night.playerRank, leadsAll, beatsWinnerCounts, leadsWeighted, own, leader, awarded });
}

function sample(clubName, year) {
  const club = engine.FALLBACK_CLUBS.find(team => team.name === clubName);
  assert.ok(club, 'Club missing from offline dataset: ' + clubName);
  const results = [];
  let ballots = 0, outright = 0, close = 0, excluded = 0;
  const era = Math.floor(year / 10) * 10 + 's';
  for (const position of positions) {
    let wins = 0, protectedVotes = 0, ranked = 0, ahead = 0;
    for (let i = 0; i < 6; i++) {
      for (const competitive of [false, true]) {
        let seed = 9091 + 47 * i;
        Math.random = () => {
          seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
          return seed / 4294967296;
        };
        const skill = 88 + 2 * i;
        const attrs = Object.fromEntries(['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'reflexes']
          .map(key => [key, skill]));
        const start = engine.initCareer('Taylor River', 'Brazil', position, era, attrs, skill,
          year, engine.FALLBACK_CLUBS, null, 99);
        const player = engine.acceptOffer(start, { club, contractYears: 5, wage: 300000, transferFee: 0 });
        const season = engine.advanceProSeason({ ...player, age: 26, phase: 'playing', rival: null,
          competitiveAwards: competitive || undefined }, engine.FALLBACK_CLUBS);
        const saved = engine.repairCareer(saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(season)));
        const night = saved.pendingBallonDor;
        const label = clubName + ' ' + year + ' ' + position + ' seed ' + i + (competitive ? ' competitive' : ' standard');
        assert.ok(night?.vote, label);
        const appearances = saved.seasons.at(-1).apps;
        assert.equal(night.vote.eligible, appearances > 0, label + ' unexpected eligibility cutoff');
        if (!night.vote.eligible) {
          excluded++;
          assert.equal(night.playerNominated, false, label + ' ineligible shortlist');
          assert.equal(night.playerPoints, 0, label + ' ineligible score');
        }
        // Object properties with an undefined value are absent in JSON saves.
        const recorded = JSON.parse(JSON.stringify(season.pendingBallonDor));
        assert.deepEqual(night, recorded, label + ' changed after reload');
        assert.equal(night.vote.competitive, competitive);
        const field = night.nominees;
        assert.equal(field.length, 10);
        const place = field.findIndex(n => n.isPlayer) + 1;
        assert.equal(night.playerNominated, place > 0, label);
        if (place) {
          ranked++;
          assert.equal(night.playerRank, place, label);
        }
        for (let j = 1; j < field.length; j++) assert.ok(field[j - 1].points >= field[j].points, label);
        const rivals = field.filter(n => !n.isPlayer);
        reviewBallot(night, label);
        const margin = night.playerPoints - Math.max(...rivals.map(n => n.points));
        if (night.vote.eligible && Math.abs(margin) <= 2) close++;
        if (margin > 0) {
          outright++;
          ahead++;
          assert.equal(night.playerRank, 1, label + ' clear points leader lost');
        }
        if (place === 1) wins++;
        if (field.some(n => n.protection)) {
          protectedVotes++;
          assert.equal(competitive, false, label + ' competitive bonus');
        }
        if (competitive && place) {
          assert.equal(field[place - 1].points, night.playerPoints);
          const above = rivals.filter(n => n.points > night.playerPoints).length;
          const tied = rivals.filter(n => n.points === night.playerPoints).length;
          assert.ok(place >= above + 1 && place <= above + tied + 1, label);
        }
        // Both the user's vote and every finalist must still be available
        // after Continue, even if the player missed the shortlist.
        const closed = engine.dismissBallonDor({ ...saved, phase: 'ballon_dor' }, engine.FALLBACK_CLUBS);
        const resumed = engine.repairCareer(saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(closed)));
        assert.equal(resumed.pendingBallonDor, null, label);
        const history = engine.ballonVotesFor(resumed).get(recorded.year);
        assert.ok(history, label + ' missing saved ballot');
        assert.deepEqual(history.vote, recorded.vote, label);
        assert.equal(history.playerPoints, recorded.playerPoints, label);
        assert.equal(history.playerRank, recorded.playerRank, label);
        const stats = checkField(recorded, saved.seasons.at(-1), label);
        assert.deepEqual(checkField(history, resumed.seasons.at(-1), label), stats, label + ' shortlist after reload');
        seasonYears.add(recorded.year);
        if (stats.keepers.length) withKeepers++;
        if (stats.team.some(([, player]) => !player)) withTeammates++;
        const chase = ballotAmbition({ ...resumed, phase: 'playing' });
        const goal = place && place <= 3 ? 1 : 3;
        assert.equal(chase?.place, goal, label + ' wrong target rank');
        assert.equal(chase.option.target, field[goal - 1].points + 0.5, label + ' wrong target score');
        chases++;
        assert.deepEqual(history.nominees, recorded.nominees.map(
          ({ generatedId, generatedAge, generatedDefenderSeed, ...candidate }) => candidate
        ), label + ' nominee changed after ceremony');
        assert.deepEqual(saved.pendingBallonDor, recorded, label + ' altered before dismissal');
        ballots++;
      }
    }
    results.push({ position, ranked, wins, ahead, protectedVotes });
  }
  assert.equal(ballots, positions.length * 12);
  return { club: clubName, year, tier: club.tier, ballots, excluded, outright, close,
    wins: results.reduce((n, row) => n + row.wins, 0), results };
}

try {
  const historical = process.argv.includes('--eras');
  const samples = (historical ? [...panels, ...historyPanels] : process.argv.includes('--extended') ? panels : panels.slice(0, 1))
    .map(([name, year]) => sample(name, year));
  assert.ok(samples[0].outright > 0, 'Season grid must include at least one clear leader');
  assert.ok(samples[0].results.some(row => row.wins < 12), 'Season grid must include losses too');
  if (historical) {
    assert.ok(withKeepers && withTeammates);
    for (const year of [1994, 1998, 2004, 2008, 2014, 2019, 2020, 2024, 2025]) assert.ok(seasonYears.has(year), 'Missing ballot ' + year);
  }
  console.log('Saved shortlist checks', { years: [...seasonYears], withKeepers, withTeammates });
  console.table(samples[0].results);
  console.table(samples.map(({ results, ...summary }) => summary));
  const fourth = reviews.filter(r => r.rank === 4);
  const leaders = reviews.filter(r => r.leadsAll);
  const countLosses = reviews.filter(r => r.rank !== 1 && r.beatsWinnerCounts);
  if (historical) {
    assert.ok(leaders.length && fourth.some(r => r.beatsWinnerCounts), 'Check both outcomes of the player report');
    for (const r of leaders) assert.equal(r.rank, 1, r.label + ' lost despite leading every finalist in all three counts');
  }
  console.log('Ballot audit ' + JSON.stringify({ eligible: reviews.length, fourth: fourth.length,
    aheadOnBothWeightedComponents: reviews.filter(r => r.leadsWeighted).length,
    ledAllThreeCountsAcrossFinalists: leaders.length, lostDespiteLeadingAllThreeCounts: leaders.filter(r => r.rank !== 1).length,
    moreGoalsAssistsAndTitlesThanWinner: countLosses.length, fourthWithMoreOfEachThanWinner: fourth.filter(r => r.beatsWinnerCounts).length,
    example: countLosses[0] ?? fourth.find(r => r.own.production > r.leader.production) }));
  console.log('Verified', comparisons, 'finalist comparisons and', chases, 'archived score targets');
  console.log(JSON.stringify(samples));
} finally {
  Math.random = savedRandom;
}
