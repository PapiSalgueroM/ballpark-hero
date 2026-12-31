// Point PORT at a local build. Browser traffic stays on loopback.
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { phone } from './soccerCareerGermanEntryBrowser.mjs';
import assert from 'node:assert/strict';
import { game, saves, clubs, act, view, seed, signed, closeLeague, datedMadrid, nextCopa, completeLeague } from './soccerCareerSpanishFixture.mjs';

function sample(year, draw, second = 'commit', field = 0) {
  const clock = Date.now, random = Math.random;
  try {
    Date.now = () => 1800000000000;
    const player = signed(year);
    const calendar = field === 3;
    if (field) player.historicalCopaDraw = calendar ? 2 : field;
    if (calendar) player.historicalCopaCalendar = 1;
    seed(draw);
    const opening = game.advanceProSeason(player, clubs, true, false, false, true);
    let day = calendar ? nextCopa(opening) : closeLeague(player, draw);
    if (calendar) for (let i = 0; i < 4; i++) {
      const fixture = view(day).copa.next.fixture;
      day = act(day, clubs, { kind: 'copa-sim', fixture });
      day = nextCopa(act(day, clubs, { kind: 'copa-continue', fixture }));
    }
    assert.ok(day);
    const offer = game.domesticFinalView(day, clubs);
    assert.equal(offer.kind, 'offer');
    const fixture = offer.fixture;
    let s = act(day, clubs, { kind: 'cup-start', fixture });
    const stops = [];
    for (let i = 0; i < 6; i++) {
      const v = game.domesticFinalView(s, clubs);
      if (v.match.stop) s = act(s, clubs, { kind: 'cup-call', id: v.match.stop.id, choice: i === 1 ? second : 'commit' });
      else if (v.extraNeeded) s = act(s, clubs, { kind: 'cup-extra', fixture });
      else if (v.duel && !v.aim) s = act(s, clubs, { kind: 'cup-kick', fixture, aim: 'left' });
      else break;
      stops.push(s.pendingPlayedLeague.cupLive.game);
    }
    let career = act(s, clubs, { kind: 'cup-confirm', fixture });
    if (calendar) {
      const review = view(career).copa;
      assert.equal(review.review, true);
      const league = act(career, clubs, { kind: 'copa-continue', fixture: review.done.at(-1).fixture });
      career = act(completeLeague(league), clubs, { kind: 'finish' });
    }
    const row = career.seasons.at(-1);
    assert.ok(game.readDomesticFinal(row));
    assert.equal(career.phone.world.cups['La Liga'], row.domesticCup ? row.club : offer.copa.opponent);
    return { opening, day, offer, stops, row };
  } finally { Date.now = clock; Math.random = random; }
}

// Change only the second call in Madrid's 2010 final. Check that a cup
// and a goal can swing without rewriting the league or the previous ties.
const commit = sample(2010, 1388345450);
const support = sample(2010, 1388345450, 'support');
assert.deepEqual(commit.stops[0], support.stops[0]);
assert.deepEqual(commit.row.playedLeague, support.row.playedLeague);
assert.deepEqual(commit.row.cupRun.copa, support.row.cupRun.copa);
assert.deepEqual(commit.row.cupRun.stages.slice(0, 3), support.row.cupRun.stages.slice(0, 3));
assert.equal(commit.row.goals, support.row.goals + 1);
assert.equal(commit.row.domesticCup, true);
assert.equal(support.row.domesticCup, false);
assert.deepEqual([commit, support].map(({ row }) => [row.cupRun.final.for, row.cupRun.final.against]), [[2, 1], [1, 2]]);

