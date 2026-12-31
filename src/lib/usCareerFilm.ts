import { keyedRng } from './keyedRng';
import type { UsCareerSport } from './usCareerSport';

type Sport = UsCareerSport['slug'];
export type FilmFocus = 'primary' | 'secondary';
export type FilmAction =
  | { type: 'read'; year: number; step: number; play: number; answer: number }
  | { type: 'focus'; year: number; branch: FilmFocus | null };
export interface FilmSession {
  year: number;
  answers: number[];
  earned: boolean;
}
export interface FilmRecord {
  sessions: FilmSession[];
  focus: FilmFocus | null;
}
export const filmThreshold = 6;
export const filmBonus = 0.02;

// Slots 0–5 are position reads, 6–8 are team situations. Keep these IDs
// stable across saves. The player sees all nine over three consecutive years.
function shuffled(values: number[], seed: string) {
  const random = keyedRng(seed);
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

export function filmPlays(sport: Sport, pos: string, year: number) {
  const seed = 'film-1|' + sport + '|' + pos;
  const index = (year % 3 + 3) % 3;
  const group = shuffled([0, 1, 2, 3, 4, 5], seed);
  const shared = shuffled([6, 7, 8], seed + '|team');
  return [group[2 * index], shared[index], group[2 * index + 1]];
}

export function filmAnswers(sport: Sport, pos: string, year: number, play: number) {
  return shuffled([0, 1, 2], [sport, pos, year, play].join('|'));
}

export function scoreFilm(session: FilmSession) {
  return session.answers.filter(answer => answer === 0).length;
}

export function filmProgress(record: FilmRecord | undefined, sport: Sport, pos: string) {
  const sessions = record?.sessions;
  const mastered = new Set<number>();
  if (!Array.isArray(sessions) || sessions.length > 60 || sessions.some((s, i) =>
    !s || !Number.isSafeInteger(s.year) || (i > 0 && s.year <= sessions[i - 1].year)
    || !Array.isArray(s.answers) || !s.answers.length || s.answers.length > 3
    || !s.answers.every(a => [0, 1, 2].includes(a)) || typeof s.earned !== 'boolean'
    || (s.earned && (s.answers.length !== 3 || scoreFilm(s) < 2)))) {
    return { sessions: [], mastered, focus: null, unlocked: false };
  }
  for (const session of sessions) {
    const plays = filmPlays(sport, pos, session.year);
    session.answers.forEach((answer, i) => { if (answer === 0) mastered.add(plays[i]); });
  }
  const unlocked = mastered.size >= filmThreshold;
  const focus = unlocked && (record?.focus === 'primary' || record?.focus === 'secondary') ? record.focus : null;
  return { sessions, mastered, focus, unlocked };
}

export function changeFilm(record: FilmRecord | undefined, sport: Sport, pos: string, year: number, action: FilmAction, room: boolean) {
  if (action.year !== year || !Number.isSafeInteger(year)) return null;
  const { sessions, unlocked, focus } = filmProgress(record, sport, pos);
  const last = sessions.at(-1);
  if (last && last.year > year) return null;
  if (action.type === 'focus') {
    if (!unlocked || action.branch === focus || ![null, 'primary', 'secondary'].includes(action.branch)) return null;
    return { film: { sessions, focus: action.branch }, earned: false };
  }
  const current = last?.year === year ? last : undefined;
  const old = current?.answers ?? [];
  if (old.length >= 3 || old.length !== action.step || ![0, 1, 2].includes(action.answer)
    || filmPlays(sport, pos, year)[action.step] !== action.play || (!current && sessions.length >= 60)) return null;
  const session = { year, answers: [...old, action.answer], earned: false };
  const earned = room && session.answers.length === 3 && scoreFilm(session) >= 2;
  session.earned = earned;
  return { film: { sessions: [...(current ? sessions.slice(0, -1) : sessions), session], focus }, earned };
}
