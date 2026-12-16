import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.CM_MODELED_BOARD_PORT || 45297);
const site = 'http://127.0.0.1:' + port;
const key = 'dukb-club-manager-save';
const { outputFiles } = await build({
  stdin: { contents: `
    import { startCareer } from './src/lib/clubManager';
    export const saved = ['Incheon United', 'Avispa Fukuoka'].map(club => startCareer(club));
  `, loader: 'ts', resolveDir: process.cwd() },
  tsconfig: 'tsconfig.app.json', platform: 'node', bundle: true, write: false, format: 'esm',
});
const { saved } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'inherit', windowsHide: true });
let browser;

async function openBoard(page) {
  await page.goto(site + '/club-manager', { waitUntil: 'domcontentloaded' });
  await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).click();
  await page.getByRole('button').filter({ hasText: /patience/i }).click();
  await page.getByText(/Board expectations/).waitFor();
}

try {
  for (let attempt = 0; !(await fetch(site + '/robots.txt').then(res => res.ok, () => false)); attempt++) {
    assert(attempt < 60, 'The built site did not start');
    await delay(200);
  }
  browser = await chromium.launch();
  for (const width of [390, 1280]) for (const career of saved) {
    const context = await browser.newContext({
      viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site, localStorage: [
        { name: key, value: JSON.stringify(career) }, { name: 'cookie-consent', value: 'essential' },
      ] }] },
    });
    try {
      await context.route('**/*', request => new URL(request.request().url()).origin === site ? request.continue() : request.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage();
      page.setDefaultTimeout(13000);
      const read = () => page.evaluate(name => localStorage.getItem(name), key);
      await openBoard(page);
      await page.getByText('Finish in the top half', { exact: true }).waitFor();
      const accepted = await read();
      const state = JSON.parse(accepted);
      const objective = state.boardObjectives.find(row => row.id === 'league');
      assert.deepEqual(objective, { id: 'league', label: 'Finish in the top half', target: state.table.length / 2 });
      await openBoard(page);
      assert.ok(await read() === accepted, 'Opening an accepted new objective changed its save');

      const oldLabel = career.clubName === 'Incheon United' ? 'Win the K League 1' : 'Win the J1 League';
      state.boardObjectives = state.boardObjectives.map(row => row.id === 'league' ? { ...row, label: oldLabel, target: 1 } : row);
      const legacy = JSON.stringify(state);
      await page.evaluate(({ storageKey, bytes }) => localStorage.setItem(storageKey, bytes), { storageKey: key, bytes: legacy });
      await openBoard(page);
      await page.getByText(oldLabel, { exact: true }).waitFor();
      assert.ok(await read() === legacy, 'Opening the older objective changed its save');
      console.log(`${career.clubName} at ${width}px: new top-half target and exact earlier title objective verified.`);
    } finally {
      await context.close();
    }
  }
} finally {
  try { await browser?.close(); } finally { host.kill(); }
}
