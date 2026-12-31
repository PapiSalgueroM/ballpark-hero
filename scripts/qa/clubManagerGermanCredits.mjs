import assert from 'node:assert/strict';

function playerRows(cm, career) {
  const boards = cm.leagueBoardsOf(career);
  assert.ok(boards, career.clubName);
  assert.equal(boards.from, null);
  return cm.recordedLeaguePlayers(boards.input, true)
    .filter(r => r.goals || r.assists || r.sheets)
    .map(r => [r.club, r.name, r.pos, r.goals, r.assists, r.sheets]).sort();
}

function otherRows(cm, league) {
  assert.ok(league.recordedBook);
  assert.ok(cm.bookFits(league.recordedBook, league.table));
  return cm.bookRows(league.recordedBook)
    .filter(r => r.goals || r.assists || r.cleanSheets)
    .map(r => [r.club, r.name, r.pos, r.goals, r.assists, r.cleanSheets]).sort();
}

function checkSquad(s) {
  const table = s.table.find(t => t.club === s.clubName);
  let goals = 0;
  for (const player of s.squad) {
    const lines = Object.values(player.comp ?? {});
    const sum = key => lines.reduce((n, line) => n + line[key], 0);
    assert.equal(sum('goals'), player.seasonGoals);
    assert.equal(sum('assists'), player.seasonAssists);
    assert.equal(sum('apps'), player.apps ?? 0);
    assert.ok(Math.abs(sum('ratingSum') - (player.ratingSum ?? 0)) < .001, player.name);
    const league = player.comp?.league;
    if (league?.goals || league?.assists) assert.ok(league.apps > 0, player.name);
    goals += league?.goals ?? 0;
  }
  assert.ok(goals <= table.gf);
}

// Compare each player's season irrespective of which side the manager is on.
// An unchanged top scorer would not catch a goal assigned to a different player.
export function creditCheck(cm, answered, joined, offer) {
  const from = cm.careerLeagueOf(answered).id, to = cm.careerLeagueOf(joined).id;
  const rows = playerRows(cm, joined);
  if (from === to) {
    assert.deepEqual(rows, playerRows(cm, answered));
    const race = s => cm.goldenBootTable(s, 600).map(r => [r.name, r.club, r.goals]);
    assert.deepEqual(race(joined), race(answered));
  } else {
    assert.deepEqual(rows, otherRows(cm, answered.world[to]));
    assert.deepEqual(otherRows(cm, joined.world[from]), playerRows(cm, answered));
  }
  if (offer) {
    const player = offer.player;
    assert.ok(player, joined.clubName);
    const line = rows.filter(r => r[0] === joined.clubName && r[1] === player.name);
    assert.equal(line.length, 1);
    assert.equal(line[0][3], player.goals);
    assert.equal(line[0][4], player.assists);
  }
  checkSquad(joined);
  console.log('League credits', joined.startYear, joined.clubName, rows.length);
}

export function checkDeparture(cm, reload, accepted) {
  const save = reload(accepted);
  const departing = save.squad.filter(p => p.comp?.league?.goals && !cm.releaseBlock(save, p))
    .sort((a, b) => b.comp.league.goals - a.comp.league.goals)[0];
  assert.ok(departing);
  const left = reload(cm.releasePlayer(save, departing.id));
  assert.ok(!left.squad.some(p => p.id === departing.id));
  const switched = reload(cm.joinClubNow(left));
  assert.deepEqual(playerRows(cm, switched), playerRows(cm, save));
  console.log('Departed player', save.startYear, departing.name, departing.comp.league.goals);
}

export function checkOldRecords(cm, reload, answered, id) {
  const name = answered.jobHunt.open.club;
  for (const change of [
    league => { delete league.recordedBook; },
    league => { league.recordedBook.s += '-wrong'; },
    league => { Object.values(league.recordedBook.c)[0].u++; },
  ]) {
    const old = reload(answered);
    change(old.world[id]);
    const before = JSON.stringify(old);
    const preview = cm.germanOfferRecord(old, name);
    assert.equal(preview.player, undefined);
    const inherited = reload(cm.joinClubNow(old));
    assert.equal(JSON.stringify(old), before);
    assert.deepEqual(inherited.table, old.world[id].table);
    const boards = cm.leagueBoardsOf(inherited);
    assert.equal(boards?.from, preview.games);
    assert.deepEqual(cm.recordedLeaguePlayers(boards.input, true).filter(p => p.goals || p.assists || p.sheets), []);
  }
}

// After taking the job, subsequent fixtures may increase totals. An
// already recorded goal, assist or clean sheet must never disappear.
export function checkRunIn(cm, start, end) {
  function compare(oldRows, current) {
    const key = r => JSON.stringify(r.slice(0, 3));
    const lookup = new Map(current.map(r => [key(r), r]));
    for (const row of oldRows) {
      const after = lookup.get(key(row));
      assert.ok(after, 'Lost ' + key(row));
      for (const n of [3, 4, 5]) assert.ok(after[n] >= row[n], 'Lost credit for ' + key(row));
    }
  }
  compare(playerRows(cm, start), playerRows(cm, end));
  const id = cm.careerLeagueOf(start).id;
  const league = (id === 'zweite' + start.startYear ? 'bundesliga' : 'zweite') + start.startYear;
  compare(otherRows(cm, start.world[league]), otherRows(cm, end.world[league]));
  checkSquad(end);
}
