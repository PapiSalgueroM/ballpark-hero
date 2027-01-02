// Supply both local archives in the order given in docs/LA-LIGA.md.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { game } from './soccerCareerSpanishFixture.mjs';

const league = JSON.parse(readFileSync('src/data/spanishCareerCalendar.json', 'utf8'))[2018];
const rsssf = readFileSync(process.argv[2]);
const list = readFileSync(process.argv[3]);
const sha = data => createHash('sha256').update(data).digest('hex');
console.log('RSSSF', sha(rsssf), 'match list', sha(list));

const names = new Map(Object.entries({
  'Real Sporting de Gijón': 'Sporting Gijón', 'Real Betis Balompié': 'Real Betis',
  'Athletic Club (Bilbao)': 'Athletic Bilbao', 'Atlético Madrid': 'Atletico Madrid',
  'Atlético de Madrid': 'Atletico Madrid', Valladolid: 'Real Valladolid',
}));
const clubs = new Set([...league.clubs, 'Sporting Gijón']);
function club(s) {
  const value = s.trim().replace(/^(?:FC|CD|RCD) | (?:CF|FC|UD)$/g, '');
  const name = names.get(value) ?? value;
  assert.ok(clubs.has(name), name);
  return name;
}
const date = (month, day) => {
  const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May'].indexOf(month.slice(0, 3)) + 1;
  assert.ok(m);
  return '2019-0' + m + '-' + String(day).padStart(2, '0');
};
const text = new TextDecoder('windows-1252').decode(rsssf).split('1/8 Finals')[1].split('</pre>')[0];
const games = [];
let day;
for (const line of text.split('\n')) {
  const d = line.match(/\[(Jan|Feb|May) (\d+)/);
  if (d) day = date(d[1], d[2]);
  const match = line.match(/^(.+?) +(\d+)-(\d+) +([^[]+)/);
  if (match) games.push([day, club(match[1]), club(match[4]), Number(match[2]), Number(match[3])]);
}
assert.equal(games.length, 29);
assert.equal(games.at(-1)[0], league.final);

const page = list.toString('utf8');
const sections = ['First_leg_2', 'Second_leg_2', 'First_leg_3', 'Second_leg_3', 'First_leg_4', 'Second_leg_4', 'Final'];
const second = [];
const away = [], extra = [];
const display = [...clubs, ...names.keys()].sort((a, b) => b.length - a.length).join('|');
for (const [i, label] of sections.entries()) {
  const section = page.split('id="' + label + '"')[1].split('</section>')[0]
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  const score = /(\d+) (January|February|May) 2019 (?:\( 2019-05-25 \) 21:00 UTC\+2 )?(.{1,35}?) (\d+)–(\d+) /g;
  const matches = [];
  for (const m of section.matchAll(score)) {
    const tail = section.slice(m.index + m[0].length);
    const side = tail.match(new RegExp('^((?:\\( .*? \\) )*)(' + display + ')(?: |$)'));
    assert.ok(side, tail.slice(0, 65));
    const row = [date(m[2], m[1]), club(m[3]), club(side[2]), Number(m[4]), Number(m[5])];
    matches.push(row);
    if (side[1].includes('( a )')) away.push(row[0]);
    if (side[1].includes('a.e.t.')) extra.push(row[0]);
  }
  const n = [8, 8, 4, 4, 2, 2, 1][i];
  assert.equal(matches.length, n, label);
  assert.deepEqual(matches.sort(), games.slice(second.length, second.length + n).sort());
  second.push(...matches);
}
assert.deepEqual(away, ['2019-01-16', '2019-01-17']);
assert.deepEqual(extra, ['2019-01-30']);

let next;
const awayWinners = [];
for (const [start, count] of [[0, 8], [16, 4], [24, 2]]) {
  const first = games.slice(start, start + count);
  const returns = games.slice(start + count, start + count * 2);
  const field = first.flatMap(g => g.slice(1, 3));
  assert.equal(new Set(field).size, 2 * count);
  if (next) assert.deepEqual(field.sort(), next.sort());
  else assert.deepEqual(field.filter(c => !league.clubs.includes(c)), ['Sporting Gijón']);
  next = [];
  for (const [date, a, b, home, visitor] of first) {
    const back = returns.find(row => row[1] === b && row[2] === a);
    assert.ok(back && date < back[0]);
    const tie = { leg1: { homeGoals: home, awayGoals: visitor }, leg2: { homeGoals: back[4], awayGoals: back[3] } };
    const result = game.uclTieOutcome(tie, true);
    assert.ok(result.winner);
    const winner = result.winner === 'home' ? a : b;
    next.push(winner);
    if (result.byAwayGoals) {
      assert.equal(game.uclTieOutcome(tie, false).winner, null);
      awayWinners.push(winner);
    }
  }
}
assert.deepEqual(awayWinners, ['Girona', 'Real Betis']);
assert.deepEqual(next.sort(), games.at(-1).slice(1, 3).sort());
assert.deepEqual(games.at(-1), ['2019-05-25', 'Barcelona', 'Valencia', 1, 2]);
const clashes = [];
for (const row of games) {
  const key = row[0].slice(5).replace('-', '');
  for (const f of league.rounds.join(' ').split(' ')) {
    if (f.slice(0, 4) !== key) continue;
    const onDay = [...f.slice(4)].map(c => league.clubs[c.charCodeAt(0) - 97]);
    if (onDay.includes(row[1]) || onDay.includes(row[2])) clashes.push([row, onDay]);
  }
}
assert.deepEqual(clashes, []);
console.log('2018-19', games.length, 'matches, 14 two-leg ties, away goals for', awayWinners, 'extra time', extra);

// The comparison above is independent of the game. Check the production
// field and its return slots against both sources without importing scores.
const field = game.copaField(2018, 'Real Madrid', 3);
assert.deepEqual(field.fixtures, games.slice(0, 8).map(([d, a, b]) => [Number(d.slice(-2)), a, b]));
const bracket = [...games.slice(0, 8), ...games.slice(16, 20), ...games.slice(24, 26), games[28]]
  .map(([, a, b]) => ({ a, b }));
const dates = game.copaCalendar({ year: 2018, games: bracket }, 'Real Madrid');
assert.equal(dates.length, games.length);
assert.deepEqual(dates.map(m => [m.movedFrom ?? m.date, m.a, m.b]).sort(),
  games.map(row => row.slice(0, 3)).sort());
const previous = new TextDecoder('windows-1252').decode(rsssf).split('1/8 Finals')[0].split('First Legs').at(-1);
const missing = league.clubs.filter(c => !field.fixtures.some(([, a, b]) => a === c || b === c));
assert.equal(missing.length, 5);
const labels = new Map([['SD Huesca', 'Huesca'], ['Deportivo Alavés', 'Alaves'],
  ['SD Eibar', 'Eibar'], ['RC Celta de Vigo', 'Celta Vigo']]);
const label = raw => labels.get(raw.trim()) ?? club(raw);
const before = previous.split('\n').flatMap(line => {
  const match = line.match(/^(.+?) +(\d+)-(\d+) +([^[]+)/);
  return match ? [match] : [];
});
assert.equal(before.length, 32);
for (const c of missing) {
  const pair = before.filter(m => [m[1], m[4]].some(n => (labels.get(n.trim()) ?? n.trim()) === c));
  assert.equal(pair.length, 2);
  const [[, a, h1, a1, b], [, other, h2, a2, home]] = pair;
  assert.deepEqual([label(a), label(b)], [label(home), label(other)]);
  const decision = game.uclTieOutcome({
    leg1: { homeGoals: Number(h1), awayGoals: Number(a1) },
    leg2: { homeGoals: Number(a2), awayGoals: Number(h2) },
  }, true);
  assert.ok(decision.winner);
  const winner = label(decision.winner === 'home' ? a : b);
  assert.notEqual(winner, c);
  assert.equal(game.copaField(2018, c, 3).replaced, winner);
}
console.log('Matched all 29 slots and predecessors for', missing);
