/**
 * Soccer Career: old-save opponent names and the Trophy Cabinet in Chromium.
 * The fixture starts with the engine-recorded ere save in scripts/data/
 * careerLeagueWorldSaves1100.json. Its last club is changed to the game's
 * existing Anderlecht entry, with the old save's missing finish and size.
 * A second copy has explicitly fictional winning flags on the two recorded
 * playing rows. These are simulation saves, never historical sports results.
 *
 * Checks the complete Belgian fixture list, the score and goal feed, recorded
 * totals, read-only save bytes after watching and reloading, every trophy
 * category, saved winning seasons and detail totals, keyboard navigation,
 * focus, page scroll and horizontal overflow at 390x844 and 1280x900.
 *
 * Run after a completed build:
 *   node scripts/playSoccerCareerOpponents.mjs
 * BASE uses an already running host; SHOTS sets the screenshot directory.
 * PLAY_CAREER_OPPONENTS_CONTROL=unnamed patches the served name projection,
 * with an exact single-match guard, without writing built files. Naming
 * checks must fail and the run exits 1. A missing control needle is an error.
 * PLAY_CAREER_OPPONENTS_SCOPE=cremonese or benevento opens the matching Lazio archive.
 * The matching cremonese-unlinked or benevento-unlinked control restores its prior served Serie A row.
 * PLAY_CAREER_OPPONENTS_SCOPE=empoli opens the 2024 Lazio archive with the empoli-unlinked control.
 * PLAY_CAREER_OPPONENTS_SCOPE=montpellier opens two 1997 Division 1 archives.
 * The montpellier-missing-alias control removes the long-name lookup from the served bundle.
 * PLAY_CAREER_OPPONENTS_SCOPE=sampdoria or metz adds a legacy Lazio or PSG replay check.
 * The matching sampdoria-unlinked or metz-unlinked control removes only the selected new name.
 * PLAY_CAREER_OPPONENTS_SCOPE=saint-etienne or guingamp opens an old spelling and a PSG replay.
 * The matching saint-etienne-missing-alias or guingamp-missing-alias control removes its historical lookup.
 * PLAY_CAREER_OPPONENTS_SCOPE=palermo or sochaux opens an old spelling and a Lazio or PSG replay.
 * The matching palermo-missing-alias or sochaux-missing-alias control removes its historical lookup.
 * PLAY_CAREER_OPPONENTS_SCOPE=boulogne or dijon opens old club spellings and PSG replays.
 * The matching boulogne-missing-alias or dijon-missing-alias control removes its historical lookup.
 * PLAY_CAREER_OPPONENTS_SCOPE=verona opens an earlier Hellas Verona save and a Lazio replay.
 * The verona-missing-alias control removes the Hellas spelling lookup from the served bundle.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pw from './lib/playwrightLoader.mjs';
import { bundleAwardsNight } from './lib/careerAwardsNightBundle.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 4573);
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}`;
const SHOTS = path.resolve(ROOT, process.env.SHOTS || '.tmp-fx/shots');
const SCOPE = process.env.PLAY_CAREER_OPPONENTS_SCOPE || '';
const CONTROL = process.env.PLAY_CAREER_OPPONENTS_CONTROL || '';
const metz = SCOPE === 'metz';
const french1997 = {
  year: 1997, era: '90s', league: 'Division 1', size: 18, derbyRound: 26, derbyScore: [2, 0],
  observerDigest: '30568fc7bb6e138fafeae5b381e3e8210930fc5aa245d5f9becdd9d1b8caf795',
};
const clubArchives = {
  montpellier: { ...french1997,
    own: { canon: 'Montpellier', name: 'Montpellier HSC', player: 'Historical Montpellier Fixture', finish: 16,
      digest: '3a03dfd8b053f0aecfe755fc13e10fb0a21b68538fb0a548c5136baed846d284', identity: 'montpellier hsc',
      projection: /([$\w]+)==="montpellier hsc"\|\|\1==="montpellier herault"\?[$\w]+\.get\("#montpellier"\)/g },
    pairs: [['Montpellier', '14 A,31 H'], ['Toulouse', '16 A,33 H']] },
  metz: { ...french1997, pairs: [['Metz', '1 H,18 A'], ['Montpellier', '14 A,31 H'], ['Toulouse', '16 A,33 H']] },
  guingamp: { ...french1997,
    own: { canon: 'Guingamp', name: 'En Avant Guingamp', player: 'Historical Ligue Fixture', finish: 11,
      digest: 'e1ab432a1453c6b42877815c93f3373df6925b6c74afd8e5de5f6fdd1a40832a', identity: 'en avant guingamp',
      projection: /[$\w]+==="en avant guingamp"\?[$\w]+\.get\("#guingamp"\)/g },
    pairs: [['Guingamp', '17 H,34 A'], ['Montpellier', '14 A,31 H'], ['Metz', '1 H,18 A']] },
  'saint-etienne': { year: 2020, era: '2020s', league: 'Ligue 1', size: 20, derbyRound: 4, derbyScore: [3, 1],
    observerDigest: '97fff58f93d18cc286fabd6f561488851837d3064396ce24b0bc079ade21ea4d',
    own: { canon: 'Saint-Etienne', name: 'St Etienne', player: 'Historical Ligue Fixture', finish: 17,
      digest: 'bd9a9544dd348a0e5e1f20d5d6420c87ea505d617fe234545c0a9ab8d482b614', identity: 'st etienne',
      projection: /[$\w]+==="st etienne"\?[$\w]+\.get\("#saint etienne"\)/g },
    pairs: [['Saint-Etienne', '14 A,33 H'], ['Montpellier', '9 H,28 A'], ['Metz', '19 H,38 A']] },
  palermo: { year: 2005, era: '2005-09', league: 'Serie A', size: 20, derbyRound: 37, derbyScore: [2, 1], derbyRival: 'Roma',
    observer: 'Lazio', observerPlayer: 'Historical Lazio Fixture', observerFinish: 11, observerAcademy: 'Roma',
    observerDigest: 'eb4854612f679ab68a6210654245522a4108f364f3467d4adb424736b526bdaa',
    own: { canon: 'Palermo', name: 'US Città di Palermo', player: 'Historical League Fixture', finish: 18,
      digest: 'c2c5e71f124459a1eebea9d750ed57ebd61f5ac331590ce1e153302ab4ed4db4', identity: 'citta di palermo',
      projection: /[$\w]+==="citta di palermo"\?[$\w]+\.get\("#palermo"\)/g },
    pairs: [['Palermo', '5 H,24 A'], ['Empoli', '13 H,32 A'], ['Sampdoria', '14 A,33 H']] },
  sochaux: { year: 2001, era: '2000-04', league: 'Division 1', size: 18, derbyRound: 34, derbyScore: [1, 3],
    observerDigest: '5a7d2e69108e3c6e2b1c4443ba77f8cf14d06f90f089af99621f47f1217e99d9',
    own: { canon: 'Sochaux', name: 'FC Sochaux-Montbéliard', player: 'Historical League Fixture', finish: 15,
      digest: 'c17ad0ef95b1e0f2f20e483958e3646c1171967ba5220528ac75ad02c588959b', identity: 'sochaux montbeliard',
      projection: /[$\w]+==="sochaux montbeliard"\?[$\w]+\.get\("#sochaux"\)/g },
    pairs: [['Sochaux', '11 H,28 A'], ['Montpellier', '3 H,20 A'], ['Metz', '10 A,27 H'], ['Guingamp', '5 H,22 A']] },
  boulogne: { year: 2009, era: '2005-09', league: 'Ligue 1', size: 20, derbyRound: 13, derbyScore: [3, 0],
    observerDigest: '8ab1f94e238967b59b82dc070a595bd8344f6529b905b15dfcc0db1845a23669',
    own: { canon: 'Boulogne', name: 'US Boulogne-sur-mer CO', player: 'Historical League Fixture', finish: 14,
      digest: '586e0dc39eeb9a14e549c55729a16e74ebfa8e5b58d436a619239b028f30ebe2', identity: 'boulogne sur mer co',
      projection: /([$\w]+)==="boulogne sur mer co"\|\|\1==="u s boulogne cote d opale"\?[$\w]+\.get\("#boulogne"\)/g },
    pairs: [['Nancy', '1 H,20 A'], ['Grenoble', '17 H,36 A'], ['Boulogne', '5 H,24 A'],
      ['Montpellier', '2 A,21 H'], ['Sochaux', '8 A,27 H']] },
  dijon: { year: 2020, era: '2020s', league: 'Ligue 1', size: 20, derbyRound: 4, derbyScore: [3, 1],
    observerDigest: '97fff58f93d18cc286fabd6f561488851837d3064396ce24b0bc079ade21ea4d',
    own: { canon: 'Dijon', name: 'Dijon FCO', player: 'Historical League Fixture', finish: 12,
      digest: 'd7f85654b879472a5f6b6b82ef0a05ceb2fa7d2813fe1cb3ace12d11bd3fc3ad', identity: 'dijon fco',
      projection: /[$\w]+==="dijon fco"\?[$\w]+\.get\("#dijon"\)/g },
    pairs: [['Dijon', '8 A,27 H'], ['Reims', '5 H,24 A'], ['Montpellier', '9 H,28 A'],
      ['Saint-Etienne', '14 A,33 H'], ['Metz', '19 H,38 A']] },
  verona: { year: 2014, era: '2010-14', league: 'Serie A', size: 20, derbyRound: 3, derbyScore: [2, 3], derbyRival: 'Roma',
    observer: 'Lazio', observerPlayer: 'Historical Lazio Fixture', observerFinish: 8, observerAcademy: 'Roma',
    observerDigest: '26eb5add6e2434cfe38220b4edfc4a211bc03096fc85571245b3e1eb5e10eafc',
    own: { canon: 'Verona', name: 'Hellas Verona FC', player: 'Historical League Fixture', finish: 14,
      digest: 'ce72114066b073a9fc37211332c1889b0a8133506ca589b0d3b8a5e1caea3814', identity: 'hellas verona',
      projection: /[$\w]+==="hellas verona"\?[$\w]+\.get\("#verona"\)/g },
    pairs: [['Verona', '5 H,24 A'], ['Cesena', '13 H,32 A'], ['Empoli', '4 A,23 H'],
      ['Palermo', '16 A,35 H'], ['Sampdoria', '18 A,37 H']] },
};
const clubArchive = Object.hasOwn(clubArchives, SCOPE) ? clubArchives[SCOPE] : null;
const missingAlias = !!clubArchive?.own && CONTROL === SCOPE + '-missing-alias';
const historicalCases = {
  cremonese: { opponent: 'Cremonese', year: 2025, finish: 13, homeDerby: [2, 1],
    priorUnnamed: ['cremonese'], meetings: ['19 H', '38 A'] },
  benevento: { opponent: 'Benevento', year: 2020, finish: 16, homeDerby: [0, 1],
    priorUnnamed: ['spezia', 'benevento', 'crotone'], meetings: ['11 H', '30 A'] },
  empoli: { opponent: 'Empoli', year: 2024, finish: 12, homeDerby: [0, 1],
    priorUnnamed: ['empoli'], meetings: ['14 A', '33 H'] },
  sampdoria: { opponent: 'Sampdoria', year: 2020, finish: 16, homeDerby: [0, 1], unlinkedKey: 'uc sampdoria|sampdoria',
    priorUnnamed: ['uc sampdoria|sampdoria', 'spezia', 'crotone'], meetings: ['7 H', '26 A'] },
  metz: { opponent: 'Metz', year: 1997, leagueName: 'Division 1', size: 18,
    priorUnnamed: ['metz', 'girondins de bordeaux', 'bastia|s c bastiais', 'berrichonne chateauroux|chateauroux', 'cannes|a s cannes'] },
};
assert(SCOPE === '' || clubArchive || Object.hasOwn(historicalCases, SCOPE), 'Unknown opponent scope');
const historical = historicalCases[SCOPE];
const unlinked = !!historical && CONTROL === SCOPE + '-unlinked';
assert(!CONTROL || missingAlias || unlinked || (!SCOPE && CONTROL === 'unnamed'), 'Unknown opponent control for this scope');
if (SCOPE) assert(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(BASE).hostname), 'Use a loopback build');
let checks = 0, failed = 0, controlRequests = 0;
let unlinkedFailures = 0, expectedUnlinkedFailures = 0;
let missingAliasFailures = 0;
const check = (ok, label) => {
  checks += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`);
  if (!ok) failed += 1;
  return ok;
};

const { soccer, season: S, core: C, derby, save } = await bundleAwardsNight(ROOT, { extra: {
  season: 'src/lib/season/soccer.ts', core: 'src/lib/season/core.ts',
  derby: 'src/lib/soccerCareerDerby.ts', save: 'src/lib/soccerCareerSave.ts',
} });
const clubs = soccer.FALLBACK_CLUBS;
const own = clubs.find(c => c.name === 'Anderlecht');
if (!own) throw new Error('fixture refused: FALLBACK_CLUBS has no Anderlecht');
const allowed = clubs.filter(c => c.league === own.league && c.name !== own.name).map(c => c.name);
if (allowed.length !== 17 || new Set(allowed).size !== 17) throw new Error('fixture refused: Belgian pool is not 17 distinct opponents');
const recorded = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/data/careerLeagueWorldSaves1100.json'), 'utf8'));
const original = recorded.saves.find(s => s.id === 'ere' && s.kind === 'player')?.state;
if (!original) throw new Error('fixture refused: recorded ere player save is absent');
const old = structuredClone(original);
const last = old.seasons.findLast(r => r.type === 'playing' && r.apps > 0);
if (!last || last.year < 2026) throw new Error('fixture refused: no current playing row');
Object.assign(last, { club: own.name, clubCountry: own.country, clubTier: own.tier });
delete last.leagueFinish;
delete last.leagueSize;
Object.assign(old, { currentClub: own.name, currentClubCountry: own.country, currentClubTier: own.tier, currentClubColor: own.color, currentLeague: own.league, phase: 'season_summary', pendingSummary: last });
const derived = C.deriveSeason(S.SOCCER, last, S.buildSoccerSeasonCtx(old, clubs, last));
const goalGame = derived?.games.find(g => g.events.some(e => e.kind === 'goal' && e.side === 'them'));
if (!goalGame) throw new Error('fixture refused: recorded season has no opposition goal to witness');
const goalOpponent = derived.labels[goalGame.opp].name;
if (!allowed.includes(goalOpponent)) throw new Error('fixture refused: selected goal has no named league opponent');
const winning = structuredClone(old);
Object.assign(winning, { phase: 'playing', pendingSummary: null });
const rows = winning.seasons.filter(r => r.type === 'playing' && r.apps > 0);
if (rows.length !== 2) throw new Error('fixture refused: expected two recorded playing seasons');
Object.assign(rows[0], { leagueTitle: true, domesticCup: true, worldCup: true });
Object.assign(rows[1], { leagueTitle: true, championsLeague: true, clubCupTitle: 'Saved club cup', continentalCup: true, ballonDor: true });
const categories = {
  league: r => !!r.leagueTitle,
  domestic: r => !!r.domesticCup,
  ucl: r => !!r.championsLeague,
  club: r => !!r.clubCupTitle,
  world: r => !!r.worldCup,
  continental: r => !!r.continentalCup,
  ballon: r => !!r.ballonDor,
};

let patch = null;
if (CONTROL === 'unnamed') {
  const assets = path.join(DIST, 'assets');
  const projection = /names:([$\w]+)\.labels\.map\(([$\w]+)=>\2\.named\?\2\.name:([$\w]+)\.words\.unnamed\)/g;
  const matches = fs.readdirSync(assets).filter(f => f.endsWith('.js')).flatMap(file => {
    const text = fs.readFileSync(path.join(assets, file), 'utf8');
    return [...text.matchAll(projection)].map(hit => ({ file, text, hit }));
  });
  if (matches.length !== 1) {
    const candidates = fs.readdirSync(assets).filter(f => f.endsWith('.js')).flatMap(file => {
      const text = fs.readFileSync(path.join(assets, file), 'utf8');
      return [...text.matchAll(/names:[^,}]{0,180}labels\.map[^}]{0,180}/g)].map(hit => `${file}: ${hit[0]}`);
    });
    throw new Error(`control refused: expected one names projection, found ${matches.length}. ${candidates.join('\n')}`);
  }
  const m = matches[0];
  const changed = m.text.replace(m.hit[0], `names:${m.hit[1]}.labels.map((label,at)=>at?"another club":label.name)`);
  if (changed === m.text || changed.includes(m.hit[0])) throw new Error('control refused: served projection did not change');
  patch = { file: m.file, text: changed };
  console.log(`CONTROL unnamed: serving changed name projection in ${m.file}`);
} else if (unlinked) {
  const assets = path.join(DIST, 'assets');
  const row = new RegExp(String.raw`${historical.year}:\{name:"${historical.leagueName ?? 'Serie A'}",size:${historical.size ?? 20},clubs:(\[[^\]]*\]),others:(\[[^\]]*\])\}`, 'g');
  const matches = fs.readdirSync(assets).filter(file => file.endsWith('.js')).flatMap(file => {
    const text = fs.readFileSync(path.join(assets, file), 'utf8');
    return [...text.matchAll(row)].map(match => ({ file, text, match }));
  });
  assert.equal(matches.length, 1, 'Control requires the exact sole compiled league membership for the selected year');
  const { file, text, match } = matches[0];
  const named = JSON.parse(match[1]), unnamed = JSON.parse(match[2]);
  assert.equal(named.filter(name => name === historical.opponent).length, 1);
  assert.deepEqual(unnamed, historical.priorUnnamed.filter(name => name !== (historical.unlinkedKey ?? SCOPE)));
  const original = match[0].replace(match[1], JSON.stringify(named.filter(name => name !== historical.opponent)))
    .replace(match[2], JSON.stringify(historical.priorUnnamed));
  const changed = text.replace(match[0], original);
  assert.notEqual(changed, text);
  assert(!changed.includes(match[0]));
  patch = { file, text: changed };
} else if (missingAlias) {
  const assets = path.join(DIST, 'assets');
  const { identity, projection } = clubArchive.own;
  const matches = fs.readdirSync(assets).filter(file => file.endsWith('.js')).flatMap(file => {
    const text = fs.readFileSync(path.join(assets, file), 'utf8');
    return [...text.matchAll(projection)].map(([match]) => ({ file, text, match }));
  });
  assert.equal(matches.length, 1, `Control requires the sole compiled historical alias for ${identity}`);
  const { file, text, match } = matches[0];
  const changed = text.replace(match, match.replace(JSON.stringify(identity), JSON.stringify(`dukb-removed-${identity}`)));
  assert.notEqual(changed, text);
  assert(!changed.includes(match));
  patch = { file, text: changed };
  console.log(`CONTROL missing alias: serving changed historical lookup in ${file}`);
}

let server = null, browser = null;
async function open(save, width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  await ctx.addInitScript(serialized => {
    try {
      if (!sessionStorage.getItem('career-opponents-harness')) {
        sessionStorage.setItem('career-opponents-harness', '1');
        localStorage.setItem('cookie-consent', 'essential');
        localStorage.setItem('soccerCareerSave', serialized);
        localStorage.setItem('seasonCentre:help', '1');
      }
    } catch { /* private mode */ }
  }, JSON.stringify(save));
  if (SCOPE) {
    const origin = new URL(BASE).origin;
    await ctx.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await ctx.routeWebSocket('**/*', socket => socket.close());
  } else await ctx.route(/supabase\.co/, route => route.abort());
  if (patch) await ctx.route(`**/assets/${patch.file}`, route => {
    controlRequests += 1;
    return route.fulfill({ status: 200, contentType: 'application/javascript', body: patch.text });
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e).slice(0, 180)));
  await page.goto(`${BASE}/soccer-career`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector(SCOPE ? '[data-open-season-replays]' : '[data-career-recorded-stats]', { timeout: 45000 });
  if (!SCOPE) await page.waitForTimeout(600);
  return { ctx, page, errors };
}
const saved = page => page.evaluate(() => localStorage.getItem('soccerCareerSave'));
const totals = page => page.locator('[data-career-recorded-stats]').innerText();
const scroll = page => page.evaluate(() => window.scrollY);
const focusIn = (page, selector) => page.evaluate(sel => document.querySelector(sel)?.contains(document.activeElement) ?? false, selector);
async function keyOpen(page, selector) {
  const button = page.locator(selector);
  await button.evaluate(el => el.focus({ preventScroll: true }));
  const y = await scroll(page);
  await page.keyboard.press('Enter');
  return y;
}
async function snapshot(page, name) {
  await page.screenshot({ path: path.join(SHOTS, name), fullPage: false });
}
async function withinViewport(page, selector) {
  return page.evaluate(sel => {
    const el = document.querySelector(sel);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
  }, selector);
}
async function preserved(page, bytes, card, label) {
  check(await saved(page) === bytes && await totals(page) === card, `${label}: career save bytes and recorded totals unchanged`);
}
async function recordedNumbers(section) {
  return section.locator('dl > div').evaluateAll(els => Object.fromEntries(els.map(el => [el.querySelector('dt')?.textContent.trim(), el.querySelector('dd')?.textContent.trim()])));
}
async function watchThrough(page, md) {
  for (let game = 1; game <= md; game += 1) {
    await page.waitForSelector('[data-matchday], [data-poster]', { timeout: 10000 });
    if (await page.locator('[data-poster]').count()) await page.locator('[data-centre-bar]').getByRole('button').filter({ hasText: /^▶/ }).first().click();
    await page.waitForSelector(`[data-matchday="${game}"]`, { timeout: 10000 });
    for (let offers = 0; offers < 4; offers += 1) {
      await page.waitForSelector('[data-full-time], [data-moment-offer]', { timeout: 10000 });
      if (await page.locator('[data-full-time]').count()) break;
      await page.locator('[data-moment-pass]').click();
      await page.waitForTimeout(50);
    }
    await page.waitForSelector('[data-full-time]', { timeout: 10000 });
    if (game < md) await page.locator('[data-centre-bar]').getByRole('button', { name: `▶ League game ${game + 1}`, exact: true }).click();
  }
}

