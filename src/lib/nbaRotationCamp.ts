import { isFarewellSeason } from './careerRetirement';
import { keyedRng } from './keyedRng';
import type { NbaCareerPos } from './nbaMyCareer';
import type { UsCareerCore } from './usCareerSport';
import { summerCareerKey } from './usCareerSummer';
import { usCareerCampRating } from './usCareerDevelopment';

type Role = 'starter' | 'backup';
type Status = 'playing' | 'played' | 'simmed' | 'forfeit';
export type NbaCampSpot = 'top' | 'left-wing' | 'right-wing' | 'left-corner' | 'right-corner' | 'left-block' | 'right-block' | 'nail' | 'rim';
type Choice = { id: string; label: string; spot: NbaCampSpot };
interface Scene {
  id: string; readId: string; title: string; side: 'offense' | 'defense'; start: NbaCampSpot; cue: string; choices: Choice[];
}
interface Situation {
  title: string; side: Scene['side']; start: NbaCampSpot;
  // Each action becomes the best read under its own coverage.
  reads: { spot: NbaCampSpot; label: string; cue: string; feedback: string }[];
}

const court = {
  ballScreen: {
    title: 'Turn the corner', side: 'offense', start: 'top',
    reads: [
      { spot: 'rim', label: 'Attack the rim', cue: 'Your screen catches the guard. The big stays with the roller and nobody is between you and the hoop.', feedback: 'The roller took the big away and left a clear path to the rim.' },
      { spot: 'nail', label: 'Hit the short roll', cue: 'Both defenders trap you above the screen. Your screener slips free at the foul line with both corner defenders staying home.', feedback: 'The short pass takes both trapping defenders out of the play.' },
      { spot: 'right-corner', label: 'Skip to the corner', cue: 'The big meets you in the lane. The right corner defender comes all the way in to cover the roller.', feedback: 'Helping on the roller left the right corner shooter alone.' },
    ],
  },
  wing: {
    title: 'Lose your defender', side: 'offense', start: 'left-wing',
    reads: [
      { spot: 'rim', label: 'Cut backdoor', cue: 'The ball is at the top. Your defender jumps above you to deny the pass and the paint is empty.', feedback: 'The defender gave up the path behind them.' },
      { spot: 'left-corner', label: 'Drift to the corner', cue: 'Your guard drives left. Your defender sinks into the paint and the deep corner opens a clear passing lane.', feedback: 'Drifting behind the drive gave the guard an open outlet.' },
      { spot: 'top', label: 'Lift to the top', cue: 'The ball handler gets trapped near the baseline. The pass to the corner is covered, but the top of the arc is empty.', feedback: 'Lifting above the trap gave the ball handler a safe pass.' },
    ],
  },
  post: {
    title: 'Catch on the block', side: 'offense', start: 'right-block',
    reads: [
      { spot: 'rim', label: 'Turn to the rim', cue: 'You catch on the right block. A smaller defender is pinned on your outside hip and the rim is uncovered.', feedback: 'Turning inside kept the smaller defender behind you.' },
      { spot: 'left-wing', label: 'Find the weak wing', cue: 'The defender guarding the left wing doubles you in the post. The lane is crowded and that wing calls for the ball.', feedback: 'The double team left the weak wing free.' },
      { spot: 'top', label: 'Pass back up top', cue: 'A second defender traps your baseline side. The wing pass is denied, but your point guard steps clear above the lane.', feedback: 'Returning the ball above the trap kept the possession alive.' },
    ],
  },
  screen: {
    title: 'After your screen', side: 'offense', start: 'nail',
    reads: [
      { spot: 'rim', label: 'Roll hard', cue: 'Both defenders follow your guard to the wing. Nobody steps across the lane to pick you up.', feedback: 'The hard roll beat the two defenders following the ball.' },
      { spot: 'left-block', label: 'Seal the switch', cue: 'A small guard switches onto you and the big takes the ball handler. You have inside position on the left block.', feedback: 'The seal turned the switch into an inside mismatch.' },
      { spot: 'top', label: 'Pop above the key', cue: 'Your guard drives into the paint. Both bigs have sunk to the rim, with a clear return pass above the key.', feedback: 'Popping out gave the trapped drive a clean return pass.' },
    ],
  },
  perimeter: {
    title: 'Guard the perimeter', side: 'defense', start: 'top',
    reads: [
      { spot: 'right-wing', label: 'Chase over the screen', cue: 'A shooter comes around the screen toward the right wing. Your big is waiting deep and the shooter is gathering for three.', feedback: 'Following over the screen took away the pull-up three.' },
      { spot: 'nail', label: 'Meet the drive', cue: 'The ball handler rejects the screen and drives straight down the middle. The screener is covered and your big is pinned on the block.', feedback: 'Stepping into the middle closed the open driving lane.' },
      { spot: 'left-corner', label: 'Recover to the corner', cue: 'Your teammate has picked up the ball handler. Your assignment slips out to the left corner with a pass already on its way.', feedback: 'Recovering covered your assignment before the catch.' },
    ],
  },
  help: {
    title: 'Read the weak side', side: 'defense', start: 'left-wing',
    reads: [
      { spot: 'rim', label: 'Tag the roller', cue: 'Your big steps out to stop the ball. The roller is alone at the rim and a teammate rotates onto your shooter.', feedback: 'With the shooter covered, your tag stopped an open roll.' },
      { spot: 'left-corner', label: 'Stay with the shooter', cue: 'Your big contains the drive and the roller is covered. Your shooter slides to the left corner with nobody else nearby.', feedback: 'Staying home denied the only open kick-out.' },
      { spot: 'nail', label: 'Stop the cutter', cue: 'The ball stays on the far wing. A cutter flashes to the free-throw line behind your teammate, while the baseline is covered.', feedback: 'Picking up the cutter took away the open catch at the nail.' },
    ],
  },
  paint: {
    title: 'Protect the paint', side: 'defense', start: 'right-block',
    reads: [
      { spot: 'rim', label: 'Meet the driver', cue: 'The guard gets around the screen heading for the hoop. Your teammate has the roller and you are the last defender inside.', feedback: 'The driver had a clear layup until you met the ball.' },
      { spot: 'right-wing', label: 'Show at the wing', cue: 'An unguarded shooter lifts the ball on the right wing after a screen. A teammate calls out that the roller and rim are covered.', feedback: 'Showing at the ball challenged the open jumper.' },
      { spot: 'left-block', label: 'Body the roller', cue: 'Your guard recovers in front of the ball. The roller crosses to the left block for a lob and nobody else can reach them.', feedback: 'Getting a body between the roller and the hoop denied the lob.' },
    ],
  },
  rebound: {
    title: 'Finish the stop', side: 'defense', start: 'nail',
    reads: [
      { spot: 'right-block', label: 'Box out the big', cue: 'A shot goes up from the corner. Their center has inside position on the right and your teammates have the guards covered.', feedback: 'Making contact kept their center away from the rebound.' },
      { spot: 'left-wing', label: 'Track the long rebound', cue: 'The shot hits the back rim and flies to the left wing. Your big has already boxed out both players under the basket.', feedback: 'Following the long bounce kept the offense from getting another shot.' },
      { spot: 'top', label: 'Stop the leak-out', cue: 'Your teammate controls the rebound but loses the outlet pass. The opposing guard races past the top of the arc with nobody back.', feedback: 'Getting back took away the uncontested fast break.' },
    ],
  },
} satisfies Record<string, Situation>;

