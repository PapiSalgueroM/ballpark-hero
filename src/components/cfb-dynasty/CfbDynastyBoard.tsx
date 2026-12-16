/**
 * CFB Dynasty's board. Since Round 912 the board itself is the shared college
 * one (src/components/college-dynasty/CollegeDynastyBoard.tsx), also driving
 * CBB Dynasty. This file says what is football about it: the engine, the
 * save, the words, the 12 game slate with rivalry week, and the recap of the
 * conference title games and national playoff.
 */
import CollegeDynastyBoard, {
  type CollegePhase, type CollegeRecapView, type CollegeSport,
} from '@/components/college-dynasty/CollegeDynastyBoard';
import { revealDelay } from '@/components/club-manager/Celebration';
import {
  CFB_SCHOOLS, CFB_SCHOOL_MAP, CFB_SCHOOL_STATES, CFB_CONFS, CFB_ROUNDS, CFB_RIVALRY_ROUND, cfbGenName,
  initCfb, simCfbRound, cfbRankings, confStandings, runCfbPostseason, cfbPlayoffSize,
  heismanRace, cfbRecruitClass, cfbPortalPool, signRecruit, cfbOffseason,
  cfbStrength, cfbEnableDepth, cfbOpenOffseason, cfbHireCoordinator, cfbFireCoordinator,
  cfbPayroll, cfbUnits, cfbSosTable, cfbRivalOf, cfbFixtures, ensureCfbSlate, CFB_LEAGUES,
  type CfbState, type CfbTeam, type CfbGame, type CfbPlayoffGame, type CfbRecruit, type HeismanFinalist,
  ensureCfbIds,
} from '@/lib/cfbDynasty';
import type { StaffRole } from '@/lib/collegeProgram';
import { readCfbSeasonArchive, retainCfbSeason } from '@/lib/cfbSeasonArchive';
import { cfbCalendarWeekDate, createCfbSeasonCalendar, isCfbSeasonCalendar } from '@/lib/cfbSeasonCalendar';
import { parseIsoDate, shortDate } from '@/lib/calDate';
import { CFB_RECRUITING } from '@/lib/collegeRecruiting';
/* Round 1320: the athletic director, bound once in its own file. */
import { cfbSeatBinding } from '@/lib/cfbSeatBind';

const SAVE_KEY = 'cfb-dynasty-save-v1';

/* Round 1554: `fifth` is the Group of Five school that took the fifth automatic spot. Absent on older saves. */
type Postseason = { ccgs: CfbPlayoffGame[]; bracket: CfbPlayoffGame[]; champion: string; heisman: HeismanFinalist[]; fifth?: string; field?: string[] };

interface SaveShape {
  st: CfbState; phase: CollegePhase;
  recruits: CfbRecruit[] | null; portal: CfbRecruit[] | null;
  /* Round 426 part three: present on a save written from the recap screen,
     so the recap can be drawn again after a reload. Absent on older saves. */
  postseason?: Postseason | null;
}

function SeasonArchive({ st, label }: Pick<CollegeRecapView<CfbTeam, CfbState, Postseason>, 'st' | 'label'>) {
  const seasons = readCfbSeasonArchive(st);
  if (!seasons.length) return null;
  return (
    <details data-cfb-season-archive className="rounded-2xl border border-border bg-card p-3 text-xs">
      <summary className="cursor-pointer font-semibold">Past seasons</summary>
      {seasons.map(season => (
        <details key={season.season} className="mt-2 rounded-lg border border-border p-2">
          <summary className="cursor-pointer font-semibold">{label(season.school)} · {season.season}</summary>
          {season.regular.length > 0 && (
            <ul aria-label={label(season.school) + ' ' + season.season + ' schedule results'} className="mt-2 space-y-1">
              {season.regular.map(game => {
                const date = cfbCalendarWeekDate(season.calendar, season.season, game.round);
                return <li key={game.round}>Week {game.round} · {game.home ? 'vs' : 'at'} {label(game.opp)} · {game.won ? 'W' : 'L'} {game.us}-{game.them}
                  {date && <> · <time dateTime={date}>{shortDate(parseIsoDate(date))}</time></>}
                </li>;
              })}
            </ul>
          )}
          <ul aria-label={season.season + ' postseason results'} className="mt-2 space-y-1 text-muted-foreground">
            {[...season.ccgs, ...season.bracket].map((game, index) => (
              <li key={index}>{game.name} · {label(game.home)} {game.hs}, {label(game.away)} {game.as} · {label(game.winner)} won</li>
            ))}
          </ul>
        </details>
      ))}
    </details>
  );
}

