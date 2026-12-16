import { Component, type ReactNode } from 'react';
import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import NflBoard from '@/components/front-office/FrontOfficeBoard';
import { loadNflCareerKit } from '@/components/front-office/nflCareerKitLoad';
import { nhlCareerKitLoader } from '@/components/nhl-front-office/nhlCareerKitLoad';
/* Round 1550: the board fetches its career kit when a screen needs it (FrontOfficeLazyDesk.test.tsx drives that);
   these cases drive the rules, so the kit is on the page before the board mounts. */
beforeAll(async () => { await loadNflCareerKit(); });
/* Round 1561: and the NHL board's, since its career bind (critic 1 of brief 1559) */
beforeAll(async () => { await nhlCareerKitLoader.load(); });
import NhlBoard from '@/components/nhl-front-office/NhlFrontOfficeBoard';
import { initLeague, generateDraftClass, runPlayoffs, simGame, REGULAR_WEEKS } from '@/lib/frontOffice';
import { nflTell } from '@/lib/frontOfficeGameDay';
import { initNhlLeague, nhlDraftClass, runNhlFoPlayoffs, nhlContributors, NHL_FO_ROUNDS } from '@/lib/nhlFrontOffice';
/* Round 1309: a save in the NFL playoffs holds its bracket */
import { NFL_POSTSEASON } from '@/lib/frontOfficePostseason';
import { openBracket } from '@/lib/gmBracket';
import MlbBoard from '@/components/mlb-front-office/MlbFrontOfficeBoard';
import NbaBoard from '@/components/nba-front-office/NbaFrontOfficeBoard';
import { initMlbLeague, MLB_ROUNDS, runMlbPlayoffs, simMlbRound } from '@/lib/mlbFrontOffice';
import { initNbaLeague, NBA_ROUNDS, runNbaPlayoffs, simRound } from '@/lib/nbaFrontOffice';
import { keyedRng } from '@/lib/keyedRng';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {}, SUPABASE_URL: 'https://fixture.invalid', SUPABASE_PUBLISHABLE_KEY: 'fixture-public-key' }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn() }) }));
vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), getCurrentPlayerName: () => null }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <p>TEST: route crashed</p> : this.props.children; }
}

type Saved = Record<string, any>;
const cases = [
  { sport: 'NFL', key: 'front-office-save-v1', Board: NflBoard, team: 'SEA', picker: 'Take over a front office', period: 'week', draft: generateDraftClass },
  { sport: 'NHL', key: 'nhl-front-office-save-v1', Board: NhlBoard, team: 'BOS', picker: 'Take over an NHL front office', period: 'round', draft: nhlDraftClass },
] as const;
const original = { NFL: initLeague(() => 0.52), NHL: initNhlLeague(() => 0.52) };
function save(sport: 'NFL' | 'NHL', team: string): Saved {
  const league = JSON.parse(JSON.stringify(original[sport]));
  league[sport === 'NFL' ? 'week' : 'round'] = 4;
  league.teams[team].wins = 2;
  league.teams[team].deadCap = [{ playerId: 'released-fixture', name: 'Simulation fixture', amount: 2.4, seasonsLeft: 2 }];
  league.teams[team].releasedThisSeason = ['released-fixture'];
  return { league, myTeam: team, phase: 'hub', titles: 2, seasonsPlayed: 3, draftClass: null, picksLeft: 0, mandate: null, trust: 61, fired: false, pressTilt: 1, seasonTradeLine: 'Simulation trade fixture', postseason: null };
}
beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

