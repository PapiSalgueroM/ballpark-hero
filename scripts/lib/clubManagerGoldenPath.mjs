import assert from 'node:assert/strict';
import lz from 'lz-string';

export const MANAGER_SAVE_KEY = 'dukb-club-manager-save';
export const LEGACY_SLOT_KEY = 'dukb-cm-slot-2';
export const FIRST_CHECKPOINT_KEY = 'dukb-cm-checkpoint:1';

const normal = text => text.trim().replace(/\s+/g, ' ');
const points = (goals, against) => goals > against ? 3 : goals === against ? 1 : 0;
const result = (goals, against) => goals > against ? 'W' : goals === against ? 'D' : 'L';

export function decodeManager(raw) {
  assert.ok(raw, 'the manager save must exist');
  const save = JSON.parse(raw);
  if (save.saveVersion === 'parked-pairs-1') {
    const pairs = lz.decompressFromUTF16(save.pairResults);
    assert.ok(pairs, 'the compressed fixture ledger must decode');
    save.pairResults = JSON.parse(pairs);
  }
  return save;
}

function orderedScores(save) {
  const scores = save.pairResults?.premier;
  assert.ok(scores, 'the Premier League must keep its fixture scores');
  const clubs = save.leagueClubs;
  assert.equal(new Set(clubs).size, 20, 'the Premier League must have 20 different clubs');
  assert.equal(Object.keys(scores).length, 380, 'the fixture ledger must have 380 results');
  return { clubs, scores };
}

/** Sum the full table from fixture scores, without using the engine's table or review calculator. */
export function verifyFinalTable(save) {
  const { clubs, scores } = orderedScores(save);
  const rows = new Map(clubs.map(club => [club, { club, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }]));
  function record(club, goals, against) {
    const row = rows.get(club);
    row[result(goals, against).toLowerCase()]++;
    row.gf += goals;
    row.ga += against;
    row.pts += points(goals, against);
  }
  for (const home of clubs) {
    for (const away of clubs) {
      if (home === away) continue;
      const score = scores[`${home}|${away}`];
      assert.ok(score?.length === 2 && score.every(n => Number.isInteger(n) && n >= 0), `missing or invalid score for ${home} v ${away}`);
      record(home, ...score);
      record(away, score[1], score[0]);
    }
  }
  assert.equal(save.table.length, rows.size, 'all 20 clubs must appear in the final table');
  for (const row of save.table) {
    assert.deepEqual(row, rows.get(row.club), `fixture results do not match the final table for ${row.club}`);
    rows.delete(row.club);
  }
  assert.equal(rows.size, 0);
}

