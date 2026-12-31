import type { World } from './engine';
import type { Discipline, Job, Triple } from './format';
import { keyedRng } from '../keyedRng';

// Keep the key stable across reloads. The first option here is the best
// response to the stated objective. The desk rotates it before presentation.
type Clip = [situation: string, best: string, alternative: string, reason: string];
const clips: Record<Discipline, Record<Job, Triple<Clip>>> = {
  cfb: {
    athlete: [
      ['Your receiver sees a corner in press coverage. How can he avoid a jam?', 'Use a release step and clear the hands', 'Turn upfield with his chest exposed', 'A release changes the target for the punch and protects the route timing.'],
      ['On a read option the unblocked end crashes hard toward the back. The edge is clear.', 'Keep it outside', 'Hand it to the back', 'The end has committed to the inside runner. The quarterback can take the space he left.'],
      ['Down two, eight seconds left, no timeouts. You are in field goal range on second down with the clock running. Everyone is set.', 'Spike it immediately', 'Take a knee', 'A legal spike stops the clock. A knee keeps it running.'],
    ],
    manager: [
      ['Your tackles keep losing long pass sets. How do you reduce time in the pocket?', 'Call quick slants and speed outs', 'Send both receivers on double moves', 'Short routes let the quarterback throw before the rush arrives.'],
      ['They blitz both inside linebackers and leave no defender behind them. Where is your hot route?', 'A quick crossing route inside', 'A deep post that needs time', 'Throw into the space the blitz vacated before the pressure gets home.'],
      ['Ahead by four, first down, 32 seconds left, running clock. They have no timeouts and you have a fresh 40-second clock.', 'Let the game clock run out', 'Call a timeout before the snap', 'The game ends before a snap is required.'],
    ],
  },
  cbb: {
    athlete: [
      ['You beat the closeout. The shot blocker is chasing on your left. Where do you protect the ball?', 'Finish on the right with your body between', 'Expose the ball on the left', 'The trailing defender has to reach across your body to get to a right-hand finish.'],
      ['Two defenders trap the ball screen. Your big is alone at the foul line with a passing lane.', 'Hit the short roll', 'Dribble to the corner', 'The short roll turns two defenders on the ball into a four-on-three behind them.'],
      ['You lead by one with 14 seconds left, a fresh shot clock and no pressure.', 'Protect the ball and wait for contact', 'Take a quick three', 'There is no need to give the other team another possession.'],
    ],
    manager: [
      ['A smaller guard switches onto your center and the weak side is clear.', 'Seal deep and feed the post', 'Move the center away from the rim', 'A deep catch exploits the size advantage before help arrives.'],
      ['The top defenders in a 2-3 zone are denying both wings. Where can your best passer pull the zone apart?', 'At the high post', 'Behind the point guard', 'A high-post catch forces the back line to choose between the ball and the baseline.'],
      ['Down three, 1.2 seconds left, frontcourt inbound. What shot can force overtime?', 'Screen a shooter free behind the arc', 'Lob to the rim for two', 'A catch and shoot three can tie it without needing a foul.'],
    ],
  },
  afl: {
    athlete: [
      ['A teammate runs past your shoulder. How do you release the ball legally by hand?', 'Punch it off the supporting palm', 'Toss it with both hands', 'A handball requires the ball to be struck with a clenched fist.'],
      ['A tall forward has front position under a high kick. You are behind with no clean path to mark.', 'Spoil the ball with a fist', 'Push the forward in the back', 'A clean spoil denies the mark without conceding a free kick.'],
      ['You mark within range just before the final siren. You need a goal.', 'Take the set shot on your line', 'Play on around the mark', 'The kick survives the siren, but playing on ends that opportunity.'],
    ],
    manager: [
      ['The opposition has three spare defenders on the near wing. Your far wing is unmarked.', 'Switch through the loose defender', 'Kick long down the crowded wing', 'A controlled switch forces the defence to cross the ground.'],
      ['Your ruck wins taps but their rover keeps taking the drop.', 'Change the tap target and block the exit', 'Repeat the same tap with no support', 'The tap only helps if your midfield can control the next possession.'],
      ['You lead late by two. A defender has marked in open space. What safely eats time?', 'Find an uncontested mark over 15 metres', 'Handball into traffic', 'Another legal mark lets the receiver settle before disposing of the ball.'],
    ],
  },
  nrl: {
    athlete: [
      ['Your support runner has moved ahead of the ball carrier. How can you legally receive the pass?', 'Drop behind the carrier first', 'Stay ahead and call for a flat ball', 'Support from depth gives the carrier a legal backwards passing lane.'],
      ['You have a two-on-one and the winger is unmarked. The last defender commits to your inside shoulder.', 'Pass before contact', 'Step inside into the tackler', 'Drawing the last defender frees the outside runner.'],
      ['Scores level near the posts in open play. What legal kick can put you one point ahead from 20 metres?', 'Drop goal', 'Place kick without a penalty', 'A drop goal from that range scores one in open play.'],
    ],
    manager: [
      ['Repeated slow play-the-balls are letting the line set. What should your pack rehearse?', 'Quick support and clean ruck exits', 'Standing passes with no runners', 'Early support gives the dummy half options before the defence resets.'],
      ['Their fullback joins the front line on the last tackle. There is grass behind the line near the posts.', 'Send a grubber with chasers', 'Run a lone forward into the middle', 'A low kick attacks the space behind the extra defender.'],
      ['Ahead late, deep in your half on tackle five. Which finish gives your defence more ground to work with?', 'A long kick and connected chase', 'Accept a handover at your own ten', 'Field position makes the opposition travel farther on its last possession.'],
    ],
  },
  f1: {
    athlete: [
      ['A slower car is just ahead on the out lap. You have time and a clear gap behind.', 'Build a safe gap before starting the lap', 'Start the lap on its gearbox', 'Clear air helps the front tyres grip through the first corners.'],
      ['Rear temperatures keep rising under power. How can you reduce wheelspin?', 'Short shift and squeeze the throttle', 'Stay in a low gear at full throttle', 'An earlier upshift reduces torque at the rear wheels.'],
      ['You lock the fronts at the same braking board with a full tank. What should change?', 'Brake earlier and release progressively', 'Brake later with more steering lock', 'A heavy car needs more stopping distance and turning also uses front grip.'],
    ],
    manager: [
      ['The final qualifying run needs 96 seconds to reach the timing line. The flag falls in 110 seconds.', 'Release now', 'Wait 25 seconds for a gap', 'Waiting leaves 85 seconds, too little to start the flying lap.'],
      ['The car ahead has worn tyres. Fresh rubber is two seconds faster immediately and your pit exit will be clear.', 'Pit first for the undercut', 'Wait until both cars pit together', 'One fast lap in clean air can erase the gap before the other car stops.'],
      ['Your cars are one second apart. Both need a normal three-second service in the same pit box. There is no emergency.', 'Stagger the stops by a lap', 'Stack them on the same lap', 'Separating the stops avoids holding the second car while the first is serviced.'],
    ],
  },
  nascar: {
    athlete: [
      ['Oil has made the upper groove slick. The lower lane is clean and clear.', 'Set up early for the lower lane', 'Run the upper groove at full pace', 'Staying on clean asphalt protects lateral grip.'],
      ['You need one more lap of fuel while running in a stable draft.', 'Lift early before corner entry', 'Accelerate hard until late braking', 'Coasting in the draft cuts fuel use while limiting time loss.'],
      ['The restart zone is ahead and the leader has yet to launch. How do you avoid jumping the start?', 'Hold position and match the launch', 'Accelerate past the leader early', 'Matching the leader keeps the field in order until the restart.'],
    ],
    manager: [
      ['Your spotter calls a wreck across the low lane and a clear top lane.', 'Call high and lift', 'Send the driver low', 'Slow the car before steering into the confirmed clear lane.'],
      ['There are 42 laps to go and your tank can only cover 36 at race pace. No caution is forecast.', 'Plan another fuel stop', 'Stay at full pace to the finish without stopping', 'The six-lap shortfall requires fuel or a verified saving plan.'],
      ['At the choose mark one lane has four extra cars and neither lane has a pace advantage.', 'Choose the shorter line', 'Join the back of the longer line', 'Equal pace makes the places gained before the restart valuable.'],
    ],
  },
  tennis: {
    athlete: [
      ['Your opponent stands far outside the singles line to cover the wide serve. Which target exploits the space?', 'Serve down the T', 'Serve farther wide', 'The center line is the longest reach from that return position.'],
      ['A heavy second serve keeps kicking above your shoulder. You can read the bounce early.', 'Step in and meet it on the rise', 'Wait at the same spot for the peak', 'Early contact keeps the ball below the uncomfortable strike height.'],
      ['You are stretched wide and need time to recover to the middle.', 'Send a high deep crosscourt ball', 'Try a flat short ball down the line', 'Height and the longer diagonal buy recovery time.'],
    ],
    manager: [
      ['Your player wins 80% of first-serve points and 30% of second-serve points but lands only one first serve in three.', 'Rehearse a higher-margin first serve', 'Add speed at the cost of accuracy', 'A reliable first delivery limits exposure to the weaker second serve.'],
      ['Video shows almost every break-point serve going to the body.', 'Practise a split step and compact block', 'Train a full windup from a fixed stance', 'A compact return makes room against a serve that jams the receiver.'],
      ['The opponent fades in rallies past eight shots. Your player is fresh.', 'Build depth and make them move', 'Demand a winner by ball two', 'Longer exchanges target the weakness seen in the scouting report.'],
    ],
  },
  golf: {
    athlete: [
      ['A creek starts at 255 yards. Your driver carries 245 and rolls 20. A shorter club finishes at 230.', 'Lay back with the shorter club', 'Hit driver straight at the creek', 'Total distance matters when the ball can roll into the hazard.'],
      ['A front bunker requires 155 yards of carry into a headwind. Your stock seven carries 155 in calm air.', 'Take enough club to clear the bunker', 'Use the same club and land it short', 'A headwind takes away carry. Leave room for that loss.'],
      ['Your putt breaks from left to right. Where should the initial line point?', 'Left of the hole', 'Right of the hole', 'The high side gives gravity room to turn the ball toward the cup.'],
    ],
    manager: [
      ['The fairway narrows to 12 yards at driver distance but stays 40 yards wide at 220. The aim is to find grass.', 'Choose the 220-yard landing area', 'Aim driver at the pinch point', 'The wider landing zone gives a normal miss more room.'],
      ['A tucked right flag has water two paces beyond it and plenty of green left.', 'Target the middle of the green', 'Aim at the water side of the pin', 'A center target keeps normal dispersion away from the penalty area.'],
      ['Your player leaves most downhill lag putts eight feet long. What should practice measure?', 'Distance control on slopes', 'Clubhead speed off the tee', 'Reducing the length of the second putt prevents three-putts.'],
    ],
  },
  athletics: {
    athlete: [
      ['A sprinter pops upright on the first stride and loses drive. What should the start rehearsal emphasize?', 'Push back and rise gradually', 'Stand tall as soon as the gun goes', 'A gradual rise preserves horizontal acceleration.'],
      ['Your 1500 m target is four minutes at even pace. What should the first 400 m take?', '64 seconds', '60 seconds', '240 seconds divided by 3.75 laps gives 64 seconds per lap.'],
      ['A long jumper is consistently two shoe lengths beyond the board at takeoff. The stride pattern is stable.', 'Move the starting mark back', 'Move the starting mark forward', 'Moving the approach back by the same distance brings takeoff onto the board.'],
    ],
    manager: [
      ['Your sprinter reacts well but loses ground in the first 20 metres. Which drill isolates the problem?', 'Timed block starts over 20 metres', 'Flying runs with a long build-up', 'Block starts test the acceleration phase instead of top speed.'],
      ['A runner repeatedly opens the 1500 m too fast and fades. What should you time in practice?', 'Even lap splits at target pace', 'Only the fastest first 100 metres', 'Lap feedback trains pace control and preserves a finish.'],
      ['The long jumper has two fouls and one qualifying attempt left. A safe mark should advance.', 'Allow a small margin behind the board', 'Aim past the takeoff line', 'A legal jump can qualify. A third foul cannot.'],
    ],
  },
  mma: {
    athlete: [
      ['An opponent rushes straight in with every exchange. The exit to your left is clear.', 'Jab and angle out', 'Retreat in a straight line to the fence', 'A lateral exit breaks the line of the rush and keeps space behind you.'],
      ['You are pinned to the fence in a clinch. Which move helps turn off it?', 'Win an underhook and turn', 'Give up both inside arms', 'Inside control provides leverage to change position.'],
      ['You are tiring after repeated failed takedowns. What conserves energy while you reset?', 'Rebuild distance and use the jab', 'Keep forcing shots from far away', 'A measured reset costs less than another unsupported shot.'],
    ],
    manager: [
      ['Your fighter starts slowly against opponents who pressure early. Which opening drill fits?', 'Rehearse the first exchange and exit', 'Skip the warmup and start cold', 'An opening sequence gives the fighter a ready response to early pressure.'],
      ['Your fighter takes opponents down but loses position reaching for submissions. What should come first?', 'Stabilize top position', 'Rush a submission before securing control', 'A stable base limits escapes when an attack starts.'],
      ['Your fighter is visibly exhausted between rounds. How do you simplify the plan?', 'Short combinations with resets', 'Demand continuous high-output flurries', 'Brief exchanges leave time to recover and reset the guard.'],
    ],
  },
};

