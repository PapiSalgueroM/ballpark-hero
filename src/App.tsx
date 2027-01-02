import { Toaster as Sonner } from "@/components/ui/sonner";
import { CookieConsent } from "@/components/CookieConsent";
import { RegionalAdNotice } from "@/components/legal/RegionalAdNotice";
import { StorageNotice, isGameRoute } from "@/components/StorageNotice";
import { PublicFooterAd } from "@/components/ads/PublicFooterAd";
import { GameDesktopRails, isPublicDesktopRailRoute } from "@/components/ads/GameDesktopRails";
import { protectVignetteLinks } from "@/components/ads/protectVignetteLinks";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { loadAnalytics } from "@/lib/consentedScripts";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigationType } from "react-router-dom";
import RouteErrorBoundary from "@/components/RouteErrorBoundary";
import BrokenSaveRestore, { SoccerTransferNoticeTarget } from "@/components/BrokenSaveRestore";
import { AuthProvider } from "@/contexts/AuthContext";
import { Header } from "@/components/layout/Header";
import { SiteMenu } from "@/components/layout/SiteMenu";
import { SiteMenuProvider } from "@/components/layout/SiteMenuHost";
import { UpdateNudge } from "@/components/layout/UpdateNudge";
import { GameJump } from "@/components/game/GameJump";
import { Footer } from "@/components/game/Footer";
import { normalizeRoutePath } from "@/lib/routePath";
const LiveTicker = lazy(() => import("@/components/layout/LiveTicker").catch(() => ({ default: () => null })));
const Index = lazy(() => import("./pages/Index"));
const Footle = lazy(() => import("./pages/Footle"));
const FreeKick = lazy(() => import("./pages/FreeKick"));
const BuzzerBeater = lazy(() => import("./pages/BuzzerBeater"));
const CareerGame = lazy(() => import("./pages/CareerGame"));
const HigherLower = lazy(() => import("./pages/HigherLower"));
const Connections = lazy(() => import("./pages/Connections"));
const LineupBuilder = lazy(() => import("./pages/LineupBuilder"));

const UfcGame = lazy(() => import("./pages/UfcGame"));
const NbaLineup = lazy(() => import("./pages/NbaLineup"));
const NbaConnect4 = lazy(() => import("./pages/NbaConnect4"));
const NbaChain = lazy(() => import("./pages/NbaChain"));
const FootballConnect4 = lazy(() => import("./pages/FootballConnect4"));
const FootballGrid = lazy(() => import("./pages/FootballGrid"));
const CollegeGrid = lazy(() => import("./pages/CollegeGrid"));
const FootballTimeline = lazy(() => import("./pages/FootballTimeline"));
const BaseballCareer = lazy(() => import("./pages/BaseballCareer"));
const BaseballConnections = lazy(() => import("./pages/BaseballConnections"));
const HockeyCareer = lazy(() => import("./pages/HockeyCareer"));
const HockeyHigherLower = lazy(() => import("./pages/HockeyHigherLower"));
const NFLCareer = lazy(() => import("./pages/NFLCareer"));
const Teammates = lazy(() => import("./pages/Teammates"));
const SportHub = lazy(() => import("./pages/SportHub"));
const PerfectLineupNba = lazy(() => import("./pages/PerfectLineupNba"));
const PerfectLineupF1 = lazy(() => import("./pages/PerfectLineupF1"));
const PerfectLineupNhl = lazy(() => import("./pages/PerfectLineupNhl"));
const Olympics = lazy(() => import("./pages/Olympics"));
const GuessTheCollege = lazy(() => import("./pages/GuessTheCollege"));
import NotFound from "./pages/NotFound";
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const CookiePolicy = lazy(() => import("./pages/CookiePolicy"));
const TermsOfService = lazy(() => import("./pages/TermsOfService"));
const Accessibility = lazy(() => import("./pages/Accessibility"));
/* Round 526. The const name has to match the file name: the hidden page
   readers in scripts/genHiddenStubs.mjs and scripts/prerender.mjs pull the
   component name out of the Route below and look for a page file called that,
   so calling this SiteSearch would quietly cost /search its snapshot. */