function lazioLegacy() {
  const random = Math.random, clock = Date.now;
  let seed = 12334;
  Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  Date.now = () => Date.parse(`${historical.year}-08-01T12:00:00Z`);
  try {
    const club = clubs.find(row => row.name === 'Lazio');
    assert(club, 'The historical Lazio fixture needs the in-game club');
    const skills = { pace: 87, shooting: 87, passing: 87, dribbling: 87, defending: 87, physical: 87, reflexes: 87 };
    const academy = soccer.initCareer('Historical Lazio Fixture', 'Italy', 'ST', '2020s', skills, 87, historical.year - 1, clubs, null, 95, null, null, 'Roma');
    const start = { ...academy, phase: 'playing', age: 21, currentClub: club.name, currentClubCountry: club.country,
      currentClubTier: club.tier, currentClubColor: club.color, currentLeague: club.league, contractYearsLeft: 3 };
    seed = 1388345441;
    const played = soccer.advanceProSeason(start, clubs);
    const row = played.seasons.at(-1);
    assert.equal(row.year, historical.year);
    assert.equal(row.club, 'Lazio');
    assert.equal(row.leagueFinish, historical.finish);
    assert.equal(row.leagueSize, 20);
    assert.equal(row.leagueWorld, undefined);
    // Restore the engine-recorded season at the ordinary career hub.
    const career = { ...played, phase: 'playing', pendingSummary: null };
    assert(save.isSoccerCareerSave(JSON.parse(JSON.stringify(career))));
    const savedHomeDerby = derby.readSeasonDerbies(row).find(line => line.rival === 'Roma')?.meetings.find(game => game.home);
    assert.deepEqual([savedHomeDerby?.gf, savedHomeDerby?.ga], historical.homeDerby);
    const context = S.buildSoccerSeasonCtx(career, clubs, row);
    const season = C.deriveSeason(S.SOCCER, row, context);
    const derbyRound = season.games.find(game => game.home && game.fixedKey && season.labels[game.opp].name === 'Roma')?.md;
    assert(derbyRound, 'The saved derby must be present in the replay');
    const table = C.tableAt(season, season.games.length);
    const opponentIndex = table.findIndex(entry => season.labels[entry.slot].name === historical.opponent);
    assert(opponentIndex >= 0, 'The known opponent must be in the derived fixture');
    const compactStart = Math.max(0, Math.min(row.leagueFinish - 3, table.length - 5));
    return { career, derbyRound, savedScore: `${savedHomeDerby.gf}-${savedHomeDerby.ga}`,
      compactIncludesOpponent: opponentIndex >= compactStart && opponentIndex < compactStart + 5 };
  } finally {
    Math.random = random;
    Date.now = clock;
  }
}

