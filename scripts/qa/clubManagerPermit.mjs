// Check a loopback build. Run with PORT and optionally --webkit, SHOTS.
// Each temporary context gets one fresh career. No production requests.
import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export { ASCOLI_2005 } from './src/data/clubManagerAscoli2005';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const { cm, ASCOLI_2005, keyedRng, turnOnNoSack } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const key = cm.SAVE_KEY;
await cm.ensureAllEraRosters();
const fixtures = [];
for (const club of ['Arsenal', 'Ascoli', 'Udinese']) {
  Math.random = keyedRng('work permits');
  const england = club === 'Arsenal';
  let state = turnOnNoSack(cm.startCareer(club, england ? 'now' : 'era2005', undefined, undefined, undefined, undefined,
    england ? { latestRosters: true } : { historicalMatchdayCover: 1, historicalTransferCover: 1, inSeasonRatings: true, historicalRoster: ASCOLI_2005 }));
  const save = () => {
    const value = JSON.stringify(state);
    assert.ok(cm.loadCareer(value));
    fixtures.push([club, cm.historicalWorkPermit(state), value]);
  };
  save();
  if (england) continue;
  for (let n = 0; n < 40; n++) {
    const prev = cm.historicalWorkPermit(state);
    const next = cm.playNextEntry(state, { skipHalftime: true });
    assert.ok(!next.blocked);
    state = next.state;
    const now = cm.historicalWorkPermit(state);
    if (now?.pending !== prev?.pending) save();
    if (!now) break;
  }
}
assert.equal(fixtures.length, 7);
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [width, height] of [[320, 568], [1300, 609]]) {
    for (const [club, permit, save] of fixtures) {
      const touch = width === 320;
      const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', hasTouch: touch, isMobile: touch });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await context.route('**/*', request => new URL(request.request().url()).origin === origin && request.request().method() === 'GET'
        ? request.continue() : request.abort());
      await context.addInitScript(({ key, save, origin }) => {
        if (window !== window.top || location.origin !== origin || sessionStorage.getItem('seeded')) return;
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('cookie-consent', 'essential');
        localStorage.setItem(key, save);
      }, { key, save, origin });
      const press = locator => touch ? locator.tap() : locator.click();
      const button = name => page.getByRole('button', { name });
      const tab = name => page.getByRole('tab', { name, exact: true });
      const read = () => page.evaluate(key => localStorage.getItem(key), key);
      const check = async (el, name) => {
        await el.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
        assert.ok(await el.evaluate(node => node.scrollWidth <= node.clientWidth + 1
          && document.documentElement.scrollWidth <= innerWidth + 1
          && node.getBoundingClientRect().left >= 0 && node.getBoundingClientRect().right <= innerWidth + 1));
        if (process.env.SHOTS) await page.screenshot({ scale: 'css', path: join(process.env.SHOTS, [name, engine.name(), width].join('-') + '.png') });
      };
      try {
        await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
        await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
        await press(tab('Market'));
        if (club !== 'Arsenal') {
          const region = page.getByRole('region', { name: 'Loan permit' });
          const verify = async screen => {
            if (!permit) return assert.equal(await region.count(), 0);
            const text = await region.innerText();
            assert.match(text, permit.pending ? /Neither club can pick/ : /Work permit cleared/);
            assert.match(text, /15 Oct.+4 Jan/s);
            assert.equal(text.includes('One squad place'), permit.held);
            await check(region, [club, screen, permit.pending ? 'pending' : 'cleared'].join('-'));
          };
          await verify('market');
          assert.equal(await button('Check work permit').count(), 0);
          await press(tab('Squad'));
          await press(button(/Contracts · Renew/));
          await button(/^Contract calendar/).waitFor();
          await verify('contracts');
          console.log(engine.name(), width, club, permit?.day ?? 'returned', 'Market and Contracts');
        } else {
          const search = page.getByLabel('Search player or club', { exact: true });
          await search.fill('Liverpool');
          const board = page.locator('[data-cm-permit]');
          const field = label => board.getByLabel(label);
          await press(button('Check work permit'));
          const old = await read();
          await field('Work status to check').selectOption('2');
          assert.match(await board.innerText(), /No fresh endorsement/);
          assert.equal(await field('Current club’s league').inputValue(), '1');
          await check(field('Work status to check'), 'english-loan');
          const routes = board.locator('[data-permit-routes]');
          const places = routes.locator('[data-permit-places]');
          await press(routes.locator('summary'));
          await field(/Borrowing a player/).check();
          await field('Weighted EQP minutes').fill('25');
          await field('ESC places in use').selectOption('4');
          assert.match(await places.innerText(), /0 free out of 2.+3 in use/);
          assert.match(await places.innerText(), /Existing players keep/);
          await check(places, 'existing-loans');
          await field(/Senior bonus/).check();
          await field(/Youth bonus/).check();
          assert.match(await places.innerText(), /this loan would leave 0/);
          await check(places, 'loan-bonus');
          await field('Weighted EQP minutes').fill('30.5');
          assert.doesNotMatch(await places.innerText(), /loan would leave/);
          assert.equal(await field('Weighted EQP minutes').getAttribute('aria-invalid'), 'true');
          assert.equal(await read(), old);
          await search.fill('Barcelona');
          await page.waitForFunction(() => document.querySelector('[data-cm-permit] select')?.selectedOptions[0].textContent.includes('Barcelona'));
          assert.equal(await field('Work status to check').inputValue(), '0');
          await field('Work status to check').selectOption('2');
          assert.match(await board.innerText(), /overseas loan/);
          await press(routes.locator('summary'));
          assert.equal(await field(/Borrowing a player/).count(), 0);
          assert.equal(await field('Birth year').inputValue(), '0');
          await field('Birth year').selectOption('1');
          assert.match(await routes.innerText(), /misses the 1 January 2003 cutoff/);
          await field('Birth year').selectOption('2');
          assert.equal(await field('Weighted EQP minutes').inputValue(), '');
          assert.equal(await field('ESC places in use').inputValue(), '0');
          assert.equal(await field(/Senior bonus/).isChecked(), false);
          await field('Qualifying match type').selectOption('2');
          await field('Appearances in that group').selectOption('2');
          await field('FA average world ranking').selectOption('5');
          assert.match(await routes.innerText(), /needs five appearances/);
          await field('FA average world ranking').selectOption('4');
          assert.match(await routes.innerText(), /meets this match minimum/);
          assert.doesNotMatch(await routes.innerText(), /Youth panel/);
          await field('Birth year').selectOption('3');
          await field(/Made a league/).check();
          assert.match(await routes.innerText(), /Youth panel/);
          assert.match(await routes.innerText(), /Exceptions panel/);
          await check(routes.getByText(/show what held him back/), 'exceptions-panel');
          await check(routes.getByText(/meets this match minimum/), 'youth-review');
          await field(/Made a league/).uncheck();
          await field('FA average world ranking').selectOption('0');
          assert.equal(await read(), old);
          console.log(engine.name(), width, club, 'ESC loan cap, both bonuses, player reset, match thresholds, two panel paths, no write');
          await field('League minutes played').fill('29.5');
          await field(/Made a league/).check();
          const score = board.getByRole('status');
          assert.match(await score.innerText(), /18 points/);
          assert.equal(await routes.count(), 0);
          await check(score, 'points');
          await press(button('Split league minutes by club'));
          const group = (i, name) => board.getByRole('group', { name: 'Club ' + i, exact: true })
            .getByRole(name === 'League' ? 'combobox' : 'textbox', { name, exact: true });
          await field('Current club’s league').selectOption('5');
          await field(/On loan and played/).selectOption('1');
          assert.match(await score.innerText(), /Finish the league/);
          for (const [i, band, days, played, available] of [[1, '4', '100', '450', '900'], [2, '2', '250', '180', '300']]) {
            await group(i, 'League').selectOption(band);
            await group(i, 'Days').fill(days);
            await group(i, 'Played').fill(played);
            await group(i, 'Available').fill(available);
          }
          await field('Days without a club').fill('15');
          assert.match(await board.innerText(), /55% of available league minutes/);
          assert.match(await score.innerText(), /18 points/);
          await check(board.getByText(/55% of available league minutes/), 'weighted-league');
          await press(board.locator('summary'));
          await press(button('Split continental minutes by club'));
          const cups = board.locator('details');
          const one = cups.getByRole('group', { name: 'Club 1' });
          await one.getByRole('combobox', { name: 'Cup', exact: true }).selectOption('2');
          await one.getByLabel('Days').fill('100');
          await one.getByLabel('Played').fill('72');
          await one.getByLabel('Available').fill('90');
          await cups.getByRole('group', { name: 'Club 2' }).getByLabel('Days').fill('200');
          await cups.getByLabel('Days without a club').fill('65');
          assert.match(await score.innerText(), /22 points/);
          assert.match(await board.innerText(), /80% of available continental minutes/);
          await check(cups.getByText(/80% of available continental minutes/), 'weighted-cup');
          assert.ok(await cups.locator('fieldset select').evaluateAll(selects => {
            const context = document.createElement('canvas').getContext('2d');
            return selects.length === 2 && selects.every(el => {
              const css = getComputedStyle(el);
              context.font = [css.fontWeight, css.fontSize, css.fontFamily].join(' ');
              const width = el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
              return [...el.options].every(option => context.measureText(option.text).width <= width);
            });
          }), 'All cup choices must fit beside the dropdown arrow');
          await one.getByLabel('Played').fill('91');
          assert.match(await score.innerText(), /Finish the continental/);
          await press(button('Use one continental percentage'));
          await press(button('Use one league percentage'));
          await field(/On loan and played/).selectOption('0');
          await field('Current club’s league').selectOption('1');
          assert.match(await score.innerText(), /18 points/);
          console.log(engine.name(), width, club, 'weighted league 55%, one cup 80%, on-loan parent and invalidation');
          await field('FA average world ranking').selectOption('1');
          await field('Senior international games').fill('30');
          assert.match(await score.innerText(), /Auto pass/);
          assert.ok(await board.locator('select').evaluateAll(list => list.every(el => getComputedStyle(el).appearance === 'none')));
          assert.equal(await read(), old);
          await press(button(/^Free agents [(]/));
          await press(button('Check work permit'));
          await field('Work status to check').selectOption('2');
          assert.equal(await field('Current club’s league').inputValue(), '0');
          assert.match(await score.innerText(), /0 points/);
          await check(board, 'free-agent');
          console.log(engine.name(), width, club, 'domestic loan, overseas move, 18 points, automatic pass, blank free agent, no write');
        }
        assert.deepEqual(errors, []);
      } catch (error) {
        console.error((await page.locator('[data-cm-permit]').first().ariaSnapshot()).slice(-2600));
        throw error;
      } finally { await context.close(); }
    }
  }
} finally { await browser.close(); }
