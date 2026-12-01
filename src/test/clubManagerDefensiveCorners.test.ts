import { describe, expect, it } from 'vitest';
import {
  benchForHalftime, changeLive, defensiveCornerPlayers, liveStatsAt, markLiveMinute, playNextEntry, resumeMatch,
  savedLiveMinutePlus, startCareer, startExtraTime, startSecondHalf,
  type CareerState, type PlayEvent,
} from '@/lib/clubManager';
import { defendCorners } from '@/lib/clubManagerDefensiveCorners';

type Order = NonNullable<NonNullable<CareerState['live']>['defensiveCorner']>;
const clock = (e: {minute: number; plus?: number}) => e.minute * 100 + (e.plus ?? 0);

function seeded<T>(seed: number, action: () => T): T {
  const previous = Math.random;
  Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  try { return action(); } finally { Math.random = previous; }
}

const fresh = (club: string) => seeded(12207, () => startCareer(club));
function first(state: CareerState, seed: number, order?: Order) {
  return seeded(seed, () => playNextEntry(state, { defensiveCorner: order, varReviews: ['goal'] }));
}
const sources = (events: PlayEvent[]) => events.filter(e => e.kind === 'corner' && e.defensiveCorner);
const opportunities = (events: PlayEvent[]) => events.filter(e => e.kind === 'shot' && e.defensiveCornerChance);
const livePlays = (state: CareerState) => [...(state.live!.h1Play ?? []), ...(state.live!.h2Play ?? [])];