const Search = lazy(() => import("./pages/Search"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const AdminReports = lazy(() => import("./pages/AdminReports"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const UfcChain = lazy(() => import("./pages/UfcChain"));
const FightCareer = lazy(() => import("./pages/FightCareer"));
const FightGym = lazy(() => import("./pages/FightGym"));
const FightPromoter = lazy(() => import("./pages/FightPromoter"));
const CageClash = lazy(() => import("./pages/CageClash"));
const Profile = lazy(() => import("./pages/Profile"));
const Leaderboard = lazy(() => import("./pages/Leaderboard"));
const GuessTheYear = lazy(() => import("./pages/GuessTheYear"));
const GuessNflTeam = lazy(() => import("./pages/GuessNflTeam"));
const GuessTheNation = lazy(() => import("./pages/GuessTheNation"));
const F1Driver = lazy(() => import("./pages/F1Driver"));
const F1Constructor = lazy(() => import("./pages/F1Constructor"));
const GuessCbbTeam = lazy(() => import("./pages/GuessCbbTeam"));
const GuessTennisPlayer = lazy(() => import("./pages/GuessTennisPlayer"));
const TennisChain = lazy(() => import("./pages/TennisChain"));
const GuessNascarDriver = lazy(() => import("./pages/GuessNascarDriver"));
const NascarChain = lazy(() => import("./pages/NascarChain"));
const SoccerGrid = lazy(() => import("./pages/SoccerGrid"));
const FantasyDraft = lazy(() => import("./pages/FantasyDraft"));
const FantasyDraftToaster = lazy(() => import("./pages/FantasyDraft").then(
  module => ({ default: module.Toaster }),
  () => ({ default: () => null }),
));
const Conquest = lazy(() => import("./pages/Conquest"));
const WorldCupPredictor = lazy(() => import("./pages/WorldCupPredictor"));
const SoccerCareer = lazy(() => import("./pages/SoccerCareerEntry"));
const ShirtNumber = lazy(() => import("./pages/ShirtNumber"));
const HofOrBust = lazy(() => import("./pages/HofOrBust"));
const ScorePredictor = lazy(() => import("./pages/ScorePredictor"));
const TransferPath = lazy(() => import("./pages/TransferPath"));
const SquadDeal = lazy(() => import("./pages/SquadDeal"));
const SearchAndDiscard = lazy(() => import("./pages/SearchAndDiscard"));
const GauntletDraft = lazy(() => import("./pages/GauntletDraft"));
const NbaGauntletDraft = lazy(() => import("./pages/NbaGauntletDraft"));
const MlbGauntletDraft = lazy(() => import("./pages/MlbGauntletDraft"));
const NflGauntletDraft = lazy(() => import("./pages/NflGauntletDraft"));
const NhlGauntletDraft = lazy(() => import("./pages/NhlGauntletDraft"));
const ClubManager = lazy(() => import("./pages/ClubManagerEntry"));
const ManagerHotSeat = lazy(() => import("./pages/ManagerHotSeat"));
const DeadlineDay = lazy(() => import("./pages/DeadlineDay"));
const StadiumTycoon = lazy(() => import("./pages/StadiumTycoon"));
const WonderkidFactory = lazy(() => import("./pages/WonderkidFactory"));
const ContractChaos = lazy(() => import("./pages/ContractChaos"));
const ListQuiz = lazy(() => import("./pages/ListQuiz"));
const PerfectSeasonMlb = lazy(() => import("./pages/PerfectSeasonMlb"));
const HigherLowerTransfers = lazy(() => import("./pages/HigherLowerTransfers"));
const PerfectSeasonNhl = lazy(() => import("./pages/PerfectSeasonNhl"));
const CareerLadder = lazy(() => import("./pages/CareerLadder"));
const PerfectSeasonNba = lazy(() => import("./pages/PerfectSeasonNba"));
const PerfectSeasonNfl = lazy(() => import("./pages/PerfectSeasonNfl"));
const SoccerPerfectSeason = lazy(() => import("./pages/SoccerPerfectSeason"));
const WhoAmI = lazy(() => import("./pages/WhoAmI"));
const WorldXi = lazy(() => import("./pages/WorldXi"));
const PlayerBingo = lazy(() => import("./pages/PlayerBingo"));
const StatDetective = lazy(() => import("./pages/StatDetective"));
const NbaStatLine = lazy(() => import("./pages/NbaStatLine"));
const AlphabetSprint = lazy(() => import("./pages/AlphabetSprint"));
const ClueAuction = lazy(() => import("./pages/ClueAuction"));
const RarityRound = lazy(() => import("./pages/RarityRound"));
const MissingXi = lazy(() => import("./pages/MissingXi"));
const PuckDetective = lazy(() => import("./pages/PuckDetective"));
const HockeyGrid = lazy(() => import("./pages/HockeyGrid"));
const SignThePlayer = lazy(() => import("./pages/SignThePlayer"));
const ConquestNba = lazy(() => import("./pages/ConquestNba"));
const ConquestNhl = lazy(() => import("./pages/ConquestNhl"));
const ConquestMlb = lazy(() => import("./pages/ConquestMlb"));
const SoccerConquest = lazy(() => import("./pages/SoccerConquest"));
const FrontOffice = lazy(() => import("./pages/FrontOffice"));
const NflMyCareer = lazy(() => import("./pages/NflMyCareer"));
const ClosingTime = lazy(() => import("./pages/ClosingTime"));
const TwoMinuteDrive = lazy(() => import("./pages/TwoMinuteDrive"));
const NbaFrontOffice = lazy(() => import("./pages/NbaFrontOffice"));
const MlbFrontOffice = lazy(() => import("./pages/MlbFrontOffice"));
const NhlFrontOffice = lazy(() => import("./pages/NhlFrontOffice"));
const CfbDynasty = lazy(() => import("./pages/CfbDynasty"));
const CbbDynasty = lazy(() => import("./pages/CbbDynasty"));
const NbaMyCareer = lazy(() => import("./pages/NbaMyCareer"));
const MlbMyCareer = lazy(() => import("./pages/MlbMyCareer"));
const NhlMyCareer = lazy(() => import("./pages/NhlMyCareer"));
const PackBattle = lazy(() => import("./pages/PackBattle"));
const SportsMillionaire = lazy(() => import("./pages/SportsMillionaire"));
const DartDraft = lazy(() => import("./pages/DartDraft"));
const Minefield = lazy(() => import("./pages/Minefield"));
const BudgetBuilder = lazy(() => import("./pages/BudgetBuilder"));
const QuizBoard = lazy(() => import("./pages/QuizBoard"));
const BallIq = lazy(() => import("./pages/BallIq"));
const Rebuild = lazy(() => import("./pages/Rebuild"));
const EmojiGuess = lazy(() => import("./pages/EmojiGuess"));
const MysteryBox = lazy(() => import("./pages/MysteryBox"));
const NbaHigherLower = lazy(() => import("./pages/NbaHigherLower"));
const NflHigherLower = lazy(() => import("./pages/NflHigherLower"));
const F1HigherLower = lazy(() => import("./pages/F1HigherLower"));
const MlbHigherLower = lazy(() => import("./pages/MlbHigherLower"));
const TennisHigherLower = lazy(() => import("./pages/TennisHigherLower"));
const CfbHigherLower = lazy(() => import("./pages/CfbHigherLower"));
const NbaGrid = lazy(() => import("./pages/NbaGrid"));
const CbbGrid = lazy(() => import("./pages/CbbGrid"));
const GridArchive = lazy(() => import("./pages/GridArchive"));
const MlbGrid = lazy(() => import("./pages/MlbGrid"));
const NbaConnections = lazy(() => import("./pages/NbaConnections"));
const NflConnections = lazy(() => import("./pages/NflConnections"));
const NhlConnections = lazy(() => import("./pages/NhlConnections"));
const NbaCareer = lazy(() => import("./pages/NbaCareer"));
const MlbConnect4 = lazy(() => import("./pages/MlbConnect4"));
const NflConnect4 = lazy(() => import("./pages/NflConnect4"));
const MissingFive = lazy(() => import("./pages/MissingFive"));
const MissingNine = lazy(() => import("./pages/MissingNine"));
const MissingEleven = lazy(() => import("./pages/MissingEleven"));
const RankEm = lazy(() => import("./pages/RankEm"));
const PlayerStockMarket = lazy(() => import("./pages/PlayerStockMarket"));
const NhlConnect4 = lazy(() => import("./pages/NhlConnect4"));
const GolfHigherLower = lazy(() => import("./pages/GolfHigherLower"));
const AflHigherLower = lazy(() => import("./pages/AflHigherLower"));
const AussieRulesManager = lazy(() => import("./pages/AussieRulesManager"));
const NrlTeamManager = lazy(() => import("./pages/NrlTeamManager"));
const ChampOrNot = lazy(() => import("./pages/ChampOrNot"));
const Records = lazy(() => import("./pages/Records"));
const RecordPage = lazy(() => import("./pages/RecordPage"));
const ChampionsLeagueFormatHistory = lazy(() => import("./pages/ChampionsLeagueFormatHistory"));
const NflPlayoffFormatHistory = lazy(() => import("./pages/NflPlayoffFormatHistory"));
const NbaPlayoffFormatHistory = lazy(() => import("./pages/NbaPlayoffFormatHistory"));
const MlbPostseasonFormatHistory = lazy(() => import("./pages/MlbPostseasonFormatHistory"));
const NhlPlayoffFormatHistory = lazy(() => import("./pages/NhlPlayoffFormatHistory"));
const WorldCup2026Results = lazy(() => import("./pages/WorldCup2026Results"));
const WhodTheyBeat = lazy(() => import("./pages/WhodTheyBeat"));
const SilverwareSort = lazy(() => import("./pages/SilverwareSort"));
const HallOfChampions = lazy(() => import("./pages/HallOfChampions"));
const IdleArena = lazy(() => import("./pages/IdleArena"));
const FaceOff = lazy(() => import("./pages/FaceOff"));
const SportsBingo = lazy(() => import("./pages/SportsBingo"));
const GuessTheGolfer = lazy(() => import("./pages/GuessTheGolfer"));
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const WhatsNew = lazy(() => import("./pages/WhatsNew"));

const HEADER_PATHS = ['/', '/leaderboard', '/profile'];

const shouldShowHeader = (pathname: string) =>
  HEADER_PATHS.includes(pathname) || pathname.startsWith('/profile/');

export const ScrollToTop = () => {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const previousNavigation = useRef([pathname, navigationType]);
  const firstNavigation = useRef(true);

  // The browser's own scroll restoration ("auto") can silently re-scroll the
  // page to wherever it was on a previous visit to this history entry, and it
  // can do this AFTER this component's effect below has already run (it is
  // not synced to React's render/effect cycle at all). On heavily-visited
  // pages like /footle that a player returns to often, that native restore
  // was winning the race and landing the page scrolled down despite this
  // effect firing window.scrollTo(0, 0) first. Setting scrollRestoration to
  // "manual" once, sitewide, hands scroll position entirely to this
  // component so the browser never fights it. Root cause of the /footle
  // scrolled-to-bottom-on-entry bug.
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  // Home scroll memory (#8). With scrollRestoration set to "manual" above,
  // NOBODY was restoring the games-list position: the navbar Back button is
  // navigate(-1) (POP, browser restore disabled) and the logo is a PUSH to "/"
  // (forced to top below). So returning from any game always dumped the player
  // at the top of home and they had to scroll back down. Fix: while on "/",
  // continuously remember the scroll offset (rAF-throttled, passive listener,
  // sessionStorage so it survives the SPA page swap but not a new tab); on any
  // navigation back to "/" - Back button, logo, browser back alike - jump
  // straight to the remembered spot instead of the top.
  useEffect(() => {
    if (pathname !== '/') return;
    let raf = 0;
    const save = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        try {
          sessionStorage.setItem('home-scroll-y', String(window.scrollY));
        } catch {
          /* storage unavailable (private mode etc) - scroll memory just off */
        }
      });
    };
    window.addEventListener('scroll', save, { passive: true });
    return () => {
      window.removeEventListener('scroll', save);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [pathname]);

  useEffect(() => {
    const initial = firstNavigation.current;
    firstNavigation.current = false;
    const previous = previousNavigation.current;
    previousNavigation.current = [pathname, navigationType];
    if (previous[0] === pathname && previous[1] !== navigationType) return;
    if (pathname === '/') {
      // Returning home: restore the remembered games-list position (0 on a
      // fresh visit). Instant jump, no smooth scroll - it should feel like
      // the page never moved.
      //
      // Owner Aug 2026 ("it brings me a bit farther down the site... I don't
      // wanna be scrolling up every time"): a single scrollTo fired before
      // the home page finished loading its async sections (most-played,
      // polls, images), so the page height kept shifting under the restored
      // position and the final spot drifted. Now the restore re-asserts the
      // saved position for ~1.2s while the layout settles, and backs off the
      // moment the player scrolls on their own.
      let y = 0;
      try {
        y = Number(sessionStorage.getItem('home-scroll-y')) || 0;
      } catch {
        y = 0;
      }
      const homeAnchor = window.location.hash.slice(1);
      const picksShelf = homeAnchor === "home-personal-picks";
      const openShelf = picksShelf && navigationType === "PUSH";
      const knownAnchor = picksShelf || homeAnchor === "browse-sports" || /^home-(game-picks|dailies|career-sims)$/.test(homeAnchor) || /^sport-[a-z0-9]+$/.test(homeAnchor);
      if (openShelf || (initial && knownAnchor)) {
        const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
        // A lazy catalogue can mount after the timed pixel restore ends.
        // On an explicit reload, follow the named section as on first visit.
        // A history traversal still restores the position the player left.
        if (openShelf || navigation?.type === "navigate" || navigation?.type === "reload"
          || (y <= 0 && navigation?.type !== "back_forward")) {
          // Home may mount after this effect. Its heading carries the
          // sticky header scroll margin for each viewport.
          const root = document.getElementById("root")!;
          const pending = new AbortController();
          const reveal = () => {
            const target = document.getElementById(homeAnchor) ?? (picksShelf && document.getElementById("browse-sports"));
            if (!target) return;
            target.scrollIntoView({ block: "start", behavior: "instant" });
            if (picksShelf) target.focus({ preventScroll: true });
            stop();
          };
          const observer = new MutationObserver(reveal);
          const stop = () => {
            observer.disconnect();
            pending.abort();
          };
          observer.observe(root, { childList: true, subtree: true });
          const options = { passive: true, signal: pending.signal };
          window.addEventListener("pointerdown", stop, options);
          window.addEventListener("wheel", stop, options);
          window.addEventListener("touchstart", stop, options);
          window.addEventListener("keydown", stop, options);
          window.addEventListener("hashchange", stop, options);
          reveal();
          return stop;
        }
      }
      window.scrollTo(0, y);
      if (y <= 0) return;

      let raf = 0;
      let cancelled = false;
      const deadline = performance.now() + 1200;
      const cancel = () => { cancelled = true; };
      // User input or another history traversal takes over immediately.
      window.addEventListener('wheel', cancel, { passive: true, once: true });
      window.addEventListener('touchstart', cancel, { passive: true, once: true });
      window.addEventListener('keydown', cancel, { once: true });
      window.addEventListener('popstate', cancel, { once: true });

      const hold = () => {
        if (cancelled || performance.now() > deadline) return;
        if (Math.abs(window.scrollY - y) > 1) {
          window.scrollTo(0, y);
        }
        raf = window.requestAnimationFrame(hold);
      };
      raf = window.requestAnimationFrame(hold);

      return () => {
        cancelled = true;
        if (raf) window.cancelAnimationFrame(raf);
        window.removeEventListener('wheel', cancel);
        window.removeEventListener('touchstart', cancel);
        window.removeEventListener('keydown', cancel);
        window.removeEventListener('popstate', cancel);
      };
    }
    // Native restoration is disabled. Back/Forward into a different game
    // would otherwise inherit the scroll offset of the page we just left.
    // Leave same-page history and anchored returns to their own controls.
    const enteringGame = previous[0] !== pathname && !window.location.hash && isGameRoute(pathname);
    if (navigationType !== "POP" || enteringGame) {
      window.scrollTo(0, 0);
    }
  }, [pathname, navigationType]);
  return null;
};

/* Round 53: route-level code splitting. The whole site used to ship as one
   4.9MB JS bundle; every game now loads its own chunk on demand, so the home
   page (and every first paint) is a fraction of the download. */
const RouteLoader = () => (
  <div className="flex min-h-[60vh] items-center justify-center">
    <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-label="Loading" />
  </div>
);

// The ticker is visible on Home and at the same desktop breakpoint as its rail.
const tickerDesktop = typeof window === "undefined" ? undefined : window.matchMedia?.("(min-width: 768px)");
function subscribeTickerDesktop(onChange: () => void) {
  tickerDesktop?.addEventListener("change", onChange);
  return () => tickerDesktop?.removeEventListener("change", onChange);
}
const readTickerDesktop = () => tickerDesktop?.matches ?? false;

function LiveTickerRail({ home }: { home: boolean }) {
  const desktop = useSyncExternalStore(subscribeTickerDesktop, readTickerDesktop);
  return (
    <div data-site-chrome="" data-ticker-bar="" className={`sticky top-0 z-50 ${home ? 'h-8' : 'hidden h-8 md:block'}`}>
      {(home || desktop) && <Suspense fallback={null}><LiveTicker /></Suspense>}
    </div>
  );
}

const AppContent = () => {
  const [transferNoticeTarget, setTransferNoticeTarget] = useState<HTMLDivElement | null>(null);
  const { pathname, search, hash } = useLocation();
  useLayoutEffect(protectVignetteLinks, [pathname, search, hash]);
  useLayoutEffect(loadAnalytics, [pathname, search, hash]);
  const gameRoute = isGameRoute(pathname);
  const opensCareerRules = /^\/(?:nba|nfl|mlb|nhl)-my-career\/?$/.test(pathname);
  const nrlOwnsConsent = normalizeRoutePath(pathname) === "/nrl-team-manager";
  const boundaryKey = normalizeRoutePath(pathname) === "/soccer-career" ? pathname + search : pathname;
  return (
    <SiteMenuProvider>
      {/* Round 215: the first tab stop on every page jumps a keyboard player
          past the ticker and nav straight to the content. Invisible until
          focused, styled in index.css. */}
      <a href="#dukb-main" data-google-vignette="false" className="dukb-skip-link">Skip to main content</a>
      <ScrollToTop />
      {!gameRoute && pathname !== "/" && <CookieConsent />}
      {/* Round 167: the site's own wire across the top of every screen. */}
      <SiteMenu />
      <LiveTickerRail home={pathname === "/"} />
      {shouldShowHeader(pathname) && <Header />}
      {gameRoute && <GameJump key={pathname} />}
      <RegionalAdNotice />
      {pathname === "/" && <CookieConsent inline compactInitial />}
      {/* Round 1142: one line, game routes only, and only in a browser that
          will not keep anything. Renders nothing for everybody else. */}
      <StorageNotice />
      {gameRoute && !opensCareerRules && !nrlOwnsConsent && <CookieConsent inline />}
      <Suspense fallback={<RouteLoader />}>
      {/* Round 544: around the routes, inside Suspense. A render throw in one
          game now costs that game and nothing else: the header above and the
          global footer below both survive, and the footer is where the report a
          bug button lives. Before this, a throw anywhere unmounted the whole
          root and the visitor got a white page with no way off it. Changing
          routes or switching Soccer Career slots clears it. */}
      <RouteErrorBoundary resetKey={boundaryKey}>
      <SoccerTransferNoticeTarget.Provider value={setTransferNoticeTarget}>
      <GameDesktopRails active={gameRoute || isPublicDesktopRailRoute(pathname)}>
      <Routes>
        <Route path="/" element={<Index />} />
        <Route path="/footle" element={<Footle />} />
        <Route path="/free-kick" element={<FreeKick />} />
        <Route path="/buzzer-beater" element={<BuzzerBeater />} />
        <Route path="/career" element={<CareerGame />} />
        <Route path="/higher-lower" element={<HigherLower />} />
        <Route path="/connections" element={<Connections />} />
        <Route path="/build-your-xi" element={<LineupBuilder />} />
        <Route path="/ufc" element={<UfcGame />} />
        <Route path="/nba-starting-5" element={<NbaLineup />} />
        <Route path="/nba-connect-4" element={<NbaConnect4 />} />
        <Route path="/nba-chain" element={<NbaChain />} />
        <Route path="/football-connect-4" element={<FootballConnect4 />} />
        <Route path="/world-cup" element={<Navigate to="/" replace />} />
        <Route path="/football-grid" element={<FootballGrid />} />
        <Route path="/college-grid" element={<CollegeGrid />} />
        <Route path="/football-timeline" element={<FootballTimeline />} />
        <Route path="/football-draft" element={<Navigate to="/" replace />} />
        <Route path="/baseball-career" element={<BaseballCareer />} />
        <Route path="/baseball-connections" element={<BaseballConnections />} />
        <Route path="/hockey-career" element={<HockeyCareer />} />
        <Route path="/hockey-higher-lower" element={<HockeyHigherLower />} />
        <Route path="/nfl-career" element={<NFLCareer />} />
        <Route path="/teammates" element={<Teammates />} />
        <Route path="/olympics" element={<Olympics />} />
        <Route path="/guess-the-college" element={<GuessTheCollege />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/cookie-policy" element={<CookiePolicy />} />
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="/accessibility" element={<Accessibility />} />
        <Route path="/search" element={<Search />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/whats-new" element={<WhatsNew />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/reports" element={<AdminReports />} />
        <Route path="/ufc-chain" element={<UfcChain />} />
        <Route path="/fight-career" element={<FightCareer />} />
        <Route path="/fight-gym" element={<FightGym />} />
        <Route path="/fight-promoter" element={<FightPromoter />} />
        <Route path="/cage-clash" element={<CageClash />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/profile/:username" element={<Profile />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/guess-the-year" element={<GuessTheYear />} />
        <Route path="/guess-nfl-team" element={<GuessNflTeam />} />
        <Route path="/guess-soccer-club" element={<Navigate to="/" replace />} />
        <Route path="/guess-the-nation" element={<GuessTheNation />} />
        <Route path="/f1-driver" element={<F1Driver />} />
        <Route path="/f1-constructor" element={<F1Constructor />} />
        <Route path="/guess-cbb-team" element={<GuessCbbTeam />} />
        <Route path="/guess-tennis-player" element={<GuessTennisPlayer />} />
        <Route path="/tennis-chain" element={<TennisChain />} />
        <Route path="/guess-nascar-driver" element={<GuessNascarDriver />} />
        <Route path="/nascar-chain" element={<NascarChain />} />
        <Route path="/soccer-grid" element={<SoccerGrid />} />
        <Route path="/fantasy-draft" element={<FantasyDraft />} />
        <Route path="/conquest" element={<Conquest />} />
        <Route path="/soccer-career" element={<SoccerCareer />} />
        <Route path="/world-cup-bracket" element={<WorldCupPredictor />} />
        <Route path="/shirt-number" element={<ShirtNumber />} />
        <Route path="/hof-or-bust" element={<HofOrBust />} />
        <Route path="/score-predictor" element={<ScorePredictor />} />
        <Route path="/transfer-path" element={<TransferPath />} />
        <Route path="/guess-transfer-value" element={<Navigate to="/" replace />} />
        <Route path="/perfect-lineup" element={<Navigate to="/" replace />} />
        <Route path="/soccer-perfect-season" element={<SoccerPerfectSeason />} />
        {/* Round 270: one component, six sport hubs. The route string is the
            key into SPORT_HUBS in src/lib/sportHub.ts, and scripts/simHubs.mjs
            checks that these two lists say the same thing. */}
        <Route path="/college" element={<SportHub route="/college" />} />
        <Route path="/soccer" element={<SportHub route="/soccer" />} />
        <Route path="/pro-basketball" element={<SportHub route="/pro-basketball" />} />
        <Route path="/pro-football" element={<SportHub route="/pro-football" />} />
        <Route path="/baseball" element={<SportHub route="/baseball" />} />
        <Route path="/hockey" element={<SportHub route="/hockey" />} />
        <Route path="/perfect-lineup-nba" element={<PerfectLineupNba />} />
        <Route path="/perfect-lineup-f1" element={<PerfectLineupF1 />} />
        <Route path="/perfect-lineup-nhl" element={<PerfectLineupNhl />} />
        <Route path="/world-cup-predictor" element={<Navigate to="/world-cup-bracket" replace />} />
        {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
        <Route path="/deal-or-no-deal" element={<Navigate to="/squad-deal" replace />} />
        <Route path="/squad-deal" element={<SquadDeal />} />
        <Route path="/search-and-discard" element={<SearchAndDiscard />} />
        <Route path="/gauntlet-draft" element={<GauntletDraft />} />
        <Route path="/nba-gauntlet-draft" element={<NbaGauntletDraft />} />
        <Route path="/mlb-gauntlet-draft" element={<MlbGauntletDraft />} />
        <Route path="/nfl-gauntlet-draft" element={<NflGauntletDraft />} />
        <Route path="/nhl-gauntlet-draft" element={<NhlGauntletDraft />} />
        <Route path="/club-manager" element={<ClubManager />} />
        <Route path="/manager-hot-seat" element={<ManagerHotSeat />} />
        <Route path="/deadline-day" element={<DeadlineDay />} />
        <Route path="/stadium-tycoon" element={<StadiumTycoon />} />
        <Route path="/wonderkid-factory" element={<WonderkidFactory />} />
        <Route path="/contract-chaos" element={<ContractChaos />} />
        <Route path="/list-quiz" element={<ListQuiz />} />
        <Route path="/perfect-season-mlb" element={<PerfectSeasonMlb />} />
        <Route path="/higher-lower-transfers" element={<HigherLowerTransfers />} />
        <Route path="/perfect-season-nhl" element={<PerfectSeasonNhl />} />
        <Route path="/career-ladder" element={<CareerLadder />} />
        <Route path="/perfect-season-nba" element={<PerfectSeasonNba />} />
        <Route path="/perfect-season-nfl" element={<PerfectSeasonNfl />} />
        <Route path="/who-am-i" element={<WhoAmI />} />
        <Route path="/world-xi" element={<WorldXi />} />
        <Route path="/player-bingo" element={<PlayerBingo />} />
        <Route path="/stat-detective" element={<StatDetective />} />
        <Route path="/nba-stat-line" element={<NbaStatLine />} />
        <Route path="/alphabet-sprint" element={<AlphabetSprint />} />
        <Route path="/clue-auction" element={<ClueAuction />} />
        <Route path="/rarity-round" element={<RarityRound />} />
        <Route path="/missing-xi" element={<MissingXi />} />
        <Route path="/puck-detective" element={<PuckDetective />} />
        <Route path="/hockey-grid" element={<HockeyGrid />} />
        <Route path="/sign-the-player" element={<SignThePlayer />} />
        <Route path="/conquest-nba" element={<ConquestNba />} />
        <Route path="/conquest-nhl" element={<ConquestNhl />} />
        <Route path="/conquest-mlb" element={<ConquestMlb />} />
        <Route path="/soccer-conquest" element={<SoccerConquest />} />
        <Route path="/front-office" element={<FrontOffice />} />
        <Route path="/nfl-my-career" element={<NflMyCareer />} />
        <Route path="/closing-time" element={<ClosingTime />} />
        <Route path="/two-minute-drive" element={<TwoMinuteDrive />} />
        <Route path="/nba-front-office" element={<NbaFrontOffice />} />
        <Route path="/mlb-front-office" element={<MlbFrontOffice />} />
        <Route path="/nhl-front-office" element={<NhlFrontOffice />} />
        <Route path="/cfb-dynasty" element={<CfbDynasty />} />
        <Route path="/cbb-dynasty" element={<CbbDynasty />} />
        <Route path="/nba-my-career" element={<NbaMyCareer />} />
        <Route path="/mlb-my-career" element={<MlbMyCareer />} />
        <Route path="/nhl-my-career" element={<NhlMyCareer />} />
        <Route path="/pack-battle" element={<PackBattle />} />
        <Route path="/sports-millionaire" element={<SportsMillionaire />} />
        <Route path="/dart-draft" element={<DartDraft />} />
        <Route path="/minefield" element={<Minefield />} />
        {/* Round 311, the owner's 2026-08-28 review: both retired at his call
            ("two buttons, no game feel"). The versus game hands its address to
            Face Off, the ranking game goes home. Standing retired route
            pattern: Navigate here, meta refresh stub in public/, out of the
            sitemap and the registry. */}
        <Route path="/overrated-underrated" element={<Navigate to="/face-off" replace />} />
        <Route path="/tier-list" element={<Navigate to="/" replace />} />
        <Route path="/budget-builder" element={<BudgetBuilder />} />
        <Route path="/grade-transfer" element={<Navigate to="/" replace />} />
        <Route path="/quiz-board" element={<QuizBoard />} />
        {/* Round 305: the address sheds the trademark the game itself never
            used on screen; same treatment as /deal-or-no-deal. Storage keys
            and the Supabase table keep the old spelling, a data migration is
            not a copy edit. */}
        <Route path="/jeopardy" element={<Navigate to="/quiz-board" replace />} />
        <Route path="/ball-iq" element={<BallIq />} />
        <Route path="/rebuild" element={<Rebuild />} />
        <Route path="/emoji-guess" element={<EmojiGuess />} />
        <Route path="/mystery-box" element={<MysteryBox />} />
        <Route path="/nba-higher-lower" element={<NbaHigherLower />} />
        <Route path="/nfl-higher-lower" element={<NflHigherLower />} />
        <Route path="/f1-higher-lower" element={<F1HigherLower />} />
        <Route path="/mlb-higher-lower" element={<MlbHigherLower />} />
        <Route path="/tennis-higher-lower" element={<TennisHigherLower />} />
        <Route path="/cfb-higher-lower" element={<CfbHigherLower />} />
        <Route path="/nba-grid" element={<NbaGrid />} />
        <Route path="/cbb-grid" element={<CbbGrid />} />
        {/* Round 354, extended in 358: past boards with their computed answers,
            a real page rather than a search-only one. See the component header
            for why these three sports and not the other three. */}
        <Route path="/nba-grid/archive" element={<GridArchive sport="nba" />} />
        <Route path="/mlb-grid/archive" element={<GridArchive sport="mlb" />} />
        <Route path="/hockey-grid/archive" element={<GridArchive sport="nhl" />} />
        <Route path="/cbb-grid/archive" element={<GridArchive sport="cbb" />} />
        <Route path="/mlb-grid" element={<MlbGrid />} />
        <Route path="/nba-connections" element={<NbaConnections />} />
        <Route path="/nfl-connections" element={<NflConnections />} />
        <Route path="/nhl-connections" element={<NhlConnections />} />
        <Route path="/nba-career" element={<NbaCareer />} />
        <Route path="/mlb-connect-4" element={<MlbConnect4 />} />
        <Route path="/nfl-connect-4" element={<NflConnect4 />} />
        <Route path="/missing-five" element={<MissingFive />} />
        <Route path="/missing-nine" element={<MissingNine />} />
        <Route path="/missing-eleven" element={<MissingEleven />} />
        <Route path="/rank-em" element={<RankEm />} />
        <Route path="/player-stock-market" element={<PlayerStockMarket />} />
        <Route path="/golf-higher-lower" element={<GolfHigherLower />} />
        <Route path="/afl-higher-lower" element={<AflHigherLower />} />
        <Route path="/aussie-rules-manager" element={<AussieRulesManager />} />
        <Route path="/nrl-team-manager" element={<NrlTeamManager />} />
        <Route path="/champ-or-not" element={<ChampOrNot />} />
        <Route path="/records" element={<Records />} />
        {/* Round 649: one page per Record Books competition, all drawn by RecordPage. The slugs
            live on RECORD_SECTIONS in src/lib/records.ts; scripts/simRecordPages.mjs fails if this
            list and that one disagree. */}
        <Route path="/records/super-bowl-winners" element={<RecordPage slug="super-bowl-winners" />} />
        <Route path="/records/nba-champions" element={<RecordPage slug="nba-champions" />} />
        <Route path="/records/world-series-winners" element={<RecordPage slug="world-series-winners" />} />
        <Route path="/records/stanley-cup-winners" element={<RecordPage slug="stanley-cup-winners" />} />
        <Route path="/records/wnba-champions" element={<RecordPage slug="wnba-champions" />} />
        <Route path="/records/college-football-national-champions" element={<RecordPage slug="college-football-national-champions" />} />
        <Route path="/records/heisman-trophy-winners" element={<RecordPage slug="heisman-trophy-winners" />} />
        <Route path="/records/ncaa-basketball-champions" element={<RecordPage slug="ncaa-basketball-champions" />} />
        <Route path="/records/english-football-champions" element={<RecordPage slug="english-football-champions" />} />
        <Route path="/records/afl-premiers" element={<RecordPage slug="afl-premiers" />} />
        <Route path="/records/brownlow-medal-winners" element={<RecordPage slug="brownlow-medal-winners" />} />
        <Route path="/records/dally-m-medal-winners" element={<RecordPage slug="dally-m-medal-winners" />} />
        <Route path="/records/nrl-premiers" element={<RecordPage slug="nrl-premiers" />} />
        <Route path="/champions-league-format-history" element={<ChampionsLeagueFormatHistory />} />
        <Route path="/nfl-playoff-format-history" element={<NflPlayoffFormatHistory />} />
        <Route path="/nba-playoff-format-history" element={<NbaPlayoffFormatHistory />} />
        <Route path="/mlb-postseason-format-history" element={<MlbPostseasonFormatHistory />} />
        <Route path="/nhl-playoff-format-history" element={<NhlPlayoffFormatHistory />} />
        {/* Round 656: the 2026 World Cup as played, read straight from src/data/wc2026Results.ts. */}
        <Route path="/world-cup-2026-results" element={<WorldCup2026Results />} />
        <Route path="/whod-they-beat" element={<WhodTheyBeat />} />
        <Route path="/silverware-sort" element={<SilverwareSort />} />
        <Route path="/hall-of-champions" element={<HallOfChampions />} />
        <Route path="/idle-arena" element={<IdleArena />} />
        <Route path="/face-off" element={<FaceOff />} />
        <Route path="/sports-bingo" element={<SportsBingo />} />
        <Route path="/guess-the-golfer" element={<GuessTheGolfer />} />
        <Route path="/nhl-connect-4" element={<NhlConnect4 />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      {/* Round 958: the way back from a fresh start. On a long game's page,
          while a save it set aside exists, offers to put it back. Inside the
          boundary, so a throw here costs the page and not the site. */}
      <BrokenSaveRestore transferTarget={transferNoticeTarget} pathname={/^\/(?:soccer-career|nrl-team-manager|fight-promoter)\/*$/.test(pathname) ? pathname + search : pathname} />
      </GameDesktopRails>
      </SoccerTransferNoticeTarget.Provider>
      {/* Round 49: one global footer on every page (legal disclaimer, About/Contact/
          What's New links, and the Report a bug button), instead of 33 pages
          importing their own copy and 95 pages having none.

          Round 351: INSIDE the Suspense boundary, and that is the whole fix for
          a layout shift that had been on every page of the site. Every route is
          lazily loaded, so while its chunk downloads the fallback below renders
          at min-h-[60vh], about 487px on a phone. The footer used to render
          immediately beneath that, roughly 535px down the page, and then the
          real route would arrive, stand thousands of pixels tall, and shove the
          footer down with it. Measured on a 375px phone that single move was a
          0.341 layout shift, which is most of the way to Google's 0.25 "poor"
          line on its own, and it matched the 0.341 measured on the live site on
          three unrelated pages. Inside the boundary the footer simply waits for
          the content whose height it depends on, and then mounts below the
          fold where a mount costs nothing. */}
      </RouteErrorBoundary>
      {opensCareerRules && <CookieConsent inline />}
      {normalizeRoutePath(pathname) === "/soccer-career" ? <Footer soccerControls /> : <Footer />}
      <PublicFooterAd />
      </Suspense>
    </SiteMenuProvider>
  );
};

function FantasyDraftNotifications() {
  const { pathname } = useLocation();
  const inDraft = normalizeRoutePath(pathname).toLowerCase() === "/fantasy-draft";
  const [visitedDraft, setVisitedDraft] = useState(inDraft);
  useEffect(() => { if (inDraft) setVisitedDraft(true); }, [inDraft]);
  return inDraft || visitedDraft ? <Suspense fallback={null}><FantasyDraftToaster /></Suspense> : null;
}

const App = () => (
  <AuthProvider>
    <Sonner />
    <UpdateNudge />
    <BrowserRouter>
      <FantasyDraftNotifications />
      <AppContent />
    </BrowserRouter>
  </AuthProvider>
);

export default App;
