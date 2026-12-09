import { expect, it } from 'vitest';
import {
  advancePlayedLeague, openPlayedLeague, playedLeagueView, preparePlayedLeagueMatch, readPlayedLeague, resolvePlayedLeaguePreparation,
  PLAYED_PREMIER_SCORING_2026_V1, PLAYED_PREMIER_SCORING_2026_V2,
  type PlayedLeague, type PlayedLeagueInput,
} from './soccerCareerPlayedLeague';

const input = (seed = 28, position = 'CM', appearance = { onAt: 1, offAt: 91 } as PlayedLeagueInput['player']['appearances'][number]): PlayedLeagueInput => ({
  league: 'Premier League', year: 2026, seed, club: 'Arsenal',
  members: Array.from({ length: 20 }, (_, index) => ({ club: index ? `Club ${index}` : 'Arsenal', strength: 67 - index })),
  player: { position, goalShare: 0.45, assistShare: 0.30, appearances: Array.from({ length: 38 }, () => appearance) },
});

const open = (seed?: number, position?: string, eligible = [true, true, true]) => openPlayedLeague(input(seed, position), true, eligible)!;

function settle(league: PlayedLeague) {
  const opened = preparePlayedLeagueMatch(league, 'train');
  const moment = playedLeagueView(opened)?.preparation?.current?.moment;
  return advancePlayedLeague(moment ? resolvePlayedLeaguePreparation(opened, moment.id, moment.choices[0]) : opened);
}

it('holds first-match preparation, reopens at the same decision and settles only on explicit play', () => {
  const league = open();
  expect(playedLeagueView(league)?.preparation).toMatchObject({ phase: 'choose', round: 1, available: true, trust: 0, previousMinutes: 0 });
  expect(advancePlayedLeague(league)).toBe(league);

  const opened = preparePlayedLeagueMatch(league, 'train');
  const cue = playedLeagueView(opened)?.preparation?.current?.moment;
  expect(cue).toMatchObject({ round: 1, role: 'midfield' });
  const saved = JSON.parse(JSON.stringify(opened)) as PlayedLeague;
  expect(playedLeagueView(saved)?.preparation).toEqual(playedLeagueView(opened)?.preparation);
  expect(advancePlayedLeague(saved)).toBe(saved);
  expect(preparePlayedLeagueMatch(saved, 'recover')).toBe(saved);
  expect(resolvePlayedLeaguePreparation(saved, cue!.id, 'track-runner')).toBe(saved);

  const decided = resolvePlayedLeaguePreparation(saved, cue!.id, 'release');
  expect(playedLeagueView(decided)?.preparation?.phase).toBe('ready');
  expect(resolvePlayedLeaguePreparation(decided, cue!.id, 'release')).toBe(decided);
  expect(decided.rounds).toHaveLength(0);
  const result = advancePlayedLeague(decided);
  const last = playedLeagueView(result)?.preparation?.last;
  expect(last).toMatchObject({ round: 1, trustBefore: 0, trustAfter: 1, decision: { choice: 'release', outcome: 'positive' } });
  const { onAt, offAt } = result.rounds[0].appearance!;
  expect(cue!.minute).toBeGreaterThanOrEqual(onAt);
  expect(cue!.minute).toBeLessThan(offAt);
  expect(last?.minutes).toBe(offAt - onAt);
});

it('denies an on-pitch decision and credit when the player is unavailable', () => {
  const opened = preparePlayedLeagueMatch(open(28, 'LB', [false, true, true]), 'train');
  const chapter = playedLeagueView(opened)?.preparation;
  expect(chapter).toMatchObject({ phase: 'ready', available: false, current: { selection: { status: 'out', appearance: null, reason: 'unavailable' } } });
  expect(chapter?.current?.moment).toBeUndefined();
  expect(resolvePlayedLeaguePreparation(opened, 'fake', 'track-runner')).toBe(opened);
  const result = advancePlayedLeague(opened);
  expect(result.rounds[0].goals.some(goal => goal.credit)).toBe(false);
  expect(playedLeagueView(result)?.preparation?.last).toMatchObject({ minutes: 0, trustBefore: 0, trustAfter: 0 });
});


