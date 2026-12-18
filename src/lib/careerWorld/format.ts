import type { RaceOrder } from './raceOrders';
import type { Halves, Restart } from './halftime';
import type { TourStage } from './tourRounds';
import type { CarReport, Garage } from './garage';

// Sport adapters settle an entire field. The caller owns durable identity, history,
// skill growth, cash and weekly choices. A format never mutates the input table.
export type Discipline = 'cfb' | 'cbb' | 'afl' | 'nrl' | 'f1' | 'nascar' | 'tennis' | 'golf' | 'athletics' | 'mma';
export type Job = 'athlete' | 'manager';
export type Triple<T> = [T, T, T];
export interface Strategy {
  name: string;
  description: string;
}
export interface Entrant {
  id: number; // stable zero-based index into the input array, user is id 0
  name: string;
  team: string;
  rating: number; // current effective rating 40..99, includes training and readiness
  drawRating?: number; // pre-event rating, only on a prepared competitor
  skills: Triple<number>; // sport attributes 40..99
  points: number; // season standings points so far
  wins: number;
  starts: number; // events contested
  log: number[]; // adapter-defined numeric tie-break counters (initially [])
}
export interface EventContext {
  field: readonly Entrant[];
  round: number; // zero based
  season: number; // one based
  job: Job;
  role: string; // athlete role selected at start
  garage?: Garage;
  restart?: Restart;
  raceOrders?: RaceOrder[];
  stageTactics?: readonly number[];
  opportunity?: number; // athlete usage relative to a starting assignment
  tactic: number; // index in plans[job], 0..2
  rng: () => number; // seeded, fresh for each event
}
export interface ResultLine {
  id: number;
  points: number; // CHANGE in standing points this event
  win: boolean;
  mark: string; // compact display e.g. '1:43.82', 'W 24-13'
  log?: number[]; // replacement tie-break counters if changed
  eventPoints?: number; // points earned before any championship reseeding
  bye?: boolean;
}
export interface EventResult {
  halves?: Halves;
  cars?: [CarReport, CarReport];
  stages?: TourStage[];
  results: ResultLine[]; // exactly one per entrant, including byes
  headline: string; // user's result
  detail: string; // what happened and why
  stats: {label: string; value: string}[]; // 3 to 6 user-specific box score stats
  highlights: string[]; // key moments from this event
  performance: number; // 0..100 for personal progress; 50 = typical
}
export interface SportFormat {
  id: Discipline;
  name: string;
  athlete: string; // job title
  manager: string; // job title
  competition: string; // original, fictional circuit or competition
  rules: string; // actual format, lengths and tie breaks. No claims of official data
  roles: string[]; // accessible initial athlete choices
  skills: Triple<string>; // attribute labels
  traits: Triple<string>; // corresponding skill tree capstone names
  plans: Record<Job, Triple<Strategy>>; // distinct athlete/manager tactics, explain effects
  fixtures?: (round: number, season: number) => [home: number, away: number][];
  calendar: string[]; // event names for a season
  field: { name: string; team: string; rating: number }[]; // fictional starters, index 0 replaced by user in athlete mode
  fieldForRole?: (role: string) => SportFormat['field'];
  pointsLabel: string;
  preview: (ctx: Omit<EventContext, 'rng' | 'tactic'>) => string; // condition, rival, opportunity
  play: (ctx: EventContext) => EventResult;
  compare: (a: Entrant, b: Entrant) => number; // final standings and tie breaks, highest first
}
