// Run with clubManagerCareerContinuity.mjs --board. Pair the four original
// clubs with their in-season destinations, this time from the first day.
import assert from 'node:assert/strict';

const clubs = [
  [2005, 'Borussia Dortmund', 'Duisburg'],
  [2010, 'Juventus', 'Lecce'],
  [2015, 'Barcelona', 'Deportivo La Coruña'],
  [2020, 'Lyon', 'Reims'],
];
const levels = ['veryeasy', 'easy', 'normal', 'hard', 'legend'];

// Follow the manager's actual choices in Training, Fresh XI and the press room.
// The coach has no advance knowledge of the result and never reloads for a win.
export function manage(cm, s, sample, chooseAnswer) {
  if (s.press?.pending) {
    const options = s.press.pending.options;
    const score = o => o.board * 2 + o.squad + o.mood + (o.fire ?? 0) + (o.sharpen ?? 0);
    const preferred = options.reduce((a, b) => score(b) > score(a) ? b : a);
    const best = chooseAnswer ? chooseAnswer(options, preferred) : preferred;
    assert.ok(options.includes(best));
    const answered = cm.answerPress(s, options.indexOf(best));
    assert.ok(!answered.press.pending);
    sample.answers++;
    if (best.promise) sample.promises++;
    s = answered;
  }
  const { squad } = cm.withUpcomingMatchAvailability(s);
  const formation = cm.FORMATIONS[s.formationIndex];
  const xiIds = cm.autoPickXI(squad, formation, true);
  const selected = squad.filter(p => xiIds.includes(p.id));
  const rest = selected.filter(p => p.fitness < 80).length >= 3;
  s = cm.setTrainingPlan(s, { ...s.training, intensity: rest ? 'light' : 'normal', focus: 'firstTeam' });
  if (rest) sample.light++;
  if (xiIds.some((id, i) => id !== s.xiIds[i])) sample.changed++;
  return { ...s, xiIds };
}

function checkObjectives(cm, state, sample, key) {
  const grades = cm.objectiveStatuses(state);
  const table = cm.sortedLeagueTable(state);
  const position = table.findIndex(r => r.club === state.clubName) + 1;
  const final = state.week >= state.calendar.length;
  assert.ok(position > 0 && grades.length > 0, key);
  assert.deepEqual(grades.map(g => g.objective), state.boardObjectives);
  const competitions = { cup: cm.cupProgressRank, ucl: cm.uclProgressRank, uel: cm.uelProgressRank };
  for (const { objective: goal, status } of grades) {
    assert.ok(['onTrack', 'behind', 'done', 'failed'].includes(status), key);
    if (goal.id === 'league') {
      const met = position <= goal.target;
      assert.equal(status, final ? (met ? 'done' : 'failed') : (met ? 'onTrack' : 'behind'), key);
      if (!met) sample.outside++;
    } else if (competitions[goal.id]) {
      const { rank, alive } = competitions[goal.id](state);
      assert.equal(status, rank >= goal.target ? 'done' : alive ? 'onTrack' : 'failed', key);
    }
    sample.grades++;
  }
  if (grades.every(g => ['onTrack', 'done'].includes(g.status))) sample.allOnTrack++;
  sample.warnings++;
}

export function checkManagedBoards(inputs) {
  for (const seed of ['board-check', 'second-opening', 'third-opening']) {
    const openings = new Map();
    for (const active of [false, true]) {
      const sample = { seed, active, openings, warnings: 0, grades: 0, outside: 0, allOnTrack: 0,
        answers: 0, promises: 0, changed: 0, light: 0 };
      checkHistoricalBoards(inputs, sample);
      assert.equal(openings.size, clubs.length * 2 * levels.length);
      assert.ok(sample.warnings > 0 && sample.grades >= sample.warnings);
      if (active) assert.ok(sample.changed && sample.answers);
      console.log('Warning review', JSON.stringify({ ...sample, openings: openings.size }));
    }
  }
}

export function checkHistoricalBoards(inputs, sample) {
  const totals = compareBoards(inputs, sample, levels);
  assert.ok(totals.legend.fired > totals.veryeasy.fired);
  console.log('Historical board checks', JSON.stringify(totals));
  return totals;
}

