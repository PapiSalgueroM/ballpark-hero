// TZ=UTC node scripts/qa/soccerCareerSpanishCardBalance.mjs [--csv-dir folder]
// Completely offline. The optional directory contains the two SP1 files as
// 2425.csv and 2526.csv. No archive path is required for the simulation.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

const samples = [
  { year: 2024, file: '2425.csv', cards: [820, 883, 39, 39],
    hash: 'c086e96d6a53f6e6c0fce4e35db0d1728c773b4362323da0161a34769e315a36' },
  { year: 2025, file: '2526.csv', cards: [776, 901, 51, 52],
    hash: '4ca2e285f3ee0702f6bc55fcaa4f5a15cb3aef6220735a1d15398131e21d63f5' },
];

function verifySource(directory, { file, hash, cards }) {
  const raw = readFileSync(join(directory, file));
  assert.equal(createHash('sha256').update(raw).digest('hex'), hash, file);
  const [header, ...rows] = raw.toString('utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  assert.equal(rows.length, 380);
  const cols = header.split(',');
  assert.deepEqual([cols[0], cols[3], cols[4], ...cols.slice(19, 23)], ['Div', 'HomeTeam', 'AwayTeam', 'HY', 'AY', 'HR', 'AR']);
  const totals = [0, 0, 0, 0], pairs = new Set(), clubs = new Set();
  for (const row of rows) {
    // These exact source files have no quoted fields in the first 23 columns.
    const fields = row.split(',', 23);
    assert.ok(fields.length === 23 && !fields.join('').includes('"'));
    assert.equal(fields[0], 'SP1');
    const [home, away] = fields.slice(3, 5);
    assert.ok(home && away && home !== away);
    clubs.add(home).add(away);
    pairs.add(home + '|' + away);
    fields.slice(19, 23).forEach((value, i) => {
      assert.match(value, /^\d+$/);
      totals[i] += Number(value);
    });
  }
  assert.equal(clubs.size, 20);
  assert.equal(pairs.size, 380);
  assert.deepEqual(totals, cards);
  console.log(file, '380 fixtures verified', hash);
}

const args = process.argv.slice(2);
assert.ok(args.length === 0 || (args.length === 2 && args[0] === '--csv-dir'));
if (args.length) for (const sample of samples) verifySource(args[1], sample);

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/soccerCareerSpanishDiscipline';
    export * from './src/lib/soccerCareerPlayedLeague';
    export { historicalLaLigaMembers, historicalLaLigaStrength } from './src/lib/soccerCareerHistoricalLaLiga';` },
  tsconfig: 'tsconfig.app.json', bundle: true, write: false, format: 'esm', platform: 'node',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

const squads = 400;
const roles = ['GK', 'LB', 'RB', 'CB', 'CB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'];
const changes = [1, 6, 7, 9, 10];
const starts = roles.map((position, slot) => ({ slot, position, onAt: 1, offAt: 91 }));
const shifts = changes.flatMap(i => [
  { ...starts[i], slot: 11 + i, offAt: 61 },
  { ...starts[i], slot: 22 + i, onAt: 61 },
]);
const rotations = [...starts.filter(s => !changes.includes(s.slot)), ...shifts];
for (const side of [starts, rotations]) {
  for (let m = 1; m <= 90; m++) {
    const field = side.filter(s => s.onAt <= m && m < s.offAt);
    assert.deepEqual(field.map(s => s.position).sort(), [...roles].sort());
  }
}

function empty() {
  return { games: 0, bookings: 0, red: 0, doubles: 0, missed: 0, fifth: 0, finalFifth: 0, carry: 0 };
}

// Reconstruct the disciplinary record independently from the public incidents.
// A second booking counts in the stats but neither caution advances the cycle.
function audit(league, total) {
  const plan = game.spanishCardPlan(league);
  assert.equal(plan.length, 38);
  let ban, cameBack = false, cycle = 0, yellow = 0, red = 0, missed = 0;
  for (const [i, { appearance, report, after, ban: next }] of plan.entries()) {
    const shift = league.player.appearances[i];
    const { cards } = report;
    assert.equal(report.suspended, ban);
    assert.equal(!!report.back, cameBack);
    assert.equal(report.yellowsBefore, cycle);
    cameBack = !!ban;
    if (ban) {
      assert.equal(appearance, null);
      assert.equal(cards.length, 0);
      missed++;
      if (ban === 'five-yellows') total.fifth++;
    } else {
      total.games++;
      assert.equal(appearance.onAt, shift.onAt);
      assert.ok(cards.length <= 2);
      let minute = shift.onAt - 1;
      for (const card of cards) {
        assert.ok(Number.isInteger(card.minute) && card.minute > minute && card.minute < shift.offAt);
        minute = card.minute;
      }
      if (cards.length) {
        assert.equal(game.visibleDiscipline(report, minute - 1).cards.length, cards.length - 1);
        assert.deepEqual(game.visibleDiscipline(report, minute).cards, cards);
      }
      const last = cards.at(-1);
      const dismissal = last && last.kind !== 'yellow';
      assert.equal(appearance.offAt, dismissal ? minute + 1 : shift.offAt);
      if (cards.length === 2) {
        assert.equal(cards[0].kind, 'yellow');
        assert.equal(last.kind, 'second-yellow');
        total.doubles++;
        yellow += 2;
      } else if (last?.kind === 'yellow') {
        yellow++;
        cycle++;
      } else if (last) assert.equal(last.kind, 'red');
      if (dismissal) red++;
    }
    if (cycle === 5 && i === 37) total.finalFifth++;
    ban = cycle === 5 && i < 37 ? 'five-yellows'
      : cards.at(-1)?.kind === 'red' ? 'red' : cards.length === 2 ? 'second-yellow' : undefined;
    if (cycle === 5) cycle = 0;
    assert.equal(next, ban);
    assert.equal(after.cycle, cycle);
    assert.equal(after.yellowCards, yellow);
    assert.equal(after.redCards, red);
    assert.equal(after.suspensions, missed);
  }
  total.missed += missed;
  total.bookings += yellow;
  total.red += red;
  if (ban) total.carry++;
  return plan;
}

const round = x => Number(x.toFixed(4));
function summarize(side, group) {
  const line = side.map(s => group[s.slot]);
  const sum = key => line.reduce((v, counter) => v + counter[key], 0);
  // Team comparison: one occupied shift at every position, instead of
  // treating a missing player as if the team chose to start a player short.
  const rate = key => line.reduce((v, counter) => v + counter[key] / counter.games, 0);
  assert.equal(sum('games') + sum('missed'), line.length * squads * 38);
  assert.equal(sum('missed'), sum('fifth') + sum('red') - sum('carry'));
  return {
    yellow: round(rate('bookings')), red: round(rate('red')), bookings: sum('bookings'), dismissals: sum('red'),
    doubleShare: round(sum('doubles') / sum('red')), available: sum('games'),
    missed: sum('missed'), missedPerPlayerSeason: round(sum('missed') / (line.length * squads)),
    fifthBans: sum('fifth'), lastGameExemptions: sum('finalFifth'), nextSeason: sum('carry'),
  };
}

function near(actual, expected, tolerance, what) {
  assert.ok(Math.abs(actual / expected - 1) < tolerance, what + ': ' + actual + ' vs ' + expected);
}

// Inspect actual league views, including decision stops and a reload, on
// selected schedules. A later dismissal must not shorten an earlier shift.
function playSeason(league, plan, checks) {
  let state = league;
  for (const [i, entry] of plan.entries()) {
    const day = game.playedLeagueView(state);
    assert.equal(day.roundsPlayed, i);
    assert.deepEqual(day.discipline, i ? plan[i - 1].after : game.emptyDiscipline());
    assert.deepEqual(day.nextOwn.personalDiscipline, { ...entry.report, cards: [] });
    for (const later of day.rounds.slice(i + 1)) {
      assert.ok(later.matches.every(m => !m.personalDiscipline));
    }
    const fixture = day.nextOwn.id;
    state = game.playLeagueMinutes(state, { kind: 'kickoff', fixture });
    for (;;) {
      const live = game.playedLeagueView(state).live;
      const until = live.stop ? live.stop.minute - 1 : 90;
      const seen = entry.report.cards.filter(c => c.minute <= until);
      assert.deepEqual(live.personalDiscipline, { ...entry.report, cards: seen });
      const sentOff = entry.report.cards.find(c => c.kind !== 'yellow');
      if (sentOff && until < sentOff.minute) {
        assert.deepEqual(live.appearance, league.player.appearances[i]);
        checks.hidden++;
      } else assert.deepEqual(live.appearance, entry.appearance);
      if (!entry.appearance) assert.equal(live.stop, null);
      if (!live.stop) break;
      const loaded = game.readPlayedLeague(JSON.parse(JSON.stringify(state)));
      assert.deepEqual(game.playedLeagueView(loaded).live, live);
      state = game.playLeagueMinutes(loaded, { kind: 'match-call', id: live.stop.id, choice: 'fast', fixture });
      assert.equal(state.inPlay.calls.length, loaded.inPlay.calls.length + 1);
      checks.decisions++;
    }
    state = game.playLeagueMinutes(state, { kind: 'whistle', fixture });
    const recorded = game.playedLeagueView(state).rounds[i].matches.find(m => m.id === fixture);
    assert.deepEqual(recorded.personalDiscipline, entry.report);
    assert.deepEqual(state.rounds[i].appearance, entry.appearance);
    checks.fixtures++;
    if (entry.report.suspended) checks.suspended++;
  }
  const finished = game.playedLeagueView(state);
  assert.equal(finished.roundsPlayed, 38);
  assert.deepEqual(finished.discipline, plan.at(-1).after);
  assert.deepEqual(finished.stats.apps, plan.filter(e => e.appearance).length);
}

const checks = { fixtures: 0, decisions: 0, hidden: 0, suspended: 0 };
for (const { year, cards: [hy, ay, hr, ar] } of samples) {
  const clubs = game.historicalLaLigaMembers(year, 'Real Madrid');
  assert.equal(clubs.length, 20);
  const rank = game.historicalLaLigaStrength(year);
  const members = clubs.map(club => ({ club, strength: Math.round(46 + 5 * rank(club)) }));
  const totals = { normal: {}, calm: {}, rally: {} };
  const examples = new Map();
  for (const { slot, position, onAt, offAt } of [...starts, ...shifts]) {
    const player = { position, goalShare: position === 'GK' ? 0 : .22, assistShare: .15,
      appearances: Array(38).fill({ onAt, offAt }) };
    for (const group of Object.values(totals)) group[slot] = empty();
    for (let i = 0; i < squads; i++) {
      // Distinct editions even for two centre backs in the same XI. Pair the
      // very same schedule across captain choices to isolate the card effect.
      const input = { league: 'La Liga', spanishCalendar: 'laliga-v1', spanishShots: 'laliga-1',
        year, members, seed: year * 100000 + i * 50 + slot, club: clubs[i % 20], player };
      let edition;
      for (const [mode, group] of Object.entries(totals)) {
        const spanishDiscipline = mode === 'normal' ? { v: 1 } : { v: 1, captain: mode };
        const league = game.openPlayedLeague({ ...input, spanishDiscipline }, true);
        assert.ok(league?.spanishDisciplineSeal);
        edition ??= league.edition;
        assert.equal(league.edition, edition);
        const plan = audit(league, group[slot]);
        // Use the first qualifying example in seed order. These examples
        // exercise the view and never change which simulations count.
        const target = slot === 5 ? 'red' : slot === 3 ? 'second-yellow' : slot === 23 ? 'sub' : null;
        if (target && mode === 'normal' && !examples.has(target)
          && plan.some((e, j) => j < 36 && e.report.cards.some(c => target === 'sub' ? c.kind !== 'yellow' : c.kind === target))) {
          examples.set(target, { league, plan });
        }
      }
    }
  }
  const observed = { yellow: (hy + ay) / 760, red: (hr + ar) / 760 };
  console.log(year, 'observed per team', observed);
  const baseline = summarize(starts, totals.normal);
  const rotation = summarize(rotations, totals.normal);
  for (const [name, result] of [['full', baseline], ['five changes', rotation]]) {
    console.log(year, name, JSON.stringify(result));
    near(result.yellow, observed.yellow, .03, name + ' cautions');
    // Reds are rarer. Split shifts shorten the window for a second booking.
    near(result.red, observed.red, name === 'full' ? .12 : .18, name + ' dismissals');
    assert.ok(result.fifthBans > 0 && result.lastGameExemptions > 0 && result.nextSeason > 0);
  }
  near(baseline.doubleShare, .40, .15, 'simulated second-yellow share');
  assert.ok(rotation.doubleShare < baseline.doubleShare);
  assert.ok(rotation.red < baseline.red);
  assert.ok(rotation.missed < baseline.missed);
  const byRole = starts.map(s => round(totals.normal[s.slot].bookings / totals.normal[s.slot].games));
  console.log(year, 'cautions by 90-minute role', JSON.stringify(byRole));
  assert.ok(byRole[5] > byRole[6] && byRole[6] > byRole[7] && byRole[7] > byRole[0]);
  assert.ok(byRole[3] > byRole[8] && byRole[4] > byRole[9]);
  const first = summarize(shifts.filter(s => s.onAt === 1), totals.normal);
  const subs = summarize(shifts.filter(s => s.onAt === 61), totals.normal);
  console.log(year, '60-minute starters', JSON.stringify(first), '30-minute subs', JSON.stringify(subs));
  near(first.yellow, 2 * subs.yellow, .08, '60 vs 30 minute exposure');
  assert.ok(subs.doubleShare < first.doubleShare);
  for (const [name, yellow, red] of [['calm', .8, .8], ['rally', 1.1, 1]]) {
    const captain = summarize(starts, totals[name]);
    console.log(year, name, JSON.stringify(captain));
    near(captain.yellow, yellow * baseline.yellow, .03, name + ' cautions');
    near(captain.red, red * baseline.red, .08, name + ' dismissals');
    assert.ok(name === 'calm' ? captain.missed < baseline.missed : captain.missed > baseline.missed);
  }
  assert.equal(examples.size, 3);
  for (const { league, plan } of examples.values()) playSeason(league, plan, checks);
}
assert.equal(checks.fixtures, 2 * 3 * 38);
assert.ok(checks.hidden > 0 && checks.suspended > 0 && checks.decisions > 0);
console.log('Live replays', JSON.stringify(checks));
