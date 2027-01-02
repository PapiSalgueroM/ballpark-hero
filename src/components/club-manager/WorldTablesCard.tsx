import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { SpanishTiebreaks } from '@/components/soccer/SpanishTiebreaks';
import { FrenchPromotionRace } from '@/components/club-manager/FrenchPromotionRace';
import { EnglishPromotionRace } from '@/components/club-manager/EnglishPromotionRace';
import { championshipDay } from '@/lib/clubManagerCalendar';
import { englishRulings } from '@/lib/clubManagerEnglishDeductions';
import { eflPlaces } from '@/lib/clubManagerEfl';
import { GermanPromotionRace } from '@/components/club-manager/GermanPromotionRace';
import { historicGermanRules } from '@/lib/clubManagerGermanMovement';
import { worldYear } from '@/lib/clubManager';
import { SerieBField } from '@/components/club-manager/SerieBField';
import { serieBPlaces } from '@/lib/clubManagerItalianPlayoffs';
import { HistoricLeagueRules } from '@/components/club-manager/HistoricLeagueRules';
import { isHistoricEra } from '@/lib/clubManagerEras';
import { frenchDivision, frenchDrop } from '@/lib/clubManagerFrenchMovement';
import { frenchMeetingsSeason } from '@/lib/ligue1Meetings';
import { isShortFrenchSeason } from '@/lib/ligue1ShortSeason';
import { uclPlacesIn, worldLeagueDefs, careerLeagueOf, sortedWorldTable, careerLeagueWeeks, leagueTiebreak, tiebreakFootnote, LEAGUE_NATIONS } from '@/lib/clubManager';
import type { CareerState, TableRow } from '@/lib/clubManager';
import { LeagueTableCard } from '@/components/club-manager/LeagueTableCard';
import { SegundaPlayoffCard } from '@/components/club-manager/SegundaPlayoffCard';
import PremierRunIn from '@/components/club-manager/PremierRunIn';
import { FlagImg } from '@/components/FlagImg';
import { CSL_LEAGUE_2026 } from '@/data/cslLeague2026';
import { K_LEAGUE_2026 } from '@/data/kLeague2026';

interface WorldTablesCardProps {
  career: CareerState;
  /** My own league's live table (already sorted upstream). */
  myRows: TableRow[];
  onClubClick?: (club: string) => void;
}

/**
 * Round 95: standings for every league, not just the one I manage in.
 * His ask: "I would love it if u can see the standings of others leagues."
 * Every other league is simulated week by week alongside mine, so these are
 * live tables rather than a static preview.
 *
 * Round 163, his league views list: a flag on every league, and the tables
 * exist BEFORE a ball is kicked. Pre-season every table shows the full
 * membership in alphabetical order with my club starred, exactly how the
 * matchday apps he uses present an unstarted season.
 */
