import type { World } from './engine';
import type { Discipline, SportFormat, Triple } from './format';

export type Path = 0 | 1 | 2;
export type StoryAction = { type: 'story'; season: number; round: number; chapter: number; path: Path };
export type Episode = Pick<StoryAction, 'season' | 'round' | 'path'>;
interface Script {
  title: string;
  athlete: string;
  manager: string;
  calls: Triple<string>;
  pressure: string;
}

const scripts: Record<Discipline, Script> = {
  cfb: {
    title: 'The silent count',
    athlete: 'At the walk-through, you miss a signal in the noise. Your position coach hands you the clicker and asks how to fix it.',
    manager: 'Two units are reading the same sideline signal differently. A road crowd will drown out any correction.',
    calls: ['Drill the first movement', 'Build a second set of signals', 'Rehearse under crowd noise'],
    pressure: 'A rival has the sideline tape. The old signals may be compromised.',
  },
  cbb: {
    title: 'Seven seconds left',
    athlete: 'Your coach stops a scrimmage with seven seconds on the clock. You get to design the last possession.',
    manager: 'Your closer keeps drawing two defenders. The staff wants a new end-of-game package before practice.',
    calls: ['Work on contact finishes', 'Find the weak-side cutter', 'Practice the clock reset'],
    pressure: 'A scout has spotted a switch that takes away your first option.',
  },
  afl: {
    title: 'Against the wind',
    athlete: 'Your kick stalls in a crosswind during training. The line coach asks you to lead the next drill.',
    manager: 'The forwards are waiting under high balls and getting beaten at the drop. Your assistants disagree on the fix.',
    calls: ['Drill low deliveries', 'Map the second contest', 'Rehearse a patient switch'],
    pressure: 'The opposition is stacking the side you used in training.',
  },
  nrl: {
    title: 'The fifth tackle',
    athlete: 'The captain wants one voice on the last tackle. You have a chance to change how the side finishes a set.',
    manager: 'Two playmakers are calling for the ball on the last. Your spine needs a clear plan.',
    calls: ['Repeat the short grubber', 'Read the fullback early', 'Set a safe exit call'],
    pressure: 'The chase is getting ahead of the kicker. A rushed call could waste the whole set.',
  },
  f1: {
    title: 'The missing tenth',
    athlete: 'Your engineer overlays two laps. You gain a tenth at turn one and give it all back on corner exit.',
    manager: 'The simulator and track data disagree on front grip. Both garages need a direction before the next run.',
    calls: ['Attack on fresh tyres', 'Run a degradation study', 'Test a different passing line'],
    pressure: 'A change in track temperature has shifted the balance toward the rear.',
  },
  nascar: {
    title: 'A lane opens',
    athlete: 'Your spotter has found a seam near the wall. A teammate wants to know if you will share the run.',
    manager: 'Both drivers want the preferred lane. Your crew chiefs need a plan that works when the rubber builds up.',
    calls: ['Practice the high line', 'Measure lift and coast', 'Drill two-wide launches'],
    pressure: 'A rival spotter has picked up the pattern on the radio.',
  },
  tennis: {
    title: 'The second serve',
    athlete: 'Your practice partner is stepping inside the baseline on every second serve. Your coach has one court booking left.',
    manager: 'Opposing coaches are moving their players forward on the return. The academy needs a counter.',
    calls: ['Add kick to the serve', 'Study return position', 'Rehearse the third ball'],
    pressure: 'The next scouting report shows an opponent who changes return position during the toss.',
  },
  golf: {
    title: 'The tucked pin',
    athlete: 'Your caddie circles a shelf on the yardage book. Missing it leaves a downhill putt across a ridge.',
    manager: 'Your player wants to attack a narrow shelf. You have a range session and the yardage book to work out the percentage play.',
    calls: ['Find a better tee angle', 'Dial in the carry number', 'Practice the downhill lag'],
    pressure: 'The greens are running faster and the ball is releasing past the shelf.',
  },
  athletics: {
    title: 'The call room',
    athlete: 'A delayed call leaves you cold after warming up. Your coach asks you to set a new routine.',
    manager: 'A delay between warm-up and competition has thrown off the squad. Your captains want a routine they can repeat anywhere.',
    calls: ['Rehearse explosive starts', 'Build a longer warm-up', 'Film the final movement'],
    pressure: 'Officials shorten the window between the warm-up area and the call room.',
  },
  mma: {
    title: 'Back to the fence',
    athlete: 'Your sparring partner keeps pinning you to the fence. The corner wants one dependable escape.',
    manager: 'Your fighter is losing minutes in the clinch. You have one hard session to build an answer.',
    calls: ['Burst out behind a jab', 'Fight for the underhook', 'Practice breathing under pressure'],
    pressure: 'A southpaw sparring partner has closed off your usual escape side.',
  },
};

