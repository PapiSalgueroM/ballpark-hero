import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fixtureFlagImages } from '../lib/fixtureFlagImages.mjs';
import { seedPages } from '../lib/pageSeed.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';

// Run against an immutable build served by scripts/lib/hostLikeServer.mjs on loopback.
// SOCCER_YOUTH_CONTROL=accept-refused-write lets the targeted write through;
// the previously accepted save check must fail before the retry.
const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert(site.protocol === 'http:' && site.hostname === '127.0.0.1', 'Use a loopback build.');
const control = process.env.SOCCER_YOUTH_CONTROL ?? '';
assert(['', 'accept-refused-write'].includes(control));
const routePath = '/soccer-career';
const careerUrl = new URL(routePath, site).href;
const saveKey = 'soccerCareerSave';
const secondSlot = saveKey + '-slot-2';
const lockName = 'dukb-soccer-save:' + saveKey;
const fenceKey = 'dukb-fence:' + saveKey;
const worldId = '00000000000000000000000000000393';
const admitted = '[data-soccer-admitted]';
const byButton = (loc, name) => loc.getByRole('button', { name, exact: true });

// The group pairings and all dates use the published 2025 Chile/Qatar schedules.
// The knockout pairings and scores below are simulated by this seeded career.
const cups = [
  {
    id: 'u20-2025', title: 'U-20 World Cup', group: 'A', host: 'Chile', groupSize: 12, champion: 'Japan',
    groupMatches: [
      ['A:1:2', '2025-09-27', 'Japan', 'Egypt', '1-0'],
      ['A:2:1', '2025-09-30', 'Chile', 'Japan', '1-1'],
      ['A:3:2', '2025-10-03', 'New Zealand', 'Japan', '2-4'],
    ],
    knockout: [
      ['round-of-16', 'round of 16', 8, [44, '2025-10-08', 'Japan', 'Brazil', '3-1']],
      ['quarterfinal', 'quarterfinals', 4, [48, '2025-10-12', 'Saudi Arabia', 'Japan', '0-1']],
      ['semifinal', 'semifinals', 2, [50, '2025-10-15', 'France', 'Japan', '0-4']],
      ['third-place', 'third-place match', 1],
      ['final', 'final', 1, [52, '2025-10-19', 'South Africa', 'Japan', '0-2']],
    ],
  },
  {
    id: 'u17-2025', title: 'U-17 World Cup', group: 'B', host: 'Qatar', groupSize: 24, champion: 'England',
    groupMatches: [
      ['B:1:1', '2025-11-03', 'Japan', 'Morocco', '0-0'],
      ['B:2:1', '2025-11-06', 'Japan', 'New Caledonia', '1-1'],
      ['B:3:1', '2025-11-09', 'Portugal', 'Japan', '2-3'],
    ],
    knockout: [
      ['round-of-32', 'round of 32', 16, [84, '2025-11-14', 'Japan', 'Qatar', '1-0']],
      ['round-of-16', 'round of 16', 8, [93, '2025-11-18', 'Canada', 'Japan', '0-2']],
      ['quarterfinal', 'quarterfinals', 4, [100, '2025-11-21', 'Burkina Faso', 'Japan', '1-3']],
      ['semifinal', 'semifinals', 2, [101, '2025-11-24', 'Ireland', 'Japan', '4-5']],
      ['third-place', 'third-place match', 1],
      ['final', 'final', 1, [104, '2025-11-27', 'Japan', 'England', '1-1', '4-5']],
    ],
  },
];
const groupTactics = ['defend', 'attack', 'balanced'];
const storage = (page, key = saveKey) => page.evaluate(key => localStorage.getItem(key), key);

async function acceptedSave(page) {
  await page.locator(admitted).waitFor({ state: 'attached' });
  const raw = await storage(page);
  assert(raw, 'Accepted career bytes must exist.');
  assert.equal(page.url(), careerUrl);
  return { raw, career: JSON.parse(raw) };
}

