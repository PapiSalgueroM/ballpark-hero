import { keyedRng } from './keyedRng';
import { CALLS_PER_GAME, incidentAt, shuffleRef, type Incident } from './refereeIncidents';

export const OFFICIAL_SAVE = 'dukb-match-official-v1';
export const PANEL = ['District', 'Regional', 'National', 'International'];
export const GAMES = 6;
export const TARGET = [76, 82, 88, 92];
export const PREP = ['Brief the crew', 'Study film', 'Meet the captains'] as const;
export const SKILL = ['Teamwork', 'Positioning', 'Composure'] as const;
const CLUBS = ['Millbridge', 'Wrenfield', 'North Dock', 'Ashbury', 'Harrow Bay', 'Lake Town', 'Vale Athletic',
  'Crown Park', 'Brookford', 'East Borough', 'Old Quarry', 'Ridgemoor'];
export type Track = 0 | 1 | 2;
type Answer = { option: number; help: boolean; film: boolean };
interface Appointment {
  prep: Track;
  answers: Answer[];
  consulted: boolean;
  studied: boolean;
  reviewing: boolean;
}
type SeasonReview = { season: number; level: number; grade: number; correct: number; next: number };
export interface OfficialCareer {
  version: 1;
  seed: number;
  season: number;
  level: number;
  skills: [number, number, number];
  careerCorrect: number;
  best: number;
  history: SeasonReview[];
  games: Appointment[];
}
export type RefAction = { type: 'prepare'; prep: Track } | { type: 'consult' | 'film' | 'continue' }
  | { type: 'call'; option: number } | { type: 'roll'; training: Track | null };

const bound = (n: number) => Math.max(0, Math.min(100, n));
const integer = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max;
export function newOfficial(seed: number): OfficialCareer {
  return { version: 1, seed: seed >>> 0, season: 1, level: 0, skills: [0, 0, 0], careerCorrect: 0, best: 0, history: [], games: [] };
}
export function appointment(c: OfficialCareer, game: number) {
  const order = shuffleRef(CLUBS, keyedRng('official-fixtures-v1|' + c.seed + '|' + c.season));
  const teams: [string, string] = [order[game * 2], order[game * 2 + 1]];
  return { teams, number: (c.season - 1) * GAMES + game, index: game };
}
export function preparation(c: OfficialCareer, prep: number) {
  return {
    advice: 1 + c.skills[0] + (prep === 0 ? 2 : 0),
    film: c.skills[1] + (prep === 1 ? 2 : 0),
    control: 55 + 5 * c.skills[2] + (prep === 2 ? 20 : 0) - 3 * c.level,
  };
}
export function excludedOption(call: Incident): number {
  const wrong = call.options.map((_, i) => i).filter(i => i !== call.correct);
  return wrong[call.minute % wrong.length];
}

type Score = [number, number];
export interface Ruling {
  call: Incident;
  picked: number;
  right: boolean;
  change: string;
  score: Score;
  control: number;
  controlChange: number;
  passage: string;
  helped: boolean;
}

/** Rebuild score, discipline and grade from the exact decisions recorded so
 * looking at a previous incident cannot advance play or re-roll a penalty. */
export function assess(c: OfficialCareer, index: number) {
  const match = c.games[index];
  const fixture = appointment(c, index);
  let { advice, film, control } = preparation(c, match.prep);
  const score: Score = [0, 0];
  const reds: Score = [0, 0];
  const yellows: Score = [0, 0];
  const rulings: Ruling[] = [];
  let correct = 0;
  let current: Incident | undefined;
  let passage = '';
  for (let n = 0; n < CALLS_PER_GAME; n++) {
    const call = incidentAt(c.seed, fixture.number, n, c.level);
    const random = keyedRng('official-score-v1|' + c.seed + '|' + fixture.number + '|' + n);
    // A sending off reduces open-play scoring chances in later passages.
    const scorers: string[] = [];
    for (const side of [0, 1] as const) {
      if (random() < 0.18 - 0.1 * reds[side] + 0.09 * reds[1 - side]) {
        score[side]++;
        scorers.push(fixture.teams[side]);
      }
    }
    passage = scorers.length === 2 ? 'Both teams scored in open play.'
      : scorers.length ? scorers[0] + ' scored in open play.' : '';
    if (n === match.answers.length) { current = call; break; }
    const decision = match.answers[n];
    if (decision.help) advice--;
    if (decision.film) film--;
    const right = decision.option === call.correct;
    if (right) correct++;
    const side = call.attacking;
    const other = 1 - side;
    const effect = call.options[decision.option].effect;
    let change: string;
    if (effect === 'goal') {
      score[side]++;
      change = fixture.teams[side] + ' score.';
    } else if (effect === 'penalty') {
      const converted = random() < 0.78;
      if (converted) score[side]++;
      change = fixture.teams[side] + (converted ? ' convert the penalty.' : ' miss the penalty.');
    } else if (effect === 'dismissal') {
      reds[other]++;
      change = fixture.teams[other] + ' are down to ten. Their attack loses strength.';
    } else if (effect === 'booking') {
      yellows[other]++;
      change = fixture.teams[other] + ' receive a caution.';
    } else change = effect === 'play' ? 'The move continues.' : 'Play restarts without a goal.';
    const before = control;
    control = bound(control + (right ? 6 : -19 - c.level * 2 + 2 * c.skills[2]));
    rulings.push({ call, picked: decision.option, right, change, score: [...score], control, controlChange: control - before, passage,
      helped: decision.help || decision.film });
    // The next passage is hidden until the ruling has been acknowledged.
    if (n === match.answers.length - 1 && match.reviewing) break;
  }
  const complete = rulings.length === CALLS_PER_GAME;
  const grade = Math.round(correct * 18 + control / 10);
  return { ...fixture, advice: advice - Number(match.consulted), film: film - Number(match.studied),
    control, passage, rulings, score, reds, yellows, current, correct, grade, complete };
}

