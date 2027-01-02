// TZ=UTC node scripts/qa/clubManagerCareerContinuity.mjs --live-cup [--browser] [--webkit]
import assert from 'node:assert/strict';
import { historicalRules } from './clubManagerEraContinuity.mjs';

export function checkLiveCup({ game, storage, reopen, hash }) {
  const { cm } = game;
  const options = { ...historicalRules, historicalEnglishPyramid: 1, historicalEfl: 1, academyNameRules: 1,
    openingEnglishSeed: 143, playerDestinations: 1, deadlineHistory: 1, exactSaleBalance: 1, exactTransferCosts: 1 };
  const field = cm.openingEnglishField('era2020', 1);
  const record = { reloads: 0, peakChars: 0, goals: 0, matches: 0, coventry: 0 };
  const shapes = new Set();
  let browserSave;
  const saved = state => {
    const stamp = s => hash([s.live, s.week, s.calendar, s.cupBracket, s.domesticCupScorers, s.table, s.resultLog]);
    const before = stamp(state);
    const loaded = reopen(state, record);
    assert.equal(stamp(loaded), before, 'Cup state changed across save');
    return loaded;
  };
  for (const run of [0, 1, 2, 3, 4, 5, 224, 430, 'revised']) {
    const revised = run === 'revised';
    const seed = revised ? 3 : run;
    const club = [...field.leagueTwo2020, ...field.leagueOne2020][seed % 48];
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('FA|' + seed);
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    const start = cm.startCareer(club, 'era2020', undefined, undefined, undefined, undefined,
      revised ? { ...options, roster2020: 1, faCupClock: 1 } : options);
    let s = saved(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...start, worldRatingSeason: start.season })));
    while (s.week < 20 && s.calendar[s.week]?.type !== 'cup') {
      const move = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!move.blocked && move.state.week > s.week && !move.state.sacked);
      s = move.state;
    }
    assert.equal(s.calendar[s.week]?.type, 'cup');
    s = saved(s);
    const raw = storage.get(cm.SAVE_KEY);
    const first = cm.playNextEntry(s);
    assert.equal(first.kind, 'halftime');
    const open = first.state.live;
    const half = saved(cm.markLiveMinute(first.state, 45, open.added.h1));
    const live = half.live;
    const xi = live.oppXi;
    assert.equal(xi.length, 11);
    const sheet = [...xi, ...live.oppBench];
    const roster = cm.oppRosterFor(s, live.opponent);
    assert.equal(new Set(sheet.map(p => p.n)).size, sheet.length);
    for (const player of sheet) {
      const original = roster.find(p => p.n === player.n);
      assert.ok(original && original.r === player.r && original.p === player.p && !!original.g === !!player.g, player.n);
    }
    const index = live.oppFormationIndex;
    const formation = cm.FORMATIONS[index];
    shapes.add(formation.name);
    const cover = formation.slots.flatMap((slot, i) => slot.allowed.includes(xi[i].p)
      ? [] : [xi[i].p + ' at ' + slot.label]);
    if (revised) {
      assert.equal(live.opponent, 'Sheffield United');
      assert.equal(half.roster2020, 1);
      assert.equal(roster.length, 25);
      assert.equal(roster.filter(p => p.p === 'CB').length, 5);
      const centre = xi.filter((p, i) => formation.slots[i].label === 'CB');
      assert.deepEqual(centre.map(p => p.n).sort(), ['Chris Basham', 'John Egan']);
      assert.ok(centre.every(p => p.p === 'CB' && !p.g));
    } else if (seed === 3) {
      // The 14-man historical roster has no centre-backs. Keep the actual
      // out-of-position defenders, midfielders and forwards in their lines.
      assert.equal(live.opponent, 'Sheffield United');
      assert.equal(roster.length, 14);
      assert.ok(roster.every(p => p.p !== 'CB'));
      assert.deepEqual(cover, ['LB at CB', 'RB at CB', 'RB at CB', 'CDM at RM', 'CM at LM', 'ST at RW', 'ST at LW']);
    } else assert.deepEqual(cover, [], live.opponent);
    if (seed === 224 || seed === 430) {
      assert.equal(live.opponent, 'Coventry City');
      assert.equal(formation.name, '4-4-2');
      record.coventry++;
      if (seed === 224) browserSave = { raw, fixture: { xi, index, name: formation.name,
        club: live.opponent, roles: formation.slots.map(p => p.label) } };
    }
    const second = saved(cm.markLiveMinute(cm.startSecondHalf(half), 63));
    assert.equal(second.live.minute, 63);
    assert.deepEqual(second.live.oppXi, xi);
    assert.deepEqual(second.cupBracket, s.cupBracket);
    assert.deepEqual(second.resultLog, s.resultLog);
    const { state, report } = cm.resumeMatch(second, true);
    assert.equal(report.competition, 'cup');
    const end = saved(state);
    const result = checkResult(half, end);
    assert.deepEqual(report.detail.oppXi, xi);
    assert.equal(report.detail.oppFormationIndex, index);
    assert.equal(report.won, result.winner === club);
    for (const [team, goals, lines, side] of [
      [club, result.mine, report.myScorers, 'me'], [live.opponent, result.theirs, report.oppScorers, 'opp'],
    ]) {
      assert.equal(lines.length, goals);
      assert.equal(team === report.home ? report.homeGoals : report.awayGoals, goals);
      for (const goal of lines) {
        if (goal.og) continue;
        assert.ok(report.detail.timeline.some(e => e.kind === 'goal' && e.side === side && e.minute === goal.minute && e.text.includes(goal.name)), goal.name);
        assert.ok(end.domesticCupScorers.players.some(p => p[1] === goal.name && p[2] === team &&
          p[3] === lines.filter(g => !g.og && g.name === goal.name).length), goal.name);
      }
      record.goals += goals;
    }
    const next = cm.playNextEntry(end, { skipHalftime: true });
    assert.equal(next.report.competition, 'league');
    const after = saved(next.state);
    assert.equal(after.week, end.week + 1);
    assert.deepEqual(after.cupBracket, end.cupBracket);
    assert.deepEqual(after.domesticCupScorers, end.domesticCupScorers);
    record.matches++;
  }
  assert.ok(shapes.size >= 5);
  console.log('Live cup', JSON.stringify({ ...record, shapes: [...shapes] }));
  Object.assign(browserSave.fixture, checkFaClock({ game, storage, reopen, hash }, options, browserSave));
  checkCupRun({ game, storage, reopen, hash }, options);
  return browserSave;
}

