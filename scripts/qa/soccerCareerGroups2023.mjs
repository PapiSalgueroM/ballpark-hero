// New careers only. All original calendar replays run first.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkArchive } from './soccerCareerEurope2018.mjs';
import { compareTimeline } from './soccerCareerEurope2020.mjs';
import { choose } from './soccerCareerEurope2022.mjs';
import { compareDraws } from './soccerCareerEuropeanDraw.mjs';
import { checkLeague, expectedMoves, reviewGermanHistory } from './soccerCareerGermanSeason.mjs';

const read = (file, year) => JSON.parse(readFileSync('src/data/' + file + '.json', 'utf8'))[year];
function settings(year) {
  if (year === 2018) {
    const { pots } = JSON.parse(readFileSync('scripts/data/germanEuropeanWindows2018.json', 'utf8'))[year];
    const { clubs } = read('bundesligaFixtures2018', year);
    assert.deepEqual(pots.map(p => p.filter(([, c]) => c === 'Germany').map(([club]) => club)),
      [['Bayern Munich'], ['Dortmund'], ['Schalke 04'], ['Hoffenheim']]);
    return { year, pots, clubs, reserve: 'Hoffenheim', expected: 4546, campaigns: 27, shift: 0,
      flag: 'germanGroupDraw', marker: 'germanMadridDraw', version: 1 };
  }
  if (year === 2019) {
    const { pots } = read('germanEurope2018', year);
    const { clubs } = read('bundesligaFixtures2018', year);
    assert.deepEqual(pots.map(p => p.filter(([, c]) => c === 'Germany').map(([club]) => club)),
      [['Bayern Munich'], ['Dortmund'], ['Leverkusen'], ['Leipzig']]);
    return { year, pots, clubs, reserve: 'Leipzig', expected: 4706, campaigns: 25, shift: -1,
      flag: 'germanGroupDraw', marker: 'germanLisbonDraw', version: 1 };
  }
  if (year === 2020) {
    const { pots } = read('germanEurope2018', year);
    const { clubs } = read('bundesligaFixtures2018', year);
    assert.deepEqual(pots.map(p => p.filter(([, c]) => c === 'Germany').map(([club]) => club)),
      [['Bayern Munich'], ['Dortmund'], ['Leipzig'], ['Gladbach']]);
    return { year, pots, clubs, reserve: 'Gladbach', expected: 4480, campaigns: 30, shift: 0,
      flag: 'germanGroupDraw', marker: 'germanAwayGoalsFrom', version: 2020 };
  }
  if (year === 2021) {
    const { pots } = read('germanEurope2018', year);
    const { clubs } = read('bundesligaFixtures2018', year);
    assert.deepEqual(pots.map(p => p.filter(([, c]) => c === 'Germany').map(([club]) => club)),
      [['Bayern Munich'], ['Dortmund'], ['Leipzig'], ['Wolfsburg']]);
    return { year, pots, clubs, reserve: 'Wolfsburg', expected: 4348, campaigns: 22, shift: -1,
      flag: 'germanGroupDraw', marker: 'germanGroupDrawFrom', version: 2021 };
  }
  const { pots } = read('germanCalendars2022', year);
  const { clubs } = read('bundesligaFixtures2022', year);
  if (year === 2022) {
    assert.deepEqual(pots.map(p => p.filter(([, c]) => c === 'Germany').map(([club]) => club)),
      [['Frankfurt', 'Bayern Munich'], ['Leipzig'], ['Dortmund', 'Leverkusen'], []]);
    return { year, pots, clubs, reserve: 'Leverkusen', expected: 4985, campaigns: 23, shift: 1,
      flag: 'germanGroupDraw', marker: 'germanGroupDrawFrom', version: 2022 };
  }
  assert.equal(year, 2023);
  return { year, pots, clubs, reserve: 'Union Berlin', expected: 4442, campaigns: 22, shift: 0,
    flag: 'germanGroups2023', marker: 'germanGroups2023', version: 1 };
}

// Enumerate the possible opponent triples independently of the game's
// draw helper. Include every German replacement for the fourth seed.
export const checkAll2023Groups = game => checkAllGroups(game, settings(2023));
export const checkAll2022Groups = game => checkAllGroups(game, settings(2022));

export const checkAll2018Groups = game => checkAllGroups(game, settings(2018));
export function checkAll2019Groups(game) {
  const field = settings(2019);
  checkAllGroups(game, field);
  if (process.argv.includes('--draw-seeds')) {
    for (const seed of [19, 31337, 7193, 311377, 10203040]) {
      console.log('Additional draw seed', seed);
      checkAllGroups(game, field, seed);
    }
  }
}
export const checkAll2020Groups = game => checkAllGroups(game, settings(2020));
export const checkAll2021Groups = game => checkAllGroups(game, settings(2021));

function separated(countries) {
  return countries.includes('Russia') && countries.includes('Ukraine');
}

export function checkSingleWindowGroups(game) {
  for (const year of [2008, 2007]) for (const won of [false, true]) checkAllGroups(game, playoffField(year, won));
}

export async function verifySingleWindowPlayoffs(...args) {
  for (const year of [2008, 2007]) await playoffSeasons(year, ...args);
}

export function checkEarlyPlayoffGroups(game) {
  for (const year of [2006, 2005]) for (const won of [false, true]) checkAllGroups(game, playoffField(year, won));
}

export async function verifyEarlyPlayoffs(...args) {
  for (const year of [2006, 2005]) await playoffSeasons(year, ...args);
}

function playoffField(year, qualified) {
  if (year === 2005 || year === 2006) {
    const pots = read('germanEuropeanDraw', year);
    assert.deepEqual(pots.map(p => p.filter(([, c]) => c === 'Germany').map(([club]) => club)), year === 2006
      ? [[], ['Bayern Munich'], ['Werder Bremen'], ['Hamburg']]
      : [['Bayern Munich'], [], ['Schalke 04', 'Werder Bremen'], []]);
    return { year, pots, clubs: read('bundesligaFixtures', year).clubs, shift: 0,
      reserve: year === 2006 ? 'Hamburg' : 'Werder Bremen', expected: year === 2006 ? 5941 : 6385,
      flag: 'germanGroupDraw', calendar: qualified ? 'bundesliga-qualifying-v1' : 'bundesliga-v1' };
  }
  if (year === 2007 || year === 2008) {
    const pots = read('germanEuropeanDraw', year);
    const rome = year === 2008;
    assert.deepEqual(pots.map(p => p.filter(([, c]) => c === 'Germany').map(([club]) => club)),
      rome ? [[], ['Bayern Munich', 'Werder Bremen'], [], []] : [[], ['Werder Bremen'], ['Schalke 04', 'Stuttgart'], []]);
    if (rome && qualified) {
      assert.deepEqual(pots[3].splice(2, 1), [['Atlético Madrid', 'Spain']]);
      pots[3].unshift(pots[2].pop());
      pots[2].unshift(pots[1].pop());
      pots[1].push(['Schalke 04', 'Germany']);
    }
    return { year, pots, clubs: read('bundesligaFixtures', year).clubs, shift: 0,
      reserve: rome ? qualified ? 'Schalke 04' : 'Werder Bremen' : qualified ? 'Werder Bremen' : 'Stuttgart',
      expected: rome ? qualified ? 8388 : 8352 : qualified ? 6560 : 7160, flag: 'germanGroupDraw',
      calendar: qualified ? 'bundesliga-qualifying-v1' : 'bundesliga-v1' };
  }
  if (year === 2017) return kyiv(qualified);
  if (year === 2009 || year === 2010) {
    const pots = read('germanEuropeanDraw', year);
    const stuttgart = year === 2009;
    assert.deepEqual(pots.map(p => p.filter(([, c]) => c === 'Germany').map(([club]) => club)), stuttgart
      ? [['Bayern Munich'], [], ['Stuttgart'], ['Wolfsburg']]
      : [['Bayern Munich'], ['Werder Bremen'], ['Schalke 04'], []]);
    return { year, clubs: read('bundesligaFixtures', year).clubs, pots, shift: -1,
      reserve: stuttgart ? qualified ? 'Stuttgart' : 'Wolfsburg' : qualified ? 'Werder Bremen' : 'Schalke 04',
      expected: stuttgart ? qualified ? 6375 : 5715 : qualified ? 6255 : 6150, flag: 'germanGroupDraw',
      calendar: qualified ? 'bundesliga-qualifying-v1' : 'bundesliga-v1' };
  }
  if (year === 2011 || year === 2012) {
    const pots = read('germanEuropeanDraw', year);
    const london = year === 2012;
    assert.deepEqual(pots.map(p => p.filter(([, c]) => c === 'Germany').map(([club]) => club)), london
      ? [['Bayern Munich'], ['Schalke 04'], [], ['Dortmund']]
      : [['Bayern Munich'], [], ['Leverkusen'], ['Dortmund']]);
    if (london && qualified) {
      assert.deepEqual(pots[1][7], ['Dynamo Kyiv', 'Ukraine']);
      assert.deepEqual(pots[2][0], ['Olympiacos', 'Greece']);
      assert.deepEqual(pots[3][0], ['Celtic', 'Scotland']);
      pots[1][7] = pots[2][0];
      pots[2][0] = pots[3][0];
      pots[3][0] = ['Gladbach', 'Germany'];
    }
    return { year, clubs: read('bundesligaFixtures', year).clubs, pots, shift: 0,
      reserve: qualified ? london ? 'Gladbach' : 'Bayern Munich' : 'Dortmund',
      expected: london ? qualified ? 5760 : 5870 : qualified ? 6466 : 5581, flag: 'germanGroupDraw',
      calendar: qualified ? 'bundesliga-qualifying-v1' : 'bundesliga-v1' };
  }
  if (year === 2013 || year === 2014) {
    const pots = read('germanEuropeanDraw', year);
    const berlin = year === 2014;
    assert.deepEqual(pots.map(p => p.filter(([, c]) => c === 'Germany').map(([club]) => club)), berlin
      ? [['Bayern Munich'], ['Schalke 04', 'Dortmund'], ['Leverkusen'], []]
      : [['Bayern Munich'], ['Schalke 04'], ['Dortmund', 'Leverkusen'], []]);
    return { year, clubs: read('bundesligaFixtures', year).clubs, pots, shift: 0,
      reserve: !berlin && qualified ? 'Schalke 04' : 'Leverkusen',
      expected: berlin ? 5560 : qualified ? 5500 : 6130, flag: 'germanGroupDraw',
      calendar: qualified ? 'bundesliga-qualifying-v1' : 'bundesliga-v1' };
  }
  assert.ok(year === 2015 || year === 2016);
  const pots = read('germanEuropeanDraw', year);
  const cardiff = year === 2016;
  assert.deepEqual(pots.map(p => p.filter(([, c]) => c === 'Germany').map(([club]) => club)), cardiff
    ? [['Bayern Munich'], ['Dortmund', 'Leverkusen'], ['Gladbach'], []]
    : [['Bayern Munich'], ['Leverkusen'], [], ['Gladbach', 'Wolfsburg']]);
  return { year, clubs: read('bundesligaFixtures', year).clubs, pots, shift: cardiff ? 1 : 0,
    reserve: cardiff ? 'Gladbach' : qualified ? 'Leverkusen' : 'Wolfsburg',
    expected: cardiff ? 4872 : qualified ? 5376 : 5082, flag: 'germanGroupDraw',
    calendar: qualified ? 'bundesliga-qualifying-v1' : 'bundesliga-v1' };
}

export function checkThirdPlaceGroups(game) {
  for (const year of [2010, 2009]) {
    for (const qualified of [false, true]) checkAllGroups(game, playoffField(year, qualified));
  }
}

export function checkWembleyGroups(game) {
  for (const year of [2012, 2011]) {
    for (const qualified of [false, true]) checkAllGroups(game, playoffField(year, qualified));
  }
}

export function checkCoefficientGroups(game) {
  for (const year of [2014, 2013]) {
    for (const qualified of [false, true]) checkAllGroups(game, playoffField(year, qualified));
  }
}

export function checkQualifyingGroups(game) {
  for (const year of [2016, 2015]) {
    for (const qualified of [false, true]) checkAllGroups(game, playoffField(year, qualified));
  }
}

function kyiv(qualified) {
  const pots = read('germanEuropeanDraw', 2017);
  assert.deepEqual(pots.map(p => p.filter(([, c]) => c === 'Germany').map(([club]) => club)),
    [['Bayern Munich'], ['Dortmund'], [], ['Leipzig']]);
  if (qualified) {
    assert.deepEqual(pots[2][5], ['Liverpool', 'England']);
    assert.deepEqual(pots[3][0], ['Celtic', 'Scotland']);
    pots[2][5] = pots[3][0];
    pots[3][0] = ['Hoffenheim', 'Germany'];
  }
  return { year: 2017, clubs: read('bundesligaFixtures', 2017).clubs, pots, shift: -1,
    reserve: qualified ? 'Hoffenheim' : 'Leipzig', expected: qualified ? 5490 : 5304,
    flag: 'germanGroupDraw', calendar: qualified ? 'bundesliga-qualifying-v1' : 'bundesliga-v1' };
}