const ROLE_NAME: Record<StaffRole, string> = { OC: 'Offensive coordinator', DC: 'Defensive coordinator' };

/* Round 530: the season curtain's football half. The champion slams in, your
   own line rises, the Heisman lands after the champion, then the title game
   and the ledger tick in, conference title games first and the bracket
   after, the order the engine played them. */
function PlayoffRecap({ st, my, recap: postseason, isChamp, label }: CollegeRecapView<CfbTeam, CfbState, Postseason>) {
  const title = postseason.bracket[postseason.bracket.length - 1];
  const seeds = Array.isArray(postseason.field) && postseason.field.length === 24 ? postseason.field : null;
  const ledger = [
    ...postseason.ccgs.map(g => `${g.name}: ${label(g.winner)} ${Math.max(g.hs, g.as)}-${Math.min(g.hs, g.as)}`),
    ...(postseason.fifth ? [`Group of Five spot: ${label(postseason.fifth)}, the best ranked of the four`] : []),
    ...postseason.bracket.slice(0, -1).map(g => `${g.name}: ${label(g.winner)} beat ${label(g.winner === g.home ? g.away : g.home)} ${Math.max(g.hs, g.as)}-${Math.min(g.hs, g.as)}${g.venue === 'campus' ? ` at ${label(g.home)}` : g.venue === 'neutral' ? ' at a neutral site' : ''}`),
  ];
  return (
    <>
      <p className="cm-slam mt-2 font-display text-2xl font-black text-foreground" style={{ animationDelay: '0.05s' }}>{label(postseason.champion)} win the {st.season} natty</p>
      <p className="cm-rise mt-1 text-sm text-muted-foreground" style={{ animationDelay: '0.25s' }}>
        {isChamp ? 'Plant the flag. The whole sport is yours.' : `Your ${label(st.myTeam)} finished ${my.wins}-${my.losses}${my.champion ? ' as conference champs' : ''}.`}
      </p>
      {/* Round 426: heismanRace can legitimately come back empty, so the
          line is guarded rather than crashing the recap. */}
      {postseason.heisman[0] && (
        <p className="cm-rise mt-1 text-xs text-amber-300 font-bold" style={{ animationDelay: '0.45s' }}>
          🏆 Heisman: {postseason.heisman[0].name} ({postseason.heisman[0].pos}, {label(postseason.heisman[0].team)})
        </p>
      )}
      <p className="cm-tick-in mt-2 text-xs text-muted-foreground" style={{ animationDelay: revealDelay(0) }}>
        Title game: {label(title.winner)} beat {label(title.winner === title.home ? title.away : title.home)} {Math.max(title.hs, title.as)}-{Math.min(title.hs, title.as)}
      </p>
      {seeds && <details className="mt-2 rounded-lg border border-border p-2 text-left text-xs">
        <summary className="cursor-pointer font-semibold">24-team Playoff seeds</summary>
        <ol aria-label="Playoff seeds" className="mt-2 grid list-decimal gap-x-6 gap-y-1 pl-5 sm:grid-cols-2">
          {seeds.map((id, i) => <li key={id}>{label(id)}{i < 8 ? ' · First-round bye' : ''}</li>)}
        </ol>
      </details>}
      <div className="mt-2 max-h-44 space-y-0.5 overflow-y-auto text-[11px] text-muted-foreground">
        {ledger.map((line, i) => (
          <p key={`${st.season}:${i}`} className="cm-tick-in" style={{ animationDelay: revealDelay(i + 1) }}>{line}</p>
        ))}
      </div>
    </>
  );
}

