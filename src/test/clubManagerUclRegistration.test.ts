import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { benchFor, changeLive, coachQuickMatch, DAILY_START, isAvailable, loadCareer, matchFacts, nextFixture, playNextEntry,
  resumeMatch, startCareer, type CareerState } from '@/lib/clubManager';
import { keyedRng } from '@/lib/keyedRng';
import { simToWeek } from '@/lib/clubManagerCalendar';
import { repairUclList, submitUclList, uclListIssue, uclRegistrationDesk, uclTransferOutlook } from '@/lib/clubManagerUclRegistration';

function drawn<T>(key: string, fn: () => T) {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng(key));
  try { return { result: fn(), draws: random.mock.calls.length }; } finally { random.mockRestore(); }
}
let opening: CareerState, first: CareerState;
beforeAll(() => {
  opening = drawn('registration-opening', () => startCareer('Real Madrid')).result;
  first = drawn('registration-to-europe', () => {
    let state = opening;
    for (let i = 0; i < 40; i++) {
      const fixture = nextFixture(state);
      if (fixture.kind === 'match' && fixture.competition === 'uclGroup') return state;
      state = playNextEntry(state, { skipHalftime: true }).state;
    }
    throw Error('No managed European night');
  }).result;
});
afterEach(() => vi.restoreAllMocks());

