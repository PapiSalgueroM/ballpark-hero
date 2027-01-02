// PORT=4173 node scripts/qa/soccerCareerSpanishAcademyBrowser.mjs [--webkit]
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { saves, view } from './soccerCareerSpanishFixture.mjs';

// --italy keeps the original scout pick. --italian-clubs selects a
// named intake. Both use empty storage and real contract actions.
const spanishStats = process.argv.includes('--spanish-stats');
const access = process.argv.includes('--french-access');
const rulings = process.argv.includes('--french-2021');
const reduction = process.argv.includes('--french-2022');
const smaller = process.argv.includes('--french-2023');
const reims = process.argv.includes('--french-2024');
const nice = process.argv.includes('--french-2025');
const leMans = process.argv.includes('--french-2003');
const istres = process.argv.includes('--french-2004');
const intake2000 = process.argv.includes('--division-one-2000');
const frozen = intake2000 || process.argv.includes('--french-2005');
const toulouse = process.argv.includes('--french-2006');
const lens = process.argv.includes('--french-2007');
const girondins = process.argv.includes('--french-2008');
const om = process.argv.includes('--french-2009');
const lille = process.argv.includes('--french-2010');
const montpellier = process.argv.includes('--french-2011');
const ajaccio = process.argv.includes('--french-2012');
const bastia = process.argv.includes('--french-2013');
const evian = process.argv.includes('--french-2014');
const nantes = process.argv.includes('--french-2015');
const monaco = process.argv.includes('--french-2016');
const early = leMans || istres || frozen || toulouse || lens || girondins || om || lille || montpellier || ajaccio || bastia || evian || nantes || monaco || process.argv.includes('--french-2017');
const dijon = process.argv.includes('--french-2018');
const frenchDates = early || dijon || nice || reims || smaller || reduction || rulings || process.argv.includes('--french-calendar');
const france = frenchDates || access || process.argv.includes('--france');
const selectItaly = process.argv.includes('--italian-clubs');
const italy = selectItaly || process.argv.includes('--italy');
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
  ? { executablePath: process.env.WEBKIT_PATH } : {});

