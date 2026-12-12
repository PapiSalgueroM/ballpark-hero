import { parseIsoDate } from './calDate';
import { bookClubGoals, bookFits, bookRows, creditAssist, creditGoal, creditOwnGoal, openBook, type BookMan, type LeagueBook } from './clubManagerLeagueBook';
import { CHAMPIONSHIP_AVAILABILITY_2026, createRivalAvailability, settleRivalFixture, type RivalAvailability, type RivalPlayerAvailability } from './clubManagerRivalAvailability';
import { keyedRng } from './keyedRng';
import type { PlayedChampionshipBookFixture } from './soccerCareerChampionshipBook';
import type { PlayedLeague, PlayedLeagueFixture, PlayedLeagueGoalEvent, PlayedLeagueView } from './soccerCareerPlayedLeague';
import {
  bookMan, creditPlayedBookGoal, playedBookSide, PLAYED_CHAMPIONSHIP_BOOK_V1, readBookPlayer,
  type PlayedBookAvatar, type PlayedBookFixtureView, type PlayedBookLeaders, type PlayedBookManifest, type PlayedBookPlayer, type PlayedBookSide,
  type PlayedBookUse, type PlayedLeagueBookView,
} from './soccerCareerPlayedLeagueBook';

function ledgerMan(player: PlayedBookPlayer, catalog: ReadonlyMap<string, PlayedBookPlayer>): BookMan {
  const source = catalog.get(player.id) ?? player;
  return { ...bookMan(source), n: source.id };
}

function avatarFor(ledger: PlayedLeague, match: PlayedLeagueFixture, manifest: PlayedBookManifest): PlayedBookAvatar | undefined {
  if (match.home !== ledger.club && match.away !== ledger.club) return;
  const chapter = ledger.preparation;
  const round = chapter?.rounds[match.round - 1] ?? (chapter?.current?.round === match.round ? chapter.current : undefined);
  const awaitsPreparation = chapter && match.round <= chapter.eligible.length && !round;
  return {
    player: readBookPlayer(manifest.avatar),
    appearance: awaitsPreparation ? null : (match.appearance !== undefined
      ? match.appearance : round ? round.selection.appearance : ledger.player.appearances[match.round - 1]),
    unusedSubstitute: round?.selection.status === 'bench' && !round.selection.appearance,
  };
}

function timedGoals(ledger: PlayedLeague, match: PlayedLeagueFixture): readonly PlayedLeagueGoalEvent[] {
  if (match.goals) return match.goals;
  const random = keyedRng(`${ledger.edition}|book-goal-times|${match.id}`);
  return (['home', 'away'] as const).flatMap(side => Array.from({
    length: (side === 'home' ? match.homeGoals : match.awayGoals) ?? 0,
  }, () => ({ minute: Math.floor(random() * 90) + 1, side }))).sort((a, b) => a.minute - b.minute);
}

interface BookProjection {
  view: PlayedLeagueBookView;
  close: () => readonly RivalPlayerAvailability[];
}

interface BookRun {
  availability: RivalAvailability;
  usage?: Map<string, PlayedBookUse>;
  accumulated: LeagueBook;
  scoreGoals: Map<string, number>;
  matches: number;
}

const projections = new WeakMap<PlayedLeague, BookProjection>();

