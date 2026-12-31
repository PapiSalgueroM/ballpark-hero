// Complete the league through the game, then let the browser handle the
// entire final. The score, winner, and Supercup entrants are never injected.
export async function playDomesticFinals({ engine, verify, sign, seeded, assert }) {
  const clubs = engine.FALLBACK_CLUBS;
  const signed = sign('Bayern Munich', 'Germany');
  let day = seeded(1388356951, () => engine.advanceProSeason(signed, clubs, true, false, false, true));
  for (let i = 0; i < 70; i++) {
    const v = engine.readPendingPlayedLeague(day);
    if (v.state === 'finished') break;
    day = engine.advanceCareerPlayedLeague(day, clubs, v.pending
      ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
      : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
      : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' });
  }
  assert.equal(engine.domesticFinalView(day, clubs)?.cup, 'DFB-Pokal');
  for (const [width, aim, win] of [[320, 'Left', false], [1366, 'Centre', true]]) {
    await verify(width, day, async ({ press, button, page, resume, read, inspect }) => {
      await inspect(page.locator('[data-cup-offer]'), 'final-offer');
      await press(button('Play the DFB-Pokal final'));
      const clock = page.locator('[data-live-minute]');
      const call = clock.locator('[data-live-call="commit"]');
      const speed = async () => {
        await press(button('Match speed 1×'));
        await press(button('Match speed 2×'));
      };
      await speed();
      await call.waitFor();
      await inspect(clock, 'final-decision');
      await press(call);
      await button('Start second half').waitFor();
      const first = await read();
      assert.deepEqual(first.pendingPlayedLeague.cupLive.game.calls, ['commit']);
      await resume();
      await press(button('Start second half'));
      await speed();
      await press(call);
      await press(button('Play extra time'));
      await speed();
      const next = button('Start second half');
      const order = engine.domesticFinalView(await read(), clubs).match.stop.minute;
      if (order > 105) await press(next);
      await press(call);
      if (order <= 105) await press(next);
      const kicks = page.getByRole('region', { name: 'Cup shootout' });
      await kicks.waitFor();
      assert.equal((await clock.locator('[data-live-score]').innerText()).replace(/\s/g, ''), '2–2');
      await press(kicks.getByRole('button', { name: aim }));
      await button('Confirm result').waitFor();
      await inspect(kicks, 'final-kicks');
      const branch = await read();
      assert.equal(branch.pendingPlayedLeague.cupLive.game.aim, aim.toLowerCase());
      await resume();
      await button('Confirm result').waitFor();
      assert.match(await kicks.innerText(), win ? /8-7/ : /2-4/);
      const recorded = engine.domesticFinalView(branch, clubs).duel.result.kicks;
      assert.equal(await kicks.locator('li').count(), recorded.length);
      assert.ok(win ? recorded.length > 10 : recorded.length < 10);
      await press(button('Confirm result'));
      await clock.waitFor({ state: 'detached' });
      await page.waitForFunction(() => !JSON.parse(localStorage.getItem('soccerCareerSave')).pendingPlayedLeague);
      const career = await read();
      const season = career.seasons.at(-1);
      assert.deepEqual([season.apps, season.goals, season.assists], [37, 7, 4]);
      assert.deepEqual(season.playedLeague, JSON.parse(JSON.stringify(day.pendingPlayedLeague.ledger)));
      assert.equal(season.domesticCup, win);
      assert.equal(season.cupRun.final.pensFor, win ? 8 : 2);
      assert.equal(season.cupRun.final.pensAgainst, win ? 7 : 4);
      assert.equal(career.phone.world.cups.Bundesliga, win ? 'Bayern Munich' : 'Dortmund');
      assert.equal(career.germanSupercupQualification.cupWinner, career.phone.world.cups.Bundesliga);
      console.log(width, 'DFB-Pokal', aim, 'won by', career.phone.world.cups.Bundesliga, 'with no duplicate credits');
    });
  }
}
