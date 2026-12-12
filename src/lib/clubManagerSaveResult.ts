export type ClubManagerSaveResult<T = boolean> = T | Promise<T>;

/** Legacy saves complete in the same call. A browser-locked save acknowledges on completion. */
export function afterClubManagerSave<T, U>(
  result: ClubManagerSaveResult<T>, next: (saved: T) => U,
): ClubManagerSaveResult<U> {
  return result instanceof Promise ? result.then(next) : next(result);
}
