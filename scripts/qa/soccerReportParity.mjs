// Run against a local preview on PORT. --published opts into fetching
// only the public HTML and static assets for the game routes. Add --markets
// to repeat the empty club and RW reports at three viewport sizes. A clean
// browser context gets no access to any account, server API or live save.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chromium } from '../lib/playwrightLoader.mjs';
import { fourthPlace, saves } from './soccerBallotFixture.mjs';
import { createFixture } from './clubManagerPotentialFixture.mjs';

const published = process.argv.includes('--published');
const source = published ? 'https://douknowball.com' : 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const isolated = 'https://soccer-check.invalid';
const files = new Map();
async function staticFile(path) {
  const response = await fetch(source + path, { redirect: 'error', signal: AbortSignal.timeout(45000) });
  if (!response.ok) throw new Error(path + ' returned ' + response.status);
  const body = Buffer.from(await response.arrayBuffer());
  if (/^\/assets\/(?:index|SoccerCareer|BudgetBuilder|ClubManager|clubManager|SquadScreen)-[\w-]+\.js$/.test(path)) {
    console.log(path, createHash('sha256').update(body).digest('hex'));
  }
  return { body, contentType: response.headers.get('content-type') || 'application/octet-stream' };
}
const player = fourthPlace();
const vote = player.pendingBallonDor;
assert.deepEqual([vote.playerRank, vote.playerPoints, vote.nominees[0].points], [4, 50, 61]);
const club = await createFixture();
assert.deepEqual(club.players.map(p => p.sale), [58.5, 33.8, 45]);
const browser = await chromium.launch({ timeout: 150000 });
const failures = [];
// Trigger only real touch coordinates. A locator click would scroll a
// hidden control into view and mask the original "can't find Start" report.
async function checkOpening(page, layout) {
  const pinned = layout !== 'first visit';
  const start = page.getByRole('button', { name: /2026-27/ }).first();
  const jump = page.getByRole('button', { name: 'Jump to game', exact: true });
  await start.waitFor();
  await page.getByRole('region', { name: 'Cookie choices' }).waitFor();
  const settle = () => page.evaluate(async () => {
    await document.fonts.ready;
    for (let i = 0; i < 5; i++) await new Promise(resolve => requestAnimationFrame(resolve));
  });
  const tap = async control => {
    const box = await control.evaluate(el => {
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      return { top: r.top, bottom: r.bottom, x, y, hit: el.contains(document.elementFromPoint(x, y)),
        fits: r.height >= 44 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth };
    });
    console.log('Opening', layout, box);
    assert.ok(box.hit && box.fits && box.top >= (pinned ? 84 : 0), 'Tap target is offscreen or covered');
    await page.touchscreen.tap(box.x, box.y);
  };
  await settle();
  assert.equal(await page.evaluate(() => scrollY), 0);
  if (pinned) {
    await page.evaluate(() => {
      const banner = document.createElement('div');
      banner.style.cssText = 'position:fixed;inset:0 0 auto 0;height:84px;background:#273341;z-index:500';
      document.body.append(banner);
    });
    await settle();
    // An 84px top anchor alone leaves the button at the bottom in reach.
    // Exercise the same direct tap before adding a separate in-flow slot.
    assert.equal(await page.evaluate(() => scrollY), 0);
  }
  if (layout === 'with a late banner') {
    await page.evaluate(() => {
      const slot = document.createElement('div');
      slot.style.height = '250px';
      const main = document.querySelector('#dukb-main');
      (main.querySelector(':scope > [data-game-play-area]') ?? main).before(slot);
    });
    await settle();
    assert.equal(await page.evaluate(() => scrollY), 0);
    assert.ok(await start.evaluate(el => el.getBoundingClientRect().top >= innerHeight), 'Late slot must push Start offscreen');
    assert.equal(await jump.count(), 1, 'Missing shortcut with banner');
    await tap(jump);
    await settle();
  }
  await tap(start);
  await page.locator('[aria-current="step"]').filter({ hasText: '2. Nation' }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('cookie-consent')), null);
  assert.equal(await page.evaluate(() => localStorage.getItem('dukb-club-manager-save')), null);
}
// Tap the actual slot, then inspect the first matching player before any
// locator can scroll the offer into view. A populated list can be offscreen.
async function checkRightWing(page) {
  const button = name => page.getByRole('button', { name }).first();
  const slot = button(/^RW slot 9: empty/);
  await slot.waitFor();
  await slot.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const mobile = page.viewportSize().width < 600;
  const hit = async (x, y) => mobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
  const rect = await slot.boundingBox();
  await hit(rect.x + rect.width / 2, rect.y + rect.height / 2);
  const first = button(/^Preview signing /);
  await first.waitFor();
  const point = await first.evaluate(async el => {
    await document.fonts.ready;
    // Allow the reveal to settle. Read the geometry without moving focus.
    for (let i = 0; i < 8; i++) await new Promise(resolve => requestAnimationFrame(resolve));
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), height: innerHeight, x, y,
      fits: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth,
      hit: el.contains(document.elementFromPoint(x, y)) };
  });
  console.log('First RW', page.viewportSize().width, point);
  assert.ok(point.fits && point.hit, 'First RW is offscreen or covered');
  assert.match(await first.innerText(), /RW/);
  await hit(point.x, point.y);
  await button(/^Confirm signing$/).click();
  const signed = button(/^RW slot 9: (?!empty)/);
  await signed.waitFor();
  await signed.click();
  await button(/^Release /).click();
  await slot.waitFor();
  await page.getByText('$1000M', { exact: true }).first().waitFor();
}

