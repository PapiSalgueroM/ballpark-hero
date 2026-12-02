import { afterEach, describe, expect, it, vi } from 'vitest';
import { acceptOffer, advanceProSeason, advanceYouthYear, FALLBACK_CLUBS, initCareer, repairCareer, type CareerState } from './soccerCareerEngine';
import { academyCohortPreview, academyCohortReunions, readAcademyCohort, readAcademyCohortCancellation, withAcademyCohortChoice } from './soccerCareerAcademyCohort';
import { advancePlayedLeague, openPlayedLeague, playedLeagueOwnResults, resolvePlayedLeagueGoal } from './soccerCareerPlayedLeague';
import { parseSoccerCareerSave, serializeSoccerCareerSave } from './soccerCareerSave';

const attrs = { pace: 62, shooting: 62, passing: 62, dribbling: 62, defending: 62, physical: 62, reflexes: 62 };
const clubs = FALLBACK_CLUBS;
const resume = (c: CareerState) => repairCareer(parseSoccerCareerSave(serializeSoccerCareerSave(c, 1)) as CareerState);
function start() {
  vi.spyOn(Math, 'random').mockReturnValue(.57);
  return initCareer('Academy Test', 'England', 'ST', '2020s', attrs, 62, 2026, clubs, null);
}
const graduate = (c: CareerState) => advanceYouthYear(resume(c), clubs, true);
afterEach(() => vi.restoreAllMocks());