export async function readManagedReport(page, club, sides) {
  const [home, score, away] = sides;
  assert.ok(home === club || away === club, 'the match scoreboard must name the managed club');
  const [homeGoals, awayGoals] = score.split(' - ').map(Number);
  const mine = home === club;
  const [goals, against] = mine ? [homeGoals, awayGoals] : [awayGoals, homeGoals];
  const goalLines = await page.locator('[data-cm-scorer-col="mine"] > p').evaluateAll(rows =>
    rows.map(row => ({
      scorer: [...row.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent).join('').trim(),
      assist: [...row.children].map(child => child.textContent).find(text => text.includes('🅰')) ?? '',
    })).filter(row => row.scorer.startsWith('⚽')));
  assert.equal(goalLines.length, goals, `the report for ${home} v ${away} must name or mark all ${goals} goals for ${club}`);
  const credits = goalLines.flatMap(line => {
    const match = line.scorer.match(/^⚽\s+(.+?)\s+\d+(?:\+\d+)?'(?:\s+\((P|O\.G)\))?$/u);
    assert.ok(match, `could not read scorer line "${line.scorer}"`);
    if (match[2] === 'O.G') return [];
    return [{ goal: normal(match[1]), assist: normal(line.assist.replace(/^.*?🅰️?\s*/u, '')) }];
  });
  return { opp: mine ? away : home, score: `${goals}-${against}`, res: result(goals, against), credits };
}

export function signingReceipt(save, name) {
  const signing = save.seasonSignings.at(-1);
  assert.equal(signing?.dir, 'in', 'the transfer must append an incoming transaction');
  assert.equal(signing?.name, name, 'the receipt must name the player selected in the market');
  assert.ok(save.squad.some(player => player.name === name), 'the signed player must join the squad');
  assert.ok(save.transferLog.some(deal => deal.name === name && deal.to === save.clubName && deal.season === save.season
    && deal.fee === signing.fee && !deal.loan), `the transfer history must retain ${name}'s fee and destination`);
  return signing;
}

export function verifyManagerReview(save, reports, signings) {
  assert.equal(save.week, save.calendar.length, 'the review must finish the whole calendar');
  verifyFinalTable(save);
  assert.ok(signings.length > 0, 'the browser must complete at least one receipt-backed signing');
  assert.deepEqual(save.pendingSummary?.signings, save.seasonSignings, 'the review must show the saved transfer business');
  for (const signing of signings) assert.ok(save.seasonSignings.some(held =>
    held.name === signing.name && held.dir === signing.dir && held.fee === signing.fee), `the season lost the receipt for ${signing.name}`);

  const matches = save.resultLog;
  assert.deepEqual(matches.map(({ opp, score }) => ({ opp, score })),
    reports.map(({ opp, score }) => ({ opp, score })), 'the full-time reports must agree with the saved match scores');
  const league = matches.filter(match => match.competition === 'league');
  assert.equal(league.length, 38, 'the manager must complete all 38 league fixtures');
  const scores = save.pairResults.premier;
  for (const match of league) {
    assert.equal(save.calendar[match.week]?.type, 'league', 'each managed result must be in its calendar slot');
    const pair = match.home ? `${save.clubName}|${match.opp}` : `${match.opp}|${save.clubName}`;
    const [home, away] = scores[pair];
    const [mine, theirs] = match.home ? [home, away] : [away, home];
    assert.equal(match.res, result(mine, theirs), 'the league result must use the regulation score');
    assert.equal(match.score, [mine, theirs].join('-'), `the managed result differs from the league fixture ${pair}`);
  }

  const totals = new Map();
  for (const report of reports) {
    for (const { goal, assist } of report.credits) {
      for (const [name, key] of [[goal, 'goals'], [assist, 'assists']]) {
        if (!name) continue;
        const row = totals.get(name) ?? { goals: 0, assists: 0 };
        row[key]++;
        totals.set(name, row);
      }
    }
  }
  const squad = new Map();
  for (const player of save.squad) {
    const name = normal(player.name);
    const row = squad.get(name) ?? { goals: 0, assists: 0 };
    row.goals += player.seasonGoals;
    row.assists += player.seasonAssists;
    squad.set(name, row);
  }
  const scorers = [...squad].filter(([, stats]) => stats.goals > 0);
  assert.ok(scorers.length > 0, 'at least one retained player must have scored');
  for (const [name, stats] of squad) {
    assert.deepEqual(stats, totals.get(name) ?? { goals: 0, assists: 0 }, `full-time credits disagree with ${name}'s saved totals`);
  }
  const summary = save.pendingSummary;
  const row = save.table.find(entry => entry.club === save.clubName);
  assert.deepEqual([summary.points, summary.wins, summary.draws, summary.losses, summary.gf, summary.ga],
    [row.pts, row.w, row.d, row.l, row.gf, row.ga], 'review standings must match the final table');
  const record = save.history.find(entry => entry.season === save.season);
  assert.ok(record, 'the finished season must be archived before rollover');
  assert.deepEqual([record.club, record.position, record.points, record.leagueSize],
    [save.clubName, summary.position, row.pts, save.leagueClubs.length], 'the archived finish must match the review');
  return { record, scorers: scorers.length, managedFixtures: matches.length };
}


export function verifyManagerRollover(final, opening, record) {
  const held = opening.history.find(entry => entry.season === final.season);
  assert.ok(held, 'rollover must keep the completed season record');
  const { leagueRecord, ...archive } = held;
  const { leagueRecord: earlierRecord, ...expected } = record;
  assert.deepEqual(archive, expected, 'rollover changed the completed season record');
  const { w, d, l, gf, ga } = final.table.find(row => row.club === final.clubName);
  assert.deepEqual(leagueRecord, earlierRecord ?? { w, d, l, gf, ga },
    'the rollover record must match the completed league results');
}

export async function managerScoreboard(page) {
  const verdict = page.getByRole('heading', { level: 2, name: /^(VICTORY|DRAW|DEFEAT|THROUGH|OUT)( \((PENS|AET)\))?$/i });
  const scoreLine = verdict.locator('..').getByText(/^\d+ - \d+$/);
  await scoreLine.waitFor({ timeout: 10000 });
  const score = scoreLine.locator('..');
  return score.locator(':scope > *').allInnerTexts();
}

export async function managerRaw(page, key = MANAGER_SAVE_KEY) {
  return page.evaluate(k => localStorage.getItem(k), key);
}

async function managerState(page) {
  const raw = await managerRaw(page);
  return { raw, save: decodeManager(raw) };
}

export async function finishGoldenPath(page, reports, signings, legacyRaw) {
  const reviewHeading = page.getByRole('heading', { level: 1, name: /^SEASON 1 COMPLETE$/i });
  await reviewHeading.waitFor();
  await page.waitForFunction(key => Boolean(JSON.parse(localStorage.getItem(key))?.pendingSummary), MANAGER_SAVE_KEY);
  const final = await managerState(page);
  const proof = verifyManagerReview(final.save, reports, signings);
  const control = structuredClone(final.save);
  const firstPlayedScore = Object.values(control.pairResults.premier)[0];
  const before = firstPlayedScore[0];
  firstPlayedScore[0]++;
  assert.notEqual(firstPlayedScore[0], before, 'the score control must actually alter a fixture');
  assert.throws(() => verifyFinalTable(control), /fixture results do not match the final table/,
    'changing one real result must break the final table check');
  console.log('   golden path: 380 scores, 20 final rows, ' + proof.managedFixtures + ' rendered results and ' + proof.scorers + ' retained scorers reconciled');
  console.log('   golden path control: one altered score failed table reconciliation');

  const slot = number => page.locator('[data-testid="cm-slot-' + number + '"]');
  const resume = number => slot(number).getByRole('button', { name: /^Resume Career$/i }).click({ timeout: 15000 });
  const reload = async () => {
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
    await resume(1);
  };
  const text = async () => normal(await page.locator('body').innerText());
  async function checkReview() {
    await reviewHeading.waitFor();
    const { club, position, points, topScorer, topAssister } = final.save.pendingSummary;
    const finish = club + ' · finished #' + position + ' with ' + points + ' pts';
    assert.ok((await text()).includes(finish), 'the review must display the saved finish and points');
    if (topScorer) await page.getByText('Your top scorer: ' + topScorer.name + ' (' + topScorer.goals + ' goals)', { exact: true }).waitFor();
    if (topAssister) await page.getByText('Your most assists: ' + topAssister.name + ' (' + topAssister.assists + ')', { exact: true }).waitFor();
    for (const signing of signings) {
      assert.ok((await text()).includes('🟢 IN ' + signing.name + ' ('), 'the review must list the arrival of ' + signing.name);
    }
  }
  await checkReview();
  await reload();
  await checkReview();
  assert.equal(await managerRaw(page), final.raw, 'review reload changed the saved season bytes');
  assert.equal(await managerRaw(page, LEGACY_SLOT_KEY), legacyRaw, 'the live season changed the separate legacy slot');

  const release = page.locator('[data-cm-deals-rest]');
  if (await release.isVisible() && await release.isEnabled()) await release.click();
  await page.getByRole('button', { name: /^Continue to Season 2$/i }).click();
  await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.season === 2, MANAGER_SAVE_KEY);
  const opening = await managerState(page);
  const firstFixture = page.locator('[data-cm-next-match]');
  await firstFixture.waitFor({ timeout: 15000 });
  assert.equal(opening.save.clubName, final.save.clubName, 'continuing without a job offer must retain the club');
  assert.equal(opening.save.week, 0, 'the successor season must open before the first fixture');
  assert.equal(opening.save.pendingSummary, null);
  assert.ok(opening.save.calendar.some(entry => entry.type === 'league'), 'the next season must have league fixtures');
  assert.ok(opening.save.table.every(row => row.w + row.d + row.l === 0), 'the new league standings must start fresh');
  assert.ok(opening.save.squad.every(player => player.seasonGoals === 0 && player.seasonAssists === 0), 'new squad totals must start fresh');
  verifyManagerRollover(final.save, opening.save, proof.record);
  assert.equal(await managerRaw(page, FIRST_CHECKPOINT_KEY), final.raw, 'the rollover checkpoint must preserve exact review bytes');
  assert.equal(await managerRaw(page, LEGACY_SLOT_KEY), legacyRaw, 'rollover changed the separate legacy slot');
  const opponent = firstFixture.locator('[data-cm-next-side="opp"]');
  const firstOpponent = await opponent.innerText();
  assert.ok(firstOpponent && firstOpponent !== opening.save.clubName, 'the new fixture must show an opponent');
  await reload();
  await firstFixture.waitFor({ timeout: 15000 });
  assert.equal(await opponent.innerText(), firstOpponent, 'reload changed the opening fixture');
  assert.equal(await managerRaw(page), opening.raw, 'opening fixture reload changed the successor bytes');

  await page.locator('[data-cm-way="quick"]').click();
  await page.getByRole('heading', { level: 1, name: /^FULL TIME$/i }).waitFor();
  const firstReport = await readManagedReport(page, opening.save.clubName, await managerScoreboard(page));
  const afterMatch = await managerState(page);
  const logged = afterMatch.save.resultLog.at(-1);
  assert.deepEqual([logged.opp, logged.score], [firstOpponent, firstReport.score],
    'the first fixture score must settle in the successor save');
  if (logged.competition === 'league') assert.equal(logged.res, firstReport.res, 'league form must derive from the score');
  assert.equal(afterMatch.save.season, 2);
  assert.ok(afterMatch.save.week > opening.save.week);
  assert.equal(await managerRaw(page, FIRST_CHECKPOINT_KEY), final.raw, 'playing the fixture changed the saved review checkpoint');
  console.log('   golden path: reopened the exact review and checkpoint, then settled the first fixture of season two against ' + firstOpponent);

  await page.getByRole('button', { name: /^Continue$/i }).click();
  await page.locator('[data-testid="cm-show-slots"]').click();
  const legacy = decodeManager(legacyRaw);
  await resume(2);
  await page.getByRole('heading', { level: 1, name: legacy.clubName, exact: true }).waitFor({ timeout: 15000 });
  function progress(save) {
    return { club: save.clubName, season: save.season, week: save.week, table: save.table,
      calendar: save.calendar, results: save.resultLog, history: save.history };
  }
  assert.deepEqual(progress((await managerState(page)).save), progress(legacy), 'loading the legacy save altered its club, schedule or results');
  await page.locator('[data-testid="cm-show-slots"]').click();
  await resume(1);
  await page.getByRole('heading', { level: 1, name: opening.save.clubName, exact: true }).waitFor({ timeout: 15000 });
  assert.deepEqual(progress((await managerState(page)).save), progress(afterMatch.save), 'opening the legacy slot changed the new season');
  assert.equal(await managerRaw(page, FIRST_CHECKPOINT_KEY), final.raw, 'slot switching changed the review backup');
  console.log('   golden path: legacy ' + legacy.clubName + ' opened in season ' + legacy.season + ', week ' + legacy.week + '; slot one reopened its own result');
}