const jobs: Record<NbaCareerPos, (keyof typeof court)[]> = {
  PG: ['ballScreen', 'wing', 'perimeter', 'help'],
  SG: ['wing', 'ballScreen', 'perimeter', 'rebound'],
  SF: ['wing', 'post', 'help', 'perimeter'],
  PF: ['screen', 'post', 'help', 'rebound'],
  C: ['post', 'screen', 'paint', 'rebound'],
};

interface Comparison { incumbent: number; promotionRoll?: number }
export function ordinaryRotationRole(rating: number, role: Role, comparison: Comparison): Role {
  const gap = rating - comparison.incumbent;
  if (role === 'starter') return gap < -5 ? 'backup' : 'starter';
  const chance = Math.max(0.05, Math.min(0.9, 0.1 + gap * 0.07));
  return gap >= -1 || comparison.promotionRoll !== undefined && comparison.promotionRoll < chance ? 'starter' : 'backup';
}
export function applyRotationRole(c: { role?: Role; morale: number }, before: Role, after: Role): void {
  c.role = after;
  if (after === before) return;
  c.morale = after === 'starter' ? Math.min(100, c.morale + 10) : Math.max(20, c.morale - 10);
}
export function drawRotationComparison(rating: number, role: Role, quality: number, rng: () => number): Comparison {
  const incumbent = drawNbaCampIncumbent(quality, rng);
  return role === 'backup' && rating < incumbent - 1 ? { incumbent, promotionRoll: rng() } : { incumbent };
}
export function drawNbaCampIncumbent(quality: number, rng: () => number): number {
  return Math.round(quality - 7 + rng() * 8);
}