async function checkEmptyClub(page) {
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' }).first();
  for (const step of [/2026-27/, /England/, /Premier League/]) await button(step).click();
  await button(/Arsenal/).waitFor();
  const build = button(/Build from scratch/);
  assert.ok(await build.isVisible(), 'Missing Build from scratch at club selection');
  await build.click();
  const funds = page.getByRole('textbox', { name: 'Budget (£m)' });
  await funds.waitFor();
  assert.equal(await button('Start empty').getAttribute('aria-pressed'), 'true');
  await page.getByRole('textbox', { name: 'Club name' }).fill('Rowan Borough');
  await funds.fill('7');
  assert.ok(await button('Next').isDisabled());
  await funds.fill('83');
  await button('Next').click();
  await button('Build your squad').click();
  const panel = page.locator('[data-cm-founding]');
  await panel.getByRole('button', { name: 'Squad (0)', exact: true }).waitFor();
  // Compare the remaining balance, not the static "Left of" label.
  const balance = panel.locator('strong').first();
  assert.equal(await balance.innerText(), '£83m');
  const offer = panel.getByRole('article').filter({ has: page.getByRole('button', { name: /^Sign / }) }).first();
  const price = await offer.locator('strong').innerText();
  assert.match(price, /^£\d+(?:\.\d+)?m$/);
  const tenths = text => Math.round(Number(text.slice(1, -1)) * 10);
  await offer.getByRole('button', { name: /^Sign / }).click();
  await button('Squad (1)').waitFor();
  const left = await balance.innerText();
  assert.match(left, /^£\d+(?:\.\d+)?m$/);
  assert.equal(tenths(left) + tenths(price), 830);
  await button('Squad (1)').click();
  await button(/^Remove /).click();
  await button('Squad (0)').waitFor();
  assert.equal(await balance.innerText(), '£83m');
  console.log('Founding budget', page.viewportSize().width, price, 'paid,', left, 'left, £83m restored');
  assert.equal(await page.evaluate(() => localStorage.getItem('dukb-club-manager-save')), null);
}