export function episodes(w: World) {
  return (w.stories ?? []).filter(e => e.season === w.season);
}

export function validStories(w: World, length: number) {
  if (w.stories === undefined) return true;
  if (!Array.isArray(w.stories) || w.stories.length > 3 * w.season) return false;
  let season = 0, round = -1, count = 0;
  for (const e of w.stories) {
    if (!e || !Number.isInteger(e.season) || e.season < 1 || e.season > w.season || e.season < season
      || !Number.isInteger(e.round) || e.round < 0 || e.round >= length || ![0, 1, 2].includes(e.path)
      || (e.season === w.season && e.round > w.events.length)) return false;
    if (e.season !== season) { count = 0; round = -1; }
    if (e.round <= round || ++count > 3 || e.round > length - 4 + count) return false;
    season = e.season;
    round = e.round;
  }
  return true;
}

// Only a completed third decision awards a permanent rank. Rebuild from the
// decision log so saves never need a second, independently editable counter.
export function legacyRanks(w: World) {
  const ranks: Triple<number> = [0, 0, 0];
  let season = 0, count = 0;
  for (const e of w.stories ?? []) {
    if (e.season !== season) { count = 0; season = e.season; }
    if (++count === 3) ranks[e.path] = Math.min(3, ranks[e.path] + 1);
  }
  return ranks;
}

