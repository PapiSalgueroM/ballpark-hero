// Run against a local Vite build. External requests are blocked, and all saves
// are confined to a new, temporary browser context.
import assert from 'node:assert/strict';
import { chromium } from './lib/playwrightLoader.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.CAREER_PORT || 45904);
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const context = await browser.newContext({ viewport: { width: 1366, height: 940 }, serviceWorkers: 'block' });
const errors = [];
await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
await context.addInitScript(() => localStorage.setItem('cookie-consent', 'essential'));
const page = await context.newPage();
page.setDefaultTimeout(10000);
page.on('pageerror', err => errors.push(String(err)));
const btn = name => page.getByRole('button', { name, exact: true });
const career = page.locator('[data-career]');
const snapshot = async name => {
  if (process.env.CAREER_SHOTS) await page.screenshot({ path: process.env.CAREER_SHOTS + '/' + name + '.png' });
};
async function noOverflow(where) {
  const width = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert(width <= 1, where + ' overflows by ' + width + 'px');
}
async function resume(path) {
  const url = new URL(path, origin);
  const key = 'dukb:career-world:' + url.searchParams.get('sport') + ':' + url.searchParams.get('job');
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
}
try {
  await page.goto(origin + '/career-hub', { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Career Hub', exact: true }).waitFor();
  const cards = page.getByRole('region', { name: 'Sports' }).locator('article');
  assert.equal(await cards.count(), 16);
  const hubLinks = await cards.locator('a[href^="/career-hub?"]').evaluateAll(items => items.map(el => el.getAttribute('href')));
  assert.deepEqual(hubLinks.filter(path => path.includes('sport=classic')).sort(), [
    '/career-hub?sport=classic&job=athlete', '/career-hub?sport=classic&job=manager',
  ]);
  const urls = hubLinks.filter(path => !path.includes('sport=classic'));
  assert.equal(new Set(urls).size, 20);
  await page.evaluate(() => document.fonts.ready);
  await noOverflow('directory');
  await snapshot('directory');
  await page.getByRole('searchbox').fill('tennis');
  assert.equal(await cards.count(), 1);
  await page.getByRole('searchbox').fill('');
  for (const [i, path] of urls.entries()) {
    const width = [320, 390, 768, 1366][i % 4];
    await page.setViewportSize({ width, height: 915 });
    await noOverflow('directory ' + width);
    if (!i) await snapshot('directory-320');
    await cards.locator('a[href="' + path + '"]').click();
    await career.waitFor();
    const input = career.getByLabel('Your name');
    await input.fill('Taylor River');
    await career.locator('select').first().selectOption({ index: 1 });
    await career.locator('fieldset label').nth(1).click();
    const team = ['cfb', 'cbb', 'afl', 'nrl'].includes(new URL(path, origin).searchParams.get('sport'));
    let firstGame;
    if (team) {
      await career.getByText('Season schedule', { exact: true }).click();
      const games = career.getByRole('list', { name: 'Opening season fixtures' }).getByRole('listitem');
      firstGame = await games.first().innerText();
      const selected = await career.locator('select').first().locator('option:checked').innerText();
      assert.ok((await games.allInnerTexts()).every(game => !game.includes(selected)));
      await noOverflow(path + ' opening schedule');
      await career.getByText('Season schedule', { exact: true }).click();
    }
    await noOverflow(path + ' setup');
    if (i === 1 || i === 3) { await page.evaluate(() => window.scrollTo(0,0)); await snapshot('setup-' + width); }
    await btn('Start career').click();
    await btn('Play event').waitFor();
    assert.equal((await resume(path)).field[0].skills[1], 80);
    await career.locator('fieldset').last().locator('label').last().click();
    await noOverflow(path + ' plan');
    if (i === 0 || i === 7) { await page.evaluate(() => window.scrollTo(0,0)); await snapshot('plan-' + width); }
    const entry = await resume(path);
    await btn('Compare strategies').click();
    const practice = career.getByRole('group', { name: 'Practice results' });
    await practice.waitFor();
    const options = practice.getByRole('button');
    assert.equal(await options.count(), 3);
    await noOverflow(path + ' practice');
    await options.first().click();
    assert(await career.locator('input[name="tactic"]').first().isChecked());
    await options.last().click();
    assert(await career.locator('input[name="tactic"]').last().isChecked());
    assert.deepEqual(await resume(path), entry);
    await btn('Close comparison').click();
    await btn('Finances').click();
    await career.getByLabel('Requested terms').selectOption('2');
    await career.getByText('Counteroffer · Enhanced').waitFor();
    await btn('Review terms').click();
    await btn('Revise').click();
    await btn(['Final standings', 'Steady income', 'Consistent form'][i % 3]).click();
    await btn('Review terms').click();
    await noOverflow(path + ' offer');
    if (i < 4) {
      await career.getByLabel('Requested terms').evaluate(el => el.scrollIntoView({ block: 'center' }));
      await snapshot('terms-' + width);
    }
    await btn('Confirm terms').click();
    assert.equal((await resume(path)).agreement.ask, 2);
    await btn('Back to event').click();
    const race = entry.sport === 'f1' || entry.sport === 'nascar';
    if (race) {
      await btn('Garage').click();
      await career.getByLabel('Car 1 setup').selectOption('1');
      if (entry.job === 'manager') {
        await career.getByLabel('Car 2 setup').selectOption('2');
        await career.getByLabel('Second car strategy').selectOption('1');
        await btn('Fund · $2,500').first().click();
        const saved = await resume(path);
        assert.deepEqual(saved.garage.setup, [1, 2]);
        assert.equal(saved.garage.project.ready, 2);
        assert.equal(saved.resources, 5500);
      } else {
        assert.equal(await career.getByLabel('Car 2 setup').count(), 0);
      }
      await noOverflow(path + ' garage');
      await career.getByRole('heading', { name: 'Race setup' }).evaluate(el => el.scrollIntoView({ block: 'start' }));
      await snapshot('garage-' + width);
    }
    if (entry.depth) {
      await btn('Squad').click();
      await career.getByRole('button', { name: /^Start / }).click();
      assert.equal((await resume(path)).depth.units[0].starter, 1);
      await btn('Scout · $400').first().click();
      assert.equal((await resume(path)).resources, 7600);
      await career.getByRole('button', { name: /^Sign ·/ }).click();
      await btn('Cancel').click();
      assert.equal((await resume(path)).depth.signing, null);
      await career.getByRole('button', { name: /^Sign ·/ }).click();
      await noOverflow(path + ' squad');
      await career.getByRole('heading', { name: 'Depth chart' }).evaluate(el => el.scrollIntoView({ block: 'start' }));
      await snapshot('depth-' + width);
      await btn('Confirm signing').click();
      const saved = await resume(path);
      assert.equal(saved.depth.units[0].players[0].id, saved.depth.signing);
      assert.equal(saved.depth.signing, 10);
      await btn('Next event').click();
      await career.getByText(saved.depth.units[0].players[1].name, { exact: false }).first().waitFor();
    } else if (team) {
      await btn('My role').click();
      await career.getByText('Start target', { exact: true }).waitFor();
      await noOverflow(path + ' position');
      await career.getByRole('heading', { name: /^Projected role/ }).evaluate(el => el.scrollIntoView({ block: 'start' }));
      await snapshot('role-' + width);
    }
    await btn('Development').click();
    await btn('Rivals').click();
    await career.getByLabel('Compare with').selectOption({ value: '2' });
    await noOverflow(path + ' rival scouting');
    await career.getByRole('button', { name: i % 2 ? /^Go public/ : /^Private target/ }).click();
    await career.getByRole('region', { name: 'Season 1 challenge' }).waitFor();
    const challenge = (await resume(path)).challenge;
    assert.equal(challenge.id, 2);
    assert.equal(challenge.public, !!(i % 2));
    assert.equal(await career.getByRole('button', { name: /^Go public/ }).count(), 0);
    await noOverflow(path + ' challenge');
    await btn('Development').click();
    await career.getByRole('region', { name: 'Earned traits' }).waitFor();
    assert.equal(await career.getByRole('region', { name: 'Earned traits' }).getByRole('progressbar').count(), 4);
    await noOverflow(path + ' staff candidates');
    await career.getByRole('button', { name: /Hire specialist/ }).first().click();
    assert.equal((await resume(path)).staff, 0);
    await career.getByText('Specialist active · 0 sessions').waitFor();
    await btn('Next event').click();
    if (i === 1) await career.getByLabel('Starting unit').selectOption({ index: 4 });
    // Scouting, recruiting and hiring can leave too little for a paid dilemma.
    if (await btn('Play event').isDisabled()) {
      await career.getByText('Choose a lower-cost plan to stay within budget.').waitFor();
      await career.locator('fieldset').first().locator('label').last().click();
      assert.equal(await btn('Play event').isEnabled(), true);
    }
    if (team) {
      await career.getByText('Scout next opponent').click();
      await career.getByText('First meeting in this career.').waitFor();
      await noOverflow(path + ' scouting');
      const before = await resume(path);
      await btn('Play first half').click();
      await btn('Play second half').waitFor();
      const pause = await resume(path);
      assert.deepEqual(pause.events, []);
      assert.equal(pause.resources, before.resources);
      assert.equal(pause.xp, before.xp);
      const half = pause.live.halftime;
      const opponent = pause.field.find(p => p.team === half.rival);
      assert.ok(firstGame.includes(half.rival));
      assert.ok(firstGame.includes((half.home ? 'Home' : 'Away') + ' · ' + opponent.rating + ' OVR'));
      assert.deepEqual(half.scores.at(-1), [half.us, half.them]);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await btn('Play second half').waitFor();
      assert.deepEqual(await resume(path), pause);
      await career.locator('fieldset label').nth(1).click();
      if (entry.job === 'manager') await career.getByLabel('Second-half emphasis').selectOption({ index: 1 });
      await noOverflow(path + ' halftime');
      await page.evaluate(() => window.scrollTo(0, 0));
      await snapshot('halftime-' + entry.sport + '-' + width);
      await btn('Play second half').click();
      await career.getByText(/^Halftime breakdown/).click();
      const report = (await resume(path)).events[0].halves;
      assert.deepEqual(report.interval, half);
      assert.equal(report.restart.tactic, 1);
      if (entry.job === 'manager') assert.equal(report.restart.role, pause.depth.units[1].role);
      await noOverflow(path + ' final breakdown');
    } else await btn('Play event').click();
    await career.getByText('Decisions, highlights and all results').click();
    const w = await resume(path);
    assert.equal(w.events.length, 1);
    assert.equal(w.events[0].duel.xp, 0);
    assert.equal(w.events[0].duel.total, w.events[0].duel.own);
    assert.equal(w.events[0].plan, w.events[0].plan.trim());
    if (i === 1) assert.equal(w.role, 'Cornerback');
    await noOverflow(path + ' event');
    if (i === 4 || i === 11) { await page.evaluate(() => window.scrollTo(0,0)); await snapshot('result-' + width); }
    await btn('Records').click();
    await career.getByRole('button', { name: /^Debut/ }).click();
    await career.getByText('Decisions, highlights and all results', { exact: true }).filter({ visible: true }).waitFor();
    await btn('Back to records').click();
    await noOverflow(path + ' records');
    await btn('Finances').click();
    await career.getByText('Specialist', { exact: true }).waitFor();
    assert.equal(await btn('Review terms').count(), 0);
    const booking = career.getByRole('region', { name: 'Bookings' });
    const available = booking.locator('button:enabled');
    if (await available.count()) {
      const index = i % await available.count();
      await available.nth(index).click();
      await btn('Cancel').click();
      assert.deepEqual(await resume(path), w);
      await available.nth(index).click();
      await noOverflow(path + ' review routine');
      await btn('Confirm booking').click();
      await booking.getByText('Prepaid · 3 events left').waitFor();
      const booked = await resume(path);
      const receipt = booked.transactions.at(-1);
      assert.equal(receipt.kind, 'Booking');
      assert.equal(booked.resources, w.resources + receipt.amount);
      Object.assign(w, booked);
    } else {
      assert(w.resources < 900);
    }
    await noOverflow(path + ' statement');
    await btn('Standings').click();
    await career.getByText('Open a row', { exact: false }).waitFor();
    if (team) {
      const fixtures = career.getByRole('region', { name: 'League fixtures' });
      await fixtures.getByRole('button', { name: 'Previous round' }).click();
      const score = w.events[0].marks[0].split(' ')[1].split('-');
      if (!w.events[0].halves.interval.home) score.reverse();
      assert((await fixtures.locator('button[aria-pressed=true]').innerText()).includes(score.join('–')));
      await fixtures.getByRole('button', { name: 'Next round' }).click();
      await fixtures.locator('button[aria-pressed=false]').first().click();
      await noOverflow(path + ' fixtures');
      assert.deepEqual(await resume(path), w);
    }
    await noOverflow(path + ' standings');
    await btn('Season log').click();
    await career.getByText('Open a completed event', { exact: false }).waitFor();
    await noOverflow(path + ' log');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await btn('Play event').waitFor();
    assert.deepEqual(await resume(path), w);
    if (w.transactions.at(-1).booking) await career.getByText('Prepaid · 3 left').waitFor();
    if (race) {
      assert.equal(w.events[0].cars[0].setup, 1);
      assert.equal(w.events[0].cars[0].call, 2);
      if (entry.job === 'manager') assert.equal(w.events[0].cars[1].call, 1);
      await career.getByText('Two-car report', { exact: true }).click();
      await noOverflow(path + ' car report');
      await btn('Teammates').click();
      await career.getByText('Classified ahead').waitFor();
      await noOverflow(path + ' teammate comparison');
      await career.getByRole('heading', { name: 'Teammate comparison' }).evaluate(el => el.scrollIntoView({ block: 'start' }));
      await snapshot('teammates-' + width);
      await btn('Next event').click();
    }
    if (team) {
      await btn('Stats').click();
      await career.getByText('Avg. performance', { exact: true }).waitFor();
      await career.getByLabel('Period').selectOption('0');
      await career.getByRole('combobox').last().selectOption(w.events[0].assignment ?? w.events[0].role);
      await career.getByText('Avg. performance', { exact: true }).waitFor();
      await noOverflow(path + ' stats');
      await career.getByRole('heading', { name: /statistics$/ }).evaluate(el => el.scrollIntoView({ block: 'start' }));
      await snapshot('stats-' + width);
      await btn('Next event').click();
      assert(w.events[0].selection);
      await career.getByText(w.events[0].selection, { exact: true }).first().waitFor();
      if (!w.depth) {
        await btn('My role').click();
        await career.getByText(w.events[0].selection, { exact: true }).filter({ visible: true }).waitFor();
        await btn('Next event').click();
      } else {
        assert.equal(w.depth.units[0].players[1].starts, 1);
      }
    }
    const tour = {
      mma: ['Play round 1', 'Bout breakdown'],
      tennis: ['Play quarterfinal', 'Match breakdown'],
      golf: ['Play round 1', 'Round scorecards'],
      athletics: ['Play heat', 'Meet breakdown'],
    }[entry.sport];
    if (tour) {
      const guide = { mma: 'Opponent report', tennis: 'Singles draw', golf: 'Course guide', athletics: 'Heat assignments' }[entry.sport];
      await career.getByText(guide, { exact: true }).click();
      await noOverflow(path + ' scouting');
      await career.getByText(tour[1], { exact: true }).click();
      await noOverflow(path + ' stage log');
      await btn(tour[0]).click();
      let current = await resume(path);
      if (entry.sport === 'golf') assert(current.live);
      if (current.live) {
        assert.equal(current.resources, w.resources);
        assert.equal(current.events.length, 1);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await career.getByText('Event decisions and rules').waitFor();
        assert.deepEqual(await resume(path), current);
        await noOverflow(path + ' in progress');
        await career.getByRole('heading', { name: current.live.stages[0].summary, exact: true }).evaluate(el => el.scrollIntoView({ block: 'start' }));
        await snapshot(entry.sport + '-stage-' + width);
        await career.locator('fieldset label').last().click();
        if (entry.sport === 'athletics') await btn('Play final').click();
        else await btn('Finish with this plan').click();
        current = await resume(path);
        assert.equal(current.events[1].stages[1].tactic, 2);
      }
      assert.equal(current.events.length, 2);
      assert.equal(current.live, undefined);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await career.getByText(tour[1], { exact: true }).waitFor();
      assert.deepEqual(await resume(path), current);
    }
    if (i === 0) {
      await career.getByText('Quick sim options').click();
      await btn('Sim next 3 events').click();
      assert.equal((await resume(path)).events.length, 4);
      await career.getByText('Quick sim options').click();
      await btn('Sim remaining 3 events').click();
      await btn('Season review').waitFor();
      const final = await resume(path);
      assert.equal(final.history[0].events.length, 7);
      assert.equal(final.events[6].settlement.met, final.history[0].finish <= final.agreement.target);
      await noOverflow('offseason');
      await career.locator('fieldset label').last().click();
      await career.getByRole('button', { name: /^Running back/ }).click();
      await career.getByText(/Sign as Running back/).waitFor();
      await noOverflow('change position');
      await snapshot('market');
      await career.getByRole('button', { name: /Sign ·/ }).first().click();
      const next = await resume(path);
      assert.equal(next.season, 2);
      assert.equal(next.role, 'Running back');
      assert.equal(next.xp, final.xp - 90);
      assert.equal(next.events.length, 0);
      assert.equal(next.staff, null);
      assert.equal(next.challenge, undefined);
      assert.deepEqual(next.history[0].challenge, challenge);
      await btn('Rivals').click();
      await career.getByRole('region', { name: 'Season 1 challenge' }).waitFor();
      await noOverflow('archived rivalry');
      assert.equal(next.agreement, undefined);
      await btn('Finances').click();
      await career.getByLabel('Statement season').selectOption('1');
      await career.getByText('Specialist', { exact: true }).waitFor();
      await noOverflow('previous statement');
      assert.notEqual(next.field[0].team, final.field[0].team);
      assert.equal(next.history[0].entries[0].team, final.field[0].team);
      await btn('Development').click();
      await career.getByRole('button', { name: /Upgrade/ }).first().click();
      assert.equal((await resume(path)).levels[0], 1);
      if (next.xp >= 200) {
        await career.getByRole('button', { name: /Upgrade/ }).first().click();
        await noOverflow('season focus');
        await btn('Choose Resilience for Technique').click();
        assert.deepEqual((await resume(path)).focus, { index: 0, path: 'resilience' });
        await btn('Next event').click();
        await career.getByText('Development effects').waitFor();
        await noOverflow('season focus projection');
      }
    }
    if ([0, 5, 10, 19].includes(i)) {
      const before = await resume(path);
      await btn('Next event').click();
      await btn('View invitations').click();
      await career.getByRole('heading', { name: 'Relationships', exact: true }).waitFor();
      await noOverflow(path + ' relationships');
      await career.getByRole('heading', { name: 'Relationships', exact: true }).evaluate(el => el.scrollIntoView({ block: 'start' }));
      await snapshot('contacts-' + width);
      const invite = career.getByRole('button', { name: /^Plan with / });
      await invite.nth(2).click();
      await btn('Change plan').click();
      await btn('Remove from plan').click();
      assert.deepEqual(await resume(path), before);
      await btn('View invitations').click();
      await invite.nth(2).click();
      await career.getByText('Quick sim options').click();
      await btn('Sim next 3 events').click();
      const agreed = await resume(path);
      assert.equal(agreed.events.length, before.events.length + 1);
      assert.equal(agreed.events.at(-1).memory.state, 'agreed');
      await page.reload({ waitUntil: 'domcontentloaded' });
      await career.getByText('Attend in person', { exact: true }).waitFor();
      await career.getByText('Record a short message', { exact: true }).click();
      await noOverflow(path + ' promise due');
      await career.getByText('Attend in person', { exact: true }).click();
      await btn('Play event').click();
      const resolved = await resume(path);
      assert.equal(resolved.events.at(-1).memory.state, 'kept');
      assert.equal(resolved.events.at(-1).memory.after, 65);
      await btn('Relationships').click();
      await career.getByText('Active · +$200 on each performance bonus', { exact: true }).waitFor();
      await noOverflow(path + ' relationship history');
    }
    if (i === 0 || i === 1) {
      // Round-trip an actual downloaded file in the isolated test browser.
      const expected = await resume(path);
      const download = page.waitForEvent('download');
      await btn('Download backup').click();
      const file = await (await download).path();
      await btn('Clear this career').click();
      await btn('Delete this save').click();
      await btn('Choose backup').waitFor();
      const input = career.getByLabel('Choose Career Hub backup');
      await input.setInputFiles(file);
      await btn('Restore career').waitFor();
      await noOverflow(path + ' backup preview');
      await btn('Cancel').click();
      assert.equal(await resume(path), null);
      await input.setInputFiles(file);
      await btn('Restore career').click();
      await btn('Download backup').waitFor();
      assert.deepEqual(await resume(path), { ...expected, importedFromFile: true });
      assert.equal(await btn('Choose backup').count(), 0);
    }
    console.log('OK', width, path);
    await page.getByRole('link', { name: 'Career Hub', exact: true }).first().click();
    await cards.first().waitFor();
  }
  await page.setViewportSize({ width: 320, height: 915 });
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  const resumeLinks = page.locator('[data-home-continue] a[href^="/career-hub?"]');
  await resumeLinks.first().waitFor();
  assert.deepEqual((await resumeLinks.evaluateAll(nodes => nodes.map(a => a.getAttribute('href')))).sort(), [...urls].sort());
  await noOverflow('home resumes');
  const destination = urls.at(-1);
  const previous = await resume(destination);
  await page.locator('[data-home-continue] a[href="' + destination + '"]').click();
  await btn('Play event').waitFor();
  assert.equal(page.url(), origin + destination);
  assert.deepEqual(await resume(destination), previous);
  assert.deepEqual(errors, []);
  console.log('20 career starts, reports, standings, logs and resumes plus season rollover passed.');
} catch (error) {
  await snapshot('failure');
  console.error(page.url(), errors, (await page.locator('body').innerText()).slice(0, 700));
  throw error;
} finally { await browser.close(); }
