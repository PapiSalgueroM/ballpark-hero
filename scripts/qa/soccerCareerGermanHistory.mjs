// Only the compatibility bundle uses the rules in effect when the original
// Bundesliga hashes were captured. Nothing here is imported by the game.
// Fail on engine drift. Both engines must play through the full scenario and
// pass their own raw save hashes, without filtering or rewriting any bytes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

export const earlierRules = {
  name: 'bundesliga-earlier-rules',
  setup(build) {
    build.onLoad({ filter: /[/\\]soccerCareerEngine\.ts$/ }, ({ path }) => {
      let source = readFileSync(path, 'utf8');
      function restore(current, original) {
        assert.equal(source.split(current).length, 2, 'Review the historical rule for ' + current);
        source = source.replace(current, original);
      }

      // The old Club World Cup played the same matches but recorded
      // neither the individual kicks nor the timeline of shots.
      restore("Math.min(0.98, season.apps / 42), 'events'", 'Math.min(0.98, season.apps / 42), false');

      // Originally the six percent roll granted the medal immediately.
      // Draw the card before the final, using the retained original pool.
      restore('r.standoutSeason = { year, club: r.club };', 'r.championsLeagues += 1;');
      restore(`  rollRivalryEvent(s, s.rival, s.lastRivalryEventId, SOCCER_PRE_FINAL_RIVALRY_EVENTS, () => {
    const value = Math.random();
    rivalryDraws.push(value);
    return value;
  });`, `  const rolled = rollRivalryEvent(s, s.rival, s.lastRivalryEventId, SOCCER_PRE_FINAL_RIVALRY_EVENTS, Math.random);
  if (rolled) s.pendingRivalryEvent = rolled;`);
      restore('  settleRivalEurope(s, clubs, thisYear, draft);', '');
      restore('  reconcileRivalTitleCard(s);', '');
      return { contents: source, loader: 'ts' };
    });
  },
};
