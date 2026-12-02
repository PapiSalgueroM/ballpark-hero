import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { bundle } from './lib/gmGameDayFleet.mjs';

const controls = {
  ice: ['nhlMyCareer', '1 - penaltyKill.shifts / (5 * gamesPlayed)', '1'],
  role: ['nhlPenaltyKill', 'kill.clears + kill.goalsAgainst === kill.shifts', 'true'],
  pay: ['nhlMyCareer', 'incumbent.salary = killRetentionSalary(incumbent.salary);', 'incumbent.salary = incumbent.salary;'],
};
const selected = process.env.NHL_KILL_CONTROL;
assert(!selected || Object.hasOwn(controls, selected));
const patches = selected ? [controls[selected]].map(([file, from, to]) => ({ file: 'src/lib/' + file + '.ts', from, to })) : [];
const { M, fired } = await bundle([
  "export * from './src/lib/nhlMyCareer';", "export * from './src/lib/nhlPenaltyKill';",
  "export * from './src/lib/usCareerProgramme';", "export { keyedRng } from './src/lib/keyedRng';",
  "export { applyFaSigning } from './src/lib/usCareerFreeAgency';", "export { nhlSeasonReview } from './src/lib/usCareerSeasonReview';",
], patches, 'nhl-kill');
assert.equal(fired.size, patches.length);

function career(i = 0, pos = 'LW', role = 'backup', year = 2026) {
  const c = M.startNhlCareer('Rink Test ' + i, pos, M.NHL_ARCHETYPES[pos][0], M.keyedRng('draft ' + i));
  return Object.assign(c, { team: 'BOS', year, role, ovr: 78, age: 23 });
}
function play(c, i, prep) {
  const source = M.keyedRng('ice ' + i);
  let draws = 0;
  const result = M.simNhlSeason(c, 78, () => { draws++; return source(); }, false, prep);
  return [c, result, draws];
}
function booking(c, coverage = M.expectedKillLook(c)) {
  const reads = [];
  for (let i = 0; i < 3; i++) reads.push(M.killLook(c, reads));
  return { ...M.usProgrammeDefaults(), tactics: 'penalty-kill', penaltyKill: { reads, coverage } };
}
const opposite = read => read === 'point' ? 'seam' : 'point';
const defaults = createHash('sha256');
for (const pos of ['LW', 'RW', 'C', 'D', 'G']) for (const role of ['starter', 'backup']) {
  for (const year of [2012, 2026]) for (let i = 0; i < 4; i++) defaults.update(JSON.stringify(play(career(i, pos, role, year), i)));
}
// Complete seasons, saves and consumed draws recorded from main 011244ca4 before the audition existed.
assert.equal(defaults.digest('hex'), '6c09f0099347ddbb131ac5e097c6192a879b479e639784a05fb9dfe846042a78', 'ordinary seasons changed');

let onPoints = 0, offPoints = 0, readClears = 0, wrongClears = 0, injured = 0, totalShifts = 0;
for (let i = 0; i < 128; i++) {
  const base = career(i, i % 2 ? 'LW' : 'RW', i % 3 ? 'backup' : 'starter', i % 2 ? 2026 : 2012);
  if (i % 3 === 0) base.health = 40;
  const [, ordinary] = play(structuredClone(base), i);
  const plans = [booking(base), booking(base, opposite(M.expectedKillLook(base)))];
  const reports = plans.map(plan => {
    const c = M.saveUsCareerProgramme(structuredClone(base), 'nhl', plan);
    assert.deepEqual(M.currentUsCareerProgramme(JSON.parse(JSON.stringify(c)), 'nhl').penaltyKill, plan.penaltyKill);
    const prep = M.prepareUsCareerProgramme(c, 'nhl');
    const [, { line, notes }] = play(c, i, prep);
    const kill = line.penaltyKill;
    assert.equal(line.games, ordinary.line.games);
    assert.equal(kill.shifts, Math.floor(line.games / 3));
    assert.equal(kill.shifts, kill.clears + kill.goalsAgainst);
    assert.equal(kill.unit, 'second');
    assert(M.validKillLine(line));
    assert(notes.some(note => note.includes(kill.clears + ' clears')));
    M.nhlProgress(c, M.keyedRng('progress ' + i));
    const report = M.settleUsCareerProgramme(c, line, 'nhl', prep);
    assert.equal(report.decisions[0].actual, kill.clears);
    assert.equal(M.settleUsCareerProgramme(c, line, 'nhl', prep), null);
    const review = M.nhlSeasonReview(line, c.pos).regular;
    assert(review.some(stat => stat.label === 'Penalty-kill shifts' && stat.value === String(kill.shifts)));
    return line;
  });
  const [right, wrong] = reports;
  assert.equal(right.points, wrong.points);
  assert(right.points <= ordinary.line.points);
  onPoints += right.points; offPoints += ordinary.line.points;
  readClears += right.penaltyKill.clears; wrongClears += wrong.penaltyKill.clears; totalShifts += right.penaltyKill.shifts;
  if (ordinary.notes.some(note => note.includes('Injuries bit'))) injured++;
}
assert(injured > 0, 'expected injury-shortened seasons');
assert(onPoints < offPoints * 0.96, 'used assignments must take real attacking opportunities');
assert(readClears > wrongClears + 0.1 * totalShifts, 'reading the scouting report must change clear rates');
const c = career();
const wrongReads = [];
for (let i = 0; i < 3; i++) wrongReads.push(opposite(M.killLook(c, wrongReads)));
assert.equal(M.killAuditionScore(c, wrongReads), 0);
assert.equal(M.killLook(c, ['seam', 'seam']), 'point');
const choice = booking(c);
for (const rejected of [undefined, {}, { coverage: 'zone', reads: choice.penaltyKill.reads }, { coverage: 'point', reads: wrongReads }]) {
  assert.equal(M.saveUsCareerProgramme(c, 'nhl', { ...choice, penaltyKill: rejected }), c);
}
const held = M.saveUsCareerProgramme(c, 'nhl', choice);
assert(!('programme' in M.saveUsCareerProgramme(held, 'nhl', M.usProgrammeDefaults())));
for (const change of [{ year: c.year + 1 }, { team: 'SEA' }, { retired: true }, { suspendedSeasons: 1 }, { contractYears: 0 }, { pos: 'D' }, { pos: 'C' }, { pos: 'G' }]) {
  const changed = { ...structuredClone(c), ...change };
  const plain = play(structuredClone(changed), 7);
  const attempted = play(changed, 7, { plan: held.programme });
  assert.deepEqual(attempted, plain);
}

