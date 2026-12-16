# Scout's Shortlist terminal save retry

Scout's Shortlist can keep a refused clue, pick or report in the open tab. A later accepted move includes those earlier choices. After the third case, the final report and its Best can be visible with no later move available to write them. The previous page also left that report out of the app's pending saves.

The component now holds refused choices for the app's existing save check and offers Retry save on the report. Both use the original saved bytes as the comparison point and retry the same prepared report. If another tab has saved an update, the component opens that accepted report. [Shortlist](../../src/components/game/CareerShortlist.tsx)

Both mounted controls failed before the change because a refused final report left nothing registered with the save check. Both passed afterward. A silent refusal retained the original disk bytes, and the explicit retry wrote the identical report with its Best. A second mount restored the same bytes. In the peer case, retry made no write and opened the peer's accepted report. [Mounted controls](../../src/components/game/CareerShortlist.test.tsx)
