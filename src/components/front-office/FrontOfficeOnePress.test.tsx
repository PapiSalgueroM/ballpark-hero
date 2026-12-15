/**
 * Round 1305: what one press of the NFL front office's final week does to the
 * save, held as digests, so a round that changes what the press TELLS can
 * prove it changed nothing the press DECIDES.
 *
 * The board is rendered on a save at the final week and played to three
 * points: the recap, the draft opened, and the next season's hub after the
 * picks and the summer. At each the save in localStorage is hashed (sha1 of
 * its JSON) after two things are set aside, and nothing else:
 *   - the key `gameLog` is deleted (the season's told results, a key that
 *     did not exist on the base);
 *   - `homeScore` and `awayScore` of every game under `postseason.rounds`
 *     are zeroed (the scores are told by the football law since this round;
 *     home, away and WINNER of all thirteen games stay in the digest).
 * So the league with every roster and record, the champion, the titles, the
 * trust, the mandate, the desk, the draft class, the offseason and every
 * draw behind them are in the digest to the byte.
 *
 * TWELVE SAVES, because one cannot take every path: both league kinds (the
 * fifteen man league and full rosters), the GM desk off and on (a new
 * franchise opens with it on, so its edges, its tick and its summer are the
 * path nearly every live save takes), and three ways a season ends: an
 * ordinary one, a title (his roster made strong before the season is
 * played) and a firing (a title or bust mandate, trust at 5, a weak
 * roster). Each case asserts the ending it took, so the file fails if the
 * three are not all seen.
 *
 * EVERY CASE STARTS FROM A FRESH MODULE GRAPH WITH ITS OWN IDS. A player id
 * is `p<epoch>-<n>`: the epoch is drawn once from Math.random when
 * src/lib/entityIds.ts is evaluated and n counts up for the life of the
 * module. With the desk on, saved state depends on the id itself (the
 * trainer's weeks out and the scout's read are hashes keyed on it), so a
 * digest is only repeatable when both are fixed. Each case resets the
 * modules, seeds Math.random, and evaluates entityIds FIRST, so its epoch is
 * the seeded generator's first two draws whatever else the graph draws at
 * module scope, and its counter starts from nothing. A case therefore gives
 * the same digest alone, in any order, and on any machine.
 *
 * THE ORIGINAL RECORD. The literals in RECORDED were printed on a GitHub runner with
 * FO_ONE_PRESS=print on origin/release-av-gate cbfa94fd's own src (this file
 * copied into a worktree of that commit: runner result r1305-a1b of
 * 2026-10-11, label print-base; print-base-again gave the same 52 values,
 * and so did this branch's head of that hour), before a line of the NFL
 * board moved. A run with -t "fired" gave the same values for its cases.
 * With no literal for a point the file FAILS unless FO_ONE_PRESS=print is
 * set: a digest test that passes with nothing recorded proves nothing.
 * The in-season ratings change refreshed the 28 save hashes. The recorded
 * fixture seeds, playoff winners and 12 ending cases still held.
 * The eight next-season hashes now include the four-year contracts, draft
 * ages and first-round option records. All 20 recap and draft hashes held.
 *
 * WHAT A DIGEST READS, so a later round knows when to record again on its
 * own base: src/lib/frontOffice.ts, src/data/frontOfficePlayers.ts and
 * src/data/frontOfficeDepth.ts, src/lib/nflGmDesk.ts with the desk
 * libraries under it, src/lib/foOwnerMandate.ts, src/lib/entityIds.ts, and
 * the board's press, draft and summer handlers. A round that means to move
 * any of them records again with FO_ONE_PRESS=print and says so; a round
 * that does not mean to and finds a digest moved has changed the game.
 *
 * THE LOG, SINCE THE ROUND THAT RECORDED THE DIGESTS. The digests set the
 * key `gameLog` aside, so beside them each case holds what the key must be:
 * on the recap save it reads whole and is Week 17 and then his playoff games
 * with the very scores the saved rounds hold; it rides unchanged into the
 * draft; and the summer ends it (the next season's hub holds no key).
 *
 * Negative controls: scripts/controlFrontOfficeBoard.mjs, in the repo. It
 * points this file at a copy of the board with one mutation through
 * FO_BOARD_NFL, the way scripts/simGmReload.mjs does for the season close
 * test, and reads which cases went red by name: the summer not ending the
 * log, the close not counting the season or run twice, a title counted
 * double (the title cases red and the ordinary ones green).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { createHash } from 'node:crypto';
import type { ComponentType } from 'react';
import { readGmGameLog } from '@/lib/gmGameLog';
import type { GmGame } from '@/lib/frontOffice';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));
vi.setConfig({ testTimeout: 300_000 });

function lehmer(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const PRINT = process.env.FO_ONE_PRESS === 'print';
const SAVE_KEY = 'front-office-save-v1';
const REAL_RANDOM = Math.random;
const useRandom = (fn: () => number) => { Math.random = fn; };

type Kind = 'fifteen' | 'deep';
type Ending = 'ordinary' | 'title' | 'fired';
const KINDS: Kind[] = ['fifteen', 'deep'];
const ENDINGS: Ending[] = ['ordinary', 'title', 'fired'];

/* RECORDED-BEGIN (printed by FO_ONE_PRESS=print; see THE RECORD above) */
const RECORDED: Record<string, string> = {
  'deep|desk off|fired|press seed': '11',
  'deep|desk off|fired|recap': '0a6b5befaf3babc4fa4725b3c98b47018ef38b1e',
  'deep|desk off|fired|winners': 'IND,JAX,PIT,GB,DET,ATL,NE,PIT,SF,DET,PIT,SF,SF',
  'deep|desk off|ordinary|draft': '01f3eb641fb4370e34673cb929e080ac346fc7e8',
  'deep|desk off|ordinary|hub': '63ac6dce02cf69230489dc9501b993e2db4971ef',
  'deep|desk off|ordinary|press seed': '11',
  'deep|desk off|ordinary|recap': '711dfca332e1a05782e9190617274a702a515333',
  'deep|desk off|ordinary|winners': 'IND,JAX,PIT,GB,DET,ATL,NE,PIT,SF,DET,PIT,SF,SF',
  'deep|desk off|title|draft': '252fc9f459ceaf4d5d93f6e47404e6caa2c0ac2e',
  'deep|desk off|title|hub': 'f640b16dc05391b087e54f1385a161f4391f42d0',
  'deep|desk off|title|press seed': '11',
  'deep|desk off|title|recap': '9f4d9bd61896ac980c40399b585f98cec6615260',
  'deep|desk off|title|winners': 'IND,JAX,BAL,DAL,DET,ATL,NE,BAL,ARI,DET,BAL,ARI,ARI',
  'deep|desk on|fired|press seed': '11',
  'deep|desk on|fired|recap': '9983bfaf4705875438c5437047163b709afc01db',
  'deep|desk on|fired|winners': 'IND,JAX,PIT,GB,DET,ATL,NE,PIT,SF,DET,PIT,SF,SF',
  'deep|desk on|ordinary|draft': '270a984f4f1d4626848bd5957396dd8250a93b1e',
  'deep|desk on|ordinary|hub': '4569d43544c4cec6c21b67251206360c86b5581a',
  'deep|desk on|ordinary|press seed': '11',
  'deep|desk on|ordinary|recap': '03eb836f6e93243c6548a5a06cf089c468ee506a',
  'deep|desk on|ordinary|winners': 'IND,JAX,PIT,GB,DET,ATL,NE,PIT,SF,DET,PIT,SF,SF',
  'deep|desk on|title|draft': '6125179ec097fc1651e6eb898536e2f2e72aaa3b',
  'deep|desk on|title|hub': '364c34941976e450e2725f683b31f0a91dbd40aa',
  'deep|desk on|title|press seed': '11',
  'deep|desk on|title|recap': 'c2b77b7d02cce2c42dfff6d6b0e549de795bc3f7',
  'deep|desk on|title|winners': 'IND,JAX,BAL,DAL,DET,ATL,NE,BAL,ARI,DET,BAL,ARI,ARI',
  'fifteen|desk off|fired|press seed': '11',
  'fifteen|desk off|fired|recap': '6ec023b1e46615353318ce6c83c7e7ba773dbaaa',
  'fifteen|desk off|fired|winners': 'LAC,KC,IND,GB,PHI,DET,BAL,KC,DET,GB,KC,DET,KC',
  'fifteen|desk off|ordinary|draft': '9dfed09cc5d1c671366c84a1c31b50309129d1c4',
  'fifteen|desk off|ordinary|hub': '30dd3cebcaf35f5aaa248d9bde9db96b3fb70b93',
  'fifteen|desk off|ordinary|press seed': '11',
  'fifteen|desk off|ordinary|recap': 'e488467546f30e14dd74f64816250052bd3e7f54',
  'fifteen|desk off|ordinary|winners': 'LAC,KC,IND,GB,PHI,DET,BAL,KC,DET,GB,KC,DET,KC',
  'fifteen|desk off|title|draft': '8b3b59c5430d481031de33e4fdeed6c366222b40',
  'fifteen|desk off|title|hub': '0bf319e8891e838c914b6a2ff25b28834c593fda',
  'fifteen|desk off|title|press seed': '12',
  'fifteen|desk off|title|recap': '34a65faf443750c4d6b6284cca2a54fe0d2ae32f',
  'fifteen|desk off|title|winners': 'NE,DEN,BUF,SF,LA,TB,BAL,NE,ARI,LA,BAL,ARI,ARI',
  'fifteen|desk on|fired|press seed': '11',
  'fifteen|desk on|fired|recap': '726a93b3b77278d6ad440ef7d8d1e853000875f0',
  'fifteen|desk on|fired|winners': 'LAC,KC,IND,GB,PHI,DET,BAL,KC,DET,GB,KC,DET,KC',
  'fifteen|desk on|ordinary|draft': 'b46f47b26e378a1573d8f2dcbe8895682de023c3',
  'fifteen|desk on|ordinary|hub': 'd3ed54dc11b99fb7b731721d55131deaf00d36c8',
  'fifteen|desk on|ordinary|press seed': '11',
  'fifteen|desk on|ordinary|recap': 'd61d9c3cdaf5fb13c37fafb8ab68274cd9ba75f9',
  'fifteen|desk on|ordinary|winners': 'LAC,KC,IND,GB,PHI,DET,BAL,KC,DET,GB,KC,DET,KC',
  'fifteen|desk on|title|draft': '81a1ef7baf6b597d4306d8b4252be0bc50840d03',
  'fifteen|desk on|title|hub': '51ab20831707f1c9b8a6df951743ed5e9ceea90e',
  'fifteen|desk on|title|press seed': '11',
  'fifteen|desk on|title|recap': '6a48546fba91182f454ced925f62c587bd920d18',
  'fifteen|desk on|title|winners': 'KC,LAC,IND,DET,PHI,GB,BAL,LAC,ARI,DET,BAL,ARI,ARI',
};
/* RECORDED-END */