async function historicalOpponents(width, height) {
  const { career, derbyRound, savedScore, compactIncludesOpponent } = lazioLegacy();
  const legacy = JSON.stringify(career);
  const pristine = JSON.parse(legacy);
  const bytes = save.serializeSoccerCareerSave(soccer.repairCareer(JSON.parse(legacy)), save.SOCCER_CAREER_SAVE_VERSION);
  assert.equal(save.decodeSoccerCareerSave(legacy).version, 0);
  assert.deepEqual(JSON.parse(bytes), { ...pristine, saveVersion: save.SOCCER_CAREER_SAVE_VERSION },
    'The fixture migration must preserve all saved results and add only the version field');
  assert.deepEqual(save.decodeSoccerCareerSave(bytes), { version: save.SOCCER_CAREER_SAVE_VERSION, value: pristine });
  const { ctx, page, errors } = await open(career, width, height);
  const tag = `${width}x${height} Lazio archive ${historical.year}`;
  try {
    await page.waitForFunction(expected => localStorage.getItem('soccerCareerSave') === expected, bytes);
    check(await page.evaluate(before => Object.keys(localStorage).some(key =>
      key.startsWith('soccerCareerSave.broken-') && localStorage.getItem(key) === before), legacy),
    `${tag}: initial save migration preserves the exact earlier bytes in recovery`);
    const openReview = async () => {
      await page.locator('[data-open-season-replays]').click();
      const season = `${historical.year}/${String(historical.year + 1).slice(-2)} · Lazio`;
      await page.locator('[data-replay-row]').filter({ hasText: season }).click();
      await page.locator('[data-kickoff]').getByRole('button', { name: /Straight to the final table/ }).click();
      await page.locator('[data-review]').waitFor();
    };
    await openReview();
    check((await page.locator('[data-review-finish]').innerText()).includes(`${historical.finish}th of 20 in Serie A`), `${tag}: keeps the saved Serie A finish`);
    const table = page.locator('[data-centre-table]:visible');
    const position = await table.locator('[data-club="Lazio"] > span').first().innerText();
    check(await table.locator('[data-club]').count() === (width < 768 ? 5 : 20) && position === String(historical.finish),
      `${tag}: displays the table at the saved Lazio rank`);
    const rows = await table.locator(`[data-club="${historical.opponent}"]`).count();
    const opponentVisible = width >= 768 || compactIncludesOpponent;
    if (opponentVisible) {
      expectedUnlinkedFailures += 1;
      if (rows === 0) unlinkedFailures += 1;
      check(rows === 1, `${tag}: ${historical.opponent} is one league member`);
    } else {
      check(rows === 0, `${tag}: compact table keeps its five positions around Lazio`);
    }

    if (width < 768) await page.locator('[data-centre-fixtures]').click();
    const list = page.locator('[data-fixtures]:visible');
    const meetings = await list.locator('[data-fixture-row]').evaluateAll(items => items.map(item => [
      item.querySelector('[data-fixture-name]')?.textContent.trim(),
      item.querySelector('[data-fixture-name]')?.previousElementSibling?.textContent.trim(),
    ]));
    check(meetings.length === 38, `${tag}: keeps all 38 existing fixtures`);
    const venues = meetings.filter(([name]) => name === historical.opponent).map(([, venue]) => venue).sort();
    expectedUnlinkedFailures += 1;
    if (venues.length === 0) unlinkedFailures += 1;
    check(venues.join(',') === 'A,H', `${tag}: history shows home and away ${historical.opponent} meetings`);
    if (historical.meetings && (!unlinked || venues.length)) {
      const rounds = await list.locator('[data-fixture-row]').evaluateAll((items, opponent) => items.flatMap(item => {
        const name = item.querySelector('[data-fixture-name]');
        return name?.textContent.trim() === opponent
          ? [`${item.getAttribute('data-fixture-row')} ${name.previousElementSibling?.textContent.trim()}`] : [];
      }), historical.opponent);
      check(rounds.join(',') === historical.meetings.join(','), `${tag}: ${historical.opponent} fills previously unidentified replay rounds ${historical.meetings.join(', ')}`);
    }
    if (SCOPE === 'empoli') {
      const venezia = await list.locator('[data-fixture-row="2"], [data-fixture-row="21"]').locator('[data-fixture-name]').allTextContents();
      check(venezia.join(',') === 'Venezia,Venezia', `${tag}: established Venezia fixtures keep rounds 2 and 21`);
    }
    if (SCOPE === 'sampdoria') {
      const benevento = await list.locator('[data-fixture-row="11"], [data-fixture-row="30"]').locator('[data-fixture-name]').allTextContents();
      check(benevento.join(',') === 'Benevento,Benevento', `${tag}: established Benevento fixtures keep rounds 11 and 30`);
    }
    await list.locator(`[data-fixture-row="${derbyRound}"] button`).click();
    const report = page.locator(`[data-fixture-report="${derbyRound}"]`);
    check((await report.innerText()).includes('Roma') && await report.locator('[data-fixture-report-score]').innerText() === savedScore,
      `${tag}: unrelated accepted Roma derby retains ${savedScore}`);
    check(await saved(page) === bytes, `${tag}: reading the replay keeps the exact admitted save`);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await openReview();
    check(await saved(page) === bytes && errors.length === 0, `${tag}: reload keeps the save with no application errors`);
  } finally {
    await ctx.close();
  }
}

