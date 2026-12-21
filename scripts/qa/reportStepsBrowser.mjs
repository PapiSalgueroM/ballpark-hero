// Production browser check with a disposable queue. Intercept every API
// call locally, including the direct fallback. Never submit a real report.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '../lib/playwrightLoader.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const user = { id: '11110000-0000-4000-8000-000000000001', role: 'authenticated', user_metadata: {}, app_metadata: {}, email: 'fixture@example.test' };
const sessionKey = readFileSync('src/integrations/supabase/clientReady.ts', 'utf8').match(/AUTH_STORAGE_KEY = '([^']+)'/)[1];
const headers = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'PATCH, POST, GET, OPTIONS', 'Content-Type': 'application/json' };

const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [360, 1366]) {
    const touch = width === 360;
    const ctx = await browser.newContext({ viewport: { width, height: 860 }, hasTouch: touch, reducedMotion: 'reduce', serviceWorkers: 'block' });
    const relays = [], inserts = [], edits = [];
    let durable = 'new';
    const reportId = '22220000-0000-4000-8000-000000000002';
    await ctx.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url()), path = url.pathname;
      if (url.origin === origin && request.method() === 'GET') return route.continue();
      const send = obj => route.fulfill({ status: 200, headers, body: JSON.stringify(obj) });
      if (request.method() === 'OPTIONS') return send({});
      if (path === '/functions/v1/report-relay') {
        relays.push(request.postDataJSON());
        return send({ ok: relays.length === 1 });
      }
      if (path === '/auth/v1/user') return send(user);
      if (path === '/rest/v1/user_roles') return send([{ role: 'admin' }]);
      if (path !== '/rest/v1/question_reports') return route.abort();
      if (request.method() === 'POST') {
        inserts.push(request.postDataJSON());
        return send([]);
      }
      if (request.method() === 'GET') {
        const row = { ...relays[0], id: reportId, emailed: true, admin_note: null, status: durable, resolved: false,
          created_at: '2026-12-20T01:00:00Z', resolved_at: null, priority: 'high', fix_ref: null };
        const frames = ['Grid-A.js:1:8', 'Grid-B.js:1:8', 'Grid-A.js:1:8'].map((frame, i) => ({
          ...row, id: '11110000-1000-4000-8000-00000000008' + i, description: 'Page failed to load.',
          game_context: { path: '/soccer-grid', diagnostics: { renderFailure: 'TypeError ' + frame } },
        }));
        return send([row, { ...row, ...inserts[0], id: '11110000-1000-4000-8000-000000000077' }, ...frames]);
      }
      if (request.method() === 'PATCH') {
        const status = url.searchParams.get('status');
        edits.push([status, request.postDataJSON().status]);
        if (status !== 'eq.' + durable || url.searchParams.get('id') !== 'eq.' + reportId) return send([]);
        durable = request.postDataJSON().status;
        return send([{ id: reportId }]);
      }
      return route.abort();
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(60000);
    await p.addInitScript(() => localStorage.setItem('cookie-consent', 'essential'));
    const errors = [];
    p.on('pageerror', error => errors.push(error.message));
    const press = el => touch ? el.tap() : el.press('Enter');
    const fit = async el => assert(await el.evaluate(node => node.scrollWidth <= node.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1));
    const shot = async name => {
      if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'report-' + name + '-' + width + '.png') });
    };
    try {
      for (const footer of [true, false]) {
        await p.goto(origin + (footer ? '/about' : '/perfect-season-nba'), { waitUntil: 'domcontentloaded' });
        const parent = p.locator(footer ? '#root footer' : '#root [data-seo-content] > [data-no-prerender]');
        await press(parent.getByRole('button', { name: 'Report a problem', exact: true }));
        const dialog = p.getByRole('dialog', { name: 'Report a problem' });
        const button = name => dialog.getByRole('button', { name, exact: true });
        if (footer) await dialog.getByLabel('Affected game').selectOption('soccer-career');
        await press(button('Bug'));
        await dialog.getByLabel('Specific issue (optional)').selectOption('Save or load');
        await dialog.getByLabel('Describe the problem').fill('The season starts over.');
        await dialog.getByRole('checkbox', { name: /Include game and browser details/ }).uncheck();
        await press(button('Add steps to reproduce'));
        await dialog.getByLabel('Steps to reproduce').fill('1. Finish the cup\n2. Load slot 3');
        await dialog.getByLabel('Expected result').fill('Resume after the final.');
        await dialog.getByLabel('How often does it happen?').selectOption('Every time');
        await fit(dialog);
        await shot(footer ? 'steps' : 'game');
        if (!footer) await press(button('Exclude steps from report'));
        await press(button(footer ? 'Send report' : 'Submit Report'));
        await dialog.getByText(footer ? 'Got it, thank you!' : 'Thanks for reporting!').waitFor();
      }
      assert.equal(relays.length, 2);
      assert.equal(relays[0].description, 'Save or load: The season starts over.\n\nSteps to reproduce\n1. Finish the cup\n2. Load slot 3\n\nExpected result\nResume after the final.\n\nHow often\nEvery time');
      assert.equal(relays[0].game_type, 'soccer-career');
      assert.equal(relays[1].description, 'Save or load: The season starts over.');
      assert.deepEqual(inserts, [relays[1]]);
      for (const payload of relays) assert.deepEqual(Object.keys(payload.game_context).sort(), ['contextTruncated', 'date', 'path', 'source', 'submittedAt']);
      console.log(width, 'footer and game, included and excluded answers, diagnostics off, fallback matched');
      await p.evaluate(({ key, user }) => localStorage.setItem(key, JSON.stringify({
        access_token: 'isolated-fixture', refresh_token: 'isolated-fixture', expires_in: 7200,
        expires_at: Math.floor(Date.now() / 1000) + 7200, token_type: 'bearer', user,
      })), { key: sessionKey, user });
      await p.goto(origin + '/admin/reports', { waitUntil: 'domcontentloaded' });
      const card = p.locator('[data-report="' + reportId + '"]');
      await card.waitFor();
      await p.getByLabel('Report type').selectOption('steps');
      assert.equal(await p.locator('[data-report]').count(), 1);
      await p.getByRole('searchbox', { name: 'Search reports' }).fill('slot 3 every time');
      assert((await card.innerText()).includes(relays[0].description));
      await fit(card);
      await card.scrollIntoViewIfNeeded();
      await shot('queue');
      durable = 'investigating';
      const status = card.getByRole('combobox', { name: 'Status', exact: true });
      await status.selectOption('fixed');
      await card.getByText(/Reload this report/).waitFor();
      assert.equal(await status.inputValue(), 'new');
      assert.equal(durable, 'investigating');
      await p.reload({ waitUntil: 'domcontentloaded' });
      assert.equal(await status.inputValue(), 'investigating');
      await status.selectOption('confirmed');
      await card.getByRole('status', { name: 'Status save' }).filter({ hasText: /Saved/ }).waitFor();
      assert.equal(durable, 'confirmed');
      await p.getByLabel('Report type').selectOption('errors');
      const frames = p.getByRole('region', { name: 'Reported error reference' });
      await frames.nth(2).waitFor();
      assert.equal(await frames.count(), 3);
      const match = frames.filter({ hasText: 'Grid-A.js' }).first().getByRole('button', { name: 'Match this error reference' });
      await match.scrollIntoViewIfNeeded();
      await press(match);
      await p.getByRole('button', { name: 'Show all error references' }).waitFor();
      assert.equal(await frames.count(), 2);
      assert.equal(await frames.filter({ hasText: 'Grid-B.js' }).count(), 0);
      await fit(frames.first());
      await shot('error-filter');
      await press(p.getByRole('button', { name: 'Show all error references' }));
      await frames.nth(2).waitFor();
      console.log(width, 'matched two error references and returned to all three without a write');
      assert.deepEqual(edits, [['eq.new', 'fixed'], ['eq.investigating', 'confirmed']]);
      assert.deepEqual(errors, []);
      console.log(width, 'private filter and search, refused stale closure, refreshed and confirmed');
    } catch (error) {
      await shot('error');
      console.error(width, errors, (await p.locator('body').innerText()).slice(0, 275));
      throw error;
    } finally { await ctx.close(); }
  }
} finally { await browser.close(); }