const signed = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(1)}`;
const confName = (conf: string) => conf === 'B1G' ? 'Big Ten' : conf === 'B12' ? 'Big 12' : conf === 'G5' ? 'Group of Five' : conf === 'IND' ? 'Independent' : conf;
/* Round 1554: the groups that play a conference schedule and a title game. */
const LEAGUES: ReadonlySet<string> = new Set(CFB_LEAGUES);
/** What a program plays for, in the welcome line. */
const chase = (id: string, playoffSize: number) => {
  const conf = CFB_SCHOOL_MAP.get(id)?.conf ?? '';
  if (LEAGUES.has(conf)) return 'a conference title to defend';
  return conf === 'IND'
    ? (playoffSize === 24 ? 'an at-large bid to chase as an independent' : 'no conference to win (Notre Dame is independent: finish top 12 and you are in the Playoff)')
    : 'the Group of Five\'s automatic Playoff spot to chase';
};
const rivalryLine = (note: string) => `🔥 Week ${CFB_RIVALRY_ROUND} is rivalry week: ${note}.`;

const CFB_WORDS: CollegeSport<CfbTeam, CfbState, CfbGame, CfbRecruit, Postseason>['words'] = {
  pickIntro: '44 real schools in the post-realignment landscape. Recruit with NIL, survive the conference, make the Playoff, win the natty, then do it again with a new roster. Classes graduate, stars declare early, dynasties are earned. Saves automatically.',
  welcome: (st, id, { label, rivalry }) => {
    const staff = st.teams[id].staff;
    const size = cfbPlayoffSize(st);
    return [
      `Welcome to ${label(id)}. The ${st.season} season kicks off with a 12-game slate, ${chase(id, size)}, and a ${size}-team Playoff waiting in December.`,
      ...(staff?.OC && staff.DC ? [`📋 Your staff: ${staff.OC.name} runs the offense (${staff.OC.rating}), ${staff.DC.name} the defense (${staff.DC.rating}).`] : []),
      rivalryLine(rivalry(id)),
    ];
  },
  depthArrives: (st, { rivalry }) => {
    const staff = st.teams[st.myTeam].staff;
    return [
      `🆕 New this season: coordinators, rivalry week and strength of schedule.${staff?.OC && staff.DC ? ` Your staff: ${staff.OC.name} (offense, ${staff.OC.rating}) and ${staff.DC.name} (defense, ${staff.DC.rating}).` : ''}`,
      rivalryLine(rivalry(st.myTeam)),
    ];
  },
  budgetDepth: (budget, payroll, nil) => `💰 Program budget ${budget}: the staff take ${payroll}, ${nil} left for NIL. Land your class, sort your coordinators, then run it back.`,
  budgetPlain: nil => `💰 NIL budget: ${nil} points. Land your class, raid the portal, then run it back.`,
  signVerb: 'signs with',
  hireTitle: role => role,
  chairName: role => role,
  classNote: '',
  staffTitle: 'Coaching staff',
  staffNote: 'Paid from the same pot as NIL. A coordinator moves his side of the ball by up to 3 points either way.',
  roleName: ROLE_NAME,
  vacantVerb: 'calls',
  portalName: r => r.name,
  portalDetail: r => `${r.pos} · ${r.stars}⭐ · rated ${r.grade} · asks ${r.nilAsk} NIL`,
  seasonLabel: season => `${season}`,
  roundWord: 'Week',
  /* Round 1554: a school outside every league has no conference record to show. */
  recordExtra: t => (LEAGUES.has(CFB_SCHOOL_MAP.get(t.id)?.conf ?? '') || t.confWins + t.confLosses > 0 ? ` (${t.confWins}-${t.confLosses})` : ''),
  standingsTab: 'Conferences',
  depthChart: 'two-deep',
  unitCoach: (role, c) => (c ? `${role} ${c.name}, ${c.rating}` : `${role} chair empty`),
  noStaffYet: 'Coordinators arrive when this season\'s offseason closes.',
  playIntro: (depth, st) => (st.format
    ? `All 12 games are set before kickoff and nobody plays the same team twice in the regular season. ${
      CFB_SCHOOL_MAP.get(st.myTeam)?.conf === 'IND'
        ? `Notre Dame is in no conference, so every game is non-conference and the chase is ${cfbPlayoffSize(st) === 24 ? 'an at-large bid' : 'a top 12 ranking for the Playoff'}`
        : CFB_SCHOOL_MAP.get(st.myTeam)?.conf === 'G5'
          ? 'You are in no conference here, so every game is non-conference and the chase is the Group of Five\'s automatic Playoff spot'
          : 'Weeks 1-4 are out of conference, weeks 5-11 are the conference race with a non-conference date or two mixed in'
    }, and week 12 is rivalry week.`
    : depth
      ? 'Weeks 1-4 are the non-conference gauntlet, 5-11 decide the conference race, and week 12 is rivalry week.'
      : 'Weeks 1-4 are the non-conference gauntlet, 5-12 decide the conference race.'),
  rivalryNow: now => (now ? 'This is rivalry week' : `Week ${CFB_RIVALRY_ROUND} is rivalry week`),
  playButton: (round, final) => (final ? 'Final week + the Playoff' : `Play Week ${round}`),
  playFootnote: st => (cfbPlayoffSize(st) === 24
    ? 'Four conference champs and the highest-ranked Group of Five school get automatic spots. Nineteen at-large teams fill the field. Seeds 1 through 8 get a bye and host in the second round.'
    : st.format
    ? 'Four conference champs and the best ranked Group of Five school get automatic spots, and Notre Dame is in if it ranks top 12. Twelve teams, straight seeding, byes for the top four.'
    : 'Five conference champs auto-qualify; twelve teams, straight seeding, byes for the top four.'),
  sosPending: 'shows up after week 1',
  slateTag: 'W',
  nonConf: ' (non-conf)',
  upNext: (st, note) => (st.round <= CFB_ROUNDS
    ? (st.round < CFB_RIVALRY_ROUND
      ? `Up next: week ${st.round}, opponent drawn on game day. Week ${CFB_RIVALRY_ROUND}: ${note}.`
      : `Up next: rivalry week against ${note}.`)
    : null),
  scheduleNote: 'Same record at the end? The tougher schedule plus the better team ranks higher, and the Playoff\'s at-large spots come off that ranking.',
  scheduleBeforeDepth: 'This dynasty started before the schedule log existed. It starts with next season, along with coordinators and rivalry week.',
  rankCut: cfbPlayoffSize,
  rankMark: ' •',
  rankingsNote: (_depth, st) => cfbPlayoffSize(st) === 24 ? '• the top 24 in the Playoff picture. Automatic bids can move the cut.' : '• the twelve in the Playoff picture right now',
  standingsCut: 2,
  standingsMark: ' (CCG)',
  standingsNote: (depth, st) => `${depth ? `Ranked by conference win percentage, since rivalry week ${st.format ? 'adds a league game for' : 'takes a league game off'} some teams. ` : ''}Top two in each conference meet in the championship game; the winner books a Playoff spot.${st.format ? ` The four Group of Five schools here are not one conference, so they play no title game: the best ranked of them takes the fifth automatic spot. ${cfbPlayoffSize(st) === 24 ? 'Independent Notre Dame can earn an at-large spot.' : 'Notre Dame is independent and gets in if it ranks in the top 12.'}` : ''}`,
};

/* Built on first use rather than at import, so nothing imported is read
   while the modules are still loading, and kept, so the board sees one
   descriptor for the life of the page. */
let sport: CollegeSport<CfbTeam, CfbState, CfbGame, CfbRecruit, Postseason> | null = null;

function cfbSport(): CollegeSport<CfbTeam, CfbState, CfbGame, CfbRecruit, Postseason> {
  return (sport ??= {
    completionId: 'cfb-dynasty',
    saveKey: SAVE_KEY,
    encodeSave: (st, phase, recruits, portal, postseason) => {
      if (phase === 'recap') retainCfbSeason(st, postseason);
      return JSON.stringify({ st, phase, recruits, portal, postseason } satisfies SaveShape);
    },
    recapOf: s => {
      const held = (s as SaveShape).postseason;
      retainCfbSeason(s.st, held);
      return held;
    },
    recapDrawable: () => true,
    championOf: p => p.champion,

    schools: CFB_SCHOOLS,
    schoolMap: CFB_SCHOOL_MAP,
    confs: CFB_CONFS,
    confLabel: confName,
    rounds: CFB_ROUNDS,
    rivalryRound: CFB_RIVALRY_ROUND,
    rivalOf: cfbRivalOf,
    positions: ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'DB', 'K'],
    trail: {
      sport: CFB_RECRUITING, states: CFB_SCHOOL_STATES, genName: cfbGenName,
      depth: { QB: 1, RB: 1, WR: 2, TE: 1, OL: 2, DL: 2, LB: 1, DB: 2, K: 1 },
      recruit: (player, cost) => ({ ...player, pos: player.pos as CfbRecruit['pos'], grade: player.trueOvr, nilAsk: cost }),
    },

    init: (id, rng, opts) => {
      const state = initCfb(id, rng, opts);
      state.calendar = createCfbSeasonCalendar(state.season);
      return state;
    },
    /* Round 1554: a save loaded before its season's first kickoff gets its slate here, so the Schedule tab shows it. */
    ensureIds: (st, recruits, portal) => { ensureCfbIds(st, recruits, portal); ensureCfbSlate(st); },
    fixtures: st => cfbFixtures(st),
    calendarDate: (st, round) => cfbCalendarWeekDate(st.calendar, st.season, round),
    playRound: (state, rng, { label }) => {
      const { games, myGame } = simCfbRound(state, rng, true);
      const lines: string[] = [];
      if (myGame) {
        const won = myGame.winner === state.myTeam;
        const us = myGame.home === state.myTeam ? myGame.hs : myGame.as;
        const them = myGame.home === state.myTeam ? myGame.as : myGame.hs;
        const opp = myGame.home === state.myTeam ? myGame.away : myGame.home;
        lines.push(`${won ? '✅' : '❌'} Week ${state.round}: ${won ? 'beat' : 'lost to'} ${label(opp)} ${us}-${them}${myGame.conference ? ' (conference)' : ''}.`);
        /* Round 728: what rivalry week swung, read off the engine's record. */
        const rv = state.lastRivalry;
        if (myGame.rivalry && rv && rv.season === state.season) {
          lines.push(rv.won
            ? `🔥 Rivalry week is yours. Morale ${signed(rv.morale)} into December, and ${rv.recruit} more budget points when the trail opens.`
            : `🧊 Rivalry week went the wrong way. Morale ${signed(rv.morale)} into December, and ${-rv.recruit} fewer budget points when the trail opens.`);
        }
      }
      return { games, lines };
    },
    closedBeforeRound: () => false,
    /* Round 426 part three: the record carries an entry for this season the
       moment it is played, so a state that already has one is a closed season
       being clicked again (an old save restored on the recap, or a double
       click), and the answer is to do nothing rather than play a 13th week. */
    closedAtFinal: state => state.natties.some(n => n.season === state.season),
    closeSeason: (state, rng) => {
      const post = runCfbPostseason(state, rng);
      const heisman = heismanRace(state, rng);
      /* Round 426: heismanRace can legitimately come back EMPTY, and indexing
         [0] blindly threw inside the final week handler, so the season never
         advanced and the dynasty was bricked for good. */
      const heismanWinner = heisman[0];
      if (heismanWinner) {
        state.heismanWinners = [...(state.heismanWinners ?? []), heismanWinner.name];
      }
      state.natties.push({ season: state.season, team: post.champion });
      if (post.field.length === 24) return { ccgs: post.ccgs, bracket: post.bracket, champion: post.champion, heisman, fifth: post.fifth, field: post.field };
      return post.fifth
        ? { ccgs: post.ccgs, bracket: post.bracket, champion: post.champion, heisman, fifth: post.fifth }
        : { ccgs: post.ccgs, bracket: post.bracket, champion: post.champion, heisman };
    },
    openOffseason: (st, rng) => cfbOpenOffseason(st, rng),
    recruitClass: rng => cfbRecruitClass(rng),
    portalPool: rng => cfbPortalPool(rng),
    payroll: st => cfbPayroll(st),
    signRecruit: (st, r, cls, rng) => signRecruit(st, r, cls, rng),
    hireCoordinator: (st, id) => cfbHireCoordinator(st, id),
    fireCoordinator: (st, role) => cfbFireCoordinator(st, role),
    offseason: (st, rng) => {
      const hasCalendar = isCfbSeasonCalendar(st.calendar, st.season);
      const news = cfbOffseason(st, rng, true);
      if (hasCalendar) st.calendar = createCfbSeasonCalendar(st.season);
      return news;
    },
    enableDepth: (st, rng) => cfbEnableDepth(st, rng),
    strength: t => cfbStrength(t),
    units: t => cfbUnits(t),
    rankings: st => cfbRankings(st),
    sosTable: st => cfbSosTable(st),
    /* Round 1554: the Group of Five and Notre Dame play no conference games, so their rows show the overall record and no title game mark. */
    standings: (st, conf) => confStandings(st, conf).map((t, i) => (!st.format || LEAGUES.has(conf)
      ? { id: t.id, record: `${t.confWins}-${t.confLosses}` }
      : { id: t.id, record: `${t.wins}-${t.losses}`, mark: conf === 'G5' && i === 0 ? ' (auto spot)' : '' })),

    RecapBody: PlayoffRecap,
    SeasonArchive,
    recapTitles: 'Natties',
    share: (st, isChamp, postseason, label) => ({
      gameName: 'CFB Dynasty',
      gamePath: '/cfb-dynasty',
      score: `${st.myTitles} natties in ${st.seasonsPlayed} seasons`,
      customText: `CFB Dynasty 🏈 ${isChamp ? `${label(st.myTeam)} just won the natty!` : `${label(postseason.champion)} took the title.`} ${st.myTitles} championships in ${st.seasonsPlayed} seasons. douknowball.com/cfb-dynasty`,
    }),
    words: CFB_WORDS,
    skin: {
      focus: ' focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
      tallRows: ' min-h-11',
      recruitList: 'h-72',
      rowName: 'block font-bold text-foreground [overflow-wrap:anywhere]',
      feedBox: 'live',
      slateList: 'space-y-0.5',
    },
    seat: cfbSeatBinding,
  });
}

export default function CfbDynastyBoard() {
  return <CollegeDynastyBoard sport={cfbSport()} />;
}