describe('academy trial and team showcase', () => {
  it('previews the same two generated peers and eligible host through reload and club pool order changes', () => {
    const c = start(), draw = vi.mocked(Math.random);
    draw.mockClear();
    const before = academyCohortPreview(c, clubs)!;
    expect(before.peers[0].name).not.toBe(before.peers[1].name);
    expect(before.peers[0].id).not.toBe(before.peers[1].id);
    expect(before.peers[0].position).toBe(c.position);
    expect(clubs.find(x => x.name === before.trialClub)).toMatchObject({country:c.currentClubCountry});
    expect(academyCohortPreview(c, [...clubs].reverse())).toEqual(before);
    expect(draw).not.toHaveBeenCalled();
    expect(academyCohortPreview(resume(c), clubs)).toEqual(before);
    const solo = clubs.filter(x => x.name === c.academyClubName);
    expect(academyCohortPreview(c, solo)).toBeNull();
    expect(withAcademyCohortChoice(c, solo, 'trial')).toBe(c);
  });

  it('guarantees the named one-year offer or trains passing and gives the host place to the partner', () => {
    const c = start(), plain = graduate(c), trial = graduate(withAcademyCohortChoice(c, clubs, 'trial'));
    const showcase = graduate(withAcademyCohortChoice(c, clubs, 'showcase'));
    const preview = academyCohortPreview(c, clubs)!;
    const offers = trial.pendingOffers.filter(o => o.club.name === preview.trialClub);
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({contractYears:1,transferFee:0});
    expect(offers[0].wage).toBeGreaterThan(0);
    expect(acceptOffer(resume(trial), offers[0]).currentClub).toBe(preview.trialClub);
    expect(trial.passing).toBe(plain.passing);
    expect(showcase.passing).toBe(plain.passing + 1);
    const solo = readAcademyCohort(trial)!, team = readAcademyCohort(resume(showcase))!;
    expect(solo.peers[0]).toEqual({...preview.peers[0],club:null,throughYear:null});
    expect(team.peers[0]).toEqual({...preview.peers[0],club:preview.trialClub,throughYear:team.year + 2});
    expect(team.peers[1]).toEqual({...preview.peers[1],club:preview.academy,throughYear:team.year + 2});
    expect(team.trainingGain).toBe(1);
    expect([trial,showcase].every(s => !('academyCohortChoice' in s))).toBe(true);
    const full = graduate(withAcademyCohortChoice({...c,passing:99}, clubs, 'showcase'));
    expect(full.passing).toBe(99);
    expect(readAcademyCohort(full)?.trainingGain).toBe(0);
  });

  it('clearing restores the ordinary year exactly and a senior save cannot book a past trial', () => {
    const c = start(), booked = withAcademyCohortChoice(c, clubs, 'trial');
    const cleared = withAcademyCohortChoice(resume(booked), clubs, null);
    const normal = graduate(c);
    expect(graduate(cleared)).toEqual(normal);
    expect(readAcademyCohort(normal)).toBeNull();
    expect(withAcademyCohortChoice(normal, clubs, 'showcase')).toBe(normal);
    expect(academyCohortReunions(normal)).toEqual([]);
  });

  it('keeps a booked host and identities across catalogue changes, then cancels cleanly if that host disappears', () => {
    const c = start(), preview = academyCohortPreview(c, clubs)!;
    const booked = resume(withAcademyCohortChoice(c, clubs, 'showcase'));
    const remaining = clubs.filter(club => club.name !== preview.trialClub);
    expect(academyCohortPreview(c, remaining)?.trialClub).toBeTruthy();
    expect(academyCohortPreview(c, remaining)?.trialClub).not.toBe(preview.trialClub);
    expect(academyCohortPreview(booked, remaining)).toBeNull();
    const switched = withAcademyCohortChoice(booked, remaining, 'trial');
    expect(switched.academyCohortChoice).toBe('trial');
    expect(switched.academyCohortBooking).toEqual(preview);
    const lostTrial = advanceYouthYear(resume(switched), remaining, true);
    expect(readAcademyCohortCancellation(lostTrial)?.trialClub).toBe(preview.trialClub);
    expect(readAcademyCohortCancellation(lostTrial)?.choice).toBe('trial');
    const cleared = withAcademyCohortChoice(switched, remaining, null);
    const rebooked = withAcademyCohortChoice(cleared, remaining, 'trial');
    expect(rebooked.academyCohortBooking?.trialClub).toBe(academyCohortPreview(c, remaining)?.trialClub);

    expect(academyCohortPreview({ ...booked, playerName: 'Updated player name' }, clubs)).toEqual(preview);
    const canceled = advanceYouthYear(resume(booked), remaining, true);
    const ordinary = advanceYouthYear(resume(c), remaining, true);
    const row = canceled.seasons.at(-1)!;
    expect(readAcademyCohortCancellation(resume(canceled))).toEqual({year:row.year, trialClub:preview.trialClub, choice:'showcase'});
    expect(readAcademyCohort(canceled)).toBeNull();
    expect(academyCohortReunions(canceled)).toEqual([]);
    expect(canceled).not.toHaveProperty('academyCohortBooking');
    delete row.academyCohortCancellation;
    expect(canceled).toEqual(ordinary);
    const kept = advanceYouthYear(resume(booked), clubs, true);
    expect(readAcademyCohort(kept)?.peers[0].club).toBe(preview.trialClub);
    expect(readAcademyCohortCancellation(kept)).toBeNull();
  });

  it('requires a completed match against the placed club before crediting an opponent reunion', () => {
    const graduating = graduate(withAcademyCohortChoice(start(), clubs, 'showcase'));
    const cohort = readAcademyCohort(graduating)!;
    const signed = acceptOffer(graduating, graduating.pendingOffers.find(o => o.isHomegrown)!);
    const season = advanceProSeason(resume(signed), clubs, true).seasons.at(-1)!;
    const members = [...new Set([cohort.academy, cohort.trialClub, ...clubs.filter(c => c.country === 'England').map(c => c.name)])]
      .slice(0, 20).map(club => ({ club, strength: 66 }));
    let ledger = openPlayedLeague({ club: cohort.academy, members, league: 'Premier League', seed: 312, year: season.year,
      player: {position: 'ST', goalShare: .3, assistShare: .2, appearances: Array(38).fill(null)} })!;
    const withFixture = () => ({...signed,seasons:[...signed.seasons,{...season,playedLeague:ledger,domesticCup:false,cupRun:undefined,
      extraCups:[],clubCupRun:undefined,clubWorldCup:undefined,germanSupercup:undefined,derbies:undefined}]});
    const opponent = () => academyCohortReunions(withFixture()).filter(r => r.kind === 'opponent');
    expect(opponent()).toEqual([]);
    while (ledger.rounds.length < 38) {
      ledger = advancePlayedLeague(ledger);
      if (ledger.pending) ledger = resolvePlayedLeagueGoal(ledger,ledger.pending.id,'centre');
      const played = playedLeagueOwnResults(ledger).at(-1)!;
      if ([played.home,played.away].includes(cohort.trialClub)) break;
      expect(opponent()).toEqual([]);
    }
    expect(opponent()).toEqual([{peerId:cohort.peers[0].id,name:cohort.peers[0].name,club:cohort.trialClub,
      year:season.year,kind:'opponent',competition:'Premier League'}]);
    expect(academyCohortReunions(resume(withFixture()))).toEqual(academyCohortReunions(withFixture()));
  });

  it('remembers a peer at the academy senior club, respects a transfer and never invents a fixture or later contract', () => {
    const c = start(), team = graduate(withAcademyCohortChoice(c, clubs, 'showcase'));
    const receipt = readAcademyCohort(team)!, home = team.pendingOffers.find(o => o.isHomegrown)!;
    const signed = acceptOffer(resume(team), home);
    const played = advanceProSeason(resume(signed), clubs, true);
    const meetings = academyCohortReunions(resume(played));
    expect(meetings).toContainEqual({peerId:receipt.peers[1].id,name:receipt.peers[1].name,club:receipt.academy,year:receipt.year+1,kind:'teammate'});
    const senior = played.seasons.at(-1)!;
    const change = {...senior,year:receipt.year+2,club:receipt.trialClub,cupRun:undefined,playedLeague:undefined,derbies:undefined};
    const transferred = {...played,seasons:[...played.seasons,change]};
    expect(academyCohortReunions(resume(transferred))).toContainEqual({peerId:receipt.peers[0].id,name:receipt.peers[0].name,club:receipt.trialClub,year:change.year,kind:'teammate'});
    const unwitnessed = {...change,club:'Unrelated Club',domesticCup:false,extraCups:[],clubCupRun:undefined,clubWorldCup:undefined,germanSupercup:undefined};
    expect(academyCohortReunions({...played,seasons:[...team.seasons,unwitnessed]})).toEqual([]);
    expect(academyCohortReunions({...played,seasons:[...team.seasons,{...change,year:receipt.year+3}]})).toEqual([]);
    const damaged = structuredClone(team);
    damaged.seasons.at(-1)!.academyCohort!.peers[1].id=receipt.peers[0].id;
    expect(readAcademyCohort(damaged)).toBeNull();
  });
});
