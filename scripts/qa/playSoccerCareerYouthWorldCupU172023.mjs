import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import lz from 'lz-string';
import { fixtureFlagImages } from '../lib/fixtureFlagImages.mjs';
import { seedPages } from '../lib/pageSeed.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';

// Use the exact build on a loopback host. Pass --brazil-2019 for the two 2019 cups.
const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert(site.protocol === 'http:' && site.hostname === '127.0.0.1');
const brazil2019 = process.argv.includes('--brazil-2019');
const startYear = brazil2019 ? 2015 : 2020;
const tournamentYear = brazil2019 ? 2019 : 2023;
const control = (brazil2019 ? process.env.SOCCER_YOUTH_U17_2019_CONTROL : process.env.SOCCER_YOUTH_U17_2023_CONTROL) ?? '';
assert(['', 'accept-refused-write'].includes(control));
const route = '/soccer-career';
const careerUrl = new URL(route, site).href;
const key = 'soccerCareerSave';
const otherSlot = key + '-slot-2';
const fenceKey = 'dukb-fence:' + key;
const edition = 'u17-2023';
const title = tournamentYear + ' U-17 World Cup';
const earlierTitle = tournamentYear + ' U-20 World Cup';
const worldId = '00000000000000000000000000000015';
const player = brazil2019 ? 'Japan Brazil Youth Run' : 'Japan Indonesia Youth Run';
const admitted = '[data-soccer-admitted]';

// Published group fixtures and a witnessed simulated bracket for this world identity.
const groups = [
  [7, '2023-11-11', 'Japan', 'Poland', 3, 0, 'defend'],
  [19, '2023-11-14', 'Japan', 'Argentina', 3, 1, 'attack'],
  [31, '2023-11-17', 'Senegal', 'Japan', 0, 3, 'balanced'],
];
const bracket = [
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
  await details.getByText(`Japan in Group ${group}, hosted by ${host}.`, { exact: false }).waitFor();
  return details;
}

async function createCareer(page) {
  await page.getByLabel('Player Name').fill(player);
  const era = brazil2019 ? /^Late 2010s \(2015 start\)$/ : /^2020s \(2020 start\)$/;
  for (const [label, option] of [['Nationality', /Japan$/], ['Position', /^Striker/], ['Starting Era', era]]) {
    await page.getByRole('combobox', { name: label }).click();
    await page.getByRole('option', { name: option }).click();
  }
  await page.getByRole('radio', { name: '13', exact: true }).check();
  await button(page, /Generate Starting Potential/).click();
  await page.evaluate(() => {
    const nativeRandom = crypto.getRandomValues;
    crypto.getRandomValues = function (values) {
      if (!(values instanceof Uint32Array) || values.length !== 4) return nativeRandom.call(crypto, values);
      crypto.getRandomValues = nativeRandom;
      values.set([0, 0, 0, 0x15]);
      return values;
    };
  });
  await button(page, /Begin Career/).click();
  let save = await accepted(page);
  assert.deepEqual([save.career.phase, save.career.nationality, save.career.seasons[0].year, save.career.age,
    save.career.playedMatchArchive.worldId], ['youth', 'Japan', startYear, 13, worldId]);
  await button(page, 'Next Year').waitFor();
  assert.equal(await cupDetails(page, title).count(), 0);
  for (let year = startYear + 1; year <= tournamentYear; year++) {
    await button(page, 'Next Year').click();
    const next = await savedChange(page, save.raw);
    const row = next.career.seasons.at(-1);
    const age = 13 + year - startYear;
    const phase = age === 17 ? 'contract_offer' : 'youth';
    assert.deepEqual([next.career.phase, row.year, row.age, row.type, next.career.intStats.caps], [phase, year, age, 'youth', 0]);
    assert.deepEqual(next.career.seasons.slice(0, -1), save.career.seasons);
    assert.equal(next.career.youthInternationals, undefined);
    if (year !== tournamentYear) assert.equal(await cupDetails(page, title).count(), 0);
    save = await exactReload(page, next);
  }
  if (brazil2019) {
    await button(page, 'Review contract with ' + save.career.pendingOffers[0].club.name).click();
    await button(page.locator('[data-soccer-offer-review]'), 'Sign contract').click();
    save = await savedChange(page, save.raw);
    if (save.career.chanceWheel && !save.career.chanceWheel.seen) {
      const dialog = page.locator('[data-career-chance-wheel]');
      await button(dialog, 'Show result').click();
      await button(dialog, 'Continue').click();
      save = await savedChange(page, save.raw);
    }
    assert.deepEqual([save.career.phase, save.career.age, save.career.seasons.at(-1).year], ['playing', 17, 2019]);
    save = await exactReload(page, save);
  }
  assert.equal(save.career.playedMatchArchive.worldId, worldId);
  return save;
}

