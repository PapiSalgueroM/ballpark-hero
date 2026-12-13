import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = 45289;
const site = `http://127.0.0.1:${port}`;
const holderUrl = site + '/__club_desk_write_holder';
const renewalHistory = process.env.CM_RENEWAL_HISTORY === '1';
const contractsOnly = renewalHistory || process.env.CM_CONTRACT_WRITES === '1';
const financeOnly = process.env.CM_FINANCE_WRITES === '1';
const { outputFiles } = await build({stdin: {resolveDir: process.cwd(), loader: 'ts', contents: `
  import { expiringPlayers, releaseBlock, startCareer, TICKET_TIERS } from './src/lib/clubManager';
  import { facilitiesOf } from './src/lib/clubManagerFacilities';
  import { CONCESSION_TIERS, sponsorTable } from './src/lib/clubManagerFinances';
  import { SAVE_KEY } from './src/lib/clubManagerSaveKeys';
  import { CLUB_MANAGER_SAVE_LOCK } from './src/lib/careerSaveLock';
  import { kickoffOf } from './src/lib/clubManagerCalendar';
  import { isoDate } from './src/lib/calDate';
  const career = { ...startCareer('Brentford'), budget: 400 };
  const prospect = { id: 'desk-save-prospect', name: 'Fixture Academy Prospect', position: 'CM',
    age: 17, rating: 58, potential: 78, lowGuess: 70, highGuess: 82, source: 'Academy', flag: '', fee: 0.5, season: 1 };
  career.academy = { recruitment: 5, coaching: 5, facilities: 5, scouts: [], candidates: [],
    prospects: [prospect], lastIntakeSeason: career.season };
  const freeAgent = { name: 'Fixture Free Agent', position: 'CM', age: 26, rating: 55, value: 1,
    since: career.season, reason: 'unattached', generated: true };
  career.freeAgents = [freeAgent];
  export const data = {
    bytes: JSON.stringify(career), prospect: prospect.id, name: prospect.name, level: facilitiesOf(career).trainingGround,
    release: career.squad.find(player => !releaseBlock(career, player)).id,
    renew: expiringPlayers(career)[0].id, agent: freeAgent.name, key: SAVE_KEY, lock: CLUB_MANAGER_SAVE_LOCK,
    club: career.clubName, renewalDay: isoDate(kickoffOf(career)),
    ticket: TICKET_TIERS[0].label, concession: CONCESSION_TIERS[0].label, sponsor: sponsorTable(career)[0],
  };
`}, bundle: true, write: false, format: 'esm', platform: 'node'});
const { data } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
const html = await readFile('dist/index.html', 'utf8');
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert.ok(entry);
const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {stdio: 'inherit', windowsHide: true});
const read = page => page.evaluate(key => localStorage.getItem(key), data.key);
let browser;

async function open(page, panel) {
  await page.goto(site + '/club-manager', {waitUntil: 'domcontentloaded'});
  await page.getByTestId('cm-slot-1').getByRole('button', {name: 'Resume Career', exact: true}).click();
  if (panel === 'Contracts') await page.getByRole('tab', {name: 'Squad'}).click();
  else await page.getByRole('button').filter({has: page.getByText(panel, {exact: true})}).click();
  if (panel === 'Facilities') await page.locator('[data-facility="trainingGround"]').waitFor();
  if (panel === 'Academy') await page.locator('[data-desk-cue-live="cm-academy-cue"]').waitFor({state: 'attached'});
  if (panel === 'Contracts') await page.locator('[data-contracts-desk]').waitFor();
  if (panel === 'Finances') await page.locator('[data-pricing-desk]').waitFor();
}

async function chooseContract(page, action) {
  if (action === 'Release') {
    const row = page.locator(`[data-cm-release-row="${data.release}"]`);
    await row.getByRole('button', {name: /^Release,/}).click();
    return row.getByRole('button', {name: 'Release him'});
  }
  if (action === 'Sign') return page.getByRole('region', {name: 'Free agents'}).getByRole('button', {name: /^Sign/});
  return page.locator(`[data-cm-final-year="${data.renew}"]`).getByRole('button', {name: action === 'Renew' ? /^Renew/ : /^\+Clause/});
}

