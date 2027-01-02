// Play ordinary fixtures through earned English shields and the 2029 world draw.
// No forced winners, changed calendar, squad edits or restored jobs.
// --manage uses the hub's fresh XI and attempts affordable renewals at review.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const folder = await mkdtemp(join(tmpdir(), 'cm-cup-calendar-'));
const outfile = join(folder, 'engine.cjs');
const originalRandom = Math.random;
const originalClock = Date.now;
try {
  await build({
    stdin: { resolveDir: process.cwd(), contents: `
      export * from '@/lib/clubManager';
      export { superCupView } from '@/lib/clubManagerWorldView';
      export { updateGlobalPlan, replayCup } from '@/lib/clubManagerCupSeries';
      export { actOnOffseasonFriendly } from '@/lib/clubManagerFriendlies';
      export { summerCupIncome } from '@/lib/clubManagerSummerCup';
    ` },
    bundle: true, outfile, platform: 'node', format: 'cjs', alias: { '@': resolve('src') }, logLevel: 'error',
  });
  const cm = createRequire(import.meta.url)(outfile);
  Date.now = () => Date.UTC(2026, 0, 15);
  const manage = process.argv.includes('--manage');
  let shields = 0, world = 0, entries = 0, paid = 0, games = 0, sackings = 0, renewals = 0;
  const reload = state => cm.loadCareer(JSON.stringify(cm.trimCareer(state)));
  for (let seed = 1; seed <= 12 && !(shields && world && entries); seed++) {
    let n = seed;
    Math.random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
    const club = seed % 2 ? 'Manchester City' : 'Arsenal';
    let c = cm.updateGlobalPlan(cm.startCareer(club, 'now', undefined, undefined, undefined, undefined, { marketFit: true }), 'balanced');
    for (let season = 1; season <= 3; season++) {
      assert.equal(c.season, season);
      const shield = cm.superCupView(c);
      assert.equal(shield.name, 'FA Community Shield');
      const dates = c.calendar.filter(entry => entry.night?.k === 'dsc');
      assert.equal(dates.length, Number(season > 1 && shield.mine && !shield.stub));
      if (season === 1) assert.equal(c.worldComps.dsc.skip, 'seasonOne');
      while (c.week < c.calendar.length && !c.sacked) {
        const week = c.week;
        if (manage) c = { ...c, xiIds: cm.autoPickXI(cm.withUpcomingMatchAvailability(c).squad, cm.FORMATIONS[c.formationIndex], true) };
        const step = cm.playNextEntry(c, { skipHalftime: true });
        c = step.state;
        assert.ok(!step.blocked && c.week > week, step.blocked || 'calendar stalled');
        if (step.kind === 'match') games++;
      }
      if (dates.length) {
        const played = cm.superCupView(c);
        assert.equal(played.matches.length, 1);
        const match = played.matches[0];
        assert.ok(match.mine && match.winner && !match.aet);
        assert.equal(!!match.pens, match.homeGoals === match.awayGoals);
        assert.equal(c.trophies.filter(t => t.name === shield.name && t.season === season && t.minor).length, Number(match.winner === club));
        assert.equal(cm.superCupView(reload(c)).winner, match.winner);
        console.log('Shield', seed, season, shield.clubs.map(t => t.club + ' as ' + t.why).join(' vs '),
          match.homeGoals, match.awayGoals, match.pens ? 'pens' : '90 min', match.winner);
        shields++;
      }
      if (c.sacked) { sackings++; console.log(seed, club, season, 'dismissed at week', c.week); break; }
      const finished = cm.finishSeason(c);
      c = finished.state;
      console.log(seed, club, season, 'finished', finished.summary.position, 'trophies', finished.summary.trophies);
      const record = c.cupSeries?.latest;
      const result = cm.replayCup(record);
      if (season === 3 && record?.year === 2029) {
        assert.equal(result.world.matches.length, 63);
        assert.equal(new Set(record.europe).size, 12);
        assert.equal(result.annual.length, 5);
        assert.deepEqual(cm.replayCup(reload(c).cupSeries.latest), result);
        const field = record.europe.includes(club);
        entries += Number(field);
        assert.equal(c.trophies.some(t => t.name === 'Club World Cup' && t.season === season), result.world.champion === club);
        console.log('2029', club, 'qualified', field, 'champion', result.world.champion, 'all 63 matches identical after reload');
        world++;
      }
      if (season === 3) break;
      if (manage) {
        const due = cm.expiringDeals(c).sort((a, b) => b.player.rating - a.player.rating);
        for (const { player } of due) {
          const signed = cm.renewContract(c, player.id);
          if (signed) { c = signed; renewals++; }
        }
      }
      if (!c.jobHunt?.summerMove) {
        for (const round of ['semi', 'decider']) {
          c = cm.actOnOffseasonFriendly(c, { type: 'cup', id: 'harbour', round, mentality: 'balanced' });
          assert.ok(c);
        }
      }
      const due = cm.summerCupIncome(c);
      c = cm.startNextSeason(reload(c));
      assert.equal(c.summerBudget?.preseasonPrize ?? 0, due);
      paid += Math.round(due * 100);
    }
  }
  console.log({ manage, games, sackings, renewals, shields, world, entries, prizeMillions: paid / 100 });
  assert.ok(shields && world && entries && paid, 'Need an earned Shield, a place in a 32-team edition and a paid tournament');
} finally {
  Math.random = originalRandom;
  Date.now = originalClock;
  await rm(folder, { recursive: true, force: true });
}