for (const c of cases) describe(`${c.sport} actual save recovery`, () => {
  function mount(raw: string) {
    localStorage.setItem(c.key, raw);
    localStorage.setItem('other-game-save', 'unrelated progress');
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    const removes = vi.spyOn(Storage.prototype, 'removeItem');
    const view = render(<Boundary><c.Board /></Boundary>);
    return { view, writes, removes };
  }
  it('restores current progress, contracts and counters without rewriting storage', () => {
    const saved = save(c.sport, c.team), tm = saved.league.teams[c.team];
    if (c.sport === 'NFL') { tm.depth = { WR: tm.players.filter((p: Saved) => p.pos === 'WR').map((p: Saved) => p.id).reverse() }; tm.tagUsedFor = saved.league.season; }
    else tm.contributors = nhlContributors(tm);
    const raw = JSON.stringify(saved);
    const { view, writes, removes } = mount(raw);
    const rosterButton = view.getByRole('button', { name: /^👔\s*Roster/ });
    expect(rosterButton).toBeVisible();
    expect(view.getByText(new RegExp(`${c.sport === 'NFL' ? 'Week' : 'Round'} 4/`))).toBeVisible();
    expect(view.queryByRole('alert')).toBeNull();
    expect(localStorage.getItem(c.key)).toBe(raw); expect(writes).not.toHaveBeenCalled(); expect(removes).not.toHaveBeenCalled();
    fireEvent.click(rosterButton);
    expect(view.getByText(saved.league.teams[c.team].players[0].name)).toBeVisible();
    expect(localStorage.getItem(c.key)).toBe(raw);
  });
  it('loads supported older saves and advances the same league once', () => {
    const saved = save(c.sport, c.team);
    for (const key of ['mandate', 'trust', 'fired', 'pressTilt', 'seasonTradeLine', 'postseason']) delete saved[key];
    for (const team of Object.values(saved.league.teams) as Saved[]) {
      delete team.deadCap; delete team.releasedThisSeason; delete team.depth; delete team.contributors;
    }
    const raw = JSON.stringify(saved), { view, writes } = mount(raw);
    expect(view.getByRole('button', { name: /^👔\s*Roster/ })).toBeVisible();
    expect(localStorage.getItem(c.key)).toBe(raw); expect(writes).not.toHaveBeenCalled();
    fireEvent.click(view.getByRole('button', { name: /^🏟️/ }));
    fireEvent.click(view.getByRole('button', { name: c.sport === 'NFL' ? /Play Week 4$/ : /Play Round 4$/ }));
    const next = JSON.parse(localStorage.getItem(c.key)!);
    expect(next.league[c.period]).toBe(5); expect(next.league.season).toBe(saved.league.season);
    expect(next.titles).toBe(2); expect(next.seasonsPlayed).toBe(3); expect(next.myTeam).toBe(c.team);
    expect(next.league.teams[c.team].players.length).toBeGreaterThan(0);
    expect(localStorage.getItem('other-game-save')).toBe('unrelated progress');
  });
  it('keeps the existing duplicate and missing entity ID repair', () => {
    const saved = save(c.sport, c.team), players = saved.league.teams[c.team].players;
    delete players[0].id; players[1].id = players[2].id;
    const raw = JSON.stringify(saved), { view } = mount(raw);
    expect(view.getByRole('button', { name: /^👔\s*Roster/ })).toBeVisible();
    expect(view.queryByRole('alert')).toBeNull(); expect(localStorage.getItem(c.key)).toBe(raw);
  });
  it('restores an in-progress draft with its remaining choices', () => {
    const saved = save(c.sport, c.team); saved.phase = 'draft'; saved.draftClass = c.draft(() => 0.52); saved.picksLeft = 1;
    saved.league[c.period] = c.sport === 'NFL' ? REGULAR_WEEKS : NHL_FO_ROUNDS;
    const raw = JSON.stringify(saved), { view, writes } = mount(raw);
    expect(view.getByText(saved.draftClass[0].name)).toBeVisible();
    expect(view.getByText(/You hold/)).toHaveTextContent('1 pick');
    expect(localStorage.getItem(c.key)).toBe(raw); expect(writes).not.toHaveBeenCalled();
  });
  it('keeps the older recap-to-draft migration without replaying a closed season', () => {
    const saved = save(c.sport, c.team); saved.phase = 'recap'; saved.league[c.period] = c.sport === 'NFL' ? 17 : 20;
    saved.league.champions.push({ season: saved.league.season, team: c.team }); delete saved.postseason;
    const raw = JSON.stringify(saved);
    const { view, writes } = mount(raw);
    expect(view.getByText(/You hold/)).toHaveTextContent(c.sport === 'NFL' ? '3 picks' : '2 picks');
    const next = JSON.parse(localStorage.getItem(c.key)!);
    expect(next.phase).toBe('draft'); expect(next.league).toEqual(saved.league);
    expect(next.titles).toBe(2); expect(next.seasonsPlayed).toBe(3);
    expect(writes).toHaveBeenCalledTimes(2);
    const [[backupKey], [activeKey]] = writes.mock.calls;
    expect(backupKey.startsWith(c.key + '.broken-')).toBe(true);
    expect(localStorage.getItem(backupKey) === raw).toBe(true);
    expect(activeKey).toBe(c.key);
  });
  it('restores the saved postseason recap without replaying or replacing it', () => {
    const saved = save(c.sport, c.team); saved.phase = 'recap'; saved.league[c.period] = c.sport === 'NFL' ? 17 : 20;
    saved.postseason = { ...(c.sport === 'NFL' ? runPlayoffs(saved.league.teams, () => 0.52) : runNhlFoPlayoffs(saved.league, () => 0.52)), gradeLine: 'Saved season verdict' };
    saved.league.champions.push({ season: saved.league.season, team: saved.postseason.champion });
    const raw = JSON.stringify(saved), { view, writes } = mount(raw);
    expect(view.getByText('Saved season verdict')).toBeInTheDocument(); expect(view.getByRole('button', { name: 'Go to the draft' })).toBeEnabled();
    expect(view.queryByRole('alert')).toBeNull(); expect(localStorage.getItem(c.key)).toBe(raw); expect(writes).not.toHaveBeenCalled();
  });

  it('continues to the draft with the real final and refuses its losing club as winner in either phase', () => {
    const saved = save(c.sport, c.team);
    saved.phase = 'recap';
    saved.league[c.period] = c.sport === 'NFL' ? REGULAR_WEEKS : NHL_FO_ROUNDS;
    const postseason = c.sport === 'NFL'
      ? runPlayoffs(saved.league.teams, () => 0.52) : runNhlFoPlayoffs(saved.league, () => 0.52);
    saved.postseason = { ...postseason, gradeLine: 'Saved season verdict' };
    if ('rounds' in postseason) {
      saved.postseason.rounds = postseason.rounds.map(round => ({
        ...round, games: round.games.map(game => nflTell(game, saved.league.teams, saved.league.season, round.name).game),
      }));
    }
    saved.league.champions.push({ season: saved.league.season, team: postseason.champion });
    const finalOf = (state: Saved) => c.sport === 'NFL'
      ? state.postseason.rounds.find((round: Saved) => round.name === 'Super Bowl').games[0]
      : state.postseason.series.find((series: Saved) => series.name === 'Stanley Cup Final');

    const raw = JSON.stringify(saved);
    const first = mount(raw);
    expect(first.view.getByText('Saved season verdict')).toBeInTheDocument();
    expect(first.writes).not.toHaveBeenCalled();
    fireEvent.click(first.view.getByRole('button', { name: 'Go to the draft' }));
    const draftBytes = localStorage.getItem(c.key)!;
    const draft = JSON.parse(draftBytes);
    expect(draft.phase).toBe('draft');
    expect(finalOf(draft)).toEqual(finalOf(saved));
    first.view.unmount();
    first.writes.mockRestore();
    first.removes.mockRestore();

    for (const valid of [raw, draftBytes]) {
      const changed = JSON.parse(valid);
      const final = finalOf(changed);
      expect(final.winner).toBe(postseason.champion);
      final.winner = final.winner === final.home ? final.away : final.home;
      const bytes = JSON.stringify(changed);
      expect(bytes).not.toBe(valid);
      const refused = mount(bytes);
      expect(refused.view.getByRole('alert')).toHaveTextContent("We couldn't open this save.");
      expect(refused.view.queryByText('Saved season verdict')).toBeNull();
      expect(refused.view.queryByRole('button', { name: 'Go to the draft' })).toBeNull();
      expect(localStorage.getItem(c.key)).toBe(bytes);
      expect(refused.writes).not.toHaveBeenCalled();
      refused.view.unmount();
      refused.writes.mockRestore();
      refused.removes.mockRestore();
    }
  });

  /* Round 1309: Week 18 is the playoffs, and a hub save there holds its bracket */
  const inBracket = (s: Saved) => { s.league.week = 18; s.playoffs = openBracket(NFL_POSTSEASON.formatFor(s.league.season)!, s.league.season, NFL_POSTSEASON.seeds(s.league)); };
  if (c.sport === 'NFL') it('restores a save in its playoffs with its bracket, without rewriting storage', () => {
    const saved = save(c.sport, c.team); inBracket(saved);
    const raw = JSON.stringify(saved), { view, writes, removes } = mount(raw);
    expect(view.queryByRole('alert')).toBeNull(); expect(view.getByRole('button', { name: /^👔\s*Roster/ })).toBeVisible();
    expect(localStorage.getItem(c.key)).toBe(raw); expect(writes).not.toHaveBeenCalled(); expect(removes).not.toHaveBeenCalled();
  });

  const corrupt: [string, (saved: Saved) => void][] = [
    ['zero period', s => { s.league[c.period] = 0; }],
    ['fractional period', s => { s.league[c.period] = 2.5; }],
    ['missing free agent pool', s => { delete s.league.freeAgents; }],
    ['null team roster', s => { s.league.teams[c.team].players = null; }],
    ['missing selected club', s => { s.myTeam = 'missing-club'; }],
    ['null draft entity', s => { s.draftClass = [null]; s.phase = 'draft'; s.picksLeft = 1; }],
    ['object cut ledger', s => { s.league.teams[c.team].deadCap = {}; }],
    ['unknown phase', s => { s.phase = 'not-a-screen'; }],
  ];
  if (c.sport === 'NFL') corrupt.push(
    ['missing schedule', s => { delete s.league.schedule; }],
    ['missing schedule week', s => { s.league.schedule[3] = null; }],
    ['a club scheduled against itself', s => {
      const game = s.league.schedule.flat().find((row: Saved) => row.home === c.team || row.away === c.team);
      s.league.week = game.week; game.home = c.team; game.away = c.team;
    }],
    ['a scheduled game won by a third club', s => {
      const game = s.league.schedule[0][0];
      game.winner = Object.keys(s.league.teams).find(club => club !== game.home && club !== game.away);
    }],
    ['a settled schedule game with the losing club as winner', s => {
      const original = simGame(s.league.schedule[0][0], s.league.teams, () => 0.52);
      const game = nflTell(original, s.league.teams, s.league.season, 'Week 1').game;
      game.winner = game.winner === game.home ? game.away : game.home;
      s.league.schedule[0][0] = game;
    }],
    ['an unplayed schedule game with points', s => {
      const game = s.league.schedule[0][0];
      expect(game).toMatchObject({ winner: '', homeScore: 0, awayScore: 0 });
      game.homeScore = 3;
    }],
    ['a playoff recap with an undecided result', s => {
      s.phase = 'recap'; s.league.week = REGULAR_WEEKS;
      s.postseason = runPlayoffs(s.league.teams, () => 0.52);
      const game = s.postseason.rounds[0].games[0];
      Object.assign(game, { winner: '', homeScore: 0, awayScore: 0 });
    }],
    ['unplayable eighteenth hub week', s => { s.league.week = 18; }],
    ['an eighteenth hub week with a bracket whose season already has a champion', s => { inBracket(s); s.league.champions.push({ season: s.league.season, team: c.team }); }],
  );
  else corrupt.push(
    ['out of range round', s => { s.league.round = 21; }],
    ['a completed series against the same club', s => {
      s.phase = 'recap'; s.league.round = NHL_FO_ROUNDS;
      s.postseason = runNhlFoPlayoffs(s.league, () => 0.52);
      const series = s.postseason.series[0];
      series.away = series.home; series.winner = series.home;
    }],
    ['a completed series won by a third club', s => {
      s.phase = 'recap'; s.league.round = NHL_FO_ROUNDS;
      s.postseason = runNhlFoPlayoffs(s.league, () => 0.52);
      const series = s.postseason.series[0];
      series.winner = Object.keys(s.league.teams).find(club => club !== series.home && club !== series.away);
    }],
    ['a completed series without its clinching win', s => {
      s.phase = 'recap'; s.league.round = NHL_FO_ROUNDS;
      s.postseason = runNhlFoPlayoffs(s.league, () => 0.52);
      const series = s.postseason.series[0];
      const total = series.winner === series.home ? 'homeWins' : 'awayWins';
      expect(series[total]).toBe(4);
      series[total] -= 1;
    }],
  );
  for (const [name, damage] of corrupt) it(`rejects ${name} before render and deletes only this save on request`, () => {
    const saved = save(c.sport, c.team); damage(saved); const raw = JSON.stringify(saved);
    const { view, writes, removes } = mount(raw);
    expect(view.queryByText('TEST: route crashed')).toBeNull();
    expect(view.getByText(c.picker)).toBeVisible();
    const alert = view.getByRole('alert');
    expect(alert).toHaveTextContent("We couldn't open this save.");
    expect(localStorage.getItem(c.key)).toBe(raw); expect(writes).not.toHaveBeenCalled(); expect(removes).not.toHaveBeenCalled();
    fireEvent.click(within(alert).getByRole('button', { name: 'Delete unusable save' }));
    expect(localStorage.getItem(c.key)).toBeNull(); expect(view.queryByRole('alert')).toBeNull();
    expect(localStorage.getItem('other-game-save')).toBe('unrelated progress'); expect(removes).toHaveBeenCalledExactlyOnceWith(c.key);
  });
  it('allows a fresh club to replace the unusable save without clearing another game', async () => {
    const saved = save(c.sport, c.team); delete saved.league.freeAgents;
    const { view } = mount(JSON.stringify(saved));
    fireEvent.click(view.getByRole('button', { name: c.sport === 'NFL' ? /Seattle Seahawks/ : /Boston Bruins/ }));
    /* Round 828: the NFL board fetches its roster chunk on the tap, so the new
       franchise is written a tick after the click, not inside it. Until then the
       unusable save must still be the one on disk. */
    /* The cold source transform of the full rating checkpoint exceeds the
       library's one-second wait. This bounds compilation and the actual save. */
    await waitFor(() => expect(Array.isArray(JSON.parse(localStorage.getItem(c.key)!).league.freeAgents)).toBe(true), { timeout: 4000 });
    const fresh = JSON.parse(localStorage.getItem(c.key)!);
    expect(fresh.myTeam).toBe(c.team); expect(fresh.league[c.period]).toBe(1); expect(fresh.titles).toBe(0); expect(fresh.seasonsPlayed).toBe(0);
    expect(Array.isArray(fresh.league.freeAgents)).toBe(true); expect(view.queryByRole('alert')).toBeNull();
    expect(localStorage.getItem('other-game-save')).toBe('unrelated progress');
  });
  it('offers the same recovery for malformed JSON', () => {
    const { view } = mount('{broken');
    expect(view.getByText(c.picker)).toBeVisible(); expect(view.getByRole('alert')).toHaveTextContent("We couldn't open this save.");
    expect(localStorage.getItem(c.key)).toBe('{broken');
  });
});

