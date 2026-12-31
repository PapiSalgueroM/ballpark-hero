/**
 * Round 274: everything the site needs to be reviewable for ads, checked here
 * so it cannot quietly rot between reviews.
 *
 * CONTEXT. AdSense turned this site down once for "low value content", and the
 * real cause was that every page served a crawler an empty JavaScript shell
 * with about 43 characters of readable text (Round 256, fixed in 257 and live).
 * That blocker is gone. This harness exists so the OTHER things a review needs
 * stay true: the verification tag, ads.txt, the policy pages a reviewer looks
 * for, and the ad component behaving like something worth approving.
 *
 * The rule this one is written to is that a board light must be actionable.
 * Anything the code controls is a hard failure. Round 400 connected the real
 * responsive unit from the AdSense account, so a missing or placeholder slot
 * is a hard failure too.
 *
 * Run: node scripts/simAdsense.mjs
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const failureMessages = [];
const fail = m => { failures += 1; failureMessages.push(m); console.error('  FAIL: ' + m); };
const read = p => readFileSync(path.join(ROOT, p), 'utf8').replaceAll('\r\n', '\n');
const CONTROL = process.env.SIM_ADSENSE_CONTROL || '';
const CONTROL_FAILURES = {
  'same-page-consent': ['CookieConsent stores the answer but does not notify already mounted ad slots in the same tab'],
  'stale-player-photos': ['the privacy policy still claims a Wikipedia player-photo integration that the site does not use'],
  'fact-clarity': [
    'the terms do not distinguish fictional simulation estimates from real sports facts',
    'the terms still dismiss all game statistics as approximations, contradicting the verified-data promise',
  ],
  'script-without-slot': ['loadAdSense does not refuse pages with no explicit manual ad slot'],
  'noindex-guard': ['loadAdSense does not refuse a deliberate slot when the page is noindexed'],
  'blocking-dialog': ['ad placements must check both the public document and blocking dialogs'],
  'slot-before-consent': ['AdBanner can render before advertising is allowed'],
  'loader-result': [
    'AdBanner no longer collapses when the guarded loader refuses the page',
    'AdBanner ignores the loader result and may push on an ineligible page',
  ],
  'noindex-ad': ['ResetPassword.tsx is noindexed but still renders AdBanner'],
  'ad-status-behavior': ['AdBanner does not read and watch data-ad-status, so it cannot know whether an ad ever arrived'],
  'snapshot-loader': ['public/privacy/index.html contains an executable adsbygoogle.js loader'],
  'placeholder-slot': ['src/components/ads/PublicFooterAd.tsx uses AdBanner slot 1234567890 instead of 7540487748'],
  'missing-slot': ['the public footer must mount its one manual display unit'],
  'privacy-npa-bridge': ["the privacy policy does not distinguish Google's general disclosure from this site's non-personalized ad request"],
  'delayed-consent': ['AdBanner does not read stored consent before its first render'],
  'analytics-collection': ['GA4 config could send an automatic pageview alongside the manual one'],
};
if (CONTROL && !Object.hasOwn(CONTROL_FAILURES, CONTROL)) {
  console.error(`SIM_ADSENSE_CONTROL=${CONTROL} is not a control this harness knows`);
  process.exit(1);
}
const mutateOnce = (source, needle, replacement, name) => {
  if (CONTROL !== name) return source;
  const matches = source.split(needle).length - 1;
  if (matches !== 1) throw new Error(`${name} control expected one exact target, found ${matches}`);
  console.log(`   CONTROL ${name}: exact target changed in memory`);
  return source.replace(needle, replacement);
};
const codeOnly = source => source
  .replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/^\s*\/\/[^\n]*/gm, ' ');