it('keeps an unused keeper on the bench without awarding time, a role decision or trust', () => {
  const opened = preparePlayedLeagueMatch(open(4, 'GK'), 'train');
  expect(playedLeagueView(opened)?.preparation).toMatchObject({ phase: 'ready', current: { selection: { status: 'bench', appearance: null } } });
  expect(opened.preparation?.current?.moment).toBeUndefined();
  const result = advancePlayedLeague(opened);
  expect(result.rounds[0].appearance).toBeNull();
  expect(playedLeagueView(result)?.preparation?.last).toMatchObject({ minutes: 0, trustAfter: 0 });
});

it('rewards the pass or clearance according to the goalkeeper’s available outlet', () => {
  const cues = new Set<string>();
  for (let seed = 0; seed < 24; seed++) {
    const opened = preparePlayedLeagueMatch(open(seed, 'GK'), 'train');
    const cue = opened.preparation?.current?.moment;
    if (!cue) continue;
    expect(cue).toMatchObject({ role: 'keeper', choices: ['release', 'clear-danger'] });
    cues.add(cue.situation);
    const pass = resolvePlayedLeaguePreparation(opened, cue.id, 'release');
    const clear = resolvePlayedLeaguePreparation(opened, cue.id, 'clear-danger');
    expect(pass.preparation?.current?.decision?.outcome).toBe(cue.situation === 'keeper-outlet' ? 'positive' : 'negative');
    expect(clear.preparation?.current?.decision?.outcome).toBe(cue.situation === 'keeper-outlet' ? 'negative' : 'positive');
  }
  expect(cues).toEqual(new Set(['keeper-outlet', 'keeper-press']));
});

it('gives positive and poor role evidence different next selections on the same draw', () => {
  const first = preparePlayedLeagueMatch(open(3), 'train');
  const cue = first.preparation?.current?.moment;
  expect(cue).toMatchObject({ role: 'midfield', situation: 'pressure' });
  const positive = advancePlayedLeague(resolvePlayedLeaguePreparation(first, cue!.id, 'release'));
  const negative = advancePlayedLeague(resolvePlayedLeaguePreparation(first, cue!.id, 'turn'));
  expect(positive.rounds[0]).toEqual(negative.rounds[0]);
  expect(playedLeagueView(positive)?.preparation?.last).toMatchObject({ trustAfter: 1, decision: { outcome: 'positive' } });
  expect(playedLeagueView(negative)?.preparation?.last).toMatchObject({ trustAfter: -1, decision: { outcome: 'negative' } });
  expect(preparePlayedLeagueMatch(positive, 'recover').preparation?.current?.selection.status).toBe('bench');
  expect(preparePlayedLeagueMatch(negative, 'recover').preparation?.current?.selection).toMatchObject({ status: 'out', reason: 'coach-trust' });
});

it('uses the fullback cue where the ordinary engine would stop for an early defensive break', () => {
  const field = input(5, 'LB');
  const even = { ...field, members: field.members.map(member => ({ ...member, strength: 60 })) };
  expect(advancePlayedLeague(openPlayedLeague(even, true)!).pending?.kind).toBe('defense');
  const league = preparePlayedLeagueMatch(openPlayedLeague(even, true, [true, true, true])!, 'train');
  const cue = playedLeagueView(league)?.preparation?.current?.moment;
  expect(cue).toMatchObject({ role: 'fullback', choices: ['track-runner', 'close-carrier'] });
  const ready = resolvePlayedLeaguePreparation(league, cue!.id, cue!.situation === 'overlap' ? 'track-runner' : 'close-carrier');
  const settled = advancePlayedLeague(ready);
  expect(settled.rounds).toHaveLength(1);
  expect(playedLeagueView(settled)?.defensePending).toBeNull();
  expect(playedLeagueView(settled)?.preparation?.last?.decision?.outcome).toBe('positive');
  expect(readPlayedLeague(JSON.parse(JSON.stringify(settled)))).toEqual(settled);
});

