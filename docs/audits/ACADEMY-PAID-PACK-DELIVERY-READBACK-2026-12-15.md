# Academy paid pack delivery

December 15, 2026.

A Club Pack could debit the ledger successfully while the browser silently ignored the separate Academy write. Both Wonderkid Factory and Stadium Tycoon's Academy then offered to welcome the prospect into a bed even though the saved Academy contained no new player.

Both entrances now read the ordinary Academy bytes back before showing an accepted delivery. When storage refuses the write, the original Academy stays in place and the ledger keeps the paid draw. The delivery retry reuses that draw. A protected recovery still handles ambiguous readback after its generation was accepted through the existing reload flow. [Save and delivery](../../src/hooks/useWonderkidFactory.ts) · [Retry control](../../src/components/tycoon/PacksPanel.tsx)

The mounted checks reproduced the premature welcome in both entrances. On the fixed source, they kept the original Academy through a failed delivery and refused retry, reopened the same draw in the other entrance and committed the exact prepared delivery once. Welcoming the prospect cleared only the pending card. The ledger kept its one 71-gem debit, and the separate Stadium save stayed byte for byte. The 35 Academy save tests, 12 pack tests and four ledger tests also passed. [Both entrances](../../src/test/wonderkidPaidDeliveryReadback.test.tsx)

Chromium reproduced the premature welcome at 390 pixels through both URLs on the immutable predecessor `index-vzEhk8AF.js`, SHA256 `4ffb4481301470e97e4f5fe01c0f17aad2db037846e8866839ac880571f171cb`. In each run, the ledger committed one paid draw and the Academy bytes stayed unchanged under a silent refusal. Both runs failed at the welcome assertion. [Browser check](../../scripts/qa/playAcademyPaidDeliveryReadback.mjs)

The exact candidate `index-DvBWaO7M.js`, SHA256 `b10a017fffe4feb4ea2b2d372b2c639b02f83e8bf6365bea0ff1df1cf6e8d47a`, passed both route orders at 390 and 1280 pixels. The first delivery attempt and its explicit retry held the previous Academy bytes and generation. After opening the other entrance, the pending draw stayed byte for byte at SHA256 `f1be88e772783d46fbba3acfbbfca04fcc8740b1419b0d7b02b4b66dda8b2f94`. The successful retry saved one prospect at SHA256 `12e657d16af1e9eb31cdbe4d4497024fae5ca359307f0c0eaf54436200b905b2` in all four runs. The final welcome preserved that delivery and the one 71-gem debit. [Exact browser reproduction](../../scripts/qa/playAcademyPaidDeliveryReadback.mjs)
