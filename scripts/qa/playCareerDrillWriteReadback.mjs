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
const choices = process.env.DRILL_CASE ? [process.env.DRILL_CASE] : ['closing', 'pitching'];
const sha = value => createHash('sha256').update(value).digest('hex');

const { outputFiles } = await build({
  stdin: { loader: 'ts', resolveDir: process.cwd(), contents: `
    import { keyedRng } from './src/lib/keyedRng';
    import { MLB_ARCHETYPES, startMlbCareer } from './src/lib/mlbMyCareer';
    export { CLOSING_KEY as closingKey } from './src/lib/nbaClosingTime';
    const c = startMlbCareer('Archive arm', 'SP', MLB_ARCHETYPES.SP[0], keyedRng('bullpen:SP'), null, 'y2004');
    export const starter = JSON.stringify({ c, phase: 'season', teamQuality: 72, coach: null });
  ` },
  tsconfig: 'tsconfig.app.json', platform: 'node', bundle: true, write: false, format: 'esm',
});
const { starter, closingKey } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

const careerKey = 'mlb-my-career-save-v1';
const pitchingKey = 'dukb-mlb-inherited-runners-v1';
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
      assert(['closing', 'pitching'].includes(choice));
      const closing = choice === 'closing';
      const route = closing ? closingRoute : pitchingRoute;
      const key = closing ? closingKey : pitchingKey;
      const context = await browser.newContext({
        viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
        storageState: { cookies: [], origins: [{ origin: base.origin, localStorage: [
          { name: 'cookie-consent', value: 'essential' },
          { name: 'dukb-guest-handle', value: 'AuditBaller-72' },
          { name: closingKey, value: opening },
          { name: careerKey, value: starter },
        ] }] },
      });
      try {
        await context.route('**/*', request => new URL(request.request().url()).origin === base.origin
          && ['GET', 'HEAD'].includes(request.request().method()) ? request.continue() : request.abort());
        await context.routeWebSocket('**/*', socket => socket.close());
        await context.addInitScript(({ key, creditKey }) => {
          const write = Storage.prototype.setItem;
          window.drillWrites = [];
          window.drillCredits = [];
          window.blockDrillWrite = false;
          Storage.prototype.setItem = function (k, value) {
            if (this === localStorage && k === creditKey) window.drillCredits.push(String(value));
            if (this === localStorage && k === key) {
              window.drillWrites.push(String(value));
              if (window.blockDrillWrite) return;
            }
            return write.call(this, k, value);
          };
        }, { key, creditKey });
        const page = await context.newPage();
        page.setDefaultTimeout(12000);
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        const button = name => page.getByRole('button', { name, exact: true });
        const status = () => page.evaluate(({ key, careerKey }) => ({
          raw: localStorage.getItem(key), career: localStorage.getItem(careerKey),
          writes: window.drillWrites, credits: window.drillCredits,
        }), { key, careerKey });
        const response = await page.goto(new URL(route, base).href, { waitUntil: 'domcontentloaded' });
        assert((await response.text()).includes('/assets/' + entry));
        if (closing) {
          await button('Resume closing set').click();
        } else {
          const drill = button('Inherited Runners');
          const guide = button("Let's Play!");
          await guide.or(drill).first().waitFor();
          if (await guide.isVisible()) await guide.click();
          await drill.click();
        }
        await page.evaluate(() => { window.drillWrites.length = 0; window.drillCredits.length = 0; window.blockDrillWrite = true; });
        const prior = await status();
        const prepared = closing ? closingFinal : JSON.stringify({ ...JSON.parse(prior.raw), card: [['sinker']] });
        const retry = button(closing ? 'Retry set save' : 'Retry scorecard save');
        const result = closing ? '3 of 3 won in regulation.' : 'Lead held';
        await button(closing ? 'Protect the rim' : 'Sinker down').click();
        await page.getByText(result, { exact: true }).waitFor();
        const refused = await status();
        assert.equal(refused.raw, prior.raw, choice + ' kept original bytes');
        assert.deepEqual(refused.writes, [prepared], choice + ' attempted one prepared save');
        assert.deepEqual(refused.credits, [], choice + ' credited before save readback');
        await retry.waitFor();
        await page.evaluate(() => { window.blockDrillWrite = false; });
        await retry.click();
        await retry.waitFor({ state: 'hidden' });
        const accepted = await status();
        assert.equal(accepted.raw, prepared, choice + ' saved the same prepared bytes');
        assert.deepEqual(accepted.writes, [prepared, prepared]);
        assert.equal(accepted.career, prior.career);
        assert.equal(accepted.credits.length, closing ? 1 : 0);
        if (closing) assert(JSON.parse(accepted.credits[0]).slugs.includes('closing-time'));
        await page.reload({ waitUntil: 'domcontentloaded' });
        if (closing) await button('Open set results').click();
        await page.getByText(result, { exact: true }).waitFor();
        const reopened = await status();
        assert.equal(reopened.raw, prepared);
        assert.deepEqual(reopened.writes, []);
        assert.deepEqual(reopened.credits, []);
        assert.deepEqual(errors, []);
        console.log(`${choice} ${width}px ${entry}: refused bytes stayed exact, one retry reopened, SHA-256 ${sha(prepared)}`);
      } finally { await context.close(); }
    }
  }
} finally { await browser.close(); }
