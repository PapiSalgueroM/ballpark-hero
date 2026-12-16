import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import lz from 'lz-string';
import { fixtureFlagImages } from '../lib/fixtureFlagImages.mjs';
import { seedPages } from '../lib/pageSeed.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';
import { settleSoccerSeason } from '../lib/soccerCareerBrowserSeason.mjs';

// Use the exact build on loopback. Select a historical edition or the fresh/returning Qatar 2026 path.
const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert(site.protocol === 'http:' && site.hostname === '127.0.0.1');
const brazil2019 = process.argv.includes('--brazil-2019');
const india2017 = process.argv.includes('--india-2017');
const chile2015 = process.argv.includes('--chile-2015');
const colombia2011 = process.argv.includes('--colombia-2011');
const mexico2011 = process.argv.includes('--mexico-2011') || colombia2011;
const uaeBlocked = process.argv.includes('--uae-2013-blocked');
const uae2013 = process.argv.includes('--uae-2013') || uaeBlocked;
const qatarReturn = process.argv.includes('--qatar-2026-return');
const qatar2026 = process.argv.includes('--qatar-2026') || qatarReturn;
assert([brazil2019, india2017, chile2015, mexico2011, uae2013, qatar2026].filter(Boolean).length <= 1);
const startYear = mexico2011 || uae2013 ? 2010 : qatar2026 ? (qatarReturn ? 2025 : 2026) : brazil2019 || india2017 || chile2015 ? 2015 : 2020;
const tournamentYear = mexico2011 ? 2011 : uae2013 ? 2013 : qatar2026 ? 2026 : chile2015 ? 2015 : india2017 ? 2017 : brazil2019 ? 2019 : 2023;
const startAge = mexico2011 || chile2015 || qatar2026 ? 16 : 13;
const nation = mexico2011 || uae2013 ? 'Mexico' : qatar2026 ? 'Italy' : chile2015 ? 'Chile' : 'Japan';
const youthEnv = colombia2011 ? 'SOCCER_YOUTH_U20_2011' : 'SOCCER_YOUTH_U17_' + tournamentYear;
const control = process.env[youthEnv + '_CONTROL'] ?? '';
assert(['', 'accept-refused-write'].includes(control));
const route = '/soccer-career';
const careerUrl = new URL(route, site).href;
const key = 'soccerCareerSave';
const otherSlot = key + '-slot-2';
const fenceKey = 'dukb-fence:' + key;
const edition = 'u17-' + tournamentYear;
const title = tournamentYear + ' U-17 World Cup';
const earlierTitle = tournamentYear + ' U-20 World Cup';
const worldSeed = colombia2011 ? 0xce : mexico2011 ? 0x2e : uae2013 ? 0x77
  : qatar2026 ? 0x156 : chile2015 ? 0x173 : india2017 ? 0x56 : 0x15;
const worldId = worldSeed.toString(16).padStart(32, '0');
const player = mexico2011 ? 'Mexico 2011 Youth Run' : uae2013 ? 'Mexico UAE Youth Run'
  : qatar2026 ? 'Italy Qatar Youth Run' : chile2015 ? 'Chile 2015 Youth Run' : india2017 ? 'Japan India Youth Run'
    : brazil2019 ? 'Japan Brazil Youth Run' : 'Japan Indonesia Youth Run';
const groupId = uae2013 ? 'F' : qatar2026 || india2017 ? 'E' : mexico2011 || chile2015 ? 'A' : 'D';
const tournamentHost = mexico2011 ? 'Mexico' : uae2013 ? 'United Arab Emirates'
  : qatar2026 ? 'Qatar' : chile2015 ? 'Chile' : india2017 ? 'India' : 'Indonesia';
const tournamentWinner = mexico2011 ? 'Mexico' : uae2013 ? 'Tunisia'
  : qatar2026 ? 'Tajikistan' : chile2015 ? 'North Korea' : india2017 ? 'Ghana' : 'Burkina Faso';
const colombiaTitle = '2011 U-20 World Cup';
const colombiaFinal = [52, '2011-08-20', 'Egypt', 'Nigeria', 0, 1];
const admitted = '[data-soccer-admitted]';

