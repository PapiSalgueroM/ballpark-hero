import { keyedRng } from './keyedRng';
import { drawGermanPlayoff } from './soccerBundesligaPlayoff';
import { drawFrenchPlayoff } from './soccerLigue1Playoff';
import { survivalAggregate, settleSurvivalTie } from './soccerSurvivalTie';
import { penaltyDuel, shotsFor, type DomesticAction, type DomesticFinal, type DomesticView } from './soccerCareerDomesticFinal';
import { liveLeg as leg, type PlayoffLeg } from './soccerCareerTwoLegMatch';
import { matchMark, type LiveCall } from './soccerCareerLiveMatch';
import type { PlayedLeague } from './soccerCareerPlayedLeague';

export type PlayoffAction = { kind: 'german-playoff' | 'french-playoff'; action: DomesticAction };
export interface GermanPlayoffRun {
  v: 1;
  fixture: string;
  home: LiveCall[];
  away?: LiveCall[];
  leg?: undefined;
  extra?: true;
  aim?: DomesticFinal['aim'];
}
// Older German saves open at home. The presence of away calls (even
// an empty array) means the second leg has started. France travels first.
export type FrenchPlayoffRun = Omit<GermanPlayoffRun, 'leg' | 'away'> & { leg: 1 | 2; away: LiveCall[] };
export type SurvivalRun = GermanPlayoffRun | FrenchPlayoffRun;
export function isFrenchRun(run: SurvivalRun): run is FrenchPlayoffRun {
  return run.leg !== undefined;
}
export type { PlayoffLeg } from './soccerCareerTwoLegMatch';
type MatchView = DomesticView & { playoff: PlayoffLeg };

export function survivalKickoff(league: PlayedLeague): SurvivalRun {
  if (league.frenchPlayoff) return { v: 1, fixture: 'barrage-' + league.edition, leg: 1, away: [], home: [] };
  return germanKickoff(league);
}

export function germanKickoff(league: PlayedLeague): GermanPlayoffRun {
  const key = JSON.stringify([league.edition, league.year, league.club]);
  return { v: 1, fixture: 'survival-' + Math.floor(keyedRng(key)() * 0x100000000).toString(36), home: [] };
}

export function replaySurvival(league: PlayedLeague, run: SurvivalRun) {
  const france = !!league.frenchPlayoff;
  const division = france ? 'Ligue 1' : 'Bundesliga';
  if (!run || run.v !== 1 || !Array.isArray(run.home)
    || (france ? league.league !== 'Ligue 1' || !Array.isArray(run.away)
      || (run.leg !== 1 && run.leg !== 2) || (run.leg === 1 && run.home.length > 0)
      : league.league !== 'Bundesliga' || run.leg !== undefined)
    || run.fixture !== survivalKickoff(league).fixture
    || (run.extra !== undefined && (run.extra !== true || (france ? run.leg !== 2 : run.away === undefined)))
    || (run.aim !== undefined && (!run.extra || !['left', 'centre', 'right'].includes(run.aim)))) return null;
  const { year, club } = league;
  const draw = france ? drawFrenchPlayoff(year, club, league.edition, league.frenchPlayoff) : drawGermanPlayoff(year, club, league.edition);
  const firstCalls = france ? run.away! : run.home;
  const returnCalls = france ? run.leg === 2 ? run.home : undefined : run.away;
  if (!draw) return null;
  const a = leg(league, run.fixture, draw.leg1, !france, firstCalls);
  if (!a) return null;
  a.match.round = 1;
  let current = a;
  if (returnCalls !== undefined) {
    if (a.match.stop || !Array.isArray(returnCalls)) return null;
    const back = run.fixture + '-return';
    if (run.extra) {
      const regular = leg(league, back, draw.leg2, france, returnCalls.slice(0, 2));
      if (!regular || regular.match.stop || survivalAggregate(year, a.score, regular.score, division).winner) return null;
    }
    const b = leg(league, back, draw.leg2, france, returnCalls, run.extra ? draw.extraGoals : undefined);
    if (!b) return null;
    b.match.round = 2;
    current = b;
  }
  const { match, score, row } = current;
  const first = 'first' in draw ? draw.first : club;
  match.opponent = france ? first : draw.second;
  const level = !!returnCalls && !match.stop && !survivalAggregate(year, a.score, score, division).winner;
  if (run.aim && !level) return null;
  if (run.aim) match.startMinute = 120;
  const options = { fixture: match.fixture, position: match.position, extra: run.extra, aim: run.aim };
  const duel = level && run.extra ? penaltyDuel(options) : undefined;
  const kicks = duel?.result;
  const view: MatchView = {
    match, shots: shotsFor(options, match, row), cup: league.league + ' playoff', duel, aim: run.aim,
    extra: !!run.extra, extraNeeded: level && !run.extra,
    playoff: { year, firstLeg: !returnCalls ? undefined : france ? [a.score[1], a.score[0]] : a.score },
  };
  if (!returnCalls || match.stop || (level && !kicks)) return { view, result: null };
  // The penalty widget puts our team first. The return leg is shown home team first.
  const tie = settleSurvivalTie([year, first, draw.second, a.score, score, !!run.extra,
    kicks && (france ? kicks.score : [kicks.score[1], kicks.score[0]])], division);
  if (!tie) return null;
  view.playoff.verdict = (tie.winner === club ? 'You stay up' : 'You go down')
    + (tie.awayGoals ? ' on away goals.' : kicks ? ' on penalties.' : ' on aggregate.');
  const marks = [matchMark(a.match, 90)!, matchMark(match, run.extra ? 120 : 90)!];
  const totals = { apps: 2, goals: marks[0].scored + marks[1].scored, assists: marks[0].assists + marks[1].assists,
    cleanSheets: Number(marks[0].clean) + Number(marks[1].clean) };
  const legs = [a.match, match].map(({ goals, plays }) => ({ goals, plays }));
  return { view, result: { tie, marks, totals, legs, shootout: kicks, keeper: match.position === 'GK' } };
}

export function changeSurvival(league: PlayedLeague, run: SurvivalRun, action: DomesticAction) {
  const current = replaySurvival(league, run);
  if (!current || current.result) return null;
  const { match, extraNeeded, duel } = current.view;
  let next: SurvivalRun;
  if (action.kind === 'cup-call' && match.stop && action.id === match.stop.id) {
    next = !match.home && run.away ? { ...run, away: [...run.away, action.choice] } : { ...run, home: [...run.home, action.choice] };
  } else if (action.kind === 'cup-confirm' && match.round === 1 && !match.stop && action.fixture === match.fixture) {
    next = isFrenchRun(run) ? { ...run, leg: 2 } : { ...run, away: [] };
  } else if (action.kind === 'cup-extra' && extraNeeded && action.fixture === match.fixture) {
    next = { ...run, extra: true };
  } else if (action.kind === 'cup-kick' && duel && action.fixture === match.fixture && ['left', 'centre', 'right'].includes(action.aim)) {
    next = { ...run, aim: action.aim };
  } else return null;
  return replaySurvival(league, next) ? next : null;
}
