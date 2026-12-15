import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import lz from 'lz-string';
import { fixtureFlagImages } from '../lib/fixtureFlagImages.mjs';
import { seedPages } from '../lib/pageSeed.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';

// Serve frozen dist with hostLikeServer. SC_SPAIN_1989_BUNDLE pins the entry.
const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert(site.protocol === 'http:' && site.hostname === '127.0.0.1');
const path = '/soccer-career';
const keys = ['soccerCareerSave', 'soccerCareerSave-slot-2', 'soccerCareerSave-slot-3'];
const spanishEra = '1989 Spanish academy';
const englishEra = '1989 English academy';
const baseAge = 16;
const priorStarts = [
  { name: 'Existing Modern Career', nation: 'Japan', era: '2020s (2020 start)', year: 2020 },
  { name: 'Existing English Academy', nation: 'England', era: englishEra, year: 1989 },
];
const slotUrl = slot => new URL(path + (slot === 1 ? '' : '?slot=' + slot), site).href;
const button = (target, name) => target.getByRole('button', { name, exact: typeof name === 'string' });
const storage = (page, key) => page.evaluate(key => localStorage.getItem(key), key);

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

async function accepted(page, slot, previous) {
  const key = keys[slot - 1];
  await page.waitForFunction(({ key, previous }) => {
    const raw = localStorage.getItem(key);
    return raw && raw !== previous;
  }, { key, previous });
  await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
  const raw = await storage(page, key);
  const career = decode(raw);
  assert.equal(career.saveVersion, 1);
  assert.equal(page.url(), slotUrl(slot));
  const player = page.locator('[data-career-player-row]');
  await player.getByText(career.playerName, { exact: true }).waitFor();
  await player.getByText(new RegExp('^ST · Age ' + career.age + '\\b')).waitFor();
  return { raw, career };
}

async function exactReload(page, slot, before) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  const after = await accepted(page, slot);
  assert(after.raw === before.raw, 'Reload must retain exact accepted bytes for slot ' + slot + '.');
  return after;
}

async function reopenNewCareer(page, slot, before) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  const reopened = await accepted(page, slot);
  for (const [field, value] of Object.entries(before.career)) {
    assert.deepEqual(reopened.career[field], value, 'Initial load changed ' + field + ' in slot ' + slot + '.');
  }
  const defaults = new Set(['frozenOut', 'badSeasonStreak', 'story', 'sponsorBonus', 'money']);
  const additions = Object.keys(reopened.career).filter(field => !Object.hasOwn(before.career, field));
  assert(additions.every(field => defaults.has(field)), 'Unexpected initial save fields: ' + additions.join(', '));
  return exactReload(page, slot, reopened);
}

const select = (page, name) => page.getByRole('combobox', { name, exact: true });

async function country(page, nation) {
  await select(page, 'Nationality').click();
  await page.getByRole('option').filter({ hasText: new RegExp('^' + nation) }).click();
}

async function era(page, name) {
  await select(page, 'Starting Era').click();
  await page.getByRole('option', { name, exact: true }).click();
}

