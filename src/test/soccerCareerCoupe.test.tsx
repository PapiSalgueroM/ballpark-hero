import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CoppaBoard } from '@/components/soccer-career/CoppaBoard';
import { coppaField, coppaGround, coppaResults, coppaSession, datedCupField } from '@/lib/soccerCareerCoppa';
import { coppaRules } from '@/lib/soccerCareerCoppaRules';
import { frenchPlayoffDates } from '@/lib/soccerLigue1Playoff';
import { frenchCupHosts } from '@/lib/soccerCareerCoupeCalendar';
import { historicalLigue1Members } from '@/lib/soccerCareerHistoricalLigue1';
import { openPlayedLeague } from '@/lib/soccerCareerPlayedLeague';

function league(club = 'PSG', year = 2019) {
  const members = historicalLigue1Members(year, club)!.map(club => ({ club, strength: 64 }));
  const rounds = year === 2019 ? ['PSG', 'Strasbourg'].includes(club) ? 27 : 28 : year >= 2023 ? 34 : 38;
  return openPlayedLeague({ year, members, club, league: 'Ligue 1', seed: 28,
    player: { position: 'ST', goalShare: .3, assistShare: .2, appearances: Array(rounds).fill(null) } })!;
}
const plan = { injuryStart: 0, injuryLength: 0, unavailable: 0 };
const start = { plan, entries: [] };

describe('Coupe de France, shortened 2019/20 season', () => {
  it('uses the French field and calendar without widening old Italian save formats', () => {
    expect(coppaField(league())).toBeNull();
    for (const year of [2018, 2020]) {
      expect(datedCupField(league('PSG', year))).toBeNull();
      expect(coppaSession(league('PSG', year), start)).toBeNull();
    }
    const draw = datedCupField(league())!;
    expect(draw.map(round => round.length)).toEqual([8, 4, 2, 1]);
    expect(draw.flat().every(t => t.legs.length === 1 && !t.awayGoals)).toBe(true);
    expect(draw[0].map(t => t.teams)).toEqual([
      ['Nice', 'Lyon'], ['Marseille', 'Strasbourg'], ['Limonest', 'Dijon'], ['Pau', 'PSG'],
      ['Épinal', 'Lille'], ['Monaco', 'Saint-Étienne'], ['Belfort', 'Montpellier'], ['Angers', 'Rennes'],
    ]);
    expect(draw[3][0].legs[0].date).toBe('2020-07-24');
    expect(coppaGround(draw[3][0], 'PSG', 3, 0)).toBe('Saint-Denis');
    expect(coppaRules(2019, 'Final', 'Ligue 1')).toMatchObject({ straightToPenalties: false, awayGoals: false });
    expect(coppaRules(2019, 'Final', 'Serie A').straightToPenalties).toBe(true);
  });

  it('inverts a later fixture only when the second team is at least two divisions lower', () => {
    expect(frenchCupHosts('Lyon', 'Pau')).toEqual(['Pau', 'Lyon']);
    expect(frenchCupHosts('Pau', 'Limonest')).toEqual(['Limonest', 'Pau']);
    expect(frenchCupHosts('Pau', 'Belfort')).toEqual(['Pau', 'Belfort']);
    expect(frenchCupHosts('Épinal', 'PSG')).toEqual(['Épinal', 'PSG']);
  });

  it('withholds opponents and scores across both the March pause and July restart', () => {
    const field = datedCupField(league())!;
    const board = (date: string) => coppaResults(field, date);
    expect(board('2020-01-27').map(r => r.length)).toEqual([8, 0, 0, 0]);
    expect(board('2020-01-29')[1]).toHaveLength(3);
    expect(board('2020-03-04')[3]).toEqual([]);
    expect(board('2020-03-05')[3]).toHaveLength(1);
    expect(board('2020-07-23')[3][0].games[0].score).toBeUndefined();
    const html = (date: string) => renderToStaticMarkup(<CoppaBoard view={{
      club: 'PSG', year: 2019, league: 'Ligue 1', coppa: board(date),
    }} />);
    expect(html('2020-07-23')).toContain('24 Jul 2020');
    expect(html('2020-07-24')).toContain('Saint-Denis');
    expect(html('2020-07-24')).not.toMatch(/Coppa Italia|Rome|away goals/i);
    expect(board('2020-07-24')[3][0].result).toBeTruthy();
  });

  it('rejects premature, misplaced or invalid actions and preserves the signed club spelling', () => {
    const club = 'Saint-Etienne';
    const archive = league(club);
    const session = coppaSession(archive, start)!;
    expect(session.view).toMatchObject({ due: false, day: {
      afterLeague: 21, opponent: 'Monaco', single: true, date: '28 Jan 2020', ground: 'Away',
    } });
    const fixture = session.view!.day.fixture;
    expect(session.board[0].filter(t => t.teams.includes(club))).toHaveLength(1);
    expect(coppaSession(archive, { ...start, entries: [{ fixture, sim: true }] })).toBeNull();
    expect(coppaSession(archive, { ...start, active: { fixture, calls: [] } })).toBeNull();
    expect(coppaSession(archive, { ...start, review: true })).toBeNull();
    expect(coppaSession(league(), { ...start, plan: { ...plan, injuryStart: 27, injuryLength: 1 } })).toBeNull();
    expect(coppaSession(league('Nantes'), start)!.run?.stages).toEqual([{ stage: 'early', won: false }]);
  });
});

describe('Coupe de France, spring 2021', () => {
  function calendar(club: string) {
    return openPlayedLeague({ ...league(club, 2020), frenchCalendar: 'ligue-1-v1' })!;
  }

  it('places all 16 entrants and keeps the March winner waiting for the second tie', () => {
    const field = datedCupField(calendar('PSG'))!;
    expect(field[0].map(tie => tie.teams)).toEqual([
      ['Rumilly Vallières', 'Le Puy'], ['Saumur', 'Toulouse'], ['Red Star', 'Lyon'], ['Monaco', 'Metz'],
      ['Canet Roussillon', 'Boulogne'], ['Châteaubriant', 'Montpellier'], ['PSG', 'Lille'], ['Sedan', 'Angers'],
    ]);
    const board = (day: string) => coppaResults(field, day);
    expect(board('2021-03-16')[0].every(t => !t.result)).toBe(true);
    expect(board('2021-03-17')[0].filter(t => t.result).map(t => t.teams)).toEqual([['PSG', 'Lille']]);
    expect(board('2021-04-06')[1]).toEqual([]);
    expect(board('2021-04-07')[1]).toHaveLength(3);
    expect(board('2021-04-08')[1]).toHaveLength(4);
    expect(board('2021-05-12')[3]).toEqual([]);
    expect(board('2021-05-13')[3][0].result).toBeUndefined();
    expect(board('2021-05-19')[3][0].result).toBeTruthy();
    expect(field[3][0].venue).toBe('Saint-Denis');
    const html = renderToStaticMarkup(<CoppaBoard view={{
      club: 'PSG', year: 2020, league: 'Ligue 1', coppa: board('2021-05-18'),
    }} />);
    expect(html).toContain('Only the final in Saint-Denis has extra time.');
    expect(html).toContain('19 May 2021');
  });

  it('skips extra time until the final and applies the home draw rule at the correct level', () => {
    for (const round of ['Round of 16', 'Quarter-final', 'Semi-final', 'Final']) {
      expect(coppaRules(2020, round, 'Ligue 1')).toEqual({
        straightToPenalties: round !== 'Final', awayGoals: false, finalCity: 'Saint-Denis',
      });
    }
    expect(frenchCupHosts('PSG', 'Toulouse', 2020)).toEqual(['PSG', 'Toulouse']);
    expect(frenchCupHosts('PSG', 'Red Star', 2020)).toEqual(['Red Star', 'PSG']);
    expect(frenchCupHosts('Toulouse', 'Boulogne', 2020)).toEqual(['Toulouse', 'Boulogne']);
    expect(frenchCupHosts('Toulouse', 'Sedan', 2020)).toEqual(['Sedan', 'Toulouse']);
    expect(frenchCupHosts('Boulogne', 'Saumur', 2020)).toEqual(['Saumur', 'Boulogne']);
  });

  it.each([
    ['PSG', '17 Mar 2021', 'Lille', 29], ['Lille', '17 Mar 2021', 'PSG', 29],
    ['Monaco', '6 Apr 2021', 'Metz', 31], ['Metz', '6 Apr 2021', 'Monaco', 31],
    ['Angers', '7 Apr 2021', 'Sedan', 31], ['Montpellier', '7 Apr 2021', 'Châteaubriant', 31],
    ['Lyon', '8 Apr 2021', 'Red Star', 31],
  ] as const)('opens %s on its own cup date and rejects an early kickoff', (club, date, opponent, afterLeague) => {
    const ledger = calendar(club);
    const dateBook = coppaSession(ledger, start)!;
    expect(dateBook.view).toMatchObject({ due: false, day: { date, opponent, afterLeague, single: true } });
    const fixture = dateBook.view!.day.fixture;
    expect(coppaSession(ledger, { ...start, active: { fixture, calls: [] } })).toBeNull();
    expect(coppaSession(ledger, { ...start, entries: [{ fixture, sim: true }] })).toBeNull();
    expect(coppaField(ledger)).toBeNull();
    expect(coppaSession(calendar('Marseille'), start)!.run?.stages).toEqual([{ stage: 'early', won: false }]);
  });
});

