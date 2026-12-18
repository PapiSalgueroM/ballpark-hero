import { Link } from 'react-router-dom';
import { GameNavbar } from '@/components/game/GameNavbar';
import { GameHelp } from '@/components/game/GameHelp';
import FrontOfficeBoard from '@/components/front-office/FrontOfficeBoard';
import { GameNav } from '@/components/game/GameNav';
import PageSeo from '@/components/seo/PageSeo';
import GameSeoContent from '@/components/seo/GameSeoContent';
import { hostCareerRules } from '@/lib/gmCareerFace'; /* Round 1550: the help's part of the career, not the whole host */
/* Round 1542: who scored and the season's awards, from the rules themselves (the board holds the same module) */
import { nflStatsHelp } from '@/lib/nflSeasonStats';

/* Round 1130. A page that has a guide never renders the howToPlay prop below (GameSeoContent keeps it as a
   fallback only), and this page's guide is another round's file this week. So the opening rating rule reaches
   the ? panel through GameHelp's extraRules, the way Soccer Career's derbies do: a rule the guide later carries
   word for word shows once. */
const FRONT_OFFICE_RATING_RULES = [
  'New opening ratings read a quarterback, back, receiver or tight end on three things: how well he played, how much of the work he carried and what he produced a game in 2025. A back who carried the full load all year gets credit for it that a backup who looked sharp on sixty carries does not.',
  'A fullback is not rated as a ball carrier, so he sits low on the running back shelf with the e for limited evidence.',
  'On a full roster, choose Two tight ends for one regular-season game. One back, two receivers and two tight ends give a small simulated blocking boost, but can replace a stronger receiver or back. If you are short at kickoff the usual lineup plays.',
  "After regular-season weeks, ratings can rise or fall one point at a time. Check your club's changes with the league scores. Pick a played week to see its score and rating changes. Players carry their ratings into next season.",
] as const;

/* Round 1533: the career rules (fired is a chapter, not the end), beside the rating rules in the ? panel. Built inside
   the component, never at module scope, and the worked example is the desk host's own, computed from the game's
   functions rather than typed. Round 1561: the five sentences are every sport's (hostCareerRules, gmCareerFace.ts,
   the books word from the sport's cap model), the NHL page's too. */
function frontOfficeCareerRules(): string[] {
  return hostCareerRules('nfl');
}

/* Round 1542: the season numbers' rules, built inside the component like the career's, the worked example computed */
function frontOfficeStatsRules(): string[] {
  return nflStatsHelp();
}

const FrontOffice = () => {
  const rules = [...FRONT_OFFICE_RATING_RULES, ...frontOfficeCareerRules(), ...frontOfficeStatsRules()];
  return (
    <>
      <PageSeo
        title="NFL Front Office - GM Career Sim With Real Rosters | DoUKnowBall"
        description="Run a real NFL franchise: manage the cap, sign free agents, swing trades, survive injuries, draft the future and chase a dynasty across unlimited seasons."
        path="/front-office"
      />
      <div className="min-h-screen bg-background text-foreground">
        <GameNavbar />
        <div className="relative z-10 mx-auto w-full max-w-4xl"><GameHelp extraRules={rules} /></div>
        <main id="dukb-main" className="container max-w-2xl mx-auto px-4 py-6 pb-20">
          <div className="text-center mb-4">
            <h1 className="text-2xl font-display font-bold text-primary">NFL Front Office</h1>
            <p className="text-xs text-muted-foreground mt-1">
              Real rosters. Real cap math. Your calls. Build a dynasty one season at a time.
            </p>
          </div>
          <FrontOfficeBoard />
          <GameSeoContent
          pageHasOwnH1
            title="NFL Front Office: the GM Sim"
            description="Take over an NFL franchise using 2026 Week 4 rosters with selected verified updates. New franchises use original simulation ratings from 2023 to 2025 performance, playing time and draft priors, with limited evidence marked. Manage fictional contracts under the salary cap, negotiate trades, handle injuries, scout the draft and build a saved dynasty."
            howToPlay={[
              'Pick a franchise and take over its roster and practice squad. The base rosters are from 2026 Week 4, with selected verified updates. New opening ratings use 2023 to 2025 evidence across the whole roster, with no separate backup ceiling. A quarterback, back, receiver or tight end is read on three things: how well he played, how much of the work he carried and what he produced a game in 2025. So a back who carried the full load all year gets credit for it that a backup who looked sharp on sixty carries does not (a veteran who carried a full load a year or two back keeps credit for it). A fullback is not rated as a ball carrier, so he sits low on the running back shelf with the e. Linemen use playing time and draft priors because the inputs cannot measure blocking. Limited evidence is marked with e. Kickers, punters and long snappers sit out for now.',
              'Work the roster: cut contracts to open cap room, sign free agents or propose trades. Permanent practice squad call-ups need one of the 53 roster spots and room for the full salary. Under Roster, open Practice squad to elevate up to two players for one regular-season game. Each player can do it three times per season. They return to practice after the game and one week of fictional pay counts against the season cap. Go over 53 (your picks can do it, and the Giants start at 54) and Play waits until you cut down.',
              'Run the GM desk: hire a head coach, two coordinators, a scouting director and a trainer, settle every expiring deal on the re-sign desk (a first rounder\'s rookie deal carries the fifth year option), and build packages of players and picks before the trade deadline after Week 9. A traded man\'s contract goes with him, and you keep some dead money.',
              'Play each week: results, injuries and rival moves roll in; division standings decide the real 14-team playoff bracket.',
              'Set the depth chart from the Roster box: tap two men to swap them, and the sim reads who starts off your order. Injured men are skipped and the next man steps up, so your backups finally matter.',
              'After the Super Bowl, draft with the picks you still own. Trading one away costs a selection. Scout grades carry error. Before finishing the draft, decide the franchise tag on one expiring man: one guaranteed year at the top five average at his position or 120 percent of his old deal, whichever is more. With no picks left, run the league draft and offseason from that screen.',
              "After regular-season weeks, ratings can rise or fall one point at a time. Check your club's changes with the league scores. Pick a played week to see its score and rating changes. Players carry their ratings into next season. In the offseason, contracts expire and the cap rises.",
              'Face the room: the podium, the accountability scrum and the trade question move your trust upstairs, and what you promise can raise or soften next season\'s mandate.',
            ]}
            examples={[
              'Trade a fading star for a young receiver before the deadline',
              'Cut a bloated contract to chase the top free agent QB',
              'Draft a 90-grade tackle who turns out to be an 84',
              'If both running backs are hurt and the roster is full, elevate a practice squad back for the next regular-season game. He returns to practice afterwards.',
              'Win back-to-back titles and start a threepeat conversation',
            ]}
          />
          <p className="text-xs text-center mb-6">
            <Link to="/nfl-playoff-format-history" className="inline-flex items-center min-h-[32px] max-w-full px-2 text-primary hover:underline">NFL playoff format history and the rules this game uses</Link>
          </p>
          <GameNav />
        </main>
      </div>
    </>
  );
};

export default FrontOffice;
