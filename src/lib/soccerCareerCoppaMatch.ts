import { coppaRules } from './soccerCareerCoppaRules';
import { keyedRng } from './keyedRng';
import type { CoppaTie, Leg } from './soccerCareerCoppa';
import { changeCopaLeg, type CopaCalls } from './soccerCareerCopaLeg';
import { simulateShootout } from './soccerCareerCupMoments';
import type { DomesticAction, DomesticView } from './soccerCareerDomesticFinal';
import { matchMark, playLiveDuels, type LiveCall, type LiveMatch, type LiveTimeline } from './soccerCareerLiveMatch';
import { penaltyDuel, shotsFor, type PlayoffLeg } from './soccerCareerTwoLegMatch';
import type { PlayedLeague, PlayedLeagueAppearance, PlayedLeagueRoundRecord } from './soccerCareerPlayedLeague';
import { clubTieOutcome } from './uclTieRule';

type Score = [number, number];
type Selection = { role: 'Starter' | 'Substitute' | 'Injured' | 'Suspended' | 'Rested'; appearance: PlayedLeagueAppearance | null };
export type CoppaPlan = { injuryStart: number; injuryLength: number; unavailable: number };
export type CoppaSheet = LiveTimeline & { fixture: string; role: Selection['role']; aim?: CopaCalls['aim']; shots: DomesticView['shots'] };
type Active = CopaCalls & { clock?: { minute: number; paused: boolean } };
export type CoppaRecord = { plan: CoppaPlan; entries: (CopaCalls | { fixture: string; sim: true })[] };
export type CoppaProgress = CoppaRecord & { active?: Active; review?: true };
type MatchView = DomesticView & { playoff: PlayoffLeg & { copa: true }; paused?: boolean };
export type CoppaDay = {
  fixture: string; opponent: string; date: string; afterLeague: number; round: string;
  leg: number; single?: true; host?: string; ground: 'Home' | 'Away' | 'Rome' | 'Reggio Emilia' | NonNullable<CoppaTie['venue']>; first?: Score; role: Selection['role'];
};
export type CoppaView = {
  due: boolean; day: CoppaDay; live?: MatchView;
  review?: { score: Score; result: string; sheet: CoppaSheet; extra: boolean };
};
export type CoppaAction = DomesticAction | { kind: 'sim'; fixture: string } | { kind: 'continue'; fixture: string }
  | { kind: 'clock'; fixture: string; minute: number; paused: boolean };

const swap = (pair: Score, flip: boolean): Score => flip ? [pair[1], pair[0]] : [...pair];
export const coppaMark = (sheet: CoppaSheet) => matchMark(sheet, 120);

export function selection(league: PlayedLeague, plan: CoppaPlan, fixture: string, after: number, round: number): Selection {
  if (after < plan.unavailable) return { role: 'Suspended', appearance: null };
  if (after >= plan.injuryStart && after < plan.injuryStart + plan.injuryLength) return { role: 'Injured', appearance: null };
  const rng = keyedRng(fixture + '|lineup');
  const keeper = league.player.position === 'GK';
  const starts = league.player.appearances.filter(a => a?.onAt === 1).length;
  // Let the coach pick a fit player even when the preseason estimate
  // allowed no cup minutes. Long runs can outlast that estimate.
  if (starts < 22 && keyedRng(fixture + '|rotation')() < (22 - starts) / 55) return { role: 'Rested', appearance: null };
  const trust = Math.min(.95, .53 + starts / 80 + .04 * round);
  if (rng() > trust) {
    if (keeper) return { role: 'Rested', appearance: null };
    return { role: 'Substitute', appearance: { onAt: 56 + Math.floor(rng() * 25), offAt: 91 } };
  }
  const offAt = keeper || rng() < .64 ? 91 : 61 + Math.floor(rng() * 25);
  return { role: 'Starter', appearance: { onAt: 1, offAt } };
}