async function beginPrior(page, slot, { name, nation, era: startEra, year }) {
  await page.goto(slotUrl(slot), { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Player Name').fill(name);
  await country(page, nation);
  await select(page, 'Position').click();
  await page.getByRole('option', { name: /^Striker/ }).click();
  await era(page, startEra);
  assert(await page.getByRole('radio', { name: String(baseAge), exact: true }).isChecked());
  await button(page, /Generate Starting Potential/).click();
  await button(page, /Begin Career/).click();
  const saved = await accepted(page, slot);
  assert.deepEqual([saved.career.playerName, saved.career.nationality, saved.career.phase, saved.career.seasons[0].year],
    [name, nation, 'youth', year]);
  return saved;
}

async function checkEraGate(page) {
  await country(page, 'England');
  await select(page, 'Starting Era').click();
  assert(await page.getByRole('option', { name: spanishEra, exact: true }).isDisabled());
  assert(await page.getByRole('option', { name: englishEra, exact: true }).isEnabled());
  await page.getByRole('option', { name: englishEra, exact: true }).click();

  await country(page, 'Spain');
  await select(page, 'Starting Era').getByText('Choose era', { exact: true }).waitFor();
  await select(page, 'Starting Era').click();
  assert(await page.getByRole('option', { name: englishEra, exact: true }).isDisabled());
  assert(await page.getByRole('option', { name: spanishEra, exact: true }).isEnabled());
  await page.getByRole('option', { name: spanishEra, exact: true }).click();
}

async function rollAcademy(page, expected) {
  await button(page, /Generate Starting Potential/).click();
  const placement = page.getByText('Academy Placement', { exact: true }).locator('..');
  const preview = placement.getByText(/ Youth$/);
  for (let roll = 1; roll <= 10; roll++) {
    await page.getByText(new RegExp('^Roll ' + roll + '\\.')).waitFor();
    await preview.waitFor();
    const label = await preview.textContent();
    const shown = label.match(/(?:Barcelona|Real Madrid) Youth$/)?.[0];
    assert(shown, 'The Spain-only 1989 preview served an unsupported academy: ' + label);
    if (shown === expected + ' Youth') return shown;
    if (roll < 10) await button(page, /Roll again/).click();
  }
  throw new Error('Ten ordinary academy rolls never offered ' + expected);
}

async function playSpain(page, startAge, name) {
  const expectedClub = startAge === 13 ? 'Barcelona' : 'Real Madrid';
  await page.getByLabel('Player Name').fill(name);
  await checkEraGate(page);
  await select(page, 'Position').click();
  await page.getByRole('option', { name: /^Striker/ }).click();
  assert(await page.getByRole('radio', { name: String(baseAge), exact: true }).isChecked());
  if (startAge !== baseAge) await page.getByRole('radio', { name: String(startAge), exact: true }).check();
  const academy = await rollAcademy(page, expectedClub);
  await button(page, /Begin Career/).click();
  let save = await reopenNewCareer(page, 3, await accepted(page, 3));
  assert.deepEqual([save.career.playerName, save.career.nationality, save.career.era, save.career.phase, save.career.age,
    save.career.currentClub, save.career.academyClubName, save.career.seasons[0].year, save.career.seasons[0].apps],
  [name, 'Spain', '1989-es', 'youth', startAge, academy, expectedClub, 1989, 0]);

  for (let age = startAge; age < 17; age++) {
    const training = page.getByRole('checkbox', { name: /Train with the first team/ });
    assert.equal(await training.isVisible(), age === 16);
    if (age === 16) {
      await training.check();
      save = await accepted(page, 3, save.raw);
      assert.equal(save.career.academyPlacementBooked, true);
    }
    await button(page, 'Next Year').click();
    const next = await accepted(page, 3, save.raw);
    const junior = next.career.seasons.at(-1);
    assert.deepEqual(next.career.seasons.slice(0, -1), save.career.seasons);
    assert.deepEqual([junior.year, junior.age, junior.type, junior.club, junior.clubCountry, next.career.intStats.caps],
      [1989 + age + 1 - startAge, age + 1, 'youth', academy, 'Spain', 0]);
    assert(junior.apps > 0);
    assert.equal(next.career.phase, age === 16 ? 'contract_offer' : 'youth');
    save = await exactReload(page, 3, next);
  }

  const offer = save.career.pendingOffers.find(offer => offer.isHomegrown);
  assert.equal(offer?.club.name, expectedClub, 'The first team must offer the same academy club shown at creation.');
  assert.deepEqual(save.career.seasons.at(-1).academyPlacement, { club: expectedClub });
  await button(page, 'Review contract with ' + expectedClub).click();
  const contract = page.locator('[data-soccer-offer-review]');
  assert.equal(await contract.locator('[data-offer-club]').innerText(), expectedClub);
  const wage = Number(await contract.locator('[data-offer-signed-wage]').getAttribute('data-offer-signed-wage'));
  assert(wage > 0);
  await button(contract, 'Sign contract').click();
  const signed = await accepted(page, 3, save.raw);
  assert.deepEqual([signed.career.phase, signed.career.age, signed.career.currentClub, signed.career.currentLeague,
    signed.career.currentClubCountry, signed.career.pendingOffers.length], ['playing', 17, expectedClub, 'La Liga', 'Spain', 0]);
  assert.equal(signed.career.weeklyWage, wage);
  assert.deepEqual(signed.career.seasons.slice(0, -1), save.career.seasons.slice(0, -1));
  assert.deepEqual(signed.career.seasons.at(-1),
    { ...save.career.seasons.at(-1), academyPlacement: { club: expectedClub, signedWith: expectedClub } });
  await exactReload(page, 3, signed);

  await button(page.locator('[data-career-action-bar]'), /^(Next Season|Fast season)$/).click();
  const senior = await accepted(page, 3, signed.raw);
  const row = senior.career.seasons.at(-1);
  const debutYear = startAge === 13 ? 1994 : 1991;
  assert.deepEqual([row.year, row.age, row.type, row.club, row.clubCountry, senior.career.seasons.filter(item => item.type === 'playing').length],
    [debutYear, 18, 'playing', expectedClub, 'Spain', 1]);
  assert(row.apps > 0, 'The first senior season must record an appearance at ' + expectedClub + '.');
  assert.deepEqual(senior.career.seasons.slice(0, -1), signed.career.seasons);
  await exactReload(page, 3, senior);
  return { senior, row, academy };
}

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
let priorSaves;
try {
  for (const width of [390, 1280]) for (const age of [13, 16]) {
    const c = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: width === 390,
      serviceWorkers: 'block', reducedMotion: 'reduce', storageState: { cookies: [], origins: [
        { origin: site.origin, localStorage: [{ name: 'cookie-consent', value: 'essential' },
          { name: 'rules-gate-seen:' + path, value: '1' }, ...(priorSaves ?? []).map(({ raw }, index) => ({ name: keys[index], value: raw }))] },
      ] } });
    try {
      await seedPages(c, 87913 + age);
      await c.route('**/*', route => new URL(route.request().url()).origin === site.origin
        && ['GET', 'HEAD'].includes(route.request().method()) ? route.continue() : route.abort());
      await fixtureFlagImages(c);
      await c.routeWebSocket('**/*', connection => connection.close());
      const page = await c.newPage();
      const errors = [];
      page.setDefaultTimeout(15000);
      page.on('pageerror', error => errors.push(error.message));
      if (!priorSaves) {
        priorSaves = [];
        for (const [index, prior] of priorStarts.entries()) {
          const save = await beginPrior(page, index + 1, prior);
          priorSaves.push(await reopenNewCareer(page, index + 1, save));
        }
      }

      await page.goto(new URL(path + '?view=saves', site).href, { waitUntil: 'domcontentloaded' });
      await page.locator('#soccer-career-slot-3-link').click();
      await page.waitForURL(slotUrl(3));
      const asset = await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src');
      assert(asset);
      if (process.env.SC_SPAIN_1989_BUNDLE) assert.equal(asset, '/assets/' + process.env.SC_SPAIN_1989_BUNDLE);
      assert.equal(await storage(page, keys[2]), null);
      const { senior, row, academy } = await playSpain(page, age, 'Spain Academy ' + age);
      for (const [index, prior] of priorSaves.entries()) {
        assert((await storage(page, keys[index])) === prior.raw, 'Spanish progression changed prior slot ' + (index + 1) + '.');
        assert.notEqual(senior.career.playedMatchArchive.worldId, prior.career.playedMatchArchive.worldId);
        await page.goto(slotUrl(index + 1), { waitUntil: 'domcontentloaded' });
        const reopened = await accepted(page, index + 1);
        assert(reopened.raw === prior.raw, 'Prior slot ' + (index + 1) + ' must still open byte-exact.');
      }
      assert((await storage(page, keys[2])) === senior.raw);
      assert.deepEqual(errors, []);
      console.log('PASS Spanish 1989 academy ' + width + 'px age ' + age + ' ' + asset + '. ' + academy
        + ' offered and signed, first senior season ' + row.year + ' (' + row.apps + ' appearances), both nationality gates, '
        + 'ordinary and English saves reopened unchanged, exact Spanish reload ' + createHash('sha256').update(senior.raw).digest('hex'));
    } finally {
      await c.close();
    }
  }
} finally {
  await browser.close();
}
