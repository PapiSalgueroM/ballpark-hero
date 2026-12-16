import assert from 'node:assert/strict';
import { describe, expect, it } from 'vitest';
import { EUROPEAN_CUP_1960_FINAL } from '@/data/clubManagerEuropeanCup1960Final';

type Starter = { name: string; line?: string };

// Names from the DFB sheet, with accents and full sporting names from the other records.
const madrid = 'Rogelio Domínguez|Marquitos|Pachín|José Santamaría|Canario|Francisco Gento|José María Vidal|José María Zárraga|Luis del Sol|Alfredo Di Stéfano|Ferenc Puskás';
const frankfurt = 'Egon Loy|Hans-Walter Eigenbrodt|Hermann Höfer|Friedel Lutz|Hans Weilbächer|Dieter Lindner|Dieter Stinka|Richard Kreß|Erich Meier|Alfred Pfaff|Erwin Stein';

function verifyStartingXI(starters: readonly Starter[], names: string, goalkeeper: string) {
  assert.deepEqual(starters.map(({ name }) => name).sort(), names.split('|').sort());
  assert.deepEqual(starters.filter(({ line }) => line !== undefined), [{ name: goalkeeper, line: 'GK' }]);
}

describe('1960 European Cup final match record', () => {
  it('keeps the dated neutral-site fixture and both archival scores', () => {
    const { date, competition, season, neutral, venue, home, away, halfTime, fullTime, sources } = EUROPEAN_CUP_1960_FINAL;
    expect({ date, competition, season, neutral, venue, home, away, halfTime, fullTime }).toEqual({
      date: '1960-05-18', competition: 'European Cup', season: '1959/60', neutral: true,
      venue: 'Hampden Park, Glasgow', home: 'Real Madrid', away: 'Eintracht Frankfurt',
      halfTime: { homeGoals: 3, awayGoals: 1 }, fullTime: { homeGoals: 7, awayGoals: 3 },
    });
    const domains = sources.map(source => new URL(source).hostname);
    expect(domains).toEqual(expect.arrayContaining(['www.uefa.com', 'datencenter.dfb.de', 'rsssf.org']));
  });

  it('keeps the exact two starting elevens and the confirmed goalkeepers', () => {
    verifyStartingXI(EUROPEAN_CUP_1960_FINAL.homeXI, madrid, 'Rogelio Domínguez');
    verifyStartingXI(EUROPEAN_CUP_1960_FINAL.awayXI, frankfurt, 'Egon Loy');
  });

  it('detects both a missing starter and an unverified second keeper', () => {
    const { homeXI, awayXI } = EUROPEAN_CUP_1960_FINAL;
    expect(() => verifyStartingXI(homeXI.slice(0, -1), madrid, 'Rogelio Domínguez')).toThrow();
    const falseKeeper = awayXI.map(starter => starter.name === 'Alfred Pfaff' ? { ...starter, line: 'GK' } : starter);
    expect(() => verifyStartingXI(falseKeeper, frankfurt, 'Egon Loy')).toThrow();
  });
});
