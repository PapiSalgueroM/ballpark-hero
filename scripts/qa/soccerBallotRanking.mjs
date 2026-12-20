/** Run the two award modes on paired, reproducible careers and reload every
 * ballot. A title count alone cannot compare awards with different weights. */
import assert from 'node:assert/strict';
import { bundleTransferBrief } from './careerTransferBriefKit.mjs';

const { value: { engine, saves } } = await bundleTransferBrief();
const panels = [
  ['Real Madrid', 2023],
  ['Liverpool', 2003],
  ['Ajax', 2013],
  ['Flamengo', 2023],
  ['Celtic', 2023],
  ['Everton', 2023],
];
const positions = ['ST', 'LW', 'RW', 'CAM', 'CM', 'CDM', 'LB', 'RB', 'CB', 'GK'];
const savedRandom = Math.random;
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
  const samples = (process.argv.includes('--extended') ? panels : panels.slice(0, 1))
    .map(([name, year]) => sample(name, year));
  assert.ok(samples[0].outright > 0, 'Season grid must include at least one clear leader');
  assert.ok(samples[0].results.some(row => row.wins < 12), 'Season grid must include losses too');
  console.table(samples[0].results);
  console.table(samples.map(({ results, ...summary }) => summary));
  console.log(JSON.stringify(samples));
} finally {
  Math.random = savedRandom;
}
