import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// recordActivity lazily imports the shipped account client. Its one-time
// storage check draws two random numbers, even for an offline guest. Finish
// that import before installing the gameplay seed. Keep the actual recorder,
// transport guard and every draw during the action intact.
const clients = readdirSync('dist/assets').filter(name =>
  /^client-[\w-]+\.js$/.test(name) && readFileSync('dist/assets/' + name, 'utf8').includes('lswt-'));
assert.equal(clients.length, 1, 'One shipped account client with its storage probe');

export async function prepareCareerActivity(page, bytes) {
  const before = await bytes();
  await page.evaluate(async file => {
    const asset = new URL('/assets/' + file, location.origin);
    await import(asset.href);
  }, clients[0]);
  assert.equal(await bytes(), before, 'Account client initialization preserves the entire career save');
}