// Published group fixtures and a witnessed simulated bracket for this world identity.
const groups = colombia2011 ? [
  [2, '2011-06-18', 'Mexico', 'North Korea', 0, 0, 'defend'],
  [14, '2011-06-21', 'Mexico', 'Congo', 5, 1, 'attack'],
  [26, '2011-06-24', 'Mexico', 'Netherlands', 3, 0, 'balanced'],
] : mexico2011 ? [
  [2, '2011-06-18', 'Mexico', 'North Korea', 0, 0, 'defend'],
  [14, '2011-06-21', 'Mexico', 'Congo', 3, 1, 'attack'],
  [26, '2011-06-24', 'Mexico', 'Netherlands', 2, 1, 'balanced'],
] : uae2013 ? [
  [10, '2013-10-19', 'Mexico', 'Nigeria', 0, 0, 'defend'],
  [22, '2013-10-22', 'Mexico', 'Iraq', 3, 0, 'attack'],
  [34, '2013-10-25', 'Sweden', 'Mexico', 0, 4, 'balanced'],
] : qatar2026 ? [
  [9, '2026-11-20', 'Italy', 'Jamaica', 3, 0, 'defend'],
  [33, '2026-11-23', 'Italy', 'Ivory Coast', 2, 0, 'attack'],
  [57, '2026-11-26', 'Uzbekistan', 'Italy', 0, 1, 'balanced'],
] : chile2015 ? [
  [3, '2015-10-17', 'Chile', 'Croatia', 4, 0, 'defend'],
  [15, '2015-10-20', 'Chile', 'Nigeria', 1, 0, 'attack'],
  [27, '2015-10-23', 'USA', 'Chile', 1, 1, 'balanced'],
] : india2017 ? [
  [10, '2017-10-08', 'Honduras', 'Japan', 0, 0, 'defend'],
  [21, '2017-10-11', 'France', 'Japan', 0, 2, 'attack'],
  [34, '2017-10-14', 'Japan', 'New Caledonia', 2, 1, 'balanced'],
] : [
  [7, '2023-11-11', 'Japan', 'Poland', 3, 0, 'defend'],
  [19, '2023-11-14', 'Japan', 'Argentina', 3, 1, 'attack'],
  [31, '2023-11-17', 'Senegal', 'Japan', 0, 3, 'balanced'],
];
const bracket = colombia2011 ? [
  ['round-of-16', 'round of 16', [
    [37, '2011-06-29', 'USA', 'Ecuador', 1, 0],
    [38, '2011-06-29', 'Australia', 'Burkina Faso', 2, 4],
    [39, '2011-06-29', 'North Korea', 'England', 0, 1],
    [40, '2011-06-29', 'France', 'Netherlands', 1, 0],
    [41, '2011-06-30', 'Germany', 'New Zealand', 2, 0],
    [42, '2011-06-30', 'Canada', 'Argentina', 2, 0],
    [43, '2011-06-30', 'Japan', 'Brazil', 1, 2],
    [44, '2011-06-30', 'Mexico', 'Czech Republic', 2, 2, 5, 4],
  ]],
  ['quarterfinal', 'quarterfinals', [
    [45, '2011-07-03', 'England', 'USA', 1, 1, 5, 4],
    [46, '2011-07-03', 'France', 'Burkina Faso', 2, 1],
    [47, '2011-07-04', 'Germany', 'Canada', 0, 0, 5, 4],
    [48, '2011-07-04', 'Brazil', 'Mexico', 2, 3],
  ]],
  ['semifinal', 'semifinals', [
    [49, '2011-07-07', 'England', 'France', 0, 1],
    [50, '2011-07-07', 'Germany', 'Mexico', 0, 0, 4, 5],
  ]],
  ['third-place', 'third-place match', [[51, '2011-07-10', 'England', 'Germany', 2, 2, 5, 4]]],
  ['final', 'final', [[52, '2011-07-10', 'France', 'Mexico', 0, 1]]],
] : mexico2011 ? [
  ['round-of-16', 'round of 16', [
    [37, '2011-06-29', 'USA', 'Denmark', 4, 3],
    [38, '2011-06-29', 'Brazil', 'Panama', 1, 0],
    [39, '2011-06-29', 'Netherlands', 'England', 0, 0, 5, 4],
    [40, '2011-06-29', 'Japan', 'Congo', 0, 0, 5, 4],
    [41, '2011-06-30', 'Burkina Faso', 'New Zealand', 4, 2],
    [42, '2011-06-30', 'Uruguay', 'Argentina', 0, 2],
    [43, '2011-06-30', 'Jamaica', 'Ivory Coast', 0, 0, 5, 4],
    [44, '2011-06-30', 'Mexico', 'Canada', 1, 0],
  ]],
  ['quarterfinal', 'quarterfinals', [
    [45, '2011-07-03', 'Netherlands', 'USA', 1, 0],
    [46, '2011-07-03', 'Japan', 'Brazil', 0, 0, 4, 5],
    [47, '2011-07-04', 'Burkina Faso', 'Argentina', 1, 0],
    [48, '2011-07-04', 'Jamaica', 'Mexico', 0, 2],
  ]],
  ['semifinal', 'semifinals', [
    [49, '2011-07-07', 'Netherlands', 'Brazil', 0, 2],
    [50, '2011-07-07', 'Burkina Faso', 'Mexico', 1, 3],
  ]],
  ['third-place', 'third-place match', [[51, '2011-07-10', 'Netherlands', 'Burkina Faso', 3, 1]]],
  ['final', 'final', [[52, '2011-07-10', 'Brazil', 'Mexico', 2, 2, 4, 5]]],
] : uae2013 ? [
  ['round-of-16', 'round of 16', [
    [37, '2013-10-28', 'Uruguay', 'Sweden', 0, 1],
    [38, '2013-10-28', 'Russia', 'Canada', 2, 4],
    [39, '2013-10-28', 'Brazil', 'Venezuela', 2, 2, 4, 5],
    [40, '2013-10-28', 'United Arab Emirates', 'Panama', 1, 1, 5, 4],
    [41, '2013-10-29', 'Ivory Coast', 'Slovakia', 0, 3],
    [42, '2013-10-29', 'Croatia', 'Italy', 2, 0],
    [43, '2013-10-29', 'Argentina', 'Tunisia', 2, 5],
    [44, '2013-10-29', 'Mexico', 'Austria', 1, 0],
  ]],
  ['quarterfinal', 'quarterfinals', [
    [45, '2013-11-01', 'Venezuela', 'Sweden', 0, 3],
    [46, '2013-11-01', 'United Arab Emirates', 'Canada', 0, 0, 5, 4],
    [47, '2013-11-02', 'Slovakia', 'Mexico', 2, 3],
    [48, '2013-11-02', 'Tunisia', 'Croatia', 1, 0],
  ]],
  ['semifinal', 'semifinals', [
    [49, '2013-11-05', 'United Arab Emirates', 'Mexico', 0, 2],
    [50, '2013-11-05', 'Tunisia', 'Sweden', 4, 0],
  ]],
  ['third-place', 'third-place match', [[51, '2013-11-08', 'United Arab Emirates', 'Sweden', 1, 3]]],
  ['final', 'final', [[52, '2013-11-08', 'Mexico', 'Tunisia', 0, 0, 4, 5]]],
] : qatar2026 ? [
  ['round-of-32', 'round of 32', [
    [73, '2026-11-30', 'Italy', 'Spain', 4, 0],
    [75, '2026-11-30', 'Chile', 'Mali', 1, 0],
    [78, '2026-11-30', 'Tajikistan', 'Saudi Arabia', 2, 0],
    [80, '2026-11-30', 'Ireland', 'Uganda', 5, 0],
    [81, '2026-11-30', 'Australia', 'Ivory Coast', 0, 1],
    [83, '2026-11-30', 'China', 'South Korea', 2, 2, 5, 4],
    [86, '2026-11-30', 'Japan', 'Senegal', 2, 1],
    [88, '2026-11-30', 'Algeria', 'Tanzania', 0, 3],
    [74, '2026-12-01', 'Belgium', 'Serbia', 0, 0, 4, 5],
    [76, '2026-12-01', 'Qatar', 'Cuba', 0, 4],
    [77, '2026-12-01', 'Mexico', 'Jamaica', 1, 0],
    [79, '2026-12-01', 'Colombia', 'Costa Rica', 5, 2],
    [82, '2026-12-01', 'France', 'New Zealand', 0, 0, 5, 4],
    [84, '2026-12-01', 'New Caledonia', 'Haiti', 0, 0, 5, 4],
    [85, '2026-12-01', 'Panama', 'Denmark', 1, 1, 5, 4],
    [87, '2026-12-01', 'Cameroon', 'Fiji', 1, 0],
  ]],
  ['round-of-16', 'round of 16', [
    [89, '2026-12-03', 'Italy', 'Tanzania', 3, 1],
    [91, '2026-12-03', 'Chile', 'Japan', 0, 0, 4, 5],
    [94, '2026-12-03', 'Tajikistan', 'China', 1, 0],
    [96, '2026-12-03', 'Ireland', 'Ivory Coast', 3, 1],
    [90, '2026-12-04', 'Serbia', 'Cameroon', 1, 0],
    [92, '2026-12-04', 'Cuba', 'Panama', 3, 0],
    [93, '2026-12-04', 'Mexico', 'New Caledonia', 4, 3],
    [95, '2026-12-04', 'Colombia', 'France', 2, 0],
  ]],
  ['quarterfinal', 'quarterfinals', [
    [97, '2026-12-07', 'Italy', 'Ireland', 2, 1],
    [98, '2026-12-07', 'Serbia', 'Colombia', 3, 0],
    [99, '2026-12-07', 'Japan', 'Tajikistan', 0, 1],
    [100, '2026-12-07', 'Cuba', 'Mexico', 1, 1, 5, 4],
  ]],
  ['semifinal', 'semifinals', [
    [101, '2026-12-10', 'Italy', 'Cuba', 1, 0],
    [102, '2026-12-10', 'Serbia', 'Tajikistan', 1, 2],
  ]],
  ['third-place', 'third-place match', [
    [103, '2026-12-13', 'Cuba', 'Serbia', 1, 1, 4, 5],
  ]],
  ['final', 'final', [
    [104, '2026-12-13', 'Italy', 'Tajikistan', 0, 0, 4, 5],
  ]],
] : chile2015 ? [
  ['round-of-16', 'round of 16', [
    [37, '2015-10-28', 'South Korea', 'New Zealand', 3, 1],
    [38, '2015-10-28', 'Argentina', 'Guinea', 3, 1],
    [39, '2015-10-28', 'Chile', 'Russia', 0, 0, 5, 4],
    [40, '2015-10-28', 'Brazil', 'USA', 0, 2],
    [41, '2015-10-29', 'Nigeria', 'Mexico', 0, 0, 5, 4],
    [42, '2015-10-29', 'Honduras', 'France', 2, 1],
    [43, '2015-10-29', 'Costa Rica', 'Mali', 0, 3],
    [44, '2015-10-29', 'Syria', 'North Korea', 1, 3],
  ]],
  ['quarterfinal', 'quarterfinals', [
    [45, '2015-11-01', 'South Korea', 'Chile', 0, 1],
    [46, '2015-11-01', 'Nigeria', 'Honduras', 0, 1],
    [47, '2015-11-02', 'Mali', 'Argentina', 2, 1],
    [48, '2015-11-02', 'USA', 'North Korea', 1, 2],
  ]],
  ['semifinal', 'semifinals', [
    [49, '2015-11-05', 'Honduras', 'North Korea', 0, 2],
    [50, '2015-11-05', 'Mali', 'Chile', 0, 1],
  ]],
  ['third-place', 'third-place match', [[51, '2015-11-08', 'Honduras', 'Mali', 1, 1, 5, 4]]],
  ['final', 'final', [[52, '2015-11-08', 'North Korea', 'Chile', 0, 0, 5, 4]]],
] : india2017 ? [
  ['round-of-16', 'round of 16', [
    [37, '2017-10-16', 'India', 'Costa Rica', 1, 0],
    [38, '2017-10-16', 'Turkey', 'Ghana', 0, 0, 4, 5],
    [39, '2017-10-17', 'Guinea', 'Mali', 0, 1],
    [40, '2017-10-17', 'Japan', 'Niger', 3, 2],
    [41, '2017-10-17', 'Iraq', 'France', 0, 0, 4, 5],
    [43, '2017-10-17', 'Paraguay', 'Mexico', 0, 1],
    [42, '2017-10-18', 'Colombia', 'Germany', 0, 0, 5, 4],
    [44, '2017-10-18', 'North Korea', 'England', 3, 4],
  ]],
  ['quarterfinal', 'quarterfinals', [
    [45, '2017-10-21', 'Ghana', 'France', 5, 1],
    [48, '2017-10-21', 'Mexico', 'Colombia', 0, 3],
    [46, '2017-10-22', 'India', 'England', 3, 0],
    [47, '2017-10-22', 'Japan', 'Mali', 3, 0],
  ]],
  ['semifinal', 'semifinals', [
    [49, '2017-10-25', 'India', 'Ghana', 1, 2],
    [50, '2017-10-25', 'Colombia', 'Japan', 1, 1, 4, 5],
  ]],
  ['third-place', 'third-place match', [[51, '2017-10-28', 'India', 'Colombia', 0, 2]]],
  ['final', 'final', [[52, '2017-10-28', 'Ghana', 'Japan', 0, 0, 5, 4]]],
] : [
  ['round-of-16', 'round of 16', [
    [37, '2023-11-20', 'Morocco', 'Iran', 0, 0, 5, 4],
    [38, '2023-11-20', 'Canada', 'Ecuador', 1, 0],
    [40, '2023-11-21', 'Japan', 'Venezuela', 1, 0],
    [41, '2023-11-21', 'Panama', 'Burkina Faso', 0, 2],
    [43, '2023-11-21', 'Uzbekistan', 'Mexico', 2, 0],
    [44, '2023-11-21', 'New Zealand', 'France', 1, 0],
    [39, '2023-11-22', 'USA', 'Argentina', 2, 2, 5, 4],
    [42, '2023-11-22', 'England', 'Spain', 0, 0, 4, 5],
  ]],
  ['quarterfinal', 'quarterfinals', [
    [45, '2023-11-24', 'Canada', 'New Zealand', 2, 1],
    [46, '2023-11-24', 'Morocco', 'Japan', 1, 2],
    [47, '2023-11-25', 'USA', 'Spain', 1, 3],
    [48, '2023-11-25', 'Uzbekistan', 'Burkina Faso', 0, 1],
  ]],
  ['semifinal', 'semifinals', [
    [49, '2023-11-28', 'Japan', 'Canada', 3, 1],
    [50, '2023-11-28', 'Spain', 'Burkina Faso', 0, 4],
  ]],
  ['third-place', 'third-place match', [[51, '2023-12-01', 'Canada', 'Spain', 1, 1, 5, 4]]],
  ['final', 'final', [[52, '2023-12-02', 'Japan', 'Burkina Faso', 0, 0, 4, 5]]],
];

