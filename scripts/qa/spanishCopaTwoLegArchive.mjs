// Supply local results from RSSSF and the match list linked in docs/LA-LIGA.md.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { game } from './soccerCareerSpanishFixture.mjs';

const year = Number(process.argv[2]);
assert.ok(Number.isInteger(year) && year >= 2007 && year <= 2017);
const league = JSON.parse(readFileSync('src/data/spanishCareerCalendar.json', 'utf8'))[year];
const read = (path, encoding) => {
  const data = readFileSync(path);
  console.log(path, createHash('sha256').update(data).digest('hex'));
  return new TextDecoder(encoding).decode(data);
};
const text = read(process.argv[3], 'windows-1252').split(year <= 2010 ? '1/16 Finals\n\nFirst Legs' : 'Round 4\n\nFirst Legs').at(-1).split('</pre>')[0].split('Second Level')[0];
const page = year < 2010 ? '' : read(process.argv[4], 'utf8').split('id="Round_of_32"')[1].split('id="Top_goalscorers"')[0]
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const names = new Map(Object.entries({
  'Ciudad de Lorqui': 'Ciudad de Lorquí', 'Marbella FC': 'Marbella', 'U.D. Salamanca': 'Salamanca',
  'Celta': 'Celta Vigo', 'Hercules': 'Hércules', 'Benidorm CD': 'Benidorm', 'Club Portugalete': 'Portugalete',
  'Deportivo de la Coruña': 'Deportivo', 'Racing de Santander': 'Racing Santander', 'Polideportivo Ejido': 'Poli Ejido',
  'Real Unión de Irún': 'Real Unión',
  'San Roque de Lepe': 'San Roque Lepe', 'Universidad de Las Palmas': 'Universidad LPGC',
  'Madrid': 'Real Madrid', 'Racing': 'Racing Santander', 'Sociedad': 'Real Sociedad',
  'Athletic': 'Athletic Bilbao', 'Atlético': 'Atletico Madrid', 'Sporting': 'Sporting Gijón',
  'Sporting de Gijón': 'Sporting Gijón', 'Universidad Las Palmas': 'Universidad LPGC',
  'Real Unión Irun': 'Real Unión', 'Club Polideportivo Ejido': 'Poli Ejido', 'Athletic Club': 'Athletic Bilbao',
  "CE L'Hospitalet": "L'Hospitalet", 'CE Sabadell': 'Sabadell', 'UE Cornellà': 'Cornellà',
  'Albacete Balompié': 'Albacete', 'Real Oviedo': 'Oviedo', 'Betis': 'Real Betis',
  'Olímpic de Xàtiva': 'Olímpic', 'Recreativo de Huelva': 'Recreativo', 'UE Lleida': 'Lleida Esportiu',
  'UE Sant Andreu': 'Sant Andreu', 'CP Cacereño': 'Cacereño',
  'UD Logroñés': 'Logroñés', 'UE Llagostera': 'Llagostera', 'Real Balompédica Linense': 'Linense',
  'Atlético de Madrid': 'Atletico Madrid', 'Atlético Madrid': 'Atletico Madrid',
  'Athletic Club (Bilbao)': 'Athletic Bilbao', 'Celta de Vigo': 'Celta Vigo',
  'Deportivo Alavés': 'Alaves', 'Alavés': 'Alaves', 'Málaga': 'Malaga',
  'Real Murcia': 'Murcia', 'Real Valladolid': 'Valladolid', 'Real Zaragoza': 'Zaragoza',
  'Real Racing de Santander': 'Racing Santander', 'Real Sporting de Gijón': 'Sporting Gijón',
  'Gimnàstic de Tarragona': 'Gimnàstic', 'Hércules de Alicante': 'Hércules',
  'Real Betis Balompié': 'Real Betis', 'Deportivo La Coruña': 'Deportivo',
}));
const club = raw => {
  const key = raw.trim().replace(/^(?:FC|SD|CF|CD|RCD|RC|UD|AD|CA) | (?:CF|FC|UD)$/g, '');
  if (year === 2007 && key === 'Granada') return 'Granada 74';
  if (year < 2010 && (key === 'Murcia' || key === 'Real Murcia')) return 'Real Murcia';
  if (year < 2010 && (key === 'Recreativo de Huelva' || key === 'Recreativo')) return 'Recreativo Huelva';
  const name = names.get(key) ?? key;
  if (year <= 2014 && (name === 'Zaragoza' || name === 'Valladolid') && league.clubs.includes('Real ' + name)) return 'Real ' + name;
  return name === 'Hércules' && league.clubs.includes('Hercules') ? 'Hercules' : name;
};
const iso = (day, month) => {
  const index = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(month.slice(0, 3));
  assert.ok(index !== -1);
  return new Date(Date.UTC(index < 7 ? year + 1 : year, index, Number(day))).toISOString().slice(0, 10);
};
let date;
const games = [];
for (const line of text.split('\n')) {
  if (line.trim() === 'Second Legs') date = undefined;
  const day = line.match(/\[([A-Z][a-z]{2}) (\d+)/);
  if (day) date = iso(day[2], day[1]);
  if (year === 2010 && /^\s/.test(line)) continue;
  const m = line.match(/^(.+?) +(\d+)-(\d+) +([^[]+)/);
  if (year === 2013 && /^Real Racing de Santander +awd Real Sociedad/.test(line)) {
    assert.match(line, /awarded 0-3, Racing dns/);
    games.push([date, 'Racing Santander', 'Real Sociedad', 0, 3]);
  }
  if (m) {
    // Two stray digits after the visiting team in the 2008 return list.
    if (year === 2008) m[4] = m[4].replace(/^(Celta de Vigo3|Hércules CF2)\s*$/, s => s.trim().slice(0, -1));
    // The RSSSF explanation of the walkover wraps beside the next two scores.
    const visitor = year === 2015 ? m[4].replace(/ +(?:for fielding suspended|player in first leg\]).*$/, '') : m[4];
    games.push([date, club(m[1]), club(visitor), +m[2], +m[3]]);
  }
}
const playedCount = year === 2015 ? 60 : 61;
assert.equal(games.length, playedCount);
const display = [...new Set(games.flatMap(g => g.slice(1, 3))), ...names.keys(), 'Hércules', 'Valladolid', 'Zaragoza']
  .sort((a, b) => b.length - a.length).join('|');
const second = [];
const away = [], shootouts = [];
const score = /(\d+) (October|November|December|January|February|March|April|May) (2010|2011|2012|2013|2014|2015|2016|2017|2018) (?:\( (?:2018-04-21|2017-05-27|2016-05-22) \) 21:30 CEST )?(?:(?:21:30|22:00) CEST )?(.{1,35}?) (\d+)\s*[–−]\s*(\d+)†? /g;
for (const m of page.matchAll(score)) {
  const tail = page.slice(m.index + m[0].length);
  const side = tail.match(new RegExp('^((?:\\( (?:[^()]|\\( a \\))* \\) )*)(' + display + ')(?: |$)'));
  assert.ok(side, tail.slice(0, 95));
  const when = iso(m[1], m[2]);
  assert.equal(when.slice(0, 4), m[3]);
  if (year === 2013 && m[0].includes('†')) {
    assert.match(page, /Racing Santander.s refusal to play/);
    // The match list stops at 0-0. RSSSF records the awarded 0-3 result.
    assert.deepEqual([when, m[4], m[5], m[6], side[2]], ['2014-01-30', 'Racing Santander', '0', '0', 'Real Sociedad']);
    second.push([when, 'Racing Santander', 'Real Sociedad', 0, 3]);
    continue;
  }
  second.push([when, club(m[4]), club(side[2]), +m[5], +m[6]]);
  if (side[1].includes('( a )') || side[1].includes(' a –') || side[1].includes(' a agg.')) away.push(when);
  if (side[1].includes('a.e.t.')) shootouts.push([when, side[1]]);
}
if (year < 2010) {
  const postponed = [];
  const dates = [...new Set(games.map(g => g[0]))].sort();
  assert.equal(dates.length, year === 2009 ? 21 : 19);
  const digest = createHash('sha256');
  for (const date of dates) {
    const file = process.argv[4] + '/espn' + date.replaceAll('-', '') + '.json';
    const data = readFileSync(file);
    digest.update(data);
    const { events } = JSON.parse(data.toString('utf8'));
    for (const event of events) {
      assert.equal(event.date.slice(0, 10), date);
      const pair = event.competitions[0].competitors;
      const home = pair.find(t => t.homeAway === 'home');
      const visitor = pair.find(t => t.homeAway === 'away');
      const namesPair = [club(home.team.displayName), club(visitor.team.displayName)];
      if (event.status.type.name === 'STATUS_POSTPONED') {
        postponed.push(namesPair);
        continue;
      }
      assert.ok(event.status.type.completed);
      second.push([date, ...namesPair, Number(home.score), Number(visitor.score)]);
    }
  }

  console.log('ESPN', year, digest.digest('hex'));
  assert.equal(postponed.length, year === 2007 ? 22 : 0);
  for (const [a, b] of postponed) {
    assert.equal(second.filter(m => m[1] === a && m[2] === b).length, 1);
  }
  if (year === 2007) {
    // No home advantage in the final. RSSSF and ESPN list the teams in reverse order.
    assert.deepEqual(second.at(-1), ['2008-04-16', 'Valencia', 'Getafe', 3, 1]);
    second[second.length - 1] = ['2008-04-16', 'Getafe', 'Valencia', 1, 3];
  } else if (year === 2008) {
    const list = read(process.argv[5], 'utf8').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
    assert.ok(list.includes('Round of 32 (second leg) 13/11/2008 Osasuna 1 0 Getafe'));
    assert.ok(list.includes('Round of 16 (first leg) 08/01/2009 Mallorca 3 1 Almería'));
    const osasuna = games.find(m => m[1] === 'Osasuna' && m[2] === 'Getafe');
    const mallorca = games.find(m => m[1] === 'Mallorca' && m[2] === 'Almería');
    assert.deepEqual(osasuna, ['2008-11-12', 'Osasuna', 'Getafe', 1, 0]);
    assert.deepEqual(mallorca, ['2009-01-08', 'Mallorca', 'Almería', 3, 2]);
    osasuna[0] = '2008-11-13';
    mallorca[4] = 1;
  }
}
assert.equal(second.length, playedCount);
if (year === 2016) {
  // RSSSF gives the score but no date header after "Second Legs". Do not
  // inherit 1 December from the previous first leg. No playable slot here.
  assert.deepEqual(games.filter(m => !m[0]), [[undefined, 'Real Madrid', 'Cultural Leonesa', 6, 1]]);
  const undated = second.find(m => m[1] === 'Real Madrid' && m[2] === 'Cultural Leonesa');
  assert.deepEqual(undated, ['2016-11-30', 'Real Madrid', 'Cultural Leonesa', 6, 1]);
  games[16][0] = undated[0];
}
if (year === 2010) {
  // RSSSF puts every second leg of the last 32 on 11 or 12 November.
  // Check the two sets of dates independently before applying any correction.
  const scoreboards = ['09', '10', '11'].flatMap((day, i) => {
    const events = JSON.parse(read(process.argv[i + 5], 'utf8')).events;
    assert.equal(events.length, [2, 10, 4][i]);
    return events.map(event => {
      assert.ok(event.status.type.completed);
      assert.equal(event.date.slice(0, 10), '2010-11-' + day);
      const [home, awayTeam] = event.competitions[0].competitors;
      assert.deepEqual([home.homeAway, awayTeam.homeAway], ['home', 'away']);
      return [event.date.slice(0, 10), club(home.team.displayName), club(awayTeam.team.displayName),
        Number(home.score), Number(awayTeam.score)];
    });
  });
  assert.deepEqual(scoreboards.sort(), second.slice(16, 32).sort());
  const returns = games.slice(16, 32);
  assert.deepEqual(returns.map(m => m[0]), [...Array(13).fill('2010-11-11'), ...Array(3).fill('2010-11-12')]);
  let conflicts = 0;
  for (const row of returns) {
    const record = scoreboards.find(m => m[1] === row[1]);
    assert.deepEqual(record.slice(1), row.slice(1));
    if (row[0] !== record[0]) conflicts++;
    row[0] = record[0];
  }
  assert.equal(conflicts, 15);
  assert.deepEqual(second.at(-1), ['2011-04-20', 'Barcelona', 'Real Madrid', 0, 1]);
  second[second.length - 1] = ['2011-04-20', 'Real Madrid', 'Barcelona', 1, 0];
}
if (year === 2013 || year === 2014) {
  // These two finals list the sides in reverse order. Keep each score
  // with its team. The Spanish match sheet also resolves the 2014 date.
  const final = second.at(-1);
  if (year === 2013) {
    assert.deepEqual(final, ['2014-04-15', 'Real Madrid', 'Barcelona', 2, 1]);
    const spain = read(process.argv[5], 'utf8').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|\s+/g, ' ');
    assert.match(spain, /Barcelona 1 Real Madrid C\. F\. 2 16 de abril de 2014 - 21:30 CEST Estadio de Mestalla/);
    final[0] = '2014-04-16';
  } else assert.deepEqual(final, ['2015-05-30', 'Athletic Bilbao', 'Barcelona', 1, 3]);
  second[second.length - 1] = [final[0], final[2], final[1], final[4], final[3]];
}
assert.deepEqual(second.sort(), [...games].sort());
const expected = year === 2017 ? {
  away: [['2017-11-29', 'Lleida Esportiu'], ['2018-01-10', 'Leganés'], ['2018-01-24', 'Leganés']],
  penalties: ['Valencia', 'Alaves', '2018-01-24', '( a.e.t. ) ( 3–3 agg. ) ( 2–3 p ) '],
  score: /Deportivo Alavés +2-1 Valencia CF +\[aet, 2-3 pen\]/,
  final: ['2018-04-21', 'Sevilla', 'Barcelona', 0, 5], swaps: 8,
} : year === 2016 ? {
  away: [['2017-01-11', 'Alaves']],
  penalties: ['Alcorcón', 'Espanyol', '2016-12-22', '( a.e.t. ) ( 2–2 agg. ) ( 3–4 p ) '],
  score: /RCD Espanyol +1-1 AD Alcorcón +\[aet, 3-4 pen\]/,
  final: ['2017-05-27', 'Barcelona', 'Alaves', 3, 1], swaps: 6,
} : year === 2015 ? {
  // The loop visits ties in first-leg order. Granada returned a day later.
  away: [['2015-12-17', 'Granada'], ['2015-12-16', 'Rayo Vallecano']],
  score: /FC Barcelona +2-0 Sevilla FC +\[aet\]/,
  final: ['2016-05-22', 'Barcelona', 'Sevilla', 2, 0], swaps: 6,
} : year === 2014 ? {
  away: [['2014-12-17', 'Levante'], ['2015-01-14', 'Athletic Bilbao']],
  final: ['2015-05-30', 'Barcelona', 'Athletic Bilbao', 3, 1], swaps: 4,
} : year === 2013 ? {
  away: [['2013-12-17', 'Osasuna']],
  penalties: ['Alcorcón', 'Granada', '2013-12-17', '( a.e.t. ) ( 2–2 agg. ) ( 4–5 p ) '],
  score: /Granada CF +0-2 AD Alcorcón +\[aet, 4-5 pen\]/,
  final: ['2014-04-16', 'Barcelona', 'Real Madrid', 1, 2], swaps: 6,
} : year === 2012 ? {
  away: [['2012-11-27', 'Malaga'], ['2012-11-29', 'Real Zaragoza'], ['2012-12-12', 'Eibar'], ['2012-11-29', 'Mallorca']],
  final: ['2013-05-17', 'Real Madrid', 'Atletico Madrid', 1, 2], swaps: 7,
} : year === 2011 ? {
  away: [['2011-12-21', 'Córdoba'], ['2011-12-21', 'Racing Santander'], ['2012-01-11', 'Valencia'], ['2012-01-24', 'Mirandés']],
  final: ['2012-05-25', 'Athletic Bilbao', 'Barcelona', 0, 3], swaps: 8,
} : year === 2010 ? {
  away: [['2010-11-11', 'Getafe'], ['2010-11-10', 'Levante'], ['2010-11-09', 'Córdoba'],
    ['2010-11-10', 'Real Betis'], ['2011-01-05', 'Barcelona']],
  final: ['2011-04-20', 'Real Madrid', 'Barcelona', 1, 0], swaps: 6,
} : year === 2009 ? {
  away: [['2009-11-10', 'Malaga'], ['2009-11-11', 'Mallorca'], ['2010-01-13', 'Sevilla'],
    ['2010-01-13', 'Osasuna'], ['2010-01-28', 'Getafe']],
  penalties: ['Recreativo Huelva', 'Sporting Gijón', '2009-11-10'],
  score: /Sporting +1-1 Recreativo +\[aet, 2-4 pen\]/,
  final: ['2010-05-19', 'Atletico Madrid', 'Sevilla', 0, 2], swaps: 9,
} : year === 2008 ? {
  away: [['2008-11-11', 'Real Unión'], ['2009-01-14', 'Espanyol'], ['2009-01-29', 'Sevilla']],
  final: ['2009-05-13', 'Athletic Bilbao', 'Barcelona', 1, 4], swaps: 6,
} : {
  away: [['2008-01-15', 'Barcelona'], ['2008-01-16', 'Atletico Madrid'], ['2008-01-30', 'Getafe'], ['2008-01-30', 'Valencia']],
  penalties: ['Athletic Bilbao', 'Espanyol', '2008-01-16'],
  score: /Espanyol +1-1 Athletic Bilbao +\[aet, 3-4 pen\]/,
  final: ['2008-04-16', 'Getafe', 'Valencia', 1, 3], swaps: 4,
};
if (year === 2015) {
  assert.match(text, /Real Madrid CF +o\/w Cádiz CF +\[Real Madrid disqualified/);
  assert.match(page, /Not Played Real Madrid w\/o Cádiz Madrid Note: Real Madrid were disqualified/);
  assert.match(page, /Leganés 2–2 \( a \) Granada/);
  assert.match(page, /Rayo Vallecano \( a \) 3–3 Getafe/);
  assert.deepEqual(shootouts, [['2016-05-22', '( a.e.t. ) ']]);
  assert.deepEqual(games.filter(m => m.includes('Real Madrid')), [['2015-12-02', 'Cádiz', 'Real Madrid', 1, 3]]);
  assert.equal(game.copaField(year, 'Real Madrid', 5), null);
} else if (year === 2014) {
  assert.deepEqual(shootouts, []);
  assert.deepEqual(away, []);
} else if (year <= 2009) {
  if (year !== 2008) {
    const bracket = read(process.argv[5], 'utf8').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|\s+/g, ' ');
    if (year === 2009) assert.ok(bracket.includes('Recreativo 2–2 (4–2 p ) Sporting de Gijón 1–1 1–1'));
    else assert.ok(bracket.includes('Athletic Bilbao 1 1 2(4) Espanyol 1 2 3 Espanyol 1 1 2(3)'));
  }
} else if (year === 2010) {
  assert.deepEqual(away.sort(), expected.away.map(([day]) => day).sort());
  assert.deepEqual(shootouts, [['2011-04-20', '( a.e.t. ) ']]);
} else if (year === 2011) {
  assert.deepEqual(away, expected.away.map(([day]) => day));
  assert.deepEqual(shootouts, [['2011-12-21', '( a.e.t. ) ( 5–4 agg. ) ']]);
} else if (year === 2012) {
  assert.deepEqual(shootouts, [['2012-11-29', '( a.e.t. ) ( 3–2 agg. ) '], ['2013-05-17', '( a.e.t. ) ']]);
  assert.deepEqual(away.sort(), expected.away.map(([day]) => day).sort());
} else {
  assert.deepEqual(away, expected.away.map(([day]) => day));
  assert.deepEqual(shootouts, [expected.penalties.slice(2)]);
}
if (expected.score) assert.match(text, expected.score);

