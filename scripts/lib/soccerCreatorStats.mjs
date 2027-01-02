import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CREATOR = 'src/components/soccer-career/SoccerCareerCreator.tsx';

// Both academy and full-career checks must start with the actual creator's
// profile. Only compile the pure function, leaving the page and hooks unloaded.
export function pageStatsGenerator({ referenceLine, alignOpeningSkills }) {
  const src = fs.readFileSync(path.join(ROOT, CREATOR), 'utf8').replaceAll('\r\n', '\n');
  const at = src.indexOf('function generateStatsFromOverall(');
  if (at < 0 || src.indexOf('function generateStatsFromOverall(', at + 1) >= 0) throw new Error(`${CREATOR} must define generateStatsFromOverall exactly once`);
  const end = src.indexOf('\n}\n', at);
  if (end < 0) throw new Error(`${CREATOR} is missing the end of generateStatsFromOverall`);
  const js = transformSync(`type Stats = Record<string, number>;\n${src.slice(at, end + 2)}`, { loader: 'ts' }).code;
  return new Function('referenceLine', 'alignOpeningSkills', `${js}\nreturn generateStatsFromOverall;`)(referenceLine, alignOpeningSkills);
}
