// Local build only. Open empty browser contexts, never touch a real slot.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const engine = process.argv.includes('--webkit') ? webkit : chromium;
const source = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const origin = 'https://founding-check.invalid';
const key = 'dukb-club-manager-save';
const browser = await engine.launch({
  ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }),
  timeout: 120000,
});
// Upgrade an actual save from the Las Palmas edition before the board change.
const beforeEraBoard = process.argv.includes('--before-era-board');
const fromLasPalmas15 = process.argv.includes('--from-las-palmas-2015');
const fromDarmstadt15 = process.argv.includes('--from-darmstadt-2015');
const fromEngland15 = process.argv.includes('--from-england-2015');
const beforeFrance15 = process.argv.includes('--before-france-2015');
const fromFrance15 = process.argv.includes('--from-france-2015');
const fromToulouse = process.argv.includes('--from-toulouse');
const fromSochaux = process.argv.includes('--from-sochaux');
const fromMainz = process.argv.includes('--from-mainz');
const fromGerman = process.argv.includes('--from-bundesliga');
const fromBari = process.argv.includes('--from-bari');
const fromBologna = process.argv.includes('--from-bologna');
const fromTransfers = process.argv.includes('--from-transfers');
const fromUdinese = process.argv.includes('--from-udinese');
const fromSpain = process.argv.includes('--from-spain');
const fromSun = process.argv.includes('--from-sunderland');
const fromPool = process.argv.includes('--from-blackpool');
const fromCesena = process.argv.includes('--from-cesena');
const fromBrescia = process.argv.includes('--from-brescia');
const beforeCesena = fromBrescia || process.argv.includes('--before-cesena-2010');
const korea = process.argv.includes('--korea');
const upgrade = process.argv.includes('--upgrade');
const original = upgrade && !beforeEraBoard && !fromLasPalmas15 && !fromDarmstadt15 && !fromEngland15 && !fromFrance15 && !fromBrescia && !fromCesena && !fromPool && !fromSun && !fromSpain && !fromUdinese && !fromTransfers && !fromBologna && !fromBari && !fromGerman && !fromMainz && !fromSochaux && !fromToulouse;
const prior = 'http://127.0.0.1:' + Number(process.env.PRIOR_PORT);
if (upgrade) assert.ok(prior !== source && Number(process.env.PRIOR_PORT) > 0);
const files = new Map();
async function asset(url) {
  const response = await fetch(url, { redirect: 'error' });
  assert.ok(response.ok);
  return { body: Buffer.from(await response.arrayBuffer()), contentType: response.headers.get('content-type') };
}

