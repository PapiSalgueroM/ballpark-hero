import { cupRecording } from './soccerCareerCupArchive';
import { archivedCopaField } from './soccerCareerCopaField';
import { copaClub } from './soccerCareerCopa';
import { keyedRng } from './keyedRng';
import { penaltyDuel, shotsFor } from './soccerCareerTwoLegMatch';
export { penaltyDuel, shotsFor } from './soccerCareerTwoLegMatch';
import type { PenaltyAim as Aim } from './soccerPenaltyDuel';
import { poissonDraw } from './leagueScoreLaw';
import { readCupRun, type CupRun, type CupFinal } from './soccerCareerCup';
import { savedCupMoments, type CupMoments } from './soccerCareerCupMoments';
import { playLiveDuels, matchMark, type LiveMatch, type LiveCall } from './soccerCareerLiveMatch';
import type { PlayedLeagueRoundRecord } from './soccerCareerPlayedLeague';
import type { SeasonRecord } from './soccerCareerEngine';

type Game = CupMoments['ties'][number];

export type DomesticFinal = NeutralFinal;

export interface NeutralFinal {
  v: 1;
  fixture: string;
  /** Only after the August 2020 knockout restart has reached the final. */
  restart?: true;
  copa?: 1 | 2;
  year: number;
  club: string;
  cup: string;
  opponent: string;
  position: string;
  gap: number;
  goalShare: number;
  assistShare: number;
  calls: LiveCall[];
  extra?: true;
  aim?: Aim;
}

export type DomesticAction =
  | { kind: 'cup-start'; fixture: string }
  | { kind: 'cup-extra'; fixture: string }
  | { kind: 'cup-confirm'; fixture: string }
  | { kind: 'cup-call'; id: string; choice: LiveCall }
  | { kind: 'cup-kick'; fixture: string; aim: Aim };

const sides = [0, 1] as const;
const directions: Aim[] = ['left', 'centre', 'right'];

// Both teams play on neutral terms. Use the frozen pre-match club
// strength gap and player shares. Extra time has an independent stream.
function period(f: DomesticFinal, row: PlayedLeagueRoundRecord, extra: boolean) {
  const rng = keyedRng(f.fixture + (extra ? '|et' : '|90'));
  const minutes = Array.from({ length: extra ? 30 : 90 }, (_, i) => (extra ? 91 : 1) + i);
  for (const side of sides) {
    const rate = 1.22 + (side ? -1 : 1) * .2 * f.gap;
    const count = poissonDraw(extra ? rate / 3 : rate, rng);
    row.scores[0][side] += count;
    for (let i = 0; i < count; i++) {
      const [minute] = minutes.splice(Math.floor(rng() * minutes.length), 1);
      const roll = rng();
      const credit = side === 1 ? undefined : roll < f.goalShare ? 'player'
        : roll < f.goalShare + f.assistShare ? 'assist' : undefined;
      row.goals.push({ minute, side: side ? 'away' : 'home', ...(credit && { credit }) });
    }
  }
  row.goals.sort((a, b) => a.minute - b.minute);
}

export function simulateDomesticFinal(f: DomesticFinal) {
  return simulateNeutralFinal(f, 'domestic');
}