async function refusedGroup(page, action, before) {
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
  assert((await storage(page)) === before.raw, 'U17_' + tournamentYear + '_REFUSAL must preserve the prior accepted save.');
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

async function verifyResult(container, [, date, home, away, homeGoals, awayGoals, homePenalties, awayPenalties]) {
  const suffix = homePenalties === undefined ? '' : ` (${homePenalties}-${awayPenalties} on penalties)`;
  const row = container.getByText(`${date} · ${home} ${homeGoals}-${awayGoals} ${away}${suffix}`, { exact: true });
  await row.waitFor();
  assert.equal(await row.locator('time').getAttribute('datetime'), date);
}

function receipt(save, baseline) {
  const { youthInternationals, ...other } = save.career;
  assert.deepEqual(other, baseline, 'Youth play keeps senior international, club and academy season records unchanged.');
  assert.equal(youthInternationals.length, 1);
  const [run] = youthInternationals;
  assert.deepEqual([run.editionId, run.nationality, run.birthYear], [edition, 'Japan', 2007]);
  return run;
}

async function playCup(page, opening) {
  const earlier = await openCup(page, earlierTitle, 'C', 'Argentina');
  await button(earlier, 'Play group match 1').waitFor();
  let details = await openCup(page, title, 'D', 'Indonesia');
  await details.getByText('Start the earlier cup first if you want to play both.', { exact: true }).waitFor();
  let save = opening;
  for (const [index, match] of groups.entries()) {
    const [number, , , , homeGoals, awayGoals, tactic] = match;
    await verifyUpcoming(details, match);
    await details.getByRole('combobox', { name: 'Match approach' }).selectOption(tactic);
    const action = button(details, 'Play group match ' + (index + 1));
    if (index === 0) {
      save = await refusedGroup(page, action, save);
      await exactReload(page, save);
      details = await openCup(page, title, 'D', 'Indonesia');
      const skipped = await openCup(page, earlierTitle, 'C', 'Argentina');
      assert.equal(await button(skipped, /^(Play|Simulate) /).count(), 0, 'The unstarted May cup stays unplayed after starting November.');
    } else {
      await action.click();
      save = await savedChange(page, save.raw);
    }
    const { rounds } = receipt(save, opening.career);
    assert.equal(rounds.length, index + 1);
    const result = rounds.at(-1);
    assert.deepEqual([result.tactic, result.results.length], [tactic, 12]);
    const own = result.results.filter(row => row.playerGoals !== undefined);
    assert.deepEqual(own.map(row => [row.id, row.homeGoals, row.awayGoals]), [[edition + ':group:' + number, homeGoals, awayGoals]]);
    const list = details.getByRole('list', { name: 'U-17 World Cup group results' });
    await verifyResult(list, match.slice(0, 6));
    assert.equal(await list.getByRole('listitem').count(), index + 1);
  }
  await details.getByText('Group finish 1 · Qualified', { exact: true }).waitFor();

  for (const [index, [stage, label, matches]] of bracket.entries()) {
    const ownMatch = matches.find(([, , home, away]) => home === 'Japan' || away === 'Japan');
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
      home, away, home, away, undefined, homePenalties, awayPenalties]), 'Indonesia 2023 resolves every tied knockout directly by penalties.');
    const own = round.results.filter(result => result.playerGoals !== undefined);
    assert.deepEqual(own.map(result => result.number), ownMatch ? [ownMatch[0]] : []);
    if (ownMatch) await verifyResult(details.getByRole('list', { name: 'U-17 World Cup knockout results' }), ownMatch);
  }

  const run = receipt(save, opening.career);
  const group = run.rounds.flatMap(round => round.results);
  const knockout = run.knockout.flatMap(round => round.results);
  const own = [...group, ...knockout].filter(row => row.playerGoals !== undefined);
  assert.deepEqual([new Set(group.map(row => row.id)).size, new Set(knockout.map(row => row.id)).size, own.length], [36, 16, 7]);
  const goals = own.reduce((sum, row) => sum + row.playerGoals, 0);
  await details.getByText(`Youth appearances 7 · Goals ${goals}`, { exact: true }).waitFor();
  await details.getByText('Burkina Faso won the cup.', { exact: true }).waitFor();
  assert.equal(await details.getByRole('button', { name: /^(Play|Simulate) / }).count(), 0);
  await exactReload(page, save);
  details = await openCup(page, title, 'D', 'Indonesia');
  await details.getByText('Burkina Faso won the cup.', { exact: true }).waitFor();
  await verifyResult(details, bracket.at(-1)[2][0]);
  return save;
}