const sha1 = (s: string) => createHash('sha1').update(s).digest('hex');

/** The save with the two things this round changes set aside (see the header), and, since Round 1533, the two
    blocks the GM desk host writes at the close (gm.blocks.seat, his record, and gm.blocks.xp, his GM XP): a key
    that did not exist on the base, as gameLog was. Every other block of the desk stays in the digest to the byte;
    scripts/controlFrontOfficeBoard.mjs thirdkey proves a third key written at the close still turns it red. */
function onePressDigest(raw: string): string {
  const s = JSON.parse(raw);
  delete s.gameLog;
  if (s.gm && s.gm.blocks) { delete s.gm.blocks.seat; delete s.gm.blocks.xp; }
  /* Round 1542, the same rule: the season's lines and award history (league.stats and league.awards) and a man's
     sim awards and first year (awards, rookieSeason, stamped on every man the draft brings in) did not exist on the
     base. Everything else of every man and of the league stays in the digest to the byte. */
  if (s.league) {
    delete s.league.stats;
    delete s.league.awards;
    // The result and calendar receipts have their own checks. Fixtures and standings still count toward the digest.
    delete s.league.regularSeasonArchive;
    delete s.league.regularCalendar;
    for (const week of s.league.schedule ?? []) for (const g of week) {
      g.homeScore = 0; g.awayScore = 0; g.winner = '';
      delete g.ratingChanges;
      delete g.injuryReport;
    }
    const teams = Object.values((s.league.teams ?? {}) as Record<string, any>);
    for (const p of [...teams.flatMap(t => [...(t.players ?? []), ...(t.practice ?? [])]), ...(s.league.freeAgents ?? [])]) { delete p.awards; delete p.rookieSeason; }
  }
  for (const r of s.postseason?.rounds ?? []) for (const g of r.games) { g.homeScore = 0; g.awayScore = 0; }
  return sha1(JSON.stringify(s));
}

