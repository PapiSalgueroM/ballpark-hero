import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { SackedCareerSummary } from '@/components/club-manager/SackedCareerSummary';
import JobHuntCard from '@/components/club-manager/JobHuntCard';
import { InboxCard } from '@/components/club-manager/InboxCard';
import {
  acceptWildernessJob, enterWilderness, finishAfterDismissal, wildernessWeek,
  applyForJob, managerJobAvailable, careerLeagueOf, evalWorldUcl, fixtureFor, goldenBootTable, groupHistoryAtMove, leagueBoardsOf,
  joinClubInSummer, loadCareer, myLeagueMatchesLeft, playNextEntry,
  registerLeagueOverrides, startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { OCT_2020, ensureAllEraRosters } from '@/lib/clubManagerEras';
import { germanOfferRecord } from '@/lib/clubManagerGermanAppointment';
import { UCL_GROUP_LEDGER } from '@/lib/clubManagerUclGroups';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { keyedRng } from '@/lib/keyedRng';

const options = { historicalGermanPyramid: 1, historicalGermanTier: 1, historicalMatchdayCover: 1,
  europeanSeasonRules: true, europeanKnockoutRules: 1, historicUclField: true } as const;
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)))!;

function playUntil(s: CareerState, stop: (c: CareerState) => boolean) {
  for (let i = 0; i < 100 && !stop(s) && s.week < s.calendar.length; i++) {
    s = playNextEntry(s, { skipHalftime: true, noCoach: true }).state;
  }
  expect(stop(s)).toBe(true);
  return reload(s);
}


it.each([undefined, 1, OCT_2020] as const)('finishes the German season after dismissal abroad, roster %s', roster2020 => {
  const start = startCareer('Parma', 'era2020', undefined, undefined, undefined, undefined, { ...options, roster2020 });
  const mid = playUntil(start, c => c.week >= 7);
  let out = enterWilderness({ ...mid, sacked: true });
  for (let i = 0; i < 12 && !out.wilderness!.offers.length; i++) out = wildernessWeek(out);
  out = reload(out);
  const target = out.wilderness!.offers[0].club;
  const before = JSON.stringify(out);
  const world = out.world!.bundesliga2020.table;
  expect(world.some(t => t.w + t.d + t.l < 34)).toBe(true);
  const closed = finishAfterDismissal(out);
  expect(closed.world!.bundesliga2020.table.every(t => t.w + t.d + t.l === 34)).toBe(true);
  expect(closed.bundesligaPlayoff?.tie.winner).toBeTruthy();
  expect(closed.history).toEqual(out.history);
  expect(closed.resultLog).toEqual(out.resultLog);

  const hired = acceptWildernessJob(out, target)!;
  expect(JSON.stringify(out)).toBe(before);
  const next = reload(hired);
  expect(next.clubName).toBe(target);
  expect(next.season).toBe(2);
  expect(next.roster2020).toBe(roster2020);
  expect(next.worldSeed).toBe(start.worldSeed);
  expect(next.leagueOverrides).toEqual(hired.leagueOverrides);
  const { bundesliga2020: first, zweite2020: second } = next.leagueOverrides!;
  expect([first.length, second.length, new Set([...first, ...second]).size]).toEqual([18, 18, 36]);
  expect(reload({ ...next, leagueOverrides: undefined })).toBeNull();
  expect(acceptWildernessJob(next, target)).toBeNull();

  // Missing played results cannot be filled in from future weeks.
  const incomplete = reload(out);
  const scores = incomplete.pairResults!.bundesliga2020;
  delete scores[Object.keys(scores)[0]];
  const damaged = JSON.stringify(incomplete);
  expect(acceptWildernessJob(incomplete, target)).toBeNull();
  expect(JSON.stringify(incomplete)).toBe(damaged);
});

function readyToApply(year: number, club: string, waitForSemi = false) {
  const s = startCareer(club, 'era' + year, undefined, undefined, undefined, undefined, options);
  return playUntil(turnOnNoSack(s), c => waitForSemi ? !!c.cupBracket?.some(t => t.round === 'SF')
    : myLeagueMatchesLeft(c) <= 22);
}

function accepted(ready: CareerState, to?: string) {
  const name = to ?? ready.cupBracket!.find(t => t.round === 'SF' && t.away !== ready.clubName)!.away;
  vi.mocked(Math.random).mockReturnValueOnce(0.4).mockReturnValueOnce(0.001);
  const sent = applyForJob(ready, name)!;
  const answer = playUntil(sent, c => c.jobHunt?.open?.status !== 'pending');
  expect(answer.jobHunt?.open?.status).toBe('accepted');
  return answer;
}

