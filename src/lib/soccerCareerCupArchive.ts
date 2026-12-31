import type { CupRun, CupStage } from './soccerCareerCup';
import { savedCupMoments, type CupMoments, type CupShot } from './soccerCareerCupMoments';

// Store the actual attempts. Each pair of printable characters holds a minute,
// a side and a result. Extra time and shootout kicks follow the attempts.
const digits = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const attempts = ['goal', 'save', 'wide', 'block'] as const;
type Game = CupMoments['ties'][number];
type Row = { year: number; club: string; cupRun?: CupRun | ArchivedCup };
type Opener = [string, string, string, boolean, number, number, boolean];
type Round = [CupStage, string, boolean, number?, number?, boolean?];

// Only the standard, automatically resolved modern draw has this shape.
// Keep the opener separate so its storage is still independently measurable.
export type ArchivedCup = {
  cup: string;
  opening: Opener;
  roundsV1: Round[];
  final?: CupRun['final'];
  replay?: string;
  stages?: never;
  moments?: never;
  pokal?: never;
  pokalScores?: never;
  copa?: never;
  coppa?: never;
};

export function expandDraw(data: ArchivedCup): CupRun | null {
  if (!Array.isArray(data.roundsV1) || data.roundsV1.length > 3
    || ['stages', 'pokal', 'pokalScores', 'copa', 'coppa', 'moments'].some(key => key in data)) return null;
  const opening = readOpener(data.opening);
  if (!opening) return null;
  const stages: CupRun['stages'] = [{ stage: 'early', won: opening.won }];
  for (const row of data.roundsV1) {
    if (!Array.isArray(row)) return null;
    const [stage, opp, won, scored, against, home] = row;
    if (stage === 'F' && row.length === 3) stages.push({ stage, opp, won });
    else if (stage === 'QF' && row.length === 6) stages.push({ stage, opp, won, for: scored, against, home });
    else if (stage === 'SF' && row.length === 5) stages.push({ stage, opp, won, for: scored, against });
    else return null;
  }
  return { cup: data.cup, stages, ...(data.final !== undefined && { final: data.final }), opening };
}

function readOpener(value: unknown): CupRun['opening'] {
  if (!Array.isArray(value) || value.length !== 7) return;
  const [opp, country, league, won, scored, against, home] = value;
  return { opp, country, league, won, for: scored, against, home };
}

// Bind the replay to the names, year and score already on the season row.
// A mismatched fixture or a damaged log should never play as a different game.
function binding(row: Row, run: CupRun, games: string) {
  const fixture = run.stages.map(t => [t.stage, t.opp, t.won, t.for, t.against, t.home]);
  const final = run.final;
  const score = final && [final.for, final.against, final.legs, final.decidedBy, final.pensFor, final.pensAgainst, final.scored];
  const text = JSON.stringify([row.year, row.club, run.cup, run.opening, fixture, score, games]);
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

function pack(game: Game) {
  const shots = game.shots.map(([minute, side, kind]) =>
    digits[minute >> 3] + digits[(minute & 7) * 8 + side * 4 + attempts.indexOf(kind)]).join('');
  const kicks = game.shootout;
  return shots + (game.extra ? ':' + (kicks ? String(kicks.first) + kicks.kicks : '') : '');
}

// The caller still validates every decoded tie against its score. A damaged
// replay supplies no highlights and never replaces the competition result.
export function cupRecording(row: Row, run: CupRun): CupMoments | undefined {
  if (!row.cupRun || typeof row.cupRun !== 'object') return;
  if (!('roundsV1' in row.cupRun)) return row.cupRun.moments;
  const data = row.cupRun.replay;
  if (row.cupRun?.moments !== undefined || typeof data !== 'string' || data.length > 1024 || !run.cup) return;
  const split = data.indexOf('.');
  const games = data.slice(split + 1);
  if (split < 1 || binding(row, run, games) !== data.slice(0, split)) return;
  const records = games.split('.');
  if (records.length !== run.stages.length) return;
  const ties: Game[] = [];
  for (const [index, record] of records.entries()) {
    if (!record) continue;
    const { stage, opp } = run.stages[index];
    const opponent = stage === 'early' ? run.opening?.opp : opp;
    const [text, kicks, unexpected] = record.split(':');
    if (!opponent || !text || text.length > 180 || text.length % 2 || unexpected !== undefined
      || (kicks && !/^[01]{2,61}$/.test(kicks))) return;
    const shots: CupShot[] = [];
    for (let i = 0; i < text.length; i += 2) {
      const high = digits.indexOf(text[i]), low = digits.indexOf(text[i + 1]);
      if (high < 0 || low < 0) return;
      shots.push([high * 8 + (low >> 3), low & 4 ? 1 : 0, attempts[low & 3]]);
    }
    ties.push({ stage, opponent, shots, ...(kicks !== undefined && { extra: true }),
      ...(kicks && { shootout: { first: kicks[0] === '1' ? 1 : 0, kicks: kicks.slice(1) } }) });
  }
  return { v: 1, year: row.year, club: row.club, cup: run.cup, ties };
}

// Only close the previous modern draw when a new season actually starts.
// Leave hand-played finals, historic formats and unknown extensions untouched.
export function archiveLastCup<T extends Row & { playedDomesticFinal?: unknown }>(rows: T[]): T[] {
  const last = rows.at(-1), run = last?.cupRun, raw = run?.moments;
  if (!last || last.playedDomesticFinal || last.year < 2026 || !run || typeof run !== 'object' || 'roundsV1' in run || !run.opening
    || run.copa || run.pokal || run.coppa || !run.cup || raw?.v !== 1 || !Array.isArray(raw.ties)
    || !raw.ties.length || raw.ties.length > 4 || !Array.isArray(run.stages) || run.stages.length > 4
    || run.stages.some(stage => !stage || typeof stage !== 'object')) return rows;
  const records = run.stages.map(() => '');
  for (const game of raw.ties) {
    const index = run.stages.findIndex(tie => tie?.stage === game?.stage);
    if (index < 0 || !savedCupMoments(raw, run, last.year, last.club, index)) return rows;
    records[index] = pack(game);
  }
  const games = records.join('.');
  const { moments, ...score } = run;
  const { opening: o } = run;
  const roundsV1: Round[] = run.stages.slice(1).map(tie => {
    const round: Round = [tie.stage, tie.opp!, tie.won];
    if (tie.stage !== 'F') round.push(tie.for, tie.against);
    if (tie.stage === 'QF') round.push(tie.home);
    return round;
  });
  const cupRun: ArchivedCup = {
    cup: run.cup, opening: [o.opp, o.country, o.league, o.won, o.for, o.against, o.home],
    roundsV1, ...(run.final && { final: run.final }), replay: binding(last, run, games) + '.' + games,
  };
  const archived = { ...last, cupRun };
  if (JSON.stringify(expandDraw(cupRun)) !== JSON.stringify(score)
    || JSON.stringify(cupRecording(archived, run)) !== JSON.stringify(moments)) return rows;
  return [...rows.slice(0, -1), archived];
}
