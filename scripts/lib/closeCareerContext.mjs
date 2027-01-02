import assert from 'node:assert/strict';

// Read the served bytes with the guarded Node transport, just like Home.
// Do not leave Playwright holding a fetch response while closing a page.
export async function serveCareerAsset(route, base) {
  const request = route.request();
  const url = new URL(request.url());
  assert.equal(url.origin, base);
  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(url.protocol, 'http:');
  assert.equal(request.method(), 'GET');
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(30000) });
  await route.fulfill({
    status: response.status,
    contentType: response.headers.get('content-type') ?? 'application/octet-stream',
    headers: { 'cache-control': response.headers.get('cache-control') ?? 'no-store' },
    body: Buffer.from(await response.arrayBuffer()),
  });
}

// Stop new loads and finish existing handlers while their context is live.
export async function closeCareerContext(context) {
  for (const page of context.pages()) {
    await page.unrouteAll({ behavior: 'wait' });
    await page.route('**/*', route => route.abort());
  }
  await context.unrouteAll({ behavior: 'wait' });
  await context.close();
}
