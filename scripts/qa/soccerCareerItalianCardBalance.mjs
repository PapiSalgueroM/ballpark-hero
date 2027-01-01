// TZ=UTC node scripts/qa/soccerCareerItalianCardBalance.mjs [--csv-dir folder]
// Offline in both modes. With CSVs, verify each Football-Data I1 file before
// comparing the real career model to its archived aggregate. See docs/SERIE-A-DISCIPLINE.md.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

// Independent source transcription: season, HY, AY, HR, AR and SHA-256 of
// the original bytes. Two incomplete games have explicit missing-cell checks.
const source = [
  [2005, 729, 848, 54, 71, '80458af45e2b0320e7e946b32f3c6861b3e04409fe4aa7f55e5f4e0f3ef73ed3'],
  [2006, 807, 879, 54, 92, 'e036aa5c27916f3bb3730c337792a09362e97798e3deb258569d3b07f4572702'],
  [2007, 797, 958, 49, 69, 'f175d4cf31aa0ff83d7942ea755af6c02cd119077eb9098ba145d57817df5611'],
  [2008, 789, 869, 54, 65, '008dc2a31931bcf9f8dc5215a4b5be1b7a26bedf5af5c2faeb180af0f03a5edf'],
  [2009, 812, 916, 48, 69, 'c6f33499663003ee2e25393b4d976b7a22c976c996b89ebd97cf32423732b7f3'],
  [2010, 675, 824, 48, 60, '1a43e865b9a6aa205bbece872ab7c2badb760ccddedacd27a628f14f07c8ab69'],
  [2011, 785, 864, 47, 57, 'ed14582a9bb622c0e41720a5e6032693a26580d7d57f66111500183d113e2b75'],
  [2012, 875, 944, 46, 74, '83eb3f73f43f58aa0b6c23619198912a16bbbc37ebee10adf2e6ba7d8f903365'],
  [2013, 842, 906, 49, 58, 'ef27733c3875aaf7f6627d571c99e1751e180d678469325ca54028597bc2d450'],
  [2014, 862, 962, 54, 64, '6fc7f4f4f9da99f15d60487ca64ebddcda98e4b86edd1a1f134cf89b48720f06'],
  [2015, 866, 983, 53, 76, '438649d651be61b4acfbe8feee90256cc5493df431e219ce411086dfad554a81'],
  [2016, 788, 884, 36, 58, '39eb2bc1812897e01c280b711b3b8f5c15d3dee111aa09fbdf2e4abd7404bca3'],
  [2017, 725, 822, 36, 53, '664a8874d3a33923036120c4162e72f13887e0897b51effe27f89969c79c335d'],
  [2018, 812, 955, 39, 51, '2baea8a1fb31096960b5f5797d31dbb6b454eb41b00845e6b0b79feb82a0e3d0'],
  [2019, 926, 1008, 44, 54, 'f33233e0c428ebe4f7cb854c4a504e0b59c4e009ee8b679269486e26afdc575b'],
  [2020, 830, 839, 28, 41, 'c09196fa18877547442807d375317299947abdd6d51a5e0df044cc6026e13f36'],
  [2021, 808, 982, 47, 42, '6a9555d5a90e652a883fd2862a52545c06e264016cd770347c067a6d7c993170'],
  [2022, 792, 921, 34, 34, '9960837f37a97ae700f876c87b85a8b7a2f5a5d05a53077830c21b9db8880c45'],
  [2023, 753, 888, 33, 33, '343a89db026fe4204ebeabd663cdfee8d02a45457828fc1cb63fa630ca170723'],
  [2024, 655, 797, 36, 39, '79d87a5b18771e066ac7419b7876bfd9771a68ca117a9712375d6bc9685abee3'],
  [2025, 654, 752, 33, 36, '709ae279617d16af226312bcceac941e71241745ddaf950bdac2b83afad4fcbb'],
];
const gaps = {
  2012: ['23/09/12 Cagliari Roma HY', '23/09/12 Cagliari Roma AY', '23/09/12 Cagliari Roma HR', '23/09/12 Cagliari Roma AR'],
  2014: ['02/03/15 Roma Juventus HY'],
};