// Read locally generated saves from --summer --board --jobs.
const returning = process.argv.includes('--return');
const jobs = returning || process.argv.includes('--jobs');
let worldRosterView;
if (jobs) {
  const { build } = await import('esbuild');
  const bundle = await build({ entryPoints: ['src/lib/clubManagerWorldRoster.ts'], platform: 'node', format: 'esm',
    bundle: true, write: false, logLevel: 'error' });
  ({ worldRosterView } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')));
}

async function run(width, height, year, shortcut = false, openingBudget = 150) {
  let before = upgrade;
  const mobile = width < 600;
  const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile,
    hasTouch: mobile, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'America/New_York' });
  const errors = [];
  await context.routeWebSocket('**/*', ws => ws.close());
  await context.route('**/*', async route => {
    const req = route.request();
    const { pathname, origin: host } = new URL(req.url());
    if (host !== origin || req.method() !== 'GET' ||
      !(pathname === '/club-manager' || /^\/assets\/[\w.-]+\.(?:css|js|woff2?)$/.test(pathname))) return route.abort();
    const url = (before ? prior : source) + pathname;
    if (!files.has(url)) files.set(url, asset(url));
    await route.fulfill(await files.get(url));
  });
  await context.addInitScript(() => localStorage.setItem('cookie-consent', 'essential'));
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(25000);
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' }).first();
  const click = async locator => {
    await locator.waitFor();
    await locator.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    if (mobile) await locator.tap();
    else await locator.click();
  };
  // The save and hub shell can appear while the overview is still fetching
  // modules. Reloading then cancels the request and races the preload recovery.
  async function playableHub() {
    await page.locator('[data-cm-hub]').waitFor();
    await page.locator('[data-cm-hub-tiles]').waitFor();
    await page.waitForLoadState('load');
  }
  const save = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const photo = async name => {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, name + ' overflow');
    if (process.env.SHOTS) await page.screenshot({ scale: 'css',
      path: join(process.env.SHOTS, ['founding', name, engine.name(), width].join('-') + '.png') });
  };
  const checkTarget = process.argv.includes('--founder-target') && !upgrade;
  let target;
  async function preview() {
    if (upgrade) return;
    const summary = page.locator('[data-founding-cover]');
    await summary.waitFor();
    await summary.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
    if (checkTarget) {
      const label = page.locator('[data-founding-target]');
      await label.waitFor();
      assert.equal(await label.evaluate(node => {
        const r = node.getBoundingClientRect();
        return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight
          && node.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      }), true, 'The board target is visible above the Start button');
      target = await label.innerText();
      assert.equal(await save(), null);
    }
    await photo('cover');
    return summary.innerText();
  }
  function checkAcademySave(saved, held) {
    if (process.argv.includes('--founder-tier')) {
      assert.ok([1, 2, 3, 4].includes(saved.customClub.marketTier));
      assert.equal(held.customClub.marketTier, saved.customClub.marketTier);
    }
    if (checkTarget) {
      const goal = state => state.boardObjectives.find(o => o.id === 'league');
      assert.equal(target, 'Board target · ' + goal(saved).label);
      assert.deepEqual(goal(held), goal(saved));
      if (process.argv.includes('--founder-strength')) {
        const best = saved.squad.map(p => p.rating).sort((a, b) => b - a).slice(0, 11);
        assert.equal(saved.customClub.boardOpeningXI, Math.round(best.reduce((sum, r) => sum + r, 0) / 11 * 10) / 10);
        assert.equal(held.customClub.boardOpeningXI, saved.customClub.boardOpeningXI);
      }
      const funds = Math.round(saved.budget + saved.seasonSignings.reduce((total, d) => total + d.fee, 0));
      console.log('Board quote matched', engine.name(), width, year, funds, goal(held).target, goal(held).label);
    }
    if (process.argv.includes('--founder-england') && year !== 2026) {
      assert.equal(saved.customClub.foundingEnglishLeague, 1);
      assert.deepEqual(held.leagueOverrides, saved.leagueOverrides);
      const top = held.leagueOverrides['premier' + year];
      const lower = held.leagueOverrides['championship' + year];
      assert.equal(top.length, 20);
      assert.equal(lower.length, 24);
      assert.equal(new Set([...top, ...lower]).size, 44);
      assert.ok(top.includes(held.clubName));
      assert.ok(![...top, ...lower].includes(held.customClub.replacedClub));
      assert.equal(held.world['championship' + year].table.length, 24);
      console.log('English divisions', engine.name(), width, year, '44 clubs held');
    }
    if (!process.argv.includes('--founder-ids')) return;
    assert.equal(saved.customClub.foundingAcademyIds, 1);
    assert.equal(held.customClub.foundingAcademyIds, 1);
    assert.ok(Number.isSafeInteger(saved.worldSeed));
    assert.equal(held.worldSeed, saved.worldSeed);
    assert.deepEqual(held.squad.map(p => p.id), saved.squad.map(p => p.id));
    console.log('Academy IDs', engine.name(), width, year, 'squad and seed held');
  }
  function checkCover(text, saved) {
    if (upgrade) return;
    const xi = saved.squad.filter(p => saved.xiIds.includes(p.id));
    const rating = Math.round(xi.reduce((sum, p) => sum + p.rating, 0) / 11 * 10) / 10;
    const wages = saved.squad.reduce((sum, p) => sum + p.wage, 0);
    const keepers = saved.squad.filter(p => p.position === 'GK').length - 1;
    assert.equal(xi.length, 11);
    assert.ok(text.includes('Starting XI ' + rating + ' OVR'), text);
    assert.ok(text.includes('£' + (saved.wageCap - wages) + 'k left per week'), text);
    assert.ok(text.includes('Bench · ' + (4 - keepers) + ' outfield'), text);
    assert.ok(text.includes(keepers ? keepers + (keepers === 1 ? ' keeper' : ' keepers') : 'No backup keeper'), text);
    if (process.argv.includes('--budget') && !beforeFrance15) assert.ok(keepers <= 1);
    if (process.argv.includes('--budget') && !korea && year === 2026) assert.equal(keepers, 1);
  }
  try {
    if (jobs) {
      const fixture = join(returning ? process.env.CM_RETURN_FIXTURES : process.env.CM_JOB_FIXTURES, year + '.json');
      const { saved, job, players } = JSON.parse(readFileSync(fixture, 'utf8'));
      if (returning) {
        assert.ok(saved.sandbox && !saved.sacked);
        assert.equal(saved.jobHunt.open.status, 'accepted');
        assert.equal(saved.jobHunt.open.club, job);
      } else assert.ok(saved.sacked && saved.wilderness.offers.some(o => o.club === job));
      await context.addInitScript(({ key, slot }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, slot);
      }, { key, slot: JSON.stringify(saved) });
      const resume = () => click(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await resume();
      if (returning) {
        await playableHub();
        const tile = page.locator('[data-cm-hub-tiles]').getByText(mobile ? 'Inbox' : 'Manager', { exact: true });
        await click(tile.locator('xpath=ancestor::button[1]'));
      }
      const take = returning ? page.locator('button').filter({ hasText: 'Join ' + job + ' now' }).first()
        : button('Take the ' + job + ' job');
      await take.waitFor();
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await take.evaluate(async el => {
        // The summary and the offer enter separately. A laid out button
        // can still be invisible while an ancestor is fading in.
        for (let box = el; box; box = box.parentElement) {
          const effects = box.getAnimations().filter(a => Number.isFinite(a.effect?.getComputedTiming().endTime));
          await Promise.allSettled(effects.map(a => a.finished));
        }
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
      });
      await take.click({ trial: true });
      // A trial mouse click can leave the hover fade active on WebKit.
      // Check the resting button before taking a screenshot and tapping it.
      await page.mouse.move(1, 1);
      console.log('Job action', engine.name(), await take.evaluate(el => {
        const r = el.getBoundingClientRect();
        const opacities = [];
        for (let box = el; box; box = box.parentElement) if (Number(getComputedStyle(box).opacity) < 0.99) opacities.push([box.tagName, getComputedStyle(box).opacity]);
        return JSON.stringify([r.top, r.bottom, r.height, el.offsetHeight, innerHeight, opacities, document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.tagName]);
      }));
      await page.waitForFunction(el => {
        const r = el.getBoundingClientRect();
        if (r.top < 0 || r.bottom > innerHeight || r.height < 44) return false;
        for (let box = el; box; box = box.parentElement) if (Number(getComputedStyle(box).opacity) < 0.99) return false;
        return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      }, await take.elementHandle());
      await photo(returning ? 'return-offer' : 'job-offer');
      await click(take);
      if (!returning) await playableHub();
      await page.waitForFunction(({ key, job }) => JSON.parse(localStorage.getItem(key)).clubName === job, { key, job });
      const check = async () => {
        const career = await save();
        assert.equal(career.clubName, job);
        assert.ok(!career.customClub && !career.sacked && !career.wilderness);
        assert.equal(career.sandbox, true);
        assert.equal(career.season, saved.season + (returning ? 0 : 1));
        const ledger = worldRosterView(career);
        if (returning) {
          assert.ok(ledger && players.length);
          for (const [id, , , wage, years] of players) {
            const signed = career.squad.filter(p => p.worldRosterKey === id);
            assert.equal(signed.length, 1);
            assert.deepEqual([signed[0].wage, signed[0].contractYears], [wage, years]);
          }
        } else assert.ok(ledger && !ledger.records.some(r => r.owner === saved.clubName));
        for (const [id, status, owner, wage, years] of players) {
          const held = ledger.records.find(r => r.key === id);
          assert.deepEqual([held.status, held.owner, held.player.wage, held.player.contractYears], [status, owner, wage, years]);
        }
        return career;
      };
      const first = await check();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await resume();
      await playableHub();
      const second = await check();
      assert.deepEqual(first.xiIds, second.xiIds);
      assert.equal(first.budget, second.budget);
      await photo(returning ? 'return-resumed' : 'job-resumed');
      assert.deepEqual(errors, []);
      console.log(engine.name(), width, year, job, 'accepted, resumed and checked', players.length, 'contracts');
      return;
    }
    await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
    await click(button(new RegExp(year + '-' + String(year + 1).slice(-2))));
    await click(button(korea ? /South Korea/ : /England/));
    await click(button(korea ? /K League 1/ : /Premier League/));
    if (shortcut) {
      const build = button(/Build from scratch/);
      await build.waitFor();
      await page.waitForFunction(() => {
        const button = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Build from scratch'));
        const rect = button?.getBoundingClientRect();
        return rect && rect.top >= 0 && rect.bottom <= innerHeight;
      });
      await photo('shortcut');
      await click(build);
      await button('Start empty').waitFor();
      assert.equal(await button('Start empty').getAttribute('aria-pressed'), 'true');
      await page.waitForFunction(() => {
        const budget = document.querySelector('[aria-describedby="founding-funds-hint"]');
        const name = document.getElementById('custom-club-name');
        const footer = document.querySelector('[data-cm-custom] [data-game-rail-dock]');
        if (!budget || !name || !footer) return false;
        const bottom = footer.getBoundingClientRect().top;
        return [budget, name].every(node => {
          const box = node.getBoundingClientRect();
          return box.top >= 0 && box.bottom <= bottom;
        });
      });
      await photo('both-fields');
    } else {
      await click(button(/Create your own club/));
      await click(button('Start empty'));
    }
    if (process.argv.includes('--founder-england')) {
      const rules = page.locator('[data-founding-division]');
      if (year === 2026) assert.equal(await rules.count(), 0);
      else assert.match(await rules.innerText(), /bottom three.*Championship/);
    }
    await page.getByRole('textbox', { name: 'Club name' }).fill('Rowan Borough');
    const funds = page.getByRole('textbox', { name: 'Budget (£m)' });
    await funds.fill('0');
    assert.equal(await button('Next').isDisabled(), true);
    if (process.argv.includes('--budget') && !upgrade) {
      for (const entry of ['1', '7']) {
        await funds.fill(entry);
        assert.equal(await button('Next').isDisabled(), true);
      }
      const panel = page.locator('[data-cm-founding]');
      // The previous 2015 squad needed £8.3m. Keep the £8 warning and £9 start on that build.
      const spend = korea ? 33 : (year === 2015 && beforeFrance15) || year === 2020 ? 9 : 8;
      async function open(value) {
        await funds.fill(String(value));
        await click(button('Next'));
        await click(button('Build your squad'));
        await panel.waitFor();
        assert.equal(await save(), null);
      }
      if (spend > 8) {
        await open(8);
        await button('Edit budget').waitFor();
        assert.match(await panel.getByRole('alert').innerText(), korea ? /Try a budget of £33m/ : /Try a budget of £9m/);
        assert.equal(await panel.getByRole('button', { name: /^Sign / }).count(), 0);
        // Wait for the real reveal. A locator click can scroll a hidden card into view.
        await page.waitForFunction(() => {
          const card = document.querySelector('[data-cm-founding]');
          const heading = card?.querySelector('h2');
          const edit = card?.querySelector('button');
          if (!heading || !edit) return false;
          return [heading, edit].every(node => {
            const rect = node.getBoundingClientRect();
            return rect.top >= 0 && rect.bottom <= innerHeight
              && node.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2));
          });
        });
        await photo('budget-check');
        await click(button('Edit budget'));
        await funds.waitFor();
        assert.equal(await funds.inputValue(), '8');
        assert.equal(await page.getByRole('textbox', { name: 'Club name' }).inputValue(), 'Rowan Borough');
      }
      await open(spend);
      const sign = panel.getByRole('button', { name: /^Sign / }).first();
      const start = button('Start career');
      await click(button('Show budget picks'));
      if (korea) await panel.getByText(/Foreign players 0\/5/).waitFor();
      await photo('picks');
      await click(sign);
      await click(button('Squad (1)'));
      await click(button(/^Remove /));
      await button('Squad (0)').waitFor();
      assert.equal(await save(), null);
      await click(button('Show budget picks'));
      const names = [];
      for (let n = 0; n < 15; n++) {
        await sign.waitFor();
        assert.equal(await start.isDisabled(), true);
        names.push((await sign.getAttribute('aria-label')).slice(5));
        await click(sign);
        await button('Squad (' + (n + 1) + ')').waitFor();
        assert.equal(await save(), null);
      }
      if (korea) {
        await panel.getByText(/Foreign players 5\/5/).waitFor();
        await click(button('Squad (15)'));
        assert.equal(await panel.getByText(/· Local$/).count(), 10);
        assert.equal(await panel.getByText(/· Foreign$/).count(), 5);
        await photo('registered');
      }
      assert.equal(new Set(names).size, 15);
      assert.equal(await start.isEnabled(), true);
      const cover = await preview();
      await click(start);
      await playableHub();
      await page.waitForFunction(k => localStorage.getItem(k) !== null, key);
      const saved = await save();
      checkCover(cover, saved);
      assert.deepEqual(saved.squad.map(p => p.name), names);
      assert.equal(saved.squad.some(p => p.generated), false);
      assert.equal(saved.seasonSignings.length, 15);
      assert.equal(saved.budget, Math.round((spend - saved.seasonSignings.reduce((sum, p) => sum + p.fee, 0)) * 100) / 100);
      assert.ok(saved.budget >= 0 && saved.budget < 1);
      if (year === 2015) {
        assert.equal(saved.historicalRoster, beforeFrance15 ? 20150902 : fromEngland15 ? 20150903 : fromDarmstadt15 ? 20150904 : fromLasPalmas15 ? 20150905 : 20150906);
        assert.equal(saved.budget, beforeFrance15 ? 0.7 : 0.5);
      }
      assert.ok(saved.xiIds.every(Boolean));
      assert.equal(new Set(saved.xiIds).size, 11);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await click(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await playableHub();
      const held = await save();
      checkAcademySave(saved, held);
      assert.deepEqual(held.squad.map(p => p.name), names);
      assert.equal(held.sandbox, true);
      assert.equal(held.budget, saved.budget);
      assert.deepEqual(held.xiIds, saved.xiIds);
      assert.deepEqual(held.seasonSignings, saved.seasonSignings);
      assert.deepEqual(errors, []);
      console.log(engine.name(), width, year, 'budget', spend, 'refund, 15 signings, resumed with', held.budget);
      return;
    }
    if (shortcut) {
      await funds.fill('179');
      await click(button('Next'));
      await click(button('Build your squad'));
      await click(button(/Club setup/));
      await funds.waitFor();
      assert.equal(await funds.inputValue(), '179');
      assert.equal(await page.getByRole('textbox', { name: 'Club name' }).inputValue(), 'Rowan Borough');
      assert.equal(await save(), null);
    }
    if (openingBudget === 1000) {
      for (const value of ['7', '8.5', '-50', '1e2', '1001']) {
        await funds.fill(value);
        assert.equal(await button('Next').isDisabled(), true, value);
        assert.equal(await save(), null);
      }
    }
    await funds.fill(String(openingBudget));
    await photo('budget');
    if (openingBudget === 1000) {
      // Test the fixed control without letting a locator scroll it into view.
      const next = button('Next');
      assert.ok(await next.isEnabled());
      const [x, y] = await next.evaluate(el => {
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        return r.top >= 0 && r.bottom <= innerHeight && el.contains(document.elementFromPoint(x, y)) ? [x, y] : [];
      });
      assert.ok(Number.isFinite(x) && Number.isFinite(y));
      if (mobile) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
      console.log(engine.name(), width, 'rejected five invalid budgets and accepted 1000');
    } else await click(button('Next'));
    await button('Build your squad').waitFor();
    assert.equal(await page.getByText(/When do you take over/).count(), 0);
    if (!mobile) await page.getByRole('textbox', { name: 'Manager name' }).fill('Jo Moore');
    await click(button('Build your squad'));
    const panel = page.locator('[data-cm-founding]');
    await panel.waitFor();
    const sign = panel.getByRole('button', { name: /^Sign / }).first();
    const count = n => button('Squad (' + n + ')').waitFor();
    const start = panel.getByRole('button', { name: 'Start career', exact: true });
    await count(0);
    assert.equal(await start.isDisabled(), true);
    assert.equal(await save(), null);
    await photo('empty');
    const role = panel.getByRole('combobox', { name: 'Position' });
    if (year === 2010) {
      const search = panel.getByRole('searchbox');
      const spread = panel.getByRole('checkbox', { name: /Spread my budget/ });
      await role.selectOption('');
      await click(spread);
      await search.fill('Brescia');
      const more = panel.getByRole('button', { name: /^Show more/ });
      for (let pageNumber = 1; pageNumber <= (original ? 1 : 3); pageNumber++) await click(more);
      const total = original ? 8 : 27;
      // The search also matches Mark Bresciano at Lazio. Keep that name hit
      // separate from the exact club count.
      const cards = panel.getByRole('article');
      assert.equal(await cards.filter({ has: page.getByText(/· Brescia$/) }).count(), total);
      assert.equal(await cards.filter({ hasText: 'Mark Bresciano' }).count(), 1);
      assert.equal(await cards.count(), total + 1);
      assert.equal(await more.count(), 0);
      const leali = button('Sign Nicola Leali');
      assert.equal(await leali.count(), original ? 0 : 1);
      console.log(engine.name(), 'Brescia market offers', total);
      if (!beforeCesena && !original) {
        // Show more leaves the viewport near the last card. Use the actual
        // controls before filtering, then check the result without scrolling.
        await role.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await role.selectOption('RM');
        await click(search);
        await search.fill('Berardi');
        const card = cards.filter({ hasText: 'Gaetano Berardi' });
        assert.match(await card.innerText(), /Also plays .*RM/);
        const buy = button('Sign Gaetano Berardi');
        assert.ok(await buy.isEnabled());
        await page.waitForFunction(node => {
          const r = node.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight && node.contains(
            document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        }, await buy.elementHandle());
        await photo('secondary');
        if (!upgrade) {
          await role.selectOption('RW');
          await search.fill('Henderson');
          const winger = cards.filter({ hasText: 'Jordan Henderson' });
          assert.match(await winger.innerText(), /Also plays .*RW/);
          await click(button('Sign Jordan Henderson'));
          await count(1);
          await click(button('Squad (1)'));
          await click(button('Remove Jordan Henderson'));
          await count(0);
          assert.equal(await save(), null);
          console.log(engine.name(), 'Signed and removed Henderson from RW search');
          await search.fill('Boudebouz');
          const right = cards.filter({ hasText: 'Ryad Boudebouz' });
          assert.equal(await right.count(), 1);
          assert.match(await right.innerText(), /Sochaux/);
          assert.match(await right.innerText(), /Also plays .*RW/);
          await photo('sochaux-rw');
          await click(button('Sign Ryad Boudebouz'));
          await count(1);
          await click(button('Squad (1)'));
          await click(button('Remove Ryad Boudebouz'));
          await count(0);
          assert.equal(await save(), null);
          console.log(engine.name(), 'Signed and removed Boudebouz from RW search');
          await role.selectOption('RB');
          await search.fill('Lora');
          const rightBack = cards.filter({ hasText: 'Alberto Lora' });
          assert.match(await rightBack.innerText(), /Sporting Gijón/);
          assert.match(await rightBack.innerText(), /Also plays .*RB/);
          await click(button('Sign Alberto Lora'));
          await count(1);
          await click(button('Squad (1)'));
          await click(button('Remove Alberto Lora'));
          await count(0);
          assert.equal(await save(), null);
          console.log(engine.name(), 'Signed and removed Lora from RB search');
          await role.selectOption('RM');
          await search.fill('Isla');
          const mid = cards.filter({ hasText: 'Mauricio Isla' });
          assert.match(await mid.innerText(), /Udinese/);
          assert.match(await mid.innerText(), /Also plays .*RM/);
          await photo('isla');
          await click(button('Sign Mauricio Isla'));
          await count(1);
          await click(button('Squad (1)'));
          await click(button('Remove Mauricio Isla'));
          await count(0);
          assert.equal(await save(), null);
          console.log(engine.name(), 'Signed and removed Isla from RM search');
          await click(spread);
          await role.selectOption('GK');
          await search.fill('Yaya Toure');
          await click(button('Search all positions'));
          assert.equal(await role.inputValue(), '');
          await click(button('Show all prices'));
          assert.equal(await search.inputValue(), 'Yaya Toure');
          await role.selectOption('CAM');
          await search.fill('Yaya');
          const playmaker = cards.filter({ hasText: 'Yaya Touré' });
          assert.match(await playmaker.innerText(), /Manchester City/);
          assert.match(await playmaker.innerText(), /Also plays .*CAM/);
          assert.match(await playmaker.innerText(), /wants to stay at a bigger club/);
          assert.equal(await button('Sign Yaya Touré').count(), 0);
          await photo('toure');
          await role.selectOption('ST');
          await search.fill('Inzaghi');
          const veteran = cards.filter({ hasText: 'Filippo Inzaghi' });
          assert.match(await veteran.innerText(), /Won't retire after year one/);
          await photo('terms');
          await role.selectOption('LB');
          await search.fill('Seoane');
          const defender = cards.filter({ hasText: 'Diego Seoane' });
          assert.match(await defender.innerText(), /Deportivo La Coruña/);
          assert.match(await defender.innerText(), /Also plays .*LB/);
          await click(button('Sign Diego Seoane'));
          await count(1);
          await click(button('Squad (1)'));
          await click(button('Remove Diego Seoane'));
          await count(0);
          assert.equal(await save(), null);
          console.log(engine.name(), 'Checked the Touré refusal and signed and removed Seoane at LB');
        }
      }
      await search.fill('');
      await click(spread);
      await role.selectOption('next');
    }
    if (shortcut) {
      await panel.getByRole('searchbox').fill('no results here');
      await click(button(/^RM open,/));
      assert.equal(await panel.getByRole('searchbox').inputValue(), '');
      await sign.waitFor();
      assert.match(await sign.evaluate(el => el.closest('article').innerText), /R(M|W|WB) ·/);
      await click(sign);
      await count(1);
      assert.equal(await role.inputValue(), 'next');
      await click(button('Squad (1)'));
      await click(button(/^Remove /));
      await count(0);
      assert.equal(await save(), null);
    }
    await role.selectOption('ST');
    await sign.waitFor();
    await photo('filters');
    await role.selectOption('next');
    await click(sign);
    await count(1);
    await click(button('Squad (1)'));
    await click(button(/^Remove /));
    await count(0);
    assert.equal(await save(), null);
    const names = [];
    for (let n = 0; n < 15; n++) {
      await sign.waitFor();
      if (n === 4 && !mobile) {
        const first = await sign.evaluate(el => el.closest('article').innerText);
        assert.match(first, /LB ·/);
        await photo('leftback');
      }
      const name = (await sign.getAttribute('aria-label')).slice(5);
      names.push(name);
      await click(sign);
      await count(n + 1);
      assert.equal(await save(), null);
      if (n < 14) assert.equal(await start.isDisabled(), true);
    }
    assert.equal(await start.isEnabled(), true);
    await click(button('Squad (15)'));
    await photo('team');
    assert.equal(new Set(names).size, 15);
    const cover = await preview();
    await click(start);
    await playableHub();
    await page.waitForFunction(k => localStorage.getItem(k) !== null, key);
    const saved = await save();
    checkCover(cover, saved);
    assert.deepEqual(saved.squad.map(p => p.name), names);
    assert.equal(saved.squad.some(p => p.generated), false);
    assert.equal(saved.squad.filter(p => p.position === 'GK').length, 2);
    assert.equal(saved.startYear, year);
    const edition = saved.historicalRoster ?? saved.roster2020;
    if (year === 2026 || original) assert.equal(edition, undefined);
    else {
      assert.ok(Number.isSafeInteger(edition));
      if (year === 2015) assert.equal(edition, fromFrance15 ? 20150902 : fromEngland15 ? 20150903 : fromDarmstadt15 ? 20150904 : fromLasPalmas15 ? 20150905 : 20150906);
      if (year === 2010) assert.equal(edition, beforeCesena ? 20100903 : fromCesena ? 20100904 : fromPool ? 20100905 : fromSun ? 20100906 : fromSpain ? 20100907 : fromUdinese ? 20100908 : fromTransfers ? 20100909 : fromBologna ? 20100910 : fromBari ? 20100911 : fromGerman ? 20100912 : fromMainz ? 20100913 : fromSochaux ? 20100914 : fromToulouse ? 20100915 : 20100916);
    }
    assert.equal(saved.customClub.foundingRoster, edition);
    assert.equal(saved.eraMatchBoard, upgrade || year === 2026 ? undefined : 1);
    assert.equal(saved.clubName, 'Rowan Borough');
    if (!mobile) assert.equal(saved.manager.name, 'Jo Moore');
    assert.equal(saved.week, 0);
    assert.equal(saved.sandbox, true);
    assert.equal(saved.seasonSignings.length, 15);
    assert.equal(saved.budget, Math.round((openingBudget - saved.seasonSignings.reduce((sum, p) => sum + p.fee, 0)) * 100) / 100);
    assert.ok(saved.budget >= 0);
    assert.ok(saved.xiIds.every(Boolean));
    assert.equal(new Set(saved.xiIds).size, 11);
    const entry = () => page.locator('script[type="module"][src^="/assets/index-"]').first().getAttribute('src');
    const initial = await entry();
    await page.waitForLoadState('load');
    before = false;
    await page.reload({ waitUntil: 'domcontentloaded' });
    await click(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
    await playableHub();
    const held = await save();
    checkAcademySave(saved, held);
    assert.deepEqual(held.squad.map(p => p.name), names);
    assert.deepEqual(held.xiIds, saved.xiIds);
    assert.equal(held.customClub.foundingRoster, edition);
    assert.equal(held.eraMatchBoard, saved.eraMatchBoard);
    assert.equal(held.historicalRoster ?? held.roster2020, edition);
    assert.deepEqual(held.seasonSignings, saved.seasonSignings);
    if (upgrade) assert.notEqual(await entry(), initial);
    assert.equal(held.budget, saved.budget);
    assert.equal(held.sandbox, true);
    await photo('resumed');
    assert.deepEqual(errors, []);
    console.log(engine.name(), width, year, '15 signings, 11 starters, balance after resume', held.budget);
  } catch (e) {
    console.error('Failed', engine.name(), width, year, errors);
    console.error((await page.locator('body').innerText()).slice(0, 1300));
    if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'failed-' + engine.name() + '-' + width + '.png') });
    throw e;
  } finally {
    await context.close();
  }
}