let next;
const replacements = new Map();
const awayWinners = [];
const last16 = playedCount - 29;
for (const [start, size] of [[0, 16], [last16, 8], [last16 + 16, 4], [last16 + 24, 2]]) {
  const first = games.slice(start, start + size);
  const returns = games.slice(start + size, start ? start + size * 2 : last16);
  const field = first.flatMap(g => g.slice(1, 3));
  assert.equal(new Set(field).size, size * 2);
  if (next) assert.deepEqual(field.sort(), next.sort());
  else assert.ok(league.clubs.every(c => field.includes(c)));
  next = [];
  for (const [when, a, b, h, v] of first) {
    const back = returns.find(row => row[1] === b && row[2] === a);
    if (year === 2015 && !start && a === 'Cádiz' && b === 'Real Madrid') {
      assert.equal(back, undefined);
      next.push(a);
      replacements.set(b, a);
      continue;
    }
    assert.ok(back && when < back[0]);
    const tie = { leg1: { homeGoals: h, awayGoals: v }, leg2: { homeGoals: back[4], awayGoals: back[3] } };
    const result = game.uclTieOutcome(tie, true);
    if (!result.winner) {
      assert.deepEqual([a, b, back[0]], expected.penalties.slice(0, 3));
      next.push(a);
      if (!start && league.clubs.includes(b)) replacements.set(b, a);
      continue;
    }
    const winner = result.winner === 'home' ? a : b;
    const loser = winner === a ? b : a;
    next.push(winner);
    if (!start && league.clubs.includes(loser)) replacements.set(loser, winner);
    if (result.byAwayGoals) {
      assert.equal(game.uclTieOutcome(tie, false).winner, null);
      awayWinners.push([back[0], winner]);
    }
  }
}
assert.deepEqual(awayWinners, expected.away);
assert.deepEqual(next.sort(), games.at(-1).slice(1, 3).sort());
assert.deepEqual(games.at(-1), expected.final);
assert.equal(league.final, games.at(-1)[0]);
assert.equal(replacements.size, expected.swaps);
console.log('Checked', playedCount, 'results, dated by both main sources',
  playedCount - (year === 2010 ? 15 : Number(year === 2008 || year === 2016 || year === 2013)), 'away goals', awayWinners);
