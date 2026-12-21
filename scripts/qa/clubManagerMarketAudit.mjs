// Paired manager worlds. Run from the repository root. No saved career,
// browser or outbound service is involved. --play includes the actual
// league and cup calendar, January dealings, injuries and season review.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const folder = await mkdtemp(join(tmpdir(), 'cm-market-fit-'));
const outfile = join(folder, 'engine.cjs');
const originalRandom = Math.random;
const originalClock = Date.now;
try {
  await build({
    entryPoints: ['src/lib/clubManager.ts'], outfile, platform: 'node', format: 'cjs',
    bundle: true, alias: { '@': resolve('src') }, logLevel: 'error',
  });
  const cm = createRequire(import.meta.url)(outfile);
  await cm.ensureEraRosters('era2010');
  Date.now = () => 1760000000000;
  const seeds = Number(process.env.CM_AUDIT_SEEDS || 6);
  const play = process.argv.includes('--play');
  assert.ok(Number.isSafeInteger(seeds) && seeds > 0 && seeds <= 200);
  for (const marketFit of [false, true]) {
    const total = { summers: 0, winterWindows: 0, matches: 0, reviews: 0, dismissals: 0,
      moves: 0, spendOverruns: 0, movedAgain: 0, empty: 0, reasons: {} };
    for (const [club, era] of [['Brentford', 'now'], ['Newcastle', 'era2010']]) {
      for (let seed = 1; seed <= seeds; seed++) {
        let n = seed;
        Math.random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
        let state = cm.startCareer(club, era, undefined, undefined, undefined, undefined, marketFit ? { marketFit: true } : {});
        let previous = [];
        for (let season = 1; season <= 3; season++) {
          assert.equal(state.season, season);
          assert.equal(!!state.marketFit, marketFit);
          total.summers++;
          if (play) {
            let steps = 0;
            while (state.week < state.calendar.length && !state.sacked) {
              const before = state.week;
              const step = cm.playNextEntry(state, { skipHalftime: true });
              state = step.state;
              assert.ok(!step.blocked, step.blocked);
              assert.ok(++steps < 120 && state.week > before, 'Career must advance');
              if (step.kind === 'window') total.winterWindows++;
              if (step.kind === 'match') total.matches++;
              if (step.kind === 'seasonOver') break;
            }
          }
          const spend = new Map();
          const deals = state.transferLog.filter(t => t.season === season && !t.loan && t.from !== club && t.to !== club);
          total.moves += deals.length;
          if (!deals.length) total.empty++;
          for (const t of deals) {
            const budget = cm.eraClubDefFor(t.to, state.eraId, state).budget;
            spend.set(t.to, (spend.get(t.to) ?? 0) + Math.round(t.fee * 10));
            if (spend.get(t.to) > Math.round(budget * 10)) total.spendOverruns++;
            if (previous.some(p => p.name === t.name && p.to === t.from)) total.movedAgain++;
            if (marketFit) {
              assert.ok(['starter', 'rotation', 'prospect', 'vacancy'].includes(t.recruitment), JSON.stringify(t));
              total.reasons[t.recruitment] = (total.reasons[t.recruitment] ?? 0) + 1;
              assert.ok(cm.worldRosterFor(state, t.to).some(p => p.n === t.name), JSON.stringify(t));
              assert.ok(!cm.worldRosterFor(state, t.from).some(p => p.n === t.name), JSON.stringify(t));
            } else assert.equal(t.recruitment, undefined);
          }
          previous = deals;
          if (play) {
            if (state.sacked) { total.dismissals++; break; }
            assert.equal(state.week, state.calendar.length);
            state = cm.finishSeason(state).state;
            total.reviews++;
            if (state.sacked) { total.dismissals++; break; }
            if (season < 3) state = cm.startNextSeason(state);
          } else if (season < 3) state = cm.startNextSeason({ ...state, pendingSummary: { season, club, position: 9 } });
        }
      }
    }
    console.log(marketFit ? 'New managers' : 'Existing rules', total);
    if (marketFit) {
      assert.equal(total.spendOverruns, 0);
      assert.equal(total.movedAgain, 0);
      assert.ok(total.moves > 0);
      if (play) assert.ok(total.matches && total.winterWindows && total.reviews);
    }
  }
} finally {
  Date.now = originalClock;
  Math.random = originalRandom;
  await rm(folder, { recursive: true, force: true });
}
