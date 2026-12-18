export interface GameDef {
  path: string;
  label: string;
  emoji: string;
  description: string;
  daily?: boolean;
  /**
   * The day the game shipped, YYYY-MM-DD: the day its page first landed in
   * git, which scripts/simNewBadge.mjs checks against git. The NEW badge is
   * derived from this by src/lib/newBadge.ts. Round 447 replaced the isNew
   * flag with it after 111 of 131 entries had worn the flag, some since
   * February: "u call like everything new".
   */
  addedOn?: string;
  /** Shown in the Dynasty & Career Sims showcase at the top of the home page. */
  featured?: boolean;
}

/**
 * Every category title, as a type.
 *
 * ROUND 268, AND THIS IS NOT DECORATION. The College Games Hub filtered this
 * registry for the titles 'College Football' and 'College Basketball'. Neither
 * has ever existed: the category is called 'College Sports'. The filter matched
 * nothing, so /college shipped to the live site reading "All 0 college football
 * and college basketball games in one place" with not one game under it, and it
 * stayed that way long enough that Round 266 added a footer link to it and sent
 * the whole site's crawl budget at an empty page.
 *
 * Nothing caught it because nothing could. It is not a type error against
 * `title: string`, it is not a crash, it is not a dead link, and the link
 * harness counted the page's outbound links across the whole document, where
 * the navbar and footer alone clear its floor twice over.
 *
 * So the titles are a union now. Filtering for a title that does not exist is
 * a compile error, and adding a category without listing its title here is
 * also a compile error, which is the trade: the union cannot drift out of sync
 * with the array, because the array will not build until it matches.
 */
export type CategoryTitle =
  | 'Soccer'
  | 'Pro Football'
  | 'College Sports'
  | 'Pro Basketball'
  | 'Baseball'
  | 'Hockey'
  | 'Formula 1'
  | 'Tennis'
  | 'Golf'
  | 'Aussie Rules'
  | 'Rugby League'
  | 'NASCAR'
  | 'Combat Sports'
  | 'World & Olympic Games';

export interface GameCategory {
  title: CategoryTitle;
  emoji: string;
  games: GameDef[];
}

