import { GameNavbar } from '@/components/game/GameNavbar';
import { GameHelp } from '@/components/game/GameHelp';
import { mlbHallHelpRules } from '@/lib/mlbCareerHall';
import { US_BANK_HELP_RULE } from '@/lib/usCareerBank';
import { US_COACH_RETIRE_HELP_RULE } from '@/lib/usCoachRetirement';
import { US_DIRTY_MONEY_HELP_RULE } from '@/lib/careerDirtyMoney';
import { US_SHOP_HELP_RULE } from '@/lib/usCareerAnnualBenefits';
import MlbMyCareerBoard from '@/components/mlb-my-career/MlbMyCareerBoard';
import { GameNav } from '@/components/game/GameNav';
import PageSeo from '@/components/seo/PageSeo';
import GameSeoContent from '@/components/seo/GameSeoContent';
import styles from './MlbMyCareer.module.css';

const RETIREMENT_HELP = 'After your first season, you can retire from the season screen or during contract talks. Confirming keeps your stats and ends your playing career. You can then apply for a coaching job.';

const MlbMyCareer = () => {
  return (
    <>
      <PageSeo
        title="MLB My Career - Live a Whole Career | DoUKnowBall"
        description="Create a prospect, join a real MLB team, and live a full career: season stat lines, contracts, injuries, rings and a legacy verdict that decides if Cooperstown calls."
        path="/mlb-my-career"
      />
      <div className="min-h-screen bg-background text-foreground">
        <GameNavbar />
        <div className="relative z-10 mx-auto w-full max-w-4xl"><GameHelp firstVisit extraRules={[...mlbHallHelpRules(), RETIREMENT_HELP, US_BANK_HELP_RULE, US_COACH_RETIRE_HELP_RULE, US_DIRTY_MONEY_HELP_RULE, US_SHOP_HELP_RULE]} className="inline-flex min-h-11 min-w-11 items-center justify-center" /></div>
        <main id="dukb-main" tabIndex={-1} className={`container max-w-2xl mx-auto px-4 py-6 pb-20 ${styles.career}`}>
          <div className={`text-center mb-4 ${styles.heading}`}>
            <h1 className="text-2xl font-display font-bold text-primary">MLB My Career</h1>
            <p className="text-xs text-muted-foreground mt-1">
              Draft day to the farewell tour. Every offseason bends the career.
            </p>
          </div>
          <MlbMyCareerBoard />
          <GameSeoContent
          pageHasOwnH1
            title="MLB My Career: the Player Life Sim"
            description="Build a fictional prospect and live a whole MLB career inside the real league. Archetypes drive realistic season lines, choices drive everything else, and the legacy verdict at the end tells you exactly what your career meant."
            howToPlay={[
              'Create your player: name, one of 11 positions from starting pitcher to designated hitter, and an archetype.',
              'Your setup stays in this browser if you leave before starting the draft.',
              'Pick your league first: today\'s MLB, or the 2004 throwback with the Expos in Montreal and the Anaheim Angels.',
              'Play each season for a realistic stat line driven by rating, health and team quality.',
              'Your overall can rise or fall during the season. The sim rolls the full season in one go, then the result and Career Log show how your rating changed.',
              'Up to three decisions land every offseason, one card at a time: contracts, trades, surgeries, fame. A card you just saw rests for a while (press moments follow your season, so those can come right back).',
              'Open the Bank when you like: savings that pays 2.5% a season, a market of five moving prices, a statement, the clubhouse card school and the shop.',
              'The News box carries the paper, your SocialGram and your draft class rival\'s card. The Trophy Case holds 26 badges, lit off the facts of your career.',
              RETIREMENT_HELP,
              'Stack awards and rings, fight the aging curve, and answer the retirement talk when the rating slips: stop, one more year, or a farewell season. Then the verdict and the Hall of Fame ballot.',
            ]}
            examples={[
              'A generational talent who delivers on every ounce of hype',
              'A late pick who grinds into a franchise legend',
              'Leaving home for the biggest contract in league history',
            ]}
          />
          <GameNav />
        </main>
      </div>
    </>
  );
};

export default MlbMyCareer;
