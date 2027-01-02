// Compare the same 2020 opening squad with and without management.
// This is a controlled five-year comparison, not a league balance target.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { ensureEraRosters } from './src/lib/clubManagerEras';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await cm.ensureEraRosters('era2020');
const random = Math.random;
const now = Date.now;
const sample = state => {
  const best = state.squad.map(p => p.rating).sort((a,b) => b-a).slice(0,11);
  const xi = cm.effectiveXIWithSlots(state);
  assert.equal(new Set(xi.map(({p}) => p.id)).size, xi.length);
  assert.equal(best.length, 11);
  assert.ok(best.every(n => Number.isFinite(n) && n >= 1 && n <= 99));
  return {
    size: state.squad.length, starters: xi.length,
    top: Math.round(best.reduce((a,b) => a+b) * 10 / 11) / 10,
    strength: Math.round(cm.matchStrengthNow(state) * 10) / 10,
    expiring: state.squad.filter(p => !p.onLoan && p.contractYears === 1).length,
  };
};

function compare(club, policy) {
  Math.random = cm.keyedRng('36 clubs|2020|' + club);
  let s = cm.turnOnNoSack(cm.startCareer(club, 'era2020', undefined, undefined, undefined, undefined, {
    historicUclField: true, europeanSeasonRules: true,
  }));
  const summary = [];
  for (let year = 2020; year <= 2024; year++) {
    assert.equal(cm.worldYear(s), year);
    assert.equal(cm.europeanAwayGoalsApply(s), year === 2020);
    const opening = sample(s);
    const previous = new Set(s.squad.map(p => p.id));
    let renewed = 0;
    if (policy === 'renew' || policy === 'both') {
      const expiring = s.squad.filter(p => !p.onLoan && p.contractYears === 1)
        .sort((a,b) => b.rating - a.rating);
      for (const player of expiring) {
        const next = cm.renewContract(s, player.id);
        if (!next) continue;
        assert.ok(next.budget <= s.budget);
        s = next;
        renewed++;
      }
    }
    for (let i = 0; i < 160 && s.week < s.calendar.length; i++) {
      if (policy === 'select' || policy === 'both') {
        const squad = cm.withUpcomingMatchAvailability(s).squad;
        s = { ...s, xiIds: cm.autoPickXI(squad, cm.FORMATIONS[s.formationIndex], true) };
      }
      s = cm.playNextEntry(s, { skipHalftime: true, noCoach: true }).state;
    }
    assert.equal(s.week, s.calendar.length);
    const end = cm.finishSeason(s);
    const row = end.state.history.at(-1);
    assert.equal(row.season, s.season);
    assert.equal(row.club, club);
    assert.equal(end.summary.position, row.position);
    const next = cm.startNextSeason(end.state);
    const restored = cm.loadCareer(JSON.stringify(cm.trimCareer(next)));
    assert.equal(restored.history.length, year - 2019);
    assert.deepEqual(restored.history, JSON.parse(JSON.stringify(next.history)));
    assert.equal(restored.clubName, club);
    assert.equal(restored.europeanSeasonRules, true);
    const kept = restored.squad.filter(p => previous.has(p.id)).length;
    summary.push({ year, ...opening, renewed, kept, points:row.points, position:row.position });
    s = restored;
  }
  return summary;
}

try {
  Date.now = () => 1791633600000;
  for (const club of ['Real Madrid','Everton']) {
    const histories = {};
    for (const policy of ['none','select','renew','both']) {
      histories[policy] = compare(club,policy);
      console.log(JSON.stringify({club,policy,history: histories[policy]}));
    }
    const opening = ({size,starters,top,strength,expiring}) => [size,starters,top,strength,expiring];
    for (const seasons of Object.values(histories)) assert.deepEqual(opening(seasons[0]),opening(histories.none[0]));
  }
} finally { Math.random = random; Date.now = now; }
