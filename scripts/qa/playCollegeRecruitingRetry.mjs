import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const site = new URL(process.env.BASE || 'http://127.0.0.1:' + (process.env.COLLEGE_RECRUIT_RETRY_PORT || '45459'));
assert(['http:', 'https:'].includes(site.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use loopback.');
const namesakes = process.argv.includes('--namesakes');
const fixture = await build({ stdin: { loader: 'ts', resolveDir: process.cwd(), contents: `
  import { initCfb, runCfbPostseason } from './src/lib/cfbDynasty';
  import { initCbb, poyRace, runMarch } from './src/lib/cbbDynasty';
  import { keyedRng } from './src/lib/keyedRng';

  const football = keyedRng('closing-season');
  const cfb = initCfb('ALA', football, { depth: true });
  Object.assign(cfb.teams.ALA, { wins: 8, losses: 4 });
  const post = runCfbPostseason(cfb, football);
  cfb.natties.push({ season: cfb.season, team: post.champion });

  const basketball = keyedRng('closing-season');
  const cbb = initCbb('DUKE', basketball, { depth: true });
  Object.assign(cbb.teams.DUKE, { wins: 16, losses: 4 });
  const result = runMarch(cbb, basketball);
  cbb.titles.push({ season: cbb.season, team: result.champion });

  const recap = { phase: 'recap', recruits: null, portal: null };
  export const saves = {
    cfb: JSON.stringify({ st: cfb, postseason: { ...post, heisman: [] }, ...recap }),
    cbb: JSON.stringify({ st: cbb, march: { result, poy: poyRace(cbb, basketball) }, ...recap }),
  };`
}, tsconfig: 'tsconfig.app.json', bundle: true, write: false, format: 'esm', platform: 'node' });
const { saves } = await import('data:text/javascript;base64,' + Buffer.from(fixture.outputFiles[0].text).toString('base64'));
assert.equal(JSON.parse(saves.cfb).postseason.bracket.length, 11);
assert.equal(JSON.parse(saves.cbb).march.result.champion, JSON.parse(saves.cbb).st.titles[0].team);
if (process.env.COLLEGE_RECRUIT_RETRY_FIXTURE_ONLY === '1') {
  console.log('Both dynasty recaps use their own engine-produced postseason.');
  process.exit(0);
}

const html = await readFile('dist/index.html', 'utf8');
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert.ok(entry);
const host = process.env.BASE ? null : spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', site.port],
  { windowsHide: true, stdio: 'ignore' });
const button = (page, name) => page.getByRole('button', { name, exact: true });
const failures = [];
let browser;
try {
  let served;
  for (let i = 0; i < 50 && served !== html; i++) {
    served = await fetch(new URL('/', site), { redirect: 'error' }).then(r => r.text()).catch(() => null);
    if (served !== html) await delay(150);
  }
  assert.ok(served === html, 'The loopback server must use the local build.');
  console.log('entry ' + entry);
  browser = await chromium.launch();
  for (const width of [390, 1280]) for (const [sport, recap] of Object.entries(saves)) {
    const route = '/' + sport + '-dynasty';
    const key = sport + '-dynasty-save-v1';
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: 'rules-gate-seen:' + route, value: '1' }, { name: key, value: recap },
      ] }] } });
    try {
      await context.route('**/*', request => new URL(request.request().url()).origin === site.origin ? request.continue() : request.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const raw = () => page.evaluate(name => localStorage.getItem(name), key);
      const cycle = async () => JSON.parse(await raw()).st.recruitingCycle;
      const run = () => button(page, 'Run recruiting week');
      const waitWeek = week => page.waitForFunction(({ key, week }) =>
        JSON.parse(localStorage.getItem(key)).st.recruitingCycle?.highSchool.week === week, { key, week });
      const record = (label, condition) => {
        if (!condition) failures.push(route + ' at ' + width + 'px: ' + label);
      };
      const contact = async recruit => {
        await button(page, 'Open ' + recruit.name).click();
        await button(page, 'Queue contact').click();
      };
      await page.goto(new URL(route, site).href, { waitUntil: 'domcontentloaded' });
      await button(page, 'Open full recruiting office').click();
      await waitWeek(0);
      const original = await raw();
      const { recruits, hoursPerWeek, nilLeft } = (await cycle()).highSchool;
      const [first, second] = recruits.filter(recruit => recruits.filter(other => other.name === recruit.name).length === 1);
      assert(first && second, 'The actual class must offer two recruits with distinct buttons.');
      const known = (stored, recruit) => stored.highSchool.recruits.find(p => p.id === recruit.id)?.known;
      if (namesakes) {
        const fixture = JSON.parse(original);
        fixture.st.recruitingCycle.highSchool.recruits.find(recruit => recruit.id === second.id).name = first.name;
        const held = JSON.stringify(fixture);
        await page.evaluate(({ key, held }) => localStorage.setItem(key, held), { key, held });
        await page.reload({ waitUntil: 'domcontentloaded' });
        await run().waitFor();
        assert.equal(await raw(), held);
        for (const [index, recruit] of [first, second].entries()) {
          const label = `${first.name}, ${recruit.pos}, ${recruit.stars} stars, prospect ${index + 1} of 2`;
          const open = button(page, 'Open ' + label);
          assert.equal(await open.count(), 1, 'Each namesake must have its own recruiting control.');
          await open.click();
          await button(page, 'Queue contact').click();
        }
        const firstLabel = `${first.name}, ${first.pos}, ${first.stars} stars, prospect 1 of 2`;
        await button(page, 'Remove Contact for ' + firstLabel).click();
        await run().click();
        await waitWeek(1);
        const settled = await cycle();
        assert.deepEqual([settled.lastWeek.spent, known(settled, first), known(settled, second)], [1, 0, 1]);
        assert.deepEqual(errors, []);
        console.log(route + ' at ' + width + 'px: distinct namesakes and exact contact ownership.');
        continue;
      }
      await contact(first);
      await page.evaluate(key => {
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name, bytes) {
          if (this === localStorage && name === key && !window.refusedRecruitingWeek) {
            window.refusedRecruitingWeek = bytes;
            throw new DOMException('Controlled recruiting quota refusal', 'QuotaExceededError');
          }
          return write.call(this, name, bytes);
        };
      }, key);
      await run().click();
      await page.getByText('The recruiting week could not be saved. Your plan is still queued.').waitFor();
      const prepared = await page.evaluate(() => window.refusedRecruitingWeek);
      assert.ok(await raw() === original, 'The refused source must remain byte exact.');
      assert.equal(JSON.parse(prepared).st.recruitingCycle.highSchool.week, 1);
      record('refused draft disallows editing', await button(page, 'Remove Contact for ' + first.name).isDisabled()
        && await button(page, 'Queue evaluation').isDisabled() && await run().isDisabled());
      await button(page, 'Retry save').click();
      await waitWeek(1);
      await page.getByRole('status', { name: 'Last recruiting week' }).getByText('Week 1 results · 1 hour used').waitFor();
      assert.ok(await raw() === prepared, 'The same prepared week must be retried.');
      assert.equal(known(await cycle(), first), 1);
      record('the accepted week restores full hours and clears its queue', (await page.getByRole('status', { name: 'Recruiting resources' }).textContent())
        .includes(hoursPerWeek + ' of ' + hoursPerWeek + ' hours left') && await page.getByRole('list', { name: 'Queued actions' }).count() === 0);
      await run().click();
      await waitWeek(2);
      const empty = await cycle();
      record('the empty next week spends no hours and learns no second priority', empty.lastWeek.spent === 0
        && known(empty, first) === 1 && empty.highSchool.nilLeft === nilLeft);
      await contact(second);
      await run().click();
      await waitWeek(3);
      const followup = await cycle();
      assert.equal(known(followup, second), 1);
      assert.equal(followup.lastWeek.spent, 1);
      assert.deepEqual(errors, []);
      console.log(route + ' at ' + width + 'px: exact quota refusal and retry, spent hours by week 1/' + empty.lastWeek.spent + '/1.');
    } finally {
      await context.close();
    }
  }
  assert.deepEqual(failures, [], failures.join('\n'));
} finally {
  try { await browser?.close(); } finally { host?.kill(); }
}
