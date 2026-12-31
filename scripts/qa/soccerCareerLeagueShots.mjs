// Compare the same 60 seasons with the pre-shot ledger, including each
// saved decision, each complete table and player stats. No UI or network.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createHash } from 'node:crypto';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/soccerCareerPlayedFormats';
    export * from './src/lib/soccerCareerPlayedLeague';
    export * from './src/lib/soccerCareerLiveMatch';
    export * from './src/lib/soccerCareerCupMoments';` },
  bundle: true, platform: 'node', write: false, format: 'esm',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { playedLeagueView: view, leagueShots, leagueControl } = game;
const hash = createHash('sha256');
let corners = 0, homeControl = 0, explicit = 0, min = 100, max = 0;
let matches = 0, duels = 0, reads = 0, shots = 0, saves = 0, goals = 0, targets = 0;

function reload(ledger) {
  const raw = JSON.stringify(ledger);
  hash.update(raw);
  const loaded = game.readPlayedLeague(JSON.parse(raw));
  assert.ok(loaded);
  reads++;
  return loaded;
}

for (const [league, { clubs }] of Object.entries(game.playedFormats)) {
  for (const [k, position] of ['ST', 'GK', 'CB', 'CM', 'LW', 'LB'].entries()) {
    const length = 2 * (clubs - 1);
    let state = game.openPlayedLeague({
      league, seed: 406 + k, year: 2031, club: 'Test club 1',
      members: Array.from({ length: clubs }, (_, i) => ({ club: 'Test club ' + (i + 1), strength: 63 + i })),
      player: { position, goalShare: .27, assistShare: .24,
        appearances: Array.from({ length }, (_, i) => i % 13 === 0 ? null
          : { onAt: i % 7 === 0 ? 72 : 1, offAt: i % 5 === 1 ? 83 : 91 }) },
    }, true);
    assert.ok(state, league);
    for (let i = 0; i < length; i++) {
      const fixture = view(state).nextOwn.id;
      function play(kind, options = {}) {
        state = reload(game.playLeagueMinutes(state, { kind, fixture, ...options }));
        return view(state).live;
      }
      let match = play('kickoff');
      while (match.stop) {
        const { id, minute, kind, role } = match.stop;
        const choice = kind === 'duel' ? ((i + k + duels++) % 2 ? 'commit' : 'support')
          : kind === 'shot' ? 'left' : role === 'keeper' ? 'guard-cutback' : 'press-carrier';
        const prior = leagueShots(match).filter(([m]) => m < minute);
        const old = leagueControl(match, prior);
        assert.equal(old.minutes.length, minute);
        const before = state.inPlay.calls.length;
        match = play('match-call', { id, choice });
        assert.ok(state.inPlay.calls.length > before);
        assert.deepEqual(leagueShots(match).filter(([m]) => m < minute), prior);
        const resolved = leagueControl(match, leagueShots(match));
        assert.deepEqual(resolved.minutes.slice(0, minute), old.minutes);
        assert.deepEqual(resolved.awards.filter(a => a.minute < minute), old.awards);
      }
      play('whistle');
      const saved = view(state).rounds[i].matches.find(m => m.id === fixture);
      assert.deepEqual(match.goals, saved.goals);
      const attempts = leagueShots(match);
      assert.deepEqual(attempts, leagueShots({ fixture, position, home: saved.home === 'Test club 1',
        goals: saved.goals, plays: saved.plays ?? [] }));
      const flow = leagueControl(match, attempts);
      assert.deepEqual(flow, leagueControl({ fixture, plays: saved.plays ?? [], homeShare: saved.homeShare }, attempts));
      assert.equal(flow.minutes.length, 91);
      const count = [0, 0];
      for (let m = 1; m <= 90; m++) {
        const { possession, corners: tally } = flow.minutes[m];
        assert.equal(possession[0] + possession[1], 100);
        assert.ok(possession.every(p => Number.isInteger(p) && p >= 0 && p <= 100));
        for (const a of flow.awards.filter(a => a.minute === m)) count[a.side]++;
        assert.deepEqual(tally, count);
      }
      for (const play of match.plays) if (play.corner !== undefined) {
        assert.deepEqual(flow.awards.filter(a => a.minute === play.minute), [{ minute: play.minute, side: play.corner }]);
        explicit++;
      }
      const pct = flow.minutes[90].possession[0];
      min = Math.min(min, pct);
      max = Math.max(max, pct);
      homeControl += pct;
      corners += flow.awards.length;
      const total = game.cupShotTotals(attempts);
      assert.deepEqual(total.goals, [saved.homeGoals, saved.awayGoals]);
      for (const side of [0, 1]) {
        shots += total.shots[side];
        goals += total.goals[side];
        saves += total.saves[side];
        targets += total.onTarget[side];
        assert.equal(total.onTarget[side], total.goals[side] + total.saves[1 - side]);
      }
      matches++;
    }
    hash.update(JSON.stringify([view(state).table, view(state).stats]));
  }
}
assert.equal(hash.digest('hex'), 'efb69f52f586096f1c4a30def7afd9a6be711a81cc20cee6f6d619b211f06fc3');
assert.deepEqual([matches, shots, saves, goals, targets], [2232, 49026, 13712, 5803, 19515]);
assert.ok(explicit > 0 && corners > explicit);
console.log({ matches, reads, duels, shots, saves, goals, targets });
console.log({ corners, explicit, min, max, meanHome: homeControl / matches });

// Use all clubs once so that the distribution isn't dominated by the
// low-rated test club used for the exact replay comparison above.
if (process.argv.includes('--balance')) {
  const sample = {}, original = {};
  for (const league of ['Premier League', 'Championship']) {
    const { clubs } = game.playedFormats[league];
    const members = Array.from({ length: clubs }, (_, i) => ({ club: 'Test club ' + i, strength: 63 + i }));
    const results = [], legacyResults = [];
    const length = 2 * (clubs - 1);
    for (let i = 0; i < clubs; i++) {
      const position = ['CM', 'GK', 'CB', 'ST', 'LB', 'LW'][i % 6];
      const club = members[i].club;
      const input = { league, seed: (process.argv.includes('--holdout') ? 90417 : 6203) + i, year: 2031, club, members,
        player: { position, goalShare: .27, assistShare: .24,
          appearances: Array.from({ length }, () => ({ onAt: 1, offAt: 91 })) },
      };
      const englishShots = league === 'Premier League' ? 'premier-1' : 'championship-1';
      let state = game.openPlayedLeague({ ...input, englishShots }, true);
      let legacy = game.openPlayedLeague(input, true);
      assert.ok(state);
      const advance = action => {
        state = game.playLeagueMinutes(state, action);
        legacy = game.playLeagueMinutes(legacy, action);
        const { englishShots: format, ...core } = state;
        assert.equal(format, englishShots);
        assert.deepEqual(core, legacy);
      };
      for (let j = 0; j < length; j++) {
        const fixture = view(state).nextOwn.id;
        advance({ kind: 'kickoff', fixture });
        let live = view(state).live;
        while (live.stop) {
          const { id, kind, role } = live.stop;
          const choice = kind === 'duel' ? ((i + j + live.plays.length) % 2 ? 'commit' : 'support')
            : kind === 'shot' ? 'left' : role === 'keeper' ? 'guard-cutback' : 'press-carrier';
          const before = state.inPlay.calls.length, minute = live.stop.minute;
          const old = leagueShots(live).filter(([m]) => m < minute);
          advance({ kind: 'match-call', choice, id, fixture });
          assert.ok(state.inPlay.calls.length > before);
          live = view(state).live;
          assert.deepEqual(leagueShots(live).filter(([m]) => m < minute), old);
        }
        const attempts = leagueShots(live);
        const stats = game.cupShotTotals(attempts);
        const total = pair => pair[0] + pair[1];
        const flow = leagueControl(live, attempts);
        results.push([attempts.length, total(stats.onTarget), total(stats.goals), flow.awards.length]);
        const previous = view(legacy).live;
        const oldShots = leagueShots(previous);
        const oldTotals = game.cupShotTotals(oldShots);
        legacyResults.push([oldShots.length, total(oldTotals.onTarget), total(oldTotals.goals),
          leagueControl(previous, oldShots).awards.length]);
        assert.equal(live.englishShots, englishShots);
        assert.equal(previous.englishShots, undefined);
        advance({ kind: 'whistle', fixture });
        assert.equal(state.rounds.length, j + 1);
        const saved = view(game.readPlayedLeague(JSON.parse(JSON.stringify(state)))).rounds[j].matches.find(m => m.id === fixture);
        assert.equal(saved.englishShots, englishShots);
        const replay = { fixture, position, home: saved.home === club, plays: saved.plays ?? [],
          goals: saved.goals, homeShare: saved.homeShare, englishShots: saved.englishShots };
        assert.deepEqual(leagueShots(replay), attempts);
        assert.deepEqual(leagueControl(replay, attempts), flow);
      }
    }
    assert.equal(results.length, length * clubs);
    sample[league] = results;
    original[league] = legacyResults;
  }
  console.log(JSON.stringify({ original, sample }));
}
