import { keyedRng } from './keyedRng';

export type RefScene = 'line' | 'area' | 'flag' | 'card' | 'restart' | 'keeper' | 'advantage' | 'hand' | 'rebound' | 'official' | 'return' | 'shield';
type Result = 'goal' | 'penalty' | 'dismissal' | 'restart' | 'play' | 'booking';
export interface Incident {
  scene: RefScene;
  minute: number;
  attacking: 0 | 1;
  title: string;
  detail: string;
  law: string;
  explanation: string;
  hint: string;
  options: { label: string; effect: Result }[];
  correct: number;
  // Offside distances from the goal line, in metres. A lower number is closer.
  offside?: { runner: number; defender: number; ball: number };
}
export function shuffleRef<T>(items: T[], rng: () => number): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[j], result[i]] = [result[i], result[j]];
  }
  return result;
}
type Choice = [string, Result];
const goal: Choice = ['Award goal', 'goal'];
const play: Choice = ['Play on', 'play'];
const pen: Choice = ['Penalty kick', 'penalty'];
const fk: Choice = ['Direct free kick', 'restart'];
const indirect: Choice = ['Indirect free kick', 'restart'];
const corner: Choice = ['Corner kick', 'restart'];
const goalKick: Choice = ['Goal kick', 'restart'];
const noCard: Choice = ['Free kick only', 'restart'];
const yellow: Choice = ['Free kick + yellow', 'booking'];
const red: Choice = ['Free kick + red', 'dismissal'];
const scenes: RefScene[] = ['flag', 'area', 'card', 'restart', 'line', 'keeper', 'advantage', 'hand'];
const advanced: RefScene[] = [...scenes, 'rebound', 'official', 'return', 'shield'];
export const CALLS_PER_GAME = 5;

/** The published facts, assistant's clue and decision are built together.
 * This models selected Laws of the Game scenarios under the 2025/26 rules.
 * Teams attack the goal on the right of each instructional diagram. */
