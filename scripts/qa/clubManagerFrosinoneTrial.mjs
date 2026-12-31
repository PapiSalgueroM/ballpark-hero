// Run with the JSON file produced by clubManagerFrosinone2015.py --trial.
// Pass the optional clubManagerFrosinoneParents.py --trial JSON second.
// With --winter, add the optional clubManagerBologna2015.py output third.
// Optional fourth file from clubManagerItalianMoves2015.py after all three trial files.
// Optional fifth file from clubManagerEmpoli2015.py.
// Optional sixth file from clubManagerRoma2015.py.
// Optional seventh file from clubManagerGenoa2015.py.
// Optional eighth file from clubManagerSunderland2015.py.
// Optional ninth file from clubManagerGenoaSevilla2015.py.
// Assess the proposed 25 without touching the opening edition or any saves.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { latest } from './clubManagerEraContinuity.mjs';
import { ratingOf, usdOfEur } from '../lib/cmValueCurve.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { pickTacticsXI, heldPositions, FORMATIONS, ensureAllEraRosters, startCareer } from './src/lib/clubManager';
    export { keyedRng } from './src/lib/keyedRng';
    export { eraRosters, eraTop, eraUpliftRating } from './src/lib/clubManagerEras';
    export { readInWorld, ERA_RATING_AGE_SHIFT } from './src/lib/cmAgeRead';` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await cm.ensureAllEraRosters();

const earlier = cm.eraRosters('era2015', 20150906);
const normalize = name => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const world = {
  stretch: rating => cm.eraUpliftRating('era2015', rating),
  top: cm.eraTop('era2015'), ageShift: cm.ERA_RATING_AGE_SHIFT,
};
function selection(rows, cutoff = '2015-09-01') {
  return rows.map(([id, shirt, name, position, nation, age, day, euros, verifiedPositions]) => {
    assert.ok(nation && day <= cutoff && euros > 0);
    const rating = cm.readInWorld(ratingOf(usdOfEur(euros)), age, world).rating;
    assert.ok(Number.isFinite(rating));
    return { id: String(id), shirt, name, age, position, verifiedPositions, rating,
      injuryWeeks: 0, suspendedMatches: 0, fitness: 100 };
  }).sort((a, b) => b.rating - a.rating);
}

const trial = selection(JSON.parse(readFileSync(process.argv[2], 'utf8')));
assert.equal(trial.length, 25);
for (const field of ['id', 'shirt', 'name']) assert.equal(new Set(trial.map(p => p[field])).size, 25);
const existing = [];
for (const [club, roster] of Object.entries(earlier)) {
  for (const row of roster) {
    const found = trial.find(p => normalize(p.name) === normalize(row.n));
    if (found) {
      existing.push([club, found.id, found.name, row.a, row.p]);
      assert.equal(found.age, row.a);
    }
  }
}
console.log('Earlier registrations', JSON.stringify(existing));

assert.equal(earlier.Frosinone.length, 9);
assert.deepEqual(existing.filter(([club]) => club === 'Frosinone').map(([, id]) => id).sort(),
  ['119366', '119369', '136111', '167444', '39690', '41749', '43237', '44281', '52188']);
assert.deepEqual(existing.filter(([club]) => club !== 'Frosinone').map(([club, id]) => [club, id]).sort(),
  [['Genoa', '34239'], ['Roma', '256361'], ['Sassuolo', '199633']]);

function checkCover(squad, label, requireFull = true) {
  const misses = [], uses = [];
  let lineups = 0;
  for (const missing of [null, ...squad]) {
    const available = squad.filter(player => player !== missing);
    for (const shape of cm.FORMATIONS) {
      const xi = cm.pickTacticsXI(available, shape);
      assert.equal(xi.length, 11);
      assert.equal(new Set(xi).size, 11);
      xi.forEach((id, index) => {
        const player = available.find(p => p.id === id);
        assert.ok(player);
        const slot = shape.slots[index];
        if (player.previousRole && slot.allowed.includes(player.previousRole) &&
            !cm.heldPositions(player.original).some(role => slot.allowed.includes(role))) {
          uses.push([missing?.name, shape.name, slot.label, player.name]);
        }
        if (!cm.heldPositions(player).some(role => slot.allowed.includes(role))) {
          misses.push([missing?.name, shape.name, slot.label, player.name]);
        }
      });
      lineups++;
    }
  }
  const sample = label === 'Sassuolo trial with Trotta' ? misses : misses.slice(0, 4);
  console.log(label, squad.length, 'players', lineups, 'lineups', misses.length, 'uncovered slots', sample);
  assert.equal(lineups, 17 * (squad.length + 1));
  if (requireFull) assert.equal(misses.length, 0);
  return { gaps: misses, uses, misses: misses.length, full: misses.filter(([absent]) => !absent).length };
}

// Conservative test without crediting new signings. Remove Verde and
// Castillo, then Gomis, then Diakité on the recorded dates.
checkCover(trial, '2015-09-01');
let remaining = trial;
for (const [date, departures] of [
  ['2016-01-05', ['256361', '145602']], ['2016-01-25', ['57644']], ['2016-02-01', ['41749']],
]) {
  const previous = remaining.length;
  remaining = remaining.filter(p => !departures.includes(p.id));
  assert.equal(remaining.length, previous - departures.length);
  checkCover(remaining, date);
}

// Compare the same unavailable players on both sides of each proposed
// departure. Do not give credit for automatic filler. These are gaps in
// actual positional coverage, not claims that the game blocks kickoff.
function compareDepartures(teams) {
  const clock = Date.now, rng = Math.random;
  try {
    for (const [team, name] of teams) {
      let time = Date.UTC(2015, 7, 1);
      Date.now = () => time++;
      Math.random = cm.keyedRng('Frosinone parent check|' + team);
      const sample = cm.startCareer(team, 'era2015', undefined, undefined, undefined, undefined,
        { ...latest, latestRosters: false, historicalRoster: 20150906, historicalTransferCover: 1 });
      assert.equal(sample.historicalRoster, 20150906);
      const roster = sample.squad.filter(p => !p.generated && !p.isYouth)
        .map(p => ({ ...p, injuryWeeks: 0, suspendedMatches: 0 }));
      const without = roster.filter(p => p.name !== name);
      assert.equal(roster.length, without.length + 1);
      // checkCover also removes the departing player alone when he is
      // still registered. Exclude that redundant case from the comparison.
      const before = checkCover(roster, team + ' before', false);
      const after = checkCover(without, team + ' after', false);
      console.log(team, 'matched gaps', before.misses - after.full, after.misses,
        'full squad', before.full, after.full, 'generated excluded', sample.squad.filter(p => p.generated).length);
    }
  } finally {
    Date.now = clock;
    Math.random = rng;
  }
}
compareDepartures([
  ['Genoa', 'Aleandro Rosi'], ['Roma', 'Daniele Verde'], ['Sassuolo', 'Raman Chibsah'],
]);

if (process.argv[3]) {
  const { opening, winter: arrivals, previousRoles, moves } = JSON.parse(readFileSync(process.argv[3], 'utf8'));
  const candidate = selection(opening);
  const [trotta] = selection(arrivals, '2016-01-20');
  assert.equal(arrivals.length, 1);
  assert.equal(trotta.id, '129505');
  const early = candidate.filter(p => p.id !== '146743');
  assert.equal(candidate.length, 26);
  assert.equal(early.length, 25);
  for (const field of ['id', 'shirt', 'name']) assert.equal(new Set(candidate.map(p => p[field])).size, 26);
  const frosinone = new Set(trial.map(p => p.id));
  assert.ok(candidate.every(p => !frosinone.has(p.id)));
  const winter = new Set(['16893', '30638', '287638', '84921']);
  const reduced = candidate.filter(p => !winter.has(p.id));
  assert.equal(reduced.length, 22);
  assert.ok(early.every(p => !['144779', '64793', '199633'].includes(p.id)));
  const january = [...reduced, trotta].sort((a, b) => b.rating - a.rating);
  assert.equal(new Set(january.map(p => p.shirt)).size, 23);
  const snapshots = [
    ['opening', early], ['with Antei', candidate], ['after four exits', reduced], ['with Trotta', january],
  ];
  const baseline = new Map();
  for (const [label, squad] of snapshots) {
    const info = checkCover(squad, 'Sassuolo trial ' + label, false);
    if (label === 'opening' || label === 'with Antei') assert.equal(info.misses, 0);
    if (label === 'after four exits') assert.ok(info.misses <= 24);
    if (label === 'with Trotta') assert.ok(info.misses <= 8);
    assert.equal(info.full, 0);
    baseline.set(label, info.gaps);
    console.log(label, 'uncovered slots with no absences', info.full, 'including one absence', info.misses);
  }
  const others = [];
  for (const [club, list] of Object.entries(earlier)) {
    for (const previous of list) {
      const transfer = candidate.find(p => normalize(p.name) === normalize(previous.n));
      if (transfer && club !== 'Sassuolo') {
        assert.equal(previous.a, transfer.age);
        others.push([club, transfer.name]);
      }
    }
  }
  assert.deepEqual(others.sort(), [['Bologna', 'Karim Laribi'], ['Sampdoria', 'Alfred Duncan']]);
  console.log('Earlier registrations outside Sassuolo', others);

  if (moves !== undefined) {
    assert.ok(previousRoles);
    assert.deepEqual(moves, [
      ['2016-01-11', 30638, 'out'], ['2016-01-20', 129505, 'in'], ['2016-02-01', 16893, 'out'],
    ]);
  }
  if (previousRoles !== undefined) {
    assert.deepEqual(previousRoles, [
      [184894, 'RM', '2015-01-25', 2478783, 628918],
      [112666, 'LM', '2015-04-19', 2478896, 629023],
      [112666, 'LM', '2015-04-26', 2478907, 629036],
      [112666, 'LM', '2015-04-29', 2478916, 629050],
    ]);
    const roles = new Map(previousRoles.map(([id, role]) => [String(id), role]));
    const withRoles = (squad, use) => squad.map(original => {
      const previousRole = roles.get(original.id);
      if (!previousRole || !use.includes(previousRole)) return original;
      assert.ok(!cm.heldPositions(original).includes(previousRole));
      return { ...original, previousRole, original, verifiedPositions: [...original.verifiedPositions, previousRole] };
    });
    for (const [label, squad] of snapshots) {
      const adjusted = withRoles(squad, ['LM', 'RM']);
      assert.equal(adjusted.filter(p => p.previousRole).length, 2);
      const result = checkCover(adjusted, 'Earlier starts ' + label, false);
      assert.ok(result.misses <= (label === 'after four exits' ? 14 : 0));
      assert.ok(result.gaps.every(([, , slot]) => slot === 'ST'));
      if (label !== 'with Trotta') continue;
      const gaps = baseline.get(label);
      const key = ([absent, formation]) => absent + '|' + formation;
      const fixed = new Set(result.uses.map(key));
      const expected = ['Domenico Berardi', 'Nicola Sansone', 'Grégoire Defrel', 'Matteo Politano']
        .flatMap(name => [name + '|3-4-3', name + '|5-4-1']);
      assert.deepEqual(gaps.map(key).sort(), expected.sort());
      assert.ok(expected.every(caseId => fixed.has(caseId)));
      console.log('Previously missing cases using an earlier role', gaps.filter(gap => fixed.has(key(gap))).length);
      for (const role of ['LM', 'RM']) {
        const single = checkCover(withRoles(squad, [role]), role + ' only');
        assert.ok(expected.every(caseId => single.uses.some(entry => key(entry) === caseId)));
      }
    }
    if (moves) {
      const beforeSale = withRoles(candidate, ['LM', 'RM']);
      const afterSale = beforeSale.filter(p => p.id !== '30638');
      const afterSigning = [...afterSale, trotta].sort((a, b) => b.rating - a.rating);
      assert.equal(afterSale.length, 25);
      checkCover(afterSale, '11 January, Floccari sold');
      // Fontanesi and Ariaudo are on the 20 and 24 January team
      // sheets respectively. Allow either exit order after the signing.
      for (const remove of [[], ['287638'], ['84921'], ['287638', '84921']]) {
        const team = afterSigning.filter(p => !remove.includes(p.id));
        assert.equal(team.length, 26 - remove.length);
        assert.equal(new Set(team.map(p => p.shirt)).size, team.length);
        const label = remove.length ? ' without ' + remove.join(', ') : ' with both defenders';
        checkCover(team, 'Trotta signed' + label);
        checkCover(team.filter(p => p.id !== '16893'), 'Floro Flores loaned' + label);
      }
      // Use the exact same controls as the first three parent clubs.
      compareDepartures([['Bologna', 'Karim Laribi'], ['Sampdoria', 'Alfred Duncan']]);
      if (process.argv[4]) {
        const sides = JSON.parse(readFileSync(process.argv[4], 'utf8'));
        const seen = new Set([...trial, ...candidate, trotta].map(p => p.id));
        for (const [team, later, size] of [
          ['Bologna', ['184528', '73083'], 30], ['Sampdoria', ['33571'], 29],
        ]) {
          const players = selection(sides[team]);
          assert.equal(players.length, size);
          for (const field of ['id', 'shirt', 'name']) assert.equal(new Set(players.map(p => p[field])).size, size);
          for (const player of players) {
            assert.ok(!seen.has(player.id) && player.id !== '164759');
            seen.add(player.id);
          }
          const first = players.filter(p => !later.includes(p.id));
          assert.equal(first.length, size - later.length);
          for (const [label, roster] of [['early', first], ['later', players]]) {
            const info = checkCover(roster, team + ' ' + label);
            console.log(team, label, 'full', info.full, 'all gaps', info.misses);
          }
          const outside = [];
          for (const [other, roster] of Object.entries(earlier)) {
            if (other === team) continue;
            for (const row of roster) {
              const found = players.find(p => normalize(p.name) === normalize(row.n));
              if (found) {
                if (found.id === '105456' && other === 'Manchester City') {
                  assert.deepEqual([found.name, found.age, row.a], ['Fernando', 22, 27]);
                  continue;
                }
                assert.equal(found.age, row.a);
                outside.push([other, found.name]);
              }
            }
          }
          assert.deepEqual(outside.sort(), team === 'Bologna'
            ? [['Sampdoria', 'Luca Rizzo'], ['Sassuolo', 'Saphir Taïder'], ['Sunderland', 'Emanuele Giaccherini']]
            : [['Chievo Verona', 'Ervin Zukanovic'], ['Hellas Verona', 'Lazaros Christodoulopoulos'],
              ['Inter Milan', 'Federico Bonazzoli'], ['Palermo', 'Édgar Barreto']]);
          console.log('Earlier registrations outside ' + team, outside);
        }
      }
    }
  }
}

// Optional fourth file from clubManagerItalianMoves2015.py. Recheck the
// sending sides as well as the receiving clubs, without synthetic cover.
if (process.argv[5]) {
  const { moves, disputed, winter } = JSON.parse(readFileSync(process.argv[5], 'utf8'));
  const sides = JSON.parse(readFileSync(process.argv[4], 'utf8'));
  const teams = Object.fromEntries(Object.entries(sides).map(([club, rows]) => [club, selection(rows)]));
  assert.deepEqual(moves.map(r => r.id).sort(), ['144779', '16120', '167895', '241527', '34283', '44059', '84835']);
  assert.deepEqual(Object.keys(disputed).sort(), ['165873', '241527', '44059']);
  const expected = [
    ['167895', 'Sampdoria', 'Sampdoria', 'Bologna', '2016-06-30', 'obligation'],
    ['144779', 'Sassuolo', 'Inter Milan', 'Bologna', '2017-06-30', 'obligation'],
    ['84835', 'Sunderland', 'Sunderland', 'Bologna', '2016-06-30', 'loan'],
    ['44059', 'Chievo Verona', 'Sampdoria', 'Sampdoria', null, 'sale'],
    ['34283', 'Hellas Verona', 'Hellas Verona', 'Sampdoria', '2016-06-30', 'option'],
    ['241527', 'Inter Milan', 'Sampdoria', 'Sampdoria', null, 'return'],
    ['16120', 'Palermo', 'Sampdoria', 'Sampdoria', null, 'free'],
  ];
  assert.deepEqual(moves.map(r => [r.id, r.previous, r.owner, r.club, r.end, r.kind]), expected);
  for (const { id, name, club, previous, history } of moves) {
    const registrations = Object.values(teams).flat().filter(player => player.id === id);
    assert.equal(registrations.length, 1);
    assert.equal(registrations[0].name, name);
    assert.ok(teams[club].includes(registrations[0]));
    const arrival = history.find(row => row.club === (club === 'Bologna' ? 1025 : 1038));
    assert.equal(arrival.shirt, registrations[0].shirt);
    assert.ok(earlier[previous].some(row => row.n === name && row.a === registrations[0].age));
  }
  compareDepartures(moves.map(r => [r.previous, r.name]));
  let samp = teams.Sampdoria;
  for (const [date, id] of [['2016-01-21', '241527'], ['2016-01-29', '44059']]) {
    assert.ok(samp.some(player => player.id === id));
    const move = moves.find(row => row.id === id);
    assert.ok(move.history.find(row => row.club === 1038).last < date);
    samp = samp.filter(p => p.id !== id);
    const cover = checkCover(samp, 'Sampdoria ' + date, false);
    console.log('Sampdoria', date, 'full squad gaps', cover.full, 'all', cover.misses);
  }

  assert.deepEqual(winter.map(({ id, day, owner, club }) => [id, day, owner, club]), [
    ['287638', '2016-01-22', 'Sassuolo', 'Cesena'],
    ['84921', '2016-02-01', 'Sassuolo', 'Empoli'],
    ['165873', '2016-02-01', 'Empoli', 'Stuttgart'],
  ]);
  assert.ok(winter[2].apps < winter[2].threshold);
  const { opening } = JSON.parse(readFileSync(process.argv[3], 'utf8'));
  const ariaudo = selection(opening).find(p => p.id === '84921');
  assert.equal(ariaudo.name, 'Lorenzo Ariaudo');
  const side = club => {
    const state = cm.startCareer(club, 'era2015', undefined, undefined, undefined, undefined,
      { ...latest, latestRosters: false, historicalRoster: 20150906, historicalTransferCover: 1 });
    assert.equal(state.historicalRoster, 20150906);
    return state.squad.filter(p => !p.generated && !p.isYouth)
      .map(p => ({ ...p, injuryWeeks: 0, suspendedMatches: 0 }));
  };
  if (process.argv[6]) {
    const opening = selection(JSON.parse(readFileSync(process.argv[6], 'utf8')));
    assert.equal(opening.length, 27);
    for (const field of ['id', 'shirt', 'name']) assert.equal(new Set(opening.map(p => p[field])).size, 27);
    const numbers = new Map(opening.map(p => [p.id, p.shirt]));
    assert.equal(numbers.get('163062'), 6);
    assert.equal(numbers.get('287635'), 14);
    assert.equal(numbers.get('165873'), 19);
    assert.equal(numbers.has(ariaudo.id), false);
    const outside = [];
    for (const [club, roster] of Object.entries(earlier)) {
      if (club === 'Empoli') continue;
      for (const row of roster) {
        const player = opening.find(p => normalize(p.name) === normalize(row.n));
        if (player) outside.push([club, player.id, player.name, player.age, row.a]);
      }
    }
    assert.deepEqual(outside.sort(), [
      ['Roma', '166237', 'Leandro Paredes', 20, 20],
      ['Roma', '80894', 'Lukasz Skorupski', 23, 23],
    ]);
    console.log('Check registrations outside Empoli', outside);
    const february = [...opening.filter(p => !['165873', '146660', '163647'].includes(p.id)),
      { ...ariaudo, shirt: winter[1].shirt }].sort((a, b) => b.rating - a.rating);
    assert.equal(february.length, 25);
    assert.equal(new Set(february.map(p => p.shirt)).size, 25);
    for (const [label, roster] of [['September', opening], ['February', february]]) {
      const info = checkCover(roster, 'Empoli trial ' + label, false);
      const shapes = cm.FORMATIONS.map(shape => shape.name).filter(name => !info.gaps.some(row => row[1] === name));
      console.log('Empoli trial', label, 'full squad gaps', info.full, 'all gaps', info.misses, 'always covered', shapes.join(', '));
      assert.equal(info.full, 5);
      assert.equal(info.misses, label === 'September' ? 182 : 172);
      assert.deepEqual(shapes.sort(), ['4-1-2-1-2', '4-2-2-2', '4-3-1-2']);
    }
  }
  const rng = Math.random, clock = Date.now;
  try {
    let time = Date.UTC(2015, 7, 1);
    Date.now = () => time++;
    Math.random = cm.keyedRng('Empoli and Stuttgart winter loans');
    if (process.argv[6]) {
      const roma = side('Roma');
      const opening = selection(JSON.parse(readFileSync(process.argv[6], 'utf8')));
      const loans = [...trial, ...opening].filter(p => ['256361', '80894', '166237'].includes(p.id));
      assert.equal(loans.length, 3);
      const borrowed = new Set(loans.map(p => p.name));
      const remaining = roma.filter(p => !borrowed.has(p.name));
      assert.equal(remaining.length, roma.length - 3);
      const zukanovic = teams.Sampdoria.find(player => player.id === '44059');
      assert.ok(zukanovic && !samp.includes(zukanovic));
      for (const day of ['2015-09-01', '2016-01-05', '2016-01-27', '2016-01-29']) {
        const verde = loans.find(p => p.id === '256361');
        const returned = day === '2016-01-05';
        const arrived = day === '2016-01-29';
        const squad = [...remaining, ...(returned ? [verde] : []), ...(arrived ? [zukanovic] : [])];
        // Include Pescara only for the player sent there. Keep the reduced
        // squad comparison separate from the future complete Roma edition.
        const external = [...opening, ...(day === '2015-09-01' ? trial : returned ? [] : [verde]),
          ...(arrived ? samp : teams.Sampdoria)];
        for (const player of [...loans, zukanovic]) {
          assert.equal([...external, ...squad].filter(p => p.name === player.name).length, 1);
        }
        const result = checkCover(squad, 'Roma loan trial ' + day, false);
        console.log('Roma loan trial', day, 'full squad gaps', result.full, 'all gaps', result.misses);
      }
    }
    const empoli = side('Empoli'), stuttgart = side('Stuttgart');
    const barba = empoli.find(p => p.name === 'Federico Barba');
    assert.ok(barba && !stuttgart.some(p => p.name === barba.name));
    assert.ok(!empoli.some(p => p.name === ariaudo.name));
    const replaced = empoli.map(p => p === barba ? { ...ariaudo, shirt: winter[1].shirt } : p);
    const arrival = [...stuttgart, { ...barba, shirt: winter[2].shirt }];
    // Empoli's earlier edition has only ten named seniors. Report the
    // shortage separately. Never pass a short team through checkCover.
    for (const squad of [empoli, replaced]) {
      assert.equal(squad.length, 10);
      let short = 0;
      for (const absent of [null, ...squad]) {
        const available = squad.filter(p => p !== absent);
        for (const formation of cm.FORMATIONS) {
          const places = cm.pickTacticsXI(available, formation);
          assert.equal(places.length, 11);
          assert.ok(places.includes(null));
          assert.deepEqual(places.filter(Boolean).sort(), available.map(p => p.id).sort());
          short++;
        }
      }
      assert.equal(short, 187);
      console.log('Empoli', squad.includes(barba) ? 'before' : 'after', short, 'incomplete lineups');
    }
    const first = checkCover(stuttgart, 'Stuttgart before February', false);
    const last = checkCover(arrival, 'Stuttgart February', false);
    console.log('Stuttgart full squad gaps', first.full, last.full, 'matched gaps', first.misses, last.misses - first.full);
  } finally {
    Math.random = rng;
    Date.now = clock;
  }
}

if (process.argv[7]) {
  const { trial: rows, loans, delayed } = JSON.parse(readFileSync(process.argv[7], 'utf8'));
  const players = selection(rows);
  assert.equal(players.length, 31);
  assert.deepEqual(delayed, { 337715: '2015-10-04', 68864: '2016-02-21' });
  assert.deepEqual(loans, [
    [94529, '2016-01-26', '2016-06-30', 1400000, 13000000, 'option'],
    [44059, '2016-01-29', '2016-06-30', 1200000, 2800000, 'conditional'],
    [54984, '2016-02-01', '2017-06-30', 1000000, 9000000, 'conditional'],
  ]);
  const arrival = new Map([...Object.entries(delayed), ...loans.map(([id, day]) => [String(id), day])]);
  const exits = new Map([['81455', '2016-01-01'], ['33481', '2016-01-27']]);
  const verde = trial.find(p => p.id === '256361');
  const empoli = selection(JSON.parse(readFileSync(process.argv[6], 'utf8')));
  const samp = selection(JSON.parse(readFileSync(process.argv[4], 'utf8')).Sampdoria);
  const earlyIds = new Set(players.map(p => p.id));
  assert.ok(['69374', '92141', '166237', '80894', '256361'].every(id => !earlyIds.has(id)));
  assert.ok(players.some(p => p.id === '148455' && p.name === 'Mohamed Salah'));
  assert.ok(players.some(p => p.id === '41982' && p.name === 'Radja Nainggolan'));
  let lineups = 0;
  for (const [day, size] of [
    ['2015-09-01', 26], ['2015-10-04', 27], ['2016-01-01', 26], ['2016-01-05', 27], ['2016-01-26', 28],
    ['2016-01-27', 26], ['2016-01-29', 27], ['2016-02-01', 28], ['2016-02-21', 29],
  ]) {
    const squad = players.filter(p => (!arrival.has(p.id) || arrival.get(p.id) <= day)
      && (!exits.has(p.id) || exits.get(p.id) > day));
    const returned = day >= '2016-01-05' && day < '2016-01-27';
    if (returned) squad.push({ ...verde, shirt: undefined });
    squad.sort((a, b) => b.rating - a.rating);
    assert.equal(squad.length, size);
    for (const field of ['name', 'id']) assert.equal(new Set(squad.map(p => p[field])).size, size);
    // Verde has no Roma shirt established by these sources.
    const numbered = squad.filter(p => p.shirt !== undefined);
    assert.equal(numbered.length, size - Number(returned));
    assert.equal(new Set(numbered.map(p => p.shirt)).size, numbered.length);
    const sides = [...squad, ...empoli, ...samp.filter(p => p.id !== '44059' || day < '2016-01-29'),
      ...(returned ? [] : [verde])];
    for (const id of ['256361', '80894', '166237', '44059']) {
      assert.equal(sides.filter(p => p.id === id).length, 1);
    }
    const paid = loans.filter(([, from]) => from <= day).reduce((total, row) => total + row[3], 0);
    const result = checkCover(squad, 'Roma dated ' + day);
    assert.equal(paid, day < '2016-01-26' ? 0 : day < '2016-01-29' ? 1400000 : day < '2016-02-01' ? 2600000 : 3600000);
    lineups += 17 * (size + 1);
    console.log('Roma dated', day, 'gaps', result.full, result.misses, 'loan fees only', paid);
  }
  assert.equal(lineups, 4301);
  console.log('Roma dated lineups', lineups);
}

if (process.argv[8]) {
  const { trial: rows, arrivals, exits } = JSON.parse(readFileSync(process.argv[8], 'utf8'));
  const genoa = selection(rows);
  const source = JSON.parse(readFileSync(process.argv[7], 'utf8'));
  const roma = selection(source.trial);
  const conditional = source.loans.filter(([, , , , , kind]) => kind === 'conditional');
  assert.deepEqual(conditional.map(([id]) => id), [44059, 54984]);
  const samp = selection(JSON.parse(readFileSync(process.argv[4], 'utf8')).Sampdoria);
  assert.equal(genoa.length, 35);
  const [from, to] = [genoa, roma].map(players => players.find(p => p.id === '54984'));
  assert.equal(from.shirt, 10);
  assert.equal(to.shirt, 8);
  for (const field of ['name', 'age', 'rating', 'position']) assert.equal(from[field], to[field]);
  const dates = {
    '2015-09-01': 24, '2015-10-04': 25, '2015-10-18': 26, '2015-10-28': 27,
    '2016-01-03': 27, '2016-01-04': 30, '2016-01-05': 31, '2016-01-08': 30,
    '2016-01-16': 29, '2016-01-20': 28, '2016-01-22': 29, '2016-01-24': 28,
    '2016-01-27': 27, '2016-01-29': 27, '2016-01-30': 27, '2016-01-31': 27,
    '2016-02-01': 29, '2016-03-01': 29,
  };
  const one = (players, id, name) => assert.deepEqual(players.filter(p => p.id === id || p.name === name)
    .map(p => [p.id, p.name]), [[id, name]]);
  let checks = 0;
  for (const [day, size] of Object.entries(dates)) {
    // Two return dates are reported for Figueiras. Do not select a winner.
    for (const date of day >= '2016-01-16' && day < '2016-01-30'
      ? ['2016-01-16', '2016-01-30'] : ['2016-01-16']) {
      const departure = { ...exits, 172181: date };
      const squad = genoa.filter(p => (!arrivals[p.id] || arrivals[p.id] <= day)
        && (!departure[p.id] || departure[p.id] > day));
      assert.equal(squad.length, size + Number(date === '2016-01-30'));
      for (const k of ['id', 'name']) assert.equal(new Set(squad.map(p => p[k])).size, squad.length);
      const collision = date === '2016-01-30' && day >= '2016-01-22';
      const duplicates = squad.filter(p => squad.some(q => p !== q && p.shirt === q.shirt));
      assert.deepEqual(duplicates.map(p => p.id).sort(), collision ? ['172181', '21748'] : []);
      assert.ok(duplicates.every(p => p.shirt === 11));
      const atRoma = day >= '2016-02-01';
      const bought = day >= '2016-03-01';
      const switched = day >= '2016-01-29';
      const rome = roma.filter(p => p.id === '59340' || p.id === '54984' && atRoma || p.id === '44059' && switched);
      const others = samp.filter(p => p.id === '44059' && !switched);
      const combined = [...squad, ...rome, ...others, ...trial];
      for (const [id, name] of [['54984', 'Diego Perotti'], ['59340', 'Iago Falque'], ['34239', 'Aleandro Rosi'],
        ['44059', 'Ervin Zukanovic'], ['199633', 'Raman Chibsah']]) one(combined, id, name);
      assert.equal(rome.some(p => p.id === '54984'), atRoma);
      assert.equal(rome.some(p => p.id === '44059'), switched);
      assert.equal(rome.filter(p => p.id === '59340').length, 1);
      // Iago's first appearance triggered the obligation before September.
      // The January accounting entry must not trigger another purchase. For
      // both subsequent conversions use the archive date as an upper bound.
      const recorded = conditional.filter(([, start]) => day >= start)
        .reduce((total, [, , , initial, later]) => total + initial + (bought ? later : 0), 8_000_000);
      assert.equal(recorded, bought ? 22_000_000 : atRoma ? 10_200_000 : switched ? 9_200_000 : 8_000_000);
      console.log('Roma moves', day, 'euros excluding performance bonus', recorded);
      checkCover(squad, 'Genoa ' + day + ' ' + date);
      checks += 17 * (squad.length + 1);
      // Keep the raw failures above. Trial a reserve keeper absent from the
      // 5 January sheet and withhold the returning loanee during any overlap.
      // These are sensitivity checks, not claims of historical deregistration.
      if (collision || squad.length > 30) {
        const held = collision ? '172181' : '312773';
        const reduced = squad.filter(p => p.id !== held);
        assert.equal(reduced.length, squad.length - 1);
        assert.ok(reduced.length <= 30);
        assert.equal(new Set(reduced.map(p => p.shirt)).size, reduced.length);
        checkCover(reduced, 'Genoa reserve test ' + day);
        checks += 17 * (reduced.length + 1);
      }
    }
  }
  assert.equal(checks, 14348);
  console.log('Genoa dated lineups', checks);
}

if (process.argv[9]) {
  const { trial: rows, winter, left } = JSON.parse(readFileSync(process.argv[9], 'utf8'));
  const players = selection(rows);
  assert.equal(players.length, 29);
  assert.deepEqual(left, { 31579: ['2015-01-17'], 39010: ['2015-02-07', '2015-04-25'], 57079: ['2015-03-03'] });
  const bol = selection(JSON.parse(readFileSync(process.argv[4], 'utf8')).Bologna);
  const opening = players.filter(p => !winter.includes(Number(p.id)));
  const after = opening.filter(p => p.id !== '84835');
  const keeper = after.concat(players.find(p => p.id === '130164'));
  const january = players.filter(p => !['84835', '40612', '47659', '29152', '35099', '102427', '39010'].includes(p.id));
  const late = january.filter(p => !['31579', '108878'].includes(p.id));
  const [seller, borrower] = [opening, bol].map(team => team.find(p => p.id === '84835'));
  assert.equal(seller.shirt, 23);
  assert.equal(borrower.shirt, 17);
  for (const key of ['name', 'age', 'rating']) assert.equal(seller[key], borrower[key]);
  // Only the pre-departure case includes Giaccherini. Keep the incomplete
  // 2015 edition as the original comparison above and run both role sets.
  let formations = 0;
  for (const [label, squad, count, uses] of [
    ['plus departing player', opening, 24, 51], ['September', after, 23, 115],
    ['Pickford back', keeper.filter(p => p.id !== '40612'), 23, 115],
    ['February', january, 22, 45], ['spring', late, 20, 40],
  ]) {
    assert.equal(squad.length, count);
    for (const field of ['id', 'shirt', 'name']) assert.equal(new Set(squad.map(p => p[field])).size, count);
    const both = [...squad, ...bol.filter(p => p !== borrower || !squad.includes(seller))];
    assert.equal(both.filter(p => p.name === seller.name || p.id === seller.id).length, 1);
    const known = squad.map(p => left[p.id] ? { ...p, verifiedPositions: [...p.verifiedPositions, 'LM'],
      previousRole: 'LM', original: p } : p);
    const baseline = checkCover(squad, 'Sunderland ' + label);
    const improved = checkCover(known, 'Sunderland previous LM ' + label);
    assert.equal(improved.uses.length, uses);
    formations += 2 * 17 * (count + 1);
    console.log('Sunderland results', label, baseline.full, baseline.misses, improved.full, improved.misses, improved.uses.length);
  }
  assert.equal(formations, 3978);
  console.log('Sunderland dated lineups', formations);
}

if (process.argv[10]) {
  // The January goalkeepers are now checked against actual match squads.
  // A bench omission only changes the match pool, never loan ownership.
  const { keepers, sevilla, prior } = JSON.parse(readFileSync(process.argv[10], 'utf8'));
  const { trial: rows, arrivals, exits } = JSON.parse(readFileSync(process.argv[8], 'utf8'));
  const squad = selection(rows);
  const dates = Object.keys(keepers).sort();
  assert.equal(dates.length, 38);
  assert.equal(dates[0], '2015-08-23');
  assert.equal(dates.at(-1), '2016-05-15');
  assert.deepEqual(prior, [['2015-01-25', 27981, 'Left-Back'], ['2015-03-22', 28060, 'Right Midfield'],
    ['2015-05-10', 28141, 'Right Midfield']]);
  assert.equal(sevilla.length, 9);
  assert.equal(sevilla[0], '2016-02-07');
  assert.ok(sevilla.every((date, i) => !i || date > sevilla[i - 1]));
  const player = squad.find(p => p.id === '172181');
  assert.equal(player.name, 'Diogo Figueiras');
  assert.deepEqual(cm.heldPositions(player), ['RB', 'RM']);
  const returned = { ...player, shirt: 17, verifiedPositions: ['RM', 'LB'] };
  assert.deepEqual(cm.heldPositions(returned), ['RB', 'RM', 'LB']);
  const shirt = { 1: '110923', 23: '85240', 27: '42744', 32: '88685', 39: '312773' };
  let checks = 0, uses = 0, weekends = 0;
  for (const day of dates) {
    // Rounds 23 and 24 list Perin and Lamanna only. Donnarumma returns at Milan.
    const expected = day === '2015-09-12' ? [23, 27]
      : day < '2015-10-04' ? [23, 27, 39]
      : day < '2016-01-05' ? [1, 23, 27]
      : day === '2016-02-03' || day === '2016-02-06' ? [1, 23]
      : day < '2016-04-16' ? [1, 23, 32] : [23, 32, 39];
    assert.deepEqual(keepers[day], expected, day);
    if (day < '2015-09-01') continue;
    const pool = squad.filter(p => {
      if (p.position === 'GK') return expected.includes(p.shirt);
      if (p === player) return day < '2016-01-16';
      return (!arrivals[p.id] || arrivals[p.id] <= day) && (!exits[p.id] || exits[p.id] > day);
    });
    assert.deepEqual(pool.filter(p => p.position === 'GK').map(p => p.id).sort(), expected.map(n => shirt[n]).sort());
    assert.ok(pool.length <= 30);
    if (day === '2016-01-05') assert.equal(pool.length, 29);
    assert.equal(new Set(pool.map(p => p.shirt)).size, pool.length);
    if (day >= '2016-01-24') assert.equal(pool.find(p => p.shirt === 11)?.id, '21748');
    if (day >= sevilla[0]) assert.ok(!pool.some(p => p.id === returned.id || p.name === returned.name));
    checkCover(pool, 'Genoa keepers ' + day);
    checks += 17 * (pool.length + 1);
    if (pool.includes(player)) {
      const more = pool.map(p => p === player ? { ...returned, shirt: 11, previousRole: 'LB', original: p } : p);
      const roles = checkCover(more, 'Genoa prior LB ' + day);
      uses += roles.uses.length;
      checks += 17 * (pool.length + 1);
    }
    weekends++;
  }
  assert.equal(weekends, 36);
  assert.equal(checks, 24650);
  assert.equal(uses, 12);
  console.log('Genoa keeper groups', weekends, 'lineups', checks, 'earlier left back used', uses);
}
