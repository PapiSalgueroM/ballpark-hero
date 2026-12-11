export function hasCareerSaveLock(): boolean {
  return typeof globalThis.navigator?.locks?.request === 'function';
}

/** Runs the full save decision while the browser grants this tab the named lock. */
export async function withCareerSaveLock<T>(name: string, mutate: () => T): Promise<T> {
  const locks = globalThis.navigator?.locks;
  if (typeof locks?.request !== 'function') return mutate();
  return locks.request(name, { mode: 'exclusive' }, mutate);
}