export interface NbaRotationCamp extends Comparison {
  v: 1; key: string; year: number; team: string; position: NbaCareerPos; quality: number; rating: number;
  roleBefore: Role; picks: string[]; status: Status; applied?: true;
}
type Career = UsCareerCore & { rotationCamp?: NbaRotationCamp };
export interface NbaRotationCampView {
  index: number; total: 4; correct: number; position: NbaCareerPos; incumbent: number; rating: number; close: boolean;
  status: Status; roleBefore: Role; ordinaryRole: Role; roleAfter: Role | null; scene: Scene | null;
  history: { title: string; choice: string; correct: boolean; feedback: string }[];
}

const position = (p: string): p is NbaCareerPos => Object.prototype.hasOwnProperty.call(jobs, p);
const ratingInRange = (n: number) => Number.isInteger(n) && n >= 0 && n <= 100;

function campView(camp?: NbaRotationCamp): NbaRotationCampView | null {
  if (!camp || camp.v !== 1 || typeof camp.key !== 'string' || !camp.key || typeof camp.team !== 'string' || !camp.team ||
    !Number.isInteger(camp.year) || !position(camp.position) || !ratingInRange(camp.rating) || !ratingInRange(camp.quality) ||
    !Number.isInteger(camp.incumbent) || camp.incumbent < camp.quality - 7 || camp.incumbent > camp.quality + 1 ||
    (camp.roleBefore !== 'starter' && camp.roleBefore !== 'backup') || !Array.isArray(camp.picks) || camp.picks.length > 4 ||
    (camp.applied !== undefined && (camp.applied !== true || camp.status === 'playing'))) return null;
  const n = camp.picks.length;
  if (!(camp.status === 'playing' && n < 4 || camp.status === 'played' && n === 4 ||
    camp.status === 'simmed' && n === 0 || camp.status === 'forfeit' && n > 0 && n < 4)) return null;
  const needsRoll = camp.roleBefore === 'backup' && camp.rating < camp.incumbent - 1;
  if (needsRoll ? !(typeof camp.promotionRoll === 'number' && camp.promotionRoll >= 0 && camp.promotionRoll < 1) : camp.promotionRoll !== undefined) return null;

  const rng = keyedRng(JSON.stringify(['nba-camp-v1', camp.key, camp.team, camp.year, camp.position, camp.incumbent]));
  const deck = [...jobs[camp.position]];
  for (let i = deck.length - 1; i > 0; i--) {
    const dest = Math.floor(rng() * (i + 1));
    [deck[i], deck[dest]] = [deck[dest], deck[i]];
  }
  const history: NbaRotationCampView['history'] = [];
  let scene: Scene | null = null;
  for (const [index, id] of deck.entries()) {
    const situation = court[id];
    const variant = Math.floor(rng() * situation.reads.length);
    const read = situation.reads[variant];
    if (index < n) {
      const selected = situation.reads.find(item => item.spot === camp.picks[index]);
      if (!selected) return null;
      history.push({ title: situation.title, choice: selected.label, correct: selected === read, feedback: read.feedback });
    } else if (index === n && camp.status === 'playing') {
      scene = { id, readId: `${id}/${variant}`, title: situation.title, side: situation.side, start: situation.start, cue: read.cue,
        choices: situation.reads.map(item => ({ id: item.spot, label: item.label, spot: item.spot })) };
    }
  }
  const ordinaryRole = ordinaryRotationRole(camp.rating, camp.roleBefore, camp);
  const correct = history.filter(h => h.correct).length;
  const close = Math.abs(camp.rating - camp.incumbent) <= 4;
  let roleAfter: Role | null = ordinaryRole;
  if (camp.status === 'playing') roleAfter = null;
  else if (camp.status !== 'simmed' && close && correct !== 2) roleAfter = correct >= 3 ? 'starter' : 'backup';
  return { index: n, total: 4, correct, position: camp.position, incumbent: camp.incumbent, rating: camp.rating, close,
    status: camp.status, roleBefore: camp.roleBefore, ordinaryRole, roleAfter, scene, history };
}

