// Compare a real phone session with the same seeded round in the engine.
// Use a local production preview. The two browser contexts are disposable.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';
import { bundleTransferBrief, seeded } from './careerTransferBriefKit.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const key = 'soccerCareerSave';
const { value: { engine, saves } } = await bundleTransferBrief();
const { value: start } = seeded(3107, () => {
  const stats = { pace: 70, shooting: 71, passing: 67, dribbling: 65, defending: 52, physical: 60, reflexes: 40 };
  const created = engine.initCareer('Taylor River', 'England', 'ST', '2020-24', stats, 66, 2023, engine.FALLBACK_CLUBS, null, 90);
  const contract = engine.advanceYouthYear(created, engine.FALLBACK_CLUBS, true);
  const pro = engine.acceptOffer(contract, contract.pendingOffers[0]);
  // Add the simulated record to an idle phone without any post-season modal.
  const season = engine.advanceProSeason(structuredClone(pro), engine.FALLBACK_CLUBS).seasons.at(-1);
  assert.equal(season.type, 'playing');
  return { ...pro, seasons: [...pro.seasons, season], netWorth: 2, morale: 60 };
});
const folder = await mkdtemp(join(tmpdir(), 'dukb-quiz-'));
const round = async () => {
  const outfile = join(folder, 'quiz.mjs');
  await build({ entryPoints: ['src/lib/soccerArcade.ts'], outfile, bundle: true, platform: 'node', format: 'esm',
    alias: { '@': './src' }, define: { 'import.meta.env': '{"PROD":true,"DEV":false}' } });
  return (await import(pathToFileURL(outfile).href)).arcadeQuestions(start, true);
};
const questions = await round().finally(() => rm(folder, { recursive: true, force: true }));
assert.equal(questions.length, 3);
const raw = saves.serializeSoccerCareerSave(start, 1);
const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [320, 1366]) {
    const touch = width === 320;
    const context = await browser.newContext({ viewport: { width, height: touch ? 650 : 820 }, hasTouch: touch,
      serviceWorkers: 'block', reducedMotion: touch ? 'reduce' : 'no-preference',
      storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'dukb-soccer-currency', value: touch ? 'BRL' : 'EUR' },
        { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' }, { name: key, value: raw },
      ] }] } });
    try {
      await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
        ? r.continue() : r.abort());
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', err => errors.push(err.message));
      page.setDefaultTimeout(90000);
      const panel = page.getByRole('dialog', { name: /Your phone|Seu celular/ });
      const button = name => panel.getByRole('button', { name, exact: typeof name === 'string' });
      const click = el => touch ? el.tap() : el.click();
      const press = name => click(button(name));
      const read = () => page.evaluate(k => localStorage.getItem(k), key);
      const open = async () => {
        await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
        await click(page.getByRole('link', { name: 'Resume slot 1' }));
        await click(page.getByRole('button', { name: 'Open your phone', exact: true }));
        await press(/Quiz/);
      };
      const fit = async label => {
        const issues = await panel.evaluate(el => {
          const rect = el.getBoundingClientRect();
          const bad = [];
          if (rect.top < -1 || rect.bottom > innerHeight + 1 || rect.left < -1 || rect.right > innerWidth + 1) bad.push('viewport');
          if (!el.contains(document.activeElement)) bad.push('focus');
          for (const child of el.querySelectorAll('button, p, li, div.overflow-y-auto')) {
            if (child.clientWidth && child.scrollWidth > child.clientWidth + 1) bad.push(child.textContent);
            if (child.tagName === 'BUTTON' && child.getBoundingClientRect().height < 43.5) bad.push(child.textContent);
          }
          return bad;
        });
        if (process.env.SHOTS) await panel.screenshot({ path: join(process.env.SHOTS, 'quiz-' + width + '-' + label + '.png') });
        assert.deepEqual(issues, [], label);
      };
      try {
        await open();
        const before = await read();
        await press('Português');
        const right = touch ? 3 : 2;
        for (const [i, q] of questions.entries()) {
          await panel.getByText(q.q, { exact: true }).waitFor();
          await press(q.options[i < right ? q.answer : (q.answer + 1) % 4]);
          const next = i === 2 ? 'Ver resultado' : 'Próxima';
          await button(next).waitFor();
          assert(await button(next).evaluate(el => document.activeElement === el));
          await fit('reply-' + i);
          if (i === 0) {
            await press('English');
            await button('Next one').waitFor();
            await press('Português');
            assert(await button(q.options[q.answer]).isDisabled());
          }
          assert.equal(await read(), before);
          await press(next);
        }
        await panel.getByText(right + '/3', { exact: true }).waitFor();
        await fit('result');
        const result = await panel.innerText();
        assert(result.includes(touch ? 'Você ganhou R$' : 'Moral +1'));
        assert.equal(result.includes('Sua resposta'), !touch);
        const seen = await read();
        const expected = engine.applyMoneyAction(saves.parseSoccerCareerSave(before), { t: 'arcade', right }).state;
        const actual = saves.parseSoccerCareerSave(seen);
        for (const field of ['money', 'netWorth', 'morale', 'events', 'phone']) assert.deepEqual(actual[field], expected[field], field);
        await open();
        await panel.getByText(/Volte na próxima temporada/).waitFor();
        await fit('reopened');
        assert.equal(await read(), seen);
        assert.deepEqual(errors, []);
        console.log(width, 'quiz', right, 'correct, focus, language, rewards and reload passed');
      } catch (e) {
        if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'quiz-failure-' + width + '.png') });
        throw e;
      }
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
