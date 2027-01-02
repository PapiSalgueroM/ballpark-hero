// Offline careers only. Pass --browser and PORT for the isolated built app.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export * as r from './src/lib/clubManagerRecruitment';
    export * as watch from './src/lib/clubManagerContractWatch';
    export * as youth from './src/lib/clubManagerYouthTeam';
    export { nextOut, planProspect } from './src/lib/clubManagerAcademyPath';
    export { entryDatesOf } from './src/lib/clubManagerCalendar';
    export { contactClub } from './src/lib/clubManagerSummerContact';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const { cm, r, watch, youth, nextOut, ensureAllEraRosters, planProspect, contactClub, turnOnNoSack, keyedRng, entryDatesOf } =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await ensureAllEraRosters();
const key = cm.SAVE_KEY;
const open = state => {
  const result = cm.loadCareer(JSON.stringify(state));
  assert.ok(result);
  return result;
};
function play(c) {
  const result = cm.playNextEntry(c, { skipHalftime: true });
  assert.ok(!result.blocked && result.state.week > c.week);
  return result.state;
}
// A full intake can cut a player on his 21st birthday. Keep two copies
// of the same summer to distinguish that from an automatic age exit.
function followIntake() {
  Math.random = keyedRng('Age through 3');
  let c = turnOnNoSack(cm.startCareer('Arsenal'));
  cm.ensureAcademy(c);
  for (const scout of c.academy.candidates.slice(0, 3)) c = open(cm.hireScout(c, scout.id, 'england', 32));
  let played = 0, reloads = 0;
  const next = () => {
    c = play(c);
    if (++played % 4 === 0) { c = open(c); reloads++; }
  };
  const advance = () => {
    while (c.week < c.calendar.length) next();
    c = open(cm.startNextSeason(c));
  };
  while (c.week < c.calendar.length) c = play(c);
  const ids = c.academy.prospects.filter(p => p.age === 18 && p.position !== 'GK').slice(0, 2).map(p => p.id);
  assert.equal(ids.length, 2);
  const prospect = i => c.academy.prospects.find(p => p.id === ids[i]);
  const first = prospect(0).name, second = prospect(1).name;
  advance();
  assert.equal(c.season, 2);
  assert.deepEqual(ids.map((_, i) => prospect(i).age), [19, 19]);
  c = open(youth.foundYouthTeam(c));
  const enroll = () => {
    c = open(youth.enterYouthCampaign(c, ids[0]));
    c = open(youth.fundSecondYouthPlace(c, c.clubName, c.season, ids[1]));
  };
  enroll();
  c = open(planProspect(c, prospect(0), 'hold'));
  c = open(planProspect(c, prospect(1), 'trial'));
  assert.equal(planProspect(c, prospect(1), 'hold'), null);
  advance();
  assert.equal(c.season, 3);
  for (const i of [0, 1]) {
    const kid = prospect(i);
    assert.equal(kid.age, 20);
    assert.equal(kid.academyPath.minutes, 540);
    assert.equal(kid.heldThrough, undefined);
    assert.equal(planProspect(c, kid, 'hold'), null);
  }
  assert.equal(prospect(1).academyPath.trial.sessions, 2);
  assert.equal(planProspect(c, prospect(1), 'trial'), null);
  enroll();
  while (c.transferWindow !== 'january' && c.week < c.calendar.length) next();
  for (const i of [0, 1]) assert.equal(prospect(i).academyPath.minutes, 1080);
  const graduate = () => c.squad.find(p => p.name === first);
  c = open(cm.promoteProspect(c, ids[0]));
  assert.equal(graduate().apps, 0);
  const id = graduate().id;
  const path = structuredClone(graduate().academyPath);
  c = open(cm.loanOutPlayer(c, id, 'Sunderland', 0));
  assert.equal(graduate(), undefined);
  c = open(cm.recallLoanedPlayer(c, id));
  assert.deepEqual(graduate().academyPath, path);
  assert.equal(cm.loanOutPlayer(c, graduate().id, 'Coventry City', 0), null);
  while (c.week < c.calendar.length && !graduate().comp?.league?.apps) {
    if (!c.xiIds.includes(graduate().id)) c.xiIds[9] = graduate().id;
    next();
  }
  assert.ok(graduate().comp?.league?.apps > 0);
  console.log(first, 'recalled, first senior league appearance,', graduate().academyPath.minutes, 'U21 minutes');
  while (c.week < c.calendar.length) next();
  const summer = open(c);
  assert.equal(nextOut(c.academy).id, ids[1]);
  Math.random = keyedRng('same intake');
  advance();
  assert.equal(prospect(1), undefined);
  const full = c;
  assert.equal(full.academy.intakeCuts.names[0], second);
  assert.equal(full.academy.intakeCuts.season, 4);
  c = summer;
  for (const p of summer.academy.prospects.filter(p => !ids.includes(p.id)).slice(0, 3)) c = open(cm.releaseProspect(c, p.id));
  Math.random = keyedRng('same intake');
  advance();
  assert.equal(c.season, 4);
  assert.equal(c.academy.intakeCuts, undefined);
  const arrivals = s => s.academy.prospects.filter(p => p.season === 4).map(p => p.name);
  // With only one free place, a new arrival can also miss the cut.
  const returning = new Set(summer.academy.prospects.map(p => p.name));
  const missed = full.academy.intakeCuts.names.filter(name => !returning.has(name));
  assert.deepEqual([...arrivals(full), ...missed].sort(), arrivals(c).sort());
  assert.equal(arrivals(c).length, 4);
  assert.equal(missed.length, 1);
  assert.equal(full.academy.intakeCuts.names.length, 3);
  assert.equal(prospect(1).age, 21);
  assert.equal(graduate().age, 21);
  assert.deepEqual(graduate().academyPath, path);
  assert.equal(youth.enterYouthCampaign(c, ids[1]), c);
  assert.equal(planProspect(c, prospect(1), 'trial'), null);
  assert.equal(planProspect(c, prospect(1), 'hold'), null);
  assert.equal(prospect(1).academyPath.minutes, 1080);
  console.log(second, 'first cut when full, kept with room, both 21,', played, 'advances,', reloads, 'periodic reloads');
  return full;
}