function sameCamp(c: Career, quality: number, camp: NbaRotationCamp): boolean {
  return camp.year === c.year && camp.team === c.team && camp.key === summerCareerKey(c) &&
    camp.position === c.pos && camp.rating === usCareerCampRating(c, 'nba') && camp.quality === quality;
}

function inSeason(c: Career): boolean {
  return (!c.eraId || c.eraId === 'now') && !c.retired && !isFarewellSeason(c.retirement, c.year) &&
    c.contractYears > 0 && !(c.suspendedSeasons && c.suspendedSeasons > 0) && !c.seasons.some(s => s.year === c.year);
}
function view(c: Career, quality: number): NbaRotationCampView | null {
  const camp = c.rotationCamp;
  if (!camp || !inSeason(c) || !sameCamp(c, quality, camp)) return null;
  const result = campView(camp);
  return result && (c.role ?? 'starter') === (camp.applied ? result.roleAfter : result.roleBefore) ? result : null;
}
function available(c: Career, quality: number): boolean {
  const rating = usCareerCampRating(c, 'nba');
  return c.rotationCamp === undefined && inSeason(c) && position(c.pos) && ratingInRange(quality) && ratingInRange(rating) &&
    rating >= quality - 11 && rating <= quality + 5;
}
function open(c: Career, quality: number, rng: () => number): boolean {
  if (!available(c, quality) || !position(c.pos)) return false;
  const roleBefore = c.role ?? 'starter';
  const rating = usCareerCampRating(c, 'nba');
  c.rotationCamp = { v: 1, key: summerCareerKey(c), year: c.year, team: c.team, position: c.pos, quality,
    rating, roleBefore, ...drawRotationComparison(rating, roleBefore, quality, rng), picks: [], status: 'playing' };
  return true;
}
function choose(c: Career, quality: number, index: number, choiceId: string): boolean {
  const v = view(c, quality);
  if (!c.rotationCamp || !v?.scene || v.index !== index || !v.scene.choices.some(x => x.id === choiceId)) return false;
  c.rotationCamp.picks.push(choiceId);
  if (c.rotationCamp.picks.length === 4) c.rotationCamp.status = 'played';
  return true;
}
function finish(c: Career, quality: number): boolean {
  const v = view(c, quality);
  if (!c.rotationCamp || v?.status !== 'playing') return false;
  c.rotationCamp.status = v.index === 0 ? 'simmed' : 'forfeit';
  return true;
}
export const NBA_ROTATION_CAMP = { available, held: (c: Career) => c.rotationCamp !== undefined, view, open, choose, finish };

export function applyNbaRotationCamp(c: Career, quality: number): NbaRotationCampView | null {
  const camp = c.rotationCamp;
  if (!camp) return null;
  if (camp.status === 'playing') finish(c, quality);
  const v = view(c, quality);
  if (!v?.roleAfter) return null;
  if (!camp.applied) {
    applyRotationRole(c, v.roleBefore, v.roleAfter);
    camp.applied = true;
  }
  return v;
}

export function takeNbaRotationCampReceipt(c: Career, quality: number): NbaRotationCamp | undefined {
  const camp = c.rotationCamp;
  if (!camp?.applied || !view(c, quality)) return;
  delete c.rotationCamp;
  return camp;
}
export function readNbaRotationCampReceipt(line: { year: number; team: string; rotationCamp?: unknown }): NbaRotationCampView | null {
  const camp = line.rotationCamp as NbaRotationCamp | undefined;
  return camp?.applied === true && camp.year === line.year && camp.team === line.team ? campView(camp) : null;
}