console.log('Replacements', [...replacements]);
if (year === 2016) {
  assert.deepEqual(games[0], ['2016-10-26', 'Cultural Leonesa', 'Real Madrid', 1, 7]);
  assert.deepEqual(games[16], ['2016-11-30', 'Real Madrid', 'Cultural Leonesa', 6, 1]);
  assert.equal(game.copaField(year, 'Real Madrid', 4), null);
}
if (year <= 2011) assert.equal(game.copaField(year, 'Real Madrid', 6), null);
if (year < 2010) assert.equal(game.copaField(year, 'Real Madrid', 7), null);
const firstEdition = year === 2017 ? 4 : year === 2016 ? 5 : year >= 2012 ? 6 : year >= 2010 ? 7 : 8;
const editions = [4, 5, 6, 7, 8, 9, 10].filter(edition => edition >= firstEdition);
for (const edition of editions) {
  // A Madrid save replaces Cádiz. Compare the official 2015 field from
  // the other side of that tie, then check every alternate separately.
  const entrant = year === 2015 ? 'Celta Vigo' : year === 2008 || year === 2009 ? 'Barcelona' : 'Real Madrid';
  const field = game.copaField(year, entrant, edition);
  if (year <= 2015) assert.equal(game.copaField(year, entrant, 5), null);
  const knockout = games.slice(last16);
  assert.deepEqual(field.fixtures, knockout.slice(0, 8).map(([d, a, b]) => [Number(d.slice(-2)), a, b]));
  for (const [club, winner] of replacements) assert.equal(game.copaField(year, club, edition).replaced, winner);
  const bracket = [...knockout.slice(0, 8), ...knockout.slice(16, 20), ...knockout.slice(24, 26), knockout[28]]
    .map(([, a, b]) => ({ a, b }));
  const dates = game.copaCalendar({ year, games: bracket }, entrant);
  assert.deepEqual(dates.map(m => [m.movedFrom ?? m.date, m.a, m.b]).sort(),
    knockout.map(row => row.slice(0, 3)).sort());
  console.log('Matched 29 calendar slots and', replacements.size, 'replacements.');
  console.log('Dates moved by league spacing', dates.filter(d => d.movedFrom));
}