describe('Coupe de France, 2021/22', () => {
  function calendar(club: string) {
    return openPlayedLeague({ ...league(club, 2021), frenchCalendar: 'ligue-1-v1' })!;
  }

  it('uses the dated season, reverses the Versailles ties and keeps the two-tier rule elsewhere', () => {
    expect(datedCupField(league('Nice', 2021))).toBeNull();
    expect(coppaField(calendar('Nice'))).toBeNull();
    expect(frenchCupHosts('Toulouse', 'Versailles', 2021)).toEqual(['Toulouse', 'Versailles']);
    expect(frenchCupHosts('Versailles', 'Nice', 2021)).toEqual(['Nice', 'Versailles']);
    expect(frenchCupHosts('Bergerac', 'Versailles', 2021)).toEqual(['Bergerac', 'Versailles']);
    expect(frenchCupHosts('Toulouse', 'Bergerac', 2021)).toEqual(['Bergerac', 'Toulouse']);
    expect(frenchCupHosts('Monaco', 'Amiens', 2021)).toEqual(['Monaco', 'Amiens']);
    expect(coppaSession(calendar('Lyon'), start)!.run?.stages).toEqual([{ stage: 'early', won: false }]);
    expect(coppaSession(calendar('Marseille'), start)!.view?.day).toMatchObject({
      afterLeague: 21, date: '29 Jan 2022', opponent: 'Montpellier', ground: 'Home',
    });
    expect(coppaSession(calendar('Nice'), start)!.view?.day).toMatchObject({
      afterLeague: 22, date: '31 Jan 2022', opponent: 'PSG', ground: 'Away',
    });
    for (const round of ['Round of 16', 'Quarter-final', 'Semi-final', 'Final']) {
      expect(coppaRules(2021, round, 'Ligue 1')).toEqual({
        straightToPenalties: round !== 'Final', awayGoals: false, finalCity: 'Saint-Denis',
      });
    }
    expect(coppaRules(2021, 'Quarter-final', 'Serie A').straightToPenalties).toBe(false);
  });

  it('reveals each feeder result only after its date and keeps the actual final on 7 May', () => {
    const field = datedCupField(calendar('Nice'), tie => {
      const winner = ['Nantes', 'Nice', 'Versailles', 'Monaco', 'Amiens', 'Bastia', 'Marseille', 'Bergerac']
        .find(name => tie.teams.includes(name))!;
      return { ...tie, winner };
    })!;
    expect(field[2].map(t => t.teams)).toEqual([['Nice', 'Versailles'], ['Nantes', 'Monaco']]);
    expect(field[3][0]).toMatchObject({ teams: ['Nice', 'Nantes'], venue: 'Saint-Denis', legs: [{ date: '2022-05-07' }] });
    const board = (day: string) => coppaResults(field, day);
    expect(board('2022-01-27')[0].every(t => !t.result)).toBe(true);
    expect(board('2022-01-30')[1]).toHaveLength(3);
    expect(board('2022-01-31')[1]).toHaveLength(4);
    expect(board('2022-02-09')[2]).toHaveLength(1);
    expect(board('2022-03-01')[3]).toEqual([]);
    expect(board('2022-03-02')[3][0].games[0].score).toBeUndefined();
    expect(board('2022-05-06')[3][0].result).toBeUndefined();
    expect(board('2022-05-07')[3][0].result).toBeTruthy();
  });

  it('protects the league weekend for every possible pair of finalists', () => {
    const ledger = calendar('Brest');
    const busy = new Set(['PSG', 'Marseille', 'Montpellier', 'Brest', 'Reims', 'Monaco', 'Lens']);
    const entrants = datedCupField(ledger)![0].flatMap(t => t.teams);
    expect(new Set(entrants).size).toBe(16);
    for (const home of entrants.slice(0, 8)) for (const away of entrants.slice(8)) {
      const field = datedCupField(ledger, tie => ({
        ...tie, winner: tie.teams.find(n => n === home || n === away) ?? tie.winner,
      }))!;
      const final = field[3][0];
      expect(final.teams).toEqual([home, away]);
      const clash = busy.has(home) || busy.has(away);
      const date = clash ? '2022-05-04' : '2022-05-07';
      expect(final.legs[0].date).toBe(date);
      expect(final.legs[0].movedFrom).toBe(clash ? '2022-05-07' : undefined);
      const may = coppaResults(field, '2022-05-04')[3][0];
      expect(!!may.result).toBe(clash);
      expect(may.games[0].date).toBe(clash ? '4 May 2022 (moved from 7 May 2022)' : '7 May 2022');
    }
  });
});

describe('Coupe de France, 2022/23', () => {
  function calendar(club: string) {
    return openPlayedLeague({ ...league(club, 2022), frenchCalendar: 'ligue-1-v1' })!;
  }

  it('keeps the old calendar separate, uses the correct tiers and reserves extra time for the final', () => {
    expect(datedCupField(league('Nantes', 2022))).toBeNull();
    expect(coppaField(calendar('Nantes'))).toBeNull();
    for (const host of ['Lyon', 'Lille', 'Grenoble', 'Annecy', 'Rodez', 'Paris FC']) {
      expect(frenchCupHosts(host, 'Vierzon', 2022)).toEqual(['Vierzon', host]);
    }
    expect(frenchCupHosts('PSG', 'Annecy', 2022)).toEqual(['PSG', 'Annecy']);
    expect(coppaSession(calendar('Brest'), start)!.run?.stages).toEqual([{ stage: 'early', won: false }]);
    expect(coppaSession(calendar('Marseille'), start)!.view?.day).toMatchObject({
      afterLeague: 22, date: '8 Feb 2023', opponent: 'PSG', ground: 'Home',
    });
    expect(coppaSession(calendar('Lens'), start)!.view?.day).toMatchObject({
      afterLeague: 22, date: '9 Feb 2023', opponent: 'Lorient', ground: 'Away',
    });
    for (const round of ['Round of 16', 'Quarter-final', 'Semi-final', 'Final']) {
      expect(coppaRules(2022, round, 'Ligue 1')).toEqual({
        straightToPenalties: round !== 'Final', awayGoals: false, finalCity: 'Saint-Denis',
      });
    }
    expect(coppaRules(2022, 'Quarter-final', 'Serie A').straightToPenalties).toBe(false);
  });

  it('reveals the two quarter-final dates, semi-finals and April final only when due', () => {
    const field = datedCupField(calendar('Toulouse'), tie => {
      const winner = ['Toulouse', 'Nantes', 'Lyon', 'Annecy', 'Lens', 'Grenoble', 'Marseille', 'Rodez']
        .find(name => tie.teams.includes(name))!;
      return { ...tie, winner };
    })!;
    expect(field[1].map(t => t.teams)).toEqual([
      ['Nantes', 'Lens'], ['Lyon', 'Grenoble'], ['Marseille', 'Annecy'], ['Toulouse', 'Rodez'],
    ]);
    expect(field[2].map(t => t.teams)).toEqual([['Nantes', 'Lyon'], ['Annecy', 'Toulouse']]);
    expect(field[3][0]).toMatchObject({ teams: ['Nantes', 'Toulouse'], venue: 'Saint-Denis', legs: [{ date: '2023-04-29' }] });
    const board = (day: string) => coppaResults(field, day);
    expect(board('2023-02-07')[0].every(t => !t.result)).toBe(true);
    expect(board('2023-02-08')[1]).toHaveLength(3);
    expect(board('2023-02-09')[1]).toHaveLength(4);
    expect(board('2023-02-28')[1].filter(g => g.result).map(g => g.teams)).toEqual([['Lyon', 'Grenoble']]);
    expect(board('2023-02-28')[2]).toEqual([]);
    expect(board('2023-03-01')[2]).toHaveLength(2);
    expect(board('2023-04-05')[3]).toEqual([]);
    expect(board('2023-04-06')[3][0].games[0].score).toBeUndefined();
    expect(board('2023-04-28')[3][0].result).toBeUndefined();
    expect(board('2023-04-29')[3][0].result).toBeTruthy();
  });

  it('leaves round 33 intact for every possible final and labels a rescheduled cup date', () => {
    const ledger = calendar('Lille');
    const busy = new Set(['Lyon', 'Lille', 'Reims', 'Marseille', 'Auxerre', 'PSG', 'Lorient', 'Angers']);
    const entrants = datedCupField(ledger)![0].flatMap(t => t.teams);
    expect(new Set(entrants).size).toBe(16);
    for (const home of entrants.slice(0, 8)) for (const away of entrants.slice(8)) {
      const field = datedCupField(ledger, tie => ({
        ...tie, winner: tie.teams.find(n => n === home || n === away) ?? tie.winner,
      }))!;
      const final = field[3][0];
      expect(final.teams).toEqual([home, away]);
      const clash = busy.has(home) || busy.has(away);
      expect(final.legs[0].date).toBe(clash ? '2023-04-26' : '2023-04-29');
      expect(final.legs[0].movedFrom).toBe(clash ? '2023-04-29' : undefined);
      const shown = coppaResults(field, '2023-04-26')[3][0];
      expect(!!shown.result).toBe(clash);
      expect(shown.games[0].date).toBe(clash ? '26 Apr 2023 (moved from 29 Apr 2023)' : '29 Apr 2023');
    }
  });
});

