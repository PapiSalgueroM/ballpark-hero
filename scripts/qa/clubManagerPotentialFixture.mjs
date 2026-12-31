// Same generated club for local and published report checks.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

export async function createFixture() {
  const folder = await mkdtemp(join(tmpdir(), 'cm-potential-'));
  const outfile = join(folder, 'career.cjs');
  try {
    await build({
      stdin: { contents: `
        import { startCareer, startNextSeason, resolveXI, sellValue, SAVE_KEY } from '@/lib/clubManager';
        import { reviewPotential } from '@/lib/clubManagerPotential';
        const initial = startCareer('Everton', 'now', undefined, undefined, undefined, undefined, { inSeasonRatings: true });
        const a = initial.squad.find(p => !p.onLoan && p.age <= 24);
        Object.assign(a, { potential: 85, rating: 78, contractYears: 4, apps: 24, ratingSum: 180, recentGrades: [80, 73, 72, 75, 76] });
        const context = { club: initial.clubName, firstDay: '2026-08-01', lastDay: '2027-05-31', season: initial.season };
        for (let world = 0; world < 512; world++) {
          if (reviewPotential(a, { ...context, world }) !== a) { initial.worldSeed = world; break; }
        }
        initial.pendingSummary = { season: initial.season, club: initial.clubName, position: 10 };
        const state = startNextSeason(initial);
        const inSeason = startCareer('Everton', 'now', undefined, undefined, undefined, undefined, { inSeasonRatings: true });
        const [hot, cold, newPlayer] = resolveXI(inSeason).filter(p => p && !p.onLoan);
        for (const [p, grades] of [[hot, [90,91,88,91,90]], [cold, [50,49,51,48,52]], [newPlayer, [99,99]]]) {
          Object.assign(p, { rating: 78, value: 50, contractYears: 3, apps: grades.length,
            ratingSum: grades.reduce((a, b) => a + b, 0) / 10, recentGrades: grades });
        }
        module.exports = { key: SAVE_KEY, save: JSON.stringify(state), a, formSave: JSON.stringify(inSeason),
          players: [hot, cold, newPlayer].map(p => ({ id: p.id, sale: sellValue(p), grades: p.recentGrades })) };
      `, resolveDir: process.cwd() },
      bundle: true, platform: 'node', format: 'cjs', outfile, alias: { '@': resolve('src') }, logLevel: 'error',
    });
    return createRequire(import.meta.url)(outfile);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
