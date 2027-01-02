// Compare historical and current Club Manager draws without writing game storage.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function tape(seed, run) {
  const original = Math.random;
  let draws = 0;
  Math.random = () => {
    draws++;
    seed = (seed + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(seed ^ seed >>> 15, seed | 1);
    mixed ^= mixed + Math.imul(mixed ^ mixed >>> 7, mixed | 61);
    return ((mixed ^ mixed >>> 14) >>> 0) / 4294967296;
  };
  try { return { value: run(), draws }; } finally { Math.random = original; }
}


const betis = process.argv.includes('--betis');
const cups = betis || process.argv.includes('--cups');
const path = betis ? 'src/test/fixtures/clubManagerBetisSummer.json' : cups ? 'src/test/fixtures/clubManagerCupOpenings.json' : 'src/test/fixtures/clubManagerScorerDraws.json';
const archive = cups ? [
  { revision: '7260aa3c01da6b7f44a728542ef813e783618ff7', tree: 'ee5b61169e5227f2918a4729d2bf091c565ac743',
    entries: betis ? [['Real Betis', 212241]] : [['Everton', 982026], ['Liverpool', 987427], ['Everton', 982031], ['Real Betis', 212241]] },
] : [
  { revision: '7260aa3c01da6b7f44a728542ef813e783618ff7', tree: 'ee5b61169e5227f2918a4729d2bf091c565ac743',
    entries: [['Club Brugge', 115366], ['Real Madrid', 116137], ['Real Madrid', 119735]] },
  { revision: '4b66afb8d241c047bbd1464cf840ac31223ca180', tree: '7924ff1a147829ef59313c8ea9eecc2de9092af1',
    entries: [['Chelsea', 0x1503b]] },
];
// Only capture unplayed editions. Betis earn the second-season draw via the
// original first year. No goals from the season being tested are inputs.
const rows = [];
for (const {revision, tree, entries} of archive) {
  assert.equal(execFileSync('git', ['rev-parse',revision+'^{tree}'],{encoding:'utf8'}).trim(), tree);
  const work = mkdtempSync(join(tmpdir(), 'ucl-openings-'));
  const now = Date.now;
  try {
    const tar = execFileSync('git', ['archive', '--format=tar', revision, 'src', 'scripts/lib',
      'package.json', 'tsconfig.app.json', 'tsconfig.json'], { maxBuffer: 128 * 1024 * 1024 });
    execFileSync('tar',['-xf','-','-C',work],{input:tar});
    const { outputFiles } = await build({ entryPoints: [join(work,'src/lib/clubManager.ts')], absWorkingDir:work,
      platform:'node',format:'esm', bundle:true,write:false,logLevel:'error',alias:{'@':join(work,'src')},
      nodePaths:[join(process.cwd(),'node_modules')] });
    const engine = await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
    Date.now = () => 1791633600000;
    for (const [club,seed] of entries) {
      const {value,draws} = tape(seed, () => engine.startCareer(club));
      assert.equal(value.week,0);
      assert.equal(value.clubName,club);
      assert.equal(value.season,1);
      assert.equal(value.history.length,0);
      if (cups) {
        assert.equal(value.cupBracket?.some(tie => tie.winner) ?? false, false);
        assert.equal(value.resultLog?.length ?? 0, 0);
      } else if (club !== 'Chelsea') assert.equal(value.uclGroup.opponents.length,3);
      else assert.equal(value.worldComps.ucl.clubs.length,36);
      if (betis) {
        let state = value;
        for (let step = 0; step < 400 && state.week < state.calendar.length; step++) {
          state = tape(seed + 1 + step, () => engine.playNextEntry(state, { skipHalftime: true, noCoach: true })).value.state;
        }
        assert.equal(state.week, state.calendar.length);
        const finished = tape(seed + 160, () => engine.finishSeason(state)).value.state;
        const opened = tape(seed + 161, () => engine.startNextSeason(finished));
        assert.equal(opened.value.season, 2);
        assert.equal(opened.value.week, 0);
        assert.equal(opened.value.worldComps.uel.me, club);
        assert.equal(engine.worldCompNightsDone(opened.value, 'uel'), 0);
        assert.equal(opened.value.worldComps.uel.scorers.players.length, 0);
        rows.push({ revision, club, seed, ...opened });
      } else rows.push({ revision, club, seed, draws, value });
    }
  } finally {
    Date.now = now;
    rmSync(work,{recursive:true,force:true});
  }
}
const bytes = JSON.stringify(rows) + '\n';
if (process.argv.includes('--capture')) writeFileSync(path,bytes,{flag:'wx'});
assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),createHash('sha256').update(bytes).digest('hex'));
console.log(betis ? 'Original Betis week-zero save matches' : 'Four original week-zero saves match',bytes.length,createHash('sha256').update(bytes).digest('hex'));
