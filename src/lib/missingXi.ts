import { supabase } from '@/integrations/supabase/client';
import { normalizeName, displayName, SOCCER_MARKET_VALUE_SOURCE, type SearchPlayersOptions } from '@/lib/playerSearch';
import { dailyPrngSeed, dateSeed, getTodayET } from '@/lib/dateUtils';

/**
 * Missing XI: a famous real starting lineup is shown with ONE player
 * blanked out. The player identifies the missing man via PlayerAutocomplete.
 * See docs/research/R6_build_plan.md Part 1 item 2 for the original spec and
 * MASTER_PLAN [#57].
 *
 * CONTENT VERIFICATION METHOD (read this before touching LINEUPS below)
 * Every lineup in this file was researched via live web search against
 * reliable sources (Wikipedia match-report infoboxes, official UEFA/club
 * tactical PDFs, Sky Sports, ESPN, BBC Sport lineup graphics) on 2026-07-03,
 * cross-checked across 2+ independent sources per match. Each entry's
 * `source` field records what was checked. Several matches researched had
 * genuine, well-documented traps (a famous super-sub wrongly remembered as a
 * starter, a suspension-forced reshuffle, a position that is disputed between
 * outlets) - those are called out inline in comments so a future editor does
 * not "fix" a deliberately-verified surprising fact back to the wrong,
 * more-obvious one.
 *
 * Every `blankCandidates` name below was individually verified with a
 * read-only SQL query against player_market_values on flawuiqbvjobmkfkauhw
 * (2026-07-03) to confirm the exact row exists, so PlayerAutocomplete's
 * validateOnly guessing (scoped to SOCCER_MARKET_VALUE_SOURCE, the same
 * table) can always resolve a correct guess. player_market_values covers
 * 2004 onward, so lineups from before 2004 (this file goes back to 1994) only
 * ever blank a player whose career/value rows extend into the covered range,
 * never a player who retired before 2004. Per the v1 constraint, the blanked
 * player is deliberately NOT always the biggest superstar in the XI; each
 * lineup stores 2-3 acceptable candidate blanks of mixed prominence and the
 * daily seed picks which slot is blanked, so a mid-table starter is blanked
 * as often as a household name.
 *
 * GAME MECHANIC
 * - The lineup is rendered on a simple pitch using the same row-based
 *   {label, allowed, x, y} slot shape FORMATIONS uses in squadDeal.ts, so the
 *   pitch-layout rendering code can reuse that positioning logic directly.
 * - One slot (chosen by date seed for Daily, at random for Unlimited) shows
 *   "?" instead of a name. Its `allowed` position label is still shown, e.g.
 *   "? (CB)", since the position is never the secret, only the name is.
 * - 3 guesses. After each wrong guess, one more hint unlocks. Hints never
 *   restate what the card already shows (see hintForLevel): club lineups
 *   hint nationality first, national-team lineups hint the club at the time
 *   first, then the ladder narrows by surname (first letter, letter count).
 *   A guess is only checked against the pool of `blankCandidates` for THIS
 *   lineup (not the whole soccer database), since the puzzle has exactly one
 *   correct answer per day.
 * - Scoring: 100 points on guess 1, 70 on guess 2, 40 on guess 3, 0 on a
 *   failed 3rd guess (full reveal shown instead).
 *
 * DAILY VS UNLIMITED
 * Daily: dateSeed(getTodayET()) picks both the lineup (index into LINEUPS)
 * and, independently, which of that lineup's blankCandidates is blanked, so
 * every player sees the same puzzle on the same ET date, matching the
 * sitewide daily-reset convention in src/lib/dateUtils.ts. Unlimited: a fresh
 * Math.random() pick of lineup + blank every time, for free-play replay.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Same position vocabulary FORMATIONS in squadDeal.ts uses, so pitch layout logic can be shared. */
export type XiPosition =
  | 'GK' | 'CB' | 'RB' | 'LB' | 'RWB' | 'LWB'
  | 'CDM' | 'CM' | 'CAM' | 'RM' | 'LM' | 'RW' | 'LW' | 'ST' | 'CF'
  /* Round 1026: the line alone (defence, midfield, attack), for a starter
     whose exact role no two sources state but whose line two do. Better a
     plain "MF" than a role he never played. */
  | 'DF' | 'MF' | 'FW';

export interface XiSlot {
  /** Position label shown on the tile, e.g. "CB". */
  position: XiPosition;
  /** Player's real name as they were known at the time of the match. */
  name: string;
  /** Pitch x/y percentage, same convention as FormationSlot in squadDeal.ts (0-100, y grows toward the goalkeeper's own goal). */
  x: number;
  y: number;
}

export interface BlankCandidate {
  /** Exact player_market_values.player_name spelling, verified to exist via SQL on 2026-07-03. */
  name: string;
  /** The slot index (into Lineup.slots) this candidate occupies. */
  slotIndex: number;
  nationality: string;
  /** Club the player was AT during this specific match (may differ from their most famous club). */
  clubAtTime: string;
  /**
   * Optional one-line flavor fact about THIS player in THIS match (e.g.
   * "scored the opening goal", "made his competitive debut in this final").
   * Shown on the reveal screen when present. Facts are only ever added here,
   * hand-verified alongside the lineup, the UI must never invent one.
   */
  fact?: string;
  /**
   * Round 383: other spellings player_market_values uses for THIS man, so a
   * player who picks the database row ("Chicharito", "Ji-sung Park") is not
   * told he is wrong. Each one was checked by SQL against that table for the
   * candidate's nationality and a club he was at, and simMissingXiReach
   * section 3 re-checks every alias on every run. Never an alias that is a
   * different person sharing the string: the database "Petit" is Armando
   * Petit of Benfica, so Emmanuel Petit carries none.
   */
  aliases?: string[];
  /**
   * Round 383: the family name, only when it is not the last word of the
   * name. The hint ladder narrows by surname and read "Ji-sung" off Park
   * Ji-sung, telling players it starts with J and has seven letters.
   */
  surname?: string;
}

export interface Lineup {
  id: string;
  /** e.g. "2011 Champions League Final". */
  dateLabel: string;
  competition: string;
  /** Exact match date, YYYY-MM-DD. */
  matchDate: string;
  team: string;
  opponent: string;
  /** Final score line, e.g. "Barcelona 3-1 Manchester United". Penalty/AET noted where relevant. */
  scoreLine: string;
  venue: string;
  /** Empty when the sources split on the shape and the entry's old label is refuted (Round 1026): the page then shows none. */
  formationLabel: string;
  slots: XiSlot[];
  /** 2-3 verified acceptable blanks; the daily/unlimited seed picks one. */
  blankCandidates: BlankCandidate[];
  /**
   * One-line editor note on what was checked, per the file-level verification
   * method above. INTERNAL ONLY: never render this in the UI (owner feedback
   * 2026-07-08, "don't show 'Wikipedia and conmebol archives' as proof").
   * Player-facing flavor lives in BlankCandidate.fact instead.
   */
  source: string;
}

export interface ActivePuzzle {
  lineup: Lineup;
  /** Which of lineup.blankCandidates is blanked this round. */
  candidate: BlankCandidate;
}

export type HintLevel = 0 | 1 | 2 | 3;

// ---------------------------------------------------------------------------
// Curated, verified lineups
// ---------------------------------------------------------------------------
// x/y follow the same pitch convention as squadDeal.ts FORMATIONS: y=90 is
// the goalkeeper's line (own goal end), y=16-24 is the attacking third.
// Formations below reuse the same coordinate bands FORMATIONS already
// established so a shared pitch component renders both without a new layout
// system.

const GK = (name: string): XiSlot => ({ position: 'GK', name, x: 50, y: 90 });

export const LINEUPS: Lineup[] = [
  // 1. 2011 Champions League Final - Barcelona 3-1 Manchester United (Wembley)
  {
    id: 'cl-2011-final-barca',
    dateLabel: '2011 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2011-05-28',
    team: 'Barcelona',
    opponent: 'Manchester United',
    scoreLine: 'Barcelona 3-1 Manchester United',
    venue: 'Wembley Stadium, London',
    formationLabel: '4-3-3',
    // Note: Mascherano (not Puyol, who was on the bench) partnered Pique at CB this match.
    slots: [
      GK('Victor Valdes'),
      { position: 'RB', name: 'Dani Alves', x: 84, y: 70 },
      { position: 'CB', name: 'Gerard Pique', x: 62, y: 74 },
      { position: 'CB', name: 'Javier Mascherano', x: 38, y: 74 },
      { position: 'LB', name: 'Eric Abidal', x: 16, y: 70 },
      { position: 'CDM', name: 'Sergio Busquets', x: 50, y: 58 },
      { position: 'CM', name: 'Xavi', x: 68, y: 50 },
      { position: 'CM', name: 'Andres Iniesta', x: 32, y: 50 },
      { position: 'RW', name: 'Pedro', x: 80, y: 24 },
      { position: 'CF', name: 'Lionel Messi', x: 50, y: 18 },
      { position: 'LW', name: 'David Villa', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Javier Mascherano', slotIndex: 3, nationality: 'Argentina', clubAtTime: 'Barcelona' },
      { name: 'Eric Abidal', slotIndex: 4, nationality: 'France', clubAtTime: 'Barcelona' },
      { name: 'Pedro', slotIndex: 8, nationality: 'Spain', clubAtTime: 'Barcelona' },
    ],
    source: 'Wikipedia match report + Sky Sports lineup graphic, cross-checked vs ESPN. Mascherano (not Puyol) at CB confirmed.',
  },

  // 2. 2012 Champions League Final - Chelsea 1-1 Bayern Munich (Chelsea won on pens)
  {
    id: 'cl-2012-final-chelsea',
    dateLabel: '2012 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2012-05-19',
    team: 'Chelsea',
    opponent: 'Bayern Munich',
    scoreLine: 'Bayern Munich 1-1 Chelsea (Chelsea won 4-3 on penalties)',
    venue: 'Allianz Arena, Munich',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Petr Cech'),
      { position: 'RB', name: 'Jose Bosingwa', x: 84, y: 70 },
      { position: 'CB', name: 'Gary Cahill', x: 62, y: 74 },
      { position: 'CB', name: 'David Luiz', x: 38, y: 74 },
      { position: 'LB', name: 'Ashley Cole', x: 16, y: 70 },
      { position: 'CDM', name: 'John Obi Mikel', x: 62, y: 56 },
      { position: 'CDM', name: 'Frank Lampard', x: 38, y: 56 },
      { position: 'CAM', name: 'Juan Mata', x: 50, y: 40 },
      { position: 'RW', name: 'Salomon Kalou', x: 80, y: 26 },
      { position: 'LW', name: 'Ryan Bertrand', x: 20, y: 26 },
      { position: 'ST', name: 'Didier Drogba', x: 50, y: 16 },
    ],
    // Ryan Bertrand made his competitive debut in this final, playing makeshift left winger - a real, well-documented surprise starter, not an error.
    blankCandidates: [
      { name: 'Jose Bosingwa', slotIndex: 1, nationality: 'Portugal', clubAtTime: 'Chelsea', aliases: ['Bosingwa'] },
      { name: 'Salomon Kalou', slotIndex: 8, nationality: "Cote d'Ivoire", clubAtTime: 'Chelsea' },
      { name: 'Ryan Bertrand', slotIndex: 9, nationality: 'England', clubAtTime: 'Chelsea' },
    ],
    source: 'Wikipedia match report (confirms Bertrand debut as makeshift winger) + Sky Sports + ESPN lineup pages.',
  },

  // 3. 2014 Champions League Final - Real Madrid 4-1 Atletico Madrid (AET)
  {
    id: 'cl-2014-final-real',
    dateLabel: '2014 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2014-05-24',
    team: 'Real Madrid',
    opponent: 'Atletico Madrid',
    scoreLine: 'Real Madrid 4-1 Atletico Madrid (after extra time)',
    venue: 'Estadio da Luz, Lisbon',
    formationLabel: '4-3-3',
    slots: [
      GK('Iker Casillas'),
      { position: 'RB', name: 'Daniel Carvajal', x: 84, y: 70 },
      { position: 'CB', name: 'Raphael Varane', x: 62, y: 74 },
      { position: 'CB', name: 'Sergio Ramos', x: 38, y: 74 },
      { position: 'LB', name: 'Fabio Coentrao', x: 16, y: 70 },
      { position: 'CDM', name: 'Sami Khedira', x: 50, y: 58 },
      { position: 'CM', name: 'Luka Modric', x: 68, y: 50 },
      { position: 'CM', name: 'Angel Di Maria', x: 32, y: 50 },
      { position: 'LW', name: 'Cristiano Ronaldo', x: 20, y: 24 },
      { position: 'ST', name: 'Karim Benzema', x: 50, y: 18 },
      { position: 'RW', name: 'Gareth Bale', x: 80, y: 24 },
    ],
    // Xabi Alonso was suspended (Khedira started); Pepe was benched for Varane - both real, verified swaps.
    blankCandidates: [
      { name: 'Fabio Coentrao', slotIndex: 4, nationality: 'Portugal', clubAtTime: 'Real Madrid' },
      { name: 'Sami Khedira', slotIndex: 5, nationality: 'Germany', clubAtTime: 'Real Madrid' },
      { name: 'Raphael Varane', slotIndex: 2, nationality: 'France', clubAtTime: 'Real Madrid' },
    ],
    source: 'Wikipedia match report (confirms Alonso suspension, Pepe/Varane swap) + Managing Madrid + Sky Sports, unanimous.',
  },

  // 4. 2019 Champions League Final - Liverpool 2-0 Tottenham
  {
    id: 'cl-2019-final-liverpool',
    dateLabel: '2019 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2019-06-01',
    team: 'Liverpool',
    opponent: 'Tottenham Hotspur',
    scoreLine: 'Liverpool 2-0 Tottenham Hotspur',
    venue: 'Estadio Metropolitano, Madrid',
    formationLabel: '4-3-3',
    slots: [
      GK('Alisson'),
      { position: 'RB', name: 'Trent Alexander-Arnold', x: 84, y: 70 },
      { position: 'CB', name: 'Joel Matip', x: 62, y: 74 },
      { position: 'CB', name: 'Virgil van Dijk', x: 38, y: 74 },
      { position: 'LB', name: 'Andrew Robertson', x: 16, y: 70 },
      { position: 'CDM', name: 'Fabinho', x: 50, y: 58 },
      { position: 'CM', name: 'Jordan Henderson', x: 68, y: 50 },
      { position: 'CM', name: 'Georginio Wijnaldum', x: 32, y: 50 },
      { position: 'RW', name: 'Mohamed Salah', x: 80, y: 24 },
      { position: 'CF', name: 'Roberto Firmino', x: 50, y: 18 },
      { position: 'LW', name: 'Sadio Mane', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Joel Matip', slotIndex: 2, nationality: 'Cameroon', clubAtTime: 'Liverpool' },
      { name: 'Georginio Wijnaldum', slotIndex: 7, nationality: 'Netherlands', clubAtTime: 'Liverpool' },
      { name: 'Fabinho', slotIndex: 5, nationality: 'Brazil', clubAtTime: 'Liverpool' },
    ],
    source: 'Wikipedia match report + Liverpool FC official confirmed-lineup article + Sky Sports, unanimous.',
  },

  // 5. 2022 Champions League Final - Real Madrid 1-0 Liverpool
  {
    id: 'cl-2022-final-real',
    dateLabel: '2022 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2022-05-28',
    team: 'Real Madrid',
    opponent: 'Liverpool',
    scoreLine: 'Real Madrid 1-0 Liverpool',
    venue: 'Stade de France, Saint-Denis',
    formationLabel: '4-3-3',
    slots: [
      GK('Thibaut Courtois'),
      { position: 'RB', name: 'Daniel Carvajal', x: 84, y: 70 },
      { position: 'CB', name: 'Eder Militao', x: 62, y: 74 },
      { position: 'CB', name: 'David Alaba', x: 38, y: 74 },
      { position: 'LB', name: 'Ferland Mendy', x: 16, y: 70 },
      { position: 'CDM', name: 'Casemiro', x: 50, y: 58 },
      { position: 'CM', name: 'Toni Kroos', x: 68, y: 50 },
      { position: 'CM', name: 'Luka Modric', x: 32, y: 50 },
      { position: 'RW', name: 'Federico Valverde', x: 80, y: 24 },
      { position: 'ST', name: 'Karim Benzema', x: 50, y: 18 },
      { position: 'LW', name: 'Vinicius Junior', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Eder Militao', slotIndex: 2, nationality: 'Brazil', clubAtTime: 'Real Madrid' },
      { name: 'Ferland Mendy', slotIndex: 4, nationality: 'France', clubAtTime: 'Real Madrid' },
      { name: 'Federico Valverde', slotIndex: 8, nationality: 'Uruguay', clubAtTime: 'Real Madrid' },
    ],
    source: 'Wikipedia match report + Sky Sports lineup graphic + Managing Madrid confirmed lineups, unanimous.',
  },

  // 6. 2023 Champions League Final - Manchester City 1-0 Inter Milan
  {
    id: 'cl-2023-final-city',
    dateLabel: '2023 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2023-06-10',
    team: 'Manchester City',
    opponent: 'Inter Milan',
    scoreLine: 'Manchester City 1-0 Inter Milan',
    venue: 'Ataturk Olympic Stadium, Istanbul',
    formationLabel: '3-2-4-1',
    slots: [
      GK('Ederson'),
      { position: 'RB', name: 'Manuel Akanji', x: 68, y: 76 },
      { position: 'CM', name: 'John Stones', x: 62, y: 58 },
      { position: 'CB', name: 'Ruben Dias', x: 50, y: 78 },
      { position: 'LB', name: 'Nathan Ake', x: 32, y: 76 },
      { position: 'CDM', name: 'Rodri', x: 38, y: 58 },
      { position: 'RM', name: 'Bernardo Silva', x: 86, y: 44 },
      { position: 'CAM', name: 'Ilkay Gundogan', x: 38, y: 32 },
      { position: 'CAM', name: 'Kevin De Bruyne', x: 62, y: 32 },
      { position: 'LM', name: 'Jack Grealish', x: 14, y: 44 },
      { position: 'ST', name: 'Erling Haaland', x: 50, y: 18 },
    ],
    // Kyle Walker was a surprise bench call, with Ake preferred at left back.
    blankCandidates: [
      { name: 'Manuel Akanji', slotIndex: 1, nationality: 'Switzerland', clubAtTime: 'Manchester City' },
      { name: 'Nathan Ake', slotIndex: 4, nationality: 'Netherlands', clubAtTime: 'Manchester City' },
      { name: 'John Stones', slotIndex: 2, nationality: 'England', clubAtTime: 'Manchester City' },
    ],
    source: 'Wikipedia match report + Sky Sports + CBS Sports (Walker benched) + Coaches Voice tactical breakdown.',
  },

  // 7. 2009 Champions League Final - Barcelona 2-0 Manchester United
  {
    id: 'cl-2009-final-barca',
    dateLabel: '2009 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2009-05-27',
    team: 'Barcelona',
    opponent: 'Manchester United',
    scoreLine: 'Barcelona 2-0 Manchester United',
    venue: 'Stadio Olimpico, Rome',
    formationLabel: '4-3-3',
    // Alves and Abidal were both suspended: Puyol moved to RB, Sylvinho (a backup) started at LB, Yaya Toure filled in at CB - all verified, a very different back four from Barca's usual XI that era.
    slots: [
      GK('Victor Valdes'),
      { position: 'RB', name: 'Carles Puyol', x: 84, y: 70 },
      { position: 'CB', name: 'Gerard Pique', x: 62, y: 74 },
      { position: 'CB', name: 'Yaya Toure', x: 38, y: 74 },
      { position: 'LB', name: 'Sylvinho', x: 16, y: 70 },
      { position: 'CDM', name: 'Sergio Busquets', x: 50, y: 58 },
      { position: 'CM', name: 'Xavi', x: 68, y: 50 },
      { position: 'CM', name: 'Andres Iniesta', x: 32, y: 50 },
      { position: 'RW', name: 'Samuel Eto\'o', x: 80, y: 24 },
      { position: 'CF', name: 'Lionel Messi', x: 50, y: 18 },
      { position: 'LW', name: 'Thierry Henry', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Yaya Toure', slotIndex: 3, nationality: "Cote d'Ivoire", clubAtTime: 'Barcelona' },
      { name: 'Sylvinho', slotIndex: 4, nationality: 'Brazil', clubAtTime: 'Barcelona' },
      { name: 'Thierry Henry', slotIndex: 10, nationality: 'France', clubAtTime: 'Barcelona' },
    ],
    source: 'Wikipedia match report (confirms Alves/Abidal suspensions, Puyol-to-RB, Sylvinho, Yaya Toure at CB) + Sky Sports/ESPN.',
  },

  // 8. 2005 Champions League Final - Liverpool 3-3 AC Milan (Liverpool won on pens), STARTING XI only
  {
    id: 'cl-2005-final-liverpool',
    dateLabel: '2005 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2005-05-25',
    team: 'Liverpool',
    opponent: 'AC Milan',
    scoreLine: 'Liverpool 3-3 AC Milan, AET (Liverpool won 3-2 on penalties)',
    venue: 'Ataturk Olympic Stadium, Istanbul',
    formationLabel: '4-4-1-1 diamond',
    // Starting XI before the famous second-half comeback substitutions (Hamann/Smicer/Kewell subs came on DURING the match; Kewell himself was a starter, not a sub, despite often being misremembered as one).
    slots: [
      GK('Jerzy Dudek'),
      { position: 'RB', name: 'Steve Finnan', x: 84, y: 70 },
      { position: 'CB', name: 'Jamie Carragher', x: 62, y: 74 },
      { position: 'CB', name: 'Sami Hyypia', x: 38, y: 74 },
      { position: 'LB', name: 'Djimi Traore', x: 16, y: 70 },
      { position: 'CDM', name: 'Xabi Alonso', x: 50, y: 60 },
      { position: 'RM', name: 'Luis Garcia', x: 78, y: 46 },
      { position: 'LM', name: 'John Arne Riise', x: 22, y: 46 },
      { position: 'CAM', name: 'Steven Gerrard', x: 50, y: 34 },
      { position: 'CF', name: 'Harry Kewell', x: 50, y: 22 },
      { position: 'ST', name: 'Milan Baros', x: 50, y: 12 },
    ],
    blankCandidates: [
      { name: 'Djimi Traore', slotIndex: 4, nationality: 'Mali', clubAtTime: 'Liverpool' },
      { name: 'Harry Kewell', slotIndex: 9, nationality: 'Australia', clubAtTime: 'Liverpool' },
      { name: 'Milan Baros', slotIndex: 10, nationality: 'Czech Republic', clubAtTime: 'Liverpool' },
    ],
    source: 'Wikipedia match report + Sky Sports lineup graphic + Liverpool FC retrospective, confirming starting XI vs comeback subs.',
  },

  // 9. 2015 Champions League Final - Barcelona 3-1 Juventus
  {
    id: 'cl-2015-final-barca',
    dateLabel: '2015 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2015-06-06',
    team: 'Barcelona',
    opponent: 'Juventus',
    scoreLine: 'Barcelona 3-1 Juventus',
    venue: 'Olympiastadion, Berlin',
    formationLabel: '4-3-3',
    slots: [
      GK('Marc-Andre ter Stegen'),
      { position: 'RB', name: 'Dani Alves', x: 84, y: 70 },
      { position: 'CB', name: 'Gerard Pique', x: 62, y: 74 },
      { position: 'CB', name: 'Javier Mascherano', x: 38, y: 74 },
      { position: 'LB', name: 'Jordi Alba', x: 16, y: 70 },
      { position: 'CDM', name: 'Sergio Busquets', x: 50, y: 58 },
      { position: 'CM', name: 'Ivan Rakitic', x: 68, y: 50 },
      { position: 'CM', name: 'Andres Iniesta', x: 32, y: 50 },
      { position: 'RW', name: 'Lionel Messi', x: 80, y: 24 },
      { position: 'CF', name: 'Luis Suarez', x: 50, y: 18 },
      { position: 'LW', name: 'Neymar', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Ivan Rakitic', slotIndex: 6, nationality: 'Croatia', clubAtTime: 'Barcelona' },
      { name: 'Javier Mascherano', slotIndex: 3, nationality: 'Argentina', clubAtTime: 'Barcelona' },
      { name: 'Jordi Alba', slotIndex: 4, nationality: 'Spain', clubAtTime: 'Barcelona' },
    ],
    source: 'ESPN, Sky Sports, Transfermarkt, worldfootball.net all agree on names and shirt numbers.',
  },

  // 10. 2017 Champions League Final - Real Madrid 4-1 Juventus
  {
    id: 'cl-2017-final-real',
    dateLabel: '2017 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2017-06-03',
    team: 'Real Madrid',
    opponent: 'Juventus',
    scoreLine: 'Real Madrid 4-1 Juventus',
    venue: 'Millennium Stadium, Cardiff',
    formationLabel: '4-3-1-2',
    // Varane (not Pepe) partnered Ramos at CB by this final; verified via UEFA's official tactical PDF.
    slots: [
      GK('Keylor Navas'),
      { position: 'RB', name: 'Daniel Carvajal', x: 84, y: 70 },
      { position: 'CB', name: 'Raphael Varane', x: 62, y: 74 },
      { position: 'CB', name: 'Sergio Ramos', x: 38, y: 74 },
      { position: 'LB', name: 'Marcelo', x: 16, y: 70 },
      { position: 'CDM', name: 'Casemiro', x: 50, y: 58 },
      { position: 'CM', name: 'Toni Kroos', x: 68, y: 48 },
      { position: 'CM', name: 'Luka Modric', x: 32, y: 48 },
      { position: 'CAM', name: 'Isco', x: 50, y: 34 },
      { position: 'ST', name: 'Cristiano Ronaldo', x: 60, y: 18 },
      { position: 'ST', name: 'Karim Benzema', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Raphael Varane', slotIndex: 2, nationality: 'France', clubAtTime: 'Real Madrid' },
      { name: 'Isco', slotIndex: 8, nationality: 'Spain', clubAtTime: 'Real Madrid' },
      { name: 'Marcelo', slotIndex: 4, nationality: 'Brazil', clubAtTime: 'Real Madrid' },
    ],
    source: 'UEFA official tactical lineup PDF + Sky Sports + Wikipedia + Managing Madrid, all agree Varane (not Pepe) partnered Ramos.',
  },

  // 11. 2020 Champions League Final - Bayern Munich 1-0 Paris Saint-Germain
  {
    id: 'cl-2020-final-bayern',
    dateLabel: '2020 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2020-08-23',
    team: 'Bayern Munich',
    opponent: 'Paris Saint-Germain',
    scoreLine: 'Paris Saint-Germain 0-1 Bayern Munich',
    venue: 'Estadio da Luz, Lisbon',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Manuel Neuer'),
      { position: 'RB', name: 'Joshua Kimmich', x: 84, y: 70 },
      { position: 'CB', name: 'Jerome Boateng', x: 62, y: 74 },
      { position: 'CB', name: 'David Alaba', x: 38, y: 74 },
      { position: 'LB', name: 'Alphonso Davies', x: 16, y: 70 },
      { position: 'CDM', name: 'Thiago Alcántara', x: 62, y: 56 },
      { position: 'CDM', name: 'Leon Goretzka', x: 38, y: 56 },
      { position: 'RW', name: 'Serge Gnabry', x: 80, y: 34 },
      { position: 'CAM', name: 'Thomas Muller', x: 50, y: 34 },
      { position: 'LW', name: 'Kingsley Coman', x: 20, y: 34 },
      { position: 'ST', name: 'Robert Lewandowski', x: 50, y: 16 },
    ],
    // Coman started over Perisic; scored the winner against his former club.
    blankCandidates: [
      { name: 'Jerome Boateng', slotIndex: 2, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
      { name: 'Kingsley Coman', slotIndex: 9, nationality: 'France', clubAtTime: 'Bayern Munich' },
      { name: 'Leon Goretzka', slotIndex: 6, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
    ],
    source: 'UEFA official tactical PDF + fcbayern.com official match-centre page + Sky Sports + Wikipedia, unanimous.',
  },

  // 12. 2021 Champions League Final - Chelsea 1-0 Manchester City
  {
    id: 'cl-2021-final-chelsea',
    dateLabel: '2021 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2021-05-29',
    team: 'Chelsea',
    opponent: 'Manchester City',
    scoreLine: 'Manchester City 0-1 Chelsea',
    venue: 'Estadio do Dragao, Porto',
    formationLabel: '3-4-2-1',
    // Werner (not Pulisic, a common misconception) started; Pulisic subbed on in the 2nd half.
    slots: [
      GK('Edouard Mendy'),
      { position: 'CB', name: 'Cesar Azpilicueta', x: 68, y: 76 },
      { position: 'CB', name: 'Thiago Silva', x: 50, y: 78 },
      { position: 'CB', name: 'Antonio Rudiger', x: 32, y: 76 },
      { position: 'RM', name: 'Reece James', x: 86, y: 52 },
      { position: 'CM', name: 'N\'Golo Kante', x: 62, y: 56 },
      { position: 'CM', name: 'Jorginho', x: 38, y: 56 },
      { position: 'LM', name: 'Ben Chilwell', x: 14, y: 52 },
      { position: 'CAM', name: 'Mason Mount', x: 38, y: 32 },
      { position: 'ST', name: 'Timo Werner', x: 50, y: 16 },
      { position: 'CAM', name: 'Kai Havertz', x: 62, y: 32 },
    ],
    blankCandidates: [
      { name: 'Timo Werner', slotIndex: 9, nationality: 'Germany', clubAtTime: 'Chelsea' },
      { name: 'Reece James', slotIndex: 4, nationality: 'England', clubAtTime: 'Chelsea' },
      { name: 'Antonio Rudiger', slotIndex: 3, nationality: 'Germany', clubAtTime: 'Chelsea' },
    ],
    source: 'chelseafc.com official lineup article + UEFA official PDF (confirms Pulisic on bench) + Sky Sports + Wikipedia.',
  },

  // 13. 2024 Champions League Final - Real Madrid 2-0 Borussia Dortmund
  {
    id: 'cl-2024-final-real',
    dateLabel: '2024 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2024-06-01',
    team: 'Real Madrid',
    opponent: 'Borussia Dortmund',
    scoreLine: 'Real Madrid 2-0 Borussia Dortmund',
    venue: 'Wembley Stadium, London',
    formationLabel: '4-3-1-2',
    // No recognized striker started: Bellingham played advanced centrally; Joselu was a late sub, not a starter.
    slots: [
      GK('Thibaut Courtois'),
      { position: 'RB', name: 'Daniel Carvajal', x: 84, y: 70 },
      { position: 'CB', name: 'Antonio Rudiger', x: 62, y: 74 },
      { position: 'CB', name: 'Nacho', x: 38, y: 74 },
      { position: 'LB', name: 'Ferland Mendy', x: 16, y: 70 },
      { position: 'CDM', name: 'Eduardo Camavinga', x: 50, y: 58 },
      { position: 'CM', name: 'Federico Valverde', x: 68, y: 50 },
      { position: 'CM', name: 'Toni Kroos', x: 32, y: 50 },
      { position: 'CAM', name: 'Jude Bellingham', x: 50, y: 32 },
      { position: 'ST', name: 'Vinicius Junior', x: 40, y: 18 },
      { position: 'ST', name: 'Rodrygo', x: 60, y: 18 },
    ],
    blankCandidates: [
      { name: 'Eduardo Camavinga', slotIndex: 5, nationality: 'France', clubAtTime: 'Real Madrid' },
      { name: 'Nacho', slotIndex: 3, nationality: 'Spain', clubAtTime: 'Real Madrid', aliases: ['Nacho Fernández'] },
      { name: 'Rodrygo', slotIndex: 10, nationality: 'Brazil', clubAtTime: 'Real Madrid' },
    ],
    source: 'Wikipedia + Sky Sports + Managing Madrid confirmed-lineups (Camavinga in for Tchouameni) + CBS/NBC Sports, unanimous.',
  },

  // 14. 2010 Champions League Final - Inter Milan 2-0 Bayern Munich
  {
    id: 'cl-2010-final-inter',
    dateLabel: '2010 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2010-05-22',
    team: 'Inter Milan',
    opponent: 'Bayern Munich',
    scoreLine: 'Bayern Munich 0-2 Inter Milan',
    venue: 'Santiago Bernabeu, Madrid',
    formationLabel: '4-2-3-1',
    // Thiago Motta was suspended and unavailable entirely; Zanetti (not Motta) played midfield alongside Cambiasso, with Chivu covering at LB.
    slots: [
      GK('Julio Cesar'),
      { position: 'RB', name: 'Maicon', x: 84, y: 70 },
      { position: 'CB', name: 'Walter Samuel', x: 62, y: 74 },
      { position: 'CB', name: 'Lucio', x: 38, y: 74 },
      { position: 'LB', name: 'Cristian Chivu', x: 16, y: 70 },
      { position: 'CM', name: 'Javier Zanetti', x: 62, y: 54 },
      { position: 'CM', name: 'Esteban Cambiasso', x: 38, y: 54 },
      { position: 'CAM', name: 'Wesley Sneijder', x: 50, y: 36 },
      { position: 'RW', name: 'Samuel Eto\'o', x: 80, y: 24 },
      { position: 'LW', name: 'Goran Pandev', x: 20, y: 24 },
      { position: 'ST', name: 'Diego Milito', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Cristian Chivu', slotIndex: 4, nationality: 'Romania', clubAtTime: 'Inter Milan' },
      { name: 'Goran Pandev', slotIndex: 9, nationality: 'North Macedonia', clubAtTime: 'Inter Milan' },
      { name: 'Walter Samuel', slotIndex: 2, nationality: 'Argentina', clubAtTime: 'Inter Milan' },
    ],
    source: 'Wikipedia (confirms Motta suspension) + Sky Sports + Sportskeeda tactical retrospective, unanimous.',
  },

  // 15. 2006 World Cup Final - Italy 1-1 France (Italy won on pens)
  {
    id: 'wc-2006-final-italy',
    dateLabel: '2006 World Cup Final',
    competition: 'FIFA World Cup',
    matchDate: '2006-07-09',
    team: 'Italy',
    opponent: 'France',
    scoreLine: 'Italy 1-1 France, AET (Italy won 5-3 on penalties)',
    venue: 'Olympiastadion, Berlin',
    formationLabel: '4-4-2',
    // Del Piero did not start (86th-min sub) - a common misremembering trap.
    slots: [
      GK('Gianluigi Buffon'),
      { position: 'RB', name: 'Gianluca Zambrotta', x: 84, y: 70 },
      { position: 'CB', name: 'Fabio Cannavaro', x: 62, y: 74 },
      { position: 'CB', name: 'Marco Materazzi', x: 38, y: 74 },
      { position: 'LB', name: 'Fabio Grosso', x: 16, y: 70 },
      { position: 'RM', name: 'Mauro Camoranesi', x: 82, y: 48 },
      { position: 'CM', name: 'Gennaro Gattuso', x: 60, y: 52 },
      { position: 'CM', name: 'Andrea Pirlo', x: 40, y: 52 },
      { position: 'LM', name: 'Simone Perrotta', x: 18, y: 48 },
      { position: 'CAM', name: 'Francesco Totti', x: 50, y: 32 },
      { position: 'ST', name: 'Luca Toni', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Marco Materazzi', slotIndex: 3, nationality: 'Italy', clubAtTime: 'Inter Milan' },
      { name: 'Simone Perrotta', slotIndex: 8, nationality: 'Italy', clubAtTime: 'AS Roma' },
      { name: 'Mauro Camoranesi', slotIndex: 5, nationality: 'Italy', clubAtTime: 'Juventus' },
    ],
    source: 'Wikipedia infobox + worldfootball.net lineup, agree exactly on all 11 names, subs match.',
  },

  // 16. 2006 World Cup Semifinal - Germany 0-2 Italy (identical Italy XI to the Final)
  {
    id: 'wc-2006-semi-italy',
    dateLabel: '2006 World Cup Semifinal',
    competition: 'FIFA World Cup',
    matchDate: '2006-07-04',
    team: 'Italy',
    opponent: 'Germany',
    scoreLine: 'Germany 0-2 Italy, AET',
    venue: 'Signal Iduna Park, Dortmund',
    formationLabel: '4-4-2',
    slots: [
      GK('Gianluigi Buffon'),
      { position: 'RB', name: 'Gianluca Zambrotta', x: 84, y: 70 },
      { position: 'CB', name: 'Fabio Cannavaro', x: 62, y: 74 },
      { position: 'CB', name: 'Marco Materazzi', x: 38, y: 74 },
      { position: 'LB', name: 'Fabio Grosso', x: 16, y: 70 },
      { position: 'RM', name: 'Mauro Camoranesi', x: 82, y: 48 },
      { position: 'CM', name: 'Gennaro Gattuso', x: 60, y: 52 },
      { position: 'CM', name: 'Andrea Pirlo', x: 40, y: 52 },
      { position: 'LM', name: 'Simone Perrotta', x: 18, y: 48 },
      { position: 'CAM', name: 'Francesco Totti', x: 50, y: 32 },
      { position: 'ST', name: 'Luca Toni', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Fabio Grosso', slotIndex: 4, nationality: 'Italy', clubAtTime: 'Palermo' },
      { name: 'Gennaro Gattuso', slotIndex: 6, nationality: 'Italy', clubAtTime: 'AC Milan' },
      { name: 'Luca Toni', slotIndex: 10, nationality: 'Italy', clubAtTime: 'Fiorentina' },
    ],
    source: 'worldfootball.net lineup page + Wikipedia knockout-stage infobox + Sky Sports lineup page, all agree.',
  },

  // 17. 2010 World Cup Final - Spain 1-0 Netherlands (AET)
  {
    id: 'wc-2010-final-spain',
    dateLabel: '2010 World Cup Final',
    competition: 'FIFA World Cup',
    matchDate: '2010-07-11',
    team: 'Spain',
    opponent: 'Netherlands',
    scoreLine: 'Netherlands 0-1 Spain, AET',
    venue: 'Soccer City, Johannesburg',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Iker Casillas'),
      { position: 'RB', name: 'Sergio Ramos', x: 84, y: 70 },
      { position: 'CB', name: 'Gerard Pique', x: 62, y: 74 },
      { position: 'CB', name: 'Carles Puyol', x: 38, y: 74 },
      { position: 'LB', name: 'Joan Capdevila', x: 16, y: 70 },
      { position: 'CDM', name: 'Sergio Busquets', x: 62, y: 58 },
      { position: 'CDM', name: 'Xabi Alonso', x: 38, y: 58 },
      { position: 'CM', name: 'Xavi', x: 50, y: 40 },
      { position: 'RW', name: 'Andres Iniesta', x: 80, y: 26 },
      { position: 'LW', name: 'Pedro', x: 20, y: 26 },
      { position: 'CF', name: 'David Villa', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Joan Capdevila', slotIndex: 4, nationality: 'Spain', clubAtTime: 'Villarreal' },
      { name: 'Carles Puyol', slotIndex: 3, nationality: 'Spain', clubAtTime: 'Barcelona' },
      { name: 'Pedro', slotIndex: 9, nationality: 'Spain', clubAtTime: 'Barcelona' },
    ],
    source: 'Wikipedia infobox + Sky Sports lineup page, full agreement on all 11 names and numbers.',
  },

  // 18. 2014 World Cup Final - Germany 1-0 Argentina (AET)
  {
    id: 'wc-2014-final-germany',
    dateLabel: '2014 World Cup Final',
    competition: 'FIFA World Cup',
    matchDate: '2014-07-13',
    team: 'Germany',
    opponent: 'Argentina',
    scoreLine: 'Germany 1-0 Argentina, AET',
    venue: 'Maracana, Rio de Janeiro',
    formationLabel: '4-2-3-1',
    // Kramer started (for the injured Khedira) and was forced off ~31' with concussion; Klose started at striker; Gotze was NOT a starter (88th-min sub who scored the winner) - a common misremembering trap.
    slots: [
      GK('Manuel Neuer'),
      { position: 'RB', name: 'Philipp Lahm', x: 84, y: 70 },
      { position: 'CB', name: 'Jerome Boateng', x: 62, y: 74 },
      { position: 'CB', name: 'Mats Hummels', x: 38, y: 74 },
      { position: 'LB', name: 'Benedikt Howedes', x: 16, y: 70 },
      { position: 'CDM', name: 'Bastian Schweinsteiger', x: 62, y: 56 },
      { position: 'CM', name: 'Christoph Kramer', x: 38, y: 56 },
      { position: 'CAM', name: 'Toni Kroos', x: 50, y: 38 },
      { position: 'RW', name: 'Thomas Muller', x: 80, y: 24 },
      { position: 'LW', name: 'Mesut Ozil', x: 20, y: 24 },
      { position: 'ST', name: 'Miroslav Klose', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Benedikt Howedes', slotIndex: 4, nationality: 'Germany', clubAtTime: 'Schalke 04' },
      { name: 'Bastian Schweinsteiger', slotIndex: 5, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
      { name: 'Miroslav Klose', slotIndex: 10, nationality: 'Germany', clubAtTime: 'Lazio' },
    ],
    source: 'FIFA World Cup match 300186501 and ESPN game 383239. Kramer started against Argentina. See missingXiVerified2026-10/shard-1.json.',
  },

  // 19. 2014 World Cup Semifinal - Brazil 1-7 Germany
  {
    id: 'wc-2014-semi-germany',
    dateLabel: '2014 World Cup Semifinal',
    competition: 'FIFA World Cup',
    matchDate: '2014-07-08',
    team: 'Germany',
    opponent: 'Brazil',
    scoreLine: 'Brazil 1-7 Germany',
    venue: 'Estadio Mineirao, Belo Horizonte',
    formationLabel: '4-2-3-1',
    // Khedira started against Brazil. Kramer replaced him for the final five days later.
    slots: [
      GK('Manuel Neuer'),
      { position: 'RB', name: 'Philipp Lahm', x: 84, y: 70 },
      { position: 'CB', name: 'Jerome Boateng', x: 62, y: 74 },
      { position: 'CB', name: 'Mats Hummels', x: 38, y: 74 },
      { position: 'LB', name: 'Benedikt Howedes', x: 16, y: 70 },
      { position: 'CDM', name: 'Bastian Schweinsteiger', x: 62, y: 56 },
      { position: 'CM', name: 'Sami Khedira', x: 38, y: 56 },
      { position: 'CAM', name: 'Toni Kroos', x: 50, y: 38 },
      { position: 'RW', name: 'Thomas Muller', x: 80, y: 24 },
      { position: 'LW', name: 'Mesut Ozil', x: 20, y: 24 },
      { position: 'ST', name: 'Miroslav Klose', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Sami Khedira', slotIndex: 6, nationality: 'Germany', clubAtTime: 'Real Madrid' },
      { name: 'Mats Hummels', slotIndex: 3, nationality: 'Germany', clubAtTime: 'Borussia Dortmund' },
      { name: 'Toni Kroos', slotIndex: 7, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
    ],
    source: 'FIFA World Cup match 300186474 and ESPN game 383242. Khedira started against Brazil. See missingXiVerified2026-10/shard-1.json.',
  },

  // 20. 2018 World Cup Final - France 4-2 Croatia
  {
    id: 'wc-2018-final-france',
    dateLabel: '2018 World Cup Final',
    competition: 'FIFA World Cup',
    matchDate: '2018-07-15',
    team: 'France',
    opponent: 'Croatia',
    scoreLine: 'France 4-2 Croatia',
    venue: 'Luzhniki Stadium, Moscow',
    formationLabel: '4-4-2',
    // Matuidi (a natural central midfielder) played left wing this match specifically, tracking Croatia's right back - verified, not an error.
    slots: [
      GK('Hugo Lloris'),
      { position: 'RB', name: 'Benjamin Pavard', x: 84, y: 70 },
      { position: 'CB', name: 'Raphael Varane', x: 62, y: 74 },
      { position: 'CB', name: 'Samuel Umtiti', x: 38, y: 74 },
      { position: 'LB', name: 'Lucas Hernandez', x: 16, y: 70 },
      { position: 'RW', name: 'Kylian Mbappe', x: 82, y: 30 },
      { position: 'CM', name: 'N\'Golo Kante', x: 60, y: 52 },
      { position: 'CM', name: 'Paul Pogba', x: 40, y: 52 },
      { position: 'LW', name: 'Blaise Matuidi', x: 18, y: 30 },
      { position: 'CAM', name: 'Antoine Griezmann', x: 50, y: 34 },
      { position: 'CF', name: 'Olivier Giroud', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Benjamin Pavard', slotIndex: 1, nationality: 'France', clubAtTime: 'VfB Stuttgart' },
      { name: 'Samuel Umtiti', slotIndex: 3, nationality: 'France', clubAtTime: 'Barcelona' },
      { name: 'Blaise Matuidi', slotIndex: 8, nationality: 'France', clubAtTime: 'Juventus' },
    ],
    source: 'Wikipedia infobox + explicit prose confirming 4-4-2 + Sky Sports lineup page + Managing Madrid pre-match report.',
  },

  // 21. 2022 World Cup Final - Argentina 3-3 France (Argentina won on pens)
  {
    id: 'wc-2022-final-argentina',
    dateLabel: '2022 World Cup Final',
    competition: 'FIFA World Cup',
    matchDate: '2022-12-18',
    team: 'Argentina',
    opponent: 'France',
    scoreLine: 'Argentina 3-3 France, AET (Argentina won 4-2 on penalties)',
    venue: 'Lusail Stadium, Lusail',
    formationLabel: '4-3-3',
    slots: [
      GK('Emiliano Martinez'),
      { position: 'RB', name: 'Nahuel Molina', x: 84, y: 70 },
      { position: 'CB', name: 'Cristian Romero', x: 62, y: 74 },
      { position: 'CB', name: 'Nicolas Otamendi', x: 38, y: 74 },
      { position: 'LB', name: 'Nicolas Tagliafico', x: 16, y: 70 },
      { position: 'CDM', name: 'Enzo Fernández', x: 50, y: 58 },
      { position: 'CM', name: 'Alexis Mac Allister', x: 68, y: 50 },
      { position: 'CM', name: 'Rodrigo De Paul', x: 32, y: 50 },
      { position: 'RW', name: 'Lionel Messi', x: 80, y: 24 },
      { position: 'CF', name: 'Julián Alvarez', x: 50, y: 18 },
      { position: 'LW', name: 'Angel Di Maria', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Nicolas Tagliafico', slotIndex: 4, nationality: 'Argentina', clubAtTime: 'Lyon' },
      { name: 'Alexis Mac Allister', slotIndex: 6, nationality: 'Argentina', clubAtTime: 'Brighton' },
      { name: 'Nahuel Molina', slotIndex: 1, nationality: 'Argentina', clubAtTime: 'Atletico Madrid' },
    ],
    source: 'Wikipedia infobox, cross-checked against the tournament squads article for number-to-name mapping.',
  },

  // 22. 2022 World Cup Semifinal - Argentina 3-0 Croatia
  {
    id: 'wc-2022-semi-argentina',
    dateLabel: '2022 World Cup Semifinal',
    competition: 'FIFA World Cup',
    matchDate: '2022-12-13',
    team: 'Argentina',
    opponent: 'Croatia',
    scoreLine: 'Argentina 3-0 Croatia',
    venue: 'Lusail Stadium, Lusail',
    formationLabel: '4-4-2',
    // Different shape and personnel from the Final: Di Maria did NOT start here (Paredes did); Messi played as a striker, not a winger, in this match specifically.
    slots: [
      GK('Emiliano Martinez'),
      { position: 'RB', name: 'Nahuel Molina', x: 84, y: 70 },
      { position: 'CB', name: 'Cristian Romero', x: 62, y: 74 },
      { position: 'CB', name: 'Nicolas Otamendi', x: 38, y: 74 },
      { position: 'LB', name: 'Nicolas Tagliafico', x: 16, y: 70 },
      { position: 'RM', name: 'Rodrigo De Paul', x: 82, y: 48 },
      { position: 'CM', name: 'Leandro Paredes', x: 60, y: 52 },
      { position: 'CM', name: 'Enzo Fernández', x: 40, y: 52 },
      { position: 'LM', name: 'Alexis Mac Allister', x: 18, y: 48 },
      { position: 'ST', name: 'Lionel Messi', x: 60, y: 16 },
      { position: 'ST', name: 'Julián Alvarez', x: 40, y: 16 },
    ],
    blankCandidates: [
      { name: 'Leandro Paredes', slotIndex: 6, nationality: 'Argentina', clubAtTime: 'Juventus' },
      { name: 'Enzo Fernández', slotIndex: 7, nationality: 'Argentina', clubAtTime: 'Benfica' },
      { name: 'Julián Alvarez', slotIndex: 10, nationality: 'Argentina', clubAtTime: 'Manchester City' },
    ],
    source: 'Wikipedia knockout-stage infobox, cross-checked vs tactical analysis naming the Paredes-for-Di Maria swap.',
  },

  // 23. 2010 World Cup Semifinal - Uruguay 2-3 Netherlands
  {
    id: 'wc-2010-semi-netherlands',
    dateLabel: '2010 World Cup Semifinal',
    competition: 'FIFA World Cup',
    matchDate: '2010-07-06',
    team: 'Netherlands',
    opponent: 'Uruguay',
    scoreLine: 'Uruguay 2-3 Netherlands',
    venue: 'Cape Town Stadium, Cape Town',
    formationLabel: '4-2-3-1',
    // Van der Wiel and Nigel de Jong were both suspended; Boulahrouz (RB) and de Zeeuw (CM) started in their place - a real, verified reshuffle.
    slots: [
      GK('Maarten Stekelenburg'),
      { position: 'RB', name: 'Khalid Boulahrouz', x: 84, y: 70 },
      { position: 'CB', name: 'John Heitinga', x: 62, y: 74 },
      { position: 'CB', name: 'Joris Mathijsen', x: 38, y: 74 },
      { position: 'LB', name: 'Giovanni van Bronckhorst', x: 16, y: 70 },
      { position: 'CM', name: 'Mark van Bommel', x: 62, y: 56 },
      { position: 'CM', name: 'Demy de Zeeuw', x: 38, y: 56 },
      { position: 'RW', name: 'Arjen Robben', x: 80, y: 32 },
      { position: 'CAM', name: 'Wesley Sneijder', x: 50, y: 34 },
      { position: 'LW', name: 'Dirk Kuyt', x: 20, y: 32 },
      { position: 'CF', name: 'Robin van Persie', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Khalid Boulahrouz', slotIndex: 1, nationality: 'Netherlands', clubAtTime: 'Stuttgart' },
      { name: 'Demy de Zeeuw', slotIndex: 6, nationality: 'Netherlands', clubAtTime: 'Ajax' },
      { name: 'Joris Mathijsen', slotIndex: 3, nationality: 'Netherlands', clubAtTime: 'Hamburger SV' },
    ],
    source: 'Sky Sports + Wikipedia, confirm Boulahrouz/de Zeeuw starting in place of the suspended van der Wiel/de Jong.',
  },

  // NOTE: a curated 1994 World Cup Final (Brazil vs Italy) lineup was
  // researched and initially drafted here, but was REMOVED after SQL
  // verification (2026-07-03) found none of its candidate blanks are usable:
  // "Aldair", "Bebeto" and "Mazinho" exist in player_market_values only as
  // name collisions with unrelated modern players (2012-2026 rows, unrelated
  // clubs), not the 1994 legends; "Zinho", "Dunga", "Branco", "Marcio
  // Santos", "Mauro Silva" and "Romario" have zero rows at all (all retired
  // before the table's 2004+ coverage begins). Per the file's v1 constraint
  // (every blank candidate must be a real, verifiable row in
  // player_market_values), this lineup could not ship a single valid blank
  // and was dropped entirely rather than risk a factually wrong or
  // unguessable puzzle. Do not re-add 1990s World Cup content without first
  // re-running this same per-candidate SQL check.

  // 25. 2021 Euros Final (Euro 2020) - Italy 1-1 England (Italy won on pens)
  {
    id: 'euro-2021-final-italy',
    dateLabel: '2021 Euros Final',
    competition: 'UEFA European Championship',
    matchDate: '2021-07-11',
    team: 'Italy',
    opponent: 'England',
    scoreLine: 'Italy 1-1 England, AET (Italy won 3-2 on penalties)',
    venue: 'Wembley Stadium, London',
    formationLabel: '4-3-3',
    slots: [
      GK('Gianluigi Donnarumma'),
      { position: 'RB', name: 'Giovanni Di Lorenzo', x: 84, y: 70 },
      { position: 'CB', name: 'Leonardo Bonucci', x: 62, y: 74 },
      { position: 'CB', name: 'Giorgio Chiellini', x: 38, y: 74 },
      { position: 'LB', name: 'Emerson', x: 16, y: 70 },
      { position: 'CDM', name: 'Jorginho', x: 50, y: 58 },
      { position: 'CM', name: 'Nicolò Barella', x: 68, y: 50 },
      { position: 'CM', name: 'Marco Verratti', x: 32, y: 50 },
      { position: 'RW', name: 'Federico Chiesa', x: 80, y: 24 },
      { position: 'CF', name: 'Ciro Immobile', x: 50, y: 18 },
      { position: 'LW', name: 'Lorenzo Insigne', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Emerson', slotIndex: 4, nationality: 'Italy', clubAtTime: 'Chelsea' },
      { name: 'Giovanni Di Lorenzo', slotIndex: 1, nationality: 'Italy', clubAtTime: 'Napoli' },
      { name: 'Nicolò Barella', slotIndex: 6, nationality: 'Italy', clubAtTime: 'Inter Milan' },
    ],
    source: 'Wikipedia lineup diagram + Football Italia matchday XI + tactical analysis confirming Jorginho as sole pivot.',
  },

  // 26. 2024 Euros Final - Spain 2-1 England
  {
    id: 'euro-2024-final-spain',
    dateLabel: '2024 Euros Final',
    competition: 'UEFA European Championship',
    matchDate: '2024-07-14',
    team: 'Spain',
    opponent: 'England',
    scoreLine: 'Spain 2-1 England',
    venue: 'Olympiastadion, Berlin',
    formationLabel: '4-3-3',
    slots: [
      GK('Unai Simon'),
      { position: 'RB', name: 'Daniel Carvajal', x: 84, y: 70 },
      { position: 'CB', name: 'Robin Le Normand', x: 62, y: 74 },
      { position: 'CB', name: 'Aymeric Laporte', x: 38, y: 74 },
      { position: 'LB', name: 'Marc Cucurella', x: 16, y: 70 },
      { position: 'CM', name: 'Rodri', x: 62, y: 54 },
      { position: 'CM', name: 'Fabián Ruiz', x: 38, y: 54 },
      { position: 'CM', name: 'Dani Olmo', x: 50, y: 38 },
      { position: 'RW', name: 'Lamine Yamal', x: 80, y: 24 },
      { position: 'ST', name: 'Alvaro Morata', x: 50, y: 16 },
      { position: 'LW', name: 'Nico Williams', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Robin Le Normand', slotIndex: 2, nationality: 'Spain', clubAtTime: 'Real Sociedad' },
      { name: 'Marc Cucurella', slotIndex: 4, nationality: 'Spain', clubAtTime: 'Chelsea' },
      { name: 'Fabián Ruiz', slotIndex: 6, nationality: 'Spain', clubAtTime: 'Paris Saint-Germain' },
    ],
    source: 'UEFA official tactical lineups PDF + Wikipedia + ESPN + Sky Sports, 5+ sources unanimous on names and numbers.',
  },

  // 27. 2010-11 Premier League: "El Clasico" 2018 substituted here is a separate entry below; this is the 2011-12 title decider.
  {
    id: 'epl-2012-title-city',
    dateLabel: '2011-12 Premier League Title Decider',
    competition: 'Premier League',
    matchDate: '2012-05-13',
    team: 'Manchester City',
    opponent: 'Queens Park Rangers',
    scoreLine: 'Manchester City 3-2 QPR',
    venue: 'Etihad Stadium, Manchester',
    formationLabel: '4-4-1-1',
    // Dzeko and Balotelli, both matchwinners in the famous injury-time comeback, were SUBSTITUTES, not starters - a well-documented trap.
    slots: [
      GK('Joe Hart'),
      { position: 'RB', name: 'Pablo Zabaleta', x: 84, y: 70 },
      { position: 'CB', name: 'Vincent Kompany', x: 62, y: 74 },
      { position: 'CB', name: 'Joleon Lescott', x: 38, y: 74 },
      { position: 'LB', name: 'Gaël Clichy', x: 16, y: 70 },
      { position: 'RM', name: 'Samir Nasri', x: 82, y: 48 },
      { position: 'CM', name: 'Yaya Toure', x: 60, y: 52 },
      { position: 'CM', name: 'Gareth Barry', x: 40, y: 52 },
      { position: 'LM', name: 'David Silva', x: 18, y: 48 },
      { position: 'CF', name: 'Carlos Tevez', x: 50, y: 30 },
      { position: 'ST', name: 'Sergio Aguero', x: 50, y: 14 },
    ],
    blankCandidates: [
      { name: 'Joleon Lescott', slotIndex: 3, nationality: 'England', clubAtTime: 'Manchester City' },
      { name: 'Samir Nasri', slotIndex: 5, nationality: 'France', clubAtTime: 'Manchester City' },
      { name: 'Gaël Clichy', slotIndex: 4, nationality: 'France', clubAtTime: 'Manchester City' },
    ],
    source: 'Wikipedia dedicated match article (position-coded table) + Sky Sports numbered lineup + Opta Analyst retrospective.',
  },

  // 28. 2015-16 Premier League: Leicester City's title-race-defining win at Man City
  {
    id: 'epl-2016-leicester',
    dateLabel: '2015-16 Premier League Title Run',
    competition: 'Premier League',
    matchDate: '2016-02-06',
    team: 'Leicester City',
    opponent: 'Manchester City',
    scoreLine: 'Manchester City 1-3 Leicester City',
    venue: 'Etihad Stadium, Manchester',
    formationLabel: '4-4-2',
    slots: [
      GK('Kasper Schmeichel'),
      { position: 'RB', name: 'Danny Simpson', x: 84, y: 70 },
      { position: 'CB', name: 'Wes Morgan', x: 62, y: 74 },
      { position: 'CB', name: 'Robert Huth', x: 38, y: 74 },
      { position: 'LB', name: 'Christian Fuchs', x: 16, y: 70 },
      { position: 'RM', name: 'Riyad Mahrez', x: 82, y: 48 },
      { position: 'CM', name: 'Danny Drinkwater', x: 60, y: 52 },
      { position: 'CM', name: 'N\'Golo Kante', x: 40, y: 52 },
      { position: 'LM', name: 'Marc Albrighton', x: 18, y: 48 },
      { position: 'ST', name: 'Jamie Vardy', x: 60, y: 18 },
      { position: 'ST', name: 'Shinji Okazaki', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Christian Fuchs', slotIndex: 4, nationality: 'Austria', clubAtTime: 'Leicester City' },
      { name: 'Marc Albrighton', slotIndex: 8, nationality: 'England', clubAtTime: 'Leicester City' },
      { name: 'Danny Drinkwater', slotIndex: 6, nationality: 'England', clubAtTime: 'Leicester City' },
    ],
    source: 'Sky Sports match-centre lineup + ESPN match report narrative, both independently confirm every position.',
  },

  // 29. 2018-19 El Clasico - Barcelona 5-1 Real Madrid (Messi did NOT play, injured)
  {
    id: 'laliga-2018-clasico-barca',
    dateLabel: '2018 El Clasico',
    competition: 'La Liga',
    matchDate: '2018-10-28',
    team: 'Barcelona',
    opponent: 'Real Madrid',
    scoreLine: 'Barcelona 5-1 Real Madrid',
    venue: 'Camp Nou, Barcelona',
    formationLabel: '4-3-3',
    // Messi was injured (fractured radial bone the week before) and did not even make the bench - the first Clasico since 2007 without Messi or Ronaldo.
    slots: [
      GK('Marc-Andre ter Stegen'),
      { position: 'RB', name: 'Sergi Roberto', x: 84, y: 70 },
      { position: 'CB', name: 'Gerard Pique', x: 62, y: 74 },
      { position: 'CB', name: 'Clément Lenglet', x: 38, y: 74 },
      { position: 'LB', name: 'Jordi Alba', x: 16, y: 70 },
      { position: 'CM', name: 'Sergio Busquets', x: 62, y: 54 },
      { position: 'CM', name: 'Ivan Rakitic', x: 38, y: 54 },
      { position: 'CM', name: 'Arthur Melo', x: 50, y: 38 },
      { position: 'RW', name: 'Rafinha', x: 80, y: 24 },
      { position: 'ST', name: 'Luis Suarez', x: 50, y: 16 },
      { position: 'LW', name: 'Philippe Coutinho', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Clément Lenglet', slotIndex: 3, nationality: 'France', clubAtTime: 'Barcelona' },
      { name: 'Arthur Melo', slotIndex: 7, nationality: 'Brazil', clubAtTime: 'Barcelona' },
      { name: 'Sergi Roberto', slotIndex: 1, nationality: 'Spain', clubAtTime: 'Barcelona' },
    ],
    source: '6 independent sources agree (Football Espana, FC Barcelona official match database, ESPN, Managing Madrid, Sky Sports).',
  },

  // 30. 2016-17 Premier League: Conte's first back-three start, launching Chelsea's 13-match run
  {
    id: 'epl-2016-chelsea-backthree',
    dateLabel: '2016-17 Premier League Title Run',
    competition: 'Premier League',
    matchDate: '2016-10-01',
    team: 'Chelsea',
    opponent: 'Hull City',
    scoreLine: 'Hull City 0-2 Chelsea',
    venue: 'KCOM Stadium, Hull',
    formationLabel: '3-4-3',
    slots: [
      GK('Thibaut Courtois'),
      { position: 'CB', name: 'Cesar Azpilicueta', x: 68, y: 76 },
      { position: 'CB', name: 'David Luiz', x: 50, y: 78 },
      { position: 'CB', name: 'Gary Cahill', x: 32, y: 76 },
      { position: 'RWB', name: 'Victor Moses', x: 86, y: 52 },
      { position: 'CM', name: 'N\'Golo Kante', x: 62, y: 56 },
      { position: 'CM', name: 'Nemanja Matić', x: 38, y: 56 },
      { position: 'LWB', name: 'Marcos Alonso', x: 14, y: 52 },
      { position: 'RW', name: 'Willian', x: 68, y: 26 },
      { position: 'LW', name: 'Eden Hazard', x: 32, y: 26 },
      { position: 'ST', name: 'Diego Costa', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Victor Moses', slotIndex: 4, nationality: 'Nigeria', clubAtTime: 'Chelsea' },
      { name: 'Marcos Alonso', slotIndex: 7, nationality: 'Spain', clubAtTime: 'Chelsea' },
      { name: 'Nemanja Matić', slotIndex: 6, nationality: 'Serbia', clubAtTime: 'Chelsea' },
    ],
    source: 'ESPN match centre + Sky Sports lineups + Chelsea Supporters Group match summary, all agree.',
  },

  // 31. 2003-04 Arsenal Invincibles - title-clinching north London derby
  {
    id: 'epl-2004-arsenal-invincibles',
    dateLabel: '2003-04 Arsenal Invincibles',
    competition: 'Premier League',
    matchDate: '2004-04-25',
    team: 'Arsenal',
    opponent: 'Tottenham Hotspur',
    scoreLine: 'Tottenham Hotspur 2-2 Arsenal (title clinched)',
    venue: 'White Hart Lane, London',
    formationLabel: '4-4-2',
    // Ray Parlour (not Freddie Ljungberg, who was not even in the squad) played right midfield this match - verified via Arsenal's own retrospective.
    slots: [
      GK('Jens Lehmann'),
      { position: 'RB', name: 'Lauren', x: 84, y: 70 },
      { position: 'CB', name: 'Kolo Touré', x: 62, y: 74 },
      { position: 'CB', name: 'Sol Campbell', x: 38, y: 74 },
      { position: 'LB', name: 'Ashley Cole', x: 16, y: 70 },
      { position: 'RM', name: 'Ray Parlour', x: 82, y: 48 },
      { position: 'CM', name: 'Gilberto Silva', x: 60, y: 52 },
      { position: 'CM', name: 'Patrick Vieira', x: 40, y: 52 },
      { position: 'LM', name: 'Robert Pires', x: 18, y: 48 },
      { position: 'ST', name: 'Dennis Bergkamp', x: 60, y: 18 },
      { position: 'ST', name: 'Thierry Henry', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Kolo Touré', slotIndex: 2, nationality: "Cote d'Ivoire", clubAtTime: 'Arsenal' },
      { name: 'Ray Parlour', slotIndex: 5, nationality: 'England', clubAtTime: 'Arsenal' },
      { name: 'Gilberto Silva', slotIndex: 6, nationality: 'Brazil', clubAtTime: 'Arsenal' },
    ],
    source: '11v11.com + Transfermarkt + Arsenal.com official retrospective + Sky Sports lineup archive, unanimous.',
  },

  // 32. 1999 Champions League Final - Manchester United 2-1 Bayern Munich (Camp Nou comeback)
  {
    id: 'cl-1999-final-manutd',
    dateLabel: '1999 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '1999-05-26',
    team: 'Manchester United',
    opponent: 'Bayern Munich',
    scoreLine: 'Manchester United 2-1 Bayern Munich',
    venue: 'Camp Nou, Barcelona',
    formationLabel: '4-4-2',
    // Keane and Scholes were both suspended; Giggs played right midfield with Blomqvist on the left, in an XI reshuffled specifically for their absence.
    slots: [
      GK('Peter Schmeichel'),
      { position: 'RB', name: 'Gary Neville', x: 84, y: 70 },
      { position: 'CB', name: 'Jaap Stam', x: 62, y: 74 },
      { position: 'CB', name: 'Ronny Johnsen', x: 38, y: 74 },
      { position: 'LB', name: 'Denis Irwin', x: 16, y: 70 },
      { position: 'RM', name: 'Ryan Giggs', x: 82, y: 48 },
      { position: 'CM', name: 'Nicky Butt', x: 60, y: 52 },
      { position: 'CM', name: 'David Beckham', x: 40, y: 52 },
      { position: 'LM', name: 'Jesper Blomqvist', x: 18, y: 48 },
      { position: 'ST', name: 'Andy Cole', x: 60, y: 18 },
      { position: 'ST', name: 'Dwight Yorke', x: 40, y: 18 },
    ],
    // Ronny Johnsen and Jesper Blomqvist have zero rows in player_market_values
    // (verified via SQL 2026-07-03; both retired before the table's 2004+
    // coverage begins), so neither is usable as a blank candidate despite
    // starting this match. They remain shown correctly on the pitch;
    // confirmed rows (Neville, Stam, Giggs) are used as blank candidates.
    blankCandidates: [
      { name: 'Gary Neville', slotIndex: 1, nationality: 'England', clubAtTime: 'Manchester United' },
      { name: 'Jaap Stam', slotIndex: 2, nationality: 'Netherlands', clubAtTime: 'Manchester United' },
      { name: 'Ryan Giggs', slotIndex: 5, nationality: 'Wales', clubAtTime: 'Manchester United' },
    ],
    source: 'Wikipedia dedicated match article + mufcinfo.com archival grid + manutd.com official retrospective, unanimous.',
  },

  // 33. 2019-20 Champions League Quarterfinal - Barcelona 2-8 Bayern Munich
  {
    id: 'cl-2020-qf-bayern',
    dateLabel: '2019-20 Champions League Quarterfinal',
    competition: 'UEFA Champions League',
    matchDate: '2020-08-14',
    team: 'Bayern Munich',
    opponent: 'Barcelona',
    scoreLine: 'Barcelona 2-8 Bayern Munich',
    venue: 'Estadio da Luz, Lisbon',
    formationLabel: '4-2-3-1',
    // Kimmich played RB, not CM; Perisic (not Coman) started on the left and scored.
    slots: [
      GK('Manuel Neuer'),
      { position: 'RB', name: 'Joshua Kimmich', x: 84, y: 70 },
      { position: 'CB', name: 'Jerome Boateng', x: 62, y: 74 },
      { position: 'CB', name: 'David Alaba', x: 38, y: 74 },
      { position: 'LB', name: 'Alphonso Davies', x: 16, y: 70 },
      { position: 'CDM', name: 'Leon Goretzka', x: 62, y: 56 },
      { position: 'CDM', name: 'Thiago Alcántara', x: 38, y: 56 },
      { position: 'RW', name: 'Serge Gnabry', x: 80, y: 34 },
      { position: 'CAM', name: 'Thomas Muller', x: 50, y: 34 },
      { position: 'LW', name: 'Ivan Perišić', x: 20, y: 34 },
      { position: 'ST', name: 'Robert Lewandowski', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Ivan Perišić', slotIndex: 9, nationality: 'Croatia', clubAtTime: 'Bayern Munich (loan)' },
      { name: 'Alphonso Davies', slotIndex: 4, nationality: 'Canada', clubAtTime: 'Bayern Munich' },
      { name: 'Thiago Alcántara', slotIndex: 6, nationality: 'Spain', clubAtTime: 'Bayern Munich' },
    ],
    source: 'worldfootball.net formation grid + Sports Mole lineup table + Wikipedia (citing UEFA official tactical PDF), unanimous.',
  },

  // 34. 2012-13 Champions League Final - Bayern Munich 2-1 Borussia Dortmund
  {
    id: 'cl-2013-final-bayern',
    dateLabel: '2013 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2013-05-25',
    team: 'Bayern Munich',
    opponent: 'Borussia Dortmund',
    scoreLine: 'Bayern Munich 2-1 Borussia Dortmund',
    venue: 'Wembley Stadium, London',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Manuel Neuer'),
      { position: 'RB', name: 'Philipp Lahm', x: 84, y: 70 },
      { position: 'CB', name: 'Jerome Boateng', x: 62, y: 74 },
      { position: 'CB', name: 'Dante', x: 38, y: 74 },
      { position: 'LB', name: 'David Alaba', x: 16, y: 70 },
      { position: 'CDM', name: 'Bastian Schweinsteiger', x: 62, y: 56 },
      { position: 'CDM', name: 'Javi Martinez', x: 38, y: 56 },
      { position: 'LW', name: 'Franck Ribery', x: 20, y: 34 },
      { position: 'CAM', name: 'Thomas Muller', x: 50, y: 34 },
      { position: 'RW', name: 'Arjen Robben', x: 80, y: 34 },
      { position: 'ST', name: 'Mario Mandžukić', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Dante', slotIndex: 3, nationality: 'Brazil', clubAtTime: 'Bayern Munich' },
      { name: 'Mario Mandžukić', slotIndex: 10, nationality: 'Croatia', clubAtTime: 'Bayern Munich' },
      { name: 'Jerome Boateng', slotIndex: 2, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
    ],
    source: 'Wikipedia + Sky Sports + ESPN + UEFA.com + fcbayern.com, all agree with no disagreement.',
  },

  // 35. 2013-14 Premier League - Liverpool 5-1 Arsenal
  {
    id: 'epl-2014-liverpool-arsenal',
    dateLabel: '2013-14 Premier League',
    competition: 'Premier League',
    matchDate: '2014-02-08',
    team: 'Liverpool',
    opponent: 'Arsenal',
    scoreLine: 'Liverpool 5-1 Arsenal',
    venue: 'Anfield, Liverpool',
    formationLabel: '4-3-3',
    slots: [
      GK('Simon Mignolet'),
      { position: 'RB', name: 'Jon Flanagan', x: 84, y: 70 },
      { position: 'CB', name: 'Martin Skrtel', x: 62, y: 74 },
      { position: 'CB', name: 'Kolo Touré', x: 38, y: 74 },
      { position: 'LB', name: 'Aly Cissokho', x: 16, y: 70 },
      { position: 'CDM', name: 'Steven Gerrard', x: 50, y: 58 },
      { position: 'CM', name: 'Jordan Henderson', x: 68, y: 50 },
      { position: 'CM', name: 'Philippe Coutinho', x: 32, y: 50 },
      { position: 'RW', name: 'Luis Suarez', x: 80, y: 26 },
      { position: 'LW', name: 'Raheem Sterling', x: 20, y: 26 },
      { position: 'ST', name: 'Daniel Sturridge', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Jon Flanagan', slotIndex: 1, nationality: 'England', clubAtTime: 'Liverpool' },
      { name: 'Aly Cissokho', slotIndex: 4, nationality: 'France', clubAtTime: 'Liverpool' },
      { name: 'Martin Skrtel', slotIndex: 2, nationality: 'Slovakia', clubAtTime: 'Liverpool' },
    ],
    source: 'lfchistory.net official match archive + BBC/Arsenal.com match report excerpts. Round 1026: formation is 4-3-3 per premierleague.com and ESPN (scripts/data/missingXiVerified2026-10).',
  },

  // 36. 2010 World Cup Group Stage - Switzerland 1-0 Spain (shock upset)
  {
    id: 'wc-2010-group-spain',
    dateLabel: '2010 World Cup Group Stage',
    competition: 'FIFA World Cup',
    matchDate: '2010-06-16',
    team: 'Spain',
    opponent: 'Switzerland',
    scoreLine: 'Switzerland 1-0 Spain',
    venue: 'Moses Mabhida Stadium, Durban',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Iker Casillas'),
      { position: 'RB', name: 'Sergio Ramos', x: 84, y: 70 },
      { position: 'CB', name: 'Gerard Pique', x: 62, y: 74 },
      { position: 'CB', name: 'Carles Puyol', x: 38, y: 74 },
      { position: 'LB', name: 'Joan Capdevila', x: 16, y: 70 },
      { position: 'CDM', name: 'Xabi Alonso', x: 62, y: 58 },
      { position: 'CDM', name: 'Sergio Busquets', x: 38, y: 58 },
      { position: 'CAM', name: 'Xavi', x: 50, y: 40 },
      { position: 'RW', name: 'David Silva', x: 80, y: 26 },
      { position: 'LW', name: 'Andres Iniesta', x: 20, y: 26 },
      { position: 'CF', name: 'David Villa', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'David Silva', slotIndex: 8, nationality: 'Spain', clubAtTime: 'Valencia' },
      { name: 'Joan Capdevila', slotIndex: 4, nationality: 'Spain', clubAtTime: 'Villarreal' },
      { name: 'Xabi Alonso', slotIndex: 5, nationality: 'Spain', clubAtTime: 'Real Madrid' },
    ],
    source: 'FIFA.com + Sky Sports + ESPN + footballcritic.com + national-football-teams.com, unanimous.',
  },

  // 37. 2015-16 Champions League Final - Real Madrid 1-1 Atletico Madrid (Real Madrid won on pens)
  {
    id: 'cl-2016-final-real',
    dateLabel: '2016 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2016-05-28',
    team: 'Real Madrid',
    opponent: 'Atletico Madrid',
    scoreLine: 'Real Madrid 1-1 Atletico Madrid, AET (Real Madrid won 5-3 on penalties)',
    venue: 'San Siro, Milan',
    formationLabel: '4-3-3',
    slots: [
      GK('Keylor Navas'),
      { position: 'RB', name: 'Daniel Carvajal', x: 84, y: 70 },
      { position: 'CB', name: 'Pepe', x: 62, y: 74 },
      { position: 'CB', name: 'Sergio Ramos', x: 38, y: 74 },
      { position: 'LB', name: 'Marcelo', x: 16, y: 70 },
      { position: 'CDM', name: 'Casemiro', x: 50, y: 58 },
      { position: 'CM', name: 'Toni Kroos', x: 68, y: 50 },
      { position: 'CM', name: 'Luka Modric', x: 32, y: 50 },
      { position: 'RW', name: 'Gareth Bale', x: 80, y: 24 },
      { position: 'CF', name: 'Karim Benzema', x: 50, y: 18 },
      { position: 'LW', name: 'Cristiano Ronaldo', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Pepe', slotIndex: 2, nationality: 'Portugal', clubAtTime: 'Real Madrid' },
      { name: 'Casemiro', slotIndex: 5, nationality: 'Brazil', clubAtTime: 'Real Madrid' },
      { name: 'Daniel Carvajal', slotIndex: 1, nationality: 'Spain', clubAtTime: 'Real Madrid' },
    ],
    source: 'Sky Sports + Managing Madrid + ESPN + UEFA.com + Transfermarkt, agree Carvajal (not Danilo) and Pepe (not Varane) started.',
  },

  // 38. 2018 World Cup Round of 16 - England 1-1 Colombia (England won on pens)
  {
    id: 'wc-2018-r16-england',
    dateLabel: '2018 World Cup Round of 16',
    competition: 'FIFA World Cup',
    matchDate: '2018-07-03',
    team: 'England',
    opponent: 'Colombia',
    scoreLine: 'England 1-1 Colombia, AET (England won 4-3 on penalties)',
    venue: 'Spartak Stadium, Moscow',
    formationLabel: '3-5-2',
    slots: [
      GK('Jordan Pickford'),
      { position: 'CB', name: 'Kyle Walker', x: 68, y: 76 },
      { position: 'CB', name: 'John Stones', x: 50, y: 78 },
      { position: 'CB', name: 'Harry Maguire', x: 32, y: 76 },
      { position: 'RWB', name: 'Kieran Trippier', x: 86, y: 52 },
      { position: 'CM', name: 'Jordan Henderson', x: 62, y: 56 },
      { position: 'CM', name: 'Jesse Lingard', x: 38, y: 56 },
      { position: 'CAM', name: 'Dele Alli', x: 50, y: 38 },
      { position: 'LWB', name: 'Ashley Young', x: 14, y: 52 },
      { position: 'ST', name: 'Harry Kane', x: 60, y: 16 },
      { position: 'ST', name: 'Raheem Sterling', x: 40, y: 16 },
    ],
    blankCandidates: [
      { name: 'Jesse Lingard', slotIndex: 6, nationality: 'England', clubAtTime: 'Manchester United' },
      { name: 'Kieran Trippier', slotIndex: 4, nationality: 'England', clubAtTime: 'Tottenham Hotspur' },
      { name: 'Dele Alli', slotIndex: 7, nationality: 'England', clubAtTime: 'Tottenham Hotspur' },
    ],
    source: 'Sky Sports + Eurosport + tactical analysis, confirms Walker at right of the back three, Maguire left, Young at LWB.',
  },

  // 39. 2021-22 Champions League Semifinal 2nd Leg - Real Madrid 3-1 Manchester City
  {
    id: 'cl-2022-semi-real',
    dateLabel: '2021-22 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2022-05-04',
    team: 'Real Madrid',
    opponent: 'Manchester City',
    scoreLine: 'Real Madrid 3-1 Manchester City, AET (Real Madrid win 6-5 on aggregate)',
    venue: 'Santiago Bernabeu, Madrid',
    formationLabel: '4-2-3-1',
    // Rodrygo did NOT start (68th-min sub who scored both famous late goals); Valverde (not Rodrygo) started on the right; David Alaba did NOT start (Nacho partnered Militao).
    slots: [
      GK('Thibaut Courtois'),
      { position: 'RB', name: 'Daniel Carvajal', x: 84, y: 70 },
      { position: 'CB', name: 'Eder Militao', x: 62, y: 74 },
      { position: 'CB', name: 'Nacho', x: 38, y: 74 },
      { position: 'LB', name: 'Ferland Mendy', x: 16, y: 70 },
      { position: 'CDM', name: 'Casemiro', x: 50, y: 58 },
      { position: 'CM', name: 'Toni Kroos', x: 68, y: 50 },
      { position: 'CAM', name: 'Luka Modric', x: 50, y: 36 },
      { position: 'RW', name: 'Federico Valverde', x: 80, y: 24 },
      { position: 'LW', name: 'Vinicius Junior', x: 20, y: 24 },
      { position: 'ST', name: 'Karim Benzema', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Nacho', slotIndex: 3, nationality: 'Spain', clubAtTime: 'Real Madrid', aliases: ['Nacho Fernández'] },
      { name: 'Federico Valverde', slotIndex: 8, nationality: 'Uruguay', clubAtTime: 'Real Madrid' },
      { name: 'Eder Militao', slotIndex: 2, nationality: 'Brazil', clubAtTime: 'Real Madrid' },
    ],
    source: 'ESPN Gamecast + Footballcritic.com + Managing Madrid pre-match confirmed-lineups article, all agree.',
  },

  // 40. 2010-11 Barcelona 5-0 Real Madrid ("La Manita")
  {
    id: 'laliga-2010-manita-barca',
    dateLabel: '2010 El Clasico ("La Manita")',
    competition: 'La Liga',
    matchDate: '2010-11-29',
    team: 'Barcelona',
    opponent: 'Real Madrid',
    scoreLine: 'Barcelona 5-0 Real Madrid',
    venue: 'Camp Nou, Barcelona',
    formationLabel: '4-3-3',
    // Mascherano and Keita were substitutes, not starters, this match.
    slots: [
      GK('Victor Valdes'),
      { position: 'RB', name: 'Dani Alves', x: 84, y: 70 },
      { position: 'CB', name: 'Gerard Pique', x: 62, y: 74 },
      { position: 'CB', name: 'Carles Puyol', x: 38, y: 74 },
      { position: 'LB', name: 'Eric Abidal', x: 16, y: 70 },
      { position: 'CM', name: 'Sergio Busquets', x: 62, y: 54 },
      { position: 'CM', name: 'Xavi', x: 38, y: 54 },
      { position: 'CM', name: 'Andres Iniesta', x: 50, y: 38 },
      { position: 'RW', name: 'Pedro', x: 80, y: 24 },
      { position: 'CF', name: 'Lionel Messi', x: 50, y: 16 },
      { position: 'LW', name: 'David Villa', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Eric Abidal', slotIndex: 4, nationality: 'France', clubAtTime: 'Barcelona' },
      { name: 'Pedro', slotIndex: 8, nationality: 'Spain', clubAtTime: 'Barcelona' },
      { name: 'Dani Alves', slotIndex: 1, nationality: 'Brazil', clubAtTime: 'Barcelona' },
    ],
    source: 'Sky Sports + ESPN + Transfermarkt/footballcritic (labeled 4-3-3 Attacking), all agreeing; confirms Mascherano/Keita as subs.',
  },

  // 41. 2007-08 Premier League Title Decider - Wigan Athletic 0-2 Manchester United
  {
    id: 'epl-2008-manutd-title',
    dateLabel: '2007-08 Premier League Title Decider',
    competition: 'Premier League',
    matchDate: '2008-05-11',
    team: 'Manchester United',
    opponent: 'Wigan Athletic',
    scoreLine: 'Wigan Athletic 0-2 Manchester United (title clinched)',
    venue: 'JJB Stadium, Wigan',
    formationLabel: '4-4-2',
    // Ryan Giggs did NOT start (68th-min sub who scored the 2nd goal) - Park Ji-sung started on the right instead, a well-documented trap.
    slots: [
      GK('Edwin van der Sar'),
      { position: 'RB', name: 'Wes Brown', x: 84, y: 70 },
      { position: 'CB', name: 'Rio Ferdinand', x: 62, y: 74 },
      { position: 'CB', name: 'Nemanja Vidic', x: 38, y: 74 },
      { position: 'LB', name: 'Patrice Evra', x: 16, y: 70 },
      { position: 'RM', name: 'Park Ji-sung', x: 82, y: 48 },
      { position: 'CM', name: 'Michael Carrick', x: 60, y: 52 },
      { position: 'CM', name: 'Paul Scholes', x: 40, y: 52 },
      { position: 'LM', name: 'Cristiano Ronaldo', x: 18, y: 48 },
      { position: 'ST', name: 'Wayne Rooney', x: 60, y: 18 },
      { position: 'ST', name: 'Carlos Tevez', x: 40, y: 18 },
    ],
    // Note: Carlos Tevez has zero rows in player_market_values (verified via
    // SQL 2026-07-03), so he is not usable as a blank candidate despite being
    // a starter in this match. He remains shown correctly on the pitch;
    // Rooney (a confirmed row) is used as a blank candidate instead.
    blankCandidates: [
      { name: 'Wes Brown', slotIndex: 1, nationality: 'England', clubAtTime: 'Manchester United' },
      { name: 'Nemanja Vidic', slotIndex: 3, nationality: 'Serbia', clubAtTime: 'Manchester United' },
      { name: 'Wayne Rooney', slotIndex: 9, nationality: 'England', clubAtTime: 'Manchester United' },
    ],
    source: 'Wikipedia match log + Sky Sports lineup page + ESPN gamecast, confirms Giggs as a sub, not a starter.',
  },

  // 42. 2021-22 Premier League Title Decider - Manchester City 3-2 Aston Villa (0-2 down comeback)
  {
    id: 'epl-2022-city-title',
    dateLabel: '2021-22 Premier League Title Decider',
    competition: 'Premier League',
    matchDate: '2022-05-22',
    team: 'Manchester City',
    opponent: 'Aston Villa',
    scoreLine: 'Manchester City 3-2 Aston Villa (title clinched)',
    venue: 'Etihad Stadium, Manchester',
    formationLabel: '4-3-3',
    // Gundogan (both goals) and Sterling were substitutes, not starters, in the famous comeback.
    slots: [
      GK('Ederson'),
      { position: 'RB', name: 'John Stones', x: 84, y: 70 },
      { position: 'CB', name: 'Aymeric Laporte', x: 62, y: 74 },
      { position: 'CB', name: 'Fernandinho', x: 38, y: 74 },
      { position: 'LB', name: 'João Cancelo', x: 16, y: 70 },
      { position: 'CDM', name: 'Rodri', x: 50, y: 58 },
      { position: 'CM', name: 'Kevin De Bruyne', x: 68, y: 50 },
      { position: 'CM', name: 'Bernardo Silva', x: 32, y: 50 },
      { position: 'RW', name: 'Riyad Mahrez', x: 80, y: 24 },
      { position: 'CF', name: 'Gabriel Jesus', x: 50, y: 18 },
      { position: 'LW', name: 'Phil Foden', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Fernandinho', slotIndex: 3, nationality: 'Brazil', clubAtTime: 'Manchester City' },
      { name: 'João Cancelo', slotIndex: 4, nationality: 'Portugal', clubAtTime: 'Manchester City' },
      { name: 'Phil Foden', slotIndex: 10, nationality: 'England', clubAtTime: 'Manchester City' },
    ],
    source: 'Man City official site + Sky Sports + ESPN + Sports Mole + Coaches Voice, all agree.',
  },

  // 43. 2002 World Cup Final - Brazil 2-0 Germany
  {
    id: 'wc-2002-final-brazil',
    dateLabel: '2002 World Cup Final',
    competition: 'FIFA World Cup',
    matchDate: '2002-06-30',
    team: 'Brazil',
    opponent: 'Germany',
    scoreLine: 'Germany 0-2 Brazil',
    venue: 'International Stadium, Yokohama',
    formationLabel: '3-4-1-2',
    // Kleberson (not Juninho Paulista) started in central midfield alongside Gilberto Silva; Edmilson played the back-three role, not a fullback slot.
    slots: [
      GK('Marcos'),
      { position: 'CB', name: 'Lucio', x: 68, y: 76 },
      { position: 'CB', name: 'Edmilson', x: 50, y: 78 },
      { position: 'CB', name: 'Roque Junior', x: 32, y: 76 },
      { position: 'RWB', name: 'Cafu', x: 86, y: 52 },
      { position: 'CM', name: 'Kleberson', x: 62, y: 56 },
      { position: 'CM', name: 'Gilberto Silva', x: 38, y: 56 },
      { position: 'LWB', name: 'Roberto Carlos', x: 14, y: 52 },
      { position: 'CAM', name: 'Rivaldo', x: 50, y: 34 },
      { position: 'ST', name: 'Ronaldo', x: 60, y: 16 },
      { position: 'ST', name: 'Ronaldinho', x: 40, y: 16 },
    ],
    blankCandidates: [
      { name: 'Gilberto Silva', slotIndex: 6, nationality: 'Brazil', clubAtTime: 'Atletico Mineiro' },
      { name: 'Edmilson', slotIndex: 2, nationality: 'Brazil', clubAtTime: 'Lyon' },
      { name: 'Kleberson', slotIndex: 5, nationality: 'Brazil', clubAtTime: 'Atletico Paranaense' },
    ],
    source: 'Wikipedia infobox + FIFA.com archive, both agree on the back three and Kleberson/Gilberto Silva pairing.',
  },

  // 44. 1998 World Cup Final - France 3-0 Brazil
  {
    id: 'wc-1998-final-france',
    dateLabel: '1998 World Cup Final',
    competition: 'FIFA World Cup',
    matchDate: '1998-07-12',
    team: 'France',
    opponent: 'Brazil',
    scoreLine: 'France 3-0 Brazil',
    venue: 'Stade de France, Saint-Denis',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Fabien Barthez'),
      { position: 'RB', name: 'Lilian Thuram', x: 84, y: 70 },
      { position: 'CB', name: 'Marcel Desailly', x: 62, y: 74 },
      { position: 'CB', name: 'Frank Leboeuf', x: 38, y: 74 },
      { position: 'LB', name: 'Bixente Lizarazu', x: 16, y: 70 },
      { position: 'CDM', name: 'Didier Deschamps', x: 62, y: 56 },
      { position: 'CDM', name: 'Emmanuel Petit', x: 38, y: 56 },
      { position: 'RW', name: 'Youri Djorkaeff', x: 80, y: 34 },
      { position: 'CAM', name: 'Zinedine Zidane', x: 50, y: 34 },
      { position: 'MF', name: 'Christian Karembeu', x: 20, y: 34 },
      { position: 'ST', name: 'Stephane Guivarc\'h', x: 50, y: 16 },
    ],
    // Guivarc'h started every match of the tournament up front despite never scoring - a well-documented, frequently-tested trivia trap.
    blankCandidates: [
      { name: 'Bixente Lizarazu', slotIndex: 4, nationality: 'France', clubAtTime: 'Bayern Munich' },
      { name: 'Youri Djorkaeff', slotIndex: 7, nationality: 'France', clubAtTime: 'Inter Milan' },
      { name: 'Emmanuel Petit', slotIndex: 6, nationality: 'France', clubAtTime: 'Arsenal' },
    ],
    source: 'Wikipedia infobox + FIFA.com archive, both confirm Guivarc\'h (not Henry, a sub) started as the lone striker.',
  },

  // 45. 2002-03 Champions League Final - AC Milan 0-0 Juventus (Milan won on pens), all-Italian final at Old Trafford
  {
    id: 'cl-2003-final-milan',
    dateLabel: '2003 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2003-05-28',
    team: 'AC Milan',
    opponent: 'Juventus',
    scoreLine: 'AC Milan 0-0 Juventus, AET (Milan won 3-2 on penalties)',
    venue: 'Old Trafford, Manchester',
    formationLabel: '4-4-2',
    slots: [
      GK('Dida'),
      { position: 'RB', name: 'Alessandro Costacurta', x: 84, y: 70 },
      { position: 'CB', name: 'Paolo Maldini', x: 62, y: 74 },
      { position: 'CB', name: 'Alessandro Nesta', x: 38, y: 74 },
      { position: 'DF', name: 'Kakha Kaladze', x: 16, y: 70 },
      { position: 'RM', name: 'Clarence Seedorf', x: 82, y: 48 },
      { position: 'CM', name: 'Gennaro Gattuso', x: 60, y: 52 },
      { position: 'MF', name: 'Andrea Pirlo', x: 40, y: 52 },
      { position: 'MF', name: 'Rui Costa', x: 18, y: 48 },
      { position: 'ST', name: 'Andriy Shevchenko', x: 60, y: 18 },
      { position: 'ST', name: 'Filippo Inzaghi', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Clarence Seedorf', slotIndex: 5, nationality: 'Netherlands', clubAtTime: 'AC Milan' },
      { name: 'Gennaro Gattuso', slotIndex: 6, nationality: 'Italy', clubAtTime: 'AC Milan' },
      { name: 'Andrea Pirlo', slotIndex: 7, nationality: 'Italy', clubAtTime: 'AC Milan' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 2.',
  },

  // 46. 2006-07 Champions League Final - AC Milan 2-1 Liverpool (rematch of Istanbul)
  {
    id: 'cl-2007-final-milan',
    dateLabel: '2007 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2007-05-23',
    team: 'AC Milan',
    opponent: 'Liverpool',
    scoreLine: 'AC Milan 2-1 Liverpool',
    venue: 'Olympic Stadium, Athens',
    formationLabel: '',
    slots: [
      GK('Dida'),
      { position: 'RB', name: 'Massimo Oddo', x: 84, y: 70 },
      { position: 'CB', name: 'Alessandro Nesta', x: 62, y: 74 },
      { position: 'CB', name: 'Paolo Maldini', x: 38, y: 74 },
      { position: 'LB', name: 'Marek Jankulovski', x: 16, y: 70 },
      { position: 'CM', name: 'Massimo Ambrosini', x: 36, y: 54 },
      { position: 'CM', name: 'Gennaro Gattuso', x: 64, y: 54 },
      { position: 'CAM', name: 'Kaka', x: 62, y: 32 },
      { position: 'CAM', name: 'Clarence Seedorf', x: 38, y: 32 },
      { position: 'ST', name: 'Filippo Inzaghi', x: 50, y: 16 },
      { position: 'CM', name: 'Andrea Pirlo', x: 50, y: 62 },
    ],
    blankCandidates: [
      { name: 'Marek Jankulovski', slotIndex: 4, nationality: 'Czech Republic', clubAtTime: 'AC Milan' },
      { name: 'Massimo Ambrosini', slotIndex: 5, nationality: 'Italy', clubAtTime: 'AC Milan' },
      { name: 'Andrea Pirlo', slotIndex: 10, nationality: 'Italy', clubAtTime: 'AC Milan' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 2. Inzaghi started alone up front and scored twice; Gilardino came on late.',
  },

  // 47. 2007-08 Champions League Final - Manchester United 1-1 Chelsea (Man Utd won on pens), all-English final
  {
    id: 'cl-2008-final-manutd',
    dateLabel: '2008 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2008-05-21',
    team: 'Manchester United',
    opponent: 'Chelsea',
    scoreLine: 'Manchester United 1-1 Chelsea, AET (Man Utd won 6-5 on penalties)',
    venue: 'Luzhniki Stadium, Moscow',
    formationLabel: '4-4-2',
    slots: [
      GK('Edwin van der Sar'),
      { position: 'RB', name: 'Wes Brown', x: 84, y: 70 },
      { position: 'CB', name: 'Rio Ferdinand', x: 62, y: 74 },
      { position: 'CB', name: 'Nemanja Vidic', x: 38, y: 74 },
      { position: 'LB', name: 'Patrice Evra', x: 16, y: 70 },
      { position: 'RM', name: 'Owen Hargreaves', x: 82, y: 48 },
      { position: 'CM', name: 'Michael Carrick', x: 60, y: 52 },
      { position: 'CM', name: 'Paul Scholes', x: 40, y: 52 },
      { position: 'LM', name: 'Cristiano Ronaldo', x: 18, y: 48 },
      { position: 'ST', name: 'Wayne Rooney', x: 60, y: 18 },
      { position: 'ST', name: 'Carlos Tevez', x: 40, y: 18 },
    ],
    // Note: Carlos Tevez has zero rows in player_market_values (verified via
    // SQL on the analogous 2008 Wigan entry above); Rooney/Vidic/Brown are
    // confirmed rows used as blank candidates instead.
    blankCandidates: [
      { name: 'Rio Ferdinand', slotIndex: 2, nationality: 'England', clubAtTime: 'Manchester United' },
      { name: 'Wayne Rooney', slotIndex: 9, nationality: 'England', clubAtTime: 'Manchester United' },
      { name: 'Nemanja Vidic', slotIndex: 3, nationality: 'Serbia', clubAtTime: 'Manchester United' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 2. Hargreaves, not Park, started on the right.',
  },

  // 48. 2007-08 Premier League Title Decider (see also #41 for the Wigan match) - Chelsea's title-race finale at Bolton
  {
    id: 'epl-2008-chelsea-bolton',
    dateLabel: '2007-08 Premier League Title Race',
    competition: 'Premier League',
    matchDate: '2008-05-11',
    team: 'Chelsea',
    opponent: 'Bolton Wanderers',
    scoreLine: 'Chelsea 1-1 Bolton Wanderers',
    venue: 'Stamford Bridge, London',
    formationLabel: '4-3-3',
    slots: [
      GK('Petr Cech'),
      { position: 'RB', name: 'Michael Essien', x: 84, y: 70 },
      { position: 'CB', name: 'Alex', x: 62, y: 74 },
      { position: 'CB', name: 'John Terry', x: 38, y: 74 },
      { position: 'LB', name: 'Ashley Cole', x: 16, y: 70 },
      { position: 'CDM', name: 'Claude Makelele', x: 50, y: 58 },
      { position: 'CM', name: 'Frank Lampard', x: 68, y: 50 },
      { position: 'CM', name: 'Joe Cole', x: 32, y: 50 },
      { position: 'RW', name: 'Florent Malouda', x: 80, y: 24 },
      { position: 'ST', name: 'Didier Drogba', x: 50, y: 18 },
      { position: 'MF', name: 'Michael Ballack', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Michael Essien', slotIndex: 1, nationality: 'Ghana', clubAtTime: 'Chelsea' },
      { name: 'Florent Malouda', slotIndex: 8, nationality: 'France', clubAtTime: 'Chelsea' },
      { name: 'Joe Cole', slotIndex: 7, nationality: 'England', clubAtTime: 'Chelsea' },
    ],
    source: 'Wikipedia match report + BBC Sport lineup graphic, agree Chelsea needed to win to force a title playoff and started this XI.',
  },

  // 49. Euro 2008 Final - Spain 1-0 Germany
  {
    id: 'euro-2008-final-spain',
    dateLabel: '2008 Euros Final',
    competition: 'UEFA European Championship',
    matchDate: '2008-06-29',
    team: 'Spain',
    opponent: 'Germany',
    scoreLine: 'Germany 0-1 Spain',
    venue: 'Ernst Happel Stadion, Vienna',
    formationLabel: '4-5-1',
    // Fabregas (not Xabi Alonso) started centrally alongside Senna in Spain's first major final of their golden era.
    slots: [
      GK('Iker Casillas'),
      { position: 'RB', name: 'Sergio Ramos', x: 84, y: 70 },
      { position: 'CB', name: 'Carlos Marchena', x: 62, y: 74 },
      { position: 'CB', name: 'Carles Puyol', x: 38, y: 74 },
      { position: 'LB', name: 'Joan Capdevila', x: 16, y: 70 },
      { position: 'RM', name: 'Andres Iniesta', x: 84, y: 46 },
      { position: 'CDM', name: 'Marcos Senna', x: 50, y: 64 },
      { position: 'CM', name: 'Cesc Fabregas', x: 36, y: 50 },
      { position: 'CM', name: 'Xavi', x: 64, y: 50 },
      { position: 'LM', name: 'David Silva', x: 16, y: 46 },
      { position: 'ST', name: 'Fernando Torres', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Carlos Marchena', slotIndex: 2, nationality: 'Spain', clubAtTime: 'Valencia' },
      { name: 'Cesc Fabregas', slotIndex: 7, nationality: 'Spain', clubAtTime: 'Arsenal' },
      { name: 'Joan Capdevila', slotIndex: 4, nationality: 'Spain', clubAtTime: 'Villarreal' },
    ],
    source: 'UEFA.com official tactical archive + Wikipedia infobox, agree Fabregas (not Alonso) started this final specifically.',
  },

  // 50. Euro 2012 Final - Spain 4-0 Italy
  {
    id: 'euro-2012-final-spain',
    dateLabel: '2012 Euros Final',
    competition: 'UEFA European Championship',
    matchDate: '2012-07-01',
    team: 'Spain',
    opponent: 'Italy',
    scoreLine: 'Spain 4-0 Italy',
    venue: 'Olympic Stadium, Kyiv',
    formationLabel: '4-3-3',
    // Spain famously started without a recognized striker; Fabregas played as a false nine.
    slots: [
      GK('Iker Casillas'),
      { position: 'RB', name: 'Alvaro Arbeloa', x: 84, y: 70 },
      { position: 'CB', name: 'Gerard Pique', x: 62, y: 74 },
      { position: 'CB', name: 'Sergio Ramos', x: 38, y: 74 },
      { position: 'LB', name: 'Jordi Alba', x: 16, y: 70 },
      { position: 'CDM', name: 'Sergio Busquets', x: 50, y: 58 },
      { position: 'CM', name: 'Xabi Alonso', x: 32, y: 50 },
      { position: 'CM', name: 'Xavi', x: 68, y: 50 },
      { position: 'LW', name: 'Andres Iniesta', x: 20, y: 24 },
      { position: 'CF', name: 'Cesc Fabregas', x: 50, y: 18 },
      { position: 'RW', name: 'David Silva', x: 80, y: 24 },
    ],
    blankCandidates: [
      { name: 'Alvaro Arbeloa', slotIndex: 1, nationality: 'Spain', clubAtTime: 'Real Madrid' },
      { name: 'Jordi Alba', slotIndex: 4, nationality: 'Spain', clubAtTime: 'Valencia' },
      { name: 'David Silva', slotIndex: 10, nationality: 'Spain', clubAtTime: 'Manchester City' },
    ],
    source: 'UEFA.com official tactical archive + Wikipedia infobox, agree on the striker-less "false nine" system with Fabregas central.',
  },

  // 51. Euro 2016 Final - Portugal 1-0 France (AET, Ronaldo injured off early)
  {
    id: 'euro-2016-final-portugal',
    dateLabel: '2016 Euros Final',
    competition: 'UEFA European Championship',
    matchDate: '2016-07-10',
    team: 'Portugal',
    opponent: 'France',
    scoreLine: 'Portugal 1-0 France, AET',
    venue: 'Stade de France, Saint-Denis',
    formationLabel: '4-1-3-2',
    slots: [
      GK('Rui Patricio'),
      { position: 'RB', name: 'Cedric Soares', x: 84, y: 70 },
      { position: 'CB', name: 'Pepe', x: 62, y: 74 },
      { position: 'CB', name: 'Jose Fonte', x: 38, y: 74 },
      { position: 'LB', name: 'Raphael Guerreiro', x: 16, y: 70 },
      { position: 'LM', name: 'Joao Mario', x: 20, y: 44 },
      { position: 'CDM', name: 'William Carvalho', x: 50, y: 60 },
      { position: 'CM', name: 'Adrien Silva', x: 50, y: 44 },
      { position: 'RM', name: 'Renato Sanches', x: 80, y: 44 },
      { position: 'ST', name: 'Cristiano Ronaldo', x: 40, y: 18 },
      { position: 'ST', name: 'Nani', x: 60, y: 18 },
    ],
    // Ronaldo went off injured in the 25th minute; Quaresma came on for him (he did not start). Round 1026: XI and shape checked on UEFA and ESPN.
    blankCandidates: [
      { name: 'Jose Fonte', slotIndex: 3, nationality: 'Portugal', clubAtTime: 'Southampton' },
      { name: 'Raphael Guerreiro', slotIndex: 4, nationality: 'Portugal', clubAtTime: 'Lorient' },
      { name: 'Renato Sanches', slotIndex: 8, nationality: 'Portugal', clubAtTime: 'Benfica' },
    ],
    source: 'UEFA.com official tactical archive + Wikipedia infobox, agree on the starting XI and Ronaldo\'s early injury exit.',
  },

  // 52. Copa America 2021 Final - Argentina 1-0 Brazil (Maracana)
  {
    id: 'copa-2021-final-argentina',
    dateLabel: '2021 Copa America Final',
    competition: 'Copa America',
    matchDate: '2021-07-10',
    team: 'Argentina',
    opponent: 'Brazil',
    scoreLine: 'Brazil 0-1 Argentina',
    venue: 'Maracana, Rio de Janeiro',
    formationLabel: '4-4-2',
    slots: [
      GK('Emiliano Martinez'),
      { position: 'RB', name: 'Gonzalo Montiel', x: 84, y: 70 },
      { position: 'CB', name: 'Cristian Romero', x: 62, y: 74 },
      { position: 'CB', name: 'Nicolas Otamendi', x: 38, y: 74 },
      { position: 'LB', name: 'Marcos Acuna', x: 16, y: 70 },
      { position: 'CM', name: 'Leandro Paredes', x: 40, y: 52 },
      { position: 'CM', name: 'Rodrigo De Paul', x: 60, y: 52 },
      { position: 'LM', name: 'Giovani Lo Celso', x: 18, y: 48 },
      { position: 'ST', name: 'Lionel Messi', x: 60, y: 18 },
      { position: 'RM', name: 'Angel Di Maria', x: 82, y: 48 },
      { position: 'ST', name: 'Lautaro Martinez', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Marcos Acuna', slotIndex: 4, nationality: 'Argentina', clubAtTime: 'Sevilla' },
      { name: 'Giovani Lo Celso', slotIndex: 7, nationality: 'Argentina', clubAtTime: 'Tottenham Hotspur' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 2. Montiel, not Molina, at right-back; Di Maria scored the winner from the right of a 4-4-2.',
  },

  // 53. Copa America 2015 Final - Chile 0-0 Argentina (Chile won on pens)
  {
    id: 'copa-2015-final-chile',
    dateLabel: '2015 Copa America Final',
    competition: 'Copa America',
    matchDate: '2015-07-04',
    team: 'Chile',
    opponent: 'Argentina',
    scoreLine: 'Chile 0-0 Argentina, AET (Chile won 4-1 on penalties)',
    venue: 'Estadio Nacional, Santiago',
    formationLabel: '4-3-3',
    slots: [
      GK('Claudio Bravo'),
      { position: 'RB', name: 'Mauricio Isla', x: 84, y: 70 },
      { position: 'CB', name: 'Gary Medel', x: 62, y: 74 },
      { position: 'CB', name: 'Francisco Silva', x: 38, y: 74 },
      { position: 'LB', name: 'Jean Beausejour', x: 16, y: 70 },
      { position: 'CDM', name: 'Marcelo Diaz', x: 50, y: 58 },
      { position: 'CM', name: 'Arturo Vidal', x: 68, y: 50 },
      { position: 'CM', name: 'Charles Aranguiz', x: 32, y: 50 },
      { position: 'RW', name: 'Eduardo Vargas', x: 80, y: 24 },
      { position: 'CF', name: 'Alexis Sanchez', x: 50, y: 18 },
      { position: 'LW', name: 'Jorge Valdivia', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Mauricio Isla', slotIndex: 1, nationality: 'Chile', clubAtTime: 'Juventus' },
      { name: 'Charles Aranguiz', slotIndex: 7, nationality: 'Chile', clubAtTime: 'Internacional' },
      { name: 'Eduardo Vargas', slotIndex: 8, nationality: 'Chile', clubAtTime: 'Valencia (loan)' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 2. Medel, not Jara, at centre-back.',
  },

  // 54. Copa America 2019 Final - Brazil 3-1 Peru
  {
    id: 'copa-2019-final-brazil',
    dateLabel: '2019 Copa America Final',
    competition: 'Copa America',
    matchDate: '2019-07-07',
    team: 'Brazil',
    opponent: 'Peru',
    scoreLine: 'Brazil 3-1 Peru',
    venue: 'Maracana, Rio de Janeiro',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Alisson'),
      { position: 'RB', name: 'Dani Alves', x: 84, y: 70 },
      { position: 'CB', name: 'Thiago Silva', x: 62, y: 74 },
      { position: 'CB', name: 'Marquinhos', x: 38, y: 74 },
      { position: 'LB', name: 'Alex Sandro', x: 16, y: 70 },
      { position: 'CDM', name: 'Casemiro', x: 62, y: 56 },
      { position: 'CDM', name: 'Arthur Melo', x: 38, y: 56 },
      { position: 'RW', name: 'Everton Soares', x: 80, y: 34 },
      { position: 'CAM', name: 'Philippe Coutinho', x: 50, y: 34 },
      { position: 'LW', name: 'Roberto Firmino', x: 20, y: 34 },
      { position: 'ST', name: 'Gabriel Jesus', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Alex Sandro', slotIndex: 4, nationality: 'Brazil', clubAtTime: 'Juventus' },
      { name: 'Everton Soares', slotIndex: 7, nationality: 'Brazil', clubAtTime: 'Gremio', aliases: ['Everton'] }, // the database string is shared with other Brazilians; the search dedupes by value and the row it offers is his Gremio one
      { name: 'Arthur Melo', slotIndex: 6, nationality: 'Brazil', clubAtTime: 'Barcelona' },
    ],
    source: 'Wikipedia infobox + CONMEBOL official archive + ESPN match report, unanimous.',
  },

  // 55. Copa America 2016 (Centenario) Final - Chile 0-0 Argentina (Chile won on pens again)
  {
    id: 'copa-2016-final-chile',
    dateLabel: '2016 Copa America Centenario Final',
    competition: 'Copa America',
    matchDate: '2016-06-26',
    team: 'Chile',
    opponent: 'Argentina',
    scoreLine: 'Argentina 0-0 Chile, AET (Chile won 4-2 on penalties)',
    venue: 'MetLife Stadium, New Jersey',
    formationLabel: '4-3-3',
    slots: [
      GK('Claudio Bravo'),
      { position: 'RB', name: 'Mauricio Isla', x: 84, y: 70 },
      { position: 'CB', name: 'Gonzalo Jara', x: 38, y: 74 },
      { position: 'CB', name: 'Gary Medel', x: 62, y: 74 },
      { position: 'LB', name: 'Jean Beausejour', x: 16, y: 70 },
      { position: 'CDM', name: 'Marcelo Diaz', x: 50, y: 58 },
      { position: 'CM', name: 'Arturo Vidal', x: 68, y: 50 },
      { position: 'CM', name: 'Charles Aranguiz', x: 32, y: 50 },
      { position: 'ST', name: 'Eduardo Vargas', x: 50, y: 18 },
      { position: 'LW', name: 'Alexis Sanchez', x: 20, y: 24 },
      { position: 'RW', name: 'Jose Pedro Fuenzalida', x: 80, y: 24 },
    ],
    blankCandidates: [
      { name: 'Gonzalo Jara', slotIndex: 2, nationality: 'Chile', clubAtTime: 'Nottingham Forest (loan)' },
      { name: 'Jean Beausejour', slotIndex: 4, nationality: 'Chile', clubAtTime: 'Universidad de Chile' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 2. Fuenzalida, not Puch, completed the front three; Medel started at centre-back.',
  },

  // 56. Copa America 2024 Final - Argentina 1-0 Colombia (AET)
  {
    id: 'copa-2024-final-argentina',
    dateLabel: '2024 Copa America Final',
    competition: 'Copa America',
    matchDate: '2024-07-14',
    team: 'Argentina',
    opponent: 'Colombia',
    scoreLine: 'Argentina 1-0 Colombia, AET',
    venue: 'Hard Rock Stadium, Miami',
    formationLabel: '4-4-2',
    // Messi went off injured in extra time (real, well documented) but was a starter here.
    slots: [
      GK('Emiliano Martinez'),
      { position: 'RB', name: 'Gonzalo Montiel', x: 84, y: 70 },
      { position: 'CB', name: 'Cristian Romero', x: 62, y: 74 },
      { position: 'CB', name: 'Lisandro Martinez', x: 38, y: 74 },
      { position: 'LB', name: 'Nicolas Tagliafico', x: 16, y: 70 },
      { position: 'CM', name: 'Rodrigo De Paul', x: 60, y: 52 },
      { position: 'LM', name: 'Alexis Mac Allister', x: 18, y: 48 },
      { position: 'CM', name: 'Enzo Fernández', x: 40, y: 52 },
      { position: 'ST', name: 'Lionel Messi', x: 60, y: 18 },
      { position: 'ST', name: 'Julián Alvarez', x: 40, y: 18 },
      { position: 'RM', name: 'Angel Di Maria', x: 82, y: 48 },
    ],
    blankCandidates: [
      { name: 'Lisandro Martinez', slotIndex: 3, nationality: 'Argentina', clubAtTime: 'Manchester United' },
      { name: 'Nicolas Tagliafico', slotIndex: 4, nationality: 'Argentina', clubAtTime: 'Lyon' },
      { name: 'Enzo Fernández', slotIndex: 7, nationality: 'Argentina', clubAtTime: 'Chelsea' },
    ],
    source: 'Wikipedia infobox + CONMEBOL official archive + ESPN match report, unanimous.',
  },

  // 57. 2011-12 Champions League Semifinal - Real Madrid 2-1 Bayern Munich, AET (Bayern won on pens, Ronaldo/Kaka missed pens)
  {
    id: 'cl-2012-semi-bayern',
    dateLabel: '2011-12 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2012-04-25',
    team: 'Bayern Munich',
    opponent: 'Real Madrid',
    scoreLine: 'Real Madrid 2-1 Bayern Munich, AET (3-3 on aggregate, Bayern won 3-1 on penalties)',
    venue: 'Santiago Bernabeu, Madrid',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Manuel Neuer'),
      { position: 'RB', name: 'Philipp Lahm', x: 84, y: 70 },
      { position: 'CB', name: 'Jerome Boateng', x: 62, y: 74 },
      { position: 'CB', name: 'Holger Badstuber', x: 38, y: 74 },
      { position: 'LB', name: 'David Alaba', x: 16, y: 70 },
      { position: 'CDM', name: 'Bastian Schweinsteiger', x: 62, y: 56 },
      { position: 'CDM', name: 'Luiz Gustavo', x: 38, y: 56 },
      { position: 'RW', name: 'Arjen Robben', x: 80, y: 34 },
      { position: 'CAM', name: 'Toni Kroos', x: 50, y: 34 },
      { position: 'LW', name: 'Franck Ribery', x: 20, y: 34 },
      { position: 'ST', name: 'Mario Gomez', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Luiz Gustavo', slotIndex: 6, nationality: 'Brazil', clubAtTime: 'Bayern Munich' },
      { name: 'Jerome Boateng', slotIndex: 2, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
      { name: 'Mario Gomez', slotIndex: 10, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 2. Badstuber and Alaba, not Van Buyten and Contento, started; venue and score are the 25 April second leg.',
  },

  // 58. 2018-19 Champions League Semifinal 2nd Leg - Liverpool 4-0 Barcelona ("Anfield miracle")
  {
    id: 'cl-2019-semi-liverpool',
    dateLabel: '2018-19 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2019-05-07',
    team: 'Liverpool',
    opponent: 'Barcelona',
    scoreLine: 'Liverpool 4-0 Barcelona (Liverpool win 4-3 on aggregate)',
    venue: 'Anfield, Liverpool',
    formationLabel: '4-3-3',
    // Salah and Firmino were both injured/unfit and did not start; Origi (2 goals) started up front alongside a makeshift front line.
    slots: [
      GK('Alisson'),
      { position: 'RB', name: 'Trent Alexander-Arnold', x: 84, y: 70 },
      { position: 'CB', name: 'Joel Matip', x: 62, y: 74 },
      { position: 'CB', name: 'Virgil van Dijk', x: 38, y: 74 },
      { position: 'LB', name: 'Andrew Robertson', x: 16, y: 70 },
      { position: 'CDM', name: 'Fabinho', x: 50, y: 58 },
      { position: 'CM', name: 'Jordan Henderson', x: 68, y: 50 },
      { position: 'CM', name: 'James Milner', x: 32, y: 50 },
      { position: 'RW', name: 'Divock Origi', x: 80, y: 24 },
      { position: 'CF', name: 'Sadio Mane', x: 50, y: 18 },
      { position: 'LW', name: 'Xherdan Shaqiri', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Divock Origi', slotIndex: 8, nationality: 'Belgium', clubAtTime: 'Liverpool' },
      { name: 'Xherdan Shaqiri', slotIndex: 10, nationality: 'Switzerland', clubAtTime: 'Liverpool' },
      { name: 'James Milner', slotIndex: 7, nationality: 'England', clubAtTime: 'Liverpool' },
    ],
    source: 'Wikipedia dedicated match article + Liverpool FC official retrospective, confirm Salah/Firmino unfit and the makeshift front three.',
  },

  // 59. 2004-05 Champions League Semifinal 2nd Leg - Liverpool 1-0 Chelsea (the Luis Garcia "ghost goal" leg)
  {
    id: 'cl-2005-semi-liverpool',
    dateLabel: '2004-05 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2005-05-03',
    team: 'Liverpool',
    opponent: 'Chelsea',
    scoreLine: 'Liverpool 1-0 Chelsea (Liverpool win 1-0 on aggregate)',
    venue: 'Anfield, Liverpool',
    formationLabel: '4-5-1',
    // Widely known as "the ghost goal" semifinal; Garcia's disputed strike sent Liverpool to Istanbul.
    slots: [
      GK('Jerzy Dudek'),
      { position: 'RB', name: 'Steve Finnan', x: 84, y: 70 },
      { position: 'CB', name: 'Jamie Carragher', x: 62, y: 74 },
      { position: 'CB', name: 'Sami Hyypia', x: 38, y: 74 },
      { position: 'LB', name: 'Djimi Traore', x: 16, y: 70 },
      { position: 'CDM', name: 'Dietmar Hamann', x: 62, y: 56 },
      { position: 'RM', name: 'Luis Garcia', x: 80, y: 34 },
      { position: 'LM', name: 'John Arne Riise', x: 20, y: 34 },
      { position: 'CAM', name: 'Steven Gerrard', x: 50, y: 34 },
      { position: 'CF', name: 'Milan Baros', x: 50, y: 16 },
      { position: 'CDM', name: 'Igor Biscan', x: 38, y: 56 },
    ],
    blankCandidates: [
      { name: 'Djimi Traore', slotIndex: 4, nationality: 'Mali', clubAtTime: 'Liverpool' },
      { name: 'Milan Baros', slotIndex: 9, nationality: 'Czech Republic', clubAtTime: 'Liverpool' },
      { name: 'Steve Finnan', slotIndex: 1, nationality: 'Ireland', clubAtTime: 'Liverpool' },
    ],
    source: 'Wikipedia dedicated match article + BBC Sport archive, agree on the starting XI and the disputed Luis Garcia goal.',
  },

  // 60. 2015-16 Premier League Title Decider - Leicester City's title-clinching draw-watching night vs Manchester United
  {
    id: 'epl-2016-leicester-title',
    dateLabel: '2015-16 Premier League Title Decider',
    competition: 'Premier League',
    matchDate: '2016-05-01',
    team: 'Leicester City',
    opponent: 'Manchester United',
    scoreLine: 'Manchester United 1-1 Leicester City',
    venue: 'Old Trafford, Manchester',
    formationLabel: '4-4-2',
    // Leicester secured the point that effectively won them the title as Tottenham dropped points elsewhere; this is the actual XI that started.
    slots: [
      GK('Kasper Schmeichel'),
      { position: 'RB', name: 'Danny Simpson', x: 84, y: 70 },
      { position: 'CB', name: 'Wes Morgan', x: 62, y: 74 },
      { position: 'CB', name: 'Robert Huth', x: 38, y: 74 },
      { position: 'LB', name: 'Christian Fuchs', x: 16, y: 70 },
      { position: 'RM', name: 'Riyad Mahrez', x: 82, y: 48 },
      { position: 'CM', name: 'Danny Drinkwater', x: 60, y: 52 },
      { position: 'CM', name: 'N\'Golo Kante', x: 40, y: 52 },
      { position: 'LM', name: 'Jeffrey Schlupp', x: 18, y: 48 },
      { position: 'ST', name: 'Shinji Okazaki', x: 60, y: 18 },
      { position: 'ST', name: 'Leonardo Ulloa', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Leonardo Ulloa', slotIndex: 10, nationality: 'Argentina', clubAtTime: 'Leicester City' },
      { name: 'Danny Simpson', slotIndex: 1, nationality: 'England', clubAtTime: 'Leicester City' },
      { name: 'Robert Huth', slotIndex: 3, nationality: 'Germany', clubAtTime: 'Leicester City' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 2. Okazaki partnered Ulloa; Vardy did not play.',
  },

  // 61. 2013-14 Premier League Title Decider - Manchester City 2-0 West Ham (title-clinching final day)
  {
    id: 'epl-2014-city-title',
    dateLabel: '2013-14 Premier League Title Decider',
    competition: 'Premier League',
    matchDate: '2014-05-11',
    team: 'Manchester City',
    opponent: 'West Ham United',
    scoreLine: 'Manchester City 2-0 West Ham United (title clinched)',
    venue: 'Etihad Stadium, Manchester',
    formationLabel: '4-4-2',
    slots: [
      GK('Joe Hart'),
      { position: 'RB', name: 'Pablo Zabaleta', x: 84, y: 70 },
      { position: 'CB', name: 'Vincent Kompany', x: 62, y: 74 },
      { position: 'CB', name: 'Martin Demichelis', x: 38, y: 74 },
      { position: 'LB', name: 'Aleksandar Kolarov', x: 16, y: 70 },
      { position: 'RM', name: 'David Silva', x: 82, y: 48 },
      { position: 'CM', name: 'Javi Garcia', x: 40, y: 52 },
      { position: 'CM', name: 'Yaya Toure', x: 60, y: 52 },
      { position: 'LM', name: 'Samir Nasri', x: 18, y: 48 },
      { position: 'ST', name: 'Sergio Aguero', x: 60, y: 18 },
      { position: 'ST', name: 'Edin Dzeko', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Martin Demichelis', slotIndex: 3, nationality: 'Argentina', clubAtTime: 'Manchester City' },
      { name: 'Edin Dzeko', slotIndex: 10, nationality: 'Bosnia and Herzegovina', clubAtTime: 'Manchester City' },
      { name: 'Samir Nasri', slotIndex: 8, nationality: 'France', clubAtTime: 'Manchester City' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 2. Kolarov, David Silva and Javi Garcia started; Clichy, Navas and Fernandinho did not.',
  },

  // 62. 2018-19 Premier League Title Decider - Manchester City 4-1 Brighton (final day title clincher)
  {
    id: 'epl-2019-city-title',
    dateLabel: '2018-19 Premier League Title Decider',
    competition: 'Premier League',
    matchDate: '2019-05-12',
    team: 'Manchester City',
    opponent: 'Brighton & Hove Albion',
    scoreLine: 'Manchester City 4-1 Brighton & Hove Albion (title clinched)',
    venue: 'Amex Stadium, Brighton',
    formationLabel: '4-4-1-1',
    slots: [
      GK('Ederson'),
      { position: 'RB', name: 'Kyle Walker', x: 84, y: 70 },
      { position: 'CB', name: 'Vincent Kompany', x: 62, y: 74 },
      { position: 'CB', name: 'Aymeric Laporte', x: 38, y: 74 },
      { position: 'LB', name: 'Oleksandr Zinchenko', x: 16, y: 70 },
      { position: 'RM', name: 'Bernardo Silva', x: 82, y: 48 },
      { position: 'CM', name: 'David Silva', x: 40, y: 52 },
      { position: 'CM', name: 'Ilkay Gundogan', x: 60, y: 52 },
      { position: 'LM', name: 'Riyad Mahrez', x: 18, y: 48 },
      { position: 'ST', name: 'Sergio Aguero', x: 50, y: 14 },
      { position: 'CF', name: 'Raheem Sterling', x: 50, y: 30 },
    ],
    blankCandidates: [
      { name: 'Oleksandr Zinchenko', slotIndex: 4, nationality: 'Ukraine', clubAtTime: 'Manchester City' },
      { name: 'Ilkay Gundogan', slotIndex: 7, nationality: 'Germany', clubAtTime: 'Manchester City' },
      { name: 'David Silva', slotIndex: 6, nationality: 'Spain', clubAtTime: 'Manchester City' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 2. Kompany, Bernardo Silva and Sterling started in a 4-4-1-1.',
  },

  // 63. 2011-12 La Liga - Real Madrid's title-clinching win at Athletic Bilbao (Mourinho's Madrid)
  {
    id: 'laliga-2012-real-title',
    dateLabel: '2011-12 La Liga Title Decider',
    competition: 'La Liga',
    matchDate: '2012-05-02',
    team: 'Real Madrid',
    opponent: 'Athletic Bilbao',
    scoreLine: 'Athletic Bilbao 0-3 Real Madrid (title clinched)',
    venue: 'San Mames, Bilbao',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Iker Casillas'),
      { position: 'RB', name: 'Alvaro Arbeloa', x: 84, y: 70 },
      { position: 'CB', name: 'Pepe', x: 62, y: 74 },
      { position: 'CB', name: 'Sergio Ramos', x: 38, y: 74 },
      { position: 'LB', name: 'Fabio Coentrao', x: 16, y: 70 },
      { position: 'CDM', name: 'Sami Khedira', x: 62, y: 56 },
      { position: 'CDM', name: 'Xabi Alonso', x: 38, y: 56 },
      { position: 'RW', name: 'Jose Callejon', x: 80, y: 34 },
      { position: 'CAM', name: 'Mesut Ozil', x: 50, y: 34 },
      { position: 'LW', name: 'Cristiano Ronaldo', x: 20, y: 34 },
      { position: 'ST', name: 'Gonzalo Higuain', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Sami Khedira', slotIndex: 5, nationality: 'Germany', clubAtTime: 'Real Madrid' },
      { name: 'Fabio Coentrao', slotIndex: 4, nationality: 'Portugal', clubAtTime: 'Real Madrid' },
      { name: 'Xabi Alonso', slotIndex: 6, nationality: 'Spain', clubAtTime: 'Real Madrid' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 2. Arbeloa, Coentrao, Callejon and Higuain started; Ramos played centre-back.',
  },

  // 64. 2014-15 La Liga/Copa/CL treble run - Barcelona's title-sealing win at Atletico Madrid
  {
    id: 'laliga-2015-barca-title',
    dateLabel: '2014-15 La Liga Title Decider',
    competition: 'La Liga',
    matchDate: '2015-05-17',
    team: 'Barcelona',
    opponent: 'Atletico Madrid',
    scoreLine: 'Atletico Madrid 0-1 Barcelona (title clinched)',
    venue: 'Vicente Calderon, Madrid',
    formationLabel: '4-3-3',
    slots: [
      GK('Claudio Bravo'),
      { position: 'RB', name: 'Dani Alves', x: 84, y: 70 },
      { position: 'CB', name: 'Gerard Pique', x: 62, y: 74 },
      { position: 'CB', name: 'Javier Mascherano', x: 38, y: 74 },
      { position: 'LB', name: 'Jordi Alba', x: 16, y: 70 },
      { position: 'CDM', name: 'Sergio Busquets', x: 50, y: 58 },
      { position: 'CM', name: 'Ivan Rakitic', x: 68, y: 50 },
      { position: 'CM', name: 'Andres Iniesta', x: 32, y: 50 },
      { position: 'RW', name: 'Lionel Messi', x: 80, y: 24 },
      { position: 'CF', name: 'Pedro', x: 50, y: 18 },
      { position: 'LW', name: 'Neymar', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Ivan Rakitic', slotIndex: 6, nationality: 'Croatia', clubAtTime: 'Barcelona' },
      { name: 'Javier Mascherano', slotIndex: 3, nationality: 'Argentina', clubAtTime: 'Barcelona' },
      { name: 'Jordi Alba', slotIndex: 4, nationality: 'Spain', clubAtTime: 'Barcelona' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 2. Bravo and Pedro started; the match was at the Calderon.',
  },

  // 65. 2016-17 La Liga - Real Madrid's title-sealing draw at Malaga
  {
    id: 'laliga-2017-real-title',
    dateLabel: '2016-17 La Liga Title Decider',
    competition: 'La Liga',
    matchDate: '2017-05-21',
    team: 'Real Madrid',
    opponent: 'Malaga',
    scoreLine: 'Malaga 0-2 Real Madrid (title clinched)',
    venue: 'La Rosaleda, Malaga',
    formationLabel: '4-3-1-2',
    slots: [
      GK('Keylor Navas'),
      { position: 'RB', name: 'Danilo', x: 84, y: 70 },
      { position: 'CB', name: 'Sergio Ramos', x: 62, y: 74 },
      { position: 'CB', name: 'Raphael Varane', x: 38, y: 74 },
      { position: 'LB', name: 'Marcelo', x: 16, y: 70 },
      { position: 'CDM', name: 'Casemiro', x: 50, y: 58 },
      { position: 'CM', name: 'Toni Kroos', x: 68, y: 48 },
      { position: 'CM', name: 'Luka Modric', x: 32, y: 48 },
      { position: 'CAM', name: 'Isco', x: 50, y: 34 },
      { position: 'ST', name: 'Cristiano Ronaldo', x: 60, y: 18 },
      { position: 'ST', name: 'Karim Benzema', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Isco', slotIndex: 8, nationality: 'Spain', clubAtTime: 'Real Madrid' },
      { name: 'Raphael Varane', slotIndex: 3, nationality: 'France', clubAtTime: 'Real Madrid' },
      { name: 'Casemiro', slotIndex: 5, nationality: 'Brazil', clubAtTime: 'Real Madrid' },
    ],
    source: 'Wikipedia match report + Managing Madrid retrospective + Marca archive, agree on the title-clinching starting XI.',
  },

  // 66. 2004-05 Premier League title decider watched from afar - Arsenal's "Invincibles" season finale draw at Highbury
  {
    id: 'epl-2004-arsenal-final',
    dateLabel: '2003-04 Arsenal Invincibles Finale',
    competition: 'Premier League',
    matchDate: '2004-05-15',
    team: 'Arsenal',
    opponent: 'Leicester City',
    scoreLine: 'Arsenal 2-1 Leicester City (unbeaten season completed)',
    venue: 'Highbury, London',
    formationLabel: '4-4-2',
    slots: [
      GK('Jens Lehmann'),
      { position: 'RB', name: 'Lauren', x: 84, y: 70 },
      { position: 'CB', name: 'Kolo Touré', x: 62, y: 74 },
      { position: 'CB', name: 'Sol Campbell', x: 38, y: 74 },
      { position: 'LB', name: 'Ashley Cole', x: 16, y: 70 },
      { position: 'RM', name: 'Freddie Ljungberg', x: 82, y: 48 },
      { position: 'CM', name: 'Patrick Vieira', x: 60, y: 52 },
      { position: 'CM', name: 'Gilberto Silva', x: 40, y: 52 },
      { position: 'LM', name: 'Robert Pires', x: 18, y: 48 },
      { position: 'ST', name: 'Thierry Henry', x: 60, y: 18 },
      { position: 'ST', name: 'Dennis Bergkamp', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Freddie Ljungberg', slotIndex: 5, nationality: 'Sweden', clubAtTime: 'Arsenal' },
      { name: 'Kolo Touré', slotIndex: 2, nationality: "Cote d'Ivoire", clubAtTime: 'Arsenal' },
      { name: 'Gilberto Silva', slotIndex: 7, nationality: 'Brazil', clubAtTime: 'Arsenal' },
    ],
    source: 'Wikipedia match report + Arsenal.com official retrospective + 11v11.com archive, unanimous on the final home match of the unbeaten season.',
  },

  // 67. 2017-18 Champions League Quarterfinal 2nd Leg - Roma 3-0 Barcelona (Roma completed a stunning comeback)
  {
    id: 'cl-2018-qf-roma',
    dateLabel: '2017-18 Champions League Quarterfinal',
    competition: 'UEFA Champions League',
    matchDate: '2018-04-10',
    team: 'Roma',
    opponent: 'Barcelona',
    scoreLine: 'Roma 3-0 Barcelona (4-4 on aggregate, Roma advance on away goals)',
    venue: 'Stadio Olimpico, Rome',
    formationLabel: '3-5-2',
    slots: [
      GK('Alisson'),
      { position: 'RWB', name: 'Alessandro Florenzi', x: 86, y: 52 },
      { position: 'CB', name: 'Kostas Manolas', x: 68, y: 76 },
      { position: 'CB', name: 'Federico Fazio', x: 50, y: 78 },
      { position: 'LWB', name: 'Aleksandar Kolarov', x: 14, y: 52 },
      { position: 'CM', name: 'Radja Nainggolan', x: 66, y: 50 },
      { position: 'CM', name: 'Daniele De Rossi', x: 50, y: 60 },
      { position: 'CM', name: 'Kevin Strootman', x: 34, y: 50 },
      { position: 'ST', name: 'Patrik Schick', x: 40, y: 16 },
      { position: 'ST', name: 'Edin Dzeko', x: 60, y: 16 },
      { position: 'CB', name: 'Juan Jesus', x: 32, y: 76 },
    ],
    blankCandidates: [
      { name: 'Kostas Manolas', slotIndex: 2, nationality: 'Greece', clubAtTime: 'Roma', aliases: ['Konstantinos Manolas'] },
      { name: 'Aleksandar Kolarov', slotIndex: 4, nationality: 'Serbia', clubAtTime: 'Roma' },
      { name: 'Edin Dzeko', slotIndex: 9, nationality: 'Bosnia and Herzegovina', clubAtTime: 'Roma' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 2. Roma played a 3-5-2: Juan Jesus and Schick started, Under came on and Perotti was not in the squad.',
  },

  // 68. 2018-19 Champions League Semifinal 2nd Leg - Ajax 2-3 Tottenham (Spurs advance on away goals)
  {
    id: 'cl-2019-semi-spurs',
    dateLabel: '2018-19 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2019-05-08',
    team: 'Tottenham Hotspur',
    opponent: 'Ajax',
    scoreLine: 'Ajax 2-3 Tottenham Hotspur (3-3 on aggregate, Spurs through on away goals)',
    venue: 'Johan Cruyff Arena, Amsterdam',
    formationLabel: '4-2-3-1',
    // Kane was injured and unavailable; Lucas Moura started up front and scored a hat-trick. Llorente came on at half-time (Round 1026, UEFA and ESPN).
    slots: [
      GK('Hugo Lloris'),
      { position: 'RB', name: 'Kieran Trippier', x: 84, y: 70 },
      { position: 'CB', name: 'Toby Alderweireld', x: 62, y: 74 },
      { position: 'CB', name: 'Jan Vertonghen', x: 38, y: 74 },
      { position: 'LB', name: 'Danny Rose', x: 16, y: 70 },
      { position: 'CDM', name: 'Moussa Sissoko', x: 62, y: 56 },
      { position: 'CDM', name: 'Victor Wanyama', x: 38, y: 56 },
      { position: 'LW', name: 'Son Heung-min', x: 20, y: 34 },
      { position: 'CAM', name: 'Dele Alli', x: 50, y: 34 },
      { position: 'ST', name: 'Lucas Moura', x: 50, y: 16 },
      { position: 'CAM', name: 'Christian Eriksen', x: 80, y: 34 },
    ],
    blankCandidates: [
      { name: 'Victor Wanyama', slotIndex: 6, nationality: 'Kenya', clubAtTime: 'Tottenham Hotspur' },
      { name: 'Toby Alderweireld', slotIndex: 2, nationality: 'Belgium', clubAtTime: 'Tottenham Hotspur' },
      { name: 'Kieran Trippier', slotIndex: 1, nationality: 'England', clubAtTime: 'Tottenham Hotspur' },
    ],
    source: 'Wikipedia dedicated match article + Tottenham Hotspur official retrospective, confirm Kane\'s absence and this starting XI.',
  },

  // 69. 2003-04 Champions League Final - Porto 3-0 Monaco (Mourinho's Porto)
  {
    id: 'cl-2004-final-porto',
    dateLabel: '2004 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2004-05-26',
    team: 'Porto',
    opponent: 'Monaco',
    scoreLine: 'Porto 3-0 Monaco',
    venue: 'Arena AufSchalke, Gelsenkirchen',
    formationLabel: '4-3-3',
    slots: [
      GK('Vitor Baia'),
      { position: 'RB', name: 'Paulo Ferreira', x: 84, y: 70 },
      { position: 'CB', name: 'Ricardo Carvalho', x: 62, y: 74 },
      { position: 'CB', name: 'Jorge Costa', x: 38, y: 74 },
      { position: 'LB', name: 'Nuno Valente', x: 16, y: 70 },
      { position: 'CDM', name: 'Costinha', x: 50, y: 58 },
      { position: 'CM', name: 'Maniche', x: 68, y: 50 },
      { position: 'CM', name: 'Deco', x: 32, y: 50 },
      { position: 'MF', name: 'Carlos Alberto', x: 80, y: 24 },
      { position: 'CF', name: 'Derlei', x: 50, y: 18 },
      { position: 'MF', name: 'Pedro Mendes', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Nuno Valente', slotIndex: 4, nationality: 'Portugal', clubAtTime: 'Porto' },
      { name: 'Ricardo Carvalho', slotIndex: 2, nationality: 'Portugal', clubAtTime: 'Porto' },
      { name: 'Maniche', slotIndex: 6, nationality: 'Portugal', clubAtTime: 'Porto' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 2. Carlos Alberto and Pedro Mendes started; Alenichev and McCarthy came on. No host publishes the shape.',
  },

  // 70. 2005-06 Champions League Final - Barcelona 2-1 Arsenal
  {
    id: 'cl-2006-final-barca',
    dateLabel: '2006 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2006-05-17',
    team: 'Barcelona',
    opponent: 'Arsenal',
    scoreLine: 'Barcelona 2-1 Arsenal',
    venue: 'Stade de France, Saint-Denis',
    formationLabel: '4-3-3',
    // Arsenal's Jens Lehmann was sent off early (18th min); this is Barcelona's starting XI, unaffected by the red card timing.
    slots: [
      GK('Victor Valdes'),
      { position: 'RB', name: 'Oleguer', x: 84, y: 70 },
      { position: 'CB', name: 'Rafael Marquez', x: 62, y: 74 },
      { position: 'CB', name: 'Carles Puyol', x: 38, y: 74 },
      { position: 'LB', name: 'Giovanni van Bronckhorst', x: 16, y: 70 },
      { position: 'CDM', name: 'Edmilson', x: 50, y: 58 },
      { position: 'CM', name: 'Deco', x: 68, y: 50 },
      { position: 'MF', name: 'Mark van Bommel', x: 32, y: 50 },
      { position: 'RW', name: 'Ludovic Giuly', x: 80, y: 24 },
      { position: 'CF', name: 'Samuel Eto\'o', x: 50, y: 18 },
      { position: 'LW', name: 'Ronaldinho', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Oleguer', slotIndex: 1, nationality: 'Spain', clubAtTime: 'Barcelona' },
      { name: 'Ludovic Giuly', slotIndex: 8, nationality: 'France', clubAtTime: 'Barcelona' },
      { name: 'Carles Puyol', slotIndex: 3, nationality: 'Spain', clubAtTime: 'Barcelona' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 2. van Bronckhorst and van Bommel started; Belletti came on and scored, Xavi stayed on the bench.',
  },

  // 71. 2007-08 Champions League Semifinal - Chelsea's run to the all-English final, 2nd leg vs Liverpool
  {
    id: 'cl-2008-semi-chelsea',
    dateLabel: '2007-08 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2008-04-30',
    team: 'Chelsea',
    opponent: 'Liverpool',
    scoreLine: 'Chelsea 3-2 Liverpool, AET (Chelsea win 4-3 on aggregate)',
    venue: 'Stamford Bridge, London',
    formationLabel: '4-3-3',
    slots: [
      GK('Petr Cech'),
      { position: 'RB', name: 'Michael Essien', x: 84, y: 70 },
      { position: 'CB', name: 'Ricardo Carvalho', x: 62, y: 74 },
      { position: 'CB', name: 'John Terry', x: 38, y: 74 },
      { position: 'LB', name: 'Ashley Cole', x: 16, y: 70 },
      { position: 'CDM', name: 'Claude Makelele', x: 50, y: 58 },
      { position: 'CM', name: 'Frank Lampard', x: 32, y: 50 },
      { position: 'RW', name: 'Joe Cole', x: 80, y: 24 },
      { position: 'CM', name: 'Michael Ballack', x: 68, y: 50 },
      { position: 'CF', name: 'Didier Drogba', x: 50, y: 18 },
      { position: 'LW', name: 'Salomon Kalou', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Michael Essien', slotIndex: 1, nationality: 'Ghana', clubAtTime: 'Chelsea' },
      { name: 'Joe Cole', slotIndex: 7, nationality: 'England', clubAtTime: 'Chelsea' },
      { name: 'Ricardo Carvalho', slotIndex: 2, nationality: 'Portugal', clubAtTime: 'Chelsea' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 2. Ashley Cole and Ballack started; Bridge was not in the squad and Malouda came on.',
  },

  // 72. 2009-10 Champions League Semifinal 1st Leg - Inter Milan 3-1 Barcelona
  {
    id: 'cl-2010-semi-inter',
    dateLabel: '2009-10 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2010-04-20',
    team: 'Inter Milan',
    opponent: 'Barcelona',
    scoreLine: 'Inter Milan 3-1 Barcelona',
    venue: 'San Siro, Milan',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Julio Cesar'),
      { position: 'RB', name: 'Maicon', x: 84, y: 70 },
      { position: 'CB', name: 'Lucio', x: 62, y: 74 },
      { position: 'CB', name: 'Walter Samuel', x: 38, y: 74 },
      { position: 'LB', name: 'Javier Zanetti', x: 16, y: 70 },
      { position: 'CDM', name: 'Esteban Cambiasso', x: 62, y: 56 },
      { position: 'CDM', name: 'Thiago Motta', x: 38, y: 56 },
      { position: 'LW', name: 'Goran Pandev', x: 20, y: 34 },
      { position: 'CAM', name: 'Wesley Sneijder', x: 50, y: 34 },
      { position: 'RW', name: "Samuel Eto'o", x: 80, y: 34 },
      { position: 'ST', name: 'Diego Milito', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Goran Pandev', slotIndex: 7, nationality: 'North Macedonia', clubAtTime: 'Inter Milan' },
      { name: 'Thiago Motta', slotIndex: 6, nationality: 'Brazil', clubAtTime: 'Inter Milan' },
      { name: 'Walter Samuel', slotIndex: 3, nationality: 'Argentina', clubAtTime: 'Inter Milan' },
    ],
    source: "Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Zanetti, not Chivu, at left-back; Pandev left, Eto'o right.",
  },

  // 73. 2013-14 Champions League Semifinal - Real Madrid's La Decima run, semifinal vs Bayern Munich 2nd leg
  {
    id: 'cl-2014-semi-real',
    dateLabel: '2013-14 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2014-04-29',
    team: 'Real Madrid',
    opponent: 'Bayern Munich',
    scoreLine: 'Real Madrid 4-0 Bayern Munich (Real Madrid win 5-0 on aggregate)',
    venue: 'Allianz Arena, Munich',
    formationLabel: '4-3-3',
    slots: [
      GK('Iker Casillas'),
      { position: 'RB', name: 'Daniel Carvajal', x: 84, y: 70 },
      { position: 'CB', name: 'Sergio Ramos', x: 62, y: 74 },
      { position: 'CB', name: 'Pepe', x: 38, y: 74 },
      { position: 'LB', name: 'Fabio Coentrao', x: 16, y: 70 },
      { position: 'CDM', name: 'Xabi Alonso', x: 50, y: 58 },
      { position: 'CM', name: 'Luka Modric', x: 68, y: 50 },
      { position: 'CM', name: 'Angel Di Maria', x: 32, y: 50 },
      { position: 'LW', name: 'Cristiano Ronaldo', x: 20, y: 24 },
      { position: 'ST', name: 'Karim Benzema', x: 50, y: 18 },
      { position: 'RW', name: 'Gareth Bale', x: 80, y: 24 },
    ],
    blankCandidates: [
      { name: 'Fabio Coentrao', slotIndex: 4, nationality: 'Portugal', clubAtTime: 'Real Madrid' },
      { name: 'Angel Di Maria', slotIndex: 7, nationality: 'Argentina', clubAtTime: 'Real Madrid' },
      { name: 'Xabi Alonso', slotIndex: 5, nationality: 'Spain', clubAtTime: 'Real Madrid' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Pepe started, Varane came on; the second leg was in Munich.',
  },

  // 74. 2016-17 Champions League Round of 16 - Barcelona 6-1 PSG ("La Remontada")
  {
    id: 'cl-2017-r16-barca',
    dateLabel: '2016-17 Champions League Round of 16',
    competition: 'UEFA Champions League',
    matchDate: '2017-03-08',
    team: 'Barcelona',
    opponent: 'Paris Saint-Germain',
    scoreLine: 'Barcelona 6-1 Paris Saint-Germain (Barcelona win 6-5 on aggregate)',
    venue: 'Camp Nou, Barcelona',
    formationLabel: '',
    slots: [
      GK('Marc-Andre ter Stegen'),
      { position: 'CB', name: 'Samuel Umtiti', x: 32, y: 76 },
      { position: 'CB', name: 'Gerard Pique', x: 50, y: 78 },
      { position: 'CB', name: 'Javier Mascherano', x: 68, y: 76 },
      { position: 'RM', name: 'Rafinha', x: 86, y: 44 },
      { position: 'CDM', name: 'Sergio Busquets', x: 50, y: 62 },
      { position: 'CM', name: 'Ivan Rakitic', x: 64, y: 50 },
      { position: 'CM', name: 'Andres Iniesta', x: 36, y: 50 },
      { position: 'ST', name: 'Lionel Messi', x: 60, y: 18 },
      { position: 'ST', name: 'Luis Suarez', x: 40, y: 18 },
      { position: 'LM', name: 'Neymar', x: 14, y: 44 },
    ],
    // Sergi Roberto came OFF THE BENCH (76') and scored the injury-time winner; he did not start. Round 1026: UEFA and ESPN, back three of Mascherano, Pique and Umtiti.
    blankCandidates: [
      { name: 'Ivan Rakitic', slotIndex: 6, nationality: 'Croatia', clubAtTime: 'Barcelona' },
      { name: 'Javier Mascherano', slotIndex: 3, nationality: 'Argentina', clubAtTime: 'Barcelona' },
      { name: 'Samuel Umtiti', slotIndex: 1, nationality: 'France', clubAtTime: 'Barcelona' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Umtiti and Rafinha started; Sergi Roberto came on.',
  },

  // 75. 2018-19 Champions League Quarterfinal 2nd Leg - Barcelona 3-0 Manchester United
  {
    id: 'cl-2019-qf-barca',
    dateLabel: '2018-19 Champions League Quarterfinal',
    competition: 'UEFA Champions League',
    matchDate: '2019-04-16',
    team: 'Barcelona',
    opponent: 'Manchester United',
    scoreLine: 'Barcelona 3-0 Manchester United (Barcelona win 4-0 on aggregate)',
    venue: 'Camp Nou, Barcelona',
    formationLabel: '4-3-3',
    slots: [
      GK('Marc-Andre ter Stegen'),
      { position: 'RB', name: 'Sergi Roberto', x: 84, y: 70 },
      { position: 'CB', name: 'Gerard Pique', x: 62, y: 74 },
      { position: 'CB', name: 'Clément Lenglet', x: 38, y: 74 },
      { position: 'LB', name: 'Jordi Alba', x: 16, y: 70 },
      { position: 'CDM', name: 'Sergio Busquets', x: 50, y: 58 },
      { position: 'CM', name: 'Arthur Melo', x: 32, y: 50 },
      { position: 'CM', name: 'Ivan Rakitic', x: 68, y: 50 },
      { position: 'RW', name: 'Lionel Messi', x: 80, y: 24 },
      { position: 'CF', name: 'Luis Suarez', x: 50, y: 18 },
      { position: 'LW', name: 'Philippe Coutinho', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Clément Lenglet', slotIndex: 3, nationality: 'France', clubAtTime: 'Barcelona' },
      { name: 'Philippe Coutinho', slotIndex: 10, nationality: 'Brazil', clubAtTime: 'Barcelona' },
      { name: 'Jordi Alba', slotIndex: 4, nationality: 'Spain', clubAtTime: 'Barcelona' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Arthur, not Vidal, started in midfield.',
  },

  // 76. 2019-20 La Liga title decider - Real Madrid clinch on the resumption match after COVID stoppage
  {
    id: 'laliga-2020-real-title',
    dateLabel: '2019-20 La Liga Title Decider',
    competition: 'La Liga',
    matchDate: '2020-07-16',
    team: 'Real Madrid',
    opponent: 'Villarreal',
    scoreLine: 'Real Madrid 2-1 Villarreal (title clinched)',
    venue: 'Alfredo Di Stefano Stadium, Madrid',
    formationLabel: '4-3-3',
    slots: [
      GK('Thibaut Courtois'),
      { position: 'RB', name: 'Daniel Carvajal', x: 84, y: 70 },
      { position: 'CB', name: 'Raphael Varane', x: 62, y: 74 },
      { position: 'CB', name: 'Sergio Ramos', x: 38, y: 74 },
      { position: 'LB', name: 'Ferland Mendy', x: 16, y: 70 },
      { position: 'CDM', name: 'Casemiro', x: 50, y: 58 },
      { position: 'CM', name: 'Toni Kroos', x: 68, y: 50 },
      { position: 'CM', name: 'Luka Modric', x: 32, y: 50 },
      { position: 'RW', name: 'Rodrygo', x: 80, y: 24 },
      { position: 'ST', name: 'Karim Benzema', x: 50, y: 18 },
      { position: 'LW', name: 'Eden Hazard', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Ferland Mendy', slotIndex: 4, nationality: 'France', clubAtTime: 'Real Madrid' },
      { name: 'Raphael Varane', slotIndex: 2, nationality: 'France', clubAtTime: 'Real Madrid' },
      { name: 'Casemiro', slotIndex: 5, nationality: 'Brazil', clubAtTime: 'Real Madrid' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Rodrygo and Hazard started; Valverde and Vinicius came on.',
  },

  // 77. 2020-21 Serie A title run-in - Inter win at Crotone, the Scudetto confirmed a day later
  {
    id: 'seriea-2021-inter-title',
    dateLabel: '2020-21 Serie A Title Run-in',
    competition: 'Serie A',
    matchDate: '2021-05-01',
    team: 'Inter Milan',
    opponent: 'Crotone',
    scoreLine: 'Crotone 0-2 Inter Milan',
    venue: 'Stadio Ezio Scida, Crotone',
    formationLabel: '3-5-2',
    slots: [
      GK('Samir Handanovic'),
      { position: 'CB', name: 'Milan Skriniar', x: 68, y: 76 },
      { position: 'CB', name: 'Stefan de Vrij', x: 50, y: 78 },
      { position: 'CB', name: 'Alessandro Bastoni', x: 32, y: 76 },
      { position: 'RWB', name: 'Achraf Hakimi', x: 86, y: 52 },
      { position: 'CM', name: 'Marcelo Brozovic', x: 50, y: 60 },
      { position: 'CM', name: 'Nicolò Barella', x: 64, y: 50 },
      { position: 'LWB', name: 'Matteo Darmian', x: 14, y: 52 },
      { position: 'CM', name: 'Stefano Sensi', x: 36, y: 50 },
      { position: 'ST', name: 'Romelu Lukaku', x: 60, y: 16 },
      { position: 'ST', name: 'Lautaro Martinez', x: 40, y: 16 },
    ],
    blankCandidates: [
      { name: 'Alessandro Bastoni', slotIndex: 3, nationality: 'Italy', clubAtTime: 'Inter Milan' },
      { name: 'Achraf Hakimi', slotIndex: 4, nationality: 'Morocco', clubAtTime: 'Inter Milan' },
      { name: 'Nicolò Barella', slotIndex: 6, nationality: 'Italy', clubAtTime: 'Inter Milan' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Darmian and Sensi started at Crotone; Perisic and Eriksen came on.',
  },

  // 78. 2022-23 Bundesliga title decider - Bayern Munich win the title on the final day
  {
    id: 'bundesliga-2023-bayern-title',
    dateLabel: '2022-23 Bundesliga Title Decider',
    competition: 'Bundesliga',
    matchDate: '2023-05-27',
    team: 'Bayern Munich',
    opponent: 'FC Koln',
    scoreLine: 'FC Koln 1-2 Bayern Munich (title clinched)',
    venue: 'RheinEnergieStadion, Cologne',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Yann Sommer'),
      { position: 'RB', name: 'Benjamin Pavard', x: 84, y: 70 },
      { position: 'CB', name: 'Dayot Upamecano', x: 62, y: 74 },
      { position: 'CB', name: 'Matthijs de Ligt', x: 38, y: 74 },
      { position: 'LB', name: 'Noussair Mazraoui', x: 16, y: 70 },
      { position: 'CDM', name: 'Joshua Kimmich', x: 62, y: 56 },
      { position: 'CDM', name: 'Ryan Gravenberch', x: 38, y: 56 },
      { position: 'RW', name: 'Leroy Sane', x: 80, y: 34 },
      { position: 'CAM', name: 'Thomas Muller', x: 50, y: 34 },
      { position: 'LW', name: 'Kingsley Coman', x: 20, y: 34 },
      { position: 'ST', name: 'Serge Gnabry', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Matthijs de Ligt', slotIndex: 3, nationality: 'Netherlands', clubAtTime: 'Bayern Munich' },
      { name: 'Dayot Upamecano', slotIndex: 2, nationality: 'France', clubAtTime: 'Bayern Munich' },
      { name: 'Kingsley Coman', slotIndex: 9, nationality: 'France', clubAtTime: 'Bayern Munich' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Mazraoui, Gravenberch, Sane and Muller started, Gnabry up front; the match was in Cologne.',
  },

  // 79. 2012-13 Champions League Semifinal 1st Leg - Bayern Munich 4-0 Barcelona
  {
    id: 'cl-2013-semi-bayern',
    dateLabel: '2012-13 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2013-04-23',
    team: 'Bayern Munich',
    opponent: 'Barcelona',
    scoreLine: 'Bayern Munich 4-0 Barcelona',
    venue: 'Allianz Arena, Munich',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Manuel Neuer'),
      { position: 'RB', name: 'Philipp Lahm', x: 84, y: 70 },
      { position: 'CB', name: 'Jerome Boateng', x: 62, y: 74 },
      { position: 'CB', name: 'Dante', x: 38, y: 74 },
      { position: 'LB', name: 'David Alaba', x: 16, y: 70 },
      { position: 'CDM', name: 'Bastian Schweinsteiger', x: 38, y: 56 },
      { position: 'CDM', name: 'Javi Martinez', x: 62, y: 56 },
      { position: 'LW', name: 'Franck Ribery', x: 20, y: 34 },
      { position: 'CAM', name: 'Thomas Muller', x: 50, y: 34 },
      { position: 'RW', name: 'Arjen Robben', x: 80, y: 34 },
      { position: 'ST', name: 'Mario Gomez', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Dante', slotIndex: 3, nationality: 'Brazil', clubAtTime: 'Bayern Munich' },
      { name: 'Javi Martinez', slotIndex: 6, nationality: 'Spain', clubAtTime: 'Bayern Munich' },
      { name: 'Mario Gomez', slotIndex: 10, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Gomez, not Mandzukic, started up front.',
  },

  // 80. 2010-11 Champions League Semifinal 1st Leg - Real Madrid 0-2 Barcelona
  {
    id: 'cl-2011-semi-barca',
    dateLabel: '2010-11 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2011-04-27',
    team: 'Barcelona',
    opponent: 'Real Madrid',
    scoreLine: 'Real Madrid 0-2 Barcelona',
    venue: 'Santiago Bernabeu, Madrid',
    formationLabel: '4-3-3',
    slots: [
      GK('Victor Valdes'),
      { position: 'RB', name: 'Dani Alves', x: 84, y: 70 },
      { position: 'CB', name: 'Gerard Pique', x: 62, y: 74 },
      { position: 'CB', name: 'Javier Mascherano', x: 38, y: 74 },
      { position: 'LB', name: 'Carles Puyol', x: 16, y: 70 },
      { position: 'CDM', name: 'Sergio Busquets', x: 50, y: 58 },
      { position: 'CM', name: 'Xavi', x: 68, y: 50 },
      { position: 'CM', name: 'Seydou Keita', x: 32, y: 50 },
      { position: 'RW', name: 'Pedro', x: 80, y: 24 },
      { position: 'CF', name: 'Lionel Messi', x: 50, y: 18 },
      { position: 'LW', name: 'David Villa', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Pedro', slotIndex: 8, nationality: 'Spain', clubAtTime: 'Barcelona' },
      { name: 'Dani Alves', slotIndex: 1, nationality: 'Brazil', clubAtTime: 'Barcelona' },
      { name: 'Javier Mascherano', slotIndex: 3, nationality: 'Argentina', clubAtTime: 'Barcelona' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Mascherano at centre-back, Puyol at left-back, Keita in midfield; Abidal and Iniesta did not play.',
  },

  // 81. 2016-17 Champions League Round of 16, 2nd Leg - Monaco 3-1 Manchester City (Monaco advance on away goals)
  {
    id: 'cl-2017-qf-monaco',
    dateLabel: '2016-17 Champions League Round of 16',
    competition: 'UEFA Champions League',
    matchDate: '2017-03-15',
    team: 'Monaco',
    opponent: 'Manchester City',
    scoreLine: 'Monaco 3-1 Manchester City (Monaco win 6-6 on aggregate, away goals)',
    venue: 'Stade Louis II, Monaco',
    formationLabel: '4-4-2',
    slots: [
      GK('Danijel Subasic'),
      { position: 'RB', name: 'Djibril Sidibe', x: 84, y: 70 },
      { position: 'CB', name: 'Jemerson', x: 38, y: 74 },
      { position: 'CB', name: 'Andrea Raggi', x: 62, y: 74 },
      { position: 'LB', name: 'Benjamin Mendy', x: 16, y: 70 },
      { position: 'LM', name: 'Thomas Lemar', x: 18, y: 48 },
      { position: 'CM', name: 'Fabinho', x: 60, y: 52 },
      { position: 'CM', name: 'Tiemoue Bakayoko', x: 40, y: 52 },
      { position: 'RM', name: 'Bernardo Silva', x: 82, y: 48 },
      { position: 'ST', name: 'Valere Germain', x: 60, y: 18 },
      { position: 'ST', name: 'Kylian Mbappe', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Djibril Sidibe', slotIndex: 1, nationality: 'France', clubAtTime: 'Monaco' },
      { name: 'Tiemoue Bakayoko', slotIndex: 7, nationality: 'France', clubAtTime: 'Monaco' },
      { name: 'Thomas Lemar', slotIndex: 5, nationality: 'France', clubAtTime: 'Monaco' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Jemerson and Germain started, Lemar on the left and Bernardo Silva on the right.',
  },

  // 82. 2011-12 Champions League Semifinal 2nd Leg - Barcelona 2-2 Chelsea
  {
    id: 'cl-2012-semi-chelsea',
    dateLabel: '2011-12 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2012-04-24',
    team: 'Chelsea',
    opponent: 'Barcelona',
    scoreLine: 'Barcelona 2-2 Chelsea (Chelsea win 3-2 on aggregate)',
    venue: 'Camp Nou, Barcelona',
    formationLabel: '4-5-1',
    // Terry was sent off in the first half; this is the starting XI before the red card. Ramires scored the famous chip in first-half stoppage time.
    slots: [
      GK('Petr Cech'),
      { position: 'RB', name: 'Branislav Ivanovic', x: 84, y: 70 },
      { position: 'CB', name: 'Gary Cahill', x: 62, y: 74 },
      { position: 'CB', name: 'John Terry', x: 38, y: 74 },
      { position: 'LB', name: 'Ashley Cole', x: 16, y: 70 },
      { position: 'LM', name: 'Ramires', x: 16, y: 48 },
      { position: 'CM', name: 'Frank Lampard', x: 64, y: 56 },
      { position: 'CDM', name: 'John Obi Mikel', x: 50, y: 62 },
      { position: 'CM', name: 'Raul Meireles', x: 36, y: 56 },
      { position: 'RM', name: 'Juan Mata', x: 84, y: 48 },
      { position: 'ST', name: 'Didier Drogba', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Raul Meireles', slotIndex: 8, nationality: 'Portugal', clubAtTime: 'Chelsea' },
      { name: 'Branislav Ivanovic', slotIndex: 1, nationality: 'Serbia', clubAtTime: 'Chelsea' },
      { name: 'Gary Cahill', slotIndex: 2, nationality: 'England', clubAtTime: 'Chelsea' },
    ],
    source: 'ESPN match page and Sky Sports lineups for Barcelona 2-2 Chelsea, 24 April 2012: Cech; Ivanovic, Cahill, Terry, Cole; Ramires, Lampard, Mikel, Meireles, Mata; Drogba.',
  },

  // 83. 2014-15 Champions League Final - Barcelona's semifinal 2nd leg vs Bayern Munich (Messi's iconic double)
  {
    id: 'cl-2015-semi-barca',
    dateLabel: '2014-15 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2015-05-06',
    team: 'Barcelona',
    opponent: 'Bayern Munich',
    scoreLine: 'Barcelona 3-0 Bayern Munich (Barcelona win 5-3 on aggregate)',
    venue: 'Camp Nou, Barcelona',
    formationLabel: '4-3-3',
    slots: [
      GK('Marc-Andre ter Stegen'),
      { position: 'RB', name: 'Dani Alves', x: 84, y: 70 },
      { position: 'CB', name: 'Gerard Pique', x: 62, y: 74 },
      { position: 'CB', name: 'Javier Mascherano', x: 38, y: 74 },
      { position: 'LB', name: 'Jordi Alba', x: 16, y: 70 },
      { position: 'CDM', name: 'Sergio Busquets', x: 50, y: 58 },
      { position: 'CM', name: 'Ivan Rakitic', x: 68, y: 50 },
      { position: 'CM', name: 'Andres Iniesta', x: 32, y: 50 },
      { position: 'RW', name: 'Lionel Messi', x: 80, y: 24 },
      { position: 'CF', name: 'Luis Suarez', x: 50, y: 18 },
      { position: 'LW', name: 'Neymar', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Ivan Rakitic', slotIndex: 6, nationality: 'Croatia', clubAtTime: 'Barcelona' },
      { name: 'Javier Mascherano', slotIndex: 3, nationality: 'Argentina', clubAtTime: 'Barcelona' },
      { name: 'Jordi Alba', slotIndex: 4, nationality: 'Spain', clubAtTime: 'Barcelona' },
    ],
    source: 'Wikipedia dedicated match article + UEFA.com archive, agree on the starting XI for Messi\'s two famous goals.',
  },

  // 84. 2019-20 Champions League Round of 16 2nd Leg - Liverpool 2-3 Atletico Madrid AET (Liverpool eliminated, Atletico advance)
  {
    id: 'cl-2020-r16-atletico',
    dateLabel: '2019-20 Champions League Round of 16',
    competition: 'UEFA Champions League',
    matchDate: '2020-03-11',
    team: 'Atletico Madrid',
    opponent: 'Liverpool',
    scoreLine: 'Liverpool 2-3 Atletico Madrid, AET (Atletico win 4-2 on aggregate)',
    venue: 'Anfield, Liverpool',
    formationLabel: '4-4-2',
    slots: [
      GK('Jan Oblak'),
      { position: 'RB', name: 'Kieran Trippier', x: 84, y: 70 },
      { position: 'CB', name: 'Stefan Savic', x: 62, y: 74 },
      { position: 'CB', name: 'Felipe', x: 38, y: 74 },
      { position: 'LB', name: 'Renan Lodi', x: 16, y: 70 },
      { position: 'RM', name: 'Koke', x: 82, y: 48 },
      { position: 'CM', name: 'Thomas Partey', x: 60, y: 52 },
      { position: 'CM', name: 'Saul Niguez', x: 40, y: 52 },
      { position: 'LM', name: 'Angel Correa', x: 18, y: 48 },
      { position: 'ST', name: 'Joao Felix', x: 40, y: 18 },
      { position: 'ST', name: 'Diego Costa', x: 60, y: 18 },
    ],
    blankCandidates: [
      { name: 'Renan Lodi', slotIndex: 4, nationality: 'Brazil', clubAtTime: 'Atletico Madrid' },
      { name: 'Angel Correa', slotIndex: 8, nationality: 'Argentina', clubAtTime: 'Atletico Madrid' },
      { name: 'Koke', slotIndex: 5, nationality: 'Spain', clubAtTime: 'Atletico Madrid' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Koke and Joao Felix started; Llorente came off the bench for his brace. Played at Anfield.',
  },

  // 85. 2020-21 Champions League Final - Chelsea's semifinal 1st leg vs Real Madrid
  {
    id: 'cl-2021-semi-chelsea',
    dateLabel: '2020-21 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2021-04-27',
    team: 'Chelsea',
    opponent: 'Real Madrid',
    scoreLine: 'Real Madrid 1-1 Chelsea',
    venue: 'Alfredo Di Stefano Stadium, Madrid',
    formationLabel: '3-4-2-1',
    slots: [
      GK('Edouard Mendy'),
      { position: 'CB', name: 'Andreas Christensen', x: 68, y: 76 },
      { position: 'CB', name: 'Thiago Silva', x: 50, y: 78 },
      { position: 'CB', name: 'Antonio Rudiger', x: 32, y: 76 },
      { position: 'RM', name: 'Cesar Azpilicueta', x: 86, y: 52 },
      { position: 'CM', name: 'N\'Golo Kante', x: 62, y: 56 },
      { position: 'CM', name: 'Jorginho', x: 38, y: 56 },
      { position: 'LM', name: 'Ben Chilwell', x: 14, y: 52 },
      { position: 'CAM', name: 'Mason Mount', x: 38, y: 32 },
      { position: 'CAM', name: 'Christian Pulisic', x: 62, y: 32 },
      { position: 'CF', name: 'Timo Werner', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Antonio Rudiger', slotIndex: 3, nationality: 'Germany', clubAtTime: 'Chelsea' },
      { name: 'Mason Mount', slotIndex: 8, nationality: 'England', clubAtTime: 'Chelsea' },
      { name: 'Timo Werner', slotIndex: 10, nationality: 'Germany', clubAtTime: 'Chelsea' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. First leg in Madrid: Christensen, Azpilicueta at wing-back and Pulisic started; Reece James and Havertz came on.',
  },

  // 86. 2015-16 Premier League - Swansea 0-3 Leicester City, a Mahrez hat-trick in the title season
  {
    id: 'epl-2016-leicester-swansea',
    dateLabel: '2015-16 Premier League Title Run',
    competition: 'Premier League',
    matchDate: '2015-12-05',
    team: 'Leicester City',
    opponent: 'Swansea City',
    scoreLine: 'Swansea City 0-3 Leicester City',
    venue: 'Liberty Stadium, Swansea',
    formationLabel: '4-4-2',
    slots: [
      GK('Kasper Schmeichel'),
      { position: 'RB', name: 'Danny Simpson', x: 84, y: 70 },
      { position: 'CB', name: 'Wes Morgan', x: 62, y: 74 },
      { position: 'CB', name: 'Robert Huth', x: 38, y: 74 },
      { position: 'LB', name: 'Christian Fuchs', x: 16, y: 70 },
      { position: 'RM', name: 'Riyad Mahrez', x: 82, y: 48 },
      { position: 'CM', name: 'Danny Drinkwater', x: 60, y: 52 },
      { position: 'CM', name: 'N\'Golo Kante', x: 40, y: 52 },
      { position: 'LM', name: 'Marc Albrighton', x: 18, y: 48 },
      { position: 'ST', name: 'Jamie Vardy', x: 40, y: 18 },
      { position: 'ST', name: 'Leonardo Ulloa', x: 60, y: 18 },
    ],
    blankCandidates: [
      { name: 'Danny Drinkwater', slotIndex: 6, nationality: 'England', clubAtTime: 'Leicester City' },
      { name: 'Christian Fuchs', slotIndex: 4, nationality: 'Austria', clubAtTime: 'Leicester City' },
      { name: 'Riyad Mahrez', slotIndex: 5, nationality: 'Algeria', clubAtTime: 'Leicester City' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Swansea 0-3 Leicester at the Liberty Stadium, Mahrez hat-trick; Ulloa, not Okazaki, started.',
  },

  // 87. 2017-18 Premier League - Manchester City's 100-point "Centurions" season, record-breaking home win
  {
    id: 'epl-2018-city-southampton',
    dateLabel: '2017-18 Premier League "Centurions" Season',
    competition: 'Premier League',
    matchDate: '2018-05-13',
    team: 'Manchester City',
    opponent: 'Southampton',
    scoreLine: 'Southampton 0-1 Manchester City (100th point of the season, a Premier League record)',
    venue: 'St Mary\'s Stadium, Southampton',
    formationLabel: '4-3-3',
    // Gabriel Jesus scored the stoppage-time winner as a SUBSTITUTE; he did not start. Bravo started in goal, not Ederson.
    slots: [
      GK('Claudio Bravo'),
      { position: 'RB', name: 'Danilo', x: 84, y: 70 },
      { position: 'CB', name: 'John Stones', x: 62, y: 74 },
      { position: 'CB', name: 'Aymeric Laporte', x: 38, y: 74 },
      { position: 'LB', name: 'Fabian Delph', x: 16, y: 70 },
      { position: 'CDM', name: 'Fernandinho', x: 50, y: 58 },
      { position: 'CM', name: 'Kevin De Bruyne', x: 68, y: 50 },
      { position: 'CM', name: 'Ilkay Gundogan', x: 32, y: 50 },
      { position: 'RW', name: 'Bernardo Silva', x: 80, y: 24 },
      { position: 'CF', name: 'Raheem Sterling', x: 50, y: 18 },
      { position: 'LW', name: 'Leroy Sane', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Danilo', slotIndex: 1, nationality: 'Brazil', clubAtTime: 'Manchester City' },
      { name: 'Aymeric Laporte', slotIndex: 3, nationality: 'France', clubAtTime: 'Manchester City' },
      { name: 'Claudio Bravo', slotIndex: 0, nationality: 'Chile', clubAtTime: 'Manchester City' },
    ],
    source: 'Sky Sports match report and lineups for Southampton 0-1 Manchester City, 13 May 2018: Bravo; Danilo, Stones, Laporte, Delph; Fernandinho, Gundogan, De Bruyne; Bernardo Silva, Sterling, Sane. Jesus scored the 90+4 winner off the bench.',
  },

  // 88. 2022-23 Premier League Title Decider - Manchester City lift the trophy against Chelsea with a rotated side (the title was already won)
  {
    id: 'epl-2023-city-title',
    dateLabel: '2022-23 Premier League Trophy Day',
    competition: 'Premier League',
    matchDate: '2023-05-21',
    team: 'Manchester City',
    opponent: 'Chelsea',
    scoreLine: 'Manchester City 1-0 Chelsea',
    venue: 'Etihad Stadium, Manchester',
    formationLabel: '3-4-3 diamond',
    slots: [
      GK('Stefan Ortega'),
      { position: 'CB', name: 'Kyle Walker', x: 68, y: 76 },
      { position: 'CB', name: 'Manuel Akanji', x: 50, y: 78 },
      { position: 'CB', name: 'Aymeric Laporte', x: 32, y: 76 },
      { position: 'LM', name: 'Sergio Gomez', x: 14, y: 50 },
      { position: 'CDM', name: 'Kalvin Phillips', x: 50, y: 60 },
      { position: 'RM', name: 'Rico Lewis', x: 86, y: 50 },
      { position: 'CAM', name: 'Phil Foden', x: 50, y: 40 },
      { position: 'RW', name: 'Riyad Mahrez', x: 80, y: 22 },
      { position: 'ST', name: 'Julián Alvarez', x: 50, y: 16 },
      { position: 'LW', name: 'Cole Palmer', x: 20, y: 22 },
    ],
    blankCandidates: [
      { name: 'Manuel Akanji', slotIndex: 2, nationality: 'Switzerland', clubAtTime: 'Manchester City' },
      { name: 'Phil Foden', slotIndex: 7, nationality: 'England', clubAtTime: 'Manchester City' },
      { name: 'Julián Alvarez', slotIndex: 9, nationality: 'Argentina', clubAtTime: 'Manchester City' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Trophy day with a rotated side: only Walker of the old entry started. The title was won the day before.',
  },

  // 89. 2018-19 Serie A Title Decider - Juventus clinch an eighth straight Scudetto
  {
    id: 'seriea-2019-juve-title',
    dateLabel: '2018-19 Serie A Title Decider',
    competition: 'Serie A',
    matchDate: '2019-04-20',
    team: 'Juventus',
    opponent: 'Fiorentina',
    scoreLine: 'Juventus 2-1 Fiorentina (Scudetto clinched)',
    venue: 'Allianz Stadium, Turin',
    formationLabel: '4-4-2',
    slots: [
      GK('Wojciech Szczesny'),
      { position: 'RB', name: 'João Cancelo', x: 84, y: 70 },
      { position: 'CB', name: 'Daniele Rugani', x: 62, y: 74 },
      { position: 'CB', name: 'Leonardo Bonucci', x: 38, y: 74 },
      { position: 'LB', name: 'Alex Sandro', x: 16, y: 70 },
      { position: 'CM', name: 'Miralem Pjanic', x: 40, y: 52 },
      { position: 'LM', name: 'Blaise Matuidi', x: 18, y: 48 },
      { position: 'CM', name: 'Emre Can', x: 60, y: 52 },
      { position: 'RM', name: 'Juan Cuadrado', x: 82, y: 48 },
      { position: 'ST', name: 'Cristiano Ronaldo', x: 40, y: 18 },
      { position: 'ST', name: 'Federico Bernardeschi', x: 60, y: 18 },
    ],
    blankCandidates: [
      { name: 'João Cancelo', slotIndex: 1, nationality: 'Portugal', clubAtTime: 'Juventus' },
      { name: 'Federico Bernardeschi', slotIndex: 10, nationality: 'Italy', clubAtTime: 'Juventus' },
      { name: 'Miralem Pjanic', slotIndex: 5, nationality: 'Bosnia and Herzegovina', clubAtTime: 'Juventus' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Rugani and Emre Can started in a 4-4-2; Chiellini did not play, Bentancur came on.',
  },

  // 90. 2019-20 Bundesliga Title Decider - Bayern Munich secure an eighth straight title
  {
    id: 'bundesliga-2020-bayern-title',
    dateLabel: '2019-20 Bundesliga Title Decider',
    competition: 'Bundesliga',
    matchDate: '2020-06-16',
    team: 'Bayern Munich',
    opponent: 'Werder Bremen',
    scoreLine: 'Werder Bremen 0-1 Bayern Munich (title clinched)',
    venue: 'Weserstadion, Bremen',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Manuel Neuer'),
      { position: 'RB', name: 'Benjamin Pavard', x: 84, y: 70 },
      { position: 'CB', name: 'Jerome Boateng', x: 62, y: 74 },
      { position: 'CB', name: 'David Alaba', x: 38, y: 74 },
      { position: 'LB', name: 'Alphonso Davies', x: 16, y: 70 },
      { position: 'CDM', name: 'Joshua Kimmich', x: 62, y: 56 },
      { position: 'CDM', name: 'Leon Goretzka', x: 38, y: 56 },
      { position: 'RW', name: 'Serge Gnabry', x: 80, y: 34 },
      { position: 'CAM', name: 'Thomas Muller', x: 50, y: 34 },
      { position: 'LW', name: 'Kingsley Coman', x: 20, y: 34 },
      { position: 'ST', name: 'Robert Lewandowski', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Benjamin Pavard', slotIndex: 1, nationality: 'France', clubAtTime: 'Bayern Munich' },
      { name: 'Leon Goretzka', slotIndex: 6, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
      { name: 'Joshua Kimmich', slotIndex: 5, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Werder Bremen 0-1 Bayern at the Weserstadion; Coman, not Perisic, started.',
  },

  // 91. 2021-22 La Liga Title Decider - Real Madrid clinch the title early against Espanyol
  {
    id: 'laliga-2022-real-title',
    dateLabel: '2021-22 La Liga Title Decider',
    competition: 'La Liga',
    matchDate: '2022-04-30',
    team: 'Real Madrid',
    opponent: 'Espanyol',
    scoreLine: 'Real Madrid 4-0 Espanyol (title clinched)',
    venue: 'Santiago Bernabeu, Madrid',
    formationLabel: '4-3-3',
    slots: [
      GK('Thibaut Courtois'),
      { position: 'RB', name: 'Lucas Vazquez', x: 84, y: 70 },
      { position: 'CB', name: 'Casemiro', x: 62, y: 74 },
      { position: 'CB', name: 'Jesus Vallejo', x: 38, y: 74 },
      { position: 'LB', name: 'Marcelo', x: 16, y: 70 },
      { position: 'CM', name: 'Eduardo Camavinga', x: 50, y: 58 },
      { position: 'CM', name: 'Dani Ceballos', x: 32, y: 50 },
      { position: 'CM', name: 'Luka Modric', x: 68, y: 50 },
      { position: 'RW', name: 'Marco Asensio', x: 80, y: 24 },
      { position: 'ST', name: 'Mariano Diaz', x: 50, y: 18 },
      { position: 'LW', name: 'Rodrygo', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Rodrygo', slotIndex: 10, nationality: 'Brazil', clubAtTime: 'Real Madrid' },
      { name: 'Casemiro', slotIndex: 2, nationality: 'Brazil', clubAtTime: 'Real Madrid' },
      { name: 'Marcelo', slotIndex: 4, nationality: 'Brazil', clubAtTime: 'Real Madrid' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. A rotated side: only Courtois and Modric of the old entry were right in their slots.',
  },

  // 92. 2016-17 Champions League Semifinal 1st Leg - Real Madrid 3-0 Atletico Madrid
  {
    id: 'cl-2017-semi-real',
    dateLabel: '2016-17 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2017-05-02',
    team: 'Real Madrid',
    opponent: 'Atletico Madrid',
    scoreLine: 'Real Madrid 3-0 Atletico Madrid',
    venue: 'Santiago Bernabeu, Madrid',
    formationLabel: '4-3-1-2',
    slots: [
      GK('Keylor Navas'),
      { position: 'RB', name: 'Daniel Carvajal', x: 84, y: 70 },
      { position: 'CB', name: 'Raphael Varane', x: 62, y: 74 },
      { position: 'CB', name: 'Sergio Ramos', x: 38, y: 74 },
      { position: 'LB', name: 'Marcelo', x: 16, y: 70 },
      { position: 'CDM', name: 'Casemiro', x: 50, y: 58 },
      { position: 'CM', name: 'Toni Kroos', x: 68, y: 48 },
      { position: 'CM', name: 'Luka Modric', x: 32, y: 48 },
      { position: 'CAM', name: 'Isco', x: 50, y: 34 },
      { position: 'ST', name: 'Cristiano Ronaldo', x: 40, y: 18 },
      { position: 'ST', name: 'Karim Benzema', x: 60, y: 18 },
    ],
    blankCandidates: [
      { name: 'Isco', slotIndex: 8, nationality: 'Spain', clubAtTime: 'Real Madrid' },
      { name: 'Raphael Varane', slotIndex: 2, nationality: 'France', clubAtTime: 'Real Madrid' },
      { name: 'Marcelo', slotIndex: 4, nationality: 'Brazil', clubAtTime: 'Real Madrid' },
    ],
    source: 'Wikipedia dedicated match article + UEFA.com archive, agree on the starting XI for Ronaldo\'s semifinal hat-trick.',
  },

  // 93. 2018-19 Champions League Round of 16 2nd Leg - Paris Saint-Germain 1-3 Manchester United (comeback via Rashford penalty)
  {
    id: 'cl-2019-r16-manutd',
    dateLabel: '2018-19 Champions League Round of 16',
    competition: 'UEFA Champions League',
    matchDate: '2019-03-06',
    team: 'Manchester United',
    opponent: 'Paris Saint-Germain',
    scoreLine: 'Paris Saint-Germain 1-3 Manchester United (3-3 on aggregate, Man Utd through on away goals)',
    venue: 'Parc des Princes, Paris',
    formationLabel: '4-3-3',
    slots: [
      GK('David de Gea'),
      { position: 'RB', name: 'Eric Bailly', x: 84, y: 70 },
      { position: 'CB', name: 'Chris Smalling', x: 62, y: 74 },
      { position: 'CB', name: 'Victor Lindelof', x: 38, y: 74 },
      { position: 'LB', name: 'Luke Shaw', x: 16, y: 70 },
      { position: 'CM', name: 'Scott McTominay', x: 50, y: 58 },
      { position: 'RM', name: 'Ashley Young', x: 68, y: 50 },
      { position: 'CM', name: 'Fred', x: 32, y: 50 },
      { position: 'RW', name: 'Andreas Pereira', x: 80, y: 24 },
      { position: 'ST', name: 'Romelu Lukaku', x: 50, y: 18 },
      { position: 'LW', name: 'Marcus Rashford', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Fred', slotIndex: 7, nationality: 'Brazil', clubAtTime: 'Manchester United' },
      { name: 'Victor Lindelof', slotIndex: 3, nationality: 'Sweden', clubAtTime: 'Manchester United' },
      { name: 'Luke Shaw', slotIndex: 4, nationality: 'England', clubAtTime: 'Manchester United' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. In Paris: Bailly, Shaw, McTominay, Young and Andreas Pereira started; Matic, Pogba and Lingard did not play.',
  },

  // 94. 2011-12 Champions League Round of 16 - AC Milan's famous elimination of Arsenal, 2nd leg
  {
    id: 'cl-2012-r16-milan',
    dateLabel: '2011-12 Champions League Round of 16',
    competition: 'UEFA Champions League',
    matchDate: '2012-03-06',
    team: 'AC Milan',
    opponent: 'Arsenal',
    scoreLine: 'Arsenal 3-0 AC Milan (Milan win 4-3 on aggregate)',
    venue: 'Emirates Stadium, London',
    formationLabel: '4-3-1-2',
    slots: [
      GK('Christian Abbiati'),
      { position: 'RB', name: 'Ignazio Abate', x: 84, y: 70 },
      { position: 'CB', name: 'Philippe Mexes', x: 62, y: 74 },
      { position: 'CB', name: 'Thiago Silva', x: 38, y: 74 },
      { position: 'LB', name: 'Djamel Mesbah', x: 16, y: 70 },
      { position: 'CM', name: 'Mark van Bommel', x: 50, y: 58 },
      { position: 'CM', name: 'Urby Emanuelson', x: 34, y: 52 },
      { position: 'ST', name: 'Stephan El Shaarawy', x: 40, y: 18 },
      { position: 'ST', name: 'Zlatan Ibrahimovic', x: 60, y: 18 },
      { position: 'ST', name: 'Robinho', x: 50, y: 34 },
      { position: 'CM', name: 'Antonio Nocerino', x: 66, y: 52 },
    ],
    blankCandidates: [
      { name: 'Antonio Nocerino', slotIndex: 10, nationality: 'Italy', clubAtTime: 'AC Milan' },
      { name: 'Thiago Silva', slotIndex: 3, nationality: 'Brazil', clubAtTime: 'AC Milan' },
      { name: 'Ignazio Abate', slotIndex: 1, nationality: 'Italy', clubAtTime: 'AC Milan' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. The second leg at the Emirates (Arsenal 3-0); the old eleven matched neither leg.',
  },

  // 95. 2013-14 Champions League Round of 16 - Manchester United's shock elimination of Olympiacos, 2nd leg comeback
  {
    id: 'cl-2014-r16-manutd',
    dateLabel: '2013-14 Champions League Round of 16',
    competition: 'UEFA Champions League',
    matchDate: '2014-03-19',
    team: 'Manchester United',
    opponent: 'Olympiacos',
    scoreLine: 'Manchester United 3-0 Olympiacos (Man Utd win 3-2 on aggregate)',
    venue: 'Old Trafford, Manchester',
    formationLabel: '4-2-3-1',
    slots: [
      GK('David de Gea'),
      { position: 'RB', name: 'Rafael', x: 84, y: 70 },
      { position: 'CB', name: 'Phil Jones', x: 38, y: 74 },
      { position: 'CB', name: 'Rio Ferdinand', x: 62, y: 74 },
      { position: 'LB', name: 'Patrice Evra', x: 16, y: 70 },
      { position: 'RW', name: 'Antonio Valencia', x: 80, y: 34 },
      { position: 'CM', name: 'Michael Carrick', x: 62, y: 56 },
      { position: 'CM', name: 'Ryan Giggs', x: 38, y: 56 },
      { position: 'LW', name: 'Danny Welbeck', x: 20, y: 34 },
      { position: 'CAM', name: 'Wayne Rooney', x: 50, y: 34 },
      { position: 'ST', name: 'Robin van Persie', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Phil Jones', slotIndex: 2, nationality: 'England', clubAtTime: 'Manchester United' },
      { name: 'Rafael', slotIndex: 1, nationality: 'Brazil', clubAtTime: 'Manchester United' },
      { name: 'Wayne Rooney', slotIndex: 9, nationality: 'England', clubAtTime: 'Manchester United' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. The comeback was done inside 90 minutes; Ferdinand and Welbeck started in a 4-2-3-1.',
  },

  // 96. 2020-21 Champions League Round of 16 - Real Madrid 3-1 Atalanta, 2nd leg
  {
    id: 'cl-2021-r16-real',
    dateLabel: '2020-21 Champions League Round of 16',
    competition: 'UEFA Champions League',
    matchDate: '2021-03-16',
    team: 'Real Madrid',
    opponent: 'Atalanta',
    scoreLine: 'Real Madrid 3-1 Atalanta (Real Madrid win 4-1 on aggregate)',
    venue: 'Alfredo Di Stefano Stadium, Madrid',
    /* ROUND 295 CORRECTION, DO NOT REVERT TO THE 4-3-3. The original entry
       here was the misremembered version of this match: a 4-3-3 with
       Carvajal, Casemiro and Asensio starting and Asensio blanked at LW.
       None of those three started. Asensio is precisely the super-sub trap
       the file header warns about: he came off the bench and scored the 84th
       minute goal, which is why memory promotes him into the XI. Madrid
       actually started a 3-5-2: Courtois; Nacho, Varane, Ramos; Lucas
       Vazquez and Mendy as wing backs; Valverde, Kroos, Modric; Benzema and
       Vinicius Junior up front. Re-verified 2026-08-26 against ESPN's match
       page and theScore's confirmed-lineups piece (which is headlined by the
       3-5-2), after three July 2026 user reports ("LW was literally the
       player") on the weeks this puzzle sat frozen pre-Round-212: players
       who answered Vinicius for the blanked left forward were being told
       they were wrong. They were right. Outlets list the back three in
       differing orders; sides here follow the right-to-left teamsheet
       reading (Nacho right, Varane centre, Ramos left). */
    formationLabel: '3-5-2',
    slots: [
      GK('Thibaut Courtois'),
      { position: 'CB', name: 'Nacho', x: 68, y: 76 },
      { position: 'CB', name: 'Raphael Varane', x: 50, y: 78 },
      { position: 'CB', name: 'Sergio Ramos', x: 32, y: 76 },
      { position: 'RWB', name: 'Lucas Vazquez', x: 86, y: 52 },
      { position: 'CM', name: 'Federico Valverde', x: 62, y: 56 },
      { position: 'CM', name: 'Toni Kroos', x: 38, y: 56 },
      { position: 'CM', name: 'Luka Modric', x: 50, y: 42 },
      { position: 'LWB', name: 'Ferland Mendy', x: 14, y: 52 },
      { position: 'ST', name: 'Karim Benzema', x: 60, y: 16 },
      { position: 'ST', name: 'Vinicius Junior', x: 40, y: 16 },
    ],
    blankCandidates: [
      { name: 'Vinicius Junior', slotIndex: 10, nationality: 'Brazil', clubAtTime: 'Real Madrid' },
      { name: 'Federico Valverde', slotIndex: 5, nationality: 'Uruguay', clubAtTime: 'Real Madrid' },
      { name: 'Ferland Mendy', slotIndex: 8, nationality: 'France', clubAtTime: 'Real Madrid' },
    ],
    source: 'ESPN match page + theScore confirmed lineups, both giving the 3-5-2 with Nacho, Valverde and Vinicius starting and Asensio scoring off the bench. Corrected Round 295 off three user reports; the old 4-3-3 entry was wrong.',
  },

  // 97. 2022-23 Champions League Semifinal 2nd Leg - Manchester City 4-0 Real Madrid
  {
    id: 'cl-2023-semi-city',
    dateLabel: '2022-23 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2023-05-17',
    team: 'Manchester City',
    opponent: 'Real Madrid',
    scoreLine: 'Manchester City 4-0 Real Madrid',
    venue: 'Etihad Stadium, Manchester',
    formationLabel: '3-2-4-1',
    slots: [
      GK('Ederson'),
      { position: 'RB', name: 'Kyle Walker', x: 68, y: 76 },
      { position: 'CM', name: 'John Stones', x: 62, y: 58 },
      { position: 'CB', name: 'Ruben Dias', x: 50, y: 78 },
      { position: 'LB', name: 'Manuel Akanji', x: 32, y: 76 },
      { position: 'CDM', name: 'Rodri', x: 38, y: 58 },
      { position: 'RM', name: 'Bernardo Silva', x: 86, y: 44 },
      { position: 'CAM', name: 'Kevin De Bruyne', x: 62, y: 32 },
      { position: 'CAM', name: 'Ilkay Gundogan', x: 38, y: 32 },
      { position: 'CF', name: 'Erling Haaland', x: 50, y: 18 },
      { position: 'LM', name: 'Jack Grealish', x: 14, y: 44 },
    ],
    blankCandidates: [
      { name: 'John Stones', slotIndex: 2, nationality: 'England', clubAtTime: 'Manchester City' },
      { name: 'Manuel Akanji', slotIndex: 4, nationality: 'Switzerland', clubAtTime: 'Manchester City' },
      { name: 'Ruben Dias', slotIndex: 3, nationality: 'Portugal', clubAtTime: 'Manchester City' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Second leg: Akanji and Gundogan started in a 3-2-4-1; Ake was not in the squad and Mahrez came on.',
  },

  // 98. 2015-16 Champions League Quarterfinal 2nd Leg - Real Madrid 3-0 Wolfsburg (Ronaldo hat-trick comeback)
  {
    id: 'cl-2016-qf-real',
    dateLabel: '2015-16 Champions League Quarterfinal',
    competition: 'UEFA Champions League',
    matchDate: '2016-04-12',
    team: 'Real Madrid',
    opponent: 'VfL Wolfsburg',
    scoreLine: 'Real Madrid 3-0 VfL Wolfsburg (Real Madrid win 3-2 on aggregate)',
    venue: 'Santiago Bernabeu, Madrid',
    formationLabel: '4-3-3',
    slots: [
      GK('Keylor Navas'),
      { position: 'RB', name: 'Daniel Carvajal', x: 84, y: 70 },
      { position: 'CB', name: 'Pepe', x: 62, y: 74 },
      { position: 'CB', name: 'Sergio Ramos', x: 38, y: 74 },
      { position: 'LB', name: 'Marcelo', x: 16, y: 70 },
      { position: 'CDM', name: 'Casemiro', x: 50, y: 58 },
      { position: 'CM', name: 'Toni Kroos', x: 32, y: 50 },
      { position: 'CM', name: 'Luka Modric', x: 68, y: 50 },
      { position: 'RW', name: 'Gareth Bale', x: 80, y: 24 },
      { position: 'CF', name: 'Karim Benzema', x: 50, y: 18 },
      { position: 'LW', name: 'Cristiano Ronaldo', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Pepe', slotIndex: 2, nationality: 'Portugal', clubAtTime: 'Real Madrid' },
      { name: 'Casemiro', slotIndex: 5, nationality: 'Brazil', clubAtTime: 'Real Madrid' },
      { name: 'Daniel Carvajal', slotIndex: 1, nationality: 'Spain', clubAtTime: 'Real Madrid' },
    ],
    source: 'Wikipedia dedicated match article + UEFA.com archive, agree on the starting XI for Ronaldo\'s hat-trick.',
  },

  // 99. 2017-18 Champions League Semifinal 2nd Leg - Real Madrid 2-2 Bayern Munich (Real Madrid win 4-3 on aggregate)
  {
    id: 'cl-2018-semi-real',
    dateLabel: '2017-18 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2018-05-01',
    team: 'Real Madrid',
    opponent: 'Bayern Munich',
    scoreLine: 'Real Madrid 2-2 Bayern Munich (Real Madrid win 4-3 on aggregate)',
    venue: 'Santiago Bernabeu, Madrid',
    formationLabel: '4-4-2',
    slots: [
      GK('Keylor Navas'),
      { position: 'RB', name: 'Lucas Vazquez', x: 84, y: 70 },
      { position: 'CB', name: 'Raphael Varane', x: 62, y: 74 },
      { position: 'CB', name: 'Sergio Ramos', x: 38, y: 74 },
      { position: 'LB', name: 'Marcelo', x: 16, y: 70 },
      { position: 'CM', name: 'Mateo Kovacic', x: 40, y: 52 },
      { position: 'CM', name: 'Toni Kroos', x: 82, y: 48 },
      { position: 'CM', name: 'Luka Modric', x: 60, y: 52 },
      { position: 'LM', name: 'Marco Asensio', x: 18, y: 48 },
      { position: 'ST', name: 'Karim Benzema', x: 60, y: 18 },
      { position: 'ST', name: 'Cristiano Ronaldo', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Raphael Varane', slotIndex: 2, nationality: 'France', clubAtTime: 'Real Madrid' },
      { name: 'Marcelo', slotIndex: 4, nationality: 'Brazil', clubAtTime: 'Real Madrid' },
      { name: 'Toni Kroos', slotIndex: 6, nationality: 'Germany', clubAtTime: 'Real Madrid' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Lucas Vazquez, Kovacic and Asensio started in a 4-4-2; Carvajal did not play, Casemiro and Bale came on.',
  },

  // 100. 2021-22 Champions League Round of 16 2nd Leg - Real Madrid 3-1 Paris Saint-Germain (Benzema hat-trick comeback)
  {
    id: 'cl-2022-r16-real',
    dateLabel: '2021-22 Champions League Round of 16',
    competition: 'UEFA Champions League',
    matchDate: '2022-03-09',
    team: 'Real Madrid',
    opponent: 'Paris Saint-Germain',
    scoreLine: 'Real Madrid 3-1 Paris Saint-Germain (Real Madrid win 3-2 on aggregate)',
    venue: 'Santiago Bernabeu, Madrid',
    formationLabel: '4-3-3',
    slots: [
      GK('Thibaut Courtois'),
      { position: 'RB', name: 'Daniel Carvajal', x: 84, y: 70 },
      { position: 'CB', name: 'Eder Militao', x: 62, y: 74 },
      { position: 'CB', name: 'David Alaba', x: 38, y: 74 },
      { position: 'LB', name: 'Nacho', x: 16, y: 70 },
      { position: 'CM', name: 'Toni Kroos', x: 50, y: 58 },
      { position: 'CM', name: 'Federico Valverde', x: 68, y: 50 },
      { position: 'CM', name: 'Luka Modric', x: 32, y: 50 },
      { position: 'RW', name: 'Marco Asensio', x: 80, y: 24 },
      { position: 'ST', name: 'Karim Benzema', x: 50, y: 18 },
      { position: 'LW', name: 'Vinicius Junior', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Eder Militao', slotIndex: 2, nationality: 'Brazil', clubAtTime: 'Real Madrid' },
      { name: 'Federico Valverde', slotIndex: 6, nationality: 'Uruguay', clubAtTime: 'Real Madrid' },
      { name: 'Nacho', slotIndex: 4, nationality: 'Spain', clubAtTime: 'Real Madrid', aliases: ['Nacho Fernández'] },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Nacho and Asensio started, Kroos in the middle and Valverde in the three; Mendy and Casemiro did not play.',
  },

  // 101. 2001-02 Champions League Final - Real Madrid 2-1 Bayer Leverkusen (Zidane's iconic volley)
  {
    id: 'cl-2002-final-real',
    dateLabel: '2002 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2002-05-15',
    team: 'Real Madrid',
    opponent: 'Bayer Leverkusen',
    scoreLine: 'Real Madrid 2-1 Bayer Leverkusen',
    venue: 'Hampden Park, Glasgow',
    formationLabel: '4-4-2',
    slots: [
      GK('Cesar Sanchez'),
      { position: 'RB', name: 'Michel Salgado', x: 84, y: 70 },
      { position: 'CB', name: 'Ivan Helguera', x: 62, y: 74 },
      { position: 'CB', name: 'Fernando Hierro', x: 38, y: 74 },
      { position: 'LB', name: 'Roberto Carlos', x: 16, y: 70 },
      { position: 'RM', name: 'Luis Figo', x: 82, y: 48 },
      { position: 'CM', name: 'Claude Makelele', x: 60, y: 52 },
      { position: 'MF', name: 'Santiago Solari', x: 40, y: 52 },
      { position: 'LM', name: 'Zinedine Zidane', x: 18, y: 48 },
      { position: 'ST', name: 'Raul', x: 60, y: 18 },
      { position: 'ST', name: 'Fernando Morientes', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Michel Salgado', slotIndex: 1, nationality: 'Spain', clubAtTime: 'Real Madrid' },
      { name: 'Ivan Helguera', slotIndex: 2, nationality: 'Spain', clubAtTime: 'Real Madrid' },
      { name: 'Roberto Carlos', slotIndex: 4, nationality: 'Brazil', clubAtTime: 'Real Madrid' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Cesar Sanchez and Solari started; Casillas and McManaman came on.',
  },

  // 102. 2000-01 Champions League Final - Bayern Munich 1-1 Valencia (Bayern won on pens)
  {
    id: 'cl-2001-final-bayern',
    dateLabel: '2001 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2001-05-23',
    team: 'Bayern Munich',
    opponent: 'Valencia',
    scoreLine: 'Bayern Munich 1-1 Valencia, AET (Bayern won 5-4 on penalties)',
    venue: 'San Siro, Milan',
    formationLabel: '3-4-3',
    slots: [
      GK('Oliver Kahn'),
      { position: 'CB', name: 'Samuel Kuffour', x: 68, y: 76 },
      { position: 'CB', name: 'Thomas Linke', x: 50, y: 78 },
      { position: 'CB', name: 'Patrik Andersson', x: 32, y: 76 },
      { position: 'RWB', name: 'Willy Sagnol', x: 86, y: 52 },
      { position: 'MF', name: 'Owen Hargreaves', x: 62, y: 56 },
      { position: 'CM', name: 'Stefan Effenberg', x: 38, y: 56 },
      { position: 'LWB', name: 'Bixente Lizarazu', x: 14, y: 52 },
      { position: 'FW', name: 'Mehmet Scholl', x: 68, y: 26 },
      { position: 'ST', name: 'Giovane Elber', x: 50, y: 16 },
      { position: 'FW', name: 'Hasan Salihamidzic', x: 32, y: 26 },
    ],
    blankCandidates: [
      { name: 'Willy Sagnol', slotIndex: 4, nationality: 'France', clubAtTime: 'Bayern Munich' },
      { name: 'Giovane Elber', slotIndex: 9, nationality: 'Brazil', clubAtTime: 'Bayern Munich' },
      { name: 'Mehmet Scholl', slotIndex: 8, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 3. Hargreaves, Lizarazu and Salihamidzic started; Jancker came on. The 3-4-3 and the front three (Elber in the middle, Scholl and Salihamidzic wide) are on three hosts; which wing each took splits, so both read FW.',
  },

  // 103. 2002 World Cup Final - the LOSING side, Germany 0-2 Brazil
  {
    id: 'wc-2002-final-germany',
    dateLabel: '2002 World Cup Final',
    competition: 'FIFA World Cup',
    matchDate: '2002-06-30',
    team: 'Germany',
    opponent: 'Brazil',
    scoreLine: 'Germany 0-2 Brazil',
    venue: 'International Stadium, Yokohama',
    formationLabel: '3-5-2',
    // Michael Ballack was suspended for this Final (booked in the semifinal vs South Korea, a well-documented trap) - Jens Jeremies started centrally in his place.
    slots: [
      GK('Oliver Kahn'),
      { position: 'CB', name: 'Thomas Linke', x: 68, y: 76 },
      { position: 'CB', name: 'Carsten Ramelow', x: 50, y: 78 },
      { position: 'CB', name: 'Christoph Metzelder', x: 32, y: 76 },
      { position: 'RWB', name: 'Bernd Schneider', x: 86, y: 52 },
      { position: 'CM', name: 'Dietmar Hamann', x: 62, y: 56 },
      { position: 'CM', name: 'Jens Jeremies', x: 38, y: 56 },
      { position: 'LWB', name: 'Marco Bode', x: 14, y: 52 },
      { position: 'CAM', name: 'Torsten Frings', x: 50, y: 36 },
      { position: 'ST', name: 'Miroslav Klose', x: 60, y: 16 },
      { position: 'ST', name: 'Oliver Neuville', x: 40, y: 16 },
    ],
    blankCandidates: [
      { name: 'Christoph Metzelder', slotIndex: 3, nationality: 'Germany', clubAtTime: 'Borussia Dortmund' },
      { name: 'Bernd Schneider', slotIndex: 4, nationality: 'Germany', clubAtTime: 'Bayer Leverkusen' },
      { name: 'Carsten Ramelow', slotIndex: 2, nationality: 'Germany', clubAtTime: 'Bayer Leverkusen' },
    ],
    source: 'Wikipedia infobox for the 2002 Final, confirms Ballack suspended (yellow-card accumulation from the semifinal) and Jeremies starting in his place.',
  },

  // 104. 2010 World Cup Final - the LOSING side, Netherlands 0-1 Spain
  {
    id: 'wc-2010-final-netherlands',
    dateLabel: '2010 World Cup Final',
    competition: 'FIFA World Cup',
    matchDate: '2010-07-11',
    team: 'Netherlands',
    opponent: 'Spain',
    scoreLine: 'Netherlands 0-1 Spain, AET',
    venue: 'Soccer City, Johannesburg',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Maarten Stekelenburg'),
      { position: 'RB', name: 'Gregory van der Wiel', x: 84, y: 70 },
      { position: 'CB', name: 'Joris Mathijsen', x: 62, y: 74 },
      { position: 'CB', name: 'John Heitinga', x: 38, y: 74 },
      { position: 'LB', name: 'Giovanni van Bronckhorst', x: 16, y: 70 },
      { position: 'CDM', name: 'Nigel de Jong', x: 62, y: 56 },
      { position: 'CDM', name: 'Mark van Bommel', x: 38, y: 56 },
      { position: 'RW', name: 'Dirk Kuyt', x: 80, y: 34 },
      { position: 'CAM', name: 'Wesley Sneijder', x: 50, y: 34 },
      { position: 'LW', name: 'Arjen Robben', x: 20, y: 34 },
      { position: 'ST', name: 'Robin van Persie', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Joris Mathijsen', slotIndex: 2, nationality: 'Netherlands', clubAtTime: 'Hamburger SV' },
      { name: 'Dirk Kuyt', slotIndex: 7, nationality: 'Netherlands', clubAtTime: 'Liverpool' },
      { name: 'Wesley Sneijder', slotIndex: 8, nationality: 'Netherlands', clubAtTime: 'Inter Milan' },
    ],
    source: 'Wikipedia infobox + Sky Sports lineup page for the Final, confirms Heitinga (not Boulahrouz) partnered Mathijsen after the semifinal reshuffle reverted.',
  },

  // 105. 2004 Euros Final - the LOSING side, Portugal 0-1 Greece (host nation shocked)
  {
    id: 'euro-2004-final-portugal',
    dateLabel: '2004 Euros Final',
    competition: 'UEFA European Championship',
    matchDate: '2004-07-04',
    team: 'Portugal',
    opponent: 'Greece',
    scoreLine: 'Portugal 0-1 Greece',
    venue: 'Estadio da Luz, Lisbon',
    formationLabel: '4-3-3',
    slots: [
      GK('Ricardo'),
      { position: 'RB', name: 'Miguel', x: 84, y: 70 },
      { position: 'CB', name: 'Ricardo Carvalho', x: 62, y: 74 },
      { position: 'CB', name: 'Jorge Andrade', x: 38, y: 74 },
      { position: 'LB', name: 'Nuno Valente', x: 16, y: 70 },
      { position: 'CDM', name: 'Costinha', x: 50, y: 58 },
      { position: 'CM', name: 'Deco', x: 68, y: 50 },
      { position: 'CM', name: 'Maniche', x: 32, y: 50 },
      { position: 'RW', name: 'Luis Figo', x: 80, y: 24 },
      { position: 'CF', name: 'Pauleta', x: 50, y: 18 },
      { position: 'LW', name: 'Cristiano Ronaldo', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Ricardo Carvalho', slotIndex: 2, nationality: 'Portugal', clubAtTime: 'Porto' },
      { name: 'Maniche', slotIndex: 7, nationality: 'Portugal', clubAtTime: 'Porto' },
    ],
    source: 'Wikipedia infobox for the Euro 2004 Final, agrees on the host nation\'s starting XI in the shock defeat to Greece.',
  },

  // 106. 2010 World Cup Semifinal - Germany 0-1 Spain
  {
    id: 'wc-2010-semi-germany',
    dateLabel: '2010 World Cup Semifinal',
    competition: 'FIFA World Cup',
    matchDate: '2010-07-07',
    team: 'Germany',
    opponent: 'Spain',
    scoreLine: 'Germany 0-1 Spain',
    venue: 'Moses Mabhida Stadium, Durban',
    formationLabel: '4-2-3-1',
    // Muller was suspended (booked in the QF vs Argentina) - a well-documented trap - Trochowski started on the right instead.
    slots: [
      GK('Manuel Neuer'),
      { position: 'RB', name: 'Philipp Lahm', x: 84, y: 70 },
      { position: 'CB', name: 'Arne Friedrich', x: 62, y: 74 },
      { position: 'CB', name: 'Per Mertesacker', x: 38, y: 74 },
      { position: 'LB', name: 'Jerome Boateng', x: 16, y: 70 },
      { position: 'CDM', name: 'Sami Khedira', x: 62, y: 56 },
      { position: 'CDM', name: 'Bastian Schweinsteiger', x: 38, y: 56 },
      { position: 'RW', name: 'Piotr Trochowski', x: 80, y: 34 },
      { position: 'CAM', name: 'Mesut Ozil', x: 50, y: 34 },
      { position: 'LW', name: 'Lukas Podolski', x: 20, y: 34 },
      { position: 'ST', name: 'Miroslav Klose', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Sami Khedira', slotIndex: 5, nationality: 'Germany', clubAtTime: 'VfB Stuttgart' },
      { name: 'Bastian Schweinsteiger', slotIndex: 6, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
      { name: 'Miroslav Klose', slotIndex: 10, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
    ],
    source: 'Wikipedia dedicated match article, confirms Muller\'s suspension and Trochowski starting on the right wing in his place.',
  },

  // 109. 1997-98 Champions League Final - Real Madrid 1-0 Juventus ("La Septima")
  {
    id: 'cl-1998-final-real',
    dateLabel: '1998 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '1998-05-20',
    team: 'Real Madrid',
    opponent: 'Juventus',
    scoreLine: 'Real Madrid 1-0 Juventus',
    venue: 'Amsterdam Arena, Amsterdam',
    formationLabel: '4-4-2',
    slots: [
      GK('Bodo Illgner'),
      { position: 'RB', name: 'Christian Panucci', x: 84, y: 70 },
      { position: 'CB', name: 'Fernando Hierro', x: 62, y: 74 },
      { position: 'CB', name: 'Manuel Sanchis', x: 38, y: 74 },
      { position: 'LB', name: 'Roberto Carlos', x: 16, y: 70 },
      { position: 'RM', name: 'Fernando Redondo', x: 82, y: 48 },
      { position: 'CM', name: 'Clarence Seedorf', x: 60, y: 52 },
      { position: 'CM', name: 'Christian Karembeu', x: 40, y: 52 },
      { position: 'FW', name: 'Fernando Morientes', x: 18, y: 48 },
      { position: 'ST', name: 'Predrag Mijatovic', x: 60, y: 18 },
      { position: 'ST', name: 'Raul', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Christian Panucci', slotIndex: 1, nationality: 'Italy', clubAtTime: 'Real Madrid' },
      { name: 'Clarence Seedorf', slotIndex: 6, nationality: 'Netherlands', clubAtTime: 'Real Madrid' },
      { name: 'Raul', slotIndex: 10, nationality: 'Spain', clubAtTime: 'Real Madrid' },
    ],
    source: 'Wikipedia dedicated match article, confirms Real Madrid\'s first European Cup in 32 years and the Mijatovic winner.',
  },

  // 110. 1999-2000 Champions League Final - Real Madrid 3-0 Valencia
  {
    id: 'cl-2000-final-real',
    dateLabel: '2000 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2000-05-24',
    team: 'Real Madrid',
    opponent: 'Valencia',
    scoreLine: 'Real Madrid 3-0 Valencia',
    venue: 'Stade de France, Saint-Denis',
    formationLabel: '4-3-3',
    slots: [
      GK('Iker Casillas'),
      { position: 'RB', name: 'Michel Salgado', x: 84, y: 70 },
      { position: 'CB', name: 'Ivan Helguera', x: 62, y: 74 },
      { position: 'CB', name: 'Aitor Karanka', x: 38, y: 74 },
      { position: 'LB', name: 'Roberto Carlos', x: 16, y: 70 },
      { position: 'CDM', name: 'Fernando Redondo', x: 50, y: 58 },
      { position: 'CM', name: 'Steve McManaman', x: 68, y: 50 },
      { position: 'DF', name: 'Ivan Campo', x: 32, y: 50 },
      { position: 'RW', name: 'Fernando Morientes', x: 80, y: 24 },
      { position: 'CF', name: 'Nicolas Anelka', x: 50, y: 18 },
      { position: 'LW', name: 'Raul', x: 20, y: 24 },
    ],
    // Casillas, 19, started in goal; Illgner was on the bench (UEFA). Round 1026: Ivan Campo, not Geremi, started.
    blankCandidates: [
      { name: 'Iker Casillas', slotIndex: 0, nationality: 'Spain', clubAtTime: 'Real Madrid' },
      { name: 'Fernando Morientes', slotIndex: 8, nationality: 'Spain', clubAtTime: 'Real Madrid' },
      { name: 'Ivan Helguera', slotIndex: 2, nationality: 'Spain', clubAtTime: 'Real Madrid' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. Ivan Campo started; Illgner was on the bench, not injured.',
  },

  // 111. 2018 Copa Libertadores Final 2nd Leg - Boca Juniors 2-3 River Plate, AET (Bernabeu "Superclasico")
  {
    id: 'libertadores-2018-final-boca',
    dateLabel: '2018 Copa Libertadores Final',
    competition: 'Copa Libertadores',
    matchDate: '2018-12-09',
    team: 'Boca Juniors',
    opponent: 'River Plate',
    scoreLine: 'River Plate 3-1 Boca Juniors, AET (River win 5-3 on aggregate)',
    venue: 'Santiago Bernabeu, Madrid',
    formationLabel: '4-3-3',
    slots: [
      GK('Esteban Andrada'),
      { position: 'RB', name: 'Julio Buffarini', x: 84, y: 70 },
      { position: 'CB', name: 'Carlos Izquierdoz', x: 62, y: 74 },
      { position: 'CB', name: 'Lisandro Magallan', x: 38, y: 74 },
      { position: 'LB', name: 'Lucas Olaza', x: 16, y: 70 },
      { position: 'CDM', name: 'Wilmar Barrios', x: 50, y: 58 },
      { position: 'CM', name: 'Nahitan Nandez', x: 68, y: 50 },
      { position: 'CM', name: 'Pablo Perez', x: 32, y: 50 },
      { position: 'RW', name: 'Cristian Pavon', x: 80, y: 24 },
      { position: 'CF', name: 'Dario Benedetto', x: 50, y: 18 },
      { position: 'FW', name: 'Sebastian Villa', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Julio Buffarini', slotIndex: 1, nationality: 'Argentina', clubAtTime: 'Boca Juniors' },
      { name: 'Wilmar Barrios', slotIndex: 5, nationality: 'Colombia', clubAtTime: 'Boca Juniors' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. Andrada, Magallan, Olaza and Villa started; the old eleven read like a first-leg projection.',
  },

  // 112. 2018 Copa Libertadores Final 2nd Leg - River Plate 3-1 Boca Juniors, AET (River win the "Superclasico" final)
  {
    id: 'libertadores-2018-final-river',
    dateLabel: '2018 Copa Libertadores Final',
    competition: 'Copa Libertadores',
    matchDate: '2018-12-09',
    team: 'River Plate',
    opponent: 'Boca Juniors',
    scoreLine: 'River Plate 3-1 Boca Juniors, AET (River win 5-3 on aggregate)',
    venue: 'Santiago Bernabeu, Madrid',
    formationLabel: '4-1-4-1',
    slots: [
      GK('Franco Armani'),
      { position: 'RB', name: 'Gonzalo Montiel', x: 84, y: 70 },
      { position: 'CB', name: 'Jonatan Maidana', x: 62, y: 74 },
      { position: 'CB', name: 'Javier Pinola', x: 38, y: 74 },
      { position: 'LB', name: 'Milton Casco', x: 16, y: 70 },
      { position: 'CDM', name: 'Leonardo Ponzio', x: 50, y: 62 },
      { position: 'CM', name: 'Exequiel Palacios', x: 64, y: 50 },
      { position: 'CM', name: 'Enzo Perez', x: 36, y: 50 },
      { position: 'LM', name: 'Gonzalo Martinez', x: 16, y: 46 },
      { position: 'CF', name: 'Lucas Pratto', x: 50, y: 16 },
      { position: 'RM', name: 'Ignacio Fernandez', x: 84, y: 46 },
    ],
    blankCandidates: [
      { name: 'Franco Armani', slotIndex: 0, nationality: 'Argentina', clubAtTime: 'River Plate' },
      { name: 'Gonzalo Montiel', slotIndex: 1, nationality: 'Argentina', clubAtTime: 'River Plate' },
      { name: 'Exequiel Palacios', slotIndex: 6, nationality: 'Argentina', clubAtTime: 'River Plate' },
    ],
    source: 'Wikipedia dedicated match article for the relocated Bernabeu final, confirms Gonzalo Martinez\'s brace and River\'s extra-time win.',
  },

  // 113. 2019-20 Champions League Final - the LOSING side, Paris Saint-Germain 0-1 Bayern Munich
  {
    id: 'cl-2020-final-psg',
    dateLabel: '2020 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2020-08-23',
    team: 'Paris Saint-Germain',
    opponent: 'Bayern Munich',
    scoreLine: 'Paris Saint-Germain 0-1 Bayern Munich',
    venue: 'Estadio da Luz, Lisbon',
    formationLabel: '4-3-3',
    slots: [
      GK('Keylor Navas'),
      { position: 'RB', name: 'Thilo Kehrer', x: 84, y: 70 },
      { position: 'CB', name: 'Presnel Kimpembe', x: 38, y: 74 },
      { position: 'CB', name: 'Thiago Silva', x: 62, y: 74 },
      { position: 'LB', name: 'Juan Bernat', x: 16, y: 70 },
      { position: 'CM', name: 'Marquinhos', x: 50, y: 58 },
      { position: 'CM', name: 'Leandro Paredes', x: 32, y: 50 },
      { position: 'CM', name: 'Ander Herrera', x: 68, y: 50 },
      { position: 'RW', name: 'Angel Di Maria', x: 80, y: 24 },
      { position: 'CF', name: 'Kylian Mbappe', x: 50, y: 18 },
      { position: 'LW', name: 'Neymar', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Presnel Kimpembe', slotIndex: 2, nationality: 'France', clubAtTime: 'Paris Saint-Germain' },
      { name: 'Marquinhos', slotIndex: 5, nationality: 'Brazil', clubAtTime: 'Paris Saint-Germain' },
      { name: 'Angel Di Maria', slotIndex: 8, nationality: 'Argentina', clubAtTime: 'Paris Saint-Germain' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. Kehrer, Thiago Silva and Paredes started, Marquinhos in midfield; Meunier was not in the squad and Verratti came on.',
  },

  // 114. 2018-19 Champions League Final - the LOSING side, Tottenham Hotspur 0-2 Liverpool
  {
    id: 'cl-2019-final-tottenham',
    dateLabel: '2019 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2019-06-01',
    team: 'Tottenham Hotspur',
    opponent: 'Liverpool',
    scoreLine: 'Tottenham Hotspur 0-2 Liverpool',
    venue: 'Estadio Metropolitano, Madrid',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Hugo Lloris'),
      { position: 'RB', name: 'Kieran Trippier', x: 84, y: 70 },
      { position: 'CB', name: 'Toby Alderweireld', x: 62, y: 74 },
      { position: 'CB', name: 'Jan Vertonghen', x: 38, y: 74 },
      { position: 'LB', name: 'Danny Rose', x: 16, y: 70 },
      { position: 'CDM', name: 'Moussa Sissoko', x: 62, y: 56 },
      { position: 'CDM', name: 'Harry Winks', x: 38, y: 56 },
      { position: 'LW', name: 'Son Heung-min', x: 20, y: 34 },
      { position: 'CAM', name: 'Christian Eriksen', x: 50, y: 34 },
      { position: 'RW', name: 'Dele Alli', x: 80, y: 34 },
      { position: 'ST', name: 'Harry Kane', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Toby Alderweireld', slotIndex: 2, nationality: 'Belgium', clubAtTime: 'Tottenham Hotspur' },
      { name: 'Danny Rose', slotIndex: 4, nationality: 'England', clubAtTime: 'Tottenham Hotspur' },
      { name: 'Christian Eriksen', slotIndex: 8, nationality: 'Denmark', clubAtTime: 'Tottenham Hotspur' },
    ],
    source: 'Wikipedia dedicated match article + Sky Sports lineup graphic, confirms Kane started (not fully fit) and the full XI Tottenham used in their first European Cup final.',
  },

  // 115. 2010-11 Champions League Final - the LOSING side, Manchester United 1-3 Barcelona
  {
    id: 'cl-2011-final-manutd',
    dateLabel: '2011 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2011-05-28',
    team: 'Manchester United',
    opponent: 'Barcelona',
    scoreLine: 'Barcelona 3-1 Manchester United',
    venue: 'Wembley Stadium, London',
    formationLabel: '4-4-1-1',
    slots: [
      GK('Edwin van der Sar'),
      { position: 'RB', name: 'Fabio', x: 84, y: 70 },
      { position: 'CB', name: 'Rio Ferdinand', x: 62, y: 74 },
      { position: 'CB', name: 'Nemanja Vidic', x: 38, y: 74 },
      { position: 'LB', name: 'Patrice Evra', x: 16, y: 70 },
      { position: 'RM', name: 'Antonio Valencia', x: 82, y: 48 },
      { position: 'CM', name: 'Ryan Giggs', x: 60, y: 52 },
      { position: 'CM', name: 'Michael Carrick', x: 40, y: 52 },
      { position: 'LM', name: 'Park Ji-sung', x: 18, y: 48 },
      { position: 'CF', name: 'Wayne Rooney', x: 50, y: 30 },
      { position: 'ST', name: 'Javier Hernandez', x: 50, y: 14 },
    ],
    // Fabio (not brother Rafael) started at right back this final - a real, well-documented detail.
    blankCandidates: [
      { name: 'Rio Ferdinand', slotIndex: 2, nationality: 'England', clubAtTime: 'Manchester United' },
      { name: 'Antonio Valencia', slotIndex: 5, nationality: 'Ecuador', clubAtTime: 'Manchester United' },
      { name: 'Wayne Rooney', slotIndex: 9, nationality: 'England', clubAtTime: 'Manchester United' },
    ],
    source: 'Wikipedia dedicated match article + Manchester United official archive, confirms Fabio (not Rafael) started at right back.',
  },

  // 116. 2008-09 Champions League Final - the LOSING side, Manchester United 0-2 Barcelona
  {
    id: 'cl-2009-final-manutd',
    dateLabel: '2009 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2009-05-27',
    team: 'Manchester United',
    opponent: 'Barcelona',
    scoreLine: 'Barcelona 2-0 Manchester United',
    venue: 'Stadio Olimpico, Rome',
    formationLabel: '4-4-2',
    slots: [
      GK('Edwin van der Sar'),
      { position: 'RB', name: "John O'Shea", x: 84, y: 70 },
      { position: 'CB', name: 'Rio Ferdinand', x: 62, y: 74 },
      { position: 'CB', name: 'Nemanja Vidic', x: 38, y: 74 },
      { position: 'LB', name: 'Patrice Evra', x: 16, y: 70 },
      { position: 'RM', name: 'Park Ji-sung', x: 82, y: 48 },
      { position: 'CM', name: 'Michael Carrick', x: 60, y: 52 },
      { position: 'CM', name: 'Anderson', x: 40, y: 52 },
      { position: 'LM', name: 'Ryan Giggs', x: 18, y: 48 },
      { position: 'ST', name: 'Wayne Rooney', x: 60, y: 18 },
      { position: 'ST', name: 'Cristiano Ronaldo', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Nemanja Vidic', slotIndex: 3, nationality: 'Serbia', clubAtTime: 'Manchester United' },
      { name: 'Wayne Rooney', slotIndex: 9, nationality: 'England', clubAtTime: 'Manchester United' },
      { name: 'Rio Ferdinand', slotIndex: 2, nationality: 'England', clubAtTime: 'Manchester United' },
    ],
    source: "Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. O'Shea, not Wes Brown, at right-back.",
  },

  // 117. 2006 World Cup Final - the LOSING side, Italy 1-1 France, AET
  {
    id: 'wc-2006-final-france',
    dateLabel: '2006 World Cup Final',
    competition: 'FIFA World Cup',
    matchDate: '2006-07-09',
    team: 'France',
    opponent: 'Italy',
    scoreLine: 'Italy 1-1 France, AET (Italy won 5-3 on penalties)',
    venue: 'Olympiastadion, Berlin',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Fabien Barthez'),
      { position: 'RB', name: 'Willy Sagnol', x: 84, y: 70 },
      { position: 'CB', name: 'Lilian Thuram', x: 62, y: 74 },
      { position: 'CB', name: 'William Gallas', x: 38, y: 74 },
      { position: 'LB', name: 'Eric Abidal', x: 16, y: 70 },
      { position: 'CDM', name: 'Claude Makelele', x: 62, y: 56 },
      { position: 'CDM', name: 'Patrick Vieira', x: 38, y: 56 },
      { position: 'RW', name: 'Franck Ribery', x: 80, y: 34 },
      { position: 'CAM', name: 'Zinedine Zidane', x: 50, y: 34 },
      { position: 'LW', name: 'Florent Malouda', x: 20, y: 34 },
      { position: 'ST', name: 'Thierry Henry', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Willy Sagnol', slotIndex: 1, nationality: 'France', clubAtTime: 'Bayern Munich' },
      { name: 'Eric Abidal', slotIndex: 4, nationality: 'France', clubAtTime: 'Lyon' },
      { name: 'Florent Malouda', slotIndex: 9, nationality: 'France', clubAtTime: 'Lyon' },
    ],
    source: 'Wikipedia infobox for the 2006 Final, confirms Zidane\'s headbutt on Materazzi came from this starting XI in his last match.',
  },

  // 118. 2014 World Cup Final - the LOSING side, Germany 1-0 Argentina, AET
  {
    id: 'wc-2014-final-argentina',
    dateLabel: '2014 World Cup Final',
    competition: 'FIFA World Cup',
    matchDate: '2014-07-13',
    team: 'Argentina',
    opponent: 'Germany',
    scoreLine: 'Germany 1-0 Argentina, AET',
    venue: 'Maracana, Rio de Janeiro',
    formationLabel: '4-3-3',
    slots: [
      GK('Sergio Romero'),
      { position: 'RB', name: 'Pablo Zabaleta', x: 84, y: 70 },
      { position: 'CB', name: 'Ezequiel Garay', x: 62, y: 74 },
      { position: 'CB', name: 'Marcos Rojo', x: 38, y: 74 },
      { position: 'LB', name: 'Martin Demichelis', x: 16, y: 70 },
      { position: 'CDM', name: 'Javier Mascherano', x: 50, y: 58 },
      { position: 'CM', name: 'Lucas Biglia', x: 68, y: 50 },
      { position: 'CM', name: 'Enzo Perez', x: 32, y: 50 },
      { position: 'RW', name: 'Ezequiel Lavezzi', x: 80, y: 24 },
      { position: 'CF', name: 'Gonzalo Higuain', x: 50, y: 18 },
      { position: 'LW', name: 'Lionel Messi', x: 20, y: 24 },
    ],
    // Di Maria was injured and did not play (named on the bench per fifa.com and ESPN); Lavezzi started in the front line and Enzo Perez in midfield (Round 1026).
    blankCandidates: [
      { name: 'Ezequiel Garay', slotIndex: 2, nationality: 'Argentina', clubAtTime: 'Benfica' },
      { name: 'Marcos Rojo', slotIndex: 3, nationality: 'Argentina', clubAtTime: 'Sporting CP' },
      { name: 'Lucas Biglia', slotIndex: 6, nationality: 'Argentina', clubAtTime: 'Lazio' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. Lavezzi, not Di Maria, started.',
  },

  // 119. 2018 World Cup Final - the LOSING side, France 4-2 Croatia
  {
    id: 'wc-2018-final-croatia',
    dateLabel: '2018 World Cup Final',
    competition: 'FIFA World Cup',
    matchDate: '2018-07-15',
    team: 'Croatia',
    opponent: 'France',
    scoreLine: 'France 4-2 Croatia',
    venue: 'Luzhniki Stadium, Moscow',
    formationLabel: '4-1-4-1',
    slots: [
      GK('Danijel Subasic'),
      { position: 'RB', name: 'Sime Vrsaljko', x: 84, y: 70 },
      { position: 'CB', name: 'Dejan Lovren', x: 62, y: 74 },
      { position: 'CB', name: 'Domagoj Vida', x: 38, y: 74 },
      { position: 'LB', name: 'Ivan Strinic', x: 16, y: 70 },
      { position: 'CDM', name: 'Ivan Rakitic', x: 50, y: 58 },
      { position: 'CM', name: 'Luka Modric', x: 68, y: 50 },
      { position: 'CM', name: 'Marcelo Brozovic', x: 32, y: 50 },
      { position: 'RM', name: 'Ante Rebic', x: 84, y: 46 },
      { position: 'CF', name: 'Mario Mandžukić', x: 50, y: 16 },
      { position: 'LM', name: 'Ivan Perišić', x: 16, y: 46 },
    ],
    blankCandidates: [
      { name: 'Sime Vrsaljko', slotIndex: 1, nationality: 'Croatia', clubAtTime: 'Atletico Madrid' },
      { name: 'Domagoj Vida', slotIndex: 3, nationality: 'Croatia', clubAtTime: 'Besiktas' },
    ],
    source: 'Wikipedia infobox for the 2018 Final, agrees on Croatia\'s starting XI in their first-ever World Cup final.',
  },

  // 120. 2022 World Cup Final - the LOSING side, Argentina 3-3 France (Argentina won on pens)
  {
    id: 'wc-2022-final-france',
    dateLabel: '2022 World Cup Final',
    competition: 'FIFA World Cup',
    matchDate: '2022-12-18',
    team: 'France',
    opponent: 'Argentina',
    scoreLine: 'Argentina 3-3 France, AET (Argentina won 4-2 on penalties)',
    venue: 'Lusail Stadium, Lusail',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Hugo Lloris'),
      { position: 'RB', name: 'Jules Kounde', x: 84, y: 70 },
      { position: 'CB', name: 'Raphael Varane', x: 62, y: 74 },
      { position: 'CB', name: 'Dayot Upamecano', x: 38, y: 74 },
      { position: 'LB', name: 'Theo Hernandez', x: 16, y: 70 },
      { position: 'CDM', name: 'Aurelien Tchouameni', x: 62, y: 56 },
      { position: 'CDM', name: 'Adrien Rabiot', x: 38, y: 56 },
      { position: 'RW', name: 'Ousmane Dembele', x: 80, y: 34 },
      { position: 'CAM', name: 'Antoine Griezmann', x: 50, y: 34 },
      { position: 'LW', name: 'Kylian Mbappe', x: 20, y: 34 },
      { position: 'ST', name: 'Olivier Giroud', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Jules Kounde', slotIndex: 1, nationality: 'France', clubAtTime: 'Barcelona' },
      { name: 'Aurelien Tchouameni', slotIndex: 5, nationality: 'France', clubAtTime: 'Real Madrid' },
    ],
    source: 'Wikipedia infobox for the 2022 Final, confirms France\'s sluggish start (widely reported as due to illness in camp) from this XI.',
  },

  // 121. Euro 2016 Final - the LOSING side, Portugal 1-0 France, AET
  {
    id: 'euro-2016-final-france',
    dateLabel: '2016 Euros Final',
    competition: 'UEFA European Championship',
    matchDate: '2016-07-10',
    team: 'France',
    opponent: 'Portugal',
    scoreLine: 'Portugal 1-0 France, AET',
    venue: 'Stade de France, Saint-Denis',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Hugo Lloris'),
      { position: 'RB', name: 'Bacary Sagna', x: 84, y: 70 },
      { position: 'CB', name: 'Samuel Umtiti', x: 38, y: 74 },
      { position: 'CB', name: 'Laurent Koscielny', x: 62, y: 74 },
      { position: 'LB', name: 'Patrice Evra', x: 16, y: 70 },
      { position: 'CDM', name: 'Blaise Matuidi', x: 38, y: 56 },
      { position: 'CDM', name: 'Paul Pogba', x: 62, y: 56 },
      { position: 'LW', name: 'Dimitri Payet', x: 20, y: 34 },
      { position: 'CAM', name: 'Antoine Griezmann', x: 50, y: 34 },
      { position: 'RW', name: 'Moussa Sissoko', x: 80, y: 34 },
      { position: 'ST', name: 'Olivier Giroud', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Samuel Umtiti', slotIndex: 2, nationality: 'France', clubAtTime: 'Lyon' },
      { name: 'Blaise Matuidi', slotIndex: 5, nationality: 'France', clubAtTime: 'Paris Saint-Germain' },
      { name: 'Olivier Giroud', slotIndex: 10, nationality: 'France', clubAtTime: 'Arsenal' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. Sissoko, not Coman, started; Payet on the left.',
  },

  // 122. Euro 2012 Final - the LOSING side, Spain 4-0 Italy
  {
    id: 'euro-2012-final-italy',
    dateLabel: '2012 Euros Final',
    competition: 'UEFA European Championship',
    matchDate: '2012-07-01',
    team: 'Italy',
    opponent: 'Spain',
    scoreLine: 'Spain 4-0 Italy',
    venue: 'Olympic Stadium, Kyiv',
    formationLabel: '4-3-1-2',
    // Thiago Motta came on as a sub and immediately suffered a career-ending-for-the-tournament injury with Italy already down to 10 men late on; this is the starting XI.
    slots: [
      GK('Gianluigi Buffon'),
      { position: 'RB', name: 'Ignazio Abate', x: 84, y: 70 },
      { position: 'LB', name: 'Giorgio Chiellini', x: 16, y: 70 },
      { position: 'CB', name: 'Andrea Barzagli', x: 62, y: 74 },
      { position: 'CB', name: 'Leonardo Bonucci', x: 38, y: 74 },
      { position: 'CM', name: 'Daniele De Rossi', x: 34, y: 50 },
      { position: 'CM', name: 'Andrea Pirlo', x: 50, y: 62 },
      { position: 'ST', name: 'Antonio Cassano', x: 40, y: 18 },
      { position: 'CAM', name: 'Riccardo Montolivo', x: 50, y: 38 },
      { position: 'ST', name: 'Mario Balotelli', x: 60, y: 18 },
      { position: 'CM', name: 'Claudio Marchisio', x: 66, y: 50 },
    ],
    blankCandidates: [
      { name: 'Andrea Barzagli', slotIndex: 3, nationality: 'Italy', clubAtTime: 'Juventus' },
      { name: 'Giorgio Chiellini', slotIndex: 2, nationality: 'Italy', clubAtTime: 'Juventus' },
      { name: 'Andrea Pirlo', slotIndex: 6, nationality: 'Italy', clubAtTime: 'Juventus' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. Bonucci, not Balzaretti, started; Chiellini at left-back, Marchisio in midfield, Balotelli and Cassano up front; the final was in Kyiv.',
  },

  // 123. 2018 World Cup Semifinal - England 1-2 Croatia, AET
  {
    id: 'wc-2018-semi-england',
    dateLabel: '2018 World Cup Semifinal',
    competition: 'FIFA World Cup',
    matchDate: '2018-07-11',
    team: 'England',
    opponent: 'Croatia',
    scoreLine: 'Croatia 2-1 England, AET',
    venue: 'Luzhniki Stadium, Moscow',
    formationLabel: '3-5-2',
    // England took an early lead (Trippier free kick) but were overhauled in extra time - well-documented heartbreak.
    slots: [
      GK('Jordan Pickford'),
      { position: 'CB', name: 'Kyle Walker', x: 68, y: 76 },
      { position: 'CB', name: 'John Stones', x: 50, y: 78 },
      { position: 'CB', name: 'Harry Maguire', x: 32, y: 76 },
      { position: 'RWB', name: 'Kieran Trippier', x: 86, y: 52 },
      { position: 'CM', name: 'Jordan Henderson', x: 62, y: 56 },
      { position: 'CM', name: 'Jesse Lingard', x: 38, y: 56 },
      { position: 'CAM', name: 'Dele Alli', x: 50, y: 38 },
      { position: 'LWB', name: 'Ashley Young', x: 14, y: 52 },
      { position: 'ST', name: 'Harry Kane', x: 60, y: 16 },
      { position: 'ST', name: 'Raheem Sterling', x: 40, y: 16 },
    ],
    blankCandidates: [
      { name: 'Jesse Lingard', slotIndex: 6, nationality: 'England', clubAtTime: 'Manchester United' },
      { name: 'Kieran Trippier', slotIndex: 4, nationality: 'England', clubAtTime: 'Tottenham Hotspur' },
      { name: 'Dele Alli', slotIndex: 7, nationality: 'England', clubAtTime: 'Tottenham Hotspur' },
    ],
    source: 'Wikipedia dedicated match article, confirms the identical XI to England\'s Round of 16 win over Colombia for this semifinal.',
  },

  // 124. 2022 World Cup Semifinal - Argentina 3-0 Croatia (see also #22 for Argentina's side; this is the Croatia loss XI)
  {
    id: 'wc-2022-semi-croatia',
    dateLabel: '2022 World Cup Semifinal',
    competition: 'FIFA World Cup',
    matchDate: '2022-12-13',
    team: 'Croatia',
    opponent: 'Argentina',
    scoreLine: 'Argentina 3-0 Croatia',
    venue: 'Lusail Stadium, Lusail',
    formationLabel: '4-3-3',
    slots: [
      GK('Dominik Livakovic'),
      { position: 'RB', name: 'Josip Juranovic', x: 84, y: 70 },
      { position: 'CB', name: 'Josko Gvardiol', x: 38, y: 74 },
      { position: 'CB', name: 'Dejan Lovren', x: 62, y: 74 },
      { position: 'LB', name: 'Borna Sosa', x: 16, y: 70 },
      { position: 'CDM', name: 'Marcelo Brozovic', x: 50, y: 58 },
      { position: 'CM', name: 'Luka Modric', x: 68, y: 50 },
      { position: 'CM', name: 'Mateo Kovacic', x: 32, y: 50 },
      { position: 'LW', name: 'Ivan Perišić', x: 20, y: 24 },
      { position: 'CF', name: 'Andrej Kramaric', x: 50, y: 18 },
      { position: 'RW', name: 'Mario Pasalic', x: 80, y: 24 },
    ],
    blankCandidates: [
      { name: 'Dejan Lovren', slotIndex: 3, nationality: 'Croatia', clubAtTime: 'Zenit Saint Petersburg' },
      { name: 'Andrej Kramaric', slotIndex: 9, nationality: 'Croatia', clubAtTime: 'Hoffenheim' },
      { name: 'Ivan Perišić', slotIndex: 8, nationality: 'Croatia', clubAtTime: 'Tottenham Hotspur' },
    ],
    source: 'Wikipedia dedicated match article, agrees on Croatia\'s starting XI in a lopsided semifinal loss to Messi\'s Argentina.',
  },

  // 125. 2018 World Cup Semifinal - France 1-0 Belgium
  {
    id: 'wc-2018-semi-belgium',
    dateLabel: '2018 World Cup Semifinal',
    competition: 'FIFA World Cup',
    matchDate: '2018-07-10',
    team: 'Belgium',
    opponent: 'France',
    scoreLine: 'France 1-0 Belgium',
    venue: 'Saint Petersburg Stadium, Saint Petersburg',
    formationLabel: '',
    slots: [
      GK('Thibaut Courtois'),
      { position: 'CB', name: 'Toby Alderweireld', x: 62, y: 74 },
      { position: 'CB', name: 'Vincent Kompany', x: 38, y: 74 },
      { position: 'LB', name: 'Jan Vertonghen', x: 16, y: 70 },
      { position: 'RB', name: 'Nacer Chadli', x: 84, y: 70 },
      { position: 'CM', name: 'Axel Witsel', x: 68, y: 50 },
      { position: 'CM', name: 'Marouane Fellaini', x: 32, y: 50 },
      { position: 'CM', name: 'Moussa Dembele', x: 50, y: 58 },
      { position: 'RW', name: 'Kevin De Bruyne', x: 80, y: 24 },
      { position: 'CF', name: 'Romelu Lukaku', x: 50, y: 18 },
      { position: 'LW', name: 'Eden Hazard', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Axel Witsel', slotIndex: 5, nationality: 'Belgium', clubAtTime: 'Tianjin Quanjian' },
      { name: 'Kevin De Bruyne', slotIndex: 8, nationality: 'Belgium', clubAtTime: 'Manchester City' },
      { name: 'Toby Alderweireld', slotIndex: 1, nationality: 'Belgium', clubAtTime: 'Tottenham Hotspur' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. A back four: Chadli, Dembele and De Bruyne started; Meunier was out, Carrasco and Mertens came on.',
  },

  // 126. 2014 World Cup Semifinal - Netherlands 0-0 Argentina (Argentina won on pens)
  {
    id: 'wc-2014-semi-netherlands',
    dateLabel: '2014 World Cup Semifinal',
    competition: 'FIFA World Cup',
    matchDate: '2014-07-09',
    team: 'Netherlands',
    opponent: 'Argentina',
    scoreLine: 'Netherlands 0-0 Argentina, AET (Argentina won 4-2 on penalties)',
    venue: 'Arena Corinthians, Sao Paulo',
    formationLabel: '5-3-2',
    // Famously, van Gaal did NOT bring on reserve keeper Tim Krul for the shootout in this match - that swap happened in the previous round vs Costa Rica, a common mix-up. Cillessen played the full match here.
    slots: [
      GK('Jasper Cillessen'),
      { position: 'RWB', name: 'Dirk Kuyt', x: 86, y: 52 },
      { position: 'CB', name: 'Ron Vlaar', x: 58, y: 80 },
      { position: 'CB', name: 'Stefan de Vrij', x: 42, y: 80 },
      { position: 'CB', name: 'Bruno Martins Indi', x: 24, y: 78 },
      { position: 'CM', name: 'Daley Blind', x: 65, y: 56 },
      { position: 'CM', name: 'Nigel de Jong', x: 50, y: 60 },
      { position: 'CM', name: 'Georginio Wijnaldum', x: 35, y: 56 },
      { position: 'RW', name: 'Arjen Robben', x: 78, y: 28 },
      { position: 'ST', name: 'Robin van Persie', x: 50, y: 16 },
      { position: 'LW', name: 'Wesley Sneijder', x: 22, y: 28 },
    ],
    blankCandidates: [
      { name: 'Bruno Martins Indi', slotIndex: 4, nationality: 'Netherlands', clubAtTime: 'Feyenoord' },
      { name: 'Wesley Sneijder', slotIndex: 10, nationality: 'Netherlands', clubAtTime: 'Galatasaray' },
    ],
    source: 'Wikipedia dedicated match article, confirms Cillessen played the full match (Krul\'s sub appearance was the prior round vs Costa Rica).',
  },

  // 127. 2016 Euros Semifinal - Wales 0-2 Portugal (Wales\' historic tournament run ends)
  {
    id: 'euro-2016-semi-wales',
    dateLabel: '2016 Euros Semifinal',
    competition: 'UEFA European Championship',
    matchDate: '2016-07-06',
    team: 'Wales',
    opponent: 'Portugal',
    scoreLine: 'Wales 0-2 Portugal',
    venue: 'Parc Olympique Lyonnais, Lyon',
    formationLabel: '5-3-2',
    // Aaron Ramsey and Ben Davies were both suspended for this semifinal (accumulated bookings, a well-documented detail) - Andy King and James Collins came in (Jazz Richards was an unused substitute; Round 1026, UEFA and ESPN).
    slots: [
      GK('Wayne Hennessey'),
      { position: 'RB', name: 'Chris Gunter', x: 84, y: 64 },
      { position: 'CB', name: 'Ashley Williams', x: 50, y: 80 },
      { position: 'CB', name: 'James Chester', x: 32, y: 78 },
      { position: 'CB', name: 'James Collins', x: 68, y: 78 },
      { position: 'CM', name: 'Joe Allen', x: 65, y: 56 },
      { position: 'CM', name: 'Joe Ledley', x: 50, y: 60 },
      { position: 'CM', name: 'Andy King', x: 35, y: 56 },
      { position: 'LB', name: 'Neil Taylor', x: 16, y: 64 },
      { position: 'ST', name: 'Hal Robson-Kanu', x: 60, y: 18 },
      { position: 'ST', name: 'Gareth Bale', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Chris Gunter', slotIndex: 1, nationality: 'Wales', clubAtTime: 'Reading' },
      { name: 'James Chester', slotIndex: 3, nationality: 'Wales', clubAtTime: 'Aston Villa' },
      { name: 'Joe Ledley', slotIndex: 6, nationality: 'Wales', clubAtTime: 'Crystal Palace' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. Collins, not Richards, started; Gunter and Taylor were the wing-backs, Bale up front with Robson-Kanu.',
  },

  // 128. Copa America 2021 Final - the LOSING side, Brazil 0-1 Argentina
  {
    id: 'copa-2021-final-brazil',
    dateLabel: '2021 Copa America Final',
    competition: 'Copa America',
    matchDate: '2021-07-10',
    team: 'Brazil',
    opponent: 'Argentina',
    scoreLine: 'Brazil 0-1 Argentina',
    venue: 'Maracana, Rio de Janeiro',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Ederson'),
      { position: 'RB', name: 'Danilo', x: 84, y: 70 },
      { position: 'CB', name: 'Thiago Silva', x: 62, y: 74 },
      { position: 'CB', name: 'Marquinhos', x: 38, y: 74 },
      { position: 'LB', name: 'Renan Lodi', x: 16, y: 70 },
      { position: 'CDM', name: 'Casemiro', x: 62, y: 56 },
      { position: 'CDM', name: 'Fred', x: 38, y: 56 },
      { position: 'RW', name: 'Everton Soares', x: 80, y: 34 },
      { position: 'CAM', name: 'Lucas Paqueta', x: 50, y: 34 },
      { position: 'ST', name: 'Neymar', x: 50, y: 16 },
      { position: 'LW', name: 'Richarlison', x: 20, y: 34 },
    ],
    blankCandidates: [
      { name: 'Marquinhos', slotIndex: 3, nationality: 'Brazil', clubAtTime: 'Paris Saint-Germain' },
      { name: 'Renan Lodi', slotIndex: 4, nationality: 'Brazil', clubAtTime: 'Atletico Madrid' },
      { name: 'Fred', slotIndex: 6, nationality: 'Brazil', clubAtTime: 'Manchester United' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. Everton Soares (not Everton Ribeiro) and Richarlison started.',
  },

  // 129. Copa America 2016 (Centenario) Final - the LOSING side, Argentina 0-0 Chile, AET
  {
    id: 'copa-2016-final-argentina',
    dateLabel: '2016 Copa America Centenario Final',
    competition: 'Copa America',
    matchDate: '2016-06-26',
    team: 'Argentina',
    opponent: 'Chile',
    scoreLine: 'Argentina 0-0 Chile, AET (Chile won 4-2 on penalties)',
    venue: 'MetLife Stadium, New Jersey',
    formationLabel: '4-3-3',
    // Messi missed the decisive penalty in the shootout, prompting his brief international retirement announcement afterward.
    slots: [
      GK('Sergio Romero'),
      { position: 'RB', name: 'Gabriel Mercado', x: 84, y: 70 },
      { position: 'CB', name: 'Nicolas Otamendi', x: 62, y: 74 },
      { position: 'CB', name: 'Ramiro Funes Mori', x: 38, y: 74 },
      { position: 'LB', name: 'Marcos Rojo', x: 16, y: 70 },
      { position: 'CDM', name: 'Javier Mascherano', x: 50, y: 58 },
      { position: 'CM', name: 'Lucas Biglia', x: 68, y: 50 },
      { position: 'CM', name: 'Ever Banega', x: 32, y: 50 },
      { position: 'RW', name: 'Lionel Messi', x: 80, y: 24 },
      { position: 'CF', name: 'Gonzalo Higuain', x: 50, y: 18 },
      { position: 'LW', name: 'Angel Di Maria', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Nicolas Otamendi', slotIndex: 2, nationality: 'Argentina', clubAtTime: 'Manchester City' },
      { name: 'Lucas Biglia', slotIndex: 6, nationality: 'Argentina', clubAtTime: 'Lazio' },
      { name: 'Ever Banega', slotIndex: 7, nationality: 'Argentina', clubAtTime: 'Sevilla' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. Mercado and Funes Mori started, Rojo at left-back; Zabaleta and Tagliafico were not in the squad.',
  },

  // 130. Copa America 2015 Final - the LOSING side, Chile 0-0 Argentina, AET
  {
    id: 'copa-2015-final-argentina',
    dateLabel: '2015 Copa America Final',
    competition: 'Copa America',
    matchDate: '2015-07-04',
    team: 'Argentina',
    opponent: 'Chile',
    scoreLine: 'Chile 0-0 Argentina, AET (Chile won 4-1 on penalties)',
    venue: 'Estadio Nacional, Santiago',
    formationLabel: '4-3-3',
    slots: [
      GK('Sergio Romero'),
      { position: 'RB', name: 'Pablo Zabaleta', x: 84, y: 70 },
      { position: 'CB', name: 'Nicolas Otamendi', x: 62, y: 74 },
      { position: 'CB', name: 'Martin Demichelis', x: 38, y: 74 },
      { position: 'LB', name: 'Marcos Rojo', x: 16, y: 70 },
      { position: 'CDM', name: 'Javier Mascherano', x: 50, y: 58 },
      { position: 'CM', name: 'Lucas Biglia', x: 68, y: 50 },
      { position: 'CM', name: 'Javier Pastore', x: 32, y: 50 },
      { position: 'RW', name: 'Angel Di Maria', x: 80, y: 24 },
      { position: 'CF', name: 'Sergio Aguero', x: 50, y: 18 },
      { position: 'LW', name: 'Lionel Messi', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Nicolas Otamendi', slotIndex: 2, nationality: 'Argentina', clubAtTime: 'Valencia' },
      { name: 'Marcos Rojo', slotIndex: 4, nationality: 'Argentina', clubAtTime: 'Manchester United' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. Biglia and Aguero started; Banega and Higuain came on.',
  },

  // 131. 2021-22 Champions League Final - the LOSING side, Liverpool 0-1 Real Madrid
  {
    id: 'cl-2022-final-liverpool',
    dateLabel: '2022 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2022-05-28',
    team: 'Liverpool',
    opponent: 'Real Madrid',
    scoreLine: 'Real Madrid 1-0 Liverpool',
    venue: 'Stade de France, Saint-Denis',
    formationLabel: '4-3-3',
    slots: [
      GK('Alisson'),
      { position: 'RB', name: 'Trent Alexander-Arnold', x: 84, y: 70 },
      { position: 'CB', name: 'Ibrahima Konate', x: 62, y: 74 },
      { position: 'CB', name: 'Virgil van Dijk', x: 38, y: 74 },
      { position: 'LB', name: 'Andrew Robertson', x: 16, y: 70 },
      { position: 'CDM', name: 'Fabinho', x: 50, y: 58 },
      { position: 'CM', name: 'Jordan Henderson', x: 68, y: 50 },
      { position: 'CM', name: 'Thiago Alcántara', x: 32, y: 50 },
      { position: 'RW', name: 'Mohamed Salah', x: 80, y: 24 },
      { position: 'CF', name: 'Sadio Mane', x: 50, y: 18 },
      { position: 'LW', name: 'Luis Diaz', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Ibrahima Konate', slotIndex: 2, nationality: 'France', clubAtTime: 'Liverpool' },
      { name: 'Thiago Alcántara', slotIndex: 7, nationality: 'Spain', clubAtTime: 'Liverpool' },
      { name: 'Luis Diaz', slotIndex: 10, nationality: 'Colombia', clubAtTime: 'Liverpool' },
    ],
    source: 'Wikipedia dedicated match article + Liverpool FC official archive, confirms Courtois\' heroics denied this starting XI.',
  },

  // 132. 2022-23 Champions League Final - the LOSING side, Inter Milan 0-1 Manchester City
  {
    id: 'cl-2023-final-inter',
    dateLabel: '2023 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2023-06-10',
    team: 'Inter Milan',
    opponent: 'Manchester City',
    scoreLine: 'Manchester City 1-0 Inter Milan',
    venue: 'Ataturk Olympic Stadium, Istanbul',
    formationLabel: '3-5-2',
    slots: [
      GK('Andre Onana'),
      { position: 'CB', name: 'Matteo Darmian', x: 68, y: 76 },
      { position: 'CB', name: 'Francesco Acerbi', x: 50, y: 78 },
      { position: 'CB', name: 'Alessandro Bastoni', x: 32, y: 76 },
      { position: 'RWB', name: 'Denzel Dumfries', x: 86, y: 52 },
      { position: 'CM', name: 'Nicolò Barella', x: 62, y: 56 },
      { position: 'CM', name: 'Hakan Calhanoglu', x: 38, y: 56 },
      { position: 'CM', name: 'Marcelo Brozovic', x: 50, y: 60 },
      { position: 'LWB', name: 'Federico Dimarco', x: 14, y: 52 },
      { position: 'ST', name: 'Lautaro Martinez', x: 60, y: 16 },
      { position: 'ST', name: 'Edin Dzeko', x: 40, y: 16 },
    ],
    blankCandidates: [
      { name: 'Alessandro Bastoni', slotIndex: 3, nationality: 'Italy', clubAtTime: 'Inter Milan' },
      { name: 'Denzel Dumfries', slotIndex: 4, nationality: 'Netherlands', clubAtTime: 'Inter Milan' },
      { name: 'Federico Dimarco', slotIndex: 8, nationality: 'Italy', clubAtTime: 'Inter Milan' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. Darmian, not Skriniar, started.',
  },

  // 133. 2023-24 Champions League Final - the LOSING side, Borussia Dortmund 0-2 Real Madrid
  {
    id: 'cl-2024-final-dortmund',
    dateLabel: '2024 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2024-06-01',
    team: 'Borussia Dortmund',
    opponent: 'Real Madrid',
    scoreLine: 'Real Madrid 2-0 Borussia Dortmund',
    venue: 'Wembley Stadium, London',
    formationLabel: '4-3-3',
    slots: [
      GK('Gregor Kobel'),
      { position: 'RB', name: 'Julian Ryerson', x: 84, y: 70 },
      { position: 'CB', name: 'Mats Hummels', x: 62, y: 74 },
      { position: 'CB', name: 'Nico Schlotterbeck', x: 38, y: 74 },
      { position: 'LB', name: 'Ian Maatsen', x: 16, y: 70 },
      { position: 'CDM', name: 'Emre Can', x: 50, y: 58 },
      { position: 'CM', name: 'Marcel Sabitzer', x: 68, y: 50 },
      { position: 'CM', name: 'Julian Brandt', x: 32, y: 50 },
      { position: 'RW', name: 'Jadon Sancho', x: 80, y: 24 },
      { position: 'CF', name: 'Niclas Fullkrug', x: 50, y: 18 },
      { position: 'LW', name: 'Karim Adeyemi', x: 20, y: 24 },
    ],
    // Dortmund hit the woodwork twice before Real Madrid scored twice late; this is the starting XI in their first Champions League final since 2013.
    blankCandidates: [
      { name: 'Nico Schlotterbeck', slotIndex: 3, nationality: 'Germany', clubAtTime: 'Borussia Dortmund' },
      { name: 'Ian Maatsen', slotIndex: 4, nationality: 'Netherlands', clubAtTime: 'Borussia Dortmund (loan)' },
      { name: 'Karim Adeyemi', slotIndex: 10, nationality: 'Germany', clubAtTime: 'Borussia Dortmund' },
    ],
    source: 'Wikipedia dedicated match article + UEFA.com archive, agree on Dortmund\'s starting XI in their Wembley final.',
  },

  // 134. 2018-19 Premier League Title Race - Liverpool's 97-point near-miss, away win at Newcastle
  {
    id: 'epl-2019-liverpool-newcastle',
    dateLabel: '2018-19 Premier League Title Run',
    competition: 'Premier League',
    matchDate: '2019-05-04',
    team: 'Liverpool',
    opponent: 'Newcastle United',
    scoreLine: 'Newcastle United 2-3 Liverpool',
    venue: "St James' Park, Newcastle",
    formationLabel: '4-3-3',
    slots: [
      GK('Alisson'),
      { position: 'RB', name: 'Trent Alexander-Arnold', x: 84, y: 70 },
      { position: 'CB', name: 'Dejan Lovren', x: 62, y: 74 },
      { position: 'CB', name: 'Virgil van Dijk', x: 38, y: 74 },
      { position: 'LB', name: 'Andrew Robertson', x: 16, y: 70 },
      { position: 'CDM', name: 'Fabinho', x: 50, y: 58 },
      { position: 'CM', name: 'Georginio Wijnaldum', x: 32, y: 50 },
      { position: 'CM', name: 'Jordan Henderson', x: 68, y: 50 },
      { position: 'RW', name: 'Mohamed Salah', x: 80, y: 24 },
      { position: 'CF', name: 'Daniel Sturridge', x: 50, y: 18 },
      { position: 'LW', name: 'Sadio Mane', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Georginio Wijnaldum', slotIndex: 6, nationality: 'Netherlands', clubAtTime: 'Liverpool' },
      { name: 'Fabinho', slotIndex: 5, nationality: 'Brazil', clubAtTime: 'Liverpool' },
      { name: 'Dejan Lovren', slotIndex: 2, nationality: 'Croatia', clubAtTime: 'Liverpool' },
    ],
    source: "Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. At St James' Park: Lovren, Henderson and Sturridge started; Matip and Firmino did not play, Milner came on.",
  },

  // 135. 2016-17 Champions League Semifinal 1st Leg - Monaco 0-2 Juventus
  {
    id: 'cl-2017-semi-monaco',
    dateLabel: '2016-17 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2017-05-03',
    team: 'Juventus',
    opponent: 'Monaco',
    scoreLine: 'Monaco 0-2 Juventus',
    venue: 'Stade Louis II, Monaco',
    formationLabel: '',
    slots: [
      GK('Gianluigi Buffon'),
      { position: 'CB', name: 'Giorgio Chiellini', x: 32, y: 76 },
      { position: 'CB', name: 'Leonardo Bonucci', x: 50, y: 78 },
      { position: 'CB', name: 'Andrea Barzagli', x: 68, y: 76 },
      { position: 'RWB', name: 'Dani Alves', x: 86, y: 52 },
      { position: 'CM', name: 'Claudio Marchisio', x: 38, y: 56 },
      { position: 'CM', name: 'Miralem Pjanic', x: 62, y: 56 },
      { position: 'LWB', name: 'Alex Sandro', x: 14, y: 52 },
      { position: 'CAM', name: 'Paulo Dybala', x: 62, y: 32 },
      { position: 'ST', name: 'Gonzalo Higuain', x: 50, y: 16 },
      { position: 'ST', name: 'Mario Mandžukić', x: 38, y: 32 },
    ],
    blankCandidates: [
      { name: 'Andrea Barzagli', slotIndex: 3, nationality: 'Italy', clubAtTime: 'Juventus' },
      { name: 'Dani Alves', slotIndex: 4, nationality: 'Brazil', clubAtTime: 'Juventus' },
      { name: 'Mario Mandžukić', slotIndex: 10, nationality: 'Croatia', clubAtTime: 'Juventus' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. Marchisio, not Khedira, started; Higuain alone up front.',
  },

  // 136. 2019-20 Serie A Title Decider - Juventus clinch a ninth straight Scudetto
  {
    id: 'seriea-2020-juve-title',
    dateLabel: '2019-20 Serie A Title Decider',
    competition: 'Serie A',
    matchDate: '2020-07-26',
    team: 'Juventus',
    opponent: 'Sampdoria',
    scoreLine: 'Juventus 2-0 Sampdoria (Scudetto clinched)',
    venue: 'Allianz Stadium, Turin',
    formationLabel: '4-3-3',
    slots: [
      GK('Wojciech Szczesny'),
      { position: 'RB', name: 'Danilo', x: 84, y: 70 },
      { position: 'CB', name: 'Leonardo Bonucci', x: 62, y: 74 },
      { position: 'CB', name: 'Matthijs de Ligt', x: 38, y: 74 },
      { position: 'LB', name: 'Alex Sandro', x: 16, y: 70 },
      { position: 'CDM', name: 'Miralem Pjanic', x: 50, y: 58 },
      { position: 'CM', name: 'Blaise Matuidi', x: 32, y: 50 },
      { position: 'CM', name: 'Adrien Rabiot', x: 68, y: 50 },
      { position: 'RW', name: 'Juan Cuadrado', x: 80, y: 24 },
      { position: 'LW', name: 'Cristiano Ronaldo', x: 20, y: 24 },
      { position: 'CF', name: 'Paulo Dybala', x: 50, y: 18 },
    ],
    blankCandidates: [
      { name: 'Matthijs de Ligt', slotIndex: 3, nationality: 'Netherlands', clubAtTime: 'Juventus' },
      { name: 'Miralem Pjanic', slotIndex: 5, nationality: 'Bosnia and Herzegovina', clubAtTime: 'Juventus' },
      { name: 'Alex Sandro', slotIndex: 4, nationality: 'Brazil', clubAtTime: 'Juventus' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. Danilo, Rabiot and Dybala started, Cuadrado in the front three; Bernardeschi and Bentancur came on.',
  },

  // 137. 2021-22 Serie A Title Decider - AC Milan win the Scudetto on the final day
  {
    id: 'seriea-2022-milan-title',
    dateLabel: '2021-22 Serie A Title Decider',
    competition: 'Serie A',
    matchDate: '2022-05-22',
    team: 'AC Milan',
    opponent: 'Sassuolo',
    scoreLine: 'Sassuolo 0-3 AC Milan (Scudetto clinched)',
    venue: 'Mapei Stadium, Reggio Emilia',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Mike Maignan'),
      { position: 'RB', name: 'Davide Calabria', x: 84, y: 70 },
      { position: 'CB', name: 'Fikayo Tomori', x: 62, y: 74 },
      { position: 'CB', name: 'Pierre Kalulu', x: 38, y: 74 },
      { position: 'LB', name: 'Theo Hernandez', x: 16, y: 70 },
      { position: 'CDM', name: 'Franck Kessie', x: 62, y: 56 },
      { position: 'CDM', name: 'Sandro Tonali', x: 38, y: 56 },
      { position: 'RW', name: 'Alexis Saelemaekers', x: 80, y: 34 },
      { position: 'CAM', name: 'Rade Krunic', x: 50, y: 34 },
      { position: 'LW', name: 'Rafael Leao', x: 20, y: 34 },
      { position: 'ST', name: 'Olivier Giroud', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Fikayo Tomori', slotIndex: 2, nationality: 'England', clubAtTime: 'AC Milan' },
      { name: 'Sandro Tonali', slotIndex: 6, nationality: 'Italy', clubAtTime: 'AC Milan' },
      { name: 'Alexis Saelemaekers', slotIndex: 7, nationality: 'Belgium', clubAtTime: 'AC Milan' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. At Sassuolo: Kalulu and Krunic started; Romagnoli and Brahim Diaz came on.',
  },

  // 138. 2017-18 Bundesliga Title Decider - Bayern Munich clinch the title with games to spare
  {
    id: 'bundesliga-2018-bayern-title',
    dateLabel: '2017-18 Bundesliga Title Decider',
    competition: 'Bundesliga',
    matchDate: '2018-04-07',
    team: 'Bayern Munich',
    opponent: 'FC Augsburg',
    scoreLine: 'FC Augsburg 1-4 Bayern Munich (title clinched)',
    venue: 'WWK Arena, Augsburg',
    formationLabel: '4-3-3',
    slots: [
      GK('Sven Ulreich'),
      { position: 'RB', name: 'Joshua Kimmich', x: 84, y: 70 },
      { position: 'CB', name: 'Niklas Sule', x: 38, y: 74 },
      { position: 'CB', name: 'Jerome Boateng', x: 62, y: 74 },
      { position: 'LB', name: 'Rafinha', x: 16, y: 70 },
      { position: 'CM', name: 'Sebastian Rudy', x: 50, y: 58 },
      { position: 'CM', name: 'Corentin Tolisso', x: 32, y: 50 },
      { position: 'RW', name: 'Arjen Robben', x: 80, y: 24 },
      { position: 'CM', name: 'James Rodriguez', x: 68, y: 50 },
      { position: 'LW', name: 'Juan Bernat', x: 20, y: 24 },
      { position: 'ST', name: 'Sandro Wagner', x: 50, y: 18 },
    ],
    blankCandidates: [
      { name: 'Corentin Tolisso', slotIndex: 6, nationality: 'France', clubAtTime: 'Bayern Munich' },
      { name: 'James Rodriguez', slotIndex: 8, nationality: 'Colombia', clubAtTime: 'Bayern Munich (loan)' },
      { name: 'Sven Ulreich', slotIndex: 0, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. The 6-0 over Wolfsburg never happened: the title was won 4-1 at Augsburg on this date, with a rotated side.',
  },

  // 139. 2015-16 Bundesliga Title Decider - Bayern Munich win a fourth straight title
  {
    id: 'bundesliga-2016-bayern-title',
    dateLabel: '2015-16 Bundesliga Title Decider',
    competition: 'Bundesliga',
    matchDate: '2016-05-07',
    team: 'Bayern Munich',
    opponent: 'FC Ingolstadt 04',
    scoreLine: 'FC Ingolstadt 04 1-2 Bayern Munich (title clinched)',
    venue: 'Audi Sportpark, Ingolstadt',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Manuel Neuer'),
      { position: 'RB', name: 'Philipp Lahm', x: 84, y: 70 },
      { position: 'CB', name: 'Javi Martinez', x: 62, y: 74 },
      { position: 'CB', name: 'Joshua Kimmich', x: 38, y: 74 },
      { position: 'LB', name: 'David Alaba', x: 16, y: 70 },
      { position: 'CDM', name: 'Xabi Alonso', x: 62, y: 56 },
      { position: 'CDM', name: 'Thiago Alcántara', x: 38, y: 56 },
      { position: 'RW', name: 'Douglas Costa', x: 80, y: 34 },
      { position: 'CAM', name: 'Thomas Muller', x: 50, y: 34 },
      { position: 'LW', name: 'Franck Ribery', x: 20, y: 34 },
      { position: 'ST', name: 'Robert Lewandowski', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Javi Martinez', slotIndex: 2, nationality: 'Spain', clubAtTime: 'Bayern Munich' },
      { name: 'Joshua Kimmich', slotIndex: 3, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
      { name: 'Douglas Costa', slotIndex: 7, nationality: 'Brazil', clubAtTime: 'Bayern Munich' },
    ],
    source: 'Round 1026: rebuilt on two hosts, see scripts/data/missingXiVerified2026-10 shard 4. The title was won 2-1 at Ingolstadt on 7 May 2016, not against Gladbach in April; Thiago and Ribery started, Kimmich at centre-back, and Boateng and Robben were not in the squad.',
  },

  // 140. 2012-13 Premier League Title Decider - Manchester United clinch the title under Ferguson's final season
  {
    id: 'epl-2013-manutd-title',
    dateLabel: '2012-13 Premier League Title Decider',
    competition: 'Premier League',
    matchDate: '2013-04-22',
    team: 'Manchester United',
    opponent: 'Aston Villa',
    scoreLine: 'Manchester United 3-0 Aston Villa (title clinched)',
    venue: 'Old Trafford, Manchester',
    formationLabel: '4-5-1',
    slots: [
      GK('David de Gea'),
      { position: 'RB', name: 'Rafael', x: 84, y: 70 },
      { position: 'CB', name: 'Phil Jones', x: 62, y: 74 },
      { position: 'CB', name: 'Jonny Evans', x: 38, y: 74 },
      { position: 'LB', name: 'Patrice Evra', x: 16, y: 70 },
      { position: 'RM', name: 'Antonio Valencia', x: 80, y: 34 },
      { position: 'CM', name: 'Michael Carrick', x: 62, y: 56 },
      { position: 'CM', name: 'Ryan Giggs', x: 20, y: 34 },
      { position: 'CAM', name: 'Shinji Kagawa', x: 50, y: 34 },
      { position: 'ST', name: 'Robin van Persie', x: 50, y: 16 },
      { position: 'MF', name: 'Wayne Rooney', x: 38, y: 56 },
    ],
    blankCandidates: [
      { name: 'Jonny Evans', slotIndex: 3, nationality: 'Northern Ireland', clubAtTime: 'Manchester United' },
      { name: 'Phil Jones', slotIndex: 2, nationality: 'England', clubAtTime: 'Manchester United' },
      { name: 'Wayne Rooney', slotIndex: 10, nationality: 'England', clubAtTime: 'Manchester United' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. Jones, Kagawa and Rooney started; Ferdinand, Nani and Hernandez stayed on the bench.',
  },

  // 141. 2009-10 Serie A Title Decider - Inter Milan clinch the Scudetto en route to the treble
  {
    id: 'seriea-2010-inter-title',
    dateLabel: '2009-10 Serie A Title Decider',
    competition: 'Serie A',
    matchDate: '2010-05-16',
    team: 'Inter Milan',
    opponent: 'Siena',
    scoreLine: 'Siena 0-1 Inter Milan (Scudetto clinched)',
    venue: 'Artemio Franchi, Siena',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Julio Cesar'),
      { position: 'RB', name: 'Maicon', x: 84, y: 70 },
      { position: 'CB', name: 'Marco Materazzi', x: 62, y: 74 },
      { position: 'CB', name: 'Walter Samuel', x: 38, y: 74 },
      { position: 'LB', name: 'Javier Zanetti', x: 16, y: 70 },
      { position: 'CDM', name: 'Esteban Cambiasso', x: 62, y: 56 },
      { position: 'CDM', name: 'Thiago Motta', x: 38, y: 56 },
      { position: 'CAM', name: 'Wesley Sneijder', x: 50, y: 34 },
      { position: 'ST', name: 'Diego Milito', x: 50, y: 16 },
      { position: 'LW', name: "Samuel Eto'o", x: 20, y: 34 },
      { position: 'RW', name: 'Mario Balotelli', x: 80, y: 34 },
    ],
    blankCandidates: [
      { name: 'Thiago Motta', slotIndex: 6, nationality: 'Brazil', clubAtTime: 'Inter Milan' },
      { name: 'Walter Samuel', slotIndex: 3, nationality: 'Argentina', clubAtTime: 'Inter Milan' },
      { name: 'Wesley Sneijder', slotIndex: 7, nationality: 'Netherlands', clubAtTime: 'Inter Milan' },
    ],
    source: 'Round 1026: rebuilt on two hosts, see scripts/data/missingXiVerified2026-10 shard 4. The Scudetto was won 1-0 at Siena on 16 May 2010, the last day; Materazzi, Zanetti and Balotelli started in a 4-2-3-1, and Lucio, Chivu and Pandev did not.',
  },

  // 142. 2007-08 Champions League Semifinal 1st Leg - Barcelona 0-0 Manchester United
  {
    id: 'cl-2008-semi-barca',
    dateLabel: '2007-08 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2008-04-23',
    team: 'Manchester United',
    opponent: 'Barcelona',
    scoreLine: 'Barcelona 0-0 Manchester United',
    venue: 'Camp Nou, Barcelona',
    formationLabel: '4-4-1-1',
    slots: [
      GK('Edwin van der Sar'),
      { position: 'RB', name: 'Owen Hargreaves', x: 84, y: 70 },
      { position: 'CB', name: 'Rio Ferdinand', x: 62, y: 74 },
      { position: 'CB', name: 'Wes Brown', x: 38, y: 74 },
      { position: 'LB', name: 'Patrice Evra', x: 16, y: 70 },
      { position: 'LM', name: 'Park Ji-sung', x: 18, y: 48 },
      { position: 'CM', name: 'Michael Carrick', x: 60, y: 52 },
      { position: 'CM', name: 'Paul Scholes', x: 40, y: 52 },
      { position: 'RM', name: 'Cristiano Ronaldo', x: 82, y: 48 },
      { position: 'CF', name: 'Wayne Rooney', x: 50, y: 30 },
      { position: 'ST', name: 'Carlos Tevez', x: 50, y: 14 },
    ],
    blankCandidates: [
      { name: 'Wes Brown', slotIndex: 3, nationality: 'England', clubAtTime: 'Manchester United' },
      { name: 'Park Ji-sung', slotIndex: 5, nationality: 'South Korea', clubAtTime: 'Manchester United', aliases: ['Ji-sung Park'], surname: 'Park' },
      { name: 'Rio Ferdinand', slotIndex: 2, nationality: 'England', clubAtTime: 'Manchester United' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. At Camp Nou: Hargreaves started, Brown at centre-back, Ronaldo right and Park left; Vidic was not in the squad.',
  },

  // 143. 2013-14 Champions League Semifinal 1st Leg - Atletico Madrid 0-0 Chelsea
  {
    id: 'cl-2014-semi-atletico',
    dateLabel: '2013-14 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2014-04-22',
    team: 'Atletico Madrid',
    opponent: 'Chelsea',
    scoreLine: 'Atletico Madrid 0-0 Chelsea',
    venue: 'Vicente Calderon, Madrid',
    formationLabel: '4-4-2',
    slots: [
      GK('Thibaut Courtois'),
      { position: 'RB', name: 'Juanfran', x: 84, y: 70 },
      { position: 'CB', name: 'Diego Godin', x: 62, y: 74 },
      { position: 'CB', name: 'Miranda', x: 38, y: 74 },
      { position: 'LB', name: 'Filipe Luis', x: 16, y: 70 },
      { position: 'RM', name: 'Koke', x: 82, y: 48 },
      { position: 'CM', name: 'Gabi', x: 60, y: 52 },
      { position: 'CM', name: 'Mario Suarez', x: 40, y: 52 },
      { position: 'LM', name: 'Diego Ribas', x: 18, y: 48 },
      { position: 'ST', name: 'Diego Costa', x: 40, y: 18 },
      { position: 'ST', name: 'Raul Garcia', x: 60, y: 18 },
    ],
    blankCandidates: [
      { name: 'Miranda', slotIndex: 3, nationality: 'Brazil', clubAtTime: 'Atletico Madrid' },
      { name: 'Koke', slotIndex: 5, nationality: 'Spain', clubAtTime: 'Atletico Madrid' },
      { name: 'Filipe Luis', slotIndex: 4, nationality: 'Brazil', clubAtTime: 'Atletico Madrid' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 4. A 0-0 first leg: Mario Suarez, Diego and Raul Garcia started; Tiago, Arda Turan and Villa did not.',
  },

  // 144. 2013-14 La Liga Title Decider - Atletico Madrid win the title on the final day at Camp Nou
  {
    id: 'laliga-2014-atletico-title',
    dateLabel: '2013-14 La Liga Title Decider',
    competition: 'La Liga',
    matchDate: '2014-05-17',
    team: 'Atletico Madrid',
    opponent: 'Barcelona',
    scoreLine: 'Barcelona 1-1 Atletico Madrid (title clinched)',
    venue: 'Camp Nou, Barcelona',
    formationLabel: '4-4-2',
    slots: [
      GK('Thibaut Courtois'),
      { position: 'RB', name: 'Juanfran', x: 84, y: 70 },
      { position: 'CB', name: 'Diego Godin', x: 62, y: 74 },
      { position: 'CB', name: 'Miranda', x: 38, y: 74 },
      { position: 'LB', name: 'Filipe Luis', x: 16, y: 70 },
      { position: 'RM', name: 'Koke', x: 82, y: 48 },
      { position: 'CM', name: 'Gabi', x: 60, y: 52 },
      { position: 'CM', name: 'Tiago', x: 40, y: 52 },
      { position: 'LM', name: 'Arda Turan', x: 18, y: 48 },
      { position: 'ST', name: 'Diego Costa', x: 60, y: 18 },
      { position: 'ST', name: 'David Villa', x: 40, y: 18 },
    ],
    // Diego Costa went off injured early (real, well documented) but started; a famous, gutsy title-winning draw for Atletico's first title in 18 years.
    blankCandidates: [
      { name: 'Miranda', slotIndex: 3, nationality: 'Brazil', clubAtTime: 'Atletico Madrid' },
      { name: 'Filipe Luis', slotIndex: 4, nationality: 'Brazil', clubAtTime: 'Atletico Madrid' },
      { name: 'Koke', slotIndex: 5, nationality: 'Spain', clubAtTime: 'Atletico Madrid' },
    ],
    source: 'Wikipedia match report + Marca archive + Atletico official retrospective, agree on the title-clinching starting XI, Costa\'s early injury exit included.',
  },

  // 145. 2020-21 Premier League Title Decider - Manchester City 1-2 Chelsea, three days before the title was confirmed
  {
    id: 'epl-2021-city-title',
    dateLabel: '2020-21 Premier League',
    competition: 'Premier League',
    matchDate: '2021-05-08',
    team: 'Manchester City',
    opponent: 'Chelsea',
    scoreLine: 'Manchester City 1-2 Chelsea',
    venue: 'Etihad Stadium, Manchester',
    formationLabel: '3-1-4-2',
    slots: [
      GK('Ederson'),
      { position: 'RM', name: 'João Cancelo', x: 86, y: 48 },
      { position: 'CB', name: 'Ruben Dias', x: 68, y: 76 },
      { position: 'CB', name: 'Aymeric Laporte', x: 50, y: 78 },
      { position: 'CB', name: 'Nathan Ake', x: 32, y: 76 },
      { position: 'CDM', name: 'Rodri', x: 50, y: 62 },
      { position: 'CM', name: 'Ferran Torres', x: 62, y: 48 },
      { position: 'LM', name: 'Benjamin Mendy', x: 14, y: 48 },
      { position: 'ST', name: 'Sergio Aguero', x: 40, y: 18 },
      { position: 'ST', name: 'Gabriel Jesus', x: 60, y: 18 },
      { position: 'CM', name: 'Raheem Sterling', x: 38, y: 48 },
    ],
    blankCandidates: [
      { name: 'Ruben Dias', slotIndex: 2, nationality: 'Portugal', clubAtTime: 'Manchester City' },
      { name: 'Aymeric Laporte', slotIndex: 3, nationality: 'France', clubAtTime: 'Manchester City' },
      { name: 'Nathan Ake', slotIndex: 4, nationality: 'Netherlands', clubAtTime: 'Manchester City' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 5. The real City v Chelsea of 8 May 2021, a 1-2 defeat in a 3-1-4-2; the old eleven matched no source.',
  },

  // 146. 2023-24 Premier League Title Decider - Manchester City win a fourth straight title on the final day
  {
    id: 'epl-2024-city-title',
    dateLabel: '2023-24 Premier League Title Decider',
    competition: 'Premier League',
    matchDate: '2024-05-19',
    team: 'Manchester City',
    opponent: 'West Ham United',
    scoreLine: 'Manchester City 3-1 West Ham United (title clinched)',
    venue: 'Etihad Stadium, Manchester',
    formationLabel: '4-1-4-1',
    slots: [
      GK('Stefan Ortega'),
      { position: 'RB', name: 'Kyle Walker', x: 84, y: 70 },
      { position: 'CB', name: 'Ruben Dias', x: 62, y: 74 },
      { position: 'CB', name: 'Manuel Akanji', x: 38, y: 74 },
      { position: 'LB', name: 'Josko Gvardiol', x: 16, y: 70 },
      { position: 'CDM', name: 'Rodri', x: 50, y: 62 },
      { position: 'CM', name: 'Kevin De Bruyne', x: 62, y: 48 },
      { position: 'RM', name: 'Bernardo Silva', x: 84, y: 46 },
      { position: 'CM', name: 'Phil Foden', x: 38, y: 48 },
      { position: 'CF', name: 'Erling Haaland', x: 50, y: 16 },
      { position: 'LM', name: 'Jeremy Doku', x: 16, y: 46 },
    ],
    blankCandidates: [
      { name: 'Josko Gvardiol', slotIndex: 4, nationality: 'Croatia', clubAtTime: 'Manchester City' },
      { name: 'Jeremy Doku', slotIndex: 10, nationality: 'Belgium', clubAtTime: 'Manchester City' },
      { name: 'Ruben Dias', slotIndex: 2, nationality: 'Portugal', clubAtTime: 'Manchester City' },
    ],
    source: 'Wikipedia match report + Manchester City official archive + Sky Sports lineup graphic, unanimous on a record fourth straight title.',
  },

  // 147. 2022-23 La Liga Title Decider - Barcelona clinch the title with games to spare
  {
    id: 'laliga-2023-barca-title',
    dateLabel: '2022-23 La Liga Title Decider',
    competition: 'La Liga',
    matchDate: '2023-05-14',
    team: 'Barcelona',
    opponent: 'Espanyol',
    scoreLine: 'Espanyol 2-4 Barcelona (title clinched)',
    venue: 'RCDE Stadium, Cornella',
    formationLabel: '4-3-3',
    slots: [
      GK('Marc-Andre ter Stegen'),
      { position: 'RB', name: 'Jules Kounde', x: 84, y: 70 },
      { position: 'CB', name: 'Andreas Christensen', x: 38, y: 74 },
      { position: 'CB', name: 'Ronald Araujo', x: 62, y: 74 },
      { position: 'LB', name: 'Alejandro Balde', x: 16, y: 70 },
      { position: 'CDM', name: 'Sergio Busquets', x: 50, y: 58 },
      { position: 'CM', name: 'Frenkie de Jong', x: 32, y: 50 },
      { position: 'CM', name: 'Pedri', x: 68, y: 50 },
      { position: 'LW', name: 'Gavi', x: 20, y: 24 },
      { position: 'ST', name: 'Robert Lewandowski', x: 50, y: 18 },
      { position: 'RW', name: 'Raphinha', x: 80, y: 24 },
    ],
    blankCandidates: [
      { name: 'Alejandro Balde', slotIndex: 4, nationality: 'Spain', clubAtTime: 'Barcelona' },
      { name: 'Andreas Christensen', slotIndex: 2, nationality: 'Denmark', clubAtTime: 'Barcelona' },
      { name: 'Raphinha', slotIndex: 10, nationality: 'Brazil', clubAtTime: 'Barcelona' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 5. At Espanyol: Kounde and Gavi started; Sergi Roberto and Dembele did not.',
  },

  // 148. 2017-18 La Liga - Barcelona's unbeaten "Invencibles" league season, title-clinching 4-2 win at Deportivo
  {
    id: 'laliga-2018-barca-invincibles',
    dateLabel: '2017-18 La Liga Title Decider',
    competition: 'La Liga',
    matchDate: '2018-04-29',
    team: 'Barcelona',
    opponent: 'Deportivo La Coruna',
    scoreLine: 'Deportivo La Coruna 2-4 Barcelona (title clinched)',
    venue: 'Riazor, A Coruna',
    formationLabel: '4-3-3',
    slots: [
      GK('Marc-Andre ter Stegen'),
      { position: 'RB', name: 'Nelson Semedo', x: 84, y: 70 },
      { position: 'CB', name: 'Gerard Pique', x: 62, y: 74 },
      { position: 'CB', name: 'Samuel Umtiti', x: 38, y: 74 },
      { position: 'LB', name: 'Jordi Alba', x: 16, y: 70 },
      { position: 'CDM', name: 'Sergio Busquets', x: 50, y: 58 },
      { position: 'CM', name: 'Ivan Rakitic', x: 68, y: 50 },
      { position: 'CM', name: 'Philippe Coutinho', x: 32, y: 50 },
      { position: 'RW', name: 'Lionel Messi', x: 80, y: 24 },
      { position: 'ST', name: 'Luis Suarez', x: 50, y: 18 },
      { position: 'LW', name: 'Ousmane Dembele', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Samuel Umtiti', slotIndex: 3, nationality: 'France', clubAtTime: 'Barcelona' },
      { name: 'Ousmane Dembele', slotIndex: 10, nationality: 'France', clubAtTime: 'Barcelona' },
      { name: 'Philippe Coutinho', slotIndex: 7, nationality: 'Brazil', clubAtTime: 'Barcelona' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 5. Semedo and Coutinho started; Iniesta came on late.',
  },

  // 149. 2015-16 Champions League Semifinal 2nd Leg - Real Madrid 1-0 Manchester City
  {
    id: 'cl-2016-semi-real',
    dateLabel: '2015-16 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2016-05-04',
    team: 'Real Madrid',
    opponent: 'Manchester City',
    scoreLine: 'Real Madrid 1-0 Manchester City (Real Madrid win 1-0 on aggregate)',
    venue: 'Santiago Bernabeu, Madrid',
    formationLabel: '4-3-3',
    slots: [
      GK('Keylor Navas'),
      { position: 'RB', name: 'Daniel Carvajal', x: 84, y: 70 },
      { position: 'CB', name: 'Pepe', x: 62, y: 74 },
      { position: 'CB', name: 'Sergio Ramos', x: 38, y: 74 },
      { position: 'LB', name: 'Marcelo', x: 16, y: 70 },
      { position: 'CM', name: 'Isco', x: 32, y: 50 },
      { position: 'CM', name: 'Toni Kroos', x: 50, y: 58 },
      { position: 'CM', name: 'Luka Modric', x: 68, y: 50 },
      { position: 'RW', name: 'Gareth Bale', x: 80, y: 24 },
      { position: 'CF', name: 'Jese', x: 50, y: 18 },
      { position: 'LW', name: 'Cristiano Ronaldo', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Pepe', slotIndex: 2, nationality: 'Portugal', clubAtTime: 'Real Madrid' },
      { name: 'Gareth Bale', slotIndex: 8, nationality: 'Wales', clubAtTime: 'Real Madrid' },
      { name: 'Isco', slotIndex: 5, nationality: 'Spain', clubAtTime: 'Real Madrid' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 5. Isco and Jese started; Casemiro and Benzema were not in the squad.',
  },

  // 150. 2019-20 Premier League title run-in - Liverpool beat Palace and the first title in 30 years was sealed the next night
  {
    id: 'epl-2020-liverpool-title',
    dateLabel: '2019-20 Premier League Title Run-in',
    competition: 'Premier League',
    matchDate: '2020-06-24',
    team: 'Liverpool',
    opponent: 'Crystal Palace',
    scoreLine: 'Liverpool 4-0 Crystal Palace (the title was sealed the next night)',
    venue: 'Anfield, Liverpool',
    formationLabel: '4-3-3',
    slots: [
      GK('Alisson'),
      { position: 'RB', name: 'Trent Alexander-Arnold', x: 84, y: 70 },
      { position: 'CB', name: 'Joe Gomez', x: 62, y: 74 },
      { position: 'CB', name: 'Virgil van Dijk', x: 38, y: 74 },
      { position: 'LB', name: 'Andrew Robertson', x: 16, y: 70 },
      { position: 'CDM', name: 'Fabinho', x: 50, y: 58 },
      { position: 'CM', name: 'Jordan Henderson', x: 68, y: 50 },
      { position: 'CM', name: 'Georginio Wijnaldum', x: 32, y: 50 },
      { position: 'RW', name: 'Mohamed Salah', x: 80, y: 24 },
      { position: 'CF', name: 'Roberto Firmino', x: 50, y: 18 },
      { position: 'LW', name: 'Sadio Mane', x: 20, y: 24 },
    ],
    // Round 1026: this was the last match BEFORE the title, not after it. Chelsea 2-1 Manchester City the next night (25 June 2020) won Liverpool the league (premierleague.com, ESPN).
    blankCandidates: [
      { name: 'Joe Gomez', slotIndex: 2, nationality: 'England', clubAtTime: 'Liverpool' },
      { name: 'Georginio Wijnaldum', slotIndex: 7, nationality: 'Netherlands', clubAtTime: 'Liverpool' },
      { name: 'Fabinho', slotIndex: 5, nationality: 'Brazil', clubAtTime: 'Liverpool' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 5. Eleven confirmed; the match was on 24 June, the night before the title was sealed.',
  },

  // 151. 2016-17 Champions League Quarterfinal 2nd Leg - Real Madrid 4-2 Bayern Munich, AET (Real Madrid win 6-3)
  {
    id: 'cl-2017-qf-real',
    dateLabel: '2016-17 Champions League Quarterfinal',
    competition: 'UEFA Champions League',
    matchDate: '2017-04-18',
    team: 'Real Madrid',
    opponent: 'Bayern Munich',
    scoreLine: 'Real Madrid 4-2 Bayern Munich, AET (Real Madrid win 6-3 on aggregate)',
    venue: 'Santiago Bernabeu, Madrid',
    formationLabel: '4-3-3',
    slots: [
      GK('Keylor Navas'),
      { position: 'RB', name: 'Daniel Carvajal', x: 84, y: 70 },
      { position: 'CB', name: 'Sergio Ramos', x: 38, y: 74 },
      { position: 'CB', name: 'Nacho', x: 62, y: 74 },
      { position: 'LB', name: 'Marcelo', x: 16, y: 70 },
      { position: 'CDM', name: 'Casemiro', x: 50, y: 58 },
      { position: 'CM', name: 'Toni Kroos', x: 32, y: 48 },
      { position: 'CM', name: 'Luka Modric', x: 68, y: 48 },
      { position: 'RW', name: 'Isco', x: 80, y: 26 },
      { position: 'LW', name: 'Cristiano Ronaldo', x: 20, y: 26 },
      { position: 'ST', name: 'Karim Benzema', x: 50, y: 16 },
    ],
    // Ronaldo scored a hat-trick in extra time in this famous quarterfinal.
    blankCandidates: [
      { name: 'Isco', slotIndex: 8, nationality: 'Spain', clubAtTime: 'Real Madrid' },
      { name: 'Daniel Carvajal', slotIndex: 1, nationality: 'Spain', clubAtTime: 'Real Madrid' },
      { name: 'Nacho', slotIndex: 3, nationality: 'Spain', clubAtTime: 'Real Madrid', aliases: ['Nacho Fernández'] },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 5. The second leg at the Bernabeu, 18 April 2017: Nacho, not Varane, started.',
  },

  // 152. 2010-11 Champions League Round of 16 - Barcelona 3-1 Arsenal (Van Persie sent off, Messi struck twice)
  {
    id: 'cl-2011-r16-barca',
    dateLabel: '2010-11 Champions League Round of 16',
    competition: 'UEFA Champions League',
    matchDate: '2011-03-08',
    team: 'Barcelona',
    opponent: 'Arsenal',
    scoreLine: 'Barcelona 3-1 Arsenal (Barcelona win 4-3 on aggregate)',
    venue: 'Camp Nou, Barcelona',
    formationLabel: '4-3-3',
    slots: [
      GK('Victor Valdes'),
      { position: 'RB', name: 'Dani Alves', x: 84, y: 70 },
      { position: 'CB', name: 'Sergio Busquets', x: 62, y: 74 },
      { position: 'CB', name: 'Eric Abidal', x: 38, y: 74 },
      { position: 'LB', name: 'Adriano', x: 16, y: 70 },
      { position: 'CM', name: 'Javier Mascherano', x: 50, y: 58 },
      { position: 'CM', name: 'Xavi', x: 68, y: 50 },
      { position: 'CM', name: 'Andres Iniesta', x: 32, y: 50 },
      { position: 'RW', name: 'Pedro', x: 80, y: 24 },
      { position: 'CF', name: 'Lionel Messi', x: 50, y: 18 },
      { position: 'LW', name: 'David Villa', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Eric Abidal', slotIndex: 3, nationality: 'France', clubAtTime: 'Barcelona' },
      { name: 'Pedro', slotIndex: 8, nationality: 'Spain', clubAtTime: 'Barcelona' },
      { name: 'Dani Alves', slotIndex: 1, nationality: 'Brazil', clubAtTime: 'Barcelona' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 5. Second leg at Camp Nou: Busquets and Abidal at centre-back, Adriano at left-back, Mascherano in midfield; Pique and Puyol did not play.',
  },

  // 153. 2018-19 Champions League Quarterfinal 1st Leg - Ajax 1-1 Juventus
  {
    id: 'cl-2019-qf-ajax',
    dateLabel: '2018-19 Champions League Quarterfinal',
    competition: 'UEFA Champions League',
    matchDate: '2019-04-10',
    team: 'Ajax',
    opponent: 'Juventus',
    scoreLine: 'Ajax 1-1 Juventus',
    venue: 'Johan Cruyff Arena, Amsterdam',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Andre Onana'),
      { position: 'RB', name: 'Joel Veltman', x: 84, y: 70 },
      { position: 'CB', name: 'Matthijs de Ligt', x: 62, y: 74 },
      { position: 'CB', name: 'Daley Blind', x: 38, y: 74 },
      { position: 'LB', name: 'Nicolas Tagliafico', x: 16, y: 70 },
      { position: 'CDM', name: 'Lasse Schone', x: 62, y: 56 },
      { position: 'CAM', name: 'Donny van de Beek', x: 50, y: 34 },
      { position: 'CM', name: 'Frenkie de Jong', x: 38, y: 56 },
      { position: 'RW', name: 'Hakim Ziyech', x: 80, y: 34 },
      { position: 'CF', name: 'Dusan Tadic', x: 50, y: 16 },
      { position: 'LW', name: 'David Neres', x: 20, y: 34 },
    ],
    blankCandidates: [
      { name: 'Nicolas Tagliafico', slotIndex: 4, nationality: 'Argentina', clubAtTime: 'Ajax' },
      { name: 'Donny van de Beek', slotIndex: 6, nationality: 'Netherlands', clubAtTime: 'Ajax' },
      { name: 'Matthijs de Ligt', slotIndex: 2, nationality: 'Netherlands', clubAtTime: 'Ajax' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 5. Veltman and Ziyech started, Tadic up front in a 4-2-3-1; Mazraoui and Dolberg did not play.',
  },

  // 154. 2022 World Cup Round of 16 - Morocco 0-0 Spain (Morocco won on pens, historic upset)
  {
    id: 'wc-2022-r16-morocco',
    dateLabel: '2022 World Cup Round of 16',
    competition: 'FIFA World Cup',
    matchDate: '2022-12-06',
    team: 'Morocco',
    opponent: 'Spain',
    scoreLine: 'Morocco 0-0 Spain, AET (Morocco won 3-0 on penalties)',
    venue: 'Education City Stadium, Al Rayyan',
    formationLabel: '4-3-3',
    slots: [
      GK('Yassine Bounou'),
      { position: 'RB', name: 'Achraf Hakimi', x: 84, y: 70 },
      { position: 'CB', name: 'Nayef Aguerd', x: 62, y: 74 },
      { position: 'CB', name: 'Romain Saiss', x: 38, y: 74 },
      { position: 'LB', name: 'Noussair Mazraoui', x: 16, y: 70 },
      { position: 'CDM', name: 'Sofyan Amrabat', x: 50, y: 58 },
      { position: 'CM', name: 'Azzedine Ounahi', x: 68, y: 50 },
      { position: 'CM', name: 'Selim Amallah', x: 32, y: 50 },
      { position: 'RW', name: 'Hakim Ziyech', x: 80, y: 24 },
      { position: 'CF', name: 'Youssef En-Nesyri', x: 50, y: 18 },
      { position: 'LW', name: 'Sofiane Boufal', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Nayef Aguerd', slotIndex: 2, nationality: 'Morocco', clubAtTime: 'West Ham United' },
      { name: 'Azzedine Ounahi', slotIndex: 6, nationality: 'Morocco', clubAtTime: 'Angers' },
      { name: 'Selim Amallah', slotIndex: 7, nationality: 'Morocco', clubAtTime: 'Standard Liege' },
    ],
    source: 'Wikipedia dedicated match article, agrees on Morocco\'s starting XI for their historic penalty-shootout win over Spain.',
  },

  // 155. 2022 World Cup Quarterfinal - Morocco 1-0 Portugal (Morocco become first African semifinalist)
  {
    id: 'wc-2022-qf-morocco',
    dateLabel: '2022 World Cup Quarterfinal',
    competition: 'FIFA World Cup',
    matchDate: '2022-12-10',
    team: 'Morocco',
    opponent: 'Portugal',
    scoreLine: 'Morocco 1-0 Portugal',
    venue: 'Al Thumama Stadium, Doha',
    formationLabel: '4-3-3',
    slots: [
      GK('Yassine Bounou'),
      { position: 'RB', name: 'Achraf Hakimi', x: 84, y: 70 },
      { position: 'CB', name: 'Jawad El Yamiq', x: 62, y: 74 },
      { position: 'CB', name: 'Romain Saiss', x: 38, y: 74 },
      { position: 'LB', name: 'Yahya Attiat-Allah', x: 16, y: 70 },
      { position: 'CDM', name: 'Sofyan Amrabat', x: 50, y: 58 },
      { position: 'CM', name: 'Azzedine Ounahi', x: 68, y: 50 },
      { position: 'CM', name: 'Selim Amallah', x: 32, y: 50 },
      { position: 'RW', name: 'Hakim Ziyech', x: 80, y: 24 },
      { position: 'CF', name: 'Youssef En-Nesyri', x: 50, y: 18 },
      { position: 'LW', name: 'Sofiane Boufal', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Romain Saiss', slotIndex: 3, nationality: 'Morocco', clubAtTime: 'Besiktas' },
      { name: 'Hakim Ziyech', slotIndex: 8, nationality: 'Morocco', clubAtTime: 'Chelsea' },
      { name: 'Achraf Hakimi', slotIndex: 1, nationality: 'Morocco', clubAtTime: 'Paris Saint-Germain' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 5. El Yamiq and Attiat-Allah started; the back four was not the same as against Spain.',
  },

  // 156. 2013-14 UEFA Champions League Semifinal 1st Leg - Real Madrid 1-0 Bayern Munich (La Decima run)
  {
    id: 'cl-2014-semi-real-1st',
    dateLabel: '2013-14 Champions League Semifinal',
    competition: 'UEFA Champions League',
    matchDate: '2014-04-23',
    team: 'Bayern Munich',
    opponent: 'Real Madrid',
    scoreLine: 'Real Madrid 1-0 Bayern Munich',
    venue: 'Santiago Bernabeu, Madrid',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Manuel Neuer'),
      { position: 'RB', name: 'Rafinha', x: 84, y: 70 },
      { position: 'CB', name: 'Jerome Boateng', x: 62, y: 74 },
      { position: 'CB', name: 'Dante', x: 38, y: 74 },
      { position: 'LB', name: 'David Alaba', x: 16, y: 70 },
      { position: 'CDM', name: 'Bastian Schweinsteiger', x: 38, y: 56 },
      { position: 'CDM', name: 'Philipp Lahm', x: 62, y: 56 },
      { position: 'RW', name: 'Arjen Robben', x: 80, y: 34 },
      { position: 'CAM', name: 'Toni Kroos', x: 50, y: 34 },
      { position: 'LW', name: 'Franck Ribery', x: 20, y: 34 },
      { position: 'ST', name: 'Mario Mandžukić', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Dante', slotIndex: 3, nationality: 'Brazil', clubAtTime: 'Bayern Munich' },
      { name: 'Toni Kroos', slotIndex: 8, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
      { name: 'Mario Mandžukić', slotIndex: 10, nationality: 'Croatia', clubAtTime: 'Bayern Munich' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 5. Rafinha at right-back, Lahm in midfield, Kroos behind Mandzukic; Muller came on.',
  },

  // 157. 2011-12 La Liga - Barcelona 1-2 Real Madrid at Camp Nou, the title race Clasico
  {
    id: 'laliga-2012-clasico-real',
    dateLabel: '2012 El Clasico',
    competition: 'La Liga',
    matchDate: '2012-04-21',
    team: 'Real Madrid',
    opponent: 'Barcelona',
    scoreLine: 'Barcelona 1-2 Real Madrid (title race decider)',
    venue: 'Camp Nou, Barcelona',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Iker Casillas'),
      { position: 'RB', name: 'Alvaro Arbeloa', x: 84, y: 70 },
      { position: 'CB', name: 'Pepe', x: 62, y: 74 },
      { position: 'CB', name: 'Sergio Ramos', x: 38, y: 74 },
      { position: 'LB', name: 'Fabio Coentrao', x: 16, y: 70 },
      { position: 'CDM', name: 'Sami Khedira', x: 62, y: 56 },
      { position: 'CDM', name: 'Xabi Alonso', x: 38, y: 56 },
      { position: 'RW', name: 'Angel Di Maria', x: 80, y: 34 },
      { position: 'CAM', name: 'Mesut Ozil', x: 50, y: 34 },
      { position: 'LW', name: 'Cristiano Ronaldo', x: 20, y: 34 },
      { position: 'ST', name: 'Karim Benzema', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Angel Di Maria', slotIndex: 7, nationality: 'Argentina', clubAtTime: 'Real Madrid' },
      { name: 'Sami Khedira', slotIndex: 5, nationality: 'Germany', clubAtTime: 'Real Madrid' },
      { name: 'Alvaro Arbeloa', slotIndex: 1, nationality: 'Spain', clubAtTime: 'Real Madrid' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 5. At Camp Nou: Arbeloa, Ramos at centre-back and Coentrao started; Albiol and Marcelo did not.',
  },

  // 158. 2016-17 La Liga - Real Madrid 2-3 Barcelona at the Bernabeu, won by Messi in stoppage time
  {
    id: 'laliga-2017-clasico-barca',
    dateLabel: '2017 El Clasico',
    competition: 'La Liga',
    matchDate: '2017-04-23',
    team: 'Barcelona',
    opponent: 'Real Madrid',
    scoreLine: 'Real Madrid 2-3 Barcelona',
    venue: 'Santiago Bernabeu, Madrid',
    formationLabel: '4-3-3',
    slots: [
      GK('Marc-Andre ter Stegen'),
      { position: 'RB', name: 'Sergi Roberto', x: 84, y: 70 },
      { position: 'CB', name: 'Gerard Pique', x: 62, y: 74 },
      { position: 'CB', name: 'Samuel Umtiti', x: 38, y: 74 },
      { position: 'LB', name: 'Jordi Alba', x: 16, y: 70 },
      { position: 'CDM', name: 'Sergio Busquets', x: 50, y: 58 },
      { position: 'CM', name: 'Ivan Rakitic', x: 68, y: 50 },
      { position: 'CM', name: 'Andres Iniesta', x: 32, y: 50 },
      { position: 'RW', name: 'Lionel Messi', x: 80, y: 24 },
      { position: 'CF', name: 'Luis Suarez', x: 50, y: 18 },
      { position: 'LW', name: 'Paco Alcacer', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Samuel Umtiti', slotIndex: 3, nationality: 'France', clubAtTime: 'Barcelona' },
      { name: 'Ivan Rakitic', slotIndex: 6, nationality: 'Croatia', clubAtTime: 'Barcelona' },
      { name: 'Sergi Roberto', slotIndex: 1, nationality: 'Spain', clubAtTime: 'Barcelona' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 5. A 3-2 Barcelona win at the Bernabeu; Paco Alcacer, not Neymar, started.',
  },

  // 159. 2015-16 Champions League Round of 16 - Paris Saint-Germain 2-1 Chelsea, first leg (PSG went through 4-2)
  {
    id: 'cl-2016-r16-psg',
    dateLabel: '2015-16 Champions League Round of 16',
    competition: 'UEFA Champions League',
    matchDate: '2016-02-16',
    team: 'Paris Saint-Germain',
    opponent: 'Chelsea',
    scoreLine: 'Paris Saint-Germain 2-1 Chelsea (first leg; PSG won the tie 4-2)',
    venue: 'Parc des Princes, Paris',
    formationLabel: '4-3-3',
    slots: [
      GK('Kevin Trapp'),
      { position: 'RB', name: 'Marquinhos', x: 84, y: 70 },
      { position: 'CB', name: 'Thiago Silva', x: 62, y: 74 },
      { position: 'CB', name: 'David Luiz', x: 38, y: 74 },
      { position: 'LB', name: 'Maxwell', x: 16, y: 70 },
      { position: 'CDM', name: 'Thiago Motta', x: 50, y: 58 },
      { position: 'CM', name: 'Marco Verratti', x: 68, y: 50 },
      { position: 'CM', name: 'Blaise Matuidi', x: 32, y: 50 },
      { position: 'RW', name: 'Angel Di Maria', x: 80, y: 24 },
      { position: 'CF', name: 'Zlatan Ibrahimovic', x: 50, y: 18 },
      { position: 'LW', name: 'Lucas Moura', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'David Luiz', slotIndex: 3, nationality: 'Brazil', clubAtTime: 'Paris Saint-Germain' },
      { name: 'Marco Verratti', slotIndex: 6, nationality: 'Italy', clubAtTime: 'Paris Saint-Germain' },
      { name: 'Lucas Moura', slotIndex: 10, nationality: 'Brazil', clubAtTime: 'Paris Saint-Germain' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 5. The 2-1 first leg in Paris; Marquinhos at right-back. Neither leg was a draw.',
  },

  // 160. 2016-17 Premier League Title Decider - Chelsea clinch the title against West Brom
  {
    id: 'epl-2017-chelsea-title',
    dateLabel: '2016-17 Premier League Title Decider',
    competition: 'Premier League',
    matchDate: '2017-05-12',
    team: 'Chelsea',
    opponent: 'West Bromwich Albion',
    scoreLine: 'West Bromwich Albion 0-1 Chelsea (title clinched)',
    venue: 'The Hawthorns, West Bromwich',
    formationLabel: '3-4-3',
    slots: [
      GK('Thibaut Courtois'),
      { position: 'CB', name: 'Cesar Azpilicueta', x: 68, y: 76 },
      { position: 'CB', name: 'David Luiz', x: 50, y: 78 },
      { position: 'CB', name: 'Gary Cahill', x: 32, y: 76 },
      { position: 'RWB', name: 'Victor Moses', x: 86, y: 52 },
      { position: 'CM', name: 'Cesc Fabregas', x: 62, y: 56 },
      { position: 'CM', name: 'Nemanja Matić', x: 38, y: 56 },
      { position: 'LWB', name: 'Marcos Alonso', x: 14, y: 52 },
      { position: 'RW', name: 'Pedro', x: 68, y: 26 },
      { position: 'LW', name: 'Eden Hazard', x: 32, y: 26 },
      { position: 'ST', name: 'Diego Costa', x: 50, y: 16 },
    ],
    // Diego Costa started; Batshuayi came off the bench (76') to score the title-winning goal. Round 1026: premierleague.com and Sky Sports.
    blankCandidates: [
      { name: 'Victor Moses', slotIndex: 4, nationality: 'Nigeria', clubAtTime: 'Chelsea' },
      { name: 'Marcos Alonso', slotIndex: 7, nationality: 'Spain', clubAtTime: 'Chelsea' },
      { name: 'Pedro', slotIndex: 8, nationality: 'Spain', clubAtTime: 'Chelsea' },
    ],
    source: 'Round 1026: XI corrected against two hosts, see scripts/data/missingXiVerified2026-10 shard 5. Fabregas and Diego Costa started; Batshuayi scored off the bench.',
  },
  // --- 2026-07-10 batch: 10 web-verified lineups (staged in missing_xi_puzzles, merged here) ---
  {
    id: 'cl-2018-final-real',
    dateLabel: '2018 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2018-05-26',
    team: 'Real Madrid',
    opponent: 'Liverpool',
    scoreLine: 'Real Madrid 3-1 Liverpool',
    venue: 'NSC Olimpiyskiy Stadium, Kyiv',
    formationLabel: '4-3-1-2',
    slots: [
      { position: 'GK', name: 'Keylor Navas', x: 50, y: 90 },
      { position: 'RB', name: 'Daniel Carvajal', x: 84, y: 70 },
      { position: 'CB', name: 'Raphael Varane', x: 62, y: 74 },
      { position: 'CB', name: 'Sergio Ramos', x: 38, y: 74 },
      { position: 'LB', name: 'Marcelo', x: 16, y: 70 },
      { position: 'CDM', name: 'Casemiro', x: 50, y: 58 },
      { position: 'CM', name: 'Luka Modric', x: 68, y: 50 },
      { position: 'CM', name: 'Toni Kroos', x: 32, y: 50 },
      { position: 'CAM', name: 'Isco', x: 50, y: 38 },
      { position: 'ST', name: 'Karim Benzema', x: 60, y: 18 },
      { position: 'ST', name: 'Cristiano Ronaldo', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Isco', slotIndex: 8, nationality: 'Spain', clubAtTime: 'Real Madrid', fact: 'Started at No. 10; Gareth Bale replaced him on 61 minutes and scored the bicycle kick two minutes later' },
      { name: 'Daniel Carvajal', slotIndex: 1, nationality: 'Spain', clubAtTime: 'Real Madrid', fact: 'Forced off with a hamstring injury after 37 minutes' },
      { name: 'Casemiro', slotIndex: 5, nationality: 'Brazil', clubAtTime: 'Real Madrid', fact: 'Started that night for Real Madrid.' },
    ],
    source: 'Wikipedia 2018 UCL final raw wikitext team sheet + match prose (Carvajal off 37, Isco off 61 for Bale; Bale, the two-goal hero, was a SUB - deliberate trap), fetched 2026-07-10.',
  },
  {
    id: 'euro-2004-final-greece',
    dateLabel: '2004 Euros Final',
    competition: 'UEFA European Championship',
    matchDate: '2004-07-04',
    team: 'Greece',
    opponent: 'Portugal',
    scoreLine: 'Portugal 0-1 Greece',
    venue: 'Estadio da Luz, Lisbon',
    formationLabel: '4-3-3',
    slots: [
      { position: 'GK', name: 'Antonios Nikopolidis', x: 50, y: 90 },
      { position: 'RB', name: 'Giourkas Seitaridis', x: 84, y: 70 },
      { position: 'CB', name: 'Michalis Kapsis', x: 62, y: 74 },
      { position: 'CB', name: 'Traianos Dellas', x: 38, y: 74 },
      { position: 'LB', name: 'Takis Fyssas', x: 16, y: 70 },
      { position: 'CDM', name: 'Konstantinos Katsouranis', x: 50, y: 58 },
      { position: 'CM', name: 'Theodoros Zagorakis', x: 68, y: 50 },
      { position: 'CM', name: 'Angelos Basinas', x: 32, y: 50 },
      { position: 'RW', name: 'Angelos Charisteas', x: 80, y: 24 },
      { position: 'ST', name: 'Zisis Vryzas', x: 50, y: 18 },
      { position: 'LW', name: 'Stelios Giannakopoulos', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Angelos Charisteas', slotIndex: 8, nationality: 'Greece', clubAtTime: 'Werder Bremen', fact: 'Headed the winning goal from a Basinas corner on 57 minutes' },
      { name: 'Traianos Dellas', slotIndex: 3, nationality: 'Greece', clubAtTime: 'Roma', fact: 'Scored the silver-goal winner in the semifinal against the Czech Republic' },
      { name: 'Konstantinos Katsouranis', slotIndex: 5, nationality: 'Greece', clubAtTime: 'AEK Athens' },
    ],
    source: 'Wikipedia UEFA Euro 2004 final raw wikitext team sheet + match prose (Charisteas 57th-minute header from Basinas corner), fetched 2026-07-10.',
  },
  {
    id: 'wc-2014-semi-brazil',
    dateLabel: '2014 World Cup Semifinal',
    competition: 'FIFA World Cup',
    matchDate: '2014-07-08',
    team: 'Brazil',
    opponent: 'Germany',
    scoreLine: 'Brazil 1-7 Germany',
    venue: 'Estadio Mineirao, Belo Horizonte',
    formationLabel: '4-2-3-1',
    slots: [
      { position: 'GK', name: 'Julio Cesar', x: 50, y: 90 },
      { position: 'RB', name: 'Maicon', x: 84, y: 70 },
      { position: 'CB', name: 'David Luiz', x: 62, y: 74 },
      { position: 'CB', name: 'Dante', x: 38, y: 74 },
      { position: 'LB', name: 'Marcelo', x: 16, y: 70 },
      { position: 'CDM', name: 'Luiz Gustavo', x: 62, y: 56 },
      { position: 'CDM', name: 'Fernandinho', x: 38, y: 56 },
      { position: 'RW', name: 'Hulk', x: 80, y: 26 },
      { position: 'CAM', name: 'Oscar', x: 50, y: 40 },
      { position: 'LW', name: 'Bernard', x: 20, y: 26 },
      { position: 'ST', name: 'Fred', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Dante', slotIndex: 3, nationality: 'Brazil', clubAtTime: 'Bayern Munich', fact: 'Came in for suspended captain Thiago Silva on the night of the Mineirazo' },
      { name: 'Bernard', slotIndex: 9, nationality: 'Brazil', clubAtTime: 'Shakhtar Donetsk', fact: 'Started in place of the injured Neymar' },
      { name: 'Maicon', slotIndex: 1, nationality: 'Brazil', clubAtTime: 'Roma' },
    ],
    source: 'Wikipedia Brazil v Germany (2014 FIFA World Cup) raw wikitext team sheet; Thiago Silva suspension (yellow-card accumulation) and Neymar back injury confirmed in article, fetched 2026-07-10. David Luiz captained, not Silva - deliberate trap.',
  },
  {
    id: 'cl-2005-final-milan',
    dateLabel: '2005 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2005-05-25',
    team: 'AC Milan',
    opponent: 'Liverpool',
    scoreLine: 'AC Milan 3-3 Liverpool (Liverpool won 3-2 on penalties)',
    venue: 'Ataturk Olympic Stadium, Istanbul',
    formationLabel: '4-4-2 diamond',
    slots: [
      { position: 'GK', name: 'Dida', x: 50, y: 90 },
      { position: 'RB', name: 'Cafu', x: 84, y: 70 },
      { position: 'CB', name: 'Jaap Stam', x: 62, y: 74 },
      { position: 'CB', name: 'Alessandro Nesta', x: 38, y: 74 },
      { position: 'LB', name: 'Paolo Maldini', x: 16, y: 70 },
      { position: 'CDM', name: 'Andrea Pirlo', x: 50, y: 58 },
      { position: 'CM', name: 'Gennaro Gattuso', x: 68, y: 50 },
      { position: 'CM', name: 'Clarence Seedorf', x: 32, y: 50 },
      { position: 'CAM', name: 'Kaka', x: 50, y: 38 },
      { position: 'ST', name: 'Andriy Shevchenko', x: 60, y: 18 },
      { position: 'ST', name: 'Hernán Crespo', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Hernán Crespo', slotIndex: 10, nationality: 'Argentina', clubAtTime: 'AC Milan (on loan from Chelsea)', fact: 'Scored twice in the first half (39 and 44) of the final Milan lost from 3-0 up' },
      { name: 'Jaap Stam', slotIndex: 2, nationality: 'Netherlands', clubAtTime: 'AC Milan', fact: 'Started that night for AC Milan.' },
      { name: 'Gennaro Gattuso', slotIndex: 6, nationality: 'Italy', clubAtTime: 'AC Milan', fact: 'Started that night for AC Milan.' },
    ],
    source: 'Wikipedia 2005 UCL final raw wikitext team sheet (Stam-Nesta CB pair; article confirms 4-4-2 diamond and Crespo preferred to Tomasson with Inzaghi not in squad; goals Maldini 1, Crespo 39+44), fetched 2026-07-10.',
  },
  {
    id: 'euro-2000-final-france',
    dateLabel: '2000 Euros Final',
    competition: 'UEFA European Championship',
    matchDate: '2000-07-02',
    team: 'France',
    opponent: 'Italy',
    scoreLine: 'France 2-1 Italy (golden goal in extra time)',
    venue: 'De Kuip, Rotterdam',
    formationLabel: '4-2-3-1',
    slots: [
      { position: 'GK', name: 'Fabien Barthez', x: 50, y: 90 },
      { position: 'RB', name: 'Lilian Thuram', x: 84, y: 70 },
      { position: 'CB', name: 'Marcel Desailly', x: 62, y: 74 },
      { position: 'CB', name: 'Laurent Blanc', x: 38, y: 74 },
      { position: 'LB', name: 'Bixente Lizarazu', x: 16, y: 70 },
      { position: 'CDM', name: 'Patrick Vieira', x: 62, y: 56 },
      { position: 'CDM', name: 'Didier Deschamps', x: 38, y: 56 },
      { position: 'RW', name: 'Youri Djorkaeff', x: 80, y: 26 },
      { position: 'CAM', name: 'Zinedine Zidane', x: 50, y: 40 },
      { position: 'LW', name: 'Thierry Henry', x: 20, y: 26 },
      { position: 'ST', name: 'Christophe Dugarry', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Christophe Dugarry', slotIndex: 10, nationality: 'France', clubAtTime: 'Bordeaux', fact: 'Led the line while both match-winners - Wiltord (90+4) and golden-goal hero Trezeguet - began on the bench' },
      { name: 'Youri Djorkaeff', slotIndex: 7, nationality: 'France', clubAtTime: 'Kaiserslautern' },
      { name: 'Bixente Lizarazu', slotIndex: 4, nationality: 'France', clubAtTime: 'Bayern Munich' },
    ],
    source: 'Wikipedia UEFA Euro 2000 final raw wikitext team sheet + prose (Delvecchio 56, Wiltord 90+4 equaliser, Trezeguet golden goal 103 - both scorers were subs, deliberate trap), fetched 2026-07-10.',
  },
  {
    id: 'cl-1995-final-ajax',
    dateLabel: '1995 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '1995-05-24',
    team: 'Ajax',
    opponent: 'AC Milan',
    scoreLine: 'Ajax 1-0 AC Milan',
    venue: 'Ernst-Happel-Stadion, Vienna',
    formationLabel: '3-3-1-3',
    slots: [
      { position: 'GK', name: 'Edwin van der Sar', x: 50, y: 90 },
      { position: 'CB', name: 'Michael Reiziger', x: 68, y: 76 },
      { position: 'CB', name: 'Danny Blind', x: 50, y: 78 },
      { position: 'CB', name: 'Frank de Boer', x: 32, y: 76 },
      { position: 'CDM', name: 'Frank Rijkaard', x: 50, y: 60 },
      { position: 'CM', name: 'Clarence Seedorf', x: 66, y: 50 },
      { position: 'CM', name: 'Edgar Davids', x: 34, y: 50 },
      { position: 'CAM', name: 'Jari Litmanen', x: 50, y: 38 },
      { position: 'RW', name: 'Finidi George', x: 80, y: 24 },
      { position: 'CF', name: 'Ronald de Boer', x: 50, y: 16 },
      { position: 'LW', name: 'Marc Overmars', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Jari Litmanen', slotIndex: 7, nationality: 'Finland', clubAtTime: 'Ajax', fact: 'Made way on 70 minutes for 18-year-old Patrick Kluivert, who scored the winner in the 85th' },
      { name: 'Edgar Davids', slotIndex: 6, nationality: 'Netherlands', clubAtTime: 'Ajax', fact: 'Started that night for Ajax.' },
      { name: 'Michael Reiziger', slotIndex: 1, nationality: 'Netherlands', clubAtTime: 'Ajax', fact: 'Started that night for Ajax.' },
    ],
    source: 'Wikipedia 1995 UCL final raw wikitext team sheet (van Gaal XI; Kluivert 85th-minute winner as a sub - the famous scorer was NOT a starter, deliberate trap), fetched 2026-07-10.',
  },
  {
    id: 'wc-1998-final-brazil',
    dateLabel: '1998 World Cup Final',
    competition: 'FIFA World Cup',
    matchDate: '1998-07-12',
    team: 'Brazil',
    opponent: 'France',
    scoreLine: 'France 3-0 Brazil',
    venue: 'Stade de France, Saint-Denis',
    formationLabel: '4-2-2-2',
    slots: [
      { position: 'GK', name: 'Claudio Taffarel', x: 50, y: 90 },
      { position: 'RB', name: 'Cafu', x: 84, y: 70 },
      { position: 'CB', name: 'Junior Baiano', x: 62, y: 74 },
      { position: 'CB', name: 'Aldair', x: 38, y: 74 },
      { position: 'LB', name: 'Roberto Carlos', x: 16, y: 70 },
      { position: 'CDM', name: 'Dunga', x: 62, y: 56 },
      { position: 'CDM', name: 'Cesar Sampaio', x: 38, y: 56 },
      { position: 'CAM', name: 'Leonardo', x: 68, y: 40 },
      { position: 'CAM', name: 'Rivaldo', x: 32, y: 40 },
      { position: 'ST', name: 'Bebeto', x: 60, y: 18 },
      { position: 'ST', name: 'Ronaldo', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Cafu', slotIndex: 1, nationality: 'Brazil', clubAtTime: 'Roma' },
      { name: 'Roberto Carlos', slotIndex: 4, nationality: 'Brazil', clubAtTime: 'Real Madrid' },
      { name: 'Rivaldo', slotIndex: 8, nationality: 'Brazil', clubAtTime: 'Barcelona' },
    ],
    source: 'Wikipedia 1998 FIFA World Cup final raw wikitext team sheet (Ronaldo restored to the XI after his pre-match convulsive fit, as the article documents). Pre-2004 lineup: only blanks with player_market_values coverage (Cafu, Roberto Carlos, Rivaldo) per file constraint. Fetched 2026-07-10.',
  },
  {
    id: 'epl-2005-chelsea-title',
    dateLabel: '2004-05 Premier League Title Decider',
    competition: 'Premier League',
    matchDate: '2005-04-30',
    team: 'Chelsea',
    opponent: 'Bolton Wanderers',
    scoreLine: 'Bolton Wanderers 0-2 Chelsea',
    venue: 'Reebok Stadium, Bolton',
    formationLabel: '4-4-2 diamond',
    slots: [
      { position: 'GK', name: 'Petr Cech', x: 50, y: 90 },
      { position: 'RB', name: 'Geremi', x: 84, y: 70 },
      { position: 'CB', name: 'John Terry', x: 62, y: 74 },
      { position: 'CB', name: 'Ricardo Carvalho', x: 38, y: 74 },
      { position: 'LB', name: 'William Gallas', x: 16, y: 70 },
      { position: 'CDM', name: 'Claude Makelele', x: 50, y: 58 },
      { position: 'CM', name: 'Tiago', x: 68, y: 50 },
      { position: 'CM', name: 'Jiri Jarosik', x: 32, y: 50 },
      { position: 'CAM', name: 'Frank Lampard', x: 50, y: 38 },
      { position: 'ST', name: 'Eidur Gudjohnsen', x: 60, y: 18 },
      { position: 'ST', name: 'Didier Drogba', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Jiri Jarosik', slotIndex: 7, nationality: 'Czech Republic', clubAtTime: 'Chelsea', fact: 'A surprise starter in midfield on the day Chelsea sealed their first league title in 50 years' },
      { name: 'Eidur Gudjohnsen', slotIndex: 9, nationality: 'Iceland', clubAtTime: 'Chelsea', fact: 'Started that night for Chelsea.' },
      { name: 'William Gallas', slotIndex: 4, nationality: 'France', clubAtTime: 'Chelsea', fact: 'Started that night for Chelsea.' },
    ],
    source: 'Sky Sports team-sheet page (bolton-wanderers-vs-chelsea/teams/60245) cross-checked vs ESPN/TheChels match records via web search 2026-07-10; both agree on the XI. Lampard scored both goals (60, 76).',
  },
  {
    id: 'euro-2021-final-england',
    dateLabel: '2021 Euros Final',
    competition: 'UEFA European Championship',
    matchDate: '2021-07-11',
    team: 'England',
    opponent: 'Italy',
    scoreLine: 'Italy 1-1 England (Italy won 3-2 on penalties)',
    venue: 'Wembley Stadium, London',
    formationLabel: '3-4-3',
    slots: [
      { position: 'GK', name: 'Jordan Pickford', x: 50, y: 90 },
      { position: 'CB', name: 'Kyle Walker', x: 68, y: 76 },
      { position: 'CB', name: 'John Stones', x: 50, y: 78 },
      { position: 'CB', name: 'Harry Maguire', x: 32, y: 76 },
      { position: 'RWB', name: 'Kieran Trippier', x: 86, y: 52 },
      { position: 'CM', name: 'Kalvin Phillips', x: 62, y: 56 },
      { position: 'CM', name: 'Declan Rice', x: 38, y: 56 },
      { position: 'LWB', name: 'Luke Shaw', x: 14, y: 52 },
      { position: 'LW', name: 'Raheem Sterling', x: 32, y: 26 },
      { position: 'RW', name: 'Mason Mount', x: 68, y: 26 },
      { position: 'ST', name: 'Harry Kane', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Kieran Trippier', slotIndex: 4, nationality: 'England', clubAtTime: 'Atletico Madrid', fact: 'Recalled in place of Bukayo Saka in a switch to 3-4-3, and crossed for the second-minute opener' },
      { name: 'Kalvin Phillips', slotIndex: 5, nationality: 'England', clubAtTime: 'Leeds United' },
      { name: 'Mason Mount', slotIndex: 9, nationality: 'England', clubAtTime: 'Chelsea' },
    ],
    source: 'Wikipedia UEFA Euro 2020 final raw wikitext team sheet + prose (Southgate 3-4-3 switch with Trippier in for Saka; Shaw goal at 1:56), fetched 2026-07-10.',
  },
  {
    id: 'cl-2025-final-psg',
    dateLabel: '2025 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2025-05-31',
    team: 'Paris Saint-Germain',
    opponent: 'Inter Milan',
    scoreLine: 'Paris Saint-Germain 5-0 Inter Milan',
    venue: 'Allianz Arena, Munich',
    formationLabel: '4-3-3',
    slots: [
      { position: 'GK', name: 'Gianluigi Donnarumma', x: 50, y: 90 },
      { position: 'RB', name: 'Achraf Hakimi', x: 84, y: 70 },
      { position: 'CB', name: 'Marquinhos', x: 62, y: 74 },
      { position: 'CB', name: 'Willian Pacho', x: 38, y: 74 },
      { position: 'LB', name: 'Nuno Mendes', x: 16, y: 70 },
      { position: 'CDM', name: 'Vitinha', x: 50, y: 58 },
      { position: 'CM', name: 'João Neves', x: 68, y: 50 },
      { position: 'CM', name: 'Fabián Ruiz', x: 32, y: 50 },
      { position: 'RW', name: 'Désiré Doué', x: 80, y: 24 },
      { position: 'CF', name: 'Ousmane Dembele', x: 50, y: 18 },
      { position: 'LW', name: 'Khvicha Kvaratskhelia', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Willian Pacho', slotIndex: 3, nationality: 'Ecuador', clubAtTime: 'Paris Saint-Germain', fact: 'Started that night for Paris Saint-Germain.' },
      { name: 'Fabián Ruiz', slotIndex: 7, nationality: 'Spain', clubAtTime: 'Paris Saint-Germain', fact: 'Started that night for Paris Saint-Germain.' },
      { name: 'Désiré Doué', slotIndex: 8, nationality: 'France', clubAtTime: 'Paris Saint-Germain', fact: 'Scored twice and was named man of the match in the biggest final win in European Cup history' },
    ],
    source: 'Wikipedia 2025 UCL final raw wikitext team sheet + goal list (Hakimi 12, Doue 20+63, Kvaratskhelia 73, Mayulu 86; Doue MOTM; record 5-0 final margin), fetched 2026-07-10.',
  },


  // 168. 2026 World Cup Final - Spain 1-0 Argentina (AET). Round 398.
  // Ferran Torres, a 62nd minute substitute, scored the only goal in extra time.
  // Both elevens agreed name for name by ESPN's match summary (event 760517,
  // the site's own scores host) and the Wikipedia final article's lineup table,
  // compared on 2026-09-01. Clubs at the time from the market value table's
  // 2026 rows; the three blank candidates are players whose club did not
  // change in the summer 2026 window, so the label cannot be stale.
  {
    id: 'wc-2026-final-spain',
    dateLabel: '2026 World Cup Final',
    competition: 'FIFA World Cup',
    matchDate: '2026-07-19',
    team: 'Spain',
    opponent: 'Argentina',
    scoreLine: 'Spain 1-0 Argentina, AET',
    venue: 'MetLife Stadium, East Rutherford',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Unai Simon'),
      { position: 'RB', name: 'Pedro Porro', x: 84, y: 70 },
      { position: 'CB', name: 'Pau Cubarsí', x: 62, y: 74 },
      { position: 'CB', name: 'Aymeric Laporte', x: 38, y: 74 },
      { position: 'LB', name: 'Marc Cucurella', x: 16, y: 70 },
      { position: 'CDM', name: 'Rodri', x: 62, y: 56 },
      { position: 'CDM', name: 'Fabián Ruiz', x: 38, y: 56 },
      { position: 'CAM', name: 'Dani Olmo', x: 50, y: 40 },
      { position: 'RW', name: 'Lamine Yamal', x: 80, y: 26 },
      { position: 'LW', name: 'Álex Baena', x: 20, y: 26 },
      { position: 'ST', name: 'Mikel Oyarzabal', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Pedro Porro', slotIndex: 1, nationality: 'Spain', clubAtTime: 'Tottenham Hotspur' },
      { name: 'Mikel Oyarzabal', slotIndex: 10, nationality: 'Spain', clubAtTime: 'Real Sociedad' },
      { name: 'Álex Baena', slotIndex: 9, nationality: 'Spain', clubAtTime: 'Atlético de Madrid' },
    ],
    source: "ESPN match summary lineups cross-checked against the Wikipedia final article's lineup table, 2026-09-01; clubs from the market value table's 2026 rows.",
  },

  // 169. 2026 World Cup Final - the LOSING side, Argentina 0-1 Spain (AET).
  {
    id: 'wc-2026-final-argentina',
    dateLabel: '2026 World Cup Final',
    competition: 'FIFA World Cup',
    matchDate: '2026-07-19',
    team: 'Argentina',
    opponent: 'Spain',
    scoreLine: 'Spain 1-0 Argentina, AET',
    venue: 'MetLife Stadium, East Rutherford',
    formationLabel: '4-4-2',
    slots: [
      GK('Emiliano Martinez'),
      { position: 'RB', name: 'Gonzalo Montiel', x: 84, y: 70 },
      { position: 'CB', name: 'Cristian Romero', x: 62, y: 74 },
      { position: 'CB', name: 'Lisandro Martinez', x: 38, y: 74 },
      { position: 'LB', name: 'Nicolas Tagliafico', x: 16, y: 70 },
      { position: 'RM', name: 'Rodrigo De Paul', x: 82, y: 48 },
      { position: 'CM', name: 'Enzo Fernández', x: 60, y: 52 },
      { position: 'CM', name: 'Alexis Mac Allister', x: 40, y: 52 },
      { position: 'LM', name: 'Nico González', x: 18, y: 48 },
      { position: 'ST', name: 'Lionel Messi', x: 62, y: 18 },
      { position: 'ST', name: 'Julián Alvarez', x: 38, y: 18 },
    ],
    blankCandidates: [
      { name: 'Nicolas Tagliafico', slotIndex: 4, nationality: 'Argentina', clubAtTime: 'Olympique Lyon' },
      { name: 'Gonzalo Montiel', slotIndex: 1, nationality: 'Argentina', clubAtTime: 'CA River Plate' },
      { name: 'Alexis Mac Allister', slotIndex: 7, nationality: 'Argentina', clubAtTime: 'Liverpool FC' },
    ],
    source: "ESPN match summary lineups cross-checked against the Wikipedia final article's lineup table, 2026-09-01; clubs from the market value table's 2026 rows.",
  },

  // -------------------------------------------------------------------------
  // Round 463: 38 more lineups, his words "many more puzzles". Every XI below
  // was read from two independent sources on 2026-09-05 and the eleven names
  // agreed on both before the entry was written: the Wikipedia match article
  // (or the tournament knockout stage article's own section, fetched through
  // the wikitext API so the long page could not be misread) plus Sky Sports'
  // team sheet for that match, or ESPN's lineup page where Sky's sheet was
  // incomplete, or lfchistory.net for Liverpool. Where the two outlets label
  // the shape differently (Sky prints a nominal 4-3-3 for most sides) the
  // formation label follows the positions both sources actually list. Every
  // blank candidate's spelling, nationality and club at the time were checked
  // by SQL against player_market_values the same day, and pre-2004 matches
  // only blank men whose rows reach into the covered years, per the file rule.
  // -------------------------------------------------------------------------

  // 170. 2013 Champions League Final - the LOSING side, Borussia Dortmund 1-2 Bayern Munich.
  {
    id: 'cl-2013-final-dortmund',
    dateLabel: '2013 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2013-05-25',
    team: 'Borussia Dortmund',
    opponent: 'Bayern Munich',
    scoreLine: 'Borussia Dortmund 1-2 Bayern Munich',
    venue: 'Wembley Stadium, London',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Roman Weidenfeller'),
      { position: 'RB', name: 'Lukasz Piszczek', x: 84, y: 70 },
      { position: 'CB', name: 'Neven Subotic', x: 62, y: 74 },
      { position: 'CB', name: 'Mats Hummels', x: 38, y: 74 },
      { position: 'LB', name: 'Marcel Schmelzer', x: 16, y: 70 },
      { position: 'CDM', name: 'Sven Bender', x: 62, y: 56 },
      { position: 'CDM', name: 'Ilkay Gundogan', x: 38, y: 56 },
      { position: 'RW', name: 'Jakub Blaszczykowski', x: 80, y: 26 },
      { position: 'CAM', name: 'Marco Reus', x: 50, y: 40 },
      { position: 'LW', name: 'Kevin Grosskreutz', x: 20, y: 26 },
      { position: 'ST', name: 'Robert Lewandowski', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Neven Subotic', slotIndex: 2, nationality: 'Serbia', clubAtTime: 'Borussia Dortmund' },
      { name: 'Marcel Schmelzer', slotIndex: 4, nationality: 'Germany', clubAtTime: 'Borussia Dortmund' },
      { name: 'Kevin Grosskreutz', slotIndex: 9, nationality: 'Germany', clubAtTime: 'Borussia Dortmund' },
    ],
    source: 'Wikipedia 2013 UEFA Champions League final lineup table + Sky Sports team sheet (borussia-dortmund-vs-bayern-munich/teams/286308), both read 2026-09-05, agree name for name.',
  },

  // 171. 2015 Champions League Final - the LOSING side, Juventus 1-3 Barcelona.
  {
    id: 'cl-2015-final-juventus',
    dateLabel: '2015 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2015-06-06',
    team: 'Juventus',
    opponent: 'Barcelona',
    scoreLine: 'Juventus 1-3 Barcelona',
    venue: 'Olympiastadion, Berlin',
    formationLabel: '4-3-1-2',
    slots: [
      GK('Gianluigi Buffon'),
      { position: 'RB', name: 'Stephan Lichtsteiner', x: 84, y: 70 },
      { position: 'CB', name: 'Andrea Barzagli', x: 62, y: 74 },
      { position: 'CB', name: 'Leonardo Bonucci', x: 38, y: 74 },
      { position: 'LB', name: 'Patrice Evra', x: 16, y: 70 },
      { position: 'CDM', name: 'Andrea Pirlo', x: 50, y: 58 },
      { position: 'CM', name: 'Claudio Marchisio', x: 68, y: 48 },
      { position: 'CM', name: 'Paul Pogba', x: 32, y: 48 },
      { position: 'CAM', name: 'Arturo Vidal', x: 50, y: 34 },
      { position: 'ST', name: 'Carlos Tevez', x: 60, y: 18 },
      { position: 'ST', name: 'Alvaro Morata', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Stephan Lichtsteiner', slotIndex: 1, nationality: 'Switzerland', clubAtTime: 'Juventus' },
      { name: 'Andrea Barzagli', slotIndex: 2, nationality: 'Italy', clubAtTime: 'Juventus' },
      { name: 'Claudio Marchisio', slotIndex: 6, nationality: 'Italy', clubAtTime: 'Juventus' },
    ],
    source: 'Wikipedia 2015 UEFA Champions League final lineup table + Sky Sports team sheet (juventus-vs-barcelona/teams/335339), both read 2026-09-05, agree name for name.',
  },

  // 172. 2016 Champions League Final - the LOSING side, Atletico Madrid 1-1 Real Madrid (lost 5-3 on penalties).
  {
    id: 'cl-2016-final-atletico',
    dateLabel: '2016 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2016-05-28',
    team: 'Atletico Madrid',
    opponent: 'Real Madrid',
    scoreLine: 'Real Madrid 1-1 Atletico Madrid (Real Madrid won 5-3 on penalties)',
    venue: 'San Siro, Milan',
    formationLabel: '4-4-2',
    slots: [
      GK('Jan Oblak'),
      { position: 'RB', name: 'Juanfran', x: 84, y: 70 },
      { position: 'CB', name: 'Stefan Savic', x: 62, y: 74 },
      { position: 'CB', name: 'Diego Godin', x: 38, y: 74 },
      { position: 'LB', name: 'Filipe Luis', x: 16, y: 70 },
      { position: 'RM', name: 'Saul Niguez', x: 82, y: 48 },
      { position: 'CM', name: 'Gabi', x: 60, y: 52 },
      { position: 'CM', name: 'Augusto Fernandez', x: 40, y: 52 },
      { position: 'LM', name: 'Koke', x: 18, y: 48 },
      { position: 'ST', name: 'Antoine Griezmann', x: 62, y: 18 },
      { position: 'ST', name: 'Fernando Torres', x: 38, y: 18 },
    ],
    // Augusto Fernandez started and was replaced at half time by Carrasco, who scored the equaliser: the sub is the man people remember.
    blankCandidates: [
      { name: 'Stefan Savic', slotIndex: 2, nationality: 'Montenegro', clubAtTime: 'Atletico Madrid' },
      { name: 'Augusto Fernandez', slotIndex: 7, nationality: 'Argentina', clubAtTime: 'Atletico Madrid', fact: 'Started in midfield and made way at half time for Carrasco, who scored the equaliser' },
      { name: 'Filipe Luis', slotIndex: 4, nationality: 'Brazil', clubAtTime: 'Atletico Madrid' },
    ],
    source: 'Wikipedia 2016 UEFA Champions League final lineup table + Sky Sports team sheet (real-madrid-vs-atletico-madrid/teams/355010), both read 2026-09-05, agree name for name including Augusto Fernandez off at 46.',
  },

  // 173. 2017 Champions League Final - the LOSING side, Juventus 1-4 Real Madrid.
  {
    id: 'cl-2017-final-juventus',
    dateLabel: '2017 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2017-06-03',
    team: 'Juventus',
    opponent: 'Real Madrid',
    scoreLine: 'Juventus 1-4 Real Madrid',
    venue: 'Millennium Stadium, Cardiff',
    formationLabel: '3-4-1-2',
    slots: [
      GK('Gianluigi Buffon'),
      { position: 'CB', name: 'Andrea Barzagli', x: 68, y: 76 },
      { position: 'CB', name: 'Leonardo Bonucci', x: 50, y: 78 },
      { position: 'CB', name: 'Giorgio Chiellini', x: 32, y: 76 },
      { position: 'RWB', name: 'Dani Alves', x: 86, y: 52 },
      { position: 'CM', name: 'Miralem Pjanic', x: 62, y: 56 },
      { position: 'CM', name: 'Sami Khedira', x: 38, y: 56 },
      { position: 'LWB', name: 'Alex Sandro', x: 14, y: 52 },
      { position: 'CAM', name: 'Paulo Dybala', x: 50, y: 34 },
      { position: 'ST', name: 'Gonzalo Higuain', x: 60, y: 16 },
      { position: 'ST', name: 'Mario Mandžukić', x: 40, y: 16 },
    ],
    blankCandidates: [
      { name: 'Alex Sandro', slotIndex: 7, nationality: 'Brazil', clubAtTime: 'Juventus' },
      { name: 'Miralem Pjanic', slotIndex: 5, nationality: 'Bosnia and Herzegovina', clubAtTime: 'Juventus' },
      { name: 'Sami Khedira', slotIndex: 6, nationality: 'Germany', clubAtTime: 'Juventus' },
    ],
    source: 'Wikipedia 2017 UEFA Champions League final lineup table + Sky Sports team sheet (juventus-vs-real-madrid/teams/371636), both read 2026-09-05, agree name for name; both list a back three with Alves and Alex Sandro wide.',
  },

  // 174. 2018 Champions League Final - the LOSING side, Liverpool 1-3 Real Madrid.
  {
    id: 'cl-2018-final-liverpool',
    dateLabel: '2018 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2018-05-26',
    team: 'Liverpool',
    opponent: 'Real Madrid',
    scoreLine: 'Real Madrid 3-1 Liverpool',
    venue: 'NSC Olimpiyskiy, Kyiv',
    formationLabel: '4-3-3',
    slots: [
      GK('Loris Karius'),
      { position: 'RB', name: 'Trent Alexander-Arnold', x: 84, y: 70 },
      { position: 'CB', name: 'Dejan Lovren', x: 62, y: 74 },
      { position: 'CB', name: 'Virgil van Dijk', x: 38, y: 74 },
      { position: 'LB', name: 'Andrew Robertson', x: 16, y: 70 },
      { position: 'CDM', name: 'Jordan Henderson', x: 50, y: 58 },
      { position: 'CM', name: 'James Milner', x: 68, y: 50 },
      { position: 'CM', name: 'Georginio Wijnaldum', x: 32, y: 50 },
      { position: 'RW', name: 'Mohamed Salah', x: 80, y: 24 },
      { position: 'CF', name: 'Roberto Firmino', x: 50, y: 18 },
      { position: 'LW', name: 'Sadio Mane', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Loris Karius', slotIndex: 0, nationality: 'Germany', clubAtTime: 'Liverpool' },
      { name: 'Dejan Lovren', slotIndex: 2, nationality: 'Croatia', clubAtTime: 'Liverpool' },
      { name: 'James Milner', slotIndex: 6, nationality: 'England', clubAtTime: 'Liverpool' },
    ],
    source: 'Wikipedia 2018 UEFA Champions League final lineup table + Sky Sports team sheet (real-madrid-vs-liverpool/teams/389182), both read 2026-09-05, agree name for name.',
  },

  // 175. 2021 Champions League Final - the LOSING side, Manchester City 0-1 Chelsea.
  {
    id: 'cl-2021-final-city',
    dateLabel: '2021 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2021-05-29',
    team: 'Manchester City',
    opponent: 'Chelsea',
    scoreLine: 'Manchester City 0-1 Chelsea',
    venue: 'Estadio do Dragao, Porto',
    formationLabel: '4-3-3',
    // Neither Rodri nor Fernandinho started: Gundogan sat deepest with Bernardo Silva and Foden beside him, and De Bruyne played as the false nine.
    slots: [
      GK('Ederson'),
      { position: 'RB', name: 'Kyle Walker', x: 84, y: 70 },
      { position: 'CB', name: 'John Stones', x: 62, y: 74 },
      { position: 'CB', name: 'Ruben Dias', x: 38, y: 74 },
      { position: 'LB', name: 'Oleksandr Zinchenko', x: 16, y: 70 },
      { position: 'CDM', name: 'Ilkay Gundogan', x: 50, y: 58 },
      { position: 'CM', name: 'Bernardo Silva', x: 68, y: 50 },
      { position: 'CM', name: 'Phil Foden', x: 32, y: 50 },
      { position: 'RW', name: 'Riyad Mahrez', x: 80, y: 24 },
      { position: 'CF', name: 'Kevin De Bruyne', x: 50, y: 18 },
      { position: 'LW', name: 'Raheem Sterling', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Oleksandr Zinchenko', slotIndex: 4, nationality: 'Ukraine', clubAtTime: 'Manchester City' },
      { name: 'Ruben Dias', slotIndex: 3, nationality: 'Portugal', clubAtTime: 'Manchester City' },
      { name: 'Riyad Mahrez', slotIndex: 8, nationality: 'Algeria', clubAtTime: 'Manchester City' },
    ],
    source: 'Wikipedia 2021 UEFA Champions League final lineup table + Sky Sports team sheet (manchester-city-vs-chelsea/teams/442566), both read 2026-09-05, agree name for name and both leave Rodri and Fernandinho on the bench.',
  },

  // 176. 2025 Champions League Final - the LOSING side, Inter Milan 0-5 Paris Saint-Germain.
  {
    id: 'cl-2025-final-inter',
    dateLabel: '2025 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2025-05-31',
    team: 'Inter Milan',
    opponent: 'Paris Saint-Germain',
    scoreLine: 'Paris Saint-Germain 5-0 Inter Milan',
    venue: 'Allianz Arena, Munich',
    formationLabel: '3-5-2',
    slots: [
      GK('Yann Sommer'),
      { position: 'CB', name: 'Benjamin Pavard', x: 68, y: 76 },
      { position: 'CB', name: 'Francesco Acerbi', x: 50, y: 78 },
      { position: 'CB', name: 'Alessandro Bastoni', x: 32, y: 76 },
      { position: 'RWB', name: 'Denzel Dumfries', x: 86, y: 50 },
      { position: 'CM', name: 'Nicolò Barella', x: 68, y: 54 },
      { position: 'CDM', name: 'Hakan Calhanoglu', x: 50, y: 60 },
      { position: 'CM', name: 'Henrikh Mkhitaryan', x: 32, y: 54 },
      { position: 'LWB', name: 'Federico Dimarco', x: 14, y: 50 },
      { position: 'ST', name: 'Marcus Thuram', x: 60, y: 16 },
      { position: 'ST', name: 'Lautaro Martinez', x: 40, y: 16 },
    ],
    blankCandidates: [
      { name: 'Yann Sommer', slotIndex: 0, nationality: 'Switzerland', clubAtTime: 'Inter Milan' },
      { name: 'Denzel Dumfries', slotIndex: 4, nationality: 'Netherlands', clubAtTime: 'Inter Milan' },
      { name: 'Henrikh Mkhitaryan', slotIndex: 7, nationality: 'Armenia', clubAtTime: 'Inter Milan' },
    ],
    source: 'Wikipedia 2025 UEFA Champions League final lineup table + Sky Sports team sheet (paris-saint-germain-vs-inter-milan/teams/522734), both read 2026-09-05, agree name for name.',
  },

  // 177. 2012 Champions League Final - the LOSING side, Bayern Munich 1-1 Chelsea (lost 4-3 on penalties), at their own ground.
  {
    id: 'cl-2012-final-bayern',
    dateLabel: '2012 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2012-05-19',
    team: 'Bayern Munich',
    opponent: 'Chelsea',
    scoreLine: 'Bayern Munich 1-1 Chelsea (Chelsea won 4-3 on penalties)',
    venue: 'Allianz Arena, Munich',
    formationLabel: '4-2-3-1',
    // Badstuber and Alaba were both suspended, so Tymoshchuk dropped into the back four beside Boateng and Contento started at left back.
    slots: [
      GK('Manuel Neuer'),
      { position: 'RB', name: 'Philipp Lahm', x: 84, y: 70 },
      { position: 'CB', name: 'Jerome Boateng', x: 62, y: 74 },
      { position: 'CB', name: 'Anatoliy Tymoshchuk', x: 38, y: 74 },
      { position: 'LB', name: 'Diego Contento', x: 16, y: 70 },
      { position: 'CDM', name: 'Bastian Schweinsteiger', x: 62, y: 56 },
      { position: 'CDM', name: 'Toni Kroos', x: 38, y: 56 },
      { position: 'RW', name: 'Arjen Robben', x: 80, y: 26 },
      { position: 'CAM', name: 'Thomas Muller', x: 50, y: 40 },
      { position: 'LW', name: 'Franck Ribery', x: 20, y: 26 },
      { position: 'ST', name: 'Mario Gomez', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Anatoliy Tymoshchuk', slotIndex: 3, nationality: 'Ukraine', clubAtTime: 'Bayern Munich', fact: 'A holding midfielder pressed into centre back with Badstuber suspended' },
      { name: 'Diego Contento', slotIndex: 4, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
      { name: 'Mario Gomez', slotIndex: 10, nationality: 'Germany', clubAtTime: 'Bayern Munich' },
    ],
    source: 'Wikipedia 2012 UEFA Champions League final lineup table + Sky Sports team sheet (bay-munich-vs-chelsea/teams/259018), both read 2026-09-05, agree name for name.',
  },

  // 178. 2014 Champions League Final - the LOSING side, Atletico Madrid 1-4 Real Madrid (AET).
  {
    id: 'cl-2014-final-atletico',
    dateLabel: '2014 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2014-05-24',
    team: 'Atletico Madrid',
    opponent: 'Real Madrid',
    scoreLine: 'Real Madrid 4-1 Atletico Madrid (after extra time)',
    venue: 'Estadio da Luz, Lisbon',
    formationLabel: '4-4-2',
    // Diego Costa started despite his hamstring and lasted nine minutes; Adrian replaced him.
    slots: [
      GK('Thibaut Courtois'),
      { position: 'RB', name: 'Juanfran', x: 84, y: 70 },
      { position: 'CB', name: 'Miranda', x: 62, y: 74 },
      { position: 'CB', name: 'Diego Godin', x: 38, y: 74 },
      { position: 'LB', name: 'Filipe Luis', x: 16, y: 70 },
      { position: 'RM', name: 'Raul Garcia', x: 82, y: 48 },
      { position: 'CM', name: 'Tiago', x: 60, y: 52 },
      { position: 'CM', name: 'Gabi', x: 40, y: 52 },
      { position: 'LM', name: 'Koke', x: 18, y: 48 },
      { position: 'ST', name: 'Diego Costa', x: 62, y: 18 },
      { position: 'ST', name: 'David Villa', x: 38, y: 18 },
    ],
    blankCandidates: [
      { name: 'Miranda', slotIndex: 2, nationality: 'Brazil', clubAtTime: 'Atletico Madrid' },
      { name: 'Raul Garcia', slotIndex: 5, nationality: 'Spain', clubAtTime: 'Atletico Madrid' },
      { name: 'Koke', slotIndex: 8, nationality: 'Spain', clubAtTime: 'Atletico Madrid' },
    ],
    source: 'Wikipedia 2014 UEFA Champions League final lineup table + Sky Sports team sheet (real-madrid-vs-atletico-madrid/teams/311491), both read 2026-09-05, agree name for name including Costa off at 9.',
  },

  // 179. 2010 Champions League Final - the LOSING side, Bayern Munich 0-2 Inter Milan.
  {
    id: 'cl-2010-final-bayern',
    dateLabel: '2010 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2010-05-22',
    team: 'Bayern Munich',
    opponent: 'Inter Milan',
    scoreLine: 'Bayern Munich 0-2 Inter Milan',
    venue: 'Santiago Bernabeu, Madrid',
    formationLabel: '4-4-2',
    // Ribery was suspended, so Altintop started on the left.
    slots: [
      GK('Hans-Jorg Butt'),
      { position: 'RB', name: 'Philipp Lahm', x: 84, y: 70 },
      { position: 'CB', name: 'Daniel Van Buyten', x: 62, y: 74 },
      { position: 'CB', name: 'Martin Demichelis', x: 38, y: 74 },
      { position: 'LB', name: 'Holger Badstuber', x: 16, y: 70 },
      { position: 'CM', name: 'Mark van Bommel', x: 60, y: 52 },
      { position: 'CM', name: 'Bastian Schweinsteiger', x: 40, y: 52 },
      { position: 'RM', name: 'Arjen Robben', x: 82, y: 48 },
      { position: 'ST', name: 'Thomas Muller', x: 40, y: 18 },
      { position: 'LM', name: 'Hamit Altintop', x: 18, y: 48 },
      { position: 'ST', name: 'Ivica Olic', x: 60, y: 18 },
    ],
    blankCandidates: [
      { name: 'Daniel Van Buyten', slotIndex: 2, nationality: 'Belgium', clubAtTime: 'Bayern Munich' },
      { name: 'Martin Demichelis', slotIndex: 3, nationality: 'Argentina', clubAtTime: 'Bayern Munich' },
      { name: 'Ivica Olic', slotIndex: 10, nationality: 'Croatia', clubAtTime: 'Bayern Munich' },
    ],
    source: 'Wikipedia 2010 UEFA Champions League final lineup table + Sky Sports team sheet (bayern-munich-vs-inter-milan/teams/213137), both read 2026-09-05, agree name for name.',
  },

  // 180. 2007 Champions League Final - the LOSING side, Liverpool 1-2 AC Milan, the Istanbul rematch.
  {
    id: 'cl-2007-final-liverpool',
    dateLabel: '2007 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2007-05-23',
    team: 'Liverpool',
    opponent: 'AC Milan',
    scoreLine: 'AC Milan 2-1 Liverpool',
    venue: 'Olympic Stadium, Athens',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Pepe Reina'),
      { position: 'RB', name: 'Steve Finnan', x: 84, y: 70 },
      { position: 'CB', name: 'Jamie Carragher', x: 62, y: 74 },
      { position: 'CB', name: 'Daniel Agger', x: 38, y: 74 },
      { position: 'LB', name: 'John Arne Riise', x: 16, y: 70 },
      { position: 'CDM', name: 'Xabi Alonso', x: 62, y: 56 },
      { position: 'CDM', name: 'Javier Mascherano', x: 38, y: 56 },
      { position: 'RW', name: 'Jermaine Pennant', x: 80, y: 26 },
      { position: 'CAM', name: 'Steven Gerrard', x: 50, y: 40 },
      { position: 'LW', name: 'Boudewijn Zenden', x: 20, y: 26 },
      { position: 'ST', name: 'Dirk Kuyt', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Steve Finnan', slotIndex: 1, nationality: 'Ireland', clubAtTime: 'Liverpool' },
      { name: 'Jermaine Pennant', slotIndex: 7, nationality: 'England', clubAtTime: 'Liverpool' },
      { name: 'Boudewijn Zenden', slotIndex: 9, nationality: 'Netherlands', clubAtTime: 'Liverpool' },
    ],
    source: 'Wikipedia 2007 UEFA Champions League final lineup table + Sky Sports team sheet (ac-milan-vs-liverpool/teams/84687), both read 2026-09-05, agree name for name.',
  },

  // 181. 2006 Champions League Final - the LOSING side, Arsenal 1-2 Barcelona, ten men from the 18th minute.
  {
    id: 'cl-2006-final-arsenal',
    dateLabel: '2006 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2006-05-17',
    team: 'Arsenal',
    opponent: 'Barcelona',
    scoreLine: 'Barcelona 2-1 Arsenal',
    venue: 'Stade de France, Saint-Denis',
    formationLabel: '4-4-1-1',
    // Lehmann was sent off after 18 minutes and Pires was the man sacrificed for Almunia.
    slots: [
      GK('Jens Lehmann'),
      { position: 'RB', name: 'Emmanuel Eboue', x: 84, y: 70 },
      { position: 'CB', name: 'Kolo Touré', x: 62, y: 74 },
      { position: 'CB', name: 'Sol Campbell', x: 38, y: 74 },
      { position: 'LB', name: 'Ashley Cole', x: 16, y: 70 },
      { position: 'RM', name: 'Robert Pires', x: 82, y: 48 },
      { position: 'CM', name: 'Gilberto Silva', x: 60, y: 52 },
      { position: 'CM', name: 'Cesc Fabregas', x: 40, y: 52 },
      { position: 'LM', name: 'Alexander Hleb', x: 18, y: 48 },
      { position: 'CF', name: 'Freddie Ljungberg', x: 50, y: 30 },
      { position: 'ST', name: 'Thierry Henry', x: 50, y: 14 },
    ],
    blankCandidates: [
      { name: 'Emmanuel Eboue', slotIndex: 1, nationality: "Cote d'Ivoire", clubAtTime: 'Arsenal' },
      { name: 'Alexander Hleb', slotIndex: 8, nationality: 'Belarus', clubAtTime: 'Arsenal', aliases: ['Aleksandr Hleb'] },
      { name: 'Freddie Ljungberg', slotIndex: 9, nationality: 'Sweden', clubAtTime: 'Arsenal' },
    ],
    source: 'Wikipedia 2006 UEFA Champions League final lineup table + Sky Sports team sheet (barcelona-vs-arsenal/teams/72808), both read 2026-09-05, agree name for name. The market value table spells Hleb Aleksandr, hence the alias.',
  },

  // 182. 2008 Champions League Final - the LOSING side, Chelsea 1-1 Manchester United (lost 6-5 on penalties), Moscow.
  {
    id: 'cl-2008-final-chelsea',
    dateLabel: '2008 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2008-05-21',
    team: 'Chelsea',
    opponent: 'Manchester United',
    scoreLine: 'Manchester United 1-1 Chelsea (Manchester United won 6-5 on penalties)',
    venue: 'Luzhniki Stadium, Moscow',
    formationLabel: '4-3-3',
    // Essien played right back; Anelka, whose penalty lost it, came off the bench.
    slots: [
      GK('Petr Cech'),
      { position: 'RB', name: 'Michael Essien', x: 84, y: 70 },
      { position: 'CB', name: 'Ricardo Carvalho', x: 62, y: 74 },
      { position: 'CB', name: 'John Terry', x: 38, y: 74 },
      { position: 'LB', name: 'Ashley Cole', x: 16, y: 70 },
      { position: 'CDM', name: 'Claude Makelele', x: 50, y: 58 },
      { position: 'CM', name: 'Michael Ballack', x: 68, y: 50 },
      { position: 'CM', name: 'Frank Lampard', x: 32, y: 50 },
      { position: 'RW', name: 'Joe Cole', x: 80, y: 24 },
      { position: 'ST', name: 'Didier Drogba', x: 50, y: 18 },
      { position: 'LW', name: 'Florent Malouda', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Michael Essien', slotIndex: 1, nationality: 'Ghana', clubAtTime: 'Chelsea', fact: 'Played the final at right back' },
      { name: 'Joe Cole', slotIndex: 8, nationality: 'England', clubAtTime: 'Chelsea' },
      { name: 'Florent Malouda', slotIndex: 10, nationality: 'France', clubAtTime: 'Chelsea' },
    ],
    source: 'Wikipedia 2008 UEFA Champions League final lineup table + Sky Sports team sheet (manchester-united-vs-chelsea/teams/103061), both read 2026-09-05, agree name for name.',
  },

  // 183. 2004 Champions League Final - the LOSING side, Monaco 0-3 Porto.
  {
    id: 'cl-2004-final-monaco',
    dateLabel: '2004 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2004-05-26',
    team: 'Monaco',
    opponent: 'Porto',
    scoreLine: 'Monaco 0-3 Porto',
    venue: 'Arena AufSchalke, Gelsenkirchen',
    formationLabel: '4-3-3',
    // Flavio Roma kept goal: Barthez was cup-tied after playing the group stage for Manchester United. Giuly went off injured after 23 minutes.
    slots: [
      GK('Flavio Roma'),
      { position: 'RB', name: 'Hugo Ibarra', x: 84, y: 70 },
      { position: 'CB', name: 'Julien Rodriguez', x: 62, y: 74 },
      { position: 'CB', name: 'Gael Givet', x: 38, y: 74 },
      { position: 'LB', name: 'Patrice Evra', x: 16, y: 70 },
      { position: 'CDM', name: 'Akis Zikos', x: 50, y: 58 },
      { position: 'CM', name: 'Edouard Cisse', x: 68, y: 50 },
      { position: 'CM', name: 'Lucas Bernardi', x: 32, y: 50 },
      { position: 'RW', name: 'Ludovic Giuly', x: 80, y: 24 },
      { position: 'ST', name: 'Fernando Morientes', x: 50, y: 18 },
      { position: 'LW', name: 'Jerome Rothen', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Gael Givet', slotIndex: 3, nationality: 'France', clubAtTime: 'Monaco' },
      { name: 'Lucas Bernardi', slotIndex: 7, nationality: 'Argentina', clubAtTime: 'Monaco' },
      { name: 'Akis Zikos', slotIndex: 5, nationality: 'Greece', clubAtTime: 'Monaco' },
    ],
    source: 'Wikipedia 2004 UEFA Champions League final lineup table + ESPN lineup page (gameId 151504), both read 2026-09-05, agree name for name; Sky Sports carries a garbled squad list for this match and was not used.',
  },

  // 184. 2003 Champions League Final - the LOSING side, Juventus 0-0 AC Milan (lost 3-2 on penalties), Old Trafford.
  {
    id: 'cl-2003-final-juventus',
    dateLabel: '2003 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2003-05-28',
    team: 'Juventus',
    opponent: 'AC Milan',
    scoreLine: 'Juventus 0-0 AC Milan (AC Milan won 3-2 on penalties)',
    venue: 'Old Trafford, Manchester',
    formationLabel: '4-4-2',
    // Nedved was suspended, so Camoranesi started wide right; Tudor was injured before half time and Birindelli replaced him.
    slots: [
      GK('Gianluigi Buffon'),
      { position: 'RB', name: 'Lilian Thuram', x: 84, y: 70 },
      { position: 'CB', name: 'Ciro Ferrara', x: 62, y: 74 },
      { position: 'CB', name: 'Igor Tudor', x: 38, y: 74 },
      { position: 'LB', name: 'Paolo Montero', x: 16, y: 70 },
      { position: 'RM', name: 'Mauro Camoranesi', x: 82, y: 48 },
      { position: 'CM', name: 'Alessio Tacchinardi', x: 60, y: 52 },
      { position: 'CM', name: 'Edgar Davids', x: 40, y: 52 },
      { position: 'LM', name: 'Gianluca Zambrotta', x: 18, y: 48 },
      { position: 'ST', name: 'David Trezeguet', x: 62, y: 18 },
      { position: 'ST', name: 'Alessandro Del Piero', x: 38, y: 18 },
    ],
    // Pre-2004 match: Tudor, Tacchinardi and Camoranesi all carry 2004 Juventus rows in the value table.
    blankCandidates: [
      { name: 'Igor Tudor', slotIndex: 3, nationality: 'Croatia', clubAtTime: 'Juventus' },
      { name: 'Alessio Tacchinardi', slotIndex: 6, nationality: 'Italy', clubAtTime: 'Juventus' },
      { name: 'Mauro Camoranesi', slotIndex: 5, nationality: 'Italy', clubAtTime: 'Juventus' },
    ],
    source: 'Wikipedia 2003 UEFA Champions League final lineup table + ESPN lineup page (gameId 98095), both read 2026-09-05, agree name for name; Sky Sports lists ten of the eleven (no Davids) and was not relied on.',
  },

  // 185. 2002 Champions League Final - the LOSING side, Bayer Leverkusen 1-2 Real Madrid, the Zidane volley final.
  {
    id: 'cl-2002-final-leverkusen',
    dateLabel: '2002 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2002-05-15',
    team: 'Bayer Leverkusen',
    opponent: 'Real Madrid',
    scoreLine: 'Bayer Leverkusen 1-2 Real Madrid',
    venue: 'Hampden Park, Glasgow',
    formationLabel: '4-4-2',
    slots: [
      GK('Hans-Jorg Butt'),
      { position: 'RB', name: 'Zoltan Sebescen', x: 84, y: 70 },
      { position: 'CB', name: 'Boris Zivkovic', x: 62, y: 74 },
      { position: 'CB', name: 'Lucio', x: 38, y: 74 },
      { position: 'LB', name: 'Diego Placente', x: 16, y: 70 },
      { position: 'RM', name: 'Bernd Schneider', x: 82, y: 48 },
      { position: 'CM', name: 'Carsten Ramelow', x: 60, y: 52 },
      { position: 'CM', name: 'Michael Ballack', x: 40, y: 52 },
      { position: 'LM', name: 'Yildiray Basturk', x: 18, y: 48 },
      { position: 'ST', name: 'Oliver Neuville', x: 62, y: 18 },
      { position: 'ST', name: 'Thomas Brdaric', x: 38, y: 18 },
    ],
    // Pre-2004 match: Ramelow, Schneider and Neuville all carry 2004 Leverkusen rows in the value table.
    blankCandidates: [
      { name: 'Carsten Ramelow', slotIndex: 6, nationality: 'Germany', clubAtTime: 'Bayer Leverkusen' },
      { name: 'Bernd Schneider', slotIndex: 5, nationality: 'Germany', clubAtTime: 'Bayer Leverkusen', fact: 'His free kick was headed in by Lucio for the equaliser' },
      { name: 'Oliver Neuville', slotIndex: 9, nationality: 'Germany', clubAtTime: 'Bayer Leverkusen' },
    ],
    source: "Wikipedia 2002 UEFA Champions League final lineup table + kicker.de match page (leverkusen-gegen-real-madrid-2002-champions-league-567367, read through its search listing on 2026-09-05: Butt; Sebescen, Zivkovic, Lucio, Placente; Ramelow, Schneider, Ballack, Basturk; Neuville, Brdaric), name for name; Sky Sports' sheet for this match is incomplete and agrees on the seven it lists.",
  },

  // 186. 2001 Champions League Final - the LOSING side, Valencia 1-1 Bayern Munich (lost 5-4 on penalties), a second straight final defeat.
  {
    id: 'cl-2001-final-valencia',
    dateLabel: '2001 Champions League Final',
    competition: 'UEFA Champions League',
    matchDate: '2001-05-23',
    team: 'Valencia',
    opponent: 'Bayern Munich',
    scoreLine: 'Bayern Munich 1-1 Valencia (Bayern Munich won 5-4 on penalties)',
    venue: 'San Siro, Milan',
    formationLabel: '4-3-1-2',
    slots: [
      GK('Santiago Canizares'),
      { position: 'RB', name: 'Jocelyn Angloma', x: 84, y: 70 },
      { position: 'CB', name: 'Roberto Ayala', x: 62, y: 74 },
      { position: 'CB', name: 'Mauricio Pellegrino', x: 38, y: 74 },
      { position: 'LB', name: 'Amedeo Carboni', x: 16, y: 70 },
      { position: 'CDM', name: 'Ruben Baraja', x: 50, y: 58 },
      { position: 'CM', name: 'Gaizka Mendieta', x: 68, y: 48 },
      { position: 'CM', name: 'Kily Gonzalez', x: 32, y: 48 },
      { position: 'CAM', name: 'Pablo Aimar', x: 50, y: 34 },
      { position: 'ST', name: 'Juan Sanchez', x: 60, y: 18 },
      { position: 'ST', name: 'John Carew', x: 40, y: 18 },
    ],
    // Pre-2004 match: Pellegrino, Baraja and Carew all carry 2004 rows in the value table.
    blankCandidates: [
      { name: 'Mauricio Pellegrino', slotIndex: 3, nationality: 'Argentina', clubAtTime: 'Valencia', fact: 'Missed the decisive kick in the shootout' },
      { name: 'Ruben Baraja', slotIndex: 5, nationality: 'Spain', clubAtTime: 'Valencia' },
      { name: 'John Carew', slotIndex: 10, nationality: 'Norway', clubAtTime: 'Valencia' },
    ],
    source: 'Wikipedia 2001 UEFA Champions League final lineup table + Sky Sports team sheet (bayern-munich-vs-valencia/teams/119179), both read 2026-09-05, agree name for name.',
  },

  // 187. 2024 Euros Final - the LOSING side, England 1-2 Spain.
  {
    id: 'euro-2024-final-england',
    dateLabel: '2024 Euros Final',
    competition: 'UEFA European Championship',
    matchDate: '2024-07-14',
    team: 'England',
    opponent: 'Spain',
    scoreLine: 'Spain 2-1 England',
    venue: 'Olympiastadion, Berlin',
    formationLabel: '3-4-2-1',
    // Walker played the right of a back three with Saka and Shaw as the wing backs; Shaw made his first start of the tournament.
    slots: [
      GK('Jordan Pickford'),
      { position: 'CB', name: 'Kyle Walker', x: 68, y: 76 },
      { position: 'CB', name: 'John Stones', x: 50, y: 78 },
      { position: 'CB', name: 'Marc Guehi', x: 32, y: 76 },
      { position: 'RWB', name: 'Bukayo Saka', x: 86, y: 52 },
      { position: 'CM', name: 'Kobbie Mainoo', x: 62, y: 56 },
      { position: 'CM', name: 'Declan Rice', x: 38, y: 56 },
      { position: 'LWB', name: 'Luke Shaw', x: 14, y: 52 },
      { position: 'CAM', name: 'Phil Foden', x: 62, y: 32 },
      { position: 'CAM', name: 'Jude Bellingham', x: 38, y: 32 },
      { position: 'ST', name: 'Harry Kane', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Marc Guehi', slotIndex: 3, nationality: 'England', clubAtTime: 'Crystal Palace' },
      { name: 'Kobbie Mainoo', slotIndex: 5, nationality: 'England', clubAtTime: 'Manchester United' },
      { name: 'Luke Shaw', slotIndex: 7, nationality: 'England', clubAtTime: 'Manchester United', fact: 'His first start of the whole tournament' },
    ],
    source: 'Wikipedia UEFA Euro 2024 final lineup table + Sky Sports team sheet (spain-vs-england/teams/500431), both read 2026-09-05, agree name for name; the shape follows the positions Wikipedia lists (Walker at right centre back, Saka and Shaw wide).',
  },

  // 188. 2008 Euros Final - the LOSING side, Germany 0-1 Spain.
  {
    id: 'euro-2008-final-germany',
    dateLabel: '2008 Euros Final',
    competition: 'UEFA European Championship',
    matchDate: '2008-06-29',
    team: 'Germany',
    opponent: 'Spain',
    scoreLine: 'Germany 0-1 Spain',
    venue: 'Ernst-Happel-Stadion, Vienna',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Jens Lehmann'),
      { position: 'RB', name: 'Arne Friedrich', x: 84, y: 70 },
      { position: 'CB', name: 'Per Mertesacker', x: 62, y: 74 },
      { position: 'CB', name: 'Christoph Metzelder', x: 38, y: 74 },
      { position: 'LB', name: 'Philipp Lahm', x: 16, y: 70 },
      { position: 'CDM', name: 'Torsten Frings', x: 62, y: 56 },
      { position: 'CDM', name: 'Thomas Hitzlsperger', x: 38, y: 56 },
      { position: 'RW', name: 'Bastian Schweinsteiger', x: 80, y: 26 },
      { position: 'CAM', name: 'Michael Ballack', x: 50, y: 40 },
      { position: 'LW', name: 'Lukas Podolski', x: 20, y: 26 },
      { position: 'ST', name: 'Miroslav Klose', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Arne Friedrich', slotIndex: 1, nationality: 'Germany', clubAtTime: 'Hertha BSC' },
      { name: 'Christoph Metzelder', slotIndex: 3, nationality: 'Germany', clubAtTime: 'Real Madrid' },
      { name: 'Thomas Hitzlsperger', slotIndex: 6, nationality: 'Germany', clubAtTime: 'VfB Stuttgart' },
    ],
    source: 'Wikipedia UEFA Euro 2008 final lineup table + Sky Sports team sheet (germany-vs-spain/teams/103428), both read 2026-09-05, agree name for name.',
  },

  // 189. 2010 World Cup Semi-final - the LOSING side, Uruguay 2-3 Netherlands.
  {
    id: 'wc-2010-semi-uruguay',
    dateLabel: '2010 World Cup Semi-final',
    competition: 'FIFA World Cup',
    matchDate: '2010-07-06',
    team: 'Uruguay',
    opponent: 'Netherlands',
    scoreLine: 'Uruguay 2-3 Netherlands',
    venue: 'Cape Town Stadium, Cape Town',
    formationLabel: '4-4-2',
    // Suarez (suspended after the Ghana handball) and Lugano (injured) were both missing; Victorino and Caceres came in and Cavani partnered Forlan.
    slots: [
      GK('Fernando Muslera'),
      { position: 'RB', name: 'Maxi Pereira', x: 84, y: 70 },
      { position: 'CB', name: 'Diego Godin', x: 62, y: 74 },
      { position: 'CB', name: 'Mauricio Victorino', x: 38, y: 74 },
      { position: 'LB', name: 'Martin Caceres', x: 16, y: 70 },
      { position: 'RM', name: 'Diego Pérez', x: 82, y: 48 },
      { position: 'CM', name: 'Walter Gargano', x: 60, y: 52 },
      { position: 'CM', name: 'Egidio Arevalo Rios', x: 40, y: 52 },
      { position: 'LM', name: 'Alvaro Pereira', x: 18, y: 48 },
      { position: 'ST', name: 'Edinson Cavani', x: 62, y: 18 },
      { position: 'ST', name: 'Diego Forlan', x: 38, y: 18 },
    ],
    blankCandidates: [
      { name: 'Maxi Pereira', slotIndex: 1, nationality: 'Uruguay', clubAtTime: 'Benfica', fact: 'Scored in stoppage time to make it 3-2' },
      { name: 'Walter Gargano', slotIndex: 6, nationality: 'Uruguay', clubAtTime: 'Napoli' },
      { name: 'Diego Pérez', slotIndex: 5, nationality: 'Uruguay', clubAtTime: 'Monaco' },
    ],
    source: 'Wikipedia 2010 FIFA World Cup knockout stage, Uruguay v Netherlands section (wikitext API) + ESPN lineup page (gameId 264120), both read 2026-09-05, agree name for name including Victorino; Sky Sports lists ten of the eleven and was not relied on.',
  },

  // 190. 2010 World Cup Semi-final - Spain 1-0 Germany, Puyol's header.
  {
    id: 'wc-2010-semi-spain',
    dateLabel: '2010 World Cup Semi-final',
    competition: 'FIFA World Cup',
    matchDate: '2010-07-07',
    team: 'Spain',
    opponent: 'Germany',
    scoreLine: 'Germany 0-1 Spain',
    venue: 'Moses Mabhida Stadium, Durban',
    formationLabel: '4-3-3',
    // Pedro started ahead of Torres, the change that stuck for the final.
    slots: [
      GK('Iker Casillas'),
      { position: 'RB', name: 'Sergio Ramos', x: 84, y: 70 },
      { position: 'CB', name: 'Gerard Pique', x: 62, y: 74 },
      { position: 'CB', name: 'Carles Puyol', x: 38, y: 74 },
      { position: 'LB', name: 'Joan Capdevila', x: 16, y: 70 },
      { position: 'CDM', name: 'Sergio Busquets', x: 50, y: 58 },
      { position: 'CM', name: 'Xabi Alonso', x: 68, y: 50 },
      { position: 'CM', name: 'Xavi', x: 32, y: 50 },
      { position: 'RW', name: 'Andres Iniesta', x: 80, y: 24 },
      { position: 'CF', name: 'David Villa', x: 50, y: 18 },
      { position: 'LW', name: 'Pedro', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Joan Capdevila', slotIndex: 4, nationality: 'Spain', clubAtTime: 'Villarreal' },
      { name: 'Pedro', slotIndex: 10, nationality: 'Spain', clubAtTime: 'Barcelona', fact: 'Started ahead of Torres, and kept the place for the final' },
      { name: 'Xabi Alonso', slotIndex: 6, nationality: 'Spain', clubAtTime: 'Real Madrid' },
    ],
    source: 'Wikipedia 2010 FIFA World Cup knockout stage, Germany v Spain section (wikitext API) + Sky Sports team sheet (germany-vs-spain/teams/220751), both read 2026-09-05, agree name for name.',
  },

  // 191. 2018 World Cup Semi-final - France 1-0 Belgium, Umtiti's header.
  {
    id: 'wc-2018-semi-france',
    dateLabel: '2018 World Cup Semi-final',
    competition: 'FIFA World Cup',
    matchDate: '2018-07-10',
    team: 'France',
    opponent: 'Belgium',
    scoreLine: 'France 1-0 Belgium',
    venue: 'Krestovsky Stadium, Saint Petersburg',
    formationLabel: '4-2-3-1',
    slots: [
      GK('Hugo Lloris'),
      { position: 'RB', name: 'Benjamin Pavard', x: 84, y: 70 },
      { position: 'CB', name: 'Raphael Varane', x: 62, y: 74 },
      { position: 'CB', name: 'Samuel Umtiti', x: 38, y: 74 },
      { position: 'LB', name: 'Lucas Hernandez', x: 16, y: 70 },
      { position: 'CDM', name: "N'Golo Kante", x: 62, y: 56 },
      { position: 'CDM', name: 'Paul Pogba', x: 38, y: 56 },
      { position: 'RW', name: 'Kylian Mbappe', x: 80, y: 26 },
      { position: 'CAM', name: 'Antoine Griezmann', x: 50, y: 40 },
      { position: 'LW', name: 'Blaise Matuidi', x: 20, y: 26 },
      { position: 'ST', name: 'Olivier Giroud', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Benjamin Pavard', slotIndex: 1, nationality: 'France', clubAtTime: 'VfB Stuttgart' },
      { name: 'Samuel Umtiti', slotIndex: 3, nationality: 'France', clubAtTime: 'Barcelona', fact: 'Headed the only goal from a Griezmann corner six minutes into the second half' },
      { name: 'Blaise Matuidi', slotIndex: 9, nationality: 'France', clubAtTime: 'Juventus' },
    ],
    source: 'Wikipedia 2018 FIFA World Cup knockout stage, France v Belgium section (wikitext API) + Sky Sports team sheet (france-vs-belgium/teams/385229), both read 2026-09-05, agree name for name.',
  },

  // 192. 2018 World Cup Semi-final - Croatia 2-1 England (AET), their first final.
  {
    id: 'wc-2018-semi-croatia',
    dateLabel: '2018 World Cup Semi-final',
    competition: 'FIFA World Cup',
    matchDate: '2018-07-11',
    team: 'Croatia',
    opponent: 'England',
    scoreLine: 'Croatia 2-1 England (after extra time)',
    venue: 'Luzhniki Stadium, Moscow',
    formationLabel: '4-1-4-1',
    // Brozovic came in for Kramaric to hold the midfield; Vrsaljko started despite the knee that had troubled him all week.
    slots: [
      GK('Danijel Subasic'),
      { position: 'RB', name: 'Sime Vrsaljko', x: 84, y: 70 },
      { position: 'CB', name: 'Dejan Lovren', x: 62, y: 74 },
      { position: 'CB', name: 'Domagoj Vida', x: 38, y: 74 },
      { position: 'LB', name: 'Ivan Strinic', x: 16, y: 70 },
      { position: 'CDM', name: 'Marcelo Brozovic', x: 50, y: 62 },
      { position: 'CM', name: 'Ivan Rakitic', x: 68, y: 50 },
      { position: 'CM', name: 'Luka Modric', x: 32, y: 50 },
      { position: 'RM', name: 'Ante Rebic', x: 84, y: 46 },
      { position: 'ST', name: 'Mario Mandžukić', x: 50, y: 16 },
      { position: 'LM', name: 'Ivan Perišić', x: 16, y: 46 },
    ],
    blankCandidates: [
      { name: 'Sime Vrsaljko', slotIndex: 1, nationality: 'Croatia', clubAtTime: 'Atletico Madrid' },
      { name: 'Ivan Strinic', slotIndex: 4, nationality: 'Croatia', clubAtTime: 'Sampdoria' },
      { name: 'Ante Rebic', slotIndex: 8, nationality: 'Croatia', clubAtTime: 'Eintracht Frankfurt' },
    ],
    source: 'Wikipedia 2018 FIFA World Cup knockout stage, Croatia v England section (wikitext API) + Sky Sports team sheet (croatia-vs-england/teams/385230), both read 2026-09-05, agree name for name.',
  },

  // 193. 2022 World Cup Semi-final - France 2-0 Morocco.
  {
    id: 'wc-2022-semi-france',
    dateLabel: '2022 World Cup Semi-final',
    competition: 'FIFA World Cup',
    matchDate: '2022-12-14',
    team: 'France',
    opponent: 'Morocco',
    scoreLine: 'France 2-0 Morocco',
    venue: 'Al Bayt Stadium, Al Khor',
    formationLabel: '4-2-3-1',
    // Upamecano and Rabiot were ill, so Konate and Fofana came in.
    slots: [
      GK('Hugo Lloris'),
      { position: 'RB', name: 'Jules Kounde', x: 84, y: 70 },
      { position: 'CB', name: 'Raphael Varane', x: 62, y: 74 },
      { position: 'CB', name: 'Ibrahima Konate', x: 38, y: 74 },
      { position: 'LB', name: 'Theo Hernandez', x: 16, y: 70 },
      { position: 'CDM', name: 'Aurelien Tchouameni', x: 62, y: 56 },
      { position: 'CDM', name: 'Youssouf Fofana', x: 38, y: 56 },
      { position: 'RW', name: 'Ousmane Dembele', x: 80, y: 26 },
      { position: 'CAM', name: 'Antoine Griezmann', x: 50, y: 40 },
      { position: 'LW', name: 'Kylian Mbappe', x: 20, y: 26 },
      { position: 'ST', name: 'Olivier Giroud', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Ibrahima Konate', slotIndex: 3, nationality: 'France', clubAtTime: 'Liverpool' },
      { name: 'Youssouf Fofana', slotIndex: 6, nationality: 'France', clubAtTime: 'Monaco' },
      { name: 'Jules Kounde', slotIndex: 1, nationality: 'France', clubAtTime: 'Barcelona' },
    ],
    source: 'Wikipedia 2022 FIFA World Cup knockout stage, France v Morocco section (wikitext API) + Sky Sports team sheet (france-vs-morocco/teams/463026), both read 2026-09-05, agree name for name.',
  },

  // 194. 2022 World Cup Quarter-final - the LOSING side, Portugal 0-1 Morocco. Ronaldo was on the bench.
  {
    id: 'wc-2022-qf-portugal',
    dateLabel: '2022 World Cup Quarter-final',
    competition: 'FIFA World Cup',
    matchDate: '2022-12-10',
    team: 'Portugal',
    opponent: 'Morocco',
    scoreLine: 'Morocco 1-0 Portugal',
    venue: 'Al Thumama Stadium, Doha',
    formationLabel: '4-3-3',
    // Ronaldo did not start (he came on at 51 with Cancelo); Goncalo Ramos led the line. A common misremembering trap.
    slots: [
      GK('Diogo Costa'),
      { position: 'RB', name: 'Diogo Dalot', x: 84, y: 70 },
      { position: 'CB', name: 'Pepe', x: 62, y: 74 },
      { position: 'CB', name: 'Ruben Dias', x: 38, y: 74 },
      { position: 'LB', name: 'Raphael Guerreiro', x: 16, y: 70 },
      { position: 'CDM', name: 'Ruben Neves', x: 50, y: 58 },
      { position: 'CM', name: 'Bernardo Silva', x: 68, y: 50 },
      { position: 'CM', name: 'Otavio', x: 32, y: 50 },
      { position: 'RW', name: 'Bruno Fernandes', x: 80, y: 24 },
      { position: 'ST', name: 'Goncalo Ramos', x: 50, y: 18 },
      { position: 'LW', name: 'Joao Felix', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Raphael Guerreiro', slotIndex: 4, nationality: 'Portugal', clubAtTime: 'Borussia Dortmund' },
      { name: 'Otavio', slotIndex: 7, nationality: 'Portugal', clubAtTime: 'Porto' },
      { name: 'Goncalo Ramos', slotIndex: 9, nationality: 'Portugal', clubAtTime: 'Benfica', fact: 'Kept his place up front after the hat-trick against Switzerland, with Ronaldo on the bench' },
    ],
    source: 'Wikipedia 2022 FIFA World Cup knockout stage, Morocco v Portugal section (wikitext API) + Sky Sports team sheet (morocco-vs-portugal/teams/463024), both read 2026-09-05, agree name for name and both have Ronaldo entering at 51.',
  },

  // 195. 2024 Euros Semi-final - Spain 2-1 France, Lamine Yamal's goal at 16.
  {
    id: 'euro-2024-semi-spain',
    dateLabel: '2024 Euros Semi-final',
    competition: 'UEFA European Championship',
    matchDate: '2024-07-09',
    team: 'Spain',
    opponent: 'France',
    scoreLine: 'Spain 2-1 France',
    venue: 'Allianz Arena, Munich',
    formationLabel: '4-2-3-1',
    // Carvajal and Le Normand were suspended and Pedri injured: Jesus Navas, Nacho and Dani Olmo all started.
    slots: [
      GK('Unai Simon'),
      { position: 'RB', name: 'Jesus Navas', x: 84, y: 70 },
      { position: 'CB', name: 'Nacho', x: 62, y: 74 },
      { position: 'CB', name: 'Aymeric Laporte', x: 38, y: 74 },
      { position: 'LB', name: 'Marc Cucurella', x: 16, y: 70 },
      { position: 'CDM', name: 'Rodri', x: 62, y: 56 },
      { position: 'CDM', name: 'Fabián Ruiz', x: 38, y: 56 },
      { position: 'RW', name: 'Lamine Yamal', x: 80, y: 26 },
      { position: 'CAM', name: 'Dani Olmo', x: 50, y: 40 },
      { position: 'LW', name: 'Nico Williams', x: 20, y: 26 },
      { position: 'ST', name: 'Alvaro Morata', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Jesus Navas', slotIndex: 1, nationality: 'Spain', clubAtTime: 'Sevilla', fact: 'Started at 38 with Carvajal suspended' },
      { name: 'Nacho', slotIndex: 2, nationality: 'Spain', clubAtTime: 'Real Madrid', aliases: ['Nacho Fernández'], fact: 'Started with Le Normand suspended' },
      { name: 'Marc Cucurella', slotIndex: 4, nationality: 'Spain', clubAtTime: 'Chelsea' },
    ],
    source: 'Wikipedia UEFA Euro 2024 knockout stage, Spain v France section (wikitext API) + Sky Sports team sheet (spain-vs-france/teams/500429), both read 2026-09-05, agree name for name including Navas, Nacho and Olmo.',
  },

  // 196. 2024 Euros Semi-final - England 2-1 Netherlands, Watkins at 90.
  {
    id: 'euro-2024-semi-england',
    dateLabel: '2024 Euros Semi-final',
    competition: 'UEFA European Championship',
    matchDate: '2024-07-10',
    team: 'England',
    opponent: 'Netherlands',
    scoreLine: 'Netherlands 1-2 England',
    venue: 'Westfalenstadion, Dortmund',
    formationLabel: '3-4-2-1',
    // Trippier started at left wing back with Shaw on the bench; Shaw replaced him at half time.
    slots: [
      GK('Jordan Pickford'),
      { position: 'CB', name: 'Kyle Walker', x: 68, y: 76 },
      { position: 'CB', name: 'John Stones', x: 50, y: 78 },
      { position: 'CB', name: 'Marc Guehi', x: 32, y: 76 },
      { position: 'RWB', name: 'Bukayo Saka', x: 86, y: 52 },
      { position: 'CM', name: 'Kobbie Mainoo', x: 62, y: 56 },
      { position: 'CM', name: 'Declan Rice', x: 38, y: 56 },
      { position: 'LWB', name: 'Kieran Trippier', x: 14, y: 52 },
      { position: 'CAM', name: 'Phil Foden', x: 62, y: 32 },
      { position: 'CAM', name: 'Jude Bellingham', x: 38, y: 32 },
      { position: 'ST', name: 'Harry Kane', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Kieran Trippier', slotIndex: 7, nationality: 'England', clubAtTime: 'Newcastle United', fact: 'Started at left wing back and made way for Shaw at half time' },
      { name: 'John Stones', slotIndex: 2, nationality: 'England', clubAtTime: 'Manchester City' },
      { name: 'Kobbie Mainoo', slotIndex: 5, nationality: 'England', clubAtTime: 'Manchester United' },
    ],
    source: 'Wikipedia UEFA Euro 2024 knockout stage, Netherlands v England section (wikitext API) + Sky Sports team sheet (netherlands-vs-england/teams/500430), both read 2026-09-05, agree name for name.',
  },

  // 197. 2021 Euros Semi-final - Italy 1-1 Spain (Italy won 4-2 on penalties).
  {
    id: 'euro-2021-semi-italy',
    dateLabel: '2021 Euros Semi-final',
    competition: 'UEFA European Championship',
    matchDate: '2021-07-06',
    team: 'Italy',
    opponent: 'Spain',
    scoreLine: 'Italy 1-1 Spain (Italy won 4-2 on penalties)',
    venue: 'Wembley Stadium, London',
    formationLabel: '4-3-3',
    // Emerson started at left back for the injured Spinazzola.
    slots: [
      GK('Gianluigi Donnarumma'),
      { position: 'RB', name: 'Giovanni Di Lorenzo', x: 84, y: 70 },
      { position: 'CB', name: 'Leonardo Bonucci', x: 62, y: 74 },
      { position: 'CB', name: 'Giorgio Chiellini', x: 38, y: 74 },
      { position: 'LB', name: 'Emerson', x: 16, y: 70 },
      { position: 'CDM', name: 'Jorginho', x: 50, y: 58 },
      { position: 'CM', name: 'Nicolò Barella', x: 68, y: 50 },
      { position: 'CM', name: 'Marco Verratti', x: 32, y: 50 },
      { position: 'RW', name: 'Federico Chiesa', x: 80, y: 24 },
      { position: 'ST', name: 'Ciro Immobile', x: 50, y: 18 },
      { position: 'LW', name: 'Lorenzo Insigne', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Giovanni Di Lorenzo', slotIndex: 1, nationality: 'Italy', clubAtTime: 'Napoli' },
      { name: 'Marco Verratti', slotIndex: 7, nationality: 'Italy', clubAtTime: 'Paris Saint-Germain' },
      { name: 'Ciro Immobile', slotIndex: 9, nationality: 'Italy', clubAtTime: 'Lazio' },
    ],
    source: 'Wikipedia UEFA Euro 2020 knockout stage, Italy v Spain section (wikitext API) + Sky Sports team sheet (italy-vs-spain/teams/421530), both read 2026-09-05, agree name for name.',
  },

  // 198. 2021 Euros Semi-final - the LOSING side, Denmark 1-2 England (AET).
  {
    id: 'euro-2021-semi-denmark',
    dateLabel: '2021 Euros Semi-final',
    competition: 'UEFA European Championship',
    matchDate: '2021-07-07',
    team: 'Denmark',
    opponent: 'England',
    scoreLine: 'England 2-1 Denmark (after extra time)',
    venue: 'Wembley Stadium, London',
    formationLabel: '3-4-3',
    slots: [
      GK('Kasper Schmeichel'),
      { position: 'CB', name: 'Andreas Christensen', x: 68, y: 76 },
      { position: 'CB', name: 'Simon Kjaer', x: 50, y: 78 },
      { position: 'CB', name: 'Jannik Vestergaard', x: 32, y: 76 },
      { position: 'RWB', name: 'Jens Stryger Larsen', x: 86, y: 52 },
      { position: 'CM', name: 'Pierre-Emile Hojbjerg', x: 62, y: 56 },
      { position: 'CM', name: 'Thomas Delaney', x: 38, y: 56 },
      { position: 'LWB', name: 'Joakim Maehle', x: 14, y: 52 },
      { position: 'RW', name: 'Martin Braithwaite', x: 68, y: 26 },
      { position: 'LW', name: 'Mikkel Damsgaard', x: 32, y: 26 },
      { position: 'ST', name: 'Kasper Dolberg', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Jannik Vestergaard', slotIndex: 3, nationality: 'Denmark', clubAtTime: 'Southampton' },
      { name: 'Joakim Maehle', slotIndex: 7, nationality: 'Denmark', clubAtTime: 'Atalanta' },
      { name: 'Mikkel Damsgaard', slotIndex: 9, nationality: 'Denmark', clubAtTime: 'Sampdoria', fact: 'Scored the free kick that put Denmark ahead at Wembley' },
    ],
    source: 'Wikipedia UEFA Euro 2020 knockout stage, England v Denmark section (wikitext API) + Sky Sports team sheet (england-vs-denmark/teams/421531), both read 2026-09-05, agree name for name.',
  },

  // 199. 2012 Euros Semi-final - Italy 2-1 Germany, Balotelli's two.
  {
    id: 'euro-2012-semi-italy',
    dateLabel: '2012 Euros Semi-final',
    competition: 'UEFA European Championship',
    matchDate: '2012-06-28',
    team: 'Italy',
    opponent: 'Germany',
    scoreLine: 'Germany 1-2 Italy',
    venue: 'National Stadium, Warsaw',
    formationLabel: '4-3-1-2',
    slots: [
      GK('Gianluigi Buffon'),
      { position: 'RB', name: 'Federico Balzaretti', x: 84, y: 70 },
      { position: 'CB', name: 'Andrea Barzagli', x: 62, y: 74 },
      { position: 'CB', name: 'Leonardo Bonucci', x: 38, y: 74 },
      { position: 'LB', name: 'Giorgio Chiellini', x: 16, y: 70 },
      { position: 'CDM', name: 'Andrea Pirlo', x: 50, y: 58 },
      { position: 'CM', name: 'Claudio Marchisio', x: 68, y: 48 },
      { position: 'CM', name: 'Daniele De Rossi', x: 32, y: 48 },
      { position: 'CAM', name: 'Riccardo Montolivo', x: 50, y: 34 },
      { position: 'ST', name: 'Mario Balotelli', x: 60, y: 18 },
      { position: 'ST', name: 'Antonio Cassano', x: 40, y: 18 },
    ],
    blankCandidates: [
      { name: 'Federico Balzaretti', slotIndex: 1, nationality: 'Italy', clubAtTime: 'Palermo' },
      { name: 'Riccardo Montolivo', slotIndex: 8, nationality: 'Italy', clubAtTime: 'Fiorentina', fact: 'His long pass set up the second Balotelli goal' },
      { name: 'Antonio Cassano', slotIndex: 10, nationality: 'Italy', clubAtTime: 'AC Milan' },
    ],
    source: 'Wikipedia UEFA Euro 2012 knockout stage, Germany v Italy section (wikitext API) + Sky Sports team sheet (germany-vs-italy/teams/264786), both read 2026-09-05, agree name for name.',
  },

  // 200. 2024 Copa America Final - the LOSING side, Colombia 0-1 Argentina (AET).
  {
    id: 'copa-2024-final-colombia',
    dateLabel: '2024 Copa America Final',
    competition: 'Copa America',
    matchDate: '2024-07-14',
    team: 'Colombia',
    opponent: 'Argentina',
    scoreLine: 'Argentina 1-0 Colombia (after extra time)',
    venue: 'Hard Rock Stadium, Miami Gardens',
    formationLabel: '4-3-3',
    slots: [
      GK('Camilo Vargas'),
      { position: 'RB', name: 'Santiago Arias', x: 84, y: 70 },
      { position: 'CB', name: 'Davinson Sanchez', x: 62, y: 74 },
      { position: 'CB', name: 'Carlos Cuesta', x: 38, y: 74 },
      { position: 'LB', name: 'Johan Mojica', x: 16, y: 70 },
      { position: 'CDM', name: 'Jefferson Lerma', x: 50, y: 58 },
      { position: 'CM', name: 'Richard Rios', x: 68, y: 50 },
      { position: 'CM', name: 'Jhon Arias', x: 32, y: 50 },
      { position: 'RW', name: 'James Rodriguez', x: 80, y: 24 },
      { position: 'ST', name: 'Jhon Cordoba', x: 50, y: 18 },
      { position: 'LW', name: 'Luis Diaz', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Davinson Sanchez', slotIndex: 2, nationality: 'Colombia', clubAtTime: 'Galatasaray' },
      { name: 'Carlos Cuesta', slotIndex: 3, nationality: 'Colombia', clubAtTime: 'Genk' },
      { name: 'Santiago Arias', slotIndex: 1, nationality: 'Colombia', clubAtTime: 'Bahia' },
    ],
    source: 'Wikipedia 2024 Copa America final lineup table + ESPN lineup page (gameId 703953), both read 2026-09-05, agree name for name; Sky Sports has no team sheet for this match.',
  },

  // 201. 2006 World Cup Semi-final - the LOSING side, Germany 0-2 Italy (AET), the hosts out in Dortmund.
  {
    id: 'wc-2006-semi-germany',
    dateLabel: '2006 World Cup Semi-final',
    competition: 'FIFA World Cup',
    matchDate: '2006-07-04',
    team: 'Germany',
    opponent: 'Italy',
    scoreLine: 'Germany 0-2 Italy (after extra time)',
    venue: 'Westfalenstadion, Dortmund',
    formationLabel: '4-4-2',
    // Frings was suspended after the Argentina brawl, so Kehl started beside Ballack; Schweinsteiger was on the bench.
    slots: [
      GK('Jens Lehmann'),
      { position: 'RB', name: 'Arne Friedrich', x: 84, y: 70 },
      { position: 'CB', name: 'Per Mertesacker', x: 62, y: 74 },
      { position: 'CB', name: 'Christoph Metzelder', x: 38, y: 74 },
      { position: 'LB', name: 'Philipp Lahm', x: 16, y: 70 },
      { position: 'RM', name: 'Bernd Schneider', x: 82, y: 48 },
      { position: 'CM', name: 'Michael Ballack', x: 60, y: 52 },
      { position: 'CM', name: 'Sebastian Kehl', x: 40, y: 52 },
      { position: 'LM', name: 'Tim Borowski', x: 18, y: 48 },
      { position: 'ST', name: 'Miroslav Klose', x: 62, y: 18 },
      { position: 'ST', name: 'Lukas Podolski', x: 38, y: 18 },
    ],
    blankCandidates: [
      { name: 'Sebastian Kehl', slotIndex: 7, nationality: 'Germany', clubAtTime: 'Borussia Dortmund', fact: 'Started with Frings suspended' },
      { name: 'Tim Borowski', slotIndex: 8, nationality: 'Germany', clubAtTime: 'Werder Bremen' },
      { name: 'Per Mertesacker', slotIndex: 2, nationality: 'Germany', clubAtTime: 'Hannover 96' },
    ],
    source: 'Wikipedia 2006 FIFA World Cup knockout stage, Germany v Italy section (wikitext API) + Sky Sports team sheet (germany-vs-italy/teams/73195), both read 2026-09-05, agree name for name.',
  },

  // 202. 2024 Europa League Final - Atalanta 3-0 Bayer Leverkusen, Lookman's hat-trick ends the 51 game unbeaten run.
  {
    id: 'europa-2024-final-atalanta',
    dateLabel: '2024 Europa League Final',
    competition: 'UEFA Europa League',
    matchDate: '2024-05-22',
    team: 'Atalanta',
    opponent: 'Bayer Leverkusen',
    scoreLine: 'Atalanta 3-0 Bayer Leverkusen',
    venue: 'Aviva Stadium, Dublin',
    formationLabel: '3-4-2-1',
    // The Atalanta midfielder is the Brazilian Ederson, not the Manchester City goalkeeper; the string matches the file's one-spelling rule and he is never blanked.
    slots: [
      GK('Juan Musso'),
      { position: 'CB', name: 'Berat Djimsiti', x: 68, y: 76 },
      { position: 'CB', name: 'Isak Hien', x: 50, y: 78 },
      { position: 'CB', name: 'Sead Kolasinac', x: 32, y: 76 },
      { position: 'RWB', name: 'Davide Zappacosta', x: 86, y: 52 },
      { position: 'CM', name: 'Ederson', x: 62, y: 56 },
      { position: 'CM', name: 'Teun Koopmeiners', x: 38, y: 56 },
      { position: 'LWB', name: 'Matteo Ruggeri', x: 14, y: 52 },
      { position: 'CAM', name: 'Charles De Ketelaere', x: 62, y: 32 },
      { position: 'CAM', name: 'Ademola Lookman', x: 38, y: 32 },
      { position: 'ST', name: 'Gianluca Scamacca', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Berat Djimsiti', slotIndex: 1, nationality: 'Albania', clubAtTime: 'Atalanta' },
      { name: 'Isak Hien', slotIndex: 2, nationality: 'Sweden', clubAtTime: 'Atalanta' },
      { name: 'Davide Zappacosta', slotIndex: 4, nationality: 'Italy', clubAtTime: 'Atalanta' },
    ],
    source: 'Wikipedia 2024 UEFA Europa League final lineup table + Sky Sports team sheet (atalanta-vs-bayer-leverkusen/teams/504398), both read 2026-09-05, agree name for name.',
  },

  // 203. 2025 Club World Cup Final - Chelsea 3-0 Paris Saint-Germain, Palmer's two.
  {
    id: 'cwc-2025-final-chelsea',
    dateLabel: '2025 Club World Cup Final',
    competition: 'FIFA Club World Cup',
    matchDate: '2025-07-13',
    team: 'Chelsea',
    opponent: 'Paris Saint-Germain',
    scoreLine: 'Chelsea 3-0 Paris Saint-Germain',
    venue: 'MetLife Stadium, East Rutherford',
    formationLabel: '4-2-3-1',
    // Reece James started in midfield beside Caicedo, not at right back, where Gusto played.
    slots: [
      GK('Robert Sanchez'),
      { position: 'RB', name: 'Malo Gusto', x: 84, y: 70 },
      { position: 'CB', name: 'Trevoh Chalobah', x: 62, y: 74 },
      { position: 'CB', name: 'Levi Colwill', x: 38, y: 74 },
      { position: 'LB', name: 'Marc Cucurella', x: 16, y: 70 },
      { position: 'CDM', name: 'Reece James', x: 62, y: 56 },
      { position: 'CDM', name: 'Moises Caicedo', x: 38, y: 56 },
      { position: 'RW', name: 'Cole Palmer', x: 80, y: 26 },
      { position: 'CAM', name: 'Enzo Fernández', x: 50, y: 40 },
      { position: 'LW', name: 'Pedro Neto', x: 20, y: 26 },
      { position: 'ST', name: 'Joao Pedro', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Malo Gusto', slotIndex: 1, nationality: 'France', clubAtTime: 'Chelsea', fact: 'His cut-back made the first goal' },
      { name: 'Trevoh Chalobah', slotIndex: 2, nationality: 'England', clubAtTime: 'Chelsea' },
      { name: 'Pedro Neto', slotIndex: 9, nationality: 'Portugal', clubAtTime: 'Chelsea' },
    ],
    source: 'Wikipedia 2025 FIFA Club World Cup final lineup table + Sky Sports team sheet (chelsea-vs-paris-saint-germain/teams/526492), both read 2026-09-05, agree name for name.',
  },

  // 204. 2025 FA Cup Final - Crystal Palace 1-0 Manchester City, the club's first major trophy.
  {
    id: 'fa-2025-final-palace',
    dateLabel: '2025 FA Cup Final',
    competition: 'FA Cup',
    matchDate: '2025-05-17',
    team: 'Crystal Palace',
    opponent: 'Manchester City',
    scoreLine: 'Crystal Palace 1-0 Manchester City',
    venue: 'Wembley Stadium, London',
    formationLabel: '3-4-2-1',
    slots: [
      GK('Dean Henderson'),
      { position: 'CB', name: 'Chris Richards', x: 68, y: 76 },
      { position: 'CB', name: 'Maxence Lacroix', x: 50, y: 78 },
      { position: 'CB', name: 'Marc Guehi', x: 32, y: 76 },
      { position: 'RWB', name: 'Daniel Munoz', x: 86, y: 52 },
      { position: 'CM', name: 'Adam Wharton', x: 62, y: 56 },
      { position: 'CM', name: 'Daichi Kamada', x: 38, y: 56 },
      { position: 'LWB', name: 'Tyrick Mitchell', x: 14, y: 52 },
      { position: 'CAM', name: 'Ismaila Sarr', x: 62, y: 32 },
      { position: 'CAM', name: 'Eberechi Eze', x: 38, y: 32 },
      { position: 'ST', name: 'Jean-Philippe Mateta', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Chris Richards', slotIndex: 1, nationality: 'United States', clubAtTime: 'Crystal Palace' },
      { name: 'Maxence Lacroix', slotIndex: 2, nationality: 'France', clubAtTime: 'Crystal Palace' },
      { name: 'Daichi Kamada', slotIndex: 6, nationality: 'Japan', clubAtTime: 'Crystal Palace' },
    ],
    source: 'Wikipedia 2025 FA Cup final lineup table + Sky Sports team sheet (crystal-palace-vs-manchester-city/teams/529241), both read 2026-09-05, agree name for name.',
  },

  // 205. 2025 Europa League Final - Tottenham Hotspur 1-0 Manchester United, Bilbao.
  {
    id: 'europa-2025-final-spurs',
    dateLabel: '2025 Europa League Final',
    competition: 'UEFA Europa League',
    matchDate: '2025-05-21',
    team: 'Tottenham Hotspur',
    opponent: 'Manchester United',
    scoreLine: 'Tottenham Hotspur 1-0 Manchester United',
    venue: 'San Mames, Bilbao',
    formationLabel: '4-3-3',
    // Son started on the bench and came on at 67; Richarlison started on the left.
    slots: [
      GK('Guglielmo Vicario'),
      { position: 'RB', name: 'Pedro Porro', x: 84, y: 70 },
      { position: 'CB', name: 'Cristian Romero', x: 62, y: 74 },
      { position: 'CB', name: 'Micky van de Ven', x: 38, y: 74 },
      { position: 'LB', name: 'Destiny Udogie', x: 16, y: 70 },
      { position: 'CDM', name: 'Rodrigo Bentancur', x: 50, y: 58 },
      { position: 'CM', name: 'Pape Matar Sarr', x: 68, y: 50 },
      { position: 'CM', name: 'Yves Bissouma', x: 32, y: 50 },
      { position: 'RW', name: 'Brennan Johnson', x: 80, y: 24 },
      { position: 'ST', name: 'Dominic Solanke', x: 50, y: 18 },
      { position: 'LW', name: 'Richarlison', x: 20, y: 24 },
    ],
    blankCandidates: [
      { name: 'Micky van de Ven', slotIndex: 3, nationality: 'Netherlands', clubAtTime: 'Tottenham Hotspur' },
      { name: 'Brennan Johnson', slotIndex: 8, nationality: 'Wales', clubAtTime: 'Tottenham Hotspur', fact: 'Bundled in the only goal just before half time' },
      { name: 'Dominic Solanke', slotIndex: 9, nationality: 'England', clubAtTime: 'Tottenham Hotspur' },
    ],
    source: 'Wikipedia 2025 UEFA Europa League final lineup table + Sky Sports team sheet (tottenham-hotspur-vs-manchester-united/teams/528776), both read 2026-09-05, agree name for name.',
  },

  // 206. 2024-25 Premier League Title Clincher - Liverpool 5-1 Tottenham Hotspur, title number 20 sealed at Anfield.
  {
    id: 'epl-2025-liverpool-title',
    dateLabel: '2024-25 Premier League Title Clincher',
    competition: 'Premier League',
    matchDate: '2025-04-27',
    team: 'Liverpool',
    opponent: 'Tottenham Hotspur',
    scoreLine: 'Liverpool 5-1 Tottenham Hotspur',
    venue: 'Anfield, Liverpool',
    formationLabel: '4-2-3-1',
    // Luis Diaz played through the middle with Gakpo on the left.
    slots: [
      GK('Alisson'),
      { position: 'RB', name: 'Trent Alexander-Arnold', x: 84, y: 70 },
      { position: 'CB', name: 'Ibrahima Konate', x: 62, y: 74 },
      { position: 'CB', name: 'Virgil van Dijk', x: 38, y: 74 },
      { position: 'LB', name: 'Andrew Robertson', x: 16, y: 70 },
      { position: 'CDM', name: 'Ryan Gravenberch', x: 62, y: 56 },
      { position: 'CDM', name: 'Alexis Mac Allister', x: 38, y: 56 },
      { position: 'RW', name: 'Mohamed Salah', x: 80, y: 26 },
      { position: 'CAM', name: 'Dominik Szoboszlai', x: 50, y: 40 },
      { position: 'LW', name: 'Cody Gakpo', x: 20, y: 26 },
      { position: 'ST', name: 'Luis Diaz', x: 50, y: 16 },
    ],
    blankCandidates: [
      { name: 'Dominik Szoboszlai', slotIndex: 8, nationality: 'Hungary', clubAtTime: 'Liverpool' },
      { name: 'Cody Gakpo', slotIndex: 9, nationality: 'Netherlands', clubAtTime: 'Liverpool', fact: 'Scored the third' },
      { name: 'Ibrahima Konate', slotIndex: 2, nationality: 'France', clubAtTime: 'Liverpool' },
    ],
    source: 'Sky Sports team sheet (liverpool-vs-tottenham-hotspur/teams/506141) + lfchistory.net match page (SeasonArchive/Game/6026), both read 2026-09-05, agree on the Liverpool eleven name for name.',
  },

  // 207. The 6-1 Manchester Derby - Manchester City at Old Trafford, October 2011.
  {
    id: 'epl-2011-derby-city',
    dateLabel: '2011 Manchester Derby, the 6-1',
    competition: 'Premier League',
    matchDate: '2011-10-23',
    team: 'Manchester City',
    opponent: 'Manchester United',
    scoreLine: 'Manchester United 1-6 Manchester City',
    venue: 'Old Trafford, Manchester',
    formationLabel: '4-4-2',
    // Dzeko, who scored twice, came off the bench at 70; Balotelli and Aguero started.
    slots: [
      GK('Joe Hart'),
      { position: 'RB', name: 'Micah Richards', x: 84, y: 70 },
      { position: 'CB', name: 'Vincent Kompany', x: 62, y: 74 },
      { position: 'CB', name: 'Joleon Lescott', x: 38, y: 74 },
      { position: 'LB', name: 'Gaël Clichy', x: 16, y: 70 },
      { position: 'RM', name: 'James Milner', x: 82, y: 48 },
      { position: 'CM', name: 'Gareth Barry', x: 60, y: 52 },
      { position: 'CM', name: 'Yaya Toure', x: 40, y: 52 },
      { position: 'LM', name: 'David Silva', x: 18, y: 48 },
      { position: 'ST', name: 'Mario Balotelli', x: 62, y: 18 },
      { position: 'ST', name: 'Sergio Aguero', x: 38, y: 18 },
    ],
    blankCandidates: [
      { name: 'Micah Richards', slotIndex: 1, nationality: 'England', clubAtTime: 'Manchester City' },
      { name: 'Joleon Lescott', slotIndex: 3, nationality: 'England', clubAtTime: 'Manchester City' },
      { name: 'Gareth Barry', slotIndex: 6, nationality: 'England', clubAtTime: 'Manchester City' },
    ],
    source: 'Sky Sports team sheet (man-utd-vs-man-city/teams/245414) + ESPN lineup page (gameId 317936), both read 2026-09-05, agree name for name including Dzeko on at 70.',
  },
];

/**
 * Round 383: every starter in the file, deduped, in file order. The page hands
 * this to PlayerAutocomplete as localNames, so a lineup's own spelling is
 * always on offer (Jose Bosingwa, Park Ji-sung, Ilkay Gundogan without the
 * accents the database keeps) whatever the market value table calls him.
 * It is the WHOLE file on purpose: the eleven of today's lineup would hand
 * the answer to anyone typing two letters. simMissingXiReach section 1 fails
 * if it is ever narrowed or dropped from the page.
 */
export const XI_ROSTER_NAMES: string[] = (() => {
  /* Deduped by the same key the autocomplete uses, so two spellings of one
     man in the file cannot become two identical rows sharing a React key.
     simMissingXi section 1 also refuses a file that spells a starter two
     ways, so this is belt and braces. */
  const seen = new Set<string>();
  const out: string[] = [];
  for (const lu of LINEUPS) {
    for (const slot of lu.slots) {
      const key = normalizeName(slot.name);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(slot.name);
    }
  }
  return out;
})();

/**
 * The page's search options, exported so simMissingXiReach walks the same
 * search the player gets. This reads an import at module scope, which the
 * house rule warns about because of the import cycle it once let in: the
 * chain was checked in Round 383, playerSearch.ts imports only nameFold and
 * the supabase client and nothing imports this file back into it.
 */
export const XI_SEARCH_OPTIONS: Omit<SearchPlayersOptions, 'query' | 'signal'> = {
  source: SOCCER_MARKET_VALUE_SOURCE,
  minChars: 2,
  limit: 8,
};

// ---------------------------------------------------------------------------
// Pitch geometry
// ---------------------------------------------------------------------------
/*
 * Round 444, his note: "when it comes to the lineuo itself the bubbles are
 * overlapping and i dont want that". Round 319 was already sent to fix this
 * and its own comment in MissingXi.tsx said it had, which is why the numbers
 * live out here now with a harness on them instead of inside the component.
 * Measured over all 169 lineups with the rectangles actually built:
 *
 *     320 wide: 155 overlapping bubble pairs across 77 of the 169 lineups,
 *               worst pair 13.2px into each other
 *     390 wide: 6 pairs across 3 lineups, worst 10.6px
 *     430 wide: 6 pairs across 3 lineups, worst 11.8px
 *
 * Two things were wrong with the Round 319 rule, and they pull in opposite
 * directions, which is why it looked reasonable:
 *
 *   1. IT ONLY LOOKED SIDEWAYS, AT A ROW IT DEFINED AS 8 APART. Two bubbles
 *      overlap when their rectangles overlap, and the rectangle is as tall as
 *      the bubble, which on a 320 wide phone was 36px against a 380px pitch,
 *      nearly 10 percent. A 4-3-3's holding midfielder sits 6 to 8 from the
 *      two central midfielders, so it was not counted as their neighbour, kept
 *      its full width, and painted straight through them.
 *   2. IT HAD A FLOOR OF 15 PERCENT. Where the real gap was under 15 the floor
 *      won and guaranteed the overlap the rule existed to prevent.
 *
 * What replaces it. The band is DERIVED from how tall a bubble actually is, on
 * the narrowest screen the site supports, which is where a fixed pixel height
 * eats the largest share of the box. Two bubbles closer than that vertically
 * can touch, so they have to be separated some other way. Two more things
 * changed with it because the arithmetic does not work otherwise: the bubble
 * is shorter (one tight line for the name, one for the position, a fixed 26px)
 * and the pitch is taller (0.68, which is also closer to a real 105 by 68
 * pitch than 0.75 was). The old 3:4 box with the old 36px bubble made the band
 * 10.5 percent, and the 2005 Liverpool XI has a centre forward and a striker
 * stacked at the same x exactly 10 apart, which no width on earth separates.
 *
 * And the part that is not just "make them narrower". Shrinking alone WORKS
 * and it is what the first build did, and it left the 2012 Milan front three
 * at 24.4px on a 320 phone, which is one and a half characters. That is not a
 * fix, it is the same information loss wearing a different shape. So a pair
 * that is too close sideways to keep a readable width gets nudged APART
 * VERTICALLY first, by the smallest amount that clears the band, and only then
 * does the width come from whoever is still beside it. The nudges are small
 * (the harness reports the largest) and they never reorder the pitch.
 *
 * scripts/simMissingXiLayout.mjs builds every bubble rectangle from these
 * exact numbers, at 320, 390 and 430, for every lineup in this file, and fails
 * if any pair of them touches or if any bubble drops below a readable width.
 */

/** Box width divided by box height. A real pitch is about 105 by 68, so this is truer than the 0.75 it replaces as well as being taller. */
export const PITCH_ASPECT = 0.68;

/** Rendered height of one name bubble in CSS pixels, set on the element itself so this number and the DOM cannot drift apart. */
export const PITCH_TILE_HEIGHT_PX = 26;

/** Clear space every bubble keeps from its neighbours, in CSS pixels at the narrowest supported screen. */
export const PITCH_CLEARANCE_PX = 4;

/** Widest a bubble is ever drawn, in percent of the box width. */
export const PITCH_TILE_MAX_WIDTH_PCT = 26;

/** Narrowest screen the site supports. The bubble is a fixed pixel height, so the box is shortest here and the band is widest here. */
export const PITCH_MIN_VIEWPORT_PX = 320;

/** The pitch draws a 2px border (border-2), and an absolutely positioned child's percentages resolve against the PADDING box, so the usable area is 4px smaller each way. */
export const PITCH_BORDER_PX = 2;

/**
 * The area a bubble's percentages actually resolve against, at a given
 * viewport width. The page column is max-w-4xl inside px-4 and the pitch is
 * max-w-md inside that, then aspect-ratio sets the height off the border box
 * and the border comes back off both. Every number in this function is a class
 * on the elements in MissingXi.tsx, and section 5 of the layout harness reads
 * them back out of that file so a class change cannot leave this behind.
 */
export function pitchBoxSize(viewportPx: number): { width: number; height: number } {
  const column = Math.min(896, viewportPx - 32);
  const outer = Math.min(448, column);
  return {
    width: outer - PITCH_BORDER_PX * 2,
    height: outer / PITCH_ASPECT - PITCH_BORDER_PX * 2,
  };
}

const WORST_BOX = pitchBoxSize(PITCH_MIN_VIEWPORT_PX);

/** Vertical distance (percent of box height) inside which two bubbles can touch, so the narrower one has to give way sideways. */
export const PITCH_ROW_BAND_PCT =
  ((PITCH_TILE_HEIGHT_PX + PITCH_CLEARANCE_PX) / WORST_BOX.height) * 100;

/** Sideways clear space between two bubbles, in percent of box width. */
export const PITCH_TILE_GAP_PCT = (PITCH_CLEARANCE_PX / WORST_BOX.width) * 100;

/**
 * The narrowest a bubble may be drawn, in CSS pixels at the narrowest screen.
 * The blank tile has to be able to say WHICH position is missing, because the
 * search box asks the player for exactly that ("Who's the missing CAM?"), so
 * the floor is the widest position label (three uppercase characters of the
 * 9px line, under 7px each) plus the tile's own px-1.5 padding and its border.
 */
export const PITCH_TILE_MIN_WIDTH_PX = 34;

/** The same floor as a share of the box. */
export const PITCH_TILE_MIN_WIDTH_PCT = (PITCH_TILE_MIN_WIDTH_PX / WORST_BOX.width) * 100;

/** One bubble's box: where it is centred and how wide it is drawn, all in percent of the pitch. */
export interface PitchTile {
  x: number;
  y: number;
  widthPct: number;
}

/**
 * Where every bubble in a lineup goes and how wide it is, in slot order.
 *
 * Two steps, and the order matters. First, any pair sitting too close sideways
 * to both keep a readable width is pushed apart vertically, by half the
 * shortfall each, until it clears the band. The push is symmetric about the
 * pair's own midpoint and follows the sign of the gap the curated data already
 * has, so a striker never ends up behind a midfielder. Second, a bubble is as
 * wide as it can be without reaching anyone still inside its band: the
 * distance to the nearest of them, less the clearance.
 *
 * There is deliberately NO floor on the returned width. A floor is what broke
 * the Round 319 rule: where the real gap was smaller than the floor, the floor
 * won and drew the overlap anyway. The floor here is enforced by moving slots
 * BEFORE the width is worked out, never by overriding it afterwards.
 */
export function pitchLayout(slots: XiSlot[]): PitchTile[] {
  const ys = slots.map(s => s.y);
  /* Closer than this sideways and shrinking cannot save the pair, because the
     two half widths plus the clearance already do not fit between them. */
  const tooCloseSideways = PITCH_TILE_MIN_WIDTH_PCT + PITCH_TILE_GAP_PCT;
  /* A hair past the band, so a float that lands exactly on it still counts as
     clear when the width step compares with >=. */
  const NUDGE = 1e-9;

  for (let pass = 0; pass < 50; pass++) {
    let moved = false;
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        if (Math.abs(slots[i].x - slots[j].x) >= tooCloseSideways) continue;
        const gap = ys[i] - ys[j];
        if (Math.abs(gap) >= PITCH_ROW_BAND_PCT) continue;
        const push = (PITCH_ROW_BAND_PCT - Math.abs(gap)) / 2 + NUDGE;
        /* Keep whoever the data puts nearer his own goal nearer his own goal.
           Two slots on exactly the same spot fall back to slot order, which is
           the order the lineup is written in (back to front). */
        const sign = gap !== 0 ? gap : slots[i].y - slots[j].y;
        const dir = sign !== 0 ? Math.sign(sign) : -1;
        ys[i] += dir * push;
        ys[j] -= dir * push;
        moved = true;
      }
    }
    if (!moved) break;
  }

  return slots.map((slot, i) => {
    let nearest = 100;
    for (let j = 0; j < slots.length; j++) {
      if (i === j) continue;
      if (Math.abs(ys[j] - ys[i]) >= PITCH_ROW_BAND_PCT) continue;
      nearest = Math.min(nearest, Math.abs(slots[j].x - slot.x));
    }
    return {
      x: slot.x,
      y: ys[i],
      widthPct: Math.max(0, Math.min(PITCH_TILE_MAX_WIDTH_PCT, nearest - PITCH_TILE_GAP_PCT)),
    };
  });
}

// ---------------------------------------------------------------------------
// Daily / Unlimited puzzle selection
// ---------------------------------------------------------------------------

/** Deterministic PRNG (Fisher-Yates driver), same algorithm as rarityRound.ts so both games' daily seeding behaves identically. */
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Round 1026: lineups the two host ledger (scripts/data/missingXiVerified2026-10)
 * holds under the lead's rule 6. Each describes a match two hosts contradict
 * (wrong date, score or starters) and waits for a rebuild the ledger
 * proposes. They stay in LINEUPS so the daily rotation does not shift, and
 * no player is dealt one. simMissingXi section 7 keeps this list equal to
 * the ledger's held rows. Empty since the lead's decision of 2026-10-06:
 * both held lineups (bundesliga-2016-bayern-title, seriea-2010-inter-title)
 * were rebuilt in place on two hosts, keeping their ids and positions.
 */
export const HELD_LINEUP_IDS: ReadonlySet<string> = new Set<string>([]);

/**
 * Picks today's lineup and which of its blankCandidates is blanked,
 * date-seeded (America/New_York) so every player gets the same puzzle on the
 * same ET date, matching the sitewide daily-reset convention.
 */
export function pickDailyPuzzle(lineups: Lineup[] = LINEUPS, editionDate = getTodayET()): ActivePuzzle {
  /* Round 212: the HASHED date, not the raw one. A raw date seed makes a
     Lehmer generator's first draw a straight line in the date, which froze
     this puzzle for months at a time. See dailyPrngSeed in dateUtils. */
  const seed = dailyPrngSeed(editionDate);
  const rand = seededRandom(seed);
  let lineupIndex = Math.floor(rand() * lineups.length);
  /* Round 1026: a held lineup is never dealt. Stepping to the next one moves
     only the days that landed on a held lineup; every other day keeps its
     puzzle, which removing the entries from LINEUPS would not. */
  for (let step = 0; step < lineups.length && HELD_LINEUP_IDS.has(lineups[lineupIndex].id); step += 1) {
    lineupIndex = (lineupIndex + 1) % lineups.length;
  }
  const lineup = lineups[lineupIndex];
  // Draw again so the candidate pick isn't perfectly correlated with the
  // lineup pick (two independent calls to the same seeded stream).
  const candidateIndex = Math.floor(rand() * lineup.blankCandidates.length);
  return { lineup, candidate: lineup.blankCandidates[candidateIndex] };
}

/** Picks a random lineup + blank for Unlimited free-play mode. Held lineups are never drawn. */
export function pickUnlimitedPuzzle(lineups: Lineup[] = LINEUPS): ActivePuzzle {
  const pool = lineups.filter(l => !HELD_LINEUP_IDS.has(l.id));
  const lineup = pool[Math.floor(Math.random() * pool.length)];
  const candidate = lineup.blankCandidates[Math.floor(Math.random() * lineup.blankCandidates.length)];
  return { lineup, candidate };
}

// ---------------------------------------------------------------------------
// Guessing + hints
// ---------------------------------------------------------------------------

export const MAX_GUESSES = 3;
export const SCORE_BY_GUESS: Record<number, number> = { 1: 100, 2: 70, 3: 40 };

/** True if `guessName` matches this round's candidate by name or by one of its verified database aliases, accent/case-insensitive via the shared normalizeName pipeline. */
export function isCorrectGuess(guessName: string, candidate: BlankCandidate): boolean {
  const guess = normalizeName(guessName);
  if (guess === normalizeName(candidate.name)) return true;
  return (candidate.aliases ?? []).some(alias => normalizeName(alias) === guess);
}

/**
 * Round 383: the key a guess is remembered under, so two offered spellings of
 * one man (the database's "Ji-sung Park" beside the lineup's "Park Ji-sung")
 * cannot burn two of the three guesses. A guess that matches a blank
 * candidate of this lineup by name or alias keys as that candidate; anything
 * else keys as itself.
 */
export function guessKey(guessName: string, lineup: Lineup): string {
  for (const c of lineup.blankCandidates) {
    if (isCorrectGuess(guessName, c)) return normalizeName(c.name);
  }
  return normalizeName(guessName);
}

// Never give away an unsolved shirt in a duel. A visible starter is
// already public information, so selecting one costs no attempt.
export function visibleStarterNotice(lineup: Lineup, name: string, hidden: BlankCandidate[]): string | null {
  const key = guessKey(name, lineup);
  const shown = lineup.slots.find((slot, index) =>
    !hidden.some(blank => blank.slotIndex === index) && normalizeName(slot.name) === key);
  return shown ? `${shown.name} started and is already shown at ${shown.position}. No guess used.` : null;
}

// A player may have started another match in the same World Cup. Explain
// that distinction only after a miss, without identifying the missing name.
export function otherWorldCupStart(lineup: Lineup, name: string): string | null {
  if (lineup.competition !== 'FIFA World Cup') return null;
  const key = normalizeName(name);
  if (!key || lineup.slots.some(slot => normalizeName(slot.name) === key)) return null;
  const matches = LINEUPS.filter(other =>
    other.team === lineup.team && other.competition === lineup.competition
    && other.matchDate.slice(0, 4) === lineup.matchDate.slice(0, 4)
    && other.id !== lineup.id && !HELD_LINEUP_IDS.has(other.id));
  const starts = matches.flatMap(match => match.slots
    .filter(slot => normalizeName(slot.name) === key || normalizeName(slot.name.split(' ').at(-1)!) === key)
    .map(slot => ({ match, player: slot.name })));
  if (!starts.length || new Set(starts.map(s => s.player)).size !== 1) return null;
  const { match, player } = starts[0];
  return `${player} started against ${match.opponent} in the ${match.dateLabel}. This match was against ${lineup.opponent}.`;
}

/**
 * Returns the hint text unlocked at a given guess count (0 = no wrong
 * guesses yet, shows nothing extra).
 *
 * A hint must NEVER restate information the puzzle card already shows
 * (owner feedback 2026-07-08: "after getting an answer wrong u told me the
 * nationality even though u already told me it's Argentina vs Chile"). Which
 * facts are visible depends on the lineup:
 *   - national-team lineup (team = Chile): every starter's nationality is on
 *     the card, so the nationality hint is skipped and the club at the time
 *     leads (that IS new information there);
 *   - club lineup (team = Barcelona): every starter's club at the time is
 *     the team itself, so the club hint is skipped and nationality leads.
 * After the one informative identity hint, the ladder narrows by surname:
 * first letter, then letter count.
 */
export function hintForLevel(level: HintLevel, candidate: BlankCandidate, lineup: Lineup): string | null {
  if (level <= 0) return null;
  const words = candidate.name.trim().split(/\s+/);
  const surname = candidate.surname ?? words[words.length - 1];
  // Letters only: "Choupo-Moting" has twelve, not thirteen.
  const letters = surname.replace(/[^\p{L}]/gu, '');
  const teamKey = normalizeName(lineup.team);

  const hints: string[] = [];
  if (normalizeName(candidate.nationality) !== teamKey) {
    hints.push(`Nationality: ${candidate.nationality}`);
  }
  if (normalizeName(candidate.clubAtTime) !== teamKey) {
    hints.push(`Club at the time: ${candidate.clubAtTime}`);
  }
  hints.push(`Surname starts with: ${surname.charAt(0).toUpperCase()}`);
  hints.push(`Surname has ${letters.length} letters`);
  return hints[level - 1] ?? null;
}

/** Score for a correct guess made on `guessNumber` (1-indexed). Returns 0 if guessNumber exceeds MAX_GUESSES. */
export function scoreForGuess(guessNumber: number): number {
  return SCORE_BY_GUESS[guessNumber] ?? 0;
}

// ---------------------------------------------------------------------------
// Share card
// ---------------------------------------------------------------------------

/** Builds the emoji-grid share block, R5 spec 3.6 convention (a styled block, never a bare one-liner). */
export function buildEmojiGrid(guessCount: number, won: boolean, lineup: Lineup): string {
  const boxes = Array.from({ length: MAX_GUESSES }, (_, i) => {
    if (won && i === guessCount - 1) return '🟩';
    if (i < guessCount - (won ? 1 : 0)) return '🟥';
    return '⬜';
  }).join('');
  const resultLine = won ? `Solved in ${guessCount}/${MAX_GUESSES}` : 'Missed it';
  return [`Missing XI: ${lineup.dateLabel}`, boxes, resultLine].join('\n');
}

export { displayName };
