import { describe, expect, it } from 'vitest';
import { frenchGroupDraw } from '@/lib/soccerCareerFrenchGroups';
import { openLeaguePath, leaguePathView } from '@/lib/soccerEuropeanQualifying';
import first from '@/data/frenchEuropeanDraw2003.json';
import editions from '@/data/germanEuropeanDraw.json';
import early from '../../scripts/data/germanEuropeanWindows2018.json';
import later from '../../scripts/data/germanCalendars2022.json';

const archive = { ...first, ...editions };
type Draw = NonNullable<ReturnType<typeof frenchGroupDraw>>;

function checkField(draw: Draw, club: string, restrict = true, holderException = false) {
  expect(draw.pots.map(pot => pot.length)).toEqual([8, 8, 8, 8]);
  expect(draw.opponents).toHaveLength(31);
  expect(new Set([club, ...draw.opponents]).size).toBe(32);
  const table = new Map(draw.pots.flatMap((pot, index) => pot.map(([name, country]) => [name, { country, index }] as const)));
  expect(table.get(club)?.country).toBe('France');
  let paths = 0;
  function visit(group: string[]) {
    const nations = group.map(name => holderException && name === 'Liverpool' ? 'holders' : table.get(name)!.country);
    const seeds = group.map(name => table.get(name)!.index);
    if (group.length === 4) {
      if (new Set(nations).size !== 4 || new Set(seeds).size !== 4
        || (restrict && nations.includes('Russia') && nations.includes('Ukraine'))) throw Error(group.join(', '));
      paths++;
      return;
    }
    const choices = draw.candidates(group.length - 1, group.slice(1));
    if (!choices.length || new Set(choices).size !== choices.length) throw Error('Incomplete draw after ' + group.join(', '));
    for (const choice of choices) visit([...group, choice]);
  }
  visit([club]);
  expect(paths).toBeGreaterThan(0);
  return paths;
}

