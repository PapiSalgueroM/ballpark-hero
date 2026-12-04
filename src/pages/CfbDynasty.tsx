import { GameNavbar } from '@/components/game/GameNavbar';
import { GameHelp } from '@/components/game/GameHelp';
import CfbDynastyBoard from '@/components/cfb-dynasty/CfbDynastyBoard';
import { GameNav } from '@/components/game/GameNav';
import PageSeo from '@/components/seo/PageSeo';
import GameSeoContent from '@/components/seo/GameSeoContent';

const CfbDynasty = () => {
  return (
    <>
      <PageSeo
        title="CFB Dynasty - College Football Program Sim | DoUKnowBall"
        description="Run a real college program with NIL recruiting, the transfer portal, conference title races, Heisman winners and a Playoff that expands from 12 to 24 teams in 2027."
        path="/cfb-dynasty"
      />
      <div className="min-h-screen bg-background text-foreground">
        <GameNavbar />
        <div className="relative z-10 mx-auto w-full max-w-4xl"><GameHelp /></div>
        <main id="dukb-main" className="container max-w-2xl mx-auto px-4 py-6 pb-20">
          <div className="text-center mb-4">
            <h1 className="text-2xl font-display font-bold text-primary">CFB Dynasty</h1>
            <p className="text-xs text-muted-foreground mt-1">
              Real schools. Fictional stars. The portal never sleeps and neither do you.
            </p>
          </div>
          <CfbDynastyBoard />
          <GameSeoContent
          pageHasOwnH1
            title="CFB Dynasty: the College Program Sim"
            description="Take over one of 44 real programs across the SEC, Big Ten, ACC, Big 12 and beyond. Every player is a generated recruit with a class year. Freshmen develop, seniors graduate, elite juniors declare early, and the transfer portal gives you another way to reload. Manage an NIL budget, chase conference championships and play a 12-team national bracket in 2026 before the field expands to 24 in 2027."
            howToPlay={[
              'Pick a real program; its prestige sets your talent pipeline and NIL power.',
              'Play the 12-week season: four non-conference games, then the conference race.',
              'Check the results or Roster after weeks 3, 6, 9 and 12. Player ratings can rise with development or fall if form dips, and the new ratings carry into the next game.',
              'Use Played week to reopen a score and any recorded rating changes from this regular season.',
              'Finish top two in the conference to reach the title game and lock a Playoff bid.',
              'Play for a national title. The starting season has 12 teams and four byes. From 2027 the field has 24 teams and eight byes.',
              'Open the full recruiting office from the recap. Filter by position or stars, evaluate high school players and make offers before signing week.',
              'Meet with potential transfers and spend the rest of the same NIL budget in the portal. Check career badges for completed recruiting and title milestones.',
            ]}
            examples={[
              'Take Boise State from the Group of Five to a national title',
              'Land a 5-star QB whose scouted 88 turns out to be a 79',
              'Lose your Heisman runner-up to the draft and reload through the portal',
              'Go back-to-back with Georgia and start the dynasty argument',
            ]}
          />
          <GameNav />
        </main>
      </div>
    </>
  );
};

export default CfbDynasty;
