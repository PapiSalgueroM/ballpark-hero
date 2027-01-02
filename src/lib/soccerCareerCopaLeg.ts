import { keyedRng } from './keyedRng';
import { poissonGoals } from './soccerCareerContinental';
import { simulateShootout } from './soccerCareerCupMoments';
import type { CopaGame } from './soccerCareerCopaField';
import type { DomesticAction, DomesticView } from './soccerCareerDomesticFinal';
import { matchMark, type LiveCall, type LiveTimeline } from './soccerCareerLiveMatch';
import type { PlayedLeague } from './soccerCareerPlayedLeague';
import { liveLeg, penaltyDuel, shotsFor, type PlayoffLeg } from './soccerCareerTwoLegMatch';
import { clubTieOutcome } from './uclTieRule';

type Score = [number, number];
export type CopaCalls = { fixture: string; calls: LiveCall[]; extra?: true; aim?: DomesticView['aim'] };
export type CopaLegView = DomesticView & { playoff: PlayoffLeg & { copa: true } };
// Scores in the draw always put the first host first. Shots in a career replay
// put the user's club first. The live clock alone puts today's home team first.
export type CopaSheet = {
  regulation: Score; extra?: Score; kicks?: string; shots: DomesticView['shots'];
  player?: CopaCalls & Pick<LiveTimeline, 'position' | 'goals' | 'plays' | 'home'>;
};
const reverse = (s: Score): Score => [s[1], s[0]];
const side = (s: Score, flip: boolean) => flip ? reverse(s) : s;
const goals = ([goalsFor, goalsAgainst]: Score) => ({ goalsFor, goalsAgainst });

// The ordinary draw consumes its usual random stream even after a decision.
// Only draw new extra time or kicks if the intervention creates a new tie.
function overtime(game: CopaGame, fixture: string, gap: number): Score {
  if (game.extra) return game.extra;
  const random = keyedRng(fixture + '|copa-extra');
  const edge = gap * .72 + (game.second ? -.16 : .16);
  return [poissonGoals((1.29 + edge) / 3, random), poissonGoals((1.29 - edge) / 3, random)];
}

export function applyCopaSheets(year: number, game: CopaGame, sheets: CopaSheet[], seed: string, gap: number) {
  if (!sheets.length) return;
  const [first, second] = sheets;
  game.first = first.regulation;
  if (second) game.second = second.regulation;
  const decision = (last: Score) => clubTieOutcome({ ...goals(game.first), home: true }, goals(last), year <= 2020);
  if (decision(game.second!).won !== null) {
    delete game.extra;
    delete game.kicks;
  } else {
    game.extra = second?.extra ?? overtime(game, seed, gap);
    const after: Score = [game.second![0] + game.extra[0], game.second![1] + game.extra[1]];
    if (decision(after).won !== null) delete game.kicks;
    else game.kicks = second?.kicks ?? game.kicks ?? simulateShootout(keyedRng(seed + '|copa-kicks')).kicks;
  }
  if (second) game.sheets = [first, second];
}

export function copaMark(sheet: CopaSheet) {
  const end = sheet.extra ? 120 : 90;
  return sheet.player && matchMark({ ...sheet.player, appearance: { onAt: 1, offAt: end + 1 } }, end);
}

type EarlyRound = 'Round of 16' | 'Quarter-final';
export function playCopaLeg(league: Pick<PlayedLeague, 'year' | 'club' | 'player'>, game: CopaGame, fixture: string,
  part: boolean | EarlyRound | { round: EarlyRound; back: boolean }, gap: number, input: CopaCalls | 'sim') {
  const single = typeof part === 'string';
  if (single === !!game.second || (league.club !== game.a && league.club !== game.b)) return null;
  const back = typeof part === 'object' ? part.back : part === true;
  const round = typeof part === 'object' ? part.round : single ? part : undefined;
  const decider = single || back;
  const sim = input === 'sim';
  const firstHome = league.club === game.a;
  const home = firstHome !== back;
  const opponent = firstHome ? game.b : game.a;
  const year = league.year;
  const firstLeg = side(game.first, !firstHome);
  const initial = back ? reverse(game.second!) : game.first;
  const extra = sim ? decider && !!game.extra : !!input.extra;
  const aim = sim ? undefined : input.aim;
  const calls: LiveCall[] = sim ? extra ? ['fast', 'fast', 'fast'] : ['fast', 'fast'] : input.calls;
  if ((!sim && (input.fixture !== fixture || (input.extra !== undefined && input.extra !== true)))
    || !Array.isArray(calls) || (extra && !decider)
    || (aim !== undefined && (!extra || !['left', 'centre', 'right'].includes(aim)))) return null;
  const outcome = (score: Score) => clubTieOutcome(single ? undefined : { home: firstHome, ...goals(firstLeg) },
    goals(side(score, !home)), !single && year <= 2020);
  if (extra) {
    const normal = liveLeg(league, fixture, initial, home, calls.slice(0, 2));
    if (!normal || normal.match.stop || outcome(normal.score).won !== null) return null;
  }
  const row = liveLeg(league, fixture, initial, home, calls, extra ? side(overtime(game, fixture, gap), back) : undefined);
  if (!row) return null;
  const { match, score } = row;
  match.opponent = opponent;
  match.round = back ? 2 : 1;
  const decision = decider && !match.stop ? outcome(score) : null;
  const level = decision?.won === null;
  if (aim && !level) return null;
  if (aim) match.startMinute = 120;
  const options = { fixture, position: match.position, aim, ...(extra && { extra: true as const }) };
  const duel = !sim && extra && level ? penaltyDuel(options, firstHome ? 0 : 1) : undefined;
  const shots = shotsFor(options, match, row.row);
  const view: CopaLegView = { match, shots, cup: 'Copa del Rey', extra, extraNeeded: level && !extra, duel, aim,
    playoff: { copa: true, year, ...(round && { round }), ...(single && { single: true }), ...(back && { firstLeg }) } };
  if (match.stop || view.extraNeeded || (duel && !duel.result)) return { view, sheet: null };
  const kicks = sim ? decider && game.kicks : duel?.result?.kicks;
  if (decision && !sim) {
    const won = duel?.result ? duel.result.score[0] > duel.result.score[1] : decision.won;
    const next = round === 'Round of 16' ? 'quarter-finals' : round === 'Quarter-final' ? 'semi-finals' : 'final';
    view.playoff.verdict = (won ? 'You’re in the ' + next : 'You’re out')
      + (kicks ? ' on penalties.' : single ? (extra ? ' after extra time.' : '.')
        : decision.byAwayGoals ? ' on away goals.' : ' on aggregate.');
  }
  const regulation: Score = [0, 0], added: Score = [0, 0];
  for (const goal of match.goals) (goal.minute > 90 ? added : regulation)[(goal.side === 'home') !== back ? 0 : 1]++;
  const sheet: CopaSheet = { regulation, ...(extra && { extra: added }), ...(kicks && { kicks }),
    shots: shots.map(([minute, team, result]) => [minute, home ? team : team ? 0 : 1, result]),
    ...(!sim && { player: { ...input, home, position: match.position, goals: match.goals, plays: match.plays } }) };
  return { view, sheet };
}