// Use the same Fleetwood start all the way to two outcomes of the same final.
// Each seed selects a match on the regular engine. Nothing edits the draw,
// host, score or player attributes. Replay with the same coaching decisions.
function checkCupRun({ game, storage, reopen, hash }, options) {
  const { cm } = game;
  const log = { reloads: 0, peakChars: 0, matches: 0, shootouts: 0 };
  const rounds = ['R16', 'QF', 'SF', 'F'];
  const seeds = [24, 6, 146, 21];
  const saved = s => {
    const stamp = v => hash([v.live, v.week, v.cupRound, v.cupExit, v.cupBracket, v.cupDraw, v.resultLog,
      v.table, v.domesticCupScorers, v.trophies, v.faCupClock]);
    const before = stamp(s);
    const after = reopen(s, log);
    assert.equal(stamp(after), before);
    return after;
  };
  for (const winFinal of [true, false]) {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('FA|224');
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    const start = cm.startCareer('Fleetwood Town', 'era2020', undefined, undefined, undefined, undefined,
      { ...options, faCupClock: 1 });
    let s = saved(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...start, worldRatingSeason: start.season })));
    for (const [i, round] of rounds.entries()) {
      while (s.calendar[s.week]?.type !== 'cup') {
        const next = cm.playNextEntry(s, { skipHalftime: true });
        assert.ok(!next.blocked && !next.state.sacked && next.state.week > s.week);
        s = next.state;
      }
      assert.equal(s.cupRound, round);
      const entry = s.calendar[s.week];
      assert.equal(entry.cupRound, round);
      const drawn = s.cupBracket.find(t => t.round === round && t.mine);
      const home = i < 2 ? drawn.home === s.clubName : null;
      const fx = cm.fixtureFor(s, entry);
      assert.equal(fx.home, home);
      assert.equal(fx.opponent, drawn.home === s.clubName ? drawn.away : drawn.home);
      const raw = JSON.stringify(s);
      const win = round !== 'F' || winFinal;
      const begin = () => {
        Math.random = game.keyedRng('faRun|' + round + '|' + (win ? seeds[i] : 96));
        return cm.loadCareer(raw);
      };
      const quick = cm.playNextEntry(begin(), { skipHalftime: true, noCoach: true });
      const half = saved(cm.playNextEntry(begin()).state);
      assert.equal(half.live.home, home);
      assert.equal(half.live.opponent, fx.opponent);
      if (round === 'QF' || round === 'SF') {
        // A pre-fix match already in play must keep the old kickoff venue.
        const legacyHome = round === 'SF';
        const live = { ...half.live, home: legacyHome };
        const reopened = cm.loadCareer(JSON.stringify({ ...half, live }));
        assert.equal(cm.fixtureFor(reopened, entry).home, legacyHome);
      }
      const second = saved(cm.markLiveMinute(cm.startSecondHalf(half), 90));
      const due = cm.isExtraTimeDue(second);
      const last = due ? saved(cm.markLiveMinute(cm.startExtraTime(second), 105)) : second;
      const { report, state } = cm.resumeMatch(last);
      const end = saved(state);
      assert.equal(report.won, win);
      assert.equal(report.decidedBy, win ? 'pens' : 'regular');
      assert.equal(report.detail.venue, home === null ? 'neutral' : home ? 'home' : 'away');
      assert.deepEqual(end.table, s.table);
      assert.deepEqual(end.cupBracket, quick.state.cupBracket);
      assert.deepEqual(end.domesticCupScorers, quick.state.domesticCupScorers);
      assert.deepEqual(report.shootout, quick.report.shootout);
      const row = end.resultLog.at(-1);
      const ties = end.cupBracket.filter(t => t.round === round);
      const tie = ties.find(t => t.mine);
      assert.equal(row.home, home);
      assert.equal(row.opp, fx.opponent);
      assert.equal(row.score, tie.home === s.clubName ? tie.homeGoals + '-' + tie.awayGoals : tie.awayGoals + '-' + tie.homeGoals);
      assert.equal(tie.winner, win ? s.clubName : fx.opponent);
      assert.equal(!!tie.aet, due);
      assert.equal(!!tie.pens, report.decidedBy === 'pens');
      assert.equal(ties.length, 8 >> i);
      if (round !== 'F') {
        const next = end.cupBracket.filter(t => t.round === rounds[i + 1]).flatMap(t => [t.home, t.away]);
        assert.deepEqual(next.sort(), ties.map(t => t.winner).sort());
      }
      const ledger = end.domesticCupScorers;
      assert.equal(ledger.nights, i + 1);
      assert.equal(ledger.players.reduce((n, p) => n + p[3], ledger.ownGoals + ledger.unresolved),
        end.cupBracket.reduce((n, t) => n + (t.homeGoals ?? 0) + (t.awayGoals ?? 0), 0));
      log.matches++;
      if (tie.pens) log.shootouts++;
      s = end;
    }
    assert.equal(s.cupRound, winFinal ? 'won' : 'out');
    if (!winFinal) assert.equal(s.cupExit, 'F');
    const after = saved(cm.playNextEntry(s, { skipHalftime: true }).state);
    assert.equal(after.week, s.week + 1);
    assert.deepEqual(after.cupBracket, s.cupBracket);
    assert.deepEqual(after.domesticCupScorers, s.domesticCupScorers);
    assert.equal(after.trophies.filter(t => t.name === 'FA Cup' && t.season === 1).length, Number(winFinal));
  }
  console.log('FA Cup through the final', JSON.stringify(log));
}

