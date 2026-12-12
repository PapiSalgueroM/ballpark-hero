import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  beginLeagueCoachSeason, ensureEraRosters, finishSeason, loadCareer, marketForScreen,
  playNextEntry, startCareer, startNextSeason, worldRosterFor, worldYear, type CareerState,
} from './clubManager';
import { entryDatesOf } from './clubManagerCalendar';
import { turnOnNoSack } from './clubManagerStart';
import { worldRosterView } from './clubManagerWorldRoster';
import { dateKey } from './calDate';
import { keyedRng } from './keyedRng';
import './clubManagerTactics';

afterEach(() => vi.restoreAllMocks());

function advance(career: CareerState): CareerState {
  const result = playNextEntry(career, { skipHalftime: true, noCoach: true });
  if (result.kind === 'seasonOver') return startNextSeason(finishSeason(result.state).state);
  expect(result.state.week).toBeGreaterThan(career.week);
  return result.state;
}

describe('Club Manager dated historical debut intake', () => {
  it.each([
    { era: 'era2015', club: 'Monaco', owner: 'Monaco', name: 'Kylian Mbappé', age: 16, date: 20151202 },
    { era: 'era2020', club: 'Arsenal', owner: 'Barcelona', name: 'Lamine Yamal', age: 15, date: 20230429 },
  ])('registers $name only after the date and keeps the one identity in a reloaded save', async row => {
    await ensureEraRosters(row.era);
    vi.spyOn(Date, 'now').mockReturnValue(1793000000000);
    vi.spyOn(Math, 'random').mockImplementation(keyedRng(`cm-dated-debut|${row.era}`));
    let state = turnOnNoSack(beginLeagueCoachSeason(startCareer(row.club, row.era, undefined, undefined, undefined, undefined,
      { historicalDebuts: 'historical-debuts-v1' })))!;
    const find = (career: CareerState) => worldRosterFor(career, row.owner).filter(p => p.n === row.name);
    expect(find(state)).toEqual([]);
    while (worldYear(state) <= Math.floor(row.date / 10000) && !find(state).length) {
      const before = state;
      state = advance(before);
      const played = state.season === before.season ? entryDatesOf(state)[state.week - 1] : entryDatesOf(state)[state.week];
      if (played && dateKey(played) < row.date) expect(find(state)).toEqual([]);
    }
    expect(find(state)).toEqual([expect.objectContaining({ n: row.name, a: row.age, worldRosterKey: expect.any(String) })]);
    expect(find(state)[0].g).toBeFalsy();
    const loaded = loadCareer(JSON.stringify(state))!;
    const key = find(state)[0].worldRosterKey;
    expect(find(loaded)[0].worldRosterKey).toBe(key);
    const next = advance(loaded);
    expect(worldRosterView(next)?.records.filter(entry => entry.key === key)).toHaveLength(1);
    if (row.owner === row.club) expect(next.squad.filter(p => p.worldRosterKey === key)).toHaveLength(1);
    else expect(marketForScreen(next).filter(player => player.name === row.name)).toEqual([expect.objectContaining({ club: row.owner })]);
    let summer = next;
    while (summer.season === next.season) summer = advance(summer);
    const records = worldRosterView(loadCareer(JSON.stringify(summer))!)?.records.filter(entry => entry.origin.name === row.name);
    expect(records).toEqual([expect.objectContaining({ key, player: expect.objectContaining({ age: row.age + 1 }) })]);
  }, 90000);

  it('leaves an unversioned historical save on its existing roster when the debut date passes', async () => {
    await ensureEraRosters('era2015');
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('cm-dated-debut|legacy'));
    let state = turnOnNoSack(startCareer('Monaco', 'era2015'))!;
    while (state.week < 30) state = advance(state);
    expect(worldRosterFor(state, 'Monaco').some(p => p.n === 'Kylian Mbappé')).toBe(false);
    expect(state.historicalDebuts).toBeUndefined();
  }, 30000);
});
