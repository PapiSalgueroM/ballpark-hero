// Follow real club offers and national team decisions. Never infer an
// appearance from the event text or from the number of trophies won.
import assert from 'node:assert/strict';
import { game, clubs, seed, saves } from './soccerCareerSpanishFixture.mjs';

const eras = [2005, 2010, 2015, 2020, 2026];
const nations = ['Brazil', 'England', 'Scotland', 'Japan', 'Norway', 'Argentina', 'USA', 'Mexico', 'Portugal', 'France'];
const stories = new Map();
const samples = new Map();
const device = process.argv.includes('--browser');
const watch = process.argv.includes('--provisional') ? await import('./soccerProvisionalDevices.mjs') : null;
let seasons = 0, reads = 0, careers = 0, appearances = 0;
function restore(state) {
  const read = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(state, 1));
  assert.ok(saves.isSoccerCareerSave(read));
  reads++;
  return game.repairCareer(read);
}

function totals(state) {
  const { caps, goals, assists } = state.intStats;
  const sum = key => state.seasons.reduce((v, row) => v + (row[key] ?? 0), 0);
  assert.deepEqual({ caps, goals, assists }, {
    caps: sum('intApps'), goals: sum('intGoals'), assists: sum('intAssists'),
  }, [state.playerName, state.nationality, state.age, state.phase].join(' '));
  return [caps, goals, assists];
}

function step(s) {
  switch (s.phase) {
    case 'youth': return game.advanceYouthYear(s, clubs);
    case 'contract_offer': {
      const offer = s.pendingOffers.toSorted((a, b) => a.club.tier - b.club.tier)[0];
      assert.ok(offer);
      return game.acceptOffer(s, offer);
    }
    case 'playing': return game.advanceProSeason(s, clubs);
    case 'rehab_choice': return game.applyRehabChoice(s, 1);
    case 'newspaper': return game.dismissNewspaper(s);
    case 'season_summary': return game.dismissSummary(s, clubs);
    case 'international_debut': return game.dismissDebut(s, clubs);
    case 'world_cup': return s.pendingTournament?.myResult === 'Winner'
      ? game.applyWorldCupSpeech(s, 'for_the_country', clubs) : game.dismissWorldCup(s, clubs);
    case 'rivalry_event': return game.dismissRivalryEvent(s, clubs);
    case 'ballon_dor': return game.dismissBallonDor(s, clubs);
    case 'moral_dilemma': return game.dismissMoralDilemma(s, clubs);
    case 'social_media_action': return game.dismissSocialMediaPhase(s, clubs);
    case 'retirement_suggestion': return game.acceptRetirementSuggestion(s);
    case 'random_events': {
      const id = s.pendingEvents[0].id;
      const previous = totals(s);
      if (id === 19 || (id >= 450 && id <= 456)) {
        stories.set(id, (stories.get(id) ?? 0) + 1);
        s = restore(s);
        if (device) {
          if (!samples.has(id)) samples.set(id, restore(s));
          if (!samples.has(456) && s.intStats.caps && s.overall >= 78 && s.age <= 36) {
            samples.set(456, game.retireFromInternational(restore(s)));
          }
        }
        if (id === 19) {
          assert.equal(s.lastTournament.kind, 'World Cup');
          assert.equal(s.lastTournament.nation, s.nationality);
          assert.equal(s.lastTournament.squad.called, false);
          assert.equal(s.seasons.at(-1).tournamentResult, 'Not Selected');
        }
      }
      const after = game.applyEventChoice(s, 0, clubs);
      assert.deepEqual(totals(after), previous, 'Stats changed on card ' + id);
      return after;
    }
    case 'contract_expiring': return game.signExtension(s);
    case 'transfer_window': return game.stayAtClub(s);
    default: throw Error('Unexpected phase ' + s.phase);
  }
}