// Both 2020 branches start at the same Hamburg matchday. Play those weeks
// once, then fork the save AND the random stream before either application.
let hamburg: { save: string; draws: number };
beforeAll(async () => {
  await ensureAllEraRosters();
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('German appointments'));
  try {
    const ready = readyToApply(2020, 'Hamburg');
    hamburg = { save: JSON.stringify(ready), draws: random.mock.calls.length };
  } finally {
    random.mockRestore();
    registerLeagueOverrides(null);
  }
});
function fromHamburg() {
  const rng = keyedRng('German appointments');
  for (let i = 0; i < hamburg.draws; i++) rng();
  vi.mocked(Math.random).mockImplementation(rng);
  const ready: CareerState = JSON.parse(hamburg.save);
  registerLeagueOverrides(ready.leagueOverrides ?? null);
  return ready;
}
beforeEach(() => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('German appointments'));
});
afterEach(() => { cleanup(); registerLeagueOverrides(null); vi.restoreAllMocks(); });

it('keeps historical job offers in the dismissed manager’s own divisions when another save is active', () => {
  const main = startCareer('Reims', 'era2020', undefined, undefined, undefined, undefined, options);
  const out = enterWilderness({ ...main, sacked: true });
  expect(out.leagueOverrides?.zweite2020).toBeUndefined();
  const draw = (initial = out) => Array.from({ length: 16 }, (_, i) => {
    const rng = keyedRng('Reims jobs|' + i);
    let state = initial;
    for (let week = 0; week < 8 && !state.wilderness!.offers.length; week++) state = wildernessWeek(state, rng);
    const { weeksOut, offers } = state.wilderness!;
    expect(offers.length).toBeGreaterThan(0);
    return { weeksOut, offers, next: rng() };
  });
  const expected = draw();
  const active = fromHamburg();
  expect(active.leagueOverrides!.zweite2020).toContain('Hamburg');
  const actual = draw();
  expect(actual).toEqual(expected);
  expect(actual.flatMap(item => item.offers).every(o => managerJobAvailable(out, o.club))).toBe(true);
  const resumed = reload(out);
  expect(resumed.wilderness).toEqual(out.wilderness);
  expect(draw(resumed)).toEqual(expected);
});

it('explains an old offer from a missing division and keeps the valid job and the wait button working', () => {
  const main = startCareer('Reims', 'era2020', undefined, undefined, undefined, undefined, options);
  let state = enterWilderness({ ...main, sacked: true });
  const rng = keyedRng('Reims jobs|1');
  for (let i = 0; i < 8 && !state.wilderness!.offers.length; i++) state = wildernessWeek(state, rng);
  const valid = state.wilderness!.offers[0];
  const stale = { ...valid, club: 'Hamburg' };
  const c = reload({ ...state, wilderness: { ...state.wilderness!, offers: [stale, valid] } });
  expect(acceptWildernessJob(c, stale.club)).toBeNull();
  const original = JSON.stringify(c);
  const g = { startNew: vi.fn(), takeJob: vi.fn(), waitAWeek: vi.fn() };
  render(<SackedCareerSummary c={c} g={g} />);
  expect(screen.getByText(/Hamburg isn’t in your leagues/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Take the Hamburg job' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Take the ' + valid.club + ' job' }));
  expect(g.takeJob).toHaveBeenCalledWith(valid.club);
  fireEvent.click(screen.getByRole('button', { name: /Wait a week/ }));
  expect(g.waitAWeek).toHaveBeenCalledOnce();
  expect(JSON.stringify(c)).toBe(original);
  const next = wildernessWeek(c, rng);
  expect(next.wilderness!.offers).toContainEqual(valid);
  expect(next.wilderness!.offers).not.toContainEqual(stale);
});

it('keeps same-week application messages distinct across reloads and independent of other careers', () => {
  const ready = fromHamburg();
  const note = applyForJob(ready, 'Bayern Munich')!.inbox![0];
  const prefix = 'msg-' + ready.season + '-' + ready.week + '-';
  const old = Array.from({ length: 8 }, (_, i) => ({ ...note, id: prefix + (8 - i) }));
  const saved = JSON.stringify({ ...ready, inbox: old });
  const send = () => applyForJob(loadCareer(saved)!, 'Bochum')!;
  const sent = send();
  expect(sent.inbox!.slice(1)).toEqual(old.slice(0, 7));
  expect(sent.inbox![0].id).toBe(prefix + '9');
  expect(new Set(sent.inbox!.map(m => m.id)).size).toBe(8);
  applyForJob(fromHamburg(), 'Bayern Munich');
  expect(reload(send()).inbox).toEqual(sent.inbox);

  const offer = accepted(fromHamburg(), 'Bochum');
  const booking = joinClubInSummer(reload(offer))!;
  expect(booking.inbox![0].id).not.toBe(offer.inbox![0].id);
  expect(booking.inbox!.some(m => m.id === offer.inbox![0].id && !!m.resolved)).toBe(true);
  expect(reload(booking).inbox).toEqual(booking.inbox);
});