// Original goals keep their minutes. The draw uses first-host order,
// the live pitch uses today's home team, and the review puts us first.
function playPeriod(league: PlayedLeague, tie: CoppaTie, day: CoppaDay, app: PlayedLeagueAppearance | null,
  extra: boolean, choices: LiveCall[] | 'sim', gap: number) {
  const { fixture } = day;
  const back = day.leg === 2;
  const home = tie.teams[day.leg - 1] === league.club;
  const { position, goalShare, assistShare } = league.player;
  const leg = tie.legs[day.leg - 1];
  const appearance = app && { ...app, offAt: extra && app.offAt === 91 ? 121 : app.offAt };
  const base: PlayedLeagueRoundRecord = { scores: [[0, 0]], goals: [], appearance };
  const credit = keyedRng(fixture + '|credits');
  const goals = leg.goals.filter(([minute]) => extra || minute <= 90);
  if (extra && !leg.extra) {
    // An intervention can create extra time where none existed in the draw.
    const rng = keyedRng(fixture + '|extra');
    for (let minute = 91; minute <= 120; minute++) {
      const roll = 90 * rng();
      if (roll < 2.6) goals.push([minute, roll < 1.3 + gap * .18 + (day.round === 'Final' && day.single ? 0 : back ? -.16 : .16) ? 0 : 1]);
    }
  }
  for (const [minute, team] of goals) {
    const host = (team === 0) !== back;
    const draw = credit();
    base.scores[0][Number(!host)]++;
    const label = host !== home || !appearance || minute < appearance.onAt || minute >= appearance.offAt ? undefined
      : draw < goalShare ? 'player' as const : draw < goalShare + assistShare ? 'assist' as const : undefined;
    base.goals.push({ minute, side: host ? 'home' : 'away', ...(label && { credit: label }) });
  }
  const periods = appearance ? Number(appearance.onAt <= 45) + Number(appearance.offAt > 46)
    + Number(appearance.offAt > 91) : 0;
  const calls = choices === 'sim' ? Array<LiveCall>(periods).fill('fast') : choices;
  const live = playLiveDuels(base, { home, index: 0 }, position, fixture, calls, extra ? 'extra' : 'regulation');
  if (!live) return null;
  const { row, plays, stop } = live;
  const match: LiveMatch = {
    fixture, home, appearance, position, opponent: day.opponent, round: day.leg, plays, stop,
    startMinute: Math.max(extra ? 90 : 0, plays.at(-1)?.minute ?? 0),
    goals: row.goals.filter(g => !stop || g.minute < stop.minute),
  };
  const score = swap(row.scores[0], !home);
  const deciding = tie.legs.length === day.leg;
  const outcome = !deciding || stop ? undefined : clubTieOutcome(day.first && {
    goalsFor: day.first[0], goalsAgainst: day.first[1], home: !home,
  }, { goalsFor: score[0], goalsAgainst: score[1] }, coppaRules(league.year, day.round, league.league).awayGoals);
  return { match, score, outcome, base };
}

