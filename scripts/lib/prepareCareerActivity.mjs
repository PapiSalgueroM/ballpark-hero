import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// recordActivity lazily imports the shipped account client. Its one-time
// storage check draws two random numbers, even for an offline guest. Finish
// that import before installing the gameplay seed. Keep the actual recorder,
// transport guard and every draw during the action intact.
const clients = readdirSync('dist/assets').filter(name =>
  /^client-[\w-]+\.js$/.test(name) && readFileSync('dist/assets/' + name, 'utf8').includes('lswt-'));
assert.equal(clients.length, 1, 'One shipped account client with its storage probe');

// A second import on the same document does no work. Comparing the save
// across extra browser round trips there can instead straddle the automatic
// Ballon d'Or reveal. A reload must always run the import and byte check again.
const ready = new WeakSet();
const observed = new WeakSet();
export async function prepareCareerActivity(page, bytes) {
  if (ready.has(page)) return;
  if (!observed.has(page)) {
    observed.add(page);
    page.on('framenavigated', frame => {
      if (frame === page.mainFrame()) ready.delete(page);
    });
  }
  const before = await bytes();
  await page.evaluate(async file => {
    const asset = new URL('/assets/' + file, location.origin);
    await import(asset.href);
  }, clients[0]);
  assert.equal(await bytes(), before, 'Account client initialization preserves the entire career save');
  ready.add(page);
}
