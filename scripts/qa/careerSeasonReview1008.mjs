/* Built-route season review with offline saved fixtures and real input.
   CAREER_SEASON_REVIEW_SUPPORT_ONLY=1 checks support in season reports.
   CAREER_SEASON_REVIEW_CHAMPION_ONLY=1 checks the saved champion and its archive controls. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SUPPORT_ONLY = process.env.CAREER_SEASON_REVIEW_SUPPORT_ONLY === '1';
const CHAMPION_ONLY = process.env.CAREER_SEASON_REVIEW_CHAMPION_ONLY === '1';
assert(!(SUPPORT_ONLY && CHAMPION_ONLY), 'Choose one scoped season review arm.');
const SCOPED = SUPPORT_ONLY || CHAMPION_ONLY;
const fontLinks = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<link\s+href="(https:\/\/fonts\.googleapis\.com\/[^\"]+)"\s+rel="stylesheet"/g)].map(match => new URL(match[1]).href);
if (!SCOPED) assert.equal(fontLinks.length, 1, 'Native fonts bind the actual template stylesheet');
const isFontStylesheet = request => request.method() === 'GET' && fontLinks.includes(new URL(request.url()).href);
const isFontRead = (request, assets) => {
  const url = new URL(request.url());
  return isFontStylesheet(request) || (request.method() === 'GET' && request.resourceType() === 'font' && assets.has(url.href));
};
const OUT = path.resolve(process.env.CAREER_SEASON_REVIEW_NATIVE_ARTIFACTS || path.join(ROOT, 'career-season-review-artifacts/native'));
fs.mkdirSync(OUT, { recursive: true });
assert(fs.existsSync(path.join(ROOT, 'dist/index.html')), 'Build dist before the native review walk');
const bundle = path.join(OUT, 'fixtures.cjs');
await build({
  entryPoints: [path.join(ROOT, 'src/test/fixtures/careerSeasonReview1008.ts')], outfile: bundle,
  bundle: true, platform: 'node', format: 'cjs', logLevel: 'silent', alias: { '@': path.join(ROOT, 'src') },
  plugins: [{ name: 'inert-browser-client', setup(b) {
    b.onResolve({ filter: /integrations\/supabase\/client(?:\.ts)?$/ }, () => ({ path: 'supabase-client', namespace: 'offline' }));
    b.onLoad({ filter: /.*/, namespace: 'offline' }, () => ({ loader: 'js', contents:
      "export const SUPABASE_URL='http://offline.invalid'; export const SUPABASE_PUBLISHABLE_KEY='offline'; export const supabase=new Proxy({}, {get(){throw new Error('Native fixture cannot use transport');}});" }));
  } }],
});
const { classicFinalFixtures, makeClassicFinal, reviewFixtures, reviewSports, makeReviewCareer, reviewSave } = createRequire(import.meta.url)(bundle);
const profiles = SCOPED ? [
  { width: 390, height: 844, input: 'touch', theme: 'light', reduced: true, positions: ['PG', 'QB', 'CF', 'G'] },
  { width: 1280, height: 720, input: 'keyboard', theme: 'dark', reduced: true, positions: ['PG', 'QB', 'CF', 'G'] },
] : [
  { width: 320, height: 780, input: 'touch', theme: 'dark', reduced: true, positions: ['PG', 'QB', 'CF', 'G'] },
  { width: 390, height: 844, input: 'touch', theme: 'light', reduced: false, positions: ['PG', 'EDGE', 'CF', 'D'] },
  { width: 1280, height: 720, input: 'mouse', theme: 'dark', reduced: false, positions: ['PG', 'QB', 'RP', 'C'] },
  { width: 1280, height: 720, input: 'keyboard', theme: 'light', reduced: true, positions: ['PG', 'EDGE', 'SP', 'G'] },
];
const report = { started: new Date().toISOString(), cases: [], controls: [] };
const saveReport = () => fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
const port = await new Promise((resolve, reject) => {
  const probe = createServer(); probe.once('error', reject);
  probe.listen(0, '127.0.0.1', () => { const chosen = probe.address().port; probe.close(error => error ? reject(error) : resolve(chosen)); });
});
const BASE = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let serverLog = '', browser;
server.stdout.on('data', data => { serverLog += data; });
server.stderr.on('data', data => { serverLog += data; });
const ready = new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Owned server did not start within 15 seconds')), 15000);
  server.once('error', error => { clearTimeout(timer); reject(error); });
  server.once('exit', code => { clearTimeout(timer); reject(new Error(`Owned server exited ${code}: ${serverLog}`)); });
  server.stdout.on('data', data => { if (String(data).includes('host-like server:')) { clearTimeout(timer); resolve(); } });
});
async function settle(page) {
  await page.evaluate(() => new Promise(resolve => {
    let last = scrollY, stable = 0, frames = 0;
    const next = () => { stable = Math.abs(scrollY - last) < .1 ? stable + 1 : 0; last = scrollY;
      if (++frames >= 100 || stable >= 10) resolve(); else requestAnimationFrame(next); };
    requestAnimationFrame(next);
  }));
}
async function loadedFonts(page) {
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    const faces = [];
    for (const family of ['Inter', 'Space Grotesk']) for (const weight of [400, 500, 600, 700]) {
      const matches = await document.fonts.load(`${weight} 16px "${family}"`, 'Career season');
      faces.push({ family, weight, faces: matches.length, loaded: matches.length > 0 && matches.every(face => face.status === 'loaded') });
    }
    return faces;
  });
  assert(loaded.every(font => font.loaded), 'Actual Inter and Space Grotesk faces load before native geometry');
  return loaded;
}
async function activate(locator, input, minimum = 44) {
  await locator.waitFor({ state: 'visible' });
  const box = await locator.boundingBox();
  assert(box && box.width >= minimum && box.height >= minimum, `Small review control: ${JSON.stringify(box)}`);
  if (input === 'touch') await locator.tap();
  else if (input === 'mouse') await locator.click();
  else { await locator.focus(); await locator.press('Enter'); }
}
async function chooseSeason(locator, value, input) {
  const box = await locator.boundingBox();
  assert(box && box.width >= 44 && box.height >= 44, `Small comparison selector: ${JSON.stringify(box)}`);
  if (input === 'keyboard') {
    await locator.focus();
    const indices = await locator.evaluate((el, target) => ({ selected: el.selectedIndex, target: [...el.options].findIndex(option => option.value === target) }), value);
    assert(indices.target >= 0, 'Comparison target is a native option');
    const distance = indices.target - indices.selected;
    for (let step = 0; step < Math.abs(distance); step++) await locator.press(distance > 0 ? 'ArrowDown' : 'ArrowUp');
    assert.equal(await locator.evaluate(el => el === document.activeElement), true, 'Native selection keeps keyboard focus');
  } else await locator.selectOption(value);
  assert.equal(await locator.inputValue(), value, 'Native selection changes the saved season index');
}
async function measure(page) {
  return page.evaluate(() => {
    const rect = el => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height, text: el.textContent }; };
    const comparison = document.querySelector('[data-career-season-comparison]');
    const highs = document.querySelector('[data-career-season-highs]');
    const area = highs || comparison || document.querySelector('[data-career-season-review]');
    return { scrollY, innerWidth, innerHeight, scrollWidth: document.documentElement.scrollWidth,
      back: rect(area?.querySelector('button')), heading: rect(area?.querySelector('h2')),
      detail: rect(area?.querySelector('[data-season-review]')),
      stats: [...(area?.querySelectorAll('[data-season-stat]') || [])].map(rect),
      overview: [...(area?.querySelectorAll('[data-season-ovr], [data-season-games], [data-season-age], [data-season-pay], [data-season-result], [data-season-awards]') || [])].map(rect),
      comparison: !!comparison,
      highs: !!highs,
      highValues: [...(highs?.querySelectorAll('[data-season-highs-value], h3') || [])].map(rect),
      comparisonRows: [...(area?.querySelectorAll('[data-season-compare-stat]') || [])].map(el => ({
        label: el.getAttribute('data-season-compare-stat'), ...rect(el),
        cells: [...el.querySelectorAll('[data-compare-first], [data-compare-second], [data-compare-delta]')].map(rect),
      })),
      controls: [...(area?.querySelectorAll('button, select') || [])].map(rect),
      focus: document.activeElement?.getAttribute('data-season-tile') ?? document.activeElement?.getAttribute('data-season-tab') ?? document.activeElement?.textContent,
    };
  });
}
function checkGeometry(m, viewport, stage) {
  assert(m.scrollWidth <= viewport.width + 2, `${stage}: horizontal overflow against configured viewport ${m.scrollWidth}/${viewport.width}`);
  const visible = r => r && r.height > 0 && r.top >= -2 && r.bottom <= viewport.height + 2 && r.left >= -2 && r.right <= viewport.width + 2;
  assert(visible(m.back), `${stage}: Back action clipped: ${JSON.stringify(m.back)}`);
  assert(visible(m.heading), `${stage}: season context clipped: ${JSON.stringify(m.heading)}`);
  for (const r of [...m.overview, ...m.stats]) assert(visible(r), `${stage}: saved value clipped: ${JSON.stringify(r)}`);
  for (const r of m.highValues) assert(visible(r), `${stage}: season high clipped: ${JSON.stringify(r)}`);
  for (const r of m.comparisonRows) {
    assert.equal(r.cells.length, 3, `${stage}: each comparison row has two saved values and a change`);
    for (const cell of [r, ...r.cells]) assert(visible(cell), `${stage}: comparison value clipped: ${JSON.stringify(cell)}`);
  }
  for (const r of m.controls) {
    assert(r.width >= 44 && r.height >= 44, `${stage}: undersized review action ${JSON.stringify(r)}`);
    if (m.comparison || m.highs) assert(visible(r), `${stage}: saved-season action clipped: ${JSON.stringify(r)}`);
  }
}
async function stats(page) {
  return page.locator('[data-season-stat]').evaluateAll(elements => Object.fromEntries(elements.map(el => [el.getAttribute('data-season-stat'), el.querySelector('dd')?.textContent])));
}
async function comparisonStats(page) {
  return page.locator('[data-season-compare-stat]').evaluateAll(elements => Object.fromEntries(elements.map(el => [el.getAttribute('data-season-compare-stat'),
    ['first', 'second', 'delta'].map(side => el.querySelector(`[data-compare-${side}]`)?.textContent)])));
}
const protectedState = page => page.evaluate(() => ({ storage: Object.fromEntries(Object.keys(localStorage).sort().map(key => [key, localStorage.getItem(key)])), draws: window.__reviewDraws, writes: [...window.__reviewWrites] }));

