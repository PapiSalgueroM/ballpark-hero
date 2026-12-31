// Run against a loopback production preview with PORT set. No live ads or user data.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from '../lib/playwrightLoader.mjs';
import { createFixture } from './clubManagerPotentialFixture.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const browser = await chromium.launch({ timeout: 120000 });
const jump = page => page.getByRole('button', { name: 'Jump to game', exact: true });
const start = page => page.getByRole('button', { name: /Start career.*2026-27/i });
const settle = page => page.evaluate(async () => {
  await document.fonts.ready;
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
});
const capture = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, name + '.png') });
};

// Playwright's click() scrolls the target into view. Check and tap the actual
// screen coordinates instead, so an offscreen or covered button cannot pass.
async function onScreen(control) {
  await control.waitFor();
  const rect = await control.evaluate(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    const cx = x + width / 2;
    const cy = y + height / 2;
    return { x, y, width, height, cx, cy, vw: innerWidth, vh: innerHeight,
      clear: el.contains(document.elementFromPoint(cx, cy)) };
  });
  assert(rect.clear && rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= rect.vw + 1
    && rect.y + rect.height <= rect.vh, control + ' inaccessible ' + JSON.stringify(rect));
  return rect;
}
async function tap(page, control) {
  const rect = await onScreen(control);
  assert(rect.height >= 44);
  await page.touchscreen.tap(rect.cx, rect.cy);
}
async function banner(page, height) {
  // A late in-flow block between navigation and content. No publisher DOM or requests.
  await page.evaluate(height => {
    const block = document.createElement('div');
    block.dataset.testBanner = '';
    block.style.height = height + 'px';
    const main = document.querySelector('#dukb-main');
    (main.querySelector(':scope > [data-game-play-area]') ?? main).before(block);
  }, height);
  await jump(page).waitFor();
  await settle(page);
  assert.equal(await page.evaluate(() => scrollY), 0, 'A late banner scrolled the game');
}
async function pinnedBanner(page, edge) {
  await page.evaluate(side => {
    const bar = document.createElement('div');
    bar.dataset.testPinned = side;
    bar.style.cssText = 'position:fixed;left:0;right:0;z-index:500;height:0;background:#273341;';
    bar.style[side] = '0';
    document.body.append(bar);
  }, edge);
  const pinned = page.locator('[data-test-pinned]');
  await settle(page);
  return async n => {
    await pinned.evaluate((el, px) => { el.style.height = px + 'px'; }, n);
    await settle(page);
  };
}
async function visit(path, width, height, storage, check) {
  const phone = width < 768;
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: phone, hasTouch: phone, reducedMotion: 'reduce',
    serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin,
      localStorage: Object.entries(storage).map(([name, value]) => ({ name, value })) }] },
  });
  const errors = [];
  await context.routeWebSocket('**/*', ws => ws.close());
  await context.route('**/*', route => {
    const req = route.request();
    if (new URL(req.url()).origin !== origin || req.method() !== 'GET') return route.abort();
    return route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
    await page.locator('main#dukb-main h1').first().waitFor();
    await settle(page);
    assert.equal(await page.evaluate(() => scrollY), 0);
    await check(page);
    assert.equal(await page.locator('footer[data-site-chrome]').count(), 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    assert.deepEqual(errors, []);
    console.log('PASS', path, width, height);
  } catch (err) {
    console.error(path, width, height, errors, (await page.locator('body').innerText()).slice(0, 460));
    await capture(page, 'opening-failure');
    throw err;
  } finally { await context.close(); }
}

const declined = { 'cookie-consent': 'essential' };
try {
  for (const [w, h, stored] of [[320, 568, {}], [390, 844, declined], [1366, 768, declined]]) {
    await visit('/club-manager', w, h, stored, async page => {
      const initial = await onScreen(start(page));
      assert(initial.height >= 44);
      assert.equal(await jump(page).count(), 0);
      console.log('Start career at', initial.y, 'to', initial.y + initial.height);
      const consent = page.getByRole('region', { name: 'Cookie choices' });
      if (w === 320) {
        await onScreen(consent);
        for (const name of ['Reject all', 'Accept all', 'Save choices']) {
          await onScreen(consent.getByRole('button', { name }));
        }
      }
      for (const label of ['2020-21', '2015-16', '2010-11', '2005-06']) {
        assert.equal(await page.getByRole('button', { name: new RegExp(label) }).count(), 1);
      }
      await capture(page, 'club-start-' + w);
      if (w === 1366) await start(page).press('Enter');
      else if (w === 390) {
        // The small opening is usable before the simulation bundle arrives.
        let release;
        const gate = new Promise(resolve => { release = resolve; });
        await page.route(/\/assets\/ClubManager-[\w-]+\.js$/, async route => {
          await gate;
          await route.continue();
        });
        try {
          await tap(page, start(page));
          await onScreen(page.getByText('Loading clubs...', { exact: true }));
          const older = page.getByRole('button', { name: /2020-21/ });
          assert.equal(await older.getAttribute('aria-disabled'), 'true');
          await tap(page, older);
        } finally { release(); }
        await page.getByRole('button', { name: /Starting 2026-27/ }).waitFor();
      } else await tap(page, start(page));
      await page.locator('[aria-current="step"]').filter({ hasText: '2. Nation' }).waitFor();
      await settle(page);
      await onScreen(page.getByRole('button', { name: /England/ }).first());
      assert.equal(await page.evaluate(() => localStorage.getItem('dukb-club-manager-save')), null);
      if (w === 320) assert.equal(await consent.count(), 1);
    });
  }
  // On a first visit an in-flow notice and a late ad can both be above
  // the entry. A second layout change must not answer either consent choice.
  await visit('/club-manager', 320, 568, {}, async page => {
    const consent = page.getByRole('region', { name: 'Cookie choices' });
    await onScreen(start(page));
    await banner(page, 100);
    const block = page.locator('[data-test-banner]');
    await block.evaluate(el => { el.style.height = '600px'; });
    await settle(page);
    assert.equal(await page.evaluate(() => scrollY), 0);
    await onScreen(consent.getByRole('button', { name: 'Reject all' }));
    await capture(page, 'club-first-banner');
    await tap(page, jump(page));
    await settle(page);
    await onScreen(start(page));
    assert.equal(await start(page).evaluate(el => document.activeElement === el), true);
    assert.equal(await consent.count(), 1);
    assert.equal(await block.count(), 1);
    assert.equal(await page.evaluate(() => localStorage.getItem('cookie-consent')), null);
    await capture(page, 'club-first-banner-jump');
    await tap(page, start(page));
    await page.getByText('2. Nation', { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('dukb-club-manager-save')), null);
  });
  // A fixed banner changes the usable screen without changing body height.
  // It can appear, grow or close after the opening has already painted.
  for (const edge of ['bottom', 'top']) {
    await visit('/club-manager', 320, 568, {}, async page => {
      await onScreen(start(page));
      if (edge === 'top') await banner(page, 480);
      const size = await pinnedBanner(page, edge);
      await size(84);
      await onScreen(jump(page));
      if (edge === 'bottom') {
        await size(0);
        await jump(page).waitFor({ state: 'detached' });
        await onScreen(start(page));
        await size(84);
      }
      assert.equal(await page.evaluate(() => scrollY), 0);
      await capture(page, 'club-pinned-' + edge);
      await tap(page, jump(page));
      await settle(page);
      const visible = await onScreen(start(page));
      assert.ok(edge === 'top' ? visible.y >= 84 : visible.y + visible.height <= 568 - 84);
      assert.equal(await start(page).evaluate(el => document.activeElement === el), true);
      assert.equal(await page.evaluate(() => localStorage.getItem('cookie-consent')), null);
      assert.equal(await page.locator('[data-test-pinned]').count(), 1);
      await capture(page, 'club-pinned-' + edge + '-jump');
      await tap(page, start(page));
      await page.getByText('2. Nation', { exact: true }).waitFor();
      assert.equal(await page.evaluate(() => localStorage.getItem('dukb-club-manager-save')), null);
    });
  }
  // Anchors can slide in without resizing. Cover full entry, a collapsed
  // tab, a partly expanded position and closing with no CSS transition.
  for (const edge of ['bottom', 'top']) {
    await visit('/club-manager', 320, 568, {}, async page => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await onScreen(start(page));
      if (edge === 'top') await banner(page, 520);
      await page.evaluate(side => {
        const bar = document.createElement('div');
        bar.dataset.sliding = '';
        bar.style.cssText = 'position:fixed;left:0;right:0;z-index:500;height:84px;background:#273341;';
        bar.style[side] = '0';
        bar.style.transform = 'translateY(' + (side === 'top' ? '-' : '') + '84px)';
        document.body.append(bar);
      }, edge);
      await settle(page);
      const slide = async (height, animate = true) => {
        const bar = page.locator('[data-sliding]');
        await bar.evaluate(async (el, { edge, height, animate }) => {
          el.style.transition = animate ? 'transform 150ms linear' : 'none';
          el.style.transform = 'translateY(' + ((edge === 'top' ? -1 : 1) * (84 - height)) + 'px)';
          await Promise.all(el.getAnimations().map(a => a.finished));
        }, { edge, height, animate });
        await settle(page);
        assert.equal((await bar.boundingBox()).height, 84);
        assert.equal(await page.evaluate(() => scrollY), 0);
        if (edge === 'bottom' && height <= 8) {
          await jump(page).waitFor({ state: 'detached' });
          const visible = await onScreen(start(page));
          assert.ok(visible.y + visible.height <= 568 - height);
        } else {
          const shortcut = await onScreen(jump(page));
          if (edge === 'top') assert.equal(shortcut.y, height + 8);
          else assert.ok(shortcut.y + shortcut.height <= 568 - height);
        }
      };
      await slide(84);
      await slide(0, false);
      await slide(8);
      await slide(64);
      await slide(8);
      await slide(0);
      await slide(84, false);
      await capture(page, 'club-slide-' + edge);
      await tap(page, jump(page));
      await settle(page);
      const revealed = await onScreen(start(page));
      assert.ok(edge === 'top' ? revealed.y >= 84 : revealed.y + revealed.height <= 568 - 84);
      assert.equal(await start(page).evaluate(el => document.activeElement === el), true);
      await capture(page, 'club-slide-' + edge + '-jump');
      await tap(page, start(page));
      await page.getByText('2. Nation', { exact: true }).waitFor();
      assert.equal(await page.locator('[data-sliding]').count(), 1);
      assert.equal(await page.getByRole('region', { name: 'Cookie choices' }).count(), 1);
      assert.equal(await page.evaluate(() => localStorage.getItem('cookie-consent')), null);
      assert.equal(await page.evaluate(() => localStorage.getItem('dukb-club-manager-save')), null);
      console.log('Sliding banner', edge, 'Start career', revealed.y, revealed.y + revealed.height);
    });
  }
  // A top anchor can cover the button from above with no in-flow block.
  await visit('/club-manager', 390, 730, declined, async page => {
    const initial = await onScreen(start(page));
    const height = Math.ceil(initial.cy) + 1;
    const size = await pinnedBanner(page, 'top');
    await size(height);
    assert.equal(await page.evaluate(() => scrollY), 0);
    const shortcut = await onScreen(jump(page));
    assert.ok(shortcut.y >= height);
    await size(0);
    await jump(page).waitFor({ state: 'detached' });
    await onScreen(start(page));
    await size(height);
    await tap(page, jump(page));
    await settle(page);
    const revealed = await onScreen(start(page));
    assert.ok(revealed.y >= height);
    assert.ok(await page.evaluate(() => scrollY > 0), 'The jump snapped back to the banner');
    await tap(page, start(page));
    await page.getByText('2. Nation', { exact: true }).waitFor();
    await settle(page);
    const england = await onScreen(page.getByRole('button', { name: /England/ }).first());
    assert.ok(england.y >= height);
    await capture(page, 'club-pinned-nations');
    await tap(page, page.getByRole('button', { name: /England/ }).first());
    const league = page.getByRole('button', { name: /Premier League/ }).first();
    await league.waitFor();
    await settle(page);
    await tap(page, league);
    const firstClub = page.locator('[data-cm-club-grid] button').first();
    await firstClub.waitFor();
    await settle(page);
    await tap(page, firstClub);
    await settle(page);
    const job = page.getByRole('button', { name: 'Take the job', exact: true });
    const originalJob = await onScreen(job);
    await capture(page, 'club-pinned-teams');
    // Change the anchor side while choosing a club. The confirmation bar
    // cannot be scrolled clear, so it must move with the anchor and settle.
    await page.locator('[data-test-pinned]').evaluate(el => {
      el.style.top = 'auto';
      el.style.bottom = '0';
    });
    for (const height of [84, 0, 60, 84]) {
      await size(height);
      const moved = await onScreen(job);
      assert.equal(moved.y, originalJob.y - height);
      assert.ok(moved.y + moved.height <= moved.vh - height);
    }
    await capture(page, 'club-job-bottom');
    await tap(page, job);
    await page.locator('[aria-current="step"]').filter({ hasText: '5. Dugout' }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('dukb-club-manager-save')), null);
  });
  await visit('/club-manager?source=pwa', 320, 568, declined, async page => {
    await onScreen(start(page));
    await banner(page, 400);
    await page.locator('[data-test-banner]').evaluate(el => el.remove());
    await jump(page).waitFor({ state: 'detached' });
    await onScreen(start(page));
    await banner(page, 400);
    await onScreen(jump(page));
    await capture(page, 'club-late-banner');
    await tap(page, jump(page));
    await settle(page);
    assert.equal(await start(page).evaluate(el => document.activeElement === el), true);
    assert.equal(page.url(), origin + '/club-manager?source=pwa');
    await onScreen(start(page));
    await capture(page, 'club-late-banner-jump');
    await tap(page, start(page));
    await page.getByText('2. Nation', { exact: true }).waitFor();
  });
  await visit('/club-manager', 390, 730, declined, async page => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
    await settle(page);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await start(page).waitFor();
    await settle(page);
    await onScreen(start(page));
    await page.locator('nav[aria-label="Game navigation"] a[href="/"]').first().click();
    await page.waitForURL(origin + '/');
    await page.locator('a[href="/club-manager"]').first().waitFor({ state: 'attached' });
    await page.evaluate(() => window.scrollTo(0, 1000));
    await page.waitForFunction(() => Number(sessionStorage.getItem('home-scroll-y')) === 1000);
    await page.goBack();
    await start(page).waitFor();
    await settle(page);
    await onScreen(start(page));
    assert.equal(await page.evaluate(() => scrollY), 0);
    await page.goForward();
    await page.waitForURL(origin + '/');
    await page.waitForFunction(() => scrollY === 1000);
    await page.locator('a[href="/club-manager"]:visible').first().click();
    await start(page).waitFor();
    await settle(page);
    await onScreen(start(page));
  });

  // A new player can choose another year from the same opening. Allow one
  // deliberate downward scroll for older years. The shortcut, first season
  // and next step must all work without scrolling or accepting cookies.
  for (const label of ['2020-21', '2015-16', '2010-11', '2005-06']) {
    await visit('/club-manager', 320, 568, {}, async page => {
      const size = await pinnedBanner(page, 'top');
      await size(84);
      await banner(page, 600);
      await tap(page, jump(page));
      await settle(page);
      assert.ok((await onScreen(start(page))).y >= 84);
      const era = page.getByRole('button', { name: new RegExp(label) });
      const movement = await era.evaluate(el => Math.max(0, el.getBoundingClientRect().bottom + 12 - innerHeight));
      if (movement) {
        await page.evaluate(pixels => scrollBy(0, pixels), Math.ceil(movement));
        await settle(page);
      }
      assert.ok((await onScreen(era)).y >= 84);
      await tap(page, era);
      await page.locator('[aria-current="step"]').filter({ hasText: '2. Nation' }).waitFor();
      await settle(page);
      const chosen = page.getByRole('button', { name: new RegExp('Starting ' + label) });
      assert.ok((await onScreen(chosen)).y >= 84);
      const country = page.getByRole('button', { name: /England/ }).first();
      const position = await onScreen(country);
      assert.ok(position.y >= 84 && position.height >= 44);
      await capture(page, 'club-historical-' + label);
      await tap(page, country);
      await page.locator('[aria-current="step"]').filter({ hasText: '3. League' }).waitFor();
      assert.equal(await page.locator('[data-test-banner]').count(), 1);
      assert.equal(await page.getByRole('region', { name: 'Cookie choices' }).count(), 1);
      assert.equal(await page.evaluate(() => localStorage.getItem('cookie-consent')), null);
      assert.equal(await page.evaluate(() => localStorage.getItem('dukb-club-manager-save')), null);
      console.log('Historical opening', label, 'England at', position.y, 'to', position.y + position.height);
    });
  }

  const club = await createFixture();
  const slots = JSON.stringify({ v: 1, active: 3 });
  await visit('/club-manager', 320, 568, { [club.key]: club.formSave, 'dukb-cm-slots': slots }, async page => {
    const resume = page.getByTestId('cm-slot-3').getByRole('button', { name: 'Resume Career' });
    await resume.waitFor();
    const read = () => page.evaluate(key => localStorage.getItem(key), club.key);
    const beforeJump = await read();
    await capture(page, 'club-saves-before-jump');
    // loadCareer initializes these five desks on first open. Every field from
    // the original fixture must survive, then the jump must preserve all bytes.
    const input = JSON.parse(club.formSave);
    const booted = JSON.parse(beforeJump);
    for (const key of ['facilities', 'books', 'staff', 'managerXp', 'startOptions']) {
      if (!(key in input)) {
        assert.equal(booted[key].v, 1);
        delete booted[key];
      }
    }
    assert.deepEqual(booted, input);
    await tap(page, jump(page));
    await onScreen(page.getByTestId('cm-slot-3').getByText('Everton', { exact: true }));
    await onScreen(resume);
    await capture(page, 'club-saves-after-jump');
    assert.equal(await read(), beforeJump);
    assert.equal(await page.evaluate(() => localStorage.getItem('dukb-cm-slots')), slots);
    await tap(page, resume);
    await page.locator('[data-cm-hub]').waitFor();
    assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).clubName, club.key), 'Everton');
  });
  await visit('/club-manager', 390, 844, { ...declined, [club.key]: club.formSave, 'dukb-cm-slots': slots }, async page => {
    const resume = page.getByTestId('cm-slot-3').getByRole('button', { name: 'Resume Career' });
    await resume.waitFor();
    await banner(page, 480);
    const before = await page.evaluate(key => localStorage.getItem(key), club.key);
    await tap(page, jump(page));
    await settle(page);
    await onScreen(resume);
    assert.equal(await resume.evaluate(el => document.activeElement === el), true);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), club.key), before);
    assert.equal(await page.evaluate(() => localStorage.getItem('dukb-cm-slots')), slots);
    await tap(page, resume);
    await page.locator('[data-cm-hub]').waitFor();
    assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).clubName, club.key), 'Everton');
  });
  await visit('/club-manager', 320, 568, { ...declined, [club.key]: club.formSave, 'dukb-cm-slots': slots }, async page => {
    const card = page.getByTestId('cm-slot-3');
    const resume = card.getByRole('button', { name: 'Resume Career' });
    await resume.waitFor();
    const before = await page.evaluate(key => localStorage.getItem(key), club.key);
    const size = await pinnedBanner(page, 'top');
    await size(84);
    assert.equal(await page.evaluate(() => scrollY), 0);
    await tap(page, jump(page));
    await settle(page);
    const team = await onScreen(card.getByText('Everton', { exact: true }));
    assert.ok(team.y >= 84);
    await onScreen(resume);
    assert.equal(await resume.evaluate(el => el === document.activeElement), true);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), club.key), before);
    assert.equal(await page.evaluate(() => localStorage.getItem('dukb-cm-slots')), slots);
    await capture(page, 'club-pinned-resume');
    await tap(page, resume);
    await page.locator('[data-cm-hub]').waitFor();
    assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).clubName, club.key), 'Everton');
  });
  // A short landscape screen can show the title, progress and optional
  // editor while hiding every country. Test direct taps all the way to a
  // job offer, including a club grid that finishes loading after the step.
  for (const edge of ['top', 'bottom']) {
    await visit('/club-manager', 568, 320, {}, async page => {
      await banner(page, 622);
      const resize = await pinnedBanner(page, edge);
      await resize(60);
      await tap(page, jump(page));
      await settle(page);
      await onScreen(start(page));
      const inset = edge === 'top' ? 60 : 72;
      await resize(inset);
      await tap(page, start(page));
      const choice = async (control, label) => {
        await control.waitFor();
        await settle(page);
        const rect = await onScreen(control);
        assert.ok(rect.y >= (edge === 'top' ? inset : 0));
        assert.ok(rect.y + rect.height <= rect.vh - (edge === 'bottom' ? inset : 0));
        console.log('Landscape', edge, label, rect.y, rect.y + rect.height);
        await capture(page, 'club-landscape-' + edge + '-' + label);
        await tap(page, control);
      };
      await choice(page.getByRole('button', { name: /England/ }).first(), 'nation');
      let release;
      const gate = new Promise(resolve => { release = resolve; });
      await page.route(/\/assets\/ClubManagerTeamPicker-[\w-]+\.js$/, async route => {
        await gate;
        await route.continue();
      });
      try {
        await choice(page.getByRole('button', { name: /Premier League/ }).first(), 'league');
        await page.getByText('Loading screen...', { exact: true }).waitFor();
      } finally { release(); }
      await choice(page.locator('[data-cm-club-grid] button').first(), 'team');
      await choice(page.getByRole('button', { name: 'Take the job', exact: true }), 'job');
      await page.locator('[aria-current="step"]').filter({ hasText: '5. Dugout' }).waitFor();
      assert.equal(await page.getByRole('region', { name: 'Cookie choices' }).count(), 1);
      assert.equal(await page.locator('[data-test-banner]').count(), 1);
      assert.equal(await page.locator('[data-test-pinned]').count(), 1);
      assert.equal(await page.evaluate(() => localStorage.getItem('cookie-consent')), null);
      assert.equal(await page.evaluate(() => localStorage.getItem('dukb-club-manager-save')), null);
    });
  }
  await visit('/soccer-career', 320, 568, {}, async page => {
    await tap(page, jump(page));
    const name = page.getByLabel('Player Name', { exact: true });
    await onScreen(name);
    await name.fill('Jamie');
    assert.equal(await name.inputValue(), 'Jamie');
    assert.equal(await page.getByRole('region', { name: 'Cookie choices' }).count(), 1);
    assert.equal(await page.evaluate(() => localStorage.getItem('soccerCareerSave')), null);
  });
  await visit('/footle', 390, 844, { ...declined, 'footle-rules-seen': '1' }, async page => {
    assert.equal(await jump(page).count(), 0);
    await banner(page, 620);
    const button = jump(page);
    await onScreen(button);
    await button.press('Enter');
    const mode = page.locator('[data-footle-mode="unlimited"]');
    await tap(page, mode);
    assert.equal(await mode.getAttribute('aria-pressed'), 'true');
  });
} finally { await browser.close(); }
