import assert from 'node:assert/strict';

// The offline clue request can take both 400 and 800 ms retries before the
// board or its error view replaces the skeleton. That change can admit a
// rail pair without a scroll. Compare allocations only on settled content.
export async function waitForRailContent(page) {
  const game = page.locator('[data-game-desktop-rails]');
  if (new URL(page.url()).pathname === '/quiz-board') {
    // Quiz Board shares the clue loader but has no aria-busy marker.
    await game.locator('[data-quiz-score]').or(game.getByRole('link', { name: /^Back to all games/ }))
      .first().waitFor({ state: 'visible' });
  }
  await game.locator('[aria-busy="true"], [data-game-help-pending], [data-seo-content="loading"]')
    .first().waitFor({ state: 'detached' });
}

// Test the three approved moves independently of the application's route selection.
const hubs = ['/soccer', '/pro-basketball', '/pro-football'];
export async function approachHubAd(page, baseline = false, includeOrdinaryFooters = false) {
  const isHub = hubs.includes(new URL(page.url()).pathname.replace(/\/$/, ''));
  if (baseline || (!isHub && !includeOrdinaryFooters)) return;
  const host = page.locator(isHub ? '[data-hub-post-content-ad]' : '[data-public-footer-ad]');
  await host.waitFor({ state: 'attached' });
  assert.equal(await page.locator('[data-public-footer-ad]').count(), 1, 'Duplicate end placement');
  const geometry = await host.evaluate(el => ({
    top: el.getBoundingClientRect().top,
    boundary: innerHeight + 300,
    afterContent: !!(document.querySelector('main [data-seo-content]')?.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING),
    beforeFooter: !!(el.compareDocumentPosition(document.querySelector('footer[data-site-chrome]')) & Node.DOCUMENT_POSITION_FOLLOWING),
    hasSlot: !!el.querySelector('ins.adsbygoogle'),
  }));
  if (isHub) assert(geometry.afterContent && geometry.beforeFooter, 'Expected hub editorial, ad, then footer');
  if (geometry.top > geometry.boundary) assert(!geometry.hasSlot, 'Off-screen footer unit requested early');
  const scrollY = await page.evaluate(() => window.scrollY);
  await host.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await host.locator('ins.adsbygoogle').waitFor({ state: 'attached' });
  await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), scrollY);
}

export async function footerClearance(page) {
  return page.locator('[data-public-footer-ad] ins').evaluate(el => {
    const ad = el.getBoundingClientRect();
    const footer = document.querySelector('footer[data-site-chrome]').getBoundingClientRect();
    return el.closest('[data-hub-post-content-ad]') ? footer.top - ad.bottom : ad.top - footer.bottom;
  });
}
