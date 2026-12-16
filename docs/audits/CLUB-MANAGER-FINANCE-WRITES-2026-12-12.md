# Club Manager price and sponsor saves

Mounted regressions found four visible results after the active save refused a write. The price buttons showed the unsaved ticket and concessions tiers, a sponsor signing removed the offer, and a price negotiation raised the quote from £21.1m to £22.4m. The original save bytes still held all four prior choices.

The finance desk now commits its price and sponsor decisions through the existing ordered Club Manager writer. Price controls show the accepted tiers. A failed sponsor action keeps the available offer and prior terms. The same action can be retried without recording the earlier failed change. [Mounted regressions](../../src/test/clubManagerFinanceWrite.test.tsx)

The existing summer forecast fixture had drifted before this work. Its season now finished 13th and ended in a sacking, so the app correctly withheld the same-club forecast. The prior exact source reproduced the same four failures there. With the new fixed simulation seed, both Aston Villa runs retained the job, finished seventh and earned the £5.3m sponsor bonus. The tests still compare two real summer openings, the £5m instalment, the funding reserve and the older optional payment. All 53 source checks across the connected Club Manager desks, locks and forecast passed. [Summer forecast tests](../../src/test/clubManagerSummerForecast.test.ts)

The `index-CU-Vw9Es.js` build passed all four finance actions at 390 and 1280 pixels. Each native case held the active save lock in a second tab, forced a quota error, left the price or sponsor offer and exact bytes stable, and accepted a single write on retry. Reopening the saved desk left those bytes exact. [Loopback verification](../../scripts/qa/playClubManagerDeskWrites.mjs)
