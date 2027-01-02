import { expect, it } from 'vitest';
import { isoDate, parseIsoDate } from '@/lib/calDate';
import { VERIFIED_WINDOWS } from '@/lib/soccerConfirmedWindows';
import { premierLeagueRoundDates } from './premierLeagueCalendar';
import type { SeniorWindow } from './soccerCareerSeniorWindows';
import { nationsLeagueBreakApps, nationsLeagueInvitations, NATIONS_LEAGUE_2026_GROUPS, nationsLeagueCampaign, nationsLeague2026Fixtures } from '@/lib/soccerNationsLeague';
import { nationsLeagueMatchDays, nationsLeagueSchedule } from '@/lib/soccerNationsLeagueDates';

it('covers all 156 group games once in each team calendar, inside confirmed windows', () => {
  const venues = new Map<string, string[]>();
  for (const [group, members] of Object.entries(NATIONS_LEAGUE_2026_GROUPS)) {
    for (const team of members) {
      const games = nationsLeagueSchedule(2026, team);
      const days = games.map(g => g.day);
      expect(days).toEqual([...new Set(days)].sort());
      expect(days).toHaveLength(2 * (members.length - 1));
      for (const { day, home, away, group: key } of games) {
        expect(key).toBe(group);
        expect(isoDate(parseIsoDate(day))).toBe(day);
        expect(Object.values(VERIFIED_WINDOWS).filter(w => isoDate(w.start) <= day && isoDate(w.end) >= day)).toHaveLength(1);
        const fixture = [group, home, away].join('|');
        venues.set(fixture, [...(venues.get(fixture) ?? []), day]);
      }
    }
  }
  expect(venues.size).toBe(156);
  for (const { group, home, away } of nationsLeague2026Fixtures()) {
    const days = venues.get([group, home, away].join('|'));
    expect(days).toHaveLength(2);
    expect(days![0]).toBe(days![1]);
  }
  expect(nationsLeagueSchedule(2026, 'Brazil')).toEqual([]);
  expect(nationsLeagueSchedule(2028, 'England')).toEqual([]);
});

it('displays the published dates while keeping every opponent, result and player record together', () => {
  const form = { overall: 91, lastRating: 7.7, lastGoals: 19, position: 'ST', age: 24, isCaptain: false };
  for (const nation of Object.values(NATIONS_LEAGUE_2026_GROUPS).flat()) {
    const campaign = nationsLeagueCampaign(2026, 'dated ' + nation, nation, form)!;
    const before = JSON.stringify(campaign);
    const days = nationsLeagueMatchDays(campaign);
    const schedule = nationsLeagueSchedule(2026, nation);
    expect(days.filter(row => row.day).map(({ day, match }) => [day, match.home, match.away]))
      .toEqual(schedule.map(f => [f.day, f.home, f.away]));
    expect(days.slice(schedule.length).map(row => row.match)).toEqual(campaign.matches.slice(schedule.length));
    expect(new Set(days.map(row => row.match)).size).toBe(campaign.matches.length);
    for (const row of days) expect(campaign.matches.includes(row.match)).toBe(true);
    expect(JSON.stringify(campaign)).toBe(before);
  }
});

it('shows no dates on missing, duplicate, conflicting or future saved fixtures', () => {
  const campaign = nationsLeagueCampaign(2026, 'fence', 'England', null)!;
  const { matches } = campaign;
  expect(nationsLeagueMatchDays(campaign).slice(0, 6).map(row => row.day)).toEqual([
    '2026-09-26', '2026-09-29', '2026-10-03', '2026-10-06', '2026-11-12', '2026-11-15',
  ]);
  for (const replay of [
    { ...campaign, matches: matches.slice(1) },
    { ...campaign, matches: [matches[1], ...matches.slice(1)] },
    { ...campaign, group: 'A1' as const },
    { ...campaign, matches: [{ ...matches[0], venue: 'Neutral' as const }, ...matches.slice(1)] },
    { ...campaign, year: 2028 },
  ]) {
    expect(nationsLeagueMatchDays(replay)).toEqual(replay.matches.map(match => ({ match })));
  }
});