describe('French group draws before 2015', () => {
  it.each([
    [2003, ['Lyon', 'Monaco', 'Marseille'], 'Marseille', [371, 319, 310]],
    [2004, ['Lyon', 'PSG', 'Monaco'], 'Monaco', [364, 401, 401]],
    [2005, ['Lyon', 'Lille', 'Monaco'], 'Real Betis', [404, 356, 328]],
    [2006, ['Lyon', 'Bordeaux', 'Lille'], 'Lille', [432, 336, 432]],
    [2007, ['Lyon', 'Marseille', 'Toulouse'], 'Liverpool', [424, 400, 345]],
    [2008, ['Lyon', 'Bordeaux', 'Marseille'], 'Marseille', [358, 379, 379]],
  ] as const)('uses the winning third round berth and both direct entries for %i', (year, entries, slot, counts) => {
    for (const [i, club] of entries.entries()) {
      const draw = frenchGroupDraw(year, club, i === 2 ? { winners: [club] } : {})!;
      expect(draw.pots).toEqual(archive[year].map(pot => pot.map(pair =>
        i === 2 && pair[0] === slot ? [club, 'France'] : pair)));
      expect(checkField(draw, club, false, year === 2005)).toBe(counts[i]);
      console.log('FIELD', year, club, counts[i]);
    }
    const changed = frenchGroupDraw(year, 'Nice', { winners: ['Nice'], order: ['Rennes', 'Lyon', 'Nice'] })!;
    expect(changed.pots.flat().filter(([, c]) => c === 'France').map(([n]) => n).sort()).toEqual(['Lyon', 'Nice', 'Rennes']);
    expect(changed.pots[archive[year].findIndex(pot => pot.some(([team]) => team === slot))]).toContainEqual(['Nice', 'France']);
    checkField(changed, 'Nice', false, year === 2005);
  });

  it('allows Chelsea alongside the 2005 holders only in that season', () => {
    const field = frenchGroupDraw(2005, 'Lille', {})!;
    expect(field.candidates(1, ['Liverpool'])).toContain('Chelsea');
    expect(field.candidates(1, ['Arsenal'])).not.toContain('Chelsea');
    expect(field.pots[0]).toContainEqual(['Liverpool', 'England']);
    expect(frenchGroupDraw(2006, 'Bordeaux', {})!.candidates(1, ['Liverpool'])).not.toContain('Chelsea');
  });

  it.each([
    [2009, ['Bordeaux', 'Marseille', 'Lyon'], 'Lyon', [401, 401, 340]],
    [2010, ['Marseille', 'Lyon', 'Auxerre'], 'Auxerre', [350, 364, 312]],
    [2011, ['Lille', 'Marseille', 'Lyon'], 'Lyon', [318, 396, 396]],
    [2012, ['Montpellier', 'PSG', 'Lille'], 'Lille', [320, 358, 358]],
    [2013, ['PSG', 'Marseille', 'Lyon'], 'Real Sociedad', [456, 456, 310]],
    [2014, ['PSG', 'Monaco', 'Lille'], 'Porto', [392, 328, 349]],
  ] as const)('uses the correct four pots for the three French entry routes in %i', (year, entries, holder, counts) => {
    for (const [i, club] of entries.entries()) {
      const draw = frenchGroupDraw(year, club, i === 2 ? { rank: 3, winners: [club] } : {})!;
      expect(draw.pots).toEqual(archive[year].map(pot => pot.map(([name, country]) =>
        i === 2 && name === holder ? [club, 'France'] : [name === 'Paris Saint-Germain' ? 'PSG' : name, country])));
      expect(checkField(draw, club, year >= 2014)).toBe(counts[i]);
      console.log('FIELD', year, club, counts[i]);
    }
    const changed = frenchGroupDraw(year, 'Lyon', { rank: 2, order: ['Rennes', 'Lyon', 'Bordeaux'] })!;
    const second = archive[year].findIndex(p => p.some(([name]) => name === (entries[1] === 'PSG' ? 'Paris Saint-Germain' : entries[1])));
    expect(changed.pots[second]).toContainEqual(['Lyon', 'France']);
    if (year < 2012) {
      const berth = archive[year].findIndex(p => p.some(([name]) => name === holder));
      expect(changed.pots[berth]).toContainEqual(['Bordeaux', 'France']);
      const promoted = frenchGroupDraw(year, 'Montpellier', { winners: ['Montpellier'], order: ['Rennes', 'Lyon', 'Montpellier'] })!;
      expect(promoted.pots[berth]).toContainEqual(['Montpellier', 'France']);
      expect(promoted.domestic.size).toBe(3);
      checkField(promoted, 'Montpellier', false);
    }
    if (year === 2012) expect(changed.pots[2]).toContainEqual(['Bordeaux', 'France']);
    checkField(changed, 'Lyon', year >= 2014);
  });

  it('starts the Russia and Ukraine restriction at the 2014/15 draw', () => {
    const before = frenchGroupDraw(2013, 'Lyon', { winners: ['Lyon'] })!;
    expect(before.candidates(2, ['Chelsea', 'Shakhtar Donetsk'])).toContain('Zenit Saint Petersburg');
    const after = frenchGroupDraw(2014, 'Lille', { winners: ['Lille'] })!;
    expect(after.candidates(1, ['Shakhtar Donetsk'])).not.toContain('CSKA Moscow');
    expect(after.candidates(1, ['Schalke 04'])).toContain('CSKA Moscow');
  });
});