export function checkAll2017Groups(game) {
  for (const qualified of [false, true]) checkAllGroups(game, kyiv(qualified));
}

function checkAllGroups(game, { year, clubs, pots, reserve, expected, flag, calendar }, seed = 3108) {
  const { scoreGroup, firstStageShape, germanGroupPath } = game;
  const shape = firstStageShape(year, true);
  let groups = 0;
  for (const club of clubs) {
    const slot = pots.flat().some(([team]) => team === club) ? club : reserve;
    const [one, two, three] = pots.filter(pot => !pot.some(([team]) => team === slot));
    const members = game.historicalBundesligaMembers(year, club).map(club => ({ club, strength: 70 }));
    const league = game.league.openPlayedLeague({
      club, members, league: 'Bundesliga', year, seed, germanCalendar: calendar ?? 'bundesliga-pokal-v1',
      germanGroupStatus: 'groups', [flag]: 1,
      player: { position: 'ST', goalShare: 0.2, assistShare: 0.1, appearances: Array(34).fill(null) },
    });
    assert.ok(league, club);
    for (const a of one) for (const b of two) for (const c of three) {
      const firstNation = year === 2005 && a[0] === 'Liverpool' ? 'holders' : a[1];
      if (new Set(['Germany', firstNation, b[1], c[1]]).size !== 4) continue;
      if (year >= 2014 && year <= 2021 && separated([a[1], b[1], c[1]])) continue;
      const names = [club, a[0], b[0], c[0]];
      for (const runnerUp of [true, false]) {
        const order = runnerUp ? [1, 0, 2, 3] : [0, 1, 2, 3];
        const stage = scoreGroup(names, shape, (h, a) => order[h] < order[a] ? [1, 0] : [0, 1], () => 0,
          'Group stage', undefined, true);
        const route = germanGroupPath({ kind: 'groups', stages: [stage], through: true }, league);
        assert.deepEqual(Object.keys(route), ['R16', 'QF', 'SF', 'Final']);
        assert.equal(new Set(Object.values(route).map(tie => tie.opponent)).size, 4);
        assert.equal(route.R16.firstHome, runnerUp);
        if (year === 2019) for (const round of ['QF', 'SF']) {
          assert.equal(route[round].neutral, true);
          assert.equal(route[round].firstHome, false);
        }
        assert.ok(!names.includes(route.R16.opponent));
        assert.notEqual(pots.flat().find(([team]) => team === route.R16.opponent)?.[1], 'Germany');
      }
      groups++;
    }
  }
  assert.equal(groups, expected);
  console.log('Legal groups in ' + year, groups, 'winner and runner-up routes', groups * 2);
}

function sanSiro(year, draw) {
  if (year !== 2007) return;
  const hosts = draw[0].groups.map(rows => rows[0].club);
  if (!hosts.includes('Milan') || !hosts.includes('Inter Milan')) return;
  for (const side of ['Inter Milan', 'Milan']) {
    const tie = draw[0].ties.find(t => t.away === side);
    assert.ok(tie);
    if (!['Energie Cottbus', 'Stuttgart'].includes(tie.home)) return tie;
  }
}

// Reconstruct the March 2006 delays from the actual seeded ties.
function march2006(draw) {
  const ties = draw[0].ties;
  const league = ties.find(t => [t.home, t.away].some(c => ['Stuttgart', 'Kaiserslautern'].includes(c)));
  const inter = ties.find(t => t.away === 'Inter Milan');
  const milan = ties.find(t => t.away === 'Milan');
  const stadium = inter && milan ? league === milan ? milan : inter : undefined;
  return new Set([league, stadium].filter(Boolean));
}

