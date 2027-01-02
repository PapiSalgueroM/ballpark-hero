import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { serieBPlaces, serieBPlayoffs, simulateSerieB } from '@/lib/clubManagerItalianPlayoffs';
import { SerieBPlayoffReview } from '@/components/club-manager/SerieBPlayoffReview';

// RSSSF Italian results 2013/14 to 2025/26, Karel Stokkermans and Roberto Di Maggio.
// https://www.rsssf.org/tablesi/ital2014.html#serieb through ital2026.html
// Teams 3-8 in playoff order. The optional final pair gives the
// score after 90 minutes. Bari lost two points before the 2018 playoffs.
// https://www.figc.it/it/federazione/news/tfn-2-punti-di-penalizzazione-al-bari-3-mesi-di-inibizione-a-giancaspro/
const editions: {
  year: number; winner: string; teams: [string, number][];
  scores: [string, string, number, number, number?, number?][];
}[] = [
  { year: 2013, winner: 'Cesena',
    teams: [['Latina', 68], ['Cesena', 66], ['Modena', 64], ['Crotone', 63], ['Bari', 63], ['Spezia', 62]],
    scores: [
      ['Crotone', 'Bari', 0, 3],
      ['Modena', 'Spezia', 1, 0],
      ['Bari', 'Latina', 2, 2],
      ['Modena', 'Cesena', 0, 1],
      ['Latina', 'Bari', 2, 2],
      ['Cesena', 'Modena', 1, 1],
      ['Cesena', 'Latina', 2, 1],
      ['Latina', 'Cesena', 1, 2],
    ] },
  { year: 2014, winner: 'Bologna',
    teams: [['Vicenza', 68], ['Bologna', 68], ['Spezia', 67], ['Perugia', 66], ['Pescara', 61], ['Avellino', 59]],
    scores: [
      ['Perugia', 'Pescara', 1, 2],
      ['Spezia', 'Avellino', 1, 2, 1, 1],
      ['Pescara', 'Vicenza', 1, 0],
      ['Avellino', 'Bologna', 0, 1],
      ['Vicenza', 'Pescara', 2, 2],
      ['Bologna', 'Avellino', 2, 3],
      ['Pescara', 'Bologna', 0, 0],
      ['Bologna', 'Pescara', 1, 1],
    ] },
  { year: 2015, winner: 'Pescara',
    teams: [['Trapani', 73], ['Pescara', 72], ['Bari', 68], ['Cesena', 68], ['Spezia', 66], ['Novara', 65]],
    scores: [
      ['Cesena', 'Spezia', 1, 2],
      ['Bari', 'Novara', 3, 4, 3, 3],
      ['Spezia', 'Trapani', 0, 1],
      ['Novara', 'Pescara', 0, 2],
      ['Trapani', 'Spezia', 2, 0],
      ['Pescara', 'Novara', 4, 2],
      ['Pescara', 'Trapani', 2, 0],
      ['Trapani', 'Pescara', 1, 1],
    ] },
  { year: 2016, winner: 'Benevento',
    teams: [['Frosinone', 74], ['Perugia', 65], ['Benevento', 65], ['Cittadella', 63], ['Carpi', 62], ['Spezia', 60]],
    scores: [
      ['Cittadella', 'Carpi', 1, 2],
      ['Benevento', 'Spezia', 2, 1],
      ['Carpi', 'Frosinone', 0, 0],
      ['Benevento', 'Perugia', 1, 0],
      ['Frosinone', 'Carpi', 0, 1],
      ['Perugia', 'Benevento', 1, 1],
      ['Carpi', 'Benevento', 0, 0],
      ['Benevento', 'Carpi', 1, 0],
    ] },
  { year: 2017, winner: 'Frosinone',
    teams: [['Frosinone', 72], ['Palermo', 71], ['Venezia', 67], ['Cittadella', 66], ['Bari', 65], ['Perugia', 60]],
    scores: [
      ['Cittadella', 'Bari', 2, 2, 2, 2],
      ['Venezia', 'Perugia', 3, 0],
      ['Cittadella', 'Frosinone', 1, 1],
      ['Venezia', 'Palermo', 1, 1],
      ['Frosinone', 'Cittadella', 1, 1],
      ['Palermo', 'Venezia', 1, 0],
      ['Palermo', 'Frosinone', 2, 1],
      ['Frosinone', 'Palermo', 2, 0],
    ] },
  { year: 2018, winner: 'Hellas Verona',
    teams: [['Benevento', 60], ['Delfino Pescara', 55], ['Hellas Verona', 52], ['Spezia', 51], ['Cittadella', 51], ['Perugia', 50]],
    scores: [
      ['Hellas Verona', 'Perugia', 4, 1, 1, 1],
      ['Spezia', 'Cittadella', 1, 2],
      ['Cittadella', 'Benevento', 1, 2],
      ['Hellas Verona', 'Delfino Pescara', 0, 0],
      ['Benevento', 'Cittadella', 0, 3],
      ['Delfino Pescara', 'Hellas Verona', 0, 1],
      ['Cittadella', 'Hellas Verona', 2, 0],
      ['Hellas Verona', 'Cittadella', 3, 0],
    ] },
  { year: 2019, winner: 'Spezia',
    teams: [['Spezia', 61], ['Pordenone', 58], ['Cittadella', 58], ['Chievo Verona', 56], ['Empoli', 54], ['Frosinone', 54]],
    scores: [
      ['Chievo Verona', 'Empoli', 1, 1, 0, 0],
      ['Cittadella', 'Frosinone', 2, 3, 2, 2],
      ['Chievo Verona', 'Spezia', 2, 0],
      ['Frosinone', 'Pordenone', 0, 1],
      ['Spezia', 'Chievo Verona', 3, 1],
      ['Pordenone', 'Frosinone', 0, 2],
      ['Frosinone', 'Spezia', 0, 1],
      ['Spezia', 'Frosinone', 0, 1],
    ] },
  { year: 2020, winner: 'Venezia',
    teams: [['Monza', 64], ['Lecce', 62], ['Venezia', 59], ['Cittadella', 57], ['Brescia', 56], ['Chievo Verona', 56]],
    scores: [
      ['Cittadella', 'Brescia', 1, 0],
      ['Venezia', 'Chievo Verona', 3, 2, 1, 1],
      ['Cittadella', 'Monza', 3, 0],
      ['Venezia', 'Lecce', 1, 0],
      ['Monza', 'Cittadella', 2, 0],
      ['Lecce', 'Venezia', 1, 1],
      ['Cittadella', 'Venezia', 0, 1],
      ['Venezia', 'Cittadella', 1, 1],
    ] },
  { year: 2021, winner: 'Monza',
    teams: [['Pisa', 67], ['Monza', 67], ['Brescia', 66], ['Ascoli', 65], ['Benevento', 63], ['Perugia', 58]],
    scores: [
      ['Ascoli', 'Benevento', 0, 1],
      ['Brescia', 'Perugia', 3, 2, 1, 1],
      ['Benevento', 'Pisa', 1, 0],
      ['Brescia', 'Monza', 1, 2],
      ['Pisa', 'Benevento', 1, 0],
      ['Monza', 'Brescia', 2, 1],
      ['Monza', 'Pisa', 2, 1],
      ['Pisa', 'Monza', 3, 4, 3, 2],
    ] },
  { year: 2022, winner: 'Cagliari',
    teams: [['Bari', 65], ['Parma', 60], ['Cagliari', 60], ['Südtirol', 58], ['Reggina', 50], ['Venezia', 49]],
    scores: [
      ['Südtirol', 'Reggina', 1, 0],
      ['Cagliari', 'Venezia', 2, 1],
      ['Südtirol', 'Bari', 1, 0],
      ['Cagliari', 'Parma', 3, 2],
      ['Bari', 'Südtirol', 1, 0],
      ['Parma', 'Cagliari', 0, 0],
      ['Cagliari', 'Bari', 1, 1],
      ['Bari', 'Cagliari', 0, 1],
    ] },
  { year: 2023, winner: 'Venezia',
    teams: [['Venezia', 70], ['Cremonese', 67], ['Catanzaro', 60], ['Palermo', 56], ['Sampdoria', 55], ['Brescia', 51]],
    scores: [
      ['Palermo', 'Sampdoria', 2, 0],
      ['Catanzaro', 'Brescia', 4, 2, 2, 2],
      ['Palermo', 'Venezia', 0, 1],
      ['Catanzaro', 'Cremonese', 2, 2],
      ['Venezia', 'Palermo', 2, 1],
      ['Cremonese', 'Catanzaro', 4, 1],
      ['Cremonese', 'Venezia', 0, 0],
      ['Venezia', 'Cremonese', 1, 0],
    ] },
  { year: 2024, winner: 'Cremonese',
    teams: [['Spezia', 66], ['Cremonese', 61], ['Juve Stabia', 55], ['Catanzaro', 53], ['Cesena', 53], ['Palermo', 52]],
    scores: [
      ['Catanzaro', 'Cesena', 1, 0],
      ['Juve Stabia', 'Palermo', 1, 0],
      ['Catanzaro', 'Spezia', 0, 2],
      ['Juve Stabia', 'Cremonese', 2, 1],
      ['Cremonese', 'Juve Stabia', 3, 0],
      ['Spezia', 'Catanzaro', 2, 1],
      ['Cremonese', 'Spezia', 0, 0],
      ['Spezia', 'Cremonese', 2, 3],
    ] },
  { year: 2025, winner: 'Monza',
    teams: [['Monza', 76], ['Palermo', 72], ['Catanzaro', 59], ['Modena', 55], ['Juve Stabia', 51], ['Avellino', 49]],
    scores: [
      ['Modena', 'Juve Stabia', 0, 1],
      ['Catanzaro', 'Avellino', 3, 0],
      ['Juve Stabia', 'Monza', 2, 2],
      ['Catanzaro', 'Palermo', 3, 0],
      ['Monza', 'Juve Stabia', 2, 1],
      ['Palermo', 'Catanzaro', 2, 0],
      ['Catanzaro', 'Monza', 0, 2],
      ['Monza', 'Catanzaro', 0, 2],
    ] },
];