async function supportLine(page, scope, gain) {
  const report = scope.getByRole('region', { name: 'Rating through the season' });
  if (gain !== undefined) await report.waitFor();
  const label = report.getByText('Yearly support', { exact: true });
  if (gain > 0) {
    assert(await label.isVisible(), 'The saved yearly support attribution is visible');
    assert(await report.getByText(`+${gain} OVR`, { exact: true }).isVisible(), 'The displayed gain agrees with the saved rating');
  } else assert.equal(await label.count(), 0, 'Zero or absent support does not produce a gain label');
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
}

async function reopenSupportYear(page, input, sport, bytes, year, gain) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  const opener = page.getByRole('button', { name: /Career Log/ });
  await opener.waitFor();
  const before = await protectedState(page);
  assert.equal(before.storage[sport.saveKey], bytes);
  await activate(opener, input);
  await activate(page.getByRole('button', { name: `Review ${year} season` }), input);
  const selected = page.locator('[data-season-review]');
  await selected.waitFor();
  await supportLine(page, selected, gain);
  assert.deepEqual(await protectedState(page), before, 'Archived support reads preserve storage, draws and writes');
}

try {
  await ready;
  browser = await chromium.launch({ headless: true });
  for (const profile of profiles) for (const [sportIndex, slug] of ['nba', 'nfl', 'mlb', 'nhl'].entries()) {
    const fixture = reviewFixtures.find(f => f.slug === slug && f.pos === profile.positions[sportIndex]);
    const sport = reviewSports[slug];
    const finalFixture = CHAMPION_ONLY ? classicFinalFixtures.find(f => f.slug === slug) : null;
    const final = finalFixture ? makeClassicFinal(finalFixture) : null;
    const career = final?.career ?? makeReviewCareer(fixture);
    if (SUPPORT_ONLY) Object.assign(career, {
      age: 22, ovr: 76, pot: 90, health: 100, seasons: [], rival: undefined,
      purchased: slug === 'nfl' ? ['speed_coach'] : ['shot_doctor', 'film_room'],
    });
    const bytes = reviewSave(career);
    const id = `${slug}-${fixture.pos}-${profile.width}-${profile.input}-${profile.theme}${profile.reduced ? '-reduced' : ''}`;
    const result = { id, route: `/${sport.gameSlug}`, viewport: { width: profile.width, height: profile.height }, steps: [], screenshots: [], pageErrors: [], consoleErrors: [], localFailures: [], fontFailures: [], fontRequests: [], scoreWrites: [], eventSetupWrites: [], outbound: [] };
    let playingEventSeason = false;
    const fontAssets = new Set();
    report.cases.push(result);
    const context = await browser.newContext({ viewport: result.viewport, isMobile: profile.input === 'touch', hasTouch: profile.input === 'touch', deviceScaleFactor: 1,
      reducedMotion: profile.reduced ? 'reduce' : 'no-preference', colorScheme: profile.theme, serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: BASE, localStorage: [
        { name: sport.saveKey, value: bytes }, { name: 'cookie-consent', value: 'essential' }, { name: 'dukb-theme', value: profile.theme },
        { name: `rules-gate-seen:${result.route}`, value: '1' },
        ...(CHAMPION_ONLY && slug === 'nba' ? [{ name: 'seasonCentre:help:nba', value: '1' }] : []),
        { name: 'review-unrelated-save', value: '{"keep":"exact bytes"}' },
      ] }] },
    });
    await context.addInitScript(() => {
      window.__reviewDraws = 0; window.__reviewWrites = [];
      const random = Math.random; Math.random = () => { window.__reviewDraws++; return random(); };
      for (const method of ['setItem', 'removeItem', 'clear']) {
        const original = Storage.prototype[method];
        Storage.prototype[method] = function (...args) { if (this === localStorage) window.__reviewWrites.push({ method, args }); return original.apply(this, args); };
      }
    });
    await context.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin === BASE) return route.continue();
      result.outbound.push({ method: request.method(), path: url.pathname });
      if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method()) && /completions|user_game_scores|user_best_scores|record_auth_completion/.test(url.pathname)) {
        const write = { method: request.method(), path: url.pathname };
        if (playingEventSeason) result.eventSetupWrites.push({ ...write, body: request.postDataJSON() });
        else result.scoreWrites.push(write);
      }
      if (!SCOPED && isFontRead(request, fontAssets)) {
        result.fontRequests.push(request.url());
        try {
          const response = await route.fetch({ maxRedirects: 0 });
          assert(response.status() >= 200 && response.status() < 300, 'Actual font requests must succeed without redirects');
          if (isFontStylesheet(request)) {
            const css = await response.text();
            const declared = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/url\(\s*(['"]?)(https:\/\/[^)'"\s]+)\1\s*\)/g)].map(match => new URL(match[2]));
            assert(declared.length > 0, 'The actual template stylesheet declares font assets');
            for (const asset of declared) {
              assert.equal(asset.origin, 'https://fonts.gstatic.com', 'Only the actual stylesheet font host is allowed');
              fontAssets.add(asset.href);
            }
            result.fontAssets = [...fontAssets];
            return route.fulfill({ response, body: css });
          }
          return route.fulfill({ response });
        } catch (error) {
          result.fontFailures.push(`${request.url()}: ${error.message}`);
          return route.abort('blockedbyclient');
        }
      }
      const type = request.resourceType();
      if (!SCOPED && type === 'font') {
        result.fontFailures.push(`Font URL is not declared by the actual template stylesheet: ${request.url()}`);
        return route.abort('blockedbyclient');
      }
      return route.fulfill({ status: 200, contentType: type === 'stylesheet' ? 'text/css' : 'application/json', body: type === 'stylesheet' ? '' : '[]' });
    });
    await context.routeWebSocket('**/*', socket => socket.close());
    const page = await context.newPage(); page.setDefaultTimeout(15000);
    page.on('pageerror', error => result.pageErrors.push(String(error)));
    page.on('console', message => { if (message.type() === 'error') result.consoleErrors.push(message.text()); });
    page.on('requestfailed', request => {
      if (request.url().startsWith(BASE)) result.localFailures.push(`${request.url()}: ${request.failure()?.errorText}`);
      if (request.resourceType() === 'font' || isFontStylesheet(request)) result.fontFailures.push(`${request.url()}: ${request.failure()?.errorText}`);
    });
    page.on('response', response => {
      if (response.url().startsWith(BASE) && response.status() >= 400) result.localFailures.push(`${response.status()} ${response.url()}`);
      if ((response.request().resourceType() === 'font' || isFontStylesheet(response.request())) && response.status() >= 400) result.fontFailures.push(`${response.status()} ${response.url()}`);
    });
    const inspect = async stage => {
      const fonts = await loadedFonts(page);
      await settle(page);
      const m = await measure(page); result.steps.push({ stage, ...m, fonts });
      const file = `${id}-${stage}.png`; await page.screenshot({ path: path.join(OUT, file), animations: 'disabled' }); result.screenshots.push(file);
      fs.writeFileSync(path.join(OUT, `${id}-${stage}-layout.json`), JSON.stringify(m, null, 2));
      checkGeometry(m, result.viewport, stage);
      return m;
    };
    const button = name => page.getByRole('button', { name, exact: true });
    const unchanged = async (before, stage) => {
      const after = await protectedState(page);
      assert.deepEqual(after, before, `${stage}: review changed storage, RNG consumption, or write calls`);
      assert.equal(after.storage[sport.saveKey], bytes, `${stage}: career bytes changed`);
      assert.deepEqual(result.scoreWrites, [], `${stage}: completion transport attempted`);
    };
    try {
      await page.goto(`${BASE}${result.route}`, { waitUntil: 'domcontentloaded' });
      if (final) {
        const { line } = final;
        assert.equal(line.teamResult, finalFixture.result);
        assert.equal(line.team, finalFixture.club);
        assert.equal(line.championTeam, finalFixture.champion);
        assert.notEqual(line.championTeam, line.team);
        const champion = sport.teamLabelOf(line.championTeam, career.eraId);
        const saved = JSON.parse(bytes);
        const altered = saved.c.seasons[0];
        altered.championTeam = altered.team;
        const contradiction = JSON.stringify(saved);
        assert.notEqual(contradiction, bytes);
        delete altered.championTeam;
        const missing = JSON.stringify(saved);
        assert.notEqual(missing, bytes);
        assert.notEqual(missing, contradiction);
        const cases = [
          { mode: 'recorded', raw: bytes }, { mode: 'losing club', raw: contradiction }, { mode: 'earlier save', raw: missing },
        ];
        if (finalFixture.firstOpponent) {
          altered.championTeam = finalFixture.firstOpponent;
          const sameConference = JSON.stringify(saved);
          assert.notEqual(sameConference, bytes);
          assert.notEqual(sameConference, missing);
          cases.push({ mode: 'same conference', raw: sameConference });
        }
        for (const { mode, raw } of cases) {
          if (mode !== 'recorded') {
            await page.evaluate(([key, value]) => localStorage.setItem(key, value), [sport.saveKey, raw]);
            await page.reload({ waitUntil: 'domcontentloaded' });
          }
          const opener = page.getByRole('button', { name: /Career Log/ });
          await opener.waitFor();
          const before = await protectedState(page);
          assert.equal(before.storage[sport.saveKey], raw);
          await activate(opener, profile.input);
          await activate(button(`Review ${line.year} season`), profile.input);
          const selected = page.locator('[data-season-review]');
          await selected.waitFor();
          assert.equal(await selected.locator('[data-season-result]').innerText(), line.teamResult);
          const lineOfChampion = selected.getByText(/^Simulated .* champion:/i);
          if (mode === 'recorded') assert.equal(await lineOfChampion.innerText(), `Simulated ${finalFixture.title} champion: ${champion}`);
          else assert.equal(await lineOfChampion.count(), 0, `${mode} must not supply a champion`);

          if (slug === 'nba' && mode !== 'earlier save') {
            await activate(button('Regular season'), profile.input);
            await activate(button('Watch reconstructed games'), profile.input);
            await activate(page.getByRole('button', { name: /Straight to the season review/ }), profile.input);
            const rounds = page.locator('[data-playoff-path] [data-playoff-round]');
            const decisive = rounds.last();
            await decisive.waitFor();
            const firstOpponent = sport.teamLabelOf(finalFixture.firstOpponent, career.eraId);
            assert((await rounds.first().innerText()).includes(firstOpponent), `${mode} changed the first playoff opponent`);
            assert.equal(await decisive.getAttribute('data-playoff-round'), 'L');
            const opponent = mode === 'recorded' ? 'the ' + champion : 'another team';
            assert((await decisive.innerText()).includes('lost to ' + opponent));
          }
          assert.deepEqual(await protectedState(page), before, `${mode}: the review must keep the save, draws and writes exact`);
        }
        assert.deepEqual(result.scoreWrites, []);
        assert.deepEqual(result.pageErrors, []);
        assert.deepEqual(result.localFailures, []);
        result.champion = { year: line.year, team: line.team, recorded: line.championTeam, losingClubAndMissingControls: true };
        result.passed = true;
        console.log(`${id}: kept the recorded final and champion, suppressed the losing-club and absent-field controls, and held exact save bytes.`);
        continue;
      }
      if (SUPPORT_ONLY) {
        const activity = page.waitForResponse(response => new URL(response.url()).pathname === '/rest/v1/game_completions'
          && response.request().method() === 'POST');
        playingEventSeason = true;
        await activate(page.getByRole('button', { name: /^Play the \d+ season$/ }), profile.input, 30);
        const reveal = page.locator('[data-season-reveal]');
        await reveal.waitFor();
        await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.c?.seasons?.length === 1, sport.saveKey);
        const activityBody = (await activity).request().postDataJSON();
        playingEventSeason = false;
        const activityRow = Array.isArray(activityBody) ? activityBody[0] : activityBody;
        assert.equal(activityRow.game, sport.gameSlug);
        assert.equal(activityRow.score, undefined);
        assert.equal(result.eventSetupWrites.length, 1);
        const played = await page.evaluate(key => localStorage.getItem(key), sport.saveKey);
        const accepted = JSON.parse(played), line = accepted.c.seasons[0], gain = line.seasonRating.support;
        assert(gain > 0, 'The paid support contributed to the actual settled season');
        await supportLine(page, reveal, gain);
        await reopenSupportYear(page, profile.input, sport, played, line.year, gain);
        for (const value of [0, undefined]) {
          line.seasonRating.support = value;
          const control = JSON.stringify(accepted);
          assert.notEqual(control, played);
          await page.evaluate(([key, raw]) => localStorage.setItem(key, raw), [sport.saveKey, control]);
          await reopenSupportYear(page, profile.input, sport, control, line.year, value);
        }
        assert.deepEqual(result.scoreWrites, []);
        assert.deepEqual(result.pageErrors, []);
        assert.deepEqual(result.localFailures, []);
        result.support = { year: line.year, gain, zeroAndLegacyControls: true };
        result.passed = true;
        console.log(`${id}: +${gain} saved OVR support appeared in the season result and reopened Career Log; zero and legacy controls passed`);
        continue;
      }
      const opener = page.getByRole('button', { name: /Career Log/ }); await opener.waitFor();
      result.fonts = await loadedFonts(page); await settle(page);
      assert.deepEqual(result.fontFailures, []);
      assert(await page.evaluate(() => Array.isArray(window.__reviewWrites) && Number.isInteger(window.__reviewDraws)), 'Storage and RNG instrumentation installed before app boot');
      assert.equal(await page.locator('html').evaluate(el => el.classList.contains('light')), profile.theme === 'light', 'The saved theme is active');
      const before = await protectedState(page);
      await activate(opener, profile.input);
      await page.locator('[data-season-tile="2"]').waitFor();
      const pickerGeometry = await inspect('picker');
      assert.equal(await page.locator('[data-season-tile]').count(), 3);
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-season-tile')), '2');
      const compareOpener = button('Compare seasons');
      assert.equal(await compareOpener.getAttribute('data-season-compare-open'), '');
      await activate(compareOpener, profile.input);
      const comparison = page.locator('[data-career-season-comparison]'); await comparison.waitFor();
      const firstSeason = comparison.getByLabel('First season', { exact: true });
      const secondSeason = comparison.getByLabel('Second season', { exact: true });
      assert.equal(await firstSeason.getAttribute('data-season-compare-first'), '');
      assert.equal(await secondSeason.getAttribute('data-season-compare-second'), '');
      assert.equal(await firstSeason.evaluate(el => el.tagName), 'SELECT');
      assert.equal(await secondSeason.evaluate(el => el.tagName), 'SELECT');
      assert.equal(await firstSeason.inputValue(), '1'); assert.equal(await secondSeason.inputValue(), '2');
      const optionValues = locator => locator.locator('option').evaluateAll(options => options.map(option => option.value).sort((a, b) => Number(a) - Number(b)));
      assert.deepEqual(await optionValues(firstSeason), ['0', '1']);
      assert.deepEqual(await optionValues(secondSeason), ['0', '2']);
      assert.equal(await comparison.locator('[data-season-compare-title]').evaluate(el => el === document.activeElement), true, 'Comparison opens with its heading focused');
      assert.deepEqual(await comparison.locator('[data-season-compare-tab]').allTextContents(), ['Overview', 'Regular season', 'Postseason']);
      const compareOverview = await inspect('compare-overview');
      assert(Math.abs(compareOverview.scrollY - pickerGeometry.scrollY) <= 2, 'Opening comparison keeps the visible picker position');
      assert.deepEqual(await comparisonStats(page), {
        'Season OVR': ['84', '82', '-2'], [fixture.gamesLabel]: [String(fixture.games), String(fixture.games - 1), '-1'],
        'Age that season': ['25', '26', '+1'], 'Season salary': ['$12.75M', '$14M', '+$1.25M'],
      });
      await unchanged(before, 'default comparison');
      await activate(comparison.getByRole('button', { name: 'Postseason', exact: true }), profile.input);
      assert.equal((await comparisonStats(page)).Outcome[0], 'Fixture conference final');
      await activate(comparison.getByRole('button', { name: 'Regular season', exact: true }), profile.input);
      const compareRegular = await inspect('compare-regular');
      assert(Math.abs(compareRegular.scrollY - compareOverview.scrollY) <= 2, 'Comparison tab changes do not jump the page');
      const preciseZero = { 'Batting average': '0.000', 'On base percentage': '0.000', ERA: '0.00', 'Save percentage': '0.000' };
      const expectedRegular = side => Object.fromEntries(Object.entries(fixture.regular).map(([label, value]) => {
        const [other, delta] = fixture.rateComparisons?.[label]?.[side] ?? [value, preciseZero[label] || '0'];
        return [label, side === 'earliest' ? [other, value, delta] : [value, other, delta]];
      }));
      assert.deepEqual(await comparisonStats(page), expectedRegular('latest'));
      await chooseSeason(firstSeason, '0', profile.input);
      assert.deepEqual(await optionValues(secondSeason), ['1', '2']);
      await chooseSeason(secondSeason, '1', profile.input);
      assert.deepEqual(await optionValues(firstSeason), ['0', '2']);
      assert.equal(await comparison.getByRole('button', { name: 'Regular season', exact: true }).getAttribute('aria-pressed'), 'true', 'Changing seasons preserves the selected comparison tab');
      const selectedRegular = await inspect('compare-selected-regular');
      assert(Math.abs(selectedRegular.scrollY - compareRegular.scrollY) <= 2, 'Changing compared seasons does not jump the page');
      assert.deepEqual(await comparisonStats(page), expectedRegular('earliest'));
      await activate(comparison.getByRole('button', { name: 'Overview', exact: true }), profile.input);
      const selectedOverview = await inspect('compare-selected-overview');
      assert(Math.abs(selectedOverview.scrollY - selectedRegular.scrollY) <= 2, 'Returning to comparison Overview does not jump the page');
      assert.deepEqual(await comparisonStats(page), {
        'Season OVR': ['71', '84', '+13'], [fixture.gamesLabel]: [String(fixture.games - 4), String(fixture.games), '+4'],
        'Age that season': ['23', '25', '+2'], 'Season salary': ['$3.5M', '$12.75M', '+$9.25M'],
      });
      if (!report.controls.some(control => control.name === 'comparison-selector-size')) {
        const heldStyle = await firstSeason.getAttribute('style'), old = await firstSeason.boundingBox();
        await firstSeason.evaluate(el => { el.style.width = '20px'; el.style.minWidth = '20px'; el.style.maxWidth = '20px'; });
        const changed = await measure(page), narrow = await firstSeason.boundingBox();
        assert(narrow && old && narrow.width < 44 && narrow.width < old.width, 'Size control narrows a real comparison selector');
        assert.throws(() => checkGeometry(changed, result.viewport, 'comparison-size-control'), /undersized review action/);
        const file = `${id}-compare-size-control.png`; await page.screenshot({ path: path.join(OUT, file), animations: 'disabled' }); result.screenshots.push(file);
        await firstSeason.evaluate((el, style) => style === null ? el.removeAttribute('style') : el.setAttribute('style', style), heldStyle);
        const restored = await measure(page); checkGeometry(restored, result.viewport, 'comparison-size-restored');
        report.controls.push({ name: 'comparison-selector-size', changed, restored });
      }
      await activate(comparison.getByRole('button', { name: 'Regular season', exact: true }), profile.input);
      await activate(comparison.locator('[data-season-compare-back]'), profile.input); await inspect('compare-returned-picker');
      assert.equal(await compareOpener.evaluate(el => el === document.activeElement), true, 'Back returns focus to Compare seasons');
      await unchanged(before, 'comparison return');
      await activate(compareOpener, profile.input); await comparison.waitFor(); await inspect('compare-reopened-overview');
      assert.equal(await comparison.getByRole('button', { name: 'Overview', exact: true }).getAttribute('aria-pressed'), 'true', 'Opening comparison resets the tab to Overview');
      await activate(comparison.locator('[data-season-compare-back]'), profile.input); await settle(page);
      assert.equal(await compareOpener.evaluate(el => el === document.activeElement), true);
      await unchanged(before, 'reopened comparison return');
      const highsOpener = button('Season highs');
      assert.equal(await highsOpener.getAttribute('data-season-highs-open'), '');
      const beforeHighsGeometry = await measure(page);
      await activate(highsOpener, profile.input);
      const highs = page.locator('[data-career-season-highs]'); await highs.waitFor();
      const highSeason = highs.getByLabel('High season', { exact: true });
      const positionHigh = slug === 'nba' ? 'Points per game'
        : slug === 'nfl' ? fixture.pos === 'QB' ? 'Passing yards' : 'Sacks'
          : slug === 'mlb' ? fixture.pos === 'SP' ? 'Wins' : fixture.pos === 'RP' ? 'Saves' : 'Home runs'
            : fixture.pos === 'G' ? 'Wins' : 'Points';
      assert.deepEqual(await highs.locator('[data-season-highs-stat]').evaluateAll(elements => elements.map(el => el.getAttribute('data-season-highs-stat'))), ['Season OVR', fixture.gamesLabel, positionHigh]);
      assert.equal(await highs.getByRole('heading', { name: 'Season highs', exact: true }).evaluate(el => el === document.activeElement), true, 'Season highs opens with its heading focused');
      assert.equal(await highs.locator('[data-season-highs-value]').textContent(), '84');
      assert.equal(await highSeason.inputValue(), '1');
      const highOverview = await inspect('highs-overview');
      assert(Math.abs(highOverview.scrollY - beforeHighsGeometry.scrollY) <= 2, 'Opening season highs does not jump the page');
      await activate(highs.locator(`[data-season-highs-stat="${fixture.gamesLabel}"]`), profile.input);
      assert.equal(await highs.locator('[data-season-highs-value]').textContent(), String(fixture.games));
      assert.equal(await highSeason.inputValue(), '1');
      const highGames = await inspect('highs-games');
      assert(Math.abs(highGames.scrollY - highOverview.scrollY) <= 2, 'Changing the high metric does not jump the page');
      await activate(highs.locator(`[data-season-highs-stat="${positionHigh}"]`), profile.input);
      assert.equal(await highs.locator('[data-season-highs-value]').textContent(), fixture.regular[positionHigh]);
      assert.equal(await highs.locator(`[data-season-highs-stat="${positionHigh}"]`).getAttribute('aria-pressed'), 'true');
      assert.deepEqual(await highSeason.locator('option').evaluateAll(options => options.map(option => ({ value: option.value, text: option.textContent }))), [
        { value: '2', text: '2033 (#3)' }, { value: '1', text: '2032 (#2)' }, { value: '0', text: '2030 (#1)' },
      ]);
      assert.equal(await highSeason.inputValue(), '2', 'A tied high defaults to its latest original season');
      const highTies = await inspect('highs-ties');
      assert(Math.abs(highTies.scrollY - highGames.scrollY) <= 2, 'Opening tied high seasons does not jump the page');
      await chooseSeason(highSeason, '0', profile.input);
      const highSelected = await inspect('highs-selected');
      assert(Math.abs(highSelected.scrollY - highTies.scrollY) <= 2, 'Selecting a tied high season does not jump the page');
      if (!report.controls.some(control => control.name === 'highs-value-clipping')) {
        const value = highs.locator('[data-season-highs-value]'), heldStyle = await value.getAttribute('style');
        const old = await value.boundingBox();
        await value.evaluate(el => { const r = el.getBoundingClientRect(); el.style.transform = `translateY(${innerHeight - r.bottom + 22}px)`; });
        const changed = await measure(page), moved = await value.boundingBox();
        assert(old && moved && moved.y > old.y && moved.y + moved.height > result.viewport.height + 20, 'Highs control moves a real saved value below the viewport');
        assert.throws(() => checkGeometry(changed, result.viewport, 'highs-value-control'), /season high clipped/);
        await value.evaluate((el, style) => style === null ? el.removeAttribute('style') : el.setAttribute('style', style), heldStyle);
        const restored = await measure(page); checkGeometry(restored, result.viewport, 'highs-value-restored');
        report.controls.push({ name: 'highs-value-clipping', changed: changed.highValues, restored: restored.highValues });
      }
      await unchanged(before, 'season highs and selected tie');
      await activate(highs.locator('[data-season-highs-review]'), profile.input);
      const highReview = await inspect('highs-opened-season');
      assert(Math.abs(highReview.scrollY - highSelected.scrollY) <= 2, 'Opening the high season keeps its visible context');
      assert.equal(await page.locator('[data-season-review]').getAttribute('data-season-review'), '0');
      assert.equal(await page.locator('[data-season-ovr]').textContent(), '71');
      assert.equal(await highs.count(), 0, 'Opening a season exits highs');
      await activate(button('Back to seasons'), profile.input); await inspect('highs-returned-picker');
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-season-tile')), '0', 'Review returns focus to the original season tile');
      await activate(highsOpener, profile.input); await highs.waitFor(); await inspect('highs-reopened');
      assert.equal(await highs.locator('[data-season-highs-stat="Season OVR"]').getAttribute('aria-pressed'), 'true', 'Reopening highs resets the selected metric');
      await activate(highs.locator('[data-season-highs-back]'), profile.input); await inspect('highs-back');
      assert.equal(await highsOpener.evaluate(el => el === document.activeElement), true, 'Back returns focus to Season highs');
      await unchanged(before, 'season highs return');
      await activate(page.locator('[data-season-tile="1"]'), profile.input);
      await inspect('overview');
      assert.equal(await page.locator('[data-season-ovr]').textContent(), '84');
      assert.equal(await page.locator('[data-season-ovr-change]').textContent(), '13 higher');
      assert.equal(await page.locator('[data-season-games]').textContent(), String(fixture.games));
      assert.equal(await page.locator('[data-season-games-change]').textContent(), '4 higher');
      assert.equal(await page.locator('[data-season-age]').textContent(), '25');
      assert.equal(await page.locator('[data-season-pay]').textContent(), '$12.75M');
      assert.equal(await page.locator('[data-season-result]').textContent(), 'Fixture conference final');
      assert.equal(await page.locator('[data-season-awards]').textContent(), 'Fixture All-Star, Fixture Sportsmanship');
      assert.equal(await page.locator('[data-season-games]').evaluate(el => el.parentElement.querySelector('dt').textContent), fixture.gamesLabel);
      if (profile.input === 'keyboard') {
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-season-tab')), 'Overview');
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-season-tab')), 'Regular season');
        await page.keyboard.press('Enter'); await inspect('keyboard-regular');
        assert.deepEqual(await stats(page), fixture.regular);
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-season-tab')), 'Postseason');
        await page.keyboard.press('Shift+Tab');
        assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-season-tab')), 'Regular season');
      }
      if (!report.controls.some(control => control.name === 'back-clipping')) {
        const back = button('Back to seasons'), heldStyle = await back.getAttribute('style');
        const old = await measure(page);
        await back.evaluate(el => { const r = el.getBoundingClientRect(); el.style.transform = `translateY(${innerHeight - r.bottom + 22}px)`; });
        const changed = await measure(page);
        assert(changed.back.bottom > result.viewport.height + 20 && changed.back.bottom > old.back.bottom, 'Clipping control changed the real Back action');
        assert.throws(() => checkGeometry(changed, result.viewport, 'clipping-control'), /Back action clipped/);
        await back.evaluate((el, style) => style === null ? el.removeAttribute('style') : el.setAttribute('style', style), heldStyle);
        checkGeometry(await measure(page), result.viewport, 'clipping-restored');
        report.controls.push({ name: 'back-clipping', changed: changed.back, restored: (await measure(page)).back });
        const bodyStyle = await page.locator('body').getAttribute('style');
        await page.locator('body').evaluate((el, width) => { el.style.minWidth = `${width + 80}px`; }, result.viewport.width);
        const overflow = await measure(page);
        assert(overflow.scrollWidth > result.viewport.width + 60, 'Overflow control changes actual layout');
        assert.throws(() => checkGeometry(overflow, result.viewport, 'overflow-control'), /horizontal overflow/);
        await page.locator('body').evaluate((el, style) => style === null ? el.removeAttribute('style') : el.setAttribute('style', style), bodyStyle);
        await page.evaluate(y => scrollTo(0, y), old.scrollY); await settle(page);
        checkGeometry(await measure(page), result.viewport, 'overflow-restored');
        report.controls.push({ name: 'horizontal-overflow', changed: overflow.scrollWidth, restored: (await measure(page)).scrollWidth });
      }
      for (const [tab, expected] of [['Regular season', fixture.regular], ['Postseason', fixture.postseason]]) {
        await activate(button(tab), profile.input); await inspect(tab === 'Postseason' ? 'postseason' : 'regular');
        assert.deepEqual(await stats(page), expected);
        assert.equal(await button(tab).getAttribute('aria-pressed'), 'true');
        if (profile.input !== 'touch') assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-season-tab')), tab);
      }
      await activate(button('Back to seasons'), profile.input); await inspect('returned-picker');
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-season-tile')), '1');
      await activate(button('Back to career'), profile.input); await settle(page);
      assert.equal(await opener.evaluate(el => el === document.activeElement), true);
      await unchanged(before, 'live return');
      await page.reload({ waitUntil: 'domcontentloaded' }); await opener.waitFor(); await settle(page);
      assert.equal(await page.evaluate(key => localStorage.getItem(key), sport.saveKey), bytes, 'Reload keeps exact career bytes');
      const reloaded = await protectedState(page);
      await activate(opener, profile.input); await page.locator('[data-season-tile="1"]').waitFor();
      await activate(page.locator('[data-season-tile="1"]'), profile.input); await inspect('restored-overview');
      assert.equal(await page.locator('[data-season-ovr]').textContent(), '84');
      await unchanged(reloaded, 'reloaded review');
      const retiredBytes = reviewSave({ ...career, retired: true });
      await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: sport.saveKey, value: retiredBytes });
      await page.reload({ waitUntil: 'domcontentloaded' });
      await button('Review seasons').waitFor(); await settle(page);
      const retiredBefore = await protectedState(page);
      await activate(button('Review seasons'), profile.input); await page.locator('[data-season-tile="1"]').waitFor();
      await activate(page.locator('[data-season-tile="1"]'), profile.input); await inspect('retired-overview');
      await activate(button('Postseason'), profile.input); await inspect('retired-postseason');
      assert.deepEqual(await stats(page), fixture.postseason);
      await activate(button('Back to seasons'), profile.input); await inspect('retired-picker');
      await activate(button('Back to retirement'), profile.input); await settle(page);
      assert.equal(await button('Review seasons').evaluate(el => el === document.activeElement), true);
      assert.deepEqual(await protectedState(page), retiredBefore, 'Retired review preserves all storage bytes, draws, and writes');
      if (slug === 'nba') {
        const eventCareer = JSON.parse(JSON.stringify(career));
        eventCareer.age = 27;
        delete eventCareer.rival;
        await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: sport.saveKey, value: reviewSave(eventCareer) });
        await page.reload({ waitUntil: 'domcontentloaded' }); await opener.waitFor(); await settle(page);
        const activity = page.waitForRequest(request => new URL(request.url()).pathname === '/rest/v1/game_completions' && request.method() === 'POST');
        playingEventSeason = true;
        await activate(page.getByRole('button', { name: /Play the 2034 season/ }), profile.input, 30);
        await activate(page.locator('[data-season-reveal]').getByRole('button', { name: 'Continue', exact: true }), profile.input, 30);
        const pending = page.locator('[data-career-event]'); await pending.waitFor(); await activity; await settle(page);
        playingEventSeason = false;
        assert.equal(result.eventSetupWrites.length, 1, 'Playing one real season records one existing activity');
        const activityBody = result.eventSetupWrites[0].body;
        const activityRow = Array.isArray(activityBody) ? activityBody[0] : activityBody;
        assert.equal(activityRow.game, sport.gameSlug); assert.equal(activityRow.score, undefined, 'The existing season activity is unscored');
        const eventBefore = await protectedState(page);
        const pendingId = await pending.getAttribute('data-career-event'), pendingText = await pending.innerText();
        const savedEvent = JSON.parse(eventBefore.storage[sport.saveKey]);
        assert.equal(savedEvent.phase, 'event'); assert.equal(savedEvent.c.seasons.length, 4);
        await activate(opener, profile.input); await page.locator('[data-season-tile="1"]').waitFor(); await inspect('pending-event-picker');
        await activate(page.locator('[data-season-tile="1"]'), profile.input); await inspect('pending-event-overview');
        assert.equal(await page.locator('[data-season-ovr]').textContent(), '84');
        await activate(button('Back to seasons'), profile.input);
        await activate(button('Back to career'), profile.input); await pending.waitFor(); await settle(page);
        assert.equal(await pending.getAttribute('data-career-event'), pendingId);
        assert.equal(await pending.innerText(), pendingText);
        assert.equal(await opener.evaluate(el => el === document.activeElement), true);
        assert.deepEqual(await protectedState(page), eventBefore, 'Review preserves the exact pending choice, all save bytes, draws, and writes');
        const file = `${id}-pending-event-return.png`; await page.screenshot({ path: path.join(OUT, file), animations: 'disabled' }); result.screenshots.push(file);
        await activate(pending.getByRole('button').first(), profile.input, 30); await pending.waitFor({ state: 'hidden' });
        let resolved = JSON.parse(await page.evaluate(key => localStorage.getItem(key), sport.saveKey));
        let resolvedCards = 1;
        while (resolved.phase === 'event') {
          assert(resolved.c.summer && resolvedCards < sport.summer.cards, 'Only the real bounded Summer queue can keep another choice pending');
          const answered = await protectedState(page);
          await activate(page.locator('[data-decision-continue]'), profile.input, 30); await pending.waitFor(); await settle(page);
          assert.deepEqual(await protectedState(page), answered, 'Continue to the next Summer card changes no state, draws, or writes');
          await activate(pending.getByRole('button').first(), profile.input, 30); await pending.waitFor({ state: 'hidden' });
          resolved = JSON.parse(await page.evaluate(key => localStorage.getItem(key), sport.saveKey));
          resolvedCards += 1;
          assert.equal(resolved.c.seasons.length, 4, 'Each retained Summer choice belongs to the same completed season');
        }
        assert.equal(resolved.phase, 'season'); assert.equal(resolved.c.seasons.length, 4, 'The retained choice resolves without playing another season');
        result.pendingEvent = { id: pendingId, retained: true, resolved: true, originalSeasons: 4, resolvedCards };
      }
      assert.deepEqual(result.scoreWrites, []);
      assert.deepEqual(result.pageErrors, []); assert.deepEqual(result.consoleErrors, []); assert.deepEqual(result.localFailures, []); assert.deepEqual(result.fontFailures, []);
      result.passed = true;
    } catch (error) { result.error = String(error?.stack || error); await page.screenshot({ path: path.join(OUT, `${id}-failure.png`), animations: 'disabled' }).catch(() => {}); }
    finally { await context.close(); saveReport(); }
  }
  assert.equal(report.cases.length, profiles.length * 4);
  if (!SCOPED) assert.equal(report.controls.length, 4);
  assert(report.cases.every(row => row.passed), 'Every native profile and sport must pass; see report.json');
  if (CHAMPION_ONLY) console.log(`careerSeasonReview1008: ${report.cases.length} native saved champion walks passed.`);
  else if (SUPPORT_ONLY) console.log(`careerSeasonReview1008: ${report.cases.length} native yearly support walks passed.`);
  else console.log(`careerSeasonReview1008: ${report.cases.length} native sport/profile review, comparison and highs walks and four effective geometry controls passed.`);
} finally {
  if (browser) await browser.close();
  server.kill();
  fs.writeFileSync(path.join(OUT, 'server.log'), serverLog); saveReport();
}