const follow = [
  ['Run the drill again', 'Bring in another pair of eyes', 'Schedule a lighter session'],
  ['Prove it at full speed', 'Share the scouting notes', 'Give the group a day off'],
  ['Set a tougher benchmark', 'Ask for honest feedback', 'Keep the routine simple'],
];
interface Chapter {
  title: string;
  athlete: string;
  manager: string;
  calls: Triple<string>;
  crisis: Triple<string>;
  answers: Triple<string>;
}
const laterSeasons: Chapter[] = [
  {
    title: 'Behind closed doors',
    athlete: 'A producer offers to follow your season. Your closest friend worries the cameras will follow you home.',
    manager: 'A documentary crew wants access to staff meetings. Your group is split on what should stay private.',
    calls: ['Film the hardest session', 'Explain the tactics on camera', 'Keep cameras outside'],
    crisis: ['The trailer makes an exhausted teammate look lazy.', 'A rival pauses the trailer on a page of your notes.', 'The crew filmed a private conversation through a window.'],
    answers: ['Record a public correction', 'Negotiate a new edit', 'Withdraw from the shoot'],
  },
  {
    title: 'The next generation',
    athlete: 'A young prospect has been copying your routine. They ask you to help them prepare for their first big event.',
    manager: 'A young coach asks to shadow you. They want to take charge of a session before the season ends.',
    calls: ['Demonstrate the drill', 'Design the session together', 'Ask about their fears'],
    crisis: ['Your protégé tries to match your workload too soon.', 'They rewrite the last drill without telling you.', 'They admit they are thinking about quitting.'],
    answers: ['Spend a morning alongside them', 'Build a gradual return plan', 'Take them out for lunch'],
  },
  {
    title: 'A name on the wall',
    athlete: 'Your old training ground might close. The people who opened it want your name on a rescue campaign.',
    manager: 'A local sports centre offers your organisation a permanent base if you can bring back its community programme.',
    calls: ['Lead an open session', 'Recruit volunteer coaches', 'Meet local families'],
    crisis: ['The sign-up list is twice the capacity.', 'Two volunteers disagree on who gets a place.', 'Parents tell you that travel costs are the real barrier.'],
    answers: ['Run a second session yourself', 'Build a fair rotation', 'Arrange a neighbourhood lift share'],
  },
  {
    title: 'An exclusive offer',
    athlete: 'A new equipment maker wants you to try an early prototype. Your usual supplier expects loyalty.',
    manager: 'A supplier wants your group to be first to wear its new kit. The design is still changing.',
    calls: ['Try it at full intensity', 'Compare the performance data', 'Ask for feedback in private'],
    crisis: ['The new kit feels wrong late in a session.', 'The numbers improve for only half the group.', 'A negative review leaks before the launch.'],
    answers: ['Run an independent trial', 'Negotiate an opt-out clause', 'Stay with the old supplier'],
  },
  {
    title: 'A change of voice',
    athlete: 'Your peers ask you to speak for them at a meeting about the travel schedule.',
    manager: 'The leadership group asks for a bigger say in travel and recovery days.',
    calls: ['Join the longest trip', 'Collect anonymous feedback', 'Hold an informal dinner'],
    crisis: ['The earliest departure leaves no time to recover.', 'A survey reveals a split between veterans and newcomers.', 'One voice dominated the dinner. Others feel unheard.'],
    answers: ['Take the issue to the board', 'Test a revised itinerary', 'Meet people individually'],
  },
  {
    title: 'The rival camp',
    athlete: 'A familiar rival invites you to train together during a break. Neither side wants to give away an edge.',
    manager: 'A rival organisation proposes a joint training block. Your staff worry about sharing methods.',
    calls: ['Accept a head-to-head drill', 'Exchange scouting ideas', 'Agree to a recovery session'],
    crisis: ['The drill turns into a grudge match.', 'The other camp holds back its best notes.', 'A photographer frames the meeting as a possible move.'],
    answers: ['Face the press together', 'Agree on written ground rules', 'End the exchange quietly'],
  },
  {
    title: 'On the road',
    athlete: 'A long trip overlaps with a family celebration. You have one free evening to make it work.',
    manager: 'Travel has separated the group from their families for weeks. People are asking for a break.',
    calls: ['Move training to sunrise', 'Coordinate a family visit', 'Protect the evening'],
    crisis: ['An early start leaves the group tired.', 'A cancelled connection strands several visitors.', 'An extra media appearance lands on the schedule.'],
    answers: ['Take the extra work yourself', 'Rebuild the travel plan', 'Cancel optional commitments'],
  },
  {
    title: 'A seat at the table',
    athlete: 'A players’ council invites you to stand for election. The first debate is about opportunities for newcomers.',
    manager: 'A competition committee invites you to represent your peers. Smaller organisations fear being overlooked.',
    calls: ['Speak at the debate', 'Draft a proposal', 'Listen to every delegation'],
    crisis: ['A short clip of your speech draws criticism.', 'The committee wants your proposal cut in half.', 'Two delegations want incompatible changes.'],
    answers: ['Defend your position publicly', 'Propose a one-year trial', 'Bring both sides together'],
  },
  {
    title: 'A second profession',
    athlete: 'A broadcaster offers you a trial as an analyst on a free weekend.',
    manager: 'A coaching school wants you to teach a course during the season.',
    calls: ['Give a live demonstration', 'Prepare a film breakdown', 'Host an open discussion'],
    crisis: ['A demonstration goes wrong in front of the audience.', 'A former colleague disputes your analysis.', 'A student asks about your hardest defeat.'],
    answers: ['Recreate the moment', 'Invite another perspective', 'Speak candidly about the setback'],
  },
  {
    title: 'Passing the torch',
    athlete: 'A younger competitor asks to take over the session you have led for years.',
    manager: 'Your longest-serving assistant wants to lead a major part of the programme.',
    calls: ['Set a practical challenge', 'Write a shared plan', 'Hand over the room'],
    crisis: ['Your successor misses the benchmark by a fraction.', 'Your successor wants a very different approach.', 'The group still looks to you for every decision.'],
    answers: ['Lead one last demonstration', 'Clarify responsibilities', 'Step back for a week'],
  },
  {
    title: 'The final chapter',
    athlete: 'An archive wants one moment to represent your career. You still have time to make a new one.',
    manager: 'The organisation is building a permanent archive. You can decide how your time here will be remembered.',
    calls: ['Revisit your hardest challenge', 'Open your notebooks', 'Bring the original group back'],
    crisis: ['Time has changed what you can repeat safely.', 'The notebooks leave out a key contributor.', 'Someone you fell out with wants to attend.'],
    answers: ['Stage one final session', 'Tell the full story', 'Make the first call'],
  },
];

