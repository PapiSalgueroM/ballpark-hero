// Check what happens to the same four squads across two summers with and
// without renewal decisions. Both schedules start from the same random seed.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const saved = s => {
  const loaded = cm.loadCareer(JSON.stringify(cm.trimCareer(s)));
  assert.ok(loaded);
  assert.equal(s.budget, loaded.budget);
  assert.deepEqual(s.squad.map(p => [p.id, p.contractYears]), loaded.squad.map(p => [p.id, p.contractYears]));
  return loaded;
};
const top = s => s.squad.filter(p => !p.loanedOut).sort((a, b) => b.rating - a.rating).slice(0, 11);
const average = players => players.reduce((sum, p) => sum + p.rating, 0) / players.length;

function simulate(year, linked, renew) {
  Math.random = cm.keyedRng('German-abroad|' + year);
  let state = cm.turnOnNoSack(cm.startCareer('Arsenal', 'era' + year, undefined, undefined, undefined, undefined, {
    historicalGermanTier: 1, ...(linked ? { historicalGermanPyramid: 1 } : {}), historicalMatchdayCover: 1, historicUclField: true,
    europeanSeasonRules: true, europeanAccess: 2, europeanKnockoutRules: 1, europeanVisitorScorers: 1,
    marketFit: true, inSeasonRatings: true, worldRatingTiming: true,
  }));
  const start = top(state);
  const ids = new Set(start.map(p => p.id));
  let deals = 0, fees = 0;
  for (let i = 1; i <= 3; i++) {
    assert.equal(state.season, i);
    const quality = average(top(state));
    const retained = state.squad.filter(p => ids.has(p.id)).length;
    assert.ok(state.squad.length >= 16);
    if (i < 3 && renew) {
      for (const p of [...state.squad].sort((a, b) => b.rating - a.rating)) {
        if (p.contractYears !== 1 || p.age >= 34 || p.isYouth || p.generated) continue;
        const length = cm.renewalLengthOptions(state, p).filter(n => n > 1 && n <= 4).at(-1);
        if (!length) continue;
        const terms = cm.renewalTerms(p, length);
        const next = cm.renewContract(state, p.id, length);
        if (!next) continue;
        assert.equal(next.budget, Math.round((state.budget - terms.fee) * 10) / 10);
        assert.equal(next.squad.find(t => t.id === p.id).contractYears, length);
        deals++;
        fees += terms.fee;
        state = next;
      }
    }
    state = saved(state);
    for (let n = 0; n < 180 && state.week < state.calendar.length; n++) {
      state = cm.playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
    }
    assert.equal(state.week, state.calendar.length);
    assert.equal(state.world['bundesliga' + year].round, 34);
    if (i === 3) return {
      year, linked, renew, seed: state.worldSeed, initial: average(start), deals, paid: Number(fees.toFixed(1)),
      quality: Number(quality.toFixed(1)), retained, pos: cm.leaguePosition(state),
    };
    state = saved(cm.startNextSeason(saved(cm.finishSeason(state).state)));
  }
}

const original = Math.random, clock = Date.now;
try {
  Date.now = () => 1800000000000;
  for (const year of [2005, 2010, 2015, 2020]) {
    await cm.ensureEraRosters('era' + year);
    const controls = [];
    for (const linked of [false, true]) {
      for (const renew of [false, true]) {
        const run = simulate(year, linked, renew);
        assert.equal(run.deals > 0, renew);
        controls.push(run);
        console.log(JSON.stringify(run));
      }
    }
    assert.equal(new Set(controls.map(run => run.seed)).size, 1);
    assert.equal(new Set(controls.map(run => run.initial)).size, 1);
  }
} finally {
  Math.random = original;
  Date.now = clock;
}