describe('Coupe de France, 2023/24', () => {
  function calendar(club: string) {
    return openPlayedLeague({ ...league(club, 2023), frenchCalendar: 'ligue-1-v1', frenchPlayoff: 'ligue-1-2023-v1' })!;
  }

  it('keeps the 34-game clock and places the six lower-division entrants at their actual levels', () => {
    expect(datedCupField(league('PSG', 2023))).toBeNull();
    expect(coppaField(calendar('PSG'))).toBeNull();
    expect(coppaSession(calendar('Metz'), start)!.run?.stages).toEqual([{ stage: 'early', won: false }]);
    expect(coppaSession(calendar('Monaco'), start)!.view?.day).toMatchObject({
      afterLeague: 20, date: '8 Feb 2024', opponent: 'Rouen', ground: 'Away',
    });
    expect(coppaSession(calendar('Rennes'), start)!.view?.day).toMatchObject({
      afterLeague: 20, date: '6 Feb 2024', opponent: 'Sochaux', ground: 'Away',
    });
    for (const club of ['Rouen', 'Sochaux', 'Le Puy', 'Saint-Priest']) {
      expect(frenchCupHosts('PSG', club, 2023)).toEqual([club, 'PSG']);
    }
    for (const club of ['Laval', 'Valenciennes']) {
      expect(frenchCupHosts('PSG', club, 2023)).toEqual(['PSG', club]);
      expect(frenchCupHosts(club, 'Le Puy', 2023)).toEqual(['Le Puy', club]);
      expect(frenchCupHosts(club, 'Rouen', 2023)).toEqual([club, 'Rouen']);
    }
    expect(frenchCupHosts('Rouen', 'Saint-Priest', 2023)).toEqual(['Saint-Priest', 'Rouen']);
    for (const round of ['Round of 16', 'Quarter-final', 'Semi-final', 'Final']) {
      expect(coppaRules(2023, round, 'Ligue 1')).toEqual({
        straightToPenalties: round !== 'Final', awayGoals: false, finalCity: 'Stade Pierre-Mauroy',
      });
    }
    expect(coppaRules(2023, 'Quarter-final', 'Serie A').straightToPenalties).toBe(false);
  });

  it('waits for PSG vs Nice on 13 March before showing the second semi-final', () => {
    const field = datedCupField(calendar('Lyon'), tie => {
      const winner = ['PSG', 'Lyon', 'Rennes', 'Valenciennes', 'Strasbourg', 'Rouen', 'Nice', 'Le Puy']
        .find(name => tie.teams.includes(name))!;
      return { ...tie, winner };
    })!;
    expect(field[1].map(t => t.teams)).toEqual([
      ['Lyon', 'Strasbourg'], ['Rouen', 'Valenciennes'], ['PSG', 'Nice'], ['Le Puy', 'Rennes'],
    ]);
    expect(field[2].map(t => t.teams)).toEqual([['Lyon', 'Valenciennes'], ['PSG', 'Rennes']]);
    const board = (date: string) => coppaResults(field, date);
    expect(board('2024-02-05')[0].every(t => !t.result)).toBe(true);
    expect(board('2024-02-07')[1]).toHaveLength(3);
    expect(board('2024-02-08')[1]).toHaveLength(4);
    expect(board('2024-02-29')[1].filter(t => !t.result).map(t => t.teams)).toEqual([['PSG', 'Nice']]);
    expect(board('2024-03-12')[2]).toHaveLength(1);
    expect(board('2024-03-13')[2]).toHaveLength(2);
    expect(board('2024-04-02')[3]).toEqual([]);
    expect(board('2024-04-03')[3][0].teams).toEqual(['Lyon', 'PSG']);
    expect(board('2024-05-24')[3][0].games[0].score).toBeUndefined();
    expect(board('2024-05-25')[3][0].result).toBeTruthy();
  });

  it('keeps the neutral final on 25 May after matchday 34 for all 64 possible pairings', () => {
    const ledger = calendar('Lyon');
    const entrants = datedCupField(ledger)![0].flatMap(t => t.teams);
    expect(new Set(entrants).size).toBe(16);
    for (const home of entrants.slice(0, 8)) for (const away of entrants.slice(8)) {
      const field = datedCupField(ledger, tie => ({
        ...tie, winner: tie.teams.find(n => n === home || n === away) ?? tie.winner,
      }))!;
      const final = field[3][0];
      expect(final.teams).toEqual([home, away]);
      expect(final.legs[0].date).toBe('2024-05-25');
      expect(final.legs[0].movedFrom).toBeUndefined();
      expect(coppaGround(final, home, 3, 0)).toBe('Stade Pierre-Mauroy');
      expect(coppaGround(final, away, 3, 0)).toBe('Stade Pierre-Mauroy');
    }
  });
});

