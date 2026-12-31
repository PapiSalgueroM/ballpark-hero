import type { World } from './engine';
import type { Job, SportFormat } from './format';
import { readWorld } from './storage';

const format = 'douknowball-career-hub';
const limit = 8 * 1024 * 1024;

export function backupFile(world: World) {
  // Export just the current snapshot, never the browser key or fence.
  const file = new Blob([JSON.stringify({ format, version: 1, world })], { type: 'application/json' });
  if (file.size > limit) throw new Error('This career exceeds the 8 MB file limit.');
  return file;
}

// The portable format is always plain JSON. Never decompress file inputs.
// Bound nesting and individual values before validating the sport-specific save.
function checkShape(value: unknown, depth = 0): boolean {
  if (depth > 20) return false;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value === 'string') return value.length <= 8192;
  if (!value || typeof value !== 'object') return true;
  if (Array.isArray(value)) return value.length <= 4096 && value.every(item => checkShape(item, depth + 1));
  const entries = Object.entries(value);
  return entries.length <= 128 && entries.every(([key, item]) =>
    key.length <= 80 && !['constructor', 'prototype', '__proto__'].includes(key) && checkShape(item, depth + 1));
}

export async function readBackup(file: Blob, f: SportFormat, job: Job): Promise<World> {
  if (!file.size || file.size > limit) throw new Error('Choose a nonempty Career Hub JSON file up to 8 MB.');
  const bytes = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reader.onabort = () => reject(new Error('Could not read this file. Choose it again.'));
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.readAsArrayBuffer(file);
  });
  let payload;
  try {
    payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch { throw new Error('This file is not valid JSON.'); }
  if (payload?.format !== format || payload.version !== 1 || !payload.world || !checkShape(payload)) {
    throw new Error('This file is not a supported Career Hub backup.');
  }
  if (payload.world.sport !== f.id || payload.world.job !== job) {
    throw new Error('Choose a ' + f.name + ' backup for ' + f[job] + '. Each sport and role has a separate save.');
  }
  const world = readWorld(JSON.stringify(payload.world), f, job);
  if (!world || !world.name.trim()) throw new Error('This career failed its save checks. Try another backup.');
  return world;
}