function verifyContract(action, accepted) {
  if (action === 'Release') {
    assert.ok(!accepted.squad.some(player => player.id === data.release));
    assert.equal(accepted.severance?.length, 1);
  } else if (action === 'Sign') {
    assert.equal(accepted.squad.filter(player => player.name === data.agent).length, 1);
  } else {
    const player = accepted.squad.find(person => person.id === data.renew);
    assert.ok(player.contractYears > 1);
    assert.equal((player.releaseClause ?? 0) > 0, action === 'Clause');
  }
}

function financeControl(page, action) {
  if (action === 'Ticket' || action === 'Concession') {
    const label = action === 'Ticket' ? data.ticket : data.concession;
    const button = page.locator('[data-pricing-desk]').getByRole('button', {name: new RegExp(label)});
    return {
      button, read: () => button.getAttribute('aria-pressed'),
      verify: state => assert.equal(action === 'Ticket' ? state.finance.ticketTier : state.books.concessionTier, 0),
    };
  }
  const offer = page.locator(`[data-sponsor-offer="${data.sponsor.id}"]`);
  if (action === 'Push') {
    return {
      button: page.locator(`[data-sponsor-push="${data.sponsor.id}"]`), read: () => offer.innerText(),
      verify: state => assert.equal(state.books.pushed[data.sponsor.id], 1),
    };
  }
  return {
    button: offer.getByRole('button'), read: () => offer.isVisible(),
    verify: (state, prior) => {
      assert.equal(state.sponsor.brand, data.sponsor.brand);
      assert.equal(Math.round((state.budget - prior.budget) * 10), Math.round(data.sponsor.perSeason * 10));
    },
  };
}