for (const year of eras) {
  for (const [index, nation] of nations.entries()) {
    seed(year * 100 + index);
    const stats = { pace: 70, shooting: 70, passing: 70, dribbling: 70, defending: 70, physical: 70, reflexes: 70 };
    const era = year < 2010 ? '2000s' : year < 2020 ? '2010s' : '2020s';
    let s = game.initCareer('Ledger ' + year + ' ' + index, nation, ['ST', 'CM', 'GK', 'CB', 'RW'][index % 5],
      era, stats, 70, year - 2, clubs, null, [82, 94, 86, 78, 90][index % 5]);
    for (let i = 0; !s.retired && i < 500; i++) {
      const before = s;
      s = step(s);
      if (watch && before.phase === 'season_summary') watch.selection(year, before, s);
      if (s.phase === 'season_summary') {
        const line = totals(s);
        s = restore(s);
        assert.deepEqual(totals(s), line);
      }
    }
    assert.ok(s.retired && s.seasons.length > 5);
    appearances += totals(restore(s))[0];
    seasons += s.seasons.filter(row => row.type === 'playing').length;
    careers++;
  }
  console.log('CAREERS', year, careers, seasons, appearances, reads, JSON.stringify(Object.fromEntries(stories)));
}
assert.equal(careers, 50);
if (device) {
  const retired = samples.get(456);
  assert.ok(retired);
  const offer = game.getAllEvents(retired).find(card => card.id === 456);
  assert.ok(offer, 'Expected an eligible veteran for the comeback check');
  samples.set(456, restore({ ...retired, pendingEvents: [offer, ...retired.pendingEvents] }));
}
assert.ok(appearances > 0 && reads > 500);

// Capture the actual first occurrence of each story, including its slot
// in the decision queue. Only the coach's retirement invitation is staged.
async function devices() {
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const { phone } = await import('./soccerCareerGermanEntryBrowser.mjs');
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = await engine.launch(engine === webkit ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    for (const [id, width, answer] of [[19, 320, 0], [450, 328, 1], [454, 375, 2], [455, 390, 0], [456, 320, 0]]) {
      const state = samples.get(id);
      assert.ok(state);
      const prompt = state.pendingEvents[0];
      const label = prompt.choices[answer].label;
      if (id !== 19) {
        prompt.choices[answer].consequence = 'Caps +7';
        prompt.choices[answer].label = 'Old invitation';
      }
      const { page, context, resume, show, photo, tap, read, errors } =
        await phone(browser, saves, state, width, 'national-' + id);
      try {
        await resume();
        if (state.chanceWheel && !state.chanceWheel.seen) {
          // A previous decision can still have a stored result on this save.
          // Reveal it through the UI before trying to answer the next card.
          const dialog = page.locator('[data-career-chance-wheel]');
          await tap(dialog.locator('[data-wheel-skip]'));
          await tap(dialog.locator('[data-wheel-continue]'));
          await dialog.waitFor({ state: 'hidden' });
          assert.deepEqual((await read()).chanceWheel, { ...state.chanceWheel, seen: true });
          console.log('REVEALED prior result', id);
        }
        const heading = page.getByRole('heading', { name: prompt.title, exact: true });
        await heading.waitFor();
        const button = page.getByRole('button', { name: new RegExp(label) });
        await show(button);
        assert.doesNotMatch(await page.locator('body').innerText(), /Caps \+[17]|Old invitation/);
        await photo('answer');
        await tap(button);
        await heading.waitFor({ state: 'hidden' });
        const next = await read();
        assert.deepEqual(totals(next), totals(state));
        assert.notEqual(next.pendingEvents[0]?.id, id);
        if (id === 456) assert.equal(next.intStats.isRetired, false);
        await resume();
        const held = await read();
        assert.deepEqual(totals(held), totals(state));
        assert.deepEqual(held.intStats, next.intStats);
        assert.notEqual(held.pendingEvents[0]?.id, id);
        assert.deepEqual(errors, []);
        console.log('STORY', id, width, next.intStats.caps, label);
      } catch (error) {
        await photo('error').catch(() => {});
        console.error((await page.locator('body').innerText()).slice(0, 550));
        throw error;
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}

if (device) await devices();
if (watch) await watch.finish(saves);
