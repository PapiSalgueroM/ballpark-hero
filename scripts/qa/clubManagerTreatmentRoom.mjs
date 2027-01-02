// Called by clubManagerInjuryComparison.mjs --prior /path/to/08fa006c3 --browser.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

export async function checkTreatmentRoom(cm, save) {
  const original = JSON.parse(save);
  const state = cm.loadCareer(save);
  const records = s => s.squad.map(p => [p.id, p.injuryWeeks, p.matchInjury ?? null, p.majorInjury ?? null, p.suspendedMatches]);
  assert.deepEqual(records(state), records(original));
  const out = state.squad.filter(p => !cm.isAvailable(p));
  const ready = cm.withUpcomingMatchAvailability(state).squad.filter(cm.isAvailable);
  const returning = out.filter(p => ready.some(q => q.id === p.id));
  assert.equal(state.clubName, 'Crystal Palace');
  assert.equal(out.filter(p => p.injuryWeeks > 0).length, 6);
  assert.equal(returning.length, 2);
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
    ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    for (const [width, height] of [[1280, 720], [320, 568]]) {
      const touch = width === 320;
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: touch ? 1 : 1.5,
        serviceWorkers: 'block', hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
      await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
        ? r.continue() : r.abort());
      await context.addInitScript(({ key, save, origin }) => {
        if (window !== window.top || location.origin !== origin || sessionStorage.getItem('seeded')) return;
        sessionStorage.setItem('seeded', 'yes');
        localStorage.setItem('cookie-consent', 'essential');
        localStorage.setItem(key, save);
      }, { key: cm.SAVE_KEY, save, origin });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      const press = el => touch ? el.tap() : el.click();
      try {
        for (const reload of [false, true]) {
          if (reload) await page.reload();
          else await page.goto(origin + '/club-manager');
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
          const backup = page.getByRole('region', { name: 'Your kept aside save' });
          if (reload) {
            // The prior build's original is still available. Keep it, and
            // clear the recovery prompt before checking visible content.
            await press(backup.getByRole('button', { name: 'Leave it aside' }));
            await backup.waitFor({ state: 'hidden' });
            console.log(engine.name(), width, 'left the original backup aside');
          }
          const tile = page.locator('[data-cm-hub-tiles]').getByRole('button', { name: /Treatment/ });
          await tile.waitFor();
          assert.ok((await tile.innerText()).includes(out.length + ' out now'));
          await tile.evaluate(el => el.scrollIntoView({ block: 'center' }));
          await press(tile);
          const panel = page.locator('[data-cm-hub] h3').filter({ hasText: /^\s*Treatment room\s*$/ }).locator('..');
          await panel.waitFor();
          const rows = panel.locator('[data-cm-absence]');
          await rows.first().waitFor();
          await panel.evaluate(el => el.scrollIntoView({ block: 'center' }));
          const visible = await rows.evaluateAll(els => els.every(el => {
            const box = el.getBoundingClientRect();
            return el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
          }));
          assert.ok(visible, 'something covers a player row');
          const shown = await rows.evaluateAll(els => els.map(el => [el.dataset.cmAbsence, el.innerText, el.scrollWidth - el.clientWidth]));
          assert.equal(shown.length, out.length);
          for (const p of out) {
            const [, text, overflow] = shown.find(([id]) => id === String(p.id));
            assert.ok(text.includes(p.name));
            assert.ok(overflow <= 1);
            assert.equal(text.includes('Due back by kickoff'), returning.includes(p));
            if (p.suspendedMatches) assert.ok(text.includes('Banned for ' + p.suspendedMatches));
            if (p.matchInjury) assert.ok(text.includes('out in total'));
          }
          const persisted = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), cm.SAVE_KEY);
          assert.deepEqual(records(persisted), records(original));
          assert.deepEqual(errors, []);
          if (process.env.SHOTS && reload) await panel.screenshot({ scale: 'css',
            path: join(process.env.SHOTS, 'treatment-' + engine.name() + '-' + width + '.png') });
          console.log(engine.name(), width, height, reload ? 'reload' : 'initial', out.length, 'out now,', returning.length, 'back by kickoff');
        }
      } catch (error) {
        console.log((await page.locator('body').innerText()).slice(0, 330), errors.slice(0, 2));
        throw error;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