function clubArchiveFixture(own) {
  const profile = own ? clubArchive.own : null;
  const name = profile?.name ?? clubArchive.observer ?? 'PSG';
  const { year, era, size, derbyRound, derbyScore, derbyRival = 'Marseille' } = clubArchive;
  const club = clubs.find(row => row.name === (profile?.canon ?? name));
  assert(club, 'The archive fixture needs a known club');
  const random = Math.random, clock = Date.now;
  let seed = 12334;
  Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  Date.now = () => Date.parse(`${year}-08-01T12:00:00Z`);
  try {
    const skills = { pace: 87, shooting: 87, passing: 87, dribbling: 87, defending: 87, physical: 87, reflexes: 87 };
    const player = profile?.player ?? clubArchive.observerPlayer ?? 'Historical Montpellier Fixture';
    const academy = soccer.initCareer(player, club.country, 'ST', era, skills, 87, year - 1, clubs, null, 95, null, null,
      profile ? undefined : clubArchive.observerAcademy);
    const start = { ...academy, phase: 'playing', age: 21, currentClub: name, currentClubCountry: club.country,
      currentClubTier: club.tier, currentClubColor: club.color, currentLeague: club.league, contractYearsLeft: 3 };
    seed = 1388345441;
    const played = soccer.advanceProSeason(start, clubs);
    const row = played.seasons.at(-1);
    const finish = profile?.finish ?? clubArchive.observerFinish ?? 1;
    assert.deepEqual([row.year, row.club, row.leagueSize, row.leagueFinish, row.leagueWorld], [year, name, size, finish, undefined]);
    const career = { ...played, phase: 'playing', pendingSummary: null };
    const raw = JSON.stringify(career);
    // These exact unversioned hub bytes were reproduced using the pre-linkage engine and data.
    const oldDigest = profile?.digest ?? clubArchive.observerDigest;
    assert.equal(createHash('sha256').update(raw).digest('hex'), oldDigest, 'The pre-linkage archive fixture bytes must stay exact');
    const legacy = JSON.parse(raw);
    assert.deepEqual(save.decodeSoccerCareerSave(raw), { version: 0, value: legacy });
    const version = save.SOCCER_CAREER_SAVE_VERSION;
    const bytes = save.serializeSoccerCareerSave(soccer.repairCareer(JSON.parse(raw)), version);
    assert.deepEqual(JSON.parse(bytes), { ...legacy, saveVersion: version });
    assert.deepEqual(save.decodeSoccerCareerSave(bytes), { version, value: legacy });
    let recordedMatch = null;
    if (!own) {
      const season = C.deriveSeason(S.SOCCER, row, S.buildSoccerSeasonCtx(career, clubs, row));
      const game = season.games.find(game => game.md === derbyRound && game.fixedKey === derbyRival);
      assert(game, `The ${derbyRival} fixture keeps its recorded round`);
      const meeting = derby.readSeasonDerbies(row).find(entry => entry.rival === derbyRival)?.meetings.find(entry => entry.home === game.home);
      assert.deepEqual([meeting?.gf, meeting?.ga], derbyScore);
      assert.deepEqual([game.us, game.them], [meeting.gf, meeting.ga]);
      recordedMatch = { round: game.md, display: meeting.home ? [name, `${meeting.gf}-${meeting.ga}`, derbyRival]
        : [derbyRival, `${meeting.ga}-${meeting.gf}`, name] };
    }
    return { career, bytes, name, finish, recordedMatch };
  } finally {
    Math.random = random;
    Date.now = clock;
  }
}

