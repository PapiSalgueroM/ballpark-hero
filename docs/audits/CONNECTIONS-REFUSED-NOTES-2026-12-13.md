# Connections note recovery

On the earlier app, a refused note stayed visible until the player left its mode. Returning to Daily erased the note and its warning, and the later successful edit saved only the surviving selections. Both NBA and NHL reproduced the same loss. The previous built NBA route also failed when it returned to the refused selection. [Normal browser journey](../../scripts/qa/playConnectionsRefusedNotes.mjs)

Each mounted game holds its refused note and warning under the applicable Daily or Unlimited key and scope. The next edit can write the held selections together. When another view has already changed the accepted bytes, the current view reads the newer record before handling another edit. The game result remains separate from notes. [Draft storage](../../src/lib/connectionsDraftStorage.ts) · [NBA hooks](../../src/hooks/useNbaConnections.ts) · [NHL hooks](../../src/hooks/useNhlConnections.ts)

All 28 mounted cases passed. Five new cases failed on the exact predecessor while four independent controls passed. Six copied faults reached their assigned assertions for the held draft, warning, later retry or newer accepted notes. [NBA tests](../../src/test/nbaPlanningBench.test.tsx) · [NHL tests](../../src/test/nhlPlanningBench.test.tsx)

On `index-BH2bO1L8.js`, the 390- and 1280-pixel versions of both games kept refused selections through a round trip between Daily and Unlimited. The next edit saved exact selections while keeping the other mode, the other sport and the completed Daily result intact. In both Daily games a second tab saved a newer note before the original tab attempted its next edit. The original view reopened those accepted notes and performed zero writes on that attempt. [Native journeys](../../scripts/qa/playConnectionsRefusedNotes.mjs)

## App-managed refresh

The previous build allowed the normal update toast to reload while both mode drafts still failed to save. The fixed `index-ZDEmypn5.js` exercised the actual Refresh button on NBA and NHL at 390 and 1280 pixels. The refused attempt left the tab in place and tried each exact draft. Restoring storage allowed the same button to navigate and reopen both saved notes with the unrelated results unchanged. The loopback fixture supplied a distinct bundle name to the update check. Real page navigations still used the verified build. [Native refresh arm](../../scripts/qa/playConnectionsRefusedNotes.mjs)

All 42 source cases passed. Four copied mutations caught missing registration, adopting an unowned source and removing release on either route. All six earlier Planning Bench controls also passed. [Refresh cases](../../src/test/connectionsDraftRefresh.test.tsx)
