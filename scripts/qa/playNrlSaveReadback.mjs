import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert(site.protocol === 'http:' && site.hostname === '127.0.0.1');
const routePath = '/nrl-team-manager';
const primary = 'nrl-manager-save-v1';
const key = primary + '-slot-2';
const fence = 'dukb-fence:' + key;
const checkpoint = 'dukb-nrl-season-checkpoint:' + key;
const replay = 'dukb-nrl-checkpoint-replay:' + key;
const lock = 'dukb-nrl-save:' + key;
const sha = value => createHash('sha256').update(value).digest('hex');
const bundle = await build({
  bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'error',
  alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) },
  stdin: { resolveDir: fileURLToPath(new URL('../../', import.meta.url)),
    contents: "export { createNrlCareer, readNrlCareerSave, reduceNrlCareer } from './src/lib/nrlCareer';" },
});
const { createNrlCareer, readNrlCareerSave, reduceNrlCareer } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const opening = createNrlCareer('storm', 17);
const earlier = JSON.stringify(opening);
const storedOpening = readNrlCareerSave(earlier);
assert(storedOpening);
const advanced = JSON.stringify(reduceNrlCareer(storedOpening, { type: 'advance' }));
const peer = JSON.stringify(reduceNrlCareer(storedOpening, { type: 'startLive' }));
const otherSlot = JSON.stringify(createNrlCareer('bears', 19, 2027));
assert.equal(new Set([earlier, advanced, peer]).size, 3);

