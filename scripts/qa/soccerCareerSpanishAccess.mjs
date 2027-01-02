// Audit the unedited Spanish academy-to-first-team path. Ask for each
// academy via the creation preview, never inject a club into the player's save.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { academyOffer, game, clubs, seed, signed, view, saves } from './soccerCareerSpanishFixture.mjs';

const archive = JSON.parse(readFileSync('src/data/spanishCareerCalendar.json', 'utf8'));
// Preserve access in every season as the pool expands.
const minimum = [17, 16, 14, 14, 13, 15, 16, 16, 17, 16, 16, 15, 17, 16, 15, 15, 17, 16, 15, 16, 18];
let previousDated = 0, from2012 = 0, from2010 = 0, from2007 = 0, from2006 = 0;
const total = { intakes: 0, entries: 0, academy: 0, offers: 0, live: 0, dated: 0, labels: 0 };

// Check the additional selectable academies separately from the standard
// placement. Use a realistic starting rating and reload every youth year.
function verifyIntakes(year, field) {
  const keys = [];
  for (const age of [16, 13]) {
    const start = year - (18 - age);
    const entries = game.spanishAcademyClubs(start, age);
    const names = entries.map(c => c.name).sort();
    assert.equal(new Set(names).size, names.length);
    if (age === 16) keys.push(...names);
    else assert.deepEqual(names, keys);
    for (const academy of entries) {
      assert.ok(field.includes(academy.name));
      const atIntake = archive[start]?.clubs.includes(academy.name);
      const label = game.leagueSeasonLine(academy, start);
      if (archive[start]) assert.equal(label, atIntake ? 'La Liga, ' + start + '-' + String(start + 1).slice(-2) : null);
      seed(2311597295);
      let state = game.initCareer('Luz Blanco', 'Spain', 'CM', String(start),
        { pace: 51, shooting: 52, passing: 55, dribbling: 54, defending: 50, physical: 52, reflexes: 42 },
        53, start, clubs, null, 84, null, null, academy.name, age === 13 ? 13 : undefined);
      assert.equal(state.spanishAcademyYear, year);
      for (let a = age; a <= 17; a++) {
        state = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(state, 1));
        assert.ok(saves.isSoccerCareerSave(state));
        assert.deepEqual([state.currentClub, state.age, state.seasons.at(-1).year],
          [academy.name + ' Youth', a, start + a - age]);
        if (a < 17) state = game.advanceYouthYear(state, clubs, true);
      }
      const homes = state.pendingOffers.filter(o => o.club.name === academy.name);
      assert.equal(homes.length, 1);
      const [offer] = homes;
      assert.ok(offer.isHomegrown && offer.wage > 0 && offer.transferFee === 0);
      assert.equal(game.nextSeasonYear(state), year);
      assert.equal(game.leagueKeyInYear(offer.club, year), 'La Liga');
      assert.equal(new Set(state.pendingOffers.map(o => o.club.name)).size, state.pendingOffers.length);
      const signed = game.acceptOffer(state, offer);
      assert.equal(signed.currentClub, academy.name);
      assert.equal(signed.weeklyWage, offer.wage);
      // Signing an alternative has to follow its own league and wage.
      const other = state.pendingOffers.find(o => o.club.name !== academy.name);
      assert.ok(other);
      const away = game.acceptOffer(state, other);
      assert.equal(away.currentClub, other.club.name);
      assert.equal(away.currentLeague, other.club.league);
      assert.equal(away.weeklyWage, other.wage);
      assert.equal(away.academyClubName, academy.name);
      total.intakes++;
    }
  }
  return keys;
}

const clock = Date.now, random = Math.random;
try {
  Date.now = () => 1800000000000;
  for (let year = 2005; year <= 2025; year++) {
    const field = archive[year].clubs;
    assert.equal(new Set(field).size, 20);
    assert.deepEqual(game.historicalLaLigaMembers(year, 'Real Madrid').sort(), [...field].sort());
    const selectable = verifyIntakes(year, field);
    assert.equal(selectable.length + minimum[year - 2005], field.length, 'Intake coverage in ' + year);
    const gaps = [], unavailable = [], labels = [];
    for (const club of field) {
      total.entries++;
      const { home, academy, offers } = academyOffer(year, club);
      if (academy !== club) {
        gaps.push(club);
        continue;
      }
      total.academy++;
      if (!home) {
        unavailable.push(club);
        continue;
      }
      total.offers++;
      const seniorYear = game.nextSeasonYear(offers);
      assert.equal(seniorYear, year);
      const line = game.leagueSeasonLine(home.club, seniorYear);
      assert.equal(game.leagueKeyInYear(home.club, seniorYear), 'La Liga', year + ' ' + club);
      assert.equal(line, 'La Liga, ' + year + '-' + String(year + 1).slice(-2));
      if (home.club.league !== 'La Liga') labels.push([club, home.club.league, line]);
      const state = signed(year, club);
      assert.equal(state.currentClub, club);
      seed(11422);
      const opening = game.advanceProSeason({ ...state, historicalCopaDraw: 10, historicalCopaCalendar: 1, historicalCopaLegs: 2 },
        clubs, true, false, false, true);
      const loaded = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(opening, 1));
      assert.ok(saves.isSoccerCareerSave(loaded), year + ' ' + club);
      const calendar = view(loaded);
      assert.ok(calendar, year + ' ' + club);
      assert.deepEqual([calendar.year, calendar.club, calendar.league], [year, club, 'La Liga']);
      assert.equal(calendar.roundsPlayed, 0);
      assert.equal(calendar.table.length, 20);
      total.live++;
      if (year >= 2005) {
        if (year >= 2006) from2006++;
        if (year >= 2007) from2007++;
        assert.equal(calendar.copa.next.round, 'Round of 16' + (year < 2019 ? ' · Leg 1' : ''));
        assert.ok(calendar.copa.next.opponent && calendar.copa.next.opponent !== club);
        if (year >= 2016) previousDated++;
        if (year >= 2012) from2012++;
        if (year >= 2010) from2010++;
        total.dated++;
      }
    }
    assert.ok(field.length - gaps.length - unavailable.length >= minimum[year - 2005], 'Lost first-team access in ' + year);
    total.labels += labels.length;
    console.log(year, JSON.stringify({ gaps, unavailable, labels }));
  }
  assert.equal(total.intakes, 180);
  assert.equal(total.entries, 420);
  assert.equal(total.live, 420);
  assert.equal(total.live, total.offers);
  assert.ok(total.dated >= 145);
  assert.equal(previousDated, 200);
  assert.equal(from2012, 280);
  assert.equal(from2010, 320);
  assert.equal(from2007, 380);
  assert.equal(from2006, 400);
  assert.equal(total.dated, 420);
  assert.ok(total.labels <= 6);
  console.log('Spanish first offers', JSON.stringify(total));
} finally {
  Date.now = clock;
  Math.random = random;
}