function checkFaClock({ game, storage, reopen, hash }, options, legacy) {
  const { cm } = game;
  const log = { reloads: 0, peakChars: 0, aiExtra: 0, aiPens: 0, called: 0, kicks: 0 };
  const saved = s => {
    const stamp = v => hash([v.faCupClock, v.live, v.week, v.cupBracket, v.domesticCupScorers, v.resultLog, v.table]);
    const before = stamp(s);
    const after = reopen(s, log);
    assert.equal(stamp(after), before);
    return after;
  };
  let tick = Date.UTC(2026, 7, 1);
  Date.now = () => tick++;
  Math.random = game.keyedRng('FA|224');
  game.saveFence.release(cm.SAVE_KEY);
  storage.clear();
  const start = cm.startCareer('Fleetwood Town', 'era2020', undefined, undefined, undefined, undefined,
    { ...options, faCupClock: 1 });
  let s = saved(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...start, worldRatingSeason: start.season })));
  for (let n = 0; n < 20 && s.calendar[s.week].type !== 'cup'; n++) {
    s = cm.playNextEntry(s, { skipHalftime: true }).state;
  }
  s = saved(s);
  assert.equal(s.faCupClock, 1);
  assert.equal(s.calendar[s.week].type, 'cup');
  const raw = storage.get(cm.SAVE_KEY);
  const old = cm.loadCareer(legacy.raw);
  assert.equal(old.faCupClock, undefined);
  assert.deepEqual(old.cupBracket, s.cupBracket);
  assert.equal(cm.loadCareer(JSON.stringify({ ...s, faCupClock: 2 })), null);
  Math.random = game.keyedRng('FA-live|2');
  const former = cm.playNextEntry(old, { skipHalftime: true, noCoach: true });
  assert.equal(former.report.decidedBy, 'pens');
  assert.ok(!former.report.detail.et && former.state.cupBracket.every(t => !t.aet));
  let extraSave, penaltySave;
  const decisions = new Set();
  for (const seed of [0, 1, 2, 8, 9, 12, 15, 16, 41]) {
    // The normal sim manager makes his own substitutions. Compare the same
    // decisions on both paths, then separately play with chosen takers.
    const begin = () => {
      Math.random = game.keyedRng('FA-live|' + seed);
      return cm.loadCareer(raw);
    };
    const quick = cm.playNextEntry(begin(), { skipHalftime: true, noCoach: true });
    const half = saved(cm.playNextEntry(begin()).state);
    assert.deepEqual(half.live.oppXi, legacy.fixture.xi);
    const at90 = saved(cm.markLiveMinute(cm.startSecondHalf(half), 90));
    const due = cm.isExtraTimeDue(at90);
    assert.equal(due, quick.report.decidedBy !== 'regular');
    const match = due ? saved(cm.markLiveMinute(cm.startExtraTime(at90), 105)) : at90;
    const done = cm.resumeMatch(match);
    const end = saved(done.state);
    const { report } = done;
    decisions.add(report.decidedBy);
    const result = checkResult(half, end);
    assert.deepEqual(end.cupBracket, quick.state.cupBracket);
    assert.deepEqual(end.domesticCupScorers, quick.state.domesticCupScorers);
    assert.deepEqual(report.shootout, quick.report.shootout);
    assert.deepEqual(report.myScorers, quick.report.myScorers);
    assert.deepEqual(report.oppScorers, quick.report.oppScorers);
    assert.equal(report.detail.et?.to, due ? 120 : undefined);
    const tie = end.cupBracket.find(t => t.mine && t.round === 'R16');
    assert.equal(!!tie.aet, due);
    assert.equal(!!tie.pens, report.decidedBy === 'pens');
    assert.equal(result.winner === half.clubName, report.won);
    for (const ai of end.cupBracket.filter(t => t.round === 'R16' && !t.mine)) {
      assert.equal(!!ai.pens, ai.homeGoals === ai.awayGoals);
      if (ai.pens) { assert.ok(ai.aet); log.aiPens++; }
      if (ai.aet && !ai.pens) log.aiExtra++;
    }
    if (report.decidedBy === 'aet') {
      assert.ok([...report.myScorers, ...report.oppScorers].some(g => g.minute > 90));
      if (seed === 2) extraSave = { raw: JSON.stringify(match), result };
    }
    if (report.decidedBy !== 'pens') continue;
    const choose = cm.playNextEntry(begin()).state;
    choose.live.callPenalties = true;
    const second = cm.startSecondHalf(choose);
    assert.equal(cm.startLivePenaltyCalls(second), null);
    let run = saved(cm.startLivePenaltyCalls(cm.startExtraTime(second)));
    let progress = cm.livePenaltyProgress(run);
    while (!progress.done) {
      const kicks = progress.kicks;
      const id = progress.options[0].id;
      run = saved(cm.callLivePenalty(run, id));
      if (seed === 41 && run.live.penaltyCalls.picks.length === 1) penaltySave = storage.get(cm.SAVE_KEY);
      progress = cm.livePenaltyProgress(run);
      assert.deepEqual(progress.kicks.slice(0, kicks.length), kicks);
      assert.ok(progress.kicks.length > kicks.length);
    }
    const settled = cm.resumeMatch(run, true);
    assert.deepEqual(settled.report.shootout.kicks, progress.kicks);
    assert.equal(settled.report.won, progress.mine > progress.theirs);
    const finish = checkResult(choose, saved(settled.state));
    assert.equal(finish.winner === choose.clubName, settled.report.won);
    assert.equal(finish.mine, result.mine);
    assert.equal(finish.theirs, result.theirs);
    log.called++;
    log.kicks += progress.kicks.length;
  }
  assert.deepEqual([...decisions].sort(), ['aet', 'pens', 'regular']);
  assert.ok(extraSave && penaltySave && log.aiExtra && log.aiPens && log.called === 5);
  console.log('FA Cup clock', JSON.stringify(log));
  return { extraSave, penaltySave };
}

