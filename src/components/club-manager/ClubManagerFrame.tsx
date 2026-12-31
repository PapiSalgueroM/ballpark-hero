import { lazy, Suspense, useRef, useState, type ReactNode } from 'react';
import AdBanner from '@/components/ads/AdBanner';
import { GameNav } from '@/components/game/GameNav';
import { GameShell } from '@/components/game/GameShell';
import { HowToPlayPopover } from '@/components/game/HowToPlayPopover';
import GameSeoContent from '@/components/seo/GameSeoContent';
import PageSeo from '@/components/seo/PageSeo';

const ClubManagerHelp = lazy(() => import('@/components/club-manager/ClubManagerHelp'));
const ManagerSaveFiles = lazy(() => import('@/components/club-manager/ManagerSaveFiles'));

export function ManagerSaveFilesButton({ children, onImported }: { children: ReactNode; onImported?: () => void }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return <>
    <button ref={opener} type="button" className="min-h-11 px-3 text-sm font-semibold text-primary underline" onClick={() => setOpen(true)}>
      {children}
    </button>
    {open && <Suspense fallback={<span role="status" className="text-sm text-muted-foreground">Loading save files...</span>}>
      <ManagerSaveFiles
        onClose={() => setOpen(false)}
        onImported={onImported}
        restoreFocus={() => opener.current?.focus({ preventScroll: true })}
      />
    </Suspense>}
  </>;
}

/** Keep the guide below the fold while the stacked phone slots load. */
export function ClubManagerStartup({ className = "", readingSave = true, children }: { className?: string; readingSave?: boolean; children: ReactNode }) {
  return <div role="status" data-cm-startup={readingSave ? '' : undefined} className={`max-sm:min-h-svh min-h-48 py-12 text-sm text-center text-muted-foreground ${className}`}>{children}</div>;
}

export function ClubManagerFrame({ catalogue, children }: { catalogue: ReactNode; children: ReactNode }) {
  return (
    <>
      <PageSeo
        title="Club Manager: Football Tactics and Transfers | DoUKnowBall"
        description="Take over a real club in a current or historical season. Set tactics, negotiate transfers and meet the board’s targets in a free football management sim."
        path="/club-manager"
      />
      <GameShell
        help="none"
        width="wide"
        showReportQuestion
        reportGameType="club-manager"
      >
        {/* Keep the surface open while the slot picker gives way to the
            dismissal summary. Its three loading panels need about 35rem
            even on a short phone. A collapsed frame made WebKit resize
            the whole page twice during one observer notification. */}
        <div data-cm-surface="" className="relative has-[[data-cm-dismissal]]:min-h-[max(37rem,100svh)]">
          {/* A slow stylesheet can still be pending when a saved career becomes interactive. */}
          <style>{`
            html:has(link[data-dukb-app-style][media="print"]) [data-cm-surface]
            :is(button, input, select, summary, label, a):is(.min-h-11, .h-11, [class~="min-h-[44px]"]) { min-height: 44px; }
            html:has(link[data-dukb-app-style][media="print"]) [data-cm-surface]
            :is(button, input, select, summary, label, a):is(.min-w-11, .w-11, [class~="min-w-[44px]"]) { min-width: 44px; }
            html:has(link[data-dukb-app-style][media="print"]) [data-cm-surface]
            :is(label, a):is(.min-h-11, .h-11, [class~="min-h-[44px]"]) { display: inline-block; }
          `}</style>
          {/* Round 1328: the "?" is 44 by 44 now, pulled 8px further into the
              corner so it covers no more of the screen than the old 36px one. */}
          <HowToPlayPopover title="How to Play Club Manager" triggerSide="right" className="-mr-2 -mt-2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center">
            <Suspense fallback={<div role="status" className="min-h-48 py-12 text-center text-sm text-muted-foreground">Loading screen...</div>}>
              <ClubManagerHelp />
            </Suspense>
          </HowToPlayPopover>
          {children}
        </div>
        <AdBanner slot="7540487748" format="horizontal" className="mt-8" />
        <GameSeoContent
          pageHasOwnH1
          title="Club Manager: Football Management Sim"
          description="Take charge of a football club, set your tactics and build a squad that can meet the board's targets. Choose Japan for the 2026/27 J1 League or China for the 2026 Chinese Super League. Those two starts and K League 1 use generated opening squads. You can also manage in one of four historical seasons or create a club with its own crest and stadium."
          howToPlay={[
            'Pick your era: 2026-27 with the roster coverage stated for each league, or a real past season: 2020-21, 2015-16, 2010-11 or 2005-06, each with the Premier League, La Liga, Serie A, the Bundesliga and Ligue 1.',
            'Pick your nation, league and an available club, or create your own club with its own crest, stadium and budget.',
            'Read the board\'s objectives: league finish, cup run, Europe where it applies, beating your rival, and a goals quota.',
            'Go and meet the two asks the board makes in the market: a country quota, an experience count, the thinnest line in your squad, a signing 21 or under at a rating floor, or one fee over a threshold, every number worked out from your club and your era.',
            'Set your formation, mentality and XI, then play through the full season week by week.',
            'Work the market: negotiate fees, pay release clauses, take loans, and field bids for your own stars, with deep filters down to exact position, age, an exact maximum asking price or preset price bands, league and nationality, every player under his real flag.',
            'Run the contracts desk: re-sign expiring players at full wage, or cheaper with a release clause any club can trigger, and delete a bargain clause with a full price renewal before the phone rings.',
            'Let a player go early if you have to: you keep paying half his wage until his deal would have ended, up to two seasons, it counts against your wage ceiling, the whole dressing room takes a morale hit, and a man you release never signs for you again.',
            'Sign free agents from the Free agents option on the Market tab or the contracts desk on Squad any time, even with the window shut: made up journeymen without a club, marked MADE UP, players whose deals ran out with you (a verified saved contract lets him return straight away on at least the wage and signing fee a renewal would ask), and, on day one of a new career in today\'s world, a few real players with no club. Only men a level below your club will sign, and a man who never played for you also has to be no better than your eleventh best player. No transfer fee: the wage, contract length and signing on fee are on the button.',
            'Run the money: gate receipts from every home crowd, ticket and food prices the fans and the board react to, a shirt sponsor from three honest shapes or one bad brand that pays more and costs the fans, each one negotiable, and a projection of the season\'s books to the last day.',
            'Build the club: stadium, training ground, medical and dressing room, each level 1 to 10, paid from the kitty, each one a small real lift on the squad.',
            'Run the staff room: an attack coach, a defence coach, a goalkeeping coach and a lead scout, hired, promoted from your academy or paid off, each one growing his own part of the squad, with rivals coming in for the good ones and a limited number of offers you can match.',
            'Win enough and manage your country as well: real tournaments between seasons, real qualifying groups, and a place in the cabinet if you lift one.',
            'Handle the press when they come for you, and pick your team talk before kick off and again at half time.',
            'Win trophies, keep the board happy, and build a managerial career that can cross leagues and continents.',
            'Run up to three managers on one device, each with a career of his own in its own slot: tap Managers on the hub to switch between them or start another.',
          ]}
        >
          {/* Round 655: every league and club as readable text, below the guide. */}
          {catalogue}
        </GameSeoContent>
        <GameNav />
      </GameShell>
    </>
  );
}
