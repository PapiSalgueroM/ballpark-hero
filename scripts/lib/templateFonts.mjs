import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { shippedFontSources } from './captureShippedFonts.mjs';

const css = '/src/assets/fonts/fonts.css';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

// A template has one source of fonts. Count both forms so a migration that
// accidentally loads two stylesheets fails the same single-sheet assertion.
export function templateSheets(root, remote) {
  const styles = readFileSync(join(root, 'src/index.css'), 'utf8');
  const imports = [...styles.matchAll(/^\s*@import\s+['"]\.\/assets\/fonts\/fonts\.css['"];\s*$/gm)];
  return [...remote, ...imports.map(() => css)];
}

// Never intercept built asset URLs. Pin the source payloads during preflight
// and check the actual responses separately with captureShippedFonts.
export function localTemplateFonts(root, sheet, cache, prepare) {
  if (sheet !== css) return false;
  const files = [css, ...shippedFontSources().map(({ name }) => '/src/assets/fonts/' + name + '.woff2')];
  assert.equal(new Set(files).size, files.length, 'Font URLs are unique');
  if (prepare) mkdirSync(dirname(cache), { recursive: true });
  const manifest = files.map(url => {
    const body = readFileSync(join(root, url));
    const file = digest(url);
    if (prepare) writeFileSync(join(dirname(cache), file), body);
    return { url, file, sha256: digest(body), contentType: url === css ? 'text/css' : 'font/woff2' };
  });
  if (prepare) {
    writeFileSync(cache, JSON.stringify(manifest, null, 2));
    console.log(`Prepared ${manifest.length} local font dependencies.`);
  }
  assert.deepEqual(JSON.parse(readFileSync(cache, 'utf8')), manifest, 'Font manifest matches current app sources');
  for (const entry of manifest) {
    assert.equal(digest(readFileSync(join(dirname(cache), entry.file))), entry.sha256, entry.url);
  }
  return true;
}

export function matchesFontWeight(actual, expected, local) {
  return actual === String(expected)
    || (local && actual === '400 700' && [400, 500, 600, 700].includes(expected));
}
