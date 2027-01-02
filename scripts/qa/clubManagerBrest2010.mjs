// Exercise the 2010 clubs and lenders, or pass --france-2015 for the next edition.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { acceptJob, latest } from './clubManagerEraContinuity.mjs';
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/clubManager';
    export { entryDatesOf, joinClubNow } from './src/lib/clubManagerCalendar';
    export { worldRosterView, worldRosterOwner } from './src/lib/clubManagerWorldRoster';
    export { isoDate } from './src/lib/calDate';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await cm.ensureAllEraRosters();
const france15 = process.argv.includes('--france-2015');
const edition = france15 ? 20150903 : 20100916;
let tick = Date.UTC(france15 ? 2015 : 2010, 7, 1);
Date.now = () => tick++;
const open = (club, historicalRoster) => {
  Math.random = cm.keyedRng((france15 ? 'France 2015 | ' : 'Promoted clubs 2010 | ') + club);
  return cm.turnOnNoSack(cm.startCareer(club, france15 ? 'era2015' : 'era2010', undefined, undefined, undefined, undefined,
    { ...latest, latestRosters: false, historicalRoster, historicalTransferCover: 1 }));
};
const resume = s => {
  const held = cm.loadCareer(JSON.stringify(cm.trimCareer(s)));
  assert.ok(held);
  assert.equal(held.historicalRoster, edition);
  assert.equal(held.budget, s.budget);
  return held;
};
const loans = france15 ? [
  ['GFC Ajaccio', 'Issiaga Sylla', 'Toulouse'],
  ['GFC Ajaccio', 'Alexandre Coeff', 'Udinese'],
  ['Nantes', 'Ermir Lenjani', 'Rennes'],
  ['Nantes', 'Adryan', 'Flamengo'],
  ['Nantes', 'Youssouf Sabaly', 'PSG'],
] : [
  ['Brest', 'Johan Martial', 'Bastia'],
  ['Brest', "Granddi N'Goyi", 'PSG'],
  ['Arles-Avignon', 'Jean-Alain Fanchone', 'Strasbourg'],
  ['Arles-Avignon', 'Kamel Ghilas', 'Hull City'],
  ['Arles-Avignon', 'Vincent Planté', 'Saint-Étienne'],
  ['Arles-Avignon', 'Rémy Cabella', 'Montpellier'],
  ['Arles-Avignon', 'Yann Kermorgant', 'Leicester City'],
  ['Arles-Avignon', 'Loïc Abenzoar', 'Lyon B'],
  ['Arles-Avignon', 'Johnathan', 'Goiás'],
];
const clubs = france15 ? ['GFC Ajaccio', 'Angers', 'Nantes', 'Toulouse', 'Udinese', 'Rennes', 'PSG'] : ['Brest', 'Arles-Avignon', 'PSG', 'Saint-Étienne', 'Montpellier'];
const registrations = s => cm.worldRosterView(s).records.filter(r => loans.some(([, n]) => n === r.origin.name));
const kickoff = name => resume(cm.beginLeagueCoachSeason(open(name, edition)));
function check(state) {
  const records = registrations(state);
  assert.equal(records.length, loans.length);
  for (const [club, name, owner] of loans) {
    const [r] = records.filter(r => r.origin.name === name);
    assert.equal(r.origin.club, club);
    assert.equal(cm.worldRosterOwner(state, r.key), owner);
    const playing = state.squad.filter(p => p.name === name || p.worldRosterKey === r.key);
    const out = (state.loanedOut ?? []).filter(l => l.player.name === name || l.player.worldRosterKey === r.key);
    const borrower = state.season === 1;
    assert.equal(playing.length, Number(state.clubName === (borrower ? club : owner)), name);
    assert.equal(out.length, Number(borrower && state.clubName === owner), name);
    if (playing.length) {
      const [p] = playing;
      assert.equal(p.worldRosterKey, r.key);
      assert.equal(!!p.openingLoan, borrower);
      assert.equal(!!p.onLoan, borrower);
      if (borrower) {
        assert.equal(p.loanFrom, owner);
        assert.equal(p.loanOptionFee, undefined);
        assert.equal(p.loanBreakFee, undefined);
        assert.equal(cm.releasePlayer(state, p.id), null);
      }
    }
    if (out.length) assert.equal(out[0].club, club);
  }
}
let host = kickoff('Arsenal');
while (cm.isoDate(cm.entryDatesOf(host)[host.week]) < (france15 ? '2015-11-01' : '2010-11-01')) {
  const step = cm.playNextEntry(host, { skipHalftime: true });
  assert.ok(!step.blocked && step.kind !== 'seasonOver');
  host = resume(step.state);
}
for (const club of clubs) {
  const joined = resume(acceptJob({ cm, joinClubNow: cm.joinClubNow }, structuredClone(host), club));
  check(joined);
  assert.equal(joined.clubName, club);
  console.log('Job resumed', club, joined.week, 'with', loans.length, 'ownership and registration checks');
}
for (const club of clubs) {
  let state = kickoff(club);
  let matches = 0, reloads = 0;
  check(state);
  for (let n = 0; n < 110; n++) {
    const step = cm.playNextEntry(state, { skipHalftime: true });
    assert.ok(!step.blocked);
    if (step.kind === 'match') matches++;
    state = resume(step.state);
    reloads++;
    check(state);
    if (step.kind === 'seasonOver') break;
  }
  assert.ok(matches >= 38);
  const summer = resume(cm.startNextSeason(state));
  assert.equal(summer.season, 2);
  check(summer);
  const step = cm.playNextEntry(summer, { skipHalftime: true });
  assert.ok(!step.blocked);
  check(resume(step.state));
  console.log(club, matches, 'games', reloads, 'entry reloads, all', loans.length, 'returns intact through next kickoff');
}