describe('Coupe de France, 2024/25', () => {
  function calendar(club: string) {
    return openPlayedLeague({ ...league(club, 2024), frenchCalendar: 'ligue-1-v1', frenchPlayoff: 'ligue-1-2024-v1' })!;
  }

  it('keeps the February fixtures and the last-16 division gaps', () => {
    expect(datedCupField(league('PSG', 2024))).toBeNull();
    expect(coppaField(calendar('PSG'))).toBeNull();
    expect(coppaSession(calendar('Monaco'), start)!.run?.stages).toEqual([{ stage: 'early', won: false }]);
    expect(coppaSession(calendar('Reims'), start)!.view?.day).toMatchObject({
      afterLeague: 20, date: '6 Feb 2025', opponent: 'Bourgoin-Jallieu', ground: 'Away',
    });
    for (const club of ['Le Mans', 'Bourgoin-Jallieu', 'Stade Briochin', 'Cannes', 'Dives-Cabourg']) {
      expect(frenchCupHosts('PSG', club, 2024)).toEqual([club, 'PSG']);
    }
    for (const club of ['Dunkerque', 'Guingamp', 'Troyes']) {
      expect(frenchCupHosts('PSG', club, 2024)).toEqual(['PSG', club]);
      expect(frenchCupHosts(club, 'Stade Briochin', 2024)).toEqual(['Stade Briochin', club]);
      expect(frenchCupHosts(club, 'Le Mans', 2024)).toEqual([club, 'Le Mans']);
    }
    for (const round of ['Round of 16', 'Quarter-final', 'Semi-final', 'Final']) {
      expect(coppaRules(2024, round, 'Ligue 1')).toEqual({
        straightToPenalties: round !== 'Final', awayGoals: false, finalCity: 'Saint-Denis',
      });
    }
    expect(coppaRules(2024, 'Semi-final', 'Serie A').straightToPenalties).toBe(false);
  });

  it('only reveals each draw when both opponents have qualified', () => {
    const field = datedCupField(calendar('PSG'), tie => {
      const winner = ['PSG', 'Reims', 'Cannes', 'Dunkerque', 'Stade Briochin', 'Angers', 'Brest', 'Guingamp']
        .find(name => tie.teams.includes(name))!;
      return { ...tie, winner };
    })!;
    expect(field[1].map(t => t.teams)).toEqual([
      ['Brest', 'Dunkerque'], ['Stade Briochin', 'PSG'], ['Cannes', 'Guingamp'], ['Angers', 'Reims'],
    ]);
    expect(field[2].map(t => t.teams)).toEqual([['Dunkerque', 'PSG'], ['Cannes', 'Reims']]);
    const board = (date: string) => coppaResults(field, date);
    expect(board('2025-02-03')[0].every(t => !t.result)).toBe(true);
    expect(board('2025-02-05')[1]).toHaveLength(3);
    expect(board('2025-02-06')[1]).toHaveLength(4);
    expect(board('2025-02-25')[2]).toHaveLength(1);
    expect(board('2025-04-01')[3]).toEqual([]);
    expect(board('2025-04-02')[3][0].teams).toEqual(['PSG', 'Reims']);
    expect(board('2025-05-21')[3][0].games[0].score).toBeUndefined();
    expect(board('2025-05-23')[3][0].result).toBeUndefined();
    expect(board('2025-05-24')[3][0].result).toBeTruthy();
  });

  it('keeps all 64 potential finals in Saint-Denis on 24 May', () => {
    const ledger = calendar('Reims');
    const entrants = datedCupField(ledger)![0].flatMap(t => t.teams);
    expect(new Set(entrants).size).toBe(16);
    for (const home of entrants.slice(0, 8)) for (const away of entrants.slice(8)) {
      const final = datedCupField(ledger, tie => ({
        ...tie, winner: tie.teams.find(n => n === home || n === away) ?? tie.winner,
      }))![3][0];
      expect(final.teams).toEqual([home, away]);
      expect(final.legs[0].date).toBe('2025-05-24');
      expect(final.legs[0].movedFrom).toBeUndefined();
      expect(coppaGround(final, away, 3, 0)).toBe('Saint-Denis');
    }
  });
});

describe('Coupe de France, 2025/26', () => {
  function calendar(club: string) {
    return openPlayedLeague({ ...league(club, 2025), frenchCalendar: 'ligue-1-v1', frenchPlayoff: 'ligue-1-2025-v1' })!;
  }

  it('keeps PSG and Nantes out of the draw and Paris FC in it', () => {
    expect(datedCupField(league('Nice', 2025))).toBeNull();
    for (const team of ['Nantes', 'PSG']) {
      const run = coppaSession(calendar(team), start)!.run!;
      expect(run.stages).toEqual([{ stage: 'early', won: false }]);
    }
    expect(coppaSession(calendar('Paris FC'), start)!.view?.day).toMatchObject({
      date: '4 Feb 2026', opponent: 'Lorient', ground: 'Away',
    });
    for (const club of ['Reims', 'Le Mans', 'Montpellier', 'Laval', 'Troyes', 'Amiens']) {
      expect(frenchCupHosts('Lens', club, 2025)).toEqual(['Lens', club]);
    }
    for (const round of ['Round of 16', 'Quarter-final', 'Semi-final', 'Final']) {
      expect(coppaRules(2025, round, 'Ligue 1')).toEqual({
        straightToPenalties: round !== 'Final', awayGoals: false, finalCity: 'Saint-Denis',
      });
    }
    expect(coppaRules(2025, 'Semi-final', 'Serie A').straightToPenalties).toBe(false);
  });

  it('keeps the two April meetings separate from PSG vs Nantes and hides the final score until 22 May', () => {
    const field = datedCupField(calendar('Nice'), tie => {
      const winner = ['Lens', 'Nice', 'Toulouse', 'Strasbourg', 'Reims', 'Lyon', 'Marseille', 'Lorient']
        .find(name => tie.teams.includes(name))!;
      return { ...tie, winner };
    })!;
    const board = (date: string) => coppaResults(field, date);
    expect(board('2026-02-02')[0].every(t => !t.result)).toBe(true);
    expect(board('2026-02-04')[1]).toHaveLength(3);
    expect(board('2026-02-05')[1].map(t => t.teams)).toEqual([
      ['Lyon', 'Lens'], ['Marseille', 'Toulouse'], ['Strasbourg', 'Reims'], ['Lorient', 'Nice'],
    ]);
    expect(board('2026-03-04')[2]).toHaveLength(1);
    expect(board('2026-03-05')[2].map(t => t.teams)).toEqual([['Lens', 'Toulouse'], ['Strasbourg', 'Nice']]);
    expect(board('2026-04-21')[3]).toEqual([]);
    expect(board('2026-04-22')[3][0].teams).toEqual(['Lens', 'Nice']);
    expect(board('2026-05-21')[3][0].games[0].score).toBeUndefined();
    expect(board('2026-05-22')[3][0].result).toBeTruthy();
  });

  it('keeps every possible final before both playoff legs on a neutral ground', () => {
    const ledger = calendar('Nice');
    const entrants = datedCupField(ledger)![0].flatMap(t => t.teams);
    expect(new Set(entrants).size).toBe(16);
    for (const home of entrants.slice(0, 8)) for (const away of entrants.slice(8)) {
      const final = datedCupField(ledger, tie => ({
        ...tie, winner: tie.teams.find(n => n === home || n === away) ?? tie.winner,
      }))![3][0];
      expect(final.teams).toEqual([home, away]);
      expect(final.legs[0].date).toBe('2026-05-22');
      expect(final.legs[0].movedFrom).toBeUndefined();
      expect(coppaGround(final, away, 3, 0)).toBe('Saint-Denis');
    }
  });
});

describe('Coupe de France, 2018/19', () => {
  function calendar() {
    return openPlayedLeague({ ...league('Rennes', 2018), frenchCalendar: 'ligue-1-v1', frenchPlayoff: 'ligue-1-2018-v1' })!;
  }

  it('keeps the Vitré quarter-final in March and permits extra time from the last 16', () => {
    expect(datedCupField(league('Rennes', 2018))).toBeNull();
    const field = datedCupField(calendar(), tie => {
      const winner = ['Rennes', 'PSG', 'Lyon', 'Nantes', 'Orléans', 'Dijon', 'Caen', 'Vitré'].find(t => tie.teams.includes(t))!;
      return { ...tie, winner };
    })!;
    for (const stage of ['Round of 16', 'Quarter-final', 'Semi-final', 'Final']) {
      expect(coppaRules(2018, stage, 'Ligue 1')).toEqual({
        straightToPenalties: false, awayGoals: false, finalCity: 'Saint-Denis',
      });
    }
    expect(field[1].map(t => t.teams)).toEqual([
      ['Lyon', 'Caen'], ['Rennes', 'Orléans'], ['PSG', 'Dijon'], ['Vitré', 'Nantes'],
    ]);
    expect(coppaResults(field, '2019-03-05')[2].map(t => t.teams)).toEqual([['Lyon', 'Rennes']]);
    expect(coppaResults(field, '2019-03-06')[2][1].teams).toEqual(['PSG', 'Nantes']);
    expect(coppaResults(field, '2019-04-02')[3]).toEqual([]);
    expect(coppaResults(field, '2019-04-03')[3][0].teams).toEqual(['Rennes', 'PSG']);
    expect(coppaResults(field, '2019-04-26')[3][0].result).toBeUndefined();
    expect(coppaResults(field, '2019-04-27')[3][0].result).toBeTruthy();
  });

  it('makes room for Guingamp and all 64 possible finals without moving league fixtures', () => {
    const ledger = calendar();
    const entrants = datedCupField(ledger)![0].flatMap(t => t.teams);
    expect(new Set(entrants).size).toBe(16);
    const busy = new Set(['Lyon', 'Guingamp', 'Caen', 'Lille', 'Nantes', 'Dijon', 'Toulouse']);
    for (const home of entrants.slice(0, 8)) for (const away of entrants.slice(8)) {
      const field = datedCupField(ledger, tie => ({
        ...tie, winner: tie.teams.find(n => n === home || n === away) ?? tie.winner,
      }))!;
      const final = field[3][0];
      const moved = busy.has(home) || busy.has(away);
      expect(final.teams).toEqual([home, away]);
      expect(final.legs[0].date).toBe(moved ? '2019-04-24' : '2019-04-27');
      expect(final.legs[0].movedFrom).toBe(moved ? '2019-04-27' : undefined);
      expect(coppaGround(final, home, 3, 0)).toBe('Saint-Denis');
      if (home === 'Guingamp') {
        expect(field[2][0].legs[0]).toMatchObject({ date: '2019-04-11', movedFrom: '2019-04-02' });
      }
    }
  });
});

