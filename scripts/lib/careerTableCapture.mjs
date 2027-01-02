import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

// Replay the published football tables in the SDK. Never derive the input
// from careerPlayers.ts, which is the output under test. The by-name sample
// came from a separate database read, ordered by each player's sort_order.
export function careerTableCapture() {
  const raw = readFileSync(new URL('../data/careerTableCapture20261221.json', import.meta.url));
  assert.equal(createHash('sha256').update(raw).digest('hex'), 'd844e8451eef3d0a9e3479ddec972d0e7e2650c62d080c2eaf9de8f52cb9daf4');
  const { captured, players, seasons, sample } = JSON.parse(raw);
  assert.deepEqual([players.length, seasons.length, sample.length], [253, 3641, 30]);
  const users = players.map(([id,player_name,nationality,position]) => ({ id,player_name,nationality,position }));
  const line = ([season,club,goals,assists,appearances,market_value]) => ({ season,club,goals,assists,appearances,market_value });
  const rows = seasons.map(([player_id,sort_order,...stats]) => ({ player_id,sort_order,...line(stats) }));
  const origin = 'http://127.0.0.1';
  const visited = new Set();
  const respond = async (input, init) => {
    const url = new URL(input);
    assert.equal(url.origin, origin);
    assert.equal(init.method, 'GET');
    const query = url.searchParams;
    const name = query.get('player_name'), playerId = query.get('player_id');
    const endpoint = (table, expected) => {
      assert.equal(url.pathname, '/rest/v1/' + table);
      assert.deepEqual([...query].sort(), Object.entries(expected).sort());
      assert(!visited.has(url.href), 'Repeated career table read');
      visited.add(url.href);
    };
    if (name !== null) {
      endpoint('career_players', { select: 'id,nationality,position', player_name: name });
      const found = sample.filter(([,player]) => name === 'eq.' + player);
      return Response.json(found.map(([id,,nationality,position]) => ({ id,nationality,position })));
    }
    if (playerId !== null) {
      endpoint('career_seasons', { select: 'season,club,goals,assists,appearances,market_value', player_id: playerId, order: 'sort_order.asc' });
      const found = sample.find(([id]) => playerId === 'eq.' + id);
      assert(found, 'Sample player absent from second read');
      return Response.json(found[4].map(line));
    }
    if (url.pathname === '/rest/v1/career_players') {
      endpoint('career_players', { select: 'id,player_name,nationality,position', order: 'player_name.asc' });
      return Response.json(users);
    }
    const offset = query.get('offset');
    endpoint('career_seasons', { select: 'player_id,season,club,goals,assists,appearances,market_value,sort_order',
      order: 'player_id.asc,sort_order.asc', offset, limit: '1000' });
    assert(['0','1000','2000','3000'].includes(offset));
    return Response.json(rows.slice(Number(offset), Number(offset) + 1000));
  };
  const client = createClient(origin, 'offline-capture', { auth: { persistSession: false }, global: { fetch: respond } });
  return { captured, client, verify: () => assert.equal(visited.size, 1 + 4 + 2 * sample.length, 'Full table pages and all sample reads') };
}
