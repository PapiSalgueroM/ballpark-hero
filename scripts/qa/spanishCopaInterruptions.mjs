// Pass the local RSSSF season archive and BDFutbol cup page in that order.
// Count a suspended match once even when its last minutes happened weeks later.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { game } from './soccerCareerSpanishFixture.mjs';

const year = Number(process.argv[2]);
assert.ok(year === 2005 || year === 2006);
const read = (file, encoding) => {
  const data = readFileSync(file);
  console.log(file, createHash('sha256').update(data).digest('hex'));
  return new TextDecoder(encoding).decode(data);
};
const season = read(process.argv[3], 'windows-1252');
const article = season.slice(season.lastIndexOf('Copa del Rey')).split('1/8 Finals')[1];
const source = article.match(/^[\s\S]*?^Final \[.*\]\r?\n[^\n]+/m)[0];
const fixtures = read(process.argv[4], 'utf8').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
const translate = new Map(Object.entries({
  'Racing de Santander': 'Racing Santander', 'Racing': 'Racing Santander', 'FC Barcelona': 'Barcelona',
  'Écija': 'Ecija', 'Portuense': 'Racing Portuense', 'Gimnástica': 'Gimnástica Segoviana',
  'Nástic': 'Gimnàstic de Tarragona', 'Rayo': 'Rayo Vallecano', 'Recreativo': 'Recreativo Huelva',
  'Recreativo de Huelva': 'Recreativo Huelva',
  'Athletic': 'Athletic Bilbao', 'Athletic Club': 'Athletic Bilbao', 'Celta': 'Celta Vigo',
  'Celta de Vigo': 'Celta Vigo', 'Betis': 'Real Betis', 'R. Madrid': 'Real Madrid',
  'Deportivo de La Coruña': 'Deportivo', 'Atlético': 'Atletico Madrid',
  'Atlético de Madrid': 'Atletico Madrid', 'Atletico de Madrid': 'Atletico Madrid',
  'Zaragoza': 'Real Zaragoza', 'Málaga': 'Malaga', 'Alavés': 'Alaves', 'Valladolid': 'Real Valladolid',
}));
const team = raw => translate.get(raw) ?? raw;
const stopped = year === 2005
  ? ['2006-01-25', 'Valencia', 'Deportivo', '1-0', 44, '2006-02-01', 1, 1]
  : ['2007-02-28', 'Real Betis', 'Sevilla', '0-1', 56, '2007-03-20', 0, 1];