async function reopen(page, expected) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  assert.equal((await acceptedSave(page)).raw, expected, 'Reopen must retain exact accepted career bytes.');
}

function cupDetails(page, cup) {
  return page.getByRole('region', { name: 'Youth internationals' }).locator('details')
    .filter({ has: page.getByText('2025 ' + cup.title, { exact: true }) });
}

async function openCup(page, cup) {
  const details = cupDetails(page, cup);
  const summary = details.locator('summary');
  await summary.waitFor();
  if (await details.getAttribute('open') === null) await summary.click();
  await details.getByText('Japan in Group ' + cup.group + ', hosted by ' + cup.host, { exact: false }).waitFor();
  return details;
}

async function createCareer(page) {
  await page.getByLabel('Player Name').fill('Youth Cup Test');
  for (const [label, option] of [['Nationality', /^Japan/], ['Position', /^Striker/], ['Starting Era', /^2025 start$/]]) {
    await page.getByRole('combobox', { name: label }).click();
    await page.getByRole('option').filter({ hasText: option }).click();
  }
  assert(await page.getByRole('radio', { name: '16', exact: true }).isChecked());
  await page.getByRole('button', { name: /Generate Starting Potential/ }).click();
  await page.evaluate(() => {
    // Fix only the new world identity, once. The creator makes the normal save.
    const nativeRandom = crypto.getRandomValues;
    crypto.getRandomValues = function (values) {
      if (!(values instanceof Uint32Array) || values.length !== 4) return nativeRandom.call(crypto, values);
      crypto.getRandomValues = nativeRandom;
      values.set([0, 0, 0, 0x393]);
      return values;
    };
  });
  await page.getByRole('button', { name: /Begin Career/ }).click();
  const { career } = await acceptedSave(page);
  assert.deepEqual(
    [career.playerName, career.nationality, career.position, career.phase, career.age, career.seasons[0].year,
      career.playedMatchArchive.worldId, career.intStats.caps, career.youthInternationals],
    ['Youth Cup Test', 'Japan', 'ST', 'youth', 16, 2025, worldId, 0, undefined],
  );
  await page.reload({ waitUntil: 'domcontentloaded' });
  return acceptedSave(page);
}

async function afterRound(page, id, field, count) {
  await page.waitForFunction(({ key, id, field, count }) => {
    const run = JSON.parse(localStorage.getItem(key))?.youthInternationals?.find(run => run.editionId === id);
    return run?.[field]?.length === count;
  }, { key: saveKey, id, field, count });
  return acceptedSave(page);
}

async function refuseAndRetry(page, first, before) {
  const fence = await storage(page, fenceKey);
  await page.evaluate(({ key, control }) => {
    const nativeSet = Storage.prototype.setItem;
    window.youthWriteProbe = { armed: true, attempts: [] };
    Storage.prototype.setItem = function (name, value) {
      if (this === localStorage && name === key) {
        window.youthWriteProbe.attempts.push(value);
        if (window.youthWriteProbe.armed && !control) return;
      }
      return nativeSet.call(this, name, value);
    };
  }, { key: saveKey, control: !!control });
  await page.evaluate(lockName => new Promise((ready, reject) => {
    void navigator.locks.request(lockName, { mode: 'exclusive' }, () => new Promise(release => {
      window.youthReleaseLock = release;
      ready();
    })).catch(reject);
  }), lockName);
  await first.click();
  await page.waitForFunction(async lockName => {
    const { held, pending } = await navigator.locks.query();
    return held.some(lock => lock.name === lockName) && pending.some(lock => lock.name === lockName);
  }, lockName);
  assert.equal(await page.evaluate(() => window.youthWriteProbe.attempts.length), 0);
  assert.equal(await storage(page), before, 'The youth round waits for the native slot lock.');
  await page.evaluate(() => window.youthReleaseLock());
  await page.waitForFunction(async lockName => {
    if (!window.youthWriteProbe?.attempts.length) return false;
    const { held, pending } = await navigator.locks.query();
    return ![...held, ...pending].some(lock => lock.name === lockName);
  }, lockName);
  assert.equal((await storage(page)) === before, true, 'YOUTH_SAVE_REFUSAL must retain prior bytes.');
  assert.equal(await storage(page, fenceKey), fence, 'A refused write keeps the prior save generation.');
  const retry = byButton(page.locator('[data-soccer-save-status="failed"]'), 'Retry save');
  await retry.waitFor();
  assert.equal(await page.locator(admitted).count(), 0);
  assert.equal(await page.getByRole('region', { name: 'Youth internationals' }).count(), 0, 'Unaccepted results cannot be played forward.');
  await page.evaluate(() => { window.youthWriteProbe.armed = false; });
  await retry.click();
  const after = await afterRound(page, cups[0].id, 'rounds', 1);
  const attempts = await page.evaluate(() => window.youthWriteProbe.attempts);
  assert.equal(attempts.length, 2);
  assert(attempts.every(raw => raw === after.raw), 'Retry writes the exact prepared result once.');
  assert.equal(await storage(page, fenceKey), String(Number(fence) + 1));
  return after;
}