describe('The two direct places and one playoff in 2015/16 through 2017/18', () => {
  it.each([
    [2015, 'PSG', 'Lyon', 'Monaco', 'Valencia', 1],
    [2016, 'PSG', 'Lyon', 'Monaco', 'Monaco', 3],
    [2017, 'Monaco', 'PSG', 'Nice', 'Napoli', 2],
  ] as const)('fills the correct pot after both ties in %i', (year, first, second, third, spot, pot) => {
    const original = archive[year].map(teams => teams.map(([name, country]) =>
      [name === 'Paris Saint-Germain' ? 'PSG' : name, country]));
    for (const club of [first, second]) {
      const draw = frenchGroupDraw(year, club, {})!;
      expect(draw.pots).toEqual(original);
      console.log('EARLY DIRECT', year, club, checkField(draw, club));
    }
    for (const club of [third, first, 'Lille']) {
      const draw = frenchGroupDraw(year, club, { rank: 3, winners: [club] })!;
      expect(draw.pots[pot]).toContainEqual([club, 'France']);
      // In a quick season where PSG finished third, Monaco inherits
      // PSG's direct place and PSG takes Monaco's 2016 playoff place.
      if (year === 2016 && club === first) expect(draw.pots[0]).toContainEqual(['Monaco', 'France']);
      else expect(draw.opponents).not.toContain(spot);
      expect(draw.domestic.size).toBe(3);
      console.log('EARLY PLAYOFF', year, club, checkField(draw, club));
    }
    expect(frenchGroupDraw(year, third, { winners: [first] })).toBeUndefined();
    expect(frenchGroupDraw(year, third, { winners: [third, first] })).toBeUndefined();
    expect(frenchGroupDraw(year, first, { exempt: third })).toBeUndefined();
  });

  it('keeps Monaco in pot four unless displaced by a played table or a direct entry', () => {
    const quick = frenchGroupDraw(2016, 'Lille', { rank: 1 })!;
    expect(quick.pots[3]).toContainEqual(['Monaco', 'France']);
    const played = frenchGroupDraw(2016, 'Monaco', { rank: 2, order: ['Nice', 'Monaco', 'Lille'] })!;
    expect(played.pots[3]).toContainEqual(['Lille', 'France']);
    expect(played.pots[2]).toContainEqual(['Monaco', 'France']);
    checkField(played, 'Monaco');
  });
});

describe('The three direct Ligue 1 places from 2018/19 through 2020/21', () => {
  it.each([
    [2018, ['PSG', 'Monaco', 'Lyon'], [328, 369, 369]],
    [2019, ['PSG', 'Lille', 'Lyon'], [323, 292, 297]],
    [2020, ['PSG', 'Marseille', 'Rennes'], [332, 313, 313]],
  ] as const)('keeps the exact %i field and all valid opponent combinations', (year, entrants, expected) => {
    const original = early[year].pots.map(pot => pot.map(([team, country]) =>
      [team === 'Paris Saint-Germain' ? 'PSG' : team, country]));
    for (const [i, club] of entrants.entries()) {
      const draw = frenchGroupDraw(year, club, {})!;
      expect(draw.pots).toEqual(original);
      expect(draw.domestic.size).toBe(3);
      const paths = checkField(draw, club);
      expect(paths).toBe(expected[i]);
      console.log('THREE DIRECT', year, club, paths);
    }
    expect(frenchGroupDraw(year, 'Lyon', { winners: ['Lyon', 'Ajax'] })).toBeUndefined();
  });

  it('maps changed league finishes to their entry slots, including the second and third seeds in 2019', () => {
    const order = ['Strasbourg', 'Nice', 'Bordeaux', 'Lyon'];
    const draw = frenchGroupDraw(2019, 'Nice', { rank: 2, order })!;
    expect(draw.pots[0]).toContainEqual(['Strasbourg', 'France']);
    expect(draw.pots[2]).toContainEqual(['Bordeaux', 'France']);
    expect(draw.pots[3]).toContainEqual(['Nice', 'France']);
    expect(draw.opponents).not.toContain('Lyon');
    checkField(draw, 'Nice');
    const quick = frenchGroupDraw(2019, 'Nice', { rank: 3 })!;
    expect(quick.pots[2]).toContainEqual(['Nice', 'France']);
    expect(quick.pots[3]).toContainEqual(['Lille', 'France']);
    checkField(quick, 'Nice');
    const holder = frenchGroupDraw(2020, 'Lyon', { holders: true })!;
    expect(holder.pots[0][0]).toEqual(['Lyon', 'France']);
    expect(holder.domestic.size).toBe(4);
    checkField(holder, 'Lyon');
  });
});