// Keep the 40 archived jobs alongside today's results. The only difference
// between engines is credit for a substitute who left before full time.
export function checkBoardReplays(inputs, previous) {
  // Level, week after the match, player, old and corrected shares, then
  // [first warning, last week, dismissed] in the same order.
  const reims = [
    ['normal', 25, 'Anastasios Donis', 0.93, 0.43, [41, 46, true], [42, 49, true]],
    ['hard', 20, 'Kaj Sierhuis', 0.5, 0.14, [54, 56, false], [31, 46, true]],
    ['legend', 7, 'Anastasios Donis', 0.59, 0.09, [10, 17, true], [10, 15, true]],
  ];
  const dismissals = new Map();
  const run = (game, historical) => {
    const jobs = new Map(), shares = new Map();
    const totals = checkHistoricalBoards({
      ...inputs, game,
      reopen: (state, record) => inputs.reopen(state, record, game.cm),
      onReport(key, state) {
        if (!key.startsWith('2020 Reims ')) return;
        for (const [level, week, name] of reims) {
          if (key !== '2020 Reims ' + level || state.week !== week) continue;
          const player = state.squad.find(p => p.name === name);
          assert.ok(player?.lastTen?.length, key);
          shares.set(key, player.lastTen.at(-1));
        }
      },
      onDismissal(key, state) {
        if (!historical) dismissals.set(key, state);
      },
      onFinish(key, warning, state) {
        assert.ok(!jobs.has(key), key);
        jobs.set(key, [warning, state.week, Boolean(state.sacked)]);
      },
    });
    assert.equal(jobs.size, 40);
    assert.equal(shares.size, reims.length);
    const counts = levels.map(level => {
      const { matches, warned, fired, reloads } = totals[level];
      return [matches, warned, fired, reloads];
    });
    assert.deepEqual(counts, historical
      ? [[326, 0, 0, 16], [325, 1, 1, 17], [297, 5, 4, 21], [252, 7, 4, 23], [219, 8, 7, 24]]
      : [[326, 0, 0, 16], [325, 1, 1, 17], [299, 5, 4, 21], [245, 7, 5, 23], [218, 8, 7, 24]]);
    for (const [level, , , oldShare, newShare, oldJob, newJob] of reims) {
      const key = '2020 Reims ' + level;
      assert.equal(shares.get(key), historical ? oldShare : newShare, key);
      assert.deepEqual(jobs.get(key), historical ? oldJob : newJob, key);
    }
    return jobs;
  };
  const original = run(previous, true);
  const current = run(inputs.game, false);
  assert.deepEqual([...original.keys()], [...current.keys()]);
  const changed = [...current.keys()].filter(key => current.get(key).some((v, i) => v !== original.get(key)[i]));
  assert.deepEqual(changed, reims.map(([level]) => '2020 Reims ' + level));
  console.log('Paired 40 historical jobs. Reims changes', JSON.stringify(reims));
  assert.equal(dismissals.size, 17);
  for (const [key, state] of dismissals) checkRehire(inputs, key, state);
  return dismissals;
}

// Replay the same dismissal with and without saves. Use a separate stream
// after the last result so the original 40 openings never consume these draws.
export function checkRehire({ game, storage, reopen, hash }, key, fired, follow) {
  const { cm } = game;
  const clock = Date.now, random = Math.random;
  const count = { reloads: 0, peakChars: 0 };
  const run = reload => {
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('board rehire|' + key);
    const trace = [];
    const snapshot = v => ({
      job: [v.clubName, v.season, v.eraId, v.worldSeed, v.week, !!v.sacked, v.wilderness ?? null],
      manager: [v.history, v.careerStats, v.managerXp ?? game.defaultXp()],
      board: [game.levelFrom(v), v.boardObjectives, v.boardConfidence],
      table: v.table, results: v.pairResults, budget: v.budget,
      players: v.squad.map(p => [p.id, p.name, p.rating, p.age, p.contractYears]),
    });
    const checkpoint = state => {
      const before = snapshot(state);
      const after = reload ? reopen(state, count) : state;
      assert.deepEqual(snapshot(after), before, key);
      trace.push(Object.fromEntries(Object.entries(before).map(([k, v]) => [k, hash([v])])));
      return after;
    };
    let s = checkpoint(structuredClone(fired));
    assert.ok(s.sacked && !s.startOptions.noSack);
    s = checkpoint(cm.enterWilderness(s));
    while (!s.wilderness.offers.length && s.wilderness.weeksOut < 8) {
      const weeks = s.wilderness.weeksOut;
      s = checkpoint(cm.wildernessWeek(s));
      assert.equal(s.wilderness.weeksOut, weeks + 1);
      assert.deepEqual(s.table, fired.table);
      assert.deepEqual(s.history, fired.history);
    }
    const target = s.wilderness.offers[0]?.club;
    assert.ok(target && target !== fired.clubName, key);
    assert.equal(cm.acceptWildernessJob(s, fired.clubName), null);
    const old = hash(s);
    const job = cm.acceptWildernessJob(s, target);
    assert.equal(hash(s), old);
    assert.equal(job?.clubName, target, key);
    assert.equal(job.worldSeed, fired.worldSeed);
    assert.equal(job.season, fired.season + 1);
    assert.equal(job.eraId, fired.eraId);
    assert.deepEqual(job.history, fired.history);
    assert.ok(!job.sacked && !job.wilderness && !job.startOptions.noSack);
    assert.equal(cm.acceptWildernessJob(job, target), null);
    const opening = checkpoint(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...job, worldRatingSeason: job.season })));
    assert.equal(game.levelFrom(opening), game.levelFrom(fired));
    assert.ok(opening.boardObjectives.length && Number.isFinite(opening.budget));
    assert.ok(opening.table.some(row => row.club === target));
    let next = opening;
    for (let i = 0; i < next.calendar.length; i++) {
      const turn = cm.playNextEntry(next, { skipHalftime: true });
      next = turn.state;
      if (!turn.report) continue;
      const first = checkpoint(next);
      assert.equal(first.clubName, target);
      assert.equal(game.boardMeter(first).value, turn.report.confidence);
      const start = { target, waits: s.wilderness.weeksOut, trace, report: hash(turn.report), draw: Math.random() };
      if (follow) start.season = follow(first, reload);
      return start;
    }
    assert.fail(key + ' missing match in new job');
  };
  try {
    const straight = run(false), resumed = run(true);
    assert.deepEqual(resumed, straight, key);
    assert.equal(count.reloads, straight.waits + 4);
    if (!follow) console.log('Board rehire', key, fired.week, straight.target, straight.waits, count.reloads);
    return straight;
  } finally {
    Date.now = clock;
    Math.random = random;
  }
}