const storage = (page, name = key) => page.evaluate(name => localStorage.getItem(name), name);
const button = (target, name) => target.getByRole('button', { name, exact: typeof name === 'string' });

function decode(raw) {
  let career = JSON.parse(raw);
  if (career.seasons?.format === 'lz-string-utf16-career') {
    career = JSON.parse(lz.decompressFromUTF16(career.seasons.data));
  }
  for (const field of ['seasons', 'story']) {
    if (career[field]?.format === 'lz-string-utf16') career[field] = JSON.parse(lz.decompressFromUTF16(career[field].data));
  }
  return career;
}

async function accepted(page) {
  await page.locator(admitted).waitFor({ state: 'attached' });
  const raw = await storage(page);
  assert(raw, 'The visible career must have accepted save bytes.');
  assert.equal(page.url(), careerUrl);
  return { raw, career: decode(raw) };
}

async function savedChange(page, previous) {
  await page.waitForFunction(({ key, previous }) => {
    const current = localStorage.getItem(key);
    return current && current !== previous;
  }, { key, previous });
  return accepted(page);
}

async function exactReload(page, previous) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  const reopened = await accepted(page);
  assert(reopened.raw === previous.raw, 'Reload must preserve exact accepted bytes.');
  return reopened;
}

function cupDetails(page, name) {
  return page.getByRole('region', { name: 'Youth internationals' }).locator('details')
    .filter({ has: page.getByText(name, { exact: true }) });
}