try {
  let served;
  for (let attempt = 0; attempt < 60 && served !== html; attempt++) {
    served = await fetch(site, { redirect: 'error' }).then(response => response.text(), () => null);
    if (served === html) break;
    await delay(200);
  }
  assert.ok(served === html, 'The loopback server must serve the exact built app.');
  console.log('entry ' + entry);
  browser = await chromium.launch();
  const cases = financeOnly ? ['Ticket', 'Concession', 'Push', 'Sponsor']
    : renewalHistory ? ['Renew', 'Clause'] : contractsOnly ? ['Release', 'Renew', 'Clause', 'Sign'] : ['Facilities', 'Academy'];
  for (const width of [390, 1280]) for (const action of cases) {
    const context = await browser.newContext({viewport: {width, height: 800}, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: {cookies: [], origins: [{origin: site, localStorage: [
        {name: data.key, value: data.bytes}, {name: 'cookie-consent', value: 'essential'},
      ]}]}});
    const panel = financeOnly ? 'Finances' : contractsOnly ? 'Contracts' : action;
    const facility = panel === 'Facilities';
    try {
      await context.route('**/*', request => new URL(request.request().url()).origin === site ? request.continue() : request.abort());
      await context.route(holderUrl, request => request.fulfill({contentType:'text/html', body:'<title>Desk lock holder</title>'}));
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.addInitScript(key => {
        window.deskWriteProof = {refuse: false, refused: 0, writes: 0};
        const native = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name, value) {
          if (this === localStorage && name === key && window.deskWriteProof.refuse) {
            window.deskWriteProof.refused++;
            throw new DOMException('Desk quota proof', 'QuotaExceededError');
          }
          const result = native.call(this, name, value);
          if (this === localStorage && name === key) window.deskWriteProof.writes++;
          return result;
        };
      }, data.key);
      const page = await context.newPage();
      const holder = await context.newPage();
      page.setDefaultTimeout(12000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await holder.goto(holderUrl);
      await open(page, panel);
      const ground = page.locator('[data-facility="trainingGround"]');
      const finance = financeOnly ? financeControl(page, action) : null;
      const button = finance ? finance.button : contractsOnly ? await chooseContract(page, action) : facility
        ? ground.getByRole('button', {name: /Upgrade/})
        : page.getByRole('button', {name: 'Sign him: ' + data.name});
      const cue = page.locator(`[data-desk-cue-live="cm-${panel.toLowerCase()}-cue"]`);
      const before = await read(holder);
      const beforeWrites = await page.evaluate(() => window.deskWriteProof.writes);
      const previousFinance = finance ? await finance.read() : null;

      await holder.evaluate(name => {
        void navigator.locks.request(name, () => new Promise(resolve => { window.releaseDeskTest = resolve; }));
      }, data.lock);
      await holder.waitForFunction(() => typeof window.releaseDeskTest === 'function');
      await page.evaluate(() => { window.deskWriteProof.refuse = true; });
      await button.click();
      await page.waitForFunction(async name => (await navigator.locks.query()).pending.some(lock => lock.name === name), data.lock);
      assert.equal(await read(holder), before);
      if (finance) assert.equal(await finance.read(), previousFinance, action + ' changed before the write');
      else if (facility) assert.equal(await ground.getAttribute('data-facility-level'), String(data.level), 'A facilities level was displayed before the write');
      else assert.ok(await button.isVisible(), `${action} disappeared before the write occurred`);
      if (!finance) assert.equal((await cue.textContent()).trim(), '');

      await holder.evaluate(() => window.releaseDeskTest());
      await page.waitForFunction(async name => {
        const locks = await navigator.locks.query();
        return window.deskWriteProof.refused > 0 && ![...locks.pending, ...locks.held].some(lock => lock.name === name);
      }, data.lock);
      assert.equal(await read(holder), before);
      if (renewalHistory) assert.equal(await page.getByText('Renewal history', { exact: true }).count(), 0);
      if (finance) assert.equal(await finance.read(), previousFinance);
      else if (facility) assert.equal(await ground.getAttribute('data-facility-level'), String(data.level));
      else assert.ok(await button.isVisible());
      if (!finance) assert.equal((await cue.textContent()).trim(), '');

      await page.evaluate(() => { window.deskWriteProof.refuse = false; });
      await button.click();
      await page.waitForFunction(({key, before}) => localStorage.getItem(key) !== before, {key:data.key, before});
      const accepted = await read(holder);
      assert.equal(await page.evaluate(() => window.deskWriteProof.writes), beforeWrites + 1);
      const state = JSON.parse(accepted);
      if (finance) {
        finance.verify(state, JSON.parse(before));
      } else if (contractsOnly) {
        verifyContract(action, state);
        if (renewalHistory) {
          const history = state.careerStats.contractRenewals;
          assert.equal(history?.length, 1, 'An accepted renewal must retain its exact receipt.');
          const [renewal] = history;
          const player = state.squad.find(person => person.id === data.renew);
          assert.deepEqual([renewal.club, renewal.playerId, renewal.playerName, renewal.date, renewal.years, renewal.wage],
            [data.club, player.id, player.name, data.renewalDay, player.contractYears, player.wage]);
          assert.equal(renewal.releaseClause, player.releaseClause);
          assert.equal(renewal.fee, Math.round((JSON.parse(before).budget - state.budget) * 10) / 10);
        }
      } else if (facility) {
        assert.equal(state.facilities.trainingGround, data.level + 1);
      } else {
        assert.ok(state.squad.some(player => player.name === data.name && player.academyGrad));
        assert.ok(!state.academy.prospects.some(person => person.id === data.prospect));
      }
      if (!finance) await page.waitForFunction(name => !!document.querySelector(`[data-desk-cue-live="cm-${name.toLowerCase()}-cue"]`).textContent.trim(), panel);
      await open(page, panel);
      assert.ok((await read(holder)) === accepted, 'Reload changed the accepted ' + panel.toLowerCase() + ' save');
      if (renewalHistory) {
        await page.getByText('Renewal history', { exact: true }).click();
        const history = page.getByRole('list', { name: 'Saved renewals' });
        const [renewal] = state.careerStats.contractRenewals;
        assert.ok(await history.getByText(renewal.playerName, { exact: true }).isVisible());
        assert.equal(await history.locator('time').getAttribute('datetime'), data.renewalDay);
        assert.ok((await read(holder)) === accepted, 'Reading renewal history changed the accepted bytes.');
      }
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({width, panel, action, held: true, quotaRefused: true, reloadExact: true}));
    } finally {
      await context.close();
    }
  }
} finally {
  try { await browser?.close(); } finally { host.kill(); }
}
