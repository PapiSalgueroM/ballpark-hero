// Both save-retry and international availability must exercise the same mounted journeys.
export const saveRetryCases = Object.freeze({
  initial: 'keeps the restored career and old bytes while showing a persistent save warning and one toast',
  repeat: 'keeps repeated refused retries visible without replaying progress or repeating the toast',
  training: 'retries the actually earned training result exactly once and restores it on the next mount',
  latest: 'retries the latest earned season after more than one failed career change without rerunning its engine',
  refresh: 'blocks an app refresh until the latest unsaved career can be written',
  automatic: 'clears a failed save on the next successful automatic save and alerts again on a later refusal',
  reset: 'keeps unsaved progress open until it can start over with a checked copy',
  retirement: 'persists the finished retirement on retry without recording its completion a second time',
  imported: 'keeps a career marked importedFromFile playable without posting a public score',
  checkpoint: 'keeps the last verified season only when a newer season save succeeds',
  checkpointQuota: 'keeps the held checkpoint if the browser refuses its replacement after a later season',
  restored: 'keeps a career marked restoredFromCheckpoint playable without posting a public score',
  restoredAccount: 'keeps a career marked restoredFromAccount playable without posting a public score',
  restoredRetirement: 'preserves the first earned finish when the player restores and retires again',
  independent: 'retains an independent valid restore and earned engine baseline without mounting the page',
});