it('keeps the destination rules of the save when changing jobs in the middle of a season', () => {
  const offer = accepted(fromHamburg(), 'Bayern Munich');
  const state = { ...offer, marketFit: true as const };
  const earlier = reload(joinClubNow(state)!);
  expect(earlier.playerDestinations).toBeUndefined();
  const current = reload(joinClubNow({ ...state, playerDestinations: 1 })!);
  expect(current.clubName).toBe('Bayern Munich');
  expect(current.playerDestinations).toBe(1);
  expect(current.marketFit).toBe(true);
});

it('keeps the 2020 score ledger, the previous club’s shuffled fixture list and the new manager’s starting record', () => {
  const s = accepted(fromHamburg(), 'Bayern Munich');
  const offered = germanOfferRecord(s, 'Bayern Munich')!;
  // Hamburg watches the draw. Bayern plays in it. Each of the six nights
  // moves from the watched competition into the playable group ledger.
  const watched = evalWorldUcl(s, 6)!;
  const scores = Object.fromEntries(watched.nights.slice(0, 6).flatMap(night =>
    night.fixtures.map(f => [f.home + '|' + f.away, [f.hg, f.ag]])));
  expect(Object.keys(scores)).toHaveLength(96);
  expect(s.pairResults?.[UCL_GROUP_LEDGER]).toBeUndefined();
  const original = JSON.stringify(s);
  registerLeagueOverrides(null);
  const joined = reload(joinClubNow(s)!);
  expect(JSON.stringify(s)).toBe(original);
  expect(joined.clubName).toBe('Bayern Munich');
  expect(careerLeagueOf(joined).id).toBe('bundesliga2020');
  expect(joined.handover?.played).toBe(offered.games);
  expect(joined.table.find(t => t.club === joined.clubName)?.pts).toBe(offered.points);
  expect(joined.leagueOverrides).toEqual(s.leagueOverrides);
  expect(joined.table).toEqual(s.world!.bundesliga2020.table);
  expect(joined.world!.zweite2020.table).toEqual(s.table);
  expect(joined.world!.zweite2020.fixtureClubs).toEqual(s.leagueClubs);
  expect(joined.world!.zweite2020.recordedBook?.s).toBe(s.leagueBook?.s);
  expect(joined.leagueBook?.s).toBe(s.world!.bundesliga2020.recordedBook?.s);
  expect(joined.pairResults).toEqual({ ...s.pairResults, [UCL_GROUP_LEDGER]: scores });
  expect(groupHistoryAtMove(joined)?.scores).toEqual(scores);
  const games = joined.resultLog!.filter(g => g.competition === 'uclGroup');
  expect(games).toHaveLength(6);
  for (const game of games) {
    const [home, away] = scores[game.home ? joined.clubName + '|' + game.opp : game.opp + '|' + joined.clubName];
    expect(game.score).toBe(game.home ? home + '-' + away : away + '-' + home);
  }
  for (const group of [joined.uclGroup!, ...joined.uclWorld!]) {
    expect(group.matchday).toBe(6);
    for (const row of group.table) {
      const games = watched.nights.slice(0, 6).flatMap(night => night.fixtures)
        .filter(f => row.club === f.home || row.club === f.away);
      expect(games).toHaveLength(6);
      const results = games.map(f => row.club === f.home ? [f.hg!, f.ag!] : [f.ag!, f.hg!]);
      const wins = results.filter(([a, b]) => a > b).length;
      const draws = results.filter(([a, b]) => a === b).length;
      expect(row).toMatchObject({
        w: wins, d: draws, l: 6 - wins - draws, pts: 3 * wins + draws,
        gf: results.reduce((n, [a]) => n + a, 0), ga: results.reduce((n, [, b]) => n + b, 0),
      });
    }
  }
  expect(joined.careerStats.played).toBe(s.careerStats.played);
  const next = playUntil(joined, c => myLeagueMatchesLeft(c) < myLeagueMatchesLeft(joined));
  for (const id of ['bundesliga2020', 'zweite2020']) {
    expect(Object.keys(next.pairResults![id])).toHaveLength((offered.games + 1) * 9);
    for (const [key, score] of Object.entries(s.pairResults![id])) expect(next.pairResults![id][key]).toEqual(score);
  }
});

