// Sample the English leagues with real career openings, including bench games.
// Use --holdout for the independent seeds. No edits to historical comparisons.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { PREMIER_CLOCK_V2, playedPremierMatchClock } from './src/lib/soccerCareerPremierMatchClock';
    export { keyedRng } from './src/lib/keyedRng';
    export * as career from './src/lib/soccerCareerEngine';
    export * as game from './src/lib/soccerCareerPlayedLeague';
    export { CHAMPIONSHIP_SCORING_V1 } from './src/lib/soccerCareerChampionshipStrength';
    export { CHAMPIONSHIP_PROMOTION_2026 } from './src/lib/soccerCareerChampionshipPromotion';
    export { PLAYED_LEAGUE_PREPARATION } from './src/lib/soccerCareerMatchPreparation';
    export { PREMIER_STRENGTH_V1 } from './src/lib/soccerCareerPremierStrength';` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const { PREMIER_CLOCK_V2, playedPremierMatchClock, keyedRng, game, career, CHAMPIONSHIP_SCORING_V1, CHAMPIONSHIP_PROMOTION_2026, PLAYED_LEAGUE_PREPARATION, PREMIER_STRENGTH_V1 } =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const clubs = career.FALLBACK_CLUBS;
const holdout = process.argv.includes('--holdout');
const compareClock = process.argv.includes('--clock');
const roles = ['ST', 'CM', 'CB', 'GK'];
const skills = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
function seeded(seed, run) {
  const now = Date.now, random = Math.random;
  Date.now = () => Date.parse('2026-10-31T12:00:00Z');
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  try { return run(); } finally { Date.now = now; Math.random = random; }
}
function opening(club, position, i, model = 'current', attempt = 0) {
  const name = 'Alex ' + (i + (holdout ? 90417 : 6203));
  const youth = seeded(2311597295, () => career.initCareer(name, 'England', position, '2020s', skills, 76, 2026, clubs, null, 88, null, null, club));
  const offers = seeded(12309, () => career.advanceYouthYear(youth, clubs));
  const offer = offers.pendingOffers.find(o => o.club.name === club);
  assert.ok(offer, club);
  const signed = seeded(12310, () => career.acceptOffer(offers, offer));
  Object.assign(signed, {
    englishMatchStats: 1, championshipPromotionRules: CHAMPIONSHIP_PROMOTION_2026,
    playedLeagueBook: 'premier-league-match-book-v1', playedLeagueDepth: 'premier-league-squad-depth-v2',
    playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION,
    ...(model !== 'v1' && { playedLeagueScoring: game.PLAYED_PREMIER_SCORING_2026_V2 }),
    ...((model === 'current' || model === 'original' || model === 'revised') && { playedPremierStrength: PREMIER_STRENGTH_V1 }),
    ...(model === 'revised' && { playedPremierClock: PREMIER_CLOCK_V2 }),
    ...(model === 'current' && { playedChampionshipScoring: CHAMPIONSHIP_SCORING_V1 }),
  });
  const seed = createHash('sha256').update([name, club, position, attempt].join('|')).digest().readUInt32LE(0);
  const start = seeded(seed,
    () => career.advanceProSeason(signed, clubs, true, false, false, true));
  const source = start.pendingPlayedLeague?.ledger;
  if (!source) {
    assert.equal(start.phase, 'rehab_choice', club);
    assert.equal(start.seasons.at(-1).injurySevere, true);
    return null;
  }
  const replay = game.readPlayedLeague(JSON.parse(JSON.stringify(source)));
  assert.deepEqual(replay, source);
  return replay;
}

// An injured player may go directly to rehab without starting a playable
// league. Count those openings separately, then try the next career seed.
function play(start) {
  let s = start;
  const rounds = s.player.appearances.length;
  const stats = { starts: 0, sub: 0, none: 0, personal: 0, chances: 0 };
  for (let i = 0; i < rounds; i++) {
    if (s.preparation && i < s.preparation.eligible.length) {
      s = game.preparePlayedLeagueMatch(s, i === 1 ? 'recover' : 'train');
      const moment = s.preparation.current.moment;
      if (moment) s = game.resolvePlayedLeaguePreparation(s, moment.id, moment.choices[0]);
    }
    const fixture = game.playedLeagueView(s).nextOwn.id;
    s = game.playLeagueMinutes(s, { kind: 'kickoff', fixture });
    assert.ok(s.inPlay);
    for (let count = 0; count < 3; count++) {
      const { stop } = game.playedLeagueView(s).live;
      if (!stop) break;
      const { kind, role, id } = stop;
      const choice = kind === 'duel' ? (i % 2 ? 'commit' : 'support') : kind === 'shot' ? 'left'
        : role === 'keeper' ? 'guard-cutback' : 'press-carrier';
      const step = game.playLeagueMinutes(s, { kind: 'match-call', fixture, id, choice });
      assert.notEqual(step, s);
      stats.chances++;
      s = step;
    }
    s = game.playLeagueMinutes(s, { kind: 'whistle', fixture });
    assert.equal(s.rounds.length, i + 1);
    const own = s.rounds[i];
    stats[!own.appearance ? 'none' : own.appearance.onAt === 1 ? 'starts' : 'sub']++;
    stats.personal += own.goals.filter(g => g.credit === 'player').length;
  }
  const restored = game.readPlayedLeague(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(restored, s);
  const view = game.playedLeagueView(restored);
  const calendar = view.rounds.flatMap(r => r.matches);
  assert.equal(calendar.length, s.members.length * (s.members.length - 1));
  const seen = new Set();
  const byClub = new Map(s.members.map((m, i) => [m.club, i]));
  const halves = [], events = [];
  const pairs = calendar.map((m, j) => {
    const pair = [byClub.get(m.home), byClub.get(m.away)];
    assert.ok(pair.every(Number.isInteger) && pair[0] !== pair[1]);
    const key = pair.join('/');
    assert.ok(!seen.has(key));
    seen.add(key);
    const [home, away] = [m.homeGoals, m.awayGoals];
    assert.ok([home, away].every(g => Number.isInteger(g) && g >= 0));
    const rate = game.playedLeagueRates(s, pair);
    const own = m.home === s.club || m.away === s.club;
    // Rebuild the actual AI fixture from its edition and calendar slot.
    // Exclude the human side, whose decisions can alter the result.
    if (s.strength && !own) {
      const key = [s.edition, 'week', Math.floor(j / 10) + 1, j % 10].join('|');
      const replay = playedPremierMatchClock(s.members[pair[0]].strength, s.members[pair[1]].strength,
        keyedRng(key), keyedRng(key + '|minutes'), rate, s.premierClock);
      if (compareClock) events.push(replay.goals.map(g => [g.minute, g.side === 'home' ? 1 : -1]));
      assert.deepEqual(replay.score, [home, away]);
      halves.push([...replay.halfTime, home, away]);
    }
    return [home, away, Number(own), ...rate, ...pair];
  });
  for (const { club } of s.members) {
    const row = view.table.find(t => t.club === club);
    const games = calendar.filter(m => m.home === club || m.away === club);
    assert.equal(games.length, rounds);
    assert.equal(games.reduce((sum,m) => sum + (m.home === club ? m.homeGoals : m.awayGoals), 0), row.goalsFor);
    assert.equal(games.reduce((sum,m) => sum + (m.home === club ? m.awayGoals : m.homeGoals), 0), row.goalsAgainst);
  }
  assert.equal(halves.length, s.strength ? 342 : 0);
  return { ...stats, pairs, halves, ...(events.length && { events }) };
}
try {
  const data = [];
  for (const first of ['Arsenal', 'Middlesbrough']) {
    const field = opening(first, 'CM', 1) ?? opening(first, 'CM', 1, 'current', 1);
    const premier = first === 'Arsenal';
    assert.equal(field.league, premier ? 'Premier League' : 'Championship');
    assert.equal(field.members.length, premier ? 20 : 24);
    for (const [i, { club }] of field.members.entries()) {
      const position = roles[(i + (holdout ? 2 : 0)) % roles.length];
      let current, rehab = 0;
      while (rehab < 10 && !(current = opening(club, position, i, 'current', rehab))) rehab++;
      assert.ok(current);
      assert.equal(current.club, club);
      assert.deepEqual(current.members.map(m => m.club), field.members.map(m => m.club));
      assert.equal(!!current.strength, premier);
      for (const model of premier ? ['current', 'v2', 'v1', ...(compareClock ? ['revised'] : [])] : ['current', 'original']) {
        const ledger = model === 'current' ? current : opening(club, position, i, model, rehab);
        assert.equal(ledger.premierClock, model === 'revised' ? PREMIER_CLOCK_V2 : undefined);
        if (model === 'revised') {
          assert.equal(ledger.edition, current.edition);
          assert.deepEqual(ledger.strength, current.strength);
          assert.notEqual(ledger.strengthSeal, current.strengthSeal);
        }
        assert.equal(ledger.seed, current.seed);
        assert.deepEqual(ledger.player, current.player);
        if (premier) assert.deepEqual(ledger.members, current.members);
        else {
          assert.deepEqual(ledger.members.map(m => m.club), current.members.map(m => m.club));
          assert.equal(ledger.championshipScoring, model === 'current' ? CHAMPIONSHIP_SCORING_V1 : undefined);
          const ratings = new Set(ledger.members.map(m => m.strength));
          if (model === 'original') assert.deepEqual([...ratings], [51]);
          else assert.ok(ratings.size > 1);
        }
        if (premier) assert.equal(ledger.scoring, model === 'v1' ? game.PLAYED_PREMIER_SCORING_2026_V1 : game.PLAYED_PREMIER_SCORING_2026_V2);
        const result = play(ledger);
        const row = { club, position, model, year: ledger.year, league: ledger.league, rehab,
          strengths: ledger.members.map(m => m.strength), ...result };
        data.push(row);
        console.error('Season', data.length, club, position, model, result.pairs.length);
      }
    }
  }
  console.log(JSON.stringify(data));
} catch (err) {
  console.error(err.message.slice(0,500),err.stack?.split('\n').slice(-6).map(x=>x.slice(0,140)));
  process.exitCode = 1;
}
