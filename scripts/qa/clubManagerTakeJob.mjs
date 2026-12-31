// Club Manager, "the button to take the job is faulty", 23 December 2026.
// PORT points at a local production build. --webkit uses Playwright WebKit.
// --first-screen adds immediate starts and delayed setup, including the reported
// desktop size with a late banner, expanding footer and pending consent.
// --save-wait locally refuses the first save until the player retries.
// --setup-wait holds the manager form past eight seconds during
// a change of club and a start without a name, only on a local build.
// --fixture-wait holds La Liga's actual file until the player decides
// whether to retry or use generated fixtures. It only targets local builds.
// --published reads only public HTML and assets. --reported requires the
// exact December entry script and reproduces its offscreen validation.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

// Hand off only isolated local test slots, in memory, after a real resume.
export const resumedAppointments = [];
const reported = process.argv.includes('--reported');
const firstScreen = (process.argv.includes('--first-screen') || process.argv.includes('--appointment-careers')) && !reported;
const published = reported || process.argv.includes('--published');
const capture = !published && process.argv.includes('--appointment-careers');
const saveWait = !published && process.argv.includes('--save-wait');
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const source = published ? 'https://douknowball.com' : 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const origin = 'https://job-check.invalid';
const path = '/club-manager';
const key = 'dukb-club-manager-save';
const files = new Map();
const browser = await engine.launch({
  ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }),
  timeout: 120000,
});

async function asset(file) {
  const response = await fetch(source + file, { redirect: 'error', signal: AbortSignal.timeout(60000) });
  assert.ok(response.ok, file + ' ' + response.status);
  const body = Buffer.from(await response.arrayBuffer());
  if (file === path) {
    const entry = body.toString().match(/<script[^>]+src="(\/assets\/index-[\w-]+\.js)"/)?.[1];
    assert.ok(entry);
    console.log('Entry', entry, engine.name(), browser.version());
    if (reported) assert.equal(entry, '/assets/index-Bka413Vt.js');
  }
  if (reported && file === '/assets/index-Bka413Vt.js') {
    assert.equal(createHash('sha256').update(body).digest('hex'),
      '45b094217229c6b39910413533d86f5bcd6d51fe10427e48e2d5873eba847598');
  }
  return { body, contentType: response.headers.get('content-type') || 'application/octet-stream' };
}

