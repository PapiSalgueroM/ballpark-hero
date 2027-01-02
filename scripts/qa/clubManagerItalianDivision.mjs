// Run from the project root. All input is local. Pass --careers to play
// the first season at eight Serie A clubs as well as the balance audit.
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import assert from 'node:assert/strict';
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManagerItalianDivision';
    export * from './src/lib/clubManagerItalianRoster';
    export * from './src/lib/clubManagerItalianIntake';
    export { readWorldRoster } from './src/lib/clubManagerWorldRoster';
    export * from './src/data/clubManagerItalianRights2010';
    ${process.argv.includes('--careers') ? `
    export * as career from './src/lib/clubManager';
    export { saveFence } from './src/lib/saveFence';
    export { CAREER_RULES } from './src/hooks/useClubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { keyedRng } from './src/lib/keyedRng';` : ''}
    export * from './src/lib/clubManagerItalianMovement';
    export { completeLeagueFinish } from './src/lib/clubManagerLeagueFinish';
    export { ITALIAN_OPENING_2010 } from './src/data/clubManagerItalianOpening';
    export { GERMAN_OPENING_ROSTERS } from './src/data/clubManagerGermanOpening';
    export { ERA2010_ROSTERS } from './src/data/clubManagerEra2010';
    export { revisedSquads, latestSquads } from './src/data/clubManagerHistoricalSquads';
  ` }, platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
// Install a private in-memory save slot only for this standalone process.
if (process.argv.includes('--careers')) {
  const slots = new Map();
  globalThis.localStorage = {
    get length() { return slots.size; },
    key(i) { return [...slots.keys()][i] ?? null; },
    getItem(k) { return slots.get(k) ?? null; },
    setItem(k, v) { slots.set(k, String(v)); },
    removeItem(k) { slots.delete(k); },
    clear() { slots.clear(); },
  };
}
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

function facts(name) {
  return readFileSync(new URL('./fixtures/italy2010/' + name + '.tsv', import.meta.url), 'utf8')
    .trimEnd().split('\n').slice(1).map(row => row.split('\t'));
}

const clubs = facts('clubs');
const sheets = facts('sheets');
const seen = new Set(), fixtures = new Map();
const names = new Set();
const fold = name => name.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
const others = new Set(Object.values(cm.revisedSquads(cm.ERA2010_ROSTERS, cm.latestSquads('era2010')))
  .flatMap(t => t.map(p => fold(p.n))));
for (const t of cm.GERMAN_OPENING_ROSTERS[2010]) for (const p of t.players) others.add(fold(p[0]));
assert.equal(new Set(clubs.map(r => r[0])).size, 22);
assert.equal(new Set(clubs.map(r => r[1])).size, 22);
assert.equal(cm.ITALIAN_OPENING_2010.length, 22);
let priced = 0;
for (const [club, team, previous, archive, events] of clubs) {
  const source = cm.ITALIAN_OPENING_2010.find(s => s.club === club);
  assert.equal(String(source.previous), previous);
  assert.match(archive, /^https:\/\/it\.wikipedia\.org\/wiki\/.+_2010-2011$/);
  const dates = new Map();
  for (const pair of events.split(',')) {
    const [day, id] = pair.split(':');
    assert.ok(day >= '2010-08-20' && day <= '2010-10-06');
    assert.match(id, /^\d+$/);
    const prior = fixtures.get(id) ?? { day, teams: new Set() };
    assert.equal(prior.day, day);
    prior.teams.add(team);
    fixtures.set(id, prior);
    dates.set(id, day);
  }
  assert.equal(dates.size, 7);
  const rows = sheets.filter(r => r[0] === club);
  assert.equal(rows.length, source.players.length);
  for (const [role, min] of [['GK', 2], ['DEF', 6], ['MID', 5], ['ATT', 3]]) {
    assert.ok(source.players.filter(p => p[2] === role).length >= min, club + ' ' + role);
  }
  for (const [, key, id, alias, name, group, year, games] of rows) {
    assert.equal(key, team);
    assert.ok(alias && /^\d+$/.test(id) && !seen.has(id));
    seen.add(id);
    assert.ok(!names.has(fold(name)) && !others.has(fold(name)), name);
    names.add(fold(name));
    const evidence = games.split(',');
    assert.equal(new Set(evidence).size, evidence.length);
    assert.ok(evidence.every(e => dates.has(e)));
    assert.ok(evidence.some(e => dates.get(e) > '2010-08-31'));
    if (evidence.length < 2) assert.ok(['Jonas Portin', 'Marc Lewandowski'].includes(name));
    if (!evidence.some(e => dates.get(e) <= '2010-09-13')) {
      assert.ok(['Jonas Portin', 'Marc Lewandowski', 'Riccardo Colombo', 'Daniele Vantaggiato',
        'Anthony Taugourdeau', 'Francesco Pratali'].includes(name));
    }
    const player = source.players.find(p => p[0] === name);
    assert.equal(player[1], +year);
    assert.ok(+year >= 1969 && +year <= 1993);
    assert.equal(player[2], { P: 'GK', D: 'DEF', C: 'MID', A: 'ATT' }[group]);
    if (player.length > 3) {
      assert.ok(Number.isSafeInteger(player[3]) && player[3] > 0);
      assert.ok(({ P: ['GK'], D: ['CB', 'LB', 'RB'], C: ['CM', 'LM', 'RM', 'CDM', 'CAM'],
        A: ['ST', 'CF', 'LW', 'RW'] })[group].includes(player[4]));
      priced++;
    }
  }
}
assert.equal(fixtures.size, 77);
assert.ok([...fixtures.values()].every(e => e.teams.size === 2));
assert.equal(seen.size, 494);
assert.equal(priced, 39);
console.log('22 clubs, 77 dated fixtures, 494 unique identities and 39 matching prices');

// A place on a squad does not convey sale rights. These leads stay out
// of the game until both sides and the duration are known.
const links = new Map();
const counts = { oneSide: 0, shared: 0, terms: 0, same: 0 };
for (const [club, name, other, arrived, left, url] of facts('loan-review')) {
  assert.ok(club && name && other && club !== other && !links.has(name));
  assert.ok(sheets.some(r => r[0] === club && r[4] === name));
  const terms = [arrived, left];
  assert.ok(terms.every(t => ['loan', 'option', 'half', 'counter', 'shared', 'renewed', 'unlisted'].includes(t)));
  assert.ok(terms.some(t => t !== 'unlisted' && t !== 'shared'));
  if (left === 'unlisted') assert.equal(url, 'unlisted');
  else assert.match(url, /^https:\/\/it\.wikipedia\.org\/wiki\/.+_2010-2011$/);
  const group = terms.includes('unlisted') ? 'oneSide' : terms.includes('shared') ? 'shared'
    : arrived === left ? 'same' : 'terms';
  counts[group]++;
  links.set(name, [club, other, group]);
}
assert.deepEqual(counts, { oneSide: 33, shared: 2, terms: 13, same: 33 });
assert.deepEqual(links.get('Gianluigi Bianco'), ['Sassuolo', 'Sampdoria', 'same']);
assert.deepEqual(links.get('Luigi Alberto Scaglia'), ['Torino', 'Brescia', 'terms']);
assert.deepEqual(links.get('Agostino Garofalo'), ['Torino', 'Siena', 'oneSide']);
assert.deepEqual(links.get('Emmanuel Ledesma'), ['Crotone', 'Genoa', 'shared']);
assert.deepEqual(links.get('Flavio Lazzari'), ['Empoli', 'Udinese', 'shared']);
console.log('Loan records to review', counts);

// Independent cutoff checks. The 494 names above are source rows, including
// the stale Vicenza listing. Kickoff lists must only use eligible players.
const events = new Map([
  ['Nicola Dal Bosco', [1]],
  ['Isaac Cofie', [21, 'Piacenza']], ['Mattia Minesso', [21]],
  ['Giuseppe Greco', [23, 'Modena']], ['Riccardo Bocalon', [23]], ['Mattia Mustacchio', [23, 'Vicenza']],
  ['Ciro Immobile', [24, 'Grosseto']], ['Luigi Alberto Scaglia', [24]],
  ['Milan Djuric', [24, 'Crotone']], ['Gianluigi Bianco', [24, 'Frosinone']],
  ['Aiman Napoli', [25]], ['Nicola Canzian', [25]], ['Raffaele Alcibiade', [25]],
  ['Dominic Adiyiah', [25]], ['Kelvin Matute', [25]],
]);
const otherLeagues = new Map([
  ['Aiman Napoli', 'Hellas Verona'], ['Nicola Canzian', 'Pergocrema'], ['Raffaele Alcibiade', 'Gubbio'],
  ['Riccardo Bocalon', 'Viareggio'], ['Dominic Adiyiah', 'Partizan'], ['Luigi Alberto Scaglia', 'Cremonese'],
  ['Mattia Minesso', 'Fidelis Andria'],
]);
const claimSheet = facts('rights');
const roster = new Map(sheets.map(([club, , , , n, , y]) => [n, { club, born: Number(y) }]));
assert.equal(roster.size, sheets.length);
assert.equal(claimSheet.length, 152);
assert.equal(cm.ITALIAN_RIGHTS_2010.length, claimSheet.length);
const restrictions = new Map();
for (const [club, name, born, status, other, evidence] of claimSheet) {
  assert.deepEqual(roster.get(name), { club, born: Number(born) });
  assert.ok(!restrictions.has(name) && evidence.trim() && other !== club);
  const row = cm.ITALIAN_RIGHTS_2010.find(r => r[1] === name);
  const day = /2011-01-(\d+) winter/.exec(evidence)?.[1];
  const expected = [club, name, Number(born), status, other];
  if (day) expected.push(Number(day));
  const next = events.get(name)?.[1] ?? otherLeagues.get(name);
  if (next) {
    assert.ok(evidence.includes('loan to ' + next));
    expected.push(next);
  }
  assert.deepEqual(row, expected);
  restrictions.set(name, row);
}
for (const name of links.keys()) assert.ok(restrictions.has(name), name);

const eligible = Array.from({ length: 43 }, (_, i) => {
  const sheet = new Map();
  for (const [name, player] of roster) {
    const cutoff = events.get(name);
    const club = cutoff && i + 1 >= cutoff[0] ? cutoff[1] : player.club;
    if (club) sheet.set(name, club);
  }
  return sheet;
});
function checkEligible(game, round) {
  for (const side of ['home', 'away']) {
    const played = [...game[side + 'XI'], ...game[side + 'Changes'].map(g => g.on)];
    for (const name of played) assert.equal(eligible[round - 1].get(name), game[side], name + ' round ' + round);
  }
}

const keys = new Map();
const visits = new Set();
for (const [i, expected] of eligible.entries()) {
  const actual = new Map();
  for (const [club] of clubs) {
    const players = cm.italianSquad2010(club, 7, i + 1);
    assert.ok(players.length >= 18 && players.filter(p => p.p === 'GK').length >= 2);
    for (const player of players) {
      const { n, worldRosterKey, p, r, a, v, role, loan } = player;
      const row = roster.get(n);
      assert.ok(!actual.has(n));
      assert.deepEqual(JSON.parse(worldRosterKey), ['era2010', row.club, n, p, row.born + 1, 0]);
      assert.ok(a === 2009 - row.born && v >= 0.2 && Number.isFinite(v) && r >= 45 && r <= 86);
      const identity = [worldRosterKey, p, r, a, v, role];
      if (keys.has(n)) assert.deepEqual(keys.get(n), identity);
      keys.set(n, identity);
      actual.set(n, club);
      const claim = restrictions.get(n);
      assert.equal(player.registration, claim?.[3] ?? 'unlisted');
      if (claim && ['loan', 'jointLoan'].includes(claim[3])) {
        assert.equal(loan.from, claim[4]);
        visits.add([worldRosterKey, club, loan.from, loan.end].join('|'));
      } else assert.equal(loan, undefined);
    }
  }
  assert.deepEqual(actual, expected);
}
const returns = cm.italianLoanReturns2010(7);
const external = returns.filter(row => otherLeagues.get(JSON.parse(row.key)[2]) === row.from);
assert.equal(external.length, 7);
assert.equal(returns.length - external.length, 89);
for (const row of returns) {
  if (external.includes(row)) {
    assert.equal(row.date, '2011-06-30');
    assert.ok(returns.some(first => first.key === row.key && first.to === row.to && first.date.startsWith('2011-01')));
  } else assert.ok(visits.delete([row.key, row.from, row.to, row.date].join('|')));
}
assert.equal(visits.size, 0);
console.log('43 squad checks,', keys.size, 'players,', returns.length, 'loan spells and', eligible[42].size, 'playoff registrations');

let matches = 0, playoffLegs = 0, goals = 0, changes = 0, minutes = 0;
function audit(teams, games) {
  const players = new Map(teams.map(t => [t.club, new Map(t.players.map(p =>
    [p.name, { role: p.role, starts: 0, subApps: 0, minutes: 0, goals: 0 }]))]));
  for (const game of games) {
    for (const side of ['home', 'away']) {
      const club = game[side], squad = players.get(club);
      const xi = new Set(game[side + 'XI']);
      const subs = game[side + 'Changes'];
      assert.equal(xi.size, 11);
      assert.equal([...xi].filter(n => squad.get(n).role === 'GK').length, 1);
      assert.ok(subs.length <= 3);
      const active = new Set(xi);
      for (const name of xi) {
        const p = squad.get(name);
        p.starts++;
        p.minutes += 90;
      }
      const scored = game.goals.filter(g => g.club === club);
      assert.equal(scored.length, side === 'home' ? game.hg : game.ag);
      for (const change of subs) {
        const { out, on, minute } = change;
        assert.ok(active.delete(out) && !active.has(on) && !xi.has(on));
        assert.ok(minute > 0 && minute < 90);
        active.add(on);
        squad.get(out).minutes -= 90 - minute;
        squad.get(on).minutes += 90 - minute;
        squad.get(on).subApps++;
        changes++;
      }
      for (const g of scored) {
        assert.ok(g.minute >= 1 && g.minute <= 90);
        assert.ok(xi.has(g.name) || subs.some(c => c.on === g.name && c.minute < g.minute));
        assert.ok(!subs.some(c => c.out === g.name && c.minute < g.minute));
        squad.get(g.name).goals++;
        goals++;
      }
    }
    assert.equal(game.goals.length, game.hg + game.ag);
  }
  let played = 0;
  for (const t of teams) for (const p of t.players) {
    const ledger = players.get(t.club).get(p.name);
    for (const stat of ['starts', 'minutes', 'subApps', 'goals']) assert.equal(ledger[stat], p[stat]);
    played += p.minutes;
  }
  assert.equal(played, games.length * 22 * 90);
  minutes += played;
}

const champions = new Set();
let home = 0, away = 0, draws = 0, first = 0, bottom = 0, direct = 0, survival = 0;
const count = 128;
for (let seed = 0; seed < count; seed++) {
  const season = cm.italianDivision2010(seed, 42);
  const finish = cm.italianSecondFinish2010(seed);
  assert.deepEqual(finish.field, season.field);
  assert.ok(cm.completeLeagueFinish(finish.field, 22));
  assert.equal(season.reports.length, 42);
  for (const [index, round] of season.reports.entries()) {
    assert.equal(round.length, 11);
    assert.equal(new Set(round.flatMap(g => [g.home, g.away])).size, 22);
    for (const g of round) {
      assert.deepEqual(season.field.results[g.home + '|' + g.away], [g.hg, g.ag]);
      checkEligible(g, index + 1);
      matches++;
      home += g.hg;
      away += g.ag;
      draws += Number(g.hg === g.ag);
    }
  }
  audit(season.teams, season.reports.flat());
  const legs = Object.values(finish.ties).flat();
  for (const leg of legs) checkEligible(leg, 43);
  audit(finish.playoffTeams, legs);
  playoffLegs += legs.length;
  const table = finish.field.table;
  champions.add(table[0].club);
  first += table[0].pts;
  bottom += table[21].pts;
  const promotion = table[2].pts - table[3].pts < 10;
  const playout = table[17].pts - table[18].pts < 4;
  assert.equal(legs.length, 6 * Number(promotion) + 2 * Number(playout));
  direct += Number(!promotion);
  survival += Number(playout);
}
assert.ok(direct && direct < count && survival && survival < count);
assert.ok(champions.size >= 5);
for (const [total, lo, hi] of [[home, 611, 693], [away, 450, 510], [first, 75, 94], [bottom, 23, 36]]) {
  assert.ok(total / count >= lo && total / count <= hi);
}
assert.ok(Math.abs(draws / count - 569 / 4) < 10);
console.log(JSON.stringify({ count, matches, playoffLegs, goals, changes, minutes, direct, survival,
  champions: champions.size, home: home / count, away: away / count, draws: draws / count,
  first: first / count, bottom: bottom / count }));

if (process.argv.includes('--careers')) {
  const { career } = cm;
  await cm.ensureAllEraRosters();
  let reloads = 0, relegated = 0;
  const reopen = s => {
    assert.ok(career.saveCareer(s));
    const loaded = career.loadCareer();
    assert.ok(loaded);
    for (const k of ['season', 'worldSeed', 'clubName', 'budget', 'week', 'table', 'pairResults']) {
      assert.deepEqual(loaded[k], s[k]);
    }
    reloads++;
    return loaded;
  };
  for (const club of ['Brescia', 'AC Milan', 'Cesena', 'Lecce', 'Bari', 'Bologna', 'Napoli', 'Sampdoria']) {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = cm.keyedRng('italian-first|' + club);
    cm.saveFence.release(career.SAVE_KEY);
    globalThis.localStorage.clear();
    // This controls the fixed-field edition. Below we also apply the
    // linked rules to the very same scores, contracts and playoff draw.
    const legacy = { ...cm.CAREER_RULES, historicalItalianPyramid: undefined };
    let s = cm.turnOnNoSack(career.startCareer(club, 'era2010', undefined, undefined, undefined, undefined, legacy));
    let finished = false;
    for (let i = 0; i < 160; i++) {
      const turn = career.playNextEntry(s, { skipHalftime: true });
      s = turn.state;
      if (turn.kind === 'seasonOver') {
        finished = true;
        break;
      }
      if (i % 12 === 0) s = reopen(s);
    }
    assert.ok(finished);
    function exchange(state) {
      const league = career.careerLeagueOf(state);
      assert.equal(league.id, 'seriea2010');
      const field = { clubs: league.clubs, table: state.table, season: state.season, results: state.pairResults[league.id] };
      assert.ok(cm.completeLeagueFinish(field, 20));
      const old = JSON.stringify(state);
      const next = cm.italianOpeningExchange2010(field, state.worldSeed);
      assert.ok(next);
      assert.equal(JSON.stringify(state), old);
      return next;
    }
    const next = exchange(s);
    const loaded = reopen(s);
    assert.deepEqual(exchange(loaded), next);
    assert.deepEqual(next.returns, returns);
    const { changes } = next;
    assert.equal(new Set([...changes.top, ...changes.retainedSecond, ...changes.out]).size, 42);
    assert.equal(changes.top.length, 20);
    assert.equal(changes.retainedSecond.length, 18);
    const { state: review, summary } = career.finishSeason(loaded);
    assert.equal(changes.down.includes(club), summary.position > 17);
    assert.equal(summary.fate, undefined);
    const promoted = cm.italianFirstSummer2011(changes);
    assert.ok(promoted);
    assert.equal(new Set([...promoted.top, ...promoted.second]).size, 42);
    const opening = career.startNextSeason(review);
    assert.equal(opening.season, 2);
    assert.equal(opening.clubName, club);
    // Keep the real saved competition as the control. The second division
    // projection must be repeatable before it can be offered to a new save.
    assert.equal(career.careerLeagueOf(opening).id, 'seriea2010');
    const before = JSON.stringify(opening);
    const candidate = cm.italianIntake2011(opening, changes, '2011-10-01');
    assert.ok(candidate);
    assert.deepEqual(candidate.top, promoted.top);
    assert.deepEqual(candidate.second, promoted.second);
    const rows = candidate.clubs.flatMap(c => c.rows);
    assert.equal(rows.length, 91);
    assert.equal(new Set(rows.map(r => r.id)).size, 91);
    assert.ok(rows.every(r => !r.player || r.status === 'registered'));
    assert.equal(JSON.stringify(opening), before);
    const savedOpening = reopen(opening);
    const checked = cm.italianIntake2011(savedOpening, changes, '2011-10-01');
    assert.deepEqual(checked, candidate);
    const entries = cm.readWorldRoster(savedOpening).records;
    const returning = checked.clubs.flatMap(c => c.rows).filter(r => r.origin);
    assert.equal(returning.length, 15);
    for (const row of returning) {
      const active = entries.filter(e => e.origin.name === row.name && e.origin.birthYear === row.born + 1);
      assert.ok(active.length <= 1, row.name);
      assert.equal(row.key, active[0]?.key);
      assert.equal(row.owner, active[0]?.owner);
      if (row.status === 'registered') {
        assert.equal(active[0].year, 2011);
        assert.equal(active[0].status, 'owned');
        assert.deepEqual(row.player, active[0].player);
      } else {
        assert.equal(row.player, undefined);
      }
      const atClub = savedOpening.squad.filter(p => p.name === row.name && 2011 - p.age === row.born + 1);
      const outgoing = (savedOpening.loanedOut ?? []).filter(p => p.player.name === row.name);
      const free = (savedOpening.freeAgents ?? []).filter(p => p.name === row.name);
      assert.ok(atClub.length + outgoing.length + free.length <= 1, row.name);
      if (atClub.length || outgoing.length || free.length) assert.equal(row.player, undefined);
      if (club === 'Brescia' && row.id === 125003) {
        assert.equal(row.status, 'released');
        assert.equal(free.length, 1);
        assert.equal(free[0].worldRosterKey, row.key);
        console.log('Brescia kept Mareco in the free agent pool after reload');
      }
    }
    for (const [name, owner] of [['Gabriele Paonessa', 'Parma'], ["Marco D'Alessandro", 'Roma'], ['Panagiotis Tachtsidis', 'Genoa']]) {
      assert.equal(returning.find(r => r.name === name)?.owner, owner);
    }
    const linked = { ...review, historicalItalianPyramid: 1 };
    const playing = reopen(career.startNextSeason(linked));
    assert.equal(playing.season, 2);
    assert.equal(career.careerLeagueOf(playing).id, changes.down.includes(club) ? 'serieb2010' : 'seriea2010');
    assert.deepEqual(playing.leagueOverrides.seriea2010, promoted.top);
    assert.deepEqual(playing.leagueOverrides.serieb2010, promoted.second);
    if (changes.down.includes(club)) relegated++;
    console.log(club, summary.position, 'up', changes.up.join(', '), 'down', changes.down.join(', '));
  }
  assert.ok(relegated > 0 && relegated < 8);
  console.log('Eight first seasons, reloads', reloads, 'proposed relegations', relegated);
  console.log('Eight second-year controls and proposed intakes replayed');
}
