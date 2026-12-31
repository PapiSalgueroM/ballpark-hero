// Against a local production preview, open a disposable playing save and
// compare the translated in-game reply with the identical English decision.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from '../lib/playwrightLoader.mjs';
import { bundleTransferBrief, seeded } from './careerTransferBriefKit.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const key = 'soccerCareerSave';
const { value: { engine, saves } } = await bundleTransferBrief();
const { value: start } = seeded(3107, () => {
  const stats = { pace: 70, shooting: 71, passing: 67, dribbling: 65, defending: 52, physical: 60, reflexes: 40 };
  const created = engine.initCareer('Taylor River', 'England', 'ST', '2020-24', stats, 66, 2023, engine.FALLBACK_CLUBS, null, 90);
  const contract = engine.advanceYouthYear(created, engine.FALLBACK_CLUBS, true);
  const pro = engine.acceptOffer(contract, contract.pendingOffers[0]);
  pro.netWorth = 2;
  pro.phone.threads = [];
  pro.phoneInbox = [];
  return engine.answerPhoneText(pro, 'open:mum', 0);
});
assert.equal(start.phase, 'playing');
assert.equal(start.phone.threads[0].pending.convo, 'mum_checkin');
const raw = saves.serializeSoccerCareerSave(start, 1);
const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [320, 1366]) {
    const touch = width === 320;
    const context = await browser.newContext({ viewport: { width, height: touch ? 650 : 820 }, hasTouch: touch,
      serviceWorkers: 'block', reducedMotion: touch ? 'reduce' : 'no-preference',
      storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'dukb-soccer-currency', value: touch ? 'BRL' : 'EUR' },
        { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' }, { name: key, value: raw },
      ] }] } });
    try {
      const catalogs = [];
      await context.route('**/*', r => {
        const url = new URL(r.request().url());
        if (url.origin !== origin || r.request().method() !== 'GET') return r.abort();
        if (/phonePortuguese-.*\.js$/.test(url.pathname)) catalogs.push(url.pathname);
        return r.continue();
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(String(error)));
      page.setDefaultTimeout(90000);
      const click = el => touch ? el.tap() : el.click();
      const read = () => page.evaluate(k => localStorage.getItem(k), key);
      const panel = page.locator('[role="dialog"][aria-label="Your phone"],[role="dialog"][aria-label="Seu celular"]');
      const button = name => panel.getByRole('button', { name, exact: typeof name === 'string' });
      const phone = page.locator('[data-career-utility="phone"]').and(page.getByRole('button', { name: 'Open your phone', exact: true }));
      const fit = async label => {
        const issues = await panel.evaluate(el => {
          const box = el.getBoundingClientRect();
          const trouble = [];
          if (box.left < -1 || box.right > innerWidth + 1 || box.top < -1 || box.bottom > innerHeight + 1 ||
            el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) trouble.push('dialog');
          for (const button of el.querySelectorAll('button')) {
            if (button.scrollWidth > button.clientWidth + 1 || button.getBoundingClientRect().height < 43.5) {
              trouble.push(button.textContent);
            }
          }
          if (!el.contains(document.activeElement)) trouble.push('focus');
          return trouble;
        });
        if (process.env.SHOTS) await panel.screenshot({ path: join(process.env.SHOTS, 'phone-' + label + '-' + width + '.png') });
        assert.deepEqual(issues, [], label + ' at ' + width);
      };
      try {
        await page.goto(origin + '/soccer-career?view=saves', { waitUntil: 'domcontentloaded' });
        await click(page.getByRole('link', { name: 'Resume slot 1' }));
        await click(phone);
        await button('Português').waitFor();
        await button('SportsFeed').waitFor();
        await button('Messages, 1 unread').waitFor();
        const before = await read();
        assert.equal(catalogs.length, 0, 'English phone loaded the optional catalog');
        await click(button('Português'));
        await button('English').waitFor();
        assert.equal(catalogs.length, 1);
        await button('Notícias').waitFor();
        await button('Mensagens, 1 não lida').waitFor();
        await fit('home');
        const total = touch ? 'R$12.1M' : '€2.00M';
        assert((await panel.innerText()).includes('Patrimônio ' + total));
        await click(button(/Banco/));
        await button('Guardar metade').waitFor();
        const bank = await panel.innerText();
        assert(bank.includes(total) && !bank.includes('£'));
        assert(bank.includes('Conversão de euros') === touch);
        await fit('bank');
        await click(button(/Início/));
        await click(button(/Contatos/));
        await fit('contacts');
        await click(button(/Mãe/));
        await click(button(/Abrir conversa/));
        await button('Ser sincero').waitFor();
        await fit('decision');
        assert.ok((await read()) === before, 'Navigation or changing language wrote career data');
        const expected = engine.answerPhoneText(saves.parseSoccerCareerSave(before), 'th_mum', 1);
        await click(button('Ser sincero'));
        await button('Contar a verdade').waitFor();
        await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).phone.threads[0].pending.beat === 1, key);
        const after = await read();
        const played = saves.parseSoccerCareerSave(after);
        for (const field of ['phone', 'phoneInbox', 'karma', 'morale', 'netWorth', 'events']) {
          assert.deepEqual(played[field], expected[field], field);
        }
        await fit('response');
        await click(button('Guardar celular'));
        await page.reload({ waitUntil: 'domcontentloaded' });
        await click(phone);
        await button('English').waitFor();
        await click(button(/Mensagens/));
        await click(button(/Mãe/));
        await button('Contar a verdade').waitFor();
        await click(button('English'));
        await button('Tell her the truth').waitFor();
        await fit('reload');
        assert.ok((await read()) === after, 'Reload or switching back changed the saved reply');
        await click(button(/Chats/));
        await click(button(/Home/));
        await click(button(/Bank/));
        await click(button('Save half'));
        await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).netWorth === 1.05, key);
        const deposited = saves.parseSoccerCareerSave(await read());
        const expectedDeposit = engine.applyMoneyAction(saves.parseSoccerCareerSave(after), { t: 'deposit', amount: 0.95 }).state;
        assert.equal(deposited.money.vault, 0.95);
        assert.deepEqual(deposited.money, expectedDeposit.money);
        await click(button('Português'));
        await button('Sacar tudo').waitFor();
        assert((await panel.innerText()).includes('Depósito na poupança'));
        await click(button('Sacar tudo'));
        await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).netWorth === 2, key);
        const withdrawn = saves.parseSoccerCareerSave(await read());
        assert.equal(withdrawn.money.vault, 0);
        assert.deepEqual(withdrawn.phone, played.phone);
        const beforeOrders = await read();
        await click(button(/Início/));
        await click(button(/Mercado/));
        await fit('market');
        await click(button(/Steady Ladder Fund/));
        await fit('asset');
        assert.ok((await panel.innerText()).includes('Taxa de 1%'));
        assert.ok((await read()) === beforeOrders, 'A preview changed the saved ledger');
        const buy = button(/^Comprar · Tudo · /);
        const order = engine.applyMoneyAction(withdrawn, { t: 'buy', id: 'ladder', amount: 1.9 }).state;
        assert.ok((await buy.innerText()).includes(touch ? 'R$' : '€1.90M'));
        await click(buy);
        await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).netWorth === 0.1, key);
        const paid = saves.parseSoccerCareerSave(await read());
        assert.deepEqual(paid.money, order.money);
        assert.deepEqual(paid.events, order.events);
        assert.ok(await button('Comprar · Tudo').isDisabled());
        await fit('paid');
        await click(button('English'));
        const sell = button(/^Sell · All of it · /);
        assert.ok((await sell.innerText()).includes(touch ? 'R$' : '€1.86M'));
        const exit = engine.applyMoneyAction(paid, { t: 'sell', id: 'ladder', frac: 1 }).state;
        await click(sell);
        await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).netWorth === 1.96, key);
        const sold = saves.parseSoccerCareerSave(await read());
        assert.deepEqual(sold.money, exit.money);
        assert.deepEqual(sold.events, exit.events);
        assert.deepEqual(sold.phone, played.phone);
        await fit('sold');
        await click(button(/Market/));
        await click(button(/Home/));
        await click(button(/Bank/));
        const history = await panel.innerText();
        assert(history.includes('Bought Steady Ladder Fund') && history.includes('Sold Steady Ladder Fund'));
        await fit('statement');
        assert.deepEqual(errors, []);
        console.log(width, 'lazy load, layout, contacts, choice 2, consequences, reload, language, deposit, withdrawal, buy, sell and statement passed');
      } catch (err) {
        if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'phone-failure-' + width + '.png') });
        throw err;
      }
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
