import { describe, expect, it } from 'vitest';
import {
  benchFor, changeLive, changeRoom, defensiveCornerPlayers, dismissalPlanPlayers, dismissalTrigger, FORMATIONS,
  liveGoneIds, markLiveMinute, pitchLineOf, playNextEntry, resolveDismissalPlan, resumeMatch,
  startCareer, startSecondHalf, type CareerState,
} from '@/lib/clubManager';
import type { DismissalPlan } from '@/lib/clubManagerDismissalPlan';

function seeded<T>(start: number, run: () => T): T {
  let seed = start;
  const previous = Math.random;
  Math.random = () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  try { return run(); } finally { Math.random = previous; }
}

const ground = (club = 'Sevilla') => seeded(12207,() => startCareer(club));
const suazo = 3668339987;
const rebuild: DismissalPlan = {mode:'rebuild',outletId:'p-lucas-stassin',defenderId:'p-julio-diaz',decision:'ask'};
const keepHigh: DismissalPlan = {mode:'outlet',outletId:rebuild.outletId,decision:'ask'};
const kickoff = (start: CareerState, seed: number, dismissalPlan?: DismissalPlan) =>
  seeded(seed,() => playNextEntry(start,{dismissalPlan,varReviews:['goal']})).state;

describe('competitive red-card responses', () => {
  it('takes the first confirmed own outfield dismissal at its real clock', () => {
    const start = ground(), options = dismissalPlanPlayers(start);
    expect(options.outlets.map(p=>p.id)).toContain(rebuild.outletId);
    expect(options.defenders.map(p=>p.id)).toContain(rebuild.defenderId);
    const game = kickoff(start,suazo,rebuild), raw = JSON.stringify(game);
    expect(dismissalTrigger(game,13)).toBeNull();
    expect(resolveDismissalPlan(game,13,0,'apply')).toBeNull();
    expect(JSON.stringify(game)).toBe(raw);
    expect(dismissalTrigger(game,14)).toMatchObject({kind:'red',name:'Gabriel Suazo',minute:14});

    const opposing = kickoff(start,3041712678,rebuild);
    const second = seeded(3041712679,()=>startSecondHalf(opposing))!;
    expect(second.live!.h2OppCards!.some(c=>c.kind==='red' && c.name==='Nicolás Valentini')).toBe(true);
    expect(dismissalTrigger(second,90)).toBeNull();
    const addedStart = ground('Brentford');
    const addedPlan: DismissalPlan = {mode:'outlet',outletId:dismissalPlanPlayers(addedStart).outlets[0].id,decision:'ask'};
    const added = seeded(3781345304,()=>startSecondHalf(kickoff(addedStart,3781345303,addedPlan)))!;
    expect(dismissalTrigger(added,90,3)).toBeNull();
    expect(dismissalTrigger(added,90,4)).toMatchObject({name:'Michael Kayode',minute:90,plus:4});
  });

  it('makes the named legal change or keeps the named outlet, with ten real active players in both shapes', () => {
    const start = ground();
    for (const plan of [rebuild,keepHigh]) {
      const old = kickoff(start,suazo,plan);
      const before = JSON.stringify(old);
      const result = seeded(928,()=>resolveDismissalPlan(old,14,0,'apply'))!;
      expect(JSON.stringify(old)).toBe(before);
      const live = result.live!, used = live.dismissalReceipt!;
      expect(used).toMatchObject({status:'applied',mode:plan.mode,minute:14,sentOff:{id:'p-gabriel-suazo'},outlet:{id:plan.outletId}});
      const gone = liveGoneIds(live,14), formation = FORMATIONS[live.formationIndex!];
      const field = live.onPitch.flatMap((id,index)=>gone.has(id) ? [] : [{id,line:pitchLineOf(formation.slots[index])}]);
      expect(new Set(field.map(p=>p.id)).size).toBe(10);
      expect(field.some(p=>p.id===used.sentOff.id)).toBe(false);
      expect(live.formChanges!.at(-1)!.order).toEqual(live.onPitch);
      const counts = ['defence','midfield','attack'].map(line=>field.filter(p=>p.line===line).length);
      if (plan.mode === 'rebuild') {
        expect(used).toMatchObject({shape:'4-4-1',defender:{id:'p-julio-diaz',name:'Julio Díaz'}});
        expect(counts).toEqual([4,4,1]);
        expect(live.mentality).toBe('defensive');
        expect(live.subsUsed).toBe(1);
        expect(live.subs).toContainEqual(expect.objectContaining({offId:plan.outletId,onId:plan.defenderId,minute:14}));
        expect(field).toContainEqual({id:plan.defenderId,line:'defence'});
        expect(field.some(p=>p.id===plan.outletId)).toBe(false);
        expect(changeRoom(result,live,15).stopsLeft).toBe(2);
      } else {
        expect(used.shape).toBe('3-4-2');
        expect(counts).toEqual([3,4,2]);
        expect(live.mentality).toBe('attacking');
        expect(live.subsUsed).toBe(0);
        expect(field).toContainEqual({id:plan.outletId,line:'attack'});
        expect(changeRoom(result,live,15).stopsLeft).toBe(3);
      }
      const seen = (events: {minute:number}[]|undefined) => events?.filter(e=>e.minute<=14);
      expect(seen(live.h1Play)).toEqual(seen(old.live!.h1Play));
      expect(seen(live.h1Cards)).toEqual(seen(old.live!.h1Cards));
      const restored: CareerState = JSON.parse(JSON.stringify(result));
      expect(dismissalTrigger(restored,20)).toBeNull();
      expect(resolveDismissalPlan(restored,20,0,'apply') ?? restored).toEqual(restored);
      const second = seeded(8103,()=>startSecondHalf(restored))!;
      const settled = seeded(741,()=>resumeMatch(second));
      expect(settled.report!.detail!.dismissalReceipt).toEqual(used);
      expect(settled.report!.detail!.cards.filter(c=>c.kind==='red' && c.id===used.sentOff.id)).toHaveLength(1);
      expect(settled.state.week).toBe(start.week+1);
    }
  });

  it('can stand down without making a substitution or redrawing any football', () => {
    const game = kickoff(ground(),suazo,rebuild), before = JSON.stringify(game);
    const old = Math.random;
    Math.random = () => { throw Error('Standing down should not redraw play'); };
    try {
      const declined = resolveDismissalPlan(game,14,0,'keep')!;
      expect(JSON.stringify(game)).toBe(before);
      expect(declined.live!.dismissalReceipt).toMatchObject({status:'stood-down',minute:14,sentOff:{id:'p-gabriel-suazo'}});
      expect(declined.live!.h1Play).toEqual(game.live!.h1Play);
      expect(declined.live!.onPitch).toEqual(game.live!.onPitch);
      expect(declined.live!.subsUsed).toBe(0);
      expect(dismissalTrigger(declined,30)).toBeNull();
    } finally { Math.random = old; }
  });

  it('holds a watched decision through skip and reload, while Quick honors the same named choice automatically', () => {
    const start = ground(), game = kickoff(start,suazo,rebuild);
    for (const attempted of [startSecondHalf(game)!,resumeMatch(game).state,markLiveMinute(game,44)]) {
      expect(attempted.week).toBe(start.week);
      expect(attempted.live!.minute).toBe(14);
      expect(attempted.live!.dismissalReceipt).toBeUndefined();
      expect(dismissalTrigger(JSON.parse(JSON.stringify(attempted)),14)?.id).toBe('p-gabriel-suazo');
    }
    for (const plan of [rebuild,keepHigh]) {
      const quick = seeded(suazo,()=>playNextEntry(start,{skipHalftime:true,dismissalPlan:plan,varReviews:['goal']}));
      const receipt = quick.report!.detail!.dismissalReceipt!;
      expect(receipt).toMatchObject({status:'applied',mode:plan.mode,minute:14,sentOff:{id:'p-gabriel-suazo'},outlet:{id:plan.outletId}});
      expect(quick.report!.detail!.subs.filter(sub=>sub.minute===14 && sub.off==='Lucas Stassin' && sub.on==='Julio Díaz')).toHaveLength(plan.mode==='rebuild'?1:0);
      expect(quick.state.week).toBe(start.week+1);
    }
    const invalid = {...rebuild,defenderId:rebuild.outletId};
    const rejected = playNextEntry(start,{dismissalPlan:invalid});
    expect(rejected.blocked).toBe('dismissal-plan-unavailable');
    expect(rejected.state).toEqual(start);
  });

  it('refuses a late restart, the final whistle or a goalkeeper dismissal without spending a substitution', () => {
    const initial = ground('Brentford');
    const plan: DismissalPlan = {mode:'outlet',outletId:dismissalPlanPlayers(initial).outlets[0].id,decision:'ask'};
    const added = seeded(3781345304,()=>startSecondHalf(kickoff(initial,3781345303,plan)))!;
    // Close the actual 90+4 card's board at that incident to exercise a terminal restart.
    const terminal = structuredClone(added);
    terminal.live!.added!.h2 = 4;
    expect(resolveDismissalPlan(terminal,90,4)).toBeNull();
    expect(resolveDismissalPlan(terminal,90,4,'apply')!.live!.dismissalReceipt?.status).toBe('unavailable');
    const normal = kickoff(ground(),suazo,rebuild);
    const stale = structuredClone(normal);
    stale.live!.minute = 23;
    const expired = resolveDismissalPlan(stale,23,0,'apply')!;
    expect(expired.live!.dismissalReceipt).toMatchObject({status:'unavailable',minute:14});
    expect(expired.live!.h1Play).toEqual(stale.live!.h1Play);
    expect(expired.live!.subsUsed).toBe(0);
    const keeperCase = structuredClone(normal), keeper = keeperCase.squad.find(p=>p.position==='GK' && keeperCase.live!.onPitch.includes(p.id))!;
    const card = keeperCase.live!.h1Cards!.find(c=>c.kind==='red')!;
    Object.assign(card,{id:keeper.id,name:keeper.name});
    const held = resolveDismissalPlan(keeperCase,14,0,'apply')!;
    expect(held.live!.dismissalReceipt).toMatchObject({status:'unavailable',sentOff:{id:keeper.id}});
    expect(held.live!.subsUsed).toBe(0);

    const two = ground('Parma');
    const interim = kickoff(two,4190203669);
    const second = seeded(4190203670,()=>startSecondHalf(interim))!;
    expect([...(second.live!.h1Cards ?? []),...(second.live!.h2Cards ?? [])].filter(c=>c.kind==='red').map(c=>c.minute)).toEqual([32,77]);
    second.live!.dismissalPlan = {mode:'outlet',outletId:dismissalPlanPlayers(two).outlets[0].id,decision:'ask'};
    second.live!.minute = 77;
    const oldClock = resolveDismissalPlan(second,77,0,'apply')!;
    expect(oldClock.live!.dismissalReceipt).toMatchObject({status:'unavailable',minute:32,sentOff:{name:'Emanuele Valeri'}});
    expect(oldClock.live!.h2Play).toEqual(second.live!.h2Play);
  });

  it('keeping an outlet creates more real chances and goals for both clubs after matched dismissals', () => {
    const total = () => ({ shots:0, faced:0, scored:0, conceded:0 });
    const rebuilds = total(), outlets = total();
    const contexts = [
      {club:'Sevilla',seed:suazo,minute:14}, {club:'Brentford',seed:387276917,minute:9},
    ];
    for (const {club,seed,minute} of contexts) {
      const start = ground(club), players = dismissalPlanPlayers(start);
      const outletId = players.outlets.find(p=>p.id==='p-lucas-stassin')?.id ?? players.outlets[0].id;
      const defenderId = players.defenders.find(p=>p.id==='p-julio-diaz')?.id ?? players.defenders[0].id;
      const plans: DismissalPlan[] = [{mode:'rebuild',decision:'ask',outletId,defenderId},{mode:'outlet',decision:'ask',outletId}];
      for (const plan of plans) {
        const game = kickoff(start,seed,plan), counts = plan.mode==='rebuild'?rebuilds:outlets;
        expect(dismissalTrigger(game,minute)?.kind).toBe('red');
        for (let i=1;i<=64;i++) {
          const draw = Math.imul(i,2654435761) >>> 0;
          const chosen = seeded(draw,()=>resolveDismissalPlan(game,minute,0,'apply'))!;
          expect(chosen.live!.dismissalReceipt?.status).toBe('applied');
          const live = seeded(draw+117,()=>startSecondHalf(chosen))!.live!;
          const shots = [...live.h1Play!,...live.h2Play!].filter(e=>e.minute>minute && e.kind==='shot');
          counts.shots += shots.filter(e=>e.side==='me').length;
          counts.faced += shots.filter(e=>e.side==='opp').length;
          counts.scored += [...live.h1My!,...live.h2My!].filter(e=>e.minute>minute).length;
          counts.conceded += [...live.h1Opp!,...live.h2Opp!].filter(e=>e.minute>minute).length;
        }
      }
    }
    expect(outlets.shots).toBeGreaterThan(rebuilds.shots);
    expect(outlets.faced).toBeGreaterThan(rebuilds.faced);
    expect(outlets.scored).toBeGreaterThan(rebuilds.scored);
    expect(outlets.conceded).toBeGreaterThan(rebuilds.conceded);
  });

  it('honors all three substitution windows, all five changes and the availability of the named outlet', () => {
    const start = ground();
    for (const [seed,minutes] of [[133029,[2,4,6]],[133027,[2,4,6,6,6]]] as const) {
      let game = kickoff(start,9067,rebuild);
      for (const [index,minute] of minutes.entries()) {
        const out = defensiveCornerPlayers(game,minute).find(p=>game.live!.startXi.includes(p.id) && p.id!==rebuild.outletId)!;
        const sub = benchFor(game,out.id).find(p=>p.id!==rebuild.defenderId && p.id!==rebuild.outletId && p.position!=='GK')!;
        game = seeded(seed+index,()=>changeLive(game,minute,{kind:'sub',outId:out.id,inId:sub.id}))!;
      }
      expect(changeRoom(game,game.live!,22)).toMatchObject({subsLeft:5-minutes.length,stopsLeft:0,open:false});
      expect(dismissalTrigger(game,22)).toMatchObject({id:'p-felix-correia',minute:22});
      const refused = resolveDismissalPlan(markLiveMinute(game,22),22,0,'apply')!;
      expect(refused.live!.dismissalReceipt).toMatchObject({status:'unavailable',sentOff:{id:'p-felix-correia'}});
      expect(refused.live!.subs).toEqual(game.live!.subs);
    }
    const victim = kickoff(start,4203543429,{mode:'outlet',outletId:'p-ruben-vargas',decision:'ask'});
    const unavailable = resolveDismissalPlan(victim,13,0,'apply')!;
    expect(unavailable.live!.dismissalReceipt).toMatchObject({status:'unavailable',sentOff:{id:'p-ruben-vargas'}});
    expect(unavailable.live!.subsUsed).toBe(0);
  });
});
