import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';

const COMMIT = '95475d14630f42ffebf64ecea6621599801a7d48';
const TREE = 'c938b36fb586458445cafd33ba07dfd9db8e43ce';
const RUNNER = '7d525a7829fac0e395a1e0f2f7bf8eab7d73f51d';
const MODERN = 'e2ac07b0e0221c9f96945329c67e1906c6af9d3e';
const SCRIPT = 'scripts/simCareerSeasonRatings.mjs';

/** Resolve the source closure entirely from the certified Git tree. */
export function openSeasonRatingsHistory(root, wrongCommit = false) {
  const git = args => execFileSync('git', args, { cwd: root, windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
  const ref = wrongCommit ? MODERN : COMMIT;
  const actual = git(['rev-parse', `${ref}^{commit}`, `${ref}^{tree}`, `${ref}:${SCRIPT}`]).toString().trim().split(/\r?\n/);
  assert.deepEqual(actual, [COMMIT, TREE, RUNNER], 'Season ratings history must use the certified commit, tree and original runner');
  const files = new Map(git(['ls-tree', '-r', '-z', COMMIT, '--', 'src']).toString().split('\0').filter(Boolean).map(line => {
    const [, id, name] = line.match(/^\d+ blob ([a-f0-9]{40})\t(.+)$/);
    return [name, id];
  }));
  const cache = new Map();
  const read = name => {
    if (cache.has(name)) return cache.get(name);
    const id = files.get(name);
    assert(id, `Historical source is missing ${name}`);
    const bytes = git(['cat-file', 'blob', id]);
    assert.equal(createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex'), id, name);
    const source = bytes.toString('utf8');
    cache.set(name, source);
    return source;
  };
  const plugin = overrides => ({
    name: 'certified-season-ratings-source',
    setup(b) {
      const namespace = 'season-ratings-history';
      b.onResolve({ filter: /.*/ }, args => {
        let local;
        if (args.path.startsWith('@/')) local = 'src/' + args.path.slice(2);
        else if (args.namespace === namespace && args.path.startsWith('.')) local = path.posix.join(path.posix.dirname(args.importer), args.path);
        else if (path.isAbsolute(args.path)) {
          const relative = path.relative(root, args.path).replaceAll('\\', '/');
          if (relative.startsWith('src/')) local = relative;
        }
        if (!local) return undefined;
        const choices = [local, ...['.ts', '.tsx', '.js', '.json', '/index.ts', '/index.tsx'].map(ext => local + ext)];
        const file = choices.find(choice => files.has(choice));
        return file ? { path: file, namespace } : { errors: [{ text: `Missing from certified source: ${local}` }] };
      });
      b.onLoad({ filter: /.*/, namespace }, ({ path: name }) => ({
        contents: overrides.get(name) ?? read(name), resolveDir: root, loader: path.extname(name).slice(1),
      }));
    },
  });
  return { commit: COMMIT, tree: TREE, runner: RUNNER, read, plugin };
}