const executableScripts = source => [...source.matchAll(/<script\b([^>]*)>[\s\S]*?<\/script>/gi)]
  .filter(([, attrs]) => {
    const type = attrs.match(/\btype\s*=\s*(["'])(.*?)\1/i)?.[2]?.toLowerCase();
    return !type || type === 'module' || /(?:java|ecma)script/.test(type);
  })
  .map(match => codeOnly(match[0]))
  .join('\n');
const PRIVACY_NPA_BRIDGE = "We request non-personalized ads by default. Google may use cookies and identifiers for frequency limits, measurement and fraud prevention. If you separately allow Personalized ads in Cookie choices, Google may also use information about your activity on this site and other sites to select ads for you.";

/* ── 1: the publisher id is one id, in every place it appears ─────────── */
console.log('1) one publisher id, everywhere');
const indexHtml = read('index.html');
const adsTxt = existsSync(path.join(ROOT, 'public/ads.txt')) ? read('public/ads.txt') : '';
let banner = read('src/components/ads/AdBanner.tsx');
let consent = read('src/components/CookieConsent.tsx');
let privacySource = read('src/pages/PrivacyPolicy.tsx');
let termsSource = read('src/pages/TermsOfService.tsx');

/* Round 285: the banner no longer carries the id itself, it calls
   src/lib/consentedScripts.ts, which is where both gated scripts live now. */
let consented = read('src/lib/consentedScripts.ts');
let eligibility = read('src/components/ads/publicAdEligibility.ts');
eligibility = mutateOnce(eligibility, 'return isPublicAdDocument() && !hasBlockingAdModal();', 'return isPublicAdDocument();', 'blocking-dialog');
let preferences = read('src/lib/consentPreferences.ts');
const consentSaveDispatch = 'const next = writeConsentPreferences(purposes);\n  window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT));';
consented = mutateOnce(
  consented,
  'send_page_view: false',
  'send_page_view: true',
  'analytics-collection',
);

preferences = mutateOnce(
  preferences,
  consentSaveDispatch,
  'const next = writeConsentPreferences(purposes);',
  'same-page-consent',
);
privacySource = mutateOnce(
  privacySource,
  'We use the following third-party services:',
  'We use the following third-party services: Wikipedia REST API fetches player photographs.',
  'stale-player-photos',
);
privacySource = mutateOnce(
  privacySource,
  PRIVACY_NPA_BRIDGE,
  '',
  'privacy-npa-bridge',
);
termsSource = mutateOnce(
  termsSource,
  'Fictional simulation outputs such as ratings, future seasons, finances, and generated results are entertainment estimates, not records of real events.',
  'Player statistics and data presented in the games are approximations for entertainment purposes and may not reflect exact real-world figures.',
  'fact-clarity',
);
consented = mutateOnce(
  consented,
  'if (!slot?.isConnected || !slot.matches(PUBLIC_AD_SLOT)) return false;',
  'void slot;',
  'script-without-slot',
);
eligibility = mutateOnce(
  eligibility,
  'document.querySelector(\'meta[name="robots"][content*="noindex" i]\')',
  'false',
  'noindex-guard',
);
banner = mutateOnce(
  banner,
  'if (!consent) return null;',
  'if (false) return null;',
  'slot-before-consent',
);
banner = mutateOnce(
  banner,
  'if (!loadAdSense(adRef.current)) {',
  'loadAdSense(adRef.current);\n    if (false) {',
  'loader-result',
);
banner = mutateOnce(
  banner,
  "const status = el.getAttribute('data-ad-status');",
  'const status = null;',
  'ad-status-behavior',
);
banner = mutateOnce(
  banner,
  'const [consent, setConsent] = useState<boolean>(readStoredConsent);',
  'const [consent, setConsent] = useState<boolean>(false);',
  'delayed-consent',
);
const ids = new Set();
for (const src of [indexHtml, adsTxt, banner, consented]) {
  for (const m of src.matchAll(/(?:ca-)?pub-(\d{10,20})/g)) ids.add(m[1]);
}
if (ids.size === 0) fail('no AdSense publisher id anywhere, so nothing can be verified or paid');
if (ids.size > 1) fail(`${ids.size} different publisher ids in the repo: ${[...ids].join(', ')}. One of them is wrong.`);
if (!/pub-\d{10,20}/.test(consented)) fail('src/lib/consentedScripts.ts carries no publisher id, so the banner cannot start ads in the session somebody accepts');
if (!/loadConsentedScripts\(\)/.test(consent)) fail('CookieConsent does not call loadConsentedScripts on accept, so ads and analytics wait for the next page load');
console.log(`   publisher id pub-${[...ids][0] ?? 'MISSING'} in index.html, ads.txt, AdBanner and consentedScripts.ts`);

/* ── 2: verification does not depend on a click ───────────────────────── */
/* The AdSense script itself is loaded only after a visitor accepts cookies,
   which is a deliberate privacy choice and is NOT changed here. It does mean
   a verifier that never clicks Accept will not see the script, so the meta tag
   is what has to carry verification. It is in the template, unconditional, and
   every prerendered snapshot copies the head, so it is on all 126 documents. */
console.log('2) site verification survives a visitor who never accepts cookies');
if (!/<meta\s+name="google-adsense-account"/.test(indexHtml)) {
  fail('index.html has no google-adsense-account meta tag, and the ad script is behind a consent click, so nothing verifies the site');
}
if (!/localStorage\.getItem\('cookie-consent'\)\s*===\s*'accepted'/.test(indexHtml)) {
  console.log('   note: the consent gate in index.html changed shape, re-read it before trusting this section');
}
const snapDir = path.join(ROOT, 'public');
const snapshotFiles = [];
const collectSnapshots = dir => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) collectSnapshots(file);
    else if (entry.name === 'index.html') snapshotFiles.push(file);
  }
};
collectSnapshots(snapDir);
let withMeta = 0, snaps = 0, stubs = 0;
for (const f of snapshotFiles) {
  const relative = path.relative(snapDir, f).split(path.sep).join('/');
  let html = readFileSync(f, 'utf8');
  if (relative === 'privacy/index.html') {
    html = mutateOnce(
      html,
      '</head>',
      '<script src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"></script>\n</head>',
      'snapshot-loader',
    );
  }
  if (/adsbygoogle\.js/i.test(executableScripts(html))) {
    fail(`public/${relative} contains an executable adsbygoogle.js loader`);
  }
  /* Round 272's retired signposts and Round 278's noindex stubs are small
     documents whose only job is to declare one thing. Head furniture the page
     will never use is not missing from them, it was never wanted. Counted
     separately rather than excluded silently, so the number stays honest. */
  if (!html.includes('/prerender-boot.js') || /name="robots"[^>]*content="noindex/.test(html)) { stubs += 1; continue; }
  snaps += 1;
  if (html.includes('google-adsense-account')) withMeta += 1;
}
if (withMeta < snaps) {
  fail(`${snaps - withMeta} prerendered pages have no verification meta tag`);
}
console.log(`   meta tag in the template and on ${withMeta} of ${snaps} shipped documents (${stubs} redirect and noindex stubs excluded by design)`);

/* ── 3: ads.txt is exactly what Google reads ──────────────────────────── */
console.log('3) ads.txt');
const lines = adsTxt.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
if (!lines.length) fail('public/ads.txt is missing or empty, which shows up in AdSense as an earnings warning');
for (const l of lines) {
  const parts = l.split(',').map(s => s.trim());
  if (parts.length < 3) { fail(`ads.txt line is not a valid record: ${l}`); continue; }
  if (parts[0] !== 'google.com') fail(`ads.txt names ${parts[0]} rather than google.com`);
  if (!/^pub-\d{10,20}$/.test(parts[1])) fail(`ads.txt publisher field is malformed: ${parts[1]}`);
  if (!/^(DIRECT|RESELLER)$/.test(parts[2])) fail(`ads.txt relationship is ${parts[2]}, which is neither DIRECT nor RESELLER`);
}
console.log(`   ${lines.length} record(s), all well formed`);

/* ── 4: the pages a reviewer looks for are real pages ─────────────────── */
console.log('4) the policy pages exist, are submitted, and have real content on them');
const app = read('src/App.tsx');
const sitemap = existsSync(path.join(ROOT, 'public/sitemap.xml')) ? read('public/sitemap.xml') : '';
const REQUIRED = ['/privacy', '/terms', '/about', '/contact'];
for (const r of REQUIRED) {
  if (!app.includes(`path="${r}"`)) { fail(`${r} has no route in App.tsx`); continue; }
  if (!sitemap.includes(`<loc>https://douknowball.com${r}</loc>`)) fail(`${r} is not in the sitemap`);
  const f = path.join(ROOT, 'public', r.slice(1), 'index.html');
  if (!existsSync(f)) { fail(`${r} has no prerendered document, so a crawler gets the shell`); continue; }
  const html = readFileSync(f, 'utf8');
  const readable = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim().length;
  /* 1500 characters is a floor, not a target: the thinnest of these four is
     /contact and it measures far above it. A page that fell under this would
     be a stub, which is exactly what "low value content" means. */
  if (readable < 1500) fail(`${r} ships only ${readable} readable characters, which is a stub`);
}
console.log(`   ${REQUIRED.length} required pages, all routed, all submitted, all with real prerendered text`);

/* ── 5: the privacy policy says what Google requires it to say ────────── */
/* ROUND 285 REWROTE THIS SECTION TWICE OVER.

   WHAT IT READS. It used to read src/pages/PrivacyPolicy.tsx, and two of its
   four checks were being satisfied by the comment explaining why they had been
   added: prose about the code is the one place the string a guard looks for is
   guaranteed to appear. It now reads the SHIPPED document, public/privacy/
   index.html reduced to the words a reviewer's crawler gets, with comments,
   scripts and markup gone, plus the link targets in it. What the source says
   is not the question; what the page says is.

   WHAT IT ASKS FOR. Four things were checked and Google's "Required content"
   page for AdSense asks for more than that. Measured on 2026-08-25 the policy
   said Google AdSense serves ads, that cookies are used, that ads can be
   personalised and where Google's ads settings are, and did not say that third
   party vendors including Google use cookies based on prior visits, that other
   vendors and ad networks may serve ads too, where the industry opt-out lives
   (aboutads.info), or where Google explains what it does with the data
   (policies.google.com/technologies/partner-sites). Roughly two thirds of the
   list. All of it is on the page now and all of it is held here, as the shape
   of the sentence rather than one word from it, so a policy that mentions
   cookies once in passing cannot pass a check about advertising cookies. */
console.log('5) the advertising disclosures, as shipped');
{
  const f = path.join(ROOT, 'public/privacy/index.html');
  if (!existsSync(f)) {
    fail('public/privacy/index.html is missing, so the disclosures a reviewer would read cannot be checked');
  } else {
    const html = readFileSync(f, 'utf8')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ');
    const words = html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/\s+/g, ' ').trim();
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
    const MUST_SAY = [
      [/Google AdSense/i, 'that Google AdSense serves the ads'],
      [/third[ -]party vendors, including Google, use cookies to serve ads based on/i, 'that third party vendors including Google use cookies to serve ads based on prior visits'],
      [/advertising cookies enables it and its partners to serve ads/i, "that Google's advertising cookies let it and its partners serve ads across sites"],
      [/web beacons[\s\S]{0,80}IP addresses[\s\S]{0,80}other identifiers/i, 'that ad serving may use web beacons, IP addresses, and other identifiers'],
      [/opt out of personali[sz]ed advertising/i, 'how to opt out of personalised advertising'],
      [/other third[ -]party vendors and ad networks may also serve ads/i, 'that other vendors and ad networks may serve ads on the site'],
      [/Reject all/, 'what the Reject all choice on the banner does'],
      [/Cookie choices/, 'that consent can be withdrawn from the footer'],
      [/Google Analytics/, 'that Google Analytics is used and behind the same consent'],
    ];
    for (const [re, what] of MUST_SAY) {
      if (!re.test(words)) fail(`the shipped privacy policy does not state ${what}`);
    }
    const MUST_LINK = [
      [/google\.com\/settings\/ads|adssettings\.google\.com/, "Google's ads settings"],
      [/aboutads\.info/, 'the aboutads.info opt-out'],
      [/policies\.google\.com\/technologies\/partner-sites/, "Google's partner sites explanation"],
    ];
    for (const [re, what] of MUST_LINK) {
      if (!hrefs.some(h => re.test(h))) fail(`the shipped privacy policy does not link to ${what}`);
    }
    console.log(`   ${MUST_SAY.length} statements and ${MUST_LINK.length} links, all present in the shipped document (${words.length} readable characters)`);
  }
  const footer = codeOnly(read('src/components/game/Footer.tsx'));
  if (!/onClick=\{event => openConsentChoices\(event\.currentTarget\)\}/.test(footer)) {
    fail('the footer has no working control that opens Cookie choices');
  }
  if (/removeItem\(|location\.reload\(/.test(footer)) fail('opening Cookie choices changes consent before Save');
  if (!/Cookie choices/.test(footer)) fail('the footer does not offer the Cookie choices control the policy names');
  if (/Wikipedia REST API[\s\S]{0,100}player photographs/i.test(codeOnly(privacySource))) {
    fail('the privacy policy still claims a Wikipedia player-photo integration that the site does not use');
  }
  const privacyWords = codeOnly(privacySource).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!privacyWords.includes(PRIVACY_NPA_BRIDGE)) {
    fail("the privacy policy does not distinguish Google's general disclosure from this site's non-personalized ad request");
  }

  const termsWords = codeOnly(termsSource).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  if (!/real trivia and historical data accurate/i.test(termsWords)) {
    fail('the terms do not say that real trivia and historical data are kept accurate');
  }
  if (!/fictional simulation outputs such as ratings, future seasons, finances, and generated results are entertainment estimates/i.test(termsWords)) {
    fail('the terms do not distinguish fictional simulation estimates from real sports facts');
  }
  if (/Player statistics and data presented in the games are approximations/i.test(termsWords)) {
    fail('the terms still dismiss all game statistics as approximations, contradicting the verified-data promise');
  }
}

console.log('5b) analytics stays off in the template and every saved head');
{
  const templateScripts = [...indexHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  const marked = templateScripts.filter(match => /\bdata-dukb-consent-bootstrap(?:\s|=|$)/.test(match[1]));
  if (marked.length !== 1) fail('index.html must have exactly one marked consent bootstrap');
  if (!/analyticsCommand\('config', GA_MEASUREMENT_ID, \{\s*\.\.\.page, send_page_view: false,/.test(codeOnly(consented))) fail('GA4 config could send an automatic pageview alongside the manual one');
  if (marked.length === 1) {
    const script = marked[0][2];
    const execute = (code, value) => {
      const requests = [];
      const context = { Date, JSON, Number, URL, navigator: { globalPrivacyControl: false },
        location: { origin: 'https://douknowball.com', pathname: '/privacy', href: 'https://douknowball.com/privacy?private=fixture#fixture' },
        localStorage: { getItem: key => key === 'cookie-consent-v2' ? value : 'accepted' },
        document: { referrer: '', querySelector: () => null, createElement: () => ({}), head: { appendChild: element => requests.push(element.src) } },
      };
      context.window = context;
      vm.runInNewContext(code, context, { timeout: 1000 });
      return requests;
    };
    const values = [null, '{', JSON.stringify({ version: 3, advertising: true, analytics: true, updatedAt: Date.now() })];
    for (const advertising of [false, true]) for (const analytics of [false, true]) {
      const choice = { version: 2, advertising, analytics, updatedAt: Date.now() };
      values.push(JSON.stringify(choice));
      if (advertising) values.push(JSON.stringify({ ...choice, advertisingConfirmedAt: choice.updatedAt, ...(analytics ? { analyticsOptIn: 1 } : {}) }));
    }
    for (const value of values) if (execute(script, value).length) fail('paused template analytics still loads an optional script');
    const forced = script + '\ndocument.head.appendChild({src:"https://www.googletagmanager.com/gtag/js?id=fixture"});';
    if (forced === script || execute(forced, null).length !== 1) fail('the bootstrap request negative control did not fire');
    for (const file of snapshotFiles) {
      const html = readFileSync(file, 'utf8');
      const blocks = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
      const saved = blocks.filter(match => /\bdata-dukb-consent-bootstrap(?:\s|=|$)/.test(match[1]));
      if (html.includes("getItem('cookie-consent')")) fail(`${file} retains a legacy bundled consent bootstrap`);
      if (saved.length && (saved.length !== 1 || saved[0][2].replace(/\r\n/g, '\n') !== script.replace(/\r\n/g, '\n'))) fail(`${file} has a different consent bootstrap`);
      if (html.includes('googletagmanager.com/gtag/js') && saved.length !== 1) fail(`${file} has an unmarked analytics loader`);
    }
  }
  if (/adsbygoogle\.js/.test(codeOnly(indexHtml))) fail('index.html loads advertising globally without a manual slot');
  console.log('   manual pageviews, all stored purpose combinations, copied request fault and every saved bootstrap verified');
}
/* ── 6: an empty ad slot is not labelled as an advertisement ──────────── */
console.log('6) the ad component never labels an empty box');
const bannerBehavior = codeOnly(banner);
if (!/getAttribute\(\s*['"]data-ad-status['"]\s*\)/.test(bannerBehavior)
    || !/new MutationObserver\(read\)/.test(bannerBehavior)
    || !/attributeFilter:\s*\[\s*['"]data-ad-status['"]\s*\]/.test(bannerBehavior)) {
  fail('AdBanner does not read and watch data-ad-status, so it cannot know whether an ad ever arrived');
}
if (!/state === 'filled'/.test(bannerBehavior)) {
  fail('AdBanner does not gate the Advertisement label on a filled slot, so an empty box calls itself an advertisement');
}
if (!/if\s*\(\s*!loadAdSense\(adRef\.current\)\s*\)/.test(bannerBehavior)) {
  fail('AdBanner no longer collapses when the guarded loader refuses the page');
}
console.log('   collapses when ineligible or unfilled, labels only what filled');

/* ── 6b: accepting consent wakes an ad already mounted on this page ───── */
console.log('6b) same-page consent reaches an already mounted ad');
{
  const consentCode = codeOnly(consent + preferences);
  const bannerCode = codeOnly(banner);
  const sharedCode = codeOnly(consented + preferences);
  if (!/useState(?:<[^>]+>)?\(\s*(?:readStoredConsent|\(\s*\)\s*=>\s*readStoredConsent\(\s*\))\s*\)/.test(bannerCode)) {
    fail('AdBanner does not read stored consent before its first render');
  }
  if (!/export const CONSENT_CHANGED_EVENT\s*=\s*'[^']+'/.test(sharedCode)) {
    fail('consentedScripts.ts does not export one event name for same-page consent changes');
  }
  if (!consentCode.includes(consentSaveDispatch)) {
    fail('CookieConsent stores the answer but does not notify already mounted ad slots in the same tab');
  }
  if (!/addEventListener\(CONSENT_CHANGED_EVENT/.test(bannerCode) || !/removeEventListener\(CONSENT_CHANGED_EVENT/.test(bannerCode)) {
    fail('AdBanner does not subscribe and unsubscribe from the same-page consent event');
  }
  if (!/if\s*\(\s*!consent\s*\)\s*return null/.test(bannerCode)) {
    fail('AdBanner can render before advertising is allowed');
  }
  console.log('   consent changes notify the current page, and a manual ad requires current permission');
}

/* ── 6c: the manual loader still needs a deliberate ad slot ─────────── */
console.log('6c) no global Auto Ads eligibility on non-content routes');
{
  const bannerCode = codeOnly(banner);
  const sharedCode = codeOnly(consented + preferences);
  const manualLoader = sharedCode.slice(sharedCode.indexOf('export function loadAdSense('), sharedCode.indexOf('export function loadPublicAdPublisher('));
  const documentGuard = manualLoader.indexOf('if (!isPublicAdPlacementAllowed()) return false;');
  const placementGuard = codeOnly(eligibility).match(/export function isPublicAdPlacementAllowed\(\): boolean \{([^}]+)\}/)?.[1];
  if (!placementGuard?.includes('return isPublicAdDocument() && !hasBlockingAdModal();')) {
    fail('ad placements must check both the public document and blocking dialogs');
  }
  const consentGuard = manualLoader.indexOf('if (!canRequestGoogleAds()) return false;');
  const start = manualLoader.indexOf('return startAdSense()');
  if (!manualLoader.slice(0, start).includes('if (!slot?.isConnected || !slot.matches(PUBLIC_AD_SLOT)) return false;')) {
    fail('loadAdSense does not refuse pages with no explicit manual ad slot');
  }
  if (!codeOnly(eligibility).includes('document.querySelector(\'meta[name="robots"][content*="noindex" i]\')')) {
    fail('loadAdSense does not refuse a deliberate slot when the page is noindexed');
  }
  if (consentGuard < 0 || documentGuard <= consentGuard || start <= documentGuard) {
    fail('loadAdSense does not fail closed before reusing an existing script');
  }
  if (!/data-dukb-manual-ad/.test(bannerCode)) {
    fail('AdBanner does not mark its wrapper as a deliberate manual ad slot');
  }
  if (!/if\s*\(\s*!loadAdSense\(adRef\.current\)\s*\)\s*\{/.test(bannerCode)) {
    fail('AdBanner ignores the loader result and may push on an ineligible page');
  }
  const pagesDir = path.join(ROOT, 'src/pages');
  for (const name of readdirSync(pagesDir)) {
    if (!name.endsWith('.tsx')) continue;
    let page = readFileSync(path.join(pagesDir, name), 'utf8');
    if (name === 'ResetPassword.tsx') {
      page = mutateOnce(page, '<PageSeo', '<AdBanner slot="123" /><PageSeo', 'noindex-ad');
    }
    const pageCode = codeOnly(page);
    if (/\bnoindex\b/.test(pageCode) && /<AdBanner\b/.test(pageCode)) {
      fail(`${name} is noindexed but still renders AdBanner`);
    }
  }
  console.log('   manual ad requests require current permission, a public document, and an approved slot');
}

/* ── 7: every manual ad uses the real display unit ────────────────────── */
console.log('7) only the shared rails and footer can mount the production unit');
const EXPECTED_SLOT = '7540487748';
const srcDir = path.join(ROOT, 'src');
const footerPath = 'src/components/ads/PublicFooterAd.tsx';
const railPath = 'src/components/ads/GameDesktopRails.tsx';
const mounts = [];
for (const file of readdirSync(srcDir, { recursive: true })) {
  if (!file.endsWith('.tsx') || file.split(path.sep).includes('test')) continue;
  const relative = 'src/' + file.split(path.sep).join('/');
  let source = codeOnly(read(relative));
  if (relative === footerPath) {
    source = mutateOnce(source, 'placement="public-footer"', '', 'missing-slot');
    source = mutateOnce(source, 'slot="7540487748"', 'slot="1234567890"', 'placeholder-slot');
  }
  for (const [tag] of source.matchAll(/<AdBanner\b[^>]*>/g)) {
    if (!/\bplacement=/.test(tag)) continue;
    mounts.push({ relative, tag });
    const slot = tag.match(/\bslot="([^"]+)"/)?.[1];
    if (slot !== EXPECTED_SLOT) fail(relative + ' uses AdBanner slot ' + slot + ' instead of ' + EXPECTED_SLOT);
    if (relative !== footerPath && relative !== railPath) fail(relative + ' mounts an ad outside the shared layout');
  }
}
if (mounts.filter(x => x.relative === footerPath && x.tag.includes('placement="public-footer"')).length !== 1) {
  fail('the public footer must mount its one manual display unit');
}
if (!mounts.some(x => x.relative === railPath && x.tag.includes("'left-rail'") && x.tag.includes("'right-rail'"))) {
  fail('the shared layout does not own both side placements');
}
if (!bannerBehavior.includes('if (!props.placement) return null;')) fail('a legacy page-local banner can render');
console.log('   checked shared mounts and legacy banner suppression');

console.log('');
if (CONTROL) {
  const expected = [...CONTROL_FAILURES[CONTROL]].sort();
  const actual = [...failureMessages].sort();
  const exact = actual.length === expected.length && actual.every((message, i) => message === expected[i]);
  if (exact) {
    console.log(`simAdsense control: green. ${CONTROL} caused exactly ${expected.length} owned failure${expected.length === 1 ? '' : 's'}.`);
    process.exit(0);
  }
  console.error(`simAdsense control: RED. ${CONTROL} expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}.`);
  process.exit(1);
}
if (failures > 0) {
  console.error(`simAdsense: ${failures} failure${failures === 1 ? '' : 's'}`);
  process.exit(1);
}
console.log('simAdsense: green. Verification, ads.txt, the policy pages and the ad component are all review ready.');
