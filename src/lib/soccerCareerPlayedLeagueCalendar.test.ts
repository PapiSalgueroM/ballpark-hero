import { describe, expect, it } from 'vitest';
import { PREMIER_FIXTURES_2026 } from '@/data/clubManagerPremierFixtures2026';
import { isoDate } from '@/lib/calDate';
import { premierLeagueRoundDates } from '@/lib/clubManagerCalendar';
import { roundRobinCalendar } from '@/lib/leagueCore';
import { playedPremierCalendar } from '@/lib/soccerCareerPlayedLeagueCalendar';

const openingMembers = () => PREMIER_FIXTURES_2026.clubs.map(club => ({ club }));

describe('played Premier League calendar', () => {
  it('keeps all published rounds and venues when the saved field has the same clubs in another order', () => {
    const members = openingMembers().reverse();
    const longNames: Record<string, string> = {
      Bournemouth: 'AFC Bournemouth', Brighton: 'Brighton & Hove Albion', Newcastle: 'Newcastle United',
      Tottenham: 'Tottenham Hotspur', 'Manchester United': 'Man United',
    };
    const aliases = members.map(({ club }) => ({ club: longNames[club] ?? club }));
    const calendar = playedPremierCalendar(aliases, 2026)!;
    expect(calendar.schedule).toBe('published-2026-27-pairs-v1');
    expect(calendar.pairs.map(([home, away]) => [members[home].club, members[away].club])).toEqual(PREMIER_FIXTURES_2026.rounds.flat());
    expect(new Set(calendar.pairs.map(pair => pair.join(':'))).size).toBe(380);
    expect(calendar.pairs.filter(([home, away]) => home === away)).toHaveLength(0);
    calendar.dates.forEach((_, index) => {
      expect(new Set(calendar.pairs.slice(index * 10, (index + 1) * 10).flat()).size).toBe(20);
    });
  });

  it('uses the original circle fixtures for a different opening field or a later season', () => {
    const members = openingMembers();
    const promotedField = members.map(member => member.club === 'Hull City' ? { club: 'Southampton' } : member);
    for (const [field, year] of [[promotedField, 2026], [members, 2028]] as const) {
      const calendar = playedPremierCalendar(field, year)!;
      expect(calendar.schedule).toBe('premier-simulated-rounds-v1');
      expect(calendar.pairs).toEqual(roundRobinCalendar(20));
    }
  });

  it('keeps the same modeled round days as Club Manager including year and leap boundaries', () => {
    for (const year of [2026, 2027, 2028, 2033, 2099, 2199]) {
      const { dates } = playedPremierCalendar(openingMembers(), year)!;
      expect(dates).toEqual(premierLeagueRoundDates(year).map(isoDate));
      expect(dates).toHaveLength(38);
      expect(dates.every((day, index) => index === 0 || day > dates[index - 1])).toBe(true);
    }
    expect(playedPremierCalendar(openingMembers(), 2026)!.dates[0]).toBe('2026-08-22');
    expect(playedPremierCalendar(openingMembers(), 2026)!.dates[37]).toBe('2027-05-30');
  });

  it('refuses duplicate aliases, blank club names, an incomplete field and invalid years', () => {
    const members = openingMembers();
    const duplicate = members.map(member => member.club === 'Hull City' ? { club: 'Newcastle United' } : member);
    const blank = members.map(member => member.club === 'Hull City' ? { club: ' ' } : member);
    expect(playedPremierCalendar(duplicate, 2026)).toBeNull();
    expect(playedPremierCalendar(blank, 2026)).toBeNull();
    expect(playedPremierCalendar(members.slice(1), 2026)).toBeNull();
    expect(playedPremierCalendar(members, 2026.5)).toBeNull();
    expect(playedPremierCalendar(members, 2025)).toBeNull();
  });
});