export function compareBoards({ game, storage, reopen, checkTable, hash, rules, onReport, onDismissal, onFinish }, sample, difficulties, cohort = clubs) {
  const { cm, boardMeter, levelFrom } = game;
  const totals = Object.fromEntries(difficulties.map(level =>
    [level, { starts: 0, matches: 0, warned: 0, fired: 0, firedWithoutWarning: 0, reloads: 0, peakChars: 0 }]));
  const rebuild = s => [...s.boardObjectives.filter(o => !game.isBoardAsk(o.id)), ...game.buildBoardAsks(s)];
  const snapshot = s => [levelFrom(s), s.startOptions?.easySince, s.sacked, s.boardConfidence,
    boardMeter(s), s.week, s.table, s.boardObjectives];
  for (const [year, ...teams] of cohort) for (const club of teams) {
    let opening;
    for (const level of difficulties) {
      const row = totals[level];
      const key = [year, club, level].join(' ');
      const seed = [sample?.seed ?? 'board-check', year, club].join('|');
      let now = Date.UTC(2026, 7, 1);
      Date.now = () => now++;
      Math.random = game.keyedRng(seed);
      game.saveFence.release(cm.SAVE_KEY);
      storage.clear();
      const fresh = cm.startCareer(club, 'era' + year, undefined, undefined, undefined, undefined, rules);
      const start = game.openTrainingYear(cm.beginLeagueCoachSeason({ ...fresh, worldRatingSeason: fresh.season }));
      const configured = game.setUpCareer(start, { level, noSack: false }, rebuild);
      const save = state => {
        const prior = hash(snapshot(state));
        const loaded = reopen(state, row);
        assert.equal(hash(snapshot(loaded)), prior, key + ' board changed on reload');
        return loaded;
      };
      let s = save(configured);
      assert.equal(levelFrom(s), level, key);
      assert.equal(s.clubName, club, key);
      assert.equal(cm.worldYear(s), year, key);
      assert.ok(!s.sacked && !s.startOptions?.noSack, key);
      if (sample?.survival) {
        const goal = s.boardObjectives.find(g => g.id === 'league');
        assert.equal(goal.label, 'Stay up. Avoid relegation', key);
        assert.equal(goal.target, { 2005: 15, 2010: 17, 2015: 17, 2020: 18 }[year], key);
      }
      const identity = hash([s.worldSeed, s.squad, s.calendar, s.table, s.boardConfidence]);
      opening ??= identity;
      assert.equal(identity, opening, key + ' different opening');
      if (sample) {
        const signature = hash([identity, s.budget, s.boardObjectives, s.startOptions]);
        if (sample.active && !sample.reference) assert.equal(signature, sample.openings.get(key), key);
        else sample.openings.set(key, signature);
      }
      row.starts++;
      const plan = sample?.plan?.(game, key);
      let firstWarning = null;
      let completed = false;
      for (let step = 0; step < 280 && !s.sacked; step++) {
        if (plan) s = plan.recruit(s);
        if (sample?.active) s = manage(cm, s, sample);
        const before = s;
        const turn = plan ? plan.play(s) : cm.playNextEntry(s, { skipHalftime: true });
        s = turn.state;
        if (turn.kind === 'seasonOver') {
          const outcome = cm.finishSeason(s);
          checkTable(outcome);
          s = outcome.state;
          completed = true;
          break;
        }
        if (!turn.report) continue;
        row.matches++;
        onReport?.(key, s);
        const { confidence, events } = turn.report;
        const meter = boardMeter(s);
        assert.equal(meter.value, confidence, key);
        assert.equal(meter.shown === 0, s.sacked, key);
        assert.equal(meter.band === 'Sacked', s.sacked, key);
        const fired = events.filter(e => e.includes('relieved of your duties'));
        const warned = events.filter(e => e.includes('running out of patience'));
        assert.equal(fired.length, Number(s.sacked), key);
        assert.equal(warned.length, Number(confidence > 0 && confidence < 22), key);
        if (sample && warned.length) checkObjectives(cm, s, sample, key);
        if (plan && (warned.length || s.sacked)) plan.review(s, turn.report, before);
        if (warned.length && firstWarning === null) {
          firstWarning = s.week;
          row.warned++;
          const grades = sample && cm.objectiveStatuses(s);
          s = save(s);
          if (sample) assert.deepEqual(cm.objectiveStatuses(s), grades, key);
        }
      }
      assert.ok(s.sacked || completed, key);
      if (s.sacked) {
        onDismissal?.(key, s);
        row.fired++;
        if (firstWarning === null || firstWarning >= s.week) row.firedWithoutWarning++;
      }
      s = save(s);
      onFinish?.(key, firstWarning, s);
      console.log('Board', key, firstWarning, s.week, s.sacked ? 'dismissed' : 'finished');
    }
  }
  for (const row of Object.values(totals)) {
    assert.equal(row.starts, 8);
    assert.equal(row.reloads, 2 * row.starts + row.warned);
    assert.equal(row.firedWithoutWarning, 0);
  }
  return totals;
}