const start = era => turnOnNoSack(cm.startCareer('Arsenal', era, undefined, undefined, undefined, undefined, {
  latestRosters: true, inSeasonRatings: true, worldRatingTiming: true,
  opening2026Loans: true, opening2026Transfers: true, openingContractTerms: cm.OPENING_CONTRACT_EDITION,
}));
const locate = (c, name) => r.recruitmentOf(c).targets.find(t => t.name === name);
const early = process.argv.includes('--browser');
let academy, january;
for (const era of early ? ['now'] : ['now', 'era2005', 'era2010', 'era2015', 'era2020']) {
  Math.random = keyedRng('scout|' + era);
  const base = start(era);
  assert.equal(base.eraId, era);
  cm.ensureAcademy(base);
  const [scout] = [...base.academy.candidates].sort((a, b) => b.network - a.network);
  // Keep the original ten-report balance check on a newly opened budget.
  // A second scout must never draw from the historical season's random stream.
  const seasonRandom = Math.random;
  try {
    Math.random = keyedRng('opening trip|' + era);
    const state = open(base);
    const result = open(cm.hireScout(state, scout.id, 'england', 10, 'GK'));
    assert.equal(result.budget, Math.round((state.budget - cm.tripCost(scout, 10)) * 10) / 10);
  } finally {
    Math.random = seasonRandom;
  }
  const charge = cm.tripCost(scout, 32);
  let c = open(cm.hireScout(base, scout.id, 'japan', 32, 'RW'));
  assert.equal(Math.round((base.budget - c.budget) * 10) / 10, charge);
  let snapshots = 0;
  while (c.week < c.calendar.length) {
    c = play(c);
    const day = entryDatesOf(c)[c.week];
    if (era === 'now' && !january && day?.y === 2027 && day.m === 1 && c.transferWindow === 'january') {
      january = open(c);
      const market = cm.marketForScreen(c);
      const reports = [...watch.marketTerms(c, market)].filter(([, t]) => t.source === 'report');
      console.log('January reports', reports.map(([p]) => p.name).join(', '));
      for (const [p, t] of reports) {
        assert.equal(t.exactEnd, '2027-06-30');
        const saved = open(r.addRecruitment(c, p));
        const req = open(contactClub(saved, locate(saved, p.name), 'ask'));
        const target = locate(req, p.name);
        assert.ok(target.contact);
        console.log(p.name, target.contact.response);
        const notice = contactClub(req, target, 'notify');
        if (target.contact.response === 'permission') {
          assert.equal(locate(open(notice), p.name).contact.notified, c.week);
          assert.equal(notice.budget, c.budget);
          assert.deepEqual(notice.squad, req.squad);
        } else assert.equal(notice, null);
      }
    }
    if (c.week % 4 === 0) { c = open(c); snapshots++; }
    if (early && january && !c.academy.scouts.length) break;
  }
  const reports = c.academy.months;
  const finds = reports.flatMap(m => m.finds);
  assert.ok(reports.length > 1 && reports.every(m => m.country === 'Japan' && m.role === 'RW'));
  assert.equal(reports.reduce((total, m) => total + m.rounds, 0), 32);
  assert.equal(reports.filter(m => m.status === 'home').length, 1);
  assert.ok(finds.every(p => p.position === 'RW'));
  const kids = c.academy.prospects;
  assert.ok(kids.every(p => p.source !== 'Japan' || p.position === 'RW'));
  console.log(era, '32 scouting ticks,', reports.length, 'monthly reports,', finds.length, 'RW leads,', snapshots, 'reloads');
  if (early) {
    if (!kids.length) {
      while (c.week < c.calendar.length) c = play(c);
      c = open(cm.startNextSeason(c));
    }
    academy = c;
    break;
  }
  const p = kids.find(k => k.age < 20);
  if (p) c = open(planProspect(c, p, 'hold'));
  const next = open(cm.startNextSeason(c));
  assert.equal(next.season, 2);
  if (p) {
    const kept = next.academy.prospects.find(k => k.id === p.id);
    assert.ok(kept && kept.age === p.age + 1 && !kept.heldThrough);
  }
  assert.deepEqual(next.academy.months, open(c).academy.months);
}
assert.ok(january);
const intake = followIntake();
if (!early) {
  for (const club of ['Sunderland', 'Coventry City']) {
    Math.random = keyedRng('board 231');
    let c = turnOnNoSack(cm.startCareer(club));
    const youth = career => cm.objectiveStatuses(career).find(row => row.objective.id === 'youth');
    const ages = new Map(c.squad.map(p => [p.id, p.age]));
    const credited = new Set();
    let reloads = 0, grades = 0;
    assert.equal(youth(c)?.objective.target, 2);
    while (c.week < c.calendar.length) {
      const result = cm.playNextEntry(c, { skipHalftime: true });
      assert.ok(!result.blocked && result.state.week > c.week);
      c = result.state;
      for (const p of c.squad) if (ages.get(p.id) < 21 && p.comp?.league?.apps) credited.add(p.id);
      if (grades % 4 === 0) {
        c = cm.loadCareer(JSON.stringify(c));
        assert.ok(c);
        reloads++;
      }
      assert.equal(youth(c).status === 'done', credited.size >= 2);
      assert.ok(youth(c).why.startsWith(credited.size + '/2 '));
      grades++;
    }
    const final = cm.finishSeason(c).summary.objectives.find(o => o.label === youth(c).objective.label);
    assert.equal(final.hit, credited.size >= 2);
    console.log(club, grades, 'board updates,', reloads, 'reloads,', credited.size, 'league players under 21, target met:', final.hit);
  }
  process.exit(0);
}

