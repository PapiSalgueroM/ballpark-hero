import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import pw from '../lib/playwrightLoader.mjs';
import { closeCareerContext, serveCareerAsset } from '../lib/closeCareerContext.mjs';

// Start closing a real context during a local asset request. The server
// explicitly holds its response until teardown starts.
const browser = await pw.chromium.launch({ headless: true });
try {
  for (let i = 0; i < 4; i++) {
    const started = Promise.withResolvers();
    const release = Promise.withResolvers();
    const order = [];
    const server = createServer(async (request, response) => {
      if (request.url === '/late') {
        started.resolve();
        await release.promise;
      }
      response.writeHead(200, { 'content-type': 'text/html' });
      response.end('<p>Local game</p>');
    });
    server.listen(0, '127.0.0.1');
    try {
      await once(server, 'listening');
      const context = await browser.newContext();
      const page = await context.newPage();
      const base = 'http://127.0.0.1:' + server.address().port;
      await context.route('**/*', async route => {
        await serveCareerAsset(route, base);
        if (route.request().url().endsWith('/late')) order.push('fulfilled');
      });
      await page.goto(base);
      await page.evaluate(() => { void fetch('/late'); });
      await started.promise;
      const closing = closeCareerContext(context).then(() => order.push('closed'));
      // A slow response is the fault being exercised. Success depends on
      // observed completion order, never on an elapsed time threshold.
      setTimeout(release.resolve, 80);
      await closing;
      assert.deepEqual(order, ['fulfilled', 'closed']);
    } finally {
      release.resolve();
      server.close();
    }
  }
  console.log('All four guarded local responses finished before browser context disposal.');
} finally {
  await browser.close();
}