async function openCup(page, name, group, host) {
  const details = cupDetails(page, name);
  if (await details.getAttribute('open') === null) await details.locator('summary').click();
  await details.getByText(`${nation} in Group ${group}, hosted by ${host}.`, { exact: false }).waitFor();
  return details;
}

async function createCareer(page) {
  await page.getByLabel('Player Name').fill(player);
  const era = qatar2026 ? (qatarReturn ? /^2025 start$/ : /^Current era \(2026 start\)$/)
    : startYear === 2010 ? /^Early 2010s \(2010 start\)$/ : startYear === 2015 ? /^Late 2010s \(2015 start\)$/ : /^2020s \(2020 start\)$/;
  for (const [label, option] of [['Nationality', new RegExp(nation + '$')], ['Position', /^Striker/], ['Starting Era', era]]) {
    await page.getByRole('combobox', { name: label }).click();
    await page.getByRole('option', { name: option }).click();
  }
  await page.getByRole('radio', { name: String(startAge), exact: true }).check();
  await button(page, /Generate Starting Potential/).click();
  await page.evaluate(seed => {
    const nativeRandom = crypto.getRandomValues;
    crypto.getRandomValues = function (values) {
      if (!(values instanceof Uint32Array) || values.length !== 4) return nativeRandom.call(crypto, values);
      crypto.getRandomValues = nativeRandom;
      values.set([0, 0, 0, seed]);
      return values;
    };
  }, worldSeed);
  await button(page, /Begin Career/).click();
  let save = await accepted(page);
  assert.deepEqual([save.career.phase, save.career.nationality, save.career.seasons[0].year, save.career.age,
    save.career.playedMatchArchive.worldId], ['youth', nation, startYear, startAge, worldId]);
  await button(page, 'Next Year').waitFor();
  if (chile2015 || qatar2026) {
    await page.reload({ waitUntil: 'domcontentloaded' });
    const hydrated = await accepted(page);
    const assets = ['ladder', 'bricks', 'cleats', 'screens', 'spark'];
    const money = {
      seed: qatar2026 ? 1374691582 : 1060221051, vault: 0,
      hold: Object.fromEntries(assets.map(asset => [asset, 0])),
      cost: Object.fromEntries(assets.map(asset => [asset, 0])),
      price: Object.fromEntries(assets.map(asset => [asset, 100])),
      hist: Object.fromEntries(assets.map(asset => [asset, [100]])),
      log: [], year: 0, age: 0, won: 0, lost: 0,
      cPlays: 0, cNet: 0, cYear: 0, cShut: false, aYear: 0, aBest: 0, aPlays: 0,
    };
    assert.deepEqual(hydrated.career, { ...save.career, badSeasonStreak: 0, frozenOut: 0, money, sponsorBonus: 0, story: [] });
    save = await exactReload(page, hydrated);
    return qatarReturn ? advanceFromQatar2025(page, save) : save;
  }
  assert.equal(await cupDetails(page, title).count(), 0);
  for (let year = startYear + 1; year <= tournamentYear; year++) {
    await button(page, 'Next Year').click();
    const next = await savedChange(page, save.raw);
    const row = next.career.seasons.at(-1);
    const age = startAge + year - startYear;
    const phase = age === 17 ? 'contract_offer' : 'youth';
    assert.deepEqual([next.career.phase, row.year, row.age, row.type, next.career.intStats.caps], [phase, year, age, 'youth', 0]);
    assert.deepEqual(next.career.seasons.slice(0, -1), save.career.seasons);
    assert.equal(next.career.youthInternationals, undefined);
    if (year !== tournamentYear) assert.equal(await cupDetails(page, title).count(), 0);
    save = await exactReload(page, next);
  }
  if (brazil2019 || mexico2011) save = await signFirstContract(page, save, tournamentYear);
  assert.equal(save.career.playedMatchArchive.worldId, worldId);
  return save;
}

async function signFirstContract(page, previous, year) {
  await button(page, 'Review contract with ' + previous.career.pendingOffers[0].club.name).click();
  await button(page.locator('[data-soccer-offer-review]'), 'Sign contract').click();
  let save = await savedChange(page, previous.raw);
  if (save.career.chanceWheel && !save.career.chanceWheel.seen) {
    const dialog = page.locator('[data-career-chance-wheel]');
    await button(dialog, 'Show result').click();
    await button(dialog, 'Continue').click();
    save = await savedChange(page, save.raw);
  }
  assert.deepEqual([save.career.phase, save.career.age, save.career.seasons.at(-1).year], ['playing', 17, year]);
  return exactReload(page, save);
}

async function advanceIndiaCareer(page, previous) {
  let save = previous;
  for (const [year, age, phase] of [[2018, 16, 'youth'], [2019, 17, 'contract_offer']]) {
    await button(page, 'Next Year').click();
    const next = await savedChange(page, save.raw);
    const row = next.career.seasons.at(-1);
    assert.deepEqual([row.year, row.age, next.career.phase], [year, age, phase]);
    assert.deepEqual(next.career.youthInternationals, previous.career.youthInternationals);
    save = next;
  }
  save = await signFirstContract(page, save, 2019);
  assert.deepEqual(save.career.youthInternationals, previous.career.youthInternationals);
  const archived = await openCup(page, title, 'E', 'India');
  await archived.getByText('Ghana won the cup.', { exact: true }).waitFor();
  assert.equal(await button(archived, /^(Play|Simulate) /).count(), 0);
  return save;
}