function checkResult(half, end) {
  assert.equal(end.week, half.week + 1);
  assert.equal(end.calendar[end.week].type, 'league');
  assert.deepEqual(end.table, half.table);
  assert.equal(end.resultLog.length, half.resultLog.length + 1);
  const row = end.resultLog.at(-1);
  const first = end.cupBracket.filter(t => t.round === 'R16');
  assert.equal(first.length, 8);
  const tie = first.find(t => t.mine);
  assert.ok(tie && tie.winner && [tie.home, tie.away].includes(tie.winner));
  const home = tie.home === half.clubName;
  assert.equal(home ? tie.away : tie.home, half.live.opponent);
  const mine = home ? tie.homeGoals : tie.awayGoals;
  const theirs = home ? tie.awayGoals : tie.homeGoals;
  assert.equal(row.week, half.week);
  assert.equal(row.competition, 'cup');
  assert.equal(row.opp, half.live.opponent);
  assert.equal(row.home, home);
  assert.equal(row.score, mine + '-' + theirs);
  const next = end.cupBracket.filter(t => t.round === 'QF').flatMap(t => [t.home, t.away]);
  assert.deepEqual(next.sort(), first.map(t => t.winner).sort());
  const totals = end.domesticCupScorers;
  assert.equal(totals.nights, 1);
  assert.equal(totals.players.reduce((sum, p) => sum + p[3], totals.ownGoals + totals.unresolved),
    first.reduce((sum, t) => sum + t.homeGoals + t.awayGoals, 0));
  return { mine, theirs, winner: tie.winner };
}

