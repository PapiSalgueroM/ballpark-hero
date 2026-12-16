import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const base = new URL(process.env.BASE || 'http://127.0.0.1:45526');
assert(base.protocol === 'http:' && base.hostname === '127.0.0.1');
const entry = process.env.CAREER_DRILL_BUNDLE;
assert(/^index-[\w-]+\.js$/.test(entry || ''));
const widths = process.env.WIDTH ? [Number(process.env.WIDTH)] : [390, 1280];
const choice = process.env.DRILL_CASE;
const choices = choice === 'mlb-receipts' ? ['pitching-peer', 'pinch-hit'] : choice ? [choice] : ['closing', 'pitching'];
const sha = value => createHash('sha256').update(value).digest('hex');
if (choices.some(choice => ['pitching-peer', 'pinch-hit'].includes(choice)) || process.env.CAREER_DRILL_SHA256) {
  const asset = await fetch(new URL('/assets/' + entry, base));
  assert(asset.ok);
  assert.equal(sha(Buffer.from(await asset.arrayBuffer())), process.env.CAREER_DRILL_SHA256?.toLowerCase());
}

const { outputFiles } = await build({
  stdin: { loader: 'ts', resolveDir: process.cwd(), contents: `
    import { keyedRng } from './src/lib/keyedRng';
    import { MLB_ARCHETYPES, startMlbCareer } from './src/lib/mlbMyCareer';
    export { CLOSING_KEY as closingKey } from './src/lib/nbaClosingTime';
    const c = startMlbCareer('Archive arm', 'SP', MLB_ARCHETYPES.SP[0], keyedRng('bullpen:SP'), null, 'y2004');
    export const starter = JSON.stringify({ c, phase: 'season', teamQuality: 72, coach: null });
    export const hitter = startMlbCareer('Archive hitter', 'DH', MLB_ARCHETYPES.DH[0], keyedRng('pinch-hit:DH'), null, 'y2004');
  ` },
  tsconfig: 'tsconfig.app.json', platform: 'node', bundle: true, write: false, format: 'esm',
});
const { starter, hitter, closingKey } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

const careerKey = 'mlb-my-career-save-v1';
const pitchingKey = 'dukb-mlb-inherited-runners-v1';
const pinchHitKey = 'mlb-pinch-hit-series-v1';
const hitterSave = JSON.stringify({ c: hitter, phase: 'season', teamQuality: 77, coach: null });
const hitterOwner = JSON.stringify([hitter.name, hitter.pos, hitter.draftPick, hitter.summerSalt]);
const sessionCard = JSON.stringify({ atBats: [['contact'], ['take'], ['contact']], best: null, open: false, owner: hitterOwner });
const localWitness = 'Unrelated local record with the same key';
const creditKey = 'dukb-local-completions';
const closingRoute = '/closing-time';
const pitchingRoute = '/mlb-my-career';
const played = ['rim', 'shoot', 'deny-rim', 'corner', 'shoot', 'deny-corner', 'hold', 'next',
  'deny-corner', 'hold', 'next', 'foul', 'timeout', 'corner', 'shoot'];
const opening = JSON.stringify(played);
const closingFinal = JSON.stringify([...played, 'deny-rim']);