function playedPostseason(sport: 'NBA' | 'MLB') {
  const rng = keyedRng('front office fixture integrity forwarded ' + sport.toLowerCase());
  if (sport === 'MLB') {
    const league = initMlbLeague(rng);
    const myTeam = Object.keys(league.teams)[0];
    for (let round = 1; round <= MLB_ROUNDS; round += 1) {
      league.round = round;
      simMlbRound(league, myTeam, rng);
    }
    return { league, myTeam, postseason: runMlbPlayoffs(league, rng) };
  }
  const league = initNbaLeague(rng);
  const myTeam = Object.keys(league.teams)[0];
  for (let round = 1; round <= NBA_ROUNDS; round += 1) {
    league.round = round;
    simRound(league, myTeam, rng);
  }
  return { league, myTeam, postseason: runNbaPlayoffs(league, rng) };
}

for (const { sport, key, Board, finalName, resultLabel } of [
  { sport: 'MLB', key: 'mlb-front-office-save-v1', Board: MlbBoard, finalName: 'World Series', resultLabel: /^World Series: / },
  { sport: 'NBA', key: 'nba-front-office-save-v1', Board: NbaBoard, finalName: 'NBA Finals', resultLabel: /^Finals: / },
] as const) describe(`${sport} completed postseason authority`, () => {
  const season = playedPostseason(sport);
  season.league.champions.push({ season: season.league.season, team: season.postseason.champion });
  const original = JSON.stringify({
    ...season, phase: 'recap', titles: Number(season.myTeam === season.postseason.champion), seasonsPlayed: 1,
    draftClass: null, picksLeft: 0, postseason: { ...season.postseason, gradeLine: 'Saved season verdict' },
  });
  const mount = (raw: string) => {
    localStorage.setItem(key, raw);
    const writes = vi.spyOn(Storage.prototype, 'setItem').mockClear();
    const view = render(<Boundary><Board /></Boundary>);
    return { view, writes };
  };

  it('can continue a genuine recap to the draft and refuses the same final with a reversed winner', () => {
    const { view, writes } = mount(original);
    expect(view.getByText(resultLabel)).toBeInTheDocument();
    expect(view.getByText('Saved season verdict')).toBeInTheDocument();
    expect(localStorage.getItem(key)).toBe(original);
    expect(writes).not.toHaveBeenCalled();
    fireEvent.click(view.getByRole('button', { name: 'Go to the draft' }));
    const draft = localStorage.getItem(key)!;
    expect(JSON.parse(draft)).toMatchObject({ phase: 'draft', postseason: season.postseason });
    view.unmount();

    const reopened = mount(draft);
    expect(reopened.view.queryByRole('alert')).toBeNull();
    expect(localStorage.getItem(key)).toBe(draft);
    expect(reopened.writes).not.toHaveBeenCalled();
    reopened.view.unmount();

    for (const valid of [original, draft]) {
      const damaged = JSON.parse(valid);
      const final = damaged.postseason.series.find((series: { name: string }) => series.name === finalName);
      expect(final.winner).toBe(season.postseason.champion);
      final.winner = final.winner === final.home ? final.away : final.home;
      const bytes = JSON.stringify(damaged);
      expect(bytes).not.toBe(valid);
      const refused = mount(bytes);
      expect(refused.view.getByRole('alert')).toHaveTextContent('This save has inconsistent postseason results. It is still stored.');
      expect(refused.view.queryByText(resultLabel)).toBeNull();
      expect(refused.view.queryByRole('button', { name: 'Go to the draft' })).toBeNull();
      expect(localStorage.getItem(key)).toBe(bytes);
      expect(refused.writes).not.toHaveBeenCalled();
      refused.view.unmount();
    }
  });

  it.each(['recap champion', 'final win total'])('refuses a contradictory %s without writing', field => {
    const damaged = JSON.parse(original);
    const final = damaged.postseason.series.find((series: { name: string }) => series.name === finalName);
    if (field === 'recap champion') {
      damaged.postseason.champion = final.winner === final.home ? final.away : final.home;
      expect(damaged.postseason.champion).not.toBe(final.winner);
    } else {
      const total = final.winner === final.home ? 'homeWins' : 'awayWins';
      expect(final[total]).toBe(4);
      final[total] -= 1;
    }
    const bytes = JSON.stringify(damaged);
    expect(bytes).not.toBe(original);
    const { view, writes } = mount(bytes);
    expect(view.getByRole('alert')).toHaveTextContent('This save has inconsistent postseason results. It is still stored.');
    expect(localStorage.getItem(key)).toBe(bytes);
    expect(writes).not.toHaveBeenCalled();
  });

  it('keeps a legal partial recap and follows the earlier draft path when there is no postseason', () => {
    const partial = JSON.parse(original);
    partial.postseason.series = partial.postseason.series.filter((series: { name: string }) => series.name !== finalName);
    expect(partial.postseason.series).toHaveLength(season.postseason.series.length - 1);
    const bytes = JSON.stringify(partial);
    const held = mount(bytes);
    expect(held.view.getByText('Saved season verdict')).toBeInTheDocument();
    expect(held.view.queryByText(resultLabel)).toBeNull();
    expect(localStorage.getItem(key)).toBe(bytes);
    expect(held.writes).not.toHaveBeenCalled();
    held.view.unmount();

    delete partial.postseason;
    const legacy = mount(JSON.stringify(partial));
    expect(legacy.view.queryByRole('alert')).toBeNull();
    expect(legacy.view.queryByRole('button', { name: 'Go to the draft' })).toBeNull();
    expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({
      phase: 'draft', seasonsPlayed: 1, league: { teams: partial.league.teams, champions: partial.league.champions },
    });
  });
});
