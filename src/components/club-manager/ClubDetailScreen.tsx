import { useMemo, useState } from 'react';
import { englishChallengers } from '@/lib/clubManagerEnglishMovement';
import { germanChallengers } from '@/lib/clubManagerGermanMembership';
import { clubLeagueFixtures } from '@/lib/clubDetailFixtures';
import { cn } from '@/lib/utils';
import { ChevronLeft, Eye } from 'lucide-react';
import {
  money, moneyIn, sortedLeagueTable, isPartialClub, TIER_INFO,
  oppRosterFor, worldRosterXIAvg, worldSeasonLabel, yearsOn,
  boardWantLabel, careerLeagueOf, eraClubDefFor, isHistoricEra, careerHasKLeagueWorld,
  dugoutOf, PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1, rivalRosterKey, sellValue,
} from '@/lib/clubManager';
import type { CareerState } from '@/lib/clubManager';
import { entryDatesOf, kickoffOf } from '@/lib/clubManagerCalendar';
import { isoDate, parseIsoDate, shortDate } from '@/lib/calDate';
import { readRivalAvailability } from '@/lib/clubManagerRivalAvailability';
import { ratingTint, MadeUpTag } from '@/components/club-manager/SquadScreen';
import { realDugoutSince, DUGOUT_MADE_UP_TITLE, DUGOUT_PARTIAL_TITLE } from '@/lib/realDugouts';
import { K_LEAGUE_2026, kLeagueMember } from '@/data/kLeague2026';
import { CSL_LEAGUE_2026 } from '@/data/cslLeague2026';

interface ClubDetailScreenProps {
  clubName: string;
  career: CareerState;
  onBack: () => void;
}

