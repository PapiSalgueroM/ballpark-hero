import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { BUNDESLIGA_2010 } from '@/data/clubManagerBundesliga2010';
import { MAINZ_2010, mainzFee, polanski10 } from '@/data/clubManagerMainz2010';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { worldRosterView } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import {
  buildMarket, canChangeMainzDeal, ensureAllEraRosters, exerciseLoanOption, loadCareer,
  playNextEntry, registerLeagueOverrides, releasePlayer, renewContract, setMainzDeal,
  startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';

const random = Math.random;
const name = polanski10.name;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('early purchase'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });
const resume = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
const player = (s: CareerState) => s.squad.find(p => p.name === name)!;
const owner = (s: CareerState) => worldRosterView(s)?.records.filter(r => r.origin.name === name).map(r => r.owner);

function open(club: string, old = false) {
  const s = turnOnNoSack(startCareer(club, 'era2010', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, marketFit: true, historicalGermanTier: 1,
    historicalGermanPyramid: 1, historicalTransferCover: 1,
    historicalRoster: old ? BUNDESLIGA_2010 : MAINZ_2010,
  }));
  const saved = resume(s)!;
  expect(saved.historicalRoster).toBe(old ? BUNDESLIGA_2010 : MAINZ_2010);
  expect(saved.mainzDeal).toBe(old ? undefined : 'scheduled');
  return saved;
}

it('shows the correct opening owner only in the new edition', () => {
  const edition = clubEditions('Mainz').find(e => e.id === 'era2010')!;
  const preview = (id: typeof MAINZ_2010 | typeof BUNDESLIGA_2010) =>
    openingSnapshot(edition, id)!.players.find(p => p.name === name)!.details;
  expect(preview(BUNDESLIGA_2010)?.parent).toBeUndefined();
  expect(preview(MAINZ_2010)).toMatchObject({ parent: 'Getafe', note: expect.stringContaining('5 November') });
  const old = open('Mainz', true);
  expect(player(old).onLoan).toBeFalsy();
  expect(canChangeMainzDeal(old)).toBe(false);
  expect(resume({ ...old, mainzDeal: 'scheduled' })).toBeNull();
  const current = open('Mainz');
  const p = player(current);
  expect(owner(current)).toEqual(['Getafe']);
  expect(p).toMatchObject({ onLoan: true, loanFrom: 'Getafe', openingLoan: { endDate: '2011-06-30' } });
  expect(exerciseLoanOption(current, p.id)).toBeNull();
  expect(releasePlayer(current, p.id)).toBeNull();
  expect(renewContract(current, p.id)).toBeNull();
  expect(resume({ ...current, mainzDeal: undefined })).toBeNull();
  expect(resume({ ...current, mainzDeal: 'completed' })).toBeNull();
  expect(resume({ ...current, mainzDeal: 'unfunded' })).toBeNull();
  expect(resume({ ...current, squad: current.squad.map(q => q === p ? { ...p, loanOptionFee: mainzFee } : q) })).toBeNull();
});

it('protects the parent club, registration and loan while both sides can decline', () => {
  const s = open('Getafe');
  expect(player(s)).toBeUndefined();
  const out = s.loanedOut!.filter(l => l.player.name === name);
  expect(out).toHaveLength(1);
  expect(out[0].club).toBe('Mainz');
  expect(resume({ ...s, loanedOut: s.loanedOut!.filter(l => l.player.name !== name) })).toBeNull();
  for (const state of [s, open('Mainz')]) {
    expect(setMainzDeal(state, true)).toBeNull();
    expect(setMainzDeal({ ...state, sacked: true }, false)).toBeNull();
    const declined = resume(setMainzDeal(state, false)!)!;
    expect(declined.mainzDeal).toBe('declined');
    expect(declined.budget).toBe(state.budget);
    expect(declined.squad).toEqual(state.squad);
    expect(setMainzDeal(declined, true)?.mainzDeal).toBe('scheduled');
  }
  const outside = open('Arsenal');
  expect(setMainzDeal(outside, false)).toBeNull();
  expect(buildMarket(outside).filter(p => p.name === name)).toHaveLength(0);
});

it.each(['Mainz', 'Getafe'])('books just the agreed amount once at %s and keeps the declined loan', club => {
  let s = open(club);
  for (let week = 0; week < 24; week++) {
    const seed = club + ' ' + week;
    const play = (state: CareerState) => {
      Math.random = keyedRng(seed);
      return playNextEntry(state, { skipHalftime: true }).state;
    };
    const before = JSON.stringify(s);
    const next = play(s);
    expect(JSON.stringify(s) === before).toBe(true);
    if (next.mainzDeal === 'scheduled') { s = next; continue; }
    const bought = resume(next)!;
    const declined = resume(play(setMainzDeal(s, false)!))!;
    expect(bought.mainzDeal).toBe('completed');
    expect(declined.mainzDeal).toBe('declined');
    expect(owner(bought)).toEqual(['Mainz']);
    expect(owner(declined)).toEqual(['Getafe']);
    expect(mainzFee).toBe(0.9);
    expect(bought.budget - declined.budget).toBeCloseTo(club === 'Mainz' ? -mainzFee : mainzFee, 7);
    expect(bought.transferLog!.filter(t => t.name === name)).toEqual([
      expect.objectContaining({ from: 'Getafe', to: 'Mainz', fee: mainzFee }),
    ]);
    expect(bought.seasonSignings.filter(t => t.name === name)).toEqual([
      { name, dir: club === 'Mainz' ? 'in' : 'out', fee: mainzFee },
    ]);
    expect(bought.loanedOut!.some(l => l.player.name === name)).toBe(false);
    expect(setMainzDeal(bought, false)).toBeNull();
    expect(setMainzDeal(declined, true)).toBeNull();
    expect(resume({ ...bought, mainzDeal: 'scheduled' })).toBeNull();
    if (club === 'Mainz') {
      expect(player(bought)).toMatchObject({ id: player(s).id, contractYears: 4 });
      expect(player(bought).openingLoan).toBeUndefined();
      expect(player(bought).loanFrom).toBeUndefined();
      expect(player(declined).loanFrom).toBe('Getafe');
      // A quick sim can skip an idle cup date and collect revenue from
      // a later match. Isolate the settlement before that fixture starts.
      const deadline = (budget: number, scheduled = true) => {
        Math.random = keyedRng(seed);
        const base = scheduled ? s : setMainzDeal(s, false)!;
        return resume(playNextEntry({ ...base, budget }, { skipHalftime: true, untilWeek: s.week + 1 }).state)!;
      };
      const funds = Math.round((mainzFee - (deadline(s.budget, false).budget - s.budget)) * 100);
      expect(funds).toBeGreaterThan(0);
      const short = deadline((funds - 1) / 100);
      expect(short.mainzDeal).toBe('unfunded');
      expect(short.budget).toBeCloseTo(mainzFee - 0.01);
      expect(owner(short)).toEqual(['Getafe']);
      expect(player(short).loanFrom).toBe('Getafe');
      expect(short.transferLog!.some(t => t.name === name)).toBe(false);
      expect(setMainzDeal(short, true)).toBeNull();
      const exact = deadline(funds / 100);
      expect(exact.budget).toBe(0);
      expect(owner(exact)).toEqual(['Mainz']);
    }
    expect(resume(play(bought))!.transferLog!.filter(t => t.name === name)).toHaveLength(1);
    return;
  }
  throw Error('The November decision was never reached');
});