const form = { overall: 98, lastRating: 7.8, lastGoals: 21, position: 'ST', age: 24, isCaptain: true };
const path = [88, 94, 96, 97, 98] as const;
const game = (round: number) => ({ round, opponent: 'Wolves', home: false, date: premierLeagueRoundDates(2026)[round - 1] });
const windows: SeniorWindow[] = Object.values(VERIFIED_WINDOWS).map((period, i) => ({
  ...period, before: game(i ? 10 : 5), after: game(i ? 11 : 6), clashes: [], daysBefore: 1, daysAfter: 3,
}));

it('uses each country’s dated games and break rating without changing any world result', () => {
  let matches = 0;
  for (const nation of Object.values(NATIONS_LEAGUE_2026_GROUPS).flat()) {
    const schedule = nationsLeagueSchedule(2026, nation);
    const seed = 'timing ' + nation;
    const invitations = nationsLeagueInvitations(seed, nation, form, undefined, path, 38, windows, [], []);
    expect(invitations.map(c => c.overall)).toEqual([91, 94]);
    const legacy = nationsLeagueCampaign(2026, seed, nation, form, { path })!;
    const dated = nationsLeagueCampaign(2026, seed, nation, form, { path, invitations })!;
    const group = dated.matches.filter(m => m.stage === 'Group');
    expect(group.map(m => [m.home, m.away, m.playerOverall])).toEqual(schedule.map(g =>
      [g.home, g.away, g.day < '2026-11-01' ? 91 : 94]));
    expect(dated.table).toEqual(legacy.table);
    expect(dated.champion).toEqual(legacy.champion);
    expect(dated.matches.map(m => [m.home, m.away, m.homeGoals, m.awayGoals])).toEqual(
      nationsLeagueMatchDays(legacy).map(({ match: m }) => [m.home, m.away, m.homeGoals, m.awayGoals]));
    expect(dated.apps).toBe(dated.matches.filter(m => m.player).length);
    matches += group.length;
  }
  expect(matches).toBe(312);
});

it('blocks only exact club dates, including cup ties, without changing the next game', () => {
  const league = { ...game(6), date: parseIsoDate('2026-09-29') };
  const rescheduled = [{ ...windows[0], clashes: [league] }, windows[1]];
  function run(block: boolean) {
    const invitations = nationsLeagueInvitations('days', 'England', form, undefined, path, 38,
      block ? rescheduled : windows, block ? ['2026-10-06', '2026-11-11', '2026-09-31'] : [], []);
    return nationsLeagueCampaign(2026, 'days', 'England', form, { path, invitations })!;
  }
  const ordinary = run(false), blocked = run(true);
  expect(blocked.matches.slice(0, 6).map(m => m.duty ?? 'played')).toEqual(['played', 'league', 'played', 'cup', 'played', 'played']);
  for (const i of [1, 3]) {
    expect(blocked.matches[i].player).toBeUndefined();
    expect(blocked.matches[i].playerOverall).toBeUndefined();
  }
  expect(blocked.apps).toBe(ordinary.apps - 2);
  expect(blocked.unavailableApps).toBe(2);
  expect(blocked.goals).toBe(blocked.matches.reduce((n, m) => n + (m.player?.goals ?? 0), 0));
  expect(blocked.assists).toBe(blocked.matches.reduce((n, m) => n + (m.player?.assists ?? 0), 0));
  expect(blocked.matches[2]).toEqual(ordinary.matches[2]);
  expect(blocked.matches.slice(4)).toEqual(ordinary.matches.slice(4));
});

it('waits until the call-up floor is reached and never guesses from damaged ratings or other editions', () => {
  const invitations = nationsLeagueInvitations('growth', 'England', form, 92, path, 38, windows, [], []);
  const campaign = nationsLeagueCampaign(2026, 'growth', 'England', form, { path, invitations, debutFloor: 92 })!;
  expect(campaign.matches.slice(0, 4).every(m => m.duty === 'omitted' && !m.player)).toBe(true);
  expect(nationsLeagueBreakApps('growth', 'England', 2026, invitations[1])).toEqual(['2026-11-12', '2026-11-15']);
  expect(campaign.matches[4].playerOverall).toBe(94);
  expect(nationsLeagueInvitations('growth', 'England', form, 92, [90, 98], 38, windows, [], [])).toEqual([]);
  expect(nationsLeagueInvitations('growth', 'Brazil', form, 92, path, 38, windows, [], [])).toEqual([]);
  expect(nationsLeagueCampaign(2028, 'growth', 'England', form, { path, invitations }))
    .toEqual(nationsLeagueCampaign(2028, 'growth', 'England', form, { path }));
});