// A high-volume older or other-club season must not outvote the actual preceding season at this club.
function previous(team = c.team, games = 36, clears = 9) {
  const shifts = Math.floor(games / 3);
  return { ...play(career(), 0)[1].line, team, year: c.year - 1, games, penaltyKill: { unit: 'second', coverage: 'point', shifts, clears, goalsAgainst: shifts - clears } };
}
const won = { ...career(), seasons: [previous()] };
const lost = { ...career(), seasons: [previous('BOS', 39, 9)] };
assert.equal(M.retainedKillRole(won), true);
assert.equal(M.retainedKillRole(lost), false);
const busy = { ...career(), seasons: [previous('BOS', 81, 20)] };
assert(busy.seasons[0].penaltyKill.clears > won.seasons[0].penaltyKill.clears);
assert.equal(M.retainedKillRole(busy), false, 'more total clears cannot overrule a poorer rate');
const traded = { ...won, team: 'SEA' };
const goalie = { ...won, pos: 'G' };
for (const other of [traded, goalie]) {
  assert.equal(M.retainedKillRole(other), false);
  const without = { ...other, seasons: other.seasons.map(({ penaltyKill, ...rest }) => rest) };
  assert.deepEqual(M.buildNhlExtension(other, () => 0.25), M.buildNhlExtension(without, () => 0.25));
  assert.deepEqual(M.buildNhlFaWindow(other, 78, () => 0.25), M.buildNhlFaWindow(without, 78, () => 0.25));
}
assert(!M.usProgrammeMenus(goalie, 'nhl').find(menu => menu.id === 'tactics').options.some(option => option.id === 'penalty-kill'));
const newClub = M.saveUsCareerProgramme(structuredClone(traded), 'nhl', booking(traded));
assert.equal(play(newClub, 2, M.prepareUsCareerProgramme(newClub, 'nhl'))[1].line.penaltyKill.unit, 'second');
assert.equal(M.expectedKillLook(won), 'seam');
for (const reject of [previous('SEA'), previous('BOS', 33, 11), { ...previous(), year: c.year - 2 },
  { ...previous(), penaltyKill: { ...previous().penaltyKill, goalsAgainst: 0 } }]) assert.equal(M.retainedKillRole({ ...career(), seasons: [reject] }), false);
assert.equal(M.retainedKillRole({ ...career(), seasons: [previous(), previous('SEA')] }), false);
for (const [subject, unit, divisor] of [[won, 'first', 2], [lost, 'second', 3]]) {
  const planned = M.saveUsCareerProgramme(structuredClone(subject), 'nhl', booking(subject));
  const [, { line }] = play(planned, 0, M.prepareUsCareerProgramme(planned, 'nhl'));
  assert.equal(line.penaltyKill.unit, unit);
  assert.equal(line.penaltyKill.shifts, Math.floor(line.games / divisor));
}
assert.equal(M.playKillShifts(c, choice.penaltyKill, 2, 80), undefined);
const rejectedOffer = M.buildNhlExtension({ ...won, ovr: 45, age: 40 }, () => 0.99);
assert.equal(rejectedOffer.offer, null);
for (const fn of [M.buildNhlExtension, (s, rng) => M.buildNhlFaWindow(s, 78, rng)]) {
  const favoured = fn(won, () => 0.25), usual = fn(lost, () => 0.25);
  const offer = favoured.offer ?? favoured.offers.find(o => o.incumbent);
  const regular = usual.offer ?? usual.offers.find(o => o.incumbent);
  assert.equal(offer.salary, +(regular.salary + Math.max(0.1, Math.round(regular.salary / 2) / 10)).toFixed(1));
  assert.equal(offer.years, regular.years);
  if (favoured.offers) {
    assert.deepEqual(favoured.offers.filter(o => !o.incumbent), usual.offers.filter(o => !o.incumbent));
    const signed = structuredClone(won);
    M.applyFaSigning(signed, offer);
    assert.equal(signed.salary, offer.salary);
  } else assert.equal(favoured.market, usual.market);
}
console.log('NHL penalty kill passed: 80 previous-engine saves, 128 paired seasons,', injured, 'injuries,', totalShifts,
  'shifts,', readClears, 'scouted clears vs', wrongClears, 'opposite;', onPoints, 'points vs', offPoints, 'ordinary. Both offer paths, signing, count/rate boundaries, reload and stale plans passed.');
