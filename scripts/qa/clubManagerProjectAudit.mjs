// Four seasons of the fictional eight-club circuit. Ticket money belongs to
// Foundry Vale. Combined costs are a comparison, never a parent dividend.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = await mkdtemp(join(tmpdir(), 'cm-projects-'));
try {
  const outfile = join(dir, 'circuit.cjs');
  await build({ entryPoints: ['src/lib/clubManagerSecondClub.ts'], outfile, platform: 'node', format: 'cjs', bundle: true, logLevel: 'error' });
  const { CIRCUIT_DATES, PROJECT_YEARS, PROJECT_MINUTES, PROJECT_STARTS, SENIOR_PROJECTS, seniorCircuit } = createRequire(import.meta.url)(outfile);
  const terms = 500;
  const rows = [60, 68, 74, 82].map(openingRating => ({ openingRating, earnedMinutes: 0, starts: 0, withoutPlan: 0, pointsChange: 0 }));
  const net = [], reinforced = [];
  const lease = SENIOR_PROJECTS.stand;
  const points = circuit => circuit.table.find(t => t.slot === 0).pts;
  for (let seed = 1; seed <= terms; seed++) {
    let revenue = 0, reinforcedRevenue = 0;
    for (let season = 1; season <= PROJECT_YEARS; season++) {
      const club = { seed: 'project-' + seed };
      const play = (kind, openingRating, squad = false) => seniorCircuit({ ...club,
        ...(squad && { order: { season, plan: 'squad', spend: 4 } }),
        ...(kind && { project: { kind, season: 1, ...SENIOR_PROJECTS[kind] } }),
        ...(openingRating && { assignment: { season, openingRating } }),
      }, season, CIRCUIT_DATES);
      const stand = play('stand');
      assert.deepEqual(stand.table, play().table);
      assert.equal(stand.fixtures.filter(f => f.extraFans > 0).length, 7);
      revenue += Math.round(stand.project.extraGates * 10);
      // The second comparison holds the squad order fixed on both sides.
      // It estimates only the lease's marginal return.
      const squadStand = play('stand', undefined, true);
      assert.deepEqual(squadStand.table, play(undefined, undefined, true).table);
      reinforcedRevenue += Math.round(squadStand.project.extraGates * 10);
      for (const row of rows) {
        const coaching = play('coaching', row.openingRating), plain = play(undefined, row.openingRating);
        assert.ok(coaching.playingTime.starts >= PROJECT_STARTS);
        assert.ok(coaching.playingTime.minutes >= plain.playingTime.minutes);
        row.starts += coaching.playingTime.starts;
        row.earnedMinutes += Number(coaching.playingTime.minutes >= PROJECT_MINUTES);
        row.withoutPlan += Number(plain.playingTime.minutes >= PROJECT_MINUTES);
        row.pointsChange += points(coaching) - points(plain);
      }
    }
    net.push(revenue - Math.round((lease.fee + lease.contribution) * 10));
    reinforced.push(reinforcedRevenue - Math.round((lease.fee + lease.contribution) * 10));
  }
  const n = terms * PROJECT_YEARS;
  for (const amounts of [net, reinforced]) console.log('Stand lease, both contributions deducted', {
    squadOrder: amounts === reinforced, terms, minimum: Math.min(...amounts) / 10, maximum: Math.max(...amounts) / 10,
    mean: amounts.reduce((total, amount) => total + amount, 0) / (10 * terms), covered: amounts.filter(total => total >= 0).length });
  for (const row of rows) console.log(row.openingRating, { seasons: n, meanStarts: row.starts / n, minutesMet: row.earnedMinutes,
    minutesMetWithoutPlan: row.withoutPlan, meanPointsChange: row.pointsChange / n });
  assert.ok(rows.every(row => row.earnedMinutes >= row.withoutPlan));
  assert.ok(rows.at(-1).earnedMinutes > rows[0].earnedMinutes);
} finally {
  await rm(dir, { recursive: true, force: true });
}