function table(points = [70, 69, 68, 67, 66, 65]) {
  return [90, 85, ...points].map((pts, i) => ({ club: 'Team ' + (i + 1), pts }));
}

describe('Serie B promotion after 2012/13', () => {
  it.each(editions)('replays both venues, scores and promotion from $year', ({ year, teams, scores, winner }) => {
    const rows = [...table().slice(0, 2), ...teams.map(([club, pts]) => ({ club, pts }))];
    const remaining = new Map(scores.map(g => [g[0] + '|' + g[1], g]));
    const record = serieBPlayoffs(year, rows, (home, away, period) => {
      const key = home + '|' + away;
      const [, , hg, ag, home90, away90] = remaining.get(key)!;
      if (home90 !== undefined && period === 'regulation') return [home90, away90!];
      remaining.delete(key);
      if (home90 !== undefined) {
        expect(period).toBe('extra');
        return [hg - home90, ag - away90!];
      }
      expect(period).toBe('regulation');
      return [hg, ag];
    })!;
    expect(remaining.size).toBe(0);
    expect(record.promoted).toBe(winner);
    expect(record.ties.flatMap(t => t.games)).toHaveLength(8);
    if (year === 2014) expect(record.ties.at(-1)?.decision).toBe('seed');
    if (year === 2021) {
      expect(record.ties.at(-1)!.games[1]).toMatchObject({ home: 'Pisa', goals: [3, 2], extra: [0, 2] });
    }
    if (year === 2017) {
      const first = record.ties[0];
      expect(first.games[0]).toMatchObject({ home: 'Cittadella', away: 'Bari', goals: [2, 2], extra: [0, 0] });
      expect([first.winner, first.decision]).toEqual(['Cittadella', 'seed']);
    }
  });

  it.each([4, 5, 6, 7, 8])('plays exactly the ties required when the last qualifier is %i', last => {
    const rows = table([70, 61, ...[5, 6, 7, 8].map(i => i <= last ? 56 : 55)]);
    expect(serieBPlaces(2013, rows, false)).toEqual({ direct: 2, last: 8 });
    expect(serieBPlaces(2013, rows, true)).toEqual({ direct: 2, last });
    const result = serieBPlayoffs(2013, rows, () => [0, 0])!;
    expect(result.ties).toHaveLength(last - 3);
    expect(result.ties.flatMap(t => t.games)).toHaveLength([2, 4, 6, 7, 8][last - 4]);
    expect(result.promoted).toBe('Team 3');
    const games = result.ties.flatMap(t => t.games);
    expect(new Set(games.flatMap(g => [g.home, g.away]))).toEqual(new Set(rows.slice(2, last).map(r => r.club)));
    for (const tie of result.ties) {
      expect(tie.decision).toBe('seed');
      expect(tie.games.at(-1)?.home).toBe(tie.winner);
    }
  });

  it('switches both the direct gap and the limit on eighth place in 2017/18', () => {
    const rows = table([70, 60, 55, 54, 53, 52]);
    const direct = serieBPlayoffs(2016, rows, () => { throw Error('unexpected fixture'); })!;
    expect(direct).toMatchObject({ promoted: 'Team 3', ties: [], gap: 10 });
    expect(serieBPlaces(2017, rows, true)).toEqual({ direct: 2, last: 8 });
    expect(serieBPlaces(2017, table([70, 56, 55, 54, 53, 52]), true)).toEqual({ direct: 2, last: 8 });
    expect(serieBPlaces(2017, table([70, 55, 54, 53, 52, 51]), true).direct).toBe(3);
    render(<SerieBPlayoffReview result={direct} club="Team 3" />);
    expect(screen.getByText(/10 points ahead/)).toBeTruthy();
    expect(screen.queryByText(/Serie B playoffs/)).toBeNull();
  });

  it('reserves extra time and penalties in a level final for equal points from 2015/16', () => {
    const rows = table([70, 70, 68, 67, 66, 65]);
    const score = (home: string, away: string, period: string): [number, number] =>
      period === 'penalties' ? [4, 5] : [0, 0];
    const old = serieBPlayoffs(2014, rows, score)!;
    expect(old.promoted).toBe('Team 3');
    expect(old.ties.at(-1)!.games[1].extra).toBeUndefined();
    const current = serieBPlayoffs(2015, rows, score)!;
    expect(current.promoted).toBe('Team 4');
    expect(current.ties.at(-1)!.decision).toBe('penalties');
    expect(current.ties.filter(t => t.stage === 'Semifinal').every(t => t.games.every(g => !g.extra))).toBe(true);
    render(<SerieBPlayoffReview result={current} club="Team 4" />);
    const tie = screen.getByText('Final').closest('li')!;
    expect(within(tie).getByText(/5-4 on penalties/)).toBeTruthy();
    expect(within(tie).getByText(/0-0 on aggregate/)).toBeTruthy();
  });

  it('breaks a drawn first round on extra time and ignores away goals in a two-leg tie', () => {
    const result = serieBPlayoffs(2014, table(), (home, away, period) => {
      if (period === 'extra') return [0, 1];
      if (home === 'Team 7' && away === 'Team 3') return [0, 0];
      if (home === 'Team 3' && away === 'Team 7') return [2, 2];
      return [0, 0];
    })!;
    expect(result.ties[0].winner).toEqual('Team 7');
    expect(result.ties[2]).toMatchObject({ winner: 'Team 3', decision: 'seed' });
  });

  it('uses an independent draw and rejects an incomplete or duplicated promotion field', () => {
    const original = table();
    const first = simulateSerieB(2016, original, 901, {});
    simulateSerieB(2017, original, 46, {});
    expect(simulateSerieB(2016, original, 901, {})).toEqual(first);
    expect(original).toEqual(table());
    for (const wrong of [original.slice(0, 7), [...original.slice(0, 7), original[6]], [...original].reverse()]) {
      expect(simulateSerieB(2016, wrong, 901, {})).toBeNull();
    }
    expect(simulateSerieB(2012, original, 901, {})).toBeNull();
  });
});