describe('Coupe de France, 2016/17', () => {
  it('keeps CA Bastia separate and reveals the final in April without leaking the May result', () => {
    const old = league('Bastia', 2016);
    expect(datedCupField(old)).toBeNull();
    const winners = [
      ['Angers', 'Bordeaux', 'Fréjus', 'Guingamp', 'Avranches', 'PSG', 'Monaco', 'Lille'],
      ['Angers', 'Guingamp', 'PSG', 'Monaco'], ['Angers', 'PSG'], ['PSG'],
    ];
    const field = datedCupField(openPlayedLeague({ ...old, frenchCalendar: 'ligue-1-v1' })!,
      (tie, i) => ({ ...tie, winner: winners[i].find(t => tie.teams.includes(t))! }))!;
    expect(field[0][0].teams).toEqual(['CA Bastia', 'Angers']);
    expect(field.flat().some(t => t.teams.includes('Bastia'))).toBe(false);
    expect(frenchCupHosts('Lille', 'Avranches', 2016)).toEqual(['Avranches', 'Lille']);
    expect(frenchCupHosts('Lille', 'Niort', 2016)).toEqual(['Lille', 'Niort']);
    expect(coppaResults(field, '2017-04-25')[3]).toEqual([]);
    expect(coppaResults(field, '2017-04-26')[3][0].teams).toEqual(['Angers', 'PSG']);
    expect(coppaResults(field, '2017-05-26')[3][0].result).toBeUndefined();
    expect(coppaResults(field, '2017-05-27')[3][0].result).toBeTruthy();
  });

  it('reserves two whole rest days for a finalist in 18th', () => {
    expect(frenchPlayoffDates(2016, true)).toMatchObject({ away: '24 May', home: '30 May' });
    expect(frenchPlayoffDates(2016)).toMatchObject({ away: '25 May', home: '28 May' });
    expect(frenchPlayoffDates(2024, true)).toEqual(frenchPlayoffDates(2024));
  });
});

describe('Coupe de France, 2017/18', () => {
  const calendar = () => openPlayedLeague({ ...league('PSG', 2017), frenchCalendar: 'ligue-1-v1' })!;

  it('keeps the 1 March quarter-final and 18 April semi-final hidden until played', () => {
    const winners = [
      ['Les Herbiers', 'Lens', 'Chambly', 'Strasbourg', 'Caen', 'Lyon', 'PSG', 'Marseille'],
      ['Les Herbiers', 'Chambly', 'Caen', 'PSG'], ['Les Herbiers', 'PSG'], ['PSG'],
    ];
    const field = datedCupField(calendar(), (tie, round) => ({
      ...tie, winner: winners[round].find(team => tie.teams.includes(team))!,
    }))!;
    expect(field[1].map(t => t.teams)).toEqual([
      ['Les Herbiers', 'Lens'], ['Chambly', 'Strasbourg'], ['Caen', 'Lyon'], ['PSG', 'Marseille'],
    ]);
    expect(coppaResults(field, '2018-02-28')[2].map(t => t.teams)).toEqual([['Les Herbiers', 'Chambly']]);
    expect(coppaResults(field, '2018-03-01')[2][1].teams).toEqual(['Caen', 'PSG']);
    expect(coppaResults(field, '2018-04-17')[3]).toEqual([]);
    expect(coppaResults(field, '2018-04-18')[3][0].teams).toEqual(['Les Herbiers', 'PSG']);
    expect(coppaResults(field, '2018-05-07')[3][0].result).toBeUndefined();
    expect(coppaResults(field, '2018-05-08')[3][0].result).toBeTruthy();
  });

  it('keeps the neutral final and applies the two-division host rule to alternate draws', () => {
    const ledger = calendar();
    const sides = datedCupField(ledger)![0].flatMap(t => t.teams);
    expect(new Set(sides).size).toBe(16);
    for (const a of sides.slice(0, 8)) for (const b of sides.slice(8)) {
      const draw = datedCupField(ledger, tie => ({
        ...tie, winner: tie.teams.find(c => c === a || c === b) ?? tie.winner,
      }))!;
      expect(draw[3][0]).toMatchObject({ teams: [a, b], venue: 'Saint-Denis', legs: [{ date: '2018-05-08' }] });
      expect(draw.flat().every(t => !t.legs[0].movedFrom && !t.awayGoals)).toBe(true);
    }
    expect(frenchCupHosts('Lens', 'Granville', 2017)).toEqual(['Granville', 'Lens']);
    expect(frenchCupHosts('Lens', 'Chambly', 2017)).toEqual(['Lens', 'Chambly']);
    expect(frenchCupHosts('Lyon', 'Chambly', 2017)).toEqual(['Chambly', 'Lyon']);
  });
});

describe('Coupe de France, 2015/16', () => {
  const winners = [
    ['Sochaux', 'Nantes', 'Granville', 'Marseille', 'Lorient', 'GFC Ajaccio', 'Saint-Étienne', 'PSG'],
    ['Sochaux', 'Marseille', 'Lorient', 'PSG'], ['Marseille', 'PSG'], ['PSG'],
  ];
  const calendar = () => openPlayedLeague({ ...league('Nantes', 2015), frenchCalendar: 'ligue-1-v1' })!;

  it('leaves legacy seasons alone and waits for both semi-finals before showing the neutral final', () => {
    expect(datedCupField(league('Nantes', 2015))).toBeNull();
    const draw = datedCupField(calendar(),
      (tie, round) => ({ ...tie, winner: winners[round].find(team => tie.teams.includes(team))! }))!;
    expect(draw[1][0]).toMatchObject({ teams: ['Sochaux', 'Nantes'], legs: [{ date: '2016-03-02' }] });
    expect(draw.flat().every(t => !t.legs[0].movedFrom)).toBe(true);
    expect(frenchCupHosts('Sochaux', 'Granville', 2015)).toEqual(['Granville', 'Sochaux']);
    expect(coppaResults(draw, '2016-04-19')[3]).toEqual([]);
    expect(coppaResults(draw, '2016-04-20')[3][0].teams).toEqual(['Marseille', 'PSG']);
    expect(draw[3][0]).toMatchObject({ teams: ['Marseille', 'PSG'], venue: 'Saint-Denis', legs: [{ date: '2016-05-21' }] });
    expect(coppaGround(draw[3][0], 'Marseille', 3, 0)).toBe('Saint-Denis');
    expect(coppaGround(draw[3][0], 'PSG', 3, 0)).toBe('Saint-Denis');
    expect(coppaRules(2015, undefined, 'Ligue 1').finalCity).toBe('Saint-Denis');
    expect(coppaResults(draw, '2016-05-20')[3][0].result).toBeUndefined();
    expect(coppaResults(draw, '2016-05-21')[3][0].result).toBeTruthy();
  });

  it('reserves rest for Monaco only if they get past Sochaux', () => {
    const draw = datedCupField(calendar(), tie => ({ ...tie, winner: tie.teams.includes('Monaco') ? 'Monaco' : tie.teams[0] }))!;
    expect(draw[1][0]).toMatchObject({ teams: ['Monaco', 'Bordeaux'], legs: [{ date: '2016-03-16', movedFrom: '2016-03-02' }] });
    expect(draw.flat().filter(t => t.legs[0].movedFrom)).toHaveLength(1);
    expect(coppaResults(draw, '2016-03-02')[1][0].result).toBeUndefined();
    expect(coppaResults(draw, '2016-03-16')[1][0].result).toBeTruthy();
  });
});

