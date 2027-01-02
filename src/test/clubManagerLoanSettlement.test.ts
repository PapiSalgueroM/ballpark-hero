// @vitest-environment node
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import { addDays, isoDate } from '@/lib/calDate';
import {
  breakLoan, doorRefusal, engineRegistrations, exerciseLoanOption, isAvailable, loadCareer, loanIn, loanOutPlayer,
  loanOutRefusal, marketForScreen, recallLoanedPlayer, restoreEngineRegistrations, startCareer, trimCareer, worldRosterFor,
  type CareerState,
} from '@/lib/clubManager';
import { entryDatesOf, joinClubNow } from '@/lib/clubManagerCalendar';
import { emptyJobHunt } from '@/lib/clubManagerJobHunt';
import { extensionBalance } from '@/lib/clubManagerLoanExtension';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';

const original = engineRegistrations();
const random = Math.random;
const home = 'Everton';
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('incoming loan|now|0'); });
afterEach(() => { Math.random = random; restoreEngineRegistrations(original); });

function open() {
  return startCareer(home, 'now', undefined, undefined, undefined, undefined,
    { ...CAREER_RULES, openingEnglishSeed: 143 });
}
function reload(career: CareerState) {
  const fresh = loadCareer(JSON.stringify(trimCareer(career)));
  if (!fresh) throw new Error('Loan save rejected at ' + career.clubName);
  return fresh;
}
function move(career: CareerState, club: string) {
  Math.random = keyedRng('accept job at ' + club);
  const joined = joinClubNow({ ...reload(career), transferLog: [], jobHunt: {
    ...emptyJobHunt(career.season), open: { club, league: 'Premier League', tier: 2,
      season: career.season, week: career.week, matchesLeft: 0, roll: 0, status: 'accepted' },
  } });
  expect(joined?.clubName).toBe(club);
  return reload(joined!);
}
function incoming() {
  const fresh = open();
  for (const card of marketForScreen(fresh)) {
    if (card.club !== 'Crystal Palace' || card.position === 'GK') continue;
    const state = loanIn(fresh, card);
    const player = state?.squad.find(p => p.name === card.name && p.onLoan);
    if (state && player?.loanOptionFee && player.loanOptionFee < state.budget) {
      return { fresh, card, player, state, fee: fresh.budget - state.budget };
    }
  }
  throw new Error('Missing option at Crystal Palace');
}

it('keeps both payments for an option exercised before the first appointment', () => {
  const { fresh, state, player, card, fee } = incoming();
  const bought = reload(exerciseLoanOption(state, player.id)!);
  const total = fee + player.loanOptionFee!;
  expect(fresh.budget - bought.budget).toBeCloseTo(total, 6);
  expect(extensionBalance(bought, home, 0)).toBeCloseTo(-total, 6);
  const to = move(bought, card.club);
  expect(extensionBalance(to, card.club, 0)).toBeCloseTo(total, 6);
  expect(worldRosterFor(to, card.club).some(p => p.n === player.name)).toBe(false);
  const back = move(to, home);
  expect(back.squad.filter(p => p.name === player.name)).toHaveLength(1);
  expect(back.squad.find(p => p.name === player.name)?.onLoan).toBeFalsy();
  expect(extensionBalance(back, home, 0)).toBeCloseTo(-total, 6);
  expect(state.loanExtensions).toBeUndefined();
});

it('keeps the release cost and blocks a second loan on the old and fresh cards', () => {
  const { state, player, card, fee } = incoming();
  const released = reload(breakLoan(state, player.id)!);
  const total = fee + player.loanBreakFee!;
  const parent = move(released, card.club);
  const returned = parent.squad.find(p => p.name === player.name)!;
  expect(extensionBalance(parent, card.club, 0)).toBeCloseTo(total, 6);
  expect(loanOutRefusal(parent, returned.id)).toContain('already been out on loan');
  expect(loanOutPlayer(parent, returned.id, home)).toBeNull();
  const back = move(parent, home);
  const listing = marketForScreen(back).find(p => p.name === card.name && p.club === card.club)!;
  for (const item of [card, listing]) {
    expect(doorRefusal(back, item, 'loan')).toContain('already been out on loan');
    expect(loanIn(back, item)).toBeNull();
  }
  expect(extensionBalance(back, home, 0)).toBeCloseTo(-total, 6);
});

it('deducts the recall from the original fee when the lender recalls before moving', () => {
  const fresh = open();
  const player = fresh.squad.find(p => p.name === 'Jarrad Branthwaite')!;
  const out = loanOutPlayer(fresh, player.id, 'Aston Villa', undefined, 'straight')!;
  const deal = out.loanedOut!.find(l => l.player.id === player.id)!;
  const retained = deal.fee - deal.recallFee!;
  const recalled = reload(recallLoanedPlayer(out, player.id)!);
  expect(recalled.budget - fresh.budget).toBeCloseTo(retained, 6);
  const away = move(recalled, deal.club);
  expect(extensionBalance(away, deal.club, 0)).toBeCloseTo(-retained, 6);
  expect(away.squad.some(p => p.name === player.name)).toBe(false);
  const back = move(away, home);
  expect(extensionBalance(back, home, 0)).toBeCloseTo(retained, 6);
  expect(back.squad.filter(p => p.name === player.name)).toHaveLength(1);
});

it('keeps a dated injury across both clubs and uses the new medical report on a later move', () => {
  const { state, player, card } = incoming();
  const date = entryDatesOf(state)[0];
  const injury = { injuredOn: isoDate(date), days: 27, returnDate: isoDate(addDays(date, 28)) };
  const before = { ...state, week: 1, squad: state.squad.map(p =>
    p === player ? { ...p, injuryWeeks: 4, matchInjury: injury } : p) };
  const parent = move(before, card.club);
  const held = parent.loanedOut!.find(l => l.player.name === player.name)!.player;
  expect(held.matchInjury).toEqual(injury);
  expect(isAvailable(held)).toBe(false);
  const back = move(parent, home);
  expect(back.squad.find(p => p.name === player.name)).toMatchObject({ matchInjury: injury, onLoan: true });
  const fit = { ...back, squad: back.squad.map(p => p.name === player.name
    ? { ...p, injuryWeeks: 0, matchInjury: undefined } : p) };
  const second = move(fit, card.club);
  expect(second.loanedOut!.find(l => l.player.name === player.name)!.player.matchInjury).toBeUndefined();
  expect(held.matchInjury).toEqual(injury);
});
