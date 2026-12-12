import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CupsPanel } from '@/components/club-manager/WorldCompScreen';
import { OFC_2027_CLUBS } from '@/data/clubManagerOfc2027Fixtures';
import { dateKey, entryDatesOf, kickoffOf } from '@/lib/clubManagerCalendar';
import { finishSeason, loadCareer, playNextEntry, startCareer, startNextSeason, worldSeedOf } from '@/lib/clubManager';
import { OFC_2027_FINAL, rankOfcCircuit, simulateOfc2027, type OfcCircuitMatch } from '@/lib/clubManagerOfc2027';
import { ANNUAL_INTERCONTINENTAL_EDITION } from '@/lib/clubIntercontinentalCup';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { keyedRng } from '@/lib/keyedRng';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Club Manager 2027 Oceania qualification', () => {
  it('runs the eight clubs through the dated circuits and the seven published knockout slots', () => {
    const { AFC, BFC, HEK, SIU, SMB, SOK, TAU, VAU } = OFC_2027_CLUBS;
    const records = Array.from({ length: 64 }, (_, i) => simulateOfc2027(String(i)));
    const one = records[0];
    expect(one.circuit).toHaveLength(56);
    expect(one.circuit.slice(0, 2).map(m => [dateKey(m.date), m.clubA, m.clubB]))
      .toEqual([[20270122, VAU, SOK], [20270122, SMB, AFC]]);
    expect(one.circuit.filter(m => [20270310, 20270313].includes(dateKey(m.date))).map(m => [dateKey(m.date), m.clubA, m.clubB]))
      .toEqual([[20270310, AFC, SMB], [20270310, SIU, BFC], [20270313, BFC, AFC], [20270313, SIU, SMB]]);
    expect(one.circuit.slice(-2).map(m => [dateKey(m.date), m.clubA, m.clubB]))
      .toEqual([[20270508, TAU, AFC], [20270508, VAU, SIU]]);
    for (const club of [AFC, BFC, HEK, SIU, SMB, SOK, TAU, VAU]) {
      const fixtures = one.circuit.filter(m => m.clubA === club || m.clubB === club);
      expect(fixtures).toHaveLength(14);
      const opponents = Object.values(OFC_2027_CLUBS).filter(other => other !== club);
      for (const other of opponents) expect(fixtures.filter(m => [m.clubA, m.clubB].includes(other))).toHaveLength(2);
    }
    for (const [i, record] of records.entries()) {
      const [first, second, third, fourth, fifth, sixth, seventh, eighth] = record.table.map(row => row.club);
      const [po1, po2, qf1, qf2, sf1, sf2, final] = record.knockout;
      expect(record.knockout.map(m => [dateKey(m.date), m.clubA, m.clubB])).toEqual([
        [20270525, fifth, eighth], [20270525, sixth, seventh],
        [20270529, fourth, po1.winner], [20270529, third, po2.winner],
        [20270602, first, qf1.winner], [20270602, second, qf2.winner],
        [20270606, sf1.winner, sf2.winner],
      ]);
      expect(record.champion).toBe(final.winner);
      expect(record.qualifier).toBe(final.winner === SMB ? [final.clubA, final.clubB].find(club => club !== SMB) : final.winner);
      for (const match of record.knockout) {
        expect(match.goalsA === match.goalsB).toBe(match.decidedBy === 'penalties');
        if (match.decidedBy !== 'penalties') expect(match.winner).toBe(match.goalsA > match.goalsB ? match.clubA : match.clubB);
      }
      expect(simulateOfc2027(String(i))).toEqual(record);
    }
    expect(new Set(records.map(record => record.champion)).size).toBe(8);
    expect(new Set(records.flatMap(record => record.knockout.map(match => match.decidedBy))).size).toBe(3);
  });

  it('uses head-to-head results before conduct, followed by lots only for unresolved ties', () => {
    const { AFC, BFC, HEK, SIU } = OFC_2027_CLUBS;
    const match = (clubA: OfcCircuitMatch['clubA'], clubB: OfcCircuitMatch['clubB'], goalsA: number, goalsB: number, conductA = 0, conductB = 0): OfcCircuitMatch =>
      ({ date: { y: 2027, m: 1, d: 22 }, clubA, clubB, goalsA, goalsB, conductA, conductB });
    const head = rankOfcCircuit([match(AFC, BFC, 1, 0, 4), match(BFC, HEK, 1, 0), match(SIU, AFC, 1, 0)], () => 0.5);
    expect(head.slice(0, 3).map(row => row.club)).toEqual([SIU, AFC, BFC]);
    expect(head[1]).toMatchObject({ points: 3, goalDifference: 0, goals: 1, conduct: 4 });
    expect(head[2]).toMatchObject({ points: 3, goalDifference: 0, goals: 1, conduct: 0 });

    const conduct = rankOfcCircuit([match(AFC, BFC, 1, 1, 4, 1)], () => 0.5);
    expect(conduct.slice(0, 2).map(row => row.club)).toEqual([BFC, AFC]);
    const lots = [0.8, 0.2];
    expect(rankOfcCircuit([match(AFC, BFC, 1, 1)], () => lots.shift() ?? 0.5).slice(0, 2).map(row => row.club))
      .toEqual([BFC, AFC]);
  });

  it('withholds an exact seeded scorebook when an earlier calendar save is reopened', () => {
    const seed = startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
      { intercontinentalEdition: ANNUAL_INTERCONTINENTAL_EDITION });
    const annual = seed.annualIntercontinental!;
    const legitimateShape = simulateOfc2027(String(worldSeedOf(seed)));
    expect(legitimateShape.circuit).toHaveLength(56);
    const preFinalSave = JSON.stringify({ ...seed, annualIntercontinental: { ...annual, ofc2027: legitimateShape } });
    const restored = loadCareer(preFinalSave)!;
    expect(restored.annualIntercontinental).toEqual(annual);
    expect(restored.annualIntercontinental?.ofc2027).toBeUndefined();
  });

  it('qualifies on the career calendar, reopens the saved record and shows it in the existing Cups desk', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1793000000000);
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('cm-annual-icc-qualifier'));
    const initial = turnOnNoSack(startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
      { intercontinentalEdition: ANNUAL_INTERCONTINENTAL_EDITION }))!;
    const expected = simulateOfc2027(String(worldSeedOf(initial)));
    const forged = { ...expected, circuit: [] };
    expect(loadCareer(JSON.stringify({ ...initial, annualIntercontinental: { ...initial.annualIntercontinental, ofc2027: forged } }))
      ?.annualIntercontinental?.ofc2027).toBeUndefined();
    let state = initial;
    let priorDate = dateKey(kickoffOf(initial));
    const finalDay = dateKey(OFC_2027_FINAL);
    for (let i = 0; i < 240 && state.week < state.calendar.length; i++) {
      state = playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
      if (state.week === 0) continue;
      const latest = entryDatesOf(state)[state.week - 1];
      expect(latest).toBeDefined();
      const today = dateKey(latest);
      if (priorDate < finalDay && today >= finalDay) expect(state.annualIntercontinental?.ofc2027).toEqual(expected);
      if (today < finalDay) expect(state.annualIntercontinental?.ofc2027).toBeUndefined();
      priorDate = today;
    }
    expect(state.week).toBe(state.calendar.length);
    expect(state.annualIntercontinental?.openingMatches).toHaveLength(5);
    const review = finishSeason(state).state;
    const summer = startNextSeason(review);
    expect(dateKey(kickoffOf(summer))).toBeGreaterThan(finalDay);
    expect(summer.annualIntercontinental?.ofc2027).toEqual(expected);
    expect(summer.annualIntercontinental?.openingMatches).toEqual(state.annualIntercontinental?.openingMatches);
    expect(summer.annualIntercontinental?.uefaQualifiers).toHaveLength(1);

    const reopened = loadCareer(JSON.stringify(summer))!;
    expect(JSON.stringify(reopened.annualIntercontinental)).toEqual(JSON.stringify(summer.annualIntercontinental));
    const withoutPin = { ...summer };
    delete withoutPin.annualIntercontinental;
    expect(loadCareer(JSON.stringify(withoutPin))?.annualIntercontinental).toBeUndefined();
    const malformed = { ...summer, annualIntercontinental: { ...summer.annualIntercontinental, ofc2027: forged } };
    expect(loadCareer(JSON.stringify(malformed))?.annualIntercontinental).toEqual(reopened.annualIntercontinental);

    render(<CupsPanel career={reopened} onClubClick={vi.fn()} cupTitle="FA Cup" cupValue="Round of 16" uclHeading="Champions League" />);
    fireEvent.click(screen.getByRole('button', { name: /Intercontinental Cup/ }));
    expect(screen.getByRole('heading', { name: '2027 Intercontinental Cup' })).toBeVisible();
    expect(screen.getByText('The AFC, CAF, Concacaf and CONMEBOL places are pending.')).toBeVisible();
    const qualifier = screen.getByText(`${expected.qualifier} qualified for the 2027 Intercontinental Cup`);
    expect(qualifier).toBeVisible();
    qualifier.closest('details')!.open = true;
    expect(within(screen.getByRole('table', { name: 'Circuit standings' })).getAllByRole('row')).toHaveLength(9);
    expect(within(screen.getByRole('list', { name: 'OFC Pro League finals scores' })).getAllByRole('listitem')).toHaveLength(7);
    expect(screen.getByText(new RegExp(`Simulated OFC Pro League results from your save\\. ${expected.champion} won the final\\.`))).toBeVisible();
  }, 30000);
});
