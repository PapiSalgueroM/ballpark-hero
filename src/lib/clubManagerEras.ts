/* ────────────────────────────────────────────────────────────────────────────
   clubManagerEras.ts, the world clock for Club Manager (Round 132)

   Club Manager had no clock. It handed you the real August 2026 squads and,
   as far as the sim was concerned, those players were that good forever: the
   transfer market was the frozen 2026 universe in season one and in season
   twenty, and every AI club's strength was recomputed from the same baked
   rosters every single summer. So a thirty three year old was exactly as good
   in 2036 as he was in 2026, and the world never moved on to the next
   generation.

   This file is the clock. It owns three things and nothing else:

     1. The ageing curve. One curve, shared by the human squad and by the
        projected world, so nobody ages on different rules than anybody else
        (Round 95's lesson about the human team and the AI running on different
        numbers).
     2. Retirement. Players stop playing, on odds that depend on age, on how
        good they still are and on where they play, because keepers last and
        full backs do not.
     3. The projection. Take the real baked roster year and run it forward N
        years: everybody ages, some retire, and the holes are filled with
        players this game MADE UP. Those carry generated:true forever so every
        screen can say so out loud.

   ⚠ DATA HONESTY. This repo has exactly ONE set of real rosters, baked as of
   August 2026. That means:
     - Year zero is real. The projection at yearsOn 0 is the identity: the
       same names, the same ages, the same ratings, the same values.
     - The future is honest as a PROJECTION, and it is labelled as one. A real
       player aged forward is still a real player with a made up rating, and a
       generated player is not real at all. realNameShare() measures the split
       so the UI can print the true number rather than a vibe.
     - The PAST is real where, and only where, a real bake backs it. Round 146
       added clubManagerEra2010.ts: real year-2010 rows for the 2010-11
       Premier League and La Liga, so THAT past is offered. Any past without
       its own bake stays impossible, because a 2000 Barcelona squad would be
       invented players wearing real names, which the owner's number one rule
       forbids.

   Everything in here is a PURE function of its arguments. buildMarket runs
   inside a useMemo on every career change, so the projected world has to come
   out identical every time it is asked. No Math.random anywhere in this file.
   ──────────────────────────────────────────────────────────────────────────── */
import { revisedSquads, revisionFor, type Revision } from '@/data/clubManagerHistoricalSquads';
export { latestSquads } from '@/data/clubManagerHistoricalSquads';
export { OCT_2020 } from '@/data/clubManagerDefenders2020';
import type { Position } from '@/types/game';
import { CM_BASE_YEAR, CM_ERA_CARDS, REAL_WITH_PADDING } from '@/lib/clubManagerEraCards';
import { CM_ROSTER_META } from '@/data/clubManagerRosters';
import type { BakedPlayer } from '@/data/clubManagerRosters';
import { K_LEAGUE_2026 } from '@/data/kLeague2026';
import { J1_LEAGUE_2026 } from '@/data/j1League2026';
import { CSL_LEAGUE_2026 } from '@/data/cslLeague2026';
import { advanceClubManagerTrajectory, declineScale } from '@/lib/clubManagerTrajectory';
export { declineScale } from '@/lib/clubManagerTrajectory';
// Round 1035: the modern squads, baked plus the A-League Men, joined once.
import { CM_WORLD_ROSTERS as CM_ROSTERS, cmWorld, cmWorldTag, cmWorldReadsAge } from '@/data/clubManagerWorldRosters';
import { readInWorld, levelFrom, RATING_CEIL, ERA_RATING_AGE_SHIFT } from '@/lib/cmAgeRead';
import { loadNationalityWorld, registerNationalityWorld } from '@/data/playerNationalities';
// Round 1606: the real opening day managers, so no made up player or manager can wear one's name.
import { CM_DUGOUTS } from '@/data/clubManagerDugouts';
import { realDugoutNames } from '@/lib/realDugouts';
/* Round 832: the three era bakes are no longer imported here. Each one is its
   own chunk, fetched when its era is picked or an era save is opened (see
   ensureEraRosters below), so the page stops carrying all three past worlds
   for a player who only ever plays today's. */

export { CM_BASE_YEAR, DEFAULT_ERA_ID, seasonLabel } from '@/lib/clubManagerEraCards';

/* ================================================================== */
/* Deterministic randomness                                           */
/* ================================================================== */

/** FNV-1a over a string, then one xorshift round. Same string, same number. */
function hash32(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h << 13; h >>>= 0;
  h ^= h >>> 17;
  h ^= h << 5; h >>>= 0;
  return h >>> 0;
}

/** Deterministic [0,1) for a seed string. */
function rnd(seed: string): number {
  return hash32(seed) / 4294967296;
}

