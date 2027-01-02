// Use real homegrown offers. Stage event 452 alone so every decision, including
// declining an old promise of caps, is reproducible without rerolling a career.
import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { game, clubs, seed, saves } from './soccerCareerSpanishFixture.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';

let reads = 0;
function reload(state) {
  const decoded = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(state, 1));
  assert.ok(saves.isSoccerCareerSave(decoded));
  reads++;
  return game.repairCareer(decoded);
}

function signed(year) {
  seed(2311597295);
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  const start = game.initCareer('Jordan Silva', 'Scotland', 'ST', year < 2010 ? '2000s' : '2010s',
    stats, 81, year - 2, clubs, null, 88, null, null, 'Chelsea', undefined, true);
  const youth = reload(game.advanceYouthYear(start, clubs));
  const home = youth.pendingOffers.find(o => o.isHomegrown);
  const s = reload(game.acceptOffer(youth, home));
  assert.equal(s.currentClub, 'Chelsea');
  assert.equal(game.firstSeniorPlan(s).year, year);
  return s;
}

function prepare(year, older, expired) {
  const s = signed(year);
  const cards = game.getAllEvents(s);
  const offer = cards.find(event => event.id === 452);
  assert.equal(offer.choices[0].label, 'Declare for Switzerland');
  if (older) {
    offer.choices[0].consequence = 'Caps +6';
    offer.choices[2].consequence = 'Caps +2';
  }
  if (expired) {
    // This old card has become stale. Never hand the player a substitute team.
    offer.choices[0].label = 'Declare for Spain';
  }
  return reload({ ...s, phase: 'random_events', pendingEvents: [offer, cards.find(e => e.id !== 452)] });
}

function check(held, s, index, expired) {
  const nation = index === 0 && !expired ? 'Switzerland' : 'Scotland';
  assert.equal(held.nationality, nation);
  assert.equal(held.internationalCareer, false);
  assert.equal(held.lifeFlags?.natSwitch, expired ? undefined : index + 1);
  assert.equal(held.pendingEvents[0].id, s.pendingEvents[1].id);
  assert.deepEqual(held.intStats, s.intStats);
  assert.deepEqual(held.seasons, s.seasons);
  assert.equal(game.firstSeniorPlan({ ...held, phase: 'playing' }).nation, nation);
  return nation;
}

async function device(browser, year, width, index, older, expired) {
  const s = prepare(year, older, expired);
  const { context, page, resume, show, photo, tap, read, errors } =
    await phone(browser, saves, s, width, 'association-' + year + '-' + width);
  try {
    await resume();
    const offer = page.getByRole('heading', { name: expired ? 'This offer has closed' : 'Two Flags, One Passport', exact: true });
    await offer.waitFor();
    const current = expired ? page.getByRole('button', { name: /Continue.*This offer has closed/ })
      : page.getByRole('button', { name: [/Declare for Switzerland/, /Stay loyal to Scotland/, /Let the offer expire/][index] });
    await show(current);
    const text = await page.locator('body').innerText();
    assert.doesNotMatch(text, /Caps \+[26]/);
    if (!expired) {
      assert.match(text, /before your senior debut/);
      assert.match(text, /call-up and a game/);
    }
    await photo('choice');
    await tap(current);
    await offer.waitFor({ state: 'hidden' });
    const after = await read();
    const nation = check(after, s, index, expired);
    await resume();
    await page.getByRole('heading', { name: s.pendingEvents[1].title, exact: true }).waitFor();
    check(await read(), s, index, expired);
    assert.deepEqual(errors, []);
    console.log('DECISION', year, width, index, nation, expired ? 'closed' : older ? 'older' : 'new');
  } catch (e) {
    console.error((await page.locator('body').innerText()).slice(0, 750));
    await photo('error').catch(() => {});
    throw e;
  } finally { await context.close(); }
}

for (const year of [2005, 2010, 2015, 2020, 2026]) {
  for (const older of [false, true]) {
    for (const expired of [false, true]) {
      const s = prepare(year, older, expired);
      for (const index of [0, 1, 2]) {
        const raw = JSON.stringify(s);
        const after = reload(game.applyEventChoice(s, index, clubs));
        check(after, s, index, expired);
        assert.equal(JSON.stringify(s), raw);
      }
    }
  }
}
console.log('ASSOCIATIONS 60 decisions', reads, 'reloads');
if (process.argv.includes('--browser')) {
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = await engine.launch(engine === webkit ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    for (const scenario of [[2005, 320, 0, true, false], [2010, 375, 1, false, false],
      [2015, 328, 2, true, false], [2020, 390, 0, true, true], [2026, 320, 0, false, false]]) {
      await device(browser, ...scenario);
    }
  } finally { await browser.close(); }
}