export function seasonAssessment(c: OfficialCareer) {
  const reports = c.games.map((_, i) => assess(c, i));
  const finished = reports.filter(r => r.complete);
  const grade = finished.length ? Math.round(finished.reduce((sum, r) => sum + r.grade, 0) / finished.length) : 0;
  const correct = reports.reduce((sum, r) => sum + r.correct, 0);
  const calls = reports.reduce((sum, r) => sum + r.rulings.length, 0);
  const next = grade >= TARGET[c.level] ? Math.min(3, c.level + 1) : grade < 60 ? Math.max(0, c.level - 1) : c.level;
  return { reports, finished, calls, review: { season: c.season, level: c.level, grade, correct, next } };
}
export function officialPhase(c: OfficialCareer) {
  const game = c.games.at(-1);
  if (game?.reviewing) return 'ruling';
  if (game && game.answers.length < CALLS_PER_GAME) return 'live';
  return c.games.length === GAMES ? 'season' : 'briefing';
}

export function officiate(c: OfficialCareer, action: RefAction): OfficialCareer | null {
  const phase = officialPhase(c);
  if (action.type === 'prepare') {
    if (phase !== 'briefing' || !integer(action.prep, 2)) return null;
    return { ...c, games: [...c.games, { prep: action.prep, answers: [], consulted: false, studied: false, reviewing: false }] };
  }
  if (action.type === 'roll') {
    if (phase !== 'season') return null;
    const skills: OfficialCareer['skills'] = [...c.skills];
    if (action.training === null) {
      if (skills.some(n => n < 2)) return null;
    } else {
      if (!integer(action.training, 2) || skills[action.training] >= 2) return null;
      skills[action.training]++;
    }
    const { review } = seasonAssessment(c);
    return { ...c, season: c.season + 1, level: review.next, skills, best: Math.max(c.best, review.grade),
      careerCorrect: c.careerCorrect + review.correct, history: [review, ...c.history].slice(0, 8), games: [] };
  }
  const match = c.games.at(-1);
  if (!match) return null;
  const update = (fields: Partial<Appointment>) => ({ ...c, games: [...c.games.slice(0, -1), { ...match, ...fields }] });
  if (action.type === 'continue') return phase === 'ruling' ? update({ reviewing: false }) : null;
  if (phase !== 'live') return null;
  const { current, advice, film } = assess(c, c.games.length - 1);
  if (!current) return null;
  if (action.type === 'consult') return !match.consulted && advice > 0 ? update({ consulted: true }) : null;
  if (action.type === 'film') return !match.studied && film > 0 ? update({ studied: true }) : null;
  if (action.type !== 'call' || !integer(action.option, current.options.length - 1)
    || (match.studied && action.option === excludedOption(current))) return null;
  const answer = { option: action.option, help: match.consulted, film: match.studied };
  return update({ answers: [...match.answers, answer], reviewing: true, studied: false, consulted: false });
}

/** Reject incomplete or future saves without rewriting them. Replaying a
 * bounded season validates every decision including the help allowances. */
export function readOfficial(raw: string): OfficialCareer | null {
  try {
    if (raw.length > 24000) return null;
    const c: OfficialCareer = JSON.parse(raw);
    if (c.version !== 1 || !integer(c.seed, 0xffffffff) || !integer(c.season, 10000000) || c.season < 1
      || !integer(c.level, 3) || !integer(c.best, 100) || !integer(c.careerCorrect, (c.season - 1) * GAMES * CALLS_PER_GAME)
      || !Array.isArray(c.skills) || c.skills.length !== 3 || !c.skills.every(n => integer(n, 2))
      || c.skills.reduce((sum, n) => sum + n, 0) !== Math.min(6, c.season - 1)
      || !Array.isArray(c.history) || c.history.length !== Math.min(8, c.season - 1)
      || !c.history.every((r, i) => r.season === c.season - i - 1 && integer(r.grade, 100) && integer(r.correct, GAMES * CALLS_PER_GAME)
        && integer(r.level, 3) && r.next === (i === 0 ? c.level : c.history[i - 1].level))
      || !Array.isArray(c.games) || c.games.length > GAMES) return null;
    let check: OfficialCareer = { ...c, games: [] };
    for (const game of c.games) {
      if (!Array.isArray(game.answers) || game.answers.length > CALLS_PER_GAME) return null;
      check = officiate(check, { type: 'prepare', prep: game.prep })!;
      for (const answer of game.answers) {
        if (answer.help) check = officiate(check, { type: 'consult' })!;
        if (answer.film) check = officiate(check, { type: 'film' })!;
        check = officiate(check, { type: 'call', option: answer.option })!;
        check = officiate(check, { type: 'continue' })!;
      }
      if (game.reviewing && !game.answers.length) return null;
      if (game.consulted) check = officiate(check, { type: 'consult' })!;
      if (game.studied) check = officiate(check, { type: 'film' })!;
      if (!check || (game.reviewing && (game.consulted || game.studied))) return null;
      const validated = check.games.at(-1)!;
      if (typeof game.reviewing !== 'boolean' || validated.studied !== game.studied || validated.consulted !== game.consulted
        || game.answers.some((a, i) => a.help !== validated.answers[i].help || a.film !== validated.answers[i].film)) return null;
      validated.reviewing = game.reviewing;
    }
    return check;
  } catch { return null; }
}
