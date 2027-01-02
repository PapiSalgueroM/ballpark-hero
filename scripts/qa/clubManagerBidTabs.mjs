// Two tabs share one disposable career. Seed the opening offer, window
// and counter decision. Use the in-game controls for every subsequent save.
import assert from 'node:assert/strict';
import { join } from 'node:path';

export async function checkBidTabs(browser, origin, { key, save, name, id, arsenalBudget }) {
  // In the last case Liverpool have already met a different player's
  // release clause. Only the Arsenal counter should expire.
  for (const { deadline, loan, mixed, negotiate } of [
    { deadline: false, loan: true }, { deadline: false, loan: false },
    { deadline: true, loan: true }, { deadline: true, loan: false },
    { deadline: true, loan: false, mixed: true },
    { deadline: false, loan: false, negotiate: 320 },
    { deadline: false, loan: false, negotiate: 1408 },
  ]) {
    const start = JSON.parse(save);
    const player = start.squad.find(p => p.id === id);
    player.injuryWeeks = 0;
    player.transferStatus = loan ? 'loanListed' : 'listed';
    const club = 'Arsenal';
    const bid = { playerId: id, playerName: name, club, offer: loan ? 2 : 12, status: 'open', ...(loan && { loan }) };
    const clauses = [];
    if (mixed) {
      start.exactSaleBalance = 1;
      const other = start.squad.find(p => p.id !== id && !p.onLoan && !start.xiIds.includes(p.id) && p.position !== 'GK');
      delete other.sellOnOwed;
      other.releaseClause = 12;
      clauses.push({ playerId: other.id, playerName: other.name, club: 'Liverpool', offer: 12, status: 'open', clauseMet: true });
    }
    start.incomingBids = [bid, ...clauses];
    if (deadline) {
      start.deadlineHistory = 1;
      start.windowWeeksLeft = 1;
    }
    const improved = { ...bid, offer: loan ? 2.3 : 13.8, status: 'improved' };
    const width = negotiate ?? (loan ? 320 : 1408);
    const touch = width === 320;
    const context = await browser.newContext({ viewport: { width, height: touch ? 568 : 791 },
      hasTouch: touch, reducedMotion: 'reduce', serviceWorkers: 'block' });
    const errors = [];
    const press = async node => {
      await node.waitFor();
      await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      if (touch) await node.tap(); else await node.press('Enter');
    };
    const button = (page, label) => page.getByRole('button', { name: label, exact: true });
    const bytes = page => page.evaluate(k => localStorage.getItem(k), key);
    const resume = async page => {
      await press(button(page.getByTestId('cm-slot-1'), 'Resume Career'));
      await page.getByTestId('cm-show-slots').waitFor();
    };
    const market = async page => {
      await press(page.getByRole('tab', { name: 'Market', exact: true }));
      await press(button(page, mixed ? 'Sell 2' : 'Sell 1'));
      const offers = page.locator('[data-sale-bid]');
      assert.equal(await offers.count(), mixed ? 2 : 1);
      const row = mixed ? offers.filter({ hasText: name }) : offers;
      assert.ok((await row.innerText()).includes(name));
      if (loan) assert.match(await row.innerText(), /season loan/);
      else await press(page.locator('[data-cm-buyback-sale] summary'));
      const accept = button(page, loan ? 'Accept' : 'Accept with buyback');
      await accept.waitFor();
      return accept;
    };
    const open = async () => {
      const tab = await context.newPage();
      tab.on('pageerror', err => errors.push(err.message));
      await tab.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await resume(tab);
      return tab;
    };
    try {
      await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
        ? r.continue() : r.abort());
      await context.addInitScript(({ key, save }) => {
        if (localStorage.getItem(key) !== null) return;
        localStorage.setItem('cookie-consent', 'essential');
        localStorage.setItem(key, save);
      }, { key, save: JSON.stringify(start) });

      const first = await open();
      const stale = await market(first);
      const old = await stale.elementHandle();
      if (negotiate) {
        await press(first.getByRole('button', { name: /In two summers/ }));
        await first.getByRole('slider', { name: 'Buyback fee' }).press('Home');
        assert.equal(await first.locator('[data-cm-buyback-price]').innerText(), '£12m');
        assert.deepEqual(JSON.parse(await bytes(first)).incomingBids, [bid]);
      }
      assert.equal(await first.getByTestId('save-moved-notice').count(), 0);
      assert.deepEqual(JSON.parse(await bytes(first)).incomingBids, [bid, ...clauses]);
      // Resuming the live slot can itself claim the next write.
      const second = await open();
      await market(second);
      assert.equal(await second.getByTestId('save-moved-notice').count(), 0);
      assert.deepEqual(JSON.parse(await bytes(second)).incomingBids, [bid, ...clauses]);
      // Force a counter rather than a walk-away during the reply only.
      const random = await second.evaluateHandle(() => Math.random);
      try {
        await second.evaluate(() => { Math.random = () => 0.2; });
        await press(button(second, 'Reject'));
      } finally {
        await second.evaluate(original => { Math.random = original; }, random);
        await random.dispose();
      }
      await second.getByText('(improved, final)', { exact: true }).waitFor();
      const counter = await bytes(second);
      assert.deepEqual(JSON.parse(counter).incomingBids, [improved, ...clauses]);
      await first.bringToFront();
      const notice = first.getByTestId('save-moved-notice');
      await notice.waitFor();
      assert.match(await notice.innerText(), /career moved on in another tab/);
      assert.ok(await old.evaluate(el => {
        el.focus();
        return el.isConnected && el.closest('[inert]') !== null && document.activeElement !== el;
      }));
      assert.equal((await bytes(first)) === counter, true);
      if (process.env.SHOTS) await first.screenshot({ path: join(process.env.SHOTS, 'bid-reload-' + width + '.png') });
      await Promise.all([first.waitForEvent('domcontentloaded'), press(button(notice, 'Reload'))]);
      await resume(first);
      const current = await market(first);
      assert.deepEqual(JSON.parse(await bytes(first)).incomingBids, [improved, ...clauses]);
      if (deadline) {
        const accept = await current.elementHandle();
        const before = JSON.parse(await bytes(first));
        // Reopen the second tab on the improved offer and play the last week.
        await second.bringToFront();
        await second.reload({ waitUntil: 'domcontentloaded' });
        await resume(second);
        assert.deepEqual(JSON.parse(await bytes(second)).incomingBids, [improved, ...clauses]);
        await second.evaluate(() => { Math.random = () => 0.61; });
        await press(second.locator('[data-cm-way="quick"]'));
        await press(button(second, 'Continue'));
        await second.waitForFunction(k => JSON.parse(localStorage.getItem(k)).transferWindow === null, key);
        const raw = await bytes(second);
        const closed = JSON.parse(raw);
        const remaining = c => {
          const spend = (c.transferLog ?? []).filter(t => t.season === c.season && t.to === club)
            .reduce((sum, t) => sum + Math.round(t.fee * 10), 0);
          const held = c.incomingBids.filter(b => b.club === club || b.rival === club)
            .reduce((sum, b) => sum + Math.round(b.offer * 10), 0);
          return Math.round(arsenalBudget * 10) - spend - held;
        };
        // The home gate still pays into the budget during Quick Sim.
        // Match it against the season ledger before reconciling the bid.
        const gate = Math.round((closed.finance.seasonGate - (before.finance?.seasonGate ?? 0)) * 100) / 100;
        assert.ok(gate > 0);
        assert.equal(gate, closed.finance.lastGate);
        const pence = millions => Math.round(millions * 100_000_000);
        const ledger = closed.books.season, previous = before.books?.season;
        const receipts = b => pence((b?.tickets ?? 0) + (b?.concessions ?? 0));
        assert.equal(receipts(ledger) - receipts(previous), pence(gate));
        const shirts = ledger.shirts.paidPence - (previous?.shirts?.paidPence ?? 0);
        assert.ok(shirts > 0);
        if (mixed) {
          const [clause] = clauses;
          const transfers = closed.transferLog.filter(t => t.name === clause.playerName);
          assert.equal(transfers.length, 1);
          assert.deepEqual([transfers[0].from, transfers[0].to, transfers[0].fee], ['Brentford', 'Liverpool', 12]);
          assert.equal(closed.squad.some(p => p.id === clause.playerId), false);
          assert.equal(pence(closed.budget) - pence(before.budget), pence(gate) + shirts + pence(12));
        } else {
          assert.equal(pence(closed.budget) - pence(before.budget), pence(gate) + shirts);
        }
        console.log(width, 'amounts in pence', { gate: pence(gate), shirts, budgetChange: pence(closed.budget) - pence(before.budget) });
        assert.equal(remaining(closed) - remaining(before), Math.round(improved.offer * 10));
        assert.equal(closed.squad.some(p => p.id === id), true);
        assert.deepEqual(closed.incomingBids, []);
        assert.equal(closed.windowWeeksLeft, 0);
        assert.deepEqual(closed.buybackOptions, before.buybackOptions);
        assert.deepEqual(closed.loanedOut, before.loanedOut);
        assert.deepEqual(closed.closedWindow, {
          club: 'Brentford', season: before.season, window: 'summer',
          bids: [{ playerId: id, playerName: name, club, offer: improved.offer, ...(loan && { loan }) }],
        });
        await first.bringToFront();
        await notice.waitFor();
        assert.ok(await accept.evaluate(el => {
          el.focus();
          return el.isConnected && el.closest('[inert]') !== null && document.activeElement !== el;
        }));
        assert.equal((await bytes(first)) === raw, true);
        await Promise.all([first.waitForEvent('domcontentloaded'), press(button(notice, 'Reload'))]);
        await resume(first);
        await press(first.getByRole('tab', { name: 'Market', exact: true }));
        await press(button(first, 'Sell'));
        const receipt = first.locator('summary').filter({ hasText: /Summer deadline · .*expired offer/ });
        await press(receipt);
        const panel = receipt.locator('..');
        const line = panel.getByRole('listitem').filter({ hasText: name });
        const label = await line.innerText();
        assert.ok(label.includes(club) && label.includes(String(improved.offer)), label);
        assert.equal(await panel.getByRole('button').count(), 0);
        assert.equal(await first.locator('[data-sale-bid]').count(), 0);
        assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        const next = JSON.parse(await bytes(first));
        assert.deepEqual(next.closedWindow, closed.closedWindow);
        assert.equal(next.budget, closed.budget);
        if (mixed) {
          assert.equal(next.squad.some(p => p.id === clauses[0].playerId), false);
          assert.deepEqual(next.transferLog, closed.transferLog);
        }
        assert.equal(next.finance.seasonGate, closed.finance.seasonGate);
        assert.deepEqual(next.books.season.shirts, ledger.shirts);
        assert.equal(remaining(next), remaining(closed));
        assert.deepEqual(next.incomingBids, []);
        assert.ok(next.squad.some(p => p.id === id));
        if (process.env.SHOTS) await first.screenshot({ path: join(process.env.SHOTS, (mixed ? 'bid-clause-' : 'bid-expired-') + width + '.png') });
        assert.deepEqual(errors, []);
        console.log(width, loan ? 'loan' : 'buyback', 'expired counter, released reservation and reopened receipt', improved.offer);
        continue;
      }
      if (negotiate) {
        const box = first.locator('[data-cm-buyback-sale]');
        const slider = first.getByRole('slider', { name: 'Buyback fee' });
        const later = first.getByRole('button', { name: /In two summers/ });
        const gross = box.locator('[data-cm-buyback-gross]');
        const net = box.locator('[data-cm-buyback-net]');
        const price = box.locator('[data-cm-buyback-price]');
        const assertQuote = async expected => {
          assert.deepEqual(await Promise.all([price.innerText(), gross.innerText(), net.innerText()]), expected);
          assert.equal(await first.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
        };
        const unchanged = await bytes(first);
        assert.equal(await later.getAttribute('aria-pressed'), 'false');
        await assertQuote(['£17.3m', '£11m', '£8.8m']);
        await slider.press('End');
        await assertQuote(['£20.7m', '£12.4m', '£9.9m']);
        await press(button(first, 'Reset to first offer'));
        await assertQuote(['£17.3m', '£11m', '£8.8m']);
        await press(later);
        await slider.press('Home');
        await assertQuote(['£13.8m', '£8.9m', '£7.1m']);
        assert.equal(await bytes(first), unchanged);
        if (process.env.SHOTS) await box.screenshot({ path: join(process.env.SHOTS, 'counter-' + width + '.png') });
        await press(current);
        await first.waitForFunction(k => JSON.parse(localStorage.getItem(k)).incomingBids.length === 0, key);
        const agreed = JSON.parse(await bytes(first));
        assert.equal(agreed.budget, Math.round((start.budget + 7.1) * 10) / 10);
        assert.equal(agreed.squad.some(p => p.id === id), false);
        assert.equal(agreed.buybackOptions.length, 1);
        const [right] = agreed.buybackOptions;
        assert.deepEqual([right.version, right.club, right.buyer, right.availableSeason, right.price,
          right.grossSaleFee, right.netSaleFee], [2, start.clubName, club, start.season + 2, 13.8, 8.9, 7.1]);
        assert.equal(agreed.sellOnReceipts.at(-1).amount, 1.8);
        assert.equal(agreed.transferLog.at(-1).fee, 8.9);
        await first.reload({ waitUntil: 'domcontentloaded' });
        await resume(first);
        const restored = JSON.parse(await bytes(first));
        assert.equal(restored.budget, agreed.budget);
        assert.deepEqual(restored.buybackOptions, agreed.buybackOptions);
        assert.deepEqual(restored.sellOnReceipts, agreed.sellOnReceipts);
        await press(first.getByRole('tab', { name: 'Market', exact: true }));
        await press(first.locator('[data-cm-buyback-desk] summary'));
        const saved = first.locator('[data-cm-buyback-right]');
        assert.match(await saved.innerText(), /Waiting for season 3/);
        assert.match(await saved.innerText(), /£13\.8m fee/);
        assert.equal(await saved.getByRole('button').count(), 0);
        if (process.env.SHOTS) await saved.screenshot({ path: join(process.env.SHOTS, 'saved-' + width + '.png') });
        assert.deepEqual(errors, []);
        console.log('PASS negotiated counter', browser.browserType().name(), width, 'stale terms refused, 8.9 gross, 7.1 net, season 3 restored');
        continue;
      }
      await press(current);
      await first.waitForFunction(k => JSON.parse(localStorage.getItem(k)).incomingBids.length === 0, key);
      const settled = JSON.parse(await bytes(first));
      assert.equal(settled.squad.some(p => p.id === id), false);
      assert.equal(settled.budget, Math.round((start.budget + (loan ? 2.3 : 8.8)) * 10) / 10);
      if (loan) {
        const rows = settled.loanedOut.filter(r => r.player.id === id);
        assert.equal(rows.length, 1);
        assert.equal(rows[0].fee, 2.3);
        assert.equal(rows[0].club, club);
      } else {
        const rights = settled.buybackOptions;
        assert.equal(rights.length, 1);
        const { playerName, buyer, originalBid, grossSaleFee, netSaleFee, price } = rights[0];
        assert.deepEqual([playerName, buyer, originalBid, grossSaleFee, netSaleFee, price], [name, club, 13.8, 11, 8.8, 17.3]);
      }
      await first.reload({ waitUntil: 'domcontentloaded' });
      await resume(first);
      const restored = JSON.parse(await bytes(first));
      assert.equal(restored.budget, settled.budget);
      assert.equal(restored.squad.some(p => p.id === id), false);
      assert.deepEqual(restored.incomingBids, []);
      assert.deepEqual(restored.loanedOut, settled.loanedOut);
      assert.deepEqual(restored.buybackOptions, settled.buybackOptions);
      assert.deepEqual(errors, []);
      console.log(width, loan ? 'loan' : 'buyback', 'blocked stale offer and settled counter once after reload');
    } finally {
      await context.close();
    }
  }
}
