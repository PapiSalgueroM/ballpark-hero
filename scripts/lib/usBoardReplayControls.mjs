import assert from 'node:assert/strict';
import { US_CAREER_BOARD as BOARD, usCareerSport, wrapperProblems } from './usCareerFiles.mjs';

/* The source controls. Each changes one thing in a copy of one file and
   points the replay at the copy. `red` is which sports that file draws: the
   shared board draws every sport whose wrapper hands it a binding (read off
   the four wrappers, so this stays true if a board ever leaves the shared
   one), and a binding draws only its own. */
export function boardControls(ROOT, SPORTS) {
  const onSharedBoard = SPORTS.filter(slug => wrapperProblems(ROOT, usCareerSport(slug)).length === 0);
  return {
    label: {
      file: 'src/components/us-career/UsCareerCreator.tsx',
      alias: '@/components/us-career/UsCareerCreator',
      from: '>Create your player</p>',
      to: '>Create your athlete</p>',
      red: onSharedBoard,
      says: 'the screen reads',
    },
    draw: {
      file: BOARD,
      alias: '@/components/us-career/UsCareerBoard',
      from: 'const campNote = rotation?.held(c) ? rotation.annual(c, teamQuality, Math.random) : sport.campBattle(c, teamQuality, Math.random);',
      to: 'Math.random(); const campNote = rotation?.held(c) ? rotation.annual(c, teamQuality, Math.random) : sport.campBattle(c, teamQuality, Math.random);',
      red: onSharedBoard,
      says: 'the save differs',
    },
    binding: {
      file: usCareerSport('nhl').binding,
      alias: '@/lib/nhlCareerSport',
      from: "'⭐ Top of the lineup'",
      to: "'⭐ Top line'",
      red: ['nhl'],
      says: 'the screen reads',
    },
    /* The restore's first repair dropped from the shared board: only the old
       shape save with no role can see it, so this is what proves those saves
       are in the fixture and replayed. */
    restore: {
      file: BOARD,
      alias: '@/components/us-career/UsCareerBoard',
      from: "if (!s.c.role) s.c.role = 'starter';",
      to: '',
      red: onSharedBoard,
      says: 'save "noRole"',
    },
    /* The NFL binding stops handing the era to its engine: only an older-era
       career can see it, so this proves the path starts one in the NFL. */
    era: {
      file: usCareerSport('nfl').binding,
      alias: '@/lib/nflCareerSport',
      from: "rng, appearance, eraId as 'now' | 'y2005', entry)",
      to: 'rng, appearance, undefined, entry)',
      red: ['nfl'],
      says: 'the save differs',
    },
    /* Release AX: the restore no longer reads a saved talk. Only a save taken
       inside a talk can see it, so this proves the named saves are in the
       fixture and reopen their talk. The click path never reloads inside a
       talk, so it stays as it was. */
    talk: {
      file: BOARD,
      alias: '@/components/us-career/UsCareerBoard',
      from: 'const heldTalk = restoreMarketTalk(s.contractTalk, loaded, sport.slug, sport.freeAgencyContact?.teams(loaded).map(t => t.id));',
      to: 'const heldTalk = null;',
      red: onSharedBoard,
      says: 'save "extTalk"',
    },
  };
}

// Vitest applies NO_DOUBLE_SWAP last. A deliberate board fault must not
// be replaced by the healthy historical presentation.
export function replayWithFault(projection, fault, env, copies) {
  if (!env.US_BOARD_CONTROL_ALIAS) return { ...projection };
  assert.equal(env.US_BOARD_CONTROL_ALIAS, fault.alias);
  assert(copies.includes(env.US_BOARD_CONTROL_FILE), 'Only a locally prepared fault may override the projection');
  return { ...projection, [fault.alias]: env.US_BOARD_CONTROL_FILE };
}
