// Run both sides of the June return and both dates of Ben Yedder's first season.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { acceptJob, latest } from './clubManagerEraContinuity.mjs';
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { entryDatesOf, joinClubNow } from './src/lib/clubManagerCalendar';
    export { isoDate } from './src/lib/calDate';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await cm.ensureAllEraRosters();
let tick = Date.UTC(2010, 7, 1);
Date.now = () => tick++;
const open = (club, historicalRoster) => {
  Math.random = cm.keyedRng('Toulouse 2010 | ' + club);
  return cm.turnOnNoSack(cm.startCareer(club, 'era2010', undefined, undefined, undefined, undefined,
    { ...latest, latestRosters: false, historicalRoster, historicalTransferCover: 1 }));
};
const resume = s => {
  const held = cm.loadCareer(JSON.stringify(cm.trimCareer(s)));
  assert.ok(held);
  assert.equal(held.historicalRoster, 20100915);
  assert.equal(held.budget, s.budget);
  return held;
};

const name = 'Wissam Ben Yedder';
const ben = s => s.squad.filter(p => p.name === name);
const day = s => cm.isoDate(cm.entryDatesOf(s)[s.week] ?? { y: 2011, m: 6, d: 30 });
const loans = ['Adrián Gunino', 'Federico Santander', 'Yannis Tafer'];
for (const mode of ['call up', 'wait', 'release', 'parent']) {
  const club = mode === 'parent' ? 'Lyon' : 'Toulouse';
  let state = resume(cm.beginLeagueCoachSeason(open(club, 20100915)));
  let matches = 0, reloads = 0, first, released;
  for (let n = 0; n < 110; n++) {
    const today = day(state);
    if (mode === 'parent') {
      assert.equal(state.loanedOut.filter(l => l.player.name === 'Yannis Tafer').length, 1);
      assert.ok(!state.squad.some(p => p.name === 'Yannis Tafer'));
      assert.equal(cm.callUpBenYedder10(state), null);
    } else {
      assert.deepEqual(state.squad.filter(p => p.openingLoan).map(p => p.name).sort(), loans);
      if (today < '2010-08-21') {
        assert.equal(cm.benYedderStatus(state), 'waiting');
        assert.equal(cm.callUpBenYedder10(state), null);
      } else if (today < '2010-10-15' && mode === 'call up' && !first) {
        assert.equal(cm.benYedderStatus(state), 'available');
        state = resume(cm.callUpBenYedder10(state));
        assert.equal(cm.benYedderStatus(state), 'selected');
        assert.equal(cm.releasePlayer(state, ben(state)[0].id), null);
        assert.equal(cm.callUpBenYedder10(state), null);
      }
      const due = today >= (mode === 'call up' ? '2010-08-21' : '2010-10-15');
      assert.equal(ben(state).length, Number(due && !released), mode + ' ' + today);
      if (due && !released) {
        first ??= [today, ben(state)[0].id];
        assert.equal(ben(state)[0].id, first[1]);
        if (mode === 'release') {
          state = resume(cm.releasePlayer(state, first[1]));
          released = today;
          assert.equal(ben(state).length, 0);
        }
      }
    }
    const step = cm.playNextEntry(state, { skipHalftime: true });
    assert.ok(!step.blocked);
    if (step.kind === 'match') matches++;
    state = resume(step.state);
    reloads++;
    if (step.kind === 'seasonOver') break;
  }
  assert.ok(matches >= 38);
  const summer = resume(cm.startNextSeason(state));
  assert.equal(summer.season, 2);
  const returns = summer.squad.filter(p => loans.includes(p.name));
  assert.deepEqual(returns.map(p => p.name), mode === 'parent' ? ['Yannis Tafer'] : []);
  assert.ok(returns.every(p => !p.openingLoan && !p.onLoan));
  assert.equal((summer.loanedOut ?? []).some(l => l.player.name === 'Yannis Tafer'), false);
  assert.equal(ben(summer).length, Number(mode === 'call up' || mode === 'wait'));
  console.log(club, mode, first?.[0], matches, 'games', reloads, 'entry reloads and summer return');
}

// Branch a real August and October career into a new job on each side.
const change = (state, club) => resume(acceptJob({ cm, joinClubNow: cm.joinClubNow }, structuredClone(state), club));
let host = resume(cm.beginLeagueCoachSeason(open('Arsenal', 20100915)));
for (const marker of ['2010-08-21', '2010-10-15']) {
  while (day(host) < marker) {
    const step = cm.playNextEntry(host, { skipHalftime: true });
    assert.ok(!step.blocked && step.kind !== 'seasonOver');
    host = resume(step.state);
  }
  const joined = change(host, 'Toulouse');
  assert.deepEqual(joined.squad.filter(p => p.openingLoan).map(p => p.name).sort(), loans);
  if (marker === '2010-08-21') {
    assert.equal(cm.benYedderStatus(joined), 'available');
    assert.equal(ben(resume(cm.callUpBenYedder10(joined))).length, 1);
  } else {
    assert.equal(ben(joined).length, 1);
    assert.equal(cm.callUpBenYedder10(joined), null);
    assert.equal(cm.loadCareer(JSON.stringify({ ...joined, loanHandover10: '2010-10-14' })), null);
  }
  const lyon = change(host, 'Lyon');
  assert.equal(lyon.squad.filter(p => p.name === 'Yannis Tafer').length, 0);
  assert.equal(lyon.loanedOut.filter(l => l.player.name === 'Yannis Tafer').length, 1);
  console.log('Joined both clubs after', marker, 'and reloaded with the right registrations');
}