const domestic = open(january);
const option = open(january);
// Branch from the same played January. Move the keeper through the ordinary
// transfer engine so no permission or squad rows are fabricated for the UI.
function afterKeeperMove(notified) {
  const base = open(january);
  const target = cm.marketForScreen(base).find(p => p.name === 'Manuel Neuer');
  const saved = open(r.addRecruitment(base, target));
  const asked = open(contactClub(saved, locate(saved, target.name), 'ask'));
  const agreed = notified ? open(contactClub(asked, locate(asked, target.name), 'notify')) : asked;
  const backup = cm.marketForScreen(agreed).find(p => p.name === 'Jonas Urbig');
  const bought = open(cm.buyPlayer(agreed, backup));
  assert.equal(bought.squad.length, base.squad.length + 1);
  assert.ok(bought.squad.some(p => p.name === backup.name));
  assert.ok(bought.budget < base.budget);
  assert.equal(contactClub(bought, locate(bought, target.name), 'notify'), null);
  return bought;
}
const beforeNotice = afterKeeperMove(false);
const afterNotice = afterKeeperMove(true);
// Keep the January option on the shortlist and actually play to the next
// closed window. Contract information should survive without a stale bid hint.
const manchester = cm.marketForScreen(option).find(p => p.name === 'Harry Maguire');
let march = open(r.addRecruitment(open(option), manchester));
while (entryDatesOf(march)[march.week].m < 3) march = play(march);
march = open(march);
assert.equal(entryDatesOf(march)[march.week].m, 3);
assert.equal(march.transferWindow, null);
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [width, height] of [[320, 568], [1300, 609]]) for (const state of [academy, january, intake, domestic, option, beforeNotice, afterNotice, march]) {
    const touch = width === 320;
    const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', hasTouch: touch, isMobile: touch });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await context.route('**/*', request => new URL(request.request().url()).origin === origin && request.request().method() === 'GET'
      ? request.continue() : request.abort());
    await context.addInitScript(({ key, save, origin }) => {
      if (window !== window.top || location.origin !== origin || sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem(key, save);
    }, { key, save: JSON.stringify(state), origin });
    const press = locator => touch ? locator.tap() : locator.click();
    const button = name => page.getByRole('button', { name, exact: true });
    const read = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
    const resume = async () => {
      if (page.url() === 'about:blank') await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      else await page.reload({ waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      if (state === academy || state === intake) await press(page.locator('[data-cm-hub-tiles] button').filter({ hasText: /Academy/i }));
      else await press(page.getByRole('tab', { name: 'Market', exact: true }));
    };
    const check = async (el, label) => {
      await el.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert.ok(await el.evaluate(n => n.scrollWidth <= n.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1), label);
      if (process.env.SHOTS) await page.screenshot({ scale: 'css', path: join(process.env.SHOTS, [label, engine.name(), width].join('-') + '.png') });
    };
    try {
      await resume();
      if (state === academy) {
        const reports = page.getByRole('region', { name: 'Scouting reports' });
        const month = state.academy.months.findIndex(m => m.finds.length);
        assert.ok(month >= 0);
        await reports.getByLabel('Report month').selectOption({ index: month });
        const kid = state.academy.prospects.find(p => p.source === 'Japan');
        assert.ok(kid && kid.position === 'RW');
        assert.ok((await reports.innerText()).includes(kid.name));
        await check(reports, 'scout-month');
        const dev = page.getByRole('region', { name: kid.name + ' development' });
        await press(dev.getByText('Development plan'));
        await press(dev.getByRole('button', { name: 'Invite to trial' }));
        await press(dev.getByRole('button', { name: 'Keep in academy' }));
        await dev.getByText(/Place held/).waitFor();
        await check(dev, 'trial');
        const scout = state.academy.candidates[0];
        await press(page.getByText(scout.name, { exact: true }));
        await page.getByRole('combobox', { name: 'Target position' }).selectOption('GK');
        await page.getByRole('combobox', { name: 'Country' }).selectOption('england');
        await page.getByRole('combobox', { name: 'Trip length' }).selectOption('10');
        const send = page.getByRole('button', { name: /Send him for/ });
        await check(send, 'scout-order');
        await press(send);
        await page.getByText(/England · GK · 10 reports/).waitFor();
        await resume();
        await dev.getByText(/Place held/).waitFor();
        const result = await read();
        const held = result.academy.prospects.find(p => p.id === kid.id);
        assert.equal(held.heldThrough, state.season + 1);
        assert.equal(held.academyPath.trial.sessions, 0);
        assert.equal(result.academy.scouts[0].targetRole, 'GK');
        assert.equal(result.academy.scouts[0].regionId, 'england');
        // The hub displays tenths. The saved balance keeps hundredths, even
        // when the previous match left an uneven amount in the account.
        const cost = cm.tripCost(scout, 10);
        const label = await page.locator('span').filter({ hasText: /^#\d+ in league$/ }).locator('xpath=following-sibling::span[1]').innerText();
        assert.equal(label, '£' + (Math.round((state.budget - cm.tripCost(scout, 10)) * 10) / 10) + 'm');
        assert.equal(result.budget, Math.round((state.budget - cost) * 100) / 100);
        assert.equal(result.books.season.academySpend, (state.books.season.academySpend ?? 0) + cost);
        console.log(engine.name(), width, 'scouting', state.budget, 'minus', cost, 'saved', result.budget, 'header', label);
        console.log(engine.name(), width, 'monthly RW, training trial, protected spot and England GK assignment saved with one fee');
      } else if (state === intake) {
        const cuts = page.getByRole('region', { name: 'Intake cuts' });
        assert.ok((await cuts.innerText()).includes(state.academy.intakeCuts.names.join(', ')));
        await check(cuts, 'intake');
        const history = page.getByRole('region', { name: 'Graduates' });
        assert.ok((await history.innerText()).includes('1080 tracked U21 minutes'));
        await check(history, 'graduates');
        console.log(engine.name(), width, 'cut list and graduate youth minutes after recall');
      } else if (state === option) {
        await page.getByLabel('Contract ending').selectOption('last');
        const names = await page.locator('[data-market-name]').allTextContents();
        assert.ok(names.includes('Harry Maguire') && !names.includes('Bruno Fernandes'));
        await press(button('Save Harry Maguire'));
        const report = page.getByRole('region', { name: 'Contract watch' });
        await report.getByText(/One-year option/).waitFor();
        await resume();
        await press(button('Shortlist'));
        await report.getByText(/summer 2028/).waitFor();
        await check(report, 'extension-option');
        assert.match(await report.innerText(), /ordinary transfer bid/);
        assert.equal(await report.getByRole('button').count(), 0);
        assert.doesNotMatch(await report.innerText(), /Final year|For July/);
        const saved = await read();
        assert.equal(locate(saved, 'Harry Maguire').contact, undefined);
        assert.equal(saved.budget, state.budget);
        console.log(engine.name(), width, 'Maguire option, Fernandes excluded, no premature deal');
      } else if (state === march) {
        await press(button('Shortlist'));
        const report = page.getByRole('region', { name: 'Contract watch' });
        await report.getByText(/One-year option/).waitFor();
        await check(report, 'closed-window');
        assert.doesNotMatch(await report.innerText(), /still bid|ordinary transfer bid|try a transfer bid|Ask for written permission/);
        assert.equal(await report.getByRole('button').count(), 0);
        const saved = await read();
        assert.equal(locate(saved, manchester.name).contact, undefined);
        assert.equal(saved.budget, state.budget);
        console.log(engine.name(), width, 'March option retained, no bid hint or approach');
      } else if (state === beforeNotice || state === afterNotice) {
        await press(button('Shortlist'));
        const report = page.getByRole('region', { name: 'Contract watch' });
        await report.getByText(/withdrew permission/).waitFor();
        await resume();
        await press(button('Shortlist'));
        await report.getByText(/withdrew permission/).waitFor();
        const wasSent = state === afterNotice;
        await check(report, wasSent ? 'withdrawn-after' : 'withdrawn-before');
        const text = await report.innerText();
        assert.equal(text.includes('Your earlier notice'), wasSent);
        assert.doesNotMatch(text, /Permission granted|Send written notice|For July/);
        assert.equal(await report.getByRole('button').count(), 0);
        const saved = await read();
        assert.equal(saved.budget, state.budget);
        assert.equal(saved.summerOffer, undefined);
        assert.deepEqual(saved.squad.map(p => p.id), state.squad.map(p => p.id));
        assert.deepEqual(locate(saved, 'Manuel Neuer').contact, locate(state, 'Manuel Neuer').contact);
        console.log(engine.name(), width, 'Urbig signed, Neuer permission withdrawn', wasSent ? 'after' : 'before', 'notice, balance', saved.budget);
      } else if (state === domestic) {
        await page.getByLabel('Contract ending').selectOption('last');
        await press(button('Save Virgil van Dijk'));
        const report = page.getByRole('region', { name: 'Contract watch' });
        await report.getByText(/Opening deal · Summer 2027/).waitFor();
        assert.equal(await button('Ask for written permission').count(), 0);
        await press(button('Check contract report'));
        await report.getByText(/Ends 30 June 2027/).waitFor();
        const reviewed = locate(await read(), 'Virgil van Dijk');
        assert.equal(reviewed.expiryReview.expires, '2027-06-30');
        assert.equal(reviewed.contact, undefined);
        await resume();
        await press(button('Shortlist'));
        await check(report, 'domestic-report');
        await press(button('Ask for written permission'));
        await report.getByText(/Permission granted on/).waitFor();
        assert.equal(await report.getByText(/For July/).count(), 0);
        await press(button('Send written notice'));
        await report.getByText(/For July/).waitFor();
        await resume();
        await press(button('Shortlist'));
        await report.getByText(/Notice sent/).waitFor();
        await report.getByText(/He’s still with Liverpool. No money set aside./).waitFor();
        assert.equal(await report.getByText(/need their permission|permission before talks|won’t contact him/i).count(), 0);
        await check(report, 'domestic-notice');
        const result = await read();
        const watched = locate(result, 'Virgil van Dijk');
        assert.equal(watched.contact.notified, state.week);
        assert.equal(result.budget, state.budget);
        assert.equal(result.summerOffer, undefined);
        assert.deepEqual(result.squad.map(p => p.id), state.squad.map(p => p.id));
        console.log(engine.name(), width, 'Liverpool report, two resumes, permission and notice, no signing or charge');
      } else {
        await page.getByLabel('Contract ending').selectOption('last');
        const names = await page.locator('[data-market-name]').allTextContents();
        for (const n of ['Harry Kane', 'Konrad Laimer', 'Manuel Neuer']) assert.ok(names.includes(n), n);
        await press(button('Save Konrad Laimer'));
        const report = page.getByRole('region', { name: 'Contract watch' });
        await press(button('Ask for written permission'));
        await check(button('Send written notice'), 'permission');
        await press(button('Send written notice'));
        await report.getByText(/For July/).waitFor();
        await resume();
        await press(button('Shortlist'));
        await report.getByText(/Notice sent/).waitFor();
        await check(report, 'notice');
        const result = await read();
        assert.equal(locate(result, 'Konrad Laimer').contact.notified, state.week);
        assert.equal(result.budget, state.budget);
        assert.deepEqual(result.squad.map(p => p.id), state.squad.map(p => p.id));
        console.log(engine.name(), width, 'January shortlist, written permission and notice saved, no payment or registration');
      }
      assert.deepEqual(errors, []);
    } catch (error) {
      console.error('UI', (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 820));
      console.error('page errors', errors);
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
