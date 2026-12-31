import { afterEach, describe, expect, it, vi } from 'vitest';
import { DAILY_START, carryWorldComp, championsLeagueScorerRace, evalWorldComp, finishSeason, fixtureFor, loadCareer,
  playNextEntry, repairWorldComp, startCareer, startNextSeason, uclParticipant, uclProgressRank, worldCompNights,
  type CareerState } from '@/lib/clubManager';
import { dateOfEntries, entryDatesOf, seasonPlanOf, worldYearOf } from '@/lib/clubManagerCalendar';
import { keyedRng } from '@/lib/keyedRng';
import { ensureEraRosters } from '@/lib/clubManagerEras';
import { dateKey } from '@/lib/calDate';

const seeded = (key:string) => vi.spyOn(Math,'random').mockImplementation(keyedRng(key));
const copy = <T,>(value:T):T => JSON.parse(JSON.stringify(value));
afterEach(()=>vi.restoreAllMocks());

function season(s: CareerState) {
  const scores = [];
  for(let i=0;i<160;i++){
    const played = playNextEntry(s,{skipHalftime:true});
    s = played.state;
    if (played.kind === 'seasonOver') return {s,scores};
    if (played.report?.competition==='uclGroup' || played.report?.competition==='uclKo') {
      const e=s.calendar[s.week-1], report=played.report;
      const log=s.resultLog!.at(-1)!;
      const match=s.worldComps?.ucl?.mine?.[e.night?.n ?? -1];
      if (match) {
        const [mine,theirs]=log.score.split('-').map(Number);
        expect([match.h,match.a]).toEqual(log.home===false ? [theirs,mine] : [mine,theirs]);
      }
      scores.push({n:e.night?.n,opponent:log.opp,home:log.home,label:report.compLabel,pens:report.decidedBy==='pens',score:log.score});
    }
  }
  throw Error('Career did not reach its summer');
}

function verifyOpening(s: CareerState) {
  expect(uclParticipant(s)).toBe(true);
  expect(s.uclGroup).toBeNull();
  const slice=s.worldComps!.ucl!;
  expect(slice.f).toBe('l36');
  expect(new Set(slice.clubs).size).toBe(36);
  expect(slice.me).toBe(s.clubName);
  const nights=s.calendar.filter(e=>e.type==='uclNight');
  expect(nights.map(e=>e.night?.n)).toEqual(Array.from({length:17},(_,i)=>i));
  expect(s.worldComps?.uel?.clubs.some(c=>slice.clubs.includes(c))).toBe(false);
  const dates=entryDatesOf(s).map(dateKey);
  expect(dates).toEqual([...new Set(dates)].sort((a,b)=>a-b));
  const underlying=s.calendar.filter(e=>e.type!=='uclNight');
  const oldDates=dateOfEntries(worldYearOf(s),underlying,seasonPlanOf(s)).map(dateKey);
  expect(dates.filter((_,i)=>s.calendar[i].type!=='uclNight')).toEqual(oldDates);
  expect(worldCompNights(s,'ucl')?.every(p=>p.entry && s.calendar[p.at].night?.k==='ucl')).toBe(true);
  const first=fixtureFor(s,nights[0])!;
  expect(first.compLabel).toBe('Champions League · League phase, matchday 1');
  return s;
}