export function changeCopaLeg(input: CopaCalls, view: CopaLegView, action: DomesticAction): CopaCalls | null {
  const { match, extraNeeded, duel } = view;
  if (action.kind === 'cup-call') return match.stop?.id === action.id && ['fast', 'commit', 'support'].includes(action.choice)
    ? { ...input, calls: [...input.calls, action.choice] } : null;
  if (action.fixture !== match.fixture) return null;
  if (action.kind === 'cup-extra' && extraNeeded) return { ...input, extra: true };
  if (action.kind === 'cup-kick' && duel && !duel.result && ['left', 'centre', 'right'].includes(action.aim)) return { ...input, aim: action.aim };
  return null;
}

// Validate the recorded events against the draw without rolling a new match.
export function validCopaSheet(sheet: CopaSheet, game: CopaGame, club: string, back: boolean) {
  if ((back && !game.second) || (club !== game.a && club !== game.b)) return false;
  if (!sheet || !Array.isArray(sheet.shots) || !sheet.shots.length || sheet.shots.length > 120) return false;
  const firstHome = game.a === club;
  const home = firstHome !== back;
  const decider = back || !game.second;
  const extra = decider ? game.extra : undefined;
  const expected = back ? game.second! : game.first;
  const regular: Score = [0, 0], added: Score = [0, 0];
  const live = sheet.player;
  const end = extra ? 120 : 90;
  if (live !== undefined && (!live || live.home !== home || typeof live.position !== 'string'
    || typeof live.fixture !== 'string' || !live.fixture || !Array.isArray(live.goals)
    || !Array.isArray(live.calls) || live.calls.length !== (extra ? 3 : 2)
    || live.calls.some(c => !['fast', 'commit', 'support'].includes(c))
    || !Array.isArray(live.plays) || live.plays.length !== live.calls.length
    || live.plays.some((play, i) => !play || !Number.isInteger(play.minute) || play.minute <= i * 45
      || play.minute > Math.min(45 * (i + 1), end) || typeof play.label !== 'string'
      || (play.review !== undefined && typeof play.review !== 'string') || !Number.isInteger(play.points))
    || (extra ? live.extra !== true : live.extra !== undefined)
    || (sheet.kicks ? !live.aim || !['left', 'centre', 'right'].includes(live.aim) : live.aim !== undefined))) return false;
  let last = 0, goalsSeen = 0;
  for (const shot of sheet.shots) {
    if (!Array.isArray(shot) || shot.length !== 3) return false;
    const [minute, team, kind] = shot;
    if (!Number.isInteger(minute) || minute <= last || minute > end || (team !== 0 && team !== 1)
      || !['wide', 'block', 'save', 'goal'].includes(kind)) return false;
    last = minute;
    if (kind !== 'goal') continue;
    (minute > 90 ? added : regular)[firstHome ? team : 1 - team]++;
    if (live) {
      const goal = live.goals[goalsSeen++];
      if (!goal || goal.minute !== minute || goal.side !== (home === !team ? 'home' : 'away')
        || (goal.credit !== undefined && (team || !['player', 'assist'].includes(goal.credit)))) return false;
    }
  }
  const equal = (a: Score, b: Score) => Array.isArray(a) && a.length === 2 && a[0] === b[0] && a[1] === b[1];
  return (!live || goalsSeen === live.goals.length) && equal(sheet.regulation, regular) && equal(regular, expected)
    && (extra ? !!sheet.extra && equal(sheet.extra, added) && equal(added, extra) : sheet.extra === undefined)
    && sheet.kicks === (decider ? game.kicks : undefined);
}