function verifySource(directory, year, totals, hash) {
  const file = String(year).slice(2) + String(year + 1).slice(2) + '.csv';
  const raw = readFileSync(join(directory, file));
  assert.equal(createHash('sha256').update(raw).digest('hex'), hash, file);
  const [header, ...rows] = raw.toString('utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const cols = header.split(',');
  const keys = ['Date', 'HomeTeam', 'AwayTeam', 'HY', 'AY', 'HR', 'AR'];
  const indices = keys.map(column => cols.indexOf(column));
  assert.ok(indices.every(i => i > 0 && i < 24));
  const pairs = new Set(), clubs = new Set(), missing = [], sums = [0, 0, 0, 0];
  let count = 0;
  for (const rawRow of rows) {
    if (/^,*$/.test(rawRow)) continue; // empty separators at end of older files
    const row = rawRow.split(',', 24);
    assert.ok(!row.join('').includes('"'));
    assert.equal(row[0], 'I1');
    const [date, home, away, ...cards] = indices.map(i => row[i]);
    assert.ok(home && away && home !== away);
    clubs.add(home).add(away);
    pairs.add(home + '|' + away);
    count++;
    cards.forEach((v, i) => {
      if (v === '') missing.push([date, home, away, keys[i + 3]].join(' '));
      else {
        assert.match(v, /^\d+$/);
        sums[i] += Number(v);
      }
    });
  }
  assert.equal(count, 380);
  assert.equal(pairs.size, count);
  assert.equal(clubs.size, 20);
  assert.deepEqual(missing, gaps[year] ?? []);
  assert.deepEqual(sums, totals);
}

const args = process.argv.slice(2);
assert.ok(!args.length || (args.length === 2 && args[0] === '--csv-dir' && args[1]));
assert.deepEqual(source.map(([year]) => year), Array.from({ length: 21 }, (_, i) => i + 2005));
if (args.length) {
  for (const [year, hy, ay, hr, ar, hash] of source) verifySource(args[1], year, [hy, ay, hr, ar], hash);
  console.log('Verified 21 I1 file hashes, 7980 games, five missing card entries and all observed totals.');
}

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/soccerCareerItalianDiscipline';
    export { keyedRng } from './src/lib/keyedRng';
    export { openPlayedLeague, playedLeagueView, playLeagueMinutes, readPlayedLeague } from './src/lib/soccerCareerPlayedLeague';
    export { historicalSerieAMembers, historicalSerieAStrength } from './src/lib/soccerCareerHistoricalSerieA';
    export { italianLeagueModel } from './src/lib/soccerCareerLiveMatch';` },
  tsconfig: 'tsconfig.app.json', bundle: true, write: false, format: 'esm', platform: 'node',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

// Reconstruct cumulative bans directly from the four FIGC texts, independently
// of the game's per-cycle threshold helper. Every further single caution costs a game.
const bans = new Map([
  [2005, [4, 8, 11, 13]],
  [2008, [4, 8, 12, 15, 17]],
  [2015, [5, 10, 15, 19, 22, 24]],
  [2019, [5, 10, 14, 17, 19]],
]);
function checkLadder(year, points) {
  let before = game.italianOpening(year);
  const charged = [];
  for (let i = 1; i <= 26; i++) {
    const report = { yellowsBefore: before.cycle, cards: [{ minute: 30, kind: 'yellow' }] };
    const ordinary = game.settleItalianCards(before, report, false);
    const final = game.settleItalianCards(before, report, true);
    const due = points.includes(i) || i > points.at(-1);
    assert.equal(ordinary.ban, due ? 'accumulation' : undefined);
    assert.equal(final.carry, ordinary.ban);
    assert.equal(ordinary.carry, undefined);
    if (due) charged.push(i);
    before = ordinary.after;
  }
  console.log(year, 'accumulation bans through 26 single cautions', charged.join('/'));
}

function empty() {
  return { apps: 0, yellows: 0, reds: 0, doubles: 0, accumulation: 0, served: 0, finalY: 0, finalR: 0 };
}

// Independent exposure weights for the 4-3-3. Use full shifts to verify
// both rate boundaries against the raw source denominators. A tolerance
// on the aggregate alone can miss a blank being silently read as zero.
const weights = { GK: .32, LB: 1.19, RB: 1.19, CB: 1.32, CDM: 1.38, CM: 1.15, CAM: .81, LW: .73, RW: .73, ST: .86 };
function checkExposure(league, plan, y, r) {
  const rng = game.keyedRng(league.edition + '|italian-cards-1');
  const factor = weights[league.player.position] / 11;
  for (const { report } of plan) {
    const draw = rng();
    rng(); rng(); // Incident minute and potential follow-up
    if (report.suspended) continue;
    const expected = draw < factor * r * .6 ? 'red' : draw < factor * r ? 'second-yellow'
      : draw < factor * (y + .6 * r) ? 'yellow' : undefined;
    assert.equal(report.cards.at(-1)?.kind, expected, 'I1 exposure in ' + league.year);
  }
}

// The simulation keeps both cards in the match report and treats a
// dismissal as one suspension, outside the ordinary caution count.
function audit(league, total, points) {
  const plan = game.italianCardPlan(league);
  assert.equal(plan.length, 38);
  let ban, back = false, y = 0, r = 0, singles = 0, served = 0, resetAt = 0, cycles = 0;
  for (const [i, entry] of plan.entries()) {
    const { appearance, report, after } = entry;
    const { cards } = report;
    const shift = league.player.appearances[i];
    const threshold = points[cycles] ?? resetAt + 1;
    assert.equal(report.italy.threshold, threshold - resetAt);
    assert.equal(report.italy.cycles, cycles);
    assert.equal(report.yellowsBefore, singles - resetAt);
    assert.equal(report.suspended, ban);
    assert.equal(!!report.back, back);
    back = !!ban;
    ban = undefined;
    if (back) {
      assert.equal(appearance, null);
      assert.equal(cards.length, 0);
      served++;
    } else {
      total.apps++;
      assert.equal(appearance.onAt, shift.onAt);
      assert.ok(cards.length <= 2);
      let minute = shift.onAt - 1;
      for (const card of cards) {
        assert.ok(Number.isInteger(card.minute) && card.minute > minute && card.minute < shift.offAt);
        minute = card.minute;
      }
      if (cards.length === 2) {
        assert.equal(cards[0].kind, 'yellow');
        assert.equal(cards[1].kind, 'second-yellow');
        y += 2;
        total.doubles++;
        ban = 'second-yellow';
      } else if (cards[0]?.kind === 'yellow') {
        y++;
        singles++;
        if (singles === threshold) {
          ban = 'accumulation';
          resetAt = singles;
          cycles++;
        }
      } else if (cards.length) {
        assert.equal(cards[0].kind, 'red');
        ban = 'red';
      }
      const dismissed = ban === 'red' || ban === 'second-yellow';
      assert.equal(appearance.offAt, dismissed ? minute + 1 : shift.offAt);
      if (dismissed) r++;
    }
    assert.equal(entry.ban, ban);
    assert.equal(entry.carry, i === 37 ? ban : undefined);
    assert.equal(after.yellowCards, y);
    assert.equal(after.redCards, r);
    assert.equal(after.suspensions, served);
    assert.equal(after.cycle, singles - resetAt);
    assert.equal(after.italy.cycles, cycles);
  }
  assert.equal(served + Number(!!ban), cycles + r);
  total.yellows += y;
  total.reds += r;
  total.accumulation += cycles;
  total.served += served;
  if (ban === 'accumulation') total.finalY++;
  else if (ban) total.finalR++;
  return plan;
}

const squads = 240;
const positions = ['GK', 'LB', 'RB', 'CB', 'CB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'];
const starters = positions.map((position, slot) => ({ slot, position, onAt: 1, offAt: 91 }));
const rotated = [1, 6, 10];
const first = rotated.map(i => ({ ...starters[i], slot: i + 11, offAt: 61 }));
const subs = rotated.map(i => ({ ...starters[i], slot: i + 22, onAt: 61 }));
const changes = [...starters.filter(s => !rotated.includes(s.slot)), ...first, ...subs];
const allRoles = [...starters, ...first, ...subs];
for (let minute = 1; minute <= 90; minute++) {
  const field = changes.filter(s => s.onAt <= minute && minute < s.offAt);
  assert.deepEqual(field.map(s => s.position).sort(), [...positions].sort());
}

const round = n => Number(n.toFixed(4));
function near(value, benchmark, tolerance, what) {
  assert.ok(Math.abs(value / benchmark - 1) < tolerance, what + ' ' + value + ' vs ' + benchmark);
}

// Each role is an independent player. Count each occupied shift once even
// though a ban means another player would fill that spot. Football-Data's
// European convention counts the first yellow plus red in a two-yellow exit.
function summarize(side, totals) {
  const counters = side.map(s => totals[s.slot]);
  const sum = key => counters.reduce((n, c) => n + c[key], 0);
  const rate = key => counters.reduce((n, c) => n + c[key] / c.apps, 0);
  assert.equal(sum('apps') + sum('served'), side.length * squads * 38);
  return {
    yellow: rate('yellows') - rate('doubles'), shown: rate('yellows'), red: rate('reds'),
    served: sum('served'), finalY: sum('finalY'), finalR: sum('finalR'),
    accumulation: sum('accumulation'), doubles: sum('doubles'), reds: sum('reds'),
  };
}

const live = { games: 0, decisions: 0, banned: 0, concealed: 0 };
function replay(league, plan) {
  let state = league;
  for (const [i, entry] of plan.entries()) {
    const day = game.playedLeagueView(state);
    assert.equal(day.roundsPlayed, i);
    assert.deepEqual(day.nextOwn.personalDiscipline, { ...entry.report, cards: [] });
    assert.ok(day.rounds.slice(i + 1).every(r => r.matches.every(m => !m.personalDiscipline)));
    const fixture = day.nextOwn.id;
    state = game.playLeagueMinutes(state, { kind: 'kickoff', fixture });
    for (;;) {
      const match = game.playedLeagueView(state).live;
      const until = match.stop ? match.stop.minute - 1 : 90;
      const visible = entry.report.cards.filter(c => c.minute <= until);
      assert.deepEqual(match.personalDiscipline, { ...entry.report, cards: visible });
      const hidden = entry.report.cards.some(c => c.kind !== 'yellow' && c.minute > until);
      assert.deepEqual(match.appearance, hidden ? league.player.appearances[i] : entry.appearance);
      if (hidden) live.concealed++;
      if (entry.report.suspended) assert.equal(match.stop, null);
      if (!match.stop) break;
      const loaded = game.readPlayedLeague(JSON.parse(JSON.stringify(state)));
      assert.deepEqual(game.playedLeagueView(loaded).live, match);
      state = game.playLeagueMinutes(loaded, { kind: 'match-call', id: match.stop.id, choice: 'fast', fixture });
      assert.equal(state.inPlay.calls.length, loaded.inPlay.calls.length + 1);
      live.decisions++;
    }
    state = game.playLeagueMinutes(state, { kind: 'whistle', fixture });
    assert.deepEqual(state.rounds[i].appearance, entry.appearance);
    const report = game.playedLeagueView(state).rounds[i].matches.find(m => m.id === fixture);
    assert.deepEqual(report.personalDiscipline, entry.report);
    live.games++;
    if (entry.report.suspended) live.banned++;
  }
  const end = game.playedLeagueView(state);
  assert.deepEqual(end.discipline, plan.at(-1).after);
  assert.equal(end.stats.apps, plan.filter(p => p.appearance).length);
}

const byEra = new Map();
const roles = Object.fromEntries(allRoles.map(s => [s.slot, empty()]));
for (const [year, hy, ay, hr, ar] of source) {
  const era = [...bans.keys()].filter(firstYear => year >= firstYear).at(-1);
  const points = bans.get(era);
  if (year === era) {
    checkLadder(year, points);
    byEra.set(era, []);
  }
  const clubs = game.historicalSerieAMembers(year, 'Inter Milan');
  assert.equal(clubs.length, 20);
  const strength = game.historicalSerieAStrength(year);
  const members = clubs.map(club => ({ club, strength: Math.round(46 + 5 * strength(club)) }));
  const known = key => 760 - (gaps[year] ?? []).filter(x => x.endsWith(key)).length;
  const y = (hy + ay) / known('Y'), r = (hr + ar) / known('R');
  const totals = {};
  let example;
  for (const { slot, position, onAt, offAt } of allRoles) {
    const player = { position, goalShare: position === 'GK' ? 0 : .22, assistShare: .15,
      appearances: Array(38).fill({ onAt, offAt }) };
    const total = totals[slot] = empty();
    for (let i = 0; i < squads; i++) {
      const input = { league: 'Serie A', year, italianCalendar: 'serie-a-v1', italianModel: game.italianLeagueModel(year),
        club: clubs[i % 20], members, seed: year * 100000 + i * 50 + slot, player, italianDiscipline: { v: 1 } };
      const league = game.openPlayedLeague(input, true);
      assert.ok(league?.italianDisciplineSeal, 'opening ' + year + ' ' + input.club);
      const plan = audit(league, total, points);
      if (offAt - onAt === 90) checkExposure(league, plan, y, r);
      // Use the first centre-back season with both types of suspension in
      // each opening year. All schedules contribute to the statistical run.
      if (year === era && slot === 3 && !example && plan.some(p => p.report.suspended === 'accumulation')
        && plan.some(p => p.report.suspended === 'second-yellow')) example = { league, plan };
    }
    for (const k of Object.keys(total)) roles[slot][k] += total[k];
  }
  if (year === era) {
    assert.ok(example);
    replay(example.league, example.plan);
  }
  const full = summarize(starters, totals), changed = summarize(changes, totals);
  byEra.get(era).push({ y, r, ...full, rotateY: changed.yellow, rotateR: changed.red });
  console.log(year, [y, r, full.yellow, full.red, full.shown, changed.yellow, changed.red].map(round).join(' '),
    full.served, full.finalY, full.finalR);
  near(full.yellow, y, .04, year + ' yellow');
  near(full.red, r, .15, year + ' red');
  near(changed.yellow, y, .04, year + ' rotation yellow');
  near(changed.red, r, .20, year + ' rotation red');
  assert.ok(full.finalY > 0 && full.finalR > 0 && full.accumulation > 0);
}
for (const [year, rows] of byEra) {
  const sum = key => rows.reduce((n, row) => n + row[key], 0);
  const avg = key => sum(key) / rows.length;
  near(avg('yellow'), avg('y'), .025, year + ' aggregate yellows');
  near(avg('red'), avg('r'), .08, year + ' aggregate reds');
  near(sum('doubles') / sum('reds'), .4, .10, year + ' dismissal split');
  assert.ok(avg('rotateR') < avg('red'));
  console.log('Era', year, 'averages', ['y', 'r', 'yellow', 'red', 'shown', 'rotateY', 'rotateR'].map(k => round(avg(k))).join(' '),
    'served', sum('served'), 'accumulation served', sum('accumulation') - sum('finalY'),
    'missed per player', round(avg('served') / squads / starters.length), 'double share', round(sum('doubles') / sum('reds')));
}

const mean = (s, key) => roles[s.slot][key] / roles[s.slot].apps;
const yellow = s => mean(s, 'yellows') - mean(s, 'doubles');
for (const s of allRoles) {
  console.log('Role', s.position, s.offAt - s.onAt, round(yellow(s)), round(mean(s, 'reds')));
}
const rates = starters.map(yellow);
assert.ok(rates[5] > rates[6] && rates[6] > rates[7] && rates[7] > rates[0]);
assert.ok(rates[3] > rates[8] && rates[4] > rates[9]);
for (const [i, start] of first.entries()) {
  near(yellow(start), 2 * yellow(subs[i]), .06, start.position + ' minute exposure');
  assert.ok(mean(start, 'doubles') > mean(subs[i], 'doubles'));
}
assert.equal(live.games, bans.size * 38);
assert.ok(live.banned >= 8 && live.concealed > 0 && live.decisions > 0);
console.log('Live checks', JSON.stringify(live));
console.log('Verified', allRoles.length * squads * source.length, 'player schedules,',
  allRoles.length * squads * source.length * 38, 'fixture slots.');