async function advanceFromQatar2025(page, opening) {
  const oldTitle = '2025 U-17 World Cup';
  const match = [0, '2025-11-03', 'Qatar', 'Italy', 0, 0];
  const earlier = await openCup(page, oldTitle, 'A', 'Qatar');
  await verifyUpcoming(earlier, match);
  await earlier.getByRole('combobox', { name: 'Match approach' }).selectOption('defend');
  await button(earlier, 'Play group match 1').click();
  const played = await savedChange(page, opening.raw);
  const [archived] = played.career.youthInternationals;
  assert.deepEqual([archived.editionId, archived.birthYear], ['u17-2025', 2009]);
  const [own] = archived.rounds[0].results.filter(row => row.playerGoals !== undefined);
  assert.deepEqual([own.id, own.homeGoals, own.awayGoals], ['u17-2025:A:1:1', 0, 0]);
  await exactReload(page, played);
  await button(page, 'Next Year').click();
  const offer = await savedChange(page, played.raw);
  assert.deepEqual([offer.career.phase, offer.career.age, offer.career.seasons.at(-1).year], ['contract_offer', 17, 2026]);
  assert.deepEqual(offer.career.youthInternationals, [archived]);
  const signed = await signFirstContract(page, offer, 2026);
  assert.deepEqual(signed.career.youthInternationals, [archived]);
  const past = await openCup(page, oldTitle, 'A', 'Qatar');
  await verifyResult(past, match);
  assert.equal(await button(past, /^(Play|Simulate) /).count(), 0);
  return signed;
}

async function refusedGroup(page, action, before, marker = 'U17_' + tournamentYear + '_REFUSAL') {
  const fence = await storage(page, fenceKey);
  await page.evaluate(({ key, allow }) => {
    const set = Storage.prototype.setItem;
    const write = window.u17Probe = { armed: true, attempts: [] };
    Storage.prototype.setItem = function (name, payload) {
      if (this === localStorage && name === key) {
        write.attempts.push(payload);
        if (write.armed && !allow) return;
      }
      return set.call(this, name, payload);
    };
  }, { key, allow: !!control });
  await action.click();
  await page.waitForFunction(() => window.u17Probe.attempts.length > 0);
  assert((await storage(page)) === before.raw, marker + ' must preserve the prior accepted save.');
  assert.equal(await storage(page, fenceKey), fence);
  const retry = button(page.locator('[data-soccer-save-status="failed"]'), 'Retry save');
  await retry.waitFor();
  assert.equal(await page.locator(admitted).count(), 0);
  assert.equal(await cupDetails(page, title).count(), 0);
  await page.evaluate(() => { window.u17Probe.armed = false; });
  await retry.click();
  const after = await savedChange(page, before.raw);
  const attempts = await page.evaluate(() => window.u17Probe.attempts);
  assert.equal(attempts.length, 2);
  assert(attempts.every(raw => raw === after.raw), 'Retry must write the exact prepared group result.');
  assert.equal(await storage(page, fenceKey), String(Number(fence) + 1));
  return after;
}

async function verifyUpcoming(details, [, date, home, away]) {
  const row = details.getByText(`${date} · ${home} vs ${away}`, { exact: true });
  await row.waitFor();
  assert.equal(await row.locator('time').getAttribute('datetime'), date);
}

async function verifyResult(container, [, date, home, away, homeGoals, awayGoals, homePenalties, awayPenalties], afterExtraTime = false) {
  const suffix = homePenalties === undefined ? (afterExtraTime ? ' (after extra time)' : '') : ` (${homePenalties}-${awayPenalties} on penalties)`;
  const row = container.getByText(`${date} · ${home} ${homeGoals}-${awayGoals} ${away}${suffix}`, { exact: true });
  await row.waitFor();
  assert.equal(await row.locator('time').getAttribute('datetime'), date);
}

function receipt(save, baseline) {
  const { youthInternationals, ...other } = save.career;
  const { youthInternationals: earlier = [], ...before } = baseline;
  assert.deepEqual(other, before, 'Youth play keeps senior international, club and academy season records unchanged.');
  assert.equal(youthInternationals.length, earlier.length + 1);
  assert.deepEqual(youthInternationals.slice(0, -1), earlier);
  const run = youthInternationals.at(-1);
  assert.deepEqual([run.editionId, run.nationality, run.birthYear], [edition, nation, startYear - startAge]);
  return run;
}