async function play2019Cups(page, opening) {
  const editions = [
    { id: 'u20-2019', name: earlierTitle, group: 'B', host: 'Poland', final: '2019-06-15', groups: [
      [4, '2019-05-23', 'Japan', 'Ecuador'],
      [15, '2019-05-26', 'Mexico', 'Japan'],
      [28, '2019-05-29', 'Italy', 'Japan'],
    ] },
    { id: 'u17-2019', name: title, group: 'D', host: 'Brazil', final: '2019-11-17', groups: [
      [8, '2019-10-27', 'Japan', 'Netherlands'],
      [19, '2019-10-30', 'USA', 'Japan'],
      [32, '2019-11-02', 'Senegal', 'Japan'],
    ] },
  ];
  const later = await openCup(page, title, 'D', 'Brazil');
  await later.getByText('Start the earlier cup first if you want to play both.', { exact: true }).waitFor();
  assert.deepEqual(await page.getByRole('region', { name: 'Youth internationals' }).locator('summary').allTextContents(),
    [earlierTitle, title]);
  let save = opening;
  for (const [cupIndex, cup] of editions.entries()) {
    let details = await openCup(page, cup.name, cup.group, cup.host);
    for (const [index, match] of cup.groups.entries()) {
      await verifyUpcoming(details, match);
      const action = button(details, 'Play group match ' + (index + 1));
      if (cupIndex === 1 && index === 0) {
        save = await refusedGroup(page, action, save);
        await exactReload(page, save);
        details = await openCup(page, cup.name, cup.group, cup.host);
      } else {
        await action.click();
        save = await savedChange(page, save.raw);
      }
      if (cupIndex === 0) assert.equal(await button(later, /^(Play|Simulate) /).count(), 0);
      const round = save.career.youthInternationals[cupIndex].rounds[index];
      assert.equal(round.results.length, 12);
      const own = round.results.filter(row => row.playerGoals !== undefined);
      assert.deepEqual(own.map(row => row.id), [cup.id + ':group:' + match[0]]);
      await verifyResult(details, [...match, own[0].homeGoals, own[0].awayGoals]);
    }
    for (const [index, [stage, label]] of bracket.entries()) {
      const previous = save.raw;
      await button(details, new RegExp('^(Play|Simulate) ' + label + '$')).click();
      save = await savedChange(page, previous);
      const round = save.career.youthInternationals[cupIndex].knockout[index];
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
    const run = save.career.youthInternationals[cupIndex];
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
  assert.deepEqual(other, opening.career);
  assert.deepEqual(youthInternationals.map(run => run.editionId), ['u20-2019', 'u17-2019']);
  await exactReload(page, save);
  for (const cup of editions) {
    const details = await openCup(page, cup.name, cup.group, cup.host);
    await details.getByText(/ won the cup\.$/).waitFor();
    await details.locator('time[datetime="' + cup.final + '"]').first().waitFor();
  }
  return save;
}

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  for (const width of brazil2019 ? [320, 390, 1280] : [390, 1280]) {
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
      const pin = brazil2019 ? process.env.SOCCER_YOUTH_U17_2019_BUNDLE : process.env.SOCCER_YOUTH_U17_2023_BUNDLE;
      if (pin) assert.equal(bundle, '/assets/' + pin);
      const opening = await createCareer(page);
      const closing = brazil2019 ? await play2019Cups(page, opening) : await playCup(page, opening);
      assert.deepEqual(closing.career.intStats, opening.career.intStats);
      assert.equal(await storage(page, otherSlot), 'other slot held');
      assert.deepEqual(errors, []);
      const hash = createHash('sha256').update(closing.raw).digest('hex');
      if (brazil2019) {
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