async function check(mode, width, height, championshipClub) {
  const mobile = width < 600;
  const names = {
    2005: ['James Beattie', 'Tim Cahill', 'Joseph Yobo'],
    2010: ['Louis Saha', 'Mikel Arteta', 'Marouane Fellaini'],
    2015: ['Romelu Lukaku', 'John Stones', 'Leighton Baines'],
    2020: ['Dominic Calvert-Lewin', 'Jordan Pickford', 'Richarlison'],
  }[mode];
  const historical = !!names;
  const surnames = names?.map(n => n.split(' ').at(-1));
  const fixtures = mode === 'retry' || mode === 'generated';
  const club = championshipClub ?? (fixtures ? 'Barcelona' : 'Everton');
  let shownRating, shownTarget;
  const slowStart = mode === 'slow-start';
  const slow = slowStart || mode === 'slow-back';
  const choice = mode === 'slow-back' ? 'Arsenal' : club;
  let releaseList;
  const listReady = new Promise(resolve => { releaseList = resolve; });
  const desktop = mode === 'desktop';
  const delayed = mode === 'late' || desktop;
  let releaseForm;
  const formReady = new Promise(resolve => { releaseForm = resolve; });
  const immediate = mode === 'quick' || mode === 'named';
  const banner = saveWait || slow || fixtures || mode === 'banner' || historical || mode === 'quick' || desktop;
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 2, timezoneId: 'America/New_York', locale: 'en-US',
    isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block',
  });
  const errors = [];
  await context.routeWebSocket('**/*', ws => ws.close());
  await context.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    const file = url.pathname;
    if (req.method() !== 'GET' || url.origin !== origin ||
        (file !== path && !/^\/assets\/[\w.-]+\.(?:css|js|woff2?)$/.test(file))) return route.abort();
    if (fixtures && /^\/assets\/clubManagerLaLigaFixtures2026-[\w-]+\.js$/.test(file)) await listReady;
    if ((delayed || slow) && /^\/assets\/ManagerForm-[\w-]+\.js$/.test(file)) await formReady;
    if (!files.has(file)) files.set(file, asset(file));
    try { await route.fulfill(await files.get(file)); }
    catch (error) { errors.push(String(error)); await route.abort().catch(() => {}); }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(65000);
  page.on('pageerror', err => errors.push(err.message));
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' }).first();
  const settle = () => page.evaluate(async () => {
    await document.fonts.ready;
    // The lazy team grid reveals its first card after two frames. Finish
    // that scroll before looking for a club farther down the list.
    let last = scrollY;
    for (let frame = 0, still = 0; frame < 240; frame++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      still = last === scrollY ? still + 1 : 0;
      if (frame >= 5 && still >= 4) return;
      last = scrollY;
    }
    throw new Error('Picker scroll never settled');
  });
  const photo = async stage => {
    if (process.env.SHOTS) await page.screenshot({ scale: 'css', path: join(process.env.SHOTS,
      ['job', engine.name(), saveWait ? mode + '-' + width : mode, stage].join('-') + '.png') });
  };
  const rect = el => el.evaluate(node => {
    const r = node.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    return { x, y, top: r.top, bottom: r.bottom, height: r.height,
      hit: node.contains(document.elementFromPoint(x, y)),
      fits: r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight };
  });
  const visible = async el => {
    const box = await rect(el);
    assert.ok(box.fits && box.hit, el + ' hidden ' + JSON.stringify(box));
    return box;
  };
  // Deliberate scrolling is allowed for navigation and reaching the final
  // action. No automatic scroll to a hidden error or recovery control.
  const press = async (el, scroll = true) => {
    await el.waitFor();
    if (scroll) {
      await settle();
      await el.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
    }
    await settle();
    const box = await visible(el);
    if (mobile) await page.touchscreen.tap(box.x, box.y);
    else await page.mouse.click(box.x, box.y);
  };
  const read = () => page.evaluate(k => {
    const save = JSON.parse(localStorage.getItem(k));
    return save && [save.clubName, save.manager?.name ?? null, save.eraId, save.season,
      save.startOptions?.difficulty ?? 'normal', save.startOptions?.noSack ?? null];
  }, key);
  // The hub is committed before useClubManager's autosave effect runs.
  // Wait for the first write or a storage warning, never for a particular
  // value. A wrong club, manager or difficulty must still fail on first read.
  const savedHub = async () => {
    await page.locator('[data-cm-hub]').waitFor();
    await page.waitForFunction(k => localStorage.getItem(k) !== null ||
      document.querySelector('[data-testid="cm-save-failed"]') !== null, key);
    assert.equal(await page.getByTestId('cm-save-failed').count(), 0);
  };
  const checkSquad = async () => {
    const squad = await page.evaluate(k => {
      const save = JSON.parse(localStorage.getItem(k));
      return { names: save.squad.map(p => p.name), games: save.calendar.filter(m => m.type === 'league').length };
    }, key);
    if (championshipClub) {
      assert.equal(squad.games, 46);
      assert.equal(new Set(squad.names).size, 24);
      assert.ok(squad.names.every(n => n.endsWith(' (EFL)')));
      const snapshot = await page.evaluate(k => {
        const s = JSON.parse(localStorage.getItem(k));
        const ratings = s.squad.map(p => p.rating).sort((a, b) => b - a).slice(0, 11);
        return [Math.round(ratings.reduce((a, b) => a + b, 0) / 11),
          s.boardObjectives.find(o => o.id === 'league').label, s.leagueClubs.length, s.cupBracket.length,
          s.transferWindow, s.historicalEnglishPyramid, s.world['premier' + s.startYear].table.length,
          s.worldSeed, s.squad.map(p => p.worldRosterKey), s.boardObjectives.find(o => o.id === 'league').openingRank];
      }, key);
      assert.deepEqual(snapshot.slice(0, 7), [shownRating, shownTarget, 24, 8, 'summer', 1, 20]);
      assert.equal(new Set(snapshot[8]).size, 24);
      assert.ok(snapshot[9] >= 1 && snapshot[9] <= 24);
      return { ...squad, snapshot };
    }
    assert.equal(squad.games, 38);
    for (const name of names) {
      assert.equal(squad.names.filter(player => player === name).length, 1, name);
    }
    return squad;
  };
  const job = button('Take the job');
  const name = page.getByRole('textbox', { name: 'Manager name' });
  try {
    await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
    assert.deepEqual(await page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio]), [width, height, 2]);
    assert.equal(await read(), null);
    if (banner) {
      // A first visit with a late in-flow slot and a separate fixed footer.
      // Keep the consent choice pending and use only local, inert elements.
      const start = button(/Start career.*2026-27/i);
      await start.waitFor();
      await settle();
      await page.evaluate(offset => {
        const block = document.createElement('div');
        block.style.height = offset + 'px';
        const main = document.querySelector('#dukb-main');
        (main.querySelector(':scope > [data-game-play-area]') ?? main).before(block);
        const bar = document.createElement('div');
        bar.dataset.testPinned = '';
        bar.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:500;height:60px;background:#273341';
        document.body.append(bar);
      }, desktop ? 900 : 600);
      await button('Jump to game').waitFor();
      assert.equal(await page.evaluate(() => scrollY), 0);
      await photo('jump');
      await press(button('Jump to game'), false);
      if (historical) {
        await visible(start);
        await press(button(new RegExp(mode + '-' + String(Number(mode) + 1).slice(-2))));
      } else await press(start, false);
    } else await press(button(/2026-27/));
    await press(button(fixtures ? /Spain/ : /England/));
    await press(button(championshipClub ? /Championship/ : fixtures ? /La Liga/ : /Premier League/));
    if (championshipClub) {
      const note = page.locator('[data-cm-championship-start]');
      await note.waitFor();
      assert.match(await note.innerText(), /46 games/);
      assert.match(await note.innerText(), /generated players/);
      if (mode === '2020') assert.match(await note.innerText(), /six points down/);
      const jobs = page.locator('[data-cm-club-grid] button');
      // The instructions render outside the lazy-loaded team picker.
      await jobs.first().waitFor();
      assert.equal(await jobs.count(), 24);
      const card = jobs.filter({ hasText: choice }).first();
      const cardText = await card.innerText();
      assert.match(cardText, /24 generated players/i);
      shownRating = Number(cardText.match(/Game rating\s*(\d+)/)[1]);
      shownTarget = await card.locator('[data-cm-board-wants] [title]').getAttribute('title');
      await press(card);
      assert.match(await card.innerText(), /24 generated players/);
      assert.doesNotMatch(await card.innerText(), /recorded in/);
    } else await press(button(new RegExp(choice)));
    if (banner) {
      await job.waitFor();
      await page.locator('[data-test-pinned]').evaluate(bar => { bar.style.height = '84px'; });
      await settle();
      const box = await visible(job);
      assert.ok(box.bottom <= height - 84);
      if (historical) {
        if (!championshipClub) await visible(button('Compare eras'));
        else {
          const selected = page.locator('[data-cm-job-row]').getByText(club, { exact: true });
          assert.ok(await selected.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        }
        assert.ok(await page.locator('[data-cm-job-row]').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      }
      await photo('team');
    }
    await press(job, false);
    if (delayed) {
      // Reproduce a saved scroll position while the form chunk is still
      // in flight. Nothing below may move the page until the landing check.
      await page.getByText('Loading screen...', { exact: true }).first().waitFor();
      await settle();
      assert.equal(await name.count(), 0);
      // Check the actual text, not the large placeholder. The guide used
      // to occupy this screen until the code for manager setup arrived.
      const heading = page.getByText('Manager setup · ' + club, { exact: true });
      const loading = await visible(page.getByText('Loading screen...', { exact: true }).first());
      await visible(heading);
      if (banner) assert.ok(loading.bottom <= height - 84);
      assert.equal(await read(), null);
      console.log(mode, 'setup loading', loading.top, loading.bottom, 'visible', loading.fits);
      await photo('load-position');
      const offset = await page.evaluate(() => {
        const top = document.querySelector('[data-cm-picker]').getBoundingClientRect().top + scrollY;
        window.scrollTo({ top: top + innerHeight * 3.5, behavior: 'instant' });
        return scrollY - top;
      });
      assert.ok(offset > height);
      releaseForm();
    }
    // A slow form must never start an unnamed career automatically.
    if (slow) {
      await page.getByText('Manager setup · ' + choice, { exact: true }).waitFor();
      const notice = page.getByText('Manager setup · ' + choice, { exact: true }).locator('..');
      const normal = notice.getByRole('button', { name: 'Start on Normal' });
      const back = notice.getByRole('button', { name: 'Go back', exact: true });
      await settle();
      await visible(back);
      assert.equal(await normal.count(), 0);
      await normal.waitFor();
      await settle();
      assert.equal(await read(), null);
      assert.equal(await name.count(), 0);
      await visible(page.getByText(/Still loading.*Normal without a manager name/));
      for (const control of [back, normal]) {
        const box = await visible(control);
        assert.ok(box.height >= 44 && box.bottom <= height - 84);
      }
      await photo('choice');
      if (mode === 'slow-back') {
        await press(back, false);
        await press(button(new RegExp(club)));
        await press(job, false);
        await page.getByText('Manager setup · ' + club, { exact: true }).waitFor();
        assert.equal(await read(), null);
        assert.equal(await button('Start on Normal').count(), 0);
        releaseForm();
      } else {
        await press(normal, false);
        await savedHub();
        const first = await read();
        assert.deepEqual(first, [club, null, 'now', 1, 'normal', null]);
        const response = page.waitForResponse(r => r.url().includes('/ManagerForm-'));
        releaseForm();
        await (await response).finished();
        await settle();
        assert.equal(await name.count(), 0);
        assert.deepEqual(await read(), first);
      }
    }
    if (!slowStart) {
      await name.waitFor();
      await settle();
      assert.equal(await read(), null);
    }
    if (!reported && !slowStart) {
      // The first job button opens setup. Check its landing position before
      // any helper can scroll the field past a late banner or sticky footer.
      const field = await visible(name);
      assert.ok(field.height >= 44);
      if (banner) assert.ok(field.bottom <= height - 84);
      if (firstScreen || saveWait) {
        const play = await visible(button('Play without a name'));
        assert.ok(play.height >= 44 && play.top >= field.bottom);
        if (banner) assert.ok(play.bottom <= height - 84);
      }
      await photo('first');
      if (!immediate) {
        await press(page.getByRole('radio', { name: 'Hard', exact: true }));
        await press(page.getByRole('switch', { name: /No sacking/i }));
      }
      assert.equal(await job.getAttribute('aria-describedby'), 'manager-job-hint');
    }
    if (slowStart) {
      assert.equal(await button('Start on Normal').count(), 0);
    } else if (immediate) {
      const y = await page.evaluate(() => scrollY);
      if (mode === 'named') {
        await name.fill('Chen Alder');
        await settle();
        assert.equal(await button('Play without a name').count(), 0);
      }
      const action = button(mode === 'quick' ? 'Play without a name' : 'Start career');
      await visible(action);
      assert.equal(await page.evaluate(() => scrollY), y);
      assert.equal(await read(), null);
      if (saveWait) {
        // Simulate less room while typing, with the ad and consent still present.
        if (mobile && mode === 'named') {
          await page.setViewportSize({ width, height: 380 });
          await settle();
          await visible(name);
        }
        await page.evaluate(k => {
          const set = Storage.prototype.setItem;
          Storage.prototype.setItem = function (name, value) {
            if (this === localStorage && name === k) {
              window.firstAttempt ??= JSON.parse(value);
              throw new DOMException('Full test storage', 'QuotaExceededError');
            }
            return set.call(this, name, value);
          };
          window.restoreStorage = () => { Storage.prototype.setItem = set; };
        }, key);
      }
      await press(action, false);
      if (saveWait) {
        const alert = page.getByTestId('cm-save-failed');
        await alert.waitFor();
        await page.locator('[data-cm-hub] [data-cm-main-tabs]').first().waitFor();
        const retry = alert.getByRole('button', { name: 'Retry saving', exact: true });
        const checkRetry = async () => {
          await settle();
          assert.equal(await read(), null);
          const box = await visible(retry);
          assert.ok(box.height >= 44 && box.bottom <= (await page.evaluate(() => innerHeight)) - 84);
          assert.ok(await retry.evaluate(el => document.activeElement === el));
        };
        await checkRetry();
        if (mobile && mode === 'named') {
          await page.setViewportSize({ width, height });
          await checkRetry();
        }
        await photo('first-save');
        await page.evaluate(() => window.restoreStorage());
        await press(retry, false);
        await alert.waitFor({ state: 'detached' });
        assert.ok(await page.evaluate(k => {
          const core = s => JSON.stringify([s.clubName, s.manager, s.squad, s.budget, s.calendar, s.eraId]);
          return core(window.firstAttempt) === core(JSON.parse(localStorage.getItem(k)));
        }, key), 'The first save must keep the same manager, squad and fixtures');
      }
    } else if (fixtures) {
      await name.fill('Chen Alder');
      await press(job);
      const wait = page.getByTestId('cm-start-wait');
      await wait.waitFor();
      await settle();
      assert.match(await wait.innerText(), /fixture list/);
      await visible(wait.getByText('Getting ' + club + ' ready', { exact: true }));
      await visible(wait);
      assert.equal(await read(), null);
      await photo('loading');
      const retry = button('Try again');
      const fallback = button('Start on generated fixtures');
      await fallback.waitFor();
      await settle();
      await photo('choice');
      await visible(retry);
      await visible(fallback);
      assert.equal(await read(), null);
      if (mode === 'retry') {
        await press(retry, false);
        await wait.waitFor();
        assert.equal(await read(), null);
      } else {
        await press(fallback, false);
        await savedHub();
      }
      const response = page.waitForResponse(r => r.url().includes('clubManagerLaLigaFixtures2026-'));
      releaseList();
      await (await response).finished();
    } else if (mode === 'direct') {
      await name.fill('Chen Alder');
      assert.ok((await page.locator('#manager-job-hint').innerText()).includes('Everton as Chen Alder'));
      await press(job);
    } else {
      await press(job);
      const message = 'Give the manager a name, at least 2 characters.';
      const error = reported ? page.getByText(message, { exact: true }) : page.locator('#manager-name-error');
      await error.waitFor();
      assert.equal(await error.innerText(), message);
      await settle();
      assert.equal(await read(), null);
      const position = await rect(error);
      console.log(mode, 'validation', position.top, position.bottom, 'visible', position.fits);
      await photo('empty');
      if (reported) {
        assert.ok(files.has('/assets/index-Bka413Vt.js'));
        assert.ok(position.bottom < 0 && !position.hit);
        assert.equal(await name.evaluate(el => document.activeElement === el), false);
        await name.fill('Chen Alder');
        await press(job);
      } else {
        await visible(error);
        await visible(name);
        assert.equal(await name.evaluate(el => document.activeElement === el), true);
        assert.equal(await name.getAttribute('aria-invalid'), 'true');
        if (mode === 'skip') {
          await press(button('Play without a name'), false);
        } else {
          await name.fill('X');
          await press(job);
          await settle();
          await visible(error);
          assert.equal(await error.innerText(), message);
          assert.equal(await name.evaluate(el => document.activeElement === el), true);
          assert.equal(await read(), null);
          await name.fill('Chen Alder');
          await settle();
          assert.equal(await name.getAttribute('aria-invalid'), null);
          assert.equal(await error.count(), 0);
          await visible(button('Start career'));
          await photo('corrected');
          if (mode === 'keyboard') await page.keyboard.press('Enter');
          else await press(button('Start career'), false);
        }
      }
    }
    await savedHub();
    const expected = immediate || slowStart ? ['Everton', mode === 'quick' || slowStart ? null : 'Chen Alder', 'now', 1, 'normal', null]
      : [club, mode === 'skip' ? null : 'Chen Alder', historical ? 'era' + mode : 'now', 1, reported ? 'normal' : 'hard', reported ? null : 1];
    const checkEraBoard = async () => {
      if (published || reported) return;
      const rule = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).eraMatchBoard ?? null, key);
      assert.equal(rule, historical ? 1 : null, 'Board rule belongs to this career');
    };
    assert.deepEqual(await read(), expected);
    await checkEraBoard();
    const appointment = () => page.evaluate(k => {
      const save = JSON.parse(localStorage.getItem(k));
      return [save.realLeagueFixtures ?? null, save.calendar.filter(entry => entry.type === 'league').length,
        save.squad.map(player => player.id)];
    }, key);
    const first = (fixtures || slowStart || saveWait) && await appointment();
    if (slowStart || saveWait) assert.equal(first[1], 38);
    if (fixtures) assert.deepEqual(first.slice(0, 2), [mode === 'retry' ? 'laliga-2026-27-v1' : null, 38]);
    const squad = historical && await checkSquad();
    const squadTab = page.locator('[data-cm-main-tabs]').getByRole('tab', { name: 'Squad' });
    if (!reported) {
      await squadTab.waitFor();
      await settle();
    }
    await photo('hub');
    await page.reload({ waitUntil: 'domcontentloaded' });
    const slot = page.getByTestId('cm-slot-1');
    await slot.waitFor();
    assert.ok((await slot.innerText()).includes(club));
    await press(slot.getByRole('button', { name: 'Resume Career' }));
    await page.locator('[data-cm-hub]').waitFor();
    assert.deepEqual(await read(), expected);
    await checkEraBoard();
    if (!reported) {
      await squadTab.waitFor();
      assert.equal(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).exactSaleBalance, key), 1);
      assert.equal(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).exactTransferCosts, key), 1);
      if (!published) assert.equal(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).survivalReview, key), 1);
    }
    if (fixtures || slowStart || saveWait) assert.deepEqual(await appointment(), first);
    if (capture && ['2015', 'correct', 'skip', 'quick', 'named'].includes(mode)) {
      const raw = await page.evaluate(k => localStorage.getItem(k), key);
      assert.ok(raw);
      resumedAppointments.push({ mode, expected, raw });
    }
    if (championshipClub) {
      assert.deepEqual(await checkSquad(), squad);
      await press(page.getByRole('tab', { name: 'Table', exact: true }));
      const table = page.locator('[data-world-tables]');
      const race = table.getByRole('region', { name: 'English promotion race' });
      await race.waitFor();
      assert.match(await race.innerText(), /Road to the Premier League/);
      assert.equal(await table.locator('[data-club]').count(), 24);
      if (mode === '2020') assert.match(await table.locator('[data-club="Sheffield Wednesday"]').innerText(), /-6/);
      assert.ok(await table.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await race.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await settle();
      await photo('promotion');
    } else if (historical) {
      assert.deepEqual(await checkSquad(), squad);
      await press(squadTab);
      const players = page.locator('[data-cm-squad-row]');
      await players.first().waitFor();
      for (const player of surnames) {
        await players.filter({ hasText: player }).first().waitFor();
      }
      assert.equal(await players.count(), squad.names.length);
      assert.deepEqual(await read(), expected);
      const checkPicker = async (picker, stage) => {
        await picker.waitFor();
        await picker.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await settle();
        assert.ok((await visible(picker)).height >= 44);
        const contrast = await picker.evaluate(el => {
          const style = getComputedStyle(el);
          const brightness = color => {
            const [r, g, b] = color.match(/\d+/g).slice(0, 3).map(n => Number(n) / 255)
              .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          };
          const fg = brightness(style.color), bg = brightness(style.backgroundColor);
          return { appearance: style.appearance, ratio: (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05) };
        });
        assert.equal(contrast.appearance, 'none');
        assert.ok(contrast.ratio >= 4.5);
        console.log(stage, 'text contrast', contrast.ratio.toFixed(2));
        await photo(stage);
      };
      const sort = page.getByRole('combobox', { name: 'Sort squad', exact: true });
      await checkPicker(sort, 'squad');
      await sort.selectOption('age');
      await settle();
      const ages = await page.evaluate(k => {
        const byId = new Map(JSON.parse(localStorage.getItem(k)).squad.map(p => [String(p.id), p.age]));
        return [...document.querySelectorAll('[data-cm-squad-row]')].map(row => byId.get(row.dataset.cmSquadRow));
      }, key);
      assert.ok(ages.every(Number.isFinite) && ages[0] < ages.at(-1));
      assert.deepEqual(ages, [...ages].sort((a, b) => a - b));
      await sort.selectOption('ovr');
      const striker = players.filter({ hasText: surnames[0] }).first();
      await press(striker.locator('button[aria-expanded]').first());
      await checkPicker(striker.getByRole('combobox', { name: new RegExp('Shirt number for .*' + surnames[0]) }), 'number');
      assert.deepEqual(await checkSquad(), squad);
      if (!published) {
        const clubs = await page.evaluate(k => {
          const s = JSON.parse(localStorage.getItem(k));
          const id = 'championship' + s.startYear;
          return [s.historicalEnglishPyramid, s.leagueOverrides?.[id],
            s.world?.[id]?.table.map(t => t.club)];
        }, key);
        assert.equal(clubs[0], 1);
        assert.equal(new Set(clubs[1]).size, 24);
        assert.deepEqual([...clubs[2]].sort(), [...clubs[1]].sort());
        await press(page.getByRole('tab', { name: 'Table', exact: true }));
        const table = page.locator('[data-world-tables]');
        const race = table.getByRole('region', { name: 'English promotion race' });
        await race.waitFor();
        assert.match(await race.innerText(), /bottom three/i);
        assert.doesNotMatch(await table.innerText(), /stay in this division next season/);
        await press(table.getByRole('button', { name: 'Browse leagues' }));
        const england = table.getByRole('region', { name: 'England' });
        assert.equal(await england.locator('[data-world-league]').count(), 2);
        await press(england.locator('[data-world-league="championship' + mode + '"]'));
        await table.locator('[data-club="Reading"]').waitFor();
        assert.match(await race.innerText(), /Third plays sixth/);
        assert.equal(await table.locator('[data-club]').count(), 24);
        assert.equal(await table.locator('[data-club="Everton"]').count(), 0);
        if (mode === '2020') {
          assert.match(await race.innerText(), /Sheffield Wednesday start six points down/);
          assert.match(await table.innerText(), /opening deductions/);
          const bottom = table.locator('[data-club]').last();
          assert.equal(await bottom.getAttribute('data-club'), 'Sheffield Wednesday');
          assert.match(await bottom.innerText(), /-6/);
        } else assert.doesNotMatch(await race.innerText(), /six points down/);
        await race.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await settle();
        assert.ok(await table.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        assert.deepEqual(await read(), expected);
        await photo('championship');
      }
    }
    assert.equal(await page.evaluate(() => localStorage.getItem('cookie-consent')), null);
    assert.deepEqual(errors, []);
    console.log('PASS', mode, width, height, 'saved and resumed', expected.join(' '));
  } catch (error) {
    console.error(mode, errors.slice(0, 3), (await page.locator('body').innerText()).slice(0, 420));
    await photo('failure');
    throw error;
  } finally { releaseList(); releaseForm(); await context.close(); }
}

