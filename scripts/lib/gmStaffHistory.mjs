import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { build } from 'esbuild';

const commit = '7a6ed8d380654b52598c0746fdbc0a67d60310e2';
const tree = '41b35ce5e4f5bc4d96c061a919eea8e59ef57f7b';
const runner = '358daeb08a18240342fa011b835245ad80955344';

export async function replayGmStaffHistory(root, recordedAt, patch) {
  const git = args => execFileSync('git', args, { cwd: root, windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
  const refs = git(['rev-parse', commit + '^{commit}', commit + '^{tree}', commit + ':scripts/simGmStaff.mjs'])
    .toString().trim().split(/\r?\n/);
  assert.deepEqual(refs, [commit, tree, runner], 'The staff history must use its certified source and runner');
  assert.equal(recordedAt, commit.slice(0, 8), 'The fixture must identify its certified staff source');
  const files = new Map(git(['ls-tree', '-rz', commit, '--', 'src']).toString().split('\0').filter(Boolean).map(row => {
    const match = row.match(/^\d+ blob ([0-9a-f]{40})\t(.+)$/s);
    assert(match, 'The certified tree must provide a source blob');
    return [match[2], match[1]];
  }));
  const read = (id, label) => {
    const bytes = git(['cat-file', 'blob', id]);
    const actual = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
    assert.equal(actual, id, label);
    return bytes.toString('utf8');
  };
  const paths = new Set();
  let patched = false;
  const history = {
    name: 'certified-staff-source',
    setup(bundle) {
      const namespace = 'staff-history';
      bundle.onResolve({ filter: /.*/ }, args => {
        let requested;
        if (args.path.startsWith('@/')) requested = 'src/' + args.path.slice(2);
        else if (args.namespace === namespace && args.path.startsWith('.')) {
          requested = path.posix.join(path.posix.dirname(args.importer), args.path);
        }
        if (!requested) return undefined;
        const choices = [requested, ...['.ts', '.tsx', '.js', '.mjs', '.json', '/index.ts', '/index.tsx']
          .map(extension => requested + extension)];
        const file = choices.find(choice => files.has(choice));
        return file ? { path: file, namespace } : { errors: [{ text: 'Missing from recorded staff source: ' + requested }] };
      });
      bundle.onLoad({ filter: /.*/, namespace }, ({ path: file }) => {
        let contents = read(files.get(file), file);
        if (patch?.file === file) {
          assert.equal(contents.split(patch.from).length, 2, 'Historical control must replace exactly one source location');
          contents = contents.replace(patch.from, patch.to);
          patched = true;
        }
        paths.add(file);
        const extension = path.extname(file).slice(1);
        const loader = extension === 'mjs' ? 'js' : ['ts', 'tsx', 'js', 'json'].includes(extension) ? extension : 'empty';
        return { contents, resolveDir: root, loader };
      });
    },
  };
  const source = await build({
    stdin: { contents: "export * as cm from '@/lib/clubManager'; export * as desk from '@/lib/clubManagerStaff';", resolveDir: root },
    platform: 'node', format: 'cjs', write: false, bundle: true, plugins: [history],
  });
  if (patch) assert(patched, 'The historical engine must load the changed module');
  const savedRandom = Math.random;
  try {
    const holder = { exports: {} };
    new Function('require', 'module', 'exports', source.outputFiles[0].text)(createRequire(import.meta.url), holder, holder.exports);
    const { cm, desk } = holder.exports;
    await cm.ensureAllEraRosters();
    const script = read(runner, 'Certified staff runner');
    const take = (start, next) => {
      const from = script.indexOf(start);
      const to = script.indexOf(next, from + start.length);
      assert(from >= 0 && to > from, 'The certified staff recorder must have both script boundaries');
      return script.slice(from, to);
    };
    const code = take('function seedRandom(', '/* ---- bundle Club Manager') +
      take('const CM_WEEKS =', 'if (RECORD) {') + '\nreturn recordAll();';
    const sha = text => createHash('sha256').update(text).digest('hex').slice(0, 16);
    return { outcome: new Function('cm', 'desk', 'sha', code)(cm, desk, sha), sources: paths.size };
  } finally {
    Math.random = savedRandom;
  }
}