export async function inspectCup(key, raw, fixture, isWebkit) {
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const engine = isWebkit ? webkit : chromium;
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const browser = await engine.launch(isWebkit && process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    const { extraSave, penaltySave } = fixture;
    for (const [width, height, slotData, mode] of [
      [320, 568, raw, 'lineup'], [1080, 758, raw, 'lineup'],
      [320, 568, penaltySave, 'pens'], [1080, 758, extraSave.raw, 'extra'],
    ]) {
      const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2,
        isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block',
        storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: key, value: slotData }, { name: 'cookie-consent', value: 'essential' },
        ] }] } });
      await ctx.routeWebSocket('**/*', socket => socket.close());
      await ctx.route('**/*', r => r.request().method() === 'GET' && new URL(r.request().url()).origin === origin
        ? r.continue() : r.abort());
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      const resume = () => page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).tap();
      const button = name => page.getByRole('button', { name, exact: true });
      const shot = async name => {
        if (process.env.SHOTS) await page.screenshot({ scale: 'css',
          path: process.env.SHOTS + '/cup-' + mode + '-' + engine.name() + '-' + width + '-' + name + '.png' });
      };
      const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
      const play = page.locator('[data-cm-way="live"]').first();
      const inspect = async (xi, stage) => {
        const board = page.locator('[data-cm-shape]');
        await board.waitFor();
        assert.equal(await board.getAttribute('data-cm-shape'), fixture.name);
        const slots = board.locator('[data-cm-start-slot]');
        assert.deepEqual(await slots.allTextContents(), fixture.roles);
        assert.ok(await fits());
        await board.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
        const visible = await slots.evaluateAll(nodes => nodes.every(node => {
          const bounds = node.parentElement.getBoundingClientRect();
          const chip = node.getBoundingClientRect();
          return chip.left >= bounds.left && chip.right <= bounds.right &&
            chip.top >= bounds.top && chip.bottom <= bounds.bottom && chip.width >= 24 && chip.height >= 24;
        }));
        assert.ok(visible, 'A starting position is clipped or too small');
        await shot(stage);
        for (const [i, p] of xi.entries()) {
          const slot = slots.nth(i);
          await slot.tap();
          const panel = board.locator('[data-cm-start-player]');
          assert.equal(await panel.locator('b').textContent(), p.n);
          assert.ok((await panel.textContent()).includes(p.r + ' OVR'));
        }
      };
      try {
        await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
        await resume();
        if (mode !== 'lineup') {
          const before = JSON.parse(slotData);
          const pens = mode === 'pens';
          if (pens) {
            const status = page.locator('section[aria-labelledby="live-pens-title"] [role="status"]');
            await status.waitFor();
            assert.equal((await read()).live.penaltyCalls.picks.length, 1);
            const taker = page.getByRole('combobox', { name: 'Next penalty taker' });
            const checkTaker = async stage => {
              await taker.scrollIntoViewIfNeeded();
              const style = await taker.evaluate(el => {
                const css = getComputedStyle(el);
                const luminance = value => {
                  const [r, g, b] = value.match(/\d+/g).slice(0, 3).map(n => Number(n) / 255)
                    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
                  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
                };
                const fg = luminance(css.color), bg = luminance(css.backgroundColor);
                const box = el.getBoundingClientRect();
                return { appearance: css.appearance, ratio: (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05),
                  height: box.height, fits: box.left >= 0 && box.right <= innerWidth, name: el.selectedOptions[0]?.text };
              });
              // A native WebKit button can paint white behind the light text
              // even when the CSS colours alone pass.
              assert.equal(style.appearance, 'none');
              assert.ok(await fits(), 'Penalty menu widened the page at ' + stage);
              assert.ok(style.ratio >= 4.5 && style.height >= 44 && style.fits && style.name?.trim());
              console.log('Penalty taker', engine.name(), width, stage, style.ratio.toFixed(2), style.height);
            };
            await checkTaker('opening');
            const first = await taker.inputValue();
            const another = await taker.locator('option').nth(1).getAttribute('value');
            assert.ok(first && another && first !== another);
            await taker.selectOption(another);
            assert.equal(await taker.inputValue(), another);
            await checkTaker('changed');
            await taker.selectOption(first);
            assert.equal(await taker.inputValue(), first);
            assert.deepEqual((await read()).live, before.live);
            const initial = (await read()).live.penaltyCalls.draw;
            for (let i = 1; i < 11; i++) {
              await button('Take penalty').tap();
              await page.waitForFunction(({ key, n }) => JSON.parse(localStorage.getItem(key))?.live?.penaltyCalls?.picks.length === n, { key, n: i + 1 });
              if (i === 5) {
                const live = (await read()).live;
                assert.ok((await status.textContent()).includes('Sudden death'));
                assert.ok(await fits());
                await checkTaker('sudden');
                await shot('sudden');
                await page.reload({ waitUntil: 'domcontentloaded' });
                await resume();
                await status.waitFor();
                assert.deepEqual((await read()).live, live);
                await checkTaker('reopened');
                await shot('reopened');
              }
            }
            assert.equal((await read()).live.penaltyCalls.draw, initial);
            assert.ok((await status.textContent()).includes('You win the shootout.'));
            await button('Finish the match').tap();
          } else {
            assert.equal(before.live.minute, 105);
            await page.locator('[data-cm-way="live"]').first().tap();
            const clock = page.locator('[data-cm-live-stage="extra"]');
            await clock.waitFor({ state: 'attached' });
            assert.ok(Number(await clock.getAttribute('data-cm-live-minute')) >= 105);
            await shot('extra');
            await button('Skip').tap();
          }
          const full = button('Full report');
          const added = page.locator('[data-cm-added="et"]');
          await full.or(added).first().waitFor();
          if (await full.isVisible()) await full.tap();
          await added.waitFor();
          assert.ok((await added.textContent()).includes('120'));
          if (pens) {
            const kicks = page.locator('[data-cm-shootout="9-8"] [data-cm-pen-kick]');
            assert.equal(await kicks.count(), 22);
            assert.equal(await kicks.locator('[data-cm-pen-taker]').count(), 22);
          }
          assert.ok(await fits());
          await shot('full');
          await page.waitForFunction(({ key, week }) => JSON.parse(localStorage.getItem(key))?.week === week + 1, { key, week: before.week });
          const end = await read();
          const result = checkResult(before, end);
          assert.deepEqual(result, pens ? { mine: 0, theirs: 0, winner: before.clubName } : extraSave.result);
          const tie = end.cupBracket.find(t => t.round === 'R16' && t.mine);
          assert.ok(tie.aet && !!tie.pens === pens);
          await button('Continue').tap();
          await page.locator('[data-cm-hub]').waitFor();
          await page.locator('[data-cm-hub-tiles]').waitFor();
          await page.reload({ waitUntil: 'domcontentloaded' });
          await resume();
          await page.locator('[data-cm-hub]').waitFor();
          await page.locator('[data-cm-hub-tiles]').waitFor();
          const after = await read();
          assert.deepEqual(after.cupBracket, end.cupBracket);
          assert.deepEqual(after.domesticCupScorers, end.domesticCupScorers);
          assert.deepEqual(errors, []);
          console.log('FA Cup', engine.name(), width, pens ? '22 kicks' : '105 to full time', result);
          continue;
        }
        await play.tap();
        await page.locator('[data-cm-live-stage="first"]').waitFor({ state: 'attached' });
        const labels = page.locator('[data-cm-dot] .cm-dot-label, [data-cm-dot-opp] .cm-dot-label');
        await labels.first().waitFor({ state: 'attached' });
        const names = await labels.allTextContents();
        assert.ok(names.length >= 20 && names.every(n => n && !/[()]/.test(n)));
        await shot('live');
        await button('Skip').tap();
        await page.locator('[data-cm-live-stage="interval"]').waitFor();
        await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.live?.minute === 45, key);
        const half = await read();
        const xi = half.live.oppXi;
        assert.equal(half.live.opponent, fixture.club);
        assert.deepEqual(xi, fixture.xi);
        assert.equal(half.live.oppFormationIndex, fixture.index);
        assert.equal(half.live.minutePlus ?? 0, half.live.added.h1);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await resume();
        await play.waitFor();
        assert.ok((await play.innerText()).includes('Resume match'));
        await play.tap();
        await page.locator('[data-cm-live-stage="interval"]').waitFor();
        await button('Starting XIs').tap();
        await page.getByRole('tab', { name: fixture.club, exact: true }).tap();
        assert.deepEqual(await page.locator('[data-cm-halftime-name]').allTextContents(), xi.map(p => p.n));
        await inspect(xi, 'half');
        assert.deepEqual((await read()).live, half.live);
        await button('Back').tap();
        await button('Second half').tap();
        await page.locator('[data-cm-live-stage="second"]').waitFor({ state: 'attached' });
        await button('Skip').tap();
        await button('Full report').tap();
        await page.locator('[data-cm-starting-shape] summary').tap();
        await inspect(xi, 'full');
        await page.waitForFunction(({ key, week }) => JSON.parse(localStorage.getItem(key))?.week === week + 1, { key, week: half.week });
        const end = await read();
        const result = checkResult(half, end);
        for (const [side, goals] of [['mine', result.mine], ['theirs', result.theirs]]) {
          const lines = await page.locator('[data-cm-scorer-col="' + side + '"] p').allTextContents();
          assert.equal(lines.filter(text => text.includes('⚽')).length, goals);
        }
        await button('Continue').tap();
        await page.locator('[data-cm-hub]').waitFor();
        await page.locator('[data-cm-hub-tiles]').waitFor();
        await page.reload({ waitUntil: 'domcontentloaded' });
        await resume();
        await page.locator('[data-cm-hub]').waitFor();
        await page.locator('[data-cm-hub-tiles]').waitFor();
        const after = await read();
        for (const field of ['week', 'cupBracket', 'domesticCupScorers', 'table', 'resultLog', 'calendar']) {
          assert.deepEqual(after[field], end[field], field);
        }
        assert.deepEqual(errors, []);
        console.log('Cup', engine.name(), width, half.clubName, half.live.opponent, result.mine, result.theirs, result.winner);
      } catch (error) {
        await shot('failure');
        console.log(errors.slice(0, 2), (await page.locator('body').innerText()).slice(0, 480));
        throw error;
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
}