// Keep the real final round and its opponent. These are boundary tests,
// separate from the unedited West Brom run. Only set the table's points
// and the board pressure to hold each rank fixed for the same final defeat.
export function checkSurvivalBoundaries(game, rules) {
  const { cm } = game;
  const clock = Date.now, random = Math.random;
  try {
    const jobs = [
      ['Duisburg', 'era2005', 15, 15, 1],
      ['Darmstadt', 'era2015', 16, 15, 1],
      ['Troyes', 'era2015', 17, 17, 0],
      ['Elversberg', 'now', 16, 15, 0],
      ['Le Havre', 'now', 16, 15, 0],
    ];
    for (const [club, era, target, safe, seed] of jobs) {
      let tick = Date.UTC(2026, 7, 1);
      Date.now = () => tick++;
      Math.random = game.keyedRng('last day|' + club);
      const opts = { ...rules, survivalReview: 1, ...(era === 'era2015' && { historicalRoster: 20150904, historicalTransferCover: 1 }) };
      const fresh = cm.startCareer(club, era, undefined, undefined, undefined, undefined, opts);
      let s = game.openTrainingYear(cm.beginLeagueCoachSeason({ ...fresh, worldRatingSeason: fresh.season }));
      const league = cm.careerLeagueOf(s).id;
      assert.equal(s.boardObjectives.find(o => o.id === 'league').target, target, club);
      const week = s.calendar.map(e => e.type).lastIndexOf('league');
      assert.ok(week > 0);
      for (let i = 0; s.week < week; i++) {
        assert.ok(i < 120 && !s.sacked);
        const next = cm.playNextEntry({ ...s, boardConfidence: 70 }, { skipHalftime: true });
        assert.ok(!next.blocked);
        s = next.state;
      }
      assert.equal(s.week, week);
      assert.ok(cm.wageBill(s) <= cm.wageCapOf(s) && !s.press?.promised);
      for (const position of [safe, safe + 1]) {
        let above = position - 1;
        const input = { ...s, boardConfidence: 1, table: s.table.map(row => ({
          ...row, pts: row.club === club ? 35 : above-- > 0 ? 44 : 28,
        })) };
        Math.random = game.keyedRng('defeat|' + club + '|' + seed);
        const turn = cm.playNextEntry(input, { skipHalftime: true });
        assert.equal(turn.kind, 'match');
        assert.equal(cm.leaguePosition(turn.state), position, club);
        const result = turn.state.resultLog.at(-1);
        console.log('Boundary', league, club, position, result.score, turn.state.boardConfidence, turn.state.sacked);
        assert.ok(!turn.report.won && !turn.report.drawn, club);
        assert.equal(!!turn.state.sacked, position > safe, club);
        assert.equal(turn.report.events.some(e => e.includes('You kept the club up.')), position === safe, club);
      }
    }
  } finally {
    Math.random = random;
    Date.now = clock;
  }
}