try {
  const holdFixtures = !published && process.argv.includes('--fixture-wait');
  const holdSetup = !published && process.argv.includes('--setup-wait');
  const direct = !published && process.argv.includes('--championship-jobs');
  if (direct) {
    for (const [year, club, width, height] of [
      ['2010', 'Coventry City', 390, 730], ['2020', 'Sheffield Wednesday', 328, 554],
      ['2005', 'Leeds United', 1080, 758], ['2015', 'Ipswich Town', 1408, 791],
    ]) await check(year, width, height, club);
  } else if (!published && process.argv.includes('--english-table')) {
    for (const year of ['2015', '2020', '2010', '2005']) await check(year, 390, 730);
  } else if (saveWait) {
    for (const [width, height] of [[320, 568], [1408, 791]]) {
      await check('quick', width, height);
      await check('named', width, height);
    }
  } else if (holdSetup) {
    await check('slow-start', 320, 568);
    await check('slow-back', 1408, 791);
  } else if (holdFixtures) {
    await check('generated', 320, 568);
    await check('retry', 1408, 791);
  } else await check(reported ? 'reported' : 'correct', 1408, 791);
  if (!direct && !reported && !holdFixtures && !holdSetup && !saveWait && !process.argv.includes('--english-table')) {
    if (firstScreen) {
      await check('named', 1408, 791);
      if (!published) {
        await check('quick', 320, 568);
        await check('late', 320, 568);
        await check('desktop', 1408, 791);
      }
    }
    await check('direct', 1408, 791);
    await check('keyboard', 1408, 791);
    await check('skip', 320, 568);
    if (!published) {
      await check('banner', 390, 730);
      await check('2015', 390, 730);
    }
  }
} finally { await browser.close(); }