function savedStarterName(key: string): string | undefined {
  try {
    const row: unknown = JSON.parse(key);
    return Array.isArray(row) && typeof row[2] === 'string' ? row[2] : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Round 74: the rival viewer. Tap any club anywhere and see everything:
 * squad, values, form, standing. His words: "see everything of everything of
 * rivals just by clicking on their team."
 */
export function ClubDetailScreen({ clubName, career, onBack }: ClubDetailScreenProps) {
  const [fixturesClub, setFixturesClub] = useState<string | null>(null);
  /* Round 514: the money symbol follows the start option. Shadowing the
     import here is one line instead of a career argument on every call. */
  const money = moneyIn(career);
  /* Round 146: everything in this viewer reads the SAVE's world. In a 2010
     career the def is the 2010 def, the league is the 2010 league and the
     roster is the 2010 squad aged to the save's season. */
  const def = eraClubDefFor(clubName, career.eraId, career);
  const league = careerLeagueOf({ clubName, eraId: career.eraId, customClub: career.customClub, leagueOverrides: career.leagueOverrides });
  const englishOpening = career.historicalEnglishPyramid === 1 && englishChallengers(career.startYear!)?.includes(clubName);
  const germanOpening = career.historicalGermanPyramid === 1 && !!career.startYear
    && germanChallengers(career.startYear)?.includes(clubName);
  /* Round 1606: who is in the other dugout, as a display slot reads it (real and dated, or made up). */
  const dugout = clubName === career.clubName ? null : dugoutOf(career, clubName);
  /* Round 132: the rival viewer shows the rival AS HE IS THIS SEASON. Before
     the clock existed this read the frozen August 2026 bake, so in 2036 you
     could open Liverpool and be looking at a squad list a decade out of date
     while the league table next to it was being decided by something else. */
  const onYears = yearsOn(career);
  /* Round 154: a club you founded has no projected world entry, its squad IS
     the save's squad, so the viewer reads that directly. */
  const isMyCustom = !!career.customClub && clubName === career.customClub.name;
  const cslModel = league.id === CSL_LEAGUE_2026.id;
  const modelOnlyRoster = !isHistoricEra(career.eraId) && !isMyCustom
    && (cslModel || (careerHasKLeagueWorld(career) && K_LEAGUE_2026.modelOnlyRoster && !!kLeagueMember(clubName)));
  /* The club you manage always reads the squad in this save. Rival clubs
     keep their current world roster, including recorded transfers. */
  const fromMySquad = isMyCustom || clubName === career.clubName;
  /* Round 640: a founder of a club founded above what its money buys sells
     at a fixed share of his value, so the viewer shows what a sale would pay
     (sellValue, the figure the transfer and contracts screens quote) beside
     what he is worth, for him and for the squad. */
  const projected = fromMySquad ? [] : oppRosterFor(career, clubName);
  const roster: { n: string; p: string; a: number; v: number; r: number; g?: boolean; s?: number }[] = fromMySquad
    ? career.squad.map(p => ({
      n: p.name, p: p.position, a: p.age, v: p.value ?? 0, r: p.rating, g: p.generated,
      s: p.founderSaleRatio !== undefined ? sellValue(p) : undefined,
    }))
    /* Round 742: minus the men in my squad. A man I signed off this club was
       still listed here with them, straight off the projection. Release AZ fix
       (reviewer 1, minor 3): a man the world ledger puts at this club comes at
       the end of that list, so a 162m signing sat under a 3m keeper. The list
       is sorted by worth here, a stable sort, so a projected roster (already in
       that order) shows exactly as it always did. */
    : projected.filter(player => !player.matchdayCover).sort((a, b) => b.v - a.v);
  const cover = fromMySquad ? 0 : projected.length - roster.length;
  const saleRatioMen = isMyCustom && career.squad.some(p => p.founderSaleRatio !== undefined);
  const salePays = saleRatioMen ? career.squad.reduce((s, p) => s + sellValue(p), 0) : 0;
  const xiAvg = fromMySquad
    ? (roster.length ? Math.round([...roster].sort((a, b) => b.r - a.r).slice(0, 11).reduce((s, p) => s + p.r, 0) / Math.min(11, roster.length)) : null)
    : worldRosterXIAvg(career, clubName);
  const squadValue = useMemo(() => roster.reduce((s, p) => s + p.v, 0), [roster]);
  /* Round 145: the board line quotes the real league demand for this club,
     lowercased into the sentence, instead of a raw "top N" rank. */
  const boardWant = useMemo(() => {
    const label = boardWantLabel(clubName, career.eraId);
    // The relegation label is two sentences, which reads wrong mid line. Note
    // "Win the 2. Bundesliga" also contains a period, so no generic split.
    if (label === 'Stay up. Avoid relegation') return 'stay up, avoid relegation';
    return label.charAt(0).toLowerCase() + label.slice(1);
  }, [clubName, career.eraId]);

  const table = sortedLeagueTable(career);
  const rowIdx = table.findIndex(r => r.club === clubName);
  const row = rowIdx >= 0 ? table[rowIdx] : null;
  const inMyLeague = careerLeagueOf(career).clubs.includes(clubName);
  const rivalLedger = !fromMySquad && career.premierLeagueRivalAvailability === PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1
    ? readRivalAvailability(career.rivalAvailability) : null;
  const lastLeagueMatch = rivalLedger?.season === career.season
    ? rivalLedger.clubs.find(match => match[0] === clubName) : undefined;
  const rosterByKey = new Map(lastLeagueMatch ? projected.flatMap(player => {
    const key = rivalRosterKey(career, clubName, player);
    return key ? [[key, player] as const] : [];
  }) : []);
  const day = lastLeagueMatch ? isoDate(entryDatesOf(career)[career.week - 1] ?? kickoffOf(career)) : '';
  const rivalInjuries = lastLeagueMatch ? (rivalLedger?.players ?? []).flatMap(([key, , , injury]) => {
    const member = rosterByKey.get(key);
    return member && injury && injury.injuredOn <= day && day < injury.returnDate ? [{ key, member, injury }] : [];
  }) : [];

  if (fixturesClub === clubName) {
    const fixtures = clubLeagueFixtures(career, clubName);
    return <section aria-label="Club league fixtures" className="space-y-3">
      <button type="button" onClick={() => setFixturesClub(null)} className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> Back
      </button>
      <div><h2 className="text-lg font-bold">{clubName} fixtures</h2>
        {fixtures && <p className="text-xs text-muted-foreground">{fixtures.leagueName} · {worldSeasonLabel(career)}</p>}
      </div>
      {fixtures ? <ul className="max-h-[48vh] overflow-y-auto overscroll-contain space-y-2 pr-1">
        {fixtures.rows.map(row => <li key={`${row.round}-${row.home}-${row.away}`} data-club-fixture={row.round} className="rounded-xl border border-border p-3">
          <p className="text-[10px] text-muted-foreground">Matchday {row.round + 1}</p>
          <p className="break-words text-sm font-semibold">{row.home} vs {row.away}</p>
          <p className="text-sm">{row.status === 'recorded' ? `${row.homeGoals} - ${row.awayGoals}` : row.status === 'upcoming' ? 'Upcoming' : 'Result not recorded'}</p>
        </li>)}
      </ul> : <p className="text-sm text-muted-foreground">League fixtures are not available for this club in this save.</p>}
    </section>;
  }

  return (
    <div>
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors mb-3"
      >
        <ChevronLeft className="w-3.5 h-3.5" /> Back
      </button>

      {/* Club header */}
      <div className="bg-card border border-border rounded-2xl p-4 mb-3">
        <div className="flex items-center gap-2.5 mb-2">
          <span className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: def.color }} />
          <div className="min-w-0">
            <div className="text-xl font-bold font-display text-foreground truncate">{clubName}</div>
            <div className="text-[10px] text-muted-foreground">
              {league.name} · {TIER_INFO[def.tier].emoji} {TIER_INFO[def.tier].label}
              {clubName === career.clubName ? ' · your club' : ''}
            </div>
            {/* Round 308: the other dugout has a name now. Your own club
                shows your created manager if one exists, second person if
                not, and rivals show the generated name and its tenure.
                Round 1606: a real opening day manager shows with the month
                he took the job, and nothing else about him; every made up
                one wears MADE UP so the page says which is which. */}
            {clubName === career.clubName ? (
              career.manager && (
                <div className="text-[10px] text-muted-foreground">Manager: <span className="text-foreground font-semibold">{career.manager.name}</span> (you)</div>
              )
            ) : (
              dugout && (
                <div className="text-[10px] text-muted-foreground flex flex-wrap items-center gap-x-1 gap-y-0.5 min-w-0" data-cm-dugout={dugout.real ? 'real' : 'made-up'}>
                  <span className="truncate max-w-full">
                    Manager: <span className="text-foreground font-semibold">{dugout.name}</span>
                    {dugout.real
                      ? (realDugoutSince(dugout.appointed) ? ` · ${realDugoutSince(dugout.appointed)}` : '')
                      : (dugout.since ? ` · since S${dugout.since}` : '')}
                  </span>
                  {!dugout.real && <MadeUpTag title={dugout.partial ? DUGOUT_PARTIAL_TITLE : DUGOUT_MADE_UP_TITLE} />}
                </div>
              )
            )}
          </div>
          <Eye className="w-4 h-4 text-muted-foreground ml-auto shrink-0" />
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          <div>
            <div className="text-lg font-bold font-display text-foreground">{xiAvg !== null ? Math.round(xiAvg) : '-'}</div>
            <div className="text-[9px] text-muted-foreground">Best XI</div>
          </div>
          <div>
            <div className="text-lg font-bold font-display text-gold">{money(Math.round(squadValue))}</div>
            <div className="text-[9px] text-muted-foreground">Squad value</div>
            {saleRatioMen && (
              <div className="text-[9px] text-muted-foreground">a sale pays {money(Math.round(salePays))}</div>
            )}
          </div>
          <div>
            <div className="text-lg font-bold font-display text-foreground">{row && inMyLeague ? `#${rowIdx + 1}` : '-'}</div>
            <div className="text-[9px] text-muted-foreground">Position</div>
          </div>
          <div>
            <div className="text-lg font-bold font-display text-foreground">{row && inMyLeague ? `${row.w}-${row.d}-${row.l}` : '-'}</div>
            <div className="text-[9px] text-muted-foreground">W-D-L</div>
          </div>
        </div>
        {row && inMyLeague && (
          <div className="grid grid-cols-3 gap-2 text-center mt-2 pt-2 border-t border-border/40">
            <div><span className="text-xs font-bold text-foreground">{row.gf}</span> <span className="text-[9px] text-muted-foreground">scored</span></div>
            <div><span className="text-xs font-bold text-foreground">{row.ga}</span> <span className="text-[9px] text-muted-foreground">conceded</span></div>
            <div><span className="text-xs font-bold text-foreground">{row.pts}</span> <span className="text-[9px] text-muted-foreground">points</span></div>
          </div>
        )}
        {/* Round 145: this line used to print the raw strength rank ("top 20"
            at a rank 20 club), which is exactly the phrasing the owner told us
            to kill. It now says what the board actually demands. */}
        <div className="text-[9px] text-muted-foreground mt-2">
          Board wants: <span className="text-foreground font-semibold">{boardWant}</span> · transfer budget around {money(def.budget)}
        </div>
        <button type="button" onClick={() => setFixturesClub(clubName)} className="mt-2 min-h-11 rounded-lg border border-border px-3 text-sm font-semibold">Fixtures</button>
      </div>

      {lastLeagueMatch && (
        <details className="mb-3 rounded-2xl border border-border bg-card px-3" data-cm-rival-availability={clubName}>
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">
            Last league lineup {rivalInjuries.length > 0 ? `· ${rivalInjuries.length} out injured` : ''}
          </summary>
          <p className="pb-2 text-xs text-muted-foreground">
            Matchday {lastLeagueMatch[1] + 1} · {shortDate(parseIsoDate(lastLeagueMatch[2]))}
          </p>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-1 break-words pb-3 text-xs">
            {lastLeagueMatch[3].map(key => {
              const member = rosterByKey.get(key);
              const name = member?.n ?? savedStarterName(key);
              return name ? <li key={key}>{name}{member?.g && <MadeUpTag className="ml-1" />}</li> : null;
            })}
          </ul>
          {rivalInjuries.length > 0 && <>
            <h3 className="text-xs font-semibold">Out injured</h3>
            <ul className="space-y-1 break-words pb-3 text-xs">
              {rivalInjuries.map(({ key, member, injury }) => (
                <li key={key} data-cm-rival-return={injury.returnDate}>
                  {member.n}{member.g && <MadeUpTag className="ml-1" />} · expected back {shortDate(parseIsoDate(injury.returnDate))}
                </li>
              ))}
            </ul>
          </>}
        </details>
      )}

      {/* Full squad */}
      <div className="bg-card border border-border rounded-2xl p-3">
        <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase tracking-wide pb-1 border-b border-border/60">
          <span>Squad ({roster.length} on the books)</span>
          <span>Worth · OVR</span>
        </div>
        {roster.map(p => (
          <div key={p.n} className="flex items-center gap-2 py-1.5 border-b border-border/30 last:border-0">
            <span className="w-9 shrink-0 text-[10px] font-bold text-muted-foreground bg-secondary rounded px-1 py-0.5 text-center">{p.p}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-foreground truncate">{p.n}</span>
                {p.g && <MadeUpTag />}
              </div>
              <div className="text-[9px] text-muted-foreground">{p.a}y</div>
            </div>
            <span className="shrink-0 text-right leading-tight">
              <span className="block text-[10px] font-bold text-gold">{money(p.v)}</span>
              {p.s !== undefined && <span className="block text-[9px] text-muted-foreground">sells {money(p.s)}</span>}
            </span>
            <span className={cn('text-sm font-bold font-display w-7 text-right', ratingTint(p.r))}>{p.r}</span>
          </div>
        ))}
        {cover > 0 && (
          <p className="pt-2 text-xs text-muted-foreground" data-matchday-cover={cover}>
            {cover === 1 ? 'One academy player helps' : cover + ' academy players help'} out on matchdays.
            {' '}You can’t sign them. See Matchday call-ups in the table for their names.
          </p>
        )}
        {roster.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-4">No scouted data on this squad yet.</p>
        )}
        {modelOnlyRoster && <p data-cm-kleague-roster={cslModel ? undefined : true} data-cm-csl-roster={cslModel || undefined} className="text-[9px] text-yellow-500/80 pt-2">No verified opening roster is held for this club. Its starting players are generated; players signed later belong to this save. Ratings and values are game estimates.</p>}
        {englishOpening && <p className="pt-2 text-xs text-muted-foreground">
          This club started in the {career.startYear} Championship. Players marked (EFL) are generated for this save.
        </p>}
        {germanOpening && <p className="pt-2 text-xs text-muted-foreground">
          We have part of the {career.startYear} squad. Some exact positions are estimates.
        </p>}
        {!englishOpening && !germanOpening && !modelOnlyRoster && isPartialClub(clubName, career.eraId, career.historicalRoster) && roster.length > 0 && (
          <p className="text-[9px] text-yellow-500/80 pt-2">The market data covers only part of this squad.</p>
        )}
        {isMyCustom && (
          <p className="text-[9px] text-yellow-500/80 pt-2">
            The club you founded. Its original squad was generated for it and is marked as made up;
            every real player in it arrived through the transfer market.
            {saleRatioMen && ' You started with a better squad than your money buys, so the made up players marked "sells" go for less than they are worth: what a sale pays, the same figure the transfer screen quotes.'}
          </p>
        )}
        {!modelOnlyRoster && !fromMySquad && onYears > 0 && roster.length > 0 && (
          <p className="text-[9px] text-yellow-500/80 pt-2">
            {worldSeasonLabel(career)} squad. {isHistoricEra(career.eraId)
              ? 'Players age as you play. Transfers and retirements follow your save.'
              : 'Real players from August 2026 aged forward, with anyone who retired replaced by players this game made up, marked above.'}
          </p>
        )}
      </div>
    </div>
  );
}

export default ClubDetailScreen;