function inspect({ year, pots, reserve, shift }, draw, club, week, matches, pending) {
  const filed = Array.isArray(matches);
  const slot = pots.flat().some(([name]) => name === club) ? club : reserve;
  const field = new Map(pots.flatMap((pot, i) => pot.map(([name, country]) => [name === slot ? club : name, { i, country }])));
  if (year === 2005) {
    assert.equal(field.get('Liverpool').country, 'England');
    field.get('Liverpool').country = 'holders';
  }
  const groups = draw[0].groups;
  assert.equal(groups.length, 8);
  assert.deepEqual(new Set(groups.flat().map(r => r.club)), new Set(field.keys()));
  assert.ok(groups[0].some(r => r.club === club));
  for (const rows of groups) {
    assert.equal(rows.length, 4);
    assert.equal(new Set(rows.map(r => field.get(r.club).i)).size, 4);
    assert.equal(new Set(rows.map(r => field.get(r.club).country)).size, 4);
    if (year >= 2014) assert.equal(separated(rows.map(r => field.get(r.club).country)), false);
    assert.equal(rows.reduce((sum, r) => sum + r.gf - r.ga, 0), 0);
    assert.equal(rows.reduce((sum, r) => sum + r.w - r.l, 0), 0);
    for (const row of rows) {
      assert.equal(row.w + row.d + row.l, 6);
      assert.equal(row.pts, row.w * 3 + row.d);
    }
  }
  const route = [];
  let eligible = groups.flatMap(g => [g[0].club, g[1].club]);
  // Count the player's completed league fixtures at each European window.
  const postponed = sanSiro(year, draw);
  const later = year === 2005 ? march2006(draw) : new Set();
  const first = [21 - shift, 24 - shift], second = [22 - shift, 25 - shift];
  const semis = year === 2012 ? [30, 31] : [31, 32];
  if (year === 2015) {
    first[1] = 25;
    second[1] = 26;
  }
  if (year === 2020) {
    if (club === 'Arminia Bielefeld' || club === 'Werder Bremen') {
      first[0]--; first[1]--; second[0]--;
    }
    if (club === 'Hertha Berlin') semis.splice(0, 2, 28, 29);
    else if (club === 'Freiburg' || club === 'Schalke 04') semis.splice(0, 2, 30, 30);
    else if (club === 'Mainz') semis.splice(0, 2, 30, 31);
    else semis[1] = 31;
  }
  const quarters = year === 2020 || year === 2011 || year === 2012 ? [27, 28] : year === 2021 || year <= 2017 ? [28, 29] : [28 - shift, 29 - shift];
  if (year === 2021) {
    if (club === 'Mainz' || club === 'Dortmund') first[1] = 24;
    if (club === 'Mainz') second[1] = 24;
    if (club === 'Augsburg' || club === 'Dortmund') second[1] = 25;
    if (club === 'Augsburg' || club === 'Mainz') quarters[0] = 27;
  }
  const due = (n, day) => filed || week >= n && (!pending || day < pending);
  const quartersKnown = year === 2020 ? due(second[1], '2021-03-16') : year === 2021 ? due(second[1], '2022-03-15') : week >= 25 - shift;
  if (year === 2005 || year === 2006) {
    first.splice(0, 2, 22, 24);
    second.splice(0, 2, 22, 24);
    quarters.splice(0, 2, 27, 28);
    semis.splice(0, 2, 30, 31);
    assert.equal(draw.length, 1 + Number(week >= (later.size ? 25 : 24)) + Number(week >= 28) + Number(week >= 31));
  } else if (year === 2007 || year === 2008) {
    const early = year === 2007 && ['Stuttgart', 'Energie Cottbus'].includes(club);
    const last = year === 2008 ? [21, 23] : [20, early ? 21 : 22];
    first.splice(0, 2, ...last);
    second.splice(0, 2, ...last);
    quarters.splice(0, 2, 26, 27);
    semis.splice(0, 2, 29, 30);
    const finished = week >= last[1] + Number(!!postponed);
    assert.equal(draw.length, 1 + Number(finished) + Number(week >= 27) + Number(week >= 30));
  } else if (year === 2015 || year === 2016) {
    const known = year === 2016 ? due(24, '2017-03-14') : week >= 26;
    assert.equal(draw.length, 1 + Number(known) + Number(week >= 29) + Number(week >= 32));
  } else if (year === 2018) {
    assert.equal(draw.length, 1 + Number(due(25, '2019-03-12')) + Number(due(29, '2019-04-16')) + Number(due(32, '2019-05-07')));
  } else if (year === 2019) {
    assert.equal(draw.length, filed ? 4 : 1);
    if (['Gladbach', 'Koln'].includes(club)) { first[0]--; second[0]--; }
    if (['Gladbach', 'Koln', 'Frankfurt', 'Werder Bremen'].includes(club)) first[1]--;
    second[1] = 35;
  } else if (year === 2020) {
    assert.equal(draw.length, 1 + Number(quartersKnown) + Number(due(28, '2021-04-13')) + Number(due(semis[1], '2021-05-04')));
  } else if (year === 2012) assert.equal(draw.length, 1 + Number(week >= 25) + Number(week >= 28) + Number(week >= 31));
  else assert.equal(draw.length, 1 + Number(quartersKnown) + Number(week >= quarters[1]) + Number(week >= 32));
  for (const [r, stage] of draw.entries()) {
    assert.equal(stage.round, ['R16', 'QF', 'SF', 'Final'][r]);
    assert.equal(stage.ties.length, 8 >> r);
    assert.deepEqual(stage.ties.flatMap(t => [t.home, t.away]).sort(), eligible.sort());
    eligible = [];
    for (const [i, tie] of stage.ties.entries()) {
      const { home, away, scores, winner } = tie;
      const zenit = year === 2021 && [home, away].includes('Zenit Saint Petersburg');
      if (zenit) assert.equal(r, 0, 'No Russian club after the suspension');
      const suspended = zenit && due(24, '2022-02-28');
      const dates = year === 2019 && r > 0 ? [35] : [i < 4 ? first : second, quarters, semis, [35]][r];
      if (year === 2019) {
        assert.equal(stage.awayGoalsRule, r === 0 ? true : undefined);
        assert.equal(stage.neutral, r === 1 || r === 2 ? true : undefined);
        if (r) {
          assert.equal(stage.venue, r === 3 ? 'Estádio da Luz, Lisbon' : 'Lisbon');
          assert.deepEqual(stage.dates, [['12-15 Aug 2020'], ['18-19 Aug 2020'], ['23 Aug 2020']][r - 1]);
        }
      }
      if (year === 2005 || year === 2006) {
        const labels = year === 2006 ? [
          ['20-21 Feb 2007', '6-7 Mar 2007'], ['3-4 Apr 2007', '10-11 Apr 2007'],
          ['24-25 Apr 2007', '1-2 May 2007'], ['23 May 2007'],
        ] : [
          ['21-22 Feb 2006', '7-8 Mar 2006'], ['28-29 Mar 2006', '4-5 Apr 2006'],
          ['18-19 Apr 2006', '25-26 Apr 2006'], ['17 May 2006'],
        ];
        const deferred = later.has(tie);
        if (r === 0 && later.size) {
          assert.deepEqual(stage.dates, []);
          const league = [home, away].some(name => ['Stuttgart', 'Kaiserslautern'].includes(name));
          const second = '14 Mar 2006' + (league ? ' · Moved for the league' : '');
          assert.deepEqual(tie.dates, deferred ? [labels[0][0], second] : labels[0]);
        } else {
          assert.deepEqual(stage.dates, labels[r]);
          assert.equal(tie.dates, undefined);
        }
        assert.equal(scores.length, (deferred ? [22, 25] : dates).filter(n => filed || n <= week).length);
        if (r === 3) assert.equal(stage.venue, year === 2006 ? 'Olympic Stadium, Athens' : 'Stade de France, Saint-Denis');
      }
      if (year === 2007 || year === 2008) {
        const labels = year === 2008 ? [
          ['24-25 Feb 2009', '10-11 Mar 2009'], ['7-8 Apr 2009', '14-15 Apr 2009'],
          ['28-29 Apr 2009', '5-6 May 2009'], ['27 May 2009'],
        ] : [
          ['19-20 Feb 2008', '4-5 Mar 2008'], ['1-2 Apr 2008', '8-9 Apr 2008'],
          ['22-23 Apr 2008', '29-30 Apr 2008'], ['21 May 2008'],
        ];
        let slots = dates;
        if (r === 0 && postponed) {
          assert.deepEqual(stage.dates, []);
          assert.deepEqual(tie.dates, postponed === tie ? [labels[0][0], '11 Mar 2008'] : labels[0]);
          if (postponed === tie) slots = [dates[0], dates[1] + 1];
        } else {
          assert.deepEqual(stage.dates, labels[r]);
          assert.equal(tie.dates, undefined);
        }
        assert.equal(scores.length, slots.filter(d => filed || d <= week).length, [year, club, week, stage.round].join(' '));
        if (r === 3) assert.equal(stage.venue, year === 2008 ? 'Stadio Olimpico, Rome' : 'Luzhniki Stadium, Moscow');
      }
      if (year === 2009 || year === 2010) {
        const datesByRound = year === 2010 ? [
          i < 4 ? ['15-16 Feb 2011', '8-9 Mar 2011'] : ['22-23 Feb 2011', '15-16 Mar 2011'],
          ['5-6 Apr 2011', '12-13 Apr 2011'], ['26-27 Apr 2011', '3-4 May 2011'], ['28 May 2011'],
        ] : [
          i < 4 ? ['16-17 Feb 2010', '9-10 Mar 2010'] : ['23-24 Feb 2010', '16-17 Mar 2010'],
          ['30-31 Mar 2010', '6-7 Apr 2010'], ['20-21 Apr 2010', '27-28 Apr 2010'], ['22 May 2010'],
        ];
        assert.equal(stage.awayGoalsRule, r < 3 ? true : undefined);
        assert.deepEqual(r === 0 ? tie.dates : stage.dates, datesByRound[r]);
        if (r === 3) assert.equal(stage.venue, year === 2010 ? 'Wembley Stadium, London' : 'Santiago Bernabéu, Madrid');
        assert.equal(scores.length, dates.filter(n => filed || n <= week).length, [year, club, stage.round, week, i].join(' '));
      }
      if (year === 2011 || year === 2012) {
        const datesByRound = year === 2012 ? [
          i < 4 ? ['12-13 Feb 2013', '5-6 Mar 2013'] : ['19-20 Feb 2013', '12-13 Mar 2013'],
          ['2-3 Apr 2013', '9-10 Apr 2013'], ['23-24 Apr 2013', '30 Apr-1 May 2013'], ['25 May 2013'],
        ] : [
          i < 4 ? ['14-15 Feb 2012', '6-7 Mar 2012'] : ['21-22 Feb 2012', '13-14 Mar 2012'],
          ['27-28 Mar 2012', '3-4 Apr 2012'], ['17-18 Apr 2012', '24-25 Apr 2012'], ['19 May 2012'],
        ];
        assert.equal(stage.awayGoalsRule, r < 3 ? true : undefined);
        assert.deepEqual(r === 0 ? tie.dates : stage.dates, datesByRound[r]);
        if (r === 3) assert.equal(stage.venue, year === 2012 ? 'Wembley Stadium, London' : 'Allianz Arena, Munich');
        assert.equal(scores.length, dates.filter(n => filed || n <= week).length, [year, club, stage.round, week, i].join(' '));
      }
      if (year === 2013 || year === 2014) {
        const late = i >= 4;
        const datesByRound = year === 2014 ? [
          late ? ['24-25 Feb 2015', '17-18 Mar 2015'] : ['17-18 Feb 2015', '10-11 Mar 2015'],
          ['14-15 Apr 2015', '21-22 Apr 2015'], ['5-6 May 2015', '12-13 May 2015'], ['6 Jun 2015'],
        ] : [
          late ? ['25-26 Feb 2014', '18-19 Mar 2014'] : ['18-19 Feb 2014', '11-12 Mar 2014'],
          ['1-2 Apr 2014', '8-9 Apr 2014'], ['22-23 Apr 2014', '29-30 Apr 2014'], ['24 May 2014'],
        ];
        assert.equal(stage.awayGoalsRule, r < 3 ? true : undefined);
        assert.deepEqual(r === 0 ? tie.dates : stage.dates, datesByRound[r]);
        if (r === 3) assert.equal(stage.venue, year === 2014 ? 'Olympiastadion, Berlin' : 'Estádio da Luz, Lisbon');
        assert.equal(scores.length, dates.filter(n => filed || n <= week).length, [year, club, stage.round, week, i].join(' '));
      }
      if (year === 2016 || year === 2015) {
        const late = i >= 4;
        const datesByRound = year === 2016 ? [
          late ? ['21-22 Feb 2017', '14-15 Mar 2017'] : ['14-15 Feb 2017', '7-8 Mar 2017'],
          ['11-12 Apr 2017', '18-19 Apr 2017'], ['2-3 May 2017', '9-10 May 2017'], ['3 Jun 2017'],
        ] : [
          late ? ['23-24 Feb 2016', '15-16 Mar 2016'] : ['16-17 Feb 2016', '8-9 Mar 2016'],
          ['5-6 Apr 2016', '12-13 Apr 2016'], ['26-27 Apr 2016', '3-4 May 2016'], ['28 May 2016'],
        ];
        assert.equal(stage.awayGoalsRule, r < 3 ? true : undefined);
        assert.deepEqual(r === 0 ? tie.dates : stage.dates, datesByRound[r]);
        if (r === 3) assert.equal(stage.venue, year === 2016 ? 'National Stadium of Wales, Cardiff' : 'San Siro, Milan');
        if (r === 0 && late && year === 2016 && pending) assert.equal(scores.length, 1);
        else assert.equal(scores.length, dates.filter(n => filed || n <= week).length);
      }
      if (year === 2017) {
        assert.equal(stage.awayGoalsRule, r < 3 ? true : undefined);
        if (r) assert.deepEqual(stage.dates, [['3-4 Apr 2018', '10-11 Apr 2018'], ['24-25 Apr 2018', '1-2 May 2018'], ['26 May 2018']][r - 1]);
        if (r === 3) assert.equal(stage.venue, 'NSC Olimpiyskiy, Kyiv');
      }
      if (year === 2018) {
        const nights = [i < 4 ? ['02-12', '03-05'] : ['02-19', '03-12'], ['04-09', '04-16'], ['04-30', '05-07'], ['06-01']][r];
        assert.equal(scores.length, dates.filter((d, j) => due(d, '2019-' + nights[j])).length);
        assert.equal(stage.awayGoalsRule, r < 3 ? true : undefined);
        if (r) assert.deepEqual(stage.dates, [['9-10 Apr 2019', '16-17 Apr 2019'], ['30 Apr-1 May 2019', '7-8 May 2019'], ['1 Jun 2019']][r - 1]);
        if (r === 3) assert.equal(stage.venue, 'Estadio Metropolitano, Madrid');
      }
      const days = [i < 4 ? ['02-15', '03-08'] : ['02-22', '03-15'], ['04-05', '04-12'], ['04-26', '05-03'], ['05-28']][r];
      if (year === 2020) {
        assert.equal(stage.awayGoalsRule, r < 3 ? true : undefined);
        if (r === 3) {
          assert.equal(stage.venue, 'Estádio do Dragão, Porto');
          assert.deepEqual(stage.dates, ['29 May 2021']);
        }
        const schedule = [i < 4 ? ['02-16', '03-09'] : ['02-23', '03-16'], ['04-06', '04-13'], ['04-27', '05-04'], ['05-29']][r];
        assert.equal(scores.length, dates.filter((d, j) => due(d, '2021-' + schedule[j])).length, [club, week, pending, stage.round].join(' '));
      }
      if (year === 2022 && r === 3) {
        assert.equal(stage.venue, 'Atatürk Olympic Stadium, Istanbul');
        assert.deepEqual(stage.dates, ['10 Jun 2023']);
      }
      if (year === 2023 && r === 3) {
        assert.equal(stage.venue, 'Wembley Stadium, London');
        assert.deepEqual(stage.dates, ['1 Jun 2024']);
      }
      if (year === 2021 && r === 3) {
        assert.equal(stage.venue, 'Stade de France, Saint-Denis');
        assert.deepEqual(stage.dates, ['28 May 2022']);
      }
      if (r === 0) {
        const last = groups.find(g => g[1].club === home);
        assert.ok(last && last[0].club !== away);
        assert.ok(groups.some(g => g[0].club === away));
        assert.notEqual(field.get(home).country, field.get(away).country);
        if (year === 2005 || year === 2006) {
          assert.equal(stage.awayGoalsRule, true);
          assert.equal(stage.dates.length, later.size ? 0 : 2);
        } else if (year === 2007 || year === 2008) {
          assert.equal(stage.awayGoalsRule, true);
          assert.equal(stage.dates.length, postponed ? 0 : 2);
        } else if (year === 2009 || year === 2010) {
          const later = year === 2010 ? ['Bayern Munich', 'Hamburg', 'St. Pauli'] : ['Stuttgart'];
          for (const name of [home, away]) if (field.get(name).country === 'Germany')
            assert.equal(i >= 4, later.includes(name));
        } else if (year === 2011 || year === 2012) {
          for (const name of [home, away]) if (field.get(name).country === 'Germany')
            assert.equal(i >= 4, name === 'Bayern Munich' || year === 2012 && name === 'Schalke 04');
        } else if (year === 2013 || year === 2014) {
          if (year === 2014) assert.equal(separated([field.get(home).country, field.get(away).country]), false);
          for (const name of [home, away]) if (field.get(name).country === 'Germany')
            assert.equal(i >= 4, ['Dortmund', year === 2014 ? 'Leverkusen' : 'Schalke 04'].includes(name));
        } else if (year === 2015 || year === 2016) {
          assert.equal(separated([field.get(home).country, field.get(away).country]), false);
          for (const name of [home, away]) if (field.get(name).country === 'Germany')
            assert.equal(i >= 4, name === (year === 2015 ? 'Bayern Munich' : 'Leverkusen'));
        } else if (year === 2017) {
          assert.deepEqual(tie.dates, i < 4 ? ['13-14 Feb 2018', '6-7 Mar 2018'] : ['20-21 Feb 2018', '13-14 Mar 2018']);
          assert.equal(separated([field.get(home).country, field.get(away).country]), false);
          for (const name of [home, away]) if (field.get(name).country === 'Germany') assert.equal(i >= 4, name === 'Bayern Munich');
        } else if (year === 2018) {
          assert.deepEqual(tie.dates, i < 4 ? ['12-13 Feb 2019', '5-6 Mar 2019'] : ['19-20 Feb 2019', '12-13 Mar 2019']);
          assert.equal(separated([field.get(home).country, field.get(away).country]), false);
          for (const name of [home, away]) if (field.get(name).country === 'Germany')
            assert.equal(i >= 4, ['Bayern Munich', 'Schalke 04'].includes(name));
        } else if (year === 2019) {
          assert.deepEqual(tie.dates, i < 4 ? ['18-19 Feb 2020', '10-11 Mar 2020'] : ['25-26 Feb 2020', '7-8 Aug 2020']);
          assert.equal(separated([field.get(home).country, field.get(away).country]), false);
          for (const name of [home, away]) if (field.get(name).country === 'Germany')
            assert.equal(i >= 4, ['Bayern Munich', 'Gladbach', 'Koln'].includes(name));
        } else if (year === 2020) {
          assert.deepEqual(tie.dates, i < 4 ? ['16-17 Feb 2021', '9-10 Mar 2021'] : ['23-24 Feb 2021', '16-17 Mar 2021']);
          assert.equal(separated([field.get(home).country, field.get(away).country]), false);
          for (const name of [home, away]) if (field.get(name).country === 'Germany')
            assert.equal(i >= 4, ['Bayern Munich', 'Gladbach', 'Arminia Bielefeld', 'Werder Bremen'].includes(name));
        } else if (year === 2021) {
          const firstNight = i < 4 ? '15-16 Feb 2022' : '22-23 Feb 2022';
          assert.deepEqual(tie.dates, [firstNight, suspended ? '28 Feb 2022' : i < 4 ? '8-9 Mar 2022' : '15-16 Mar 2022']);
          const nations = [field.get(home).country, field.get(away).country];
          assert.equal(separated(nations), false);
          if (nations.includes('Germany')) assert.ok(i < 4);
        } else if (year === 2023) {
          assert.deepEqual(tie.dates, i < 4 ? ['13-14 Feb 2024', '5-6 Mar 2024'] : ['20-21 Feb 2024', '12-13 Mar 2024']);
          if (home === club || away === club) assert.equal(i >= 4, club === 'Dortmund');
        } else {
          assert.deepEqual(tie.dates, i < 4 ? ['14-15 Feb 2023', '7-8 Mar 2023'] : ['21-22 Feb 2023', '14-15 Mar 2023']);
          for (const name of [home, away]) if (field.get(name).country === 'Germany') {
            assert.equal(i >= 4, ['Frankfurt', 'Leipzig'].includes(name), name);
          }
        }
      }
      assert.equal(tie.suspended, suspended ? 'Zenit Saint Petersburg' : undefined);
      if (year >= 2017 && year !== 2018 && year !== 2020) assert.equal(scores.length, suspended ? 1 : dates.filter((d, j) => year === 2021 ? due(d, '2022-' + days[j]) : filed || d <= week).length,
        [year, club, week, pending, stage.round, i].join(' '));
      if (suspended) {
        assert.equal(winner, home === tie.suspended ? away : home);
        assert.equal(tie.penalties, undefined);
        assert.equal(tie.extraTime, undefined);
        eligible.push(winner);
      } else if (scores.length < dates.length) {
        for (const key of ['winner', 'penalties', 'extraTime', 'byAwayGoals']) assert.equal(tie[key], undefined);
      } else {
        assert.ok([home, away].includes(winner));
        const margin = scores.reduce((sum, [a, b]) => sum + a - b, 0);
        if (margin) assert.equal(winner, margin > 0 ? home : away);
        if (year >= 2005 && year <= 2020) {
          const visitorEdge = r < (year === 2019 ? 1 : 3) && !margin ? scores[1][0] - scores[0][1] : 0;
          assert.equal(tie.byAwayGoals, visitorEdge ? true : undefined);
          if (visitorEdge) assert.equal(winner, visitorEdge > 0 ? home : away);
          if (visitorEdge || margin) assert.equal(tie.penalties, undefined);
          else {
            assert.ok(tie.extraTime && tie.penalties);
            assert.notEqual(tie.penalties[0], tie.penalties[1]);
            assert.equal(winner, tie.penalties[0] > tie.penalties[1] ? home : away);
          }
        }
        eligible.push(winner);
      }
      if (home === club || away === club) scores.forEach(([a, b], n) => route.push([
        stage.round, n + 1, home === club ? away : home, r < (year === 2019 ? 1 : 3) && (n === 0 ? home === club : away === club),
        ...(home === club ? [a, b] : [b, a]),
      ]));
    }
  }
  if (filed) {
    assert.equal(eligible.length, 1);
    assert.deepEqual(route, matches.map(g => [g.round, g.leg, g.opponent, g.home, g.goalsFor, g.goalsAgainst]));
  }
}

