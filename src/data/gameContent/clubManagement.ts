import type { GameContentMap } from './types';

export const CLUB_MANAGEMENT_CONTENT: GameContentMap = {
  '/club-manager': {
    intro: [
      "Club Manager is a full football management sim in your browser. The original 27 leagues cover 454 clubs in 21 countries, with real player data where the roster is covered. Choose Japan for 20 J1 League clubs, China for 16 Chinese Super League clubs, or South Korea for 11 available K League 1 jobs. These three leagues use generated opening squads. Existing saved careers keep their original league catalogue.",
      "Pick when you start too: today's game, or one of four real past seasons. 2020-21 is Haaland and Bellingham at Dortmund, Mbappé and Neymar at PSG and Bruno Fernandes at United, with that summer's big moves already made (Havertz and Werner at Chelsea, Thiago at Liverpool, Suárez at Atlético). 2015-16 is the year Leicester won it at 5000 to 1, with Vardy and Mahrez at their real pre-title values and MSN at Barcelona. 2010-11 is prime Messi and Rooney, and now Klopp's young Dortmund, Ibrahimovic's Milan and Lille's double too. 2005-06 is Ronaldinho's Ballon d'Or Barcelona with a 17 year old Messi, Mourinho's back to back Chelsea and Henry's Arsenal. All four past seasons hold all 98 clubs of their year's big five, the Premier League, La Liga, Serie A, the Bundesliga and Ligue 1 (in 2015-16 Juventus mid five-in-a-row, Lewandowski at Bayern, Ibrahimovic and Di Maria at PSG; in 2005-06 the Juventus of Buffon, Cannavaro, Nedved and Ibrahimovic, Ballack's Bayern and Juninho's Lyon); every one carries hundreds of real players at their real ages and values from that year. Or found a club of your own: name it, design the crest, name the stadium, choose the money, and build it up by signing real players.",
      "Want to run the ground yourself? In Stadium Tycoon you set ticket prices and add seats as your crowds grow.",
      "Read the board's targets before shopping. The league finish is only part of the job. Open the board screen and check In the market for the two squad-building asks and the line under each one. A signing for your weakest line might solve a real depth problem and satisfy an objective at the same time.",
      "Before a busy run, look beyond your starting eleven. Keep a fit replacement for the positions that are short on cover. Quick Sim leaves substitutions to your coach, while Play Live lets you pause to move players, change shape or bring somebody off. If a tired player is on a booking and you have suitable cover, that is a good moment to use the bench.",
      "Use the calendar once you trust your setup. You can jump to the next match, about a month, the next window or the end of the season. It still plays the matches on the way and stops for big decisions such as a transfer window or the season review. Check your squad before you skip a stretch of fixtures.",
      "Eligible incoming bids let you take less cash today for a fixed buyback option next summer.",
      "Near the bottom of the current Premier League, open Table in the last five rounds to follow the survival race. Check who still has games to play. On the final day, try a win, draw or loss against your scheduled opponent to see whether other scores or tiebreaks can send you down.",
      "In the transfer window you can offer part of a fee now and the rest at the start of next season. A deal with 8m up front and 4m guaranteed next summer keeps 4m available today and commits that amount from your future budget. Finances shows what the club paid and what is still due.",
      "Compare two possible league finishes in Finances to see how much transfer money could be available next summer. The forecast uses today’s transfer budget as the closing balance and shows the board top-up, signed sponsor payments and transfer obligations. During negotiations you can compare paying a guaranteed fee all at once or splitting it over two seasons.",
      "At the transfer table, offer a fee after five or fifteen league appearances. A seller gives the earlier target more weight, so it can cut the cash needed today. Only league starts and appearances off the bench for the buying club count. Four starts and one substitute appearance earn a five-game fee. Check Transfer fee commitments in Finances for the count, the date it came due and each payment to the selling club.",
    ],
    introLinks: [{ paragraph: 2, text: "Stadium Tycoon", to: "/stadium-tycoon" }],
    headings: {
      howToPlay: "How to play Club Manager, a free online football management game",
      rules: "Club Manager rules: the board, the meters and the money",
      example: "Club Manager walkthrough: a Newcastle season and a brand new club",
      tips: "Club Manager tips for fitness, tactics and building a club",
      faq: "Club Manager FAQ: the sack, saves, transfer windows and wages",
    },
    howToPlaySections: [
      {
        heading: "Pick an era, a nation and a real club",
        items: [
          "Pick your era (today, 2020-21, 2015-16, 2010-11 or 2005-06), then your nation, your league, and your club. Every tile quotes what that board will actually demand.",
          "Open Historical matches to replay any of the eight 1950 Spanish opening fixtures. Start from the published lineups, choose tactics for each half and save the result separately from your club career.",
          "The 1950-51 Spanish season archive has the 240 recorded scores and a league table for every played date. A postponed match counts when it was played.",
          "Open the second round to play any of the eight matches from September 17 using verified starting lineups. Those games keep their own saves beside the opening fixtures.",
          "In the 1960 European Cup final, take over either club at half-time. Real Madrid leads Eintracht Frankfurt 3-1. A level score after 90 minutes goes to extra time.",
          "Start at 0-0 in the 1974 final between Bayern Munich and Atletico Madrid, or at 1-1 in Liverpool's 1984 final against Roma. If extra time ends level, the 1974 match requires a replay and the 1984 match goes to penalties.",
          "In the 1992 final, take over Barcelona or Sampdoria with the match level at halftime. Try to find a winner before penalties. The real final was decided in extra time.",
          "You pick how hard Club Manager plays when you start, from Very Easy through Easy, Medium and Hard to Impossible, and you can change it in Options any time between matches. A change counts from your next match and your next cheque (the market's prices to you change straight away), and nothing you have already played changes. Easy and Very Easy give you a kinder board, more money, cheaper signings and weaker opponents, but a career that is ever on either posts no leaderboard scores from then on.",
        ],
        subsections: [
          {
            heading: "Or found a club of your own",
            items: [
              "Or tap Create your own club: your name, your crest (shape, pattern, colors, initials), your stadium, and one of three budgets. Your club takes the league place of the division's weakest side.",
              "Choose Edit starting squad to set a generated player's name, age or secondary position before founding the club. For example, give your right back a fictional name, make them 20 and add right wing back as a second position.",
            ],
          },
          {
            heading: "Or move clubs between leagues with the world editor",
            items: [
              "In today's world, the World editor tile on the nation step lets you rebuild the map before you pick: tap a club, then tap the club in another league it swaps with. Every move is a swap, so every league keeps its real size, its fixtures and its places, and you can make as many as you like, from one club to a whole super league.",
              "Example: swap Celtic with Brentford and take Celtic. You play a full Premier League season and the FA Cup, Brentford play in Scotland, and both boards judge their club against its new league, so Brentford are asked to win the Scottish Premiership and Celtic are asked to stay up. Your first season's Europe goes to the clubs who really qualified last season, wherever they play now; after that your edited tables decide it, and the edited leagues promote and relegate where that is played. Reset puts the real world back.",
            ],
          },
        ],
      },
      {
        heading: "Match days: team sheet, Play Live or Quick Sim",
        items: [
          "Open the Penalty Room in Tactics to call each taker from your starting eleven. Both keepers and the player taking each kick affect the odds. Take over after two takers to manage the run-in, replay the same draw with a different order, or use your tested list in competitive shootouts.",
          "In Play Live, tick Choose my takers if it goes to penalties before the final whistle of a knockout decider. If the tie stays level, send up one player at a time from the team that finished. You can reload between kicks or hand the rest to your coach. Finish the match to settle the cup tie.",
          "In Transfers, open Shortlist and write a scouting brief. Choose a position, a job and the share of your transfer budget you can spend now. Compare the asking fee, wages, contract cost and competition for minutes. Save a player to keep the brief that found him, then open Find in Buy to make an offer.",
          "On an eligible incoming transfer bid, compare the full cash offer with a buyback option. A 10m bid could pay 8m now before any sell-on and reserve a 12.5m return fee for next summer. In Transfers, open Buyback options to offer personal terms if the player still belongs to that buyer. The club pays the fee only if the return deal goes through.",
          "In Shortlist, open Squad succession to review deals ending over the next two summers. If your starting centre-back has one year left, check which reserves have longer deals at CB. Renew on plain terms to keep him or scout his position and negotiate with a replacement.",
          "In the Match Centre, open Quick Sim bench order to name a starter and his replacement. Choose when the coach should check the score. For example, bring on a fresh striker around the hour only if you are level or behind. Sim with this order plays the fixture and the match report explains the decision.",
          "In the Match Centre, open Kickoff buildup to see the fullback and winger on each side. Pick a route before Play Live or Quick Sim. In the live tactics sheet, open Flank buildup to send a fullback beyond the winger or hold him back to cover. Three successful entries down one side draw extra cover there. Try the other flank, then open the full report to see which passes got through and which turnovers led to a shot.",
          "In Training, open Corner routines. Rehearse a far-post run or a short return pass with the taker for one flag and a different starting outfielder. Both players spend fitness in the next paid training week. In the following fixture, the report names the intended target, shows when the defence read the routine and records any resulting shot.",
          "Open Red-card response in the Match Centre before kickoff. Choose whether to give up an attacker for a defender or keep a forward high if you go down to ten. In Play Live you can ask the game to pause for you. Quick Sim uses the prepared response when the players and changes are available.",
          "Open Playing-time agreements in the dressing room to offer a player two starts over four league matches. If he misses two through injury, one start in the two he could play keeps the agreement. You can offer shorter terms after an absence, then see the actual fixtures and the morale change in the review.",
          "Open Fitness substitution in Match Centre to set a limit between 55 and 75 percent for one named starter and a substitute who fits his position. For example, set 70 percent and let Quick Sim act when he reaches it. Play Live can make the change or pause and ask you. The report shows the choice and the amount of match load the rest saved.",
          "Open Training and switch on Light training for short turnarounds to ease the workload when two confirmed matches are four days apart or less. A paid session in that gap counts as Light toward development. Before kickoff, open Starter fitness in Match Centre to see the next confirmed fixture and compare starting a player with resting him.",
          "Open Defend their corners in the Match Centre or live Tactics. Pick an outfielder and one of the opposition’s flags. Contest the second ball for extra cover by your goal or choose Stay high to leave an outlet for a counter. If you are one up late, try putting an extra player back. The match report shows what happened at those corners.",
          "In a live match, open Tactics from here and choose Press the return pass. At halftime, the same choice is in Tactics. Target an opposing fullback or wing-back on the pitch. Your nearest available player in an advanced wide position challenges if a short throw comes back. Winning it high can lead to your shot. A missed challenge leaves space for theirs. Every jump costs up to one fitness point. Stand the press down when your presser tires and review the recorded throws after the match.",
          "Open Shapes by phase in the Match Centre or in live tactics. Pick 3-2-5 or 2-3-5 with the ball, then 4-1-4-1 or 4-4-2 without it. A short outlet after your keeper saves can help you keep the ball. Stepping up when their keeper plays out can win it back higher or leave a lane open behind the player. Check Recovery runs before kickoff, then open How the shapes played in the match report to see the actual pass, cover and any shot it led to.",
          "Open Opponent notebook in the Match Centre to watch their throw-ins, or their throw-ins and shots. The notebook files the actions it saw from the time you started watching. When you meet that club again, check the earlier sample and how many starters returned. Two watched throws from the same wide defender can make him a target for your return-pass press. Your analyst names the player and the presser in live tactics. The call is yours.",
          "Open the Treatment room while a player is injured to book a late cameo or a managed start for his first match back. Wait for his normal clearance, then check the team sheet. Quick Sim can make the planned change if both players are available. In Play Live, use your substitutions to manage the minutes. The report records when he went on or off, his training and any simulated setback.",
          "Open Tactics and choose Rehearse the next match. Coach your selected eleven against the next opponent from 60 minutes. Protect a one-goal lead or chase an equalizer. At 75 minutes you can change the instructions. After full time, choose whether to use the final call at the actual kickoff.",
          "Before each match set formation, mentality and your starting XI, or use auto pick, and give a team talk when it matters.",
          "Open a player in Squad to set an in-game shirt number from 1 to 99. If a teammate wears it, Swap numbers shows what each player will get. Your assignments stay with the players at this club and appear in Play Live.",
          "Play the match one of two ways: Play Live puts it on the pitch with the dressing room at the break, and Quick Sim goes straight to the report with the coach making your subs. Then read the report, answer the press, and manage the dressing room between games.",
          "A live match moves: both teams hold their shape around the ball, and goals play out on the pitch before the score changes. Pause it, change the speed or skip to the whistle, and tap one of your players at any minute to make a sub or change shape.",
          "Squad OVR can rise or fall during the season. A young player with regular minutes can improve and a veteran can lose a point after a league match. Check the match report for changes, or open that completed league match in Calendar to see its saved review. If a winger went from 78 to 79 in that match, that date still shows 78 to 79 after you play the next fixture. Players carry those ratings into next season.",
          "Rare ACL tears and Achilles ruptures in your simulated matches have an expected return date in the match report, Squad and the treatment room. For example, an ACL tear in April can keep a player out into the next season.",
          "If you earn a national team job, open the Manager tile after a tournament summer to see the latest qualifying table, group table and finals results. If your team misses the tournament and the federation lets you go, you can still read the qualifying report.",
          "Set National tactics in the Manager tile before that summer. Defensive reduces scoring for both sides. Attacking opens up the games and chances for both teams. The report remembers the tactics used.",
          "With a national job in the current era, open Manager to pick your starting XI for the coming tournament summer. Choose any eligible player for each slot. The lineup's ratings and positional fit affect the simulated campaign, and the report keeps the team you used.",
          "Open national qualifying in your club's season review to play each qualifier with your saved XI and tactics. If you qualify or your nation gets automatic entry, open the finals and choose tactics for each match. Continue before playing the first match of a stage if you'd rather simulate it.",
          "In Manager, open your national starting XI to pick the summer's call-ups. Choose 26 eligible players, including three goalkeepers, then select your XI from that squad.",
          "Finish 2024/25 with a club from the verified 2025 Club World Cup field to get a simulated summer campaign. Open your season review to see the group table and results, then find the saved report under Cups.",
          "In 2025/26, open Cups to follow the 2025 Intercontinental Cup. PSG enters in the final, and the five simulated results appear as your club calendar advances past their dates. A title goes in your cabinet if you manage the winner when the final is played.",
          "Rivals and free agents also gain or lose OVR during league play. The transfer market and opponent squads show their current ratings. An older career starts these world rating updates when you open its next season.",
        ],
        subsections: [
          {
            heading: "Sim ahead on the calendar",
            items: [
              "Or open the calendar, tap any day and sim to it: every match up to that day plays in one go, and the run stops early only for a transfer window opening, the season review, the sack or a club's approach. The four fast forwards (next match, about a month, to the window, rest of season) are the same tap on a chosen day.",
            ],
          },
        ],
      },
      {
        heading: "Transfer windows and the staff room",
        items: [
          "Buy and sell in the summer and January windows: negotiate fees, pay release clauses, take loans, and field bids for your own stars before rival clubs close your targets.",
          "New Manager careers remember other clubs' transfers too. Older careers, including Hot Seat jobs carried on here, join at their next summer and keep their existing world. Missing earlier deals between other clubs aren't rebuilt. If that era's squads aren't ready, joining waits for a later summer.",
          "Run the staff room: hire an attack, defence or goalkeeping coach and a lead scout, promote one of your own academy staff for nothing, pay somebody off, and decide whether to match a rival's offer when they come calling.",
        ],
      },
      {
        heading: "The board's market asks and the confidence meter",
        items: [
          "Meet the two asks your board makes in the market. They are on the board screen under In the market, with the line that says how each is judged, and every number in them is worked out from your squad, your pot and your era.",
          "Keep the confidence meter alive, hit the board's objectives, collect trophies, and roll into next season while the whole world ages around you.",
        ],
      },
    ],
    ruleSections: [
      {
        heading: "What the board expects each season",
        items: [
          "Boards demand the actual prize, never a number: win the league, qualify for the Champions League or Europa League, reach mid table, or stay up, plus cup targets, a rival to finish above, and squad-building mandates.",
          "On top of those, every board makes two specific asks a season, and they are the ones you go out and buy: get one more player from the club's own country into the squad, keep one more aged 30 or over, sign somebody in the thinnest line of your squad, sign somebody 21 or under at a rating floor, or spend a set fee or more on one signing. Which two you get is fixed for your club and your season, and every threshold is read off the market and the money you really have, so the pair can always be met and never costs more than the pot. Countries come from the same per-era map the market screen puts a flag next to his name with, so anyone it has no country for counts for nobody.",
        ],
        subsections: [
          {
            heading: "Your inbox and what each reply moves",
            items: [
              "Your inbox is not just the dressing room. The board chase an ask you have not met and you can take their money, give them your word or tell them no; an agent writes about a player of yours with a year left; your assistant argues about the training plan when it is wrong for the squad; the supporters trust write when the tickets are on premium; and a reporter wants a line on whether the squad is good enough. Each answer moves something with a screen behind it: the kitty, the board meter, a contract, the plan, the ticket price or the press mood. A word given to the board settles in the summer, three points of next season's opening confidence either way.",
            ],
          },
        ],
      },
      {
        heading: "League lengths, past eras and created clubs",
        items: [
          "League length and competition coverage follow the rules stated here: 38 rounds in the Premier League, 46 in the Championship, 34 in the Bundesliga, with the domestic cup from a round of 16 to the final and a full Champions League on top for qualified clubs.",
          "Open the Cups panel to follow the whole Champions League, even when your club is not in it: table or groups, matchdays, knockouts and final. Tap a club to read its run. These are your game's simulated results.",
          "Browse all recorded league scorers under Stats and Top scorers. The first page shows ten players. Choose My squad to check individual league ranks and see when a player scored in other competitions. For example, eight cup goals and zero league goals leave a player unranked in the league.",
          "A league Golden Boot is confirmed when the recorded goals settle the race. If unnamed goals could change the winner, Season Review leaves the award unconfirmed. When the winner is clear but some of their club's goals lack a name, the award shows at least their recorded tally.",
          "Choose Top scorers in a new Champions League edition to track the simulated Golden Boot, even when your club is watching from outside the field or has been eliminated. Regular play and extra time count. Players tied on eight goals can share the award if the scorer record supports it. Older watched editions keep their scores and tables.",
          "In England every season opens with the FA Community Shield, the league champions against the FA Cup winners (the league runners up when one club wins both): you play it from your second summer in charge if your club earns a place, and follow it from the Cups panel if not. Germany's Supercup and France's Trophée des Champions open the season the same way, Italy's Supercoppa is in for 2026-27, and the UEFA Super Cup has its own tile in Cups from the start (a new career follows the 2026 one, PSG against Aston Villa): win the Champions League or the Europa League and you play it.",
          "Serie B (20 clubs), Ligue 2 (18) and the Segunda División (20) sit under Serie A, Ligue 1 and La Liga, so the bottom three of Serie A and La Liga and the bottom two of Ligue 1 really go down and swap with the top of the division below every summer. The Segunda plays 20 of its real 22 clubs: Real Sociedad B and Celta Fortuna are reserve sides that don't play the Copa del Rey, so they're left out. The promotion playoffs, Serie B's playout and the French barrages aren't played, so it's a straight swap. Most second division squads are thin in the game's data (only Pisa and Verona in Serie B, Nantes, Saint-Étienne and Reims in Ligue 2, and Girona and Mallorca in the Segunda have eight or more real players), so the rest get topped up with made up youth players, marked as made up. These squads are last season's players that each club's 2026-27 squad list still names, so summer signings at these clubs aren't in yet.",
          "Brazil's Serie A is 20 clubs over 38 rounds with four going down and the Copa do Brasil as its cup. Three simplifications: it plays on the game's August to May calendar like MLS does rather than Brazil's own January to December one, the Copa Libertadores is not modelled, so a Brazilian club's season is the league and the cup, and clubs level on points are split by goal difference then goals scored, where the real table looks at wins first.",
          "Liga MX is 18 clubs and nobody goes down, because relegation is suspended for 2026-27. Three simplifications: the Apertura and the Clausura are played as one 34 round double round robin with one champion, the Liguilla is not played (the board still asks a playoff club to finish in the top eight, the places that reach it), and clubs level on points are split by goal difference then goals scored, the real table's first two steps, and the game stops there. There is no cup, because the Copa MX has not been played since 2020, and the Leagues Cup is not modelled.",
          "The A-League Men is 12 clubs and nobody goes down, since Australia has no relegation. The real season is 26 games each (home and away plus four third meetings), and last season's finals series took the top six. Here it's a 22 round double round robin and the finals aren't played, so whoever tops the table wins it, and the board asks a contender to make the top six. The Australia Cup is for Australian clubs only from 2026, so Auckland FC and Wellington Phoenix play no cup at all, and with ten clubs in the draw six of them go straight to the quarter-finals. The squads are the twelve real 2026-27 squads, read in October 2026, and a player with no market value starts at the bottom of the rating scale rather than at a made up number. No Asian competition is modelled.",
          "The Russian Premier League is 16 clubs and 30 games. The bottom two go straight down; the real playoffs for the two places above them (13th and 14th against the fourth and third of the division below) aren't played. Russian clubs are suspended from UEFA's competitions, so the table hands out no European places. The Russian Cup really opens with groups for the top flight clubs; here it's a straight knockout with all sixteen in the draw. Clubs level on points are split by goal difference, then goals scored, where the real table looks at their games against each other first. Example: take Fakel Voronezh, finish 15th or 16th, and that goes on your record as a relegation, though the league keeps its sixteen clubs because the division below isn't in the game. The squads are the sixteen real 2026-27 squads, read in October 2026, every player found on at least two squad lists of his club, so a man on one list only isn't in. Eighteen players who still sit in another club's squad in the game (their old club) are left out for now rather than shown twice, and so are seven who share a name with a player the game already has.",
          "K League 1 keeps its 12 real 2026 members; 11 are ordinary jobs, while Gimcheon Sangmu remains an opponent without supported player or manager entry. All 12 opening squads are generated with no verified current roster here, so ratings, values and budgets are game estimates. It plays 22 league matches on the shared August to May calendar. The real 2026 league had 33 matches then five split matches, 38 in total. The split, Korea Cup, AFC competitions and promotion/relegation are not played. Points are 3 for a win, 1 for a draw and 0 for a loss; clubs level on points use the game's sorting rule, not a verified full K League ranking policy.",
          "The 2026 Chinese Super League has 16 playable clubs and 30 matches per club. Squads, ratings, budgets, fixtures, dates and results are simulated. The first season starts with the real 2026 point deductions. The CFA Cup, Super Cup, AFC competitions and promotion and relegation are outside this league model.",
          "J1 League has 20 playable clubs and 38 matches per club. The verified 2026/27 fixture list sets the first season's opponent and home or away designation. Dates, stadiums, results, squads, ratings and budgets are simulated. Later seasons use generated fixtures. The Emperor's Cup, J.League Cup, AFC competitions and J2 promotion and relegation are outside this league model.",
        ],
        subsections: [
          {
            heading: "Each past season is a sealed world",
            items: [
              "Each past era is a sealed world: real players and values from its own year, thin squads topped up with marked youth, no Conference League because it did not exist back then, and no 2026 player can leak into your market. Each era's giants rate like the legends they were, above anyone today: Messi and Ronaldo in 2015-16 and 2010-11, Ronaldinho and Henry in 2005-06. Money in 2020-21 was close to today's, so its stars rate about where they would now, Mbappé level with the best of 2026. Leicester still start 2015-16 at their honest pre-title level and 2005-06 boards still call the second European prize the UEFA Cup.",
            ],
          },
          {
            heading: "Starting from 24 generated players",
            items: [
              "A club you create starts with 24 generated players, honestly marked as made up. Every real player stays real, and the transfer market is where you sign them. Budgets run 15, 40 or 90 million pounds, and your backing sets your wage room. Start with a better squad than the money buys and it plays that well, but your made up players sell on at that money's squad prices, still rising as they improve. Every real player carries his real nationality, filterable by nation with real flags, resolved per era so a 2010 name never wears a 2026 flag.",
            ],
          },
        ],
      },
      {
        heading: "The board meter, the fan meter and the sack race",
        items: [
          "Two meters sit under the club name on every tab, words by default and the number out of 100 on tap. The board meter is the sack race itself: new Club Manager careers open at 69 for each new job, then from 35 to 82 after a season you stay for (an A or B opens at 69 or more, a D or F below 60). It swings with results, cup runs, promises to the press and position against expectation. Safe is 60 and above, Under pressure is 10 to 59, under 10 reads One bad week from the sack, and at zero you are sacked. With No sacking on, a result that would fire you leaves the board on 1 instead, and under 10 the meter reads Lost the board. Only a result can sack you: a press answer or a handshake with another club can take the board to its last point, never to zero. The fan meter is read off this season's results (recent ones count most), your position against the club's expectation, the ticket policy and the trophies lifted this season: Singing at 65 and above, Grumbling from 40 to 64, Turning under 40, Hopeful before a ball is kicked.",
        ],
      },
      {
        heading: "League tables, the match engine and contracts",
        items: [
          "Every league table shows goals for and against as a pair, 25-23, beside the goal difference those two make.",
          "A Champions League knockout that is still level when the 90 minutes run out plays thirty minutes of extra time before it goes to penalties: the final when it is level on the night, a second leg when the tie is level on aggregate. In the seasons before 2021-22 away goals came first, so a tie level on aggregate but not on away goals is over at 90 with no extra time, and an away goal scored in extra time still counts as one, which leaves the home side needing two. The live match and the report mark it AET, and the bracket says the tie went to extra time. The domestic cup still goes straight to penalties, because the real cups do not all play extra time and the game does not guess which ones do.",
          "Live matches and quick sims use the same match engine. In a quick sim, the coach replaces injured players when a legal bench player and a substitution are available. At the break, the coach can also replace up to two tired or low-morale players with fresher ones who play that position, keeping one of the game's three substitutions for a later injury. After the break he looks at the bench twice more, around the hour and in the last twenty minutes: a booked player comes off first, then the most tired one, for a fresher player who plays that position, and only if the eleven is no weaker for it or you are two goals up. He never spends his last substitution or his last fit bench player on fresh legs. Calendar fast forwards use the same coach. Play live to make those calls yourself. The full time report names both clubs and shows the actual substitutions, stoppage time, possession and momentum. A goal from the penalty spot is marked (P) and an own goal (O.G) wherever a scorer is listed. An own goal sits under the club that got it, beside the defender or keeper who put it into his own net, nobody has it on his season, and the score is the one the match already had.",
          "For example, if your defender gets injured after 20 minutes and a fit defender is on the bench, quick sim brings him on at that point. The report shows who went off, who came on and when. If all three substitutions are already used, or nobody on the bench can play, the injured player cannot be replaced. Quick simming a match you paused only makes changes from the saved clock onward.",
        ],
        subsections: [
          {
            heading: "Wages, renewals and release clauses",
            items: [
              "Players carry contracts, wages, form, fitness and opinions. They retire, walk on expired deals unless you re-sign them at the contracts desk, and your academy feeds the first team if you invest in it. A renewal can trade 12 percent of the wage for a release clause at 1.5 times his value that day: any club can pay it, it cannot be refused, and only a later full price renewal deletes it.",
              "Before the first league match, Contracts expired on the club home screen lists the players who left when their deals ended.",
            ],
          },
        ],
      },
      {
        heading: "Facilities, finances and your backroom staff",
        items: [
          "The club has four facilities, stadium, training ground, medical and dressing room, each level 1 to 10 and each starting where the club's stature puts it: the giants on 8 to 10, most clubs on 1 or 2. Level 1 does nothing. Each level up is a small real lift (faster growth for players with room under their ceiling, shorter injury spells, quicker morale recovery, more food and drink money a head) paid from the transfer kitty at a price that climbs every level.",
          "In Training, give one player Light or Double for the next paid week. Compare the fitness estimate before you choose how hard he trains.",
        ],
        subsections: [
          {
            heading: "The finances desk and shirt sponsors",
            items: [
              "The finances desk sets ticket and food prices the fans and the board react to, takes one of four shirt sponsors (three honest shapes marked local or global, or a bad brand that pays 1.35 times the safe cheque and takes 6 off the fan meter for as long as the shirt carries it), lets you push any offer for six percent more until the brand walks, and projects the season's books to the last day: tickets, food, paid net shirt sales, sponsor and player sales in, player wages, staff wages, travel, signings, facilities and staff fees out. Wages and travel are running costs the board covers and never leave the transfer kitty.",
              "Need more wage room? In Finances, pick how much transfer money to offer the board. Each 520,000 adds 10,000 to your weekly wage ceiling until the season ends. Check the new budgets before you confirm. The purchase appears in the ledger.",
              "Simulated shirt sales are separate from the sponsor. Club stature and your shown fan meter set the demand each club week. The desk shows gross sales, production cost, net earned, net paid and pending net, all to the smallest displayed money unit. Only net paid enters the kitty: 10,000 at a time (0.01m in your chosen display currency), with production already deducted. For example, two weeks earning 6,000 net each gives 10,000 paid and 2,000 pending. Pending carries into next season at the same club and stays behind if you leave. There is no extra midweek payment, no income just for opening or loading, and no backpay for older saves. Future shirt-sales estimates use today's demand and the club weeks left; missing or unavailable saved totals are labelled on the desk.",
            ],
          },
          {
            heading: "Coaches and the lead scout",
            items: [
              "The staff room holds four made up people: an attack coach, a defence coach, a goalkeeping coach and a lead scout, each with a level 1 to 10 and a ceiling he can still reach, each starting where the club's stature puts it. Level 1 does nothing at all and neither does an empty chair, so the desk can only ever add. The attack coach speeds up the forwards and the number ten, the defence coach the back line and the holding midfielder, the goalkeeping coach the keepers, and the two coaches split the middle of the park between them, with nobody ever growing past his own ceiling. The lead scout lifts what your scouts bring back from the road. Hiring costs a fee and paying somebody off costs severance, both from the transfer kitty, or you can promote from your own academy staff for nothing and grow him yourself. Rival clubs come in for the good ones, you can match two offers a season, and an approach you ignore for two weeks takes the man with it.",
            ],
          },
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Newcastle and a Europa League target",
        paragraphs: [
          "You take Newcastle and the board asks you to qualify for the Europa League. A summer winger signing and a cup run to the semis keep confidence healthy even in seventh.",
        ],
      },
      {
        heading: "Founding an Eredivisie club on the biggest budget",
        paragraphs: [
          "Or you found a club in the Eredivisie on the biggest budget, and the board wants the title from day one, because a squad built with 90 million should win that league. In the Premier League the same money gets told to survive first, because that league is deeper than any wallet.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Fitness, mentality and the treatment room",
        items: [
          "Fitness is a resource. Starters drain it every match and recover on rest weeks, so rotate early.",
          "Attacking mentality raises goals at both ends, defensive strangles the game. Match it to the opponent.",
          "Injured starters get auto replaced, so check the treatment room before kickoff.",
        ],
      },
      {
        heading: "Choosing a league for a created club",
        items: [
          "Creating a club? The weaker the league you choose, the faster your money turns into trophies.",
        ],
      },
    ],
    faqs: [
      {
        q: "How exactly do I get sacked?",
        a: "Unless No sacking is on, you are sacked when the board meter in the header hits zero at a final whistle. Losses, sitting below the expected position, cup exits and promises to the press you broke drain it, while wins, trophies and cup runs refill it. With No sacking off, tap the meter for the number: under 10 it reads One bad week from the sack, and one bad week can take that much. Pick No sacking on the Dugout step or turn it on later from Options while you are still employed. It cannot be turned off, and from then on this career posts no new leaderboard scores.",
      },
      {
        q: "How do I retire?",
        a: "Between matches, open the Manager panel, or use the button below the season summary or on the out of work screen. When the hub says Season complete, open See Season Review first so the season is counted. Confirm retirement to end the career with a farewell saved in its slot. Your record also shows the highest scoring game it has kept: add both teams' goals, including extra time but not shootout kicks. Older saves may not have kept every score.",
      },
      {
        q: "Does my career save?",
        a: "Yes, on this device, and you can keep three managers going at once, each in its own slot. Close the tab mid season and the game resumes where you stopped. Made a mistake? Tap Save points on the hub to keep up to three named copies of your career, then restore one to go back to that week; a season you go back into won't post a leaderboard score again. A save kept aside, before a save point restore say, is offered back only in the slot it came from (a few older ones show in every slot).",
      },
      {
        q: "Are the players real?",
        a: "The verified squads use real players and market values from their stated dates. K League 1, J1 League and the Chinese Super League have generated opening squads. Invented players are marked as such, including youth padding, deep-future projections and the starting squad of a club you create yourself.",
      },
      {
        q: "Can I edit a Club Manager career in Sandbox?",
        a: "Open Options, choose Sandbox and confirm to turn your current career into an unranked save. You can add transfer funds, move players between clubs, change their overall or create a fictional player for any available club. For example, give a rival a 19-year-old striker and face him in your next match. Edits save on this device. This career stops posting leaderboard scores as soon as you enable Sandbox. Scores you already earned stay on the board.",
      },
      {
        q: "How does the Ballon d'Or vote work?",
        a: "Open the shortlist to see what each player did this season. Recorded league goals, assists, defensive clean sheets and named cup goals build each player's case. A great European campaign can win on its own. Club honours give the player a small bonus. When a competition has no individual records, the ballot uses the competitions that do.",
      },
      {
        q: "What are relegation terms at the contracts desk?",
        a: "When you renew an eligible senior player in his final year, you can agree what happens if your club goes down. The offer shows his wage now, his lower wage after relegation and the fee that would let him leave that summer. Stay up and his ordinary wage continues. Go down and an eligible buyer can meet the agreed fee. If nobody completes the deal before the summer deadline, he stays on the lower wage and that exit closes. You can also renew on ordinary terms or choose the regular release clause.",
      },
      {
        q: "When do the transfer windows close?",
        a: "The calendar marks both. The summer window is open from kickoff and shuts at the final whistle of your fourth match (in 2020-21, which really kicked off late, it stays open until your last match before the real deadline of 5 October, a few matches longer); the January window opens in January and shuts after your third match from there, on the first Saturday of the new year in most leagues and a little later in a long one like the 24 club Championship, whose fixture list reaches January on its own. Deadline day wears a padlock on the grid, and every fast forward is a tap on a day that goes through the same rule.",
      },
      {
        q: "Do wages come out of my transfer budget?",
        a: "No. The projected finances screen lists player wages, staff wages and travel because a club pays them, but the board covers them and holds you to a wage ceiling on the contracts desk instead. Tickets, food and drink, paid net shirt sales, the sponsor, transfers, facility upgrades and the fees and pay offs on the staff desk are the lines that move the kitty.",
      },
      {
        q: "Can I change tactics when the other team draws level late?",
        a: "In Match Centre, set a Late equalizer response for the next match. If the other team levels the score from minute 60 through 85, Protect the point switches to defensive and Chase a winner switches to attacking. Play Live can pause and let you choose, including keeping your setup. Quick Sim uses your automatic response. The change applies for that match, and the final report records the decision.",
      },
      {
        q: "Does quick simming a match give me a worse result than playing it?",
        a: "There is no quick sim penalty. Both ways use the same match engine, but quick sim now makes legal substitutions for injuries, for tired players at the break and for fresh legs after it. Those changes can affect the result, just as your own substitutions can in a live match. Play live if you want to choose the changes, shape and team talk yourself.",
      },
      {
        q: "The board wants a signing I cannot afford. Is that a bug?",
        a: "It should never happen at the difficulty the board set it on, and there is a harness that walks every club in every era to prove it. Both asks are worked out from the market that save really has and the money you really hold, with spare targets on top, and the two together are checked against your pot before either goes on the board. Moving the difficulty up afterwards raises the market's prices to you straight away, so that can put one out of reach; otherwise, if you genuinely cannot see a way to meet one, report it: the board is meant to ask for hard things, not impossible ones."
      },
      {
        q: "Why does the board ask for a 21 year old rated 80 rather than one who will reach 90?",
        a: "Because you can see age and rating on the market screen and you cannot see potential, so an ask about potential would be a lottery ticket rather than a target. The ceiling is still what the board is buying: a signing of 21 or under can add up to ten rating points as he grows, and about one in twelve is carrying a lot more than that."
      },
      {
        q: "Are the sponsors real companies?",
        a: "No. Every brand on the desk is invented, the good ones and the bad ones, and a harness checks the whole list against real sponsors, kit makers and bookmakers.",
      },
    ],
  },

};
