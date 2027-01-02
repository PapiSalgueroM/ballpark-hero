// Supply two local source directories. See docs/LA-LIGA.md for file names.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { game } from './soccerCareerSpanishFixture.mjs';

const liga = JSON.parse(readFileSync('src/data/spanishCareerCalendar.json', 'utf8'));
const [, , rsssf, matches] = process.argv;
const aliases = new Map(Object.entries({
  'Deportivo Alavés': 'Alaves', 'AD Ceuta': 'Ceuta', 'Unionistas de Salamanca': 'Unionistas',
  Zaragoza: 'Real Zaragoza', 'RC Celta (Vigo)': 'Celta Vigo', 'RC Celta': 'Celta Vigo',
  'RC Deportivo (La Coruña)': 'Deportivo La Coruña', 'Albacete Balompié': 'Albacete', Oviedo: 'Real Oviedo',
  Valladolid: 'Real Valladolid', 'Atlético Madrid': 'Atletico Madrid', 'Atlético de Madrid': 'Atletico Madrid',
  'Real Sporting (Gijón)': 'Sporting Gijón', 'Athletic Club (Bilbao)': 'Athletic Bilbao', 'Alavés': 'Alaves',
}));
function name(raw) {
  // Different clubs in the same round. Oviedo lost to Ourense CF.
  if (['UD Ourense', 'Ourense CF'].includes(raw.trim())) return raw.trim();
  const label = raw.trim().replace(/^(?:FC|CDA|CD|UD|CA|RCD) | (?:FC|CF|UD)$/g, '');
  return aliases.get(label) ?? label;
}
for (const year of [2019, 2020, 2021, 2022, 2023, 2024, 2025]) {
  const a = readFileSync(join(rsssf, year + 1 + '.html'));
  const b = readFileSync(join(matches, 'en' + year + '.html'));
  const first = new TextDecoder('windows-1252').decode(a).split('1/8 Finals')[1].split(/Quarterfinals|Matches/)[0];
  let day;
  const pairs = [];
  for (const line of first.split('\n')) {
    const date = line.match(/\[Jan (\d+)\]/);
    if (date) day = Number(date[1]);
    const m = line.match(/^(.+?) +\d+-\d+ +([^[\]]+)/);
    if (m) pairs.push([day, name(m[1]), name(m[2])]);
  }
  const page = b.toString('utf8');
  const section = (start, end) => page.split('id="' + start + '"')[1].split('id="' + end + '"')[0]
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').replace(/\[ [a-z] \] /g, '');
  function games(start, end) {
    const pattern = /(\d+) (?:January|December|November|October|September) 20\d\d (.{1,45}?) \((\d)\) (\d+)–(\d+) ((?:\( [^()]+ \) )*)(.{1,38}?) \((\d)\)/g;
    return Array.from(section(start, end).matchAll(pattern), m => {
      const home = name(m[2]), away = name(m[7]);
      let first = Number(m[4]), second = Number(m[5]);
      if (first === second) {
        const penalties = m[6].match(/(\d+)–(\d+) p/);
        assert.ok(penalties, m[0]);
        first = Number(penalties[1]);
        second = Number(penalties[2]);
      }
      assert.notEqual(first, second);
      return { day: Number(m[1]), home, away, homeTier: Number(m[3]), awayTier: Number(m[8]),
        winner: first > second ? home : away };
    });
  }
  // Check both calendars independently before assigning any simulated tie
  // to a real slot. A second leg can appear first in the other match list.
  const calendar = new TextDecoder('windows-1252').decode(a).split('1/8 Finals')[1]
    .split(/Quarterfinals|Matches/)[1].split('</pre>')[0];
  const dateOf = (y, month, day) => {
    const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May'].indexOf(month.slice(0, 3)) + 1;
    assert.ok(m);
    return [y, '0' + m, String(day).padStart(2, '0')].join('-');
  };
  const later = [];
  let date;
  for (const line of calendar.split('\n')) {
    const d = line.match(/\[(Jan|Feb|Mar|Apr|May) (\d+)(?:, (\d{4}))?/);
    if (d) date = dateOf(d[3] ?? year + 1, d[1], d[2]);
    const pair = line.match(/^(.+?) +\d+-\d+ +([^[\]]+)/);
    if (pair) later.push([date, name(pair[1]), name(pair[2])]);
  }
  assert.equal(later.length, 9);
  assert.equal(later[8][0], liga[year].final);
  assert.equal(later.slice(0, 8).map(([d]) => d.slice(5).replace('-', '')).join(' '), game.copaSlots[year]);
  const quarterMatches = section('Quarter-finals', 'Semi-finals');
  const quarters = /(\d+) (January|February) (\d{4}) (.{1,36}?) \(\d\) \d+–\d+ (?:\( [^()]+ \) )*(.{1,36}?) \(\d\)/g;
  const cross = Array.from(quarterMatches.matchAll(quarters), m => [dateOf(m[3], m[2], m[1]), name(m[4]), name(m[5])]);
  assert.equal(cross.length, 4);
  const events = /(\d+) (February|March|April|May) (\d{4}) (?:\( [0-9-]+ \) )?\d\d:\d\d (?:CES?T (?:\( UTC\+\d \) )?)?(.{1,36}?) \d+–\d+ (?:\( a\.e\.t\. \) )?(.{1,45})/g;
  const finalPart = page.split('id="Final"')[1].replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  for (const sectionText of [section('Semi-finals', 'Final'), finalPart]) {
    for (const m of sectionText.matchAll(events)) {
      const time = dateOf(m[3], m[2], m[1]);
      const host = name(m[4]);
      const fixture = later.find(([d, a]) => d === time && a === host);
      assert.ok(fixture, time + ' ' + host);
      // The away name runs into the first scorer on these five score lines.
      assert.ok(m[5].startsWith(fixture[2] + ' ') || [...aliases].some(([label, team]) =>
        team === fixture[2] && m[5].startsWith(label + ' ')), m[5]);
      cross.push(fixture);
    }
  }
  assert.deepEqual(cross.sort(), [...later].sort());
  console.log(year, 'quarter-finals, semifinals and final', later.map(f => f[0]).join(' '));
  const opening = games('Round_of_16', 'Quarter-finals');
  const earlier = games('Second_round', 'Round_of_16');
  assert.equal(earlier.length, 44);
  assert.equal(opening.length, 8);
  const initial = games('First_round', 'Second_round');
  assert.equal(initial.length, [55, 56, 56, 55, 55, 55, 56][year - 2019]);
  const rounds = [initial, earlier.slice(0, 28), earlier.slice(28), opening];
  for (const round of rounds) {
    const entrants = round.flatMap(g => [g.home, g.away]);
    assert.equal(new Set(entrants).size, entrants.length, 'A club played twice in one round of ' + year);
  }
  const expected = game.copaField(year, 'Barcelona', 2).fixtures;
  assert.deepEqual(pairs, expected);
  assert.deepEqual(opening.map(t => [t.day, t.home, t.away]).sort(), [...expected].sort());
  for (const m of opening) {
    assert.equal(game.copaDivision(year, m.home), m.homeTier);
    assert.equal(game.copaDivision(year, m.away), m.awayTier);
  }
  // A different set of winners may be busy on the original cup day.
  // Look in the following league season for the delayed April 2021 final.
  const overlaps = [];
  const dates = [...opening.map(t => dateOf(year + 1, 'Jan', t.day)), ...later.map(t => t[0])];
  for (const d of new Set(dates)) {
    const league = liga[Number(d.slice(0, 4)) - 1];
    const day = d.slice(5).replace('-', '');
    for (const fixture of league.rounds.flatMap(row => row.split(' '))) {
      if (!fixture.startsWith(day)) continue;
      const teams = [...fixture.slice(4)].map(c => league.clubs[c.charCodeAt(0) - 97]);
      overlaps.push([d, ...teams]);
    }
  }
  assert.equal(overlaps.length, [3, 0, 5, 0, 0, 0, 1][year - 2019]);
  if (year === 2019) assert.ok(overlaps.some(([d, a, b]) => d === '2021-04-03' && a === 'Real Madrid' && b === 'Eibar'));
  if (overlaps.length) console.log(year, 'same-day league fixtures', JSON.stringify(overlaps));
  let replacements = 0;
  for (const club of game.historicalLaLigaMembers(year, 'Barcelona')) {
    let team = club;
    for (const round of rounds.slice(0, -1)) {
      const match = round.find(g => g.home === team || g.away === team);
      if (match) team = match.winner;
    }
    assert.ok(opening.some(g => g.home === team || g.away === team), club + ' has no path in ' + year);
    const field = game.copaField(year, club, 2);
    assert.equal(field.replaced ?? club, team);
    if (team !== club) replacements++;
  }
  assert.equal(replacements, [10, 9, 7, 8, 6, 8, 9][year - 2019]);
  console.log(year, opening.length, initial.length, earlier.length, replacements, ...[a, b].map(body => createHash('sha256').update(body).digest('hex')));
}