// Recalculate every table from the results visible on that matchday.
// A second fixture at the same venue or an early score fails this pass.
function inspectGroups(history, through, progress, previous) {
  if (!through) {
    assert.equal(history, undefined);
    return;
  }
  assert.equal(history.length, 8);
  const field = new Set();
  for (const [i, days] of history.entries()) {
    assert.equal(days.length, through);
    if (previous) assert.deepEqual(days.slice(0, previous[i].length), previous[i]);
    const rows = new Map(days[0].table.map(({ club }) => [club, { club, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }]));
    assert.equal(rows.size, 4);
    for (const name of rows.keys()) field.add(name);
    const games = new Set();
    for (const day of days) {
      assert.equal(day.results.length, 2);
      assert.deepEqual(new Set(day.results.flatMap(g => [g.home, g.away])), new Set(rows.keys()));
      for (const { home, away, homeGoals, awayGoals } of day.results) {
        const key = home + '/' + away;
        assert.ok(!games.has(key), key);
        games.add(key);
        for (const [team, gf, ga] of [[home, homeGoals, awayGoals], [away, awayGoals, homeGoals]]) {
          const r = rows.get(team);
          r.gf += gf;
          r.ga += ga;
          r[gf > ga ? 'w' : gf === ga ? 'd' : 'l']++;
          r.pts = r.w * 3 + r.d;
        }
      }
      assert.equal(day.table.length, 4);
      for (const row of day.table) assert.deepEqual(row, rows.get(row.club));
      assert.deepEqual(day.table.map(r => r.pts), day.table.map(r => r.pts).sort((a, b) => b - a));
    }
  }
  assert.equal(field.size, 32);
  assert.deepEqual(history[0].at(-1).table, progress.group.table);
  assert.deepEqual(history[0].map(d => d.results[1]), progress.group.results);
  for (const [i, day] of history[0].entries()) {
    const g = progress.games[i], m = day.results[0];
    assert.equal(g.opponent, g.home ? m.away : m.home);
    assert.equal(g.score, g.home ? m.homeGoals + '-' + m.awayGoals : m.awayGoals + '-' + m.homeGoals);
  }
}

export const verifyGroups2018 = (...args) => verifyGroups(settings(2018), ...args);
export const verifyGroups2019 = (...args) => verifyGroups(settings(2019), ...args);
export const verifyGroups2020 = (...args) => verifyGroups(settings(2020), ...args);
export const verifyGroups2023 = (...args) => verifyGroups(settings(2023), ...args);
export const verifyGroups2022 = (...args) => verifyGroups(settings(2022), ...args);
export async function verifyGroups2021(game, helpers, browser) {
  await verifyGroups(settings(2021), game, helpers, browser);
  verifyGroupTransition(game, helpers);
}

// Sign once and stay at the original club. Each season must qualify on its
// own results, without injecting a league finish, editing a save or skipping
// the intervening career screens.
export function verifyGroupTransition(game, { sign, seed, begin, reload }, legacyFlags) {
  const { E } = game;
  const counts = { seasons: 0, checks: 0, reloads: 0, peakBytes: 0 };
  const reopen = s => {
    counts.peakBytes = Math.max(counts.peakBytes, Buffer.byteLength(game.saves.serializeSoccerCareerSave(s, 1)));
    counts.reloads++;
    return reload(s);
  };
  for (const club of ['Bayern Munich', 'Dortmund', 'Leipzig']) {
    let state = sign(club, 2016, 13, {
      germanLeagueThrough: 2021, germanPokalThrough: 2021, germanEurope2020: 1,
      germanCalendar2022: 1, ...(legacyFlags ? { germanCalendar2024: 1, ...legacyFlags }
        : { germanGroups2023: 1, germanGroupDrawFrom: 2021, germanCalendar2024: 1 }),
    });
    const retained = [];
    const record = row => {
      const ledger = E.readCareerPlayedLeague(row);
      assert.ok(ledger);
      const competitions = game.savedSeasonCompetitions(state, row);
      const draw = competitions.find(c => c.id === 'club').europeanDraw;
      if (legacyFlags && row.year < 2024 && !ledger.germanGroupDraw && !ledger.germanGroups2023) {
        assert.equal(draw, undefined);
      } else {
        assert.equal(draw.at(-1).round, 'Final');
        assert.ok(draw.at(-1).ties[0].winner);
      }
      return { ledger, draw, run: row.clubCupRun, calendar: game.cupCalendar(competitions, 34) };
    };
    for (const year of [2021, 2022, 2023, 2024]) {
      state = begin(state);
      const current = state.pendingPlayedLeague.ledger;
      assert.equal(current.year, year);
      assert.equal(current.club, club);
      assert.equal(current.germanGroupStatus, 'groups');
      if (legacyFlags) {
        assert.equal(current.germanGroupDraw, year === 2022 && legacyFlags.germanGroupDrawFrom === 2022 ? 1 : undefined);
        assert.equal(current.germanGroups2023, year === 2023 ? legacyFlags.germanGroups2023 : undefined);
      } else {
        assert.equal(current.germanGroupDraw, year <= 2022 ? 1 : undefined);
        assert.equal(current.germanGroups2023, year === 2023 ? 1 : undefined);
      }
      for (let i = 0; i < 115; i++) {
        const v = E.readPendingPlayedLeague(state);
        const action = choose(seed, v, E.pokalMatchView(state), 'round');
        state = reopen(E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action));
        if (action.kind === 'finish') break;
      }
      const row = state.seasons.at(-1);
      assert.equal(row.year, year);
      assert.equal(row.clubCupRun.firstStage.kind, year === 2024 ? 'leaguePhase' : 'groups');
      const saved = record(row);
      if (legacyFlags && !current.germanGroupDraw && !current.germanGroups2023) {
        assert.equal(saved.draw?.[0].groups, undefined);
      } else assert.equal(saved.draw[0].groups?.length, year === 2024 ? undefined : 8);
      retained.push(structuredClone(saved));
      counts.seasons++;
      for (let i = 0; i < 25 && state.phase !== 'playing'; i++) {
        seed(233 + i);
        state = reopen(reviewGermanHistory(E, state));
      }
      assert.equal(state.phase, 'playing');
      for (const previous of retained) {
        assert.deepEqual(record(state.seasons.find(s => s.year === previous.ledger.year)), previous);
        counts.checks++;
      }
    }
  }
  assert.equal(counts.seasons, 12);
  assert.equal(counts.checks, 30);
  console.log('Transition from group to league phase', JSON.stringify(counts));
}

