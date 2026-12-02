/* Offline identity, clue and schedule audit. --freeze-from <file> encodes the
   verified v1 arrangement. A normal run needs only committed files. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const proofPath = path.join(root, 'scripts/data/soccerGridStartingXisV1.json');
const runtimePath = path.join(root, 'src/data/soccerGridStartingXisV1.json');
const sha = buffer => createHash('sha256').update(buffer).digest('hex');
const captureHash = '8768ef626000ed3da35f4f096558095ae88f6e12736a78055bc5360f79344796';
const orderingHash = '6028eda52091d62c286596ecaec74639eee5739286486383008287309589d8d4';
const layoutHash = '5d79b3c3750267bbdcbc831309c9ccb009aa7e112e37b8eb0871049dd1828d85';
const boardCount = 256;
const calendarStart = '2026-12-02';

const shards = Array.from({ length: 6 }, (_, i) => fs.readFileSync(path.join(root, 'scripts/data/missingXiVerified2026-10', 'shard-' + (i+1) + '.json')));
const lineups = new Map(shards.flatMap(shard => JSON.parse(shard).lineups).map(lineup => [lineup.id, lineup]));
const captureBytes = fs.readFileSync(proofPath);
assert.equal(sha(captureBytes), captureHash, 'identity capture changed from the verified match reads');
const capture = JSON.parse(captureBytes);
assert.equal(capture.inputHash, sha(Buffer.concat(shards)), 'lineup evidence changed since the identity capture');
const norm = name => String(name ?? '').normalize('NFKD').toLowerCase().replace(/[’']/g, '')
  .replace(/[øłðþß]/g, a => ({ ø:'o', ł:'l', ð:'d', þ:'th', ß:'ss' }[a]))
  .replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
const teamAliases = { inter:'inter milan', internazionale:'inter milan', 'fc internazionale':'inter milan',
  milan:'ac milan', 'fc barcelona':'barcelona', 'atletico de madrid':'atletico madrid',
  'bayern munchen':'bayern munich', 'fc bayern munchen':'bayern munich', psg:'paris saint germain',
  'man utd':'manchester united', 'man city':'manchester city', tottenham:'tottenham hotspur',
  'korea republic':'south korea', 'republic of ireland':'ireland', 'united states':'usa',
  'real madrid cf':'real madrid', 'arsenal fc':'arsenal', 'juventus fc':'juventus', dortmund:'borussia dortmund' };
const teamKey = team => teamAliases[norm(team)] ?? norm(team);
const n = items => new Set(items).size;
const espn = source => /(^|\.)espn\.(?:com|co\.uk|in|com\.au|com\.br|com\.ar|com\.mx)$/.test(String(source.host).toLowerCase());
const eventOf = source => source.url.match(/(?:gameId\/|event=|gameId=)(\d+)/i)?.[1];

function verifySources(fixtures) {
  assert.equal(n(fixtures.map(f => f.archiveId)), fixtures.length);
  for (const f of fixtures) {
    const lined = lineups.get(f.archiveId);
    assert(lined && lined.verdict !== 'held');
    assert(lined.sources.some(s => espn(s) && s.xi && s.url === f.espn && eventOf(s) === f.event));
    const independent = lined.sources.filter(s => s.xi && !espn(s) && /^https?:\/\//.test(s.url ?? ''));
    assert(independent.length > 0);
    assert.deepEqual(f.corroboration, independent.map(s => s.url));
    assert.deepEqual([f.team, f.opponent, f.date, f.competition],
      [lined.fields.team, lined.fields.opponent, lined.fields.matchDate, lined.fields.competition]);
    assert.equal(f.starters.length, 11);
    assert.equal(n(f.starters.map(p => p[0])), 11);
    assert.deepEqual(f.starters.map(p=>p[2]),lined.eleven);
    assert(f.starters.every(p => /^\d+$/.test(p[0]) && typeof p[1] === 'string' && p[1]));
  }
}

const ucl = f => f.competition === 'UEFA Champions League';
const wc = f => f.competition === 'FIFA World Cup';
const euroCopa = f => f.competition === 'UEFA European Championship' || f.competition === 'Copa America';
const national = f => wc(f) || euroCopa(f);
const domestic = f => ['Premier League','La Liga','Serie A','Bundesliga'].includes(f.competition);
const uf = f => ucl(f) && f.stage === 'final';
const wf = f => wc(f) && f.stage === 'final';
const years = (a, pred) => n(a.filter(pred).map(f=>f.year));
const teams = (a, pred) => n(a.filter(pred).map(f=>f.teamId));
const conditions = new Map([
  ['ucl-two-finals', a => a.filter(uf).length >= 2],
  ['ucl-final-semi', a => a.some(uf) && a.some(f=>ucl(f)&&f.stage==='semi')],
  ['ucl-finals-two-decades', a => n(a.filter(uf).map(f=>Math.floor(f.year/10)))>=2],
  ['ucl-final-two-clubs', a => teams(a,uf)>=2],
  ['ucl-two-clubs-final', a => teams(a,ucl)>=2 && a.some(uf)],
  ['ucl-three-years', a => years(a,ucl)>=3],
  ['ucl-two-final-opponents', a => n(a.filter(uf).map(f=>teamKey(f.opponent)))>=2],
  ['world-cup-euro-copa', a=>a.some(wc)&&a.some(euroCopa)],
  ['world-final-euro-copa', a=>a.some(wf)&&a.some(euroCopa)],
  ['world-cup-two', a=>years(a,wc)>=2],
  ['world-final-two', a=>a.some(wf)&&years(a,wc)>=2],
  ['world-cup-ucl-final', a=>a.some(wc)&&a.some(uf)],
  ['euro-copa-ucl-final', a=>a.some(f=>euroCopa(f)&&f.stage==='final')&&a.some(uf)],
  ['international-two-years-ucl', a=>years(a,national)>=2&&a.some(ucl)],
  ['euro-copa-two', a=>years(a,euroCopa)>=2],
  ['domestic-ucl-final', a=>a.some(domestic)&&a.some(uf)],
  ['domestic-world-cup', a=>a.some(domestic)&&a.some(wc)],
  ['domestic-two-years-world-cup', a=>years(a,domestic)>=2&&a.some(wc)],
  ['two-clubs-world-cup', a=>teams(a,f=>!national(f))>=2&&a.some(wc)],
  ['two-clubs-ucl-final', a=>teams(a,f=>!national(f))>=2&&a.some(uf)],
  ['ucl-against-real-barca', a=>a.some(f=>ucl(f)&&teamKey(f.opponent)==='real madrid')&&a.some(f=>ucl(f)&&teamKey(f.opponent)==='barcelona')],
]);

function verifiedPlayers(fixtures) {
  const actors = new Map(), names = new Map(), ambiguous = new Set();
  for (const f of fixtures) {
    const label = norm(lineups.get(f.archiveId).fields.dateLabel);
    const stage = /\bsemi ?final\b/.test(label) ? 'semi'
      : /\bquarter ?final\b/.test(label) ? 'quarter' : /\bfinal\b/.test(label) ? 'final' : 'other';
    const match = { ...f, teamId: teamKey(f.team), stage, year: Number(f.date.slice(0,4)) };
    for (const [id, name, printed] of f.starters) {
      const actor = actors.get(id) ?? { id, name, aliases: new Set(), fixtures: [] };
      if (actor.fixtures.some(old => old.event === f.event && old.teamId !== match.teamId)) ambiguous.add(id);
      if (actor.fixtures.some(old => old.date === f.date && old.event !== f.event)) ambiguous.add(id);
      if (actor.fixtures.some(old => old.event === f.event && old.teamId === match.teamId)) continue;
      for (const alias of [norm(name),norm(printed)].filter(Boolean)) {
        actor.aliases.add(alias);
        if (names.has(alias) && names.get(alias) !== id) { ambiguous.add(id); ambiguous.add(names.get(alias)); }
        else names.set(alias,id);
      }
      actor.fixtures.push(match);
      actors.set(id,actor);
    }
  }
  for (const id of ambiguous) actors.delete(id);
  return { actors, held: ambiguous.size };
}

function facts({ rows, cols }, actors) {
  assert(rows.length < 31 && cols.length < 31);
  for (const [id,label,kind] of rows) {
    assert.equal(teamKey(label),id);
    const matching = capture.fixtures.filter(f=>teamKey(f.team)===id);
    assert(matching.length>0 && matching.every(f=>national(f)===(kind==='country')));
    assert(kind==='country'||kind==='club');
  }
  for (const [id,label] of cols) assert(conditions.has(id) && label);
  const players = [...actors.values()].map(({id,name,fixtures,aliases}) => {
    const rowBits = rows.reduce((bits,[wanted,,kind],i) =>
      fixtures.some(f=>f.teamId===wanted && national(f)===(kind==='country')) ? bits | (1 << i) : bits, 0);
    const clueBits = cols.reduce((bits,[wanted],i) => conditions.get(wanted)(fixtures) ? bits | (1 << i) : bits, 0);
    return [id,name,rowBits,clueBits,...[...aliases].sort().filter(alias=>alias!==norm(name))];
  }).sort((a,b)=>a[1].localeCompare(b[1],'en')||a[0].localeCompare(b[0],'en'));
  const dates=capture.fixtures.map(f=>f.date).sort();
  return { players, coverage:{lineups:capture.fixtures.length,identities:players.length,firstMatch:dates[0],lastMatch:dates[dates.length-1]} };
}

function distinct(pools) {
  const picked=new Map();
  const ordered=[...pools].sort((a,b)=>a.length-b.length);
  function claim(index,seen) {
    for (const id of ordered[index]) {
      if (seen.has(id)) continue;
      seen.add(id);
      if (!picked.has(id) || claim(picked.get(id),seen)) { picked.set(id,index); return true; }
    }
    return false;
  }
  return ordered.length===9 && ordered.every((_,i)=>claim(i,new Set()));
}

function readEngine() {
  const name=path.join(root,'starting-xis-memory.cjs');
  const mod=new Module(name);
  mod.filename=name;
  mod.paths=Module._nodeModulePaths(root);
  const output=buildSync({
    stdin:{contents:"export * from '@/lib/soccerGridStartingXis'; export { soccerGridPuzzles } from '@/data/soccerGridPuzzles';",
      resolveDir:root}, alias:{'@':path.join(root,'src')}, format:'cjs', platform:'node', write:false, bundle:true,
  });
  mod._compile(output.outputFiles[0].text,name);
  return mod.exports;
}

function bootstrap(manifestFile, actors) {
  const bytes=fs.readFileSync(manifestFile);
  assert.equal(sha(bytes),orderingHash,'expected the independently qualified v1 order');
  const manifest=JSON.parse(bytes);
  assert.equal(manifest.boards.length,boardCount);
  const rows=manifest.rows.map(row=>[row.key,row.label,row.national?'country':'club']);
  const cols=manifest.columns.map(col=>[col.id,col.label]);
  const code=(taking,available)=>taking.map(id=>{
    const i=available.findIndex(option=>option[0]===id);
    assert(i>=0);
    return i.toString(36);
  }).join('');
  const boards=manifest.boards.map(board=>code(board.rows,rows)+code(board.clues,cols));
  assert.equal(sha(JSON.stringify([1,calendarStart,rows,cols,boards])),layoutHash);
  fs.writeFileSync(runtimePath,JSON.stringify({version:1,calendarStart,rows,cols,boards,...facts({rows,cols},actors)})+'\n');
}

function certify(key, actors) {
  const engine=readEngine();
  assert.equal(key.version,1);
  assert.equal(key.calendarStart,calendarStart);
  assert.equal(key.boards.length,boardCount);
  assert.equal(sha(JSON.stringify([key.version,key.calendarStart,key.rows,key.cols,key.boards])),layoutHash,
    'v1 clue meanings and dates already have stable save IDs');
  assert.equal(engine.STARTING_XIS_MODE_ID,'soccer-grid-starting-xis-v1');
  const derived=facts(key,actors);
  assert.deepEqual(key.players,derived.players);
  assert.deepEqual(key.coverage,derived.coverage);
  assert.deepEqual(engine.STARTING_XIS_ARCHIVE,derived.coverage);
  const signatures=new Set(), counts=[];
  let countryOnly=false, clubOnly=false;
  for (const [i,code] of key.boards.entries()) {
    assert.match(code,/^[0-9a-z]{6}$/);
    const values=Array.from(code,c=>parseInt(c,36));
    const rr=values.slice(0,3), cc=values.slice(3);
    assert(n(rr)===3&&n(cc)===3&&rr.every(i=>key.rows[i])&&cc.every(i=>key.cols[i]));
    const signature=[...rr].sort().join(',')+'|'+[...cc].sort().join(',');
    assert(!signatures.has(signature),'duplicate six-clue board');
    signatures.add(signature);
    const date=new Date(Date.UTC(2026,11,2+i)).toISOString().slice(0,10);
    const puzzle=engine.buildStartingXisPuzzle(date);
    assert.equal(puzzle.id,engine.STARTING_XIS_MODE_ID+'-'+date.replace(/-/g,''));
    assert.deepEqual(puzzle.rows,rr.map(i=>{const [id,label,kind]=key.rows[i];return {id,label,kind};}));
    assert.deepEqual(puzzle.cols,cc.map(i=>{const [id,label]=key.cols[i];return {id,label};}));
    const pools=rr.flatMap(row=>cc.map(col=>derived.players.filter(p=>(p[2]&(1<<row))&&(p[3]&(1<<col))).map(p=>p[0])));
    assert(distinct(pools),'no nine-person match for '+date);
    for (const [slot,pool] of pools.entries()) {
      assert(pool.length>=2&&pool.length<=9,'unsupported narrow pool on '+date+'/'+slot);
      for (const id of pool) assert.equal(engine.judgeStartingXisGuess(puzzle.id,slot,id),'listed-for-both');
      const present=derived.players.find(p=>!pool.includes(p[0]))[0];
      assert.equal(engine.judgeStartingXisGuess(puzzle.id,slot,present),'not-listed-for-both-in-this-archive');
      counts.push(pool.length);
    }
    const country = puzzle.rows.findIndex(row=>row.kind==='country');
    const club = puzzle.rows.findIndex(row=>row.kind==='club');
    if (country>=0 && club>=0 && (!countryOnly || !clubOnly)) {
      for (let col=0;col<3;col++) {
        const countryCell=country*3+col, clubCell=club*3+col;
        const countryId=pools[countryCell].find(id=>!pools[clubCell].includes(id));
        const clubId=pools[clubCell].find(id=>!pools[countryCell].includes(id));
        if (countryId) {
          assert.equal(engine.judgeStartingXisGuess(puzzle.id,countryCell,countryId),'listed-for-both');
          assert.equal(engine.judgeStartingXisGuess(puzzle.id,clubCell,countryId),'not-listed-for-both-in-this-archive');
          countryOnly=true;
        }
        if (clubId) {
          assert.equal(engine.judgeStartingXisGuess(puzzle.id,clubCell,clubId),'listed-for-both');
          assert.equal(engine.judgeStartingXisGuess(puzzle.id,countryCell,clubId),'not-listed-for-both-in-this-archive');
          clubOnly=true;
        }
      }
    }
  }
  assert(countryOnly&&clubOnly,'the same-clue Club and Country replays must differ in both directions');
  const mixed=key.rows.findIndex(row=>row[2]==='country');
  const wrongKind=key.rows.map((row,i)=>i===mixed?[row[0],row[1],'club']:row);
  assert.throws(()=>facts({...key,rows:wrongKind},actors),'flipping an attested country to club was accepted');
  assert.equal(signatures.size,boardCount);
  assert.equal(engine.buildStartingXisPuzzle('2026-02-29'),null);
  assert.equal(engine.buildStartingXisPuzzle('2026-12-2'),null);
  const first=engine.buildStartingXisPuzzle(calendarStart);
  const nextCycle=engine.buildStartingXisPuzzle(new Date(Date.UTC(2026,11,2+boardCount)).toISOString().slice(0,10));
  assert.deepEqual([nextCycle.rows,nextCycle.cols],[first.rows,first.cols]);
  assert.notEqual(nextCycle.id,first.id);
  assert.equal(engine.judgeStartingXisGuess(first.id,0,'unknown'),'unverified-identity');
  assert.equal(engine.judgeStartingXisGuess(first.id,9,'unknown'),'unverified-puzzle');
  for (const old of engine.soccerGridPuzzles)
    assert.equal(engine.judgeStartingXisGuess(old.id,0,derived.players[0][0]),'unverified-puzzle');
  for (const [id,name,,, ...aliases] of derived.players) {
    assert.equal(engine.lookupStartingXisPlayer(id).name,name);
    if(norm(name).length>=2) assert(engine.searchStartingXisPlayers(name,50).some(person=>person.id===id));
    for(const alias of aliases) if(alias.length>=2) assert(engine.searchStartingXisPlayers(alias,50).some(person=>person.id===id));
  }
  const hall=Array.from({length:9},(_,i)=>i<3?['one','two']:[i+'a',i+'b']);
  assert(hall.every(pool=>pool.length>=2)&&!distinct(hall));
  counts.sort((a,b)=>a-b);
  return {cells:counts.length,range:[0,.1,.5,.9,1].map(q=>counts[Math.floor(q*(counts.length-1))])};
}

verifySources(capture.fixtures);
const {actors,held}=verifiedPlayers(capture.fixtures);
assert.equal(held,7);
assert.equal(actors.size,629);
const found=capture.fixtures[0];
const falseTwin={...found,starters:found.starters.map(([id,name,printed],i)=>[i?id:'987654321',name,printed])};
const ambiguous=verifiedPlayers([found,falseTwin]);
assert(!ambiguous.actors.has(found.starters[0][0])&&!ambiguous.actors.has('987654321'),'distinct IDs with a shared label were merged');
assert.throws(()=>verifySources([{...found,starters:found.starters.slice(1)}]));
assert.throws(()=>verifySources([{...found,corroboration:[]}]));
const freeze=process.argv.indexOf('--freeze-from');
if(freeze>=0) bootstrap(process.argv[freeze+1],actors);
const bytes=fs.readFileSync(runtimePath);
assert(bytes.length<32_000,'v1 runtime key exceeds its size budget');
const result=certify(JSON.parse(bytes),actors);
console.log('simSoccerGridStartingXis green:', JSON.stringify({lineups:capture.fixtures.length,
  actors:actors.size,held,boards:boardCount,...result,bytes:bytes.length,
  controls:['two-source','distinct identity','complete XI','nine distinct answers','archive absence','club versus country','legacy namespace','pinned calendar']}));