const browser = await chromium.launch({ args: ['--no-proxy-server', '--disk-cache-size=1048576', '--media-cache-size=1048576'] });
try {
  for (const width of widths) {
    for (const choice of choices) {
      assert(['closing', 'pitching', 'pitching-peer', 'pinch-hit'].includes(choice));
      const closing = choice === 'closing';
      const batting = choice === 'pinch-hit';
      const route = closing ? closingRoute : pitchingRoute;
      const key = closing ? closingKey : batting ? pinchHitKey : pitchingKey;
      const context = await browser.newContext({
        viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
        storageState: { cookies: [], origins: [{ origin: base.origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' },
          { name: 'dukb-guest-handle', value: 'AuditBaller-72' },
          { name: closingKey, value: opening },
          { name: careerKey, value: batting ? hitterSave : starter },
          ...(batting ? [{ name: pinchHitKey, value: localWitness }] : []),
        ] }] },
      });
      try {
        await context.route('**/*', request => new URL(request.request().url()).origin === base.origin
          && ['GET', 'HEAD'].includes(request.request().method()) ? request.continue() : request.abort());
        await context.routeWebSocket('**/*', socket => socket.close());
        await context.addInitScript(({ key, creditKey, initialSession }) => {
          const storage = initialSession === null ? localStorage : sessionStorage;
          if (initialSession !== null && storage.getItem(key) === null) storage.setItem(key, initialSession);
          const write = Storage.prototype.setItem;
          window.drillWrites = [];
          window.drillCredits = [];
          window.blockDrillWrite = false;
          Storage.prototype.setItem = function (k, value) {
            if (this === localStorage && k === creditKey) window.drillCredits.push(String(value));
            if (this === storage && k === key) {
              window.drillWrites.push(String(value));
              if (window.blockDrillWrite) return;
            }
            return write.call(this, k, value);
          };
        }, { key, creditKey, initialSession: batting ? sessionCard : null });
        const page = await context.newPage();
        page.setDefaultTimeout(12000);
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        const button = name => page.getByRole('button', { name, exact: true });
        const status = () => page.evaluate(({ key, careerKey, batting }) => ({
          raw: (batting ? sessionStorage : localStorage).getItem(key), career: localStorage.getItem(careerKey),
          local: localStorage.getItem(key), writes: window.drillWrites, credits: window.drillCredits,
        }), { key, careerKey, batting });
        const response = await page.goto(new URL(route, base).href, { waitUntil: 'domcontentloaded' });
        assert((await response.text()).includes('/assets/' + entry));
        if (closing) {
          await button('Resume closing set').click();
        } else {
          const drill = button(batting ? 'Pinch-Hit Series' : 'Inherited Runners');
          const guide = button("Let's Play!");
          await guide.or(drill).first().waitFor();
          if (await guide.isVisible()) await guide.click();
          await drill.click();
          await page.waitForFunction(({ key, batting }) => {
            const stored = (batting ? sessionStorage : localStorage).getItem(key);
            return JSON.parse(stored ?? 'null')?.open === true;
          }, { key, batting });
        }
        await page.evaluate(() => { window.drillWrites.length = 0; window.drillCredits.length = 0; window.blockDrillWrite = true; });
        const prior = await status();
        const prepared = closing ? closingFinal : batting
          ? JSON.stringify({ ...JSON.parse(prior.raw), atBats: [['contact'], ['take'], ['contact', 'offspeed']], best: 5 })
          : JSON.stringify({ ...JSON.parse(prior.raw), card: [['sinker']] });
        const retry = button(closing ? 'Retry set save' : 'Retry scorecard save');
        const result = closing ? '3 of 3 won in regulation.' : batting ? 'Series won · 5 RBI' : 'Lead held';
        await button(closing ? 'Protect the rim' : batting ? 'Sit on offspeed' : 'Sinker down').click();
        await page.getByText(result, { exact: true }).waitFor();
        const refused = await status();
        assert.equal(refused.raw, prior.raw, choice + ' kept original bytes');
        assert.deepEqual(refused.writes, [prepared], choice + ' attempted one prepared save');
        assert.deepEqual(refused.credits, [], choice + ' credited before save readback');
        await retry.waitFor();
        await page.evaluate(() => { window.blockDrillWrite = false; });
        await retry.click();
        await page.waitForFunction(({ key, creditKey, batting, closing, prepared }) => {
          if ((batting ? sessionStorage : localStorage).getItem(key) !== prepared) return false;
          return !closing || JSON.parse(localStorage.getItem(creditKey) ?? 'null')?.slugs?.includes('closing-time') === true;
        }, { key, creditKey, batting, closing, prepared });
        await retry.waitFor({ state: 'hidden' });
        const accepted = await status();
        assert.equal(accepted.raw, prepared, choice + ' saved the same prepared bytes');
        assert.deepEqual(accepted.writes, [prepared, prepared]);
        assert.equal(accepted.career, prior.career);
        if (batting) assert.equal(accepted.local, localWitness);
        assert.equal(accepted.credits.length, closing ? 1 : 0);
        if (closing) assert(JSON.parse(accepted.credits[0]).slugs.includes('closing-time'));
        await page.reload({ waitUntil: 'domcontentloaded' });
        if (closing) await button('Open set results').click();
        await page.getByText(result, { exact: true }).waitFor();
        const reopened = await status();
        assert.equal(reopened.raw, prepared);
        assert.deepEqual(reopened.writes, []);
        assert.deepEqual(reopened.credits, []);
        if (batting) {
          assert.equal(reopened.local, localWitness);
          await page.getByText('Target 3 RBI · Best in this tab 5 RBI', { exact: true }).waitFor();
        }
        if (choice === 'pitching-peer') {
          await page.evaluate(() => { window.blockDrillWrite = true; });
          await button('Next inning').click();
          await retry.waitFor();
          const moving = JSON.stringify({ ...JSON.parse(prepared), card: [['sinker'], []] });
          const stale = await status();
          assert.equal(stale.raw, prepared);
          assert.deepEqual(stale.writes, [moving]);

          const peer = await context.newPage();
          try {
            await peer.goto(new URL(route, base).href, { waitUntil: 'domcontentloaded' });
            await peer.getByRole('button', { name: 'Next inning', exact: true }).click();
            await peer.getByRole('button', { name: 'Fastball up', exact: true }).click();
            const peerCard = JSON.stringify({ ...JSON.parse(prepared), card: [['sinker'], ['fastball']] });
            await peer.waitForFunction(({ key, peerCard }) => localStorage.getItem(key) === peerCard, { key, peerCard });

            await page.evaluate(() => { window.blockDrillWrite = false; });
            await button('Back to career').click();
            await page.getByRole('dialog', { name: 'Inherited Runners' }).waitFor({ state: 'hidden' });
            const protectedPeer = await status();
            assert.equal(protectedPeer.raw, peerCard, 'An ordinary close must preserve an accepted peer pitch.');
            assert.deepEqual(protectedPeer.writes, [moving], 'The stale close must issue no new write.');
            assert.equal(protectedPeer.career, prior.career);
            await page.reload({ waitUntil: 'domcontentloaded' });
            await page.getByText('Count 3-2 · Pitch 2', { exact: true }).waitFor();
            assert.equal((await status()).raw, peerCard);
            console.log('pitching-peer ' + width + 'px: regular stale close kept the accepted peer aftermath and exact reload.');
          } finally { await peer.close(); }
        }
        assert.deepEqual(errors, []);
        console.log(`${choice} ${width}px ${entry}: refused bytes stayed exact, one retry reopened, SHA-256 ${sha(prepared)}`);
      } finally { await context.close(); }
    }
  }
} finally { await browser.close(); }