async function verifyGroups(config, game, { sign, seed, begin, reload }, browser) {
  const { year, clubs, pots, shift, campaigns, marker, flag, version } = config;
  const { E } = game;
  const graduate = sign('Werder Bremen', 2000, 13);
  const cases = {}, stages = new Set();
  const calendar = { moves: new Set(), bremen: [], away: 0, withheld: 0 };
  // Additional deterministic careers cover both venue orders, a
  // final shootout, a missed qualification and two postponements.
  const lisbon = { replays: 0, both: 0, lisbon: 0, finals: { 2019: 0 }, groups: 0, matches: 0, shown: 0 };
  const madrid = { both: 0, finals: { 2018: 0 }, groups: 0, matches: 0, shown: 0, moved: 0, original: 0 };
  const samples = year === 2018 ? { Frankfurt: [1, 12], Wolfsburg: [3, 5], 'Schalke 04': [13] } : year === 2019 ? { 'Bayern Munich': [2, 13, 31] } : year === 2020 ? {
    'Werder Bremen': [20], 'Hertha Berlin': [102], 'Bayern Munich': [8, 161],
    Dortmund: [5], Gladbach: [10, 26, 38],
  } : {};
  const decisions = { penalties: 0, extraTime: 0, finals: 0 };
  let reloads = 0, audits = 0, reject = 0, seasons = 0;
  for (const club of clubs) {
    const entrant = pots.flat().some(([team]) => team === club);
    const input = { ...graduate, currentClub: club, germanLeagueThrough: 2021, germanPokalThrough: 2021,
      germanEurope2020: 1, germanCalendar2022: 1, germanGroups2023: 1, [marker]: version,
      ...(year === 2018 && { germanLisbonDraw: 1 }),
      ...(year <= 2019 && { germanEuropeThrough: 2019, germanAwayGoalsFrom: 2020, germanGroupDrawFrom: 2021 }),
      seasons: graduate.seasons.map(s => ({ ...s, year: s.year + year - 2005 })) };
    const prior = { ...input.seasons.at(-1), type: 'playing', year: year - 1, club, clubCountry: 'Germany',
      leagueSize: 18, leagueFinish: 2, leagueTitle: false };
    const starts = entrant ? [false, true] : [true];
    for (const start of [...starts, ...(samples[club] ?? [])]) {
      const viaTable = typeof start === 'number' ? !entrant : start;
      const opening = typeof start === 'number' ? { ...input, playerName: 'Pro ' + start } : input;
      const career = viaTable ? { ...opening, age: 23, overall: 92, currentClubTier: 1, seasons: [prior] } : opening;
      const ties = [], snapshots = [];
      let state = begin(career);
      const ledger = state.pendingPlayedLeague.ledger;
      assert.equal(ledger[flag], 1);
      const classic = begin({ ...career, [marker]: undefined });
      assert.equal(ledger.edition, classic.pendingPlayedLeague.ledger.edition);
      assert.equal(E.readPendingPlayedLeague({ ...state, [marker]: undefined }), null);
      const stripped = structuredClone(state);
      delete stripped.pendingPlayedLeague.ledger[flag];
      delete stripped[marker];
      assert.equal(E.readPendingPlayedLeague(stripped), null);
      let previous, history, other, played = [];
      for (let step = 0; step < 115; step++) {
        const v = E.readPendingPlayedLeague(state);
        assert.ok(v, club + ' ' + step);
        const { bracket, group, games } = v.europeanProgress;
        const week = v.roundsPlayed;
        if (year === 2020) {
          const cup = E.pokalMatchView(state);
          if (cup?.step === 'ready') ties.push([cup.opponent, week, cup.window ?? game.pokalDateText(cup.opening)]);
          snapshots.push([week, cup ? ties.length - 1 : undefined, games.filter(g => g.score).length,
            !!state.pendingPlayedLeague.ledger.germanEuropeanMove]);
        }
        const visible = bracket?.[0].groupHistory ?? v.europeanProgress.groupHistory;
        if (visible !== undefined && group.through === 3 && !cases.liveGroups) cases.liveGroups = state;
        if (group.through !== history?.[0].length) inspectGroups(visible, group.through, v.europeanProgress, history);
        else assert.deepEqual(visible, history);
        history = visible;
        if (group.through < 6) assert.equal(bracket, undefined);
        else {
          assert.ok(bracket, club + ' ' + week);
          assert.deepEqual(bracket[0].groups[0], group.table);
          if (previous) {
            compareDraws(previous, bracket);
            assert.deepEqual(previous[0].groups, bracket[0].groups);
          }
          previous = bracket;
          if (year === 2018) {
            const visible = games.filter(g => g.score);
            assert.deepEqual(visible.slice(0, played.length), played);
            assert.ok(visible.every(g => g.after <= week && g.after < 34));
            assert.ok(games.slice(visible.length).every(g => !g.score && !g.decision));
            played = visible;
            other = group.results;
            if (week === 24 && club === 'Schalke 04' && !viaTable) cases.drawSchalke ??= state;
          }
          if (year === 2019) {
            inspect(config, bracket, club, week);
            const visible = games.filter(g => g.score);
            assert.deepEqual(visible.slice(0, played.length), played);
            assert.ok(visible.every(g => g.after <= week && g.after < 34));
            assert.ok(games.slice(visible.length).every(g => !g.score && !g.decision));
            played = visible;
            other = group.results;
            assert.equal(games.some(g => g.round.includes('Quarter')), false);
            for (const g of games) if (g.date.includes('Aug 2020')) {
              assert.equal(g.score, undefined);
              assert.equal(g.decision, undefined);
              if (week === 34) cases.drawReturn ??= state;
            }
            if (week === 34 && E.pokalMatchView(state)) cases.drawJuly ??= state;
            audits++;
          } else if (year === 2018 || year === 2020 || year === 2021 || [21 - shift, 22 - shift, 24 - shift, 25 - shift, 28 - shift, 29 - shift, 31, 32, 34].includes(week)) {
            const pokal = year <= 2021 ? E.pokalMatchView(state) : null;
            const pending = pokal && {
              '5-6 Feb 2019': '2019-02-05', '2-3 Apr 2019': '2019-04-02', '23-24 Apr 2019': '2019-04-23', '25 May 2019': '2019-05-25',
              '22-23 Dec 2020': '2020-12-22', '12 Jan 2021': '2021-01-12', '13 Jan 2021': '2021-01-13',
              '2-3 Feb 2021': '2021-02-02', '2-3 Mar 2021': '2021-03-02', '7 Apr 2021': '2021-04-07',
              '8 Apr 2021 · Moved for the Champions League': '2021-04-08', '30 Apr-1 May 2021': '2021-04-30', '13 May 2021': '2021-05-13',
              '18-19 Jan 2022': '2022-01-18', '1-2 Mar 2022': '2022-03-01',
              '19-20 Apr 2022': '2022-04-19', '21 May 2022': '2022-05-21',
            }[pokal.window];
            if (pokal) assert.ok(pending, pokal.window);
            inspect(config, bracket, club, week, undefined, pending);
            audits++;
          }
          if (year === 2021 && club === 'Arminia Bielefeld' && (week === 23 || week === 24)) {
            const firstLeg = games.find(g => g.opponent === 'Zenit Saint Petersburg' && g.round.includes('leg'));
            assert.ok(firstLeg?.score);
            assert.equal(games.length, 7);
            if (week === 23) {
              assert.equal(firstLeg.decision, undefined);
              cases.drawBeforeSuspension = state;
            } else {
              assert.match(firstLeg.decision, /suspended/);
              cases.drawSuspension = state;
            }
          }
          if (week === 24 - shift && (year > 2021 || bracket.length === 1)) {
            assert.ok(!games.some(g => g.round.startsWith('Quarter')));
            if (!cases.drawSplit && games.length === 8) cases.drawSplit = state;
          }
        }
        const action = choose(seed, v, E.pokalMatchView(state), 'round');
        const next = E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
        assert.notEqual(next, state);
        state = reload(next);
        reloads++;
        if (action.kind === 'finish') break;
      }
      const row = state.seasons.at(-1);
      assert.ok(E.readCareerPlayedLeague(row), club);
      const draw = game.savedSeasonCompetitions(state, row).find(c => c.id === 'club').europeanDraw;
      const run = row.clubCupRun;
      stages.add(run.result);
      if (year === 2019) {
        checkArchive(game, state, played, other, previous[0].groups[0], lisbon);
        if (start === 13) cases.drawFiledLisbonExtra = state;
        if (start === 31) cases.drawFiledLisbonFinal = state;
        if (run.result === 'Winner') {
          assert.equal(club, 'Dortmund');
          assert.equal(run.matches.length, 5);
          cases.drawFiledGroups = state;
        }
        if (run.matches.some(g => g.round === 'QF' && g.decidedBy === 'penalties')) cases.drawFiledQuarterPens ??= state;
        if (run.matches.some(g => g.round === 'SF' && g.decidedBy === 'penalties')) cases.drawFiledLisbonPens ??= state;
        for (const leg of run.matches.slice(2)) {
          assert.equal(leg.leg, 1);
          assert.equal(leg.home, false);
          assert.notEqual(leg.decidedBy, 'awayGoals');
          assert.equal(leg.aggFor, leg.goalsFor);
          assert.equal(leg.aggAgainst, leg.goalsAgainst);
          if (leg.afterExtraTime) {
            assert.equal(leg.goalsFor - leg.etFor, leg.goalsAgainst - leg.etAgainst);
            decisions.extraTime++;
          }
          if (leg.decidedBy === 'penalties') decisions.penalties++;
          if (leg.round === 'Final') decisions.finals++;
        }
      }
      if (year === 2018) {
        checkArchive(game, state, played, other, previous[0].groups[0], madrid);
        const moved = game.readPokalBracket(row)[4].some(m => m.teams.some(t => t === 'Frankfurt' || t === 'Wolfsburg'));
        const saved = E.readCareerPlayedLeague(row);
        const fixtures = game.league.playedLeagueView(saved).rounds.flatMap(r => r.matches);
        const clash = fixtures.filter(m => m.home === 'Wolfsburg' && m.away === 'Frankfurt');
        assert.equal(clash.length, 1);
        assert.equal(clash[0].date, moved ? '2019-04-20' : '2019-04-22');
        assert.equal(saved.germanCupMoves, moved ? 'april' : undefined);
        assert.equal(fixtures.filter(m => m.movedForPokal).length, Number(moved));
        madrid[moved ? 'moved' : 'original']++;
        if (club === 'Bayern Munich' && start === false) cases.drawFiledBayern = state;
        if (club === 'Wolfsburg' && start === 5) cases.drawFiledWolfsburg = state;
        if (club === 'Frankfurt' && start === 12) cases.drawFiledMadrid = state;
      }
      if (year === 2020) {
        compareTimeline(game, state, ties, snapshots, calendar);
        if (start === 161) cases.drawFiledExtraAway = state;
        if (start === 26) cases.drawFiledAway = state;
        if (start === 38) cases.drawFiledPorto = state;
        if (start === 5) cases.drawFiledExit = state;
      }
      if (year === 2018 || year === 2020) {
        for (const [i, game] of run.matches.entries()) {
          if (game.round === 'Final') {
            assert.equal(game.home, false);
            assert.notEqual(game.decidedBy, 'awayGoals');
            decisions.finals++;
          }
          if (game.leg !== 2) continue;
          const first = run.matches[i - 1];
          const visitor = game.home ? first.goalsFor - game.goalsAgainst : game.goalsFor - first.goalsAgainst;
          if (game.afterExtraTime) {
            assert.equal(game.aggFor - game.etFor, game.aggAgainst - game.etAgainst);
            assert.equal(visitor, game.home ? -game.etAgainst || 0 : game.etFor);
          }
          const margin = game.aggFor - game.aggAgainst;
          if (margin) assert.equal(game.decidedBy, game.afterExtraTime ? 'extraTime' : 'aggregate');
          else if (visitor) {
            assert.equal(game.decidedBy, 'awayGoals');
            assert.equal(game.won, visitor > 0);
            if (game.afterExtraTime) decisions.extraTime++;
          } else {
            assert.equal(game.decidedBy, 'penalties');
            decisions.penalties++;
          }
        }
      }
      if (year === 2021) {
        assert.ok(run.matches.every(g => g.decidedBy !== 'awayGoals'));
        if (run.matches.some(g => g.returnCancelled)) {
          assert.equal(run.matches[0].opponent, 'Zenit Saint Petersburg');
          assert.equal(run.matches.filter(g => g.round === 'R16').length, 1);
          assert.equal(run.matches[1].round, 'QF');
          const points = game.playerClubPoints(run);
          assert.equal(points.games, 6 + run.matches.length);
          assert.equal(points.stages[1].games, 1);
          assert.equal(points.stages[1].earned, run.matches[0].goalsFor > run.matches[0].goalsAgainst ? 2 :
            Number(run.matches[0].goalsFor === run.matches[0].goalsAgainst));
          console.log('Cancelled return', club, run.result, points.games);
        }
        for (const [i, leg] of run.matches.entries()) {
          if (leg.round === 'Final') {
            assert.equal(leg.leg, 1);
            assert.equal(leg.home, false);
            decisions.finals++;
          }
          if (!leg.afterExtraTime) continue;
          const opener = leg.round === 'Final' ? undefined : run.matches[i - 1];
          const us = (opener?.goalsFor ?? 0) + leg.goalsFor;
          const them = (opener?.goalsAgainst ?? 0) + leg.goalsAgainst;
          assert.equal(us - leg.etFor, them - leg.etAgainst);
          if (us === them) {
            assert.equal(leg.decidedBy, 'penalties');
            assert.notEqual(leg.pensFor, leg.pensAgainst);
            assert.equal(leg.won, leg.pensFor > leg.pensAgainst);
            decisions.penalties++;
            if (club === 'Mainz') cases.drawFiledPens = state;
          } else {
            assert.equal(leg.decidedBy, 'extraTime');
            assert.equal(leg.won, us > them);
            decisions.extraTime++;
          }
        }
      }
      compareDraws(previous, draw);
      inspect(config, draw, club, 34, run.matches);
      assert.deepEqual(draw[0].groupHistory, history);
      if (run.matches.length === 7 && !cases.drawFiledGroups) cases.drawFiledGroups = state;
      const edits = [
        s => { delete s.playedLeague[flag]; },
        s => { s.clubCupRun.firstStage.stages[0].leagueScores[2]++; },
        s => { s.clubCupRun.firstStage.stages[0].games[0].goalsFor++; },
        s => { s.clubCupRun.firstStage.stages[0].table[1].pts++; },
      ];
      if (run.matches.length) edits.push(
        s => { s.clubCupRun.matches[0].home = !s.clubCupRun.matches[0].home; },
        s => { s.clubCupRun.matches[1].aggFor++; },
        s => { s.clubCupRun.matches[1].opponent = s.clubCupRun.firstStage.stages[0].games[0].opponent; },
      );
      if (year === 2019 && run.matches.length > 2) edits.push(
        s => { s.clubCupRun.matches[2].home = true; },
        s => { s.clubCupRun.matches[2].leg = 2; },
        s => { s.clubCupRun.matches[2].decidedBy = 'awayGoals'; },
        s => { s.clubCupRun.matches.splice(3, 0, { ...s.clubCupRun.matches[2], leg: 2 }); },
      );
      if ((year === 2018 || year === 2019 || year === 2020) && run.matches.some(g => g.decidedBy === 'awayGoals')) {
        const decider = copy => copy.clubCupRun.matches.find(g => g.decidedBy === 'awayGoals');
        edits.push(
          s => { decider(s).decidedBy = 'aggregate'; },
          s => { const leg = decider(s); leg.won = !leg.won; },
          s => { Object.assign(decider(s), { decidedBy: 'penalties', pensFor: 5, pensAgainst: 4 }); },
        );
      }
      if (year === 2021 && run.matches.length) {
        edits.push(s => {
          const leg = s.clubCupRun.matches[0];
          if (leg.returnCancelled) delete leg.returnCancelled;
          else leg.returnCancelled = true;
        });
        if (run.matches[0].returnCancelled) edits.push(s => {
          const matches = s.clubCupRun.matches;
          matches.splice(1, 0, { ...matches[0], leg: 2, returnCancelled: undefined, home: !matches[0].home });
        });
      }
      if (year === 2021 && run.matches.some(g => g.decidedBy === 'penalties')) {
        edits.push(
          s => { s.clubCupRun.matches.find(g => g.decidedBy === 'penalties').decidedBy = 'awayGoals'; },
          s => {
            const leg = s.clubCupRun.matches.find(g => g.decidedBy === 'penalties');
            leg.pensFor = leg.pensAgainst;
          },
        );
      }
      for (const edit of edits) {
        const copy = structuredClone(row);
        edit(copy);
        assert.equal(E.readCareerPlayedLeague(copy), null);
        assert.ok(!game.savedSeasonCompetitions(state, copy).some(c => c.id === 'club' && c.matches.length));
        reject++;
      }
      seasons++;
    }
  }
  if (year === 2018) {
    assert.equal(stages.size, 6);
    assert.equal(madrid.original, 22);
    assert.equal(madrid.moved, 5);
    assert.equal(madrid.matches, 245);
    assert.equal(madrid.shown, 242);
    assert.equal(decisions.penalties, 3);
    assert.equal(decisions.finals, 3);
    assert.ok(cases.drawFiledBayern && cases.drawFiledMadrid && cases.drawFiledWolfsburg && cases.drawSchalke);
    console.log('Madrid', JSON.stringify(madrid), decisions);
  }
  if (year === 2021) {
    assert.deepEqual(decisions, { penalties: 3, extraTime: 3, finals: 3 });
    assert.ok(cases.drawFiledPens && cases.drawBeforeSuspension && cases.drawSuspension);
  }
  if (year === 2020) {
    assert.deepEqual(calendar.moves, new Set(['Werder Bremen', 'Hertha Berlin']));
    assert.ok(calendar.away > 0 && calendar.withheld > 0 && decisions.extraTime > 0 && decisions.penalties > 0);
    assert.equal(stages.size, 6);
    console.log('2020-21 away goals, hidden scores and tiebreaks', calendar.away, calendar.withheld, decisions);
  }
  if (year === 2019) {
    assert.equal(stages.size, 6);
    assert.ok(cases.drawJuly && cases.drawReturn && cases.drawFiledQuarterPens && cases.drawFiledLisbonPens && cases.drawFiledLisbonFinal);
    assert.equal(decisions.finals, 2);
    assert.equal(decisions.extraTime, 3);
    assert.equal(decisions.penalties, 2);
    assert.equal(lisbon.replays, decisions.extraTime);
    assert.equal(lisbon.finals[2019], decisions.finals);
    console.log('Lisbon', JSON.stringify(lisbon));
  }
  assert.equal(seasons, campaigns);
  assert.ok(cases.liveGroups);
  assert.ok(stages.has('Group Stage') && cases.drawSplit && cases.drawFiledGroups);
  console.log(year + ' group draw', JSON.stringify({ seasons, reloads, audits, reject, results: [...stages] }));
  if (browser) {
    const { verifyGermanWindows } = await import('./soccerCareerGermanEntryBrowser.mjs');
    await verifyGermanWindows(game, cases);
  }
}

