// Run separately from timing-sensitive component tests. All saves stay
// in a private map. Test both the ordinary career and an isolated proposal.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const storage = new Map();
globalThis.localStorage = {
  get length() { return storage.size; },
  key(i) { return [...storage.keys()][i] ?? null; },
  getItem(k) { return storage.get(k) ?? null; },
  setItem(k, v) { storage.set(k, String(v)); },
  removeItem(k) { storage.delete(k); },
  clear() { storage.clear(); },
};
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export { CAREER_RULES } from './src/hooks/useClubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
    export { saveFence } from './src/lib/saveFence';
    export { readWorldRoster } from './src/lib/clubManagerWorldRoster';
    export { ITALIAN_OPENING_2010 } from './src/data/clubManagerItalianOpening';
    export * from './src/lib/clubManagerItalianRoster';
    export * from './src/lib/clubManagerItalianLoans';
  ` }, platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { cm } = game;
await game.ensureAllEraRosters();
const league = cm.ERA_LEAGUES.era2010.find(l => l.id === 'seriea2010');
let saves = 0, peak = 0, checked = 0;
function reload(state) {
  game.saveFence.release(cm.SAVE_KEY);
  storage.clear();
  assert.equal(cm.saveCareer(state), true);
  peak = Math.max(peak, storage.get(cm.SAVE_KEY).length);
  const loaded = cm.loadCareer();
  assert.ok(loaded);
  assert.deepEqual(game.readWorldRoster(loaded), JSON.parse(JSON.stringify(game.readWorldRoster(state))));
  for (const k of ['budget', 'clubName', 'startYear', 'season', 'week', 'worldSeed', 'table']) assert.deepEqual(loaded[k], state[k]);
  saves++;
  return loaded;
}
for (const club of league.clubs) {
  Math.random = game.keyedRng('italian-contract|' + club);
  const source = cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined, game.CAREER_RULES);
  const sourceBefore = JSON.stringify(source);
  const old = game.readWorldRoster(source).records;
  const book = game.bookItalianLoans2010(source);
  assert.ok(book);
  assert.equal(JSON.stringify(source), sourceBefore);
  assert.deepEqual(book.records.slice(0, old.length), old);
  assert.equal(book.records.length, old.length + 78);
  assert.equal(game.bookItalianLoans2010({ ...source, worldRoster: book }), null);
  const loaded = reload({ ...source, worldRoster: book });
  const original = reload(source);
  assert.equal(game.readWorldRoster(original).records.length, old.length);
  const active = game.italianBorrowings2010(loaded, '2010-09-01');
  assert.equal(active.length, 78);
  const opening = game.italianRegistrationDay2010(loaded, '2010-09-01');
  const closing = game.italianRegistrationDay2010(loaded, '2011-06-30');
  assert.ok(opening && closing);
  const clubs = new Set(active.flatMap(l => [l.parent, l.club]));
  const before = new Map(), after = new Map();
  for (const team of clubs) {
    const base = (game.italianSquad2010(team, source.worldSeed, 1) ?? []).map(p => cm.bakedToCMPlayer(p));
    for (const [day, list] of [[opening, before], [closing, after]]) {
      for (const player of day.club(team, base)) {
        if (!player.worldRosterKey) continue;
        assert.ok(!list.has(player.worldRosterKey), player.name);
        list.set(player.worldRosterKey, [team, player]);
      }
    }
  }
  for (const { key, club: borrower, parent, player } of active) {
    assert.equal(before.get(key)[0], borrower);
    assert.equal(after.get(key)[0], parent);
    assert.equal(before.get(key)[1].loanFrom, parent);
    assert.equal(opening.transferHold(borrower, player), 'loan');
    assert.equal(closing.transferHold(parent, after.get(key)[1]), null);
    assert.ok(!after.get(key)[1].onLoan);
    checked++;
  }
  assert.equal(game.italianBorrowings2010(loaded, '2011-06-30').length, 0);
}
assert.equal(saves, 40);
console.log('20 first-division clubs, saves', saves, 'parent and borrower checks', checked, 'largest save', peak);
