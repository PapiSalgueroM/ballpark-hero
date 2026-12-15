import assert from 'node:assert/strict';
import { describe, expect, it } from 'vitest';
import { EUROPEAN_CUP_1984_FINAL as final } from '@/data/clubManagerEuropeanCup1984Final';

type Starter = { name: string; line?: string };

// Match-sheet membership in LFCHistory and RSSSF, with reconciled spelling.
const liverpool = 'Bruce Grobbelaar|Phil Neal|Alan Kennedy|Mark Lawrenson|Ronnie Whelan|Alan Hansen|Kenny Dalglish|Sammy Lee|Ian Rush|Craig Johnston|Graeme Souness';
const roma = 'Franco Tancredi|Michele Nappi|Ubaldo Righetti|Dario Bonetti|Sebastiano Nela|Toninho Cerezo|Paulo Roberto Falcão|Agostino Di Bartolomei|Bruno Conti|Roberto Pruzzo|Francesco Graziani';

function verifyXI(lineup: readonly Starter[], sheet: string, goalkeeper: string) {
  assert.deepEqual(lineup.map(({ name }) => name).sort(), sheet.split('|').sort());
  assert.deepEqual(lineup.filter(({ line }) => line !== undefined), [{ name: goalkeeper, line: 'GK' }]);
}

describe('1984 European Cup final archive', () => {
  it('records the 45th-minute takeover and the separate shootout at Roma’s usual ground', () => {
    expect(final).toMatchObject({
      date: '1984-05-30', season: '1983/84', competition: 'European Cup',
      home: 'Liverpool', away: 'AS Roma', venue: 'Stadio Olimpico, Rome', neutral: true, venueClub: 'AS Roma',
      takeoverMinute: 45, halfTime: { homeGoals: 1, awayGoals: 1 }, regulation: { homeGoals: 1, awayGoals: 1 },
      fullTime: { homeGoals: 1, awayGoals: 1 }, tieRule: 'extra-time-then-penalties',
      shootout: { homeGoals: 4, awayGoals: 2 },
    });
    expect(final.sources.map(source => new URL(source).hostname)).toEqual(expect.arrayContaining([
      'www.uefa.com', 'www.rsssf.org', 'lfchistory.net', 'www.liverpoolfc.com', 'www.asroma.com',
    ]));
  });

  it('matches both starting elevens at halftime and identifies the two keepers', () => {
    verifyXI(final.homeXI, liverpool, 'Bruce Grobbelaar');
    verifyXI(final.awayXI, roma, 'Franco Tancredi');
  });

  it('detects a second-half substitute being promoted into the halftime XI', () => {
    const prematureNicol = final.homeXI.map(starter => starter.name === 'Craig Johnston' ? { name: 'Steve Nicol' } : starter);
    expect(() => verifyXI(prematureNicol, liverpool, 'Bruce Grobbelaar')).toThrow();
  });
});
