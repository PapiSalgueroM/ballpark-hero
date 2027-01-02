import { describe, expect, it } from 'vitest';
import {
  benchFor, changeLive, changeRoom, defensiveCornerPlayers, dismissalPlanPlayers, dismissalTrigger, FORMATIONS,
  liveGoneIds, loadCareer, matchCaptainAt, markLiveMinute, pitchLineOf, playNextEntry, resolveDismissalPlan, resumeMatch,
  startCareer, startSecondHalf, stopsLeftOf, stopsUsed, trimCareer, type CareerState,
} from '@/lib/clubManager';
import { activeWarmups, canOrderClock, clockOrderAt, warmupRemaining } from '@/lib/clubManagerTouchline';
import { playedBy } from '@/lib/clubManagerClock';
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

  // Same 64 draws per plan and club. Interleave them across independent
  // examples so each tests both tactics in both games. The four comparisons
  // must hold in every group, which also guarantees them for the sum.
  const groups = 8;
  it.each(Array.from({ length: groups }, (_, index) => index + 1))(
    'keeping an outlet creates more real chances and goals for both clubs after matched dismissals, group %i', first => {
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
          for (let i = first; i <= 64; i += groups) {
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
    },
  );

  it('checks both swaps before spending the final window or drawing a new half', () => {
    let game = kickoff(ground(), 9067, rebuild);
    const pair = (i: number, minute: number) => ({
      outId: defensiveCornerPlayers(game, minute).filter(p =>
        game.live!.startXi.includes(p.id) && p.id !== rebuild.outletId)[i].id,
      inId: benchFor(game).filter(p => p.position !== 'GK' && p.id !== rebuild.defenderId)[i].id,
    });
    for (const [i, minute] of [2, 4].entries()) {
      game = seeded(133027 + i, () => changeLive(game, minute, { kind: 'sub', ...pair(0, minute) }))!;
    }
    game = loadCareer(JSON.stringify(trimCareer(game)))!;
    const first = pair(0, 6), second = pair(1, 6);
    const both = { kind: 'doubleSub' as const, first, second };
    const saved = JSON.stringify(game);
    expect(changeRoom(game, game.live!, 6)).toMatchObject({ subsLeft: 3, stopsLeft: 1, open: true });
    const before = seeded(431, () => Math.random());
    const after = seeded(431, () => {
      expect(changeLive(game, 3, both)).toBeNull();
      expect(changeLive(game, 6, both, 1)).toBeNull();
      for (const bad of [
        { ...second, inId: first.inId }, { ...second, outId: first.outId },
        { ...second, outId: first.inId }, { ...second, inId: first.outId },
        { ...second, inId: game.live!.subs![0].offId! }, { ...second, inId: 'missing' },
      ]) expect(changeLive(game, 6, { ...both, second: bad })).toBeNull();
      const limited = structuredClone(game);
      limited.live!.uclSquad = limited.squad.map(p => p.id).filter(id => id !== second.inId);
      expect(changeLive(limited, 6, both)).toBeNull();
      return Math.random();
    });
    expect(after).toBe(before);
    expect(JSON.stringify(game)).toBe(saved);

    const result = seeded(133029, () => changeLive(game, 6, both))!;
    const reopened = loadCareer(JSON.stringify(trimCareer(result)))!;
    expect(reopened.live!.subs!.slice(-2)).toMatchObject([first, second].map(pair => ({
      offId: pair.outId, onId: pair.inId, minute: 6, stop: true,
    })));
    expect(reopened.live!.onPitch).toEqual(game.live!.onPitch.map(id =>
      id === first.outId ? first.inId : id === second.outId ? second.inId : id));
    expect(stopsUsed(reopened.live!)).toBe(3);
    expect(changeRoom(reopened, reopened.live!, 6)).toMatchObject({ subsLeft: 1, stopsLeft: 0, open: true });
    expect(changeRoom(reopened, reopened.live!, 7).open).toBe(false);
    expect(changeLive(reopened, 6, both)).toBeNull();
    game = reopened;
    const overLimit = { ...both, first: pair(0, 6), second: pair(1, 6) };
    expect(changeLive(game, 6, overLimit)).toBeNull();
    expect(changeLive(game, 46, overLimit)).toBeNull();
    expect(game.live!.subsUsed).toBe(4);
  });

  it('records both half-time swaps without using a stop', () => {
    const game = kickoff(ground(), 9067, rebuild);
    const [a, b] = defensiveCornerPlayers(game, 46);
    const [x, y] = benchFor(game);
    const next = changeLive(game, 46, { kind: 'doubleSub',
      first: { outId: a.id, inId: x.id }, second: { outId: b.id, inId: y.id },
    })!;
    expect(changeRoom(next, next.live!, 47)).toMatchObject({ subsLeft: 3, stopsLeft: 3, open: true });
    expect(next.live!.subs!.map(s => s.minute)).toEqual([46, 46]);
  });

  it('keeps the final substitution window open for a second change at the same clock after reload', () => {
    let game = kickoff(ground(), 9067, rebuild);
    const nextChange = (minute: number) => {
      const out = defensiveCornerPlayers(game, minute).find(p =>
        game.live!.startXi.includes(p.id) && p.id !== rebuild.outletId)!;
      const sub = benchFor(game, out.id).find(p => p.id !== rebuild.defenderId && p.position !== 'GK')!;
      return { kind: 'sub' as const, outId: out.id, inId: sub.id };
    };
    for (const [i, minute] of [2, 4, 6].entries()) {
      const change = nextChange(minute);
      game = seeded(133027 + i, () => changeLive(game, minute, change))!;
      expect(stopsLeftOf(game)).toBe(2 - i);
    }
    const saved = JSON.stringify(trimCareer(game));
    game = loadCareer(saved)!;
    expect(game.live!.subs).toHaveLength(3);
    expect(changeRoom(game, game.live!, 6)).toMatchObject({ subsLeft: 2, stopsLeft: 0, open: true });
    expect(changeRoom(game, game.live!, 7)).toMatchObject({ subsLeft: 2, stopsLeft: 0, open: false });
    const second = nextChange(6);
    expect(changeLive(game, 7, second)).toBeNull();
    expect(JSON.stringify(trimCareer(game))).toBe(saved);
    const changed = seeded(133030, () => changeLive(game, 6, second))!;
    const reopened = loadCareer(JSON.stringify(trimCareer(changed)))!;
    expect(reopened.live!.subs.map(s => s.minute)).toEqual([2, 4, 6, 6]);
    expect(stopsUsed(reopened.live!)).toBe(3);
    expect(changeRoom(reopened, reopened.live!, 7)).toMatchObject({ subsLeft: 1, stopsLeft: 0, open: false });
    expect(changeRoom(reopened, reopened.live!, 46)).toMatchObject({ subsLeft: 1, stopsLeft: 0, open: true });
    expect(changeLive(reopened, 6, second)).toBeNull();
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

describe('match captain', () => {
  const handTo = (playerId: string) => ({ kind: 'captain' as const, playerId });
  const eligible = (game: CareerState) => game.squad.filter(p =>
    !p.onLoan && game.live!.startXi.includes(p.id) && p.id !== matchCaptainAt(game, game.live!, 0)?.id);

  it.each([false, true])('hands over without a reroll or a substitution, at the weekly recovery cap %s', atCap => {
    const game = kickoff(ground(), 9067);
    const [next, other] = eligible(game);
    // Below 70 the weekly dressing-room recovery rounds and stops at 70.
    // Also exercise the full one-point transfer outside the recovery band.
    if (!atCap) other.morale = 82;
    const before = JSON.stringify(game);
    const sample = seeded(431, () => Math.random());
    const { edited, draw } = seeded(431, () => {
      const edited = changeLive(game, 6, handTo(next.id))!;
      return { edited, draw: Math.random() };
    });
    expect(draw).toBe(sample);
    expect(JSON.stringify(game)).toBe(before);
    expect(edited.live).toEqual({ ...game.live, minute: 6, captainChanges: [{ minute: 6, playerId: next.id }] });
    expect(edited.setPieces).toEqual(game.setPieces);
    expect(changeRoom(edited, edited.live!, 6)).toEqual(changeRoom(game, game.live!, 6));
    expect(changeLive(edited, 5, handTo(other.id))).toBeNull();
    expect(changeLive(edited, 6, handTo(next.id))).toBeNull();
    const replaced = changeLive(edited, 6, handTo(other.id))!;
    expect(replaced.live!.captainChanges).toHaveLength(1);
    const saved = loadCareer(JSON.stringify(trimCareer(replaced)))!;
    expect(matchCaptainAt(saved, saved.live!, 5)?.id).toBe(matchCaptainAt(game, game.live!, 5)?.id);
    expect(matchCaptainAt(saved, saved.live!, 6)?.id).toBe(other.id);
    const result = seeded(1113, () => resumeMatch(saved));
    const regular = seeded(1113, () => resumeMatch(game));
    expect(result.report!.events.filter(s => s.includes('with the armband'))).toEqual([
      other.name + ' finished the match with the armband.',
    ]);
    expect(result.state.setPieces).toEqual(regular.state.setPieces);
    const morale = (s: CareerState, id: string) => s.squad.find(p => p.id === id)!.morale;
    if (atCap) {
      expect(morale(regular.state, other.id)).toBe(69.1);
      expect(morale(result.state, other.id)).toBe(70);
    } else {
      expect(morale(regular.state, other.id)).toBeGreaterThan(70);
      expect(morale(result.state, other.id)).toBe(morale(regular.state, other.id) + 1);
    }
    expect(morale(result.state, next.id)).toBe(morale(regular.state, next.id));
  });

  it('does not let a benched, loaned, unregistered or dismissed player wear it, even in a damaged save', () => {
    const game = kickoff(ground(), suazo);
    const live = game.live!;
    const sent = live.h1Cards!.find(c => c.kind === 'red')!.id!;
    const player = eligible(game).find(p => p.id !== sent)!;
    const regular = matchCaptainAt(game, live, 1)!;
    for (const id of [benchFor(game)[0].id, 'unknown', '']) {
      expect(changeLive(game, 1, handTo(id))).toBeNull();
    }
    const loaned = JSON.parse(JSON.stringify(game));
    loaned.squad.find((p: { id: string }) => p.id === player.id).onLoan = true;
    expect(changeLive(loaned, 1, handTo(player.id))).toBeNull();
    const excluded = { ...game, live: { ...live, uclSquad: live.startXi.filter(id => id !== player.id) } };
    expect(changeLive(excluded, 1, handTo(player.id))).toBeNull();
    const order = { minute: 1, playerId: player.id };
    for (const bad of [{ ...order, plus: 1 }, { ...order, minute: 12 }, { ...order, playerId: 'unknown' }]) {
      expect(matchCaptainAt(game, { ...live, minute: 2, captainChanges: [bad] }, 20)?.id).toBe(regular.id);
    }
    const leader = regular.id === sent ? game : changeLive(game, 1, handTo(sent))!;
    expect(matchCaptainAt(leader, leader.live!, 13)?.id).toBe(sent);
    expect(matchCaptainAt(leader, leader.live!, 14)?.id).not.toBe(sent);
    expect(changeLive(leader, 14, handTo(sent))).toBeNull();
  });

  it('uses the actual added-time board and respects an injury before an appointment', () => {
    const start = kickoff(ground(), 9067);
    const [next, other] = eligible(start);
    const game = { ...start, live: { ...start.live!, added: { ...start.live!.added!, h1: 4 } } };
    const assigned = changeLive(game, 45, handTo(next.id), 2)!;
    expect(matchCaptainAt(assigned, assigned.live!, 45, 1)?.id).not.toBe(next.id);
    expect(matchCaptainAt(assigned, assigned.live!, 45, 2)?.id).toBe(next.id);
    expect(changeLive(assigned, 45, handTo(other.id), 1)).toBeNull();
    expect(changeLive(assigned, 45, handTo(other.id), 5)).toBeNull();
    const hurt = JSON.parse(JSON.stringify(assigned));
    hurt.live.h1Injuries = [{ minute: 45, plus: 3, id: next.id }];
    expect(matchCaptainAt(hurt, hurt.live, 45, 2)?.id).toBe(next.id);
    expect(matchCaptainAt(hurt, hurt.live, 45, 3)?.id).not.toBe(next.id);
    expect(changeLive(hurt, 45, handTo(next.id), 3)).toBeNull();
  });
});

describe('preparing a substitute', () => {
  const prepare = (playerId: string, start = true) => ({ kind: 'warmup' as const, playerId, start });

  it('keeps the original draw and stop, limits the line to three and handles recalls and old saves', () => {
    const game = kickoff(ground(), 9067), before = JSON.stringify(game);
    const [a, b, c, d] = benchFor(game).slice(0, 4);
    const first = seeded(441, () => {
      const state = changeLive(game, 1, prepare(a.id))!;
      return { state, draw: Math.random() };
    });
    expect(first.draw).toBe(seeded(441, () => Math.random()));
    expect(first.state.live).toEqual({ ...game.live, minute: 1, warmups: [{ playerId: a.id, minute: 1 }] });
    expect(JSON.stringify(game)).toBe(before);
    const second = changeLive(first.state, 2, prepare(b.id))!;
    const saved = loadCareer(JSON.stringify(trimCareer(changeLive(second, 3, prepare(c.id))!)))!;
    expect(saved.live!.warmups).toHaveLength(3);
    expect(changeLive(saved, 4, prepare(d.id))).toBeNull();
    expect(changeLive(saved, 4, prepare(a.id))).toBeNull();
    expect(changeLive(saved, 1, prepare(a.id, false))).toBeNull();
    const recalled = changeLive(saved, 4, prepare(b.id, false))!;
    expect(changeLive(recalled, 5, prepare(b.id, false))).toBeNull();
    const replacement = changeLive(recalled, 5, prepare(d.id))!;
    expect(replacement.live!.warmups!.map(row => row.playerId)).toEqual([a.id, c.id, d.id]);
    expect(changeRoom(replacement, replacement.live!, 5)).toEqual(changeRoom(game, game.live!, 5));
    expect(changeLive(game, 1, prepare(game.live!.startXi[0]))).toBeNull();
    expect(changeLive(game, 1, prepare('unknown'))).toBeNull();
    const cup = { ...game, live: { ...game.live!, uclSquad: [...game.live!.startXi, a.id] } };
    expect(changeLive(cup, 1, prepare(b.id))).toBeNull();
    expect(changeLive(cup, 1, prepare(a.id))).not.toBeNull();
    expect(loadCareer(before)!.live!.warmups).toBeUndefined();
  });

  it('charges two less only for a ready entrant with the same double sub, result and next fixture', () => {
    const game = kickoff(ground(), 9067);
    const [a, b] = benchFor(game).filter(p => p.position !== 'GK');
    const [x, y] = defensiveCornerPlayers(game, 7);
    const swap = { kind: 'doubleSub' as const, first: { outId: x.id, inId: a.id }, second: { outId: y.id, inId: b.id } };
    const ready = changeLive(changeLive(game, 2, prepare(a.id))!, 3, prepare(b.id))!;
    const play = (start: CareerState) => {
      const next = seeded(1731, () => changeLive(start, 7, swap))!;
      const saved = loadCareer(JSON.stringify(trimCareer(next)))!;
      const result = seeded(309, () => resumeMatch(saved));
      return { next, saved, result };
    };
    const cold = play(game), warm = play(ready);
    expect(warm.saved.live!.warmups).toBeUndefined();
    expect(warm.saved.live!.subs![0].warmedFrom).toEqual({ playerId: a.id, minute: 2 });
    expect(warm.saved.live!.subs![1].warmedFrom).toBeUndefined();
    expect(warm.saved.live!.h1Play).toEqual(cold.saved.live!.h1Play);
    expect(stopsUsed(warm.saved.live!)).toBe(1);
    expect(changeLive(warm.saved, 8, prepare(x.id))).toBeNull();
    const after = (snapshot: CareerState, id: string) => snapshot.squad.find(p => p.id === id)!.fitness;
    expect(after(warm.result.state, a.id)).toBe(after(cold.result.state, a.id) + 2);
    expect(after(warm.result.state, b.id)).toBe(after(cold.result.state, b.id));
    expect(warm.result.report!.events.filter(t => t.includes('warmed up'))).toHaveLength(1);
    expect(warm.result.state.week).toBe(cold.result.state.week);
    expect(warm.result.state.live).toBeFalsy();
  });

  it('counts stoppage minutes once, ignores future preparation and rejects a closed window', () => {
    const game = kickoff(ground(), 9067);
    const live = { ...game.live!, added: { h1: 3, h2: 6 }, minute: 45, minutePlus: 2 };
    expect(warmupRemaining(live, { minute: 42 }, { minute: 45, plus: 1 })).toBe(1);
    expect(warmupRemaining(live, { minute: 42 }, { minute: 45, plus: 2 })).toBe(0);
    expect(warmupRemaining(live, { minute: 45, plus: 1 }, { minute: 47 })).toBe(1);
    expect(warmupRemaining(live, { minute: 45, plus: 4 }, { minute: 49 })).toBeUndefined();
    const [player] = benchFor(game);
    const bad = { ...live, warmups: [{ minute: 50, playerId: player.id }] };
    expect(activeWarmups(bad, { minute: 60 }, [player])).toEqual([]);
    const held = { ...game, live: { ...live, subsUsed: 5 } };
    expect(changeLive(held, 45, prepare(player.id), 3)).toBeNull();
    expect(changeLive({ ...game, live }, 45, prepare(player.id), 1)).toBeNull();
  });
});

describe('late clock orders', () => {
  const call = (plan: 'protect' | 'hurry') => ({ kind: 'manageClock' as const, plan });
  const match = () => seeded(192, () => startSecondHalf(kickoff(ground(), 9067)))!;

  it('changes only future chances, respects a later tactical edit and permits one order per period', () => {
    const game = match(), live = game.live!, old = JSON.stringify(game);
    expect(changeLive(game, 69, call('protect'))).toBeNull();
    expect(changeLive(game, 70, call('hurry'), 1)).toBeNull();
    const protect = seeded(43, () => changeLive(game, 70, call('protect')))!;
    const hurry = seeded(43, () => changeLive(game, 70, call('hurry')))!;
    const saved = loadCareer(JSON.stringify(trimCareer(protect)))!;
    expect(JSON.stringify(game)).toBe(old);
    for (const state of [saved, hurry]) {
      expect(state.live!.h2Play!.filter(playedBy(70))).toEqual(live.h2Play!.filter(playedBy(70)));
      expect(state.live!.h1Play).toEqual(live.h1Play);
      expect(state.live!.subs).toEqual(live.subs);
      expect(state.live!.h2Segs![0]).toEqual({ ...live.h2Segs![0], to: 70 });
      expect(changeLive(state, 71, call('hurry'))).toBeNull();
      expect(changeLive(state, 70, call('protect'))).toBeNull();
      expect(changeLive(state, 69, call('protect'))).toBeNull();
    }
    const slow = saved.live!.h2Segs!.at(-1)!, fast = hurry.live!.h2Segs!.at(-1)!;
    expect(slow.lamMine / fast.lamMine).toBeCloseTo(0.76 / 1.16, 6);
    expect(slow.lamOpp / fast.lamOpp).toBeCloseTo(0.88 / 1.24, 6);
    const changed = seeded(121, () => changeLive(saved, 71, { kind: 'shape', mentality: 'defensive' }))!;
    expect(changed.live!.clockOrders).toEqual(saved.live!.clockOrders);
    const settled = seeded(222, () => resumeMatch(changed));
    expect(settled.report!.events.filter(t => t.includes('Slow it down'))).toHaveLength(1);
  });

  it('preserves a saved board, refuses the whistle and starts extra time without a stale instruction', () => {
    const game = match(), live = game.live!, board = live.added!.h2!;
    const late = markLiveMinute(game, 90, 1);
    expect(changeLive(late, 90, call('hurry'), 0)).toBeNull();
    expect(changeLive(late, 90, call('protect'), board)).toBeNull();
    const change = seeded(51, () => changeLive(late, 90, call('protect'), 1))!;
    const saved = loadCareer(JSON.stringify(trimCareer(change)))!;
    expect(saved.live!.clockOrders?.second).toEqual({ minute: 90, plus: 1, plan: 'protect' });
    expect(saved.live!.h2Play!.filter(playedBy(90, 1))).toEqual(live.h2Play!.filter(playedBy(90, 1)));
    expect(changeLive(saved, 90, call('hurry'), 1)).toBeNull();
    const extra = { ...saved.live!, et: { from: 90, to: 120 }, minute: 96 };
    expect(clockOrderAt(extra, { minute: 96 })).toBeUndefined();
    expect(canOrderClock(extra, { minute: 96 })).toBe(true);
    expect(clockOrderAt(extra, { minute: 90, plus: 1 }, false)?.plan).toBe('protect');
  });
});