async function replay(path, key, value, test, report = path, viewport) {
  const context = await browser.newContext(key === null ? {
    viewport: viewport ?? { width: 320, height: 568 }, isMobile: !viewport || viewport.width < 600,
    hasTouch: !viewport || viewport.width < 600, serviceWorkers: 'block', reducedMotion: 'reduce',
  } : { viewport: { width: 390, height: 850 }, serviceWorkers: 'block',
    reducedMotion: 'reduce', storageState: { cookies: [], origins: [{ origin: isolated, localStorage: [
      { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' }, { name: key, value },
    ] }] } });
  if (viewport) await context.addInitScript(() => localStorage.setItem('cookie-consent', 'essential'));
  const errors = [];
  await context.routeWebSocket('**/*', ws => ws.close());
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const asset = url.pathname;
    if (request.method() !== 'GET' || url.origin !== isolated ||
        (asset !== path && !/^\/assets\/[\w.-]+\.(?:css|js|woff2?)$/.test(asset))) return route.abort();
    // No cookies, browser headers, query strings, redirects or POST data.
    if (!files.has(asset)) files.set(asset, staticFile(asset));
    try { await route.fulfill(await files.get(asset)); }
    catch (err) { errors.push(String(err)); await route.abort().catch(() => {}); }
  });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(65000);
  try {
    await page.goto(isolated + path + (key === 'soccerCareerSave' ? '?view=saves' : ''), { waitUntil: 'domcontentloaded' });
    await test(page);
    assert.deepEqual(errors, []);
    console.log(report, 'passed');
  } catch (err) {
    console.error(report, String(err).slice(0, 500), errors.slice(0, 3));
    console.error((await page.locator('body').innerText()).slice(0, 650));
    failures.push(report);
  } finally { await context.close(); }
}
try {
  console.log('Checking', source);
  await replay('/soccer-career', 'soccerCareerSave', saves.serializeSoccerCareerSave(player, 1), async page => {
    await page.getByRole('link', { name: 'Resume slot 1' }).click();
    await page.getByText(/Ballon d.Or/i).first().waitFor();
    const scores = page.locator('summary').filter({ hasText: 'Compare scores' });
    await scores.click({ timeout: 15000 });
    await page.getByRole('table', { name: 'Voting points' }).waitFor();
    await page.getByText('11 points behind', { exact: true }).waitFor();
    await page.getByText('Performance +16 · Honours -27', { exact: true }).waitFor();
    const saved = saves.parseSoccerCareerSave(await page.evaluate(() => localStorage.getItem('soccerCareerSave')));
    assert.deepEqual(saved.pendingBallonDor.vote, vote.vote);
  });
  await replay('/club-manager', club.key, club.formSave, async page => {
    await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).click();
    await page.getByRole('tab', { name: 'Squad', exact: true }).click();
    const rows = page.locator('[data-cm-squad-row]');
    await rows.first().waitFor({ timeout: 15000 });
    const shown = await rows.evaluateAll(nodes => Object.fromEntries(nodes.map(n => [n.dataset.cmSquadRow, n.dataset.cmRating])));
    assert.deepEqual(club.players.map(p => shown[p.id]), ['80', '76', '78']);
    const saved = JSON.parse(await page.evaluate(k => localStorage.getItem(k), club.key));
    assert.deepEqual(club.players.map(p => saved.squad.find(s => s.id === p.id).rating), [78, 78, 78]);
  });
  for (const layout of ['first visit', 'with a top anchor', 'with a late banner']) {
    await replay('/club-manager', null, null, page => checkOpening(page, layout), 'Club Manager ' + layout);
  }
  if (process.argv.includes('--markets')) {
    for (const [width, height] of [[320, 568], [390, 844], [1366, 768]]) {
      const viewport = { width, height };
      await replay('/club-manager', null, null, checkEmptyClub, 'Empty club ' + width, viewport);
      await replay('/budget-builder', null, null, checkRightWing, 'Right wing ' + width, viewport);
    }
  }
} finally { await browser.close(); }
assert.deepEqual(failures, [], 'Keep these reports open');
