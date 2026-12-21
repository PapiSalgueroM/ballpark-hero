// Check the moving player by registration after save and summer, including
// when the manager joins an AI buyer. Summer checks skip the match calendar.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const folder = await mkdtemp(join(tmpdir(), 'cm-owner-'));
const originalRandom = Math.random, originalClock = Date.now;
const storage = new Map();
const localStorage = globalThis.localStorage;
try {
  const outfile = join(folder, 'owner.cjs');
  await build({
    stdin: { resolveDir: process.cwd(), contents: `
      export * from '@/lib/clubManager';
      export { worldRosterView } from '@/lib/clubManagerWorldRoster';
    ` },
    bundle: true, platform: 'node', format: 'cjs', outfile, alias: { '@': resolve('src') }, logLevel: 'error',
  });
  globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)),
    removeItem: key => storage.delete(key), clear: () => storage.clear() };
  const cm = createRequire(import.meta.url)(outfile);
  await cm.ensureEraRosters('era2010');
  Date.now = () => 1760000000000;
  function reload(state) {
    assert.ok(cm.saveCareer(state), 'Save must succeed');
    const loaded = cm.loadCareer();
    assert.ok(loaded && loaded.season === state.season && loaded.clubName === state.clubName && loaded.marketFit);
    return loaded;
  }
  for (const [club, era] of [['Brentford', 'now'], ['Newcastle', 'era2010']]) {
    storage.clear();
    let seed = 1;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    let career = cm.startCareer(club, era, undefined, undefined, undefined, undefined,
      { marketFit: true, inSeasonRatings: true, worldRatingTiming: true });
    let retained = 0, retired = 0, jobChecks = 0, purchases = 0;
    for (let season = 1; season <= 5; season++) {
      const moves = career.transferLog.filter(t => t.season === season && t.recruitment && !t.loan);
      const signings = moves.map(t => {
        const targets = cm.worldRosterFor(career, t.to).filter(p => p.n === t.name);
        assert.equal(targets.length, 1, JSON.stringify(t));
        const key = targets[0].worldRosterKey;
        assert.ok(key, JSON.stringify(t));
        return { ...t, key };
      });
      purchases += signings.length;
      function verify(state, afterSummer) {
        const owned = cm.worldRosterView(cm.refreshWorldRoster(state));
        for (const deal of signings) {
          const context = JSON.stringify({ season, club: state.clubName, afterSummer, deal });
          const player = owned.records.find(r => r.key === deal.key);
          assert.ok(player, context);
          const at = team => cm.worldRosterFor(state, team).filter(p => p.worldRosterKey === deal.key || p.n === deal.name);
          assert.equal(at(deal.from).length, 0, context);
          if (afterSummer && player.status === 'retired') {
            assert.equal(player.owner, null, context);
            assert.equal(at(deal.to).length, 0, context);
            retired++;
            continue;
          }
          assert.equal(player.owner, deal.to, context);
          assert.equal(player.status, 'owned', context);
          assert.deepEqual(at(deal.to).map(p => p.worldRosterKey), [deal.key], context);
          if (state.clubName === deal.to) {
            const rows = state.squad.filter(p => p.worldRosterKey === deal.key || p.name === deal.name);
            assert.deepEqual(rows.map(p => p.worldRosterKey), [deal.key], context);
            jobChecks++;
          }
          if (afterSummer) retained++;
        }
      }
      const current = reload(career);
      verify(current, false);
      const job = season === 1 && moves.find(t => t.to !== club && cm.clubAvailableInCareer(current, t.to));
      const review = cm.finishSeason({ ...current, week: current.calendar.length }).state;
      const next = cm.startNextSeason(review, job ? job.to : undefined);
      assert.equal(next.season, season + 1);
      if (job) assert.equal(next.clubName, job.to);
      career = reload(next);
      verify(career, true);
      console.log(era, season, career.clubName, { purchases, retained, retired, jobChecks });
    }
    assert.ok(jobChecks > 0 && retained > 0);
    assert.equal(retained + retired, purchases);
  }
} finally {
  Math.random = originalRandom;
  Date.now = originalClock;
  if (localStorage === undefined) delete globalThis.localStorage;
  else globalThis.localStorage = localStorage;
  await rm(folder, { recursive: true, force: true });
}