describe('Coupe de France, 2014/15', () => {
  const opening = () => openPlayedLeague({ ...league('Monaco', 2014), frenchCalendar: 'ligue-1-v1' })!;

  it('uses the two completed ties in February, then the Auxerre vs PSG final in May', () => {
    const winners = [
      ['Boulogne', 'Auxerre', 'Concarneau', 'Saint-Étienne', 'Guingamp', 'Monaco', 'PSG', 'Brest'],
      ['Saint-Étienne', 'PSG', 'Auxerre', 'Guingamp'], ['Auxerre', 'PSG'], ['PSG'],
    ];
    const draw = datedCupField(opening(),
      (tie, round) => ({ ...tie, winner: winners[round].find(club => tie.teams.includes(club))! }))!;
    expect(draw[0]).toHaveLength(8);
    expect(draw[0][0]).toMatchObject({ teams: ['Metz', 'Brest'], legs: [{ date: '2015-02-12' }] });
    expect(draw[0][5]).toMatchObject({ teams: ['Monaco', 'Rennes'], legs: [{ date: '2015-02-11' }] });
    expect(coppaResults(draw, '2015-02-10')[0].filter(t => t.result)).toHaveLength(4);
    expect(coppaResults(draw, '2015-02-11')[0].filter(t => t.result)).toHaveLength(7);
    expect(coppaResults(draw, '2015-02-12')[0].filter(t => t.result)).toHaveLength(8);
    expect(draw.flat().every(t => !t.legs[0].movedFrom && !t.awayGoals)).toBe(true);
    expect(draw[3][0]).toMatchObject({ teams: ['Auxerre', 'PSG'], venue: 'Saint-Denis', legs: [{ date: '2015-05-30' }] });
    expect(coppaResults(draw, '2015-04-07')[3]).toEqual([]);
    expect(coppaResults(draw, '2015-05-29')[3][0].result).toBeUndefined();
    expect(coppaResults(draw, '2015-05-30')[3][0].result).toBeTruthy();
  });

  it('honours the host rule and reschedules only the Metz quarter and Monaco semi if both advance', () => {
    const draw = datedCupField(opening(), tie => ({
      ...tie, winner: tie.teams.find(t => t === 'Metz' || t === 'Monaco') ?? tie.teams[0],
    }))!;
    expect(draw[1][0]).toMatchObject({ teams: ['Le Poiré', 'Metz'], legs: [{ movedFrom: '2015-03-05', date: '2015-03-04' }] });
    expect(draw[2][1]).toMatchObject({ teams: ['Boulogne', 'Monaco'], legs: [{ movedFrom: '2015-04-08', date: '2015-04-15' }] });
    expect(draw.flat().filter(t => t.legs[0].movedFrom)).toHaveLength(2);
    expect(coppaResults(draw, '2015-04-08')[3]).toEqual([]);
    expect(coppaResults(draw, '2015-04-14')[3]).toEqual([]);
    expect(coppaResults(draw, '2015-04-15')[3][0].teams).toEqual(['Metz', 'Monaco']);
  });
});

describe('Coupe de France, 2013/14', () => {
  const calendar = () => openPlayedLeague({ ...league('Nice', 2013), frenchCalendar: 'ligue-1-v1' })!;

  it('keeps the real route through Saint-Denis when the original winners advance', () => {
    expect(datedCupField(league('Nice', 2013))).toBeNull();
    const winners = [
      ['Rennes', 'Lille', 'Moulins', 'Angers', 'Cannes', 'Guingamp', 'Monaco', 'Lens'],
      ['Rennes', 'Angers', 'Guingamp', 'Monaco'], ['Rennes', 'Guingamp'], ['Guingamp'],
    ];
    const field = datedCupField(calendar(), (tie, r) => ({ ...tie, winner: winners[r].find(c => tie.teams.includes(c))! }))!;
    expect(field.flat().every(t => !t.legs[0].movedFrom)).toBe(true);
    expect(field[1][1]).toMatchObject({ teams: ['Moulins', 'Angers'], legs: [{ date: '2014-03-25' }] });
    expect(field[3][0]).toMatchObject({ teams: ['Rennes', 'Guingamp'], venue: 'Saint-Denis', legs: [{ date: '2014-05-03' }] });
    expect(coppaResults(field, '2014-04-15')[3]).toEqual([]);
    expect(coppaResults(field, '2014-05-02')[3][0].result).toBeUndefined();
    expect(coppaResults(field, '2014-05-03')[3][0].result).toBeTruthy();
    expect(frenchCupHosts('CA Bastia', 'Moulins', 2013)).toEqual(['Moulins', 'CA Bastia']);
    expect(frenchCupHosts('Moulins', 'Sète', 2013)).toEqual(['Moulins', 'Sète']);
  });

  it.each([['Lille', '2014-05-14'], ['Rennes', '2014-04-30']])('reserves two days off around Nice vs %s', (opponent, date) => {
    const field = datedCupField(calendar(), tie => ({
      ...tie, winner: tie.teams.find(c => c === opponent || c === 'Nice') ?? tie.teams[0],
    }))!;
    expect(field[1][3].legs[0]).toMatchObject({ movedFrom: '2014-03-26', date: '2014-04-02' });
    expect(field[3][0]).toMatchObject({ teams: [opponent, 'Nice'], legs: [{ movedFrom: '2014-05-03', date }] });
    expect(coppaResults(field, '2014-05-03')[3][0].result !== undefined).toBe(opponent === 'Rennes');
  });
});

describe('Coupe de France, 2005/06', () => {
  const field = (advance: string[] = []) => datedCupField(
    openPlayedLeague({ ...league('PSG', 2005), frenchCalendar: 'ligue-1-v1' })!,
    (tie, r) => ({ ...tie, winner: [...advance, ...[
      ['Calais', 'Nantes', 'PSG', 'Lille', 'Lyon', 'Marseille', 'Rennes', 'Montpellier'],
      ['Nantes', 'PSG', 'Marseille', 'Rennes'], ['PSG', 'Marseille'], ['PSG'],
    ][r]].find(c => tie.teams.includes(c))! }),
  )!;

  it('keeps three borrowed grounds, the real final and the cup out of older saves', () => {
    expect(datedCupField(league('PSG', 2005))).toBeNull();
    const cup = field();
    expect(cup[0][2].venue).toBe('Stade de Gerland, Lyon');
    expect(cup[0][6].venue).toBe("Stade de l'Ill, Mulhouse");
    expect(cup[1][0].venue).toBe('Stade Félix-Bollaert, Lens');
    expect(cup[3][0]).toMatchObject({ teams: ['PSG', 'Marseille'], venue: 'Saint-Denis', legs: [{ date: '2006-04-29' }] });
    expect(cup.flat().every(t => !t.legs[0].movedFrom)).toBe(true);
    expect(coppaResults(cup, '2006-04-28')[3][0].result).toBeUndefined();
    expect(coppaRules(2005, 'Quarter-final', 'Ligue 1').straightToPenalties).toBe(false);
  });

  it('rechecks both dates and hosting after alternate results', () => {
    const cup = field(['Sochaux', 'Lille']);
    expect(cup[1][2].legs[0]).toMatchObject({ date: '2006-04-12', movedFrom: '2006-04-11' });
    expect(cup[3][0].legs[0]).toMatchObject({ date: '2006-04-26', movedFrom: '2006-04-29' });
    expect(coppaResults(cup, '2006-04-25')[3][0].result).toBeUndefined();
    expect(coppaResults(cup, '2006-04-26')[3][0].result).toBeTruthy();
    expect(field(['Brest'])[1][0].venue).toBeUndefined();
    expect(frenchCupHosts('Lyon', 'Vitré', 2005)).toEqual(['Vitré', 'Lyon']);
    expect(frenchCupHosts('Lyon', 'Bastia', 2005)).toEqual(['Lyon', 'Bastia']);
  });
});