// Freeze the 2020-21 behaviour of saves that already have the 2021-22
// draw. These are simulated finishes, not real-life results or entries.
export function verifyEarlierGermanAccess(game, { sign, seed, begin, reload }) {
  const { E } = game;
  let checked = 0, missed = 0;
  const history = {
    'Bayern Munich': ['R16', 'R16', 'Group Stage', null, null],
    Dortmund: ['Semi-final', 'Semi-final', 'R16', 'R16', 'Play-off'],
    Leipzig: ['R16', null, null, null, null],
  };
  for (const [club, campaigns] of Object.entries(history)) {
    let state = sign(club, 2015, 13, {
      germanLeagueThrough: 2021, germanPokalThrough: 2021, germanEurope2020: 1,
      germanCalendar2022: 1, germanCalendar2024: 1, germanGroups2023: 1, germanGroupDrawFrom: 2021,
    });
    const retained = [];
    function review(year) {
      const row = state.seasons.find(s => s.year === year);
      const ledger = E.readCareerPlayedLeague(row);
      assert.equal(ledger.year, year);
      assert.equal(ledger.club, club);
      const competitions = game.savedSeasonCompetitions(state, row);
      const draw = competitions.find(c => c.id === 'club')?.europeanDraw;
      const expected = campaigns[year - 2020];
      if (!expected) {
        assert.equal(ledger.germanGroupStatus, 'out');
        assert.ok(!row.clubCupRun);
      } else {
        assert.equal(row.clubCupRun.result, expected);
        assert.equal(row.clubCupRun.firstStage.kind, year === 2024 ? 'leaguePhase' : 'groups');
      }
      if (year === 2020 || !expected) assert.equal(draw, undefined);
      else {
        assert.equal(draw[0].groups?.length, year === 2024 ? undefined : 8);
        assert.equal(draw.at(-1).round, 'Final');
        assert.ok(draw.at(-1).ties[0].winner);
      }
      return { year, ledger, draw, run: row.clubCupRun, calendar: game.cupCalendar(competitions, 34) };
    }
    for (const [index, expected] of campaigns.entries()) {
      const year = 2020 + index;
      state = begin(state);
      const current = state.pendingPlayedLeague.ledger;
      assert.equal(current.year, year);
      assert.equal(current.club, club);
      assert.equal(current.germanGroupStatus, expected ? 'groups' : 'out');
      assert.equal(current.germanGroupDraw, expected && (year === 2021 || year === 2022) ? 1 : undefined);
      assert.equal(current.germanGroups2023, expected && year === 2023 ? 1 : undefined);
      if (!expected) missed++;
      for (let i = 0; i < 115; i++) {
        const action = choose(seed, E.readPendingPlayedLeague(state), E.pokalMatchView(state), 'round');
        state = reload(E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action));
        if (action.kind === 'finish') break;
      }
      retained.push(structuredClone(review(year)));
      for (let i = 0; i < 25 && state.phase !== 'playing'; i++) {
        seed(233 + i);
        state = reload(reviewGermanHistory(E, state));
      }
      assert.equal(state.phase, 'playing');
      for (const prior of retained) {
        assert.deepEqual(review(prior.year), prior);
        checked++;
      }
    }
  }
  assert.equal(checked, 45);
  assert.equal(missed, 6);
}

// Keep the 2015 academy, real club offers, league access and all summer
// choices intact. Do not manufacture qualification for a missing season.
// Start at thirteen and keep a single save through every German calendar.
// No injected placings, moved season years or replacement draws on rollover.
export function verifyGermanGraduates(game, { sign, seed, reload }) {
  const { E } = game;
  const clubs = E.FALLBACK_CLUBS;
  const totals = { retirementsDeclined: 0, quick: 0, seasons: 0, archiveChecks: 0, qualifiers: 0, groups: 0, missed: 0, leaguePhase: 0 };
  for (const club of ['Bayern Munich', 'Werder Bremen']) {
    let state = sign(club, 2000, 13, {
      germanCupCalendar: 1, germanCupCalendarThrough: 2017, earlyGermanEurope: 1,
      germanCoefficientDrawFrom: 2005, germanQualifyingDrawFrom: 2015,
      germanKyivDraw: 1, germanMadridDraw: 1, germanLisbonDraw: 1,
      germanLeagueThrough: 2021, germanPokalThrough: 2021, germanEuropeThrough: 2019,
      germanEurope2020: 1, germanAwayGoalsFrom: 2020, germanGroupDrawFrom: 2021,
      germanCalendar2022: 1, germanGroups2023: 1, germanCalendar2024: 1, germanCalendar2025: 1,
    });
    const archive = [];
    function record(row) {
      const ledger = E.readCareerPlayedLeague(row);
      const competitions = game.savedSeasonCompetitions(state, row);
      return { ledger, cup: row.cupRun, europe: row.clubCupRun,
        draw: competitions.find(c => c.id === 'club')?.europeanDraw,
        calendar: game.cupCalendar(competitions, 34) };
    }
    for (let year = 2005; year <= 2025; year++) {
      const key = club + ' ' + year;
      assert.equal(state.currentClub, club, key);
      assert.equal(E.nextSeasonYear(state), year, key);
      seed(1388345438);
      state = reload(E.advanceProSeason(state, clubs, true, false, false, true));
      if (state.phase === 'retirement_suggestion') {
        const age = state.age;
        state = reload(E.declineRetirementSuggestion(state, clubs));
        assert.equal(state.age, age, key);
        totals.retirementsDeclined++;
      }
      // Bremen was outside the Bundesliga in 2021-22. A quick season
      // must not invent a top-flight calendar or change earlier seasons.
      const quick = club === 'Werder Bremen' && year === 2021;
      assert.equal(state.phase, quick ? 'newspaper' : 'played_league', key);
      const legs = [];
      for (let i = 0; !quick && i < 128; i++) {
        const view = E.readPendingPlayedLeague(state);
        assert.ok(view, key);
        const q = view.qualifier;
        if (q?.due && !q.review) legs.push(q.leg);
        const action = q?.due ? q.review
          ? { kind: 'qualifier-continue', fixture: q.fixture }
          : { kind: 'qualifier', fixture: q.fixture, call: q.leg === 1 ? 'attack' : 'contain' }
          : choose(seed, view, E.pokalMatchView(state), 'next-decision');
        const next = E.advanceCareerPlayedLeague(state, clubs, action);
        assert.ok(next !== state, key + ' ' + action.kind);
        state = reload(next);
        if (action.kind === 'finish') break;
      }
      if (legs.length) {
        assert.deepEqual(legs, [1, 2], key);
        totals.qualifiers++;
      }
      const row = state.seasons.at(-1);
      assert.deepEqual([row.year, row.club, row.age], [year, club, year - 1987]);
      const current = record(row);
      const { ledger, draw, europe } = current;
      if (quick) {
        assert.equal(ledger, null, key);
        assert.equal(draw, undefined, key);
        totals.quick++;
      } else if (europe?.qualified) {
        assert.equal(ledger.germanGroupStatus, 'groups', key);
        if (year >= 2022) {
          const hosts = ['Atatürk Olympic Stadium, Istanbul', 'Wembley Stadium, London', 'Allianz Arena, Munich', 'Puskás Aréna, Budapest'];
          assert.equal(draw.at(-1).venue, hosts[year - 2022], key);
        }
        assert.ok(draw.at(-1).ties[0].winner, key);
        assert.equal(draw[0].awayGoalsRule, year <= 2020 ? true : undefined, key);
        if (year < 2024) {
          assert.equal(draw[0].groups.length, 8, key);
          totals.groups++;
        } else {
          assert.equal(europe.firstStage.kind, 'leaguePhase', key);
          assert.equal(draw[0].round, 'PO', key);
          totals.leaguePhase++;
        }
      } else {
        assert.equal(ledger.germanGroupStatus, 'out', key);
        assert.equal(draw, undefined, key);
        totals.missed++;
      }
      if (!quick) assert.equal(ledger.rounds.length, 34, key);
      archive.push([year, structuredClone(current)]);
      totals.seasons++;
      for (let i = 0; i < 25 && state.phase !== 'playing'; i++) {
        seed(233 + i);
        state = reload(reviewGermanHistory(E, state));
      }
      assert.equal(state.phase, 'playing', key);
      for (const [savedYear, saved] of archive) {
        const past = state.seasons.filter(r => r.year === savedYear);
        assert.equal(past.length, 1, key);
        assert.deepEqual(record(past[0]), saved, key + ' retained ' + savedYear);
        totals.archiveChecks++;
      }
      console.log(key, 'retained', archive.length, 'season records');
    }
  }
  assert.ok(totals.retirementsDeclined);
  assert.equal(totals.quick, 1);
  assert.equal(totals.seasons, 42);
  assert.equal(totals.archiveChecks, 462);
  assert.ok(totals.groups && totals.missed && totals.qualifiers && totals.leaguePhase);
  console.log('Academy to season 2025-26', totals);
}

export async function verifyLisbonHistory(game, { sign, seed, reload }, includeMadrid = false, includeKyiv = false) {
  const { verifyPokalHistory } = await import('./soccerCareerPokal2018.mjs');
  const filed = new Map();
  let checked = 0, missed = 0, lisbon = 0, madrid = 0;
  verifyPokalHistory(game, {
    seed, reload,
    sign: (club, year, age, flags) => sign(club, year, age, {
      ...flags, germanEuropeThrough: 2019, germanEurope2020: 1, germanCalendar2022: 1,
      germanCalendar2024: 1, germanCalendar2025: 1, germanGroups2023: 1, germanGroupDrawFrom: 2021,
      germanAwayGoalsFrom: 2020, germanLisbonDraw: 1,
      ...(includeMadrid && { germanMadridDraw: 1 }),
      ...(includeKyiv && { germanKyivDraw: 1 }),
    }),
    inspectArchive(row, entries, latest) {
      if (row.year < (includeKyiv ? 2017 : includeMadrid ? 2018 : 2019) || row.year > 2025) return;
      const key = [row.club, row.year].join(' ');
      const cup = entries.find(c => c.id === 'club');
      const draw = cup?.europeanDraw;
      const record = { run: row.clubCupRun, draw };
      if (latest === row.year) {
        assert.ok(!filed.has(key));
        filed.set(key, structuredClone(record));
        if (!row.clubCupRun) {
          assert.equal(row.playedLeague.germanGroupStatus, 'out');
          assert.equal(cup, undefined);
          missed++;
        } else {
          assert.equal(row.playedLeague.germanGroupStatus, 'groups');
          assert.ok(draw.at(-1).ties[0].winner);
          if (row.year <= 2023) assert.equal(draw[0].groups.length, 8);
          else assert.equal(draw[0].round, 'PO');
          assert.equal(draw[0].awayGoalsRule, row.year <= 2020 ? true : undefined);
          const lastEight = draw.slice(-3).flatMap(r => r.ties);
          assert.equal(lastEight.length, 7);
          if (row.year === 2017) inspect(kyiv(false), draw, row.club, 34, row.clubCupRun.matches);
          if (row.year === 2018) {
            assert.ok(lastEight.slice(0, 6).every(t => t.scores.length === 2));
            assert.equal(draw.at(-1).venue, 'Estadio Metropolitano, Madrid');
            assert.equal(lastEight[6].scores.length, 1);
            madrid++;
          }
          if (row.year === 2019) {
            assert.ok(lastEight.every(t => t.scores.length === 1 && !t.byAwayGoals));
            assert.equal(draw.at(-1).venue, 'Estádio da Luz, Lisbon');
            lisbon++;
          } else assert.equal(lastEight[0].scores.length, 2);
        }
      }
      assert.deepEqual(record, filed.get(key), key);
      checked++;
    },
  }, true, true, true);
  if (includeKyiv) {
    assert.equal(filed.size, 36);
    assert.equal(checked, 216);
    assert.ok(madrid && lisbon && missed);
    console.log('European archives 2017-26', { checked, missed, madrid, lisbon });
    return;
  }
  if (includeMadrid) {
    assert.equal(filed.size, 32);
    assert.equal(checked, 176);
    assert.ok(madrid && lisbon && missed);
    console.log('European archives 2018-26', { checked, missed, madrid, lisbon });
    return;
  }
  assert.equal(filed.size, 28);
  assert.equal(checked, 140);
  assert.ok(missed && lisbon);
  console.log('European archives 2019-26', { checked, missed, lisbon });
}

// The last German fourth-place qualifier. Reopen each call and review,
// then follow the same saved path through all 34 domestic matchdays.
export const verifyGroups2017 = (...args) => playoffSeasons(2017, ...args);
export async function verifyEarlierPlayoffs(...args) {
  for (const year of [2016, 2015]) await playoffSeasons(year, ...args);
}

export async function verifyCoefficientPlayoffs(...args) {
  for (const year of [2014, 2013]) await playoffSeasons(year, ...args);
}

