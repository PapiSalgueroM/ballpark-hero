// Offline source check only. Supply RSSSF tablesi/ital2010.html through
// ital2026.html in one directory. The archive also accepts gzipped copies.
// No outcomes or historical player records from these pages enter gameplay.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { game } from './soccerCareerSerieA.mjs';

const monthNames = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const names = { Inter: 'Inter Milan', Internazionale: 'Inter Milan', Milan: 'AC Milan',
  Chievo: 'Chievo Verona', Verona: 'Hellas Verona' };
function club(raw, year) {
  // Match the stray suffix to the fourth-round winner and the missing
  // letter to the first-leg team. No general fuzzy matching of club names.
  if (year === 2010 && raw === 'Genoa S') return 'Genoa';
  if (year === 2025 && raw === 'Atlanta') return 'Atalanta';
  return names[raw] ?? raw;
}
function load(year) {
  const source = join(process.argv[2], 'ital' + (year + 1) + '.html');
  const bytes = existsSync(source) ? readFileSync(source) : gunzipSync(readFileSync(source + '.gz'));
  console.log(year, createHash('sha256').update(bytes).digest('hex'));
  const html = bytes.toString('latin1').replaceAll('\x96', '-');
  const section = html.split('name="coppa"')[1].split('</pre>')[0];
  const opening = year >= 2021 ? 'Round 3' : year >= 2010 && year <= 2013 ? 'Fifth Round' : '1/8 Finals';
  const last16 = section.split('\n' + opening);
  assert.equal(last16.length, 2);
  if (year === 2010) assert.match(last16[0], /^Genoa +3-1 Vicenza/m);
  const matches = [];
  let date, venue, round = 0;
  for (const line of last16[1].split('\n')) {
    if (line.startsWith('Quarterfinals')) round = 1;
    if (line.startsWith('First Legs')) round = 2;
    if (line.startsWith('Second Legs')) round = 3;
    if (line.startsWith('Final [')) {
      round = 4;
      venue = line.split(', ').at(-1).split(']')[0];
    }
    const day = /^(?:Final )?\[([A-Z][a-z]{2}) +(\d+)[,\]]/.exec(line);
    if (day) {
      const month = monthNames.indexOf(day[1]) + 1;
      assert.ok(month);
      date = new Date(Date.UTC(month > 6 ? year : year + 1, month - 1, Number(day[2]))).toISOString().slice(0, 10);
    }
    const row = /^(\S.*?) +(\d+)-(\d+) +([^[]+)/.exec(line);
    if (!row) continue;
    const [, a, gf, ga, b] = row;
    const pens = /(\d+)-(\d+) pen/.exec(line);
    assert.ok(date, line);
    matches.push({ date, round, home: club(a.trim(), year), away: club(b.trim(), year),
      gf: Number(gf), ga: Number(ga), pens: pens ? Number(pens[1]) - Number(pens[2]) : 0 });
  }
  assert.deepEqual([0, 1, 2, 3, 4].map(n => matches.filter(m => m.round === n).length), [8, 4, 2, 2, 1]);
  assert.equal(venue, year === 2020 ? 'Reggio Emilia' : 'Roma');
  return { matches, venue };
}

// Trace each final back to all sixteen opening slots. The output includes
// date tokens and the original sixteen names only, never later outcomes.
function trace(matches, order, year) {
  const slots = { last16: [], quarters: [], semis: [], final: [] };
  const clashes = [];
  const token = m => m.date.slice(5).replace('-', '');
  function descend(m) {
    if (m.round === 0) {
      slots.last16.push([m.home, m.away, token(m)]);
      return [m.home, m.away];
    }
    const pair = m.round === 3
      ? [matches.find(f => f.round === 2 && f.home === m.away && f.away === m.home), m] : [m];
    const [start] = pair;
    const entrants = [start.home, start.away].flatMap(name => {
      const previous = matches.find(f => f.round === (m.round === 4 ? 3 : start.round - 1) && f.winner === name);
      assert.ok(previous && previous.date < start.date);
      return descend(previous);
    });
    for (const leg of pair) for (const name of entrants) {
      if (order.get(name)?.includes(leg.date)) clashes.push([name, leg.date]);
    }
    if (m.round === 4) slots.final.push(token(m));
    else slots[m.round === 1 ? 'quarters' : 'semis'].push(pair.map(token));
    return entrants;
  }
  assert.equal(new Set(descend(matches.at(-1))).size, 16);
  assert.deepEqual(Object.values(slots).map(a => a.length), [8, 4, 2, 1]);
  if (year <= 2025) assert.deepEqual(game.italianCupDraws[year], slots, 'Mismatched Italian cup field ' + year);
  if (process.argv.includes('--slots')) console.log('Slots', year, JSON.stringify(slots));
  if (clashes.length) console.log('Possible league clashes', year, JSON.stringify(clashes));
  return clashes.length;
}

// Independent winners list from RSSSF tablesi/italcuphist.html
const winners = ['Inter Milan', 'Inter Milan', 'Napoli', 'Lazio', 'Napoli', 'Juventus', 'Juventus',
  'Juventus', 'Juventus', 'Lazio', 'Napoli', 'Juventus', 'Inter Milan', 'Inter Milan', 'Juventus',
  'Bologna', 'Inter Milan'];
let risks = 0;
let checked = 0;
for (let year = 2009; year <= 2025; year++) {
  const { matches, venue } = load(year);
  const clubs = game.historicalSerieAMembers(year, 'Inter Milan');
  const fixtures = game.italianCalendar(year, 'Inter Milan').flat();
  assert.equal(fixtures.length, 380);
  const order = new Map(clubs.map((name, i) => [name, fixtures.filter(f => f.pair.includes(i)).map(f => f.date)]));
  const field = matches.slice(0, 8).flatMap(m => [m.home, m.away]);
  assert.equal(new Set(field).size, 16);
  const dates = new Set();
  const available = new Map();
  let winner;
  for (const m of matches) {
    const { date, home, away, round } = m;
    const after = [];
    for (const name of [home, away]) {
      assert.ok(field.includes(name), name);
      const days = order.get(name);
      if (days) assert.equal(days.length, 38);
      assert.ok(!days?.includes(date), [year, date, name].join(' '));
      assert.ok(!dates.has(name + date));
      dates.add(name + date);
      after.push(days ? days.filter(d => d < date).length : '-');
      if (round && round !== 3) {
        const prior = available.get(name);
        assert.ok(prior && prior.date < date && prior.round === (round === 4 ? 3 : round - 1), name + ' ' + date);
        available.delete(name);
      }
    }
    checked++;
    console.log(date, home, 'vs', away, 'after', ...after);
    if (round === 2) continue;
    let margin = m.gf - m.ga;
    if (round === 3) {
      const first = matches.find(f => f.round === 2 && f.home === away && f.away === home);
      assert.ok(first && first.date < date);
      margin += first.ga - first.gf;
      if (!margin && !m.pens && year <= 2021) margin = first.ga - m.ga;
    }
    if (m.pens) assert.equal(margin, 0);
    margin ||= m.pens;
    assert.notEqual(margin, 0);
    winner = margin > 0 ? home : away;
    m.winner = winner;
    available.set(winner, m);
  }
  assert.equal(available.size, 1);
  assert.equal(winner, winners[year - 2009]);
  risks += trace(matches, order, year);
  console.log(year, field.filter(n => order.has(n)).length, 'Serie A clubs, final in', venue, 'winner', winner);
}
console.log(risks, 'possible clashes in alternate draws');
assert.equal(checked, 289);
console.log(checked, 'cup dates and pairings checked against 17 Serie A calendars');
