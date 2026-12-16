import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import lz from 'lz-string';
import { fixtureFlagImages } from '../lib/fixtureFlagImages.mjs';
import { seedPages } from '../lib/pageSeed.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';

// Serve the frozen build with hostLikeServer. SOCCER_YOUTH_BUNDLE pins the entry.
const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert(site.protocol === 'http:' && site.hostname === '127.0.0.1');
const control = process.env.SOCCER_YOUTH_CONTROL ?? process.env.SOCCER_YOUTH_2023_CONTROL ?? '';
assert(['', 'accept-refused-write'].includes(control));
const poland = process.argv.includes('--poland-2019');
const korea = process.argv.includes('--korea-2017');
const zealand = process.argv.includes('--new-zealand-2015');
const turkey = process.argv.includes('--turkey-2013');
assert([poland, korea, zealand, turkey].filter(Boolean).length <= 1);
const route = '/soccer-career';
const careerUrl = new URL(route, site).href;
const key = 'soccerCareerSave';
const otherSlot = key + '-slot-2';
const fenceKey = 'dukb-fence:' + key;
const [startYear, cupYear, nation, host, group, era, seed, winner] = turkey
  ? [2010, 2013, 'Turkey', 'Turkey', 'C', 'Early 2010s (2010 start)', 0x647, 'Croatia']
  : zealand ? [2015, 2015, 'USA', 'New Zealand', 'A', 'Late 2010s (2015 start)', 0x199, 'Austria']
    : korea ? [2015, 2017, 'South Korea', 'South Korea', 'A', 'Late 2010s (2015 start)', 0x161, 'Iran']
    : poland ? [2015, 2019, 'Ecuador', 'Poland', 'B', 'Late 2010s (2015 start)', 0x69, 'Italy']
      : [2020, 2023, 'Argentina', 'Argentina', 'A', '2020s (2020 start)', 0x16, 'Slovakia'];
const years = Array.from({ length: cupYear - startYear + 1 }, (_, index) => startYear + index);
const edition = 'u20-' + cupYear;
const title = cupYear + ' U-20 World Cup';
const player = host + ' ' + cupYear + ' Youth Run';
const worldId = seed.toString(16).padStart(32, '0');
const admitted = '[data-soccer-admitted]';