async function debut(width, year, club, age) {
  const mobile = width < 500;
  const context = await browser.newContext({
    viewport: { width, height: mobile ? 630 : 790 }, hasTouch: mobile, isMobile: mobile,
    serviceWorkers: 'block', reducedMotion: 'reduce',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
    ] }] },
  });
  await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
    ? r.continue() : r.abort());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(18000);
  const press = target => mobile ? target.tap() : target.click();
  const button = name => page.getByRole('button', { name });
  const choose = async (field, name) => {
    const trigger = page.locator('#soccer-career-' + field);
    await press(trigger);
    // Radix focuses the first item once the popup is positioned. A touch
    // before that can land on another country as the list scrolls back.
    await page.locator('[role=listbox] [role=option]:focus').waitFor();
    const option = page.getByRole('option', { name });
    await option.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await press(option);
    await page.getByRole('listbox').waitFor({ state: 'hidden' });
    const picked = (await trigger.innerText()).trim();
    assert.ok(typeof name === 'string' ? picked.includes(name) : name.test(picked), field + ' picked ' + picked);
  };
  const read = async () => saves.parseSoccerCareerSave(await page.evaluate(() => localStorage.getItem('soccerCareerSave')));
  const contrast = async (label, root = page, badge = root.locator('[data-career-club-badge]').first()) => {
    await badge.waitFor();
    const ratio = await badge.evaluate(element => {
      const style = getComputedStyle(element);
      const luma = rgb => {
        const [r, g, b] = rgb.match(/\d+/g).map(n => n / 255).map(n =>
          n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      // WebKit can paint a light native menu over a custom dark background.
      if (element.tagName === 'SELECT' && style.appearance !== 'none') return 0;
      if (!element.textContent.trim() || !style.backgroundColor.startsWith('rgb(')) return 0;
      const light = [luma(style.color), luma(style.backgroundColor)];
      return (Math.max(...light) + 0.05) / (Math.min(...light) + 0.05);
    });
    assert.ok(ratio >= 4.5, label + ' ' + ratio);
    console.log(engine.name(), width, club, label, 'contrast', ratio.toFixed(2));
  };
  const snap = async name => {
    if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, [name, engine.name(), club, width].join('-') + '.png') });
  };
  try {
    await page.goto(origin + '/soccer-career?slot=1', { waitUntil: 'domcontentloaded' });
    await page.locator('#pname').fill('Jo Fields');
    await choose('nationality', france ? /^France\b/ : italy ? /^Italy\b/ : /^Spain\b/);
    await choose('position', 'Central Mid (CM)');
    const intake = year - (18 - age);
    await choose('era', String(intake - intake % 5) + ' start');
    if (!italy || selectItaly) {
      const chooseYear = page.getByLabel('Academy start year');
      await chooseYear.selectOption({ label: String(intake) });
      await page.getByText('Your first senior season starts in ' + (intake + 2) + '.').waitFor();
    }
    if (age === 13) await press(page.getByRole('checkbox', { name: /Start in the academy at 13/ }));
    if (selectItaly || france) await page.getByText('Your first senior season starts in ' + year + '.').waitFor();
    if (italy || france || spanishStats) await button(/Generate Starting Potential/).evaluate(el => el.addEventListener('click', () => {
      let seed = 2311597295;
      Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    }, { once: true, capture: true }));
    await press(button(/Generate Starting Potential/));
    await press(page.getByRole('checkbox', { name: /Prefer played league/ }));
    if (italy && !selectItaly) {
      const preview = page.getByText(/ Youth$/).first();
      club = await preview.evaluate(el => Array.from(el.childNodes).filter(n => n.nodeType === 3)
        .map(n => n.textContent).join('').trim().replace(/ Youth$/, ''));
      assert.ok(club);
    } else {
      const list = page.getByLabel(france ? /^French academy/ : italy ? /^Italian academy/ : /^Spanish academy/);
      if (selectItaly) {
        await list.waitFor();
        assert.equal(await list.locator('option').count(), 21);
        if (year === 2006) assert.equal(await list.locator('option[value="Juventus"]').count(), 0);
      }
      if (france) {
        await list.waitFor();
        assert.equal(await list.locator('option').count(), year >= 2023 ? 19 : 21);
        if (year === 2019) assert.equal(await list.locator('option[value="Paris FC"]').count(), 0);
      }
      await list.selectOption(club);
      assert.equal(await list.inputValue(), club);
      await page.getByText(club + ' Youth', { exact: false }).first().waitFor();
      await list.evaluate(el => el.scrollIntoView({ block: 'center' }));
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    if (selectItaly || france) await contrast('intake');
    await snap('intake');
    await press(button(/Begin Career/));
    await page.waitForFunction(() => !!localStorage.getItem('soccerCareerSave'));
    const start = await read();
    assert.ok(saves.isSoccerCareerSave(start));
    assert.deepEqual([start.age, start.seasons[0].year, start.academyClubName, start.spanishAcademyYear],
      [age, intake, club, italy || france ? undefined : year]);
    // The save is written before the youth screen has finished loading.
    // Reload only once this document has handed control to the player.
    await button(/^Next Year/).waitFor();
    await page.waitForLoadState('load');
    await page.reload({ waitUntil: 'domcontentloaded' });
    if (france) {
      const intakeSave = await read();
      assert.equal(intakeSave.historicalLigue1, 1);
      assert.equal(intakeSave.frenchDiscipline, year <= 2016 ? 1 : undefined);
      for (const [flag, seasons] of Object.entries({
        historicalCoupe: [2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025],
        frenchSurvival: [2016, 2018, 2020, 2021, 2023, 2024, 2025],
        frenchCalendar: [2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2020, 2021, 2022, 2023, 2024, 2025],
      })) for (const season of seasons) {
        assert.equal(intakeSave[flag + season], year <= season ? 1 : undefined, flag + season);
      }
      assert.equal(intakeSave.frenchAcademyYear, year);
      assert.equal(intakeSave.frenchOpeningEntry, 1);
      assert.equal(intakeSave.academyClubName, club);
      if (club === 'Paris FC' || club === 'Brest' && year === 2019) assert.equal(intakeSave.currentLeague, '');
      if (intake2000) {
        assert.equal(intakeSave.currentLeague, club === 'Bordeaux' ? 'Ligue 1' : '');
        console.log(engine.name(), club, 'age 13 in 2000 after reload', intakeSave.currentLeague || 'outside Division 1');
      }
      if (year === 2003) assert.equal(intakeSave.currentLeague,
        ['Nice', 'Toulouse', 'Le Mans', 'Strasbourg', 'AC Ajaccio'].includes(club) ? '' : 'Ligue 1');
      else if (year === 2004) assert.equal(intakeSave.currentLeague,
        ['Saint-Étienne', 'Metz', 'Toulouse', 'Caen', 'Istres'].includes(club) ? '' : 'Ligue 1');
      else if (club === 'Saint-Étienne') assert.equal(intakeSave.currentLeague, 'Ligue 1');
    }
    if (italy) {
      const intakeSave = await read();
      assert.equal(intakeSave.historicalSerieA, 1);
      assert.equal(intakeSave.historicalCoppa, year <= 2007 ? 1 : undefined);
      assert.equal(intakeSave.historicalCoppaPlay, year <= 2007 ? 1 : undefined);
      const lastCup = process.argv.includes('--previous-calendar') ? 2008 : process.argv.includes('--through-2018') ? 2018 : 2025;
      assert.equal(intakeSave.historicalCoppaThrough, year <= lastCup ? lastCup : undefined);
      assert.equal(intakeSave.italianAcademyYear, year);
      if (selectItaly && (['Pisa', 'SPAL'].includes(club) || (club === 'Torino' && year === 2006))) assert.equal(intakeSave.currentLeague, '');
      if (selectItaly && club === 'Torino' && year === 2015) assert.equal(intakeSave.currentLeague, 'Serie A');
      assert.equal(intakeSave.academyClubName, club);
      console.log(engine.name(), width, 'academy', club, intake, intakeSave.age);
    }
    for (let a = age; a < 17; a++) {
      if ((france || selectItaly) && a === age) await contrast('youth');
      await press(button(/^Next Year/));
      await page.waitForFunction(age => JSON.parse(localStorage.getItem('soccerCareerSave')).age === age, a + 1);
    }
    const home = button('Review contract with ' + club);
    await home.waitFor();
    const offers = await read();
    assert.equal(offers.pendingOffers.filter(o => o.club.name === club && o.isHomegrown).length, 1);
    const league = france ? 'Ligue 1' : italy ? 'Serie A' : 'La Liga';
    await page.getByText(league + ', ' + year + '-' + String(year + 1).slice(-2), { exact: false }).first().waitFor();
    if (selectItaly) {
      if (club === 'Juventus' && year === 2007) assert.equal(offers.currentLeague, '');
      const card = home.locator('..');
      const route = await card.locator('[data-club-entry="opening"]').innerText();
      const status = club === 'Bologna' || (club === 'Roma' && year === 2008) ? 'Qualified' : club === 'Lazio' ? 'Entry undecided' : 'No place';
      assert.ok(route.includes(status), club + ' ' + route);
      assert.ok((await card.innerText()).includes('Serie A, ' + year + '-' + String(year + 1).slice(-2)));
      await home.scrollIntoViewIfNeeded();
      await contrast('offer', card);
      await snap('offer');
    }
    if (france) {
      assert.equal(offers.pendingOffers.find(o => o.isHomegrown).club.league, league);
      const card = home.locator('..');
      const selector = !bastia && !evian && !reims && club === 'Monaco' ? 'qualifying' : 'opening';
      const expected = leMans || istres ? 'No place' : frozen ? (club === 'Lyon' ? 'Qualified' : 'No place')
        : toulouse ? (['Lyon', 'Bordeaux'].includes(club) ? 'Qualified' : 'No place')
        : lens ? (club === 'Toulouse' ? 'Entry undecided' : ['Lyon', 'Marseille'].includes(club) ? 'Qualified' : 'No place')
        : girondins ? (club === 'Marseille' ? 'Entry undecided' : ['Lyon', 'Bordeaux'].includes(club) ? 'Qualified' : 'No place')
        : om ? (club === 'Lyon' ? 'Entry undecided' : ['Bordeaux', 'Marseille'].includes(club) ? 'Qualified' : 'No place')
        : lille ? (club === 'Auxerre' ? 'Entry undecided' : ['Marseille', 'Lyon'].includes(club) ? 'Qualified' : 'No place')
        : montpellier ? (club === 'Lyon' ? 'Entry undecided' : ['Lille', 'Marseille'].includes(club) ? 'Qualified' : 'No place')
        : ajaccio ? (club === 'Lille' ? 'Entry undecided' : ['Montpellier', 'PSG'].includes(club) ? 'Qualified' : 'No place')
        : bastia ? (club === 'Lyon' ? 'Entry undecided' : ['PSG', 'Marseille'].includes(club) ? 'Qualified' : 'No place')
        : evian ? (club === 'Lille' ? 'Entry undecided' : ['PSG', 'Monaco'].includes(club) ? 'Qualified' : 'No place')
        : early || dijon ? (club === 'PSG' ? 'Qualified' : 'No place') : nice ? (club === 'PSG' ? 'Qualified' : 'No place') : reims ? (club === 'Nantes' ? 'No place' : 'Qualified') : smaller || reduction || rulings ? 'No place' : ['Rennes', 'Lyon', 'PSG', 'Marseille'].includes(club) ? 'Qualified'
        : ['Nice', 'Monaco', 'Lille'].includes(club) ? 'Entry undecided' : 'No place';
      const route = await card.locator('[data-club-entry="' + selector + '"]').innerText();
      assert.ok(route.includes(expected), club + ' ' + year + ' ' + route);
      console.log(engine.name(), year, club, expected);
      await home.scrollIntoViewIfNeeded();
      await snap('offer');
    }
    await press(home);
    await press(button('Sign contract'));
    await button(/^Play league/).waitFor();
    if (selectItaly || france) {
      await contrast('first team');
      await snap('signed');
    }
    assert.equal((await read()).currentClub, club);
    // Match the engine audit's opener. A season-ending injury routes to
    // rehab instead, which is covered independently in the engine tests.
    await button(/^Play league/).evaluate(el => el.addEventListener('click', () => {
      let seed = 11422;
      Math.random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
    }, { once: true, capture: true }));
    await press(button(/^Play league/));
    await page.locator('[data-soccer-played-league]').first().waitFor();
    assert.equal((await read()).phase, 'played_league');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-soccer-played-league]').first().waitFor();
    const current = view(await read());
    if (spanishStats) {
      const saved = await read();
      assert.equal(saved.spanishMatchStats, 1);
      const ledger = saved.pendingPlayedLeague.ledger;
      assert.equal(ledger.spanishShots, year >= 2020 ? 'laliga-1' : undefined);
      assert.equal(!!ledger.spanishShotsSeal, year >= 2020);
      assert.equal(ledger.englishShots, undefined);
      console.log(engine.name(), club, year, ledger.spanishShots ?? 'legacy', 'after contract and reload');
    }
    assert.deepEqual([current.year, current.club, current.league, current.table.length], [year, club, league, france && year >= 2023 ? 18 : 20]);
    if (france) {
      assert.equal(current.totalRounds, year === 2019 ? 28 : year >= 2023 ? 34 : 38);
      if (year === 2021 || year === 2022 || year === 2023 || year === 2024 || year === 2025) {
        const panel = page.locator('[data-coppa-board]');
        await press(panel.locator('summary'));
        assert.equal(await panel.locator('li').count(), 8);
        assert.match(await panel.innerText(), year === 2023 ? /Only the final at Stade Pierre-Mauroy has extra time/ : /Only the final in Saint-Denis has extra time/);
        assert.ok(current.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.equal(!!current.coppaMatch, year === 2025 ? ['Lens', 'Nice', 'Marseille', 'Lyon', 'Strasbourg', 'Monaco', 'Rennes', 'Toulouse', 'Paris FC', 'Lorient'].includes(club) : year === 2024 ? club === 'PSG' : year === 2023 ? club !== 'Clermont' : year === 2022 || club !== 'Lyon');
        assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        await panel.locator('li').nth(3).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await snap('winter');
        await press(panel.locator('summary'));
      } else if (year === 2003 || year === 2004) {
        assert.ok(!current.hasFrenchPlayoff);
        assert.deepEqual(current.coppa.map(t => t.length), [8, 0, 0, 0]);
        assert.ok(current.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.equal(!!current.coppaMatch, year === 2003
          ? ['PSG', 'Nantes', 'Lyon', 'Monaco', 'Rennes', 'Auxerre', 'Toulouse'].includes(club)
          : ['Nantes', 'Auxerre', 'PSG', 'Nice', 'Sochaux', 'Rennes', 'Monaco', 'Lyon', 'Lille'].includes(club));
        assert.equal(current.relegationPlaces, 3);
        assert.ok(current.table.every(t => !t.points && !t.pointDeductionDate && !t.discipline));
      } else if (year === 2005) {
        assert.ok(!current.hasFrenchPlayoff);
        assert.deepEqual(current.coppa.map(t => t.length), [8, 0, 0, 0]);
        assert.ok(current.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.equal(!!current.coppaMatch, ['PSG', 'Lille', 'Nantes', 'Bordeaux', 'Rennes', 'Lyon', 'Marseille', 'Sochaux'].includes(club));
        assert.equal(current.relegationPlaces, 3);
        assert.ok(current.table.every(t => t.points === 0 && !t.pointDeductionDate && t.discipline?.points === 0));
      } else if (year === 2006) {
        assert.ok(!current.hasFrenchPlayoff);
        assert.deepEqual(current.coppa.map(t => t.length), [8, 0, 0, 0]);
        assert.ok(current.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.equal(!!current.coppaMatch, ['Marseille', 'Lyon', 'Sedan', 'Nantes', 'Lille', 'Bordeaux', 'Lens', 'Monaco', 'Sochaux', 'PSG', 'Valenciennes'].includes(club));
        assert.equal(current.relegationPlaces, 3);
        assert.ok(current.table.every(t => t.points === 0 && !t.pointDeductionDate && t.discipline?.points === 0));
      } else if (year === 2007) {
        assert.ok(!current.hasFrenchPlayoff);
        assert.deepEqual(current.coppa.map(t => t.length), [8, 0, 0, 0]);
        assert.ok(current.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.equal(!!current.coppaMatch, ['Marseille', 'Metz', 'Bordeaux', 'Sochaux', 'Lille', 'Lyon', 'PSG', 'Lorient'].includes(club));
        assert.equal(current.relegationPlaces, 3);
        assert.ok(current.table.every(t => t.points === 0 && !t.pointDeductionDate && t.discipline?.points === 0));
      } else if (year === 2008) {
        assert.ok(!current.hasFrenchPlayoff);
        assert.deepEqual(current.coppa.map(t => t.length), [8, 0, 0, 0]);
        assert.ok(current.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.equal(!!current.coppaMatch, ['Rennes', 'Lille', 'Grenoble', 'Le Mans', 'Toulouse', 'Lyon', 'Monaco', 'PSG', 'Lorient'].includes(club));
        assert.equal(current.relegationPlaces, 3);
        assert.ok(current.table.every(t => t.points === 0 && !t.pointDeductionDate && t.discipline?.points === 0));
      } else if (year === 2009) {
        assert.ok(!current.hasFrenchPlayoff);
        assert.deepEqual(current.coppa.map(t => t.length), [8, 0, 0, 0]);
        assert.ok(current.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.equal(!!current.coppaMatch, ['Rennes', 'Bordeaux', 'Monaco', 'Lens', 'Sochaux', 'Saint-Étienne', 'PSG', 'Auxerre', 'Boulogne'].includes(club));
        assert.equal(current.relegationPlaces, 3);
        assert.ok(current.table.every(t => t.points === 0 && !t.pointDeductionDate && t.discipline?.points === 0));
      } else if (year === 2010) {
        assert.ok(!current.hasFrenchPlayoff);
        assert.equal(current.coppa[0].length, 8);
        assert.ok(current.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.equal(!!current.coppaMatch, ['Rennes', 'Nice', 'Sochaux', 'Lille', 'PSG', 'Nancy', 'Lorient'].includes(club));
        assert.equal(current.relegationPlaces, 3);
        assert.ok(current.table.every(t => t.points === 0 && !t.pointDeductionDate && t.discipline?.points === 0));
      } else if (year === 2011) {
        assert.ok(!current.hasFrenchPlayoff);
        assert.equal(current.coppa[0].length, 8);
        assert.ok(current.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.equal(!!current.coppaMatch, ['Lille', 'Evian', 'Montpellier', 'Marseille', 'Lyon'].includes(club));
        assert.ok(current.table.every(t => t.points === 0 && !t.pointDeductionDate));
      } else if (year === 2012) {
        assert.ok(!current.hasFrenchPlayoff);
        assert.equal(current.coppa[0].length, 8);
        assert.ok(current.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.equal(!!current.coppaMatch, ['Marseille', 'Sochaux'].includes(club));
        assert.deepEqual(current.table.filter(t => t.points || t.pointDeductionDate).map(t => [t.club, t.points]), [['AC Ajaccio', -2]]);
        await press(button(/^Table$/));
        const notice = page.getByText(/AC Ajaccio started the season on -2 points/);
        await notice.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        assert.ok(await notice.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        await snap('deduction');
        await press(button(/^Matchday$/));
      } else if (year === 2013) {
        assert.equal(current.coppa[0].length, 8);
        assert.ok(current.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.equal(!!current.coppaMatch, ['Lyon', 'Guingamp', 'Rennes'].includes(club));
      } else if (year === 2014) {
        assert.equal(current.coppa[0].length, 8);
        assert.ok(current.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.equal(!!current.coppaMatch, ['PSG', 'Monaco'].includes(club));
      } else if (year === 2015) {
        assert.equal(current.coppa[0].length, 8);
        assert.ok(current.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.equal(!!current.coppaMatch, ['PSG', 'Nantes', 'GFC Ajaccio'].includes(club));
      } else if (year === 2016 || year === 2017) {
        assert.equal(current.coppa[0].length, 8);
        assert.ok(current.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.equal(!!current.coppaMatch, club === 'PSG');
      } else assert.equal(!!current.coppa, year === 2018 || year === 2019 || year === 2020);
      if (year === 2021) assert.equal(current.hasFrenchPlayoff, true);
      else assert.equal(!!current.hasFrenchPlayoff, year === 2016 || year === 2018 || year === 2020 || year === 2023 || year === 2024 || year === 2025);
      assert.equal(current.frenchPlayIns, undefined);
      assert.equal(current.frenchPlayoff, undefined);
      if (year === 2020) {
        const panel = page.locator('[data-coppa-board]');
        await press(panel.locator('summary'));
        assert.equal(await panel.locator('li').count(), 8);
        assert.match(await panel.innerText(), /Only the final in Saint-Denis has extra time/);
        assert.ok(current.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.equal(!!current.coppaMatch, club === 'PSG');
        assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        await panel.locator('li').nth(4).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await snap('spring');
        await press(panel.locator('summary'));
      }
      if (year === 2018) {
        const panel = page.locator('[data-coppa-board]');
        await press(panel.locator('summary'));
        assert.equal(await panel.locator('li').count(), 8);
        assert.match(await panel.innerText(), /Extra time, then penalties if needed/);
        assert.ok(current.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.ok(current.coppaMatch);
        assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        await snap('draw');
        await press(panel.locator('summary'));
      }
      if (year === 2019) {
        const panel = page.locator('[data-coppa-board]');
        await press(panel.locator('summary'));
        assert.equal(await panel.locator('li').count(), 8);
        assert.ok((await panel.innerText()).includes('Coupe de France'));
        assert.ok(current.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.equal(!!current.coppaMatch, club === 'Saint-Étienne');
        assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        await snap('draw');
      }
    }
    if (frenchDates) {
      const dates = leMans ? {
        Nice: ['2003-08-02', 1, '2004-01-21', 16, 21, 22],
        Sochaux: ['2003-08-02', 1, '2004-01-21', 16, 21, 22],
        Metz: ['2003-08-02', 1, '2004-01-27', 16, 21, 22],
        Bordeaux: ['2003-08-02', 1, '2004-01-28', 16, 21, 22],
        Montpellier: ['2003-08-02', 1, '2004-02-04', 18, 22, 23],
        Guingamp: ['2003-08-02', 1, '2004-04-16', 26, 32, 33],
        Lille: ['2003-08-01', 1, '2004-04-18', 32, 32, 33],
        Rennes: ['2003-08-02', 1, '2004-04-18', 32, 32, 33],
      } : istres ? {
        Strasbourg: ['2004-08-07', 1, '2005-03-16', 23, 29, 30],
        'Saint-Étienne': ['2004-08-07', 1, '2005-03-16', 24, 29, 30],
        Metz: ['2004-08-07', 1, '2005-03-16', 27, 29, 30],
        Toulouse: ['2004-08-07', 1, '2005-04-29', 27, 34, 35],
        Lille: ['2004-08-07', 1, '2005-05-01', 32, 34, 35],
      } : frozen ? {
        Lens: ['2005-07-30', 1, '2005-11-11', 10, 14, 15],
        Lyon: ['2005-07-31', 1, '2006-04-23', 24, 35, 36],
        Toulouse: ['2005-07-30', 1, '2006-02-01', 22, 24, 25],
        PSG: ['2005-07-29', 1, '2006-02-08', 24, 25, 26],
        Nice: ['2005-07-30', 1, '2006-02-14', 24, 26, 27],
        Nantes: ['2005-07-30', 1, '2006-02-14', 24, 26, 27],
        Nancy: ['2005-07-30', 1, '2006-03-07', 25, 29, 30],
        Bordeaux: ['2005-07-30', 1, '2006-04-23', 29, 35, 36],
        Marseille: ['2005-07-30', 1, '2006-05-03', 36, 36, 37],
        Rennes: ['2005-07-30', 1, '2006-05-03', 36, 36, 37],
      } : toulouse ? {
        PSG: ['2006-08-05', 1, '2007-01-17', 16, 20, 21],
        Toulouse: ['2006-08-05', 1, '2007-01-17', 16, 20, 21],
        Lyon: ['2006-08-04', 1, '2007-04-18', 30, 32, 33],
        Bordeaux: ['2006-08-05', 1, '2007-04-18', 30, 32, 33],
        Nancy: ['2006-08-05', 1, '2007-04-18', 30, 32, 33],
        Rennes: ['2006-08-05', 1, '2007-04-18', 30, 32, 33],
      } : lens ? {
        Lens: ['2007-08-04', 1, '2008-04-09', 31, 32, 33],
        Lyon: ['2007-08-05', 1, '2007-09-29', 3, 9, 10],
        Caen: ['2007-08-04', 1, '2007-11-28', 6, 15, 16],
        Toulouse: ['2007-08-04', 1, '2007-09-30', 3, 8, 10],
        Nancy: ['2007-08-04', 1, '2007-12-05', 6, 16, 17],
        Lille: ['2007-08-04', 1, '2008-03-11', 19, 28, 29],
        PSG: ['2007-08-04', 1, '2008-04-02', 31, 31, 32],
        Strasbourg: ['2007-08-04', 1, '2008-04-02', 31, 31, 32],
        'Saint-Étienne': ['2007-08-04', 1, '2008-04-09', 31, 32, 33],
      } : girondins ? {
        Nice: ['2008-08-09', 1, '2008-12-10', 16, 17, 18],
        Grenoble: ['2008-08-09', 1, '2008-12-10', 16, 17, 18],
        'Le Mans': ['2008-08-09', 1, '2009-02-17', 20, 24, 25],
        Lille: ['2008-08-09', 1, '2009-02-17', 20, 24, 25],
        Nancy: ['2008-08-09', 1, '2009-02-17', 20, 24, 25],
        Valenciennes: ['2008-08-09', 1, '2009-02-17', 20, 24, 25],
        Caen: ['2008-08-09', 1, '2009-02-17', 20, 24, 25],
        Rennes: ['2008-08-09', 1, '2009-04-29', 33, 33, 34],
        Bordeaux: ['2008-08-09', 1, '2009-04-29', 33, 33, 34],
      } : om ? {
        Marseille: ['2009-08-08', 1, '2009-11-20', 10, 12, 15],
        Boulogne: ['2009-08-08', 1, '2009-12-02', 14, 14, 16],
        Lille: ['2009-08-09', 1, '2009-12-10', 11, 16, 17],
        Auxerre: ['2009-08-08', 1, '2009-12-15', 11, 17, 18],
        Rennes: ['2009-08-08', 1, '2009-12-16', 11, 17, 18],
        Montpellier: ['2009-08-08', 1, '2010-01-13', 15, 19, 20],
        Bordeaux: ['2009-08-09', 1, '2010-03-10', 25, 26, 28],
        Sochaux: ['2009-08-08', 1, '2010-04-07', 14, 30, 32],
        'Le Mans': ['2009-08-08', 1, '2010-04-14', 26, 32, 33],
        PSG: ['2009-08-08', 1, '2010-04-27', 35, 35, 36],
        Valenciennes: ['2009-08-08', 1, '2010-04-28', 30, 34, 35],
        Lyon: ['2009-08-08', 1, '2010-05-12', 34, 37, 38],
      } : lille ? {
        Montpellier: ['2010-08-08', 1, '2010-08-17', 2, 2, 3],
        Bordeaux: ['2010-08-08', 1, '2010-11-02', 11, 11, 12],
        Brest: ['2010-08-07', 1, '2010-11-30', 15, 15, 16],
        Marseille: ['2010-08-07', 1, '2010-12-01', 11, 15, 16],
        Valenciennes: ['2010-08-07', 1, '2010-12-01', 13, 15, 16],
        Lille: ['2010-08-07', 1, '2011-01-19', 18, 20, 21],
        Caen: ['2010-08-07', 1, '2011-01-22', 18, 20, 21],
        Lyon: ['2010-08-07', 1, '2011-04-27', 32, 32, 33],
        Nice: ['2010-08-07', 1, '2011-04-27', 32, 32, 33],
        PSG: ['2010-08-07', 1, '2011-05-18', 36, 36, 37],
        Sochaux: ['2010-08-07', 1, '2011-05-18', 36, 36, 37],
      } : montpellier ? {
        Caen: ['2011-08-06', 1, '2012-02-22', 22, 24, 25],
        'Saint-Étienne': ['2011-08-07', 1, '2012-02-22', 22, 24, 25],
        Lille: ['2011-08-06', 1, '2012-02-22', 22, 24, 25],
        Evian: ['2011-08-06', 1, '2012-03-06', 23, 26, 27],
        Montpellier: ['2011-08-06', 1, '2012-04-11', 30, 31, 32],
        Marseille: ['2011-08-06', 1, '2012-04-18', 32, 32, 33],
        Toulouse: ['2011-08-06', 1, '2012-04-18', 32, 32, 33],
        Lyon: ['2011-08-06', 1, '2012-05-10', 34, 36, 37],
      } : ajaccio ? {
        'AC Ajaccio': ['2012-08-11', 1, '2013-04-24', 33, 33, 34],
        Marseille: ['2012-08-12', 1, '2012-11-28', 10, 14, 15],
        Sochaux: ['2012-08-11', 1, '2012-11-07', 10, 11, 12],
        Rennes: ['2012-08-11', 1, '2013-04-24', 33, 33, 34],
      } : bastia ? {
        'Saint-Étienne': ['2013-08-11', 1, '2014-01-08', 17, 19, 20],
        Marseille: ['2013-08-11', 1, '2014-01-29', 21, 22, 23],
        Bastia: ['2013-08-10', 1, '2014-02-11', 22, 24, 25],
        Bordeaux: ['2013-08-10', 1, '2014-02-25', 24, 26, 27],
        Evian: ['2013-08-10', 1, '2014-04-23', 34, 34, 35],
        Lyon: ['2013-08-10', 1, '2014-04-23', 34, 34, 35],
        Guingamp: ['2013-08-11', 1, '2014-05-07', 36, 36, 37],
        Rennes: ['2013-08-10', 1, '2014-05-07', 36, 36, 37],
      } : evian ? {
        Lille: ['2014-08-09', 1, '2015-01-07', 14, 19, 20],
        Evian: ['2014-08-09', 1, '2015-03-04', 26, 27, 28],
        Montpellier: ['2014-08-09', 1, '2015-04-07', 25, 31, 32],
        Lyon: ['2014-08-10', 1, '2015-04-15', 32, 32, 33],
        PSG: ['2014-08-08', 1, '2015-04-28', 32, 34, 35],
        Monaco: ['2014-08-10', 1, '2015-04-07', 25, 31, 32],
      } : nantes ? {
        Nantes: ['2015-08-08', 1, '2015-09-29', 7, 8, 10],
        Nice: ['2015-08-08', 1, '2015-11-04', 9, 12, 13],
        Bastia: ['2015-08-08', 1, '2016-03-09', 27, 29, 30],
        'GFC Ajaccio': ['2015-08-08', 1, '2016-03-09', 28, 29, 30],
        Angers: ['2015-08-08', 1, '2016-04-27', 35, 35, 36],
        PSG: ['2015-08-07', 1, '2016-05-11', 35, 37, 38],
      } : monaco ? {
        PSG: ['2016-08-12', 1, '2017-04-18', 31, 33, 34],
        Nantes: ['2016-08-13', 1, '2017-01-18', 17, 20, 21],
        Caen: ['2016-08-13', 1, '2017-02-21', 21, 26, 27],
        Bastia: ['2016-08-12', 1, '2017-03-01', 24, 27, 28],
        Metz: ['2016-08-13', 1, '2017-04-05', 16, 30, 32],
        'Saint-Étienne': ['2016-08-13', 1, '2017-05-17', 31, 37, 38],
      } : early ? {
        PSG: ['2017-08-05', 1, '2018-03-14', 31, 30, 30],
        Dijon: ['2017-08-06', 1, '2018-02-20', 24, 26, 27],
        Lille: ['2017-08-06', 1, '2017-11-20', 8, 13, 14],
        Rennes: ['2017-08-05', 1, '2018-04-04', 31, 31, 32],
        Toulouse: ['2017-08-04', 1, '2018-04-25', 33, 34, 35],
      } : dijon ? {
        PSG: ['2018-08-12', 1, '2019-02-20', 17, 24, 26],
        Dijon: ['2018-08-11', 1, '2019-03-12', 18, 28, 29],
        Rennes: ['2018-08-11', 1, '2019-01-16', 18, 20, 21],
        Toulouse: ['2018-08-10', 1, '2019-01-16', 17, 20, 21],
      } : nice ? {
        PSG: ['2025-08-17', 1, '2026-05-13', 29],
        Nantes: ['2025-08-17', 1, '2026-04-22', 26],
        Brest: ['2025-08-17', 1, '2026-05-13', 29],
        Lens: ['2025-08-16', 1, '2026-05-13', 29],
      } : reims ? {
        PSG: ['2024-08-16', 1, '2024-12-18', 16],
        Monaco: ['2024-08-17', 1, '2024-12-18', 16],
        Nantes: ['2024-08-18', 1, '2025-04-22', 29],
      } : smaller ? {
        Montpellier: ['2023-08-13', 1, '2023-11-29', 8],
        Clermont: ['2023-08-13', 1, '2023-11-29', 8],
        Brest: ['2023-08-13', 1, '2023-12-07', 12],
        Strasbourg: ['2023-08-13', 1, '2023-12-07', 12],
      } : reduction ? {
        Lyon: ['2022-08-05', 1, '2022-09-07', 2],
        Lorient: ['2022-08-07', 1, '2022-09-07', 2],
        Toulouse: ['2022-08-07', 1, '2023-05-02', 33],
        Nantes: ['2022-08-07', 1, '2023-05-03', 33],
      } : rulings ? {
        Nice: ['2021-08-08', 1, '2021-10-27', 3],
        Lyon: ['2021-08-07', 1, '2022-02-01', 14],
        Marseille: ['2021-08-08', 1, '2022-02-01', 14],
      } : {
        PSG: ['2020-09-10', 2, '2020-09-16', 1],
        Lens: ['2020-08-23', 1, '2021-01-20', 9],
        Marseille: ['2020-08-30', 2, '2021-03-10', 22],
      };
      const [day, round, delayed, original] = dates[club];
      assert.deepEqual([current.nextOwn.date, current.nextOwn.sourceRound], [day, round]);
      assert.match(await page.locator('[data-historical-league]').first().innerText(), /real fixtures and simulated scores/);
      const stamp = date => page.locator('time[datetime="' + date + '"]').first();
      await stamp(day).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert.match(await stamp(day).locator('..').innerText(), new RegExp('Round ' + round));
      if (!early && !dijon && !nice && !reims && club === 'PSG') assert.match(await stamp(day).locator('..').innerText(), /Rescheduled/);
      await snap('opener');
      await press(button(/^Fixtures$/));
      const row = current.rounds.find(r => r.matches.some(m => m.date === delayed));
      await contrast('fixture menu', page, page.locator('[data-played-league-round]'));
      await page.locator('[data-played-league-round]').selectOption(String(row.round));
      // More than one rearranged match can fall on the same day.
      const fixtureDate = page.locator('time[datetime="' + delayed + '"]');
      const line = leMans || istres || frozen || toulouse || lens || girondins || om || lille || montpellier || ajaccio || bastia || nantes || nice || dijon ? fixtureDate.locator('../..').filter({ hasText: club }) : stamp(delayed).locator('../..');
      await line.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert.match(await line.innerText(), new RegExp('Round ' + original + ' · Rescheduled'));
      assert.ok((await line.innerText()).includes(club));
      assert.ok(await line.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      if (frozen || toulouse || lens || girondins || om || lille || montpellier || ajaccio || bastia || evian || nantes || monaco) assert.equal(await page.locator('[data-french-match-cards]').count(), 0);
      if (bastia && ['Saint-Étienne', 'Marseille'].includes(club)) {
        const scheduled = await line.innerText();
        assert.match(scheduled, /Home/);
        assert.match(scheduled, /Away/);
        assert.ok(!scheduled.split(/\s+/).includes('v'));
      }
      await snap('delayed');
      console.log(engine.name(), club, day, 'to rescheduled', delayed, original, 'your game', row.round);
      await press(button(/^Matchday$/));
      if (early || dijon || smaller || reims || nice) {
        assert.equal(current.relegationPlaces, leMans || istres || frozen || toulouse || lens || girondins || om || lille || montpellier || ajaccio || bastia || evian || nantes ? 3 : 2);
        if (ajaccio) {
          assert.deepEqual(current.table.filter(t => t.pointDeductionDate).map(t => [t.club, t.pointDeductionDate]),
            [['AC Ajaccio', '2012-06-21']]);
        } else assert.ok(current.table.every(row => !row.pointDeductionDate));
        assert.equal(row.round, early || dijon ? dates[club][4] : nice ? original === 26 ? 30 : 33 : reims ? original === 16 ? 16 : 30 : original === 8 ? 13 : 14);
        for (let turn = 0; turn < (early || dijon || nice || reims ? 72 : 40); turn++) {
          const prior = view(await read());
          if (prior.roundsPlayed === row.round && !prior.pending && !prior.defensePending) break;
          if (prior.roundsPlayed + 1 === row.round && !prior.pending && !prior.defensePending) {
            assert.equal(prior.nextOwn.date, delayed);
            assert.equal(prior.nextOwn.sourceRound, original);
            assert.ok(prior.nextOwn.rescheduled);
          }
          const previous = await page.evaluate(() => localStorage.getItem('soccerCareerSave'));
          if (prior.coppaMatch?.due) {
            const { day, review } = prior.coppaMatch;
            assert.equal(prior.roundsPlayed, day.afterLeague);
            const card = page.locator(review ? '[data-coppa-match="result"]' : '[data-coppa-match="offer"]');
            await press(card.getByRole('button', { name: review ? 'Back to Ligue 1' : 'Sim match', exact: true }));
          } else await press(page.locator(prior.pending || prior.defensePending ? '[data-played-league-simulate]' : '[data-played-league-advance]'));
          await page.waitForFunction(before => localStorage.getItem('soccerCareerSave') !== before, previous);
        }
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.locator('[data-soccer-played-league]').first().waitFor();
        const after = view(await read());
        assert.equal(after.roundsPlayed, row.round);
        if (early) {
          assert.equal(after.nextOwn.sourceRound, dates[club][5]);
          assert.equal(after.nextOwn.homeGoals, null);
          if (leMans || istres || frozen || toulouse || lens || girondins || om) {
            assert.ok(after.coppa && !after.hasFrenchPlayoff);
            assert.equal(after.coppa[0].length, 8);
            for (const tie of after.coppa.flat()) {
              const game = tie.games[0];
              const day = new Date(game.date.split(' (')[0] + ' UTC').toISOString().slice(0, 10);
              assert.equal(!!tie.result, day <= delayed);
              assert.equal(!!game.score, !!tie.result);
            }
            if (frozen) {
              assert.deepEqual(after.coppa.map(t => t.length), delayed < '2006-03-14' ? [8, 0, 0, 0] : [8, 4, 2, 1]);
              if (delayed === '2006-05-03') assert.ok(after.coppa[3][0].result);
            }
            if (toulouse) {
              assert.deepEqual(after.coppa.slice(0, 3).map(t => t.length), delayed === '2007-01-17' ? [8, 0, 0] : [8, 4, 2]);
              assert.equal(after.coppa[3].length, after.coppa[2].filter(t => t.result).length === 2 ? 1 : 0);
            }
            if (lens) assert.deepEqual(after.coppa.map(t => t.length), delayed < '2008-03-18' ? [8, 0, 0, 0] : [8, 4, 0, 0]);
            if (girondins && delayed < '2009-03-03') assert.deepEqual(after.coppa.map(t => t.length), [8, 0, 0, 0]);
            if (girondins && delayed >= '2009-04-29') {
              assert.deepEqual(after.coppa.map(t => t.length), [8, 4, 2, 1]);
              assert.equal(after.coppa[3][0].games[0].date, '9 May 2009');
            }
            if (om && delayed < '2010-02-09') assert.deepEqual(after.coppa.map(t => t.length), [8, 0, 0, 0]);
            if (om && delayed >= '2010-04-21') {
              assert.deepEqual(after.coppa.map(t => t.length), [8, 4, 2, 1]);
              assert.ok(['1 May 2010', '18 May 2010 (moved from 1 May 2010)'].includes(after.coppa[3][0].games[0].date));
            }
            for (const match of after.rounds.flatMap(r => r.matches)) {
              assert.equal(match.homeGoals !== null, match.date <= delayed);
              if (leMans || istres) assert.equal(match.cards, undefined);
              else assert.equal(!!match.cards, match.date <= delayed);
            }
          } else if (lille) {
            assert.ok(!after.hasFrenchPlayoff);
            // A fresh start now includes the cup. Check the full unplayed
            // opening before February and only results up to this league date.
            const played = after.coppa.map(ties => ties.filter(t => t.result).length);
            if (delayed < '2011-02-01') {
              assert.deepEqual(after.coppa.map(ties => ties.length), [8, 0, 0, 0]);
              assert.deepEqual(played, [0, 0, 0, 0]);
            } else {
              assert.deepEqual(after.coppa.map(ties => ties.length), [8, 4, 2, 1]);
              const final = after.coppa[3][0].games[0];
              assert.ok(['14 May 2011', '25 May 2011 (moved from 14 May 2011)'].includes(final.date));
              assert.deepEqual(played, [8, 4, 2, Number(delayed === '2011-05-18' && final.date === '14 May 2011')]);
            }
            for (const tie of after.coppa.flat()) assert.equal(!!tie.games[0].score, !!tie.result);
            assert.ok(after.table.every(t => t.points === 3 * t.wins + t.draws && !t.openingDeduction));
          } else if (montpellier) {
            assert.ok(!after.hasFrenchPlayoff);
            assert.equal(after.coppa[0].filter(t => t.result).length, 8);
            if (delayed < '2012-03-20') {
              assert.ok(after.coppa.slice(1).flat().every(t => !t.result && t.games.every(g => !g.score)));
            } else {
              assert.equal(after.coppa[1].filter(t => t.result).length, 4);
              if (delayed < '2012-04-28') assert.ok(after.coppa[3].every(t => !t.result && t.games.every(g => !g.score)));
            }
            assert.ok(after.table.every(t => t.points === 3 * t.wins + t.draws && !t.openingDeduction));
          } else if (ajaccio) {
            assert.ok(!after.hasFrenchPlayoff);
            const april = delayed === '2013-04-24';
            assert.equal(after.coppa[0].filter(t => t.result).length, april ? 8 : 0);
            assert.equal(after.coppa[1].filter(t => t.result).length, april ? 4 : 0);
            assert.ok(after.coppa.slice(2).flat().every(t => !t.result && t.games.every(g => !g.score)));
            for (const t of after.table) {
              const deduction = t.club === 'AC Ajaccio' ? 2 : 0;
              assert.equal(t.points, 3 * t.wins + t.draws - deduction);
              assert.equal(t.openingDeduction ?? 0, deduction);
            }
          } else if (bastia) {
            assert.ok(!after.hasFrenchPlayoff);
            assert.equal(after.coppa[0].length, 8);
            // Bastia's rearranged match ends on the first of three cup nights.
            // Only the ties on or before the last played day may show a result.
            const nights = { Cannes: '11', Angers: '11', Lille: '11', 'Île-Rousse': '12', Auxerre: '12', Moulins: '12', Nice: '12', Lyon: '13' };
            for (const tie of after.coppa[0]) {
              const night = nights[tie.teams[0]];
              assert.equal(tie.games[0].date, night + ' Feb 2014');
              assert.equal(!!tie.result, delayed >= '2014-02-' + night);
              assert.equal(!!tie.games[0].score, !!tie.result);
            }
            if (club === 'Bastia') assert.equal(after.coppa[0].filter(t => t.result).length, 3);
            assert.equal(after.table.length, 20);
            assert.ok(after.table.every(t => !t.pointDeductionDate));
          } else if (evian) {
            assert.equal(after.coppa[0].length, 8);
            assert.ok(after.coppa[0].every(t => !!t.result === (after.nextOwn.date > '2015-02-12')));
            assert.ok(!after.hasFrenchPlayoff);
            assert.equal(after.table.length, 20);
          } else if (nantes) {
            assert.equal(after.coppa[0].length, 8);
            assert.ok(!after.hasFrenchPlayoff);
            assert.ok(after.coppa[0].every(t => !!t.result === (after.nextOwn.date > '2016-02-11')));
          } else if (monaco) {
            assert.equal(after.coppa[0].length, 8);
            assert.ok(after.hasFrenchPlayoff && !after.frenchPlayoff && !after.frenchPlayIns);
            assert.ok(after.table.every(t => !t.pointDeductionDate));
          } else if (club === 'PSG') {
            assert.ok(after.coppa[0].find(t => t.teams.includes('PSG')).result);
            assert.deepEqual(after.table.filter(t => t.played === 30).map(t => t.club).sort(), ['Angers', 'PSG']);
            assert.equal(after.nextOwn.date, '2018-03-18');
          }
          if (frozen || toulouse || lens || girondins || om || lille || montpellier || ajaccio || bastia || evian || nantes || monaco) {
            await press(button(/^Table$/));
            if (frozen) await page.getByText(/The season starts in July/).waitFor();
            if (toulouse) await page.getByText(/PSG and Toulouse play round 16 in January/).waitFor();
            if (lens) await page.getByText(/Lens play round 19 in March/).waitFor();
            if (girondins) await page.getByText(/Three games from round 20 are in February/).waitFor();
            if (om) await page.getByText(/Round 11 is in December/).waitFor();
            const standings = page.locator('[data-french-cards]');
            await press(standings.locator('summary'));
            const points = standings.locator('li');
            assert.equal(await points.count(), 20);
            for (const [i, team] of after.table.entries()) {
              const c = team.discipline;
              const text = await points.nth(i).textContent();
              assert.ok(text.includes(team.club) && text.includes(c.yellow + 'Y + ' + c.red + 'R × 3 = ' + c.points + ' pts'));
            }
            await standings.locator('summary').evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
            assert.ok(await standings.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
            await snap('cards');
            await press(button(/^Fixtures$/));
            await page.locator('[data-played-league-round]').selectOption(String(row.round));
            const shown = page.locator('[data-french-match-cards]');
            assert.equal(await shown.count(), row.matches.length);
            for (const [i, m] of after.rounds[row.round - 1].matches.entries()) {
              const text = await shown.nth(i).textContent();
              assert.ok(text.includes('Yellows ' + m.cards.home.yellow + '–' + m.cards.away.yellow));
              assert.ok(text.includes('Reds ' + m.cards.home.red + '–' + m.cards.away.red));
            }
            await shown.first().evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
            await snap('match-cards');
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
            await press(button(/^Matchday$/));
          }
          await snap('resumed');
          console.log(engine.name(), club, 'after reload, next round', after.nextOwn.sourceRound);
        } else if (dijon || nice || reims) {
          assert.ok(after.table.every(t => !t.pointDeductionDate));
          if (dijon) {
            assert.equal(after.nextOwn.sourceRound, dates[club][5]);
            const january = after.rounds.flatMap(r => r.matches).filter(m => m.date === '2019-01-16');
            assert.deepEqual(january.map(m => m.sourceRound), [17, 17, 17, 17, 18]);
            assert.ok(january.every(m => m.rescheduled && m.homeGoals !== null && m.awayGoals !== null));
            if (club === 'PSG' || club === 'Dijon') assert.ok(after.coppa[0].find(t => t.teams.includes(club)).result);
          } else if (nice) {
            assert.equal(after.nextOwn.sourceRound, club === 'Nantes' ? 31 : 34);
            assert.ok(after.table.some(t => t.club === 'PSG') && after.table.some(t => t.club === 'Paris FC'));
            if (club === 'PSG') {
              assert.equal(after.nextOwn.home, 'Paris FC');
              assert.equal(after.nextOwn.away, 'PSG');
              assert.equal(after.nextOwn.homeGoals, null);
              assert.ok(after.rounds[28].matches.some(m => m.sourceRound === 26 && m.home === 'PSG'));
            }
          } else if (club === 'Nantes') {
            assert.equal(after.nextOwn.sourceRound, 31);
            assert.ok(after.rounds[28].matches.some(m => m.sourceRound === 30 && [m.home, m.away].includes(club)));
          } else {
            assert.equal(after.nextOwn.sourceRound, 17);
            assert.deepEqual(after.table.filter(t => t.played === 16).map(t => t.club).sort(), ['Monaco', 'PSG']);
            assert.equal(after.table.filter(t => t.played === 15).length, 16);
          }
          await press(button(/^Table$/));
          assert.equal(await page.locator('[data-french-drop]').count(), 2);
          // Clubs can share 15th midseason. Check every displayed place, including ties.
          const standings = page.locator('[data-played-league-table-club]');
          const playoffPlace = dijon ? 18 : 16;
          assert.deepEqual(await standings.evaluateAll(rows => rows.map(el => [
            el.dataset.playedLeagueTableClub, Number(el.dataset.playedLeaguePlace),
            el.textContent.includes('Playoff'), !!el.querySelector('[data-french-drop]'),
          ])), after.table.map(t => [t.club, t.place, t.place === playoffPlace, t.place > playoffPlace]));
          await standings.nth(playoffPlace - 1).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await snap('places');
          console.log(engine.name(), club, 'after reload, two drop places, next round', after.nextOwn.sourceRound);
        } else {
          assert.deepEqual(after.table.filter(t => t.pointDeductionDate).map(t => t.club), ['Montpellier']);
          const ruled = after.table.find(t => t.club === 'Montpellier');
          assert.equal(ruled.points, ruled.wins * 3 + ruled.draws - 1);
          await press(button(/^Table$/));
          assert.equal(await page.locator('[data-french-drop]').count(), 2);
          const ruling = stamp('2023-10-25').locator('..');
          assert.ok((await ruling.innerText()).includes('Montpellier lost 1 point'));
          assert.ok(await ruling.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          await ruling.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await snap('ruling');
          console.log(engine.name(), club, 'two in drop zone and Montpellier ruling counted once after reload', after.roundsPlayed);
        }
      }
      if (reduction) {
        const note = page.locator('[data-historical-league]').first();
        assert.ok((await note.innerText()).includes('The bottom four go down. No playoff.'));
        assert.equal(await page.locator('[data-french-drop]').count(), 0);
        assert.equal(current.relegationPlaces, 4);
        assert.ok(!current.hasFrenchPlayoff);
        assert.equal(current.coppa[0].length, 8);
        assert.equal(current.coppaMatch.day.afterLeague, 22);
        const change = async target => {
          const previous = await page.evaluate(() => localStorage.getItem('soccerCareerSave'));
          await press(target);
          await page.waitForFunction(prior => localStorage.getItem('soccerCareerSave') !== prior, previous);
        };
        for (let step = 0; step < 35; step++) {
          const point = view(await read());
          if (point.pending || point.defensePending) {
            await change(page.locator('[data-played-league-simulate]'));
          } else if (point.roundsPlayed === 15) break;
          else {
            if (point.roundsPlayed === 5 && original === 2) {
              assert.equal(point.nextOwn.date, delayed);
              assert.equal(point.nextOwn.sourceRound, 2);
              assert.ok(point.nextOwn.rescheduled);
            }
            await change(page.locator('[data-played-league-advance]'));
          }
        }
        await page.reload({ waitUntil: 'domcontentloaded' });
        const pause = page.locator('[data-french-break]');
        await pause.waitFor();
        await pause.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        assert.match(await pause.innerText(), /World Cup break.*28 Dec/);
        assert.ok(await pause.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        const mid = view(await read());
        assert.equal(mid.roundsPlayed, 15);
        assert.equal(mid.nextOwn.sourceRound, 16);
        assert.equal(mid.coppaMatch.day.afterLeague, 22);
        assert.ok(mid.coppa.flat().every(t => !t.result && t.games.every(g => !g.score)));
        assert.ok(['2022-12-28', '2022-12-29'].includes(mid.nextOwn.date));
        await snap('pause');
        await press(button(/^Table$/));
        const drop = page.locator('[data-french-drop]');
        await drop.first().waitFor();
        const bottom = async () => drop.evaluateAll(rows => rows.map(el =>
          el.closest('tr').getAttribute('data-played-league-table-club')));
        const expected = mid.table.slice(-4).map(t => t.club);
        assert.deepEqual(await bottom(), expected);
        await drop.nth(2).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await contrast('drop zone', page, drop.nth(2));
        assert.ok(await drop.evaluateAll(labels => labels.every(el => el.scrollWidth <= el.clientWidth + 1)));
        await snap('drop');
        const sort = page.getByLabel('Sort standings');
        await contrast('standings menu', page, sort);
        await sort.selectOption('club');
        assert.deepEqual((await bottom()).sort(), expected.sort());
        await press(button(/^Matchday$/));
        await change(page.locator('[data-played-league-advance]'));
        const resumed = view(await read());
        if (resumed.pending || resumed.defensePending) await change(page.locator('[data-played-league-simulate]'));
        await pause.waitFor({ state: 'hidden' });
        assert.equal(view(await read()).roundsPlayed, 16);
        console.log(engine.name(), club, 'four in drop zone, World Cup break and restart', mid.nextOwn.date);
      }
      if (rulings) {
        assert.ok(current.table.every(row => !row.pointDeductionDate));
        for (let turn = 0; turn < 32; turn++) {
          const prior = view(await read());
          if (prior.table.filter(row => row.pointDeductionDate).length === 2) break;
          const previous = await page.evaluate(() => localStorage.getItem('soccerCareerSave'));
          await press(page.locator(prior.pending || prior.defensePending ? '[data-played-league-simulate]' : '[data-played-league-next-decision]'));
          await page.waitForFunction(previous => localStorage.getItem('soccerCareerSave') !== previous, previous);
        }
        await page.reload({ waitUntil: 'domcontentloaded' });
        // Play to next decision can land on the first cup tie. It takes
        // over the page until the result is acknowledged. Reload here to
        // exercise the actual handoff before checking the league table.
        const resumed = view(await read());
        if (resumed.coppaMatch?.due) {
          const match = resumed.coppaMatch.day;
          assert.equal(match.round, 'Round of 16');
          assert.equal(match.opponent, club === 'Nice' ? 'PSG' : 'Montpellier');
          const offer = page.locator('[data-coppa-match="offer"]');
          await press(offer.getByRole('button', { name: 'Sim match', exact: true }));
          const result = page.locator('[data-coppa-match="result"]');
          await press(result.getByRole('button', { name: 'Back to Ligue 1', exact: true }));
          await page.locator('[data-soccer-played-league]').first().waitFor();
          const returned = view(await read());
          assert.equal(returned.roundsPlayed, resumed.roundsPlayed);
          assert.deepEqual(returned.table, resumed.table);
          assert.ok(returned.coppa[0].find(tie => tie.teams.includes(club)).result);
          console.log(engine.name(), club, 'saved cup returned to the same league table', returned.roundsPlayed);
        }
        await press(button(/^Table$/));
        const sort = page.getByLabel('Sort standings');
        await contrast('standings menu', page, sort);
        await sort.selectOption('club');
        await sort.selectOption('place');
        const after = view(await read());
        assert.equal(after.table.filter(row => row.pointDeductionDate).length, 2);
        for (const [team, date] of [['Nice', '2021-09-08'], ['Lyon', '2021-12-08']]) {
          const row = after.table.find(line => line.club === team);
          assert.equal(row.pointDeductionDate, date);
          assert.equal(row.points, row.wins * 3 + row.draws - 1);
          const ruling = stamp(date).locator('..');
          assert.ok((await ruling.innerText()).includes(team + ' lost 1 point'));
          assert.ok(await ruling.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        }
        await stamp('2021-09-08').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await snap('rulings');
        console.log(engine.name(), club, 'both deductions counted once after reload', after.roundsPlayed);
      }
      if (!early && !dijon && !nice && !reims && club === 'PSG') {
        await press(page.locator('[data-live-kickoff]'));
        const live = page.locator('[data-soccer-played-league="live"]');
        await live.waitFor();
        await page.reload({ waitUntil: 'domcontentloaded' });
        await live.waitFor();
        assert.equal(view(await read()).live.fixture, current.nextOwn.id);
        const btn = name => live.getByRole('button', { name, exact: true });
        await btn('Next event').waitFor();
        await snap('live');
        // The live clock can cross half or full time while WebKit is
        // scrolling to Next event. Only act at a stop that waits for us.
        await press(btn('Match speed 1×'));
        await press(btn('Match speed 2×'));
        await btn('Match speed 4×').waitFor();
        const stop = live.getByRole('button', { name: /^(Start second half|Let it play|Confirm result)$/ });
        let halves = 0;
        for (let step = 0; step < 42; step++) {
          await stop.waitFor();
          const label = await stop.innerText();
          if (label === 'Confirm result') break;
          if (label === 'Start second half') halves++;
          await press(stop);
        }
        assert.equal(halves, 1);
        await press(btn('Confirm result'));
        await live.waitFor({ state: 'hidden' });
        await page.reload({ waitUntil: 'domcontentloaded' });
        await stamp('2020-09-13').waitFor();
        const played = view(await read());
        assert.equal(played.roundsPlayed, 1);
        assert.match(await page.locator('[data-played-league-result]').innerText(), /Full time · Round 2/);
        assert.equal(played.nextOwn.away, 'Marseille');
        assert.equal(played.table.reduce((n, t) => n + t.played, 0), 34);
        await stamp('2020-09-13').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        console.log(engine.name(), 'PSG saved in Lens, completed 17 games, resumed vs Marseille');
      }
    }
    const through = process.argv.includes('--previous-calendar') ? 2008 : process.argv.includes('--through-2018') ? 2018 : 2025;
    if (selectItaly && year > through) assert.equal(current.coppa, undefined);
    if (selectItaly && year >= 2008 && year <= through) {
      assert.equal((await read()).historicalCoppaThrough, through);
      const panel = page.locator('[data-coppa-board]');
      await press(panel.locator('summary'));
      assert.equal(await panel.locator('li').count(), 8);
      assert.equal(await panel.getByText('vs', { exact: true }).count(), 8);
      assert.ok((await panel.innerText()).includes('One game per round except the semi-finals.'));
      assert.ok(current.coppa.flat().every(t => t.games.length === 1 && !t.result && !t.games[0].score));
      assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      await snap('draw');
    }
    if (selectItaly && year <= 2007) {
      assert.equal((await read()).historicalCoppa, 1);
      const panel = page.locator('[data-coppa-board]');
      await press(panel.locator('summary'));
      assert.equal(await panel.locator('li').count(), 8);
      assert.ok((await panel.innerText()).includes(year === 2007 ? 'one game in Rome' : 'two legs'));
      assert.ok(current.coppa.flat().every(tie => !tie.result && tie.games.every(g => !g.score)));
      assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      await snap('draw');
    }
    assert.deepEqual(errors, []);
    await snap('season');
    console.log(engine.name(), width, club, age, intake, 'to', year, 'home offer signed and live league reopened');
  } catch (e) {
    await snap('error');
    console.log((await page.locator('body').innerText()).slice(0, 1280), errors.slice(0, 2));
    throw e;
  } finally { await context.close(); }
}
try {
  if (spanishStats) {
    assert.ok(!france && !italy);
    await debut(320, 2019, 'Mallorca', 16);
    await debut(328, 2020, 'Huesca', 13);
    await debut(1300, 2025, 'Real Oviedo', 16);
  } else if (intake2000) {
    await debut(320, 2005, 'Bordeaux', 13);
    await debut(390, 2005, 'Nancy', 13);
  } else if (early) {
    const clubs = leMans ? ['Nice', 'Sochaux', 'Metz', 'Bordeaux', 'Montpellier', 'Guingamp', 'Lille', 'Rennes'] : istres ? ['Strasbourg', 'Saint-Étienne', 'Metz', 'Toulouse', 'Lille'] : frozen ? ['Lens', 'Lyon', 'Toulouse', 'PSG', 'Nice', 'Nantes', 'Nancy', 'Bordeaux', 'Marseille', 'Rennes']
      : toulouse ? ['PSG', 'Lyon', 'Bordeaux', 'Toulouse', 'Nancy', 'Rennes']
      : lens ? ['Lens', 'Lyon', 'Caen', 'Toulouse', 'Nancy', 'Lille', 'PSG', 'Strasbourg', 'Saint-Étienne']
      : girondins ? ['Nice', 'Grenoble', 'Le Mans', 'Lille', 'Nancy', 'Valenciennes', 'Caen', 'Rennes', 'Bordeaux']
      : om ? ['Marseille', 'Boulogne', 'Lille', 'Auxerre', 'Rennes', 'Montpellier', 'Bordeaux', 'Sochaux', 'Le Mans', 'PSG', 'Valenciennes', 'Lyon']
      : lille ? ['Montpellier', 'Bordeaux', 'Brest', 'Marseille', 'Valenciennes', 'Lille', 'Caen', 'Lyon', 'Nice', 'PSG', 'Sochaux']
      : montpellier ? ['Caen', 'Saint-Étienne', 'Lille', 'Evian', 'Montpellier', 'Marseille', 'Toulouse', 'Lyon']
      : ajaccio ? ['AC Ajaccio', 'Marseille', 'Sochaux', 'Rennes']
      : bastia ? ['Saint-Étienne', 'Marseille', 'Bastia', 'Bordeaux', 'Evian', 'Lyon', 'Guingamp', 'Rennes']
      : evian ? ['Lille', 'Evian', 'Montpellier', 'Lyon', 'PSG', 'Monaco']
      : nantes ? ['PSG', 'Nice', 'Bastia', 'GFC Ajaccio', 'Angers', 'Nantes']
      : monaco ? ['PSG', 'Metz', 'Bastia', 'Saint-Étienne', 'Caen', 'Nantes']
      : ['PSG', 'Dijon', 'Lille', 'Toulouse', 'Rennes'];
    for (const [i, club] of clubs.entries()) {
      await debut([320, 328, 390, 1080, clubs.length === 5 ? 390 : 320, 390, 328, 1080, 390, 320, 328, 1080][i], leMans ? 2003 : istres ? 2004 : frozen ? 2005 : toulouse ? 2006 : lens ? 2007 : girondins ? 2008 : om ? 2009 : lille ? 2010 : montpellier ? 2011 : ajaccio ? 2012 : bastia ? 2013 : evian ? 2014 : nantes ? 2015 : monaco ? 2016 : 2017, club, !leMans && !istres && i === 1 ? 13 : 16);
    }
  } else if (dijon) {
    await debut(320, 2018, 'PSG', 16);
    await debut(328, 2018, 'Dijon', 13);
    await debut(390, 2018, 'Rennes', 16);
    await debut(1080, 2018, 'Toulouse', 16);
  } else if (nice) {
    await debut(320, 2025, 'PSG', 16);
    await debut(328, 2025, 'Nantes', 13);
    await debut(390, 2025, 'Brest', 16);
    await debut(1080, 2025, 'Lens', 16);
  } else if (reims) {
    await debut(320, 2024, 'PSG', 16);
    await debut(328, 2024, 'Nantes', 13);
    await debut(390, 2024, 'Monaco', 16);
    await debut(1080, 2024, 'Nantes', 16);
  } else if (smaller) {
    await debut(320, 2023, 'Montpellier', 16);
    await debut(328, 2023, 'Clermont', 13);
    await debut(390, 2023, 'Brest', 16);
    await debut(1080, 2023, 'Strasbourg', 16);
  } else if (reduction) {
    await debut(320, 2022, 'Lyon', 16);
    await debut(328, 2022, 'Lorient', 13);
    await debut(390, 2022, 'Toulouse', 16);
    await debut(1080, 2022, 'Nantes', 16);
  } else if (rulings) {
    await debut(320, 2021, 'Nice', 16);
    await debut(328, 2021, 'Lyon', 13);
    await debut(1080, 2021, 'Marseille', 16);
  } else if (frenchDates) {
    await debut(320, 2020, 'PSG', 16);
    await debut(328, 2020, 'Lens', 13);
    await debut(1080, 2020, 'Marseille', 16);
  } else if (access) {
    await debut(320, 2020, 'Rennes', 16);
    await debut(328, 2021, 'Monaco', 13);
    await debut(390, 2024, 'Lille', 16);
    await debut(1080, 2018, 'Lyon', 13);
    await debut(320, 2025, 'Nice', 16);
  } else if (france) {
    await debut(320, 2019, 'Saint-Étienne', 16);
    await debut(328, 2019, 'Brest', 13);
    await debut(390, 2005, 'Nancy', 13);
    await debut(1080, 2014, 'Evian', 16);
    await debut(320, 2025, 'Paris FC', 13);
  } else if (selectItaly) {
    await debut(320, 2025, 'Pisa', 13);
    await debut(390, 2006, 'Torino', 16);
    await debut(320, 2007, 'Juventus', 16);
    await debut(1300, 2017, 'SPAL', 13);
    await debut(328, 2025, 'Hellas Verona', 16);
    await debut(320, 2007, 'Lazio', 13);
    await debut(390, 2024, 'Bologna', 16);
    await debut(320, 2008, 'Sampdoria', 16);
    await debut(328, 2008, 'Roma', 13);
    if (!process.argv.includes('--previous-calendar')) {
      await debut(320, 2009, 'Catania', 16);
      await debut(328, 2015, 'Torino', 16);
      await debut(390, 2018, 'Sampdoria', 13);
    }
  } else if (italy) {
    await debut(320, 2017, null, 16);
    await debut(1300, 2012, null, 16);
  } else {
    await debut(1300, 2014, 'Eibar', 16);
    await debut(320, 2018, 'Huesca', 13);
  }
} finally { await browser.close(); }