const stages = ['Round of 16', 'Round of 8', 'Semifinal', 'Final'];
const scores = [];
let date, pending, interruption;
for (const line of source.split('\n')) {
  const day = line.match(/\[([A-Z][a-z]{1,2}) (\d+)/);
  if (day) {
    // RSSSF abbreviates 10 May 2007 as "My 10". Require the exact match in both lists.
    if (day[1] === 'My') assert.deepEqual([year, day[2]], [2006, '10']);
    const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'].indexOf(day[1] === 'My' ? 'May' : day[1]) + 1;
    assert.ok(month > 0);
    date = new Date(Date.UTC(year + 1, month - 1, +day[2])).toISOString().slice(0, 10);
  }
  const halt = line.match(/^(.+?) +abd +(.+?) +\[abandoned at (\d-\d) in (\d+)'/);
  if (halt) {
    assert.ok(!pending && !interruption);
    pending = [date, team(halt[1]), team(halt[2]), halt[3], +halt[4]];
    continue;
  }
  const match = line.match(/^([^ [][^[]*?) +(\d+)[–-](\d+) +([^[]+?)(?: +\[| *$)/);
  if (!match) continue;
  const [, home, h, a, away] = match;
  const row = [date, team(home), team(away), Number(h), Number(a)];
  if (line.includes('[remaining ')) {
    assert.ok(pending && !interruption);
    assert.deepEqual(row.slice(1, 3), pending.slice(1, 3));
    assert.ok(line.includes('remaining ' + (90 - pending[4]) + "'"));
    interruption = [...pending, date, Number(h), Number(a)];
    row[0] = pending[0];
    pending = null;
  }
  scores.push(row);
}
assert.equal(pending, null);
assert.deepEqual(interruption, stopped);
assert.equal(scores.length, 29);
const results = [];
const names = new Set([...scores.flatMap(s => s.slice(1, 3)), ...translate.keys()]);
const byLength = [...names].sort((a, b) => b.length - a.length);
const record = /(Round of 16|Round of 8|Semifinal|Final)(?: \((first|second) leg\))? (\d\d)\/(\d\d)\/(\d{4}) ([^\d]+?) (\d+) (\d+) /g;
for (const match of fixtures.matchAll(record)) {
  const tail = fixtures.slice(match.index + match[0].length);
  const visitor = byLength.find(n => tail.startsWith(n + ' '));
  assert.ok(visitor, tail.slice(0, 50));
  results.push([stages.indexOf(match[1]), match[2] === 'second', [match[5], match[4], match[3]].join('-'),
    team(match[6]), team(visitor), +match[7], +match[8]]);
}
assert.equal(results.length, 29);
let next;
const awayWinners = [];
for (const [stage, start, size] of [[0, 0, 8], [1, 16, 4], [2, 24, 2]]) {
  const first = scores.slice(start, start + size), back = scores.slice(start + size, start + 2 * size);
  for (const [leg, rows] of [[false, first], [true, back]]) {
    const fromList = results.filter(r => r[0] === stage && r[1] === leg).map(r => r.slice(2));
    assert.deepEqual(fromList.sort(), [...rows].sort());
  }
  const field = first.flatMap(m => m.slice(1, 3));
  assert.equal(new Set(field).size, size * 2);
  if (next) assert.deepEqual(field.sort(), next.sort());
  next = [];
  for (const [day, a, b, h, v] of first) {
    const second = back.find(m => m[1] === b && m[2] === a);
    assert.ok(second && second[0] > day);
    const tie = { leg1: { homeGoals: h, awayGoals: v }, leg2: { homeGoals: second[4], awayGoals: second[3] } };
    const decision = game.uclTieOutcome(tie, true);
    assert.ok(decision.winner);
    const winner = decision.winner === 'home' ? a : b;
    next.push(winner);
    if (decision.byAwayGoals) awayWinners.push(winner);
  }
}
assert.deepEqual(next.sort(), scores.at(-1).slice(1, 3).sort());
assert.deepEqual(results.find(r => r[0] === 3).slice(2), scores.at(-1));
assert.deepEqual(scores.at(-1), year === 2005 ? ['2006-04-12', 'Espanyol', 'Real Zaragoza', 4, 1] :
  ['2007-06-23', 'Sevilla', 'Getafe', 1, 0]);
assert.deepEqual(awayWinners, year === 2005 ? ['Real Betis'] : ['Real Betis', 'Barcelona']);
const archive = JSON.parse(readFileSync('src/data/spanishCareerCalendar.json', 'utf8'));
assert.equal(archive[year].final, scores.at(-1)[0]);
if (year === 2006) {
  const early = season.slice(season.lastIndexOf('Copa del Rey')).split('Round 4')[1].split('1/8 Finals')[0];
  const matches = [], shootouts = [];
  let when;
  for (const line of early.split('\n')) {
    const header = line.match(/^\[(Oct|Nov|Dec) (\d+)\]/);
    if (header) when = year + '-' + ({ Oct: '10', Nov: '11', Dec: '12' })[header[1]] + '-' + header[2].padStart(2, '0');
    const pair = line.match(/^([^\s[][^[]*?) +(\d+)[–-](\d+) +([^[]+?)(?: +\[| *$)/);
    if (!pair) continue;
    const row = [when, team(pair[1]), team(pair[4]), +pair[2], +pair[3]];
    matches.push(row);
    const kicks = line.match(/(\d+)-(\d+) *pen/);
    if (kicks) shootouts.push([...row, +kicks[1], +kicks[2]]);
  }
  assert.equal(matches.length, 32);
  assert.deepEqual(shootouts, [
    ['2006-11-08', 'Racing Santander', 'Deportivo', 1, 0, 1, 3],
    ['2006-12-13', 'Levante', 'Atletico Madrid', 0, 1, 2, 4],
  ]);
  const list = [...new Set([...matches.flatMap(r => r.slice(1, 3)), ...translate.keys()])].sort((a, b) => b.length - a.length);
  const other = [];
  for (const m of fixtures.matchAll(/Round of 32 \((first|second) leg\) (\d\d)\/(\d\d)\/(\d{4}) ([^\d]+?) (\d+) (\d+) /g)) {
    const tail = fixtures.slice(m.index + m[0].length);
    const visitor = list.find(n => tail.startsWith(n + ' '));
    assert.ok(visitor, tail.slice(0, 60));
    other.push([m[1] === 'second', [m[4], m[3], m[2]].join('-'), team(m[5]), team(visitor), +m[6], +m[7]]);
  }
  assert.deepEqual(other.sort(), matches.map((r, i) => [i >= 16, ...r]).sort());
  const winners = [], replacements = [];
  for (const [, a, b, h, v] of matches.slice(0, 16)) {
    const second = matches.slice(16).find(r => r[1] === b && r[2] === a);
    const tie = { leg1: { homeGoals: h, awayGoals: v }, leg2: { homeGoals: second[4], awayGoals: second[3] } };
    const decision = game.uclTieOutcome(tie, true);
    const pens = shootouts.find(r => r[1] === b && r[2] === a);
    assert.equal(!decision.winner, !!pens);
    const [winner, loser] = (pens ? pens[6] > pens[5] : decision.winner === 'home') ? [a, b] : [b, a];
    winners.push(winner);
    if (archive[year].clubs.includes(loser)) replacements.push([loser, winner]);
  }
  assert.equal(replacements.length, 8);
  assert.deepEqual(winners.sort(), scores.slice(0, 8).flatMap(r => r.slice(1, 3)).sort());
  for (const [club, winner] of replacements) assert.equal(game.copaField(year, club, 9).replaced, winner);
  assert.deepEqual(game.copaField(year, 'Real Madrid', 9), game.copaField(year, 'Real Madrid', 10));
  console.log(year, matches.length, 'qualifying legs and', replacements.length, 'alternate entrants checked');
}
if (year === 2005) {
  const clean = name => team(name.replace(/^(?:SD|UD|CE|CD) |(?: CF\.?| CD)$/g, '')
    .replace('Deportivo Alavés', 'Alavés').replace('Athletic de Bilbao', 'Athletic')
    .replace('Real Unión Irún', 'Real Unión').replace('C.Gimnástic Tarragona', 'Nástic')
    .replace('UE Lleida', 'Lleida').replace(/^L.?(?=Hospitalet)/, ''));
  const rounds = season.slice(season.lastIndexOf('Copa del Rey')).split('Round 3 ')[1].split('1/8 Finals')[0];
  const matches = [], penalties = [];
  const beat = new Map();
  let day;
  for (const line of rounds.split('\n')) {
    const header = line.match(/^\[(Oct|Nov) (\d+)\]/);
    if (header) day = '2005-' + (header[1] === 'Oct' ? '10' : '11') + '-' + header[2].padStart(2, '0');
    const m = line.match(/^([^\s[][^[]*?) +(\d+)[–-](\d+) +([^[]+?)(?: +\[| *$)/);
    if (!m) continue;
    const a = clean(m[1]), b = clean(m[4]);
    matches.push([day, a, b, +m[2], +m[3]]);
    const pens = line.match(/(\d+)-(\d+) *pen/);
    assert.equal(m[2] === m[3], !!pens);
    if (pens) penalties.push([a, b, +pens[1], +pens[2]]);
    const win = pens ? +pens[1] > +pens[2] : +m[2] > +m[3];
    beat.set(win ? b : a, win ? a : b);
  }
  assert.equal(matches.length, 21);
  assert.deepEqual(penalties, [['Zamora', 'Real Sociedad', 2, 0], ['Alicante', 'Real Zaragoza', 5, 6],
    ['Baza', 'Malaga', 4, 3], ['Zamora', 'Eibar', 4, 3], ['Xerez', 'Real Zaragoza', 6, 7]]);
  const names = [...new Set([...matches.flatMap(r => r.slice(1, 3)), ...translate.keys()])].sort((a, b) => b.length - a.length);
  const other = [];
  for (const m of fixtures.matchAll(/Round [34] (\d\d)\/(\d\d)\/2005 ([^\d]+?) (\d+) (\d+) /g)) {
    const tail = fixtures.slice(m.index + m[0].length);
    const b = names.find(n => tail.startsWith(n + ' '));
    assert.ok(b, tail.slice(0, 60));
    other.push(['2005-' + m[2] + '-' + m[1], clean(m[3]), clean(b), +m[4], +m[5]]);
  }
  assert.deepEqual(other.sort(), [...matches].sort());
  const field = scores.slice(0, 8).flatMap(r => r.slice(1, 3));
  const missing = archive[year].clubs.filter(c => !field.includes(c));
  assert.equal(missing.length, 5);
  for (const club of missing) {
    const winner = beat.get(beat.get(club)) ?? beat.get(club);
    assert.ok(field.includes(winner));
    assert.equal(game.copaField(year, club, 10).replaced, winner);
  }
  console.log(year, matches.length, 'qualifiers and', missing.length, 'alternate entrants checked');
}
const field = game.copaField(year, 'Real Madrid', 10);
assert.deepEqual(field.fixtures, scores.slice(0, 8).map(([d, a, b]) => [+d.slice(-2), a, b]));
const games = [...scores.slice(0, 8), ...scores.slice(16, 20), ...scores.slice(24, 26), scores[28]].map(([, a, b]) => ({ a, b }));
const dates = game.copaCalendar({ year, games }, 'Real Madrid');
assert.deepEqual(dates.map(m => [m.date, m.a, m.b]).sort(), scores.map(r => r.slice(0, 3)).sort());
assert.deepEqual(dates.filter(m => m.interruption).map(m => [m.date, m.a, m.b, m.interruption.minute, m.interruption.resumes]),
[[stopped[0], stopped[1], stopped[2], stopped[4], stopped[5]]]);
console.log(year, scores.length, 'fixtures, including', interruption, 'away goals', awayWinners);
