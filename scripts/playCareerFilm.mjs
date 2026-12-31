// Run against a local production preview. Only the isolated Chromium
// contexts created here receive a fixture. No external requests are allowed.
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium } from './lib/playwrightLoader.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.CAREER_PORT || 45904);
const outfile = join(await mkdtemp(join(tmpdir(), 'dukb-film-')), 'profiles.cjs');
await build({
  stdin: { contents: `
    import { NFL_CAREER_SPORT } from '@/lib/nflCareerSport';
    import { NBA_CAREER_SPORT } from '@/lib/nbaCareerSport';
    import { NHL_CAREER_SPORT } from '@/lib/nhlCareerSport';
    import { MLB_CAREER_SPORT } from '@/lib/mlbCareerSport';
    import { defaultAppearance } from '@/lib/soccerCareerAppearance';
    import { changeUsCareerDevelopment, usCareerDevelopmentView } from '@/lib/usCareerDevelopment';
    import { filmPlays } from '@/lib/usCareerFilm';
    import { filmBook } from '@/lib/filmRoom/plays';
    import { keyedRng } from '@/lib/keyedRng';
    export const profiles = [NFL_CAREER_SPORT, NBA_CAREER_SPORT, NHL_CAREER_SPORT, MLB_CAREER_SPORT].map((sport, index) => {
      const pos = ['QB', 'PG', 'G', 'SP'][index], random = keyedRng('film-room-' + sport.slug);
      let c = sport.startCareer('Taylor River', pos, sport.create.archetypes[pos][0], random, defaultAppearance(), 'now');
      Object.assign(c, { ovr: 76, pot: 93, health: 99, contractYears: 3 });
      sport.assignRole(c, 75, random);
      sport.draftNightInbox(c);
      const year = c.year;
      // The guard starts with a partial older session so one missed
      // read still reaches the six distinct reads required for the trait.
      if (index === 1) {
        c.year = year - 2;
        c = changeUsCareerDevelopment(c, sport.slug, { type: 'read', step: 0, year: c.year, play: filmPlays(sport.slug, pos, c.year)[0], answer: 0 });
      }
      c.year = year - 1;
      filmPlays(sport.slug, pos, c.year).forEach((play, step) => {
        c = changeUsCareerDevelopment(c, sport.slug, { type: 'read', step, year: c.year, play, answer: 0 });
      });
      c.year = year;
      const book = filmBook(sport.slug, pos);
      const clips = filmPlays(sport.slug, pos, year).map(n => book[n]);
      return { slug: sport.slug, key: sport.saveKey, year, clips, branch: usCareerDevelopmentView(c, sport.slug).branches[0].title,
        save: { c, phase: 'season', teamQuality: 75, coach: null } };
    });
  `, resolveDir: process.cwd() },
  platform: 'node', bundle: true, format: 'cjs', outfile,
});
const { profiles } = createRequire(import.meta.url)(outfile);
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  for (const [i, { slug, key, year, clips, save, branch }] of profiles.entries()) {
    const width = [320, 390, 768, 1366][i];
    const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: i < 2, serviceWorkers: 'block' });
    await context.route('**/*', r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    await page.addInitScript(({ key, save }) => {
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem('rules-gate-seen:' + location.pathname, '1');
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
    }, { key, save });
    page.setDefaultTimeout(15000);
    const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)).c, key);
    const activate = async control => {
      if (i < 2) await control.tap();
      else { await control.focus(); await control.press('Enter'); }
    };
    const room = page.getByRole('region', { name: 'Film room session' });
    const open = async () => {
      await activate(page.getByRole('button', { name: /Film room/i })).catch(async err => {
        console.error(errors, (await page.locator('body').innerText()).slice(0, 1600));
        throw err;
      });
      await room.waitFor();
    };
    const check = async state => {
      assert.ok(await room.evaluate(el => el.scrollWidth <= el.clientWidth + 1), slug + ' overflow at ' + state);
      if (process.env.FILM_SHOTS) await room.screenshot({ path: process.env.FILM_SHOTS + '/' + slug + '-' + state + '.png' });
    };
    await page.goto(origin + '/' + slug + '-my-career', { waitUntil: 'domcontentloaded' });
    await open();
    assert.deepEqual((await read()).development, save.c.development);
    await check('prompt');
    for (const [step, clip] of clips.entries()) {
      await room.getByRole('heading', { name: clip[0], exact: true }).waitFor();
      const miss = i === 1 && step === 0;
      await activate(room.getByRole('button', { name: clip[miss ? 3 : 2], exact: true }));
      await room.getByText(miss ? 'Missed read' : 'Correct read', { exact: true }).first().waitFor();
      await room.getByText(clip[5], { exact: true }).first().waitFor();
      const current = await read();
      assert.equal(current.development.points, step < 2 ? 2 : 3);
      const answers = current.development.film.sessions.at(-1).answers;
      assert.equal(answers.length, step + 1);
      assert.equal(answers[step], miss ? 1 : 0);
      if (step === 0) {
        await page.reload({ waitUntil: 'domcontentloaded' });
        await open();
        assert.deepEqual((await read()).development, current.development);
        assert.equal(await room.getByRole('group', { name: 'Choose a play' }).count(), 0);
      }
      if (step !== 2) await activate(room.getByRole('button', { name: 'Next read' }));
    }
    await activate(room.getByRole('button', { name: branch }));
    assert.equal((await read()).development.film.focus, 'primary');
    await check('mastery');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await open();
    assert.equal(await room.getByRole('button', { name: branch }).getAttribute('aria-pressed'), 'true');
    assert.equal((await read()).development.points, 3);
    await activate(page.getByRole('button', { name: /^Player development/ }));
    await page.getByText('Anticipation active').waitFor();
    await activate(page.getByRole('button', { name: 'Play the ' + year + ' season', exact: true }));
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).c.seasons.length === 1, key);
    const final = await read();
    assert.equal(final.development.points, 4);
    assert.ok(final.development.last.notes.some(note => note.includes('Anticipation')));
    assert.deepEqual(errors, []);
    console.log('PASS', slug, width, 'three reads, resume, mastery, skill assignment and season settlement');
    await context.close();
  }
} finally {
  await browser.close();
}
