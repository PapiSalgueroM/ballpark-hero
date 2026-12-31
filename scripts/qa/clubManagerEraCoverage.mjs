// Run from the repository root with node scripts/qa/clubManagerEraCoverage.mjs.
// Separate dated player records from generated matchday cover. A playable
// eleven alone cannot establish that a recorded historical team is complete.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { ensureAllEraRosters, eraRostersRaw, eraRosters } from './src/lib/clubManagerEras';
    export { ERA_LEAGUES, startCareer, oppRosterFor, FORMATIONS, heldPositions, isAvailable, autoPickXI, pickTacticsXI } from './src/lib/clubManager';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await game.ensureAllEraRosters();
const roles = ['GK', 'CB'];
// Reproduce the original edition before measuring the current one.
const legacyMissing = {
  2005: ['Wigan Athletic', 'Osasuna', 'Cagliari', 'Livorno', 'Duisburg'],
  2010: ['Hércules', 'Lecce'],
  2015: ['Atalanta', 'Hellas Verona', 'Montpellier'],
  2020: ['Sheffield United', 'Celta Vigo', 'Granada', 'Parma', 'Augsburg'],
};
const unavailable = (rows, role) => !rows.some(p => p.p === role);
const identity = rows => rows.map(p => [p.n, p.p]).sort(([a], [b]) => a.localeCompare(b, 'en'));
// Independent maximum matching. Count a player once, even when his
// recorded positions qualify him for several slots. Don't treat a
// simulated academy graduate as a documented 2005 starter.
function availableRoles(squad, formation) {
  const players = squad.filter(game.isAvailable);
  const assignment = new Map();
  const fit = (p, slot) => game.heldPositions(p).some(pos => slot.allowed.includes(pos));
  function fill(slot, seen) {
    for (const p of players) {
      if (seen.has(p.id) || !fit(p, slot)) continue;
      seen.add(p.id);
      if (!assignment.has(p.id) || fill(assignment.get(p.id), seen)) {
        assignment.set(p.id, slot);
        return true;
      }
    }
    return false;
  }
  for (const slot of formation.slots) fill(slot, new Set());
  return assignment.size;
}

// With --all-clubs --lineups --role-gaps, find positions worth researching.
// Remove a slot and match all ten remaining slots to distinct recorded
// players. Never add a player or change a role in the simulated save.
function missingRoles(recorded) {
  const count = new Map();
  for (const formation of game.FORMATIONS) {
    const possible = new Set();
    for (const [index, slot] of formation.slots.entries()) {
      const rest = formation.slots.filter((_, i) => i !== index);
      if (availableRoles(recorded, { slots: rest }) === 10) {
        for (const position of slot.allowed) possible.add(position);
      }
    }
    for (const position of possible) count.set(position, (count.get(position) ?? 0) + 1);
  }
  assert.ok(count.size > 0);
  return Object.fromEntries([...count].sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'en')));
}

function measureLineup(state, audit) {
  const eligible = state.squad.filter(game.isAvailable);
  const recorded = eligible.filter(p => !p.generated && !p.isYouth);
  const best = Math.max(...game.FORMATIONS.map(f => availableRoles(recorded, f)));
  audit.byRoles[best] = (audit.byRoles[best] ?? 0) + 1;
  if (best < 11) audit.incomplete.push([state.clubName, best]);
  if (best === 10 && process.argv.includes('--role-gaps')) {
    console.log('Missing role', state.startYear, state.clubName, JSON.stringify(missingRoles(recorded)));
  }
  for (const formation of game.FORMATIONS) {
    const bestFit = availableRoles(eligible, formation);
    const ids = game.autoPickXI(state.squad, formation, true);
    assert.equal(ids.length, 11);
    assert.equal(new Set(ids).size, 11);
    const natural = ids.filter((id, i) => {
      const selected = eligible.find(p => p.id === id);
      assert.ok(selected);
      return game.heldPositions(selected).some(pos => formation.slots[i].allowed.includes(pos));
    }).length;
    assert.ok(natural <= bestFit);
    audit.combinations++;
    for (const fresh of [true, false]) {
      const picks = game.pickTacticsXI(state.squad, formation, fresh);
      const previous = fresh ? ids : game.autoPickXI(state.squad, formation);
      assert.deepEqual(game.pickTacticsXI(state.squad, formation, fresh), picks);
      assert.equal(new Set(picks).size, 11);
      const fitted = list => list.filter((id, i) => {
        const p = eligible.find(player => player.id === id);
        assert.ok(p);
        return game.heldPositions(p).some(pos => formation.slots[i].allowed.includes(pos));
      }).length;
      if (bestFit === 11) assert.equal(fitted(picks), 11, state.clubName + ' ' + formation.name);
      if (bestFit < 11 || fitted(previous) === 11) assert.deepEqual(picks, previous);
      else if (fresh) audit.fresh++;
      else audit.ordinary++;
    }
    if (bestFit === 11) {
      audit.complete++;
      if (natural < bestFit) {
        audit.missed++;
        audit.first ??= [state.clubName, formation.name, natural];
      }
    }
  }
}

