# NRL Team Manager save concurrency

December 11, 2026

The audit reproduced a newer turn being lost during manual, season and staged boot restores. In each interleaving, the newer career read back successfully before the restore replaced it. One restore reported that the save had moved only after the overwrite. In the staged case, the restore left the generation that the other tab had already claimed.

NRL Team Manager now runs match and national-team turns, file imports, manual and season checkpoints, deletes and recovery through an exclusive browser lock per browser slot. The launch restore also claims the active generation. The standalone World Cup holds a separate lock for its existing save key. Browsers without Web Locks still use the existing storage and generation checks. [Turn and save flow](../../src/pages/NrlTeamManager.tsx) · [Saved careers](../../src/components/nrl-manager/NrlCareerSlots.tsx) · [Startup recovery](../../src/lib/saveKeeper.ts)

Both the four-suite, 64-test club batch and the 19-test World Cup batch passed. New tests cover a refused lock, another tab taking the slot first, retry, preservation of source bytes and separation between the club and World Cup saves. [Club checkpoint tests](../../src/test/nrlCareerCheckpoints.test.tsx) · [Standalone World Cup tests](../../src/test/nrlWorldCupPage.test.tsx)

The exact build and app type check passed. Chromium queued an actual NRL turn and a stale manual restore under the same native lock. The winning turn and its separate sibling slot remained byte for byte. The unlocked control failed after observing the live turn write before release. [Browser regression](../../scripts/playNrlCareerSaveLock.mjs)

## December 15 follow-up

The slot writer previously trusted an ordinary save or delete when the browser returned successfully but ignored the operation. In the same circumstances, automatic recovery could advance the generation before acknowledging the restored bytes. The current writer compares the originally read slot inside the save fence and verifies each write or deletion against browser storage before accepting it.

The exact `index-DHUC_rpa.js` build passed five selected cases at both widths. Quick Sim, ordinary delete, automatic restore and automatic delete kept the predecessor bytes and generation after a silent refusal, then committed the retried action. A real second-tab turn survived a stale write at both sizes. The previous `index-BH2bO1L8.js` build failed all ten named checks. [Native readback checks](../../scripts/qa/playNrlSaveReadback.mjs)
