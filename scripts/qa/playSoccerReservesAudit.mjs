import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';

const project = process.cwd();
const { chromium } = await import(pathToFileURL(path.join(project, 'scripts/lib/playwrightLoader.mjs')));
const { answerConsent } = await import(pathToFileURL(path.join(project, 'scripts/lib/answerConsent.mjs')));
const proofDir = path.resolve(process.env.DUKB_RESERVE_PROOF_DIST || path.join(tmpdir(), 'dukb-premier-reserves-20261209-product'));
const evidence = path.resolve(process.env.DUKB_RESERVE_PROOF_EVIDENCE || path.join(tmpdir(), 'dukb-premier-reserves-20261209-evidence'));
const port = Number(process.env.DUKB_RESERVE_PROOF_PORT || 4271);
const origin = `http://127.0.0.1:${port}`;
const widths = (process.env.DUKB_RESERVE_PROOF_WIDTHS || '320,390,768,1366').split(',').map(Number);
const saveKey = 'dukb-club-manager-save';
const publicationDay = '2026-09-03';
const king = 'p-tom-king';
const graham = 'p-braiden-graham';
const edition = 'premier-league-opening-reserves-2026-v1';
const legacyRaw = fs.readFileSync(path.join(project, 'scripts/data/cmBookSaveEvertonFixture.json'), 'utf8');
const legacy = JSON.parse(legacyRaw);
const report = {};
assert(fs.existsSync(path.join(proofDir, 'index.html')), 'Build the production app before running the browser proof');
fs.mkdirSync(evidence, { recursive: true });

const server = spawn(process.execPath, [path.join(project, 'scripts/lib/hostLikeServer.mjs'), proofDir, String(port)], {
  windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
});
let browser;

const wait = locator => locator.waitFor({ state: 'visible', timeout: 30000 });
const tap = async locator => { await wait(locator); await locator.click({ timeout: 15000 }); };
const btn = (page, name) => page.getByRole('button', { name }).first();
const tab = (page, name) => page.getByRole('tab', { name, exact: true });
const reserve = (page, id) => page.locator(`[data-cm-reserve-row="${id}"]`);
const saved = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null'), saveKey);

async function verifyGuide(page) {
  await tap(btn(page, /^how to play$/i));
  const guide = page.getByRole('region', { name: 'Game instructions' });
  await wait(guide);
  const copy = await guide.locator('[data-cm-help="reserves"]').innerText();
  assert.match(copy, /29 players/);
  assert.match(copy, /30th squad place/);
  assert.match(copy, /Call up.*Tactics/);
  assert(await guide.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'Guide overflows');
  await page.keyboard.press('Escape');
  await guide.waitFor({ state: 'hidden', timeout: 10000 });
}

async function openReserves(page) {
  await tap(tab(page, 'Squad'));
  const toggle = page.locator('[data-cm-reserves-toggle]');
  await wait(toggle);
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await tap(toggle);
  await wait(page.locator('[data-cm-reserve-row]').first());
}

async function fit(page, width, stage) {
  const stats = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-cm-reserve-row]')];
    const buttons = rows.flatMap(node => {
      const action = node.querySelector('[data-cm-reserve-call-up]');
      if (!action) return [];
      const box = action.getBoundingClientRect();
      return [{ height: box.height, gap: box.left - node.querySelector('div').getBoundingClientRect().right }];
    });
    const outsideDates = rows.filter(node => {
      const date = node.querySelector('[data-cm-reserve-available-from]');
      if (!date) return true;
      const box = date.getBoundingClientRect();
      return box.left < -0.5 || box.right > window.innerWidth + 0.5;
    }).length;
    const wideRows = rows.filter(node => node.scrollWidth > node.clientWidth + 1).length;
    return { viewport: document.documentElement.scrollWidth, rows: rows.length, buttons, outsideDates, wideRows };
  });
  assert.equal(stats.viewport, width, `${width}px ${stage} page overflow`);
  assert.equal(stats.outsideDates, 0, `${width}px ${stage} registration dates out of view`);
  assert.equal(stats.wideRows, 0, `${width}px ${stage} reserve rows overflow`);
  assert(stats.buttons.every(b => b.height >= 44 && b.gap >= 0), `${width}px ${stage} call-up button hits adjacent text`);
  return stats;
}