export function story(f: SportFormat, w: World) {
  const script = scripts[w.sport];
  const log = episodes(w);
  const chapter = log.length;
  const prior = log.at(-1);
  const event = prior && w.events[prior.round];
  const waiting = !!prior && !event;
  const closed = w.retired || f.calendar.length - w.events.length < 3 - chapter;
  const strong = event && event.performance >= 65;
  const sequel = laterSeasons[w.season - 2];
  const name = sequel?.title ?? script.title;
  const start = (sequel ?? script)[w.job];
  const opening = sequel?.calls ?? script.calls;
  const tension = sequel && log.length ? sequel.crisis[log[0].path] : script.pressure;
  const answers = sequel?.answers ?? follow[log[0]?.path ?? 0];
  const previous = prior && (chapter === 1 ? opening[prior.path] : answers[prior.path]);
  const response = !event ? '' : 'After “' + previous + '” you graded ' + event.performance + '/100. '
    + (strong ? 'The group backs your call.' : 'You still have people to convince.');
  const ranks = legacyRanks(w);
  const choices = ([0, 1, 2] as const).map(path => {
    const familiar = log.some(e => e.path === path);
    const resolve = chapter === 2;
    const title = !chapter ? opening[path] : chapter === 1 ? answers[path] : ['Lead by example', 'Write the playbook', 'Become a steady voice'][path];
    const energy = [-10, -4, 7][path], morale = [-3, 2, 6][path], trust = [2, 4, -2][path];
    const xp = [24, 12, 0][path] + (strong ? 8 : 0) + (familiar ? 5 : 0);
    const bonus = resolve && ranks[path] < 3;
    const cost = resolve && !familiar && !strong ? 20 : 0;
    return { path, title, energy, morale, trust, xp, cost, bonus, familiar };
  });
  return { name, log, ranks, chapter, closed, waiting, choices, response,
    prompt: chapter === 0 ? start : chapter === 1 ? tension : 'What should the group remember? Make one method a permanent part of your game.' };
}

export function playStory(f: SportFormat, w: World, a: StoryAction): World {
  const s = story(f, w);
  if (w.live || s.closed || s.waiting || s.chapter >= 3 || a.season !== w.season || a.round !== w.events.length
    || a.chapter !== s.chapter || ![0, 1, 2].includes(a.path)) return w;
  const pick = s.choices[a.path];
  if (pick.cost > w.xp) return w;
  const meter = (v: number) => Math.min(100, Math.max(0, v));
  return { ...w, xp: w.xp - pick.cost + pick.xp, morale: meter(w.morale + pick.morale), trust: meter(w.trust + pick.trust),
    energy: meter(w.energy + pick.energy), stories: [...(w.stories ?? []), { season: w.season, round: w.events.length, path: a.path }],
    ledger: ['S' + w.season + ' · ' + s.name + ' · ' + pick.title + (pick.bonus ? ' · ' + f.skills[pick.path] + ' legacy rank earned' : ''), ...w.ledger].slice(0, 60) };
}