/** A save has its original lineups' inputs and only one score result. Reconstruct readable match records as requested. */
export function readPlayedBookProjection(
  league: PlayedLeague, rounds: PlayedLeagueView['rounds'],
  matchClock?: (round: number, index: number) => readonly PlayedLeagueGoalEvent[],
): BookProjection | undefined {
  const manifest = league.book;
  if (!manifest) return;
  const existing = projections.get(league);
  if (existing) return existing;
  const catalog = new Map<string, PlayedBookPlayer>();
  const expiredRoles = new Map<string, string>();
  const rosters = new Map(league.members.map(({ club }, index) => {
    const roster = manifest.rosters[index];
    const players = roster.players.map(readBookPlayer);
    const prior = roster.before ? { date: roster.before.date, players: roster.before.players.map(readBookPlayer) } : undefined;
    if (prior && manifest.version === PLAYED_CHAMPIONSHIP_BOOK_V1) {
      const retained = new Set(players.map(player => player.id));
      for (const player of prior.players) {
        if (player.identity === 'unknown' && !retained.has(player.id)) expiredRoles.set(player.id, prior.date);
      }
    }
    for (const player of [...players, ...(prior?.players ?? [])]) catalog.set(player.id, player);
    return [club, { players, prior }];
  }));
  const avatar = readBookPlayer(manifest.avatar);
  catalog.set(avatar.id, avatar);
  const receipts = new Map<string, PlayedBookFixtureView>();
  const scheduled = new Map(rounds.flatMap(round => round.matches.map((match, index) => [match.id, { match, index }] as const)));
  const depth = manifest.version === PLAYED_CHAMPIONSHIP_BOOK_V1 ? PLAYED_CHAMPIONSHIP_BOOK_V1 : manifest.depth;

  function openRun(availability: RivalAvailability, usage?: Map<string, PlayedBookUse>): BookRun {
    return { availability, usage, accumulated: openBook(league.edition, true), matches: 0,
      scoreGoals: new Map(league.members.map(({ club }) => [club, 0])),
    };
  }

  const regular = openRun({
    ...createRivalAvailability(league.year), players: manifest.carry ?? [],
    ...(manifest.version === PLAYED_CHAMPIONSHIP_BOOK_V1 ? { edition: CHAMPIONSHIP_AVAILABILITY_2026 } : {}),
  }, depth ? new Map<string, PlayedBookUse>() : undefined);
  let roundsRead = 0;
  let unavailable = false;

  function recordUsage(side: PlayedBookSide, usage: BookRun['usage']) {
    if (!usage) return;
    const playerUse = (id: string) => {
      const existing = usage.get(id);
      if (existing) return existing;
      const row = { starts: 0, minutes: 0, matches: 0, bench: 0 };
      usage.set(id, row);
      return row;
    };
    for (const player of side.bench) playerUse(player.id).bench++;
    for (const { player, onAt, offAt } of side.appearances) {
      const use = playerUse(player.id);
      use.matches++;
      use.minutes += offAt - onAt;
      use.starts += Number(onAt === 1);
    }
  }

  function project(match: PlayedLeagueFixture, matchIndex: number, run = regular, playoff?: PlayedChampionshipBookFixture): PlayedBookFixtureView | null {
    if (!match.date) return null;
    const { availability, usage } = run;
    const day = match.date;
    const date = parseIsoDate(day);
    const matchSeed = { date, season: league.year, round: match.round - 1, seed: league.edition };
    const played = match.homeGoals !== null && match.awayGoals !== null;
    const ownAvatar = avatarFor(league, match, manifest!);
    // When the dated register opens, retire only the anonymous roles it replaced.
    // A preview uses this filtered snapshot without changing stored availability.
    const active = expiredRoles.size ? availability.players.filter(([id]) => {
      const expires = expiredRoles.get(id);
      return expires === undefined || day < expires;
    }) : availability.players;
    const matchAvailability = active.length === availability.players.length ? availability : { ...availability, players: active };
    function side(club: string) {
      const roster = rosters.get(club);
      if (!roster) return null;
      const players = roster.prior && day < roster.prior.date ? roster.prior.players : roster.players;
      return playedBookSide(matchAvailability, { ...matchSeed, club }, players, club === league.club ? ownAvatar : undefined, depth, usage);
    }
    const home = side(match.home);
    const away = side(match.away);
    if (!home || !away) return null;
    if (!played) return { date: day, played, home, away, goals: [], injuries: [] };

    if (playoff?.duration === 120) {
      for (const side of [home, away]) {
        // The regulation subs stay on. Carry the XI into extra time without replaying substitution draws.
        for (const appearance of side.appearances) if (appearance.offAt === 91) appearance.offAt = 121;
      }
    }
    if (playoff && !match.goals) return null;
    const timeline = match.goals ?? matchClock?.(match.round, matchIndex) ?? timedGoals(league, match);
    const halfTime: [number, number] = [0, 0];
    if (matchClock || playoff) {
      const fullTime = [0, 0];
      for (const { minute, side } of timeline) {
        const slot = side === 'home' ? 0 : 1;
        fullTime[slot]++;
        if (minute <= 45) halfTime[slot]++;
      }
      if (fullTime[0] !== match.homeGoals || fullTime[1] !== match.awayGoals) return null;
    }

    function onField(side: PlayedBookSide) {
      return {
        club: side.club,
        startedKeys: side.starters.filter(player => player.identity !== 'you').map(player => player.id),
        players: side.appearances.filter(row => row.player.identity !== 'you')
          .map(row => ({ key: row.player.id, minutes: row.offAt - row.onAt })),
      };
    }
    const reduction = settleRivalFixture(matchAvailability, {
      ...matchSeed, key: match.id, sides: [onField(home), onField(away)],
      ...(playoff?.duration === 120 ? { duration: 120 as const } : {}),
    });
    if (!reduction.settled) return null;
    const goals: PlayedBookFixtureView['goals'] = [];
    for (let index = 0; index < timeline.length; index++) {
      const { minute, side: sideName, credit } = timeline[index];
      const side = sideName === 'home' ? home : away;
      const event = creditPlayedBookGoal(`${match.id}|book-goal|${index}`, side.appearances, minute, credit);
      if (!event) return null;
      goals.push({ ...event, minute, side: sideName });
    }
    const { accumulated, scoreGoals } = run;
    for (const goal of goals) {
      const club = goal.side === 'home' ? match.home : match.away;
      const { kind, scorer, assist } = goal;
      if (kind === 'og') creditOwnGoal(accumulated, club);
      else {
        creditGoal(accumulated, club, scorer && ledgerMan(scorer, catalog));
        if (assist) creditAssist(accumulated, club, ledgerMan(assist, catalog));
      }
    }
    run.availability = reduction.state;
    recordUsage(home, usage);
    recordUsage(away, usage);
    scoreGoals.set(match.home, scoreGoals.get(match.home)! + match.homeGoals!);
    scoreGoals.set(match.away, scoreGoals.get(match.away)! + match.awayGoals!);
    run.matches++;
    const injuries = reduction.injuries.flatMap(({ club, key, matchInjury }) => {
      const player = catalog.get(key);
      return player ? [{ club, player, returnDate: matchInjury.returnDate, days: matchInjury.days }] : [];
    });
    return { date: day, played, home, away, goals, injuries, ...(matchClock || playoff ? { halfTime } : {}) };
  }

  function through(round: number) {
    const limit = Math.min(round, league.rounds.length);
    while (!unavailable && roundsRead < limit) {
      for (const [index, fixture] of rounds[roundsRead].matches.entries()) {
        const result = project(fixture, index);
        if (!result) { unavailable = true; break; }
        receipts.set(fixture.id, result);
      }
      if (!unavailable) roundsRead++;
    }
  }

  function fixture(id: string) {
    const known = scheduled.get(id);
    if (!known || known.match.round > league.rounds.length + 1) return null;
    through(known.match.round);
    if (known.match.round <= league.rounds.length) return receipts.get(id) ?? null;
    return unavailable ? null : project(known.match, known.index);
  }

  function leadersFor(run?: BookRun): PlayedBookLeaders {
    const empty = { players: [], named: 0, unnamed: 0, ownGoals: 0, matches: 0 };
    if (!run) return empty;
    const { accumulated, scoreGoals, matches } = run;
    const totals = [...scoreGoals].map(([club, gf]) => ({ club, gf }));
    if (!bookFits(accumulated, totals)) return empty;
    const counts = totals.reduce((sum, { club }) => {
      const clubGoals = bookClubGoals(accumulated, club);
      return { named: sum.named + clubGoals.rows, unnamed: sum.unnamed + clubGoals.u, ownGoals: sum.ownGoals + clubGoals.og };
    }, { named: 0, unnamed: 0, ownGoals: 0 });
    const players = bookRows(accumulated).flatMap(row => {
      const player = catalog.get(row.name);
      return player ? [{ player, club: row.club, goals: row.goals, assists: row.assists }] : [];
    }).sort((a, b) => b.goals - a.goals || b.assists - a.assists || a.player.name.localeCompare(b.player.name));
    return { ...counts, players, matches };
  }

  const view: PlayedLeagueBookView = {
    schedule: manifest.schedule, fixture,
    leaders: () => {
      through(league.rounds.length);
      return leadersFor(regular);
    },
    ...(depth ? { depth, avatarPosition: avatar.pos } : {}),
    ...(manifest.version === PLAYED_CHAMPIONSHIP_BOOK_V1 ? { withPlayoffs } : {}),
  };

  function injuries(run?: BookRun) {
    return run?.availability.players.filter(([, , , injury]) => injury) ?? [];
  }

  function withPlayoffs(matches: readonly PlayedChampionshipBookFixture[]): PlayedLeagueBookView {
    const ids = new Set(matches.map(match => match.id));
    const reports = new Map<string, PlayedBookFixtureView>();
    let settled: BookRun | undefined;
    let read = false;
    function readPlayoffs(): BookRun | undefined {
      if (read) return settled;
      read = true;
      through(league.rounds.length);
      if (unavailable) return;
      const playoff = openRun(regular.availability, regular.usage &&
        new Map([...regular.usage].map(([id, row]) => [id, { ...row }])));
      for (const [index, match] of matches.entries()) {
        const result = project(match, index, playoff, match);
        if (!result) return;
        reports.set(match.id, result);
      }
      settled = playoff;
      return settled;
    }
    return {
      ...view,
      fixture: id => ids.has(id) ? (readPlayoffs() ? reports.get(id) ?? null : null) : fixture(id),
      playoffLeaders: () => leadersFor(readPlayoffs()),
      carryInjuries: () => injuries(readPlayoffs() ?? (unavailable ? undefined : regular)),
    };
  }

  const projection: BookProjection = {
    view,
    close: () => {
      through(league.rounds.length);
      return injuries(unavailable ? undefined : regular);
    },
  };
  projections.set(league, projection);
  return projection;
}