function completed(state) {
  for (let i = 0; i < 45 && state.season.phase !== 'complete'; i++) state = reduceNrlCareer(state, { type: 'advance' });
  assert.equal(state.season.phase, 'complete');
  return state;
}
const review = completed(createNrlCareer('storm', 620));
const previous = ' ' + JSON.stringify(review);
const active = JSON.stringify(completed(reduceNrlCareer(review, { type: 'startNextSeason' })));
const labels = ['quick-sim', 'delete', 'peer', 'peer-generation', 'season-restore', 'season-delete'];
const selected = process.env.NRL_READBACK_CASE ? [process.env.NRL_READBACK_CASE] : labels;
assert(selected.every(name => labels.includes(name)));
const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
let failed = 0;
try {
  for (const width of [390, 1280]) {
    for (const mode of selected) {
      const isSeason = mode.startsWith('season-');
        const displaced = mode === 'peer' || mode === 'peer-generation';
      const source = isSeason ? active : earlier;
      const chooser = isSeason || mode === 'delete';
      const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce',
        storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' }, { name: 'rules-gate-seen:' + routePath, value: '1' },
          { name: primary, value: otherSlot }, { name: key, value: source }, { name: fence, value: '4' },
          ...(isSeason ? [{ name: checkpoint, value: previous }] : []),
        ] }] } });
      try {
        await context.route('**/*', route => new URL(route.request().url()).origin === site.origin &&
          ['GET', 'HEAD'].includes(route.request().method()) ? route.continue() : route.abort());
        await context.routeWebSocket('**/*', socket => socket.close());
        const page = await context.newPage();
        page.setDefaultTimeout(12000);
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        const go = async () => {
          await page.goto(new URL(routePath + '?slot=2' + (chooser ? '&view=saves' : ''), site).href, { waitUntil: 'domcontentloaded' });
          const entry = await page.locator('script[type="module"][src^="/assets/index-"]').getAttribute('src');
          assert(entry);
          if (process.env.NRL_READBACK_BUNDLE) assert.equal(entry, '/assets/' + process.env.NRL_READBACK_BUNDLE);
          return entry;
        };
        const entry = await go();
        const read = name => page.evaluate(name => localStorage.getItem(name), name);
        const proof = () => page.evaluate(() => window.nrlReadback);
        const slot = page.getByRole('heading', { name: 'Slot 2', exact: true }).locator('..');
        const button = name => page.getByRole('button', { name, exact: true });
        const slotButton = name => slot.getByRole('button', { name, exact: true });
        const sim = page.locator('[data-nrl-advance]');
        const deleteSlot = async () => {
          await slotButton('Delete slot 2').click();
          await slotButton('Delete career').click();
        };
        const restore = async () => {
          await slotButton('Restore season checkpoint').click();
          await slotButton('Restore saved checkpoint').click();
        };
        const settle = async (field, count) => {
          await page.waitForFunction(({ field, count }) => {
            const tracked = window.nrlReadback[field];
            return (Array.isArray(tracked) ? tracked.length : tracked) >= count;
          }, { field, count });
          // Wait behind the writer's actual lock before inspecting its storage.
          await page.evaluate(name => navigator.locks.request(name, () => undefined), lock);
        };
        const backups = () => page.evaluate(key => Object.keys(localStorage)
          .filter(name => name.startsWith(key + '.broken-')).map(name => localStorage.getItem(name)), key);
        if (chooser) await slot.waitFor();
        else await sim.waitFor();
        assert.equal(await read(key) === source, true);
        await page.evaluate(({ key, fence, peer, mode }) => {
          const get = Storage.prototype.getItem;
          const set = Storage.prototype.setItem;
          const remove = Storage.prototype.removeItem;
          const data = { armed: true, writes: [], removals: 0, injected: 0, claimed: false };
          window.nrlReadback = data;
          Storage.prototype.getItem = function (name) {
            if (this === localStorage && name === key && mode === 'peer-generation' && data.claimed && data.injected === 0) {
              // Let the ordinary turn claim 5 before its callback reads the slot.
              set.call(this, fence, '6');
              set.call(this, key, peer);
              data.injected++;
            }
            return get.call(this, name);
          };
          Storage.prototype.setItem = function (name, value) {
            if (this === localStorage && name === key) {
              data.writes.push(value);
              if (data.armed && (mode === 'quick-sim' || mode === 'season-restore')) return;
            }
            set.call(this, name, value);
            if (this === localStorage && name === fence && value === '5' && mode === 'peer-generation') data.claimed = true;
            if (this === localStorage && name === fence && value === '5' && mode === 'peer' && data.injected === 0) {
              set.call(this, key, peer);
              data.injected++;
            }
          };
          Storage.prototype.removeItem = function (name) {
            if (this === localStorage && name === key) {
              data.removals++;
              if (data.armed && (mode === 'delete' || mode === 'season-delete')) return;
            }
            remove.call(this, name);
          };
        }, { key, fence, peer, mode });

        const deletion = mode === 'delete' || mode === 'season-delete';
        const action = deletion ? deleteSlot : mode === 'season-restore' ? restore : () => sim.click();
        await action();
        await settle(displaced ? 'injected' : deletion ? 'removals' : 'writes', 1);
        assert.equal(await read(key) === (displaced ? peer : source), true, 'NRL_NATIVE_KEEP_PRIOR_OR_PEER_BYTES');
        assert.equal(await read(fence), mode === 'peer-generation' ? '6' : '4', 'NRL_NATIVE_REFUSAL_KEEPS_GENERATION');

        let final = peer;
        if (displaced) {
          assert.deepEqual((await proof()).writes, [], 'The stale callback does not write to the slot.');
          await button('Reload your season').click();
          await button('Play second half').waitFor();
          assert.equal(await read(key), peer);
        } else {
          const turn = mode === 'quick-sim';
          const restoreSeason = mode === 'season-restore';
          const retry = button('Retry save');
          if (turn) await retry.waitFor();
          else await page.getByText(deletion ? 'This browser could not finish deleting the career.'
            : 'Could not verify the restore. Check the career in this slot.', { exact: true }).waitFor();
          if (isSeason) assert.equal(await read(checkpoint) === previous, true);
          if (restoreSeason) {
            assert.equal(await read(replay), null);
            assert.deepEqual(await backups(), []);
          }
          await page.evaluate(() => { window.nrlReadback.armed = false; });
          await (turn ? retry.click() : action());
          await settle(deletion ? 'removals' : 'writes', 2);
          final = deletion ? null : turn ? advanced : previous;
          assert.equal(await read(key) === final, true, 'Retry writes the exact prepared bytes or verifies removal.');
          assert.equal(await read(fence), '5');
          if (!deletion) assert((await proof()).writes.every(raw => raw === final));
          if (restoreSeason) {
            assert.equal(JSON.parse(await read(replay)).through, 2027);
            assert.deepEqual(await backups(), [active]);
          }
          if (mode === 'season-delete') {
            assert.equal(await read(checkpoint), null);
            assert.deepEqual(await backups(), [previous]);
          }
          await page.reload({ waitUntil: 'domcontentloaded' });
          if (chooser) await slot.waitFor();
          else await sim.waitFor();
          assert.equal(await read(key) === final, true);
        }
        assert.equal(await read(primary) === otherSlot, true);
        assert.deepEqual(errors, []);
        console.log(`PASS ${width}px ${entry} ${mode}: ${final === null ? 'confirmed removal' : 'exact save SHA256 ' + sha(final)}.`);
      } catch (error) {
        failed++;
        console.error(`FAIL ${width}px ${mode}: ${error.message}`);
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
assert.equal(failed, 0, `NRL readback failures: ${failed} of ${selected.length * 2} browser cases.`);
