// Only run after the board checks so the job market cannot change their random draws.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function rejoin(cm, { career, renewed, founders, label }) {
  const initial = cm.engineRegistrations();
  const random = Math.random;
  const key = label.replaceAll(' ', '_') + '.json';
  Math.random = cm.keyedRng('back-to-work|' + key);
  const stats = { founders: 0, active: 0, retired: 0, released: 0, renewed: 0, kept: 0, retiredRenewals: 0, reloads: 0 };
  const read = c => {
    const loaded = cm.loadCareer(JSON.stringify(cm.trimCareer(c)));
    assert.ok(loaded && cm.boardMaySack(loaded) && !cm.postsScore(loaded), label);
    stats.reloads++;
    return loaded;
  };
  try {
    const c = read(career);
    assert.ok(c.sacked && c.customClub, label);
    const real = c.customClub.replacedClub;
    let out = read(cm.enterWilderness(c)), next;
    for (let week = 0; week <= 26; week++) {
      assert.equal(out.wilderness.formerClub, c.clubName, label);
      for (const { club } of out.wilderness.offers) {
        const before = JSON.stringify(out);
        next = cm.acceptWildernessJob(out, club);
        assert.equal(JSON.stringify(out) === before, true, label + ' job mutated the old save');
        if (next) {
          assert.equal(next.clubName, club, label);
          break;
        }
      }
      if (next) break;
      out = read(cm.wildernessWeek(out));
    }
    assert.ok(next, label + ' no job');
    const joined = read(next);
    assert.equal(joined.season, c.season + 1, label);
    assert.notEqual(joined.clubName, c.clubName, label);
    assert.ok(!joined.customClub && !joined.sacked && !joined.wilderness, label);
    assert.equal(joined.week, 0, label);
    assert.equal(new Set(joined.xiIds).size, 11, label);
    assert.ok(joined.xiIds.every(id => joined.squad.some(p => p.id === id)), label);
    const held = cm.worldRosterView(joined);
    const roster = cm.worldRosterFor(joined, real);
    assert.ok(held && !held.records.some(r => r.owner === c.clubName), label + ' old owner still registered');
    for (const p of c.squad.filter(p => founders.some(([id, name]) => p.id === id && name === p.name))) {
      stats.founders++;
      const record = held.records.find(r => r.key === p.worldRosterKey);
      const ref = label + ' ' + p.name;
      assert.ok(record, ref + ' no record');
      assert.equal(record.player.name, p.name, ref);
      const active = record.status === 'owned';
      assert.equal(record.owner, active ? real : null, ref);
      assert.equal(roster.filter(r => r.worldRosterKey === record.key).length, Number(active), ref + ' team sheet');
      if (joined.clubName !== real) assert.ok(!joined.squad.some(r => r.worldRosterKey === record.key), ref);
      if (active) stats.active++;
      else if (record.status === 'retired') stats.retired++;
      else stats.released++;
      if (renewed.some(r => r.id === p.id)) {
        stats.renewed++;
        if (!active) {
          assert.equal(record.status, 'retired', ref);
          stats.retiredRenewals++;
          continue;
        }
        assert.equal(record.player.contractYears, p.contractYears - 1, ref);
        assert.equal(record.player.wage, p.wage, ref);
        assert.ok(!joined.freeAgents.some(r => r.worldRosterKey === record.key), ref);
        stats.kept++;
      }
    }
    assert.equal(stats.renewed, renewed.length, label);
    const opener = read(cm.playNextEntry(joined, { skipHalftime: true, noCoach: true }).state);
    assert.equal(opener.clubName, joined.clubName);
    assert.ok(opener.week > 0);
    assert.ok(!cm.worldRosterView(opener).records.some(r => r.owner === c.clubName));
    // Optional fixtures for the browser pass. Only use a new local output directory.
    if (process.env.CM_JOB_FIXTURES) {
      assert.match(key, /^[a-z0-9_]+\.json$/i);
      const saved = cm.trimCareer(out);
      const players = held.records.filter(r => c.squad.some(p => p.worldRosterKey === r.key))
        .map(r => [r.key, r.status, r.owner, r.player.wage, r.player.contractYears]);
      assert.ok(players.length);
      writeFileSync(join(process.env.CM_JOB_FIXTURES, key), JSON.stringify({ saved, job: joined.clubName, players }), { flag: 'wx' });
    }
    console.log('RETURN', label, real, 'to', joined.clubName, JSON.stringify(stats));
    return stats;
  } finally {
    Math.random = random;
    cm.restoreEngineRegistrations(initial);
  }
}