async function historicalClubArchive(width, height, own) {
  const { career, bytes, name, finish, recordedMatch } = clubArchiveFixture(own);
  const { ctx, page, errors } = await open(career, width, height);
  const { year, league, size, pairs } = clubArchive;
  const tag = `${width}x${height} ${year} archive ${name}`;
  try {
    await page.waitForFunction(expected => localStorage.getItem('soccerCareerSave') === expected, bytes);
    const openReview = async () => {
      await page.locator('[data-open-season-replays]').click();
      await page.locator('[data-replay-row]').filter({ hasText: `${year}/${String(year + 1).slice(-2)} · ${name}` }).click();
      const kickoff = page.locator('[data-kickoff]');
      const straight = kickoff.getByRole('button', { name: /Straight to the (final table|season review)/ });
      const hasTable = (await straight.innerText()).includes('final table');
      const why = await kickoff.locator('[data-results-why]').allTextContents();
      await straight.click();
      await page.locator('[data-review]').waitFor();
      return { hasTable, why };
    };
    const { hasTable, why } = await openReview();
    if (missingAlias && own && !hasTable) missingAliasFailures += 1;
    check(hasTable, `${tag}: saved club spelling opens the ${league} final table`);
    const review = page.locator('[data-review-finish]');
    const reviewText = await review.innerText();
    if (hasTable) {
      const table = page.locator('[data-centre-table]:visible');
      const savedRank = await table.locator(`[data-club="${name}"] > span`).first().innerText();
      check(reviewText.includes(league) && savedRank === String(finish)
        && await table.locator('[data-club]').count() === (width < 768 ? 5 : size), `${tag}: final table preserves the saved rank ${finish}`);
      if (metz && width >= 768) {
        const rows = await table.locator('[data-club="Metz"]').count();
        expectedUnlinkedFailures += 1;
        if (rows === 0) unlinkedFailures += 1;
        check(rows === 1, `${tag}: Metz is one league member`);
      }
      if (width < 768) await page.locator('[data-centre-fixtures]').click();
      const fixtures = page.locator('[data-fixtures]:visible');
      const rounds = 2 * (size - 1);
      const meetings = await fixtures.locator('[data-fixture-row]').evaluateAll(rows => rows.map(item => {
        const label = item.querySelector('[data-fixture-name]');
        return [label?.textContent.trim(), `${item.dataset.fixtureRow} ${label?.previousElementSibling?.textContent.trim()}`];
      }));
      check(meetings.length === rounds, `${tag}: keeps all ${rounds} fixtures`);
      if (own) {
        check(!meetings.some(([opponent]) => opponent === clubArchive.own.canon || opponent === clubArchive.own.name),
          `${tag}: never schedules the saved club against itself`);
      } else {
        for (const [opponent, expected] of pairs) {
          const actual = meetings.filter(([name]) => name === opponent).map(([, at]) => at);
          if (metz && opponent === 'Metz') {
            expectedUnlinkedFailures += 1;
            if (!actual.length) unlinkedFailures += 1;
          }
          check(actual.join(',') === expected, `${tag}: ${opponent} replay fixtures remain ${expected}`);
        }
      }
      if (recordedMatch) {
        await fixtures.locator(`[data-fixture-row="${recordedMatch.round}"] button`).click();
        const score = page.locator(`[data-fixture-report="${recordedMatch.round}"] [data-fixture-report-score]`);
        const display = await score.evaluate(node => [node.previousElementSibling?.textContent.trim(), node.textContent.trim(), node.nextElementSibling?.textContent.trim()]);
        const matchesReport = display.join('|') === recordedMatch.display.join('|');
        check(matchesReport, `${tag}: preserves the recorded ${recordedMatch.display.join(' ')} result${matchesReport ? '' : ` (saw ${display.join(' ')})`}`);
      }
    } else {
      check(own && missingAlias && why.some(note => note.startsWith('Results only:')) && reviewText.includes(`${finish}th of ${size}`)
        && !(await page.locator('[data-centre-table]').count()), `${tag}: missing alias retains the saved finish in the supported Results view`);
    }
    check(await saved(page) === bytes, `${tag}: archive leaves the exact admitted save intact`);
    await page.reload({ waitUntil: 'domcontentloaded' });
    const reopened = await openReview();
    check(reopened.hasTable === hasTable && await saved(page) === bytes && errors.length === 0,
      `${tag}: reload preserves the archive and exact save with no application errors`);
  } finally {
    await ctx.close();
  }
}

