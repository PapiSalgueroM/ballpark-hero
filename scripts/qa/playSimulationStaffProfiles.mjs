/** Inspect saved staff profiles in built routes while another tab holds the save lock. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const port = Number(process.env.STAFF_PROFILE_PORT || 45269);
const site = new URL(process.env.BASE || `http://127.0.0.1:${port}`);
assert(['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use a loopback build.');
const control = process.env.STAFF_PROFILE_CONTROL;
assert(!control || control === 'same-byte-write', 'Unknown staff profile proof control.');
const holderPage = new URL('/__staff_profile_holder', site).href;
const { outputFiles } = await build({
  stdin: { resolveDir: root, loader: 'ts', contents: `
    import { startCareer } from './src/lib/clubManager';
    import { staffOf } from './src/lib/clubManagerStaff';
    import { SAVE_KEY as CLUB_SAVE_KEY } from './src/lib/clubManagerSaveKeys';
    import { careerSaveLockName } from './src/lib/careerSaveLock';
    import { initNbaLeague } from './src/lib/nbaFrontOffice';
    import { NBA_DESK_KEYS, nbaStaffOf, openNbaDesk } from './src/lib/nbaGmDesk';
    import { keyedRng } from './src/lib/keyedRng';
    export function seeds(legacy) {
      const random = Math.random;
      const clock = Date.now;
      let career;
      try {
        Math.random = keyedRng('staff-profile-qualification');
        Date.now = () => 1793000000000;
        career = startCareer('Everton');
      } finally { Math.random = random; Date.now = clock; }
      career.season = 3;
      if (legacy) delete career.staff;
      else {
        const staff = staffOf(career);
        career.staff = { ...staff, attack: { ...staff.attack, level: 6, potential: 8, since: 1 }, scout: null };
      }

      let seed = 7399;
      const league = initNbaLeague(() => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646);
      league.round = 4;
      const myTeam = 'BOS';
      const gm = openNbaDesk(league, myTeam);
      const { block } = nbaStaffOf(gm, league, myTeam);
      if (legacy) delete gm.blocks[NBA_DESK_KEYS.staff];
      else {
        block.development = { ...block.development, level: 7, potential: 9, since: league.season - 1 };
        block.medical = null;
      }
      const worlds = [
        { route: '/club-manager', key: CLUB_SAVE_KEY, bytes: JSON.stringify(career), person: staffOf(career).attack },
        { route: '/nba-front-office', key: 'nba-front-office-save-v1', person: nbaStaffOf(gm, league, myTeam).block.development,
          bytes: JSON.stringify({ league, myTeam, phase: 'hub', titles: 0, seasonsPlayed: 0, gm }), staffKey: NBA_DESK_KEYS.staff },
      ];
      return worlds.map(world => ({ ...world, lock: careerSaveLockName(world.route, world.key) }));
    }
  ` }, bundle: true, write: false, format: 'esm', platform: 'node', define: { 'import.meta.env': '{}' },
});
const { seeds } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
const cases = [false, true].flatMap(legacy => seeds(legacy).map(fixture => ({ ...fixture, legacy })));
for (const { route, bytes, person, lock, staffKey, legacy } of cases) {
  assert(person?.name && lock, 'Every fixture must include a named incumbent and its route save lock.');
  const save = route === '/club-manager' ? JSON.parse(bytes).staff : JSON.parse(bytes).gm.blocks[staffKey];
  assert.equal(save === undefined, legacy);
}
if (process.env.STAFF_PROFILE_FIXTURE_ONLY === '1') {
  console.log(`Prepared ${cases.length} verified complete and legacy fixtures.`);
  process.exit(0);
}

async function check(browser, width, { route, key, bytes, person, lock, legacy }) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
      { name: key, value: bytes }, { name: 'cookie-consent', value: 'essential' },
    ] }] } });
  const read = page => page.evaluate(key => localStorage.getItem(key), key);
  const club = route === '/club-manager';
  try {
    await context.route('**/*', request => new URL(request.request().url()).origin === site.origin ? request.continue() : request.abort());
    await context.routeWebSocket('**/*', websocket => websocket.close());
    await context.route(holderPage, request => request.fulfill({ contentType: 'text/html', body: '<title>Staff save holder</title>' }));
    await context.addInitScript(key => {
      window.staffProofWrites = [];
      for (const method of ['setItem', 'removeItem', 'clear']) {
        const native = Storage.prototype[method];
        Storage.prototype[method] = function (...args) {
          if (this === localStorage && (method === 'clear' || args[0] === key)) window.staffProofWrites.push(method);
          return native.apply(this, args);
        };
      }
    }, key);
    const holder = await context.newPage();
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(15000);
    await holder.goto(holderPage);
    assert.ok(await read(holder) === bytes, 'The holder must start with the seeded bytes.');
    await page.goto(new URL(route, site).href, { waitUntil: 'domcontentloaded' });
    if (club) {
      await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).click();
      await page.waitForFunction(key => !!JSON.parse(localStorage.getItem(key))?.staff, key);
    }
    const staff = page.getByRole('button').filter({ has: page.getByText('Staff', { exact: true }) });
    await staff.waitFor();
    const before = await read(holder);
    if (club) assert.deepEqual(JSON.parse(before).staff.attack, person);
    else assert.ok(before === bytes, 'Classic NBA opens without rewriting the seeded save.');
    await page.evaluate(() => { window.staffProofWrites = []; });
    await holder.evaluate(lock => new Promise((resolve, reject) => {
      void navigator.locks.request(lock, () => new Promise(release => {
        window.releaseStaffProof = release;
        resolve();
      })).catch(reject);
    }), lock);

    await staff.click();
    let profile;
    if (club) {
      profile = page.getByRole('group', { name: 'Attack coach post', exact: true });
    } else {
      const tile = page.locator('[data-gm-staff-post="development"]');
      await tile.waitFor();
      assert.ok((await tile.getAttribute('aria-label')).startsWith(`Player development coach, ${person.name}, level ${person.level} of 10`));
      await tile.click();
      profile = page.getByRole('group', { name: `Player development coach, ${person.name}`, exact: true });
    }
    await profile.waitFor();
    const text = await profile.innerText();
    assert.ok(text.includes(person.name) && text.includes(`level ${person.level}/10, can reach ${person.potential}`));
    assert.equal(text.includes('In post since'), !legacy);
    if (!legacy) {
      assert.ok(text.includes(`In post since ${club ? 'season ' : ''}${person.since}`));
      if (club) await page.getByRole('group', { name: 'Lead scout post', exact: true }).getByText('Lead scout: nobody', { exact: false }).waitFor();
      else {
        await page.getByRole('button', { name: 'Back to the staff' }).click();
        await page.getByRole('button', { name: 'Medical, Head athletic trainer, Nobody in post, find one', exact: true }).waitFor();
      }
    }
    if (control) await page.evaluate(key => localStorage.setItem(key, localStorage.getItem(key)), key);
    const writes = await page.evaluate(() => window.staffProofWrites);
    const locks = await holder.evaluate(async lock => {
      const { held, pending } = await navigator.locks.query();
      return [held.filter(row => row.name === lock).length, pending.filter(row => row.name === lock).length];
    }, lock);
    assert.deepEqual(locks, [1, 0], 'The holder retains the lock without a queued staff view write.');
    assert.ok(await read(holder) === before && await read(page) === before, 'Both tabs must retain exact save bytes.');
    if (control) {
      assert.deepEqual(writes, ['setItem']);
      console.error('CONTROL FIRED: viewing the profile made a detectable same-byte write.');
    }
    assert.deepEqual(writes, [], 'Viewing a profile must not attempt a save write.');
    assert.deepEqual(errors, []);
    console.log(`PASS ${route} ${legacy ? 'legacy' : 'complete'} staff profile at ${width}px. Held lock, no writes, exact bytes.`);
  } finally {
    await context.close();
  }
}

const server = process.env.BASE ? null : spawn(process.execPath,
  ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { cwd: root, stdio: 'inherit', windowsHide: true });
let browser;
try {
  for (let i = 0; !(await fetch(new URL('/robots.txt', site)).then(response => response.ok, () => false)); i++) {
    if (i === 49) throw Error('The loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  for (const width of (process.env.WIDTH ? [Number(process.env.WIDTH)] : [390, 1280])) {
    for (const fixture of cases) await check(browser, width, fixture);
  }
} finally {
  await browser?.close();
  server?.kill();
}