describe('qualified modern Champions League',()=>{
  it('uses the earned 36 club field on an actual Chelsea rollover and records both sides of eight games',()=>{
    // This pre-academy-rules save uses Date.now for youth IDs, including
    // Chelsea's reserve keeper. His ID feeds the Tottenham injury draw.
    // Fix the missing clock input at the timestamp of feedback head 08fa006c3.
    vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 11, 21, 23, 30, 30));
    seeded('nov30-2');
    const first=startCareer('Chelsea');
    expect(first.uclGroup).toBeNull();expect(first.worldComps?.ucl?.clubs.length).toBe(36);
    expect(uclParticipant(first)).toBe(false);
    const previous=finishSeason(season(first).s);
    expect(previous.summary.position).toBe(1);
    expect(previous.summary.qualifiedUcl).toBe(true);
    const second=verifyOpening(startNextSeason(previous.state));
    const saved=JSON.stringify(second.worldComps?.ucl);repairWorldComp(second,'ucl');
    expect(JSON.stringify(second.worldComps?.ucl)).toBe(saved);
    const {s,scores}=season(second), phase=scores.filter(m=>m.n!==undefined && m.n<8);
    expect(new Set(phase.map(m=>m.opponent)).size).toBe(8);expect(phase.filter(m=>m.home).length).toBe(4);
    expect(phase.every(m=>!m.pens)).toBe(true);
    expect(phase[0].home).not.toBe(phase[1].home);
    expect(phase[6].home).not.toBe(phase[7].home);
    expect(phase.slice(2).some((match,i)=>match.home===phase[i].home && match.home===phase[i+1].home)).toBe(false);
    const tournament=evalWorldComp(s,'ucl')!;
    expect(tournament.done).toBe(true);
    expect(tournament.table?.every(r=>r.w+r.d+r.l===8)).toBe(true);
    const row=tournament.table!.find(r=>r.club==='Chelsea')!;
    expect(row.gf).toBe(phase.reduce((n,m)=>n+Number(m.score.split('-')[0]),0));
    expect(row.ga).toBe(phase.reduce((n,m)=>n+Number(m.score.split('-')[1]),0));
    expect(s.worldComps?.ucl?.scorers?.nights).toBe(17);
    const scored=championsLeagueScorerRace(s);
    expect(scored.rows.reduce((n,r)=>n+r.goals,scored.ownGoals+scored.unresolved)).toBe(
      tournament.nights.flatMap(n=>n.fixtures).reduce((n,f)=>n+(f.hg ?? 0)+(f.ag ?? 0),0));

    seeded('chelsea-europe-2');
    // The same seeds were 24th at 4b66afb8d. Run the original test and
    // engine together with scripts/qa/clubManagerUclHistory.mjs. Keep that
    // path here too, including the current engine's elimination.
    const eliminated = season(startNextSeason(previous.state));
    const table = evalWorldComp(eliminated.s, 'ucl', 8)!.table!;
    expect(table.findIndex(r => r.club === 'Chelsea') + 1).toBe(30);
    expect(eliminated.scores).toHaveLength(8);
    expect(eliminated.scores.every(m => m.n! < 8)).toBe(true);
    seeded('chelsea-playoff');
    const playoff = season(startNextSeason(previous.state));
    const place = evalWorldComp(playoff.s,'ucl',8)!.table!.findIndex(r=>r.club==='Chelsea')+1;
    expect(place).toBeGreaterThanOrEqual(9);expect(place).toBeLessThanOrEqual(24);
    const legs=playoff.scores.filter(m=>m.n===8 || m.n===9);
    expect(legs).toHaveLength(2);
    expect(legs[0].opponent).toBe(legs[1].opponent);
    expect(legs[0].home).not.toBe(legs[1].home);
    expect(legs[0].pens).toBe(false);
    expect(legs.every(m=>m.label.includes('Knockout play-off'))).toBe(true);
  },90000);

  it('keeps opening cover and the Tottenham injury independent of clock and other careers',()=>{
    const clock = vi.spyOn(Date, 'now');
    function opening(time: number) {
      clock.mockReturnValue(time);
      seeded('nov30-2');
      let s = startCareer('Chelsea', 'now', undefined, undefined, undefined, undefined, { academyNameRules: 1 });
      const keeper = s.squad.find(p=>p.isYouth && p.position === 'GK')!;
      expect(keeper.name).toBe('Milo Reyes (Youth)');
      for (let n=0; n<12 && s.week<=10; n++) s = playNextEntry(s,{skipHalftime:true}).state;
      expect(s.resultLog!.at(-1)!.opp).toBe('Tottenham');
      const injured = s.squad.find(p=>p.id === keeper.id)!;
      expect(injured.injuryWeeks).toBeGreaterThan(0);
      const loaded = loadCareer(JSON.stringify(s))!;
      expect(loaded.squad.find(p=>p.id === keeper.id)?.injuryWeeks).toBe(injured.injuryWeeks);
      return { id: keeper.id, weeks: injured.injuryWeeks, major: injured.majorInjury, scores: s.resultLog };
    }
    const before = opening(Date.UTC(2026, 11, 21, 23, 30, 30));
    startCareer('Chelsea');
    // This millisecond produced the 33-week Achilles absence under legacy IDs.
    expect(opening(Date.UTC(2026, 11, 29, 2, 26, 29, 389))).toEqual(before);
  });

  it('keeps historical and already-started legacy draws while a new entrant plays its real draw',async()=>{
    seeded('ucl-legacy');
    const legacy=startCareer('Real Madrid','now',undefined,undefined,undefined,undefined,DAILY_START);
    expect(legacy.uclGroup?.opponents.length).toBe(3);
    const upgraded=loadCareer(JSON.stringify(legacy))!;
    expect(upgraded.uclGroup).toEqual(legacy.uclGroup);
    expect(upgraded.calendar).toEqual(legacy.calendar);
    expect(uclParticipant(upgraded)).toBe(false);
    await ensureEraRosters('era2015');
    const historic=startCareer('Real Madrid','era2015');
    expect(historic.uclGroup?.opponents.length).toBe(3);
    expect(uclParticipant(historic)).toBe(false);
    const modern=verifyOpening(startCareer('Real Madrid'));
    const pre=copy(modern);
    const other=startCareer('Chelsea');other.clubName=modern.worldComps!.ucl!.clubs.find(c=>c!=='Real Madrid')!;
    carryWorldComp(modern,other,'ucl');
    expect(other.worldComps?.ucl?.clubs).toEqual(pre.worldComps!.ucl!.clubs);
    expect(other.worldComps?.ucl?.me).toBe('Real Madrid');expect(uclParticipant(other)).toBe(false);
    expect(uclProgressRank(modern).alive).toBe(true);
  },45000);
});
