# Mystery Box draft save acknowledgement

The older hook accepted an ignored swap and closed the draft even though the revealed pack was still on disk. An ignored ordinary placement disappeared on refresh, and an ignored last discard could credit the Daily while it was still playable in another tab.

The existing local career writer now checks the exact draft under its key. An ordinary refused reveal or placement can remain visible for this visit and retry before the app refreshes. A final choice waits for the exact accepted bytes before recording its score. If a peer already saved the same final choices, the later retry reopens them without another write or completion. A failed swap keeps the previously revealed pack available.

All 18 draft tests passed. Three predecessor cases reproduced the ignored ordinary placement, final discard and swap. The intermediate exact-retry version reproduced duplicate credit on a peer's identical accepted finish. The final result matches the preserved score and team in all three original swap strategy fixtures. All 10 motion and keyboard checks also passed on the exact build. [Draft cases](../../src/test/mysteryBoxDraftSave.test.tsx) · [Board checks](../../src/test/mysteryBoxMotion.test.tsx)
