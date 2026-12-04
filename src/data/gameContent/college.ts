import type { GameContentMap } from './types';

// College sports game guides. Casual human tone, no em dashes anywhere.
export const COLLEGE_CONTENT: GameContentMap = {
  '/cbb-grid': {
    intro: [
      "The College Basketball Grid is a daily 3x3 puzzle about who suited up where. Rows are programs like Kentucky, Kansas or Indiana. Columns are career achievements: 1,500 career points, 700 rebounds, 350 assists, 120 games, a position, or an era. Each of the nine cells needs one player who satisfies both.",
      "It is built on nearly 40,000 college careers across 407 programs, and every crossing on the board has at least ten real answers behind it, so no cell is a dead end. That floor is checked against the live data rather than assumed.",
      "One grid a day, the same for everyone, nine guesses. A fresh board arrives at midnight Eastern, and unlimited mode deals a new one whenever you want another.",
    ],
    headings: {
      howToPlay: "How to play College Basketball Grid, a free daily hoops puzzle",
      rules: "College Basketball Grid rules for rows, columns and guesses",
      example: "College Basketball Grid walkthrough: Calbert Cheaney fills Indiana",
      tips: "College Basketball Grid tips for scanning columns and guesses",
      faq: "College Basketball Grid FAQ: schools, achievements and daily resets",
    },
    howToPlaySections: [
      {
        heading: "Tapping a cell to see its requirements",
        items: [
          "Tap an empty cell. The game names both requirements, like Kentucky plus 1,500+ Career Points.",
        ],
      },
      {
        heading: "Typing a name from the suggestion list",
        items: [
          "Type a player name. Suggestions appear after a couple of letters, drawn from the same career database the answers are checked against.",
        ],
      },
      {
        heading: "What a correct or wrong pick does",
        items: [
          "Correct picks lock the cell green. Wrong picks flash red and cost a guess.",
        ],
      },
      {
        heading: "Spending each player once on the board",
        items: [
          "Each player can only be used once on the board, so a name that fits two cells has to be spent on one.",
        ],
      },
      {
        heading: "Filling all nine cells before guesses run out",
        items: [
          "Fill all nine cells or run out of guesses, then share your emoji grid.",
        ],
      },
    ],
    ruleSections: [
      {
        heading: "Nine guesses to fill the nine cells",
        items: [
          "Nine guesses to fill nine cells. A wrong guess costs a guess and leaves the cell empty.",
        ],
      },
      {
        heading: "Matching both the row and the column",
        items: [
          "A cell only accepts a player who satisfies its row and its column at the same time.",
        ],
      },
      {
        heading: "Rows are schools and columns are achievements",
        items: [
          "Rows are always schools. Columns are always achievements, never a second school.",
        ],
      },
      {
        heading: "Using each name once per board",
        items: [
          "Every name can be used once per board.",
        ],
      },
      {
        heading: "The shared daily grid and unlimited mode",
        items: [
          "Daily is the same grid for everybody and saves your progress. Unlimited generates a new grid on demand.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Calbert Cheaney opens Indiana and 1500 points",
        paragraphs: [
          "Say the rows are Indiana, Kentucky and Kansas, and the columns are 1,500+ Career Points, 700+ Career Rebounds and Played in the 1990s. You open on Indiana plus 1,500+ Career Points and type Calbert Cheaney, who scored 2,613 for the Hoosiers between 1989 and 1993. Green.",
        ],
      },
      {
        heading: "Choosing between two cells Cheaney could fill",
        paragraphs: [
          "Cheaney also grabbed 710 rebounds, so he would have fitted the middle column too, but each name is spent once, so you have to choose. That is the whole tension of the board: your best answer usually solves more than one cell.",
        ],
      },
      {
        heading: "Saving the tightest crossings for last",
        paragraphs: [
          "The 1990s column is the friendliest on the grid, because it takes anyone whose career touched the decade at all. Save the tight crossings, like a rebounding total at a guard heavy program, for while you still have guesses in hand.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Starting with the widest open column",
        items: [
          "Start with the column that fits the most people. Games played and the era columns are far wider than the scoring and rebounding ones.",
        ],
      },
      {
        heading: "Matching player archetype to the column",
        items: [
          "Big men solve rebound cells and guards solve assist cells. Match the archetype to the column before you reach for a famous name.",
        ],
        subsections: [
          {
            heading: "Why four year players beat one and dones",
            items: [
              "A four year player beats a one and done here. The columns are career totals, so somebody who stayed will clear them and a freshman phenomenon usually will not.",
            ],
          },
        ],
      },
      {
        heading: "Spending a shared name on the harder cell",
        items: [
          "If a name fits two cells, spend it on the harder one. The easy cell will have another answer.",
        ],
      },
      {
        heading: "Filling in what you already know first",
        items: [
          "Nine guesses for nine cells means there is no budget for guessing. Fill what you know first.",
        ],
      },
    ],
    faqs: [
      {
        q: "Why are the columns achievements instead of a second school?",
        a: "Because the data says a school against school board would not work. Professional players change franchises constantly, which is what makes the NBA and NHL grids possible. College players mostly attend one school: among the thirty best represented programs, only 36 pairs share three or more players, and the best pair in the whole set is Utah with Utah State at eight. A school by school college grid would be mostly cells nobody could answer, so this board crosses schools with achievements instead, where the thinnest crossing still holds ten players.",
      },
      {
        q: "Which schools can appear?",
        a: "Only programs where every single achievement column has at least ten qualifying players, which works out at 106 of the 407 programs in the data. That list is recomputed from the database rather than kept by hand, so a program that grows into eligibility is included automatically and nothing goes stale.",
      },
      {
        q: "How far back does the player pool go?",
        a: "It covers careers across the modern era of college basketball, which is why the era columns exist. Some columns depend on statistics that were not tracked in the earliest years, so the achievements used here are the ones the records support for everybody.",
      },
      {
        q: "Does a transfer count for both schools?",
        a: "Yes. Roughly a quarter of the players in the pool suited up for more than one program, and each of those schools counts, which is what makes a transfer a useful answer when a crossing looks thin.",
      },
      {
        q: "Is it the same grid for everyone?",
        a: "In daily mode, yes. The board is generated from the date, so every player gets the same nine cells and your progress is saved if you leave and come back. Unlimited mode deals a random board whenever you want one and does not save.",
      },
    ],
  },
  '/college-grid': {
    intro: [
      "Draft Windows gives you nine guesses for nine squares. Each answer needs the school, a career position and its best recorded NFL draft pick within the range shown. Classic has its own grid of schools, positions, Heisman winners and draft clues.",
      "If you came looking for a college football grid, this is that idea built on where players went to school. Every answer is checked against our own records: NFL draft picks back to 1936, NFL careers from 1970 on, and every Heisman winner since 1935. The columns run from Quarterback and Defensive Back to Heisman Winner, First Round Pick and Top 5 Pick.",
      "Both boards change at midnight Eastern. Classic keeps 15 guesses and its Scouting Challenge. Your progress and rarity stay separate in each mode.",
    ],
    headings: {
      howToPlay: "How to play College Grid, a free daily football guessing game",
      rules: "College Grid rules for positions, Heisman and draft picks",
      example: "College Grid walkthrough: Derrick Henry solves Alabama",
      tips: "College Grid tips for rarity scores and thin columns",
      faq: "College Grid FAQ: guesses, rarity and repeat players",
    },
    howToPlaySections: [
      {
        heading: "Reading the full clue",
        items: [
          "Tap an empty square to see the full clue. For LSU plus Quarterback plus picks 1 to 10, find a quarterback with LSU on his record and a best overall NFL draft pick from 1 through 10.",
        ],
      },
      {
        heading: "Picking a name from the record backed list",
        items: [
          "Start typing a name and pick him from the list. The list only offers players in our records, and when two players share a name it adds his school or his years so you get the right guy.",
        ],
      },
      {
        heading: "What a green or red pick means",
        items: [
          "A pick that fits locks in green with a rarity percentage. A pick the records say doesn't fit flashes red and costs a guess.",
          "After the last guess, open Review missed cells to see verified examples for any open spots.",
        ],
      },
      {
        heading: "When the records cannot settle a pick",
        items: [
          "If the records can't settle it either way, nothing is charged. You see what they do have on him, and you can try someone else.",
        ],
      },
      {
        heading: "Filling all nine cells for a Rarity Score",
        items: [
          "Fill all 9 cells or run out of guesses, then share your Rarity Score and emoji grid.",
        ],
        subsections: [
          {
            heading: "A new grid every midnight Eastern",
            items: [
              "Come back tomorrow. A new grid arrives at midnight Eastern.",
            ],
          },
        ],
      },
    ],
    ruleSections: [
      {
        heading: "The guess limit for each mode",
        items: [
          "Draft Windows gives you nine guesses for nine cells. Classic gives you 15. Correct answers use a guess too.",
        ],
      },
      {
        heading: "Matching the row and the column at once",
        items: [
          "A cell only takes a player who matches its row and its column at the same time.",
        ],
      },
      {
        heading: "When a guess costs you nothing",
        items: [
          "A verified answer uses one guess whether it fits or misses. A pick the records cannot settle is free.",
        ],
      },
      {
        heading: "Spending each player once per grid",
        items: [
          "Each player goes on the board once. Pick someone who's already on your grid and you just get a reminder.",
        ],
      },
      {
        heading: "Rows for schools and columns for positions",
        items: [
          "Rows are schools. Columns are one of eight positions (Quarterback, Running Back, Wide Receiver, Tight End, Offensive Lineman, Defensive Lineman, Linebacker, Defensive Back), Heisman Winner, or a draft column: First Round Pick, Top 10 Pick or Top 5 Pick.",
          "Draft columns go by overall pick number. A player drafted twice counts his best pick, and First Round Pick means that pick came inside that year's first round.",
        ],
        subsections: [
          {
            heading: "Rarity scores from how common your pick was",
            items: [
              "Each correct answer shows a rarity percentage, the share of players who used the same name there. Your Rarity Score averages your correct cells, and lower is better.",
            ],
          },
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Derrick Henry opens Alabama and Heisman Winner",
        paragraphs: [
          "Say the rows are Alabama, Ohio State and LSU, and the columns are Quarterback, Heisman Winner and First Round Pick. You open with Alabama plus Heisman Winner and type Derrick Henry, who won it in 2015. Green, with a rarity percentage next to his name.",
        ],
      },
      {
        heading: "Banking Chase Young and saving Joe Burrow for Ohio State",
        paragraphs: [
          "Ohio State plus First Round Pick has plenty of answers, so you bank Chase Young. For LSU plus Quarterback you skip Joe Burrow, since everybody types him, and go with JaMarcus Russell, the first overall pick in 2007. Burrow still has a job, though: our records have him at Ohio State too, so he fills Ohio State plus Quarterback.",
        ],
      },
      {
        heading: "Jalen Hurts closes out a nine for nine board",
        paragraphs: [
          "Alabama plus Quarterback goes to Jalen Hurts, who the records have at Alabama as well as Oklahoma. Two picks come back red along the way because the records say they don't fit, and those cost a guess each. You close the rest with names you're sure of and finish 9 for 9 with guesses to spare.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Fighting the obvious first instinct",
        items: [
          "Fight the first instinct. The obvious name is the one everyone types, and rarity rewards the road less traveled.",
        ],
      },
      {
        heading: "Heisman Winner as the tightest column",
        items: [
          "Heisman Winner is the tightest column on the board. There's one winner a year, so even the big programs only have a handful.",
        ],
      },
      {
        heading: "Where First Round Pick beats the deeper rounds",
        items: [
          "First Round Pick is usually the roomiest draft column. Top 10 Pick and Top 5 Pick get thin fast.",
        ],
      },
      {
        heading: "Transfers and spending a name on the harder cell",
        items: [
          "Players who changed schools count for every school our records have them at, which can open up a thin cell.",
          "Each player goes on the board once, so if a name fits two cells, spend him on the harder one.",
        ],
      },
    ],
    faqs: [
      {
        q: "What counts in a Draft Windows pick range?",
        a: "Both ends of the overall NFL draft-pick range count. For picks 33 to 75, pick 75 qualifies. Someone drafted twice uses his best recorded overall pick. His school and position must fit the square too.",
      },
      {
        q: "How is this different from the NFL grid?",
        a: "Same 3x3 bones, different angle. The NFL grid asks which team a player suited up for. This one asks where he went to school, crossed with his position, the Heisman or where he went in the draft.",
      },
      {
        q: "Why didn't that guess cost me anything?",
        a: "A guess only costs a turn when our records say no. If they can't settle it, like a player with no position on file, you get a note saying what they do have on him and your guess count stays put. A school we don't have him at is never charged either, because our records of players moving between schools aren't complete.",
      },
      {
        q: "What does the rarity percentage mean?",
        a: "The share of players who answered that cell with the same name. 3 percent means almost nobody thought of your guy. Lower averages make better Rarity Scores.",
      },
      {
        q: "Can I use the same player in more than one cell?",
        a: "No. Each player goes on the board once. Joe Burrow can fill LSU plus Quarterback or Ohio State plus Quarterback, but not both.",
      },
      {
        q: "What counts as a position?",
        a: "The spots the draft, roster and college stat records list him at. Some players are listed at two, and then either one counts: Chase Young fits Ohio State plus Defensive Lineman and Ohio State plus Linebacker. Scott Frost played quarterback at Nebraska and defensive back in the NFL, so he fits Nebraska plus Quarterback and Nebraska plus Defensive Back.",
      },
      {
        q: "Do I need an account?",
        a: "No. A free account is optional and only matters for keeping your stats.",
      },
    ],
  },

  '/guess-the-college': {
    intro: [
      "Somewhere in Division 1 there is one school the game has in mind, and your job is to name it before the clues run out. You start with a single vibe word and end, if it goes badly, at the school colors.",
      "Guess early and look like a savant, or ride to clue 11 and scrape out 100 points.",
    ],
    headings: {
      howToPlay: "How to play Guess The College, a free daily college trivia game",
      rules: "Guess The College rules: clues, points and skips",
      example: "Guess The College walkthrough: an SEC clue leads to LSU",
      tips: "Guess The College tips for reading clues and saving points",
      faq: "Guess The College FAQ: modes, difficulty and daily resets",
    },
    howToPlaySections: [
      {
        heading: "Reading the first vibe word clue",
        items: [
          "Read clue 1, a one word vibe for the mystery school.",
        ],
      },
      {
        heading: "Typing a guess at any time",
        items: [
          "Type a guess anytime. The school name, a nickname, or the mascot all count.",
        ],
      },
      {
        heading: "Where a miss or a skip leads next",
        items: [
          "A wrong guess or a Skip reveals the next clue. There are 11 in all, then the answer.",
        ],
        subsections: [
          {
            heading: "How points drop as the clues stack",
            items: [
              "Points drop as clues stack: 1200 on clue 1, 1000 on clue 2, then 100 less per clue down to 100.",
            ],
          },
        ],
      },
      {
        heading: "Choosing a mode and a difficulty",
        items: [
          "Pick Daily, Unlimited with a streak counter, or Conference mode, and set Easy (Power 4) or Hard (all of Division 1).",
        ],
      },
    ],
    ruleSections: [
      {
        heading: "The fixed order of all eleven clues",
        items: [
          "The 11 clues follow a fixed order, from vibe and region through conference and sports history to the school colors.",
        ],
      },
      {
        heading: "A wrong guess costs the same as a skip",
        items: [
          "A wrong guess costs the same as a skip, one clue. A wrong guess on clue 11 ends the run.",
        ],
      },
      {
        heading: "The daily school and its midnight flip",
        items: [
          "The daily school comes from the Power 4 pool and flips at midnight Eastern.",
        ],
      },
      {
        heading: "Earning streak badges in unlimited mode",
        items: [
          "Unlimited streaks earn badges at 3, 5, and 10 straight.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Working through the SEC clue to LSU",
        paragraphs: [
          "You skip the early clues. Clue 5 says SEC, so you swing on Georgia. Red. Clue 6 is basketball history, skip. Then clue 7 counts four poll era football titles and talks up the 2019 team and it clicks: LSU.",
        ],
      },
      {
        heading: "Five hundred points for a clean save",
        paragraphs: [
          "The card flips: 500 points for solving on clue 7, plus a fun fact about the school. Not the hero guess, but a clean save.",
          "Open the clue-by-clue recap after the result to see which clues you skipped, missed or solved. In that LSU run, Georgia was your first try and LSU was your second. Daily results keep the recap when you reload.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Guessing on a hunch instead of skipping",
        items: [
          "Never skip when you have a hunch. A guess costs the same clue and might just be right.",
        ],
      },
      {
        heading: "The conference clue as the pivot point",
        items: [
          "Clue 5, the conference, is the pivot. Run the whole league in your head before the points drop again.",
        ],
      },
      {
        heading: "Letting school colors settle it at the end",
        items: [
          "Still alive at clue 11? Colors settle it. Crimson and cream is not scarlet and gray.",
        ],
      },
    ],
    faqs: [
      {
        q: "What is the difference between Easy and Hard?",
        a: "Easy sticks to Power 4 schools; Hard opens all of Division 1 for Unlimited and Conference play. The daily always uses Power 4.",
      },
      {
        q: "Does a wrong guess hurt more than skipping?",
        a: "No. Either way you move one clue down the point ladder.",
      },
      {
        q: "When does the daily school change?",
        a: "At midnight Eastern, and everyone gets the same school. Progress is saved in your browser, so you can finish later that day.",
      },
    ],
  },

  '/guess-cbb-team': {
    intro: [
      "One college basketball program is hiding behind six locked clues, and the points shrink with every clue you need. Solve it off the vibe word for 1000, or limp home at the mascot clue for 100.",
      "The pool spans blue bloods like Duke, Kentucky, and Kansas and mid-major regulars like Gonzaga, so do not assume a power conference. Play the shared daily or keep pulling programs in unlimited.",
    ],
    headings: {
      howToPlay: "How to play Guess The CBB Program, a free daily basketball trivia game",
      rules: "Guess The CBB Program rules for clues and points",
      example: "Guess The CBB Program walkthrough: three guesses to Kansas",
      tips: "Guess The CBB Program tips for clues and guessing fast",
      faq: "Guess The CBB Program FAQ: guesses, scoring and daily play",
    },
    howToPlaySections: [
      {
        heading: "Starting with a single vibe word clue",
        items: [
          "Start with clue 1, a single vibe word for the program.",
        ],
      },
      {
        heading: "Typing a guess with autocomplete help",
        items: [
          "Type a guess. Autocomplete pulls from the full program list, and common short names count.",
        ],
      },
      {
        heading: "What each wrong guess unlocks next",
        items: [
          "Every wrong guess unlocks the next clue: region and state, conference, tournament history, championships, then the mascot.",
        ],
        subsections: [
          {
            heading: "Why guessing sooner pays more points",
            items: [
              "Guess sooner for more points, from 1000 on clue 1 down to 100 on clue 6.",
            ],
          },
        ],
      },
      {
        heading: "Choosing Daily Challenge or Unlimited",
        items: [
          "Pick Daily Challenge for the shared puzzle or Unlimited for a random program every time.",
        ],
      },
    ],
    ruleSections: [
      {
        heading: "Six clues worth six different point totals",
        items: [
          "There are 6 clues, worth 1000, 800, 600, 400, 200, and 100 points in order.",
        ],
      },
      {
        heading: "At most six guesses before the game ends",
        items: [
          "Each wrong guess reveals the next clue, so you get at most 6 guesses. A wrong answer on clue 6 ends the game.",
        ],
      },
      {
        heading: "What Give Up does to your score",
        items: [
          "Give Up shows the answer and scores zero.",
        ],
      },
      {
        heading: "The same daily puzzle for everyone",
        items: [
          "A new daily puzzle arrives every day, the same for everyone.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Burning three guesses on the plains",
        paragraphs: [
          "Clue 1 hands you a vibe word that could mean anything, so you fire a guess to open the region clue. It points to the plains. Kansas State feels right. Wrong, and clue 3 says Big 12. Baylor. Wrong again, so you spend one more miss on Texas Tech.",
        ],
      },
      {
        heading: "Four national titles point to Kansas",
        paragraphs: [
          "That unlocks clue 5, championships, and it mentions four national titles. There is the fingerprint: Kansas. Correct on clue 5 banks 200 points, and the mascot clue never gets used.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "No skip button, so every guess must count",
        items: [
          "There is no skip button. A wrong guess is the only key to the next clue, so make every guess a real one.",
        ],
      },
      {
        heading: "Championship counts as a fingerprint clue",
        items: [
          "Championship counts are fingerprints. Few programs share the same number of banners.",
        ],
      },
      {
        heading: "Reciting a league's heavyweights at the conference clue",
        items: [
          "When the conference clue lands, recite that league's heavyweights before you type.",
        ],
      },
    ],
    faqs: [
      {
        q: "How many guesses do I get?",
        a: "Up to 6, one per clue. Guess right at any point and you score whatever that clue is worth.",
      },
      {
        q: "Is the daily the same for everyone?",
        a: "Yes, one shared program per day, so scores compare fairly. Unlimited deals random programs for practice.",
      },
      {
        q: "What kinds of programs show up?",
        a: "Programs with real basketball pedigree, from championship blue bloods to mid-majors with March credentials.",
      },
    ],
  },

  '/cfb-higher-lower': {
    intro: [
      "Two quarterbacks, one question: who threw for more career passing yards in college? Not the NFL, college. That flip is the whole game, because the record books belong to four-year starters in pass-happy systems, not the legends you watched on Sundays.",
      "Tom Brady left Michigan with 4,773 yards. Case Keenum left Houston with 19,217, the record. Every pair is a little logic puzzle about eras, offenses, and who actually held the job.",
    ],
    headings: {
      howToPlay: "How to play CFB Higher or Lower, a free college football trivia game",
      rules: "CFB Higher or Lower rules for rounds, streaks and ties",
      example: "CFB Higher or Lower walkthrough: Case Keenum tops Tom Brady",
      tips: "CFB Higher or Lower tips for spotting the real passing leader",
      faq: "CFB Higher or Lower FAQ: streaks, ties and daily pairs",
    },
    howToPlaySections: [
      {
        heading: "Reading each quarterback pair",
        items: [
          "Look at the two quarterbacks, their schools, and the years they played.",
        ],
      },
      {
        heading: "Tapping the higher passing total",
        items: [
          "Tap the one you think threw for more career college passing yards.",
        ],
      },
      {
        heading: "Seeing both totals before the next pair",
        items: [
          "Both totals flash for a couple of seconds, then the next pair loads.",
        ],
        subsections: [
          {
            heading: "Protecting a streak across ten rounds",
            items: [
              "Play all 10 rounds and protect your streak for bonus points.",
            ],
          },
        ],
      },
      {
        heading: "Daily pairs versus Unlimited and Hard mode",
        items: [
          "Daily gives everyone the same 10 pairs. Unlimited deals random pairs; its Hard toggle picks close-gap pairs.",
        ],
      },
    ],
    ruleSections: [
      {
        heading: "Confidence challenge: eight matchups and two boosts",
        items: [
          "Compare FBS career passing yards from the checked quarterback pool. Each total and final season agrees with the NCAA record book.",
          "Save the two boosts for matchups you know. A regular pick earns 10 or 0. A boost earns 20 for a correct pick or costs 10 for a miss. Equal totals earn 10 for either side and return the boost.",
          "The unranked challenge saves in your browser after each choice. On a rematch, each player faces a different opponent from the previous deal.",
        ],
      },
      {
        heading: "Ten points for every correct round",
        items: [
          "10 rounds, 10 points per correct answer.",
        ],
      },
      {
        heading: "How the streak bonus keeps growing",
        items: [
          "Streaks pay a growing bonus: the second straight correct adds 5 extra, the third 10, the fourth 15, and so on. A miss resets the ladder.",
        ],
      },
      {
        heading: "A perfect run scores the max",
        items: [
          "A perfect 10 for 10 scores 325, the max.",
        ],
      },
      {
        heading: "Ties always count as correct",
        items: [
          "Ties count as correct no matter which side you pick.",
        ],
      },
      {
        heading: "The daily set and where Hard mode lives",
        items: [
          "The daily set flips at midnight Eastern. Hard mode lives in Unlimited only.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Refusing the Tom Brady bait for Case Keenum",
        paragraphs: [
          "Round 1 pairs Tom Brady with Case Keenum and you refuse the bait: 19,217 buries 4,773. The next three land too, worth 15, 20, and 25 as the streak grows.",
        ],
      },
      {
        heading: "A coin flip miss resets the ladder",
        paragraphs: [
          "Round 5 is two system guys you cannot separate, and the coin flip misses. Ladder reset. You grind out four of the last five and finish 8 of 10 for 140 points.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Career length beats fame every time",
        items: [
          "Length of career beats fame. A four-year starter in an air raid out-throws a two-year phenom nearly every time.",
        ],
      },
      {
        heading: "Checking the years before you tap",
        items: [
          "Check the years. Passing totals ballooned through the 2000s and 2010s, so an older great can trail a modern system guy.",
        ],
      },
      {
        heading: "Why NFL fame is a trap here",
        items: [
          "NFL resumes are traps. Plenty of famous pros sat early, split snaps, or ran the ball in college.",
        ],
      },
    ],
    faqs: [
      {
        q: "What happens on a tie?",
        a: "You get credit either way, whichever side you picked.",
      },
      {
        q: "How does the streak bonus work?",
        a: "Each correct answer is 10 points. Consecutive correct answers add a bonus that grows by 5 each step, so one long run beats scattered singles. A perfect game hits 325.",
      },
      {
        q: "Are the passing yard totals real?",
        a: "Yes, career college passing yards under the official NCAA counting convention, which is why some famous names look small.",
      },
    ],
  },

  '/cfb-dynasty': {
    intro: [
      "CFB Dynasty hands you a real college football program and an open-ended job: win now, recruit forever, stack championships. The 44 schools are real. The players are not: every athlete is a generated recruit with a class year, so rosters age and churn.",
      "Finish the regular season, compete for a conference title and make the Playoff. The national field grows from 12 teams in 2026 to 24 in 2027. Then recruit through the high school board and the transfer portal.",
    ],
    headings: {
      howToPlay: "How to play CFB Dynasty, a free college football GM sim",
      rules: "CFB Dynasty rules for the Playoff, NIL and recruiting",
      example: "CFB Dynasty walkthrough: Boise State chases a title run",
      tips: "CFB Dynasty tips for the portal and the recruiting board",
      faq: "CFB Dynasty FAQ: saves, real players and Group of Five teams",
    },
    howToPlaySections: [
      {
        heading: "Picking a program by its prestige rating",
        items: [
          "Pick a program. Its prestige rating drives your talent pipeline and NIL budget.",
        ],
      },
      {
        heading: "Playing one week of the season at a time",
        items: [
          "Play one week at a time: 12 games, all set before kickoff and never the same opponent twice. Weeks 1 to 4 are out of conference, weeks 5 to 11 are conference play with a non-conference date or two mixed in, and week 12 is rivalry week. Notre Dame and the Group of Five schools have no conference games.",
          "After weeks 3, 6, 9 and 12, players can improve toward their potential or lose a rating point if form dips. Check the latest results or Roster for rating changes. The new ratings count from the next game, including the Playoff.",
          "Use Played week to reopen a score and any recorded rating changes from this regular season.",
          "Week 12 is rivalry week, and every program plays its rival, even one from another conference. Your rival is your real rivalry series when both schools are on the board (Ohio State and Michigan, Alabama and Auburn, Florida and Florida State), otherwise a school from your own state, otherwise a pairing the game made, and the game tells you which.",
          "The rivalry winner carries 0.5 to 1.5 points of extra strength into the title games and the Playoff, the loser drops the same, and a margin of 21 or more swings the full 1.5.",
        ],
      },
      {
        heading: "Reaching the conference title game",
        items: [
          "Finish top two in your conference to reach its title game; win it for an automatic Playoff bid.",
          "The conference table goes by conference winning percentage, not raw wins, because not everyone plays the same number of league games: a program whose rival is in another conference spends week 12 outside the league.",
        ],
        subsections: [
          {
            heading: "Advancing through the Playoff bracket",
            items: [
              "The bracket is single elimination. For example, in the expanded field the No. 1 seed skips the first round and hosts the winner of No. 16 versus No. 17.",
            ],
          },
        ],
      },
      {
        heading: "Spending NIL points on recruits and the portal",
        items: [
          "Use Offseason for quick signings or choose Open full recruiting office in the season recap. The full office has ten high school recruiting weeks, retention meetings and a two-week transfer portal.",
          "Filter by position or minimum stars. Evaluate players to narrow their ratings, contact them to learn what matters, then queue pitches, visits and NIL offers. Run the week to see results and any rival commitments.",
          "Up to five high school players can sign on the last week. Check the signing receipt, meet with up to three potential transfers, then spend what's left of the same NIL budget in the portal.",
          "Career badges record milestones like your first five-star signing, ten signings and back-to-back national titles at one school.",
          "The same offseason screen holds your two coordinators, one for the offense and one for the defense. Each moves his side of the ball by up to 3 rating points either way: 70 is neutral, 95 is the full plus 3, 45 the full minus 3, and an empty chair is called by a grad assistant who counts as a 50.",
          "In a game each side scores 1.5 more points for every point its offensive coordinator's edge beats the other side's defensive coordinator's.",
          "Keep your coordinators, let one go and get his pay back, or shop three candidates per chair, one rated below your program's level, one around it and one above it. A hire costs the difference between his pay and the pay of the man he replaces, and is refused if the pot cannot cover it.",
          "A coordinator rated 85 or better can be hired away as a head coach after any season, and his chair stays empty until you fill it.",
        ],
      },
    ],
    ruleSections: [
      {
        heading: "The national Playoff expands in 2027",
        items: [
          "In 2026 the field has 12 teams and four byes. The four conference champions and the highest-ranked Group of Five school qualify automatically, as does Notre Dame if ranked in the top 12. At-large teams fill the rest of the field.",
          "From 2027 the game uses the 24-team bracket with five automatic spots and 19 at-large spots. The top eight get a first-round bye. The higher seed hosts round one and round two, with neutral sites from the quarterfinals onward.",
          "Notre Dame plays as an independent, the way it really does, so it has no conference title game; here it meets five ACC teams a season, the average its real ACC deal sets. The four Group of Five schools are not one conference, so they play no title game either.",
          "On the same record the better resume ranks higher: strength of schedule, the average strength of every opponent actually played, title game included, plus the team's own strength. The at-large spots and the seeds come off that ranking, and the Schedule tab shows your number and where it ranks.",
        ],
      },
      {
        heading: "Scouting error on high school grades",
        items: [
          "High school grades can be off by up to four points on the quick board. The full office starts with a rating range and narrows it when you evaluate. Portal players show true ratings and arrive as sophomores.",
        ],
      },
      {
        heading: "How the NIL budget resets each offseason",
        items: [
          "NIL resets each offseason from prestige plus wins, and every signing spends against it.",
          "Rivalry week moves that budget: a win adds 3 to 8 points and a loss takes 3 to 8 away, with a margin of 21 or more swinging the full 8.",
          "Your two coordinators are paid first out of the same budget, from 3 points a season for a 45 to 16 for a 95, and what is left is your NIL money. If the budget cannot cover them, the dearest walks until it can.",
        ],
      },
      {
        heading: "Seniors graduating and juniors declaring early",
        items: [
          "Seniors graduate and juniors rated 88 or higher often declare early.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Boise State runs the table for an automatic bid",
        paragraphs: [
          "You take Boise State, prestige 78. One September loss, then you win out: 11-1 is the best record of the four Group of Five schools, so you rank highest of them and take the fifth automatic spot.",
          "Week 12 is rivalry week against Tulane, a pairing the game made because no other Idaho school is on the board. You win it by 24, so Boise State carries 1.5 extra points of strength into the Playoff, and the trail opens with 8 more budget points.",
        ],
      },
      {
        heading: "A junior quarterback declares after the semifinal",
        paragraphs: [
          "You win a first-round game, stun a bye team in the quarterfinals, and lose the semifinal. Then your 89-rated junior quarterback declares, so you sign a portal passer rated exactly 81 and roll the dice on a 5-star scouted at 83 who might really be a 79. Or an 87.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Portal needs versus high school ceilings",
        items: [
          "Shop the portal for needs, the high school board for ceilings. Transfers are exactly as rated; freshmen develop longest.",
        ],
      },
      {
        heading: "Never starting a season without a real quarterback",
        items: [
          "Never enter a season without a real quarterback; the sim weighs your starter heavily.",
        ],
      },
      {
        heading: "Recruiting to the holes the offseason notes list",
        items: [
          "Recruit to the holes. The offseason notes list who graduated and who declared.",
        ],
      },
    ],
    faqs: [
      {
        q: "Are the players real athletes?",
        a: "No. Schools and format are real; every player is fictional.",
      },
      {
        q: "Does my dynasty save?",
        a: "Yes, automatically, in your browser, one slot. The fire yourself button wipes it for good.",
      },
      {
        q: "Can a Group of Five team win it all?",
        a: "Yes. The best ranked of the four Group of Five schools takes the fifth automatic spot, and single elimination does not care about prestige.",
      },
    ],
  },

  '/cbb-dynasty': {
    intro: [
      "CBB Dynasty is the college hoops program sim: 40 real schools, six leagues, fictional players, and a season built to set up March. You can have the best roster in the country and still lose everything in one bad night.",
      "Six leagues cover the sport, from the ACC and Big East to a Mid-Major group built for Cinderella runs. The one-and-done era means your best freshman is probably a rental.",
    ],
    headings: {
      howToPlay: "How to play CBB Dynasty, a free college basketball GM sim",
      rules: "CBB Dynasty rules for March, seeding and early departures",
      example: "CBB Dynasty walkthrough: a thirteen seed crashes the Final Four",
      tips: "CBB Dynasty tips for recruiting and mid major runs",
      faq: "CBB Dynasty FAQ: real players, Cinderella runs and March",
    },
    howToPlaySections: [
      {
        heading: "Picking one of forty real programs",
        items: [
          "Pick one of 40 programs. Prestige sets your pipeline and NIL power.",
        ],
      },
      {
        heading: "Playing two games in every round",
        items: [
          "Play 10 rounds of two games each, one league matchup and one cross-country test.",
          "After rounds 3, 5, 8 and 10, players can improve toward their potential or lose a rating point if form dips. Check the latest results or Roster for rating changes. The new ratings count from the next game, including March.",
          "Use Played round to reopen the scores and any recorded rating changes from this regular season.",
          "Round 10's league night is rivalry night, and every program plays its rival, even one from another league. Your rival is your real rivalry series when both schools are on the board (Duke and North Carolina, Kentucky and Louisville, Indiana and Purdue), otherwise a school from your own state, otherwise a pairing the game made, and the game tells you which. UConn has no series or state on file here, so its rival is a pairing the game made.",
          "The rivalry winner carries 0.5 to 1.5 points of extra strength into the conference tournament and March, the loser drops the same, and a margin of 25 or more swings the full 1.5.",
        ],
      },
      {
        heading: "Dancing automatically as a tournament champion",
        items: [
          "Finish top four in your league table, which goes by league record, for the conference tournament; win it and you dance automatically.",
        ],
        subsections: [
          {
            heading: "Surviving five rounds of March",
            items: [
              "Survive March: 32 teams, single elimination, five rounds from the Round of 32 to the title game.",
            ],
          },
        ],
      },
      {
        heading: "Recruiting each spring from two boards",
        items: [
          "Use Offseason for quick signings or choose Open full recruiting office in the season recap. Filter the full board by position or minimum stars and plan eight high school recruiting weeks of evaluations, contacts, pitches, visits and NIL offers.",
          "Up to three high school players can sign in the last week. Review the receipts, use up to two retention meetings and spend your remaining NIL during the two-week transfer portal.",
          "Keep evaluating until the rating range is four points wide to reveal any player trait. It carries to the roster after signing and affects offense or defense if the player cracks the eight-player rotation. Career badges track milestones such as your first signing and national title.",
          "The same offseason screen holds your two assistant coaches, one for the offense and one for the defense. Each moves his end of the floor by up to 3 rating points either way: 70 is neutral, 95 is the full plus 3, 45 the full minus 3, and an empty chair is covered by a grad assistant who counts as a 50.",
          "In a game each side scores 1.5 more points for every point its offensive assistant's edge beats the other side's defensive assistant's.",
          "Keep your assistants, let one go and get his pay back, or shop three candidates per chair, one rated below your program's level, one around it and one above it. A hire costs the difference between his pay and the pay of the man he replaces, and is refused if the pot cannot cover it.",
          "An assistant rated 85 or better can be hired away as a head coach after any season, and his chair stays empty until you fill it.",
          "Your NIL budget each spring comes from prestige plus wins, and rivalry night moves it: a win adds 3 to 8 points and a loss takes 3 to 8 away, with a margin of 25 or more swinging the full 8.",
          "Your two assistants are paid first out of that budget, from 3 points a season for a 45 to 16 for a 95, and what is left is your NIL money. If the budget cannot cover them, the dearest walks until it can.",
        ],
      },
    ],
    ruleSections: [
      {
        heading: "Thirty two teams make the March field",
        items: [
          "The field is 32 teams: six tournament champions plus 26 at-larges, seeded 1 through 32 by record first, strength second.",
          "The committee also reads strength of schedule, the average strength of every regular season opponent you actually played, and weighs it the same as the eye test, so on the same record and the same strength the tougher schedule ranks higher. The 26 at-large bids and the seeds come off that ranking, and the Schedule tab shows your number and where it ranks.",
        ],
      },
      {
        heading: "When freshmen go one and done",
        items: [
          "Freshmen rated 88 or higher go one-and-done almost every time, upperclassmen rated 90 or higher often declare, and seniors graduate.",
        ],
      },
      {
        heading: "High school grades carry real scouting error",
        items: [
          "High school grades can be off by up to four points on the quick board. Evaluation narrows the full office's rating ranges. Portal players show true ratings and arrive as sophomores.",
        ],
      },
      {
        heading: "Cinderella runs and automatic browser saves",
        items: [
          "A Cinderella flag fires when a 10 seed or worse crashes the Final Four. Saves are automatic in your browser.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "VCU sneaks into the conference tournament",
        paragraphs: [
          "You take VCU, prestige 79. The season is bumpy, but you sneak into the league's top four, win both tournament games, and grab the automatic bid.",
          "Round 10's league night is rivalry night against Dayton, a pairing the game made since the board has no state on file for either school. You win it by 27, so VCU carries 1.5 extra points of strength into the league tournament and March, and the trail opens with 8 more budget points.",
        ],
      },
      {
        heading: "A thirteen seed crashes the Final Four",
        paragraphs: [
          "March seeds you 13th. You win a nervy opener, shock a top-four seed in the Sweet 16, and crash the Final Four, earning the Cinderella tag. The semifinal ends it. Then your 90-rated sophomore declares, and NIL has to rebuild half a rotation.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Signing the elite freshman anyway",
        items: [
          "Sign the 88-plus freshman anyway. One superstar season is how March gets survived; just plan the replacement early.",
        ],
      },
      {
        heading: "Stacking your starting five first",
        items: [
          "Your top five carries three quarters of team strength, so stack the starting lineup first.",
        ],
      },
      {
        heading: "Why mid majors live through the league tournament",
        items: [
          "Mid-major life runs through the league tournament: win it and at-large math never matters.",
        ],
      },
    ],
    faqs: [
      {
        q: "Are these real players?",
        a: "No. The programs are real, the players fictional.",
      },
      {
        q: "What counts as a Cinderella?",
        a: "A 10 seed or worse in the Final Four. The recap calls it out by seed and school.",
      },
      {
        q: "Can I miss March entirely?",
        a: "Yes. Only 32 of 40 make the field, and the recap will read Missed the field.",
      },
    ],
  },
};
