/** A recorded champion can differ from the player's medals. Exercise the
 * actual scorer with controlled finals and a rival certain to be in the ten. */
import assert from 'node:assert/strict';
import { bundleTransferBrief, seeded } from './careerTransferBriefKit.mjs';

const { value: { engine } } = await bundleTransferBrief({ patches: [{
  id: 'Expose tournament generators and scorer in memory for this test',
  file: 'src/lib/soccerCareerEngine.ts',
  from: 'function calculateBallonDor(',
  to: 'export { nationsLeagueCampaign, clubWorldCup2025Campaign, captureCommunityShield, captureGermanSupercup, playCommunityShield, playGermanSupercup };\nexport function calculateBallonDor(',
}] });
const attrs = { pace: 92, shooting: 92, passing: 92, dribbling: 92, defending: 92, physical: 92, reflexes: 92 };
const career = seeded(277172, () => engine.initCareer('Alex Bailey', 'England', 'ST', '2020s', attrs, 92,
  2020, engine.FALLBACK_CLUBS, null, 96)).value;

function ballot(row, club, nationality, intl) {
  const year = row.year;
  const rival = { name: 'Taylor River', nationality, position: 'ST', club, clubTier: 1,
    lastSeason: { year, apps: 45, goals: 88, assists: 8, club } };
  const state = { ...career, currentClub: row.club, rival, competitiveAwards: true };
  const season = { type: 'playing', clubCountry: 'England', clubTier: 1, rating: 8, apps: 36, goals: 28, assists: 12,
    cleanSheets: 6, leagueTitle: false, championsLeague: false, domesticCup: false, ...row };
  const world = { ucl: 'Inter', leagues: {}, cups: {}, intl };
  const night = seeded(277172, () => engine.calculateBallonDor(state, season, year, world)).value;
  const candidate = night.nominees.find(n => n.isCareerRival);
  assert.ok(candidate, 'Fixture must seat the rival');
  assert.equal(new Set(candidate.trophies).size, candidate.trophies.length);
  return { candidate, vote: night.vote };
}

const campaign = engine.nationsLeagueCampaign(2034, 'dual-winner', 'England', null);
const nation = campaign.champion;
for (const [name, title, points] of [['World Cup', 'World Cup', 22], ['European Championship', 'Continental', 11]]) {
  const row = { year: 2034, club: 'Liverpool', nationsLeague: campaign };
  const { candidate, vote } = ballot(row, 'Everton', nation, { name, champion: nation });
  assert.deepEqual(candidate.trophies, [title, 'Nations League']);
  assert.equal(candidate.points, 92 + points + 4);
  assert.ok(!vote.trophies.includes('Nations League'), 'No player appearances');
  const expired = ballot({ ...row, year: 2035 }, 'Everton', nation, { name, champion: nation });
  assert.deepEqual(expired.candidate.trophies, [title], 'Previous edition must not carry over');
  const other = ballot(row, 'Everton', 'Brazil', { name, champion: nation });
  assert.deepEqual(other.candidate.trophies, []);
}

const worldCup = engine.clubWorldCup2025Campaign('Real Madrid', 'cup-fixture', () => 2, null, 0);
assert.ok(worldCup);
const clubFinal = ballot({ year: 2024, club: worldCup.club, clubWorldCup: worldCup }, worldCup.champion, 'Brazil');
assert.ok(clubFinal.candidate.trophies.includes('Club World Cup'));
assert.ok(!clubFinal.vote.trophies.includes('Club World Cup'));

for (const german of [false, true]) {
  const [club, cupWinner, country] = german ? ['Bayern Munich', 'Dortmund', 'Germany'] : ['Arsenal', 'Chelsea', 'England'];
  const order = [club, cupWinner, ...Array.from({ length: german ? 16 : 18 }, (_, i) => 'Fixture Club ' + i)];
  const close = { qualifyingYear: 2026, worldYear: 2026, seed: 0, leagueWinner: club, cupWinner, cupSource: 'phone-world' };
  const qualification = german ? engine.captureGermanSupercup({ ...close, germanOrder: order })
    : engine.captureCommunityShield({ ...close, englishOrder: order });
  assert.equal(qualification.status, 'ready');
  const opening = { qualification, eventYear: 2027, playerName: career.playerName, club, clubCountry: country, position: 'ST',
    overall: 92, selectionChance: 0, unavailableReason: null, teamStrengths: [4, 4], englishOpening: null };
  const match = german ? engine.playGermanSupercup(opening) : engine.playCommunityShield(opening, 'fast');
  assert.ok(match);
  const row = { year: 2027, club, clubCountry: country, ...(german ? { germanSupercup: match } : { extraCups: [match] }) };
  const title = german ? 'Supercup' : 'Shield';
  const result = ballot(row, match.winner, 'Brazil');
  assert.ok(result.candidate.trophies.includes(title), title);
  assert.ok(!result.vote.trophies.includes(title), title + ' from the stands');
  const loser = match.winner === club ? cupWinner : club;
  assert.ok(!ballot(row, loser, 'Brazil').candidate.trophies.includes(title));
}

const teammate = ballot({ year: 2027, club: 'Liverpool', leagueTitle: true, domesticCup: true, championsLeague: true },
  'Liverpool', 'Brazil');
assert.deepEqual(teammate.candidate.trophies.toSorted(), teammate.vote.trophies.toSorted());
console.log('Verified concurrent national titles, trophy years, club and international champions, teammates, runners-up and nonparticipants.');
