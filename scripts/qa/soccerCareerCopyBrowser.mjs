// Run against a local production preview. Every context is disposable and
// has no access to third-party hosts, signed-in sessions or live saves.
import assert from 'node:assert/strict';
import { captureShippedFonts } from '../lib/captureShippedFonts.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';
import { bundleTransferBrief, seeded } from './careerTransferBriefKit.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const one = 'soccerCareerSave';
const two = one + '-slot-2';
const three = one + '-slot-3';
const archive = one + '.broken-2026-12-12T11-00-00';
const { value: { engine: E, saves } } = await bundleTransferBrief();
const { value: { contract, appeal } } = seeded(3107, () => {
  const skills = { pace: 70, shooting: 71, passing: 67, dribbling: 65, defending: 52, physical: 60, reflexes: 40 };
  const initial = E.initCareer('Taylor River', 'England', 'ST', '2020-24', skills, 66, 2023, E.FALLBACK_CLUBS, null, 90);
  const contract = E.advanceYouthYear(initial, E.FALLBACK_CLUBS, true);
  const signed = E.acceptOffer(contract, contract.pendingOffers[0]);
  const pro = E.advanceProSeason(signed, E.FALLBACK_CLUBS);
  const event = E.getAllEvents(pro).find(row => row.id === 8);
  const appeal = { ...pro, phase: 'red_card_appeal_result', pendingSummary: null, pendingEvents: [event],
    pendingSuspensionMatches: 2, pendingAppealResult: null, lastEventId: 9, popularity: 60,
    transferSituation: { type: 'no_interest' }, pendingBallonDor: null, pendingNews: [],
    chanceWheel: { title: 'Red card appeal', hit: 'Appeal successful', miss: 'Appeal rejected',
      seen: true, chance: 0.5, result: false, roll: 0.73 } };
  return { contract, appeal };
});
const raw = saves.serializeSoccerCareerSave(contract, 1);
const earlier = saves.serializeSoccerCareerSave(appeal, 1);
const file = Buffer.from(JSON.stringify({ format: 'douknowball-soccer-career', version: 1, save: raw }));
const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [360, 1366]) {
    const touch = width === 360;
    const ctx = await browser.newContext({ viewport: { width, height: 820 }, serviceWorkers: 'block',
      hasTouch: touch, reducedMotion: touch ? 'reduce' : 'no-preference' });
    await ctx.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    await ctx.addInitScript(seed => {
      if (localStorage.getItem('testSeed')) return;
      Object.entries(seed).forEach(([k,v]) => localStorage.setItem(k, v));
    }, { testSeed: '1', 'cookie-consent': 'essential', 'seasonCentre:help': '1', [one]: raw, [archive]: earlier });
    const page = await ctx.newPage();
    const verifyFonts = captureShippedFonts(page, origin);
    const errors = [];
    page.on('pageerror', err => errors.push(String(err)));
    page.setDefaultTimeout(60000);
    const button = name => page.getByRole('button', { name, exact: true });
    const click = el => touch ? el.tap() : el.click();
    const slot = key => page.evaluate(key => localStorage.getItem(key), key);
    const career = async key => saves.parseSoccerCareerSave(await slot(key));
    const chooser = () => page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
    const resume = number => page.getByRole('link', { name: 'Resume slot ' + number });
    const fit = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1
      && [...document.querySelectorAll('[role="alertdialog"]')].every(n => n.scrollWidth <= n.clientWidth + 1)), 'Overflow ' + width);
    const shot = async label => {
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/copy-' + label + '-' + width + '.png' });
    };
    try {
      await chooser();
      await button('Preview recovery copy 1').waitFor();
      const notice = page.locator('[data-career-save-notice] [data-dukb-set-aside]');
      await notice.waitFor();
      assert.equal(await notice.evaluate(node => getComputedStyle(node).position), 'static');
      console.log(width, 'Verified shipped fonts', (await verifyFonts()).map(font => font.source));
      await click(button('Preview recovery copy 1'));
      await page.getByText(/Appeal result ·/).waitFor();
      await fit();
      await click(button('Cancel'));
      assert.equal(await slot(three), null);
      await page.getByLabel('Choose a file to preview').setInputFiles({ name: 'career.json', mimeType: 'application/json', buffer: file });
      await page.getByText(/Readable in the current save format/).waitFor();
      await click(button('Cancel'));
      assert.equal(await slot(two), null);
      await click(button('Make a copy of slot 1'));
      await page.getByLabel('Copy name').fill('Try a different club');
      await fit();
      await shot('modal');
      await click(button('Save copy in slot 2'));
      await resume(2).waitFor();
      await page.waitForFunction(() => document.activeElement?.textContent === 'Resume slot 2');
      assert.deepEqual((await career(two)).pendingOffers, JSON.parse(raw).pendingOffers);
      console.log(width, 'File, archive, cancel, duplicate and focus passed');
      await click(button('Rename save in slot 2'));
      await page.getByLabel('Save name').fill('A fresh start');
      await click(button('Save name'));
      await page.getByText('A fresh start', { exact: true }).waitFor();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.getByText('A fresh start', { exact: true }).waitFor();
      await fit();
      await shot('chooser');
      const snapshot = await slot(two);
      const order = page.getByRole('combobox', { name: 'Sort careers' });
      await order.selectOption('recent');
      const activeSlots = page.getByRole('link', { name: /Resume slot/ });
      assert.equal(await activeSlots.first().textContent(), 'Resume slot 2');
      const details = button('Career details for slot 2');
      await click(details);
      await page.getByText('Pending offers (' + contract.pendingOffers.length + ')', { exact: true }).waitFor();
      const panel = page.locator('#soccer-save-details-2');
      for (const offer of contract.pendingOffers) assert((await panel.textContent()).includes(offer.club.name));
      assert((await panel.textContent()).includes('UTF-8'));
      await panel.scrollIntoViewIfNeeded();
      await fit();
      await shot('terms');
      await order.selectOption('slot');
      assert.equal(await activeSlots.first().textContent(), 'Resume slot 1');
      assert.equal(await details.getAttribute('aria-expanded'), 'true');
      await click(details);
      assert.equal(await slot(two), snapshot);
      assert.equal(await slot(one), raw);
      console.log(width, 'Previewed pending terms and sorted by verified receipt without changes');
      const star = button('Favorite slot 2');
      const mark = two + '.saved-at';
      const whenSaved = JSON.parse(await slot(mark)).at;
      await click(star);
      assert.equal(await star.getAttribute('aria-pressed'), 'true');
      assert.equal(await slot(two), snapshot);
      assert.equal(JSON.parse(await slot(mark)).at, whenSaved);
      assert.equal(JSON.parse(await slot(mark)).playedAt, undefined);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await star.waitFor();
      assert.equal(await activeSlots.first().textContent(), 'Resume slot 2');
      assert.equal(await order.inputValue(), 'favorite');
      await click(resume(2));
      const club = contract.pendingOffers.at(-1).club.name;
      await click(button('Review contract with ' + club).first());
      await click(button('Sign contract'));
      await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.phase === 'playing', two);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await button('Next Season').first().waitFor();
      const signed = await career(two);
      assert.equal(signed.phase, 'playing');
      assert.equal(signed.currentClub, club);
      assert.equal(signed.careerCopyName, 'A fresh start');
      assert.equal(signed.restoredFromCheckpoint, true);
      assert.equal(await slot(one), raw);
      await fit();
      console.log(width, 'Rename, reload and independent signing passed');
      const receipt = JSON.parse(await slot(mark));
      assert(receipt.favorite && receipt.playedAt);
      await chooser();
      await order.selectOption('played');
      assert.equal(await activeSlots.first().textContent(), 'Resume slot 2');
      await click(details);
      await panel.getByText('First contract → Playing career', { exact: true }).waitFor();
      await panel.scrollIntoViewIfNeeded();
      await fit();
      await shot('played');
      await click(star);
      assert.equal(JSON.parse(await slot(mark)).playedAt, receipt.playedAt);
      assert.equal(await slot(one), raw);
      await click(resume(2));
      await button('Next Season').first().waitFor();
      console.log(width, 'Favorite survived signing, summary and last play time survived reload');

      // Keep the offer open while training. A fixed notice used to intercept
      // the tap on Sprint Burst on a small screen.
      const backup = two + '.broken-2026-12-12T11-00-00';
      await page.evaluate(([key, value]) => localStorage.setItem(key, value), [backup, earlier]);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await notice.waitFor();
      assert.equal(await notice.evaluate(node => getComputedStyle(node).position), 'static');
      await click(button('Open the training ground'));
      await click(page.getByRole('button', { name: /Sprint Burst/ }));
      await page.getByRole('button', { name: /Tap to start the 5 second sprint/ }).waitFor();
      assert.equal(await slot(backup), earlier);
      await fit();
      console.log(width, 'The offered backup stays in the page while opening Sprint Burst');

      await chooser();
      await click(button('Preview recovery copy 1'));
      await page.getByLabel('Copy name').fill('Review appeal');
      await click(button('Save copy in slot 3'));
      await click(resume(3));
      await click(button('Continue career'));
      await page.getByText('APPEAL REJECTED', { exact: true }).waitFor();
      await fit();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await click(button('Continue →'));
      await click(page.getByRole('button', { name: /Wear it with pride/ }));
      await page.getByRole('button', { name: /Stay and fight/ }).first().waitFor();
      const after = await career(three);
      assert.equal(after.phase, 'transfer_window');
      assert.equal(after.pendingSuspensionMatches, 5);
      assert.equal(after.popularity, 55);
      assert.equal(after.lastEventId, 8);
      assert.equal(after.seasons.length, appeal.seasons.length);
      assert.equal(await slot(archive), earlier);
      assert.equal(await slot(one), raw);
      assert.deepEqual(errors, []);
      await fit();
      console.log(width, 'Ruling, single penalty, pending card and existing transfer window passed');
    } catch (error) {
      console.error(page.url(), (await page.locator('body').innerText()).slice(0, 1200), errors);
      await shot('failure');
      throw error;
    } finally {
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