const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
  ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  const calendar = process.argv.includes('--calendar');
  const recent = calendar || process.argv.includes('--recent');
  const field = calendar ? 3 : recent ? 2 : process.argv.includes('--draw') ? 1 : 0;
  const cases = calendar ? [
    [2019, 11424, 320, 'Real Sociedad', 'Mirandés · Tier 2'],
    [2023, 11427, 328, 'Barcelona', 'Unionistas · Tier 3'],
    [2025, 11427, 390, 'Barcelona', 'Albacete · Tier 2'],
  ] : recent ? [
    [2019, 11432, 328, 'Barcelona', 'Mirandés · Tier 2'],
    [2022, 11438, 390, 'Atletico Madrid', 'Ceuta · Tier 3'],
    [2023, 11431, 328, 'Valencia', 'Unionistas · Tier 3'],
    [2024, 11424, 320, 'Barcelona', 'Pontevedra · Tier 4'],
    [2025, 11428, 390, 'Osasuna', 'Albacete · Tier 2'],
  ] : field ? [[2020, 11424, 328], [2021, 11434, 320]]
    : [[2005, 1388345444, 320], [2019, 1388345438, 328], [2020, 1388345447, 320], [2021, 1388345447, 390]];
  for (const [year, draw, width, opponent, visitor] of cases) {
    const { opening, day, offer, stops, row } = sample(year, draw, 'commit', field);
    if (field) {
      assert.equal(offer.copa.opponent, recent ? opponent : year === 2020 ? 'Girona' : 'Athletic Bilbao');
      if (year === 2020 && draw === 11424) {
        const quarter = row.cupRun.copa.games.slice(8, 12).find(game => game.a === 'Real Betis');
        assert.equal(quarter.b, 'Girona');
      }
      assert.equal(row.cupRun.copa.v, 2);
    }
    const label = 'copa-' + year + '-' + (field ? draw + '-' : '') + engine.name();
    if (calendar) {
      let tie = nextCopa(datedMadrid(year, draw));
      for (let i = 0; i < 3; i++) {
        const fixture = view(tie).copa.next.fixture;
        const reviewed = act(tie, clubs, { kind: 'copa-sim', fixture });
        tie = nextCopa(act(reviewed, clubs, { kind: 'copa-continue', fixture }));
      }
      const second = await phone(browser, saves, tie, width, label);
      try {
        await second.resume();
        const match = second.page.locator('[data-copa-match="ready"]');
        await second.show(match);
        const ready = view(tie).copa.next;
        assert.ok((await match.innerText()).includes('First leg · ' + ready.firstLeg));
        assert.equal(await match.locator('[data-copa-score]').count(), 0);
        await second.photo('return');
        await second.tap(second.page.getByRole('button', { name: 'Sim cup match' }));
        const result = second.page.locator('[data-copa-match="result"]');
        await result.waitFor();
        await second.resume();
        const text = await result.innerText();
        const expected = view(day).copa.done.at(-1);
        assert.ok(text.includes(expected.aggregate + ' on aggregate'));
        assert.equal(await result.locator('[data-copa-score]').innerText(), expected.score);
        await second.photo('aggregate');
        await second.tap(second.page.getByRole('button', { name: 'Back to La Liga' }));
        await second.show(second.page.locator('[data-copa-trail] summary'));
        assert.deepEqual(second.errors, []);
      } finally { await second.context.close(); }
    }
    const first = await phone(browser, saves, opening, width, label);
    try {
      await first.resume();
      const date = view(opening).nextOwn.date;
      await first.show(first.page.locator('time[datetime="' + date + '"]').first());
      await first.photo('opening');
      await first.tap(first.page.getByRole('button', { name: 'Play 90 minutes', exact: true }));
      await first.page.locator('[data-soccer-played-league="live"]').waitFor();
      await first.resume();
      await first.page.locator('[data-soccer-played-league="live"]').waitFor();
      assert.equal(view(await first.read()).live.fixture, view(opening).nextOwn.id);
      assert.deepEqual(first.errors, []);
    } finally { await first.context.close(); }
    const { context, page, read, resume, show, tap, photo, key, errors } = await phone(browser, saves, day, width, label);
    const button = name => page.getByRole('button', { name, exact: true });
    const checkShots = async minute => {
      const panel = page.locator('[data-final-attempts]');
      await show(panel);
      const events = game.simulateDomesticFinal(row.playedDomesticFinal).result.game.shots.filter(s => s[0] <= minute);
      const byTeam = [0, 1].map(team => {
        const shots = events.filter(s => s[1] === team);
        const onTarget = shots.filter(s => s[2] === 'save' || s[2] === 'goal');
        const stops = events.filter(s => s[1] !== team && s[2] === 'save');
        return [shots.length, onTarget.length, stops.length];
      });
      assert.deepEqual((await panel.locator('strong').allTextContents()).map(Number),
        [0, 1, 2].flatMap(i => [byTeam[0][i], byTeam[1][i]]));
    };
    const speed = async () => {
      await tap(button('Match speed 1×'));
      await tap(button('Match speed 2×'));
    };
    let i = 0;
    const check = async () => {
      const expected = stops[i++];
      await page.waitForFunction(({ key, expected }) => {
        const f = JSON.parse(localStorage.getItem(key))?.pendingPlayedLeague?.cupLive?.game;
        return f && f.calls.length === expected.calls.length && f.extra === expected.extra && f.aim === expected.aim;
      }, { key, expected });
      assert.deepEqual((await read()).pendingPlayedLeague.cupLive.game, expected);
    };
    const call = async () => {
      await tap(page.locator('[data-live-call="commit"]'));
      await check();
    };
    try {
      await resume();
      const banner = page.locator(calendar ? '[data-copa-match="ready"]' : '[data-copa-offer]');
      await show(banner);
      for (const field of [offer.copa.date, offer.copa.opponent]) assert.ok((await banner.innerText()).includes(field));
      await photo('offer');
      await tap(button('Play the Copa del Rey final'));
      await speed();
      await call();
      const next = button('Start second half');
      await next.waitFor();
      await checkShots(45);
      await resume();
      assert.deepEqual((await read()).pendingPlayedLeague.cupLive.game, stops[0]);
      await tap(next);
      await speed();
      await call();
      const f = row.cupRun.final;
      if (row.playedDomesticFinal.extra) {
        await tap(button('Play extra time'));
        await check();
        await speed();
        const minute = game.simulateDomesticFinal(stops[i - 1]).view.match.stop.minute;
        if (minute > 105) await tap(next);
        await call();
        if (minute <= 105) await tap(next);
      }
      if (row.playedDomesticFinal.aim) {
        await tap(page.locator('[data-final-shootout]').getByRole('button', { name: 'Left' }));
        await check();
        await resume();
        await button('Confirm result').waitFor();
        await photo('shootout');
      }
      assert.equal(i, stops.length);
      await button('Confirm result').waitFor();
      await checkShots(row.playedDomesticFinal.extra ? 120 : 90);
      await tap(button('Confirm result'));
      if (calendar) {
        const result = page.locator('[data-copa-match="result"]');
        await result.waitFor();
        await resume();
        assert.equal(await result.locator('[data-copa-score]').innerText(), f.for + '-' + f.against);
        assert.equal(view(await read()).roundsPlayed, view(day).roundsPlayed);
        await photo('cup-result');
        await tap(button(year === 2019 ? 'Back to season review' : 'Back to La Liga'));
        const trail = page.locator('[data-copa-trail] summary');
        await show(trail);
        assert.ok((await trail.innerText()).includes(row.domesticCup ? 'Cup winners' : 'Runners-up'));
        const league = await read();
        assert.deepEqual(league.pendingPlayedLeague.copa.final, row.playedDomesticFinal);
        // Fast forward only league turns. Reopen the same slot for its last confirmation.
        const finish = completeLeague(league);
        assert.deepEqual(finish.pendingPlayedLeague.ledger, row.playedLeague);
        await page.evaluate(({ key, save }) => localStorage.setItem(key, save),
          { key, save: saves.serializeSoccerCareerSave(finish, 1) });
        await resume();
        await tap(button('Finish season'));
      }
      await page.waitForFunction(key => !JSON.parse(localStorage.getItem(key)).pendingPlayedLeague, key);
      const closed = await read();
      const saved = closed.seasons.at(-1);
      assert.deepEqual(saved.playedDomesticFinal, row.playedDomesticFinal);
      assert.deepEqual(saved.cupRun, row.cupRun);
      assert.deepEqual(saved.playedLeague, row.playedLeague);
      assert.equal(closed.phone.world.cups['La Liga'], row.domesticCup ? row.club : offer.copa.opponent);
      for (const index of field ? [0, 1, 2, 3] : [2, 3]) {
        await resume();
        await tap(page.getByRole('button', { name: /Season replays/i }));
        await tap(page.locator('[data-replay-row]').first());
        await tap(page.locator('[data-centre-competition="domestic"]').first());
        const detail = page.getByRole('dialog', { name: 'Copa del Rey', exact: true });
        if (index === 3) {
          const block = detail.getByRole('region', { name: 'Club cup stats' });
          const totals = game.recordedCupTotals(saved);
          assert.ok(totals?.games);
          await show(block);
          assert.equal(await block.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
          assert.deepEqual((await block.locator('dd').allTextContents()).map(Number),
            [totals.shots, totals.onTarget, totals.goals, totals.saves]);
          assert.ok((await block.innerText()).includes('From ' + totals.games + ' recorded'));
          await photo('club-totals');
        }
        if (field && index === 0) {
          const bracket = detail.locator('[data-copa-bracket]');
          await tap(bracket.locator('summary'));
          const games = bracket.locator('[data-copa-game]');
          assert.equal(await games.count(), 15);
          if (calendar) assert.deepEqual(await bracket.locator('time').evaluateAll(nodes => nodes.map(el => el.dateTime).sort()),
            game.copaCalendar(saved.cupRun.copa, saved.club, opponent).map(d => d.date).sort());
          const words = await bracket.innerText();
          assert.ok(words.includes(year === 2020 ? 'Alcoyano’s spot' : 'real last 16'));
          assert.ok(words.includes(recent ? visitor : year === 2020 ? 'Navalcarnero · Tier 3' : 'Atlético Baleares · Tier 3'));
          await show(games.first());
          await photo('draw');
          await show(games.last());
          assert.ok((await games.last().innerText()).includes(offer.copa.opponent));
          assert.equal(await bracket.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
          await tap(bracket.locator('summary'));
        }
        await tap(detail.locator('[data-centre-cup-open="' + index + '"]'));
        await tap(detail.getByRole('button', { name: 'Replay cup tie' }));
        const replay = detail.getByRole('region', { name: 'Cup replay' });
        await tap(replay.getByRole('button', { name: 'Skip to end' }));
        await replay.getByText('Replay complete', { exact: true }).waitFor();
        const score = index === 3 ? f : index === 0
          ? { ...saved.cupRun.stages[0], ...saved.cupRun.opening } : saved.cupRun.stages[index];
        assert.equal(await replay.locator('strong').innerText(), score.pensFor !== undefined
          ? score.pensFor + '-' + score.pensAgainst : score.for + '-' + score.against);
        await show(replay);
        await photo('replay-' + index);
        assert.deepEqual((await read()).seasons.at(-1), saved);
      }
      assert.deepEqual(errors, []);
      console.log(label, offer.copa.opponent, row.domesticCup, i, 'saved stops, replays complete', field ? 4 : 2);
    } catch (error) {
      await photo('failed');
      console.error(label, errors.slice(0, 2), 'stop', i, (await page.locator('body').innerText()).slice(0, 600));
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