describe('Coupe de France, 2006/07', () => {
  const field = (advance: string[] = []) => datedCupField(
    openPlayedLeague({ ...league('Sochaux', 2006), frenchCalendar: 'ligue-1-v1' })!,
    (tie, r) => ({ ...tie, winner: [...advance, ...[
      ['Sedan', 'Sochaux', 'Vannes', 'PSG', 'Lens', 'Marseille', 'Montceau', 'Nantes'],
      ['Marseille', 'Nantes', 'Montceau', 'Sochaux'], ['Marseille', 'Sochaux'], ['Sochaux'],
    ][r]].find(c => tie.teams.includes(c))! }),
  )!;

  it('reaches Gueugnon three times, then a neutral final before the last two league games', () => {
    expect(datedCupField(league('Sochaux', 2006))).toBeNull();
    const cup = field();
    const hosted = cup.flat().filter(t => t.teams[0] === 'Montceau');
    expect(hosted.map(t => t.teams[1])).toEqual(['Bordeaux', 'Lens', 'Sochaux']);
    expect(hosted.every(t => t.venue === 'Stade Jean Laville, Gueugnon')).toBe(true);
    expect(cup[3][0]).toMatchObject({ teams: ['Marseille', 'Sochaux'], venue: 'Saint-Denis', legs: [{ date: '2007-05-12' }] });
    expect(cup.flat().every(t => !t.legs[0].movedFrom)).toBe(true);
    expect(coppaResults(cup, '2007-05-11')[3][0].result).toBeUndefined();
    expect(coppaResults(cup, '2007-05-12')[3][0].result).toBeTruthy();
    expect(coppaRules(2006, 'Round of 16', 'Ligue 1').straightToPenalties).toBe(false);
  });

  it('moves each semifinal separately around the round 30 games', () => {
    const cup = field(['Bordeaux', 'Lyon']);
    expect(cup[2].map(t => t.legs[0].movedFrom)).toEqual(['2007-04-18', '2007-04-17']);
    expect(cup[2].map(t => t.legs[0].date)).toEqual(['2007-04-25', '2007-04-25']);
    expect(coppaResults(cup, '2007-04-24')[3]).toEqual([]);
    expect(coppaResults(cup, '2007-04-25')[3][0].teams).toEqual(['Lyon', 'Bordeaux']);
    expect(field(['Lyon'])[2][1].legs[0].date).toBe('2007-04-17');
    expect(field(['Bordeaux'])[2][0].legs[0].date).toBe('2007-04-18');
    expect(field(['Clermont'])[1][2].venue).toBeUndefined();
    expect(frenchCupHosts('Lyon', 'Montceau', 2006)).toEqual(['Montceau', 'Lyon']);
    expect(frenchCupHosts('Lyon', 'Clermont', 2006)).toEqual(['Lyon', 'Clermont']);
  });
});

describe('Coupe de France, 2007/08', () => {
  const field = (advance: string[] = []) => datedCupField(
    openPlayedLeague({ ...league('Marseille', 2007), frenchCalendar: 'ligue-1-v1' })!,
    (tie, r) => ({ ...tie, winner: [...advance, ...[
      ['Lyon', 'Metz', 'Bordeaux', 'Sedan', 'Amiens', 'Dijon', 'Carquefou', 'PSG'],
      ['Lyon', 'Sedan', 'Amiens', 'PSG'], ['Lyon', 'PSG'], ['Lyon'],
    ][r]].find(c => tie.teams.includes(c))! }),
  )!;

  it('keeps Carquefou at home in Nantes and withholds the neutral final until 24 May', () => {
    expect(datedCupField(league('PSG', 2007))).toBeNull();
    const cup = field();
    const hosted = cup.flat().filter(t => t.teams[0] === 'Carquefou');
    expect(hosted.map(t => t.teams[1])).toEqual(['Marseille', 'PSG']);
    expect(hosted.every(t => t.venue === 'La Beaujoire, Nantes')).toBe(true);
    expect(cup[3][0]).toMatchObject({ teams: ['Lyon', 'PSG'], venue: 'Saint-Denis', legs: [{ date: '2008-05-24' }] });
    expect(cup.flat().every(t => !t.legs[0].movedFrom)).toBe(true);
    expect(coppaResults(cup, '2008-05-23')[3][0].result).toBeUndefined();
    expect(coppaResults(cup, '2008-05-24')[3][0].result).toBeTruthy();
    expect(coppaRules(2007, 'Round of 16', 'Ligue 1').straightToPenalties).toBe(false);
  });

  it('moves only the affected semifinal and leaves unconfirmed venues alone', () => {
    const cup = field(['Marseille']);
    expect(cup[2][1].legs[0]).toMatchObject({ date: '2008-05-07', movedFrom: '2008-05-06' });
    expect(cup.flat().filter(t => t.legs[0].movedFrom)).toHaveLength(1);
    expect(coppaResults(cup, '2008-05-06')[3]).toEqual([]);
    expect(coppaResults(cup, '2008-05-07')[3][0].teams).toEqual(['Lyon', 'Marseille']);
    expect(field(['Bastia'])[1][3].venue).toBeUndefined();
    expect(frenchCupHosts('PSG', 'Carquefou', 2007)).toEqual(['Carquefou', 'PSG']);
    expect(frenchCupHosts('PSG', 'Tours', 2007)).toEqual(['PSG', 'Tours']);
  });
});

describe('Coupe de France, 2008/09', () => {
  const calendar = () => openPlayedLeague({ ...league('Rennes', 2008), frenchCalendar: 'ligue-1-v1' })!;
  const winners = [
    ['Grenoble', 'Monaco', 'Rennes', 'Rodez', 'Toulouse', 'Lille', 'Sedan', 'Guingamp'],
    ['Grenoble', 'Rennes', 'Toulouse', 'Guingamp'], ['Rennes', 'Guingamp'], ['Guingamp'],
  ];
  const play = (...alts: string[]) => datedCupField(calendar(), (tie, round) => ({
    ...tie, winner: alts.find(c => tie.teams.includes(c)) ?? winners[round].find(c => tie.teams.includes(c))!,
  }))!;

  it('keeps the Breton final neutral and hides its result through 8 May', () => {
    expect(datedCupField(league('Rennes', 2008))).toBeNull();
    const field = play();
    expect(field.flat().every(tie => !tie.legs[0].movedFrom)).toBe(true);
    expect(field[3][0]).toMatchObject({ teams: ['Rennes', 'Guingamp'], venue: 'Saint-Denis', legs: [{ date: '2009-05-09' }] });
    expect(coppaResults(field, '2009-05-08')[3][0].result).toBeUndefined();
    expect(coppaResults(field, '2009-05-09')[3][0].result).toBeTruthy();
    expect(coppaRules(2008, 'Round of 16', 'Ligue 1').straightToPenalties).toBe(false);
  });

  it.each(['Lorient', 'PSG'])('makes room for Lyon and %s without leaking either later draw', club => {
    const field = play('Lyon', club);
    const quarter = field[1].find(t => t.teams.includes('Lyon'))!;
    expect(quarter.legs[0]).toMatchObject({ date: '2009-03-18', movedFrom: '2009-03-17' });
    expect(coppaResults(field, '2009-03-17')[2]).toEqual([]);
    expect(field[2].map(t => t.legs[0].movedFrom)).toEqual(['2009-04-21', '2009-04-22']);
    expect(field[2].every(t => t.legs[0].date === '2009-04-29')).toBe(true);
    expect(coppaResults(field, '2009-04-28')[3]).toEqual([]);
    expect(coppaResults(field, '2009-04-29')[3][0]).toMatchObject({ teams: [club, 'Lyon'] });
    expect(field[3][0].legs[0].date).toBe('2009-05-09');
  });
});