export function runCoppaMatch(league: PlayedLeague, tie: CoppaTie, day: CoppaDay, selection: Selection,
  gap: number, input: Active | 'sim') {
  const { fixture, first } = day;
  const { appearance, role } = selection;
  const active = input === 'sim' ? null : input;
  if (active && (!appearance || active.fixture !== fixture || !Array.isArray(active.calls)
    || Object.keys(active).some(k => !['fixture', 'calls', 'extra', 'aim', 'clock'].includes(k))
    || active.calls.length > 3 || (active.extra !== undefined && active.extra !== true)
    || (active.aim !== undefined && !['left', 'centre', 'right'].includes(active.aim)))) return null;
  const normalCalls = appearance?.onAt === 1 ? 2 : 1;
  const normal = playPeriod(league, tie, day, appearance, false,
    active ? active.calls.slice(0, normalCalls) : 'sim', gap);
  if (!normal) return null;
  const needsExtra = normal.outcome?.won === null && !coppaRules(league.year, day.round, league.league).straightToPenalties;
  const extra = active ? !!active.extra : needsExtra;
  if ((extra && !needsExtra) || (!extra && active && active.calls.length > normalCalls)) return null;
  const played = extra ? playPeriod(league, tie, day, appearance, true, active?.calls ?? 'sim', gap) : normal;
  if (!played) return null;
  const { match, score, outcome } = played;
  const options = { fixture, position: match.position, aim: active?.aim, ...(extra && { extra: true as const }) };
  const shots = shotsFor(options, match, played.base);
  const shootout = outcome?.won === null && (extra || !needsExtra);
  const end = extra ? 120 : 90;
  const canKick = shootout && active && match.appearance?.offAt === end + 1;
  if (active?.aim && !canKick) return null;
  const duel = canKick ? penaltyDuel(options) : undefined;
  if (active?.aim) match.startMinute = end;
  if (active?.clock !== undefined) {
    const clock = active.clock;
    if (!clock || !Number.isSafeInteger(clock.minute) || typeof clock.paused !== 'boolean'
      || clock.minute < match.startMinute || clock.minute >= (match.stop?.minute ?? (extra ? 120 : 90))) return null;
    match.startMinute = clock.minute;
  }
  const view: MatchView = {
    cup: league.league === 'Ligue 1' ? 'Coupe de France' : 'Coppa Italia', match, shots, extra, extraNeeded: needsExtra && !extra, duel, aim: active?.aim,
    ...(active?.clock?.paused && { paused: true }),
    playoff: { copa: true, year: league.year, round: day.round as PlayoffLeg['round'],
      ...(tie.legs.length === 1 && { single: true }), ...(first && { firstLeg: first }) },
  };
  if (match.stop || view.extraNeeded || (duel && !duel.result)) return { view, result: null };
  const flipped = league.club === tie.teams[1];
  const back = day.leg === 2;
  const sheet: CoppaSheet = { fixture, role, position: match.position, home: match.home, appearance: match.appearance,
    plays: match.plays, goals: match.goals, ...(active?.aim && { aim: active.aim }),
    shots: shots.map(([minute, side, shot]) => [minute, match.home ? side : side ? 0 : 1, shot]) };
  const original = tie.legs[day.leg - 1];
  const leg: Leg = { date: original.date, ...(original.movedFrom && { movedFrom: original.movedFrom }),
    score: swap(score, flipped), goals: match.goals.map(g => [g.minute, (g.side === 'home') !== back ? 0 : 1]),
    ...(extra && { extra: true }), sheet };
  let pens: CoppaTie['pens'];
  if (duel?.result) {
    pens = { kicks: duel.result.kicks, first: (duel.result.first === 0) !== flipped ? 0 : 1, score: swap(duel.result.score, flipped) };
  } else if (shootout) {
    pens = tie.pens ?? { first: 0, ...simulateShootout(keyedRng(fixture + '|kicks')) };
  }
  const won = pens ? pens.score[Number(flipped)] > pens.score[Number(!flipped)] : outcome?.won;
  const verdict = won === undefined ? '' : (won ? day.round === 'Final' ? 'Cup winners' : 'Through' : 'Out')
    + (pens ? ' on penalties' : outcome?.byAwayGoals ? ' on away goals' : extra ? ' after extra time' : first ? ' on aggregate' : '');
  if (verdict) view.playoff.verdict = verdict;
  return { view, result: { leg, sheet, won, pens, awayGoals: outcome?.byAwayGoals, score, verdict } };
}

export function updateCoppa(progress: CoppaProgress, view: CoppaView, action: CoppaAction, ready: boolean): CoppaProgress | null {
  const { active, entries, plan } = progress;
  const { fixture, role } = view.day;
  if (!view.due || (action.kind !== 'cup-call' && action.fixture !== fixture)) return null;
  if (view.review) return action.kind === 'continue' ? { plan, entries } : null;
  if (!active) {
    if (action.kind === 'sim') return { plan, entries: [...entries, { fixture, sim: true }], review: true };
    return action.kind === 'cup-start' && (role === 'Starter' || role === 'Substitute')
      ? { plan, entries, active: { fixture, calls: [] } } : null;
  }
  if (!view.live || action.kind === 'sim' || action.kind === 'continue') return null;
  const { clock, ...calls } = active;
  if (action.kind === 'clock') {
    if (action.paused === !!clock?.paused || !Number.isSafeInteger(action.minute)
      || action.minute < view.live.match.startMinute
      || action.minute >= (view.live.match.stop?.minute ?? (active.extra ? 120 : 90))) return null;
    return { plan, entries, active: { ...calls, clock: { minute: action.minute, paused: action.paused } } };
  }
  if (clock?.paused) return null;
  if (action.kind === 'cup-confirm') return ready ? { plan, entries: [...entries, calls], review: true } : null;
  const changed = changeCopaLeg(calls, view.live, action);
  return changed ? { plan, entries, active: changed } : null;
}