// Hold the same club seeds on both sides of the Cádiz window. A loan
// can improve the borrower while costing the parent some formations.
// Keep the edition numbers explicit so later windows remain independent.
function windowComparison(clubs, editions, year = 2005) {
  // Each club has its own seed. Keep the caller's stream intact for older
  // transfer scenarios, including the Courtois move in September 2015.
  const previousRandom = Math.random;
  try {
    const differences = [];
    const totals = [0, 0];
    const recordedTotals = [0, 0];
    const incomplete = [0, 0];
    for (const club of clubs) {
      const counts = editions.map((historicalRoster, index) => {
        Math.random = game.keyedRng('opening cover|' + year + '|' + club);
        const state = game.startCareer(club, 'era' + year, undefined, undefined, undefined, undefined, {
          historicalRoster, historicalTransferCover: 1, historicalMatchdayCover: 1,
          marketFit: true, inSeasonRatings: true,
        });
        assert.equal(state.historicalRoster, historicalRoster);
        const count = squad => game.FORMATIONS.filter(f => availableRoles(squad, f) === 11).length;
        const all = count(state.squad);
        const recorded = count(state.squad.filter(p => !p.generated && !p.isYouth));
        totals[index] += all;
        recordedTotals[index] += recorded;
        if (!recorded) incomplete[index]++;
        return [all, recorded];
      });
      if (counts[0].some((n, i) => n !== counts[1][i])) differences.push([club, ...counts]);
    }
    return { differences, totals, recordedTotals, incomplete };
  } finally {
    Math.random = previousRandom;
  }
}

function checkCadizWindow(clubs) {
  const { differences, totals, recordedTotals } = windowComparison(clubs, [20050903, 20050904]);
  assert.deepEqual(differences.sort(), [
    ['Cádiz', [15, 0], [17, 17]],
    ['Real Betis', [15, 15], [10, 10]],
  ]);
  console.log('2005 before and after Cádiz', { totals, recordedTotals });
}

function checkNancyWindow(clubs) {
  const { differences, totals, recordedTotals } = windowComparison(clubs, [20050904, 20050905]);
  // The old academy wingers filled two shapes the real squad cannot.
  assert.deepEqual(differences, [['Nancy', [15, 0], [13, 13]]]);
  assert.deepEqual(totals, [1054, 1052]);
  assert.deepEqual(recordedTotals, [801, 814]);
  console.log('2005 before and after Nancy', { totals, recordedTotals });
}

function checkAlavesWindow(clubs) {
  const { differences, totals, recordedTotals } = windowComparison(clubs, [20050905, 20050906]);
  assert.deepEqual(differences, [['Alavés', [15, 0], [15, 15]]]);
  assert.deepEqual(totals, [1052, 1052]);
  assert.deepEqual(recordedTotals, [814, 829]);
  console.log('2005 before and after Alavés', { totals, recordedTotals });
}