function roundReceipt(save, baseline, cup, field, index, count, tactic) {
  const { youthInternationals, ...senior } = save.career;
  assert.deepEqual(senior, baseline, 'Youth play leaves the rest of the career, including senior caps, unchanged.');
  const run = youthInternationals.find(run => run.editionId === cup.id);
  assert.deepEqual([run.nationality, run.birthYear, run[field].length], ['Japan', 2009, index + 1]);
  const round = run[field][index];
  assert.deepEqual([round.tactic, round.results.length], [tactic, count]);
  assert.equal(new Set(round.results.map(result => result.id)).size, count);
  return round;
}

async function upcoming(details, match) {
  const [, date, home, away] = match;
  const line = details.getByText(date + ' · ' + home + ' vs ' + away, { exact: true });
  await line.waitFor();
  assert.equal(await line.locator('time').getAttribute('datetime'), date);
}

async function resultLine(list, result, match) {
  const [, date, home, away, score, penalties] = match;
  assert.equal(result.homeGoals + '-' + result.awayGoals, score);
  if (penalties) assert.deepEqual([result.homePenalties + '-' + result.awayPenalties, result.extraTime], [penalties, undefined]);
  const visible = list.getByRole('listitem').filter({
    hasText: date + ' · ' + home + ' ' + score + ' ' + away + (penalties ? ' (' + penalties + ' on penalties)' : ''),
  });
  await visible.waitFor();
  assert.equal(await visible.locator('time').getAttribute('datetime'), date);
}

