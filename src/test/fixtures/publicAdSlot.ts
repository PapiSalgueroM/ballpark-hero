import { vi } from 'vitest';

export async function confirmAdOptInRegion() {
  const { resolveAdvertisingRegion } = await import('@/lib/advertisingRegion');
  const trace = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('h=douknowball.com\nloc=CA\n', { headers: { 'content-type': 'text/plain' } }));
  try { await resolveAdvertisingRegion(); } finally { trace.mockRestore(); }
}

export function publicAdCanonical(path = location.pathname) {
  const canonical = document.createElement('link');
  canonical.rel = 'canonical';
  canonical.href = 'https://douknowball.com' + path;
  document.head.appendChild(canonical);
  return canonical;
}

export function mountPublicFooterSlot() {
  const footer = document.createElement('div');
  footer.setAttribute('data-public-footer-ad', '');
  footer.innerHTML = '<div data-dukb-manual-ad="public-footer"><ins class="adsbygoogle" data-ad-slot="7540487748"></ins></div>';
  document.body.appendChild(footer);
  return footer.querySelector('ins')!;
}