/** The engine, the desk and the board from one fresh module graph whose ids are fixed. */
async function freshGame() {
  vi.resetModules();
  useRandom(lehmer(1305));
  await import('@/lib/entityIds');
  const E = await import('@/lib/frontOffice');
  const { FO_DEPTH } = await import('@/data/frontOfficeDepth');
  const { openNflDesk } = await import('@/lib/nflGmDesk');
  const override = process.env.FO_BOARD_NFL;
  const { default: Board } = (override
    ? await import(/* @vite-ignore */ override)
    : await import('@/components/front-office/FrontOfficeBoard')) as { default: ComponentType };
  /* Round 1550: the board fetches its career kit when a screen needs it (FrontOfficeLazyDesk.test.tsx drives that);
     these cases drive the rules, so the kit is on the page before the board mounts. */
  await (await import('@/components/front-office/nflCareerKitLoad')).loadNflCareerKit();
  return { E, FO_DEPTH, openNflDesk, Board };
}

/** A save on the morning of the final week, doctored for the ending the case wants. */
function finalWeekSave(G: Awaited<ReturnType<typeof freshGame>>, kind: Kind, desk: boolean, ending: Ending) {
  const rng = lehmer(7);
  const league: any = kind === 'deep' ? G.E.initLeague(rng, { depth: G.FO_DEPTH }) : G.E.initLeague(rng);
  const team = Object.keys(league.teams)[0];
  if (ending === 'title') {
    /* strong before the season is played, so the record, the seed and the bracket are the engine's own */
    for (const p of league.teams[team].players) p.ovr = 99;
    league.teams[team].defense = 99;
  }
  for (let w = 1; w < G.E.REGULAR_WEEKS; w += 1) { league.schedule[w - 1].forEach((g: any) => G.E.simGame(g, league.teams, rng)); league.week += 1; }
  const save: any = { league, myTeam: team, phase: 'hub', titles: 0, seasonsPlayed: 0, draftClass: null, picksLeft: 0 };
  if (ending === 'fired') {
    /* the doomed season of scripts/playOwnerMandate.mjs: title or bust, no trust left to lose, a roster that cannot */
    save.trust = 5;
    save.mandate = { tier: 'title', text: 'Win the Super Bowl. Anything less is a failed season upstairs.', winFloor: 0, reqLevel: 4, season: league.season };
    for (const p of league.teams[team].players) p.ovr = 60;
    league.teams[team].defense = 60;
  }
  if (desk) save.gm = G.openNflDesk(league, team);
  return { save, team };
}

