/** Actual production pending cards and the committed saved-result wheel. */
import './lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createServer } from 'node:net';
import { spawn, execFileSync } from 'node:child_process';
import pw from './lib/playwrightLoader.mjs';
import { answerConsent } from './lib/answerConsent.mjs';
assert(process.env.CI, 'Browser proof runs only in Actions');
const input = path.resolve(process.env.SOCCER_VETERAN_TALKS_INPUT || '.tmp-fx/soccer-veteran-talks');
const out = path.resolve(process.env.SOCCER_VETERAN_TALKS_BROWSER_OUT || '.tmp-fx/soccer-veteran-talks-browser'); fs.mkdirSync(out, { recursive: true });
const sha = value => createHash('sha256').update(value).digest('hex'), json = value => JSON.stringify(value), copy = value => JSON.parse(json(value));
const fixtures = JSON.parse(fs.readFileSync(path.join(input, 'browser-fixtures.json'), 'utf8')); assert.equal(fixtures.length, 5);
const heldFiles = ['src/lib/soccerCareerContracts.ts', 'src/lib/soccerCareerEngine.ts', 'src/pages/SoccerCareer.tsx', 'src/components/soccer-career/CareerChanceWheel.tsx', 'scripts/simSoccerVeteranTalks.mjs', 'scripts/playSoccerVeteranTalks.mjs'];
const held = heldFiles.map(file => ({ file, sha256: sha(fs.readFileSync(file)) }));
const fontManifest = JSON.parse(fs.readFileSync(path.join(process.env.FREE_KICK_FONT_CACHE, 'manifest.json'), 'utf8'));
const fonts = new Map(fontManifest.map(row => { const body = fs.readFileSync(path.join(process.env.FREE_KICK_FONT_CACHE, row.file)); assert.equal(sha(body), row.sha256); return [row.url, { body, contentType: row.contentType }]; }));
const port = await new Promise((resolve, reject) => { const server = createServer(); server.once('error', reject); server.listen(0, '127.0.0.1', () => { const port = server.address().port; server.close(() => resolve(port)); }); });
const base = 'http://127.0.0.1:' + port, server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: ['ignore', 'pipe', 'pipe'] });
await new Promise((resolve, reject) => { const timer = setTimeout(() => reject(Error('Server start timeout')), 15000); server.stdout.on('data', value => { if (String(value).includes('host-like server:')) { clearTimeout(timer); resolve(); } }); server.once('error', reject); server.once('exit', code => reject(Error('Server exited ' + code))); });
const report = { head: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), cases: [], checks: 0, controls: [], held, fontManifest, scope: 'Actual saved event choice, raw EUR career state, selected display currency, complete post-bootstrap seeded action vectors. Full unfiltered bootstrap vectors and callers retained separately.' };
function geometryFailures(v) { return [...(v.viewport.inner.width > v.viewport.requested.width + 1 || v.viewport.client.width > v.viewport.requested.width + 1 || v.viewport.visual && Math.abs(v.viewport.visual.scale - 1) > .01 ? ['viewport'] : []), ...(v.overflow ? ['overflow'] : []), ...(!v.inside ? ['inside'] : []), ...(!v.painted || v.controls.some(c => !c.painted || c.clipped) ? ['painted'] : []), ...(v.controls.some(c => c.width < 43.5 || c.height < 43.5) ? ['touch'] : []), ...(v.stableFrames < 4 || v.finiteAnimations || v.fonts !== 'loaded' || v.fontFaces.some(f => f.status === 'error') ? ['readiness'] : [])]; }
function factFailures(v) { return [...(json(v.committed) !== json(v.expected) ? ['saved-outcome'] : []), ...(v.consequence !== v.expectedConsequence || !v.wheelText.includes(v.hit) ? ['display-copy'] : []), ...(json(v.actionDraws) !== json(v.expectedDraws) ? ['action-vector'] : []), ...(v.skipped !== v.committedRaw || v.reloaded !== v.committedRaw || v.spun !== v.committedRaw ? ['reveal-raw'] : []), ...(json(v.acknowledged) !== json(v.expectedAcknowledged) ? ['acknowledged'] : []), ...(json(v.following) !== json(v.expectedFollowing) ? ['following-state'] : []), ...(v.readDraws.some(values => values.length > 0) ? ['read-vector'] : [])]; }
const browser = await pw.chromium.launch({ headless: true });
try {
  for (const width of [320, 390, 1280]) for (const original of fixtures) {
    // Seed the browser with the exact pre-version save. First load upgrades
    // it to v1. Keep every engine field and require the header last on all
    // subsequent writes, independently of the production serializer.
    const fixture = { ...original };
    for (const field of ['value', 'expected', 'expectedAcknowledged', 'expectedFollowing']) {
      assert(!Object.hasOwn(original[field], 'saveVersion'), 'Expected a pre-version fixture');
      fixture[field] = { ...original[field], saveVersion: 1 };
    }
    const id = width + '-' + fixture.id, row = { id, width, fixture: fixture.id, currency: fixture.currency, shots: [], layouts: [], rawReads: [], reloads: [], draws: [], errors: [], assetErrors: [], blocked: [], checks: 0 }; report.cases.push(row);
    const context = await browser.newContext({ viewport: { width, height: width === 320 ? 568 : width === 390 ? 844 : 900 }, hasTouch: width < 1000, isMobile: width < 1000 }), page = await context.newPage();
    const check = (value, label) => { assert(value, id + ': ' + label); row.checks++; report.checks++; };
    const write = (name, value) => { const file = id + '-' + name + '.json'; fs.writeFileSync(path.join(out, file), JSON.stringify(value, null, 2)); return { file, sha256: sha(fs.readFileSync(path.join(out, file))) }; };
    const bytes = async name => { const value = await page.evaluate(key => localStorage.getItem(key), fixture.key); row.rawReads.push({ name, ...write('raw-' + name, { value, sha256: sha(value) }) }); return value; };
    const arm = async seed => page.evaluate(seed => { let n = seed >>> 0; window.__talkTape = []; window.__talkStacks = []; Math.random = () => { n += 0x6D2B79F5; let t = n; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); const value = ((t ^ t >>> 14) >>> 0) / 4294967296; window.__talkTape.push(value); window.__talkStacks.push(new Error('post-bootstrap draw').stack); return value; }; }, seed);
    const tape = async name => { const value = await page.evaluate(() => ({ values: window.__talkTape, stacks: window.__talkStacks })); row.draws.push({ name, count: value.values.length, ...write('draws-' + name, value) }); return value.values; };
    const dialog = page.locator('[data-career-chance-wheel]');
    async function measure(name, target) {
      await page.evaluate(async () => { await document.fonts.ready; });
      const value = await target.evaluate(async (e, requested) => {
        const rect = r => ({ x: r.x, y: r.y, width: r.width, height: r.height, left: r.left, right: r.right, top: r.top, bottom: r.bottom });
        const sample = () => {
          const viewport = { requested, inner: { width: innerWidth, height: innerHeight }, client: { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight }, visual: visualViewport ? { width: visualViewport.width, height: visualViewport.height, scale: visualViewport.scale } : null, meta: document.querySelector('meta[name=viewport]')?.getAttribute('content') }, vw = Math.min(requested.width, viewport.client.width), vh = requested.height;
          const r = e.getBoundingClientRect(), elements = e.matches('button') ? [e] : [...e.querySelectorAll('button')], controls = elements.filter(b => { const x = b.getBoundingClientRect(), s = getComputedStyle(b); return s.display !== 'none' && s.visibility !== 'hidden' && x.width > 0 && x.height > 0; }).map(b => {
            const x = b.getBoundingClientRect(), s = getComputedStyle(b), ix = Math.min(10, x.width / 4), iy = Math.min(10, x.height / 4), points = [[x.x + x.width / 2, x.y + x.height / 2], [x.left + ix, x.top + iy], [x.right - ix, x.top + iy], [x.left + ix, x.bottom - iy], [x.right - ix, x.bottom - iy]], hits = points.map(([px, py]) => { const hit = document.elementFromPoint(px, py); return { x: px, y: py, tag: hit?.tagName, text: hit?.textContent, inside: !!hit && (hit === b || b.contains(hit)) }; });
            const clip = { left: 0, right: vw, top: 0, bottom: vh }; for (let parent = b.parentElement; parent; parent = parent.parentElement) { const style = getComputedStyle(parent), p = parent.getBoundingClientRect(); if (/auto|scroll|hidden|clip/.test(style.overflowX)) { clip.left = Math.max(clip.left, p.left); clip.right = Math.min(clip.right, p.right); } if (/auto|scroll|hidden|clip/.test(style.overflowY)) { clip.top = Math.max(clip.top, p.top); clip.bottom = Math.min(clip.bottom, p.bottom); } }
            return { label: b.getAttribute('aria-label') || b.textContent, ...rect(x), disabled: b.disabled, points: hits, painted: Number(s.opacity) > 0 && hits.every(hit => hit.inside), clipped: x.left < clip.left - .5 || x.right > clip.right + .5 || x.top < clip.top - .5 || x.bottom > clip.bottom + .5, clip };
          });
          const center = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2), style = getComputedStyle(e), animations = document.getAnimations().filter(a => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime));
          return { viewport, rect: rect(r), controls, overflow: document.documentElement.scrollWidth > vw + 1, inside: r.left >= -.5 && r.right <= vw + .5 && r.top >= -.5 && r.bottom <= vh + .5, painted: Number(style.opacity) === 1 && !!center && (center === e || e.contains(center)), finiteAnimations: animations.length, animations: animations.map(a => ({ name: a.animationName ?? a.transitionProperty, currentTime: a.currentTime, endTime: a.effect?.getComputedTiming().endTime, target: a.effect?.target?.outerHTML })), fonts: document.fonts.status, fontFaces: [...document.fonts].map(f => ({ family: f.family, status: f.status })), pageY: scrollY, body: { declarations: Array.from(document.body.style).map(key => [key, document.body.style.getPropertyValue(key)]), locked: document.body.getAttribute('data-scroll-locked'), overflow: getComputedStyle(document.body).overflow } };
        };
        const start = performance.now(); let last = '', stableFrames = 0, value;
        do { await new Promise(requestAnimationFrame); value = sample(); const signature = JSON.stringify(value); stableFrames = signature === last ? stableFrames + 1 : 1; last = signature; if (stableFrames >= 4 && !value.finiteAnimations && value.fonts === 'loaded' && value.painted) return { ...value, stableFrames, elapsed: performance.now() - start }; } while (performance.now() - start < 10000);
        return { ...value, stableFrames, elapsed: performance.now() - start };
      }, page.viewportSize());
      row.layouts.push({ name, ...value }); check(value.controls.length > 0, name + ' genuine controls'); check(geometryFailures(value).length === 0, name + ' strict geometry'); return value;
    }
    async function shot(name, target = dialog) { await measure(name + '-capture', target); const file = id + '-' + name + '.png'; await page.screenshot({ path: path.join(out, file) }); row.shots.push({ file, sha256: sha(fs.readFileSync(path.join(out, file))) }); }
    async function reload(name, heldBytes) {
      await page.reload({ waitUntil: 'networkidle' }); const startup = await page.evaluate(() => ({ values: window.__talkTape, stacks: window.__talkStacks })); row.reloads.push({ name, startup: write('startup-' + name, startup) }); const value = await bytes(name); check(value === heldBytes, name + ' complete raw reload'); await arm(0); return value;
    }
    try {
      await context.route('**/*', async route => { const request = route.request(), url = request.url(); if (url.startsWith(base + '/')) return route.continue(); if (fonts.has(url)) return route.fulfill(fonts.get(url)); if (url.startsWith('data:')) return route.continue(); row.blocked.push({ url, method: request.method() }); if (request.method() !== 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); if (url.includes('/rest/v1/')) return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); return route.abort(); });
      await context.addInitScript(({ key, value, currency }) => {
        if (!sessionStorage.getItem('talk-fixture')) { localStorage.setItem(key, JSON.stringify(value)); localStorage.setItem('dukb-soccer-currency', currency); sessionStorage.setItem('talk-fixture', '1'); }
        const OriginalDate = Date; window.Date = class extends OriginalDate { constructor(...args) { super(...(args.length ? args : [1800000000000])); } static now() { return 1800000000000; } };
        let n = 1265; window.__talkTape = []; window.__talkStacks = []; Math.random = () => { n += 0x6D2B79F5; let t = n; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); const value = ((t ^ t >>> 14) >>> 0) / 4294967296; window.__talkTape.push(value); window.__talkStacks.push(new Error('bootstrap draw').stack); return value; };
      }, original);
      page.on('pageerror', error => row.errors.push(String(error))); page.on('requestfailed', request => { if (request.url().startsWith(base + '/assets/')) row.assetErrors.push({ url: request.url(), error: request.failure()?.errorText }); }); page.on('response', response => { if (response.url().startsWith(base + '/assets/') && response.status() >= 400) row.assetErrors.push({ url: response.url(), status: response.status() }); });
      await page.goto(base + '/soccer-career', { waitUntil: 'networkidle' });
      const cookie = page.getByRole('region', { name: 'Cookie choices', exact: true });
      await cookie.waitFor();
      // The consent region mounts before the lazy game route. Let React
      // finish loading the saved decision before timing the actual click.
      await page.locator('button').filter({ hasText: 'Push for more money' }).first().waitFor({ state: 'attached' });
      await page.waitForFunction(({ key, raw }) => localStorage.getItem(key) !== raw,
        { key: original.key, raw: json(original.value) });
      await measure('cookie', cookie);
      check(await answerConsent(page, { visibleBanner: cookie }) === 'rejected', 'native reject button answered consent');
      await cookie.waitFor({ state: 'hidden' });
      await page.getByRole('button', { name: /Push for more money/ }).waitFor();
      const initialStartup = await page.evaluate(() => ({ values: window.__talkTape, stacks: window.__talkStacks })); row.startup = write('startup-initial', initialStartup);
      check(await bytes('entry') === json(fixture.value), 'initial full old pending save held'); check(fixture.value.pendingEvents[0].choices[1].consequence === '50% chance: Wage +20% or relationship damaged', 'fixture retains historical unanswered label');
      const push = page.getByRole('button', { name: /Push for more money/ }); await push.waitFor(); await push.evaluate(e => e.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }));
      await arm(0); const consequence = await push.locator('div').last().textContent(); check(consequence === fixture.consequence, 'actual old pending card projects truthful selected currency'); await shot('pending-card', push); check((await tape('pending-read')).length === 0, 'card and geometry reads draw0'); check(await bytes('pending-read') === json(fixture.value), 'display read keeps whole EUR save');
      const reloadedPending = await reload('pending', json(fixture.value)); await push.waitFor(); check(await push.locator('div').last().textContent() === fixture.consequence, 'reloaded old pending text'); check((await tape('pending-reloaded-read')).length === 0, 'reloaded pending read draw0');
      await push.evaluate(e => e.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })); await measure('push-choice', push); await arm(fixture.seed); await push.click(); await dialog.waitFor();
      await page.waitForFunction(({ key, expected }) => localStorage.getItem(key) === expected, { key: fixture.key, expected: json(fixture.expected) }, { timeout: 5000 });
      const committedRaw = await bytes('committed'), committed = JSON.parse(committedRaw), actionDraws = await tape('choice'); check(json(committed) === json(fixture.expected), 'complete actual choice state'); check(json(actionDraws) === json(fixture.draws), 'complete unfiltered choice vector');
      check(committed.chanceWheel.chance === .5 && !committed.chanceWheel.seen && committed.chanceWheel.result === (committed.chanceWheel.roll < .5), 'one actual50% saved outcome'); check(committed.contractYearsLeft === fixture.value.contractYearsLeft, 'money talk does not renew contract');
      const wheelText = await dialog.textContent(); check(wheelText.includes(fixture.hit), 'wheel display matches selected currency'); check(wheelText.includes('Example: a 30% chance uses 30 of 100 equal parts.'), 'worked example before reveal');
      const toast = page.locator('[data-sonner-toast]').filter({ hasText: fixture.consequence }); await toast.waitFor({ timeout: 3000 }); check((await toast.textContent()).includes(fixture.consequence), 'actual toast uses truthful selected currency'); row.toast = await toast.textContent();
      await page.mouse.move(0, 0); await page.waitForFunction(() => [...document.querySelectorAll('[data-sonner-toast]')].every(e => e.getAttribute('data-removed') === 'true' || Number(getComputedStyle(e).opacity) === 0), null, { timeout: 10000 });
      await arm(0); await shot('wheel-ready'); const readyDraws = await tape('ready-read'); check(readyDraws.length === 0, 'wheel ready read draw0');
      await dialog.locator('[data-wheel-skip]').click(); await page.waitForFunction(expected => document.querySelector('[data-wheel-result]')?.textContent === expected, fixture.resultLabel); const skipped = await bytes('skipped'); check(skipped === committedRaw, 'skip does not resettle'); await shot('wheel-skipped'); const skipDraws = await tape('skip-read'); check(skipDraws.length === 0, 'skip draws0');
      const reloaded = await reload('committed', committedRaw); await dialog.waitFor(); await measure('reloaded-ready', dialog); check(await dialog.locator('[data-wheel-result]').textContent() === 'Ready to reveal your saved result.', 'reload resets presentation alone'); await dialog.locator('[data-wheel-spin]').click(); await page.waitForFunction(expected => document.querySelector('[data-wheel-result]')?.textContent === expected, fixture.resultLabel, { timeout: 5000 }); const spun = await bytes('spun'); check(spun === committedRaw, 'spin reads same saved roll'); await shot('wheel-spun'); const spinDraws = await tape('spin-read'); check(spinDraws.length === 0, 'spin draws0');
      await arm(0); await dialog.locator('[data-wheel-continue]').click(); await dialog.waitFor({ state: 'hidden' }); await page.waitForFunction(({ key, expected }) => localStorage.getItem(key) === expected, { key: fixture.key, expected: json(fixture.expectedAcknowledged) }); const acknowledged = JSON.parse(await bytes('acknowledged')); check(json(acknowledged) === json(fixture.expectedAcknowledged), 'Continue changes seen only'); const ackDraws = await tape('acknowledged'); check(ackDraws.length === 0, 'ack draws0');
      const acknowledgedRaw = json(fixture.expectedAcknowledged); await reload('acknowledged', acknowledgedRaw); check(await dialog.count() === 0, 'seen receipt never reopens'); const readDraws = [readyDraws, skipDraws, spinDraws, ackDraws, await tape('acknowledged-reload')];
      const next = page.getByRole('button', { name: /Use it as motivation/ }); await next.waitFor(); await next.evaluate(e => e.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })); await measure('following-choice', next); await arm(fixture.followingSeed); await next.click(); await page.waitForFunction(({ key, expected }) => localStorage.getItem(key) === expected, { key: fixture.key, expected: json(fixture.expectedFollowing) }, { timeout: 5000 }); const following = JSON.parse(await bytes('following')); check(json(following) === json(fixture.expectedFollowing), 'genuine following event full continuation'); check(json(await tape('following-action')) === json(fixture.followingDraws), 'following event full vector');
      const facts = { committed, expected: fixture.expected, consequence, expectedConsequence: fixture.consequence, wheelText, hit: fixture.hit, actionDraws, expectedDraws: fixture.draws, committedRaw, skipped, reloaded, spun, acknowledged, expectedAcknowledged: fixture.expectedAcknowledged, following, expectedFollowing: fixture.expectedFollowing, readDraws }; row.facts = write('facts', facts); check(factFailures(facts).length === 0, 'complete factual predicates');
      if (!report.controls.length) {
        for (const [name, mutate, expected] of [['facts', value => { value.committed.weeklyWage += 1; value.consequence = 'Wrong'; value.skipped += 'changed'; value.acknowledged.weeklyWage += 1; value.following.weeklyWage += 1; value.readDraws[0].push(.25); }, ['saved-outcome', 'display-copy', 'reveal-raw', 'acknowledged', 'following-state', 'read-vector']], ['draw', value => { value.actionDraws.push(.75); }, ['action-vector']]]) { const changed = copy(facts); mutate(changed); check(json(changed) !== json(facts), name + ' effective copied observation'); check(json(factFailures(changed)) === json(expected), name + ' exact rejection'); const restored = copy(facts); check(json(restored) === json(facts) && factFailures(restored).length === 0, name + ' full undo'); report.controls.push({ name, original: write('control-' + name + '-original', facts), fault: write('control-' + name + '-fault', changed), undo: write('control-' + name + '-undo', restored), failures: expected }); }
        const original = row.layouts.find(value => value.name === 'wheel-ready-capture'), changed = copy(original); changed.viewport.inner.width += 51; changed.controls[0].painted = false; changed.overflow = true; changed.inside = false; changed.controls[0].width = 1; changed.stableFrames = 0; check(json(geometryFailures(changed)) === json(['viewport', 'overflow', 'inside', 'painted', 'touch', 'readiness']), 'geometry exact rejection'); const restored = copy(original); check(geometryFailures(restored).length === 0 && json(restored) === json(original), 'geometry whole undo'); report.controls.push({ name: 'geometry', original: write('control-geometry-original', original), fault: write('control-geometry-fault', changed), undo: write('control-geometry-undo', restored), failures: ['viewport', 'overflow', 'inside', 'painted', 'touch', 'readiness'] });
      }
      check(row.errors.length === 0 && row.assetErrors.length === 0, 'no app or local asset failures'); row.status = 'passed';
    } catch (error) { row.status = 'failed'; row.error = { name: error.name, message: error.message, stack: error.stack }; row.failureShot = id + '-failure.png'; await page.screenshot({ path: path.join(out, row.failureShot) }).catch(() => {}); }
    finally { await context.close(); fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2)); }
  }
} finally { await browser.close(); server.kill(); }
const after = heldFiles.map(file => ({ file, sha256: sha(fs.readFileSync(file)) })); assert.equal(json(after), json(held), 'whole served sources held'); report.sourceAfter = after; fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
assert.equal(report.cases.length, 15); assert.equal(report.cases.filter(row => row.status === 'passed').length, 15, 'all actual production cases'); assert.equal(report.controls.length, 3, 'all copied observation detectors');
console.log('ok   15 actual production pending-card and saved-wheel journeys at320/390/1280');
console.log('ok   full raw EUR saves, USD display, reload/spin/skip and seen-only continuation');
console.log('ok   exact post-bootstrap action vectors and zero read/reveal/ack vectors');
console.log('ok   strict geometry and three effective copied observation detectors');