async function playCup(page, opening) {
  const hasEarlierCup = !india2017 && !chile2015 && !mexico2011 && !qatar2026;
  const earlierGroup = uae2013 ? 'D' : 'C';
  const earlierHost = uae2013 ? 'Turkey' : 'Argentina';
  if (hasEarlierCup) {
    const earlier = await openCup(page, earlierTitle, earlierGroup, earlierHost);
    await button(earlier, 'Play group match 1').waitFor();
  } else if (!mexico2011) assert.equal(await cupDetails(page, earlierTitle).count(), 0);
  const colombia = colombia2011 ? await openCup(page, colombiaTitle, 'F', 'Colombia') : undefined;
  if (colombia) {
    await colombia.getByText('Start the earlier cup first if you want to play both.', { exact: true }).waitFor();
  }
  let details = await openCup(page, title, groupId, tournamentHost);
  if (hasEarlierCup) {
    const note = uae2013 ? 'Choose one 2013 youth cup. Playing the U-20 World Cup makes you ineligible for the U-17 World Cup.'
      : 'Start the earlier cup first if you want to play both.';
    await details.getByText(note, { exact: true }).waitFor();
  }
  let save = opening;
  for (const [index, match] of groups.entries()) {
    const [number, , , , homeGoals, awayGoals, tactic] = match;
    await verifyUpcoming(details, match);
    await details.getByRole('combobox', { name: 'Match approach' }).selectOption(tactic);
    const action = button(details, 'Play group match ' + (index + 1));
    if (index === 0 && !colombia2011) {
      save = await refusedGroup(page, action, save);
      await exactReload(page, save);
      details = await openCup(page, title, groupId, tournamentHost);
      if (hasEarlierCup) {
        const skipped = await openCup(page, earlierTitle, earlierGroup, earlierHost);
        assert.equal(await button(skipped, /^(Play|Simulate) /).count(), 0, 'The unstarted earlier cup stays unplayed after starting the later cup.');
      }
    } else {
      await action.click();
      save = await savedChange(page, save.raw);
    }
    if (colombia) assert.equal(await button(colombia, /^(Play|Simulate) /).count(), 0);
    const { rounds } = receipt(save, opening.career);
    assert.equal(rounds.length, index + 1);
    const result = rounds.at(-1);
    assert.deepEqual([result.tactic, result.results.length], [tactic, qatar2026 ? 24 : 12]);
    const own = result.results.filter(row => row.playerGoals !== undefined);
    assert.deepEqual(own.map(row => [row.id, row.homeGoals, row.awayGoals]), [[edition + ':group:' + number, homeGoals, awayGoals]]);
    const list = details.getByRole('list', { name: 'U-17 World Cup group results' });
    await verifyResult(list, match.slice(0, 6));
    assert.equal(await list.getByRole('listitem').count(), index + 1);
  }
  await details.getByText('Group finish 1 · Qualified', { exact: true }).waitFor();

  for (const [index, [stage, label, matches]] of bracket.entries()) {
    const ownMatch = matches.find(([, , home, away]) => home === nation || away === nation);
    const approach = details.getByRole('combobox', { name: 'Match approach' });
    if (ownMatch) {
      await verifyUpcoming(details, ownMatch);
      await approach.selectOption('balanced');
    } else assert.equal(await approach.count(), 0);
    await button(details, (ownMatch ? 'Play ' : 'Simulate ') + label).click();
    save = await savedChange(page, save.raw);
    const { knockout } = receipt(save, opening.career);
    assert.equal(knockout.length, index + 1);
    const round = knockout.at(-1);
    assert.deepEqual([round.stage, round.tactic], [stage, 'balanced']);
    assert.deepEqual(round.results.map(result => [result.id, result.number, result.homeRegulation, result.awayRegulation,
      result.homeGoals, result.awayGoals, result.extraTime, result.homePenalties, result.awayPenalties]),
    matches.map(([number, , , , home, away, homePenalties, awayPenalties]) => [edition + ':knockout:' + number, number,
      home, away, home, away, undefined, homePenalties, awayPenalties]), title + ' resolves every tied knockout directly by penalties.');
    const own = round.results.filter(result => result.playerGoals !== undefined);
    assert.deepEqual(own.map(result => result.number), ownMatch ? [ownMatch[0]] : []);
    if (ownMatch) await verifyResult(details.getByRole('list', { name: 'U-17 World Cup knockout results' }), ownMatch);
    if (colombia && stage !== 'final') assert.equal(await button(colombia, /^(Play|Simulate) /).count(), 0);
  }

  const run = receipt(save, opening.career);
  const group = run.rounds.flatMap(round => round.results);
  const knockout = run.knockout.flatMap(round => round.results);
  const own = [...group, ...knockout].filter(row => row.playerGoals !== undefined);
  assert.deepEqual([new Set(group.map(row => row.id)).size, new Set(knockout.map(row => row.id)).size, own.length],
    qatar2026 ? [72, 32, 8] : [36, 16, 7]);
  const goals = own.reduce((sum, row) => sum + row.playerGoals, 0);
  await details.getByText(`Youth appearances ${own.length} · Goals ${goals}`, { exact: true }).waitFor();
  await details.getByText(tournamentWinner + ' won the cup.', { exact: true }).waitFor();
  assert.equal(await details.getByRole('button', { name: /^(Play|Simulate) / }).count(), 0);
  await exactReload(page, save);
  details = await openCup(page, title, groupId, tournamentHost);
  await details.getByText(tournamentWinner + ' won the cup.', { exact: true }).waitFor();
  await verifyResult(details, bracket.at(-1)[2][0]);
  return save;
}

async function playColombia2011(page, previous) {
  const { youthInternationals: earlier, ...baseline } = previous.career;
  let save = previous;
  let details = await openCup(page, colombiaTitle, 'F', 'Colombia');
  const groupMatches = [
    [4, '2011-07-29', 'Argentina', 'Mexico', 0, 4],
    [15, '2011-08-01', 'Mexico', 'North Korea', 0, 4],
    [26, '2011-08-04', 'Mexico', 'England', 1, 0],
  ];
  for (const [index, match] of groupMatches.entries()) {
    await verifyUpcoming(details, match);
    const action = button(details, 'Play group match ' + (index + 1));
    if (index === 0) {
      save = await refusedGroup(page, action, save, 'U20_2011_REFUSAL');
      await exactReload(page, save);
      details = await openCup(page, colombiaTitle, 'F', 'Colombia');
    } else {
      await action.click();
      save = await savedChange(page, save.raw);
    }
    const run = save.career.youthInternationals[1];
    const round = run.rounds[index];
    assert.deepEqual([run.editionId, run.birthYear, round.results.length, round.tactic], ['u20-2011', 1994, 12, 'balanced']);
    assert.deepEqual(round.results.filter(row => row.playerGoals !== undefined)
      .map(row => [row.id, row.homeGoals, row.awayGoals]), [['u20-2011:group:' + match[0], match[4], match[5]]]);
    await verifyResult(details, match);
  }
  const ownKnockout = [40, '2011-08-09', 'Mexico', 'Panama', 1, 3];
  const numbers = [[37, 38, 39, 40, 41, 42, 43, 44], [45, 46, 47, 48], [49, 50], [51], [52]];
  for (const [index, [stage, label]] of bracket.entries()) {
    if (index === 0) await verifyUpcoming(details, ownKnockout);
    await button(details, (index === 0 ? 'Play ' : 'Simulate ') + label).click();
    save = await savedChange(page, save.raw);
    const round = save.career.youthInternationals[1].knockout[index];
    assert.deepEqual([round.stage, round.tactic, round.results.map(result => result.number)], [stage, 'balanced', numbers[index]]);
    for (const result of round.results) {
      const tied = result.homeRegulation === result.awayRegulation;
      assert.equal(result.id, 'u20-2011:knockout:' + result.number);
      assert.equal(result.extraTime, tied && result.number !== 51 ? true : undefined);
    }
    if (index === 0) await verifyResult(details, ownKnockout);
  }
  const run = save.career.youthInternationals[1];
  const all = [...run.rounds, ...run.knockout].flatMap(round => round.results);
  assert.equal(new Set(all.map(result => result.id)).size, 52);
  const score = number => {
    const result = all.find(row => row.number === number);
    return [result.homeRegulation, result.awayRegulation, result.homeGoals, result.awayGoals,
      result.extraTime, result.homePenalties, result.awayPenalties];
  };
  assert.deepEqual(score(39), [1, 1, 2, 1, true, undefined, undefined]);
  assert.deepEqual(score(51), [0, 0, 0, 0, undefined, 4, 5]);
  assert.deepEqual(score(52), [0, 0, 0, 1, true, undefined, undefined]);
  await details.getByText('Nigeria won the cup.', { exact: true }).waitFor();
  await verifyResult(details, colombiaFinal, true);
  const { youthInternationals, ...other } = save.career;
  assert.deepEqual(other, baseline);
  assert.deepEqual(youthInternationals.slice(0, 1), earlier);
  return exactReload(page, save);
}