it('limits the role decision and all personal credit to an early recorded exit', () => {
  const laterInjury = input(1, 'CM', { onAt: 1, offAt: 28 });
  const league = openPlayedLeague(laterInjury, true, [true, true, true])!;
  const prepared = preparePlayedLeagueMatch(league, 'train');
  expect(prepared.preparation?.current?.selection).toMatchObject({ status: 'starter', appearance: { onAt: 1, offAt: 28 } });
  const cue = prepared.preparation?.current?.moment;
  expect(cue!.minute).toBeLessThan(28);
  const settled = advancePlayedLeague(resolvePlayedLeaguePreparation(prepared, cue!.id, 'release'));
  expect(settled.preparation?.rounds[0].minutes).toBe(27);
  expect(settled.rounds[0].goals.every(goal => !goal.credit || goal.minute < 28)).toBe(true);
});

it('keeps the chapter out of Championship and rejects malformed Premier League flags', () => {
  const efl = input();
  efl.league = 'Championship';
  efl.members = [...efl.members, ...Array.from({ length: 4 }, (_, index) => ({ club: `Added club ${index}`, strength: 63 }))];
  efl.player.appearances = Array.from({ length: 46 }, () => null);
  expect(openPlayedLeague(efl, true, [true, true, true])?.preparation).toBeUndefined();
  expect(openPlayedLeague(input(), true, [true, true])).toBeNull();
});

it.each([PLAYED_PREMIER_SCORING_2026_V1, PLAYED_PREMIER_SCORING_2026_V2] as const)(
  'reconciles the first three scores and timeline before regular play in %s', scoring => {
  const fixture = { ...input(), scoring };
  const original = openPlayedLeague(fixture, true)!;
  let legacy = original;
  let chapter = openPlayedLeague(fixture, true, [true, true, true])!;
  expect(chapter.edition).toBe(original.edition);
  expect(chapter.player.appearances).toEqual(original.player.appearances);
  for (let index = 0; index < 3; index++) {
    legacy = advancePlayedLeague(legacy);
    chapter = settle(chapter);
    expect(chapter.rounds[index].scores).toEqual(legacy.rounds[index].scores);
    expect(chapter.rounds[index].goals.map(({ minute, side }) => ({ minute, side })))
      .toEqual(legacy.rounds[index].goals.map(({ minute, side }) => ({ minute, side })));
    expect(readPlayedLeague(JSON.parse(JSON.stringify(chapter)))).toEqual(chapter);
  }

  expect(playedLeagueView(chapter)?.preparation).toMatchObject({ phase: 'complete', round: 3 });
  expect(preparePlayedLeagueMatch(chapter, 'recover')).toBe(chapter);
  expect(advancePlayedLeague(chapter).rounds[3]).toEqual(advancePlayedLeague(legacy).rounds[3]);
  expect(playedLeagueView(legacy)?.preparation).toBeUndefined();
});

it('rejects forged preparation evidence and a mismatched settled round', () => {
  const result = settle(open());
  const forged = structuredClone(result);
  forged.preparation!.rounds[0].trustAfter = 2;
  expect(readPlayedLeague(forged)).toBeNull();

  const forgedMinute = structuredClone(result);
  forgedMinute.preparation!.rounds[0].moment!.minute = 91;
  expect(readPlayedLeague(forgedMinute)).toBeNull();

  const forgedScore = structuredClone(result);
  forgedScore.rounds[0].scores[1][0] = (forgedScore.rounds[0].scores[1][0] + 1) % 6;
  expect(readPlayedLeague(forgedScore)).toBeNull();
});
