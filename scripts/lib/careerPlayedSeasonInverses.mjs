import assert from 'node:assert/strict';

// In the played-season engine the same award, morale and retirement changes
// straddle later code. Keep those later imports, the saved rating roll, and
// the helpers used by post-career and suspended play. Each source block is
// still required exactly once, including the second stored rating delta.
export function playedSeasonEdits(relative, source, edits) {
  if (relative !== 'src/lib/soccerCareerEngine.ts' || !source.includes('import { soccerAwardWon, soccerField,')) return edits;
  const agent = source.includes('import { calcBdorPoints } from \'./soccerBallonVote\';');
  const development = source.includes('import { careerDevelopmentEffects, settleCareerDevelopment,');
  const ballot = agent ? [
    "import { readCareerPlayedLeague, recordedClubGoals } from './soccerCareerClubGoals';",
    "import { calcBdorPoints } from './soccerBallonVote';",
    "export { ballonVotesFor } from './soccerBallonHistory';",
    "import { archiveBallonVote, type RecordedBallot } from './soccerBallonHistory';",
  ].join('\n') + '\n' : '';
  const field = 'import { soccerField } from "./soccerSeasonAwards";\n';
  const milestone = "import { careerDevelopmentEffects, settleCareerDevelopment, type CareerDevelopment, type DevelopmentSeasonRecord } from './soccerCareerDevelopment';\n";
  const rating = 'fx.ratingDelta + soccerMoraleRating(moraleAtPress(state))';
  return edits.map(row => {
    const { from, to } = row;
    // Cup replays preserve the original season line for the discarded coin
    // draws. Match only those eight exact inputs. The inverse still restores
    // the original award tests and checks each source block exactly once.
    if (source.includes('const legacyLine = { goals: season.goals, apps: season.apps, cleanSheets: season.cleanSheets, rating: season.rating };')
      && /^awards-engine-(?:[6-9]|1[0-3])$/.test(row.name)) {
      return { ...row, from: from.replace(/\bseason\.(goals|rating|cleanSheets|apps)\b/g, 'legacyLine.$1') };
    }
    switch (row.name) {
      case 'awards-engine-2':
        return { ...row, from: from.replace('import { soccerAwardWon,', ballot + 'import { soccerAwardWon, soccerField,'),
          to: to.replace('/* Round 134:', ballot + field + '/* Round 134:') };
      case 'awards-engine-3': {
        const signature = from.replace('buildDelta = 0)', 'buildDelta = 0, roll?: number)');
        return { ...row, from: signature, to: signature.replace('const RATING_PER_OVERALL = 0.06;\n', '')
          .replace('RATING_PER_OVERALL *', '0.06 *') };
      }
      case 'morale-engine-1':
        return { ...row, from: from.replace('/* Round 134:', ballot + field + '/* Round 134:'),
          to: to.replace('/* Round 134:', ballot + field + '/* Round 134:') };
      case 'morale-engine-2':
        return { ...row, to: from.slice(from.indexOf('const MORALE_AT_PRESS =')) };
      case 'morale-engine-4': {
        const line = development ? '  const ratingDelta = ' + rating + ' + development.ratingDelta;'
          : '    ovr, currentClubTier, ' + rating + ', ratingRoll);';
        return { ...row, from: line, to: line.replace(rating, 'fx.ratingDelta') };
      }
      case 'morale-engine-5':
        return { ...row, from: from.slice(from.indexOf('  MORALE_AT_PRESS.set')), to: to.slice(to.indexOf('  prepareLeagueWorld')) };
      case 'engine-1':
        return development ? { ...row, from: from.replace('/* Round 1334:', milestone + '/* Round 1334:'), to: to + milestone } : row;
      case 'engine-2': {
        if (!agent) return row;
        let retirement = from.replace('"pundit_season", "owner_season"', '"pundit_season", "agent_season", "owner_season"')
          .replace('s.punditState || s.ownerState', 's.punditState || s.agentState || s.ownerState');
        if (source.includes('recogniseBallonDorRecord(s.seasons, s.legacy)')) {
          retirement = retirement.replace('  if (s.retired && s.phase === "retirement_ceremony" && !s.legacy) s.legacy = calculateLegacy(s);',
            '  if (s.retired && s.legacy) s.legacy = recogniseBallonDorRecord(s.seasons, s.legacy);\n' +
            '  else if (s.retired && s.phase === "retirement_ceremony") s.legacy = calculateLegacy(s);');
        }
        return { ...row, from: retirement };
      }
      case 'engine-3':
        return { ...row, from: '  reconcileRetirement(s);\n  if (s.careerProjects !== undefined) {', to: '  if (s.careerProjects !== undefined) {' };
      default: return row;
    }
  });
}

// Before career development was merged the rating delta also appeared in
// the saved replay. Remove that contribution in every morale comparison.
export function restoreSavedRating(source, row, out) {
  if (source.includes('import { soccerAwardWon, soccerField,') && row.name === 'morale-engine-4' && !source.includes('import { careerDevelopmentEffects, settleCareerDevelopment,')) {
    const saved = '    ratingDelta: fx.ratingDelta + soccerMoraleRating(moraleAtPress(state)),';
    assert.equal(out.split(saved).length, 2, 'Expected one played-season baseline rating');
    out = out.replace(saved, '    ratingDelta: fx.ratingDelta,');
  }
  return out;
}
