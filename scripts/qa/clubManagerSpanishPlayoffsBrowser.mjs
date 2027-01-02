// Run against a local production preview. Generate the two real legs with
// the career engine, then take over the second leg in a disposable browser.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

async function fixture() {
  const dir = await mkdtemp(join(tmpdir(), 'segunda-'));
  try {
    const outfile = join(dir, 'promotion.cjs');
    await build({
      stdin: { contents: `
        import { leagueRounds, playNextEntry, startCareer, SAVE_KEY } from '@/lib/clubManager';
        import { mulberry32 } from '@/lib/leagueCore';
        Math.random = mulberry32(542);
        let c = startCareer('Girona','now',undefined,undefined,undefined,undefined,{ spanishPlayoffs:true });
        const names = c.leagueClubs.filter(name => name !== c.clubName);
        names.splice(2,0,c.clubName);
        const table = (names, games) => names.map((club, i) => {
          const pts = games * 3 - 5 - 4 * i, w = Math.floor(pts / 3), d = pts % 3;
          return { club, w, d, l: games-w-d, pts, gf: games*2-i, ga:i };
        });
        c.table = table(names,37);
        for (const world of Object.values(c.world)) {
          world.round = leagueRounds(world.table.length);
          if (world.table.length === 20) world.table = table(world.table.map(row=>row.club),world.round);
        }
        c.week = c.calendar.findIndex(entry => entry.type === 'league' && entry.round === 37);
        c.boardConfidence = 100;
        const advance = () => c = playNextEntry(c,{skipHalftime:true,noCoach:true}).state;
        advance();
        Math.random = mulberry32(2);
        advance(); advance(); advance();
        module.exports = { save:JSON.stringify(c), key:SAVE_KEY };
      `, resolveDir: process.cwd() },
      bundle: true, platform: 'node', alias: { '@': resolve('src') }, outfile, logLevel: 'error',
    });
    return createRequire(import.meta.url)(outfile);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const { save, key } = await fixture();
const state = JSON.parse(save);
const field = state.spanishPlayoffs;
assert.ok(field.final.leg1 && !field.final.winner && field.final.away === state.clubName);
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const browser = await chromium.launch({ timeout: 150000 });
try {
  for (const width of [320, 1366]) {
    const context = await browser.newContext({ viewport: { width, height: 860 }, hasTouch: width === 320,
      serviceWorkers: 'block', reducedMotion: width === 320 ? 'reduce' : 'no-preference',
      storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'dukb-theme', value: width === 320 ? 'dark' : 'light' },
        { name: key, value: save }, { name: 'cookie-consent', value: 'essential' },
      ] }] } });
    try {
      await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
        ? r.continue() : r.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(90000);
      const errors = [];
      page.on('pageerror', error => errors.push(String(error)));
      const read = () => page.evaluate(k => localStorage.getItem(k), key);
      const press = async target => width === 320 ? target.tap() : target.click();
      const tab = name => page.getByRole('tab', { name, exact: true });
      const resume = () => press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      const card = page.getByRole('region', { name: 'Segunda promotion' });
      const check = async stage => {
        await card.waitFor();
        const tables = card.getByRole('table');
        assert.equal(await tables.count(), 3);
        const stored = JSON.parse(await read()).spanishPlayoffs;
        for (const [i, tie] of [...stored.semis, stored.final].entries()) {
          for (const [row, side] of ['home', 'away'].entries()) {
            const line = tables.nth(i).locator('tbody tr').nth(row);
            assert((await line.getByRole('rowheader').textContent()).includes(tie[side]));
            const key = side + 'Goals';
            assert.deepEqual(await line.getByRole('cell').allTextContents(), [
              String(tie.leg1[key]), String(tie.leg2?.[key] ?? '–'), String(tie.leg1[key] + (tie.leg2?.[key] ?? 0)),
            ]);
          }
        }
        assert(await card.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
          document.documentElement.scrollWidth <= innerWidth + 1), 'Playoff board overflow');
        assert.equal(await page.locator('html').evaluate(el => el.classList.contains('light')), width !== 320);
        // Measure the winning rows against the card and its translucent score box.
        const contrasts = await card.evaluate(el => {
          const rgba = str => str.match(/[0-9.]+/g).map(Number);
          const luminance = rgb => rgb.slice(0, 3).reduce((sum, channel, i) => {
            const value = channel / 255;
            return sum + [0.2126, 0.7152, 0.0722][i] * (value <= 0.04045
              ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
          }, 0);
          const card = rgba(getComputedStyle(el).backgroundColor);
          return [...el.querySelectorAll('tbody tr.text-primary')].map(row => {
            const box = rgba(getComputedStyle(row.closest('table').parentElement).backgroundColor);
            const opacity = box[3] ?? 1;
            const bg = luminance(card.map((channel, i) => channel * (1 - opacity) + box[i] * opacity));
            const ink = luminance(rgba(getComputedStyle(row).color));
            return (Math.max(ink, bg) + 0.05) / (Math.min(ink, bg) + 0.05);
          });
        });
        assert.equal(contrasts.length, stored.final.winner ? 3 : 2);
        assert(contrasts.every(ratio => ratio >= 4.5), 'Winner contrast ' + contrasts.join(', '));
        if (stage === 'review') console.log(width, 'Minimum winner contrast', Math.min(...contrasts).toFixed(2));
        if (process.env.SHOTS) await card.screenshot({ path: join(process.env.SHOTS, 'segunda-' + width + '-' + stage + '.png') });
      };
      try {
        await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
        await resume();
        await tab('Table').waitFor();
        // Loading may migrate older data or initialize defaults. Compare
        // against the restored save and check the actual draw independently.
        const resumed = await read();
        assert.deepEqual(JSON.parse(resumed).spanishPlayoffs, field);
        assert.deepEqual(JSON.parse(resumed).table, state.table);
        await press(tab('Table'));
        await check('draw');
        assert.ok(await read() === resumed, 'Opening the table changed the saved draw');
        await press(tab('Home'));
        await press(page.locator('[data-cm-way="quick"]'));
        const next = page.getByRole('button', { name: 'Continue', exact: true });
        await next.waitFor();
        await press(next);
        await check('review');
        const settled = JSON.parse(await read());
        assert.ok(settled.pendingSummary);
        assert.deepEqual(settled.table, state.table);
        assert.deepEqual(settled.spanishPlayoffs.semis, field.semis);
        const final = settled.spanishPlayoffs.final;
        assert.deepEqual(final.leg1, field.final.leg1);
        assert.ok(final.leg2 && !final.pens);
        assert.equal(final.winner, final.homeGoals > final.awayGoals ? final.home : final.away);
        assert.equal(settled.pendingSummary.fate === 'up', final.winner === state.clubName);
        const before = await read();
        await page.reload({ waitUntil: 'domcontentloaded' });
        await resume();
        await check('reload');
        assert.ok(await read() === before, 'A completed final was replayed on reload');
        assert.deepEqual(errors, []);
        console.log(width, 'Both legs, aggregate, final, league finish, promotion and reload passed');
      } catch (error) {
        if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'segunda-failure-' + width + '.png') });
        throw error;
      }
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