describe('Ligue 1 group draws, 2021 to 2023', () => {
  it.each([
    [2021, early[2021], 'Lille', 'PSG'],
    [2022, later[2022], 'PSG', 'Marseille'],
    [2023, later[2023], 'PSG', 'Lens'],
  ] as const)('preserves the complete %i field for both direct entrants', (year, data, first, second) => {
    const original = data.pots.map(pot => pot.map(([team, country]) =>
      [team === 'Paris Saint-Germain' ? 'PSG' : team, country]));
    for (const club of [first, second]) {
      const draw = frenchGroupDraw(year, club, {})!;
      expect(draw.pots).toEqual(original);
      console.log('DIRECT GROUPS', year, club, checkField(draw, club));
    }
  });

  it.each([
    [2021, 'Monaco', 0, 'Shakhtar Donetsk'],
    [2022, 'Lyon', 1, 'Rangers'],
    [2023, 'Marseille', 1, 'Braga'],
  ] as const)('uses the actual winners of the %i career playoffs and leaves eliminated clubs out', (year, club, index, replaced) => {
    const otherWinners = new Set<string>();
    let paths = 0;
    for (let seed = 0; seed < 2048 && otherWinners.size < 4; seed++) {
      const path = openLeaguePath(year, club, 'France ' + seed);
      const view = leaguePathView({ ...path, calls: ['attack', 'attack', 'attack', 'attack'] });
      if (!view.through) continue;
      expect(view.winners[index]).toBe(club);
      const other = view.winners[1 - index];
      if (otherWinners.has(other)) continue;
      otherWinners.add(other);
      console.log('QUALIFIER', year, club, seed, other);
      const draw = frenchGroupDraw(year, club, { winners: view.winners })!;
      expect(draw.opponents).toContain(other);
      expect(draw.opponents).not.toContain(replaced);
      for (const tie of view.rounds.flat()) {
        for (const team of tie.teams) if (!view.winners.includes(team)) {
          expect(draw.opponents).not.toContain(team);
          if (team === 'PSV') expect(draw.opponents).not.toContain('PSV Eindhoven');
        }
      }
      paths += checkField(draw, club);
    }
    expect(otherWinners.size).toBe(4);
    console.log('PLAYOFF GROUPS', year, club, paths, [...otherWinners].join(' / '));
  });

  it('keeps the earlier table, quick finish, champion and opening fields independent', () => {
    const order = Object.freeze(['Rennes', 'Nice', 'Lyon']);
    const earned = frenchGroupDraw(2022, 'Lyon', { order, winners: ['Benfica', 'Lyon'] })!;
    expect(earned.pots[0]).toContainEqual(['Rennes', 'France']);
    expect(earned.pots[3]).toContainEqual(['Nice', 'France']);
    expect(earned.opponents).not.toContain('PSG');
    expect(earned.opponents).not.toContain('Marseille');
    checkField(earned, 'Lyon');
    checkField(frenchGroupDraw(2021, 'PSG', { rank: 1 })!, 'PSG');
    checkField(frenchGroupDraw(2021, 'PSG', { winners: ['PSG', 'Benfica'] })!, 'PSG');
    const holders = frenchGroupDraw(2023, 'Lyon', { holders: true })!;
    expect(holders.pots[0][0]).toEqual(['Lyon', 'France']);
    checkField(holders, 'Lyon');
    expect(frenchGroupDraw(2023, 'Lens', {})!.pots[0][0]).toEqual(['Manchester City', 'England']);
  });

  it('rejects an unknown edition, a repeated winner or a missing berth', () => {
    expect(frenchGroupDraw(2024, 'Monaco', {})).toBeUndefined();
    expect(frenchGroupDraw(2021, 'Monaco', { winners: ['Monaco', 'Monaco'] })).toBeUndefined();
    expect(frenchGroupDraw(2021, 'Monaco', { winners: ['Monaco'] })).toBeUndefined();
    expect(frenchGroupDraw(2021, 'Monaco', { winners: ['Shakhtar Donetsk', 'Benfica'] })).toBeUndefined();
  });
});
