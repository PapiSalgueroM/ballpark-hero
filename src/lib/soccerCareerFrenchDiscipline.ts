import { keyedRng } from './keyedRng';

export type TeamCards = { yellow: number; red: number };
export type TeamDiscipline = TeamCards & { points: number; tiedGroup?: number };
export type FixtureCards = { home: TeamCards; away: TeamCards };

// Football-Data F1, HY/HR and AY/AR. Each row is a red count, each
// column a yellow count. Exclude missing entries, including Bastia vs
// Lyon in 2017. A second booking dismissal is counted once as a red.
// Freeze these distributions for v1. No club or real result is an input.
function distribution(counts: number[][]) {
  const entries = counts.flatMap((row, red) => row.flatMap((n, yellow) =>
    Array.from({ length: n }, () => ({ yellow, red }))));
  return (roll: number) => ({ ...entries[Math.floor(roll * entries.length)] });
}

const samples = {
  2005: {
    home: distribution([[72, 120, 103, 50, 8, 1], [5, 9, 7, 2, 1], [0, 0, 1, 0, 1]]),
    away: distribution([[35, 94, 108, 59, 27, 5, 2], [2, 6, 10, 18, 8, 2, 2], [0, 0, 0, 1, 0, 1]]),
  },
  2006: {
    home: distribution([[81, 106, 99, 48, 14, 1], [2, 9, 9, 7, 1, 2], [0, 1]]),
    away: distribution([[37, 90, 116, 65, 23, 4, 1], [4, 5, 10, 15, 9, 1]]),
  },
  2007: {
    home: distribution([[72, 124, 96, 48, 13, 0, 1], [5, 7, 8, 2, 2], [0, 1, 1]]),
    away: distribution([[52, 95, 106, 60, 22, 6], [6, 8, 8, 8, 3, 2], [0, 1, 1, 0, 2]]),
  },
  2008: {
    home: distribution([[72, 126, 108, 38, 11, 2, 1], [2, 8, 7, 1], [0, 2, 1, 1]]),
    away: distribution([[35, 101, 119, 63, 24, 1, 2], [3, 7, 15, 7, 2], [0, 0, 0, 1]]),
  },
  2009: {
    home: distribution([[71, 115, 98, 41, 13, 1], [4, 13, 9, 6, 8], [0, 0, 0, 1]]),
    away: distribution([[35, 84, 112, 68, 28, 9, 1], [4, 12, 15, 6, 4], [1, 0, 1]]),
  },
  2010: {
    home: distribution([[75, 124, 95, 49, 8, 1, 1], [3, 8, 9, 3, 2], [1, 1]]),
    away: distribution([[34, 99, 105, 66, 19, 7], [8, 12, 14, 12, 1, 1], [0, 1, 0, 1]]),
  },
  2011: {
    home: distribution([[52, 118, 104, 61, 10, 4], [2, 8, 11, 3, 1, 1], [1, 2, 1], [0, 0, 0, 1]]),
    away: distribution([[32, 76, 105, 70, 26, 5, 1], [3, 17, 21, 13, 5], [0, 3, 2, 1]]),
  },
  2012: {
    home: distribution([[63, 134, 99, 36, 10, 2], [5, 14, 7, 3, 3, 2], [0, 1, 1]]),
    away: distribution([[35, 93, 109, 71, 13, 1], [4, 11, 19, 10, 4], [1, 6, 2], [0, 0, 1]]),
  },
  2013: {
    home: distribution([[56, 140, 99, 41, 7, 1], [6, 10, 11, 5, 1], [0, 0, 2, 1]]),
    away: distribution([[52, 107, 98, 53, 19, 1, 1], [7, 15, 9, 11, 4, 1], [0, 1, 1]]),
  },
  2014: {
    home: distribution([[62, 129, 87, 55, 12, 2, 1], [3, 9, 10, 6, 2, 1], [1]]),
    away: distribution([[31, 117, 101, 67, 14, 8], [10, 5, 15, 8, 1], [1, 1, 0, 1]]),
  },
  2015: {
    home: distribution([[37, 105, 107, 52, 17, 4], [10, 16, 17, 9, 4], [0, 0, 2]]),
    away: distribution([[28, 100, 93, 64, 34, 9, 1], [7, 7, 14, 12, 4, 1], [0, 3, 1, 2]]),
  },
  2016: {
    home: distribution([[61, 131, 102, 41, 16, 3], [2, 8, 10, 2, 1], [0, 0, 1, 0, 1]]),
    away: distribution([[37, 107, 88, 52, 25, 4, 2], [8, 19, 22, 8], [1, 1, 4, 1]]),
  },
};

export function frenchDisciplineYear(year: number): year is keyof typeof samples {
  return year === 2005 || year === 2006 || year === 2007 || year === 2008 || year === 2009 || year === 2010 || year === 2011 || year === 2012 || year === 2013 || year === 2014 || year === 2015 || year === 2016;
}

// The pair occurs once, even when a match is postponed into a later
// round. Keep the stream separate from the score and the player's own
// all-competitions bookings. No need to store 760 more records per year.
export function frenchMatchCards(year: keyof typeof samples, seed: number, home: number, away: number): FixtureCards {
  const draw = keyedRng('lfp-cards-1|' + year + '|' + seed + '|' + home + '|' + away);
  return { home: samples[year].home(draw()), away: samples[year].away(draw()) };
}

export type TeamCard = { minute: number; side: keyof FixtureCards; colour: keyof TeamCards };

// Independent from the season and score streams. The team totals above already
// count a second booking dismissal once, as red. No player identity is known.
// Pooled 2012/13 to 2015/16 minutes from soccerCareerFrenchCardTimes.py.
// Keep the separate spikes at 45 and 90, including recorded stoppage time.
const ends = [15, 30, 44, 45, 60, 75, 89, 90] as const;
const timing = {
  yellow: [281, 613, 837, 155, 817, 1057, 988, 395],
  red: [14, 29, 43, 11, 54, 86, 96, 56],
};

function bookingMinute(colour: keyof TeamCards, random: () => number) {
  const weights = timing[colour];
  let roll = random() * weights.reduce((a, b) => a + b, 0);
  let start = 1;
  for (const [i, end] of ends.entries()) {
    if (roll < weights[i]) return start + Math.floor(random() * (end - start + 1));
    roll -= weights[i];
    start = end + 1;
  }
  return 90;
}

/** Rebuild the same sequence for live play and the archive, even if a goal changes. */
export function frenchCardTimeline(fixture: string, cards: FixtureCards): TeamCard[] {
  const random = keyedRng('lfp-card-times-1|' + fixture);
  const events: TeamCard[] = [];
  for (const side of ['home', 'away'] as const) {
    for (const colour of ['yellow', 'red'] as const) {
      for (let i = 0; i < cards[side][colour]; i++) {
        events.push({ minute: bookingMinute(colour, random), side, colour });
      }
    }
  }
  return events.sort((a, b) => a.minute - b.minute);
}

export function cardsThroughMinute(events: readonly TeamCard[], minute: number): FixtureCards {
  const totals = { home: { yellow: 0, red: 0 }, away: { yellow: 0, red: 0 } };
  for (const card of events) if (card.minute <= minute) totals[card.side][card.colour]++;
  return totals;
}

export function addFrenchCards(total: TeamDiscipline, cards: TeamCards) {
  total.yellow += cards.yellow;
  total.red += cards.red;
  total.points = total.yellow + 3 * total.red;
}