it('shows the same Bochum offer in the inbox and on the Manager panel without changing the save', () => {
  const s = accepted(fromHamburg(), 'Bochum');
  const join = vi.fn(), answer = vi.fn();
  const before = JSON.stringify(s);
  const record = germanOfferRecord(s, 'Bochum')!;
  const view = render(<JobHuntCard c={s} onApply={vi.fn()} onJoinNow={join} onJoinSummer={vi.fn()} />);
  const preview = () => screen.getByRole('region', { name: 'Season you’ll inherit' }).textContent;
  const inPanel = preview();
  expect(inPanel).toContain(record.points + ' pts from ' + record.games + ' games');
  expect(inPanel).toContain(record.cup);
  expect(record.player).toBeDefined();
  expect(inPanel).toContain(record.player!.name);
  expect(inPanel).toContain(record.player!.goals + ' league goal');
  fireEvent.click(screen.getByRole('button', { name: /Join Bochum now/ }));
  expect(join).toHaveBeenCalledTimes(1);
  view.rerender(<InboxCard career={s} onAnswer={answer} />);
  expect(preview()).toBe(inPanel);
  fireEvent.click(screen.getByRole('button', { name: /Join Bochum now/ }));
  expect(answer).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(s)).toBe(before);
  const joined = reload(joinClubNow(s)!);
  const race = (state: CareerState) => goldenBootTable(state, 600).map(r => [r.club, r.name, r.goals]);
  expect(race(joined)).toEqual(race(s));
  const scorer = joined.squad.find(p => p.name === record.player!.name)!;
  expect(scorer.comp?.league?.goals).toBe(record.player!.goals);
  expect(scorer.comp?.league?.assists).toBe(record.player!.assists);
  expect(JSON.stringify(s)).toBe(before);
});

it('keeps older scores without granting awards for guessed player totals', () => {
  const s = accepted(readyToApply(2015, '1860 München'), 'Bayern Munich');
  delete s.world!.bundesliga2015.recordedBook;
  const older = reload(s);
  const record = germanOfferRecord(older, 'Bayern Munich')!;
  expect(record.player).toBeUndefined();
  const joined = reload(joinClubNow(older)!);
  expect(joined.table).toEqual(older.world!.bundesliga2015.table);
  expect(leagueBoardsOf(joined)?.from).toBe(record.games);
});

it('inherits the semifinal opponent, venue, goal credits and settled ties when accepting a job', () => {
  const s = accepted(readyToApply(2005, '1860 München', true));
  const joined = reload(joinClubNow(s)!);
  const club = joined.clubName;
  expect(joined.cupRound).toBe('SF');
  expect(joined.domesticCupScorers).toEqual(s.domesticCupScorers);
  expect(joined.cupBracket).toEqual(s.cupBracket!.map(t => ({ ...t, mine: t.home === club || t.away === club })));
  const tie = joined.cupBracket!.find(t => t.mine && t.round === 'SF')!;
  expect(tie.away).toBe(club);
  const preview = fixtureFor(joined, joined.calendar.find(e => e.cupRound === 'SF')!)!;
  expect(preview.home).toBe(false);
  expect(preview.opponent).toBe(tie.home);
  expect(joined.resultLog?.filter(e => e.competition === 'cup')).toHaveLength(2);
});

it('refuses an incomplete league or cup record without consuming the offer and leaves the summer option open', () => {
  const s = accepted(readyToApply(2015, '1860 München'), 'Bayern Munich');
  const missing = reload(s);
  const results = missing.pairResults!.zweite2015;
  delete results[Object.keys(results)[0]];
  const invalid = reload(s);
  invalid.cupBracket![0].winner = 'Arsenal';
  for (const broken of [missing, invalid]) {
    const before = JSON.stringify(broken);
    expect(germanOfferRecord(broken, 'Bayern Munich')).toBeNull();
    expect(joinClubNow(broken)).toBeNull();
    expect(JSON.stringify(broken)).toBe(before);
    const summer = vi.fn();
    const view = render(<JobHuntCard c={broken} onApply={vi.fn()} onJoinNow={vi.fn()} onJoinSummer={summer} />);
    expect(screen.getByText(/can’t confirm the results/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Join Bayern Munich now/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Join in the summer/ }));
    expect(summer).toHaveBeenCalledTimes(1);
    view.rerender(<InboxCard career={broken} onAnswer={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /Join Bayern Munich now/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Join them in the summer/ })).toBeTruthy();
    view.unmount();
  }
});