const groups = turkey ? [
  [7, '2013-06-22', 'Turkey', 'El Salvador', '4-0', 'balanced'],
  [19, '2013-06-25', 'Turkey', 'Colombia', '4-1', 'balanced'],
  [31, '2013-06-28', 'Australia', 'Turkey', '2-0', 'balanced'],
] : zealand ? [
  [2, '2015-05-30', 'USA', 'Myanmar', '0-0', 'balanced'],
  [13, '2015-06-02', 'New Zealand', 'USA', '2-0', 'balanced'],
  [26, '2015-06-05', 'Ukraine', 'USA', '0-1', 'balanced'],
] : korea ? [
  [1, '2017-05-20', 'South Korea', 'Guinea', '3-4', 'balanced'],
  [13, '2017-05-23', 'South Korea', 'Argentina', '1-0', 'balanced'],
  [25, '2017-05-26', 'England', 'South Korea', '2-3', 'balanced'],
] : poland ? [
  [4, '2019-05-23', 'Japan', 'Ecuador', '0-3', 'balanced'],
  [16, '2019-05-26', 'Ecuador', 'Italy', '1-2', 'balanced'],
  [27, '2019-05-29', 'Ecuador', 'Mexico', '0-0', 'balanced'],
] : [
  [2, '2023-05-20', 'Argentina', 'Uzbekistan', '1-1', 'defend'],
  [14, '2023-05-23', 'Argentina', 'Guatemala', '1-0', 'attack'],
  [28, '2023-05-26', 'New Zealand', 'Argentina', '2-0', 'balanced'],
];
const bracket = turkey ? [
  ['round-of-16', 'round of 16', [37, 38, 39, 40, 41, 42, 43, 44], [43, '2013-07-03', 'Turkey', 'Nigeria', '4-1']],
  ['quarterfinal', 'quarterfinals', [45, 46, 47, 48], [47, '2013-07-07', 'Mexico', 'Turkey', '3-3', '4-5 on penalties']],
  ['semifinal', 'semifinals', [49, 50], [50, '2013-07-10', 'Turkey', 'Croatia', '0-3']],
  ['third-place', 'third-place match', [51], [51, '2013-07-13', 'Uruguay', 'Turkey', '0-0', '5-4 on penalties']],
  ['final', 'final', [52]],
] : zealand ? [
  ['round-of-16', 'round of 16', [37, 38, 39, 40, 41, 42, 43, 44], [37, '2015-06-10', 'Argentina', 'USA', '0-1']],
  ['quarterfinal', 'quarterfinals', [45, 46, 47, 48], [46, '2015-06-14', 'USA', 'Nigeria', '4-1']],
  ['semifinal', 'semifinals', [49, 50], [50, '2015-06-17', 'Myanmar', 'USA', '1-0']],
  ['third-place', 'third-place match', [51], [51, '2015-06-20', 'Colombia', 'USA', '0-0', '5-4 on penalties']],
  ['final', 'final', [52]],
] : korea ? [
  ['round-of-16', 'round of 16', [37, 38, 39, 40, 41, 42, 43, 44], [38, '2017-05-30', 'South Korea', 'Portugal', '1-0', 'after extra time']],
  ['quarterfinal', 'quarterfinals', [45, 46, 47, 48], [45, '2017-06-04', 'South Korea', 'USA', '1-0']],
  ['semifinal', 'semifinals', [49, 50], [49, '2017-06-08', 'South Korea', 'Argentina', '0-1']],
  ['third-place', 'third-place match', [51], [51, '2017-06-11', 'South Korea', 'Senegal', '0-0', '5-4 on penalties']],
  ['final', 'final', [52]],
] : poland ? [
  ['round-of-16', 'round of 16', [37, 38, 39, 40, 41, 42, 43, 44], [42, '2019-06-04', 'Ecuador', 'South Korea', '2-2', '5-4 on penalties']],
  ['quarterfinal', 'quarterfinals', [45, 46, 47, 48], [48, '2019-06-08', 'Ecuador', 'Norway', '1-0']],
  ['semifinal', 'semifinals', [49, 50], [50, '2019-06-11', 'Colombia', 'Ecuador', '3-1']],
  ['third-place', 'third-place match', [51], [51, '2019-06-14', 'Uruguay', 'Ecuador', '2-2', '5-4 on penalties']],
  ['final', 'final', [52]],
] : [
  ['round-of-16', 'round of 16', [37, 38, 39, 40, 41, 42, 43, 44], [37, '2023-05-30', 'Argentina', 'Japan', '1-1', '5-4 on penalties']],
  ['quarterfinal', 'quarterfinals', [46, 47, 45, 48], [46, '2023-06-03', 'Argentina', 'Brazil', '1-0', 'after extra time']],
  ['semifinal', 'semifinals', [49, 50], [49, '2023-06-08', 'South Korea', 'Argentina', '1-0']],
  ['third-place', 'third-place match', [51], [51, '2023-06-11', 'Argentina', 'Gambia', '1-1', '5-4 on penalties']],
  ['final', 'final', [52]],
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

async function acknowledgeChance(page, save) {
  const wheel = save.career.chanceWheel;
  if (!wheel || wheel.seen) return save;
  const dialog = page.locator('[data-career-chance-wheel]');
  await button(dialog, 'Show result').click();
  await button(dialog, 'Continue').click();
  const after = await savedChange(page, save.raw);
  assert.deepEqual(after.career.chanceWheel, { ...wheel, seen: true });
  return after;
}

async function settleSeason(page, save, year) {
  let current = save;
  for (let step = 0; step < 24; step++) {
    current = await acknowledgeChance(page, current);
    const { career } = current;
    assert.equal(career.seasons.at(-1).year, year);
    if (career.phase === 'playing') return current;
    let action;
    switch (career.phase) {
      case 'newspaper':
        action = button(page, /^Continue to Season Summary/);
        break;
      case 'season_summary': case 'international_debut': case 'world_cup':
      case 'rivalry_event': case 'red_card_appeal_result': case 'ballon_dor':
        action = button(page, /^Continue/);
        break;
      case 'rehab_choice':
        action = button(page, /Follow the club's plan/);
        break;
      case 'random_events': case 'moral_dilemma': {
        const pending = career.phase === 'random_events' ? career.pendingEvents[0] : career.pendingMoralDilemma;
        if (pending) {
          const label = page.getByText(pending.choices[0].label, { exact: true });
          action = page.locator('button:visible').filter({ has: label });
        } else action = button(page, /^Continue/);
        break;
      }
      case 'social_media_action':
        action = career.pendingCoverAthleteEvent ? button(page, /Decline: Stay Selective/)
          : career.socialMediaActionUsedThisSeason ? button(page, /^Continue/) : button(page, /Post training video/i);
        break;
      case 'transfer_window':
        action = button(page, /^(?:Stay (?:at|and|with)|Reject & Stay|Reject and stay|Renew at current club|Accept (?:the )?extension|Sign (?:the )?extension|Refuse to leave|Continue at)/i);
        if (!await action.first().isVisible()) {
          await button(page, /^Review contract with/).first().click();
          action = button(page.locator('[data-soccer-offer-review]'), 'Sign contract');
        }
        break;
      default:
        throw new Error('No normal settlement action for the ' + year + ' phase ' + career.phase);
    }
    try {
      await action.first().click();
    } catch (error) {
      const pending = career.phase === 'random_events' ? career.pendingEvents[0] : career.pendingMoralDilemma;
      const headings = await page.getByRole('heading').allTextContents();
      throw new Error(year + ' ' + career.phase + ' ' + (pending?.title ?? '') + ' visible headings ' + JSON.stringify(headings), { cause: error });
    }
    current = await savedChange(page, current.raw);
  }
  throw new Error('The normal ' + year + ' season did not return to its career hub.');
}

async function signFirstContract(page, previous) {
  await button(page, 'Next Year').click();
  let save = await savedChange(page, previous.raw);
  assert.deepEqual([save.career.phase, save.career.seasons.at(-1).year, save.career.age], ['contract_offer', startYear + 1, 17]);
  await button(page, 'Review contract with ' + save.career.pendingOffers[0].club.name).click();
  await button(page.locator('[data-soccer-offer-review]'), 'Sign contract').click();
  save = await acknowledgeChance(page, await savedChange(page, save.raw));
  assert.equal(save.career.phase, 'playing');
  return save;
}

async function createCareer(page) {
  await page.getByLabel('Player Name').fill(player);
  for (const [label, option] of [['Nationality', nation], ['Position', 'Striker'], ['Starting Era', era]]) {
    await page.getByRole('combobox', { name: label }).click();
    await page.getByRole('option').filter({ hasText: option }).click();
  }
  assert(await page.getByRole('radio', { name: '16', exact: true }).isChecked());
  await button(page, /Generate Starting Potential/).click();
  await page.evaluate(seed => {
    const original = crypto.getRandomValues;
    crypto.getRandomValues = function (values) {
      if (!(values instanceof Uint32Array) || values.length !== 4) return original.call(crypto, values);
      crypto.getRandomValues = original;
      values.set([0, 0, 0, seed]);
      return values;
    };
  }, seed);
  await button(page, /Begin Career/).click();
  let save = await accepted(page);
  assert.deepEqual([save.career.phase, save.career.nationality, save.career.seasons[0].year, save.career.age,
    save.career.playedMatchArchive.worldId], ['youth', nation, startYear, 16, worldId]);
  if (cupYear === startYear) {
    // A new youth save gains its defaults on first hydration. Keep the full comparison on every later reopen.
    await page.reload({ waitUntil: 'domcontentloaded' });
    const hydrated = await accepted(page);
    const assets = ['ladder', 'bricks', 'cleats', 'screens', 'spark'];
    const money = {
      seed: 2823209975, vault: 0,
      hold: Object.fromEntries(assets.map(asset => [asset, 0])),
      cost: Object.fromEntries(assets.map(asset => [asset, 0])),
      price: Object.fromEntries(assets.map(asset => [asset, 100])),
      hist: Object.fromEntries(assets.map(asset => [asset, [100]])),
      log: [], year: 0, age: 0, won: 0, lost: 0,
      cPlays: 0, cNet: 0, cYear: 0, cShut: false, aYear: 0, aBest: 0, aPlays: 0,
    };
    assert.deepEqual(hydrated.career, { ...save.career, badSeasonStreak: 0, frozenOut: 0, money, sponsorBonus: 0, story: [] });
    return exactReload(page, hydrated);
  }
  assert.equal(await page.getByText(title, { exact: true }).count(), 0);
  save = await signFirstContract(page, save);

  for (const year of years.slice(2)) {
    const actionBar = page.locator('[data-career-action-bar]');
    await button(actionBar, /^(Next Season|Fast season)$/).click();
    save = await settleSeason(page, await savedChange(page, save.raw), year);
    assert.equal(save.career.youthInternationals, undefined);
    if (year < cupYear) assert.equal(await page.getByText(title, { exact: true }).count(), 0);
  }
  assert.deepEqual(save.career.seasons.map(({ year, age }) => [year, age]), years.map((year, index) => [year, 16 + index]));
  assert.equal(save.career.playedMatchArchive.worldId, worldId);
  return exactReload(page, save);
}

async function openCup(page, cupTitle = title, cupGroup = group, cupHost = host) {
  const details = page.getByRole('region', { name: 'Youth internationals' }).locator('details')
    .filter({ has: page.getByText(cupTitle, { exact: true }) });
  const summary = details.locator('summary');
  await summary.waitFor();
  if (await details.getAttribute('open') === null) await summary.click();
  await details.getByText(nation + ' in Group ' + cupGroup + ', hosted by ' + cupHost, { exact: false }).waitFor();
  return details;
}

async function refusedGroup(page, action, before) {
  const fence = await storage(page, fenceKey);
  await page.evaluate(({ key, control }) => {
    const set = Storage.prototype.setItem;
    const write = window.u20Probe = { armed: true, attempts: [] };
    Storage.prototype.setItem = function (name, payload) {
      if (this === localStorage && name === key) {
        write.attempts.push(payload);
        if (write.armed && !control) return;
      }
      return set.call(this, name, payload);
    };
  }, { key, control: !!control });
  await action.click();
  await page.waitForFunction(() => window.u20Probe.attempts.length > 0);
  assert((await storage(page)) === before.raw, 'U20_REFUSAL must preserve the prior accepted save.');
  assert.equal(await storage(page, fenceKey), fence);
  const retry = button(page.locator('[data-soccer-save-status="failed"]'), 'Retry save');
  await retry.waitFor();
  assert.equal(await page.locator(admitted).count(), 0);
  assert.equal(await page.getByRole('region', { name: 'Youth internationals' }).count(), 0);
  await page.evaluate(() => { window.u20Probe.armed = false; });
  await retry.click();
  const after = await savedChange(page, before.raw);
  const attempts = await page.evaluate(() => window.u20Probe.attempts);
  assert.equal(attempts.length, 2);
  assert(attempts.every(raw => raw === after.raw), 'Retry must write the exact prepared group result.');
  assert.equal(await storage(page, fenceKey), String(Number(fence) + 1));
  return after;
}

async function verifyUpcoming(details, [, date, home, away]) {
  const text = details.getByText(date + ' · ' + home + ' vs ' + away, { exact: true });
  await text.waitFor();
  assert.equal(await text.locator('time').getAttribute('datetime'), date);
}

async function verifyResult(container, result, [, date, home, away, score, suffix]) {
  assert.equal(result.homeGoals + '-' + result.awayGoals, score);
  const label = date + ' · ' + home + ' ' + score + ' ' + away + (suffix ? ' (' + suffix + ')' : '');
  const row = container.getByText(label, { exact: true });
  await row.waitFor();
  assert.equal(await row.locator('time').getAttribute('datetime'), date);
}

function receipt(save, baseline, field, count) {
  const { youthInternationals, ...other } = save.career;
  assert.deepEqual(other, baseline, 'Youth play keeps senior international, season and club records unchanged.');
  assert.equal(youthInternationals.length, 1);
  const run = youthInternationals[0];
  assert.deepEqual([run.editionId, run.nationality, run.birthYear, run[field].length], [edition, nation, startYear - 16, count]);
  return run[field][count - 1];
}

async function playCup(page, initial) {
  let save = initial;
  let details = await openCup(page);
  const baseline = initial.career;
  for (const [index, match] of groups.entries()) {
    await verifyUpcoming(details, match);
    await details.getByRole('combobox', { name: 'Match approach' }).selectOption(match[5]);
    const action = button(details, 'Play group match ' + (index + 1));
    if (index === 0) {
      save = await refusedGroup(page, action, save);
      await exactReload(page, save);
      details = await openCup(page);
    } else {
      await action.click();
      save = await savedChange(page, save.raw);
    }
    const { tactic, results } = receipt(save, baseline, 'rounds', index + 1);
    assert.equal(tactic, match[5]);
    assert.equal(results.length, 12);
    assert.equal(new Set(results.map(row => row.id)).size, 12);
    const own = results.filter(row => row.playerGoals !== undefined);
    assert.deepEqual(own.map(row => row.id), [edition + ':group:' + match[0]]);
    const recorded = details.getByRole('list', { name: 'U-20 World Cup group results' });
    await verifyResult(recorded, own[0], match.slice(0, 5));
    assert.equal(await recorded.getByRole('listitem').count(), index + 1);
  }
  await details.getByText('Group finish ' + (turkey ? 1 : zealand ? 3 : 2) + ' · Qualified', { exact: true }).waitFor();

  for (const [index, [stage, label, numbers, match]] of bracket.entries()) {
    if (match) {
      await verifyUpcoming(details, match);
      await details.getByRole('combobox', { name: 'Match approach' }).selectOption('balanced');
    } else assert.equal(await details.getByRole('combobox', { name: 'Match approach' }).count(), 0);
    await button(details, (match ? 'Play ' : 'Simulate ') + label).click();
    save = await savedChange(page, save.raw);
    const round = receipt(save, baseline, 'knockout', index + 1);
    assert.deepEqual([round.stage, round.tactic, round.results.map(row => row.number)], [stage, 'balanced', numbers]);
    assert.deepEqual(round.results.map(row => row.id), numbers.map(n => edition + ':knockout:' + n));
    const own = round.results.filter(row => row.playerGoals !== undefined);
    assert.deepEqual(own.map(row => row.number), match ? [match[0]] : []);
    if (match) {
      await verifyResult(details.getByRole('list', { name: 'U-20 World Cup knockout results' }), own[0], match);
      if (korea && stage === 'round-of-16') {
        assert.deepEqual([own[0].homeRegulation, own[0].awayRegulation, own[0].extraTime], [0, 0, true]);
      }
      if (turkey && stage === 'quarterfinal') {
        assert.deepEqual([own[0].homeRegulation, own[0].awayRegulation, own[0].extraTime], [2, 2, true]);
      }
      if (stage === 'third-place') {
        assert.equal(own[0].homeRegulation, own[0].awayRegulation);
        assert.deepEqual([own[0].extraTime, own[0].homePenalties, own[0].awayPenalties], [poland ? true : undefined, 5, 4]);
        if (korea || zealand || turkey) assert.deepEqual([own[0].homeRegulation, own[0].awayRegulation], [0, 0]);
      }
    } else {
      const [final] = round.results;
      const regulationGoals = zealand ? 2 : 0;
      assert.deepEqual([final.homeRegulation, final.awayRegulation, final.extraTime, final.homePenalties, final.awayPenalties],
        [regulationGoals, regulationGoals, true, undefined, undefined]);
      const fixture = turkey
        ? [52, '2013-07-13', 'New Zealand', 'Croatia', '0-1', 'after extra time']
        : zealand ? [52, '2015-06-20', 'Austria', 'Myanmar', '3-2', 'after extra time']
        : korea ? [52, '2017-06-11', 'Argentina', 'Iran', '0-1', 'after extra time']
          : poland ? [52, '2019-06-15', 'Italy', 'Colombia', '1-0', 'after extra time']
            : [52, '2023-06-11', 'South Korea', 'Slovakia', '0-1', 'after extra time'];
      await verifyResult(details, final, fixture);
    }
  }
  const run = save.career.youthInternationals[0];
  const all = [...run.rounds, ...run.knockout].flatMap(round => round.results);
  const own = all.filter(row => row.playerGoals !== undefined);
  assert.equal(new Set(all.map(row => row.id)).size, 52);
  assert.equal(own.length, 7);
  const goals = own.reduce((sum, row) => sum + row.playerGoals, 0);
  await details.getByText('Youth appearances 7 · Goals ' + goals, { exact: true }).waitFor();
  await details.getByText(winner + ' won the cup.', { exact: true }).waitFor();
  assert.equal(await details.getByRole('button', { name: /^(Play|Simulate) / }).count(), 0);
  await exactReload(page, save);
  await (await openCup(page)).getByText(winner + ' won the cup.', { exact: true }).waitFor();
  return save;
}

async function reachNextEdition(page, previous) {
  const archived = previous.career.youthInternationals[0];
  let save = zealand ? await signFirstContract(page, previous) : previous;
  assert.deepEqual(save.career.youthInternationals, [archived]);
  const nextYear = zealand ? 2017 : 2019;
  for (let year = save.career.seasons.at(-1).year + 1; year <= nextYear; year++) {
    const actionBar = page.locator('[data-career-action-bar]');
    await button(actionBar, /^(Next Season|Fast season)$/).click();
    save = await settleSeason(page, await savedChange(page, save.raw), year);
    assert.deepEqual(save.career.youthInternationals, [archived]);
  }
  assert.deepEqual([save.career.age, save.career.seasons.at(-1).year], [nextYear - startYear + 16, nextYear]);
  const past = await openCup(page);
  await past.getByText(winner + ' won the cup.', { exact: true }).waitFor();
  assert.equal(await button(past, /^(Play|Simulate) /).count(), 0);
  const nextTitle = nextYear + ' U-20 World Cup';
  const nextHost = zealand ? 'South Korea' : 'Poland';
  let next = await openCup(page, nextTitle, 'F', nextHost);
  const opening = zealand
    ? [11, '2017-05-22', 'Ecuador', 'USA', '4-1']
    : [11, '2019-05-25', 'Portugal', 'South Korea', '1-1'];
  await verifyUpcoming(next, opening);
  await next.getByRole('combobox', { name: 'Match approach' }).selectOption('balanced');
  await button(next, 'Play group match 1').click();
  const played = await savedChange(page, save.raw);
  const { youthInternationals, ...other } = played.career;
  const { youthInternationals: previousRuns, ...previousCareer } = save.career;
  assert.deepEqual(other, previousCareer);
  assert.deepEqual(youthInternationals[0], previousRuns[0]);
  assert.deepEqual(youthInternationals.map(({ editionId, birthYear }) => [editionId, birthYear]),
    [[edition, 1999], ['u20-' + nextYear, 1999]]);
  assert.equal(youthInternationals[1].rounds[0].results.length, 12);
  const result = youthInternationals[1].rounds[0].results.find(row => row.playerGoals !== undefined);
  assert.equal(result?.id, 'u20-' + nextYear + ':group:11');
  await exactReload(page, played);
  next = await openCup(page, nextTitle, 'F', nextHost);
  await verifyResult(next, result, opening);
  await (await openCup(page)).getByText(winner + ' won the cup.', { exact: true }).waitFor();
  return played;
}

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  const widths = process.env.SOCCER_YOUTH_WIDTHS?.split(',').map(Number) ?? (korea || zealand || turkey ? [320, 390, 1280] : [390, 1280]);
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
      const pin = process.env.SOCCER_YOUTH_BUNDLE ?? process.env.SOCCER_YOUTH_2023_BUNDLE;
      if (pin) assert.equal(bundle, '/assets/' + pin);
      const opening = await createCareer(page);
      const completed = await playCup(page, opening);
      assert.deepEqual(completed.career.intStats, opening.career.intStats);
      const closing = korea || zealand ? await reachNextEdition(page, completed) : completed;
      assert.equal(await storage(page, otherSlot), 'other slot held');
      assert.deepEqual(errors, []);
      const hash = createHash('sha256').update(closing.raw).digest('hex');
      if (turkey) {
        console.log('PASS 2013 U-20 ' + width + 'px ' + bundle + '. Normal 2010 age-16 Turkey academy to 2013, 52 results. '
          + 'Mexico needed extra time before quarterfinal penalties, Uruguay went straight to bronze penalties, '
          + 'and Croatia won the final after extra time. Seven youth appearances, unchanged senior records, '
          + 'exact save refusal, retry and reload ' + hash);
      } else if (zealand) {
        console.log('PASS 2015 U-20 ' + width + 'px ' + bundle + '. Normal 2015 age-16 USA creator, 52 results retained through Korea 2017. '
          + 'Simulated bronze at 90 minutes and final after extra time. Exact save refusal, retry and reload ' + hash);
      } else if (korea) {
        console.log('PASS 2017 U-20 ' + width + 'px ' + bundle + '. Normal 2015 age-16 creator to Korea 2017, 52 results retained '
          + 'when Poland 2019 opened. South Korea beat Portugal after extra time and Senegal 5-4 on penalties at 90 minutes for bronze. '
          + 'Exact save refusal, retry and reload ' + hash);
      } else {
        const bronzeRule = poland ? 'Uruguay 5-4 bronze penalties after extra time' : 'Argentina 5-4 bronze penalties at 90 minutes';
        console.log('PASS ' + cupYear + ' U-20 ' + width + 'px ' + bundle + '. Normal ' + startYear + ' creator to ' + cupYear + ', '
          + '36 group and 16 knockout receipts, ' + bronzeRule + ', ' + winner + ' won the final after extra time, '
          + '7 youth appearances, unchanged senior records, exact save refusal/retry and reload ' + hash);
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