async function takeShot(page, width, stage) {
  await page.locator('[data-cm-reserves-toggle]').scrollIntoViewIfNeeded();
  const hidden = await page.locator('.dukb-skip-link').evaluate(node => node.getBoundingClientRect().bottom <= 0);
  assert(hidden, 'Keyboard skip link obscures visible pointer layout');
  await page.screenshot({ path: path.join(evidence, `${stage}-${width}.png`) });
}

async function resumeLegacy(context) {
  const page = await context.newPage();
  await page.goto(origin + '/robots.txt', { waitUntil: 'domcontentloaded' });
  await page.evaluate(([key, raw]) => {
    localStorage.setItem(key, raw);
    sessionStorage.setItem('dukb-cm-land-on-hub', '1');
  }, [saveKey, legacyRaw]);
  await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
  await answerConsent(page, { wait: 1500 });
  await wait(page.locator('[data-cm-main-tabs]'));
  return page;
}

try {
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Temporary host did not start')), 10000);
    server.stdout.once('data', () => { clearTimeout(timeout); resolve(); });
    server.once('error', error => { clearTimeout(timeout); reject(error); });
    server.once('exit', code => { clearTimeout(timeout); reject(new Error(`Temporary host exited ${code}`)); });
  });
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
    args: ['--disable-dev-shm-usage'],
  });
  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 960 }, hasTouch: width < 700 });
    const errors = [];
    context.on('page', p => p.on('pageerror', error => errors.push(error.message)));
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      return url.origin === origin || url.protocol === 'data:' ? route.continue() : route.abort();
    });
    try {
      const page = await context.newPage();
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await answerConsent(page, { wait: 2500 });
      await verifyGuide(page);
      await tap(btn(page, /2026-27/i));
      await tap(btn(page, /England/i));
      await tap(btn(page, /Premier League/i));
      await tap(btn(page, /\bEverton\b/i));
      await tap(btn(page, /take the job/i));
      await tap(btn(page, /skip: just manage/i));
      await wait(page.locator('[data-cm-main-tabs]'));
      await verifyGuide(page);

      const opening = await saved(page);
      assert.equal(opening.clubName, 'Everton');
      assert.equal(opening.week, 0);
      assert.equal(opening.premierLeagueReserves, edition);
      assert(!opening.squad.some(p => p.id === king), 'Preseason reserve already occupies a squad place');
      await tap(tab(page, 'Squad'));
      const toggle = page.locator('[data-cm-reserves-toggle]');
      await wait(toggle);
      assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
      await openReserves(page);
      const keeper = reserve(page, king);
      const forward = reserve(page, graham);
      assert.match(await keeper.innerText(), /Tom King.*Senior registration.*Game rating.*Game wage/s);
      assert.match(await forward.innerText(), /Braiden Graham.*U21 registration/s);
      assert.match(await keeper.locator('[data-cm-reserve-reason]').innerText(), /September|registration/i);
      assert.equal(await keeper.locator('[data-cm-reserve-available-from]').getAttribute('datetime'), publicationDay);
      assert.equal(await page.locator('[data-cm-reserve-call-up]').count(), 0);
      const pendingFit = await fit(page, width, 'pending');
      assert(pendingFit.rows >= 2);
      await takeShot(page, width, 'pending');

      let current = opening;
      let steps = 0;
      while (!(await keeper.locator('[data-cm-reserve-call-up]').count()) && steps < 6) {
        await tap(tab(page, 'Home'));
        await tap(btn(page, /quick sim/i));
        await tap(btn(page, /^continue$/i));
        await wait(page.locator('[data-cm-main-tabs]'));
        await page.waitForFunction(([key, week]) => JSON.parse(localStorage.getItem(key) ?? 'null')?.week > week, [saveKey, current.week]);
        current = await saved(page);
        steps += 1;
        await openReserves(page);
      }
      assert(steps >= 2, 'The reserve was available before the September calendar');
      assert.equal(current.resultLog.filter(r => r.competition === 'league').length, 2);
      const callUp = keeper.getByRole('button', { name: 'Call up Tom King' });
      await wait(callUp);
      assert.equal(await keeper.locator('[data-cm-reserve-reason]').count(), 0);
      assert.equal(await keeper.locator('[data-cm-reserve-available-from]').getAttribute('datetime'), publicationDay);
      const availableFit = await fit(page, width, 'available');
      assert(availableFit.buttons.length > 0);
      await takeShot(page, width, 'available');
      await tap(callUp);
      await page.waitForFunction(([key, id]) =>
        JSON.parse(localStorage.getItem(key) ?? 'null')?.squad.some(p => p.id === id && p.openingReserve?.calledUp), [saveKey, king]);
      const called = await saved(page);
      const promoted = called.squad.filter(p => p.id === king);
      assert.equal(promoted.length, 1);
      assert.equal(called.squad.length, current.squad.length + 1);
      assert.equal(called.budget, current.budget);
      assert(promoted[0].worldRosterKey, 'Call-up identity did not survive the commit');
      assert.equal(await keeper.count(), 0);
      assert.match(await page.locator('[data-cm-reserve-receipt]').innerText(), /Tom King joined the first-team squad/);

      await tap(tab(page, 'Tactics'));
      const goalie = page.locator('[data-cm-slot-label="GK"]').first();
      await tap(goalie);
      const picker = page.getByRole('dialog', {name:'Pick your GK'});
      await wait(picker);
      await tap(picker.getByRole('button',{name:/Tom King/}));
      await page.waitForFunction(([key, id]) => JSON.parse(localStorage.getItem(key) ?? 'null')?.xiIds.includes(id), [saveKey, king]);
      assert.equal(await goalie.getAttribute('data-cm-pid'), king);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await tap(btn(page, /^resume career$/i));
      await wait(page.locator('[data-cm-main-tabs]'));
      const reopened = await saved(page);
      assert.equal(reopened.week, called.week);
      assert.equal(reopened.squad.filter(p => p.id === king).length, 1);
      assert.equal(reopened.squad.find(p => p.id === king).worldRosterKey, promoted[0].worldRosterKey);
      assert(reopened.xiIds.includes(king));
      await tap(tab(page, 'Squad'));
      await wait(page.locator(`[data-cm-squad-row="${king}"]`));
      await openReserves(page);
      assert.equal(await keeper.count(), 0);
      await page.close();

      const old = await resumeLegacy(context);
      const oldSave = await saved(old);
      assert.deepEqual([oldSave.clubName, oldSave.season, oldSave.week, oldSave.premierLeagueReserves],
        [legacy.clubName, legacy.season, legacy.week, undefined]);
      await tap(tab(old, 'Squad'));
      await wait(old.locator('[data-cm-squad-row]').first());
      assert.equal(await old.locator('[data-cm-reserves]').count(), 0);
      await fit(old, width, 'legacy');
      assert.deepEqual(errors, []);
      report[width] = { steps, augustWeek: opening.week, septemberWeek: reopened.week, registeredFrom: publicationDay,
        promoted: promoted[0].name, starter: true, pendingFit, availableFit, legacyWeek: oldSave.week };
      console.log(`${width}px played ${steps} matches from August, called up Tom King, started him at GK, reloaded both saves`);
    } finally {
      await context.close();
    }
  }
  fs.writeFileSync(path.join(evidence, 'report.json'), JSON.stringify(report, null, 2));
} finally {
  try { await browser?.close(); } finally { server.kill(); }
}
