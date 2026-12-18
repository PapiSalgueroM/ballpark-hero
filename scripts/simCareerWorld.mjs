/* Offline deterministic career sweep. Run node scripts/simCareerWorld.mjs. */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = await mkdtemp(path.join(os.tmpdir(), 'career-hub-'));
const output = path.join(temporary, 'career.mjs');
const jobs = ['athlete', 'manager'];
const savesPerJob = 25;
const seasonsPerSave = 2;

try {
  await build({
    absWorkingDir: root,
    stdin: {
      contents: [
        "export { statement, packages, eventDeal } from './src/lib/careerWorld/agreements';",
        "export { careerTraits } from './src/lib/careerWorld/traits';",
        "export { recordBook } from './src/lib/careerWorld/records';",
        "export { formats } from './src/lib/careerWorld/catalog';",
        "export * from './src/lib/careerWorld/engine';",
        "export { readWorld } from './src/lib/careerWorld/storage';",
      ].join('\n'),
      resolveDir: root,
    },
    outfile: output, platform: 'node', format: 'esm', bundle: true, logLevel: 'error',
  });
  const { careerTraits, statement, packages, eventDeal, recordBook, formats, createWorld, act, contracts, endOfSeason, eventContext, previewPlan, readWorld, skillCost, STAFF_FEE, standings } =
    await import(pathToFileURL(output));
  assert.equal(new Set(formats.map(format => format.id)).size, 10);
  assert.equal(formats.length, 10);

  const finishSave = (format, job, sample, metrics) => {
    const role = format.roles[sample % format.roles.length];
    const seed = 'career-hub-sweep-v1/' + format.id + '/' + job + '/' + sample;
    let state = createWorld(format, job, 'Cameron Vale ' + (sample + 1), role, sample % 3, seed);
    let opening = state.resources;
    for (let season = 1; season <= seasonsPerSave; season++) {
      const initialHistory = JSON.stringify(state.history);
      const startingBytes = JSON.stringify(state);
      const option = packages[(sample + season) % 4];
      if (option) {
        state = act(format, state, { type: 'negotiate', option, season, ask: sample % 3 });
        assert.equal(state.agreement.option, option);
      }
      const deal = eventDeal(job, state.contract, state.agreement);
      if ((sample + season) % 3 !== 0 && state.resources >= STAFF_FEE + 2400) {
        const index = (sample + season) % 3;
        state = act(format, state, { type: 'staff', index });
        assert.equal(state.staff, index);
      }
      for (let round = 0; round < format.calendar.length; round++) {
        if (round % 3 === 0 && sample % 4 !== 3 && state.resources >= 1650) {
          const service = ['rest', 'practice', 'community'][(sample + round / 3) % 3];
          state = act(format, state, { type: 'book', service, round, season });
          assert.equal(state.transactions.at(-1).booking.service, service);
        }
        const start = sample % (format.calendar.length - 2);
        if (round === start && sample % 4 !== 3) {
          const id = 2 + (sample % 3) * 2;
          state = act(format, state, { type: 'challenge', id, start, season, public: sample % 2 === 0 });
          assert.equal(state.challenge.id, id);
        }
        const upgrade = [0, 1, 2].map(i => (i + sample + round) % 3).find(i => state.xp >= skillCost(state.levels[i]));
        if (upgrade !== undefined) {
          const level = state.levels[upgrade];
          state = act(format, state, { type: 'improve', index: upgrade });
          assert.equal(state.levels[upgrade], level + 1);
        }
        const focus = state.levels.findIndex(level => level >= 2);
        if (!state.focus && focus >= 0 && sample % 3 !== 0) {
          const path = sample % 3 === 1 ? 'strategy' : 'resilience';
          state = act(format, state, { type: 'specialize', index: focus, path, season });
          assert.deepEqual(state.focus, { index: focus, path });
        }
        const available = careerTraits(state).filter(trait => trait.unlocked);
        if (available.length && sample % 4 !== 3) {
          const id = available[(round + sample) % available.length].id;
          state = act(format, state, { type: 'trait', id, round, season });
          assert.equal(state.trait, id);
        }
        const before = state;
        const beforeBytes = JSON.stringify(before);
        assert.equal(typeof format.preview(eventContext(before)), 'string');
        const plan = { tactic: (sample + round + season) % 3, prep: (sample + round) % 4, choice: (sample + season + round) % 2 };
        const quote = previewPlan(before, plan);
        assert.ok(quote);
        if (before.resources + quote.cost < 0) {
          plan.prep = 2;
          if (before.resources + previewPlan(before, plan).cost < 0) plan.choice = 1 - plan.choice;
        }
        const finalQuote = previewPlan(before, plan);
        assert.ok(finalQuote && before.resources + finalQuote.cost >= 0);
        if (format.fixtures && (sample + round) % 3 === 0) {
          const middle = act(format, before, { type: 'playHalf', season, round, plan });
          const checked = readWorld(JSON.stringify(middle), format, job);
          assert.ok(checked?.live?.halftime);
          assert.equal(checked.resources, before.resources);
          assert.equal(checked.xp, before.xp);
          const tactic = (plan.tactic + 1) % 3;
          const unit = job === 'manager' ? format.roles[(sample + round + 1) % format.roles.length] : undefined;
          state = act(format, checked, { type: 'finishMatch', season, round, tactic, unit });
          assert.deepEqual(state.events[round].halves.interval, checked.live.halftime);
          assert.equal(state.events[round].halves.restart.tactic, tactic);
        } else state = act(format, before, { type: 'compete', plan });
        assert.equal(JSON.stringify(before), beforeBytes, 'settling an event mutated the input');
        assert.equal(state.events.length, round + 1, 'an event failed to settle');
        assert.equal(state.history.length, round + 1 === format.calendar.length ? season : season - 1);

        const event = state.events[round];
        const challenged = !!state.challenge && round >= start && round < start + 3;
        assert.equal(!!event.duel, challenged);
        if (event.duel) {
          const { total, against, xp } = event.duel;
          assert.equal(xp, round === start + 2 && total > against ? state.challenge.reward : 0);
          assert.equal(total, state.events.slice(start).reduce((n, e) => n + e.duel.own, 0));
          assert.equal(against, state.events.slice(start).reduce((n, e) => n + e.duel.rival, 0));
        }
        if (finalQuote.trait?.benefit) {
          assert.ok(event.highlights.includes(finalQuote.trait.name + ' · ' + finalQuote.trait.benefit));
        }
        if (finalQuote.booking) {
          assert.ok(event.highlights.some(line => line.includes(finalQuote.booking.summary)));
          assert.equal(event.readiness, finalQuote.energy);
        }
        assert.equal(event.rating, finalQuote.effective.rating);
        assert.equal(!!event.mentored, !!finalQuote.mentor?.active);
        assert.equal(event.plan, format.plans[job][plan.tactic].name);
        assert.equal(event.marks.length, format.field.length);
        assert.ok(event.marks.every(mark => typeof mark === 'string' && mark.trim().length));
        assert.ok(event.headline.trim() && event.performance >= 0 && event.performance <= 100);
        assert.equal(state.resources, before.resources + event.cash);
        assert.equal(event.income, deal.base + (event.performance >= deal.target ? deal.bonus : 0) + (event.settlement?.paid ?? 0));
        assert.equal(state.xp, before.xp + event.earned);
        assert.equal(state.field[0].points, event.points);
        for (const [id, entrant] of state.field.entries()) {
          const old = before.field[id];
          assert.equal(entrant.id, id);
          assert.equal(entrant.name, old.name);
          assert.ok(entrant.starts === old.starts || entrant.starts === old.starts + 1);
          assert.ok(entrant.wins === old.wins || entrant.wins === old.wins + 1);
          assert.ok(entrant.wins <= entrant.starts && Number.isFinite(entrant.points) && entrant.log.every(Number.isFinite));
        }
        assert.equal(standings(format, state).findIndex(entrant => entrant.id === 0) + 1, event.rank);
        if (round === Math.floor(format.calendar.length / 2)) {
          const raw = JSON.stringify(state);
          const resumed = readWorld(raw, format, job);
          assert.ok(resumed, 'the midseason snapshot was rejected');
          assert.equal(JSON.stringify(resumed), raw);
          if (metrics) state = resumed;
        }
      }
      assert.ok(endOfSeason(format, state));
      const ledger = statement(state, season);
      assert.equal(ledger.opening, opening);
      assert.equal(ledger.closing, state.resources);
      assert.equal(recordBook(state).count, format.calendar.length * season);
      opening = state.resources;
      assert.equal(JSON.stringify(state.history.slice(0, -1)), initialHistory);
      const table = standings(format, state);
      const archive = state.history.at(-1);
      assert.equal(archive.season, season);
      assert.equal(archive.finish, table.findIndex(entrant => entrant.id === 0) + 1);
      assert.equal(archive.points, state.field[0].points);
      assert.equal(archive.wins, state.field[0].wins);
      assert.equal(archive.winner, table[0].name);
      assert.deepEqual(archive.standings, table.map(({ name, team, points, wins }) => ({ name, team, points, wins })));
      assert.deepEqual(archive.events, state.events);
      assert.strictEqual(act(format, state, { type: 'compete', plan: { tactic: 0, prep: 0, choice: 0 } }), state);
      const finalBytes = JSON.stringify(state);
      assert.notEqual(finalBytes, startingBytes);
      const reloaded = readWorld(finalBytes, format, job);
      assert.ok(reloaded, 'the completed season snapshot was rejected');
      assert.equal(JSON.stringify(reloaded), finalBytes);

      if (metrics) {
        metrics.seasons++;
        metrics.events += state.events.length;
        metrics.titles += Number(archive.finish === 1);
        metrics.winners.add(table[0].id);
        metrics.low = Math.min(metrics.low, archive.points);
        metrics.high = Math.max(metrics.high, archive.points);
        metrics.points += archive.points;
        metrics.performance += state.events.reduce((total, event) => total + event.performance, 0);
      }

      if (season < seasonsPerSave) {
        const available = contracts(reloaded).flatMap((contract, index) => reloaded.trust >= contract.trust ? [index] : []);
        state = act(format, reloaded, { type: 'renew', index: available[sample % available.length] });
        assert.equal(state.season, season + 1);
        assert.equal(state.events.length, 0);
        assert.equal(state.field.every(entrant => entrant.starts === 0 && entrant.points === 0 && entrant.wins === 0 && entrant.log.length === 0), true);
        assert.deepEqual(state.history, reloaded.history);
      }
    }
    const retired = act(format, state, { type: 'retire' });
    assert.equal(retired.retired, true);
    const retiredBytes = JSON.stringify(retired);
    assert.equal(JSON.stringify(readWorld(retiredBytes, format, job)), retiredBytes);
    return retiredBytes;
  };

  const report = [];
  for (const format of formats) {
    for (const job of jobs) {
      const metrics = { seasons: 0, events: 0, titles: 0, winners: new Set(), low: Infinity, high: -Infinity, points: 0, performance: 0 };
      for (let sample = 0; sample < savesPerJob; sample++) {
        try {
          const result = finishSave(format, job, sample, metrics);
          assert.equal(finishSave(format, job, sample), result, 'the same seed and choices produced a different final save');
        } catch (cause) {
          throw new Error(format.id + '/' + job + ' sample ' + sample, { cause });
        }
      }
      report.push({
        sport: format.id, job, seasons: metrics.seasons, events: metrics.events, titles: metrics.titles,
        champions: metrics.winners.size, pointsRange: metrics.low + '..' + metrics.high,
        meanPoints: +(metrics.points / metrics.seasons).toFixed(1),
        meanPerformance: +(metrics.performance / metrics.events).toFixed(1),
      });
    }
  }
  const seasons = report.reduce((total, row) => total + row.seasons, 0);
  const events = report.reduce((total, row) => total + row.events, 0);
  assert.equal(seasons, 1000);
  console.table(report);
  console.log(seasons + ' seasons and ' + events + ' events passed, each independently replayed.');
} finally {
  await rm(temporary, { recursive: true, force: true });
}
