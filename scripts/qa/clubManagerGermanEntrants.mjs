// Compare candidate teams with source records and an actual reloaded
// summer. This is offline preparation. Nothing writes a player or club.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { POS_MAP, gbpM, ratingOf, readShippedEra } from '../lib/eraBakeExtend.mjs';

const evidence = JSON.parse(readFileSync('scripts/data/clubManagerGermanSummer.json', 'utf8'));
const key = name => name.normalize('NFKD').toLowerCase().replace(/ß/g, 'ss').replace(/ı/g, 'i').replace(/[^a-z0-9]/g, '');


function evaluate(record, year, occupied) {
  if (record.owner) return 'openingEmployer';
  if (record.through) return 'leftInWindow';
  if (record.conflict) return 'conflictingYear';
  if (!record.appearances || !record.kicker || !(record.dfb || record.fussballdaten)) return 'incomplete';
  if (record.kicker !== (record.dfb || record.fussballdaten) || year - 1 - record.kicker !== record.age) return 'conflictingYear';
  if (occupied.has(key(record.name))) return 'inSave';
  return 'candidate';
}

const byYear = new Map();
function sourceClubs(year) {
  if (byYear.has(year)) return byYear.get(year);
  const clubs = evidence.clubs.filter(t => t.year === year);
  assert.equal(clubs.length, 3);
  assert.equal(new Set(clubs.map(t => t.club)).size, 3);
  const opening = readShippedEra('src/data/clubManagerEra' + (year - 1) + '.ts', 'ERA' + (year - 1));
  const owners = new Map();
  for (const [club, rows] of opening.clubs) for (const player of rows) owners.set(key(player.n), club);
  const seen = new Set();
  for (const t of clubs) {
    assert.ok(!opening.clubs.has(t.club));
    const league = t.route === 'direct' ? 'bundesliga' : '2-bundesliga';
    const edition = year + '-' + String(year + 1).slice(-2);
    assert.ok(t.dfb.startsWith('https://datencenter.dfb.de/datencenter/' + league + '/' + year + '-'));
    assert.ok(t.kicker.startsWith('https://www.kicker.de/') && t.kicker.endsWith('/kader/' + league + '/' + edition));
    for (const row of t.records) {
      const id = key(row.name);
      assert.ok(id && !seen.has(id), row.name);
      seen.add(id);
      assert.equal(row.owner, owners.get(id), row.name + ' original employer');
      assert.ok(POS_MAP[row.position] && row.usd > 0 && Number.isSafeInteger(row.usd) && Number.isSafeInteger(row.age));
      if (row.fussballdaten) assert.ok(t.fussballdaten.endsWith('/' + (year + 1) + '/kader/'));
      if (row.through) assert.match(row.through, new RegExp('^' + year + '-0[78]-[0-3][0-9]$'));
      if (row.appearances) assert.ok(Number.isInteger(row.appearances) && row.appearances <= 34 && row.appearances > 0);
      if (row.conflict) assert.notEqual(row.dfb, row.kicker);
    }
  }
  byYear.set(year, clubs);
  return clubs;
}

export function checkEntrants(cm, state, arriving) {
  const year = cm.worldYear(state);
  const teams = sourceClubs(year);
  const era = 'era' + (year - 1);
  assert.equal(state.eraId, era);
  const before = JSON.stringify(state);
  const ledger = cm.germanLedgerName;
  const result = cm.recordedGermanPlayoff(year - 1);
  const record = cm.germanSecondTierRecord(year - 1);
  assert.deepEqual(teams.map(t => t.club).sort(), record.slice(0, 3).map(r => r.club).sort());
  assert.deepEqual(record.filter(r => r.promoted).map(r => ledger(r.club)).sort(), arriving.slice().sort());
  const direct = teams.filter(t => t.route === 'direct').map(t => ledger(t.club));
  const playoff = teams.filter(t => t.route === 'playoff').map(t => ledger(t.club));
  assert.deepEqual(direct.slice().sort(), arriving.slice().sort());
  assert.deepEqual(playoff, result ? [result.second] : []);
  const field = cm.ERA_LEAGUES[era];
  const players = new Set(state.squad.map(p => key(p.name)));
  for (const agent of state.freeAgents ?? []) players.add(key(agent.name));
  const held = cm.worldRosterView(state);
  if (state.worldRoster) assert.ok(held);
  for (const row of held?.records ?? []) {
    players.add(key(row.origin.name));
    players.add(key(row.player.name));
  }
  for (const league of field) for (const club of league.clubs) {
    for (const p of cm.worldRosterFor(state, club)) players.add(key(p.n));
  }
  const totals = {};
  const squads = [];
  const allClubs = [...field, { clubs: teams.map(t => t.club) }];
  const excluded = new Set(state.squad.map(p => p.name));
  for (const team of teams) {
    const rows = [];
    for (const r of team.records) {
      const verdict = evaluate(r, year, players);
      totals[verdict] = 1 + (totals[verdict] || 0);
      if (verdict !== 'candidate') continue;
      assert.equal(evaluate(r, year, new Set([key(r.name.toUpperCase())])), 'inSave');
      const raw = ratingOf(r.usd);
      const level = cm.eraUpliftRating(era, raw);
      const rating = cm.readInWorld(raw, r.age, {
        stretch: n => cm.eraUpliftRating(era, n), top: cm.eraTop(era), ageShift: cm.ERA_RATING_AGE_SHIFT,
      }).rating;
      assert.ok(Number.isSafeInteger(rating) && rating > 0 && rating <= cm.eraTop(era));
      rows.push({ n: r.name, p: POS_MAP[r.position], a: r.age, r: rating, v: gbpM(r.usd),
        anchor: level, since: year, ...(rating !== level && { lv: level }) });
      players.add(key(r.name));
    }
    const build = () => cm.historicalOpponentSquad(rows, team.club, era, state.season, excluded, cm.groupOf, allClubs);
    const list = build();
    assert.deepEqual(list, build());
    assert.ok(list.some(p => p.p === 'GK') && list.filter(p => p.p !== 'GK').length >= 10);
    assert.ok(list.slice(rows.length).every(p => p.g && p.matchdayCover === 1));
    assert.equal(new Set(list.map(p => key(p.n))).size, list.length);
    squads.push([team.club, rows.length, list.length - rows.length]);
  }
  assert.equal(JSON.stringify(state), before);
  return { summer: year, totals, squads };
}