async function opponents(width, height) {
  const tag = `${width}x${height} opponents`;
  const { ctx, page, errors } = await open(old, width, height);
  try {
    const bytes = await saved(page), card = await totals(page);
    const y = await keyOpen(page, '[data-watch-week-by-week]');
    await page.waitForSelector('[data-kickoff]', { timeout: 30000 });
    const why = await page.locator('[data-results-why]').innerText();
    check(why.startsWith('Results only:') && await page.locator('[data-centre-table]').count() === 0, `${tag}: old save stays results only with no invented table`);
    check(await scroll(page) === y && await withinViewport(page, '[data-season-centre] [role="dialog"]'), `${tag}: overlay fits and page scroll stays fixed`);
    await snapshot(page, `soccer-career-opponents-${width}-kickoff.png`);
    if (width < 768) await page.locator('[data-centre-fixtures]').click();
    const fixtureList = page.locator(width < 768 ? '[data-centre-stage] [data-fixtures]' : '[data-season-centre] aside[aria-label="Fixtures"] [data-fixtures]');
    const fixtures = await fixtureList.locator('[data-fixture-name]').allTextContents();
    const counts = new Map();
    for (const name of fixtures) counts.set(name.trim(), (counts.get(name.trim()) || 0) + 1);
    check(fixtures.length === 34 && counts.size === 17 && allowed.every(name => counts.get(name) === 2), `${tag}: 34 fixtures name each of the 17 real league opponents twice`);
    check(fixtures.every(name => allowed.includes(name.trim())) && !fixtures.includes('another club') && !fixtures.includes('Anderlecht'), `${tag}: no placeholder or own club among opponents`);
    await snapshot(page, `soccer-career-opponents-${width}-fixtures.png`);
    if (width < 768) await page.getByRole('button', { name: '← Back', exact: true }).click();
    await page.locator('[data-kickoff]').getByRole('button').filter({ hasText: /^▶/ }).first().click();
    await watchThrough(page, goalGame.md);
    const names = await page.locator('[data-score-bug]').evaluate(el => [el.parentElement.firstElementChild.textContent.trim(), el.parentElement.lastElementChild.textContent.trim()]);
    check(names.includes('Anderlecht') && names.some(name => allowed.includes(name)) && !names.includes('another club'), `${tag}: match score names Anderlecht and a real opponent (${names.join(' v ')})`);
    const feed = await page.locator('[data-clock-events]').innerText();
    check(feed.includes(`Goal, ${goalOpponent}`) && !feed.includes('another club'), `${tag}: opposition goal names ${goalOpponent} in league game ${goalGame.md}`);
    const score = await page.locator('[data-score-bug]').innerText();
    const expectedScore = goalGame.home ? `${goalGame.us}-${goalGame.them}` : `${goalGame.them}-${goalGame.us}`;
    check(score === expectedScore, `${tag}: named match keeps the derived score ${expectedScore}`);
    await snapshot(page, `soccer-career-opponents-${width}-match.png`);
    await page.locator('[data-centre-exit]').click();
    await page.waitForSelector('[data-season-centre]', { state: 'detached' });
    check(await scroll(page) === y, `${tag}: closing returns to the same page position`);
    await preserved(page, bytes, card, tag);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-watch-week-by-week]', { timeout: 45000 });
    await preserved(page, bytes, card, `${tag} reload`);
    const emptyY = await keyOpen(page, '[data-trophy-category="world"]');
    await page.waitForSelector('[data-trophy-cabinet]');
    check(await page.locator('[data-trophy-win]').count() === 0 && /win|won|yet/i.test(await page.locator('[data-trophy-cabinet]').innerText()), `${tag}: a zero World Cup tile opens an honest empty cabinet`);
    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-trophy-cabinet]', { state: 'detached' });
    check(await scroll(page) === emptyY, `${tag}: Escape leaves the empty cabinet without moving the page`);
    await preserved(page, bytes, card, `${tag} empty cabinet`);
    check(errors.length === 0, `${tag}: no page errors${errors.length ? ` (${errors.join('; ')})` : ''}`);
  } finally { await ctx.close(); }
}