try {
  if (returning) {
    await run(328, 554, '2005_premier2005_650');
    await run(1408, 791, '2020_premier2020_1000');
    await run(375, 700, '2026_kleague1_33');
  } else if (jobs) {
    await run(328, 554, '2005_seriea2005_650');
    await run(1408, 791, '2010_seriea2010_650');
    await run(375, 700, '2026_kleague1_33');
  } else if (process.argv.includes('--maximum')) {
    assert.ok(!upgrade && !process.argv.includes('--budget'));
    await run(1272, 588, 2026, true, 1000);
    await run(328, 554, 2015, true, 1000);
  } else if (beforeFrance15) {
    assert.ok(!upgrade && process.argv.includes('--budget'));
    await run(328, 554, 2015, true);
  } else if (korea) {
    assert.ok(!upgrade && process.argv.includes('--budget'));
    await run(375, 700, 2026, true);
    await run(1272, 588, 2026, true);
  } else {
    if (!upgrade) {
      await run(320, 568, 2026);
      await run(1300, 609, 2005);
      await run(1272, 588, 2026, true);
      await run(328, 554, 2015, true);
    }
    if (upgrade && (beforeEraBoard || fromFrance15 || fromEngland15 || fromDarmstadt15 || fromLasPalmas15)) await run(328, 554, 2015, true);
    await run(375, 700, 2010, true);
    await run(1366, 768, 2020);
  }
} finally {
  await browser.close();
}
