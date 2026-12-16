import assert from 'node:assert/strict';
import { describe, expect, it } from 'vitest';
import { EUROPEAN_CUP_1992_FINAL as final } from '@/data/clubManagerEuropeanCup1992Final';

type Starter = { name: string; line?: string };

// The next-day match sheet, with sporting names reconciled against the club and UEFA records.
const barcelona = 'Andoni Zubizarreta|Nando|Albert Ferrer|Ronald Koeman|Juan Carlos Rodríguez|José Mari Bakero|Julio Salinas|Hristo Stoichkov|Michael Laudrup|Josep Guardiola|Eusebio Sacristán';
const sampdoria = 'Gianluca Pagliuca|Moreno Mannini|Srečko Katanec|Fausto Pari|Pietro Vierchowod|Marco Lanna|Attilio Lombardo|Toninho Cerezo|Gianluca Vialli|Roberto Mancini|Ivano Bonetti';

function verifyXI(lineup: readonly Starter[], sheet: string, goalkeeper: string) {
  assert.deepEqual(lineup.map(({ name }) => name).sort(), sheet.split('|').sort());
  assert.deepEqual(lineup.filter(({ line }) => line !== undefined), [{ name: goalkeeper, line: 'GK' }]);
}

describe('1992 European Cup final archive', () => {
  it('preserves the neutral fixture, takeover score and extra-time settlement', () => {
    expect(final).toMatchObject({
      date: '1992-05-20', kickoff: '1992-05-20T19:15:00+01:00', season: '1991/92', competition: 'European Cup',
      home: 'FC Barcelona', away: 'UC Sampdoria', venue: 'Wembley Stadium, London', neutral: true,
      takeoverMinute: 45, halfTime: { homeGoals: 0, awayGoals: 0 }, regulation: { homeGoals: 0, awayGoals: 0 },
      fullTime: { homeGoals: 1, awayGoals: 0 }, tieRule: 'extra-time-then-penalties',
      decider: { scorer: 'Ronald Koeman', period: 'second-half-extra-time' },
      seasonTotals: { matches: 73, goals: 192 },
    });
    expect('shootout' in final).toBe(false);
    expect('minute' in final.decider).toBe(false);
    expect(final.sources.map(source => new URL(source).hostname)).toEqual(expect.arrayContaining([
      'www.uefa.com', 'www.rsssf.org', 'hemeroteca-paginas.lavanguardia.com',
      'footstat.net', 'championsreview.com',
    ]));
  });

  it('matches both exact starting elevens and the two confirmed keepers', () => {
    verifyXI(final.homeXI, barcelona, 'Andoni Zubizarreta');
    verifyXI(final.awayXI, sampdoria, 'Gianluca Pagliuca');
  });

  it('rejects using an extra-time substitute at the halftime takeover', () => {
    const prematureBuso = final.awayXI.map(starter => starter.name === 'Gianluca Vialli' ? { name: 'Renato Buso' } : starter);
    expect(() => verifyXI(prematureBuso, sampdoria, 'Gianluca Pagliuca')).toThrow();
  });
});