export const CATEGORIES: GameCategory[] = [
  {
    title: 'Soccer',
    emoji: '⚽',
    games: [
      // retired 2026-07-06 per owner review: "too simple". Page/route kept for direct links; uncomment to revive.
      // { path: '/higher-lower-transfers', label: 'Transfer Market', emoji: '📈', description: 'Higher or lower on real market values', isNew: true },
      // Darts, Stadium Draft, Blind Rank and Start Bench Cut deleted 2026-07-15
      // per owner review (broken/low-effort). Pages, routes and libs removed entirely.
      { path: '/budget-builder', label: '$1B Budget Builder', emoji: '💵', description: 'One billion dollars, real values, eleven slots. Spend it well', addedOn: '2026-07-21' },
      { path: '/rebuild', label: 'Rebuild Challenge', emoji: '🔧', description: 'Inherit a real club. Open the envelopes, spin for a shirt, keep him or sell him, answer to the board', addedOn: '2026-07-21' },
      // deleted 2026-08-05 per owner review: "dosent even load and it's just like their tier list game... please delete it".
      // { path: '/grade-transfer', label: 'Grade the Transfer', emoji: '📋', description: 'Grade five real moves A to F, then see how they aged', daily: true, isNew: true },
      { path: '/soccer-perfect-season', label: 'Soccer Perfect Season', emoji: '🏆', description: 'Draft a real XI', daily: true, addedOn: '2026-11-12' },
      { path: '/dart-draft', label: 'Dart Draft', emoji: '🎯', description: 'Throw timed darts at a real world map: hit a country, draft its players', addedOn: '2026-07-10' },
      { path: '/career-ladder', label: 'Career Ladder', emoji: '🪜', description: 'Guess the player, one career stop at a time', addedOn: '2026-07-01' },
      { path: '/who-am-i', label: 'Who Am I?', emoji: '🕵️', description: 'Hunt the secret player with similarity scores', addedOn: '2026-07-02' },
      { path: '/club-manager', label: 'Club Manager', emoji: '💼', description: 'Manage a club across current and historical leagues: negotiations, board objectives, trophies and the sack race', addedOn: '2026-07-09', featured: true },
      { path: '/manager-hot-seat', label: 'Manager Hot Seat', emoji: '🪑', description: 'Take over a real club on a bad run. Five league games to hit the board\'s target or you are sacked', daily: true, addedOn: '2026-09-30' },
      { path: '/deadline-day', label: 'Deadline Day', emoji: '⏰', description: 'Run recruitment at a real club on the last day of the window. Fill the board\'s needs before it shuts, without overpaying', daily: true, addedOn: '2026-10-01' },
      { path: '/soccer-conquest', label: 'Soccer Conquest', emoji: '🗺️', description: 'Imperialism across the top five leagues: 96 clubs on one map of Europe, winners annex whole empires until one club rules the continent', daily: true, addedOn: '2026-09-05' },
      { path: '/stadium-tycoon', label: 'Stadium Tycoon', emoji: '🏟️', description: 'Idle empire: grow a tiny club through live toy matches, ten divisions, reputation stars and a legacy boardroom', addedOn: '2026-08-17' },
      { path: '/wonderkid-factory', label: 'Wonderkid Factory', emoji: '🔭', description: 'Idle academy: scout generated kids, grow them toward hidden ceilings and sell at the perfect moment', addedOn: '2026-08-21' },
      { path: '/contract-chaos', label: 'Contract Chaos', emoji: '📝', description: 'Be the agent: compare wages, role and release clauses, sign one deal, then live with five seasons', daily: true, addedOn: '2026-09-30' },
      { path: '/world-xi', label: 'World XI', emoji: '🌍', description: 'Pick a formation, fill 11 random countries', addedOn: '2026-07-02' },
      { path: '/player-bingo', label: 'Player Bingo', emoji: '🎱', description: 'Complete a line on a 5x5 board before 3 strikes', addedOn: '2026-07-02' },
      { path: '/sports-bingo', label: 'Sports Bingo', emoji: '🎫', description: 'Open packs of real players on a timer, mark the squares they satisfy', daily: true, addedOn: '2026-08-29' },
      { path: '/alphabet-sprint', label: 'Alphabet Sprint', emoji: '⚡', description: 'Name a player per letter against the clock', addedOn: '2026-07-02' },
      { path: '/clue-auction', label: 'Clue Auction', emoji: '💰', description: 'Buy clues, save points, name the secret player', addedOn: '2026-07-02' },
      // Revived 2026-07-15. Retired 2026-07-06 as "you guess one guy and you're
      // done", root cause found: scoreRound was INVERTED for rarity mode, so
      // naming the most famous player in the pool scored a perfect 0 and the
      // winning strategy was the opposite of the premise. Fixed, plus the board
      // reveal (what the rarest answer actually was) is now shown after every
      // round, which is the real payoff of a rarity game and was missing entirely.
      // Overrated or Underrated and Tier List deleted 2026-08-28 per owner
      // review: "two buttons, no game feel" and "same reasoning, and only one
      // list ever playable". Routes redirect (/face-off and home), pages,
      // hooks, components and pool fetch removed, crowd vote tables left in
      // the database for the desktop lane's backend audit to drop or keep.
      { path: '/rarity-round', label: 'Rarity Round', emoji: '💎', description: 'Name the answer nobody else would. Rarest wins', daily: true, addedOn: '2026-07-03' },
      { path: '/missing-xi', label: 'Missing XI', emoji: '🧩', description: 'Name the missing player from a famous real lineup', daily: true, addedOn: '2026-07-03' },
      { path: '/sign-the-player', label: 'Sign the Player', emoji: '🔨', description: 'A blind auction: outbid two AI moguls, £1B each, then sim the showdown', addedOn: '2026-07-03' },
      { path: '/footle', label: 'Footle', emoji: '🎯', description: 'Guess the soccer player from stats', addedOn: '2025-01-01' },
      { path: '/career', label: 'Career Quiz', emoji: '📜', description: 'Guess from career history', addedOn: '2026-02-09' },
      { path: '/higher-lower', label: 'Soccer Higher or Lower', emoji: '📊', description: 'Compare all-time career stats', addedOn: '2026-02-09' },
      { path: '/connections', label: 'Soccer Connections', emoji: '🔗', description: 'Find groups of 4 connected players', addedOn: '2026-02-09' },
      { path: '/build-your-xi', label: 'Build Your XI', emoji: '⚽', description: 'Create a lineup, get AI rated', addedOn: '2026-02-09' },
      // deleted 2026-08-05 per owner review: "Delete perfect lineup."
      // { path: '/perfect-lineup', label: 'Perfect Lineup', emoji: '⚽', description: 'Build an XI under random league & country constraints, then simulate', daily: true, isNew: true },
      { path: '/football-connect-4', label: 'Soccer Connect 4', emoji: '🔴', description: 'Soccer trivia meets Connect 4', addedOn: '2026-02-10' },
      // Revived 2026-07-22. Was deleted 2026-07-08 as "buggy (hint x3 -> blank
      // screen) and too few possible puzzles for a rare event". The bug is
      // root-caused and fixed (useWorldCup.ts: the Answer clue was reachable
      // mid-game, and daily gated on MAX_CLUES=7 vs the real 6 for host-nation
      // puzzles, Beckenbauer/Kempes/Schillaci/Zidane/Klose/Neymar, 9 of 60).
      // The content objection is answered by relaunching UNLIMITED-FIRST (no
      // daily flag here, page defaults to unlimited): 60 puzzles is thin as a
      // headline daily but plenty as a replayable archive.
      // deleted 2026-08-05 per owner review: "Delete World Cup legends too."
      // { path: '/world-cup', label: 'World Cup Legends', emoji: '🏆', description: 'Guess the World Cup legend, clue by clue', isNew: true },
      // deleted 2026-08-05 per owner review: "Delete guess the club."
      // { path: '/guess-soccer-club', label: 'Guess The Club', emoji: '🏟️', description: 'Identify the mystery football club', daily: true, isNew: true },
      { path: '/free-kick', label: 'Free Kick', emoji: '🥅', description: 'Aim it, bend it, beat the wall and the keeper', daily: true, addedOn: '2026-09-04' },
      { path: '/soccer-grid', label: 'Soccer Grid', emoji: '⚽', description: '3×3 grid puzzle with rarity scores', daily: true, addedOn: '2026-03-08' },
      { path: '/world-cup-bracket', label: 'World Cup 2026 Bracket', emoji: '🌍', description: 'Build the 2026 bracket and score it against how the World Cup really went', addedOn: '2026-03-28' },
      { path: '/soccer-career', label: 'Soccer Career', emoji: '⚽', description: 'Create your look, sign for your boyhood club, get rich, get shady, retire a legend.', addedOn: '2026-03-28', featured: true },
      { path: '/fantasy-draft', label: 'Fantasy Draft', emoji: '🧑‍💼', description: 'Draft your ultimate XI against an AI opponent', addedOn: '2026-03-09' },
      // deleted 2026-07-08 per owner review: too easy/boring. Route kept for direct links; uncomment to revive.
      // { path: '/shirt-number', label: 'Shirt Number', emoji: '👕', description: 'Guess the kit number a player wears', daily: true, isNew: true },
      { path: '/transfer-path', label: 'Transfer Path', emoji: '🔄', description: 'Connect two players through shared clubs', daily: true, addedOn: '2026-04-10' },
      // deleted 2026-08-05 per owner review: "Guess the value [doesn't] even load and I would say u should delete it."
      // { path: '/guess-transfer-value', label: 'Guess The Value', emoji: '💰', description: 'Guess a player's transfer market value', daily: true, isNew: true },
      // moved from the retired Game Shows tab 2026-07-08 (owner: game-show games belong in their sport)
      { path: '/squad-deal', label: 'Squad Deal', emoji: '🏟️', description: 'Build an XI out of mystery boxes', addedOn: '2026-06-23' },
      { path: '/search-and-discard', label: 'Search and Discard', emoji: '🔎', description: 'The squad duel: keep one, bin two, settle it in a season', addedOn: '2026-08-29' },
      { path: '/gauntlet-draft', label: 'Gauntlet Draft: Soccer', emoji: '⚔️', description: 'Pick your XI five cards at a time, then survive a five round cup', daily: true, addedOn: '2026-08-29' },
      { path: '/player-stock-market', label: 'Player Stock Market', emoji: '📈', description: 'Open a past season, buy an XI on stats alone, then roll the years forward', daily: true, addedOn: '2026-07-22' },
      // deleted 2026-08-05 per owner review: he asked for the standalone box
      // game to go and for Squad Deal to stay.
      // { path: '/deal-or-no-deal', label: 'Mystery Box', emoji: '💼', description: 'Bank or gamble against the Banker', isNew: true },
      // deleted 2026-07-08 per owner review: "discard this". Route kept for direct links; uncomment to revive.
      // { path: '/pack-battle', label: 'Pack Battle', emoji: '🃏', description: 'Call higher or lower before each card flips. One miss busts the pack', daily: true, isNew: true },
    ],
  },
  {
    title: 'Pro Football',
    emoji: '🏈',
    games: [
      { path: '/perfect-season-nfl', label: '17-0 NFL Perfect Season', emoji: '🏆', description: 'Draft an offense across eras, run the table', addedOn: '2026-07-01' },
      { path: '/front-office', label: 'NFL Front Office', emoji: '🏢', description: 'Full GM sim with real rosters: cap, trades, drafts, dynasties', addedOn: '2026-08-11', featured: true },
      { path: '/nfl-my-career', label: 'NFL My Career', emoji: '🌟', description: 'Draft night to Canton. 8 positions, 100+ crossroads, and a very tempting envelope', addedOn: '2026-08-11', featured: true },
      { path: '/two-minute-drive', label: 'Two-Minute Drive', emoji: '🏈', description: 'Test your play calling and clock management in four drills or a three-drive playoff', addedOn: '2026-11-27' },
      { path: '/football-grid', label: 'NFL Grid', emoji: '🏈', description: '3×3 grid puzzle with rarity scores', daily: true, addedOn: '2026-03-08' },
      // retired 2026-07-08 per owner review: "too easy and boring... unless ur going to add to it, discard it". Route kept for direct links; uncomment to revive.
      // { path: '/football-timeline', label: 'Timeline', emoji: '📅', description: 'Order players by draft year', daily: true },
      // deleted 2026-08-05 per owner review: "Draft guessed is boring and I say delete it."
      // { path: '/football-draft', label: 'Draft Guesser', emoji: '🎰', description: 'Guess the draft round', daily: true },
      { path: '/nfl-career', label: 'NFL Career Path', emoji: '🏈', description: 'Guess the NFL player from clues', daily: true, addedOn: '2026-02-09' },
      { path: '/nfl-higher-lower', label: 'NFL Higher or Lower', emoji: '📊', description: 'Which star scored more career touchdowns?', daily: true, addedOn: '2026-03-08' },
      { path: '/nfl-connections', label: 'NFL Connections', emoji: '🧩', description: 'Group 20 players into four hidden connections', daily: true, addedOn: '2026-03-08' },
      { path: '/nfl-connect-4', label: 'NFL Connect 4', emoji: '🏈', description: 'Football trivia meets Connect 4', addedOn: '2026-02-10' },
      { path: '/missing-eleven', label: 'Missing Eleven', emoji: '🕵️', description: 'Name the missing starter from a famous Super Bowl offense', daily: true, addedOn: '2026-07-22' },
      // retired 2026-07-08 per owner review: "like 40 teams to choose from... get rid of this game". Route kept for direct links; uncomment to revive.
      // { path: '/guess-nfl-team', label: 'Guess The Team', emoji: '🏈', description: 'Identify the NFL franchise', daily: true, isNew: true },
      { path: '/conquest', label: 'NFL Conquest', emoji: '🗺️', description: 'The imperialism map: winners annex whole empires until one team rules America', daily: true, addedOn: '2026-03-14' },
      { path: '/nfl-gauntlet-draft', label: 'Gauntlet Draft: NFL', emoji: '⚔️', description: 'Pick your offense five cards at a time, then survive a five round cup', daily: true, addedOn: '2026-09-10' },
    ],
  },
  {
    // 2026-07-08: College Football + College Basketball merged into one
    // College Sports tab per owner review ("just put the two together").
    title: 'College Sports',
    emoji: '🎓',
    games: [
      { path: '/college-grid', label: 'College Grid', emoji: '🎓', description: 'College football 3×3 grid puzzle', daily: true, addedOn: '2026-03-08' },
      { path: '/guess-the-college', label: 'Guess The College', emoji: '🏫', description: 'Guess the D1 school from clues', daily: true, addedOn: '2026-03-08' },
      { path: '/guess-cbb-team', label: 'Guess The CBB Program', emoji: '🏀', description: 'Guess the college basketball program', daily: true, addedOn: '2026-03-09' },
      { path: '/cbb-grid', label: 'College Basketball Grid', emoji: '🔲', description: 'Fill the 3×3 with players who match the school and the achievement', daily: true, addedOn: '2026-07-03' },
      { path: '/cfb-higher-lower', label: 'CFB Higher or Lower', emoji: '📊', description: 'Which QB threw for more college yards?', daily: true, addedOn: '2026-03-08' },
      { path: '/cfb-dynasty', label: 'CFB Dynasty', emoji: '🏟️', description: 'Build a program with NIL recruiting, the transfer portal and the expanded Playoff', addedOn: '2026-08-11', featured: true },
      { path: '/cbb-dynasty', label: 'CBB Dynasty', emoji: '🏀', description: 'College hoops sim: one-and-dones, conference tournaments, 32-team March, Cinderella', addedOn: '2026-08-11', featured: true },
    ],
  },
  {
    title: 'Pro Basketball',
    emoji: '🏀',
    games: [
      { path: '/buzzer-beater', label: 'Buzzer Beater', emoji: '🏀', description: 'Pick the arc, beat the hand, drop ten jump shots', daily: true, addedOn: '2026-09-04' },
      { path: '/perfect-season-nba', label: '82-0 NBA Perfect Season', emoji: '🏆', description: 'Spin team seasons, draft a six man rotation', addedOn: '2026-07-01' },
      { path: '/stat-detective', label: 'Stat Detective', emoji: '🔎', description: 'Name the player behind the mystery stat line', addedOn: '2026-07-02' },
      { path: '/nba-stat-line', label: 'NBA Stat Line', emoji: '📊', description: 'Blend five real seasons into a target per 36 line', daily: true, addedOn: '2026-08-29' },
      { path: '/nba-starting-5', label: 'NBA Starting 5', emoji: '🏀', description: 'Build a lineup with stat challenges', addedOn: '2026-02-09' },
      { path: '/nba-connect-4', label: 'NBA Connect 4', emoji: '🏀', description: 'NBA trivia meets Connect 4', addedOn: '2026-02-10' },
      { path: '/nba-chain', label: 'NBA Chain', emoji: '🔗', description: 'Build a chain of connected players', addedOn: '2026-02-10' },
      { path: '/nba-higher-lower', label: 'NBA Higher or Lower', emoji: '📊', description: 'Which legend scored more career points?', daily: true, addedOn: '2026-03-08' },
      { path: '/nba-grid', label: 'NBA Franchise Grid', emoji: '🔲', description: 'Fill the 3×3 with players who match both teams', daily: true, addedOn: '2026-07-03' },
      { path: '/nba-connections', label: 'NBA Connections', emoji: '🧩', description: 'Group 20 players into four hidden connections', daily: true, addedOn: '2026-03-08' },
      { path: '/nba-career', label: 'NBA Career Path', emoji: '📜', description: 'Guess the NBA player from progressive clues', daily: true, addedOn: '2026-03-08' },
      { path: '/missing-five', label: 'Missing Five', emoji: '🕵️', description: 'Name the missing starter from a famous real lineup', daily: true, addedOn: '2026-07-22' },
      { path: '/perfect-lineup-nba', label: 'Perfect Lineup: NBA', emoji: '🏀', description: 'Build a starting 5 under random team & era constraints, then simulate', daily: true, addedOn: '2026-06-14' },
      { path: '/conquest-nba', label: 'NBA Conquest', emoji: '🗺️', description: 'Imperialism mode: winners annex whole empires until one team rules the map', daily: true, addedOn: '2026-03-14' },
      { path: '/nba-front-office', label: 'NBA Front Office', emoji: '🏢', description: 'Full GM sim: cap, trades, the play-in, best-of-7 wars, dynasties', addedOn: '2026-08-11', featured: true },
      { path: '/closing-time', label: 'Closing Time', emoji: '🏀', description: 'Coach three basketball fourth quarters. Call plays, trap the ball and manage the shot clock', addedOn: '2026-11-27' },
      { path: '/nba-my-career', label: 'NBA My Career', emoji: '🌟', description: 'Draft night to the rafters. 5 positions, 100+ crossroads, and one very tempting phone call', addedOn: '2026-08-11', featured: true },
      { path: '/nba-gauntlet-draft', label: 'Gauntlet Draft: NBA', emoji: '⚔️', description: 'Pick your five, five cards at a time, then survive a five round cup', daily: true, addedOn: '2026-09-10' },
    ],
  },
  {
    title: 'Baseball',
    emoji: '⚾',
    games: [
      { path: '/perfect-season-mlb', label: '162-0 MLB Perfect Season', emoji: '🏆', description: 'Spin, draft across eras, chase 116 wins', addedOn: '2026-07-01' },
      { path: '/baseball-career', label: 'MLB Career Path', emoji: '⚾', description: 'Guess the baseball player', daily: true, addedOn: '2026-03-08' },
      { path: '/mlb-higher-lower', label: 'MLB Higher or Lower', emoji: '📊', description: 'Which legend hit more career home runs?', daily: true, addedOn: '2026-03-08' },
      { path: '/mlb-grid', label: 'MLB Franchise Grid', emoji: '🔲', description: 'Fill the 3×3 with legends who match both teams', daily: true, addedOn: '2026-07-03' },
      { path: '/mlb-connect-4', label: 'MLB Connect 4', emoji: '⚾', description: 'Baseball trivia meets Connect 4', addedOn: '2026-02-10' },
      { path: '/mlb-gauntlet-draft', label: 'Gauntlet Draft: MLB', emoji: '⚾', description: 'Fill the lineup card five cards at a time, then survive October', daily: true, addedOn: '2026-09-11' },
      { path: '/conquest-mlb', label: 'MLB Conquest', emoji: '🗺️', description: 'Imperialism at the ballpark: winners annex whole empires, two invaders start landless', daily: true, addedOn: '2026-08-11' },
      { path: '/mlb-my-career', label: 'MLB My Career', emoji: '🌟', description: 'Draft day to Cooperstown. 11 positions, 100+ crossroads, and a camera in center field', addedOn: '2026-08-11', featured: true },
      { path: '/mlb-front-office', label: 'MLB Front Office', emoji: '🏢', description: 'Full GM sim with real 2026 rosters: the tax line, trades, October, dynasties', addedOn: '2026-08-11', featured: true },
      { path: '/missing-nine', label: 'Missing Nine', emoji: '🕵️', description: 'Name the missing starter from a famous World Series batting order', daily: true, addedOn: '2026-07-22' },
      { path: '/baseball-connections', label: 'MLB Connections', emoji: '⚾', description: 'Group baseball players', daily: true, addedOn: '2026-03-08' },
    ],
  },
  {
    title: 'Hockey',
    emoji: '🏒',
    games: [
      { path: '/perfect-season-nhl', label: '82-0 NHL Perfect Season', emoji: '🏆', description: 'Spin franchises and eras, chase 82-0', addedOn: '2026-07-01' },
      { path: '/puck-detective', label: 'Puck Detective', emoji: '🏒', description: 'Guess the mystery NHL player with attribute clues', daily: true, addedOn: '2026-07-03' },
      { path: '/hockey-grid', label: 'NHL Franchise Grid', emoji: '🥅', description: '3x3 grid with NHL franchises and career milestones', daily: true, addedOn: '2026-07-03' },
      { path: '/hockey-career', label: 'NHL Career Path', emoji: '🏒', description: 'Guess the hockey player', daily: true, addedOn: '2026-03-08' },
      { path: '/hockey-higher-lower', label: 'NHL Higher or Lower', emoji: '🏒', description: 'Compare career points', daily: true, addedOn: '2026-03-08' },
      { path: '/nhl-connections', label: 'NHL Connections', emoji: '🧩', description: 'Group 20 players into four hidden connections', daily: true, addedOn: '2026-03-08' },
      { path: '/conquest-nhl', label: 'NHL Conquest', emoji: '🗺️', description: 'Imperialism on ice: winners annex whole empires, five invaders start landless', daily: true, addedOn: '2026-08-11' },
      { path: '/nhl-my-career', label: 'NHL My Career', emoji: '🌟', description: 'Draft day to the rafters. 5 positions, 100+ crossroads, and an envelope on the bench', addedOn: '2026-08-11', featured: true },
      { path: '/nhl-front-office', label: 'NHL Front Office', emoji: '🏢', description: 'Full GM sim with real 2026-27 rosters: hard cap, OT points, the bracket, the Cup', addedOn: '2026-08-11', featured: true },
      { path: '/nhl-connect-4', label: 'NHL Connect 4', emoji: '🏒', description: 'Hockey trivia meets Connect 4', addedOn: '2026-02-10' },
      { path: '/perfect-lineup-nhl', label: 'Perfect Lineup: NHL', emoji: '🏒', description: 'Build a dream line under random team & era constraints, then simulate', daily: true, addedOn: '2026-06-14' },
      { path: '/nhl-gauntlet-draft', label: 'Gauntlet Draft: NHL', emoji: '🏒', description: 'Draft two lines, two pairs and a goalie five cards at a time, then survive the playoffs', daily: true, addedOn: '2026-10-01' },
    ],
  },
  {
    title: 'Formula 1',
    emoji: '🏎️',
    games: [
      { path: '/f1-driver', label: 'Guess The F1 Driver', emoji: '🏎️', description: 'Guess the mystery F1 driver from clues', daily: true, addedOn: '2026-03-09' },
      { path: '/f1-higher-lower', label: 'F1 Higher or Lower', emoji: '📊', description: 'Which driver won more Grands Prix?', daily: true, addedOn: '2026-03-08' },
      { path: '/f1-constructor', label: 'Guess The Constructor', emoji: '🏗️', description: 'Guess the mystery F1 team from clues', daily: true, addedOn: '2026-03-09' },
      { path: '/perfect-lineup-f1', label: 'Perfect Lineup: F1', emoji: '🏎️', description: 'Build a 5-driver dream squad under random team/era/country constraints', daily: true, addedOn: '2026-06-14' },
    ],
  },
  {
    title: 'Tennis',
    emoji: '🎾',
    games: [
      { path: '/guess-tennis-player', label: 'Guess The Player', emoji: '🎾', description: 'Guess the mystery tennis player from clues', daily: true, addedOn: '2026-03-09' },
      { path: '/tennis-chain', label: 'Tennis Chain', emoji: '🔗', description: 'Build a chain of Grand Slam defeats', addedOn: '2026-03-09' },
      { path: '/tennis-higher-lower', label: 'Tennis Higher or Lower', emoji: '📊', description: 'Which legend won more Grand Slam titles?', daily: true, addedOn: '2026-03-08' },
    ],
  },
  {
    title: 'Golf',
    emoji: '🏌️',
    games: [
      { path: '/guess-the-golfer', label: 'Guess The Golfer', emoji: '⛳', description: 'A mystery major champion, six clues, fewer is better', daily: true, addedOn: '2026-08-04' },
      { path: '/golf-higher-lower', label: 'Golf Higher or Lower', emoji: '📊', description: 'Which legend won more majors?', daily: true, addedOn: '2026-03-08' },
    ],
  },
  {
    title: 'Aussie Rules',
    emoji: '🏉',
    games: [
      { path: '/aussie-rules-manager', label: 'Aussie Rules Manager', emoji: '🏉', description: 'Run one of the 18 AFL clubs through 23 rounds, the finals and a draft into next season', addedOn: '2026-10-01' },
      { path: '/afl-higher-lower', label: 'AFL Higher or Lower', emoji: '📊', description: 'Which legend kicked more career goals?', daily: true, addedOn: '2026-03-08' },
    ],
  },
  {
    title: 'Rugby League',
    emoji: '🏉',
    games: [
      { path: '/nrl-team-manager', label: 'NRL Team Manager', emoji: '🏉', description: 'Manage an NRL club across seasons of Australian rugby league. Pick your starting 13, recruit players and stay under the salary cap', addedOn: '2026-11-11', featured: true },
    ],
  },
  {
    title: 'NASCAR',
    emoji: '🏁',
    games: [
      { path: '/guess-nascar-driver', label: 'Guess The Driver', emoji: '🏁', description: 'Guess the mystery NASCAR driver from clues', daily: true, addedOn: '2026-03-09' },
      { path: '/nascar-chain', label: 'NASCAR Chain', emoji: '🔗', description: 'Build a chain of Cup champions', addedOn: '2026-03-09' },
    ],
  },
  {
    title: 'Combat Sports',
    emoji: '🥊',
    games: [
      { path: '/cage-clash', label: 'Cage Clash', emoji: '🥋', description: 'Pixel MMA action. Strike, clinch, take down and fight for a submission.', addedOn: '2026-10-06' },
      { path: '/fight-career', label: 'Fight Career', emoji: '👊', description: 'Turn pro, pick your fights and climb to a world title. The damage never heals.', addedOn: '2026-09-16' },
      { path: '/fight-promoter', label: 'Fight Promoter', emoji: '🎟️', description: 'Run an MMA or boxing promotion. Sign fighters, build cards and crown champions.', addedOn: '2026-09-16' },
      { path: '/fight-gym', label: 'Fight Gym', emoji: '🥊', description: 'Sign fighters, pick their nights, take your cut, and decide when a man is finished.', addedOn: '2026-09-16' },
      { path: '/ufc', label: 'UFC Guesser', emoji: '🥊', description: 'Guess the UFC fighter', addedOn: '2026-02-10' },
      { path: '/ufc-chain', label: 'Combat Chain', emoji: '🔗', description: 'Build a chain of fighters who beat each other', addedOn: '2026-03-09' },
    ],
  },
  {
    title: 'World & Olympic Games',
    emoji: '🌍',
    games: [
      { path: '/career-hub', label: 'Career Hub', emoji: '🏆', description: 'My Career and Manager across sports. Choose a role, build skills and play full seasons', addedOn: '2026-12-16' },
      { path: '/rank-em', label: "Rank 'Em", emoji: '📊', description: 'Put five players in order by a career stat, most to fewest', daily: true, addedOn: '2026-08-04' },
      { path: '/teammates', label: 'Teammates or Not?', emoji: '🤝', description: 'Were they ever teammates?', addedOn: '2026-03-08' },
      { path: '/olympics', label: 'The Medal Games', emoji: '🏅', description: 'Guess the mystery athlete from clues', daily: true, addedOn: '2026-03-08' },
      { path: '/guess-the-year', label: 'Guess The Year', emoji: '📅', description: 'What year did these happen?', daily: true, addedOn: '2026-03-09' },
      { path: '/guess-the-nation', label: 'Guess The Nation', emoji: '🌍', description: 'Identify the mystery sporting nation', daily: true, addedOn: '2026-03-09' },
      { path: '/hof-or-bust', label: 'Hall of Fame or Bust?', emoji: '🏆', description: 'Is this player a legend or a letdown?', daily: true, addedOn: '2026-04-10' },
      { path: '/champ-or-not', label: 'Champ or Not', emoji: '🏆', description: 'Ten title claims, true or false. Spot the fakes', daily: true, addedOn: '2026-08-21' },
      { path: '/whod-they-beat', label: "Who'd They Beat?", emoji: '🥈', description: 'The champ is given. Name the team they beat in the finals', daily: true, addedOn: '2026-08-21' },
      { path: '/silverware-sort', label: 'Silverware Sort', emoji: '🥇', description: 'Stack five teams in order by real title counts', daily: true, addedOn: '2026-08-21' },
      { path: '/hall-of-champions', label: 'Hall of Champions', emoji: '🏛️', description: 'Idle museum: buy real championships, fill ten wings, earn while you are away', addedOn: '2026-08-21' },
      { path: '/idle-arena', label: 'Idle Arena', emoji: '👆', description: 'Tap to score, sign a squad that scores for you, lift trophies, earn while you are away', addedOn: '2026-08-25' },
      { path: '/face-off', label: 'Face Off', emoji: '⚡', description: 'Two names, one stat, ten seconds. Beat the rival across ten sports', daily: true, addedOn: '2026-08-25' },
      { path: '/score-predictor', label: 'Score Predictor', emoji: '📊', description: 'Predict the final score of famous matches', daily: true, addedOn: '2026-04-10' },
      // moved from the retired Game Shows tab 2026-07-08 (owner: game-show games belong with their sport; these two span all sports)
      { path: '/list-quiz', label: 'Name Them All', emoji: '📝', description: 'How many champions can you name?', addedOn: '2026-07-01' },
      { path: '/minefield', label: 'Minefield', emoji: '💣', description: 'Click everyone who belongs. Some tiles explode', daily: true, addedOn: '2026-07-10' },
      { path: '/sports-millionaire', label: 'Sports Millionaire', emoji: '💰', description: 'Climb a 15-question money ladder with lifelines', daily: true, addedOn: '2026-07-06' },
      { path: '/quiz-board', label: 'Sports Quiz Board', emoji: '🎓', description: 'Five categories, $200 to $1000. Wrong answers cost you', daily: true, addedOn: '2026-07-21' },
      { path: '/ball-iq', label: 'Ball Knowledge IQ', emoji: '🧠', description: 'Twelve questions, getting harder. Do you actually know ball?', daily: true, addedOn: '2026-07-21' },
      { path: '/emoji-guess', label: 'Emoji Guess', emoji: '🤔', description: 'Five football riddles told entirely in emoji', daily: true, addedOn: '2026-07-21' },
      { path: '/mystery-box', label: 'Mystery Box', emoji: '📦', description: 'Open 15 packs, keep or bin, build the best XI your luck allows', daily: true, addedOn: '2026-07-21' },
    ],
  },
  // Game Shows category removed 2026-07-08 per owner review, its games now
  // live inside their sports (Squad Deal + the retired box game → Soccer,
  // Name Them All + Sports Millionaire → World & Olympic Games).
];

/**
 * The categories with these exact titles, in registry order.
 *
 * Round 268. Use this rather than filtering CATEGORIES by a string literal of
 * your own: the parameter is typed, so a title that does not exist will not
 * compile, which is the entire failure the College Games Hub shipped on. It
 * also never returns an empty array silently for a title that IS real, because
 * a real title always has its category.
 */
export function categoriesByTitle(...titles: CategoryTitle[]): GameCategory[] {
  return CATEGORIES.filter(c => titles.includes(c.title));
}

export const VISIBLE_CATEGORIES = CATEGORIES.filter(c => c.games.length > 0);
export const ALL_GAMES = CATEGORIES.flatMap(c => c.games);
/** The deep sims showcased at the top of the home page, in display order. */
export const FEATURED_GAMES = ALL_GAMES.filter(g => g.featured);
export const TOTAL_GAMES = ALL_GAMES.length;
export const GAME_COUNT_LABEL = `${Math.floor(TOTAL_GAMES / 10) * 10}+`;