async function advanceUaeCareer(page, previous) {
  await button(page, 'Next Year').click();
  const next = await savedChange(page, previous.raw);
  assert.deepEqual([next.career.phase, next.career.seasons.at(-1).year, next.career.age], ['contract_offer', 2014, 17]);
  assert.deepEqual(next.career.youthInternationals, previous.career.youthInternationals);
  const signed = await signFirstContract(page, next, 2014);
  assert.deepEqual(signed.career.youthInternationals, previous.career.youthInternationals);
  const archived = await openCup(page, title, groupId, tournamentHost);
  await verifyResult(archived, bracket.at(-1)[2][0]);
  assert.equal(await button(archived, /^(Play|Simulate) /).count(), 0);
  return signed;
}

async function advanceMexicoCareer(page, previous) {
  let save = previous;
  const accepted2011 = previous.career.youthInternationals;
  const nextTitle = '2013 U-20 World Cup';
  for (const year of [2012, 2013]) {
    await button(page.locator('[data-career-action-bar]'), /^(Next Season|Fast season)$/).click();
    save = await settleSoccerSeason(page, await savedChange(page, save.raw), year, savedChange);
    assert.deepEqual([save.career.age, save.career.youthInternationals], [year - 1994, accepted2011]);
    if (year === 2012) assert.equal(await cupDetails(page, nextTitle).count(), 0);
    save = await exactReload(page, save);
  }
  const archived = await openCup(page, title, groupId, tournamentHost);
  await verifyResult(archived, bracket.at(-1)[2][0]);
  assert.equal(await button(archived, /^(Play|Simulate) /).count(), 0);
  assert.equal(await cupDetails(page, '2013 U-17 World Cup').count(), 0);
  const next = await openCup(page, nextTitle, 'D', 'Turkey');
  const match = [6, '2013-06-22', 'Mexico', 'Greece', ...(colombia2011 ? [0, 1] : [1, 0])];
  await verifyUpcoming(next, match);
  await button(next, 'Play group match 1').click();
  const played = await savedChange(page, save.raw);
  const { youthInternationals, ...other } = played.career;
  const { youthInternationals: earlier, ...baseline } = save.career;
  assert.deepEqual(other, baseline);
  assert.deepEqual(youthInternationals.slice(0, earlier.length), earlier);
  const order = colombia2011 ? ['u17-2011', 'u20-2011', 'u20-2013'] : ['u17-2011', 'u20-2013'];
  assert.deepEqual(youthInternationals.map(run => [run.editionId, run.birthYear]), order.map(id => [id, 1994]));
  await exactReload(page, played);
  await verifyResult(await openCup(page, nextTitle, 'D', 'Turkey'), match);
  await verifyResult(await openCup(page, title, groupId, tournamentHost), bracket.at(-1)[2][0]);
  if (colombia2011) await verifyResult(await openCup(page, colombiaTitle, 'F', 'Colombia'), colombiaFinal, true);
  return played;
}

async function checkUaeExclusion(page, opening) {
  const earlier = await openCup(page, earlierTitle, 'D', 'Turkey');
  const match = [6, '2013-06-22', 'Mexico', 'Greece', 5, 2];
  await verifyUpcoming(earlier, match);
  await button(earlier, 'Play group match 1').click();
  const played = await savedChange(page, opening.raw);
  const [run] = played.career.youthInternationals;
  assert.deepEqual([played.career.youthInternationals.length, run.editionId, run.birthYear, run.rounds.length],
    [1, 'u20-2013', 1997, 1]);
  await verifyResult(earlier, match);
  await exactReload(page, played);
  const october = await openCup(page, title, groupId, tournamentHost);
  await october.getByText('An earlier youth finals entry makes you ineligible for this cup.', { exact: true }).waitFor();
  assert.equal(await button(october, /^(Play|Simulate) /).count(), 0);
  await verifyResult(await openCup(page, earlierTitle, 'D', 'Turkey'), match);
  assert.equal(await storage(page), played.raw);
  return played;
}