export async function verifyWembleyPlayoffs(...args) {
  for (const year of [2012, 2011]) await playoffSeasons(year, ...args);
}

export async function verifyThirdPlacePlayoffs(...args) {
  for (const year of [2010, 2009]) await playoffSeasons(year, ...args);
}

const playoffs = {
  2005: { club: 'Werder Bremen', opponent: 'Basel', home: false, days: [10, 24], after: [1, 2], half: 22, final: 'Paris' },
  2006: { club: 'Hamburg', opponent: 'Osasuna', home: true, days: ['09', 22], after: [0, 2], half: 22, final: 'Athens' },
  2007: { club: 'Werder Bremen', opponent: 'Dinamo Zagreb', home: true, days: [15, 29], after: [1, 3], half: 20, final: 'Moscow' },
  2008: { club: 'Schalke 04', opponent: 'Atlético Madrid', home: true, days: [13, 27], after: [0, 2], half: 21, final: 'Rome' },
  2009: { club: 'Stuttgart', opponent: 'Timișoara', home: false, days: [18, 26], after: [2, 3], half: 22, final: 'Madrid' },
  2010: { club: 'Werder Bremen', opponent: 'Sampdoria', home: true, days: [18, 24], after: [0, 1], half: 22, final: 'Wembley' },
  2011: { club: 'Bayern Munich', opponent: 'FC Zürich', home: true, days: [17, 23], after: [2, 3], half: 21, final: 'Munich' },
  2012: { club: 'Gladbach', opponent: 'Dynamo Kyiv', home: true, days: [21, 29], after: [0, 1], half: 21, final: 'Wembley' },
  2013: { club: 'Schalke 04', opponent: 'PAOK', home: true, days: [21, 27], after: [2, 3], half: 21, final: 'Lisbon' },
  2014: { club: 'Leverkusen', opponent: 'Copenhagen', home: false, days: [19, 27], after: [0, 1], half: 21, final: 'Berlin' },
  2017: { club: 'Hoffenheim', opponent: 'Liverpool', home: true, days: [15, 23], after: [0, 1], half: 22, final: 'Kyiv' },
  2016: { club: 'Gladbach', opponent: 'Young Boys', home: false, days: [16, 24], after: [0, 0], half: 20, final: 'Cardiff' },
  2015: { club: 'Leverkusen', opponent: 'Lazio', home: false, days: [18, 26], after: [1, 2], half: 21, final: 'Milan' },
};

