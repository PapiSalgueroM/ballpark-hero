import type { UsCareerSport } from '../usCareerSport';
import { football } from './football';
import { basketball } from './basketball';
import { hockey } from './hockey';
import { baseball } from './baseball';

// The first call is the coach's preferred answer. Display order is shuffled
// independently of the season simulation. Position slots precede team slots.
export type Read = readonly [title: string, situation: string, best: string, second: string, third: string, reason: string];
export type PositionPlays = readonly [Read, Read, Read, Read, Read, Read];
export type TeamPlays = readonly [Read, Read, Read];

const books = { nfl: football, nba: basketball, nhl: hockey, mlb: baseball };
export function filmBook(sport: UsCareerSport['slug'], pos: string) {
  const book = books[sport];
  const group = book.positions[pos];
  return group ? [...group, ...book.team] : [];
}
