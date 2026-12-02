import type { GameContentMap } from './types';

// Soccer game guides, batch 1. Casual human tone, no em dashes anywhere.
export const SOCCER_CONTENT_1: GameContentMap = {
  '/soccer-perfect-season': {
    intro: [
      "In Soccer Perfect Season, 11 real clubs come up in a random order and you take one player from each. Fit them into a 4-3-3, then see if your XI can win every match in a 38-game season.",
      "The big name in front of you is only half the pick. Look at the clubs still to come before using your last centre-back slot, and save a reroll for a club whose available players leave you with a tough decision.",
    ],
    headings: {
      howToPlay: "How to play Soccer Perfect Season and draft your starting XI",
      rules: "Soccer Perfect Season rules for rerolls and scoring",
      example: "Soccer Perfect Season example with 37 wins and a draw",
      tips: "Soccer Perfect Season tips for placing your players",
      faq: "Soccer Perfect Season questions about Daily and Unlimited",
    },
    howToPlaySections: [
      {
        heading: "Choose Daily or Unlimited",
        items: ["Choose Daily for the same club draw everyone gets that Eastern date, or Unlimited for a fresh draw. In Unlimited, No Rerolls practice keeps the opening clubs and stays off the site leaderboard."],
      },
      {
        heading: "Fit the players into your XI",
        items: ["Pick one player from the club on screen. Place them in a slot the game offers. You can open Upcoming clubs to see which players and ratings are coming."],
        subsections: [
          {
            heading: "When to reroll a club",
            items: ["Reroll up to twice in a regular draft. It replaces only the current club and keeps the others in order."],
          },
        ],
      },
      {
        heading: "Play all 38 matches",
        items: ["Once the XI is full, reveal results one at a time with Next match or finish all 38 in one go."],
      },
    ],
    ruleSections: [
      {
        heading: "What counts as a perfect season",
        items: ["A win earns three league points. A draw earns one and ends the chance of perfection. Win all 38 for 114 points and a site score of 100."],
      },
      {
        heading: "How the game sets match odds",
        items: [
          "Goalkeeper and striker ratings count twice. When the odds panel shows Opening XI target, it uses the strongest possible XI from the opening draw. Rerolls change who you can draft and keep that target fixed.",
          "Earlier runs use Best available, the strongest possible XI from their final set of clubs. Every offered slot keeps a route to a full XI. Meeting the target guarantees all 38 wins.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Finding the last winger",
        paragraphs: ["Say you have one open striker slot and one open winger slot. The final club has only a striker in the pool, so the current club must supply the winger. You can reroll the current club to look for a stronger winger if you still have a reroll."],
      },
      {
        heading: "Finishing just short of 38 wins",
        paragraphs: ["If that XI wins 37 and draws one, it gets 112 points and a site score of 98. The team went unbeaten, and the draw ended its shot at a perfect season."],
      },
    ],
    tipSections: [
      {
        heading: "Keep an eye on the last few clubs",
        items: [
          "Check which upcoming clubs have a goalkeeper. When two picks can cover the same positions, compare their ratings before deciding who should take the slot with double weight.",
          "Save a reroll for a pick where the other clubs have already narrowed your options. The rest of the draw stays in the same order.",
        ],
      },
    ],
    faqs: [
      { q: "Can I continue a season later?", a: "Yes. Daily and Unlimited save separately in this browser. Starting a fresh Unlimited run replaces only its Unlimited save." },
      { q: "Where do the players come from?", a: "The draft uses real player names and clubs from the site's October 2026 player pool. Strength ratings and season results are generated for the game." },
      { q: "Will a reroll change tomorrow's Daily?", a: "No. Each Eastern date has its own draw. A reroll only changes your current club in the run you are playing." },
    ],
  },
      '/budget-builder': {
    intro: [
      "Budget Builder gives you a huge pot of transfer money and one job: sign the best eleven the market allows. Prices are real market values, so every superstar you grab starves another position.",
      "The twist is the budget. The Today market gives you a flat billion, well short of the priciest possible XI on the full world market, and the 2015 and 2007 markets cap you at 62 percent of their own priciest XI, so there you can never buy the best name for every slot.",
    ],
    headings: {
      howToPlay: "How to play $1B Budget Builder, a free soccer squad building game",
      rules: "$1B Budget Builder rules: the budget, team rating and final score",
      example: "$1B Budget Builder walkthrough: a Today market XI built around Haaland",
      tips: "$1B Budget Builder tips for spending the cap on the right shirts",
      faq: "$1B Budget Builder FAQ: the billion and the Money XI",
    },
    howToPlaySections: [
      {
        heading: "Picking a market: Today, 2015 or 2007 values",
        items: [
          "Pick a market: Today's 2026 values, or the 2015 or 2007 market where the money and names change completely.",
        ],
      },
      {
        heading: "Choosing a formation and narrowing the pool",
        items: [
          "Choose one of 9 formations. In the Today market you can also narrow the pool, say Premier League only.",
        ],
      },
      {
        heading: "Shopping each position you can afford",
        items: [
          "Tap a slot to shop that position. Only players you can currently afford are listed.",
          "Use Next in the signing shortlist to browse the whole eligible market, or search by player name or club.",
          "Pick Lowest price in the signing shortlist to see the cheapest eligible players first. You can still search by name or club.",
          "Before you confirm a signing, check the minimum cost to fill the rest of your XI with different players from that market. The preview shows any shortfall and lets you decide whether to sign anyway.",
        ],
        subsections: [
          {
            heading: "Releasing a signing for a full refund",
            items: [
              "Sign someone and their value leaves your budget. Release anyone for a full refund.",
            ],
          },
        ],
      },
      {
        heading: "Filling all eleven for the Money XI final",
        items: [
          "Fill all eleven for your team rating, then play the Money XI final.",
        ],
      },
    ],
    ruleSections: [
      {
        heading: "How your budget is set in each market",
        items: [
          "The Today market is a flat 1,000 million, one billion. The 2015 and 2007 markets cap you at 62 percent of the priciest possible XI for your formation, rounded to the nearest 10 million and never below 100 million. Your budget is always shown on screen.",
        ],
      },
      {
        heading: "Team rating on a curve that tops out at 96",
        items: [
          "Team rating is the average of your eleven ratings, on a ratings curve that tops out at 96.",
        ],
      },
      {
        heading: "One daily board demand worth 10 points",
        items: [
          "One board demand runs per day in each market, worth 10 bonus points if the finished XI meets it. It never blocks a signing.",
        ],
      },
      {
        heading: "Final score: rating, savings and the series",
        items: [
          "Final score is your team rating, plus 1 point for every full 200 million left unspent, plus 10 for meeting the board demand, plus 15 for a series win or 5 for a draw.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Blowing half the cap on a Haaland front line",
        paragraphs: [
          "You take the Today market in a 4-3-3 and blow half the cap on the front line, Haaland through the middle. The defense budget looks grim, so you release a winger and sort the fullback shortlist by Lowest price.",
        ],
      },
      {
        heading: "Bargain fullbacks and a 2 legs to 1 win",
        paragraphs: [
          "The XI rates 82, the daily demand wanted two players under 15 million, and your fullbacks tick it. You edge the Money XI 2 legs to 1 for the full haul.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Saving money at fullback and in goal",
        items: [
          "Strikers and wingers eat budgets. Cheap quality lives at fullback and in goal.",
        ],
      },
      {
        heading: "Veterans as the market's best bargains",
        items: [
          "Veterans are bargains: a 33 year old star costs a fraction of his prime price and still rates well.",
        ],
      },
      {
        heading: "Building toward the demand before spending",
        items: [
          "Check the board demand before spending. Demands like six nationalities are easier to build toward than to retrofit.",
        ],
      },
    ],
    faqs: [
      {
        q: "Is the budget really a billion dollars?",
        a: "On the Today board, yes: exactly one billion, in dollars, which is the currency the real market values are recorded in. On the full world market the priciest possible XI costs well past it, so the squeeze is real. The 2015 and 2007 boards recompute their cap from their own smaller market, 62 percent of the priciest possible XI rounded to the nearest 10 million and never below 100 million, so those eras force the same choices.",
      },
      {
        q: "What is the Money XI?",
        a: "The squad money would buy with no cap at all: the priciest available player in every slot. Your capped team faces it over three legs.",
      },
    ],
  },

  '/rebuild': {
    intro: [
      "Rebuild Challenge drops you into a real club's 2026 squad with a pot sized to the badge and a wheel that decides which shirt you judge next. Spin, keep or sell the man it lands on, and leave the place better than you found it.",
      "The target scales with the job: elite squads need a nudge, modest ones a renovation. Two envelopes land before the first spin, the board's and the finance department's, more arrive as the window goes on, punishment cards wait behind every missed demand, and two computer managers rebuild rival clubs beside you.",
      "Up to four can play on one phone: pass and play, against the CPU, or a mix. Each seat rebuilds its own club through the same window, then every finished XI plays one simulated season, with a table, records and trophies at the end.",
    ],
    headings: {
      howToPlay: "How to play Rebuild Challenge, a free online football rebuild game",
      rules: "Rebuild Challenge rules: seats, envelopes and the rebuild target",
      example: "Rebuild Challenge walkthrough: a modest club chasing Job Done",
      tips: "Rebuild Challenge tips for spins, sales and bidding wars",
      faq: "Rebuild Challenge FAQ: seats, saves and the finance envelopes",
    },
    howToPlaySections: [
      {
        heading: "Choosing your seats for solo or pass and play",
        items: [
          "Say who is playing: just you, or two to four seats on one phone. Seat one is you; tap any other seat to make it a friend (pass and play) or the CPU. The seats lock once the first club is picked.",
        ],
      },
      {
        heading: "Setting a market restriction before the draft",
        items: [
          "Pick a market restriction first: the open market, the top five leagues only, under 25s only, wonderkids only (21 and under) or the bargain bin (nobody over 30 million). It locks the moment you pick a club.",
        ],
        subsections: [
          {
            heading: "Drafting a real club and two opening envelopes",
            items: [
              "Pick a real club, tiered from elite down to modest (only clubs with a complete 2026 squad are offered, so the list moves with the data). At a fuller table each human picks in seat order, no club can be taken twice, and the CPU seats draw clubs from the same tier as the first pick. The board's envelope is open on the desk: its mood, its money and its demands. Then pick one of twenty finance envelopes blind and live with it.",
            ],
          },
        ],
      },
      {
        heading: "Hiring a manager before the first spin",
        items: [
          "Hire a manager or keep the man you have for free. Each of the three candidates gets more out of one kind of player (the under 25s, the over 30s, the defence or the attack), and the number beside each name is what your XI reads with him in charge.",
        ],
      },
      {
        heading: "Spinning the wheel and deciding each shirt",
        items: [
          "SPIN. The wheel draws one of your eleven shirts in a hidden order, and every shirt comes up once (only the second spin power up brings the wheel back to a shirt you already settled).",
          "Keep the man it landed on, or sell him at market value. Selling is final: the scouts bring three prices (a marquee, a solid buy and a cheap seat), promoting a fit from your own squad costs nothing, and a 40 overall is always there for the shirt if you cannot or will not pay.",
        ],
      },
      {
        heading: "Closing the window and kicking off the season",
        items: [
          "When all eleven shirts are settled, the final whistle brings the reckoning: on your own, the rivals' windows and the season sim follow at once. At a fuller table your window shuts, a hand over screen asks for the next player (or the CPU plays its whole window on the spot), and the season kicks off when the last window is shut.",
        ],
      },
    ],
    ruleSections: [
      {
        heading: "Sharing a table of two to four seats",
        items: [
          "At a table of two to four, the windows run one at a time and every seat gets the same eleven spins, plus any second spin its envelopes hand it. No two seats can hold the same club or end up with the same player: everyone at the table's own squad is off your market, and a man an earlier seat signed is gone by the time your list is dealt. The hand over screen shows the shut windows as numbers only, never a board, so nobody sees another seat's XI mid window.",
        ],
      },
      {
        heading: "Running the shared season once every window shuts",
        items: [
          "The shared season is every finished XI plus neutral clubs from the first pick's tier to make six, home and away on a real calendar, with the same goal model as the solo season. It hands out the title, the Golden Boot, the best defence and Rebuild of the year, and records each squad's biggest win, longest unbeaten run and top scorer. Every line is a simulated result or tally and nothing more.",
        ],
      },
      {
        heading: "Setting the pot from the club's tier and the board's mood",
        items: [
          "Pots scale with the club: 200 million at elite clubs, 140 at strong, 100 at mid, 65 at modest. The board's envelope then adds or takes up to 35 million depending on its mood (scaled to the club), sales add to it, and the manager's fee, war premiums and bad envelopes eat it.",
          "The board's mood runs from horrible to great. A great board drops one demand and tops the pot up. A horrible board cuts the pot and adds a fourth demand. Where a club's own money story is documented (Barcelona's sponsorship deal) the envelope says so; everywhere else the board speaks in general terms.",
        ],
        subsections: [
          {
            heading: "Running the wallet into a small overdraft",
            items: [
              "The wallet can run 60 million past zero. Finish in debt and settled shirts are force sold at random, each swapped for the cheapest fit going, until the books balance.",
            ],
          },
        ],
      },
      {
        heading: "Missing demands, punishment cards and new envelopes",
        items: [
          "Demands are things like three under 25s, two marquee buys, a clearout or money in the bank. They are judged on the window as you closed it, before the board's own clawback. Every miss draws a punishment card from a five card deck, without replacement: a forced sale of your best, a random exit, a 25 million clawback, a dressing room turn worth two rating points, and exactly one card that lets it go.",
          "Every second deal, another envelope arrives: from a 40 million TV windfall to a 25 million sponsor scandal, or a power up instead of money (the eight are below).",
        ],
      },
      {
        heading: "Playing the eight power ups",
        items: [
          "A power up sits in your pocket until you play it, and each one is used up when you do. The finance envelope can hold one, and so can any envelope that lands as you go.",
          "Fresh list: ask the scouts for a new three, once, whenever their list is open (not during a part exchange). 20 percent off: your next signing costs a fifth under his value. No war: the rivals stay out of your next signing.",
          "Choose Look within budget to spend a Fresh List replacing the paid offers with up to three other players who fit the shirt and your current cash. Free bench options stay on the list. Rival bids can raise an asking price.",
          "Second spin: between spins, bring the wheel back to a shirt you already settled (not one you bought or borrowed). A man you kept is sold, a squad man you promoted goes back to the bench, and the scouts deal a new list for the shirt.",
          "Veto: at the whistle the board's punishment cards come up face first. Send one back and it is shuffled in with the cards the board has not dealt, and one comes out in its place. It can be the same card, so it is a gamble, and you can always take the cards as they fell instead. You hold one veto at a time, because the whistle only takes one.",
          "Part exchange: when the wheel lands on a man, see the scouts' three before you decide. Take one and your man goes the other way, with the new man 25 percent under his value. Call it off and he stays, but the exchange is gone.",
          "Loan: when the scouts' list is open (not during a part exchange), borrow one of the three for the season at 40 percent of his value. He plays, nobody can sell him, he goes back after the season, and he does not count as a signing for the board's demands.",
          "Sneak peek: see the next envelope before it lands, money or power up, so you know how hard to spend. It lands after your next transfer move or two (a sale, a signing, a loan or a promotion), so the peek is only offered while one can still come, and if the whistle goes first it never arrives.",
        ],
      },
      {
        heading: "Bidding wars, the rebuild target and saving your run",
        items: [
          "Signing a star rated 72 or higher can spark a bidding war. The rival's hidden ceiling is 112 to 157 percent of value: outbid it or walk away, and a man you walk away from is gone from your market for good.",
          "The target is your starting rating plus 2 for elite clubs, 3 for strong, 5 for mid and 7 for modest. A manager's lift only lands on the players who fit him, so no hire covers the target on its own.",
          "The run is written to this phone after every move, not at the end, so a refresh or a locked screen comes back to the same window, and at a table to the same seats and the same seat's turn. One run at a time, on that phone only. Starting again clears it, and a save that cannot be read back exactly opens a fresh run rather than a half restored one.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Setting a modest club's target on a tight pot",
        paragraphs: [
          "A modest club with a 74 rated XI makes the target 81 on a 65 million pot. The board is in a plain mood, the finance envelope is a sell on clause worth 20 million, and you hire the youth coach for 5 million. The first spin lands on the 68 rated left back: an easy sale at 4 million, and the scouts' solid option is a 74 for 18 million.",
        ],
      },
      {
        heading: "Playing the power ups, worked through",
        paragraphs: [
          "Part exchange: the wheel lands on your 71 rated right back, worth 20 million. You play the exchange and the scouts show a 76 rated right back worth 40 million. Take him and he costs 30 million, your man's 20 goes the other way, so the swap costs you 10 million net for five points in the shirt.",
          "Loan: the scouts' three for a hole at centre back include an 80 rated man worth 50 million you could never buy. A loan puts him in the XI for 20 million. If the board wants three signings, though, he is not one of them.",
          "Budget scout: you have 15 million and the winger you want costs 25. Spend a Fresh List to bring in different options at 15 million or less. If a rival bids, decide whether to go higher or walk away.",
          "Second spin: you promoted a 66 rated squad man at left wing early, then an envelope brought 30 million. Play the second spin on that shirt, he goes back to the bench, and the new list has a 74 you can now afford.",
          "Veto: you missed two demands and drew The big sale and The clawback. Send The big sale back and it is shuffled in with itself and the three cards the board has not dealt (Somebody goes, The dressing room turns, The board lets it go). It is about a one in four chance it comes straight back and about one in four it is the safe card, while The dressing room turns costs two points of rating, so it is a real call.",
          "Sneak peek: you are about to go 40 million into the overdraft on a striker. Peek first: the next envelope is a 25 million sponsor scandal, so you take the cheaper option and finish out of debt.",
        ],
      },
      {
        heading: "Deciding whether to keep or sell the star striker",
        paragraphs: [
          "Three spins later the wheel finds your 84 rated striker. Keep him and the rating holds, sell him and 70 million funds two upgrades elsewhere. You keep him, finish 12 million in debt, and one forced sale later the XI still lands on 82. Job Done.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Reading the board's demands before you spin",
        items: [
          "Read the board's demands before the first spin. Three under 25s changes who the scouts' marquee should be, and so does the manager you hired.",
        ],
      },
      {
        heading: "Selling early to fund the late upgrades",
        items: [
          "Sell early, spend late. Money banked from the first spins buys real answers when the wheel finds your weakest shirts.",
        ],
      },
      {
        heading: "Treating the overdraft as a last resort, not a plan",
        items: [
          "The overdraft is a tool, not a plan. Two or three forced sales can undo a whole window's work.",
        ],
      },
      {
        heading: "Avoiding costly wars and thin squad gaps",
        items: [
          "Walk away from wars over players you only half want. Overpaying twice sinks rebuilds.",
          "A 40 overall in one shirt costs you about four rating points across the XI. Promote from the bench first if anyone fits.",
        ],
      },
    ],
    faqs: [
      {
        q: "What order does the wheel spin in?",
        a: "A seeded order fixed when you pick the club, hidden from you, every shirt once. There is no re-spinning to reach your striker early: the second spin power up only brings the wheel back to a shirt you already settled.",
      },
      {
        q: "What is in the envelopes?",
        a: "The board's envelope carries its mood, a change to the pot and the demands. The finance envelope is one of twenty you pick blind: best case is a 60 million takeover, worst is a 35 million clause nobody read, and eight of them hold a power up instead of money. The deck order is seeded per run, so there is no re-rolling your luck.",
      },
      {
        q: "What happens if I miss a board demand?",
        a: "Each miss draws one punishment card from the five card deck, and cards do not go back. Only one of the five is merciful, so a second miss is drawing from four cards that all hurt.",
      },
      {
        q: "What do the grades mean?",
        a: "Target plus 3 or more is Legendary Rebuild, hitting it is Job Done, improving short of it is Some Progress. Level or worse, the game says so.",
      },
      {
        q: "Are the managers real people?",
        a: "No. The three candidates are generated, with a name, a style and a fee, because this game will not put a rating on a real manager it cannot back with a record. Real names as hire options are on the list for a later round, once there is documented data behind them.",
      },
      {
        q: "Who are the rival managers?",
        a: "Two computer personas who rebuild same tier clubs after your window closes, then face you in a simulated six team season, ten games each.",
      },
      {
        q: "Can I play with friends?",
        a: "Yes, on one phone. Pick two to four seats before the first club, make each extra seat a friend or the CPU, and pass the phone between windows. The CPU seat plays the same thinking policy the game's own test harness measures, so it reads the board, prices the scouts' bands and walks away from wars it cannot win. Online play across two phones is not built yet.",
      },
      {
        q: "Can I put the phone down in the middle of a window?",
        a: "Yes. Every move is saved to that phone as you make it, so a refresh, a locked screen or a closed tab comes back to the same window: the same club, the same money, the same settled shirts, the same demands, and at a table the same seats and whoever's turn it was. One run is kept at a time and it never leaves the phone, so starting again clears it and picking the game up on another device starts fresh.",
      },
    ],
  },

  '/dart-draft': {
    intro: [
      "Dart Draft turns squad building into a test of nerve. Call a position, throw a timed dart at a real world map, and draft one of the stuck country's actual players for that slot.",
      "Eleven throws build your XI. Gold ocean zones pay legends and wonderkids, red zones bite, plain water means a hopeless trialist, then you face The Machine.",
    ],
    headings: {
      howToPlay: "How to play Dart Draft, a free online football dart throwing game",
      rules: "Dart Draft rules: throws, accuracy points and the map zones",
      example: "Dart Draft walkthrough: a safe striker and the lifeboat",
      tips: "Dart Draft tips for picking countries and positions",
      faq: "Dart Draft FAQ: nations, positions and The Machine",
    },
    howToPlaySections: [
      {
        heading: "Picking Current Stars, World Cup or All Time mode",
        items: [
          "Pick a mode: Current Stars, World Cup 2026 where only qualified nations count, or All Time with legends.",
        ],
      },
      {
        heading: "Choosing which formation slot to throw for",
        items: [
          "Choose which of the 11 slots in your 4-3-3 to throw for.",
        ],
      },
      {
        heading: "Locking the sweeping line left to right and top to bottom",
        items: [
          "Lock the sweeping line twice, left to right then top to bottom. Tap the map or press Space or Enter on the aim button.",
        ],
      },
      {
        heading: "Hitting a country and picking a player at your position",
        items: [
          "Hit a country and pick from up to 8 of its players at your position: its best four every time, plus others from deeper in the squad that change from dart to dart.",
        ],
      },
      {
        heading: "Filling all eleven and facing The Machine",
        items: [
          "Fill all eleven, then play The Machine over three legs.",
        ],
      },
    ],
    ruleSections: [
      {
        heading: "Getting 11 throws with a faster sweeping crosshair",
        items: [
          "11 throws per game. The camera alternates between the world map and zoomed continent rounds, and the crosshair sweeps faster every throw.",
        ],
      },
      {
        heading: "Scoring accuracy points by country size",
        items: [
          "Accuracy points: 12 to 55 for a country, smaller ones paying more, 40 for a gold zone, 0 for water and red zones.",
        ],
        subsections: [
          {
            heading: "Landing on gold zones, red zones and open water",
            items: [
              "Gold zones offer legends, under 21 wonderkids, a free pick or a mystery gamble. Red zone sharks and storms punish greed.",
            ],
          },
        ],
      },
      {
        heading: "Falling back on the trialist and your one retry",
        items: [
          "Use your one lifeboat re-throw on a shark, open water or a non-qualifying country in World Cup mode. The re-throw keeps the same position.",
        ],
      },
      {
        heading: "Scoring the series and the letter grade bands",
        items: [
          "Final score is accuracy plus XI rating plus 120 for a series win or 60 for a draw. Grades run S at 85 down to F below 54.",
          "League chemistry needs a recorded league. Players with an unknown league can still build chemistry through their nationality.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Opening on the striker slot with a safe country",
        paragraphs: [
          "First throw, striker slot, world map. You lock the vertical line late, stick France, and take a proven forward.",
        ],
      },
      {
        heading: "Deciding when to spend the lifeboat",
        paragraphs: [
          "Later you hit a shark while throwing for left back. Take the 40-rated trialist to save your lifeboat, or spend it to throw again for left back. If a later dart lands in open water after you spend it, take the trialist.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Weighing big countries against tiny ones",
        items: [
          "Big countries are safe darts, tiny ones pay more accuracy points.",
        ],
      },
      {
        heading: "Checking the map first in World Cup mode",
        items: [
          "In World Cup mode check the map first. A dart in a non qualified nation is worth nothing.",
        ],
      },
      {
        heading: "Avoiding costly out of position picks",
        items: [
          "Out of position, a player's rating uses one third of their market value, rounded to the nearest million with a minimum of one million. The offer shows that rating.",
        ],
      },
    ],
    faqs: [
      {
        q: "What if my country has nobody at my position?",
        a: "Every nation still fields a squad: you get its academy prospect, rated 40 to 52 by squad depth, plus real players out of position.",
      },
      {
        q: "Who is The Machine?",
        a: "An AI opponent that drafts its own XI from the same pool after your last throw, then plays you over three legs.",
      },
    ],
  },

  '/career-ladder': {
    intro: [
      "Career Ladder shows a mystery footballer's career one stop at a time, earliest club first. Each rung lists the club, season, stats and that season's market value. Name the player before the ladder runs out.",
      "Early guesses are worth a fortune, late ones are worth crumbs, so every reveal is a small surrender. Play the shared daily or grind Unlimited with its two difficulty pools.",
    ],
    headings: {
      howToPlay: "How to play Career Ladder, a free daily soccer career quiz",
      rules: "Career Ladder rules: guesses, scoring and the daily pool",
      example: "Career Ladder walkthrough: naming Cristiano Ronaldo early",
      tips: "Career Ladder tips for reading value and nationality clues",
      faq: "Career Ladder FAQ: reveal costs and the Legend difficulty",
    },
    howToPlaySections: [
      {
        heading: "Choosing Daily or Unlimited mode",
        items: [
          "Pick Daily for the one ladder everyone shares today, or Unlimited for endless rounds.",
        ],
      },
      {
        heading: "Studying the first career stint",
        items: [
          "Study the first stint: a club, a season, appearances, goals and a value.",
        ],
      },
      {
        heading: "Typing a name from the suggestion list",
        items: [
          "Type at least 2 letters and pick a name from the list. Only listed names submit, so typos never cost you.",
        ],
      },
      {
        heading: "Letting wrong guesses reveal the next stop",
        items: [
          "Wrong guesses reveal the next career stop automatically. You can also reveal one on purpose, for a price.",
        ],
      },
      {
        heading: "Naming the player before the guesses run out",
        items: [
          "Name the player before the guesses run out, and early enough to protect the score.",
        ],
      },
    ],
    ruleSections: [
      {
        heading: "Getting six wrong guesses per ladder",
        items: [
          "You get 6 wrong guesses per ladder. The sixth miss ends the round.",
        ],
      },
      {
        heading: "Scoring from 1000 with wrong guesses and reveals",
        items: [
          "Scoring starts at 1000. Wrong guesses cost 100 each, reveals cost points scaled to career length, and the floor is 100. Giving up scores 0.",
        ],
        subsections: [
          {
            heading: "Revealing the whole career in one go",
            items: [
              "Revealing the whole career burns about 90 percent of the base score whether the ladder has 4 stops or 14.",
            ],
          },
        ],
      },
      {
        heading: "Getting a nationality flag hint at the halfway point",
        items: [
          "A nationality flag hint appears once half the career is showing.",
        ],
      },
      {
        heading: "Resetting the daily ladder and the Legend pool",
        items: [
          "The daily flips at midnight Eastern Time and leans toward the harder half of the pool two days in three. Unlimited adds a Legend pool of pure deep cuts.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Reading a promising first rung at Sporting CP",
        paragraphs: [
          "The first rung reads Sporting CP, a teenager scoring a handful of goals. Promising, but you buy one reveal. The next rung says Manchester United, and the ladder can only really be one man.",
        ],
      },
      {
        heading: "Confirming the name with two stints showing",
        paragraphs: [
          "You type three letters, pick Cristiano Ronaldo, and the ladder unrolls to confirm it. Two stints showing, zero misses, nearly the full 1000 banked.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Reading the value column as a difficulty meter",
        items: [
          "The value column is a difficulty meter. A ladder peaking at 8 million is a journeyman story, not a superstar.",
        ],
      },
      {
        heading: "Spotting nationality clues in the youth clubs",
        items: [
          "Youth clubs and first leagues leak the nationality long before the flag hint appears.",
        ],
      },
      {
        heading: "Buying a cheap reveal over risky guesses",
        items: [
          "A cheap reveal often beats two expensive wrong guesses. Torn between three names? Buy the next rung.",
        ],
      },
    ],
    faqs: [
      {
        q: "How does the reveal cost work?",
        a: "The button always shows the exact price of the next rung. Costs are bigger per rung on short careers, so a full reveal burns about the same anywhere.",
      },
      {
        q: "What is the Legend difficulty in Unlimited?",
        a: "It draws only from the harder half of the pool by peak market value. Same rules, lower fame, much harder ladders.",
      },
    ],
  },

  '/who-am-i': {
    intro: [
      "Somewhere in the player pool a secret footballer is hiding, and every guess tells you how warm you are. Name anyone, and the game scores the similarity between your guess and the secret man from 0 to 100.",
      "Nationality, position, club, age and market value all feed the score, and clue chips show exactly which parts of your guess matched. Follow the heat until 100 clicks.",
    ],
    headings: {
      howToPlay: "How to play Who Am I?, a free online soccer guessing game",
      rules: "Who Am I? rules: scoring weights and the similarity chips",
      example: "Who Am I? walkthrough: closing in on a South American striker",
      tips: "Who Am I? tips for guesses, value arrows and teammates",
      faq: "Who Am I? FAQ: guess budgets, fame levels and the pool",
    },
    howToPlaySections: [
      {
        heading: "Picking a Casual or Expert guess budget",
        items: [
          "Pick a guess budget: Casual gives you 25 tries, Expert only 10.",
        ],
      },
      {
        heading: "Setting the fame level for the secret player",
        items: [
          "Set the fame level: Easy draws from the most famous third, Hard from the least famous third, Normal from the whole pool.",
        ],
      },
      {
        heading: "Opening with any big name from the database",
        items: [
          "Open with any big name. Type 2 or more letters and pick anyone from the database.",
        ],
      },
      {
        heading: "Reading the color coded chips and arrows",
        items: [
          "Read the chips: green matches, yellow is close, arrows point older, younger, pricier or cheaper.",
        ],
        subsections: [
          {
            heading: "Triangulating until the name clicks",
            items: [
              "Keep triangulating until you name him or run dry.",
              "After a counted guess, Continue playing on Home reopens your unfinished round.",
            ],
          },
        ],
      },
    ],
    ruleSections: [
      {
        heading: "Drawing the secret from the top 400 players",
        items: [
          "The secret is always one of the top 400 current players by market value. Guesses can be anyone among over 27,000 names.",
        ],
      },
      {
        heading: "Weighting nationality, position, club, age and value",
        items: [
          "Weights: nationality 22, position group 18 plus 10 for the exact position, same club 25, shared former club 10, up to 15 for age closeness, up to 20 for value closeness.",
        ],
      },
      {
        heading: "Zeroing out those closeness points at the far edge",
        items: [
          "Age points hit zero at 12 years apart, value points hit zero once the values are 10 times apart.",
        ],
        subsections: [
          {
            heading: "Reserving the perfect 100 for the right answer",
            items: [
              "Only the right player scores 100. Everyone else caps at 99.",
            ],
          },
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Opening with Haaland for a warm 38",
        paragraphs: [
          "You open with Haaland and get a 38: position chip green, nation gray, both arrows pointing down. So the secret is a forward, but cheaper, younger and from somewhere else.",
        ],
      },
      {
        heading: "Zeroing in through a shared club link",
        paragraphs: [
          "A young South American striker scores 74 with a past club link. Two forwards later the board flashes 100, with 19 guesses to spare on Casual.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Spending early guesses on famous, varied names",
        items: [
          "Spend the first three guesses on famous names from different continents and positions. Cheap information beats hero shots.",
        ],
      },
      {
        heading: "Following the value arrow as your compass",
        items: [
          "The value arrow is the strongest compass. A 10x gap zeroes those points, so move up or down the market fast.",
        ],
      },
      {
        heading: "Checking teammates after a high scoring guess",
        items: [
          "Same club pays 25. When a guess lands high, run through the teammates first.",
        ],
      },
    ],
    faqs: [
      {
        q: "What does a score in the 80s tell me?",
        a: "Usually nationality, position group and club all matched, or two of those plus close age and value. The chip still gray is your answer.",
      },
      {
        q: "Does the difficulty setting change my guesses?",
        a: "No. Easy, Normal and Hard only decide how famous the secret is. The 25 or 10 guess budget comes from Casual or Expert.",
      },
    ],
  },

  '/world-xi': {
    intro: [
      "World XI deals you eleven random nations, one per slot of your formation, and asks the same question eleven times: can you name a real player from this country who plays this position?",
      "Brazil in goal is a gift. A wing back from a country you have never watched is the whole game. A slot machine reel spins each nation in, so the next headache is always a surprise.",
    ],
    headings: {
      howToPlay: "How to play World XI, a free online soccer nation guessing game",
      rules: "World XI rules: respins, position families and the timer",
      example: "World XI walkthrough: easy slots and one tough respin",
      tips: "World XI tips for time, respins and reading suggestions",
      faq: "World XI FAQ: chemistry bonuses and the season simulation",
    },
    howToPlaySections: [
      {
        heading: "Picking a nation pool, formation, timer and respin budget",
        items: [
          "Choose Expanded, Classic or 2026 Nations, then pick one of 9 formations, a timer (none, 90 seconds or 60 seconds for the whole XI), and your respin budget.",
        ],
      },
      {
        heading: "Drawing your nations in random slot order",
        items: [
          "Hit draw and the reel reveals your nations in random slot order.",
        ],
      },
      {
        heading: "Typing a player who covers the nation and slot",
        items: [
          "Type 2 or more letters and pick a player of that nationality who covers the slot.",
          "The pool uses 2026 and 2025 records. Club, age and value come from each player's latest stored record, so some entries show an older club or age.",
        ],
        subsections: [
          {
            heading: "Bouncing off wrong position picks",
            items: [
              "Wrong position picks bounce off harmlessly with an explanation. Confirmed picks lock for good.",
            ],
          },
        ],
      },
      {
        heading: "Filling all eleven and simulating a season",
        items: [
          "Fill all 11 to win, then check squad value and chemistry, and simulate a season if you are curious. The report has a month by month tab, a player stats tab and a share card with your finish, top scorer and player of the season.",
          "Before you simulate, preview the league match odds for Balanced, Protect the point, or Go for the win. Protect the point trades some wins and losses for draws. Go for the win turns some draws into wins or losses. Both tactics show how Balanced would have finished on the same rolls. Choose Try another approach to replay the season with the same XI.",
        ],
      },
    ],
    ruleSections: [
      {
        heading: "Choosing nations that can cover each slot",
        items: [
          "Expanded uses more nations from the existing player pool, including countries that only cover a few positions. Every drawn nation still needs a player who fits its assigned slot, and all eleven nations are different.",
          "Classic keeps the original depth rule: at least 2 goalkeepers, 2 centre backs, 3 defenders, 3 midfielders and 2 strikers in the database.",
          "2026 Nations uses countries from the tournament that are available in the game. Players come from the existing game pool. The optional season simulation is still a 38-game club league.",
        ],
      },
      {
        heading: "Spending a shared respin budget on tough nations",
        items: [
          "Respins reroll a nation you cannot solve, shared across all slots. You choose your budget before the draw: none, 3, 5 or 10, with 3 as the default.",
          "The count below the nation shows unused player names that fit this slot. If it reaches zero, Replace empty nation (free) changes only this slot to a nation with an unused fitting name, if one is available. Your picks, timer and paid respins stay as they are.",
        ],
      },
      {
        heading: "Matching position families and beating the clock",
        items: [
          "Position families count: wingers cover both flanks, central midfielders cover holding and attacking slots, strikers and centre forwards swap freely, full backs cover wing back slots. Front line winger slots take wingers and wide midfielders only, never wing backs.",
          "The timer covers the whole run, and zero on the clock ends it. The season sim rates your XI out of 100 across a 38 game, 20 team league.",
          "The season report runs month by month with a standout each month, gives every player his appearances, goals, assists, average rating and, for the keeper and back line, the clean sheets in the games he played (goals and assists add up to the team totals), hands out player, young player and goal of the season, and names the one shape or respin the sim says would have moved the finish most, as arithmetic on the same rolls and never a promise. Nobody real is quoted in it.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Filling the easy goalkeeper and striker slots",
        paragraphs: [
          "A 4-3-3 on the 90 second clock. Brazil lands on the goalkeeper slot and Alisson is typed before the reel settles. France at striker is just as friendly.",
        ],
      },
      {
        heading: "Spending a respin to save the centre back slot",
        paragraphs: [
          "Then a nation you barely know lands at centre back. You spend a respin, draw a football heavyweight instead, and squeeze the last name in with four seconds left. The sim rates the squad 78 and hands you a cup.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Banking time on the easy slots first",
        items: [
          "Bank time on the easy slots. In timed modes the clock is the real opponent.",
        ],
      },
      {
        heading: "Spending respins on the thinnest nations",
        items: [
          "Save respins for nations and positions you find hardest. Try Classic if you want deeper player pools while learning the game.",
        ],
      },
      {
        heading: "Reading an empty suggestion list correctly",
        items: [
          "Suggestions only show players from the drawn country, so an empty list means wrong spelling or wrong idea.",
        ],
      },
    ],
    faqs: [
      {
        q: "What does 2026 Nations change?",
        a: "It changes the country draw to nations from the 2026 tournament that have players in the existing game pool. The count on setup shows how many are available. Draws and respins still check positions and keep eleven different nations.",
      },
      {
        q: "What is the chemistry bonus?",
        a: "Extra points for pairs of picked players who share a club or a league. Bragging rights on top of the finish, not a requirement.",
      },
      {
        q: "Is the season simulation random?",
        a: "No. It is seeded by your exact eleven, so the same squad always produces the same rating, finish and storylines. Swap one player and everything reshuffles.",
      },
    ],
  },

  '/player-bingo': {
    intro: [
      "Player Bingo hands you a 5 by 5 board of hard football categories, then reveals real players one at a time, name only. No club, no flag, no position. Tap a tile the player fits to lock it, and complete any line of five for bingo.",
      "The tension is in the taps. A wrong one costs a strike and three strikes end the game, so knowing a player won the Champions League beats vaguely feeling it.",
    ],
    headings: {
      howToPlay: "How to play Player Bingo, a free online soccer bingo game",
      rules: "Player Bingo rules: strikes, lines and the blackout bonus",
      example: "Player Bingo walkthrough: a defender tile and a risky gamble",
      tips: "Player Bingo tips for lines, skips and banking early",
      faq: "Player Bingo FAQ: fitting tiles and the category types",
    },
    howToPlaySections: [
      {
        heading: "Scanning the 24 category tiles and the free square",
        items: [
          "Scan the board: 24 category tiles around a free centre square.",
        ],
      },
      {
        heading: "Deciding whether a revealed player truly fits",
        items: [
          "A name appears. Decide whether he truly fits a tile you actually need.",
        ],
      },
      {
        heading: "Tapping a tile to lock it, or skipping free",
        items: [
          "Tap a tile to lock it with his name, or skip. Skips are free and unlimited.",
        ],
      },
      {
        heading: "Completing a line and banking the win",
        items: [
          "Complete a row, column or diagonal for bingo, then bank the win or keep the board alive.",
        ],
        subsections: [
          {
            heading: "Pushing on for extra lines and the blackout",
            items: [
              "Push on for 100 points per line, a bonus strike, and the full board blackout.",
            ],
          },
        ],
      },
    ],
    ruleSections: [
      {
        heading: "Ending a run after three wrong taps",
        items: [
          "3 strikes end a standard run, and only wrong taps cost strikes.",
        ],
      },
      {
        heading: "Counting all twelve possible lines",
        items: [
          "12 lines are possible: 5 rows, 5 columns and 2 diagonals. The free centre gives four of them a head start.",
        ],
      },
      {
        heading: "Banking the first line or chasing a blackout",
        items: [
          "Your first line banks the win on the spot. Continuing grants a 4th strike and pays 100 points per completed line.",
          "Filling all 24 tiles is a blackout: a 500 point bonus and an instant win.",
        ],
      },
      {
        heading: "Keeping a banked win safe from later busts",
        items: [
          "The deck of players is finite, and busting on strikes after a bingo never takes the banked win away.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Choosing the tile that completes a row",
        paragraphs: [
          "A veteran defender's name comes up. He fits your Champions League Winner tile and a defender tile, but only the defender tile sits on a row with three locks already, so that is the tap. Two players later, bingo.",
        ],
      },
      {
        heading: "Gambling on a second line after a bingo",
        paragraphs: [
          "You gamble on continuing. A rash tap on Played With Messi burns strike three, but the bonus strike keeps you breathing, and a second line takes you out at 200 points with the win safe.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Playing for lines, not for single tiles",
        items: [
          "Play lines, not tiles. A correct tap that helps no line is a wasted player.",
        ],
      },
      {
        heading: "Skipping freely when a fit feels unsure",
        items: [
          "When less than sure, skip. The deck is long, the strikes are not.",
        ],
      },
      {
        heading: "Building the centre row, column and both diagonals",
        items: [
          "The centre row, centre column and both diagonals need only four real tiles each. Build there first.",
        ],
      },
      {
        heading: "Banking early when two strikes are showing",
        items: [
          "Bank the first bingo if you are already carrying two strikes.",
        ],
      },
    ],
    faqs: [
      {
        q: "Is every revealed player guaranteed to fit my board?",
        a: "No. Plenty of names fit nothing you have open, which is why skips are free and confident wrong taps are the real killer.",
      },
      {
        q: "What kinds of categories appear?",
        a: "Clubs a player has appeared for, nationalities, positions, value bands, age brackets, World Cup and Champions League winners, and quirks like sharing a pitch with Messi.",
      },
      {
        q: "Do loans count on the club squares?",
        a: "Yes. Club squares count senior first teams, loans included, and each club only once. Tyler Morton (Liverpool, then Blackburn Rovers and Hull City on loan, then Lyon) has played for four clubs. Youth and B teams do not count.",
      },
      {
        q: "Which red cards count on the sending-off square?",
        a: "A verified straight red or second yellow in a senior club or international match counts. Squares that combine appearances or cards in a season use club season totals.",
      },
    ],
  },

  '/alphabet-sprint': {
    intro: [
      "A letter drops, you name a footballer whose surname starts with it, and the clock does not care about your feelings. Alphabet Sprint is pure recall at speed: no suggestions, no autocomplete, no safety net.",
      "Every correct name is a point, streaks pay bonuses, and each player can only be used once per run. It is the rare trivia game where typing speed is a real skill.",
    ],
    headings: {
      howToPlay: "How to play Alphabet Sprint, a free online soccer naming game",
      rules: "Alphabet Sprint rules: scoring, letters and the streak bonus",
      example: "Alphabet Sprint walkthrough: a fast Classic mode streak",
      tips: "Alphabet Sprint tips for speed, letters and skipping",
      faq: "Alphabet Sprint FAQ: rejected answers and impossible letters",
    },
    howToPlaySections: [
      {
        heading: "Picking a Relaxed, Classic or Insane pace",
        items: [
          "Pick a pace: Relaxed is 75 seconds, Classic is 45, Insane is 20.",
        ],
      },
      {
        heading: "Typing a surname for the letter shown",
        items: [
          "A big letter appears. Type a player whose surname starts with it and press Enter.",
        ],
        subsections: [
          {
            heading: "Adding a first name when a surname is shared",
            items: [
              "A bare surname works when it can only mean one player. If several share it, the game asks for the full name without saying who they are.",
            ],
          },
        ],
      },
      {
        heading: "Skipping a letter for free at a cost",
        items: [
          "Skip any letter for free, but the skip resets your streak.",
        ],
      },
      {
        heading: "Racking up names until the clock dies",
        items: [
          "Rack up names until the clock dies, then chase your saved best.",
        ],
      },
    ],
    ruleSections: [
      {
        heading: "Scoring points and the every fifth streak bonus",
        items: [
          "Scoring is 1 point per correct player, and every 5th correct answer in a row pays 2.",
        ],
      },
      {
        heading: "Reading the letter from a player's surname",
        items: [
          "Surnames decide the letter: Kylian Mbappe answers M, not K, and suffixes are skipped, so Vinicius Junior counts under V.",
        ],
      },
      {
        heading: "Weighting letters and grading Gold, Silver, Bronze",
        items: [
          "Letters are weighted by how many unused players they hold, never repeat back to back, and any letter with fewer than 5 pool players never appears.",
          "The pool is every named player in this season's market table, about 5,500 of them, so if he is playing somewhere real right now he counts. Cover every playable letter for Gold, 75 percent for Silver, 50 percent for Bronze.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Chaining a fast start on Classic mode",
        paragraphs: [
          "Classic mode, 45 seconds. M drops and Mbappe is in before the letter finishes animating. S brings Saka, B brings Bellingham, and the streak builds.",
        ],
      },
      {
        heading: "Skipping a blank and still earning a badge",
        paragraphs: [
          "Your fifth straight answer pays double. Then K lands, your mind goes blank, and you skip, swallowing the streak reset. Eleven names later it is 13 points and a Silver badge.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Typing surnames only to save seconds",
        items: [
          "Type surnames only. Haaland beats Erling Haaland by half a second, and seconds are the currency.",
        ],
      },
      {
        heading: "Keeping fallback names ready for deep letters",
        items: [
          "Keep go-to names ready for the deep letters, because the wheel favors letters with lots of players left.",
        ],
      },
      {
        heading: "Resolving the ambiguity message quickly",
        items: [
          "If the ambiguity message appears, add a first name to the most famous option and resubmit. Do not freeze.",
        ],
      },
      {
        heading: "Skipping instead of freezing on a blank",
        items: [
          "Skipping is not failing. Four blank seconds cost more than any streak bonus returns.",
        ],
      },
    ],
    faqs: [
      {
        q: "Why was my answer rejected?",
        a: "Usually the surname does not start with the shown letter, the player was already used this run, or he is not in this season's market table (about 5,500 current players; retired players and youth prospects without a value are not in it). Accents and hyphens are forgiven.",
      },
      {
        q: "Do impossible letters like Q or X come up?",
        a: "No. Letters with fewer than 5 pool players are removed from the wheel before the run starts, so you are never stuck on an unanswerable letter.",
      },
    ],
  },

  '/clue-auction': {
    intro: [
      "Clue Auction is a detective game with a budget. A secret footballer is drawn, you hold a bank of 100 points, and every scrap of information has a price. Whatever you have not spent when you name him is your score.",
      "Buy nothing and guess cold for the perfect 100, or shop your way to certainty and keep the change. Wrong guesses burn points too, so bravado is not free either.",
    ],
    headings: {
      howToPlay: "How to play Clue Auction, a free online soccer guessing game",
      rules: "Clue Auction rules: the bank, clue prices and the secret pool",
      example: "Clue Auction walkthrough: cheap clues and a club initial",
      tips: "Clue Auction tips for buying clues and timing your guess",
      faq: "Clue Auction FAQ: unavailable clues and the secret player pool",
    },
    howToPlaySections: [
      {
        heading: "Browsing the eight priced clues in the shop",
        items: [
          "Browse the clue shop: eight clues, each priced, each selling once.",
        ],
      },
      {
        heading: "Buying the clues your scouting values most",
        items: [
          "Buy what your inner scout values, maybe the age bracket for 10 or the current club for 35.",
        ],
      },
      {
        heading: "Guessing the secret player at any time",
        items: [
          "Guess whenever you like: type 2 or more letters and pick a name from the list.",
        ],
        subsections: [
          {
            heading: "Losing points on a miss, banking on a hit",
            items: [
              "Miss and you lose 10 points but keep digging. Hit and you bank everything left.",
            ],
          },
        ],
      },
      {
        heading: "Watching the case close at zero points",
        items: [
          "If the bank reaches zero, the case closes and the secret man walks.",
        ],
      },
    ],
    ruleSections: [
      {
        heading: "Starting the bank at 100 points",
        items: [
          "The bank starts at 100 and doubles as your final score. Wrong guesses cost 10 each.",
        ],
      },
      {
        heading: "Setting a price on all eight clues",
        items: [
          "Clue prices: nationality 25, current club 35, one former club 30, club initial 20, position 15, age bracket 10, value band 10, career club count 10.",
          "The menu totals 155 against your 100, so buying everything is impossible, and a clue can only be bought while you hold more than its price.",
        ],
      },
      {
        heading: "Drawing the secret from the top 400 players",
        items: [
          "The secret is one of the top 400 current players by value. Clues with no real data, like a former club for a one club man, show as unavailable rather than invented.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Buying the two cheapest clues first",
        paragraphs: [
          "You open with the two cheapest clues. Age bracket says 21 to 24, value band says 80 to 120 million dollars. That is a short list of wonderkids, and you still hold 80.",
        ],
      },
      {
        heading: "Settling the case with the club initial",
        paragraphs: [
          "A confident stab misses, down to 70. The club initial for 20 settles the argument, and you name him with 50 banked. Middling, but far better than bankruptcy.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Buying the cheap clues for the best value",
        items: [
          "The 10 point clues are the value buys. Age plus value band shrinks the pool enormously for the price of two misses.",
        ],
      },
      {
        heading: "Saving the current club clue for last",
        items: [
          "Save the 35 point current club for last. The cheap clues often make it unnecessary.",
        ],
      },
      {
        heading: "Guessing once the field is down to two",
        items: [
          "Down to two candidates? A guess costs the same 10 as a cheap clue and settles it instantly.",
        ],
      },
    ],
    faqs: [
      {
        q: "Why is a clue locked as not available?",
        a: "There is no real data behind it, most often a former club for a player who has only ever had one club. The game never invents information.",
      },
      {
        q: "Who can the secret player be?",
        a: "One of the top 400 current players by market value, the same pool the Who Am I game uses. New cases never repeat the previous secret, and your best win saves on this device.",
      },
    ],
  },

  '/rarity-round': {
    intro: [
      "Rarity Round flips trivia upside down. Anyone can name a Ballon d'Or winner. The question is whether you can name one nobody else would think of, because here the obvious answer scores worst.",
      "Five categories per run, every answer checked against real soccer data, plus a mirror mode called Crowd Says where fame wins instead. Same prompts, opposite instincts.",
    ],
    headings: {
      howToPlay: "How to play Rarity Round, a free daily soccer trivia game",
      rules: "Rarity Round rules: fame ranks, Goalless runs and the daily set",
      example: "Rarity Round walkthrough: a forgotten Ballon d'Or winner",
      tips: "Rarity Round tips for obscurity and the Crowd Says mode",
      faq: "Rarity Round FAQ: valid answers and the daily ranking",
    },
    howToPlaySections: [
      {
        heading: "Choosing Daily or Unlimited categories",
        items: [
          "Choose Daily for the 5 categories everyone shares today, or Unlimited for a random 5.",
          "Rarity Round and Crowd Says each save their own Daily progress on this device. For example, if you lock in your answer to round two and reload, you return to that answer and its earned points.",
        ],
      },
      {
        heading: "Picking Rarity Round or Crowd Says scoring",
        items: [
          "Pick a scoring mode: Rarity Round rewards obscurity, Crowd Says rewards fame.",
        ],
      },
      {
        heading: "Typing a valid answer for each prompt",
        items: [
          "Read the prompt, type 2 or more letters and choose a name from the search results. Club, country, position and price rounds use our market-value archive, which is missing some historical players. Ballon d'Or rounds use the winners list.",
        ],
        subsections: [
          {
            heading: "Locking in to see the fame rank",
            items: [
              "Lock it in to see your pick's fame rank, the best possible answer, and what everyone else said.",
            ],
          },
        ],
      },
      {
        heading: "Finishing five rounds and checking your rank",
        items: [
          "Finish all 5 rounds for your total, then check your rank among today's players.",
        ],
      },
    ],
    ruleSections: [
      {
        heading: "Scoring every answer by its fame rank",
        items: [
          "Each answer scores 0 to 100 by fame rank in the category's full pool: the most famous valid answer scores 100, the most obscure 0.",
        ],
      },
      {
        heading: "Chasing a Goalless run or the 500 ceiling",
        items: [
          "In Rarity mode points are bad and 0 across 5 rounds is the perfect Goalless run. In Crowd Says points are good and 500 is the ceiling.",
        ],
      },
      {
        heading: "Resetting the daily categories at midnight",
        items: [
          "The daily set changes every day at midnight Eastern Time, drawn from 36 categories covering clubs, nationalities, positions, price tags and Ballon d'Or winners.",
          "Only valid answers can be locked in, so the risk is never being wrong, only being obvious.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Digging up a forgotten Ballon d'Or winner",
        paragraphs: [
          "The prompt asks for a Ballon d'Or winner. Messi is what the planet says, near maximum points, a disaster in Rarity mode. You dig up a forgotten winner instead, someone like Igor Belanov from 1986, and score close to zero. Beautiful.",
        ],
      },
      {
        heading: "Naming a rotation defender over the galacticos",
        paragraphs: [
          "Next: name a player who has played for Real Madrid. You skip the galacticos for a rotation defender from a decade ago, and your five round total of 74 lands top ten today.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Thinking in decades for near zero answers",
        items: [
          "Think in decades. Long retired and briefly relevant names are where the near zero answers live.",
        ],
      },
      {
        heading: "Trusting the first name in Crowd Says",
        items: [
          "In Crowd Says, do not overthink. The first name a casual fan would blurt out is usually the right play.",
        ],
      },
      {
        heading: "Reading every reveal to sharpen the next run",
        items: [
          "Read every reveal. Seeing the rarest answer and the crowd's picks is how your next run gets sharper.",
        ],
      },
    ],
    faqs: [
      {
        q: "What is a Goalless run?",
        a: "The Rarity mode perfect game: five valid answers so obscure they each scored 0. Rare enough that the result screen treats it like a trophy.",
      },
      {
        q: "How does the daily ranking work?",
        a: "When you finish, your total is compared against everyone who completed today's run, and you get a live standing, like number 4 of 31 players today.",
      },
    ],
  },

  '/missing-xi': {
    intro: [
      "One famous real lineup, ten names showing, one tile blank. Missing XI asks the simplest question in football trivia: who is missing? Champions League finals, World Cup finals, Euros deciders and iconic title run-ins all take a turn.",
      "You get three guesses and a ladder of hints that never repeat what the card already shows. Nail it first time for the full 100.",
    ],
    headings: {
      howToPlay: "How to play Missing XI, a free daily soccer lineup quiz",
      rules: "Missing XI rules: scoring, hints and the daily puzzle",
      example: "Missing XI walkthrough: naming Mascherano at centre back",
      tips: "Missing XI tips for reading lineups and formations",
      faq: "Missing XI FAQ: real lineups and the daily reset",
    },
    howToPlaySections: [
      {
        heading: "Reading the match card details",
        items: [
          "Read the match card: competition, score line, venue, formation and whose XI you are looking at.",
        ],
      },
      {
        heading: "Studying the pitch for the blank tile",
        items: [
          "Study the pitch. Ten tiles carry names, one shows only a position and a question mark.",
          "In Full XI, the optional Scouting Challenge gives you one report. Select an empty shirt and open its report to see three candidates. Get the pick right to fill the shirt with an assist, or miss and lock that shirt. Three and six unaided recalls each earn another report.",
        ],
      },
      {
        heading: "Searching the database for your guess",
        items: [
          "Search the player database and lock in your guess for the missing man.",
        ],
        subsections: [
          {
            heading: "Unlocking a new hint after each miss",
            items: [
              "Each miss unlocks a new hint before the next try. Three misses reveals the answer.",
            ],
          },
        ],
      },
      {
        heading: "Playing the daily lineup or the archive",
        items: [
          "Play the shared daily lineup, then raid the archive in Unlimited.",
          "Your unfinished Unlimited lineup stays in this browser. Choose New Lineup to draw another from the archive.",
        ],
      },
    ],
    ruleSections: [
      {
        heading: "Scoring three guesses on a falling scale",
        items: [
          "3 guesses per puzzle: 100 points on the first, 70 on the second, 40 on the third, 0 for a miss or a give up.",
        ],
      },
      {
        heading: "Unlocking hints that never repeat the card",
        items: [
          "Hints add new information only: a club lineup hints the missing player's nationality, a national team lineup hints his club at the time, then comes the first letter of his surname.",
        ],
      },
      {
        heading: "Sharing the daily puzzle and the Unlimited archive",
        items: [
          "The daily puzzle is the same lineup and same blanked player for everyone, changing at midnight Eastern Time.",
          "Unlimited draws from an archive of over 200 hand checked real lineups, with the blanked position varying between runs. Repeating a name you already tried never burns a guess.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Reading a 2011 Champions League final card",
        paragraphs: [
          "The card reads 2011 Champions League Final, Barcelona 3-1 Manchester United, Wembley. The blank sits at centre back beside Pique. Puyol is the reflex answer, but he started that night on the bench.",
        ],
      },
      {
        heading: "Naming Mascherano over the reflex answer",
        paragraphs: [
          "The actual partner was Javier Mascherano, a midfielder moonlighting at centre back in a European final. Land it first try for the full 100 and a fact to correct people with forever.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Reciting the famous XI before searching",
        items: [
          "Recite the famous XI before searching. The blank is usually the name memory skips, a full back or the holding midfielder, not the star.",
        ],
      },
      {
        heading: "Reading the formation label for a clue",
        items: [
          "Use the formation label. A 4-2-3-1 tells you exactly what job the blank tile is doing.",
        ],
      },
      {
        heading: "Waiting for the hint before guess two",
        items: [
          "Never rush guess two. Wait for the hint, cross reference the era, then commit.",
        ],
      },
    ],
    faqs: [
      {
        q: "Are the lineups actually real?",
        a: "Yes. Every XI is a hand checked starting lineup from a real match, surprise selections included, which is what makes some blanks so cruel.",
      },
      {
        q: "Is my daily puzzle the same as everyone's?",
        a: "Same lineup, same hidden player, worldwide, until the next puzzle arrives at midnight Eastern Time.",
      },
    ],
  },

  '/sports-bingo': {
    intro: [
      "Sports Bingo hands you a 5 by 5 card of football conditions, a goalkeeper, a Brazilian, someone worth 100M plus, and opens ten packs of real players on a timer. Your job is spotting which squares each pack can claim before it closes.",
      "The marking is the whole skill. Nothing is claimed for you: a pack sits open for fifteen seconds, you scan five real players and their real attributes, and every square you can justify, you tap. When the next pack opens, the old one is gone for good.",
      "Play the shared daily card, run unlimited fresh cards, race a CPU on the same card with the same packs and its own board, or pass one phone round a table of two to four, each with your own card, all hearing the same packs, with your own pick of what the squares can be.",
    ],
    headings: {
      howToPlay: "How to play Sports Bingo, a free daily football pack opening game",
      rules: "Sports Bingo rules: conditions, scoring and the versus mode",
      example: "Sports Bingo walkthrough: one player claiming five squares",
      tips: "Sports Bingo tips for scanning packs and timing closes",
      faq: "Sports Bingo FAQ: the daily card and completable packs",
    },
    howToPlaySections: [
      {
        heading: "Picking daily, unlimited, versus CPU or pass the device",
        items: [
          "Pick a mode: the daily card (one shared card and pack run per day), unlimited, versus the CPU at one of three levels, or pass the device for two to four of you on one phone.",
        ],
      },
      {
        heading: "Setting up a shared phone table",
        items: [
          "Choose two to four seats and name them. Any seat can be a CPU instead, at casual, sharp or ruthless. Then pick which families the squares may come from (positions, ages, values, goals and assists, nationalities, leagues), a difficulty (relaxed, standard or quick, which is how long a pack stays open), and what wins: first line or full card.",
        ],
        subsections: [
          {
            heading: "Taking turns and passing the phone",
            items: [
              "Everyone gets their own card and the same ten packs. On every pack each seat takes a turn in order: the hand over screen shows only whose turn is next, you tap ready, turn the pack up one player at a time, claim every square a player turned up satisfies before the clock runs out, then pass the phone. CPU seats take their turn on their own.",
            ],
          },
        ],
      },
      {
        heading: "Opening ten timed packs of five players",
        items: [
          "Ten packs of five real players open one at a time, each on a fifteen second timer. You can close a pack early once you have milked it.",
        ],
        subsections: [
          {
            heading: "Tapping every square a pack satisfies",
            items: [
              "While a pack is open, tap every square that someone in the pack satisfies. A wrong tap shakes and costs nothing but time.",
            ],
          },
        ],
      },
      {
        heading: "Scoring squares, lines and the blackout",
        items: [
          "After the tenth pack the card is scored: squares, lines and the blackout bonus.",
        ],
      },
    ],
    ruleSections: [
      {
        heading: "Reading the 24 conditions and free centre",
        items: [
          "The card holds 24 conditions plus a free centre. Conditions cover position, age, market value, nationality, league, and season output, all read from the same verified player data the rest of the site runs on.",
        ],
      },
      {
        heading: "Claiming a square only while its pack is open",
        items: [
          "A square can only be claimed while a pack containing a matching player is open. Closed packs never come back.",
        ],
      },
      {
        heading: "Awarding points and facing off against the CPU",
        items: [
          "Scoring: 3 points per marked square, 2 per completed row, column or diagonal, and a blackout lands exactly 100.",
          "Versus mode: the CPU plays the identical card and packs on its own board, and most squares after pack ten wins.",
        ],
      },
      {
        heading: "Guaranteeing every card is completable",
        items: [
          "Every card is completable: the pack run is checked at deal time so each condition on the card has at least one matching player somewhere in the ten packs. At a table that holds for every seat's card against the shared packs.",
        ],
      },
      {
        heading: "Winning with friends on one phone, and the tie rule",
        items: [
          "First line means a full row, column or diagonal, the free centre counting. Full card means most squares after pack ten, and a blackout ends it early. The game ends after the round in which somebody met the goal, so every seat has heard the same packs.",
          "Level on the goal, the seat that got there having turned up fewer players wins. Still level, more squares wins. Still level, the win is shared. If nobody met the goal in ten packs, most squares wins, shared when level.",
        ],
      },
      {
        heading: "Custom cards and what happens when a pick is too thin",
        items: [
          "The bank holds 33 conditions in six families. Only a pick worth 24 or more can fill a card by itself, so you can drop nationalities, or leagues, or positions, or one or two of ages, values and goals and assists. A thinner pick fills what it can and tops every card up from the families you dropped, and both the setup screen and the turn screen say exactly how many squares that is. A card is never dealt short.",
        ],
      },
    ],
    exampleSections: [
      {
        heading: "Claiming five squares from one loaded player",
        paragraphs: [
          "Pack three opens: a 21 year old Brazilian winger worth 45M with 11 goals. That one player claims Age 21 or younger, A Brazilian, A winger, Worth 40M plus and 10 plus goals, if all five sit on your card and you spot them in time.",
        ],
      },
      {
        heading: "Missing one square and losing to the CPU",
        paragraphs: [
          "You tap four of them before the clock runs out, miss the goals square, and the pack closes. Seven packs later you finish on 19 squares and 4 lines: 65 points, and the ruthless CPU beat you by two squares.",
        ],
      },
      {
        heading: "Two seats, first line, and the fewer players rule",
        paragraphs: [
          "Sam and Ana set up a two seat table, first line, standard pace, with nationalities dropped: the five remaining families offer 25 conditions, so both cards fill without a top up. Pack four opens for Sam. She turns up three players and the third, a 31 year old Premier League centre back worth 25M, completes her top row through Age 30 or older. That is 18 players turned up in all, three full packs and three of this one, so her card is marked as done at 18.",
          "Ana takes her turn on the same pack, turns up all five and completes a diagonal off the fifth: 20 players. The round is over and both have a line, so the game ends. Sam got there having turned up fewer players, so Sam wins. Had both needed all five, more squares would have decided it, and level on that too it would be shared.",
        ],
      },
    ],
    tipSections: [
      {
        heading: "Reading the card before the first pack",
        items: [
          "Read the card before the first pack opens. Knowing your rare squares (a goalkeeper, worth 100M plus) means you never let one slip by.",
        ],
      },
      {
        heading: "Scanning every attribute line, not just the name",
        items: [
          "One great player can claim four or five squares. Scan every attribute line, not just the name.",
        ],
      },
      {
        heading: "Waiting to close packs with squares still open",
        items: [
          "Do not close packs early while broad squares are still open. The timer is generous exactly so the scan is doable.",
        ],
      },
      {
        heading: "Claiming as you turn players up at a table",
        items: [
          "At a table, claim as you go rather than turning the whole pack up first: a line completed on the third player beats one completed on the fifth.",
        ],
      },
    ],
    faqs: [
      {
        q: "Is the daily card the same for everyone?",
        a: "Yes. One card and one pack sequence per Eastern Time date, shared worldwide, so daily scores compare fairly.",
      },
      {
        q: "Can we play on one phone?",
        a: "Yes. Pass the device seats two to four people on one phone, with CPU tempers filling any seat you like. Everyone gets their own card and hears the same ten packs, turns run seat by seat on every pack, and the hand over screen shows only whose turn is next. A game you leave mid way is offered again when you come back.",
      },
      {
        q: "Can we choose what the squares are about?",
        a: "Yes, at a pass the device table. Keep or drop any of the six families. A pick that cannot fill 24 squares is topped up from the dropped families and the screen says how many squares that is.",
      },
      {
        q: "Are the players real?",
        a: "Every player in every pack is a real footballer from the same verified market data the rest of the site uses, and every condition reads their real attributes.",
      },
      {
        q: "Can the card be impossible?",
        a: "No. At deal time the ten packs are checked against the card, and any condition nothing satisfies gets a matching player dealt in.",
      },
    ],
  },
};