async function play2019Cups(page, opening) {
  const editions = [
    { id: 'u20-2019', name: '2019 U-20 World Cup', group: 'B', host: 'Poland', final: '2019-06-15', groups: [
      [4, '2019-05-23', 'Japan', 'Ecuador'],
      [15, '2019-05-26', 'Mexico', 'Japan'],
      [28, '2019-05-29', 'Italy', 'Japan'],
    ] },
    { id: 'u17-2019', name: '2019 U-17 World Cup', group: 'D', host: 'Brazil', final: '2019-11-17', groups: [
      [8, '2019-10-27', 'Japan', 'Netherlands'],
      [19, '2019-10-30', 'USA', 'Japan'],
      [32, '2019-11-02', 'Senegal', 'Japan'],
    ] },
  ];
  const { youthInternationals: earlier = [], ...baseline } = opening.career;
  const later = await openCup(page, editions[1].name, 'D', 'Brazil');
  await later.getByText('Start the earlier cup first if you want to play both.', { exact: true }).waitFor();
  assert.deepEqual(await page.getByRole('region', { name: 'Youth internationals' }).locator('summary').allTextContents(),
    [...editions.map(cup => cup.name), ...(india2017 ? [title] : [])]);
  let save = opening;
  for (const [cupIndex, cup] of editions.entries()) {
    const receiptIndex = earlier.length + cupIndex;
    let details = await openCup(page, cup.name, cup.group, cup.host);
    for (const [index, match] of cup.groups.entries()) {
      await verifyUpcoming(details, match);
      const action = button(details, 'Play group match ' + (index + 1));
      if (cupIndex === 1 && index === 0 && !india2017) {
        save = await refusedGroup(page, action, save);
        await exactReload(page, save);
        details = await openCup(page, cup.name, cup.group, cup.host);
      } else {
        await action.click();
        save = await savedChange(page, save.raw);
      }
      if (cupIndex === 0) assert.equal(await button(later, /^(Play|Simulate) /).count(), 0);
      const round = save.career.youthInternationals[receiptIndex].rounds[index];
      assert.equal(round.results.length, 12);
      const own = round.results.filter(row => row.playerGoals !== undefined);
      assert.deepEqual(own.map(row => row.id), [cup.id + ':group:' + match[0]]);
      await verifyResult(details, [...match, own[0].homeGoals, own[0].awayGoals]);
    }
    for (const [index, [stage, label]] of bracket.entries()) {
      const previous = save.raw;
      await button(details, new RegExp('^(Play|Simulate) ' + label + '$')).click();
      save = await savedChange(page, previous);
      const round = save.career.youthInternationals[receiptIndex].knockout[index];
      assert.deepEqual([round.stage, round.results.length], [stage, [8, 4, 2, 1, 1][index]]);
      for (const result of round.results) {
        assert.equal(result.id, cup.id + ':knockout:' + result.number);
        const tiedAtRegulation = result.homeRegulation === result.awayRegulation;
        assert.equal(result.extraTime, cup.id === 'u20-2019' && tiedAtRegulation ? true : undefined);
        if (cup.id === 'u17-2019') assert.deepEqual([result.homeGoals, result.awayGoals], [result.homeRegulation, result.awayRegulation]);
        if (result.homeGoals === result.awayGoals) assert.notEqual(result.homePenalties, result.awayPenalties);
      }
      if (cupIndex === 0 && stage !== 'final') assert.equal(await button(later, /^(Play|Simulate) /).count(), 0);
    }
    const run = save.career.youthInternationals[receiptIndex];
    assert.deepEqual([run.editionId, run.nationality, run.birthYear], [cup.id, 'Japan', 2002]);
    const groups = run.rounds.flatMap(round => round.results);
    const knockout = run.knockout.flatMap(round => round.results);
    assert.equal(new Set(groups.map(row => row.id)).size, 36);
    assert.equal(new Set(knockout.map(row => row.id)).size, 16);
    if (cup.id === 'u17-2019') assert(knockout.some(row => row.homeRegulation === row.awayRegulation));
    await details.getByText(/ won the cup\.$/).waitFor();
    await details.locator('time[datetime="' + cup.final + '"]').first().waitFor();
    assert.equal(await button(details, /^(Play|Simulate) /).count(), 0);
  }
  const { youthInternationals, ...other } = save.career;
  assert.deepEqual(other, baseline);
  assert.deepEqual(youthInternationals.slice(0, earlier.length), earlier);
  assert.deepEqual(youthInternationals.slice(earlier.length).map(run => run.editionId), ['u20-2019', 'u17-2019']);
  await exactReload(page, save);
  for (const cup of editions) {
    const details = await openCup(page, cup.name, cup.group, cup.host);
    await details.getByText(/ won the cup\.$/).waitFor();
    await details.locator('time[datetime="' + cup.final + '"]').first().waitFor();
  }
  if (india2017) {
    const archived = await openCup(page, title, 'E', 'India');
    await archived.getByText('Ghana won the cup.', { exact: true }).waitFor();
    await verifyResult(archived, bracket.at(-1)[2][0]);
  }
  return save;
}

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  const widths = process.env.SOCCER_YOUTH_U17_WIDTHS?.split(',').map(Number)
    ?? (uaeBlocked ? [320] : mexico2011 || uae2013 || startYear === 2015 || qatar2026 ? [320, 390, 1280] : [390, 1280]);
  assert(widths.length > 0 && widths.every(width => [320, 390, 1280].includes(width)));
  for (const width of widths) {
    const context = await browser.newContext({
      viewport: { width, height: 844 }, hasTouch: width < 768, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: 'rules-gate-seen:' + route, value: '1' },
        { name: otherSlot, value: 'other slot held' },
      ] }] },
    });
    try {
      await seedPages(context, 87913);
      await context.route('**/*', route => new URL(route.request().url()).origin === site.origin
        && ['GET', 'HEAD'].includes(route.request().method()) ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', connection => connection.close());
      await fixtureFlagImages(context);
      const page = await context.newPage();
      const errors = [];
      page.setDefaultTimeout(15000);
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(careerUrl, { waitUntil: 'domcontentloaded' });
      const bundle = await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src');
      assert(bundle);
      const pin = process.env[youthEnv + '_BUNDLE'];
      if (pin) assert.equal(bundle, '/assets/' + pin);
      const opening = await createCareer(page);
      const first = uaeBlocked ? await checkUaeExclusion(page, opening)
        : brazil2019 ? await play2019Cups(page, opening) : await playCup(page, opening);
      assert.deepEqual(first.career.intStats, opening.career.intStats);
      const closing = mexico2011 ? await advanceMexicoCareer(page, colombia2011 ? await playColombia2011(page, first) : first)
        : india2017 ? await play2019Cups(page, await advanceIndiaCareer(page, first))
        : uae2013 && !uaeBlocked ? await advanceUaeCareer(page, first) : first;
      assert.equal(await storage(page, otherSlot), 'other slot held');
      assert.deepEqual(errors, []);
      const hash = createHash('sha256').update(closing.raw).digest('hex');
      if (colombia2011) {
        console.log(`PASS 2011 U-20 ${width}px ${bundle}. Normal 2010 age-16 Mexico career completed both 2011 cups in order, 104 numbered results, a direct bronze shootout and extra-time final. Exact refusal, retry and both archives reopened after the 2013 Turkey opener ${hash}.`);
      } else if (mexico2011) {
        console.log(`PASS 2011 U-17 ${width}px ${bundle}. Normal 2010 age-16 Mexico career, first contract, 52 numbered results, and Brazil 2-2 Mexico (4-5 on penalties) directly from 90 minutes. Exact save refusal, retry and reload preserved through the 2013 Turkey opener ${hash}.`);
      } else if (uae2013) {
        const outcome = uaeBlocked ? 'earlier Turkey U-20 acceptance blocked October and reopened byte-for-byte'
          : 'skipped June, completed 52 UAE U-17 fixtures including a direct-penalty final, then signed in 2014 with the exact receipt';
        console.log(`PASS 2013 U-17 ${width}px ${bundle}. Normal 2010 age-13 Mexico creator, ${outcome} ${hash}.`);
      } else if (qatar2026) {
        console.log(`PASS 2026 U-17 ${width}px ${bundle}. ${qatarReturn ? 'Normal 2025 Italy entry retained through new 2026 campaign' : 'Normal 2026 age-16 Italy creator'}, 104 numbered results, shootouts at 90 minutes and exact refusal, retry and reload ${hash}.`);
      } else if (chile2015) {
        console.log(`PASS 2015 U-17 ${width}px ${bundle}. Normal 2015 age-16 Chile creator, 52 numbered results, shootouts at 90 minutes, unchanged senior record, exact save retry and reload ${hash}.`);
      } else if (india2017) {
        console.log(`PASS 2017 U-17 ${width}px ${bundle}. Normal 2015 age-13 creator to India 2017 and both 2019 editions. 156 numbered results, a direct-penalty final, exact save retry and reload ${hash}.`);
      } else if (brazil2019) {
        console.log(`PASS 2019 U-17 ${width}px ${bundle}. Normal 2015 age-13 creator to 2019 age 17. Japan completed Poland U-20 and Brazil U-17 in order with 104 receipts, distinct tie rules, unchanged senior records and exact save retry and reload ${hash}.`);
      } else {
        console.log(`PASS 2023 U-17 ${width}px ${bundle}. Normal age-13 creator to 2023, 36 group and 16 knockout receipts, Japan 0-0 Burkina Faso (4-5 on penalties) at 90 minutes, 7 youth appearances, unchanged senior records and exact save retry and reload ${hash}.`);
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