export type FilmRead = { season: number; round: number; skill: number; answer: number };
export type FilmAction = FilmRead & { type: 'study' };

export function filmClip(w: World, skill: number) {
  const [situation, best, other, reason] = clips[w.sport][w.job][skill];
  const correct = Math.floor(2 * keyedRng([w.seed, w.job, w.sport, 'film', skill].join('|'))());
  return { situation, answers: correct ? [other, best] : [best, other], reason, correct };
}

export const mastered = (w: World, skill: number) =>
  !!w.film?.some(read => read.skill === skill && read.answer === filmClip(w, skill).correct);

const validChoice = (r: FilmRead) => [0, 1, 2].includes(r.skill) && [0, 1].includes(r.answer);

export function validFilm(w: World, length: number) {
  if (w.film === undefined) return true;
  if (!Array.isArray(w.film) || w.film.length > 6) return false;
  let previous = -1;
  const studied = new Set<number>();
  const passed = new Set<number>();
  return w.film.every(r => {
    if (!r || !validChoice(r) || !Number.isInteger(r.season) || r.season < 1 || r.season > w.season
      || !Number.isInteger(r.round) || r.round < 0 || r.round >= length || (r.season === w.season && r.round > w.events.length)
      || passed.has(r.skill)) return false;
    const date = (r.season - 1) * length + r.round;
    if (date <= previous) return false;
    previous = date;
    if (r.answer === filmClip(w, r.skill).correct) passed.add(r.skill);
    else if (studied.has(r.skill)) return false;
    studied.add(r.skill);
    return true;
  });
}

export function study(w: World, action: FilmAction): World {
  const { skill, answer, season, round } = action;
  if (!validChoice(action) || w.season !== season || w.events.length !== round
    || w.film?.some(r => r.season === season && r.round === round) || mastered(w, skill)) return w;
  const correct = answer === filmClip(w, skill).correct;
  const repeat = w.film?.some(r => r.skill === skill);
  if (repeat && !correct) return w;
  return { ...w, xp: w.xp + (correct && !repeat ? 20 : 0),
    film: [...w.film ?? [], { season, round, skill, answer }] };
}