const original = Math.random;
try {
  for (const year of [2005, 2010, 2015, 2020]) {
    const era = 'era' + year;
    const source = game.eraRostersRaw(era);
    const rated = game.eraRosters(era);
    const clubs = game.ERA_LEAGUES[era].flatMap(l => l.clubs);
    assert.equal(clubs.length, 98);
    assert.deepEqual([...clubs].sort(), Object.keys(source).sort());
    Math.random = game.keyedRng('coverage|' + year);
    const open = opts => clubs.slice(0, 2).map(name => game.startCareer(name, era,
      undefined, undefined, undefined, undefined, { historicalMatchdayCover: 1, ...opts }));
    const careers = open();
    const log = { year, clubs: clubs.length, records: 0, source: { GK: [], CB: [] }, opponent: { GK: [], CB: [] } };
    for (const name of clubs) {
      const raw = source[name];
      log.records += raw.length;
      assert.deepEqual(identity(rated[name]), identity(raw), name + ' position changed during rating adjustment');
      const career = careers.find(s => s.clubName !== name);
      const projected = game.oppRosterFor(career, name);
      const outfield = projected.filter(p => p.p !== 'GK');
      assert.ok(new Set(outfield.map(p => p.n)).size >= 10, name + ' lacks ten outfield players');
      for (const role of roles) {
        if (unavailable(raw, role)) log.source[role].push(name);
        if (unavailable(projected, role)) log.opponent[role].push(name);
      }
      if (year === 2020 && name === 'Sheffield United') {
        assert.deepEqual(identity(projected), identity(raw));
        console.log('Sheffield United at opening', projected.length, 'players,',
          projected.filter(p => p.p === 'CB').length, 'centre-backs');
      }
    }
    if (year === 2020) {
      const updated = open({ roster2020: 1 });
      const missing = [];
      for (const name of clubs) {
        const rows = game.oppRosterFor(updated.find(c => c.clubName !== name), name);
        assert.ok(!unavailable(rows, 'GK'), name);
        if (unavailable(rows, 'CB')) missing.push(name);
        if (name === 'Sheffield United') {
          assert.equal(rows.length, 25);
          assert.equal(rows.filter(p => p.p === 'CB').length, 5);
          assert.deepEqual(identity(rows), identity(game.eraRosters(era, 1)[name]));
        }
      }
      assert.deepEqual(missing, log.opponent.CB.filter(name => name !== 'Sheffield United'));
      console.log('Updated 2020 opponents missing a recorded centre-back', missing);
    }
    assert.deepEqual(log.opponent.CB, legacyMissing[year]);
    {
      const latest = open({ latestRosters: true });
      if (year === 2005) {
        const previous = game.eraRosters(era, 200509);
        const short = clubs.filter(name => unavailable(previous[name], 'GK')
          || previous[name].filter(p => p.p === 'CB').length < 2);
        assert.deepEqual(short.sort(), ["AC Ajaccio","Alavés","Ascoli","Celta Vigo","Chievo Verona","Cádiz","Empoli","Getafe","Köln","Lazio","Le Mans","Lecce","Málaga","Nancy","Nürnberg","Parma","Racing Santander","Reggina","Sampdoria","Treviso","Troyes","Zaragoza"]);
        const beforeTroyes = open({ historicalRoster: 20050902, historicalTransferCover: 1 });
        assert.equal(beforeTroyes[0].historicalRoster, 20050902);
        const beforeCadiz = open({ historicalRoster: 20050903, historicalTransferCover: 1 });
        assert.equal(beforeCadiz[0].historicalRoster, 20050903);
        const beforeNancy = open({ historicalRoster: 20050904, historicalTransferCover: 1 });
        assert.equal(beforeNancy[0].historicalRoster, 20050904);
        const beforeAlaves = open({ historicalRoster: 20050905, historicalTransferCover: 1 });
        assert.equal(beforeAlaves[0].historicalRoster, 20050905);
        const beforeTreviso = open({ historicalRoster: 20050906, historicalTransferCover: 1 });
        assert.equal(beforeTreviso[0].historicalRoster, 20050906);
        const beforeKaiserslautern = open({ historicalRoster: 20050907, historicalTransferCover: 1 });
        assert.equal(beforeKaiserslautern[0].historicalRoster, 20050907);
        const beforeWestHam = open({ historicalRoster: 20050908, historicalTransferCover: 1 });
        assert.equal(beforeWestHam[0].historicalRoster, 20050908);
        const beforeGetafe = open({ historicalRoster: 20050909, historicalTransferCover: 1 });
        assert.equal(beforeGetafe[0].historicalRoster, 20050909);
        const beforeRacing = open({ historicalRoster: 20050910, historicalTransferCover: 1 });
        assert.equal(beforeRacing[0].historicalRoster, 20050910);
        const beforeAscoli = open({ historicalRoster: 20050911, historicalTransferCover: 1 });
        assert.equal(beforeAscoli[0].historicalRoster, 20050911);
        const beforeEmpoli = open({ historicalRoster: 20050912, historicalTransferCover: 1 });
        assert.equal(beforeEmpoli[0].historicalRoster, 20050912);
        const beforeBayer = open({ historicalRoster: 20050913, historicalTransferCover: 1 });
        assert.equal(beforeBayer[0].historicalRoster, 20050913);
        const beforeMessina = open({ historicalRoster: 20050914, historicalTransferCover: 1 });
        assert.equal(beforeMessina[0].historicalRoster, 20050914);
        const beforeSiena = open({ historicalRoster: 20050915, historicalTransferCover: 1 });
        assert.equal(beforeSiena[0].historicalRoster, 20050915);
        const beforeItaly = open({ historicalRoster: 20050916, historicalTransferCover: 1 });
        assert.equal(beforeItaly[0].historicalRoster, 20050916);
        const beforeBundesliga = open({ historicalRoster: 20050917, historicalTransferCover: 1 });
        assert.equal(beforeBundesliga[0].historicalRoster, 20050917);
        const beforeFrance = open({ historicalRoster: 20050918, historicalTransferCover: 1 });
        assert.equal(beforeFrance[0].historicalRoster, 20050918);
        assert.equal(latest[0].historicalRoster, 20050919);
        for (const [club, old, count] of [['AC Ajaccio', 14, 28], ['Le Mans', 11, 27]]) {
          const recorded = state => game.oppRosterFor(state, club).filter(p => !p.g);
          assert.equal(recorded(beforeFrance[0]).length, old);
          assert.equal(recorded(latest[0]).length, count);
        }
        for (const [club, old, count] of [['Wolfsburg', 16, 25], ['Hertha BSC', 25, 29]]) {
          const recorded = state => game.oppRosterFor(state, club).filter(p => !p.g);
          assert.equal(recorded(beforeBundesliga[0]).length, old);
          assert.equal(recorded(beforeFrance[0]).length, count);
          assert.ok(recorded(beforeFrance[0]).every(p => p.n !== 'Christopher Lamprecht'));
          assert.equal(recorded(latest[0]).length, count);
          assert.ok(recorded(latest[0]).every(p => p.n !== 'Christopher Lamprecht'));
        }
        for (const [club, count] of [['Cagliari', 24], ['Livorno', 27]]) {
          const recorded = state => game.oppRosterFor(state, club).filter(p => !p.g);
          assert.equal(recorded(beforeItaly[0]).length, 13);
          assert.equal(recorded(beforeBundesliga[0]).length, count);
          assert.equal(recorded(latest[0]).length, count);
        }
        const siena = state => game.oppRosterFor(state, 'Siena').filter(p => !p.g);
        assert.equal(siena(beforeSiena[0]).length, 15);
        assert.equal(siena(beforeItaly[0]).length, 26);
        assert.equal(siena(latest[0]).length, 26);
        assert.ok(siena(latest[0]).every(p => p.n !== 'Jonathan Bachini'));
        const messina = state => game.oppRosterFor(state, 'Messina').filter(p => !p.g);
        assert.equal(messina(beforeMessina[0]).length, 13);
        assert.equal(messina(beforeSiena[0]).length, 26);
        assert.equal(messina(latest[0]).length, 26);
        const bayer = state => game.oppRosterFor(state, 'Bayer Leverkusen').filter(p => !p.g);
        assert.equal(bayer(beforeBayer[0]).length, 17);
        assert.equal(bayer(latest[0]).length, 24);
        const empoli = state => game.oppRosterFor(state, 'Empoli').filter(p => !p.g);
        assert.equal(empoli(beforeEmpoli[0]).length, 13);
        assert.equal(empoli(latest[0]).length, 23);
        const ascoli = state => game.oppRosterFor(state, 'Ascoli').filter(p => !p.g);
        assert.equal(ascoli(beforeAscoli[0]).length, 12);
        assert.equal(ascoli(latest[0]).length, 28);
        assert.ok(!ascoli(latest[0]).some(p => p.n === 'Abel Aguilar'));
        const racing = state => game.oppRosterFor(state, 'Racing Santander').filter(p => !p.g);
        assert.equal(racing(beforeRacing[0]).length, 14);
        assert.equal(racing(latest[0]).length, 22);
        const getafe05 = state => game.oppRosterFor(state, 'Getafe').filter(p => !p.g);
        assert.equal(getafe05(beforeGetafe[0]).length, 14);
        assert.equal(getafe05(beforeRacing[0]).length, 23);
        assert.equal(getafe05(latest[0]).length, 23);
        const westHam = state => game.oppRosterFor(state, 'West Ham').filter(p => !p.g);
        assert.equal(westHam(beforeWestHam[0]).length, 12);
        assert.equal(westHam(beforeGetafe[0]).length, 30);
        assert.equal(westHam(latest[0]).length, 30);
        const fck = state => game.oppRosterFor(state, 'Kaiserslautern').filter(p => !p.g);
        assert.equal(fck(beforeKaiserslautern[0]).length, 15);
        assert.equal(fck(beforeWestHam[0]).length, 27);
        assert.equal(fck(latest[0]).length, 27);
        const treviso = state => game.oppRosterFor(state, 'Treviso').filter(p => !p.g);
        assert.equal(treviso(beforeTreviso[0]).length, 9);
        assert.equal(treviso(beforeKaiserslautern[0]).length, 28);
        assert.equal(treviso(latest[0]).length, 28);
        const count = state => game.oppRosterFor(state, 'Troyes').filter(p => !p.g).length;
        assert.equal(count(beforeTroyes[0]), 7);
        assert.equal(count(beforeCadiz[0]), 13);
        assert.equal(count(latest[0]), 13);
        const cadiz = state => game.oppRosterFor(state, 'Cádiz').filter(p => !p.g);
        assert.equal(cadiz(beforeCadiz[0]).length, 4);
        assert.equal(count(beforeNancy[0]), 13);
        assert.equal(cadiz(beforeNancy[0]).length, 18);
        assert.equal(cadiz(latest[0]).length, 18);
        const nancy = state => game.oppRosterFor(state, 'Nancy').filter(p => !p.g);
        assert.equal(nancy(beforeNancy[0]).length, 6);
        assert.equal(nancy(beforeAlaves[0]).length, 20);
        assert.equal(nancy(latest[0]).length, 20);
        const alaves = state => game.oppRosterFor(state, 'Alavés').filter(p => !p.g);
        assert.equal(alaves(beforeAlaves[0]).length, 9);
        assert.equal(alaves(latest[0]).length, 26);
        assert.ok(cadiz(beforeCadiz[0]).some(p => p.n === 'Fredi Lobeiras'));
        assert.ok(!cadiz(latest[0]).some(p => p.n === 'Fredi Lobeiras'));
      }
      if (year === 2010) {
        const brescia = windowComparison(clubs, [20100902, 20100903], 2010);
        console.log('2010 before and after Brescia', JSON.stringify(brescia));
        assert.deepEqual(brescia.differences, [['Brescia', [15, 0], [17, 17]]]);
        assert.deepEqual(brescia.totals, [865, 867]);
        assert.deepEqual(brescia.recordedTotals, [693, 710]);
        const cesena = windowComparison(clubs, [20100903, 20100904], 2010);
        console.log('2010 before and after Cesena', JSON.stringify(cesena));
        assert.deepEqual(cesena.differences, [['Cesena', [13, 0], [17, 17]]]);
        assert.deepEqual(cesena.totals, [867, 871]);
        assert.deepEqual(cesena.recordedTotals, [710, 727]);
        const blackpool = windowComparison(clubs, [20100904, 20100905], 2010);
        console.log('2010 before and after Blackpool', JSON.stringify(blackpool));
        assert.deepEqual(blackpool.differences, [['Blackpool', [15, 0], [17, 17]]]);
        assert.deepEqual(blackpool.totals, [871, 873]);
        assert.deepEqual(blackpool.recordedTotals, [727, 744]);
        const sunderland = windowComparison(clubs, [20100905, 20100906], 2010);
        console.log('2010 before and after Sunderland', JSON.stringify(sunderland));
        assert.deepEqual(sunderland.differences, [['Sunderland', [0, 0], [17, 17]]]);
        assert.deepEqual(sunderland.totals, [873, 890]);
        assert.deepEqual(sunderland.recordedTotals, [744, 761]);
        const spain = windowComparison(clubs, [20100906, 20100907], 2010);
        console.log('2010 before and after Racing and Sporting', JSON.stringify(spain));
        assert.deepEqual(spain.differences, [
          ['Racing Santander', [14, 0], [17, 17]], ['Sporting Gijón', [15, 0], [17, 17]],
        ]);
        assert.deepEqual(spain.totals, [890, 895]);
        assert.deepEqual(spain.recordedTotals, [761, 795]);
        const italy = windowComparison(clubs, [20100907, 20100908], 2010);
        console.log('2010 before and after Udinese and Chievo', JSON.stringify(italy));
        assert.deepEqual(italy.differences, [
          ['Chelsea', [3, 3], [11, 11]], ['Málaga', [11, 2], [11, 6]], ['Udinese', [0, 0], [17, 17]],
          ['Chievo Verona', [3, 0], [17, 17]], ['Parma', [3, 0], [15, 15]],
        ]);
        assert.deepEqual(italy.totals, [895, 946]);
        assert.deepEqual(italy.recordedTotals, [795, 856]);
        const transfers = windowComparison(clubs, [20100908, 20100909], 2010);
        console.log('2010 before and after permanent moves', JSON.stringify(transfers));
        assert.deepEqual(transfers.differences, [
          ['Getafe', [11, 11], [15, 11]], ['Valencia', [8, 8], [15, 15]],
        ]);
        assert.deepEqual(transfers.totals, [946, 957]);
        assert.deepEqual(transfers.recordedTotals, [856, 863]);
        const bologna = windowComparison(clubs, [20100909, 20100910], 2010);
        console.log('2010 before and after Bologna', JSON.stringify(bologna));
        assert.deepEqual(bologna.differences, [['Bologna', [0, 0], [17, 17]]]);
        assert.deepEqual(bologna.totals, [957, 974]);
        assert.deepEqual(bologna.recordedTotals, [863, 880]);
        const bari = windowComparison(clubs, [20100910, 20100911], 2010);
        console.log('2010 before and after Bari', JSON.stringify(bari));
        assert.deepEqual(bari.differences, [['Bari', [15, 0], [17, 17]]]);
        assert.deepEqual(bari.totals, [974, 976]);
        assert.deepEqual(bari.recordedTotals, [880, 897]);
        const german = windowComparison(clubs, [20100911, 20100912], 2010);
        console.log('2010 before and after Bundesliga', JSON.stringify(german));
        assert.deepEqual(german.differences, [
          ['Hannover 96', [3, 0], [17, 17]], ['Mainz', [0, 0], [17, 17]], ['Nürnberg', [3, 0], [17, 17]],
          ['Köln', [0, 0], [17, 17]], ['St. Pauli', [3, 0], [17, 17]],
        ]);
        assert.deepEqual(german.totals, [976, 1052]);
        assert.deepEqual(german.recordedTotals, [897, 982]);
        const mainz = windowComparison(clubs, [20100912, 20100913], 2010);
        console.log('2010 before and after Mainz', JSON.stringify(mainz));
        assert.deepEqual(mainz.differences, []);
        assert.deepEqual(mainz.totals, [1052, 1052]);
        assert.deepEqual(mainz.recordedTotals, [982, 982]);
        const sochaux = windowComparison(clubs, [20100913, 20100914], 2010);
        console.log('2010 before and after Sochaux', JSON.stringify(sochaux));
        assert.deepEqual(sochaux.differences, [['Sochaux', [3, 0], [17, 17]]]);
        assert.deepEqual(sochaux.totals, [1052, 1066]);
        assert.deepEqual(sochaux.recordedTotals, [982, 999]);
        const toulouse = windowComparison(clubs, [20100914, 20100915], 2010);
        console.log('2010 before and after Toulouse', JSON.stringify(toulouse));
        assert.deepEqual(toulouse.differences, [['Toulouse', [8, 0], [17, 17]]]);
        assert.deepEqual(toulouse.totals, [1066, 1075]);
        assert.deepEqual(toulouse.recordedTotals, [999, 1016]);
        const promoted = windowComparison(clubs, [20100915, 20100916], 2010);
        console.log('2010 before and after Brest and Arles', JSON.stringify(promoted));
        assert.deepEqual(promoted.differences.sort(), [['Arles-Avignon', [8, 0], [17, 17]], ['Brest', [7, 0], [17, 17]]]);
        assert.deepEqual(promoted.totals, [1075, 1094]);
        assert.deepEqual(promoted.recordedTotals, [1016, 1050]);
        const beforeWindow = game.eraRosters(era, 201009);
        assert.deepEqual(clubs.filter(c => unavailable(beforeWindow[c], 'GK')), ['Cesena']);
        assert.deepEqual(clubs.filter(c => unavailable(beforeWindow[c], 'CB')).sort(),
          ['Arles-Avignon', 'Blackpool', 'Cesena', 'Levante']);
        assert.deepEqual(clubs.filter(c => beforeWindow[c].filter(p => p.p === 'CB').length === 1).sort(),
          ['Almería', 'Bari', 'Brescia', 'Caen', 'Lazio', 'Lorient', 'Nancy', 'Nice', 'Osasuna', 'St. Pauli', 'Valenciennes', 'Zaragoza']);
      }
      if (year === 2015) {
        const english = windowComparison(clubs, [20150903, 20150904], 2015);
        assert.deepEqual(english.differences, [['Arsenal', [3, 3], [17, 17]], ['West Brom', [15, 15], [17, 17]]]);
        assert.deepEqual(english.totals, [1008, 1024]);
        assert.deepEqual(english.recordedTotals, [720, 736]);
        console.log('2015 before and after English transfers', JSON.stringify(english));
        const french = windowComparison(clubs, [20150902, 20150903], 2015);
        assert.deepEqual(french.differences, [
          ['Angers', [8, 0], [17, 17]], ['Nantes', [15, 0], [17, 17]], ['GFC Ajaccio', [15, 0], [17, 17]],
        ]);
        assert.deepEqual(french.totals, [995, 1008]);
        assert.deepEqual(french.recordedTotals, [669, 720]);
        console.log('2015 before and after French clubs', JSON.stringify(french));
        // The original comparison followed the two raw starts and two
        // 20150903 starts. Recreate that sequence on its own stream. The
        // 20150904 pair consumes six fewer draws, enough to change the sale.
        const comparisonRandom = Math.random;
        let previous;
        try {
          Math.random = game.keyedRng('coverage|2015');
          open();
          const baseline = open({ historicalRoster: 20150903, historicalTransferCover: 1 });
          assert.ok(baseline.every(s => s.historicalRoster === 20150903));
          previous = open({ historicalRoster: 201509 });
        } finally {
          Math.random = comparisonRandom;
        }
        // This old seed transfers the only recorded keeper before kickoff.
        // Compare the pre-window squads separately from the actual move.
        assert.equal(previous[0].historicalTransferCover, undefined);
        assert.ok(previous[0].worldRoster.records.some(r => r.origin.name === 'Thibaut Courtois'
          && r.origin.club === 'Chelsea' && r.owner === 'Manchester City'));
        assert.ok(!game.oppRosterFor(previous[0], 'Chelsea').some(p => !p.g && p.p === 'GK'));
        const beforeWindow = game.eraRosters(era, 201509);
        const short = clubs.filter(name => {
          const rows = beforeWindow[name];
          return unavailable(rows, 'GK') || rows.filter(p => p.p === 'CB').length < 2;
        });
        assert.deepEqual(short.sort(), ["Angers","Bastia","Bologna","Bournemouth","Caen","Carpi","Chievo Verona","Crystal Palace","Darmstadt","Eibar","Eintracht Frankfurt","Frosinone","GFC Ajaccio","Getafe","Granada","Guingamp","Ingolstadt","Las Palmas","Levante","Lille","Monaco","Málaga","Nantes","Nice","Rayo Vallecano","Troyes","Watford"]);
      }
      if (year === 2020) {
        const earlier = open({ roster2020: 20201031 });
        const promoted = open({ roster2020: 2020103102 });
        for (const [team, keepers, central] of [['Cádiz', 2, 4], ['Crotone', 1, 6]]) {
          const recorded = worlds => game.oppRosterFor(worlds.find(c => c.clubName !== team), team).filter(p => !p.g);
          assert.ok(roles.every(role => unavailable(recorded(earlier), role)));
          assert.equal(recorded(promoted).filter(p => p.p === 'GK').length, keepers);
          assert.equal(recorded(promoted).filter(p => p.p === 'CB').length, central);
          assert.equal(recorded(latest).filter(p => p.p === 'GK').length, team === 'Crotone' ? 3 : keepers);
          assert.equal(recorded(latest).filter(p => p.p === 'CB').length, central);
        }
      }
      const gaps = { noRecordedKeeper: [], noRecordedCentre: [], singleRecordedCentre: [] };
      for (const name of clubs) {
        const rows = game.oppRosterFor(latest.find(c => c.clubName !== name), name);
        for (const role of roles) assert.ok(!unavailable(rows, role), name + ' lacks ' + role);
        const recorded = rows.filter(p => !p.g);
        const centre = recorded.filter(p => p.p === 'CB').length;
        if (unavailable(recorded, 'GK')) gaps.noRecordedKeeper.push(name);
        if (centre === 0) gaps.noRecordedCentre.push(name);
        if (centre === 1) gaps.singleRecordedCentre.push(name);
        if (legacyMissing[year].includes(name)) {
          assert.ok(centre >= 2, name + ' lost its recorded central pairing');
        }
      }
      if (year === 2005 || year === 2010 || year === 2015) assert.deepEqual(gaps, { noRecordedKeeper: [], noRecordedCentre: [], singleRecordedCentre: [] });
      if (year === 2020) {
        assert.deepEqual(gaps.noRecordedKeeper, []);
        assert.deepEqual(gaps.noRecordedCentre, []);
        assert.deepEqual(gaps.singleRecordedCentre, []);
        const january = open({ roster2020: 2020103109 });
        assert.deepEqual(clubs.filter(team => game.oppRosterFor(january.find(c => c.clubName !== team), team)
          .filter(p => !p.g && p.p === 'CB').length === 1), ["Verona","Genoa","Fiorentina","Cagliari","Stuttgart","Freiburg","Mainz","Arminia Bielefeld","Köln","Schalke 04","Lille","Lyon","Marseille","Rennes","Lens","Montpellier","Reims","Brest","Nantes","Nîmes","Dijon"]);
        const prior = open({ roster2020: 2020103103 });
        for (const [team, expected] of [['Aston Villa', 3], ['Burnley', 4]]) {
          const central = worlds => game.oppRosterFor(worlds.find(c => c.clubName !== team), team)
            .filter(p => !p.g && p.p === 'CB').length;
          assert.equal(central(prior), 1);
          assert.equal(central(latest), expected);
        }
      }
      console.log(year, 'current CB gaps', 0);
      console.log('Before generated cover', JSON.stringify({ year, ...gaps }));
    }
    if ((year === 2005 || year === 2010 || year === 2015 || year === 2020) && process.argv.includes('--all-clubs')) {
      let moves = 0;
      const audit = { combinations: 0, complete: 0, missed: 0, fresh: 0, ordinary: 0, byRoles: {}, incomplete: [] };
      for (const club of clubs) {
        Math.random = game.keyedRng('opening cover|' + year + '|' + club);
        const s = game.startCareer(club, era, undefined, undefined, undefined, undefined, {
          latestRosters: true, historicalMatchdayCover: 1, marketFit: true, inSeasonRatings: true,
        });
        assert.equal(s.clubName, club);
        assert.equal(s.historicalTransferCover, 1);
        moves += (s.transferLog ?? []).length;
        if (process.argv.includes('--lineups')) measureLineup(s, audit);
        for (const name of clubs) {
          const players = name === club
            ? s.squad.filter(p => !p.generated && !p.isYouth).map(p => p.position)
            : game.oppRosterFor(s, name).filter(p => !p.g).map(p => p.p);
          assert.ok(players.includes('GK'), [year, club, name, 'missing keeper'].join(' '));
          assert.ok(players.filter(p => p === 'CB').length >= 2, [year, club, name, 'missing central pair'].join(' '));
        }
      }
      if (process.argv.includes('--lineups')) {
        assert.equal(audit.missed, audit.fresh);
        console.log('Lineups', year, JSON.stringify(audit));
        if (year === 2005) {
          checkCadizWindow(clubs);
          checkNancyWindow(clubs);
          checkAlavesWindow(clubs);
          const treviso = windowComparison(clubs, [20050906, 20050907]);
          assert.deepEqual(treviso.differences, [['Treviso', [13, 0], [15, 15]]]);
          assert.deepEqual(treviso.totals, [1052, 1054]);
          assert.deepEqual(treviso.recordedTotals, [829, 844]);
          console.log('2005 before and after Treviso', treviso);
          const german = windowComparison(clubs, [20050907, 20050908]);
          assert.deepEqual(german.differences, [['Kaiserslautern', [10, 0], [17, 17]]]);
          assert.deepEqual(german.totals, [1054, 1061]);
          assert.deepEqual(german.recordedTotals, [844, 861]);
          console.log('2005 before and after Kaiserslautern', german);
          const london = windowComparison(clubs, [20050908, 20050909]);
          console.log('2005 before and after West Ham', JSON.stringify(london));
          assert.deepEqual(london.differences, [['West Ham', [13, 0], [17, 17]]]);
          assert.deepEqual(london.totals, [1061, 1065]);
          assert.deepEqual(london.recordedTotals, [861, 878]);
          const getafe05 = windowComparison(clubs, [20050909, 20050910]);
          console.log('2005 before and after Getafe', JSON.stringify(getafe05));
          assert.deepEqual(getafe05.differences, [['Getafe', [0, 0], [15, 15]]]);
          assert.deepEqual(getafe05.totals, [1065, 1080]);
          assert.deepEqual(getafe05.recordedTotals, [878, 893]);
          const racing = windowComparison(clubs, [20050910, 20050911]);
          console.log('2005 before and after Racing Santander', JSON.stringify(racing));
          assert.deepEqual(racing.differences, [['Racing Santander', [15, 0], [15, 15]]]);
          assert.deepEqual(racing.totals, [1080, 1080]);
          assert.deepEqual(racing.recordedTotals, [893, 908]);
          const ascoli05 = windowComparison(clubs, [20050911, 20050912]);
          console.log('2005 before and after Ascoli', JSON.stringify(ascoli05));
          assert.deepEqual(ascoli05.differences, [['Ascoli', [15, 0], [17, 17]]]);
          assert.deepEqual(ascoli05.totals, [1080, 1082]);
          assert.deepEqual(ascoli05.recordedTotals, [908, 925]);
          const empoli05 = windowComparison(clubs, [20050912, 20050913]);
          console.log('2005 before and after Empoli', JSON.stringify(empoli05));
          assert.deepEqual(empoli05.differences, [['Empoli', [3, 0], [17, 17]]]);
          assert.deepEqual(empoli05.totals, [1082, 1096]);
          assert.deepEqual(empoli05.recordedTotals, [925, 942]);
          const bayer05 = windowComparison(clubs, [20050913, 20050914]);
          console.log('2005 before and after Leverkusen', JSON.stringify(bayer05));
          assert.deepEqual(bayer05.differences, [['Bayer Leverkusen', [17, 0], [17, 17]]]);
          assert.deepEqual(bayer05.totals, [1096, 1096]);
          assert.deepEqual(bayer05.recordedTotals, [942, 959]);
          const messina05 = windowComparison(clubs, [20050914, 20050915]);
          console.log('2005 before and after Messina', JSON.stringify(messina05));
          assert.deepEqual(messina05.differences, [['Messina', [3, 0], [15, 15]]]);
          assert.deepEqual(messina05.totals, [1096, 1108]);
          assert.deepEqual(messina05.recordedTotals, [959, 974]);
          const siena05 = windowComparison(clubs, [20050915, 20050916]);
          console.log('2005 before and after Siena', JSON.stringify(siena05));
          assert.deepEqual(siena05.differences, [['Siena', [3, 0], [3, 3]]]);
          assert.deepEqual(siena05.totals, [1108, 1108]);
          assert.deepEqual(siena05.recordedTotals, [974, 977]);
          const italy05 = windowComparison(clubs, [20050916, 20050917]);
          console.log('2005 before and after Cagliari and Livorno', JSON.stringify(italy05));
          assert.deepEqual(italy05.differences, [['Cagliari', [3, 0], [3, 3]], ['Livorno', [3, 0], [15, 15]]]);
          assert.deepEqual(italy05.totals, [1108, 1120]);
          assert.deepEqual(italy05.recordedTotals, [977, 995]);
          const bundesliga05 = windowComparison(clubs, [20050917, 20050918]);
          console.log('2005 before and after Wolfsburg and Hertha', JSON.stringify(bundesliga05));
          assert.deepEqual(bundesliga05.differences, [['Hertha BSC', [0, 0], [15, 15]], ['Wolfsburg', [0, 0], [15, 15]]]);
          assert.deepEqual(bundesliga05.totals, [1120, 1150]);
          assert.deepEqual(bundesliga05.recordedTotals, [995, 1025]);
          const france05 = windowComparison(clubs, [20050918, 20050919]);
          console.log('2005 before and after Ajaccio and Le Mans', JSON.stringify(france05));
          assert.deepEqual(france05.differences, [['AC Ajaccio', [3, 0], [15, 15]], ['Le Mans', [15, 0], [17, 17]]]);
          assert.deepEqual(france05.totals, [1150, 1164]);
          assert.deepEqual(france05.recordedTotals, [1025, 1057]);
          assert.deepEqual(audit.incomplete, []);
        }
        if (year === 2010) assert.deepEqual(audit.incomplete, []);
        if (year === 2015) {
          const current = windowComparison(clubs, [20150904, 20150905], 2015);
          console.log('2015 before and after Darmstadt', JSON.stringify(current));
          assert.deepEqual(current.differences, [['Darmstadt', [0, 0], [17, 17]]]);
          assert.deepEqual(current.totals, [1024, 1041]);
          assert.deepEqual(current.recordedTotals, [736, 753]);
          assert.equal(current.incomplete[0], 29);
          assert.equal(current.incomplete[1], 28);
          const palmas = windowComparison(clubs, [20150905, 20150906], 2015);
          console.log('2015 before and after Las Palmas', JSON.stringify(palmas));
          assert.deepEqual(palmas.differences, [['Las Palmas', [3, 0], [17, 17]]]);
          assert.deepEqual(palmas.totals, [1041, 1055]);
          assert.deepEqual(palmas.recordedTotals, [753, 770]);
          assert.deepEqual(palmas.incomplete, [28, 27]);
          assert.equal(audit.incomplete.length, 27);
          assert.ok(!audit.incomplete.some(([club]) => club === 'Las Palmas'));
          assert.ok(!audit.incomplete.some(([club]) => club === 'Darmstadt'));
        }
      }
      assert.ok(moves > 0);
      console.log(year, clubs.length, 'manager starts,', clubs.length ** 2, 'squads after', moves, 'transfer log entries');
    }
    console.log(JSON.stringify(log));
    assert.deepEqual(log.opponent.GK, [], 'Missing matchday goalkeeper');
  }
} finally {
  Math.random = original;
}