export function simulateNeutralFinal(f: NeutralFinal, competition: 'domestic' | 'ucl') {
  if (!f || f.v !== 1 || !Number.isSafeInteger(f.year)
    || (f.copa !== undefined ? competition !== 'domestic' || f.cup !== 'Copa del Rey' || !copaClub(f.year, f.club)
      || (f.copa === 2 ? !archivedCopaField(f.year, f.club)?.fixtures.some(([, a, b]) => a === f.opponent || b === f.opponent)
        : f.copa !== 1 || !copaClub(f.year, f.opponent))
      : competition === 'domestic' ? f.year < 2026 : f.year < 2005 || f.year > 2025 || f.cup !== 'Champions League')
    || (competition === 'ucl' && f.year === 2019 ? f.restart !== true : f.restart !== undefined)
    || [f.fixture, f.club, f.cup, f.opponent, f.position].some(s => typeof s !== 'string' || !s.length || s.length > 80)
    || f.club === f.opponent || !Number.isFinite(f.gap) || Math.abs(f.gap) > 3
    || [f.goalShare, f.assistShare].some(n => !Number.isFinite(n) || n < 0 || n > 1) || f.goalShare + f.assistShare > 1
    || !Array.isArray(f.calls) || (f.extra !== undefined && (f.extra !== true || f.calls.length < 2))
    || (f.aim !== undefined && (!f.extra || !directions.includes(f.aim)))) return null;
  const row: PlayedLeagueRoundRecord = { scores: [[0, 0]], appearance: { onAt: 1, offAt: f.extra ? 121 : 91 }, goals: [] };
  period(f, row, false);
  if (f.extra) {
    const regulation = playLiveDuels(row, { home: true, index: 0 }, f.position, f.fixture, f.calls.slice(0, 2), 'regulation');
    if (!regulation || regulation.row.scores[0][0] !== regulation.row.scores[0][1]) return null;
    period(f, row, true);
  }
  const live = playLiveDuels(row, { home: true, index: 0 }, f.position, f.fixture, f.calls, f.extra ? 'extra' : 'regulation');
  if (!live) return null;
  const { plays, stop } = live;
  const [gf, ga] = live.row.scores[0];
  if (f.aim && (stop || gf !== ga)) return null;
  const match: LiveMatch = {
    fixture: f.fixture, position: f.position, home: true, appearance: row.appearance,
    goals: live.row.goals.filter(goal => !stop || goal.minute < stop.minute), plays, stop,
    startMinute: f.aim ? 120 : Math.max(f.extra ? 90 : 0, plays.at(-1)?.minute ?? 0), round: 1, opponent: f.opponent,
  };
  const duel = !stop && f.extra && gf === ga ? penaltyDuel(f) : undefined;
  const kicks = duel?.result;
  const extraNeeded = !stop && !f.extra && gf === ga;
  const shots = shotsFor(f, match, row);
  const view = { match, shots, cup: f.cup, extra: !!f.extra, extraNeeded, duel, aim: f.aim };
  if (stop || extraNeeded || (duel && !kicks)) return { view, result: null };
  const won = kicks ? kicks.score[0] > kicks.score[1] : gf > ga;
  const mark = matchMark(match, f.extra ? 120 : 90)!;
  const final: CupFinal = { legs: 1, for: gf, against: ga,
    ...(kicks && { decidedBy: 'penalties' as const, pensFor: kicks.score[0], pensAgainst: kicks.score[1] }),
    ...(mark.scored && { scored: true }) };
  const game: Game = { stage: 'F', opponent: f.opponent, shots, ...(f.extra && { extra: true }),
    ...(kicks && { shootout: { first: kicks.first, kicks: kicks.kicks } }) };
  return { view, result: { final, won, game, mark } };
}

export type DomesticView = NonNullable<ReturnType<typeof simulateDomesticFinal>>['view'];

export function changeDomesticFinal(f: DomesticFinal, action: DomesticAction) {
  return changeNeutralFinal(f, action, 'domestic');
}

export function changeNeutralFinal(f: NeutralFinal, action: DomesticAction, competition: 'domestic' | 'ucl') {
  const current = simulateNeutralFinal(f, competition);
  if (!current || current.result) return null;
  const { match, extraNeeded, duel } = current.view;
  let next: DomesticFinal;
  if (action.kind === 'cup-call' && match.stop && action.id === match.stop.id)
    next = { ...f, calls: [...f.calls, action.choice] };
  else if (action.kind === 'cup-extra' && extraNeeded && action.fixture === f.fixture)
    next = { ...f, extra: true };
  else if (action.kind === 'cup-kick' && duel && action.fixture === f.fixture && directions.includes(action.aim))
    next = { ...f, aim: action.aim };
  else return null;
  return simulateNeutralFinal(next, competition) ? next : null;
}

// Reading a receipt never changes the result or creates missing data.
// Verify the simulated events against the score, shot log and player totals.
export function readDomesticFinal(season: SeasonRecord, run: CupRun | null = readCupRun(season)) {
  const f = season.playedDomesticFinal;
  if (!f || !run || f.copa !== run.copa?.v || (f.copa && season.playedLeague?.spanishCalendar !== 'laliga-v1')
    || f.year !== season.year || f.club !== season.club || f.cup !== run.cup
    || f.opponent !== run.stages.at(-1)?.opp || !run.final || run.final.legs !== 1) return null;
  const game = savedCupMoments(cupRecording(season, run), run, season.year, season.club, run.stages.length - 1)?.game;
  const played = simulateDomesticFinal(f);
  if (!game || !played?.result) return null;
  const { result, view } = played;
  const { mark } = result;
  if (result.won !== season.domesticCup || run.final.scored !== result.final.scored
    || JSON.stringify(game.shots) !== JSON.stringify(result.game.shots)
    || game.extra !== result.game.extra || game.shootout?.first !== result.game.shootout?.first
    || game.shootout?.kicks !== result.game.shootout?.kicks
    || !(season.apps >= 1 && season.goals >= mark.scored && season.assists >= mark.assists && season.cleanSheets >= Number(mark.clean))) return null;
  return { ...view, mark };
}