/** Deterministic integer in [lo,hi] for a seed string. */
function rndInt(seed: string, lo: number, hi: number): number {
  return lo + Math.floor(rnd(seed) * (hi - lo + 1));
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/* ================================================================== */
/* The ageing curve                                                   */
/* ================================================================== */

/**
 * The inclusive band a player's rating moves by in one year, at the age he is
 * turning. Growth is Round 116's curve, untouched, so nothing about young
 * player development or the eleven rounds of calibration on top of it moves.
 * Decline is the new part and it is a curve, not the flat minus two the game
 * used to run from thirty three all the way to forty three.
 *
 * MEASURED against the old engine, mean drift per season by attained age:
 *   old  30:-1.0  31:-1.0  32:-1.0  33:-2.0  34:-2.0  35:-2.0  36:-2.0  37:-2.0  38+:-2.0
 *   new  30:-0.5  31:-1.0  32:-1.5  33:-2.0  34:-2.5  35:-3.0  36:-3.5  37:-4.5  38+:-5.5
 * So the first year over thirty is gentler than it was, thirty three is
 * identical, and every year after that bends away. That is the shape of a real
 * decline: it starts as a nudge and it ends as a cliff.
 */
export function ageDriftBand(age: number): [number, number] {
  if (age <= 19) return [1, 4];
  if (age <= 21) return [1, 3];
  if (age <= 23) return [0, 3];
  if (age <= 26) return [0, 2];
  if (age <= 29) return [0, 1];
  if (age === 30) return [-1, 0];
  if (age === 31) return [-2, 0];
  if (age === 32) return [-2, -1];
  if (age === 33) return [-3, -1];
  if (age === 34) return [-4, -1];
  if (age === 35) return [-4, -2];
  if (age === 36) return [-5, -2];
  if (age === 37) return [-6, -3];
  return [-7, -4];
}

export function is2015Messi(eraId: string | undefined, name: string | undefined): boolean {
  return eraId === 'era2015' && name === 'Lionel Messi';
}

function minimumExitAge(eraId: string | undefined, name: string | undefined): number {
  return is2015Messi(eraId, name) ? 36 : 0;
}

/**
 * The chance a player calls it a career this summer, given the age he is
 * turning, what he is still rated and where he plays.
 *
 * Anchored on how football actually empties out rather than on a number that
 * sounded about right. Almost nobody retires before thirty three. The bulk go
 * between thirty four and thirty seven. A player still good enough to start
 * for a big side hangs on longer than a squad filler on the same birthday,
 * which is why quality scales it down. Keepers get a long grace period. And
 * forty two is the wall: everybody is done.
 */
export function retireChance(age: number, rating: number, position: Position, eraId?: string, name?: string): number {
  if (age >= 42) return 1;
  if (age < 32 || age < minimumExitAge(eraId, name)) return 0;
  const byAge: Record<number, number> = {
    32: 0.01, 33: 0.03, 34: 0.06, 35: 0.12, 36: 0.22,
    37: 0.35, 38: 0.52, 39: 0.68, 40: 0.8, 41: 0.88,
  };
  const base = byAge[age] ?? 0.9;
  const quality = rating >= 85 ? 0.5 : rating >= 78 ? 0.72 : rating >= 70 ? 1 : rating >= 62 ? 1.25 : 1.5;
  const keeper = position === 'GK' ? 0.6 : 1;
  return clamp(base * quality * keeper, 0, 1);
}

/**
 * The chance a player is simply not in one of these nine leagues next season,
 * for any reason that is not retirement: sold to a league this game does not
 * model, dropped a division, went to Turkey, never made it.
 *
 * This exists because the first version of the projection did not have it, and
 * ten simulated years turned every squad in the game into a retirement home.
 * Retirement alone is far too rare before thirty three to keep a squad young,
 * so squads aged from a mean of 25.2 to 29.6 and the future eras looked wrong
 * at a glance.
 *
 * The numbers are FITTED to the real thing rather than invented. The baked
 * 2942 player dataset is a snapshot of a stable population, so the ratio of
 * one age band to the next IS the survival rate of these leagues. Measured off
 * the bake: 8.3% of players are 27 and 7.8% are 28 (a 6% annual loss), 7.8%
 * are 28 and 5.4% are 29 (31%), 2.7% are 32 and 2.0% are 33 (26%), 2.0% are 33
 * and 1.1% are 34 (45%). Those are the numbers below, smoothed, and scaled by
 * how good the player still is, because a squad filler is the one who drops a
 * division and a star is not.
 */
export function dropOutChance(age: number, rating: number, position: Position): number {
  const byAge: Record<number, number> = {
    16: 0.09, 17: 0.09, 18: 0.09, 19: 0.09, 20: 0.09, 21: 0.09, 22: 0.1, 23: 0.1,
    24: 0.1, 25: 0.1, 26: 0.11, 27: 0.13, 28: 0.17, 29: 0.2, 30: 0.22,
    31: 0.24, 32: 0.26, 33: 0.3, 34: 0.36, 35: 0.4,
  };
  const base = age >= 36 ? 0.4 : (byAge[age] ?? 0.09);
  // The spread here is wide on purpose. Attrition in football is not spread
  // evenly across a squad: the players who quietly stop appearing in these
  // leagues are the fringe ones, and the very best are still there ten years
  // later. A narrow spread made the projection eat real stars at the same rate
  // as squad fillers, which read as wrong the moment you looked at a 2031
  // Liverpool and could not find anybody.
  const quality = rating >= 88 ? 0.16 : rating >= 85 ? 0.24 : rating >= 82 ? 0.36 : rating >= 79 ? 0.5
    : rating >= 76 ? 0.7 : rating >= 72 ? 0.95 : rating >= 68 ? 1.35 : 1.9;
  const keeper = position === 'GK' ? 0.8 : 1;
  return clamp(base * quality * keeper, 0, 0.9);
}

/** Retirement and dropping out, combined: the chance he is gone from the game.
 *  Round 1600: `dropAge` is the age the drop out table reads, his age unless his world says otherwise (ageOne). */
export function worldExitChance(age: number, rating: number, position: Position, dropAge = age): number {
  return 1 - (1 - retireChance(age, rating, position)) * (1 - dropOutChance(dropAge, rating, position));
}

/**
 * The age a made up player walks into a squad at, weighted the way real intake
 * actually is: mostly late teens and very early twenties, tailing off fast.
 * Reading straight off the bake, the 19 to 23 band is where clubs restock.
 */
const ENTRY_AGE_WEIGHTS: [number, number][] = [
  [17, 4], [18, 9], [19, 13], [20, 15], [21, 14], [22, 13], [23, 11], [24, 9], [25, 7], [26, 5],
];
const ENTRY_AGE_TOTAL = ENTRY_AGE_WEIGHTS.reduce((s, [, w]) => s + w, 0);

function entryAge(seed: string): number {
  let roll = rnd(seed) * ENTRY_AGE_TOTAL;
  for (const [age, w] of ENTRY_AGE_WEIGHTS) {
    roll -= w;
    if (roll <= 0) return age;
  }
  return 21;
}

/* ================================================================== */
/* Made up players                                                    */
/* ================================================================== */

/**
 * Names for the players this game invents. Deliberately a wide international
 * spread, because a 2041 Premier League drawn from twenty English surnames
 * would look sillier than the thing it is replacing. Nothing in here is a real
 * footballer: makeGeneratedName re-rolls if a combination collides with a name
 * in the baked data, so a made up player can never be mistaken for a real one.
 */
const GEN_FIRST = [
  'Aaron', 'Adem', 'Adrian', 'Ailton', 'Ake', 'Alan', 'Alfie', 'Alvaro', 'Amadou', 'Anders',
  'Andre', 'Anton', 'Arda', 'Ari', 'Armel', 'Arne', 'Aron', 'Asier', 'Aurel', 'Axel',
  'Baptiste', 'Bilal', 'Bo', 'Boris', 'Bruno', 'Caio', 'Callum', 'Cesar', 'Cheick', 'Ciro',
  'Colm', 'Dario', 'Davi', 'Dennis', 'Diogo', 'Dominik', 'Eero', 'Elias', 'Emil', 'Enrique',
  'Erik', 'Ethan', 'Ezra', 'Fabio', 'Felipe', 'Ferran', 'Filip', 'Finn', 'Florent', 'Gabriel',
  'Gani', 'Gino', 'Goran', 'Gustav', 'Hakan', 'Harvey', 'Hugo', 'Ibrahim', 'Idris', 'Ignacio',
  'Ilias', 'Iker', 'Ionut', 'Isaac', 'Ismael', 'Ivo', 'Jaden', 'Jarne', 'Jasper', 'Javier',
  'Jesper', 'Joaquin', 'Jonas', 'Jorge', 'Joris', 'Juan', 'Kai', 'Kalle', 'Karim', 'Kasper',
  'Keanu', 'Kelvin', 'Kian', 'Kimi', 'Kwame', 'Lars', 'Lasse', 'Lautaro', 'Levi', 'Liam',
  'Lorenzo', 'Louis', 'Lucas', 'Ludo', 'Maceo', 'Malik', 'Manu', 'Marek', 'Mateo', 'Mathis',
  'Matteo', 'Maxim', 'Mehdi', 'Miro', 'Moise', 'Musa', 'Nabil', 'Nando', 'Nico', 'Nikola',
  'Noel', 'Odin', 'Oliwier', 'Omar', 'Onur', 'Otto', 'Pablo', 'Pau', 'Pedro', 'Pelle',
  'Quentin', 'Rafa', 'Rasmus', 'Reece', 'Remi', 'Rian', 'Rico', 'Rodri', 'Ronan', 'Ruben',
  'Salim', 'Samir', 'Sander', 'Seb', 'Selim', 'Sergi', 'Silas', 'Simao', 'Sven', 'Tadeo',
  'Taye', 'Teo', 'Thiago', 'Timo', 'Tobias', 'Tomas', 'Tunde', 'Ugo', 'Valentin', 'Viktor',
  'Vito', 'Wesley', 'Wout', 'Yannick', 'Yaya', 'Youri', 'Zaid', 'Zeke', 'Zico', 'Zoran',
];

const GEN_LAST = [
  'Abara', 'Adeyemi', 'Aguirre', 'Ahlberg', 'Akande', 'Alonso', 'Amaral', 'Andrade', 'Antunes', 'Arslan',
  'Bakker', 'Balogun', 'Bardhi', 'Barros', 'Beck', 'Bergstrom', 'Bertrand', 'Bianchi', 'Boateng', 'Bogdan',
  'Bonucci', 'Bosco', 'Bouhaddi', 'Brandt', 'Bruns', 'Cabral', 'Caldeira', 'Camara', 'Cardoso', 'Carrasco',
  'Castillo', 'Cerny', 'Chukwu', 'Coelho', 'Colombo', 'Conte', 'Cordero', 'Costache', 'Crnkovic', 'Dahl',
  'Danielsen', 'Dembo', 'Diallo', 'Diarra', 'Dieng', 'Dijkstra', 'Doherty', 'Dovbyk', 'Drago', 'Duarte',
  'Eriksen', 'Escobar', 'Esposito', 'Falk', 'Faye', 'Fernandes', 'Ferrari', 'Fischer', 'Fonseca', 'Fortuna',
  'Gallardo', 'Garrido', 'Gerber', 'Gilbert', 'Gomes', 'Granados', 'Grimaldo', 'Gudmundsson', 'Guerrero', 'Haas',
  'Halilovic', 'Hansen', 'Hartmann', 'Hedlund', 'Herrera', 'Hofmann', 'Ibarra', 'Idrissi', 'Ilic', 'Iversen',
  'Jankovic', 'Jansen', 'Jelic', 'Jimenez', 'Johansen', 'Kabore', 'Kalu', 'Karlsson', 'Kaya', 'Keita',
  'Kessler', 'Kimura', 'Klein', 'Kolar', 'Konate', 'Kovacic', 'Kruger', 'Laakso', 'Lacroix', 'Lampe',
  'Larsen', 'Lehmann', 'Leite', 'Lima', 'Lindgren', 'Lorenzi', 'Lozano', 'Machado', 'Maes', 'Magnusson',
  'Mancini', 'Marchetti', 'Marino', 'Martel', 'Mbeki', 'Medina', 'Mendes', 'Mensah', 'Merino', 'Miranda',
  'Molina', 'Monteiro', 'Moreau', 'Mucci', 'Muller', 'Nakamura', 'Navarro', 'Ndiaye', 'Nielsen', 'Njoku',
  'Novak', 'Nowak', 'Nunes', 'Obi', 'Ohlsson', 'Okoro', 'Olsen', 'Ortega', 'Osei', 'Paredes',
  'Pavlik', 'Pereira', 'Petrov', 'Pinto', 'Popescu', 'Prieto', 'Quaresma', 'Radic', 'Ramires', 'Rasmussen',
  'Reyes', 'Ricci', 'Rocha', 'Roman', 'Rosales', 'Rossi', 'Ruiz', 'Saarinen', 'Sagna', 'Salcedo',
  'Sanchez', 'Santoro', 'Sarr', 'Schmid', 'Segura', 'Seydou', 'Silva', 'Sinclair', 'Soares', 'Sokolov',
  'Solberg', 'Sousa', 'Stankovic', 'Steiner', 'Sundberg', 'Tamm', 'Tavares', 'Teixeira', 'Thiam', 'Toure',
  'Trevisan', 'Ubeda', 'Ugarte', 'Vainio', 'Valdes', 'Vandermeer', 'Varela', 'Vasquez', 'Veloso', 'Vermeer',
  'Vidal', 'Vieira', 'Vogel', 'Wagner', 'Walsh', 'Weber', 'Wilms', 'Yildiz', 'Zabala', 'Zeman',
];

let REAL_NAME_SET: Set<string> | null = null;

/** Every name that appears anywhere in the baked real data, every era.
 *  Round 146: historic bakes joined the set, so a generated player can never
 *  wear the name of a real 2010 footballer either. */
/**
 * Round 199: five names that are real people on OTHER parts of this site.
 *
 * The guard below builds its blocklist from the Club Manager rosters, which
 * is the right universe for a Club Manager era world and misses everybody
 * else the site ships. An enumeration of all 32,000 combinations against
 * every real name in src/data found exactly five pairings that this
 * generator could still emit: an NFL centre, an NHL defenceman, an MLB
 * infielder, a Danish midfielder from a league Club Manager does not carry,
 * and a Brazilian defender no longer in the modern rosters. Five names, so
 * they are listed rather than gutting five useful surnames out of the pool.
 * simInventedNames recomputes this set from the data on every suite run and
 * fails if it is ever incomplete.
 */
const ALSO_REAL_ELSEWHERE = [
  'Cesar Ruiz', 'Erik Karlsson', 'Isaac Paredes', 'Rasmus Falk', 'Thiago Silva',
  /* Round 876: the 2026 window re-bake brought Alan Varela and Manu Silva
     into the modern rosters ahead of the nationality map the harness reads,
     and took Pedro Lima out of them (on loan at Sao Paulo) while the site
     still ships him elsewhere. Listing a man the rosters also carry is
     harmless: the set is a union. */
  'Alan Varela', 'Manu Silva', 'Pedro Lima',
  /* Round 876, Brazil: Bruno Gomes (a right back in the Serie A rosters) is
     not in the nationality map the harness reads either. */
  'Bruno Gomes',
  /* Round 883, Liga MX: two Mexican league men the nationality map the
     harness reads does not carry yet. */
  'Alan Medina', 'Javier Ruiz',
  /* Round 899: Kian Hansen, the Danish defender, left the 2015-16 world in
     its second review fix (Nantes to Midtjylland, May 2015) and is in no
     Club Manager world now. He is still a real man, and listing him here
     keeps the guard's set exactly what it was, so no seed re-rolls. */
  'Kian Hansen',
  /* Round 1015: Rafa Soares, the Portuguese left back, is withheld from
     every modern squad until two sources say where he plays (off the 2026-27
     Famalicao squad, probably at Estrela). Still a real man, so listing him
     keeps the set of the guard as it was and no seed re-rolls. */
  'Rafa Soares',
  /* Round 1052: Ismael Silva, a Brazilian midfielder born 1994-12-01, is in
     Akhmat Grozny's 2026-27 squad on three lists (the Russian Premier League
     joined the modern world in that round), and this generator could build
     his name. simInventedNames found him the moment his squad file existed. */
  'Ismael Silva',
];

/**
 * Round 832: every real player in the three era bakes whose name this
 * generator could build (a GEN_FIRST name, a space, a GEN_LAST name). The
 * guard used to read the era rosters themselves, which only ever mattered for
 * these few (eleven then, fourteen since Round 899), because the generator
 * can produce nothing else. The era
 * rosters now load with their era, so reading them here would make a name
 * depend on which eras this tab happened to open, and a modern save would
 * re-roll differently after a look at 2010. This list keeps the guard exactly
 * what it was without loading anything. simCmLeagueRules recomputes it from
 * the era files and fails unless it matches exactly, so a new era bake that
 * adds a colliding name goes red until the name is here.
 */
export const ERA_NAMES_THE_FILLER_COULD_BUILD = [
  'Bruno Fernandes', 'Gabriel Silva', 'Hugo Ibarra', 'Javier Garrido', 'Javier Paredes', 'Jorge Andrade',
  'Lorenzo Reyes', 'Lucas Silva', 'Mateo Kovacic', 'Pedro Mendes', 'Pedro Pereira',
  /* Round 899: the 2015-16 Bundesliga and Ligue 1 brought three more real men
     the generator could have named a made up youth after. (Jonas Hofmann
     left the era world in the review fix, back at Dortmund that summer; the
     2026 rosters still carry him, so the filler still cannot build him. Kian
     Hansen left it in the second review fix, Nantes to Midtjylland in May
     2015, and moved to ALSO_REAL_ELSEWHERE so the guard's set is unchanged.) */
  'Jesper Hansen', 'Thiago Silva', 'Yannick Carrasco',
  /* Round 902: the 2005-06 Serie A, Bundesliga and Ligue 1 brought four more. */
  'Lucas Pereira', 'Matteo Ferrari', 'Pablo Thiam', 'Yannick Fischer',
  /* Round 971: the 2020-21 big five holds four more real men the generator
     could build. Jonas Hofmann (Gladbach) and Juan Miranda (Schalke) are in
     the 2026 rosters too, so the guard's set does not change for them; Matteo
     Ricci (Spezia) and Thiago Mendes (Lyon) are new to it, so a made up
     youth who would have carried one of those two names now re-rolls, the
     one change this list makes to a seed's name. */
  'Jonas Hofmann', 'Juan Miranda', 'Matteo Ricci', 'Thiago Mendes',
];

function realNames(): Set<string> {
  if (REAL_NAME_SET) return REAL_NAME_SET;
  const set = new Set<string>();
  for (const roster of Object.values(CM_ROSTERS)) {
    for (const p of roster) set.add(p.n);
  }
  for (const n of ERA_NAMES_THE_FILLER_COULD_BUILD) set.add(n);
  for (const n of ALSO_REAL_ELSEWHERE) set.add(n);
  for (const n of realDugoutNames(CM_DUGOUTS)) set.add(n);
  REAL_NAME_SET = set;
  return set;
}

/**
 * A name for an invented player. Deterministic from the seed, and guaranteed
 * never to be the name of a real player in the dataset: if the roll collides
 * it walks the pool until it does not. That matters more than it sounds. A
 * made up "Jude Bellingham" in a 2041 squad would be a lie sitting right next
 * to a truth, which is the worst version of this whole feature.
 */
export function makeGeneratedName(seed: string): string {
  const real = realNames();
  const f0 = hash32(`${seed}|f`) % GEN_FIRST.length;
  const l0 = hash32(`${seed}|l`) % GEN_LAST.length;
  for (let i = 0; i < GEN_LAST.length; i++) {
    const name = `${GEN_FIRST[f0]} ${GEN_LAST[(l0 + i) % GEN_LAST.length]}`;
    if (!real.has(name)) return name;
  }
  return `${GEN_FIRST[f0]} ${GEN_LAST[l0]}`;
}

// Partition the existing generated names between clubs. Each club then
// reserves a separate sequence for each of its 16 matchday roles. The
// allocation does not depend on the order in which a save scouts opponents.
export function historicalAcademyName(
  clubs: readonly string[], club: string, slot: number, seed: string, used: ReadonlySet<string>, excluded: ReadonlySet<string>,
  suffix = ' (Youth)',
): string {
  const offset = clubs.indexOf(club) + slot * clubs.length;
  const step = 16 * clubs.length;
  const capacity = Math.floor((GEN_FIRST.length * GEN_LAST.length - 1 - offset) / step) + 1;
  const start = rndInt(seed, 0, capacity - 1);
  for (let i = 0; i < capacity; i++) {
    const index = offset + ((i + start) % capacity) * step;
    const base = GEN_FIRST[index % GEN_FIRST.length] + ' ' + GEN_LAST[Math.floor(index / GEN_FIRST.length)];
    const name = base + suffix;
    if (!realNames().has(base) && !used.has(name) && !excluded.has(name)
      && (suffix === ' (Youth)' || !excluded.has(base))) return name;
  }
  // Even a custom list that excludes the entire sequence needs a distinct label.
  for (let i = slot + 1; ; i += 16) {
    const name = club + ' #' + i + suffix;
    if (!used.has(name) && !excluded.has(name)) return name;
  }
}

const ASIAN_NAME_BANKS: Record<string, [string, string]> = {
  'South Korea': ['Ji-ho Min-jae Jun-seo Do-hyun Si-woo Hyun-woo Ji-hun Tae-yun Seong-jin Jin-woo Sang-hyeok Yeon-u Jun-hyeok Min-su Ji-won Seung-min Hyeon-jun Dong-hyun Dae-hyeon Seung-hun', 'An Baek Bae Cha Cho Choi Eom Han Heo Hong Hwang Im Jeon Jeong Jin Jo Kang Kim Ko Kwon Lee Moon Nam Oh Park Seo Shin Song Yoon Yu'],
  Japan: ['Akira Aoi Dai Daiki Haru Haruki Hayato Hiro Itsuki Jun Kaito Kaoru Kazuki Kei Keita Kenta Kenji Kohei Kotaro Makoto Minato Naoki Ren Riku Rikuto Ryo Ryota Shota Shun Sota Taku Taisei Toma Yuki Yuto', 'Abe Aoki Endo Fujii Fujita Goto Hara Hayashi Hoshino Ikeda Ishii Ito Kimura Kondo Matsuda Minami Miura Mori Nakamura Okada Okamoto Ono Saito Shimizu Suzuki Takeda Tanaka Ueda Wada Yamamoto'],
  China: ['An Bin Bo Chao Chen Fan Feng Guan Hang Hao Jian Jie Jin Jun Kai Lei Ming Peng Rui Tao Wen Yi Yong Yu Zhi', 'Cai Cao Chen Deng Du Gao Guo Han He Hu Jiang Lei Li Lin Liu Lu Ma Meng Qiao Qiu Shen Su Sun Tan Wang Wei Wu Xu Yang Yu Zhang Zhao Zheng Zhou'],
};

function asianPlayerName(seed: string, nation: string, club: string, used: ReadonlySet<string>): string {
  const [first, last] = ASIAN_NAME_BANKS[nation].map(bank => bank.split(' '));
  const clubs = ASIAN_MODEL_CLUBS.find(league => league.country === nation)!.clubs;
  // Each club owns a disjoint part of the bank, including in future seasons.
  const offset = clubs.indexOf(club);
  const capacity = Math.floor((first.length * last.length - 1 - offset) / clubs.length) + 1;
  const start = hash32(seed) % capacity;
  for (let step = 0; step < capacity; step++) {
    const index = offset + ((start + step) % capacity) * clubs.length;
    const given = first[index % first.length], family = last[Math.floor(index / first.length)];
    const name = nation === 'Japan' ? `${given} ${family}` : `${family} ${given}`;
    if (!used.has(name) && !realNames().has(name)) return name;
  }
  return `${makeGeneratedName(seed)} (${club})`;
}

/* ================================================================== */
/* The projected world                                                */
/* ================================================================== */

/**
 * One player in a projected roster.
 *
 * `generated` is the whole honesty story in one boolean. False means this is a
 * real footballer from the August 2026 data, whose age and rating this game has
 * moved forward. True means this game invented him, name and all.
 */
export interface ProjectedPlayer {
  /** Temporary academy cover only. Not a source or transfer record. */
  matchdayCover?: 1;
  /** Full name. */
  n: string;
  /** Position. */
  p: Position;
  /** Age in the projected year. */
  a: number;
  /** Market value in £m, projected. */
  v: number;
  /** Game rating. */
  r: number;
  /** True if this game made him up. Absent on real players. */
  g?: boolean;
  /** Round 1520: a made up man's own country, once a save has met him (CMPlayer.nation). */
  nation?: string;
  /**
   * The level of the squad slot he occupies, carried from the real player who
   * held it in 2026. This is the mean reversion handle: it keeps a big club
   * big and a small club small however many generations pass through it.
   */
  anchor: number;
  /** Which projected year he first appeared. Real players are year 0. */
  since: number;
  /** Save-scoped simulated development ceiling, absent on the original world. */
  potential?: number;
  /** Remaining projection data carried only by a transfer out of the projected roster. */
  ratingForecast?: ProjectedRatingForecast;
  /** Original source identity, carried unchanged when a player moves. */
  worldRosterKey?: string;
  /** Round 1600: the LEVEL his price gave him on his world's scale in its year 0, carried only where that world
   *  reads age and the level is not his rating (see levelOf). Absent on every row of a world on curve 1. ageOne
   *  carries it unchanged while his rating drifts, so in a projected year it is still the year 0 level, and
   *  futureRead (the world exit) reads the higher of that and his rating (a known simplification, recorded by the
   *  Round 1600 reviews: a declined veteran or a stalled boy exits on his year 0 level). */
  lv?: number;
}

/**
 * Round 1600: a man's LEVEL, the number his price gives him on his world's scale, as against the rating a screen
 * shows (the level plus points for his age, Round 1214's read, src/lib/cmAgeRead.ts). A row carries `lv` only
 * where its world reads age and the two differ, so on every world still on curve 1 this IS the rating and every
 * read below is the read it always was.
 *
 * What a CLUB is reads the level: tier, budget, expected finish and title demand (bakedXIAvg, eraXIAvgFrom), the
 * level a slot regenerates around (projectClub's anchor), the club's value scale (valueScaleFor). What a man DOES
 * on the pitch reads the rating. Where a man's future is read (his ceiling, whether he is still in the game next
 * summer) the higher of the two is read: a boy is not marked down on promise for being young, and a veteran is
 * not marked down on survival for being priced like one.
 */
export function levelOf(row: { r: number; lv?: number }): number {
  return row.lv ?? row.r;
}

/** Round 1600: the higher of a row's rating and its level, for the reads of a man's future. */
export function futureRead(row: { r: number; lv?: number }): number {
  return Math.max(row.r, row.lv ?? row.r);
}

/** How a projected club's values relate to the raw curve, from its real data. Round 1600: exported for
 *  scripts/simCmLevelReads.mjs, which holds every club's scale to its recording (the scale reads the level). */
export function valueScaleFor(club: string, baked: BakedPlayer[]): number {
  // Round 105's lesson, applied to a different number: anchor on the squad you
  // were handed. A generated player's value has to sit on the same scale as
  // the real values in the same league, so it is derived from this club's own
  // ratio of real market value to raw curve value rather than from the curve.
  if (!baked.length) return 1;
  /* Round 1600: on the level, so a club's scale is read off what its men's prices say, never off age points. */
  const ratios = baked
    .map(b => b.v / Math.max(0.5, rawCurveValue(levelOf(b), b.a)))
    .sort((x, y) => x - y);
  return ratios[Math.floor(ratios.length / 2)] || 1;
}

/**
 * The raw rating+age value curve, duplicated from clubManager's baseValue on
 * purpose so this file imports nothing from the engine and the engine can
 * import this one without a cycle. simEras asserts the two agree exactly.
 */
export function rawCurveValue(rating: number, age: number): number {
  const mv = Math.pow(10, ((rating - 35) * Math.log10(1001)) / 64) - 1;
  const ageF =
    age <= 21 ? 1.3 :
    age <= 24 ? 1.15 :
    age <= 28 ? 1.0 :
    age <= 31 ? 0.7 :
    age <= 34 ? 0.4 : 0.2;
  return Math.max(0.5, mv * ageF);
}

/** One year on for one projected player. Null means he is gone from the game. */
function ageOne(club: string, pl: ProjectedPlayer, year: number, scale: number, eraId: string, worldSeed?: number, dropShift = 0): ProjectedPlayer | null {
  const age = pl.a + 1;
  const key = `${club}|${pl.n}|${year}`;
  /* Round 1600 (critic correction 5 of the ratings design): the exit reads the higher of his rating and his level,
     so a boy shown under his level by the age read does not leave the game more often for it. */
  // Apply the historical minimum to league departures as well as retirements.
  if (rnd(`${key}|ret`) < worldExitChance(age, futureRead(pl), pl.p, age - dropShift)
    && (pl.g || age >= minimumExitAge(eraId, pl.n))) return null;
  if (worldSeed !== undefined && pl.worldRosterKey) {
    const next = advanceClubManagerTrajectory(pl, { seed: worldSeed, identity: pl.worldRosterKey, year,
      ageBand: ageDriftBand(age), declineScale: declineScale(pl.p, pl.r) });
    return { ...next, v: Math.max(0.2, Math.round(rawCurveValue(next.r, next.a) * scale * 10) / 10) };
  }
  const [lo, hi] = ageDriftBand(age);
  let drift = rndInt(`${key}|drift`, lo, hi);
  if (drift < 0) drift = Math.round(drift * declineScale(pl.p, pl.r, worldSeed === undefined ? 'legacy' : 'seeded'));
  if (drift > 0) {
    // Nobody grows past the level of the slot he is in by more than a little.
    // This is what stops a projected Wrexham squad from quietly becoming the
    // best side in Europe over fifteen simulated years.
    drift = Math.min(drift, Math.max(0, pl.anchor + 4 - pl.r));
  }
  /* Round 166: the 94 ceiling assumed no anchor above 90 exists. Era
     legends sit above it now, so the ceiling follows the slot: a modern
     anchor still caps exactly where it always did, an uplifted era anchor
     gets its own headroom and never snaps down to 94 at the first summer. */
  const r = clamp(pl.r + drift, 40, Math.max(94, pl.anchor + 4));
  return { ...pl, a: age, r, v: Math.max(0.2, Math.round(rawCurveValue(r, age) * scale * 10) / 10) };
}

/**
 * A made up player for a slot that has just emptied. He walks in at the age a
 * club actually signs or promotes players, a bit short of the slot's level,
 * with room to grow into it.
 */
type ReplacementName = (seed: string, index: number) => string;
function generateFor(club: string, slot: ProjectedPlayer, year: number, idx: number, scale: number, trajectoryEra?: string,
  used?: Set<string>, replacementName?: ReplacementName): ProjectedPlayer {
  const seed = `${club}|${year}|${idx}|${slot.p}`;
  const name = replacementName?.(seed, idx) ?? (slot.nation && used ? asianPlayerName(seed, slot.nation, club, used) : makeGeneratedName(seed));
  used?.add(name);
  const age = entryAge(`${seed}|age`);
  // The slot drifts a little each generation so clubs are not frozen either,
  // but it is fenced so the drift is a wobble and not a trend.
  const anchor = clamp(slot.anchor + rndInt(`${seed}|anch`, -2, 2), slot.anchor - 5, slot.anchor + 5);
  const green = Math.round(Math.max(0, 25 - age) * 0.9);
  const r = clamp(anchor - green + rndInt(`${seed}|r`, -2, 2), 45, 94);
  return {
    n: name,
    p: slot.p,
    a: age,
    r,
    v: Math.max(0.2, Math.round(rawCurveValue(r, age) * scale * 10) / 10),
    g: true,
    ...(slot.nation ? { nation: slot.nation } : {}),
    anchor,
    since: year,
    ...(trajectoryEra === undefined ? {} : { worldRosterKey: JSON.stringify([
      trajectoryEra, club, name, slot.p, eraById(trajectoryEra).startYear + year - age, year,
    ]) }),
  };
}

/* ================================================================== */
/* Historic era backing (Round 146)                                   */
/* ================================================================== */

/**
 * Round 146: the first PAST era, and the reason the ⚠ DATA HONESTY note
 * above stopped saying the past cannot be done. It can now, because the
 * 2010-11 world was baked from real year-2010 rows (see
 * scripts/bakeEra2010.mjs). Each entry here is a complete separate world:
 * the era decides which roster file is read, so the engine's one name, one
 * player rule holds WITHIN each era while Messi exists in both at different
 * ages.
 */
/* Round 832: each era's bake is fetched on demand. One loader per era id,
   and this table is what makes an era id historic, so an era exists from the
   first line of code whether or not its squads have arrived yet. A new era is
   one more row here pointing at its own bake file. */
/* Round 1042: an era's nationalities arrive in the same promise (ensureEraRosters below). Where
   every piece of Club Manager's data lives and what loads when: the top of
   src/data/playerNationalities.ts. Read it before adding a league or a season. */
interface EraBake { rosters: Record<string, BakedPlayer[]>; partial: string[]; players: number }
const ERA_BAKES: Record<string, () => Promise<EraBake>> = {
  era2010: () => import('@/data/clubManagerEra2010').then(m => ({ rosters: m.ERA2010_ROSTERS, partial: m.ERA2010_PARTIAL, players: m.ERA2010_META.players })),
  era2015: () => import('@/data/clubManagerEra2015').then(m => ({ rosters: m.ERA2015_ROSTERS, partial: m.ERA2015_PARTIAL, players: m.ERA2015_META.players })),
  era2005: () => import('@/data/clubManagerEra2005').then(m => ({ rosters: m.ERA2005_ROSTERS, partial: m.ERA2005_PARTIAL, players: m.ERA2005_META.players })),
  /* Round 971: the 2020-21 big five, its own chunk like the other three. */
  era2020: () => import('@/data/clubManagerEra2020').then(m => ({ rosters: m.ERA2020_ROSTERS, partial: m.ERA2020_PARTIAL, players: m.ERA2020_META.players })),
};

/** The era bakes that have arrived, keyed by era id. Filled by
 *  ensureEraRosters; an era that has not loaded has no entry. */
export const HISTORIC_ROSTERS: Record<string, Record<string, BakedPlayer[]>> = {};

/** The thin squads of each arrived era (the picker marks them). */
export const HISTORIC_PARTIAL: Record<string, string[]> = {};

const ERA_PLAYERS: Record<string, number> = {};
const ERA_LOADING = new Map<string, Promise<void>>();
export let historicGermanData: typeof import('./clubManagerGermanLeague') | undefined;

export function isHistoricEra(id: string | undefined): boolean {
  return !!id && Object.prototype.hasOwnProperty.call(ERA_BAKES, id);
}

/** True when the engine can run this era right now: today's world always,
 *  a historic era once its bake has arrived. */
export function eraRostersLoaded(id: string | undefined): boolean {
  return !isHistoricEra(id) || Object.prototype.hasOwnProperty.call(HISTORIC_ROSTERS, id!);
}

/**
 * Round 832: fetch an era's squads before anything reads them. Resolves at
 * once for today's world and for an era already here; two calls for the same
 * era share one fetch. A failed fetch (offline, a dropped connection, a deploy
 * that replaced the chunk) rejects and is forgotten, so the next call tries
 * again, which is what the page's retry button relies on.
 */
export function ensureEraRosters(id: string | undefined): Promise<void> {
  if (eraRostersLoaded(id)) return Promise.resolve();
  const eraId = id!;
  const inFlight = ERA_LOADING.get(eraId);
  if (inFlight) return inFlight;
  const p = Promise.all([ERA_BAKES[eraId](), loadNationalityWorld(eraId), import('./clubManagerGermanLeague')])
    .then(([bake, nationalities, german]) => {
    historicGermanData = german;
    /* Round 1042: the era's nationalities arrive with its squads and are registered FIRST, so
       nothing can read a loaded era without them (nationBars caches a world's call up bars). */
    registerNationalityWorld(eraId, nationalities);
    HISTORIC_ROSTERS[eraId] = bake.rosters;
    HISTORIC_PARTIAL[eraId] = bake.partial;
    ERA_PLAYERS[eraId] = bake.players;
    ERA_LOADING.delete(eraId);
  }, err => {
    ERA_LOADING.delete(eraId);
    throw err;
  });
  ERA_LOADING.set(eraId, p);
  return p;
}

/** Every era at once, for the harnesses that walk all the worlds. */
export function ensureAllEraRosters(): Promise<void> {
  return Promise.all(Object.keys(ERA_BAKES).map(id => ensureEraRosters(id))).then(() => undefined);
}

/** The era ids this game offers, historic only, in table order. */
export function historicEraIds(): string[] {
  return Object.keys(ERA_BAKES);
}

/* ---------- Round 166: era legends rate like legends ---------- */

/**
 * The owner's complaint, word for word: "ur undermining the fact that these
 * are legends of the game and way better than anyone in the current
 * generation." The bake maps 2010 market money through the same curve as
 * 2026 money, which lands prime Messi at 90, level with today's best. This
 * uplift stretches an era's TOP END above a pivot so its giants sit where
 * legends sit (prime Messi and prime Ronaldo at 97) while the rank and file
 * below the pivot stay exactly as baked. Monotone, so no two players ever
 * swap order, and applied at load, so the AUTO-GENERATED data file stays
 * byte for byte the real bake.
 *
 * Round 1600: what this stretch gives is a man's LEVEL. Since then the rating
 * a past season SHOWS is that level plus Round 1214's points for his age, on
 * the season's own top (eraTop below; eraRosters applies both, in that order),
 * so the order and "exactly as baked" above are true of the level, and a man
 * of 30 or more shows a few points over it, a boy under 24 a few under. The
 * comments on each gain below speak of levels: 2005-06 Messi is level 73 and
 * shows 67 at 18, the rule applied to every 18 year old.
 */
const ERA_RATING_UPLIFT: Record<string, { pivot: number; gain: number }> = {
  era2010: { pivot: 80, gain: 0.7 },
  /* Round 175, calibrated off the measured 2015 bake: raw Messi and Ronaldo
     read 91 (2015 money runs closer to 2026 money than 2010 money did, so
     the gain is gentler than 2010's). At 0.6 they land at 98, peak MSN-era
     numbers above the modern best of 94, with Neymar and Suarez at 96 and
     the pre-title Leicester squad untouched below the pivot. */
  era2015: { pivot: 80, gain: 0.6 },
  /* Round 176, calibrated off the measured 2005 bake: 2005 money is the
     smallest of all (the era's biggest value is 40 million pounds), so raw
     Ronaldinho and Henry read just 86 and the gain has to be the steepest.
     At 1.67 the two Ballon d'Or class giants land at 96, above the modern
     best of 94, Eto'o, Lampard and the Brazilian Ronaldo reach 91, and the
     17 year old Messi stays an honest 73 far below the pivot. The gain per
     era tracks how far that era's money sits below 2026's, which is why it
     climbs as the seasons get older: 0.6, 0.7, 1.67. */
  era2005: { pivot: 80, gain: 1.67 },
  /* Round 971, calibrated off the measured 2020 bake by the rule the three
     above follow, the gain tracking how far the era's money sits below
     2026's. Measured over the top 50 of each bake (the median ratio of an
     era's k-th best value to the 2026 bake's k-th best): 0.25 in 2005, 0.33
     in 2010, 0.50 in 2015 and 0.93 in 2020, which is 7.8, 6.2, 3.8 and 0.4
     rating points on the bake curve. The shipped gains are 0.21, 0.11 and
     0.16 per point of that gap, a mean of 0.16, and 0.16 times 0.4 is 0.06.
     2020 money is 2026 money give or take, so the uplift is close to
     nothing: raw Mbappé 93 lands at the modern best of 94, raw Messi, De
     Bruyne and Salah 91 at 92, and everyone at 88 or below stays put. */
  era2020: { pivot: 80, gain: 0.06 },
};

export function eraUpliftRating(eraId: string | undefined, r: number): number {
  const u = eraId ? ERA_RATING_UPLIFT[eraId] : undefined;
  if (!u || r <= u.pivot) return r;
  return Math.min(99, Math.round(r + (r - u.pivot) * u.gain));
}

/**
 * Round 640: the uplift run backwards. An engine rating above an era's pivot
 * goes back to the bake rating its money came from, unrounded so a price read
 * off it moves smoothly with the rating. The identity at or below the pivot
 * and in the current era, which has no uplift.
 */
export function eraBakeRating(eraId: string | undefined, r: number): number {
  const u = eraId ? ERA_RATING_UPLIFT[eraId] : undefined;
  if (!u || r <= u.pivot) return r;
  return u.pivot + (r - u.pivot) / (1 + u.gain);
}

/* Round 1600: the best LEVEL of each world, the `top` its age read is held to (Round 1214's read: both the youth
   half distance and the upper clamp read it, so nobody is lifted past the best of his day). Each is
   eraUpliftRating of the highest rating in that season's file (raw 86, 90, 91, 93 give 96, 97, 98, 94);
   scripts/simCmLevelReads.mjs holds every one to that derivation. Today's world is 94, the curve's ceiling. */
const ERA_RATING_TOP: Record<string, number> = { era2005: 96, era2010: 97, era2015: 98, era2020: 94 };
export function eraTop(eraId: string | undefined): number {
  return (eraId ? ERA_RATING_TOP[eraId] : undefined) ?? RATING_CEIL;
}

/* Round 1600: whether the past seasons show their men through the age read (Proposal 4): read at load in
   eraRosters, the stretch first and then the points, on each season's own top. */
const PAST_SEASONS_READ_AGE = true;

/** Round 1600: the level a SHOWN rating stands on, for a man the game made up at that rating (a created club's
 *  founder), so he is priced as the market prices a real man shown at that rating and age: the age read run
 *  backwards (levelFrom, total, so every whole rating answers), at the age the world's own rows are read at. In a
 *  world that does not read age (the curve 1 view, a file with no stamp) it is the rating. */
export function levelForShown(eraId: string | undefined, rating: number, age: number): number {
  if (isHistoricEra(eraId) ? !PAST_SEASONS_READ_AGE : !cmWorldReadsAge()) return rating;
  const shift = isHistoricEra(eraId) ? ERA_RATING_AGE_SHIFT : 0;
  return levelFrom(Math.round(rating), Math.round(age) + shift, eraTop(eraId));
}

/**
 * Round 640: the money the bakes put on a bake rating, in pounds millions,
 * unrounded. Every roster bake turns a real market value into a rating with
 * one line, r = round(-13.106 + 12.851 x log10(usd)), and stores the value as
 * usd x 0.75 / 1e6 (ratingOf and gbpM in scripts/bakeClubManagerRosters.mjs
 * and in the 2005, 2010 and 2015 bakes). This is that line run backwards, so
 * it is what a real player of the rating carries in the data: measured over
 * the 6,305 real players of the four bakes, the median real value at each
 * rating from 64 to 94 is 0.93 to 1.11 of it, inside the rounding of the
 * rating itself (0.914 to 1.094), with the same figure in every era, every
 * league and every age band.
 */
export function bakedValueForRating(bakeRating: number): number {
  return (Math.pow(10, (bakeRating + 13.106) / 12.851) * 0.75) / 1e6;
}

/** The UNtransformed roster source: tiers, budgets and expectations read
 *  this so an era's club stature stays exactly as it calibrated. */
export function eraRostersRaw(eraId: string | undefined): Record<string, BakedPlayer[]> {
  /* Round 832: an era whose squads have not arrived fails loudly rather than
     answering with today's world, which would quietly play a 2010 save on
     2026 squads and write the result into the save. Every way into an era
     awaits ensureEraRosters first. */
  if (isHistoricEra(eraId)) {
    const world = HISTORIC_ROSTERS[eraId!];
    if (!world) throw new Error(`Club Manager: the ${eraId} squads are not loaded yet (await ensureEraRosters first)`);
    return world;
  }
  /* Round 1600: the live world, or the curve 1 view while a daily dated before the age read deals. */
  return cmWorld();
}

const UPLIFTED_CACHE = new Map<string, Record<string, BakedPlayer[]>>();

/** The roster source for an era: its own bake if historic (with the era's
 *  rating uplift applied), else today's untouched. */
export function eraRosters(eraId: string | undefined, rev?: Revision): Record<string, BakedPlayer[]> {
  const raw = eraRostersRaw(eraId);
  if (!eraId || !isHistoricEra(eraId) || !ERA_RATING_UPLIFT[eraId]) return raw;
  const updated = revisionFor(eraId, rev);
  const key = updated ? eraId + ':' + updated : eraId;
  const hit = UPLIFTED_CACHE.get(key);
  if (hit) return hit;
  const out: Record<string, BakedPlayer[]> = {};
  /* Round 1600 (Proposal 4): with PAST_SEASONS_READ_AGE each man is read the way today's world is, in one order:
     the season's stretch first (the level), then the points for his age on that season's own top, at the file's
     age plus ERA_RATING_AGE_SHIFT (its files hold the 1 January age). The level rides as lv where they differ. */
  const world = { stretch: (r: number) => eraUpliftRating(eraId, r), top: eraTop(eraId), ageShift: ERA_RATING_AGE_SHIFT };
  for (const [club, list] of Object.entries(updated ? revisedSquads(raw, updated) : raw)) {
    out[club] = list.map(b => {
      const level = eraUpliftRating(eraId, b.r);
      if (!PAST_SEASONS_READ_AGE) return { ...b, r: level };
      const shown = readInWorld(b.r, b.a, world).rating;
      return shown === level ? { ...b, r: level } : { ...b, r: shown, lv: level };
    });
  }
  UPLIFTED_CACHE.set(key, out);
  return out;
}

// Recent worlds cover slot switches and season changes. A long career
// must not keep every projected roster it has ever visited in memory.
const RECENT_WORLDS = 8;
const WORLD_CACHE = new Map<string, Record<string, ProjectedPlayer[]>>();

/**
 * The whole football world, N years on from the baked roster year.
 *
 * yearsOn 0 is the identity: exactly the real August 2026 data, same names,
 * same ages, same ratings, same values, nothing touched. That is deliberate
 * and it is asserted in simEras, because it is the thing that guarantees a
 * default career in the current era plays exactly as it did before this round
 * and none of the eleven rounds of scoreline calibration moved.
 */
export function projectedWorld(yearsOn: number, worldSeed?: number): Record<string, ProjectedPlayer[]> {
  return projectedWorldFor('now', yearsOn, worldSeed);
}

/**
 * Round 146: the same projection, anchored on an era's own bake. A 2010 save
 * that runs deep ages the 2010 squads with the same curve the current era
 * uses, and its year zero is the real 2010 data untouched. The cache key
 * carries the era so the two worlds can never bleed into each other.
 */
export function projectedWorldFor(eraId: string, yearsOn: number, worldSeed?: number, rev?: Revision): Record<string, ProjectedPlayer[]> {
  const { y, trajectoryEra, seed, key } = worldKeyOf(eraId, yearsOn, worldSeed, rev);
  const hit = WORLD_CACHE.get(key);
  if (hit) {
    WORLD_CACHE.delete(key);
    WORLD_CACHE.set(key, hit);
    return hit;
  }
  const out: Record<string, ProjectedPlayer[]> = {};
  for (const [club, baked] of Object.entries(eraRosters(eraId, rev))) out[club] = projectClub(club, baked, y, seed, trajectoryEra);
  if (WORLD_CACHE.size >= RECENT_WORLDS) WORLD_CACHE.delete(WORLD_CACHE.keys().next().value!);
  WORLD_CACHE.set(key, out);
  return out;
}

function worldKeyOf(eraId: string, yearsOn: number, worldSeed?: number, rev?: Revision): { y: number; trajectoryEra: string; seed: number | undefined; key: string } {
  const y = Math.max(0, Math.round(yearsOn));
  const trajectoryEra = isHistoricEra(eraId) ? eraId : 'now';
  const seed = Number.isSafeInteger(worldSeed) && worldSeed! >= 0 && worldSeed! <= 4294967295
    && Number.isSafeInteger(y) && y > 0 ? worldSeed : undefined;
  const edition = revisionFor(trajectoryEra, rev) ? ':' + rev : '';
  const key = `${trajectoryEra}${edition}|${y}${seed === undefined ? '' : `|seed:${seed}`}`;
  /* Round 1600: today's world puts its tag first, so the curve 1 view keeps its own projections (cmWorldTag). */
  return { y, trajectoryEra, seed, key: trajectoryEra === 'now' ? `${cmWorldTag()}${key}` : key };
}

/* One club's projection. Every draw in it is keyed on the club (ageOne, generateFor) and nothing is shared
   between clubs, so projectedWorldFor is this, club by club, and projectedClubRoster below can take one club
   alone and get the same list. */
function projectClub(club: string, baked: BakedPlayer[], y: number, seed: number | undefined, trajectoryEra: string,
  model?: ProjectedPlayer[], replacementName?: ReplacementName): ProjectedPlayer[] {
  const scale = valueScaleFor(club, baked);
  /* Round 1600: dropOutChance's table was FITTED to the age column the bake shipped, each man's age on 1 January (its
     comment: "the ratio of one age band to the next IS the survival rate"). Today's world on curve 2 holds his age on
     1 August, a year more for 4,225 of 4,401 men, and the column refitted on it is the old table one year later
     (docs/audits/ROUND-1600-NOTES.md prints both), so it hands the table its age less one. The past seasons, whose
     files still hold the 1 January age, and the curve 1 view hand it the age as it is. retireChance and ageDriftBand
     are anchored on real ages and read the age as it is everywhere. */
  const dropShift = trajectoryEra === 'now' && cmWorldReadsAge() ? 1 : 0;
  /* Round 1600: the slot's anchor is the man's level, and a row that carries one keeps it. */
  let roster: ProjectedPlayer[] = model ?? baked.map((b: BakedPlayer & { nation?: string }) => ({
    ...(b.nation ? { nation: b.nation } : {}),
    n: b.n, p: b.p, a: b.a, v: b.v, r: b.r, anchor: levelOf(b), since: 0,
    ...(b.lv === undefined ? {} : { lv: b.lv }),
    ...(seed === undefined ? {} : { worldRosterKey: JSON.stringify([
      trajectoryEra, club, b.n, b.p, eraById(trajectoryEra).startYear - b.a, 0,
    ]) }),
  }));
  const target = roster.length;
  for (let year = 1; year <= y; year++) {
    const kept: ProjectedPlayer[] = [];
    const emptied: ProjectedPlayer[] = [];
    for (const pl of roster) {
      const next = ageOne(club, pl, year, scale, trajectoryEra, seed, dropShift);
      if (next) kept.push(next); else emptied.push(pl);
    }
    // Every slot that emptied gets filled the same summer. A real club does
    // not carry a hole in its squad for a decade, and "no club runs out of
    // players" is one of the things this round has to hold true twenty
    // seasons out.
    const used = model ? new Set([...model, ...roster].map(p => p.n)) : undefined;
    const keyEra = model || seed !== undefined ? trajectoryEra : undefined;
    emptied.forEach((slot, i) => kept.push(generateFor(club, slot, year, i, scale, keyEra, used, replacementName)));
    while (kept.length < target && emptied.length) {
      kept.push(generateFor(club, emptied[kept.length % emptied.length], year, kept.length + 50, scale, keyEra, used, replacementName));
    }
    // Value descending, which is the order the bake itself is in, because
    // buildSquad takes the top 26 off the front of this list and a career in
    // the current era has to get byte for byte the squad it always got.
    roster = kept.sort((a, b) => b.v - a.v || b.r - a.r || a.n.localeCompare(b.n));
  }
  return roster;
}

// The German opening squads live outside the original five-league roster cache.
// Keep the same development, retirement, attrition and replacement logic.
export function projectGermanSide(era: string, clubs: readonly string[], club: string, opening: ProjectedPlayer[],
  years: number, seed: number, reserved: ReadonlySet<string>): ProjectedPlayer[] {
  if (!years) return opening;
  const used = new Set<string>();
  const replacement: ReplacementName = (key, index) => {
    const name = historicalAcademyName(clubs, club, index % 16, 'german-filler|' + seed + '|' + key, used, reserved, ' (Generated)');
    used.add(name);
    return name;
  };
  return projectClub(club, opening, years, seed, era, opening, replacement);
}

// The historical French entrants have no roster in the opening bake.
// Keep their generated identities and trajectory tied to the same world
// seed, season and ownership keys as the rest of that career.
const simulatedSquads = new Map<string, ProjectedPlayer[]>();
export function frenchDivisionSquad(era: string, seed: number, clubs: readonly string[], club: string, years: number, expansion = false) {
  return divisionSquad(era, seed, clubs, club, years, expansion, 'france');
}

export function englishDivisionSquad(era: string, seed: number, clubs: readonly string[], club: string, years: number) {
  return divisionSquad(era, seed, clubs, club, years, false, 'england');
}

// Generated lower-division squads stay anchored to their opening tier even
// after promotion. Never re-roll a player's identity on a change of division.
export function projectLowerEnglishSide(seed: number, clubs: readonly string[], club: string, years: number, tier: 3 | 4 | 5, intake?: number) {
  // Keep a manager's edits out of the projection cache and other careers.
  return divisionSquad('era2020', seed, clubs, club, years, false, 'england', tier, intake).map(p => ({ ...p }));
}

export function italianDivisionSquad(seed: number, clubs: readonly string[], club: string, years: number,
  entrant: boolean, registrations: () => ProjectedPlayer[], intake?: number) {
  return divisionSquad('era2010', seed, clubs, club, years, entrant, 'italy', undefined, intake, registrations);
}

// A separate simulated academy pool. Nobody is borrowed from the first
// team or its transfer list. Each cohort ages together and leaves at 23.
// A full homegrown sheet avoids reserving overage or senior-player places.
export function italianDevelopmentSide(seed: number, club: string, years: number): ProjectedPlayer[] {
  const positions: Position[] = ['GK', 'RB', 'CB', 'CB', 'LB', 'CDM', 'CM', 'CAM', 'RW', 'LW', 'ST',
    'GK', 'GK', 'RB', 'CB', 'CB', 'LB', 'CDM', 'CM', 'CAM', 'RW', 'LW', 'ST'];
  const names = new Set<string>();
  return positions.map((p, slot) => {
    const a = 18 + (slot + years - 8) % 5;
    const born = 2010 + years - a;
    const since = Math.max(8, born + 18 - 2010);
    const id = JSON.stringify([club, seed, born, slot]);
    const group = ['first', 'second'];
    const n = historicalAcademyName(group, group[Math.floor(slot / 16)], slot % 16, id, names, names, ' (Simulated U23)');
    names.add(n);
    const r = rndInt(id + '|rating', 55, 64) + a - 18;
    return { n, p, a, r, g: true, nation: 'Italy', since, anchor: levelForShown('era2010', r, a),
      v: Math.max(0.2, Math.round(bakedValueForRating(r) * 10) / 10),
      worldRosterKey: JSON.stringify(['era2010', club, n, p, born, since]) };
  });
}

function divisionSquad(era: string, seed: number, clubs: readonly string[], club: string, years: number, expansion: boolean,
  country: 'england' | 'france' | 'italy', lowerTier?: 3 | 4 | 5, intake?: number,
  registrations?: () => ProjectedPlayer[]) {
  const pool = lowerTier ? country + lowerTier : country;
  const key = [pool, era, seed, club, years, intake ?? expansion].join('|');
  const cached = simulatedSquads.get(key);
  if (cached) return cached;
  const positions: Position[] = ['GK', 'RB', 'CB', 'CB', 'LB', 'CDM', 'CM', 'CAM', 'RW', 'LW', 'ST',
    'GK', 'GK', 'RB', 'CB', 'CB', 'LB', 'CDM', 'CM', 'CAM', 'RW', 'LW', 'ST', 'ST'];
  const source = [pool, era, seed, club].join('|');
  // Let neighbouring tiers overlap. Keep the existing Championship range.
  const floor = lowerTier ? 63 - (lowerTier - 2) * 4 : expansion ? 59 : 63;
  const level = rndInt(source, floor, floor + 6);
  const label = !intake ? '' : intake === 2022 ? ' NL' : ' NL' + String(intake).slice(-2);
  const suffix = lowerTier ? ' (Simulated' + label + ')'
    : country === 'england' ? ' (EFL)' : country === 'italy' ? ' (Simulated)' : expansion ? ' (Academy)' : ' (Sim)';
  const names = new Set<string>();
  const nameFor = (token: string, slot: number) => {
    // Full names feed squad exclusion, player identity and scorer selection.
    const name = historicalAcademyName(clubs, club, slot % 16, source + '|' + token, names, names, suffix);
    names.add(name);
    // New Prima clubs use a separate set of names. An initial keeps them
    // distinct from established Serie B players without reseeding those
    // squads and changing the opening season's budgets or results.
    if (country === 'italy' && intake === 2012) {
      const initial = String.fromCharCode(65 + hash32(source + '|' + token) % 26);
      return name.replace(' ', ' ' + initial + '. ');
    }
    // Two initials put the 2014 entrants in their own namespace. Keep the
    // old name pools, ages, IDs and caches intact when loading an older year.
    if (country === 'italy' && intake === 2014) {
      const code = hash32(source + '|' + token);
      const initials = String.fromCharCode(65 + code % 26) + '.' + String.fromCharCode(65 + (code >>> 8) % 26) + '.';
      return name.replace(' ', ' ' + initials + ' ');
    }
    // A second given name keeps the new six-club intake distinct from
    // prior players without moving anyone in the earlier name sequences.
    if (country === 'italy' && intake === 2015) {
      const middle = ['Carlo', 'Luca', 'Paolo', 'Andrea', 'Mario', 'Marco', 'Giovanni', 'Pietro']
        .filter(n => !name.startsWith(n + ' '));
      return name.replace(' ', ' ' + middle[hash32(source + '|' + token) % middle.length] + ' ');
    }
    if (country === 'italy' && intake === 2016) {
      const middle = ['Fabio', 'Valerio', 'Antonio', 'Dario', 'Stefano', 'Claudio', 'Piero', 'Lorenzo']
        .filter(n => !name.startsWith(n + ' '));
      return name.replace(' ', ' ' + middle[hash32(source + '|' + token) % middle.length] + ' ');
    }
    if (country === 'italy' && intake === 2017) {
      const middle = ['Alessio', 'Simone', 'Enrico', 'Domenico', 'Emilio', 'Nicolò', 'Mauro', 'Sergio']
        .filter(n => !name.startsWith(n + ' '));
      return name.replace(' ', ' ' + middle[hash32(source + '|' + token) % middle.length] + ' ');
    }
    if (country === 'italy' && intake === 2018) {
      const middle = ['Elia', 'Giacomo', 'Matteo', 'Alberto', 'Silvio', 'Federico', 'Vittorio', 'Cesare']
        .filter(n => !name.startsWith(n + ' '));
      return name.replace(' ', ' ' + middle[hash32(source + '|' + token) % middle.length] + ' ');
    }
    return name;
  };
  const opening = positions.map((p, index): ProjectedPlayer => {
    const id = source + '|' + index;
    const n = nameFor(id, index);
    const a = rndInt(id + '|age', index < 11 ? 22 : 18, index < 11 ? 31 : 27);
    const r = level + rndInt(id + '|rating', -3, 3) - (index < 11 ? 0 : 4);
    const anchor = levelForShown(era, r, a);
    const v = Math.max(0.2, Math.round(bakedValueForRating(eraBakeRating(era, anchor)) * 10) / 10);
    return { n, p, a, r, v, g: true, anchor, since: 0,
      worldRosterKey: JSON.stringify([era, club, n, p, eraById(era).startYear - a, 0]) };
  });
  // An Italian side may have fewer than 24 known registrations after
  // returning loans. Keep those identities and fill only the vacant roles.
  if (registrations) {
    const held = registrations();
    for (const p of held) {
      const index = opening.findIndex(slot => slot.g && slot.p === p.p);
      if (index === -1) opening.push(p);
      else opening[index] = p;
    }
  }
  const rows = projectClub(club, opening, years, seed, era, opening, nameFor);
  if (simulatedSquads.size >= 144) simulatedSquads.delete(simulatedSquads.keys().next().value!);
  simulatedSquads.set(key, rows);
  return rows;
}

const ASIAN_MODEL_CLUBS = [
  { ...K_LEAGUE_2026, clubs: K_LEAGUE_2026.clubs.map(club => club.name) }, J1_LEAGUE_2026, CSL_LEAGUE_2026,
];
const ASIAN_POSITIONS: Position[] = ['GK', 'RB', 'CB', 'CB', 'LB', 'CDM', 'CM', 'CAM', 'RW', 'ST', 'LW',
  'GK', 'CB', 'LB', 'RB', 'CM', 'CDM', 'CAM', 'RW', 'LW', 'ST'];
const ASIAN_OPENINGS = new Map<string, Map<string, ProjectedPlayer[]>>();
const ASIAN_PROJECTIONS = new Map<string, ProjectedPlayer[]>();

export function asianSquadRoster(club: string, years: number, worldSeed?: number): ProjectedPlayer[] {
  const view = cmWorldTag();
  let clubs = ASIAN_OPENINGS.get(view);
  if (!clubs) {
    clubs = new Map();
    ASIAN_OPENINGS.set(view, clubs);
    for (const league of ASIAN_MODEL_CLUBS) {
      const used = new Set<string>();
      for (const name of league.clubs) {
        const level = rndInt(`asian-opening|${name}`, 62, 71);
        clubs.set(name, ASIAN_POSITIONS.map((position, index) => {
          const seed = `asian-opening|${name}|${index}`;
          const player = asianPlayerName(seed, league.country, name, used);
          used.add(player);
          const age = rndInt(`${seed}|age`, index < 11 ? 22 : 18, index < 11 ? 33 : 29);
          const rating = level + rndInt(`${seed}|rating`, -3, 3) - (index < 11 ? 0 : 5);
          const value = league.id === CSL_LEAGUE_2026.id
            ? Math.max(0.2, bakedValueForRating(levelForShown('now', rating, age)))
            : rawCurveValue(rating, age);
          return { n: player, p: position, a: age, r: rating, v: Math.round(value * 10) / 10,
            g: true, anchor: rating, nation: league.country, since: 0,
            worldRosterKey: JSON.stringify(['now', name, player, position, CM_BASE_YEAR - age, 0]) };
        }));
      }
    }
  }
  const opening = clubs.get(club);
  if (!opening || years <= 0) return opening ?? [];
  const key = `${view}${club}|${years}|${worldSeed}`;
  let roster = ASIAN_PROJECTIONS.get(key);
  if (!roster) {
    roster = projectClub(club, opening, years, worldSeed, 'now', opening);
    ASIAN_PROJECTIONS.set(key, roster);
  }
  return roster;
}

/** The projected roster for one club, or an empty list if it is not in the data. */
export function projectedRoster(club: string, yearsOn: number, eraId: string = 'now', worldSeed?: number, rev?: Revision): ProjectedPlayer[] {
  return projectedWorldFor(eraId, yearsOn, worldSeed, rev)[club] ?? [];
}

function projectionIdentity(player: ProjectedPlayer, yearsOn: number): string {
  return JSON.stringify([player.n, player.p, yearsOn - player.a, player.since]);
}

export interface ProjectedRatingForecast {
  from: number;
  to: number;
  value: number;
  phase: number;
}

export function projectedRatingAt(forecast: ProjectedRatingForecast, progress: number): number {
  const delta = forecast.to - forecast.from;
  return forecast.from + Math.sign(delta) * Math.floor(Math.abs(delta) * clamp(progress, 0, 1) + forecast.phase);
}

export function projectedRatingValue(forecast: ProjectedRatingForecast, rating: number): number {
  return rating === forecast.from ? forecast.value : Math.max(0.2, Math.round(forecast.value * 1.2 ** (rating - forecast.from) * 10) / 10);
}

const SEASON_FORECASTS = new WeakMap<ProjectedPlayer[], { next: ProjectedPlayer[]; byPlayer: Map<ProjectedPlayer, ProjectedRatingForecast> }>();

/** Spend the next projected rating change across this season while keeping today's squad and ages. */
export function projectedRosterAtProgress(
  club: string, yearsOn: number, eraId: string, worldSeed: number | undefined, progress: number, includeForecast = false, asianModel = false,
  rev?: Revision,
): ProjectedPlayer[] {
  const opening = asianModel ? asianSquadRoster(club, yearsOn, worldSeed) : projectedRoster(club, yearsOn, eraId, worldSeed, rev);
  if (!Number.isFinite(progress) || progress <= 0 && !includeForecast || !opening.length) return opening;
  const next = asianModel ? asianSquadRoster(club, yearsOn + 1, worldSeed) : projectedRoster(club, yearsOn + 1, eraId, worldSeed, rev);
  let schedule = SEASON_FORECASTS.get(opening);
  if (schedule?.next !== next) {
    const counts = new Map<string, number>();
    for (const p of opening) {
      const id = projectionIdentity(p, yearsOn);
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    const survivors = new Map<string, ProjectedPlayer | null>();
    for (const p of next) {
      const id = projectionIdentity(p, yearsOn + 1);
      survivors.set(id, survivors.has(id) ? null : p);
    }
    const byPlayer = new Map<ProjectedPlayer, ProjectedRatingForecast>();
    for (const p of opening) {
      const id = projectionIdentity(p, yearsOn);
      const survivor = survivors.get(id);
      if (counts.get(id) !== 1) continue;
      const phase = rnd(`world-rating|${eraId}|${worldSeed ?? 'legacy'}|${yearsOn}|${club}|${id}`);
      byPlayer.set(p, { from: p.r, to: survivor?.r ?? p.r, value: p.v, phase });
    }
    schedule = { next, byPlayer };
    SEASON_FORECASTS.set(opening, schedule);
  }
  const fraction = Math.min(1, progress);
  return opening.map(p => {
    const forecast = schedule.byPlayer.get(p);
    if (!forecast) return p;
    const rating = projectedRatingAt(forecast, fraction);
    if (rating === p.r && !includeForecast) return p;
    const potential = p.potential === undefined ? undefined : Math.max(rating, p.potential);
    return { ...p, r: rating, v: projectedRatingValue(forecast, rating), ratingForecast: forecast,
      ...(potential === undefined ? {} : { potential }) };
  });
}

/** Best XI average of a projected roster. Null when there is no data at all. */
export function projectedXIAvg(club: string, yearsOn: number, eraId: string = 'now', worldSeed?: number, rev?: Revision): number | null {
  return bestElevenAvg(projectedRoster(club, yearsOn, eraId, worldSeed, rev));
}

/* Release AZ fix pass 3 (the lead's ruling of 2026-10-12): the manager's own club reads the base's projection,
   with no seed, while every other read of a seeded career is its seeded world. Building the whole unseeded world
   each season for that one club cost up to a second at a rollover (954 ms at fifteen years on, on a runner), so
   this takes the one club alone when that world is not already built. projectClub is the world's own per club
   step, so the list is the one projectedRoster gives (src/lib/clubManagerOwnClubLevel.test.ts holds the two). */
const CLUB_CACHE = new Map<string, ProjectedPlayer[]>();
export function projectedClubRoster(club: string, yearsOn: number, eraId: string = 'now', rev?: Revision): ProjectedPlayer[] {
  const { y, trajectoryEra, seed, key } = worldKeyOf(eraId, yearsOn, undefined, rev);
  const world = WORLD_CACHE.get(key);
  if (world) return world[club] ?? [];
  let roster = CLUB_CACHE.get(`${key}|${club}`);
  if (!roster) {
    const baked = eraRosters(eraId, rev)[club];
    roster = baked ? projectClub(club, baked, y, seed, trajectoryEra) : [];
    CLUB_CACHE.set(`${key}|${club}`, roster);
  }
  return roster;
}

/** projectedXIAvg of one club, through projectedClubRoster. */
export function projectedClubXIAvg(club: string, yearsOn: number, eraId: string = 'now', rev?: Revision): number | null {
  return bestElevenAvg(projectedClubRoster(club, yearsOn, eraId, rev));
}

export function bestElevenAvg(roster: readonly ProjectedPlayer[]): number | null {
  if (!roster.length) return null;
  const rs = roster.map(p => p.r).sort((a, b) => b - a).slice(0, 11);
  while (rs.length < 11) rs.push(60);
  return Math.round((rs.reduce((s, r) => s + r, 0) / 11) * 10) / 10;
}

/**
 * How much of the projected world is still real people, as a share of players
 * from 0 to 1. This is what the era picker prints, so the number a player
 * reads is measured off the actual projection rather than written by hand.
 */
export function realNameShare(yearsOn: number): number {
  const world = projectedWorld(yearsOn);
  let real = 0;
  let all = 0;
  for (const roster of Object.values(world)) {
    for (const p of roster) { all += 1; if (!p.g) real += 1; }
  }
  return all ? real / all : 0;
}

/**
 * The same measurement, but only over the eleven best players at each club:
 * the people you actually put on a teamsheet or line up against. It runs
 * higher than the squad wide number because attrition eats fringe players
 * first, and it is the honest answer to "how much of this will I recognise",
 * which is the question somebody picking an era is really asking. Both numbers
 * go on the picker so neither one is doing any spinning.
 */
export function realStarterShare(yearsOn: number): number {
  const world = projectedWorld(yearsOn);
  let real = 0;
  let all = 0;
  for (const roster of Object.values(world)) {
    const xi = [...roster].sort((a, b) => b.r - a.r).slice(0, 11);
    for (const p of xi) { all += 1; if (!p.g) real += 1; }
  }
  return all ? real / all : 0;
}

/* ================================================================== */
/* Eras                                                               */
/* ================================================================== */

export interface CMEra {
  id: string;
  /** "2026-27". */
  label: string;
  /** Calendar year season one runs in. */
  startYear: number;
  emoji: string;
  /** The short pitch. */
  blurb: string;
  /** What is real here and what is not, in plain words. Always shown. */
  honesty: string;
}

/**
 * Every era this game can honestly offer, and no others.
 *
 * Round 139, and this list got shorter on the owner's direct instruction
 * (2026-08-16): "u could take control of diffrent teams in diffrent eras
 * meaning current or the pass. Not the future since we dont know the future.
 * So please remove that." So the plus5, plus10 and plus15 future starts that
 * Round 132 offered are gone. He is right about what they were: a projection
 * dressed up as a start date. The projection ENGINE below survives in full,
 * because it has a legitimate job this list never changed: a save that starts
 * today and runs deep still needs the world to age, retire and refill around
 * it, season by season, inside the sim.
 *
 * The PAST is the part he actually wants, and Round 146 delivered phase one
 * (2026-08-17, his words that morning: "U should have diffrent era like u can
 * be the manager for clubs in 2010 and 2000 and so on with all correct
 * lineups and everything like that and values and just everything"). The
 * 2010-11 era below is real year-2010 Transfermarkt rows for all forty clubs
 * of that season's Premier League and La Liga, with the famous summer 2010
 * moves corrected against the table's own year-2011 rows. More eras follow
 * the same recipe (scripts/bakeEra2010.mjs); the table reaches back to 2004,
 * so a 2005 era is buildable and an exact 2000 era is NOT, and we say that
 * rather than invent one.
 */
/* Round 832: an era's player count is read off its own bake, which now
   arrives with the era, so the honesty line asks for it when it is shown (the
   team step, after the era has loaded) and says it without the number on any
   path that reads it earlier. */
function eraPlayersPhrase(eraId: string): string {
  const n = ERA_PLAYERS[eraId];
  return n === undefined ? 'Real players' : `${n} real players`;
}

const ERA_HONESTY = {
  now: () => 'Real data: every real player has his real name, age and value as of August 2026. Thin squads are padded with made up youth players and say so.',
  era2020: () => `Real data. ${eraPlayersPhrase('era2020')} with their real 2020 ages and values, all 98 clubs of the 2020-21 Premier League, La Liga, Serie A, Bundesliga and Ligue 1, a season played mostly in empty stadiums. Spain, Italy, Germany and France let a side make five changes in three stoppages that year while the Premier League stayed at three, and the matches here follow the same rule. Summer 2020 moves are made where a dated record shows them and the next season's data agrees. A man who left for a club the data can't confirm is left out rather than guessed, and a mover no record covered still sits at his old club. Thin squads are padded with made up youth players and say so.`,
  era2015: () => `Real data. ${eraPlayersPhrase('era2015')} with their real 2015 ages and values, all 98 clubs of the 2015-16 Premier League, La Liga, Serie A, Bundesliga and Ligue 1. Thin squads are padded with made up youth players and say so.`,
  era2010: () => `Real data. ${eraPlayersPhrase('era2010')} in the original data for all 98 clubs of the 2010-11 Premier League, La Liga, Serie A, Bundesliga and Ligue 1. Some prices are estimates. Check the squad before you pick a club. Youth players fill gaps.`,
  era2005: () => `Real data. ${eraPlayersPhrase('era2005')} in the original data for all 98 clubs of the 2005-06 Premier League, La Liga, Serie A, Bundesliga and Ligue 1. New 2005 starts correct three transfers and add nine defenders, seven with estimated values. Youth players fill gaps.`,
};

export const CM_ERAS: CMEra[] = CM_ERA_CARDS.map(card => ({
  ...card,
  get honesty() { return ERA_HONESTY[card.id](); },
}));

export function eraById(id: string | undefined): CMEra {
  return CM_ERAS.find(e => e.id === id) ?? CM_ERAS[0];
}

/** The era a start year belongs to, for a save that only stored the year. */
export function eraForYear(year: number): CMEra {
  return CM_ERAS.find(e => e.startYear === year) ?? CM_ERAS[0];
}

/**
 * The honest one liner for an era tile, with the REAL measured share of real
 * players in it rather than a guess. Recomputed from the projection, so if the
 * curve is ever retuned the copy retunes itself.
 */
/* Round 832: the tile used to say every player is real, which a squad padded
   with made up youth is not. Kept short: the tile line has to fit one line on
   a phone, and the honesty line one tap on says it in full. */
export function eraRealShareLabel(era: CMEra): string {
  // A historic era's year zero is its own bake: real by construction, like
  // today's, with the thin squads padded. The projection share math only
  // describes futures.
  if (era.startYear <= CM_BASE_YEAR) return REAL_WITH_PADDING;
  const pct = Math.round(realStarterShare(era.startYear - CM_BASE_YEAR) * 100);
  if (pct >= 100) return REAL_WITH_PADDING;
  if (pct <= 2) return 'Real clubs, made up players';
  return `${pct}% of first team players are real`;
}

/** The long version, both measurements, for the picker footnote. */
export function eraHonestyLine(era: CMEra): string {
  const yearsOn = era.startYear - CM_BASE_YEAR;
  if (yearsOn <= 0) return era.honesty;
  const starters = Math.round(realStarterShare(yearsOn) * 100);
  const all = Math.round(realNameShare(yearsOn) * 100);
  return `${era.honesty} Measured right now: ${starters}% of first team players and ${all}% of all squad players are real footballers.`;
}

/** Sanity handle for the harness: the meta the clock is anchored on. */
export const CM_CLOCK_META = {
  baseYear: CM_BASE_YEAR,
  rosterAsOf: CM_ROSTER_META.asOf,
};