describe('current-era managed European squad lists', () => {
  it('blocks a damaged current list before the first draw and only restores the places that survived', () => {
    const ids = uclRegistrationDesk(first)!.suggested.slice(0, 17);
    const saved = submitUclList(first, ids)!;
    const broken = { ...saved, uclRegistration: { ...saved.uclRegistration!, locked: true as const,
      ids: [...ids, ids[2], '  '] } };
    const before = JSON.stringify(broken);
    const copy = loadCareer(before)!;
    expect(uclRegistrationDesk(copy)?.status).toBe('damaged');
    expect(matchFacts(copy)?.uclSquad).toEqual([]);
    expect(submitUclList(copy, uclRegistrationDesk(first)!.suggested)).toBeNull();
    for (const skipHalftime of [true, false]) {
      const blocked = drawn('broken list', () => playNextEntry(copy, { skipHalftime }));
      expect(blocked.draws).toBe(0);
      expect(blocked.result.blocked).toBe('ucl-registration-cover');
      expect(blocked.result.state.live).toBeFalsy();
      expect(blocked.result.state.week).toBe(first.week);
    }
    expect(simToWeek(copy, copy.calendar.length).halt).toBe('ucl-registration-cover');
    const repaired = repairUclList(copy)!;
    expect(repaired.uclRegistration).toEqual({ ...saved.uclRegistration, locked:true });
    const restored = loadCareer(JSON.stringify(repaired))!;
    expect(uclRegistrationDesk(restored)?.status).toBe('locked');
    expect(submitUclList(restored, [...ids, uclRegistrationDesk(first)!.suggested.at(-1)!])).toBeNull();
    const match = playNextEntry(restored).live!;
    expect(match.startXi).toHaveLength(11);
    expect(match.startXi.every(id => ids.includes(id))).toBe(true);
    expect(repairUclList(restored)).toBeNull();
    expect(JSON.stringify(broken)).toBe(before);
    expect(copy.uclRegistration).toEqual(broken.uclRegistration);
  });

  it('protects unknown or ambiguous sheets, rejects holes and keeps the knockout baseline', () => {
    const ids = uclRegistrationDesk(first)!.suggested.slice(0, 16);
    const saved = submitUclList(first, ids)!;
    const sparse = [...ids];
    delete sparse[7];
    expect(submitUclList(first, sparse)).toBeNull();
    for (const changes of [{ v: 2 }, { ids: [] }, { ids: first.squad.map(p => p.id) }, { ids: [...ids, {}] }]) {
      const unknown = { ...saved, uclRegistration: { ...saved.uclRegistration, ...changes } } as CareerState;
      expect(playNextEntry(unknown, { skipHalftime: true }).blocked).toBe('ucl-registration-cover');
      expect(repairUclList(unknown)).toBeNull();
      expect(submitUclList(unknown, ids)).toBeNull();
    }
    const ko = { ...saved, worldComps: { ...saved.worldComps, ucl: { ...saved.worldComps!.ucl!, mine: { 7: { h: 2, a: 0 } } } },
      uclRegistration: { ...saved.uclRegistration!, phase:'knockout' as const, ids: [...ids, ids[2]], leagueIds: ids } };
    const fixed = repairUclList(ko)!;
    expect(fixed.uclRegistration!.leagueIds).toEqual(ids);
    const newcomers = first.squad.filter(p => !ids.includes(p.id)).slice(0, 4).map(p => p.id);
    expect(submitUclList(fixed, [...ids, ...newcomers])).toBeNull();
    expect(submitUclList(fixed, [...ids, ...newcomers.slice(0, 3)])).not.toBeNull();
  });
  it('applies capacity, real squad keeper cover and active choices without changing a save on read', () => {
    const before = JSON.stringify(opening);
    const probe = drawn('read-only', () => uclRegistrationDesk(opening)!);
    expect(probe.draws).toBe(0);
    const { suggested, required } = probe.result;
    expect(opening.squad.length).toBeGreaterThan(25);
    expect(suggested).toHaveLength(25);
    expect(required.keepers).toBe(2);
    expect(submitUclList(opening, opening.squad.map(p => p.id))).toBeNull();
    expect(submitUclList(opening, suggested.filter(id => !opening.squad.some(p => p.position === 'GK' && p.id === id)))).toBeNull();
    expect(submitUclList(opening, [...suggested.slice(1), 'unowned-player'])).toBeNull();
    const saved = submitUclList(opening, suggested)!;
    expect(saved.uclRegistration?.ids).toEqual(suggested);
    expect(loadCareer(JSON.stringify(saved))?.uclRegistration).toEqual(saved.uclRegistration);
    expect(uclTransferOutlook(saved)).toContain('25/25');
    expect(JSON.stringify(opening)).toBe(before);
    const thin = { ...opening, squad: opening.squad.filter(p => p.position !== 'GK').slice(0, 9) };
    expect(submitUclList(thin, thin.squad.map(p => p.id))).not.toBeNull();
  });

  it('keeps the ordinary domestic fixture and all its draws intact with a submitted list', () => {
    let domestic = opening;
    for (let i = 0; i < 40; i++) {
      const entry = nextFixture(domestic);
      if (entry.kind === 'match' && entry.competition === 'league') break;
      domestic = playNextEntry(domestic, { skipHalftime:true }).state;
    }
    const saved = submitUclList(domestic, uclRegistrationDesk(domestic)!.suggested)!;
    const unselected = drawn('domestic', () => playNextEntry(domestic, { skipHalftime: true }));
    const selected = drawn('domestic', () => playNextEntry(saved, { skipHalftime: true }));
    const damaged = { ...saved, uclRegistration: { ...saved.uclRegistration!, ids: [] } };
    const domesticOnly = drawn('domestic', () => playNextEntry(damaged, { skipHalftime: true }));
    expect(domesticOnly.draws).toEqual(unselected.draws);
    expect(domesticOnly.result.report?.competition).toBe('league');
    expect(domesticOnly.result.state.uclRegistration).toEqual(damaged.uclRegistration);
    expect(selected.result.report?.competition).toBe('league');
    expect(selected.result.state.uclRegistration?.locked).toBeUndefined();
    delete selected.result.state.uclRegistration;
    // The process-wide inbox counter advances between the two runs in this one module.
    for (const arm of [selected, unselected]) for (const msg of arm.result.state.inbox ?? []) msg.id = msg.id.replace(/^(msg-\d+-\d+)-\d+$/, '$1');
    expect(selected).toEqual(unselected);
    const historic = { ...first, worldComps: { ...first.worldComps, ucl: { ...first.worldComps!.ucl!, f: 'g8' as const } } };
    expect(uclRegistrationDesk(historic)).toBeNull();
    const watched = { ...first, worldComps: { ...first.worldComps, ucl: { ...first.worldComps!.ucl!, me: undefined } } };
    expect(uclRegistrationDesk(watched)).toBeNull();
    const oldGroups = drawn('old-groups', () => startCareer('Real Madrid', 'now', undefined, undefined, undefined, undefined, DAILY_START)).result;
    expect(uclRegistrationDesk(oldGroups)).toBeNull();
  });

  it('leaves out a real starter, freezes the bench across reload and rejects manual, preordered and injury substitutions from outside the list', () => {
    const base = drawn('teamsheet', () => playNextEntry(first)).result;
    const out = first.squad.find(p => base.live!.startXi.includes(p.id) && p.position !== 'GK' && isAvailable(p))!;
    const withList = submitUclList(first, first.squad.filter(p => p.id !== out.id).slice(0, 25).map(p => p.id))!;
    const preview = matchFacts(withList)!;
    expect(preview.uclSquad).toEqual(withList.uclRegistration!.ids);
    const booked = drawn('teamsheet', () => playNextEntry(withList)).result.state;
    expect(booked.live!.startXi).not.toContain(out.id);
    expect(booked.live!.startXi).toHaveLength(11);
    expect(booked.uclRegistration!.locked).toBe(true);
    expect(booked.squad.map(p => p.id)).toContain(out.id);
    const resumed = loadCareer(JSON.stringify(booked))!;
    expect(resumed.live!.uclSquad).toEqual(preview.uclSquad);
    expect(benchFor(resumed).map(p => p.id)).not.toContain(out.id);
    const ordinary = resumed.live!.onPitch.find(id => resumed.squad.find(p => p.id === id)?.position !== 'GK')!;
    expect(changeLive(resumed, 46, {kind:'sub', outId:ordinary, inId:out.id})).toBeNull();
    const reserve = benchFor(resumed)[0];
    expect(changeLive(resumed, 46, {kind:'sub', outId:ordinary, inId:reserve.id})?.live?.onPitch).toContain(reserve.id);
    expect(submitUclList(resumed, preview.uclSquad!)).toBeNull();
    const injured = structuredClone(resumed);
    injured.live!.h1Injuries = [{ id: ordinary, name: injured.squad.find(p => p.id === ordinary)!.name, minute: 18, weeks: 1 }];
    const coached = drawn('injury-sub', () => coachQuickMatch(injured, { outId:ordinary, inId:out.id, window:'late', when:'any' })).result;
    expect(coached.live!.subs.some(s => s.offId === ordinary)).toBe(true);
    expect(coached.live!.subs.every(s => preview.uclSquad!.includes(s.onId!))).toBe(true);
    const done = drawn('registered-whistle', () => resumeMatch(coached)).result;
    expect(done.report!.competition).toBe('uclGroup');
    expect(done.state.worldComps!.ucl!.mine![0]).toBeDefined();
    expect(uclTransferOutlook(done.state)).toContain('locked');
    expect(submitUclList(done.state, withList.uclRegistration!.ids)).toBeNull();
    const quick = drawn('teamsheet', () => playNextEntry(withList, { skipHalftime:true, benchOrder:{outId:ordinary, inId:out.id, window:'late', when:'any'} })).result;
    expect(quick.report?.competition).toBe('uclGroup');
    expect(quick.state.uclRegistration?.locked).toBe(true);
  });

  it('opens one knockout change window against the original list and offers only minimum repairs when locked', () => {
    const desk = uclRegistrationDesk(first)!;
    const ids = desk.suggested.slice(0, 17);
    const base = submitUclList(first, ids)!;
    const ko = { ...base, worldComps:{ ...base.worldComps, ucl: { ...base.worldComps!.ucl!, mine:{ 7:{h:2,a:0} } } },
      uclRegistration:{ ...base.uclRegistration!, locked:true as const } };
    const entrants = first.squad.filter(p => !ids.includes(p.id)).slice(0,4).map(p => p.id);
    const three = submitUclList(ko, [...ids, ...entrants.slice(0,3)])!;
    expect(three.uclRegistration!.leagueIds).toEqual(ids);
    expect(uclListIssue(three, uclRegistrationDesk(three)!, [...ids, ...entrants])).toMatch(/three/);
    expect(submitUclList(three, [...ids, ...entrants])).toBeNull();
    expect(submitUclList(three, [...ids, ...entrants.slice(1)])).not.toBeNull();
    const lost = { ...base, uclRegistration:{...base.uclRegistration!, locked:true as const},
      squad:base.squad.filter(p => !ids.includes(p.id) || ids.indexOf(p.id) < 10) };
    const shortage = uclRegistrationDesk(lost)!;
    expect(shortage.status).toBe('emergency');
    const cover = shortage.suggested.filter(id => !ids.includes(id));
    expect(cover.length).toBe(shortage.required.fit - shortage.coverage.fit.length);
    expect(submitUclList(lost, [...shortage.suggested, entrants.find(id => !cover.includes(id))!])).toBeNull();
    const repaired = submitUclList(lost, shortage.suggested)!;
    expect(uclRegistrationDesk(repaired)?.status).toBe('locked');
    expect(uclRegistrationDesk({ ...repaired, season: repaired.season + 1 })).toBeNull();
    expect(uclRegistrationDesk({ ...repaired, clubName: 'Other club' })).toBeNull();
  });

  it('pauses a depleted European team before its match draw and releases the fixture after explicit cover', () => {
    const names = uclRegistrationDesk(first)!.suggested.slice(0, 14);
    const signed = submitUclList(first, names)!;
    const injured = { ...signed, uclRegistration:{ ...signed.uclRegistration!, locked:true as const },
      squad:signed.squad.map(p => names.includes(p.id) ? { ...p, injuryWeeks:5 } : p) };
    const paused = playNextEntry(injured, {skipHalftime:true});
    expect(paused.blocked).toBe('ucl-registration-cover');
    expect(paused.state.worldComps!.ucl!.mine).toEqual(first.worldComps!.ucl!.mine);
    expect(paused.state.live).toBeFalsy();
    expect(simToWeek(injured, injured.calendar.length).halt).toBe('ucl-registration-cover');
    const desk = uclRegistrationDesk(paused.state)!;
    expect(desk.status).toBe('emergency');
    const repaired = submitUclList(paused.state, desk.suggested)!;
    const kick = playNextEntry(repaired);
    expect(kick.live!.startXi.length).toBe(desk.required.fit);
    expect(kick.live!.startXi.every(id => !names.includes(id))).toBe(true);
  });

  it('keeps registered keeper cover when one place must be released for an available outfield replacement', () => {
    const ids = uclRegistrationDesk(opening)!.suggested;
    const saved = submitUclList(opening, ids)!;
    const available = new Set(ids.slice(1, 11));
    const depleted = { ...saved, uclRegistration:{ ...saved.uclRegistration!, locked:true as const },
      squad:saved.squad.map(p => ({ ...p, injuryWeeks:ids.includes(p.id) && !available.has(p.id) ? 4 : 0, suspendedMatches:0 })) };
    const desk = uclRegistrationDesk(depleted)!;
    expect(desk.status).toBe('emergency');
    expect(desk.coverage.fit.length).toBe(10);
    const fixed = submitUclList(depleted, desk.suggested)!;
    const cover = uclRegistrationDesk(fixed)!;
    expect(cover.coverage.fit).toHaveLength(11);
    expect(cover.coverage.keepers.map(p => p.id)).toEqual(desk.coverage.keepers.map(p => p.id));
    expect(cover.ids.filter(id => !ids.includes(id))).toHaveLength(1);
    expect(cover.ids).toHaveLength(25);
  });
});