async function trophies(width, height) {
  const tag = `${width}x${height} trophies`;
  const { ctx, page, errors } = await open(winning, width, height);
  try {
    const bytes = await saved(page), card = await totals(page);
    for (const [category, flag] of Object.entries(categories)) {
      const expected = rows.filter(flag).slice().sort((a, b) => b.year - a.year);
      const selector = `[data-trophy-category="${category}"]`;
      const y = await keyOpen(page, selector);
      await page.waitForSelector('[data-trophy-cabinet]');
      check(await focusIn(page, '[data-trophy-cabinet]') && await withinViewport(page, '[data-trophy-cabinet] [role="dialog"]'), `${tag} ${category}: keyboard opens a focused dialog inside the viewport`);
      const buttons = page.locator('[data-trophy-win]');
      const years = await buttons.evaluateAll(els => els.map(el => Number(el.getAttribute('data-trophy-win'))));
      const labels = await buttons.allTextContents();
      check(JSON.stringify(years) === JSON.stringify(expected.map(r => r.year)) && labels.every((text, i) => text.includes(expected[i].club) && text.includes(`${expected[i].year}/${String(expected[i].year + 1).slice(-2)}`)), `${tag} ${category}: only saved winning seasons appear, newest first, with their clubs`);
      await page.keyboard.press('Tab');
      check(await focusIn(page, '[data-trophy-cabinet]'), `${tag} ${category}: Tab keeps focus in the cabinet`);
      if (category === 'league') {
        await page.getByRole('button', { name: 'Trophy cabinet help', exact: true }).click();
        await page.waitForSelector('[data-trophy-help]');
        check((await page.locator('[data-trophy-help]').innerText()).includes('Example:'), `${tag}: ? opens rules with a worked example`);
        await page.locator('[data-trophy-help-back]').click();
        await page.waitForSelector('[data-trophy-wins]');
      }
      await buttons.first().evaluate(el => el.focus({ preventScroll: true }));
      await page.keyboard.press('Enter');
      const row = expected[0];
      await page.waitForSelector(`[data-trophy-detail="${row.year}"]`);
      const detail = page.locator('[data-trophy-detail]');
      const text = await detail.innerText();
      const clubLine = await recordedNumbers(detail.locator('[aria-label="Club season totals"]'));
      check(text.includes(row.club) && text.includes(`${row.year}/${String(row.year + 1).slice(-2)}`) && clubLine.Apps === String(row.apps) && clubLine.Goals === String(row.goals) && clubLine.Assists === String(row.assists), `${tag} ${category}: detail shows that winning season's club, year and recorded totals`);
      if (['world', 'continental'].includes(category)) {
        const international = await recordedNumbers(detail.locator('[aria-label="International season totals"]'));
        check(international.Apps === String(row.intApps) && international.Goals === String(row.intGoals) && international.Assists === String(row.intAssists), `${tag} ${category}: international totals come from the saved season`);
      }
      const headingFocused = await detail.locator('h3').evaluate(el => el === document.activeElement);
      await page.keyboard.press('Tab');
      check(headingFocused && await focusIn(page, '[data-trophy-cabinet]'), `${tag} ${category}: Tab from the detail heading stays inside the cabinet`);
      const focusables = page.locator('[data-trophy-cabinet] [role="dialog"]').locator('button:not(:disabled), a[href]');
      await focusables.first().evaluate(el => el.focus({ preventScroll: true }));
      await page.keyboard.press('Shift+Tab');
      const wrapsBack = await focusables.last().evaluate(el => el === document.activeElement);
      await page.keyboard.press('Tab');
      const wrapsForward = await focusables.first().evaluate(el => el === document.activeElement);
      check(wrapsBack && wrapsForward && await scroll(page) === y, `${tag} ${category}: Shift+Tab and Tab wrap inside the dialog without moving the page`);
      if (category === 'league') await snapshot(page, `soccer-career-trophies-${width}-league-detail.png`);
      await page.locator('[data-trophy-back="wins"]').click();
      await page.waitForSelector('[data-trophy-wins]');
      check(await page.locator('[data-trophy-detail]').count() === 0 && await scroll(page) === y, `${tag} ${category}: All wins returns inside the cabinet without scrolling the page`);
      if (category === 'league') await snapshot(page, `soccer-career-trophies-${width}-league-wins.png`);
      if (category === 'league') await page.keyboard.press('Escape');
      else await page.locator('[data-trophy-back="career"]').click();
      await page.waitForSelector('[data-trophy-cabinet]', { state: 'detached' });
      const focused = await page.locator(selector).evaluate(el => el === document.activeElement);
      check(await scroll(page) === y && focused, `${tag} ${category}: Back or Escape restores the tile focus and page position`);
      await preserved(page, bytes, card, `${tag} ${category}`);
    }
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-trophy-category="league"]', { timeout: 45000 });
    await preserved(page, bytes, card, `${tag} reload`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    check(!overflow && errors.length === 0, `${tag}: no sideways scroll or page errors${errors.length ? ` (${errors.join('; ')})` : ''}`);
  } finally { await ctx.close(); }
}