describe('competitive opposition corner assignments', () => {
  it('requires a current outfielder and refuses a stale kickoff assignment before simulating it', () => {
    const career = fresh('Brentford'), before = JSON.stringify(career);
    const eligible = defensiveCornerPlayers(career);
    expect(eligible).toHaveLength(10);
    expect(eligible.every(p => p.position !== 'GK')).toBe(true);
    const keeper = career.squad.find(p => p.position === 'GK')!;
    const bench = career.squad.find(p => !eligible.some(m => m.id === p.id) && p.position !== 'GK')!;
    for (const id of [keeper.id, bench.id, 'not-in-the-registration']) {
      const result = first(career, 18769, {flag:'left', mode:'outlet', playerId:id});
      expect(result).toMatchObject({ blocked:'defensive-corner-unavailable' });
      expect(result.state).toEqual(career);
      expect(result.state.live).toBeFalsy();
    }
    expect(JSON.stringify(career)).toBe(before);
    const live = first(career,18769).state;
    const selected = defensiveCornerPlayers(live,46)[0], order: Order = {flag:'left', playerId:selected.id, mode:'contest'};
    const after = changeLive(live,46,{kind:'defensiveCorner',order});
    expect(after?.live?.defensiveCorner).toEqual(order);
    expect(changeLive(live,46,{kind:'defensiveCorner',order:{...order,playerId:keeper.id}})).toBeNull();
    expect(first(career,18769).state.live?.defensiveCorner).toBeUndefined();
    const sentOff = structuredClone(live);
    sentOff.live!.h1Cards = [...sentOff.live!.h1Cards ?? [],{name:selected.name,id:selected.id,kind:'red',minute:45,plus:2}];
    expect(defensiveCornerPlayers(sentOff,45,1).some(p=>p.id===selected.id)).toBe(true);
    expect(defensiveCornerPlayers(sentOff,45,2).some(p=>p.id===selected.id)).toBe(false);
    expect(changeLive(sentOff,46,{kind:'defensiveCorner',order})).toBeNull();
    const replacement = benchForHalftime(after!).find(p=>p.position!=='GK')!;
    const sub = seeded(81,() => changeLive(after!,46,{kind:'sub',outId:selected.id,inId:replacement.id}))!;
    expect(defensiveCornerPlayers(sub,46).some(p=>p.id===selected.id)).toBe(false);
    const next = seeded(911,() => startSecondHalf(sub))!;
    expect(sources(next.live!.h2Play!)).toHaveLength(0);
  });

  it('changes opponent chances and counter chances differently across matched competitive fixtures', () => {
    const counts = { offShots:0, contestShots:0, highShots:0, contestCounter:0, highCounter:0,
      contestGoals:0, highGoals:0, contestReceipts:0, highReceipts:0 };
    for (const club of ['Brentford','Sevilla','Parma']) {
      const career = fresh(club);
      const player = defensiveCornerPlayers(career).find(p => p.position === 'LW' || p.position === 'ST')!;
      for (let i=1; i<=96; i++) {
        const seed = Math.imul(i,2654435761) >>> 0, flag = i % 2 ? 'left' : 'right';
        const ordinary = first(career,seed).state.live!.h1Play!;
        expect(sources(ordinary)).toHaveLength(0);
        counts.offShots += ordinary.filter(e => e.kind === 'shot' && e.side === 'opp').length;
        for (const mode of ['contest','outlet'] as const) {
          const order = {flag, playerId:player.id, mode} as const;
          const active = first(career,seed,order).state, live = active.live!, plays = live.h1Play!;
          const receipts = sources(plays), chances = opportunities(plays);
          const ids = receipts.map(e => e.defensiveCorner!.id);
          expect(new Set(ids).size).toBe(ids.length);
          expect(receipts.filter(e => e.defensiveCorner!.outcome !== 'held').length).toBeLessThanOrEqual(2);
          for (const e of receipts) {
            const action = e.defensiveCorner!;
            expect(e).toMatchObject({kind:'corner', side:'opp', flank:flag, who:action.taker});
            expect(action).toMatchObject({mode, playerId:player.id, player:player.name, flag});
            expect(ordinary.some(o => o.kind === 'corner' && o.side === 'opp' && o.flank === flag && o.who === e.who && o.minute===e.minute)).toBe(true);
            const linked = chances.filter(s => s.defensiveCornerChance === action.id);
            expect(linked).toHaveLength(action.outcome === 'cleared' || action.outcome === 'held' || action.disallowed ? 0 : 1);
            for (const shot of linked) {
              expect(clock(shot)).toBe(clock(e));
              expect(shot.side).toBe(action.outcome==='counter-shot'?'me':'opp');
              expect(shot.who).toBe(action.finisher);
              expect(shot.xg).toBeGreaterThan(0);
              expect(plays.filter(s => s.kind === 'shot' && clock(s) === clock(e))).toHaveLength(1);
              if (shot.goal) {
                expect([...(live.h1My ?? []), ...(live.h1Opp ?? [])].find(g => g.defensiveCornerChance === action.id))
                  .toMatchObject({name:shot.who,minute:e.minute});
              }
            }
          }
          expect(chances.every(s => ids.includes(s.defensiveCornerChance!))).toBe(true);
          if (mode === 'contest') {
            counts.contestReceipts += receipts.length;
            counts.contestShots += plays.filter(e => e.kind === 'shot' && e.side === 'opp').length;
            counts.contestCounter += chances.filter(e => e.side==='me').length;
            counts.contestGoals += chances.filter(e => e.goal).length;
          } else {
            counts.highReceipts += receipts.length;
            counts.highShots += plays.filter(e => e.kind==='shot' && e.side==='opp').length;
            counts.highCounter += chances.filter(e => e.side==='me').length;
            counts.highGoals += chances.filter(e => e.goal).length;
          }
        }
      }
    }
    expect(counts.contestReceipts).toBeGreaterThan(0);
    expect(counts.highReceipts).toBeGreaterThan(0);
    expect(counts.contestShots).toBeLessThan(counts.offShots);
    expect(counts.contestShots).toBeLessThan(counts.highShots);
    expect(counts.highCounter).toBeGreaterThan(counts.contestCounter);
    expect(counts.contestGoals + counts.highGoals).toBeGreaterThan(0);
  },30000);

  it('leaves unverified takers, dead balls, occupied clocks and earlier receipts alone', () => {
    const career = first(fresh('Sevilla'),18769).state, live = career.live!;
    const team = defensiveCornerPlayers(career,46), man = team[0];
    const opponents = live.oppXi!.filter(p => p.p !== 'GK');
    const [taker, shooter, otherTaker] = opponents;
    const corner: PlayEvent = {kind:'corner',side:'opp',flank:'right',minute:79,who:taker.n};
    const shot: PlayEvent = {kind:'shot',side:'opp',minute:81,who:shooter.n,xg:0.12};
    const order: Order = {flag:'right', mode:'contest', playerId:man.id};
    function resolve(play: PlayEvent[], available = team, opposing = opponents, stops: number[] = [], earlier: PlayEvent[] = []) {
      const copy = structuredClone(play);
      defendCorners(order,copy,earlier,() => available,() => opposing,stops,'same-fixture',false);
      return copy;
    }
    const base = [corner,shot];
    expect(sources(resolve(base))).toHaveLength(1);
    expect(resolve(base,team.filter(p => p.id !== man.id))).toEqual(base);
    expect(resolve(base,team,opponents.filter(p => p.n !== taker.n))).toEqual(base);
    expect(resolve(base,team,[...opponents,{...taker}])).toEqual(base);
    function expectHeldOnly(events: PlayEvent[], original: PlayEvent[]) {
      expect(sources(events).map(e => e.defensiveCorner!.outcome)).toEqual(['held']);
      const stripped = events.map(({ defensiveCorner, ...rest }) => rest);
      expect(stripped).toEqual(original);
    }
    expectHeldOnly(resolve(base,team,opponents,[80]),base);
    for (const change of [{goal:true},{penalty:true},{freeKick:true},{phaseChance:'older'},{pressChance:'older'},{cornerChance:'older'}]) {
      const protectedShot = [corner,{...shot,...change}];
      expectHeldOnly(resolve(protectedShot),protectedShot);
    }
    const busy = [corner,{...shot,minute:79},{...shot,minute:79}];
    expectHeldOnly(resolve(busy),busy);
    const two = resolve([corner,{...corner,who:otherTaker.n},shot]);
    const both = sources(two);
    expect(both.map(e => e.who)).toEqual([taker.n,otherTaker.n]);
    expect(both[0].defensiveCorner!.outcome).toBe('held');
    expect(both[1].defensiveCorner!.outcome).not.toBe('held');
    expect(both[0].defensiveCorner!.id).not.toBe(both[1].defensiveCorner!.id);
    const prior = [...sources(resolve(base)), both[1]];
    expectHeldOnly(resolve(base,team,opponents,[],prior),base);
  });

  it('settles a real counter goal, a stoppage-time goal conceded and a ruled-out counter from their own corners', () => {
    for (const [club, seed, playerId, finisher, result] of [
      ['Sevilla',1030387604,'p-ruben-vargas','Rubén Vargas','me'],
      ['Parma',3337565728,'p-matija-frigan','Giovanni Simeone','opp'],
      ['Brentford',2084311110,'p-igor-thiago','Igor Thiago','disallowed'],
    ] as const) {
      const start = fresh(club);
      const active = first(start,seed,{flag:'right',mode:'outlet',playerId}).state;
      const live = active.live!, events = live.h1Play!;
      const corner = sources(events).find(e => {
        const id = e.defensiveCorner!.id;
        return result === 'disallowed' ? e.defensiveCorner!.disallowed : events.some(s => s.defensiveCornerChance === id && s.goal);
      })!;
      const record = corner.defensiveCorner!;
      expect(record.finisher).toBe(finisher);
      const scorer = [...live.h1My!,...live.h1Opp!].filter(g => g.defensiveCornerChance === record.id);
      if (result === 'disallowed') {
        const review = events.find(e => e.kind === 'var' && e.defensiveCornerChance === record.id);
        expect(review?.review?.decision).toBe('disallowed');
        expect(clock(review!)).toBe(clock(corner));
        expect(scorer).toHaveLength(0);
        expect(events.some(e => e.kind === 'shot' && e.goal && e.defensiveCornerChance === record.id)).toBe(false);
      } else {
        const shot = opportunities(events).find(e => e.defensiveCornerChance === record.id)!;
        expect(scorer).toHaveLength(1);
        expect(scorer[0]).toMatchObject({name:finisher,minute:corner.minute});
        expect(shot).toMatchObject({side:result,who:finisher,on:true,goal:true});
        expect(clock(shot)).toBe(clock(corner));
        if (result === 'opp') expect(corner.plus).toBeGreaterThan(0);
        const before = corner.plus ? liveStatsAt(live,corner.minute,corner.plus-1) : liveStatsAt(live,corner.minute-1);
        const visible = liveStatsAt(live,corner.minute,corner.plus);
        expect(result==='me' ? visible.xg-before.xg : visible.oppXg-before.oppXg).toBeCloseTo(shot.xg!,2);
      }
      const second = seeded(911,() => startSecondHalf(JSON.parse(JSON.stringify(active))))!;
      const settled = seeded(45,() => resumeMatch(JSON.parse(JSON.stringify(second))));
      const report = settled.report!;
      const matchEvents = livePlays(second).map(({defensiveCornerReserve, ...event}) => event);
      expect(report.detail!.play).toEqual(matchEvents);
      expect(report.detail!.stats).toEqual(liveStatsAt(second.live!,90));
      expect(report.homeGoals+report.awayGoals).toBe(report.myScorers.length+report.oppScorers.length);
      const earned = [...report.myScorers,...report.oppScorers].filter(g => g.defensiveCornerChance === record.id);
      expect(earned).toHaveLength(result==='disallowed'?0:1);
      if (earned.length) { expect(earned[0].name).toBe(finisher); expect(earned[0].assist).toBeUndefined(); }
      expect(settled.state.week).toBe(start.week+1);
    }
  });

  it('changes only unplayed actions when stood down before or after a committed added-time chance', () => {
    const active = first(fresh('Parma'),3337565728,{flag:'right',playerId:'p-matija-frigan',mode:'outlet'}).state;
    const old = active.live!.h1Play!;
    const goal = old.find(e => e.defensiveCornerChance && e.goal && e.plus)!;
    expect(goal).toBeDefined();
    for (const offset of [0,1]) {
      const plus = goal.plus!-offset;
      const changed = seeded(883,() => changeLive(active,goal.minute,{kind:'defensiveCorner',order:null},plus))!;
      expect(changed.live!.defensiveCorner).toBeUndefined();
      expect(changed.live!.defensiveCornerUsed).toBe(true);
      const visible = (e:PlayEvent) => clock(e) <= clock({minute:goal.minute,plus});
      expect(changed.live!.h1Play!.filter(visible)).toEqual(old.filter(visible));
      expect(changed.live!.h1Play!.some(e => e.goal && e.defensiveCornerChance === goal.defensiveCornerChance)).toBe(offset===0);
      const after = seeded(911,() => startSecondHalf(JSON.parse(JSON.stringify(changed))))!;
      expect(sources(after.live!.h2Play!)).toHaveLength(0);
    }
  });

  it('saves the actual added minute and protects a reached 90+3 counter after a reload and stale edit', () => {
    const h1 = first(fresh('Brentford'),72,{flag:'left',playerId:'p-igor-thiago',mode:'outlet'}).state;
    const half = markLiveMinute(h1,45);
    expect(half.live).not.toHaveProperty('minutePlus');
    expect(savedLiveMinutePlus(half.live)).toBeUndefined();
    const shown = markLiveMinute(half,45,0);
    expect(savedLiveMinutePlus(JSON.parse(JSON.stringify(shown.live)))).toBe(0);
    const firstBoard = markLiveMinute(shown,45,1);
    expect(savedLiveMinutePlus(firstBoard.live)).toBe(1);
    const second = seeded(204429183,() => startSecondHalf(firstBoard))!;
    expect(second.live!.minute).toBe(46);
    expect(second.live).not.toHaveProperty('minutePlus');
    const saved = markLiveMinute(second,90,3);
    const reloaded: CareerState = JSON.parse(JSON.stringify(saved));
    const events = reloaded.live!.h2Play!;
    const source = sources(events).find(e => e.minute===90 && e.plus===3 && e.who==='Savinho')!;
    expect(source.defensiveCorner!.outcome).toBe('counter-shot');
    expect(opportunities(events).filter(e=>e.defensiveCornerChance===source.defensiveCorner!.id)).toHaveLength(1);
    expect(savedLiveMinutePlus(reloaded.live)).toBe(3);
    for (const invalid of [-1,0.5,5,NaN]) {
      expect(savedLiveMinutePlus({...reloaded.live!,minutePlus:invalid})).toBeUndefined();
    }
    expect(savedLiveMinutePlus({...reloaded.live!,minute:89})).toBeUndefined();
    expect(markLiveMinute(reloaded,89)).toBe(reloaded);
    expect(markLiveMinute(reloaded,90,0)).toBe(reloaded);
    expect(savedLiveMinutePlus(markLiveMinute(reloaded,90,999).live)).toBe(4);
    const off = changeLive(reloaded,90,{kind:'defensiveCorner',order:null},0)!;
    expect(savedLiveMinutePlus(off.live)).toBe(3);
    expect(off.live!.h2Play!.filter(e=>clock(e)<=9003)).toEqual(events.filter(e=>clock(e)<=9003));
    const result = seeded(45,() => resumeMatch(off));
    expect(result.report!.detail!.play!.filter(e=>e.kind==='shot' && e.defensiveCornerChance===source.defensiveCorner!.id)).toHaveLength(1);
    expect(result.state.week).toBe(second.week+1);

    // A tied final reaches a new period at the same base minute as the previous board.
    const tied = structuredClone(reloaded);
    tied.calendar[tied.week] = {...tied.calendar[tied.week],type:'uclKo',uclRound:'F'};
    tied.uclDraw.F = tied.live!.opponent;
    tied.uclKoRound = 'F';
    Object.assign(tied.live!,{myGoals:0,oppGoals:0,h2My:[],h2Opp:[]});
    const extra = seeded(98,() => startExtraTime(tied))!;
    expect(extra.live!.et).toEqual({from:90,to:120});
    expect(extra.live).not.toHaveProperty('minutePlus');
    expect(savedLiveMinutePlus(extra.live)).toBeUndefined();
  });

  it('settles two different decisions on the identical corner and restores an unspent future shot when the assignment ends', () => {
    const career = fresh('Brentford'), seed = 443779575;
    const order: Order = {flag:'left',playerId:'p-igor-thiago',mode:'outlet'};
    const ordinary = first(career,seed).state, outlet = first(career,seed,order).state;
    const contest = first(career,seed,{...order,mode:'contest'}).state;
    const target = (state: CareerState) => state.live!.h1Play!.find(e=>e.kind==='corner' && e.minute===31 && e.who==='Savinho' && e.flank==='left')!;
    expect(target(ordinary)).toBeDefined();
    const goal = target(outlet).defensiveCorner!, clear = target(contest).defensiveCorner!;
    expect(goal.id).toBe(clear.id);
    expect(goal.outcome).toBe('counter-shot');
    expect(clear.outcome).toBe('cleared');
    const ordinaryShot = ordinary.live!.h1Play!.find(e=>e.kind==='shot' && e.side==='opp' && e.minute>=31 && e.minute<=37)!;
    expect(ordinaryShot).toBeDefined();
    for (const reserve of [null, {...ordinaryShot,side:'me'}, {...ordinaryShot,goal:true},
      {...ordinaryShot,xg:25}, {...ordinaryShot,minute:118}]) {
      const malformed = structuredClone(outlet);
      Object.assign(target(malformed),{defensiveCornerReserve:reserve});
      const bytes = JSON.stringify(malformed);
      expect(changeLive(malformed,30,{kind:'defensiveCorner',order:null})).toBeNull();
      expect(JSON.stringify(malformed)).toBe(bytes);
    }
    expect(outlet.live!.h1My!.some(s=>s.defensiveCornerChance===goal.id)).toBe(true);
    expect(contest.live!.h1My!.some(s=>s.defensiveCornerChance===goal.id)).toBe(false);
    const old = Math.random;
    Math.random = () => { throw Error('A defensive corner instruction drew fresh match randomness'); };
    try {
      const before = changeLive(outlet,30,{kind:'defensiveCorner',order:null})!;
      expect(before.live!.h1Play).toContainEqual(ordinaryShot);
      expect(before.live!.h1Play!.some(e=>e.defensiveCornerChance===goal.id)).toBe(false);
      const after = changeLive(outlet,31,{kind:'defensiveCorner',order:null})!;
      expect(after.live!.h1Play).not.toContainEqual(ordinaryShot);
      expect(after.live!.h1Play!.filter(e=>e.minute<=31)).toEqual(outlet.live!.h1Play!.filter(e=>e.minute<=31));
    } finally { Math.random = old; }
  });
});