const printed: string[] = [];
/** Hold one recorded value, or print it when the record is being taken. */
function hold(key: string, value: string) {
  if (PRINT) { printed.push(`  '${key}': '${value}',`); console.log(`FO_ONE_PRESS|${key}|${value}`); return; }
  expect(RECORDED[key], `nothing is recorded for "${key}". Record on the base with FO_ONE_PRESS=print and commit the literals`).toBeDefined();
  expect(value, `"${key}" is not what the base wrote`).toBe(RECORDED[key]);
}

const raw = () => localStorage.getItem(SAVE_KEY)!;
const read = (): any => JSON.parse(raw());

afterEach(() => { cleanup(); Math.random = REAL_RANDOM; localStorage.clear(); });


/* The press is seeded 11, as in the shared season close test. A title is
   three or four playoff wins at about 0.95 each for a roster of 99s, so one
   seed does not always give one: the title case takes the FIRST seed from
   11 up whose season his club wins, and the seed it took is recorded with
   the digests (a head that needed another seed has moved a winner). */
const PRESS_SEED = 11;
const TITLE_SEEDS = 8;

for (const kind of KINDS) {
  for (const desk of [false, true]) {
    describe(`NFL front office, ${kind} league, GM desk ${desk ? 'on' : 'off'}: one press of the final week`, () => {
      for (const ending of ENDINGS) {
        const id = `${kind}|desk ${desk ? 'on' : 'off'}|${ending}`;
        it(`${ending}: the save at the recap, the draft and the next season's hub is the base's`, async () => {
          /* point one: the final week and the whole postseason, one press */
          let G!: Awaited<ReturnType<typeof freshGame>>;
          let team = '';
          let winsBefore = 0;
          let recap: any = null;
          let took: Ending = 'ordinary';
          let seed = PRESS_SEED;
          for (; seed < PRESS_SEED + (ending === 'title' ? TITLE_SEEDS : 1); seed += 1) {
            cleanup();
            localStorage.clear();
            G = await freshGame();
            const made = finalWeekSave(G, kind, desk, ending);
            team = made.team;
            winsBefore = made.save.league.teams[team].wins;
            localStorage.setItem(SAVE_KEY, JSON.stringify(made.save));
            useRandom(lehmer(seed));
            const first = render(<G.Board />);
            fireEvent.click(screen.getByText('This week'));
            fireEvent.click(screen.getByText('Play the final week + playoffs'));
            recap = read();
            took = recap.fired ? 'fired' : recap.postseason.champion === team ? 'title' : 'ordinary';
            first.unmount();
            if (took === ending) break;
          }
          console.log(`FO_ONE_PRESS_ENDING|${id}|took ${took}|press seed ${seed}|phase ${recap.phase}|champion ${recap.postseason.champion}|his club ${team} ${recap.league.teams[team].wins}-${recap.league.teams[team].losses}|trust ${recap.trust}`);
          expect(took, `the ${ending} case of ${id} must take the ${ending} ending`).toBe(ending);
          expect(recap.seasonsPlayed).toBe(1);
          expect(recap.postseason.rounds.flatMap((r: any) => r.games)).toHaveLength(13);
          expect(recap.league.regularCalendar).toBeUndefined();
          hold(`${id}|press seed`, String(seed));
          hold(`${id}|winners`, recap.postseason.rounds.flatMap((r: any) => r.games.map((g: any) => g.winner)).join(','));
          hold(`${id}|recap`, onePressDigest(raw()));
          /* the season's log on the recap save: Week 17, then his playoff games, the saved rounds' own scores */
          const logOf = (s: any) => readGmGameLog(s.gameLog, c => Object.prototype.hasOwnProperty.call(s.league.teams, c), s.league.season, s.myTeam);
          const log = logOf(recap);
          expect(log, 'the recap save holds a log that reads whole').not.toBeNull();
          const his = recap.postseason.rounds.flatMap((r: any) => r.games.map((g: any) => ({ round: r.name, g }))).filter((x: any) => x.g.home === team || x.g.away === team);
          expect(log!.games.map(g => g.where)).toEqual(['w17', ...his.map((x: any) => x.round)]);
          expect(log!.games[0].winner === team ? 1 : 0, 'Week 17 in the log is the result the league took').toBe(recap.league.teams[team].wins - winsBefore);
          const ratings = recap.league.schedule.flat().filter((g: any) => g.ratingChanges);
          expect(ratings).toHaveLength(1);
          expect(ratings[0]).toMatchObject({
            week: 17, home: log!.games[0].home, away: log!.games[0].away,
            ratingChanges: { team, changes: recap.league.ratingReview.changes },
          });
          const injuredGames = (recap.league.schedule as GmGame[][]).flat().filter(game => game.injuryReport);
          expect(injuredGames).toEqual(ratings);
          const diagnosis = G.E.readNflGameInjuries(injuredGames[0], team, recap.league.season);
          expect(diagnosis).toEqual(injuredGames[0].injuryReport);
          his.forEach((x: any, k: number) => {
            const e = log!.games[k + 1];
            expect([e.home, e.away, e.homeScore, e.awayScore, e.winner]).toEqual([x.g.home, x.g.away, x.g.homeScore, x.g.awayScore, x.g.winner]);
          });
          if (ending === 'title') expect(log!.games[log!.games.length - 1]).toMatchObject({ where: 'Super Bowl', winner: team });
          if (took === 'fired') {
            expect(recap.phase).toBe('fired');
            return;
          }
          expect(recap.phase).toBe('recap');

          /* point two: a reload ends the presser, and the recap's button opens the draft */
          render(<G.Board />);
          fireEvent.click(screen.getByText('Go to the draft'));
          expect(read().phase).toBe('draft');
          hold(`${id}|draft`, onePressDigest(raw()));
          expect(read().gameLog, 'the finished season rides into the draft with its log').toEqual(recap.gameLog);
          expect(read().league.schedule[16]).toEqual(recap.league.schedule[16]);

          /* point three: his picks (the first prospect on the screen each time), the rivals', and the summer */
          let presses = 0;
          while (read().phase === 'draft' && presses < 12) {
            fireEvent.click(screen.getAllByText(/· age \d+/)[0]);
            fireEvent.click(screen.getByRole('button', { name: /^Confirm draft$/ }));
            presses += 1;
          }
          const hub = read();
          expect(hub.phase, `the draft closed after ${presses} picks`).toBe('hub');
          expect(hub.league.season).toBe(recap.league.season + 1);
          expect(hub.league.week).toBe(1);
          expect(hub.league.regularCalendar).toEqual({ v: 1, sport: 'nfl', opening: '2027-09-09', finalDay: '2028-01-10' });
          hold(`${id}|hub`, onePressDigest(raw()));
          expect('gameLog' in hub, 'the summer ends the log: the new season holds no key').toBe(false);
          expect(hub.league.schedule.flat().some((g: any) => g.ratingChanges)).toBe(false);
        });
      }
    });
  }
}

describe('the record', () => {
  it('is complete, or is being printed', () => {
    if (PRINT) {
      console.log(`FO_ONE_PRESS_RECORD ${printed.length} values\n${printed.join('\n')}`);
      return;
    }
    /* four league and desk pairs, each: two endings at three points and a firing at one, and the press seed and the
       thirteen winners of each of the three */
    expect(Object.keys(RECORDED)).toHaveLength(4 * (3 + 3 + 1 + 3 + 3));
  });
});