try {
  if (!process.env.BASE) {
    if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('dist/index.html is missing; run npm run build first');
    server = spawn(process.execPath, [path.join(ROOT, 'scripts/lib/hostLikeServer.mjs'), DIST, String(PORT)], { stdio: 'ignore' });
    await new Promise(resolve => setTimeout(resolve, 1200));
  }
  if (!SCOPE) fs.mkdirSync(SHOTS, { recursive: true });
  browser = await pw.chromium.launch({ args: ['--no-sandbox', '--no-proxy-server'] });
  for (const [width, height] of [[390, 844], [1280, 900]]) {
    if (clubArchive) {
      for (const own of clubArchive.own ? [true, false] : [false]) {
        const name = own ? clubArchive.own.name : clubArchive.observer ?? 'PSG';
        try { await historicalClubArchive(width, height, own); } catch (e) { check(false, `${width}x${height} ${name} archive threw: ${String(e.stack || e).slice(0, 400)}`); }
      }
      continue;
    }
    if (SCOPE) {
      try { await historicalOpponents(width, height); } catch (e) { check(false, `${width}x${height} Lazio archive threw: ${String(e.stack || e).slice(0, 400)}`); }
      continue;
    }
    try { await opponents(width, height); } catch (e) { check(false, `${width}x${height} opponents walk threw: ${String(e.stack || e).slice(0, 400)}`); }
    try { await trophies(width, height); } catch (e) { check(false, `${width}x${height} trophies walk threw: ${String(e.stack || e).slice(0, 400)}`); }
  }
  if (CONTROL) check(controlRequests === (missingAlias ? 8 : unlinked ? 4 : 2), `control changed the served asset for both viewports (${controlRequests} requests)`);
} catch (e) {
  check(false, String(e.stack || e).slice(0, 400));
} finally {
  await browser?.close();
  server?.kill();
}
console.log(`playSoccerCareerOpponents: ${checks} checks, ${failed} failed${CONTROL ? ` (CONTROL ${CONTROL})` : ''}`);
if (unlinked && (expectedUnlinkedFailures < 3 || unlinkedFailures !== expectedUnlinkedFailures
  || failed !== expectedUnlinkedFailures || controlRequests !== 4)) process.exit(2);
if (missingAlias && (missingAliasFailures !== 2 || failed !== 2 || controlRequests !== 8)) process.exit(2);
process.exit(failed ? 1 : 0);
