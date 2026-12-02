import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';

const mutations = {
  capacity: ['main: 8, practice: 4', 'main: 8, practice: 8'],
  weather: ['Math.ceil(squads / 2) + Number(today.wet)', 'Math.ceil(squads / 2)'],
  repair: ['s[move.pitch] + 4', 's[move.pitch] + 0'],
};
const control = process.env.GROUNDSHARE_CONTROL;
let source = await readFile('src/lib/groundshareCalendar.ts', 'utf8');
if (control) {
  assert(Object.hasOwn(mutations, control), 'Unknown calendar control');
  const [original, wrong] = mutations[control];
  assert.equal(source.split(original).length, 2, 'Fault must change one live expression');
  source = source.replace(original, wrong);
}
const bundle = await build({ stdin: { contents: source, loader: 'ts' }, format: 'esm', write: false });
const game = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const { calendarActions, calendarStep, drawCalendar, openingCalendar, numberOfDraws, readCalendar } = game;
const rest = { job: 'rest' };
const mainHire = { job: 'hire', pitch: 'main', request: 0 };
const practiceHire = { ...mainHire, pitch: 'practice' };
const repair = { job: 'repair', pitch: 'main' };
const wet = drawCalendar(0);
const dry = drawCalendar(4);
const big = calendarStep(wet, openingCalendar, mainHire);
const small = calendarStep(wet, openingCalendar, practiceHire);
assert.deepEqual([big.hired.squads, big.hired.income, small.hired.squads, small.hired.income], [6, 84, 4, 56], 'The two pitches take different squad numbers');
assert.equal(calendarStep(wet, big.next, rest).fixture, 'moved', 'Wet hire forces a groundshare without repairs');
assert.equal(calendarStep(dry, calendarStep(dry, openingCalendar, mainHire).next, rest).fixture, 'home');
assert.equal(calendarStep(wet, small.next, rest).fixture, 'home');
const fixed = calendarStep(wet, big.next, repair);
assert.equal(fixed.fixture, 'home', 'A repair can bring the fixture back');
assert.deepEqual([fixed.kickoff, fixed.fee, fixed.next.net], [9, 30, 54]);
assert.equal(calendarStep(wet, small.next, practiceHire), null, 'Same request cannot be hired twice');
assert.equal(calendarStep(wet, big.next, { ...mainHire, request: 1 }), null, 'Home fixture owns the main pitch');
const delay = calendarStep(wet, openingCalendar, rest).next;
assert.equal(calendarStep(wet, delay, practiceHire).hired.name, 'Schools cup');
assert.equal(calendarStep(wet, calendarStep(wet, delay, rest).next, practiceHire), null, 'Expired offer cannot return');

function best(draw, banned) {
  const calendar = drawCalendar(draw);
  let rows = [{ state: openingCalendar, moves: [] }];
  for (let day = 0; day < game.calendarDays; day++) {
    const bestByGround = new Map();
    for (const { state, moves } of rows) {
      for (const move of calendarActions(calendar, state)) {
        if (move.job === 'repair' && banned === 'repair' || move.job === 'hire' && move.pitch === banned) continue;
        const row = calendarStep(calendar, state, move);
        assert(row);
        if (row.fixture === 'moved') continue;
        const s = row.next;
        assert([s.main, s.practice].every(c => c >= 0 && c <= 10));
        // Only today's request can still be on the desk tomorrow.
        const key = [s.main, s.practice, s.accepted.includes(day)].join('/');
        if (!bestByGround.has(key) || s.net > bestByGround.get(key).state.net) bestByGround.set(key, { state: s, moves: [...moves, move] });
      }
    }
    rows = [...bestByGround.values()];
  }
  return rows.sort((a, b) => b.state.net - a.state.net)[0];
}
const needs = { main: 0, practice: 0, repair: 0 };
const records = [];
for (let draw = 0; draw < numberOfDraws; draw++) {
  const winner = best(draw);
  assert(winner && winner.state.hosted === 4 && winner.state.net >= game.reserveTarget);
  records.push(winner.state.net);
  let uninterrupted = openingCalendar;
  for (let n = 0; n <= game.calendarDays; n++) {
    const saved = { draw, moves: winner.moves.slice(0, n) };
    const loaded = readCalendar(JSON.stringify(saved));
    assert.deepEqual(loaded?.run, saved);
    assert.deepEqual(loaded?.state, uninterrupted);
    if (winner.moves[n]) uninterrupted = calendarStep(drawCalendar(draw), uninterrupted, winner.moves[n]).next;
  }
  assert.deepEqual(readCalendar(JSON.stringify({ draw, moves: winner.moves })).state, winner.state);
  for (const banned of Object.keys(needs)) if ((best(draw, banned)?.state.net ?? -Infinity) < game.reserveTarget) needs[banned]++;
}
assert(Object.values(needs).every(n => n > 0), 'Each job unlocks otherwise unwinnable calendars');
for (const bad of [null, 'null', '{}', 'broken', JSON.stringify({ draw: 64, moves: [] }), JSON.stringify({ draw: 0, moves: Array(9).fill(rest) }), JSON.stringify({ draw: 0, moves: [{ job: 'hire', pitch: 'roof', request: 0 }] })]) assert.equal(readCalendar(bad), null);
console.log('Groundshare Calendar:', numberOfDraws, 'winning draws and', records.length * 9, 'restored checkpoints.');
console.log('Draws requiring main-pitch hire, practice-pitch hire or repairs respectively:', needs);
console.log('Same wet-day request: $84 on main followed by relocation, $56 on practice and kickoff at home. A $30 repair saved the main booking.');
