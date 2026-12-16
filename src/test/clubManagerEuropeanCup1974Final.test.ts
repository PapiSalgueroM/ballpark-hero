import assert from 'node:assert/strict';
import { describe, expect, it } from 'vitest';
import { EUROPEAN_CUP_1974_FINAL as final } from '@/data/clubManagerEuropeanCup1974Final';

type Starter = { name: string; line?: string };

// Match-sheet membership in the DFB and Atlético records, with reconciled spelling.
const bayern = 'Sepp Maier|Franz Beckenbauer|Paul Breitner|Johnny Hansen|Jupp Kapellmann|Hans-Georg Schwarzenbeck|Uli Hoeneß|Franz Roth|Rainer Zobel|Gerd Müller|Conny Torstensson';
const atletico = 'Miguel Reina|José Luis Capón|Eusebio Bejarano|Adelardo|Ramón Heredia|Francisco Melo|Ignacio Salcedo|José Gárate|Javier Irureta|Luis Aragonés|José Armando Ufarte';
const atleticoReplay = 'Miguel Reina|Francisco Melo|Adelardo|Ramón Heredia|José Luis Capón|Eusebio Bejarano|Luis Aragonés|Heraldo Bezerra|Alberto Fernández|José Gárate|Ignacio Salcedo';

function verifyXI(lineup: readonly Starter[], sheet: string, goalkeeper: string) {
  assert.deepEqual(lineup.map(({ name }) => name).sort(), sheet.split('|').sort());
  assert.deepEqual(lineup.filter(({ line }) => line !== undefined), [{ name: goalkeeper, line: 'GK' }]);
}

describe('1974 European Cup final archive', () => {
  it('records the 45th-minute takeover and keeps the separate replay out of the original score', () => {
    expect(final).toMatchObject({
      date: '1974-05-15', season: '1973/74', competition: 'European Cup',
      home: 'Bayern Munich', away: 'Atlético de Madrid', venue: 'Heysel Stadium, Brussels', neutral: true,
      takeoverMinute: 45, halfTime: { homeGoals: 0, awayGoals: 0 }, regulation: { homeGoals: 0, awayGoals: 0 },
      fullTime: { homeGoals: 1, awayGoals: 1 }, tieRule: 'extra-time-then-replay',
      replay: { date: '1974-05-17', fullTime: { homeGoals: 4, awayGoals: 0 } },
    });
    expect(final.sources.map(source => new URL(source).hostname)).toEqual(expect.arrayContaining([
      'www.uefa.com', 'datencenter.dfb.de', 'www.atleticodemadrid.com', 'fcbayern.com',
    ]));
  });

  it('matches both of the original starting elevens and both match sheets for the replay', () => {
    verifyXI(final.homeXI, bayern, 'Sepp Maier');
    verifyXI(final.awayXI, atletico, 'Miguel Reina');
    verifyXI(final.replay.homeXI, bayern, 'Sepp Maier');
    verifyXI(final.replay.awayXI, atleticoReplay, 'Miguel Reina');
  });

  it('detects a replay accidentally using the original Atlético XI', () => {
    expect(() => verifyXI(final.awayXI, atleticoReplay, 'Miguel Reina')).toThrow();
  });
});