async function playCup(page, cup, opening, baseline) {
  let save = opening;
  const details = await openCup(page, cup);
  const groups = details.getByRole('list', { name: cup.title + ' group results' });
  const knockouts = details.getByRole('list', { name: cup.title + ' knockout results' });
  const approach = details.getByRole('combobox', { name: 'Match approach' });
  for (const [index, match] of cup.groupMatches.entries()) {
    await upcoming(details, match);
    const button = byButton(details, 'Play group match ' + (index + 1));
    await approach.selectOption(groupTactics[index]);
    if (cup === cups[0] && index === 0) {
      save = await refuseAndRetry(page, button, save.raw);
      await reopen(page, save.raw);
      await openCup(page, cup);
      assert.equal(await byButton(await openCup(page, cups[1]), 'Play group match 1').count(), 0);
    } else {
      await button.click();
      save = await afterRound(page, cup.id, 'rounds', index + 1);
    }
    const round = roundReceipt(save, baseline, cup, 'rounds', index, cup.groupSize, groupTactics[index]);
    const own = round.results.filter(result => result.playerGoals !== undefined);
    assert.deepEqual(own.map(result => result.id), [cup.id + ':' + match[0]]);
    await resultLine(groups, own[0], match);
    assert.equal(await groups.getByRole('listitem').count(), index + 1);
  }
  await details.getByText('Group finish 1 · Qualified', { exact: true }).waitFor();
  for (const [index, [stage, label, count, match]] of cup.knockout.entries()) {
    if (match) {
      await upcoming(details, match);
      await approach.selectOption('balanced');
    } else assert.equal(await approach.count(), 0, 'An off-field match needs no tactical choice.');
    await byButton(details, (match ? 'Play ' : 'Simulate ') + label).click();
    save = await afterRound(page, cup.id, 'knockout', index + 1);
    const round = roundReceipt(save, baseline, cup, 'knockout', index, count, 'balanced');
    assert.equal(round.stage, stage);
    const own = round.results.filter(result => result.playerGoals !== undefined);
    assert.deepEqual(own.map(result => result.number), match ? [match[0]] : []);
    if (match) await resultLine(knockouts, own[0], match);
  }
  const finished = save.career.youthInternationals.find(run => run.editionId === cup.id);
  const ownCounts = [...finished.rounds, ...finished.knockout].flatMap(round => round.results)
    .filter(result => result.playerGoals !== undefined);
  const goals = ownCounts.reduce((total, result) => total + result.playerGoals, 0);
  await details.getByText('Youth appearances ' + ownCounts.length + ' · Goals ' + goals, { exact: true }).waitFor();
  await details.getByText(cup.champion + ' won the cup.', { exact: true }).waitFor();
  assert.deepEqual([ownCounts.length, await knockouts.getByRole('listitem').count()], [cup.knockout.length + 2, cup.knockout.length - 1]);
  assert.equal(await details.getByRole('button', { name: /^(Play|Simulate) / }).count(), 0);
  await reopen(page, save.raw);
  await (await openCup(page, cup)).getByText(cup.champion + ' won the cup.', { exact: true }).waitFor();
  return save;
}

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({
      viewport: { width, height: 844 }, hasTouch: width === 390, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: 'rules-gate-seen:' + routePath, value: '1' },
        { name: secondSlot, value: 'other slot is held' },
      ] }] },
    });
    try {
      await seedPages(context, 87913);
      await context.route('**/*', route => new URL(route.request().url()).origin === site.origin
        && ['GET', 'HEAD'].includes(route.request().method()) ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      await fixtureFlagImages(context);
      const page = await context.newPage();
      const errors = [];
      page.setDefaultTimeout(12000);
      page.on('pageerror', error => errors.push(error.message));
      page.on('requestfailed', request => {
        if (new URL(request.url()).origin === site.origin && request.failure()?.errorText !== 'net::ERR_ABORTED') errors.push(request.url());
      });
      await page.goto(careerUrl, { waitUntil: 'domcontentloaded' });
      const bundle = await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src');
      if (process.env.SOCCER_YOUTH_BUNDLE) assert.equal(bundle, '/assets/' + process.env.SOCCER_YOUTH_BUNDLE);
      const opening = await createCareer(page);
      await (await openCup(page, cups[1])).getByText('Start the earlier cup first if you want to play both.', { exact: true }).waitFor();
      const first = await playCup(page, cups[0], opening, opening.career);
      const second = await playCup(page, cups[1], first, opening.career);
      assert.deepEqual(second.career.youthInternationals[0], first.career.youthInternationals[0]);
      assert.equal(await storage(page, secondSlot), 'other slot is held');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, 'No horizontal overflow on the regular career route.');
      assert.deepEqual(errors, []);
      const receipt = createHash('sha256').update(second.raw).digest('hex');
      console.log('PASS ' + width + 'px ' + bundle + ': U-20 final Japan 2-0, U-17 final England 5-4 on penalties, 7 and 8 youth caps, senior caps 0, exact retry and reopen ' + receipt);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