export function WorldTablesCard({ career, myRows, onClubClick }: WorldTablesCardProps) {
  const myLeague = careerLeagueOf(career);
  const [pick, setPick] = useState<string>(myLeague.id);
  const [browsing, setBrowsing] = useState(false);
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const browseRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);

  // My league first, then the rest of THIS SAVE'S world in its usual order.
  // Round 312: this list came from REAL_LEAGUES, so an era save offered the
  // whole modern set, none of it simulated, with a duplicate of the save's
  // own league under the modern def's name.
  const leagues = useMemo(
    () => [myLeague, ...worldLeagueDefs(career).filter(l => l.id !== myLeague.id)].map(league => {
      const savedClubs = league.id === myLeague.id ? career.leagueClubs : career.world?.[league.id]?.table.map(row => row.club);
      return savedClubs?.length ? { ...league, clubs: savedClubs } : league;
    }),
    [myLeague, career],
  );

  const active = leagues.find(l => l.id === pick) ?? myLeague;
  const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  const matches = leagues.filter(league => {
    const text = normalize([league.name, LEAGUE_NATIONS[league.id] ?? '', ...league.clubs].join(' '));
    return terms.every(term => text.includes(term));
  });
  const nations = [...new Set(matches.map(league => LEAGUE_NATIONS[league.id] ?? 'Other leagues'))];
  const closeBrowser = (id?: string) => {
    if (id) setPick(id);
    returnFocus.current = true;
    setBrowsing(false);
    setQuery('');
  };
  useEffect(() => {
    if (browsing) searchRef.current?.focus({ preventScroll: true });
    else if (returnFocus.current) {
      browseRef.current?.focus({ preventScroll: true });
      returnFocus.current = false;
    }
  }, [browsing]);
  const mine = active.id === myLeague.id;
  const world = career.world?.[active.id];
  // Round 462: every table in its own league's order (Spain and Italy split
  // level points on head to head), and the footnote says which order.
  function standings(): TableRow[] {
    if (mine) return myRows;
    if (world) return sortedWorldTable(career, active.id, world.table);
    // Opening deductions apply even before the first simulation update.
    const opening = [...active.clubs]
      .sort((a, b) => a.localeCompare(b))
      .map(club => ({ club, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }));
    return career.historicalEnglishPyramid && eflPlaces(active.id)
      ? sortedWorldTable(career, active.id, opening) : opening;
  }
  const rows = standings();
  const played = mine
    ? career.calendar.slice(0, career.week).filter(e => e.type === 'league').length
    : world?.round ?? 0;
  const total = careerLeagueWeeks(career, active.id, active.clubs.length);
  const shortened = isShortFrenchSeason(career, active.id);
  const preseason = rows.length > 0 && rows.every(r => r.w + r.d + r.l === 0);
  const footnote = preseason ? undefined : tiebreakFootnote(leagueTiebreak(active.id), rows, career.pairResults?.[active.id]);
  const historicPlaces = isHistoricEra(career.eraId) && active.euro ? uclPlacesIn(active) : undefined;
  const spain = career.historicalSpanishTable === 1 && active.id === 'laliga' + career.startYear;
  const german = career.historicalGermanPyramid === 1;
  const zweite = german && active.id === 'zweite' + career.startYear;
  const germanField = zweite || (german && active.id === 'bundesliga' + career.startYear);
  const rules = germanField ? historicGermanRules(worldYear(career)) : undefined;
  const france = frenchDivision(career, active.id);
  const linkedFrance = !!france && career.historicalFrenchPlayoffs === 1 && worldYear(career) >= 2023;
  const contraction = !!france && worldYear(career) === 2022;
  const efl = career.historicalEnglishPyramid === 1 && active.id === 'championship' + career.startYear;
  const premier = career.historicalEnglishPyramid === 1 && active.id === 'premier' + career.startYear;
  const places = career.historicalEfl ? eflPlaces(active.id, career.season) : undefined;
  const serieA = career.historicalItalianPyramid && active.id === 'seriea2010';
  const serieB = career.historicalItalianPyramid && active.id === 'serieb2010';
  const yearB = 2010 + career.season - 1;
  const updatedB = career.expandedItalianPlayoffs === 1;
  const promotionB = serieB && (updatedB || career.season <= 3)
    ? serieBPlaces(yearB, rows, played >= total) : undefined;
  const survival = serieB && career.italianSurvival === 1;
  const gap = survival && rows.length >= 5 ? rows[rows.length - 5].pts - rows[rows.length - 4].pts : 0;
  const direct = survival && played >= total && gap >= 5;
  const drop = survival ? (direct ? 4 : 3) : premier || serieA ? 3 : places?.drop ?? frenchDrop(career, active.id);
  const dropFrom = drop ? rows.length - drop + 1 : undefined;
  const segunda = active.id === 'segunda';
  const spanishField = career.spanishPlayoffs?.season === career.season ? career.spanishPlayoffs : undefined;
  const kLeagueModel = active.id === K_LEAGUE_2026.id;
  const cslModel = active.id === CSL_LEAGUE_2026.id;
  const excluded = places?.tier === 5 && career.season === 4 && rows.some(t => t.club === 'Gateshead')
    && (career.eflPlayoffs?.conference || championshipDay(career) >= 20240421) ? 'Gateshead' : undefined;
  const openingDeductions = (efl || places || cslModel) && preseason && rows.some(row => row.pts < 0);

  return (
    <div className="space-y-3" data-world-tables>
      {browsing ? <section aria-label="League browser" className="rounded-2xl border border-border bg-card p-3 space-y-3" onKeyDown={event => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeBrowser(); }
      }}>
        <div className="flex items-center justify-between gap-3">
          <div><h3 className="text-base font-black">Explore your world</h3><p className="text-xs text-muted-foreground">{leagues.length} leagues in this save</p></div>
          <button type="button" onClick={() => closeBrowser()} className="min-h-11 shrink-0 rounded-lg border border-border px-3 text-sm font-semibold">Back</button>
        </div>
        <label className="block text-sm font-semibold">Find a league or club
          <input ref={searchRef} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="League, country or club" className="mt-1 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-base font-normal" />
        </label>
        <p role="status" className="text-xs text-muted-foreground">{matches.length} {matches.length === 1 ? 'league' : 'leagues'} found</p>
        {matches.length ? <div className="max-h-[48vh] overflow-y-auto overscroll-contain space-y-4 pr-1" data-world-league-list>
          {nations.map(nation => <section key={nation} aria-label={nation}>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{nation}</h4>
            <div className="grid gap-2 sm:grid-cols-2">{matches.filter(league => (LEAGUE_NATIONS[league.id] ?? 'Other leagues') === nation).map(league => <button
              type="button" key={league.id} aria-pressed={league.id === active.id} onClick={() => closeBrowser(league.id)} data-world-league={league.id}
              className={cn('flex min-h-[60px] min-w-0 items-center gap-3 rounded-xl border p-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary', league.id === active.id ? 'border-primary bg-primary/10' : 'border-border bg-background hover:border-primary')}
            >
              {LEAGUE_NATIONS[league.id] && <FlagImg name={LEAGUE_NATIONS[league.id]} size={20} />}
              <span className="min-w-0"><span className="block break-words text-sm font-bold">{league.name}</span><span className="block text-xs text-muted-foreground">{league.clubs.length} clubs{league.id === myLeague.id ? ' · Your league' : ''}</span></span>
            </button>)}</div>
          </section>)}
        </div> : <div className="rounded-xl bg-muted/30 p-4 text-sm"><p>No leagues match that search in this save.</p><button type="button" className="mt-2 min-h-11 rounded-lg border border-border px-3 font-semibold" onClick={() => { setQuery(''); searchRef.current?.focus({ preventScroll: true }); }}>Clear search</button></div>}
      </section> : <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3">
        <div className="flex min-w-0 basis-full items-center gap-2 sm:basis-0 sm:flex-1">
          {LEAGUE_NATIONS[active.id] && <FlagImg name={LEAGUE_NATIONS[active.id]} size={20} />}
          <div className="min-w-0"><h3 className="break-words text-sm font-bold">{active.name}</h3><p className="text-xs text-muted-foreground">{active.clubs.length} clubs{active.id === myLeague.id ? ' · Your league' : ''}</p></div>
        </div>
        <button ref={browseRef} type="button" className="min-h-11 rounded-xl border border-primary bg-primary/10 px-3 text-sm font-bold" onClick={() => setBrowsing(true)}>Browse leagues</button>
        {!mine && <button type="button" className="min-h-11 rounded-xl border border-border px-3 text-sm font-semibold" onClick={() => { browseRef.current?.focus({ preventScroll: true }); setPick(myLeague.id); }}>My league</button>}
      </div>}

      {!browsing && (rows.length > 0 ? (
        <>
          {(segunda || (active.id === 'laliga' && spanishField)) && career.spanishPlayoffRules && (
            <SegundaPlayoffCard field={spanishField} club={career.clubName} />
          )}
          {segunda && !career.spanishPlayoffRules && (
            <p className="rounded-xl border border-border bg-card p-3 text-xs text-muted-foreground">
              This career uses direct promotion. The top three clubs move to La Liga at the end of the season.
            </p>
          )}
          {(premier || efl || places) && <EnglishPromotionRace career={career} lower={efl} leagueId={active.id} excluded={excluded} />}
          {(premier || places) && englishRulings(premier ? 1 : places!.tier, career.season, championshipDay(career), career.eflSummer).map(r =>
            rows.some(t => t.club === r.club) && (
              <p key={r.day} className="text-xs text-muted-foreground">
                {r.club} lost {r.points === 1 ? 'a point' : r.points + ' points'} for {r.reason}.
              </p>
            ))}
          {germanField && <GermanPromotionRace career={career} />}
          {france && linkedFrance && <FrenchPromotionRace career={career} division={france} />}
          {france && !linkedFrance && (
            <section data-french-division={france} className="rounded-xl border border-border bg-card p-3 text-xs space-y-1">
              <p className="font-bold">{contraction ? 'Ligue 1 is shrinking to 18 clubs' : 'Two up, two down'}</p>
              <p>{france === 1 ? (contraction
                ? 'Finish 16th or higher to stay up. The bottom four drop into Ligue 2. Its top two come up.'
                : 'The bottom two go down. The top two in Ligue 2 take their places.')
                : (contraction ? 'The top two go up. The bottom four leave Ligue 2. You can take a job here from next season.'
                  : 'Finish in the top two to go up. There’s no playoff or drop to a third tier in this save.')}</p>
              <p className="text-muted-foreground">Your results decide who moves. Your original Ligue 1 clubs keep their squads. New arrivals have simulated players.</p>
            </section>
          )}
          {serieB && <section aria-label="Serie B promotion" className="space-y-2 rounded-xl border border-border bg-muted/40 p-3 text-xs leading-relaxed">
            {yearB < 2013 ? <p>Finish in the top two to go up. Third goes up too with a 10-point lead over fourth. Otherwise, third to sixth play two legs per round for the last spot. The higher seed wins a tie on aggregate.</p>
              : !updatedB ? <p>Finish in the top three to go up.</p>
              : <>
                <p>The top two go up. Third joins them with a {yearB < 2017 ? 10 : 15}-point lead over fourth.</p>
                <p>{yearB < 2017
                  ? 'Otherwise, third and fourth enter the playoffs. Fifth to eighth join if they finish within 14 points of third.'
                  : 'Otherwise, third to eighth play for the last spot. Third and fourth start in the semifinals.'}</p>
                <details>
                  <summary className="cursor-pointer py-3 font-bold">How do the playoffs work?</summary>
                  <p>First round games are one match. A draw goes to extra time, then the higher seed goes through. Semifinals and the final are two legs. Away goals count the same as home goals.</p>
                  <p className="mt-2">If the total score is level, the team that finished higher wins.{yearB >= 2015 && ' One exception applies in the final. If both teams also finished level on league points, they play extra time and then penalties if needed.'}</p>
                  <p className="mt-2">Your season review shows the simulated results.</p>
                </details>
              </>}
            <p className="text-muted-foreground">{!updatedB && yearB < 2013 && 'From 2013/14, the top three go straight up in this save. '}<SerieBField career={career} />{!survival && 'There’s no drop to the third tier.'}</p>
            {survival && <div className="space-y-1 border-t border-border pt-2">
              <p className="font-semibold">Survival race</p>
              <p>The bottom three go down. The two above them play home and away unless the gap is five points or more. Then the lower team goes down too.</p>
              {rows.length >= 5 && <p className="font-semibold">{rows[rows.length - 5].club} and {rows[rows.length - 4].club} · {gap === 0 ? 'Level on points' : gap + (gap === 1 ? ' point apart' : ' points apart')}{played >= total && (direct ? ' · No playoff' : ' · Survival playoff')}</p>}
              <p>The higher team hosts the second leg and stays up if the total is level.{yearB >= 2015 && ' If they also finished level on points, extra time and penalties can decide it instead.'}</p>
              {career.italianPrima2011 && (yearB === 2011 || career.italianPrima2012 && (yearB === 2012 || yearB === 2013)) &&
                <p>Four teams come up from Prima Divisione. Each group sends its winner and one playoff winner.
                  {yearB === 2013 && ' Second to ninth get a playoff spot this year.'}
                  {yearB === 2013 && career.italianLega2014 && ' Next year, Lega Pro expands to three groups of 20.'}</p>}
              {career.italianLega2014 && yearB >= 2014 && <p>
                The three {(career.italianLega2017 && yearB === 2017 || career.italianLega2018 && yearB === 2018) ? 'Serie C' : 'Lega Pro'} group winners go up. {career.italianLega2018 && yearB === 2018
                  ? 'Another 28 clubs play for two places. Both finals are over two legs. Group C has 19 teams, so its record gets scaled to 38 games for seeding.'
                  : career.italianLega2017 && yearB === 2017
                  ? 'Each team plays 36 games. Another 28 clubs play for one place in Serie B. Third place and the cup spot get you to the national rounds. Second gets you straight to the quarterfinals.'
                  : career.italianLega2016 && yearB === 2016
                  ? '28 clubs play for the last spot. The runners-up and the team with the cup place skip the first round.'
                  : 'Second, third and the two best fourth-place teams play for the last spot.'}
                {career.italianLega2015 && yearB === 2014 && ' Next year, each group drops to 18 clubs.'}
                {career.italianLega2015 && yearB === 2015 && ' Each club plays 34 games. The groups return to 20 clubs next year.'}
                {career.italianLega2016 && yearB === 2015 && ' The playoffs expand to 28 clubs next season.'}
                {career.italianLega2017 && yearB === 2016 && ' Next season it’s Serie C, with three groups of 19.'}
                {career.italianLega2016 && yearB >= 2016 && ' Lupa Castelli Romani became Racing Roma in 2016. This save keeps their original name.'}
                {career.italianLega2018 && yearB >= 2018 && ' Juventus U23 can’t take a Serie A place or enter the main cup.'}
                {yearB > (career.italianLega2018 ? 2018 : career.italianLega2017 ? 2017 : career.italianLega2016 ? 2016 : career.italianLega2015 ? 2015 : 2014) && ' This save uses the 2014/15 format.'}
              </p>}
              <p className="text-muted-foreground">Serie B is the lowest playable league in Italy. If you go down, you’ll need a new job.</p>
            </div>}
            <p className="text-muted-foreground">Players marked (Simulated) fill gaps in the historical squads, including at newly promoted clubs.</p>
          </section>}
          {historicPlaces !== undefined && <HistoricLeagueRules key={active.id} career={career}
            places={historicPlaces} clubs={active.clubs} league={active.id} onClubClick={onClubClick} />}
          {mine && <PremierRunIn career={career} rows={rows} leagueId={active.id} />}
          {kLeagueModel && <p data-cm-kleague-table className="text-xs text-muted-foreground">This is the game's 22-match league on the shared August to May calendar. The real 2026 K League 1 played 33 matches then five split matches. The split, Korea Cup, AFC places and promotion/relegation are not played here; table order uses the game's sorting rules.</p>}
          <LeagueTableCard
            rows={rows}
            myClub={career.clubName}
            title={preseason
              ? `${active.name} · pre-season, ${openingDeductions ? 'opening deductions' : 'alphabetical order'}`
              : `${active.name} · round ${Math.min(played, total)} of ${total}`}
            preseason={preseason}
            onClubClick={onClubClick}
            showAverage={shortened}
            footnote={shortened
              ? 'The season stopped early. Each team plays 27 or 28 games. We rank the final table by points per game (PPG), then head-to-head points if both legs were played, then goal difference and goals scored.'
              : france === 3 && !preseason
              ? 'Level on points? This save uses goal difference, then goals scored, then club name.'
              : (france || frenchMeetingsSeason(career, active.id)) && !preseason
              ? 'Level on points and goal difference at the end? We compare points, goal difference, goals and away goals in your meetings. Overall goals and away goals come next.'
              : germanField && !preseason
              ? 'Level on points? Goal difference, then goals scored, then aggregate head-to-head, then away goals in those games and across the season.'
              : spain && !preseason
                ? 'Level on points? Once everyone tied has played each other twice, we check head-to-head points and goal difference. If a club pulls clear, the others start the comparison again. Overall goal difference and goals scored come next.'
                : kLeagueModel && footnote ? `Game tiebreak: ${footnote}` : footnote}
            dropFrom={dropFrom}
            survivalPlaces={survival && !direct ? [rows.length - 4, rows.length - 3] : undefined}
            playoffPlace={linkedFrance && (france === 1 || (france === 2 && worldYear(career) >= 2024)) ? 16 : undefined}
            promotionExcluded={excluded}
            zoneTop={serieB ? (promotionB?.direct ?? 3) : excluded && rows[0]?.club === excluded ? 2 : places ? places.direct : efl || france === 2 || france === 3 ? 2 : zweite ? rules?.direct : segunda ? (career.spanishPlayoffRules ? 2 : 3) : kLeagueModel || cslModel ? 0 : historicPlaces}
            playoffTo={serieB ? promotionB?.last : places ? places.playoff : efl ? (worldYear(career) >= 2026 ? 8 : 6) : linkedFrance && france === 2 ? 5 : france === 3 ? 3 : zweite && rules?.playoff ? 3 : segunda && career.spanishPlayoffRules ? 6 : undefined}
            scoutLine={kLeagueModel ? 'Tap a club to open its squad page.' : undefined}
          />
          {spain && !preseason && <SpanishTiebreaks rows={rows} pairs={career.pairResults?.[active.id] ?? {}} />}
          {preseason && (
            <p data-cm-csl-opening-points={(cslModel && openingDeductions) || undefined} className="text-[9px] text-muted-foreground px-1">
              {openingDeductions ? 'The table is ordered by points, including the opening deductions.' : 'No games yet, so the order means nothing.'} Positions appear with the first round.
            </p>
          )}
          {!mine && !preseason && (
            <p className="text-[9px] text-muted-foreground px-1">
              Simulated live alongside your season, week for week. Tap a club to scout their squad.
            </p>
          )}
        </>
      ) : (
        <div className="bg-card border border-border rounded-2xl p-4 text-xs text-muted-foreground">
          {active.name} kicks off with your next league round.
        </div>
      ))}
    </div>
  );
}

export default WorldTablesCard;
