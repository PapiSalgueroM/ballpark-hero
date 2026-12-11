import './lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { answerConsent } from './lib/answerConsent.mjs';
import pw from './lib/playwrightLoader.mjs';

assert.equal(process.env.SIM_NETWORK, 'offline', 'Run this browser replay offline');
const root = new URL('../', import.meta.url);
const dir = path.resolve(fileURLToPath(root), process.env.F1_BINGO_BUILD || 'dist');
assert.ok(existsSync(path.join(dir, 'f1-bingo', 'index.html')), 'Missing the built /f1-bingo snapshot');
const control = process.env.F1_BINGO_REPLAY_CONTROL;
assert.ok(!control || control === 'wrong-square', 'Unknown F1 Bingo replay control');
const port = process.env.F1_BINGO_PORT || '4389';
const base = `http://127.0.0.1:${port}`;
const engine = await build({
  entryPoints: [fileURLToPath(new URL('src/lib/f1Bingo.ts', root))], bundle: true, write: false,
  format: 'esm', platform: 'node', alias: { '@': fileURLToPath(new URL('src', root)) },
});
const { dealF1Bingo } = await import(`data:text/javascript;base64,${Buffer.from(engine.outputFiles[0].text).toString('base64')}`);
const deal = dealF1Bingo('0.2');
const first = deal.deck.find(driver => deal.clues[0].fits(driver));
const second = deal.deck.find(driver => driver !== first && deal.clues[8].fits(driver));
assert.ok(first && second, 'The replay seed must have two distinct diagonal drivers');
const firstClue = deal.clues[0];
const playedClue = control ? deal.clues.find(clue => clue && !clue.fits(first)) : firstClue;
assert.ok(playedClue && (!control || playedClue.label !== firstClue.label), 'The control must play a different, invalid square');
const assignments = new Map([[first.name, playedClue.label], [second.name, deal.clues[8].label]]);

const server = spawn(process.execPath, [fileURLToPath(new URL('scripts/lib/hostLikeServer.mjs', root)), dir, port], { windowsHide: true });
let browser;
try {
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(([code]) => { throw new Error(`Local browser server exited with ${code}`); }),
  ]);
  browser = await pw.chromium.launch();
  for (const width of [320, 390, 768, 1366]) {
    const context = await browser.newContext({ viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
      await context.addInitScript(() => { Math.random = () => 0.2; });
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(base + '/f1-bingo', { waitUntil: 'domcontentloaded' });
      await answerConsent(page);
      const help = page.getByRole('dialog', { name: 'How to Play Formula 1 Bingo' });
      await help.getByText(/Lewis Hamilton fits World champion/).waitFor({ state: 'visible' });
      await help.getByRole('button', { name: "Let's Play!" }).click();
      await page.getByRole('button', { name: 'How to play', exact: true }).click();
      await help.getByText(/Sprint wins do not count/).waitFor({ state: 'visible' });
      await help.getByRole('button', { name: "Let's Play!" }).click();

      const board = page.getByRole('region', { name: 'Bingo board' });
      await board.getByRole('button', { name: 'Deal a board' }).click();
      let placed = 0;
      for (const driver of deal.deck) {
        await board.getByRole('heading', { name: driver.name, exact: true }).waitFor({ state: 'visible' });
        const label = assignments.get(driver.name);
        if (label) {
          await board.getByRole('button', { name: label, exact: true }).click();
          const feedback = board.getByRole('status').filter({ hasText: driver.name });
          await feedback.waitFor({ state: 'visible' });
          assert.equal(await feedback.textContent(), `${driver.name} fits “${label}”.`);
          await board.getByRole('button', { name: `${label} ${driver.name}`, exact: true }).waitFor({ state: 'visible' });
          placed++;
          if (placed === 2) break;
        } else {
          await board.getByRole('button', { name: 'Skip driver' }).click();
        }
      }
      await board.getByRole('heading', { name: 'Bingo!' }).waitFor({ state: 'visible' });
      await board.getByText('100/100 points', { exact: true }).waitFor({ state: 'visible' });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `Horizontal overflow at ${width}px`);
      assert.deepEqual(errors, [], `Page errors at ${width}px`);
      await board.getByRole('button', { name: 'Deal another board' }).click();
      await board.getByText('Driver 1 of 18 · 0/3 strikes', { exact: true }).waitFor({ state: 'visible' });
      console.log(`F1 Bingo ${width}px: rules reopen, a distinct-driver diagonal scores 100, new board resets, no overflow.`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser?.close();
  server.kill();
}