describe('Coupe de France, 2009/10', () => {
  const calendar = () => openPlayedLeague({ ...league('PSG', 2009), frenchCalendar: 'ligue-1-v1' })!;
  const winners = [
    ['Monaco', 'Sochaux', 'Lens', 'Saint-Étienne', 'Quevilly', 'Boulogne', 'Auxerre', 'PSG'],
    ['Monaco', 'Lens', 'Quevilly', 'PSG'], ['Monaco', 'PSG'], ['PSG'],
  ];
  const play = (alt?: string) => datedCupField(calendar(), (tie, round) => ({
    ...tie, winner: tie.teams.find(c => c === alt) ?? winners[round].find(c => tie.teams.includes(c))!,
  }))!;

  it('waits for Lens and Brest before showing their quarterfinal', () => {
    expect(datedCupField(league('PSG', 2009))).toBeNull();
    expect(frenchCupHosts('PSG', 'Quevilly', 2009)).toEqual(['Quevilly', 'PSG']);
    expect(frenchCupHosts('PSG', 'Beauvais', 2009)).toEqual(['PSG', 'Beauvais']);
    const field = play();
    expect(field[0][2]).toMatchObject({ teams: ['Lens', 'Brest'], legs: [{ date: '2010-02-17' }] });
    const early = coppaResults(field, '2010-02-16');
    expect(early[0][2].result).toBeUndefined();
    expect(early[1].map(t => t.teams)).toEqual([['Monaco', 'Sochaux'], ['Quevilly', 'Boulogne'], ['Auxerre', 'PSG']]);
    expect(coppaResults(field, '2010-02-17')[1]).toHaveLength(4);
    expect(field.flat().every(t => !t.legs[0].movedFrom)).toBe(true);
    expect(coppaRules(2009, 'Round of 16', 'Ligue 1').straightToPenalties).toBe(false);
  });

  it('keeps the home team at the two borrowed grounds and the final neutral', () => {
    const field = play();
    expect(coppaGround(field[0][4], 'Rennes', 0, 0)).toBe('Stade Robert-Diochon, Rouen');
    expect(field[1][2]).toMatchObject({ teams: ['Quevilly', 'Boulogne'], venue: 'Stade Robert-Diochon, Rouen' });
    expect(field[2][1]).toMatchObject({ teams: ['Quevilly', 'PSG'], venue: "Stade Michel-d'Ornano, Caen" });
    expect(play('Auxerre')[2][1].venue).toBeUndefined();
    expect(field[3][0]).toMatchObject({ teams: ['Monaco', 'PSG'], venue: 'Saint-Denis', legs: [{ date: '2010-05-01' }] });
    expect(coppaResults(field, '2010-04-30')[3][0].result).toBeUndefined();
    expect(coppaResults(field, '2010-05-01')[3][0].result).toBeTruthy();
  });

  it.each(['Bordeaux', 'Sochaux'])('reschedules both clashes for %s with no early results', club => {
    const field = play(club);
    expect(field[2][0].legs[0]).toMatchObject({ date: '2010-04-21', movedFrom: '2010-04-13' });
    expect(coppaResults(field, '2010-04-20')[3]).toEqual([]);
    expect(field[3][0].teams).toContain(club);
    expect(field[3][0].legs[0]).toMatchObject({ date: '2010-05-18', movedFrom: '2010-05-01' });
    expect(coppaResults(field, '2010-05-17')[3][0].result).toBeUndefined();
    expect(coppaResults(field, '2010-05-18')[3][0].result).toBeTruthy();
  });
});

describe('Coupe de France, 2010/11', () => {
  const calendar = () => openPlayedLeague({ ...league('Lille', 2010), frenchCalendar: 'ligue-1-v1' })!;
  const winners = [
    ['Chambéry', 'Angers', 'PSG', 'Le Mans', 'Reims', 'Nice', 'Lille', 'Lorient'],
    ['Angers', 'PSG', 'Nice', 'Lille'], ['PSG', 'Lille'], ['Lille'],
  ];
  const play = (alt?: string) => datedCupField(calendar(), (tie, round) => ({
    ...tie, winner: tie.teams.find(c => c === alt) ?? winners[round].find(c => tie.teams.includes(c))!,
  }))!;

  it('uses the 2010/11 home advantage groups without applying them to 2011/12', () => {
    expect(datedCupField(league('Lille', 2010))).toBeNull();
    expect(frenchCupHosts('Lille', 'Strasbourg', 2010)).toEqual(['Lille', 'Strasbourg']);
    expect(frenchCupHosts('Lille', 'Drancy', 2010)).toEqual(['Drancy', 'Lille']);
    expect(frenchCupHosts('Angers', 'Chambéry', 2010)).toEqual(['Angers', 'Chambéry']);
    expect(frenchCupHosts('Lille', 'Quevilly', 2011)).toEqual(['Quevilly', 'Lille']);
    expect(coppaRules(2010, 'Round of 16', 'Ligue 1').straightToPenalties).toBe(false);
  });

  it('keeps Drancy first when Nice visit a stadium that has its own name', () => {
    const nice = openPlayedLeague({ ...league('Nice', 2010), frenchCalendar: 'ligue-1-v1' })!;
    expect(coppaSession(nice, start)?.view?.day).toMatchObject({
      opponent: 'Drancy', host: 'Drancy', ground: 'Stade Marville, La Courneuve', round: 'Round of 16',
    });
  });

  it('keeps the two borrowed grounds separate from the neutral final and hides future rounds', () => {
    const field = play();
    expect(field.flat().every(t => !t.legs[0].movedFrom)).toBe(true);
    expect(coppaGround(field[0][5], 'Nice', 0, 0)).toBe('Stade Marville, La Courneuve');
    expect(coppaResults(field, '2011-02-01')[1]).toEqual([]);
    const board = coppaResults(field, '2011-02-02');
    expect(board[1][0].games[0]).toEqual({ home: 'Chambéry', away: 'Angers', venue: 'Stade des Alpes, Grenoble', date: '2 Mar 2011' });
    const html = renderToStaticMarkup(<CoppaBoard view={{ club: 'Nice', league: 'Ligue 1', year: 2010, coppa: board }} />);
    expect(html).toContain('Stade Marville, La Courneuve');
    expect(html).toContain('Stade des Alpes, Grenoble');
    expect(html).not.toContain('14 May 2011');
    expect(play('Sochaux')[1][0].venue).toBeUndefined();
    expect(field[3][0]).toMatchObject({ teams: ['PSG', 'Lille'], venue: 'Saint-Denis', legs: [{ date: '2011-05-14' }] });
    expect(coppaResults(field, '2011-05-13')[3][0].result).toBeUndefined();
    expect(coppaResults(field, '2011-05-14')[3][0].result).toBeTruthy();
  });

  it.each(['Rennes', 'Lorient', 'Nice', 'Nancy'])('protects the %s league fixture in an alternate final', club => {
    const field = play(club);
    expect(field[3][0].teams).toContain(club);
    expect(field[3][0].legs[0]).toMatchObject({ date: '2011-05-25', movedFrom: '2011-05-14' });
    expect(coppaResults(field, '2011-05-18')[3][0].games[0].score).toBeUndefined();
    expect(coppaResults(field, '2011-05-25')[3][0].result).toBeTruthy();
  });
});

describe('Coupe de France, 2012/13', () => {
  const calendar = () => openPlayedLeague({ ...league('Lille', 2012), frenchCalendar: 'ligue-1-v1' })!;

  it('stays on the played dates when the original winners advance', () => {
    expect(datedCupField(league('Lille', 2012))).toBeNull();
    const winners = [
      ['Evian', 'PSG', 'Saint-Étienne', 'Lorient', 'Troyes', 'Nancy', 'Lens', 'Bordeaux'],
      ['Evian', 'Lorient', 'Troyes', 'Bordeaux'], ['Evian', 'Bordeaux'], ['Bordeaux'],
    ];
    const field = datedCupField(calendar(), (tie, r) => ({ ...tie, winner: winners[r].find(c => tie.teams.includes(c))! }))!;
    expect(field.flat().every(t => !t.legs[0].movedFrom)).toBe(true);
    expect(field[3][0]).toMatchObject({ teams: ['Evian', 'Bordeaux'], venue: 'Saint-Denis', legs: [{ date: '2013-05-31' }] });
    expect(coppaResults(field, '2013-05-08')[3]).toEqual([]);
    expect(coppaResults(field, '2013-05-26')[3][0].result).toBeUndefined();
    expect(coppaResults(field, '2013-05-31')[3][0].result).toBeTruthy();
    expect(frenchCupHosts('Lens', "Raon-l'Étape", 2012)).toEqual(["Raon-l'Étape", 'Lens']);
    expect(frenchCupHosts('Épinal', "Raon-l'Étape", 2012)).toEqual(['Épinal', "Raon-l'Étape"]);
  });

  it('moves two quarters and the first semi without showing any future results', () => {
    const field = datedCupField(calendar(), tie => ({
      ...tie, winner: tie.teams.find(c => c === 'Lille' || c === 'Sochaux') ?? tie.teams[0],
    }))!;
    expect(field[1][1].legs[0]).toMatchObject({ movedFrom: '2013-04-16', date: '2013-04-17' });
    expect(field[1][2]).toMatchObject({ teams: ['Vénissieux', 'Sochaux'], legs: [{ movedFrom: '2013-04-16', date: '2013-04-17' }] });
    expect(field[2][0].legs[0]).toMatchObject({ movedFrom: '2013-05-08', date: '2013-05-15' });
    expect(coppaResults(field, '2013-04-16')[1].every(t => !t.result)).toBe(true);
    expect(coppaResults(field, '2013-04-24')[1].filter(t => t.result)).toHaveLength(4);
    expect(coppaResults(field, '2013-05-14')[3]).toEqual([]);
    expect(coppaResults(field, '2013-05-15')[3][0].teams).toEqual(['Lille', 'Sochaux']);
  });
});