export function incidentAt(seed: number, game: number, index: number, level: number): Incident {
  const rng = keyedRng('official-calls-v1|' + seed + '|' + game + '|' + index);
  const scene = shuffleRef(level > 0 ? advanced : scenes, keyedRng('official-deck-v1|' + seed + '|' + game))[index];
  const minute = [7, 24, 41, 59, 80][index] + Math.floor(rng() * 9);
  const attacking = (rng() < 0.5 ? 0 : 1) as 0 | 1;
  const pick = (n: number) => Math.floor(rng() * n);
  const call = (title: string, detail: string, law: string, explanation: string, hint: string,
    answer: Choice, ...other: Choice[]): Incident => {
    const options = shuffleRef([answer, ...other], rng);
    return { scene, minute, attacking, title, detail, law, explanation, hint, correct: options.indexOf(answer),
      options: options.map(([label, effect]) => ({ label, effect })) };
  };

  switch (scene) {
    case 'flag': {
      const defender = 11 + pick(9);
      const ball = defender + (rng() < 0.6 ? 3 : -2);
      const runner = Math.min(defender, ball) + [-1, 0, 1][pick(3)] * (level >= 2 ? 0.2 : 1);
      const beyond = runner < Math.min(defender, ball);
      const directThrow = level > 0 && pick(4) === 0;
      const offside = beyond && !directThrow;
      const event = call('The run in behind',
        `At the ${directThrow ? 'throw-in' : 'pass'}, the runner is ${runner} m from goal, the second-last opponent ${defender} m and the ball ${ball} m. The runner receives directly and scores.`,
        'Law 11', directThrow ? 'There is no offside offence when receiving the ball directly from a throw-in.'
          : beyond ? 'The runner was nearer the goal line than both the ball and the second-last opponent, then played the pass.'
          : 'A runner level with or behind either the ball or the second-last opponent is onside.',
        directThrow ? 'Check how the ball came into play.' : 'Compare the smallest distance with both the ball and the defender. Level is onside.',
        offside ? indirect : goal, offside ? goal : indirect, goalKick);
      return { ...event, offside: { runner, defender, ball } };
    }
    case 'area': {
      const which = pick(level > 0 ? 4 : 3);
      const inside = which !== 0;
      return call('Contact at the box', [
        'A defender carelessly trips a winger 40 cm outside the area. The winger lands inside it.',
        'A defender carelessly trips a winger. Contact is directly on the penalty-area line.',
        'The defender trips the winger carelessly, one metre inside the penalty area.',
        'A defender starts holding a winger outside the area. The hold continues two steps inside before the winger falls.',
      ][which] + ' The ball is in play.',
      'Laws 1 and 12', which === 3 ? 'Holding that continues inside the penalty area earns a penalty.'
        : inside ? 'The line belongs to the penalty area. A direct free kick offence there by a defender earns a penalty.'
        : 'The trip took place outside. Where the player landed does not move the restart.',
      'Locate the offence. Holding can continue across the line, while a trip happens at contact.',
      inside ? pen : fk, inside ? fk : pen, indirect);
    }
    case 'card': {
      const which = pick(3);
      const second = level > 0 && which === 1 && pick(2) === 1;
      const secondYellow: Choice = ['Second yellow + red', 'dismissal'];
      return call('The midfield challenge', [
        'A late, low trip is careless. No reckless speed, no promising attack and no previous fouls.',
        'A defender lunges for the ball and clips an ankle, recklessly disregarding the danger. There is no excessive force.',
        'A defender lunges with both feet and excessive force, endangering an opponent while challenging for the ball.',
      ][which] + (second ? ' The defender already has a yellow.' : ' The defender has no card.'),
      'Law 12', ['A careless challenge on its own needs a direct free kick only.',
        second ? 'Reckless play is a caution. Show a second yellow and then red.' : 'Reckless play warrants a caution.',
        'Endangering an opponent with excessive force in a challenge is serious foul play. Send the player off.'][which],
      'Separate careless, reckless and excessive force. Check the player’s card record.',
      second ? secondYellow : [noCard, yellow, red][which],
      ...[noCard, yellow, red].filter((_, i) => i !== which));
    }
    case 'restart': {
      const which = pick(4);
      const answer = [goalKick, corner, goal, goalKick][which];
      return call('Straight into the net', [
        'An attacking throw-in sails straight into the opponents’ goal. Nobody touches it.',
        'A defender takes a direct free kick from outside the box. It goes directly into the defender’s own goal.',
        'An attacker curls a corner straight into the opponents’ goal, untouched.',
        'An attacking indirect free kick goes straight into the opponents’ goal. Your arm was raised. Nobody else touches the ball.',
      ][which], ['Law 15', 'Law 13', 'Law 17', 'Law 13'][which], [
        'A goal cannot be scored directly from a throw-in. Restart with a goal kick.',
        'A free kick that goes directly into the kicker’s own goal gives the opponents a corner.',
        'A corner can score directly against the opposing team.',
        'An indirect free kick must touch another player before a goal can count. Restart with a goal kick.',
      ][which], 'Check whether this restart allows a direct goal and whose net the ball entered.',
      answer, ...[goalKick, corner, goal].filter(c => c !== answer));
    }
    case 'line': {
      const last = pick(2) ? 'goalkeeper' : 'striker';
      const over = pick(2) === 1;
      const central = pick(2) === 1;
      const cm = 1 + pick(level >= 2 ? 3 : 9);
      const answer = !over ? play : central ? goal : last === 'goalkeeper' ? corner : goalKick;
      return call('A matter of centimetres',
        `The ${last} touched it last. ${central ? 'Between the posts, below the bar' : 'Just outside the post'}, ${over ? 'the entire ball clears the goal line by' : 'the ball still overlaps the line by'} ${cm} cm.`,
        'Laws 9 and 10', !over ? 'Play continues until the entire ball crosses the line.'
          : central ? 'The whole ball crossed between the posts and under the crossbar.'
          : `The ball went wide off the ${last}. Restart with a ${answer[0].toLowerCase()}.`,
        'Check the whole ball, then the posts and the last touch.', answer, ...[play, goal, corner, goalKick].filter(c => c !== answer));
    }
    case 'keeper': {
      const which = pick(4);
      return call('The goalkeeper’s hands', [
        'Inside the penalty area the keeper picks up a ball deliberately kicked to them by a teammate. No attempted clearance.',
        'The keeper catches a teammate’s ordinary header in the penalty area. No trick or deliberate evasion.',
        'The keeper controls the ball in their hands for ten seconds before releasing. You counted down the last five visibly.',
        'Inside the penalty area the keeper catches a teammate’s throw-in directly.',
      ][which], 'Law 12', [
        'Handling a deliberate kick from a teammate here gives an indirect free kick.',
        'A normal header from a teammate may be caught inside the penalty area.',
        'Under the 2025–26 rules, controlling the ball with the hands for more than eight seconds gives a corner.',
        'The keeper cannot handle a throw-in received directly from a teammate. Give an indirect free kick.',
      ][which], 'Watch the source of the pass or your visible countdown. The handling limit is eight seconds.',
      [indirect, play, corner, indirect][which], ...[play, indirect, corner, pen].filter(c => c !== [indirect, play, corner, indirect][which]));
    }
    case 'advantage': {
      const which = pick(3);
      return call('You signalled advantage', [
        'After a careless midfield trip the ball immediately runs behind the fouled side’s teammates. They gain no advantage and lose it a second later.',
        'After a careless midfield trip the next attacker breaks clear, shoots unchallenged and sends it wide. The attack asks for the original free kick.',
        'After a careless midfield trip a teammate breaks clear and scores a legal goal.',
      ][which], 'Law 5', [
        'The expected advantage failed within a few seconds. Return to the original free kick.',
        'The advantage materialised. A missed shot does not give the attacker a second attempt.',
        'The advantage produced a goal. Let it stand.',
      ][which], 'Did a genuine advantage materialise before the attack ended?',
      [fk, goalKick, goal][which], ...[fk, goalKick, goal, play].filter(c => c !== [fk, goalKick, goal][which]));
    }
    case 'rebound': {
      const which = pick(3);
      const reset = which === 1;
      return call('The second touch', [
        'A forward is in an offside position when a teammate shoots. The ball rebounds off the post and the forward taps in.',
        'A forward is in an offside position at the pass. An unpressured defender has time to control the ball and deliberately plays a poor pass to that forward, who scores. It was not a save.',
        'A forward is in an offside position when a teammate shoots. A defender deliberately saves the shot on the line. The forward scores from the rebound.',
      ][which], 'Law 11', reset
        ? 'Deliberate play by an opponent who could control the ball resets the offside phase, even if the pass goes wrong.'
        : 'A rebound or deliberate save does not reset the offside phase. Playing the rebound is an offence here.',
      'Distinguish a deliberate play from a save or rebound.', reset ? goal : indirect, reset ? indirect : goal, goalKick);
    }
    case 'official': {
      const which = pick(3);
      const drop: Choice = ['Stop for a dropped ball', 'restart'];
      return call('The ball strikes you', [
        'A midfield pass glances off your foot and stays in play. The same side retains possession and no promising attack starts.',
        'A pass deflects off you near halfway and stays in play. The other team immediately wins possession because of the contact.',
        'The ball hits your leg near the centre circle. It stays in play and starts a promising attack as a direct result.',
      ][which], 'Law 9', which === 0
        ? 'A touch by an official alone does not stop play. There was no change of possession, promising attack or goal.'
        : 'Contact with a match official here caused a change of possession or started a promising attack. Restart with a dropped ball.',
      'Look at what changed after the contact.', which ? drop : play, which ? play : drop, indirect);
    }
    case 'return': {
      const which = pick(3);
      const retake: Choice = ['Retake the kick', 'penalty'];
      return call('The penalty rebound', [
        'A legal penalty strikes the post and returns directly to the kicker. No one else touches it. The kicker scores on the rebound.',
        'A legal penalty is saved by the goalkeeper. The kicker scores on the rebound during normal play.',
        'The goalkeeper runs well off the line before the penalty is kicked, with both feet far in front, then saves the shot. No one else infringes. Decide the restart.',
      ][which], 'Law 14', [
        'The kicker played the ball twice before any other player touched it. The post does not count as a player.',
        'The goalkeeper touched the ball, so the kicker may play it again in normal play.',
        'The goalkeeper prevented the goal after leaving the line early. Retake the penalty.',
      ][which], 'Look for a second player’s touch and check the keeper’s position at the kick.',
      [indirect, goal, retake][which], ...[indirect, goal, retake].filter(c => c !== [indirect, goal, retake][which]));
    }
    case 'shield': {
      const which = pick(3);
      return call('Blocking the run', [
        'Near halfway a defender steps across the path of an opponent to block the run. The ball is out of playing distance. There is no contact.',
        'Near halfway a defender moves across an opponent and impedes the run with physical contact. The ball is out of playing distance.',
        'A defender legally shields a ball within playing distance near halfway. The defender uses neither arms nor legs to hold off the opponent.',
      ][which], 'Law 12', [
        'Moving to impede an opponent without contact is an indirect free kick offence here.',
        'Impeding with contact is a direct free kick offence.',
        'A player may shield the ball within playing distance without holding an opponent.',
      ][which], 'Check playing distance, then look for contact.',
      [indirect, fk, play][which], ...[indirect, fk, play].filter(c => c !== [indirect, fk, play][which]));
    }
    case 'hand': {
      const which = pick(3);
      return call('An appeal for handball', [
        'Inside the area a defender deliberately moves a hand towards a cross and blocks it.',
        'The ball deflects onto a defender’s arm held tight to the body in a natural position. No movement towards the ball.',
        'The ball accidentally clips the striker’s own hand. The striker immediately scores in the opponents’ net.',
      ][which], 'Law 12', [
        'Deliberately handling the ball inside the defender’s own area gives a penalty.',
        'No deliberate contact or unnatural enlargement of the body. Keep playing.',
        'A player cannot score immediately after contact with their own hand or arm, even accidentally. Give the defending side a direct free kick.',
      ][which], 'Look for deliberate contact, an unnatural silhouette or an immediate goal by the player who handled.',
      [pen, play, fk][which], ...[pen, play, fk, goal].filter(c => c !== [pen, play, fk][which]));
    }
  }
}