async function playoffSeasons(year, game, { sign, seed, begin, reload }, browser) {
  const tie = playoffs[year];
  const flag = year === 2017 ? 'germanKyivDraw' : year <= 2014 ? 'germanCoefficientDrawFrom' : 'germanQualifyingDrawFrom';
  const prefix = year === 2017 ? 'liverpool' : 'qualifier';
  const delayed = new Set(), moved = new Set();
  const { E } = game;
  const graduate = sign('Werder Bremen', 2000, 13);
  const cases = {}, results = {};
  const counts = { lost: 0, won: 0, direct: 0, away: 0, inspected: 0, rejected: 0, handovers: 0 };
  // Through 2010-11 only three places carried into the following summer.
  const nextQualifier = year <= 2010 ? 3 : 4;
  const openingQualifier = year <= 2011 ? 3 : 4;
  const runs = year <= 2008 ? [
    ...(year === 2008 ? ['Bayern Munich', 'Werder Bremen', 'Schalke 04'] : year === 2007 ? ['Stuttgart', 'Schalke 04', 'Werder Bremen']
      : year === 2006 ? ['Bayern Munich', 'Werder Bremen', 'Hamburg'] : ['Bayern Munich', 'Schalke 04', 'Werder Bremen']).map(club => [club]),
    ...Array.from({ length: 12 }, (_, i) => [tie.club, i + 1]),
    ...['Bayern Munich', 'Dortmund', 'Schalke 04', 'Werder Bremen', 'Leverkusen', 'Hamburg'].map(club => [club, 0, true]),
    ...['Bayern Munich', 'Dortmund', 'Schalke 04', 'Hannover 96'].flatMap(club =>
      [1, 2, 3, 4, 5, 6].map(i => [club, i, false, 2])),
    ...['Bayern Munich', 'Dortmund'].flatMap(club => Array.from({ length: 10 }, (_, i) => [club, i + 7, false, 1])),
    ...(year === 2008 ? ['Frankfurt', 'Karlsruhe'] : year === 2007 ? ['Frankfurt', 'Energie Cottbus', 'Nurnberg', 'Wolfsburg', 'Stuttgart']
      : year === 2006 ? ['Frankfurt', 'Nurnberg'] : ['Stuttgart', 'Kaiserslautern', 'Wolfsburg'])
      .map(club => [club, 1, false, 2]),
  ] : year <= 2010 ? [
    ...(year === 2010 ? ['Bayern Munich', 'Schalke 04', 'Werder Bremen'] : ['Wolfsburg', 'Bayern Munich', 'Stuttgart']).map(club => [club]),
    ...Array.from({ length: 12 }, (_, i) => [tie.club, i + 1]),
    // Freiburg were promoted in 2009. A second-tier result cannot stand in for a Bundesliga finish.
    ...['Bayern Munich', 'Dortmund', 'Schalke 04', year === 2009 ? 'Werder Bremen' : 'Freiburg', 'Leverkusen', 'Hamburg'].map(club => [club, 0, true]),
    ...(year === 2010 ? [['Nurnberg', 'Player 253', false, 2], ['Kaiserslautern', 'Player 4230', false, 2]] : []),
    ...['Bayern Munich', 'Dortmund', 'Schalke 04', 'Hannover 96'].flatMap(club =>
      [1, 2, 3, 4, 5, 6].map(i => [club, i, false, 2])),
    ...['Bayern Munich', 'Dortmund'].flatMap(club =>
      Array.from({ length: 10 }, (_, i) => [club, i + 7, false, 1])),
  ] : year <= 2012 ? [
    ...(year === 2012 ? ['Bayern Munich', 'Dortmund', 'Schalke 04', 'Gladbach'] : ['Dortmund', 'Leverkusen', 'Bayern Munich']).map(club => [club]),
    ...Array.from({ length: 12 }, (_, i) => [tie.club, i + 1]),
    ...['Bayern Munich', 'Dortmund', 'Leverkusen', 'Schalke 04', 'Freiburg'].map(club => [club, 0, true]),
    ...['Bayern Munich', 'Dortmund', 'Leverkusen', 'Hannover 96'].flatMap(club =>
      [1, 2, 3, 4, 5, 6].map(i => [club, i, false, 2])),
    ...['Bayern Munich', 'Dortmund'].flatMap(club =>
      Array.from({ length: 10 }, (_, i) => [club, i + 7, false, 1])),
  ] : year <= 2014 ? [
    ...['Bayern Munich', 'Dortmund', 'Schalke 04', 'Leverkusen'].map(club => [club]),
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(i => [tie.club, i]),
    ...['Bayern Munich', 'Dortmund', 'Leverkusen', 'Schalke 04', 'Freiburg'].map(club => [club, 0, true]),
    ...['Bayern Munich', 'Dortmund', 'Frankfurt', 'Hannover 96'].flatMap(club =>
      [1, 2, 3, 4, 5, 6].map(i => [club, i, false, 2])),
  ] : year === 2016 ? [
    ...['Bayern Munich', 'Dortmund', 'Leverkusen', 'Gladbach'].map(club => [club]),
    ...[1, 2, 4, 9].map(i => ['Gladbach', i]),
    ...['Bayern Munich', 'Dortmund', 'Leverkusen', 'Gladbach', 'Wolfsburg'].map(club => [club, 0, true]),
    ['Dortmund', 'Player 4280', false, 2],
  ] : year === 2015 ? [
    ...['Bayern Munich', 'Gladbach', 'Wolfsburg', 'Leverkusen'].map(club => [club]),
    ...[1, 2, 3].map(i => ['Leverkusen', i]),
    ...['Bayern Munich', 'Gladbach', 'Wolfsburg', 'Leverkusen', 'Stuttgart'].map(club => [club, 0, true]),
    ...[2, 5, 10].map(i => ['Stuttgart', i, false, 2]),
    ...[4, 7, 8].map(i => ['Werder Bremen', i, false, 2]),
  ] : [
    ...['Bayern Munich', 'Dortmund', 'Leipzig', 'Hoffenheim'].map(club => [club]),
    ...[1, 2, 3, 5].map(i => ['Hoffenheim', i]),
    ...[1, 4, 14].map(i => ['Bayern Munich', i]),
    ...['Bayern Munich', 'Dortmund', 'Leipzig', 'Hoffenheim', 'Wolfsburg'].map(club => [club, 0, true]),
  ];
  for (const [club, number, fourth, place] of runs) {
    const input = { ...graduate, currentClub: club, germanLeagueThrough: 2021, germanPokalThrough: 2021,
      germanEurope2020: 1, germanEuropeThrough: 2019, germanCupCalendarThrough: 2017, germanKyivDraw: 1,
      germanMadridDraw: 1, ...(year < 2017 && { germanQualifyingDrawFrom: Math.max(year, 2015) }),
      ...(year <= 2014 && { earlyGermanEurope: 1, germanCoefficientDrawFrom: year }),
      ...(year <= 2006 && { germanCupCalendar: 1 }),
      ...(number && { playerName: typeof number === 'string' ? number : 'Pro ' + number }),
      seasons: graduate.seasons.map(s => ({ ...s, year: s.year + year - 2005 })) };
    const career = fourth || place ? { ...input, age: 23, overall: 92, currentClubTier: 1,
      seasons: [{...input.seasons.at(-1), type: 'playing', club, clubCountry: 'Germany',
        leagueSize: 18, leagueFinish: place ?? openingQualifier, leagueTitle: place === 1 }] } : input;
    if (year === 2005 && fourth && club === 'Werder Bremen') {
      // The three promoted clubs cannot carry up a qualifying place.
      for (const promoted of ['Frankfurt', 'Koln', 'MSV Duisburg']) {
        const prev = { ...career.seasons[0], club: promoted };
        const team = { ...career, currentClub: promoted, seasons: [prev] };
        const decision = game.clubCupEntry(team, year, game.currentCupClub(team));
        assert.deepEqual([decision.status, decision.reason, decision.path], ['out', 'absent', undefined]);
        const pending = begin(team);
        const { ledger } = pending.pendingPlayedLeague;
        assert.equal(ledger.germanGroupStatus, 'out');
        assert.equal(pending.pendingPlayedLeague.qualifier, undefined);
        const fixtures = view => game.bundesligaCalendar(view).matches.flat();
        assert.ok(!fixtures(ledger).some(m => m.movedForGroups));
        // Independently check the historical alternate schedule used if a
        // holder qualifies without a top flight finish, as in older saves.
        const alternative = fixtures({ ...ledger, germanGroupStatus: 'groups' }).filter(m => m.movedForGroups);
        assert.deepEqual(alternative.map(m => m.date), promoted === 'Frankfurt' ? [] : ['2005-12-14']);
        if (alternative.length) moved.add(promoted);
      }
      const legacy = { ...career, germanCoefficientDrawFrom: 2007 };
      assert.equal(game.clubCupEntry(legacy, year, game.currentCupClub(legacy)).reason, 'draw');
    }
    if (year === 2009 && fourth && club === 'Werder Bremen') {
      for (const promoted of ['Freiburg', 'Nurnberg', 'Mainz']) {
        const fromBelow = { ...career, currentClub: promoted, seasons: [{ ...career.seasons[0], club: promoted }] };
        const fallback = game.clubCupEntry(fromBelow, year, game.currentCupClub(fromBelow));
        assert.equal(fallback.reason, 'draw');
        assert.equal(fallback.path, undefined);
        assert.equal(fallback.rank, undefined);
      }
    }
    if (year <= 2012 && fourth) {
      const rank = openingQualifier;
      const entry = finish => game.clubCupEntry({ ...career, seasons: [{ ...career.seasons[0], leagueFinish: finish }] },
        year, game.currentCupClub(career));
      assert.equal(entry(rank - 1).status, 'in');
      assert.equal(entry(rank).status, 'draw');
      assert.equal(entry(rank + 1).status, 'out');
    }
    let state = begin(career);
    const playoff = !!fourth || !place && club === tie.club;
    const config = playoffField(year, playoff);
    let previous, history, win, firstLeg;
    const legs = [];
    for (let step = 0; step < 115; step++) {
      const view = E.readPendingPlayedLeague(state);
      assert.ok(view, club + ' ' + step);
      const { ledger } = state.pendingPlayedLeague;
      const { qualifier: q, europeanProgress: progress, roundsPlayed: week } = view;
      const cup = E.pokalMatchView(state);
      if (year === 2010 && cup?.round === 'Round of 16') {
        const postponed = club === 'Nurnberg' && cup.opponent === 'Kickers Offenbach'
          || club === 'Kaiserslautern' && cup.opponent === 'TuS Koblenz';
        assert.equal(week, postponed ? 18 : 17);
        assert.equal(cup.window, postponed ? '19 Jan 2011' : '21-22 Dec 2010');
        if (postponed) {
          assert.equal(progress.group.through, 6);
          assert.ok(progress.bracket[0].ties.every(t => !t.scores.length));
          delayed.add(club + ' ' + cup.step);
          if (cup.step === 'ready') cases['january' + club] = state;
        }
      }
      if (q?.due) {
        if (q.leg === 1 && !q.review) firstLeg = state;
        legs.push([q.day, week, !!q.review]);
        if (q.leg === 2 && q.review) win = game.leaguePathView(q.path).through;
      }
      const through = !playoff || win === true;
      assert.equal(ledger.germanGroupStatus, through ? 'groups' : win === false ? 'out' : 'qualifying',
        [year, club, number, place, fourth, week, step].join(' '));
      assert.equal(ledger.germanGroupDraw, through ? 1 : undefined);
      if (!through) {
        assert.equal(progress, undefined);
        assert.equal(view.groupWindows, undefined);
      } else {
        assert.equal(E.readPendingPlayedLeague({ ...state, [flag]: undefined }), null);
        const { bracket, group } = progress;
        const visible = bracket?.[0].groupHistory ?? progress.groupHistory;
        if (group.through !== history?.[0].length) inspectGroups(visible, group.through, progress, history);
        else assert.deepEqual(visible, history);
        history = visible;
        if (group.through < 6) assert.equal(bracket, undefined);
        else {
          if (previous) compareDraws(previous, bracket);
          const pending = year === 2016 && week === 24 && cup?.opponent === 'Sportfreunde Lotte'
            && cup.window === '14 Mar 2017' ? '2017-03-14' : undefined;
          if (pending) {
            assert.equal(club, 'Dortmund');
            delayed.add(cup.step);
          }
          if (year === 2015 && view.nextOwn?.movedForGroups) {
            assert.equal(view.nextOwn.date, '2016-04-30');
            moved.add(club);
          }
          inspect(config, bracket, club, week, undefined, pending);
          if (year === 2005 && week === 24 && march2006(bracket).size) {
            const open = march2006(bracket);
            assert.equal(bracket[0].ties.filter(t => t.winner).length, 8 - open.size);
            for (const t of open) assert.equal(t.scores.length, 1);
            if (!q && !cup && !view.pending) cases.drawMarchWait ??= state;
          }
          const late = sanSiro(year, bracket);
          if (late && week === (['Stuttgart', 'Energie Cottbus'].includes(club) ? 21 : 22)) {
            assert.equal(late.scores.length, 1);
            assert.equal(bracket[0].ties.filter(t => t.winner).length, 7);
            if (!q && !cup && !view.pending) cases.drawMilanWait ??= state;
          }
          previous = bracket;
          counts.inspected++;
        }
        if (club === tie.club && !q && !cup && !view.pending) {
          if (group.through === 3) cases.liveGroups ??= state;
          if (week === tie.half) cases['draw' + tie.final] ??= state;
        }
      }
      const action = q?.due ? q.review ? { kind: 'qualifier-continue', fixture: q.fixture }
        : { kind: 'qualifier', fixture: q.fixture, call: q.leg === 1 ? 'attack' : 'contain' }
        : choose(seed, view, cup, 'round');
      const next = E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
      assert.notEqual(next, state);
      state = reload(next);
      if (q?.due) assert.equal(E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action), state);
      if (action.kind === 'finish') break;
    }
    const row = state.seasons.at(-1);
    assert.ok(E.readCareerPlayedLeague(row));
    const run = row.clubCupRun;
    const saved = game.savedSeasonCompetitions(state, row);
    const qualifier = saved.find(c => c.id === 'qualifying');
    const cup = saved.find(c => c.id === 'club');
    if (playoff) {
      assert.deepEqual(legs, tie.days.flatMap((day, i) => [false, true].map(review => [year + '-08-' + day, tie.after[i], review])));
      assert.deepEqual(qualifier.matches.map(m => [m.opponent, m.home]), [[tie.opponent, tie.home], [tie.opponent, !tie.home]]);
      assert.equal(run.qualified, win);
      assert.deepEqual(run.qualifying.calls, ['attack', 'contain']);
      if (club === tie.club && !fourth) {
        const key = prefix + (win ? 'Win' : 'Loss');
        cases[key] ??= firstLeg;
        results[key] ??= run.qualifying;
      }
      if (win) counts.won++;
      else {
        assert.equal(run.result, 'Qualifying');
        assert.equal(cup, undefined);
        assert.equal(run.firstStage, undefined);
        counts.lost++;
      }
    } else {
      assert.equal(qualifier, undefined);
      counts.direct++;
    }
    if (cup) {
      assert.ok(previous);
      compareDraws(previous, cup.europeanDraw);
      inspect(config, cup.europeanDraw, club, 34, run.matches);
      if (year === 2005) {
        const draw = cup.europeanDraw;
        const own = [...march2006(draw)].find(t => [t.home, t.away].includes(club));
        if (own) {
          const match = cup.matches.find(m => m.round === 'Round of 16, leg 2');
          assert.deepEqual([match.germanDateLabel, match.germanMatchday], [own.dates[1], 25]);
          delayed.add(club);
        }
        const group = draw[0].groups.find(g => g.some(r => r.club === 'Liverpool'));
        if (group.some(r => r.club === 'Chelsea')) cases.drawFiledHolders ??= state;
      }
      const late = sanSiro(year, cup.europeanDraw);
      if (late) {
        console.log('Stadium move', year, club, late.home, late.away);
        if (late.home === club) {
          const match = cup.matches.find(m => m.round === 'Round of 16, leg 2');
          assert.deepEqual([match.opponent, match.germanDateLabel, match.germanMatchday], [late.away, '11 Mar 2008', 23]);
        }
      }
      assert.equal(cup.matches.length, 6 + run.matches.length);
      counts.away += run.matches.filter(m => m.decidedBy === 'awayGoals').length;
      if (club === tie.club && !fourth && run.matches.length) cases['drawFiled' + tie.club] ??= state;
      if (run.matches.at(-1)?.round === 'Final') cases['drawFiled' + tie.final] ??= state;
      const edits = [
        s => { delete s.playedLeague.germanGroupDraw; },
        s => { s.clubCupRun.firstStage.stages[0].leagueScores[2]++; },
        s => { s.clubCupRun.firstStage.stages[0].table[0].pts++; },
      ];
      if (playoff) edits.push(s => { delete s.clubCupRun.qualifying; },
        s => { s.clubCupRun.qualifying.calls.pop(); },
        s => { s.clubCupRun.firstStage.stages[0].games[0].opponent = tie.opponent; });
      for (const edit of edits) {
        const copy = structuredClone(row);
        edit(copy);
        assert.equal(E.readCareerPlayedLeague(copy), null);
        assert.ok(!game.savedSeasonCompetitions(state, copy).some(c => c.id === 'club' && c.matches.length));
        counts.rejected++;
      }
    }
    if (year === 2005 || year === 2006) {
      const table = game.league.playedLeagueView(row.playedLeague);
      checkLeague(club, table, !!cup, { year, archive: read('bundesligaFixtures', year) }, {});
      if (table.rounds.some(r => r.matches.some(m => m.movedForGroups))) moved.add(club);
    }
    if (year === 2007 || year === 2008) {
      const changes = year === 2007 ? expectedMoves(game.readPokalBracket(row)) : { march: false, april: false };
      const table = game.league.playedLeagueView(row.playedLeague);
      checkLeague(club, table, !!cup, { year, archive: read('bundesligaFixtures', year) }, changes);
      if (year === 2007) {
        const { march, april } = changes;
        const kind = march && april ? 'both' : march ? 'march' : april ? 'april' : undefined;
        assert.equal(row.playedLeague.germanCupMoves, kind);
        moved.add(kind ?? 'unchanged');
        const altered = structuredClone(row);
        altered.playedLeague.germanCupMoves = kind ? undefined : 'both';
        assert.equal(E.readCareerPlayedLeague(altered), null);
        counts.rejected++;
      } else {
        const fixture = table.rounds.flatMap(r => r.matches).find(m => m.home === 'Frankfurt' && m.away === 'Karlsruhe');
        const affected = cup && [fixture.home, fixture.away].includes(club);
        assert.equal(fixture.date, affected ? '2008-09-13' : '2008-10-22');
        if (affected) moved.add(club);
      }
    }
    if (year >= 2005 && year <= 2010) {
      const calendar = game.bundesligaCalendar(row.playedLeague);
      assert.equal(calendar.matches.flat().length, 306);
      assert.equal(new Set(calendar.dates).size, 34);
      if (playoff) {
        for (const [index, day] of tie.days.entries()) {
          assert.equal(calendar.dates.filter(date => date < year + '-08-' + day).length, tie.after[index]);
          assert.ok(!calendar.dates.includes(year + '-08-' + day));
          assert.notEqual(calendar.cup, year + '-08-' + day);
        }
      }
    }
    if (year === 2013) {
      const league = row.playedLeague;
      const calendar = game.bundesligaCalendar(league);
      const games = calendar.matches.flat();
      assert.equal(games.length, 306);
      const august = games.filter(g => g.movedForQualifying);
      const april = games.filter(g => g.movedForPokal);
      const movedLeg = playoff && ['Freiburg', 'Bayern Munich'].includes(club);
      assert.deepEqual(august.map(g => g.date), movedLeg ? ['2013-08-31'] : []);
      if (movedLeg) moved.add(club);
      if (['Hannover 96', 'Frankfurt'].includes(club)) {
        const rescheduled = league.germanCupMoves === 'april';
        assert.equal(calendar.dates[30], rescheduled ? '2014-04-19' : '2014-04-17');
        assert.deepEqual(april.map(g => g.date), rescheduled ? ['2014-04-19'] : []);
        if (rescheduled) delayed.add(club);
      }
    }
    if (row.leagueFinish === nextQualifier && !row.championsLeague) {
      const entry = game.clubCupEntry(state, year + 1, game.currentCupClub(state));
      if (year === 2017) {
        assert.equal(entry.status, 'in');
        assert.equal(entry.path, undefined);
      } else {
        assert.equal(entry.status, 'draw');
        assert.deepEqual(entry.path.calls, []);
        assert.ok(game.leaguePathView(entry.path).rounds[0][0].teams.includes(playoffs[year + 1].opponent));
      }
      for (let i = 0; i < 25 && state.phase !== 'playing'; i++) {
        seed(233 + i);
        state = reload(reviewGermanHistory(E, state));
      }
      assert.equal(state.currentClub, club);
      const august = begin(state);
      assert.equal(august.pendingPlayedLeague.ledger.year, year + 1);
      if (year === 2017) {
        assert.equal(august.pendingPlayedLeague.ledger.germanGroupStatus, 'groups');
        assert.equal(august.pendingPlayedLeague.ledger.germanGroupDraw, 1);
        assert.equal(august.pendingPlayedLeague.qualifier, undefined);
      } else {
        assert.equal(august.pendingPlayedLeague.ledger.germanGroupStatus, 'qualifying');
        assert.equal(august.pendingPlayedLeague.ledger.germanGroupDraw, undefined);
        assert.deepEqual(august.pendingPlayedLeague.qualifier.path, entry.path);
      }
      assert.deepEqual(game.savedSeasonCompetitions(august, august.seasons.at(-1)), saved);
      counts.handovers++;
    }
  }
  assert.ok(counts.won && counts.lost && counts.handovers && counts.away);
  assert.ok(cases['drawFiled' + tie.club] && cases['drawFiled' + tie.final] && cases.liveGroups && cases['draw' + tie.final],
    year + ' captured ' + Object.keys(cases).join(', '));
  assert.ok(cases[prefix + 'Win'] && cases[prefix + 'Loss']);
  if (year === 2013) {
    assert.deepEqual([...moved].sort(), ['Bayern Munich', 'Freiburg']);
    assert.deepEqual([...delayed].sort(), ['Frankfurt', 'Hannover 96']);
  }
  if (year === 2005) {
    assert.ok(delayed.has('Kaiserslautern'));
    assert.deepEqual([...moved].sort(), ['Koln', 'MSV Duisburg']);
    assert.ok(cases.drawMarchWait && cases.drawFiledHolders);
  }
  if (year === 2007) {
    assert.deepEqual([...moved].sort(), ['april', 'both', 'march', 'unchanged']);
    assert.ok(cases.drawMilanWait);
  }
  if (year === 2008) assert.deepEqual([...moved].sort(), ['Frankfurt', 'Karlsruhe']);
  if (year === 2010) assert.deepEqual([...delayed].sort(), ['Kaiserslautern ready', 'Kaiserslautern result', 'Nurnberg ready', 'Nurnberg result']);
  if (year === 2016) assert.deepEqual([...delayed], ['ready', 'result']);
  if (year === 2015) assert.deepEqual([...moved].sort(), ['Stuttgart', 'Werder Bremen']);
  console.log(year + ' league and qualifying', counts);
  if (browser) {
    const { verifyGermanWindows } = await import('./soccerCareerGermanEntryBrowser.mjs');
    await verifyGermanWindows(game, cases, results);
  }
}
