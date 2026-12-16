# Simulation decisions

## Preserve independent save authorities

Keep Soccer Career and Club Manager on their existing save authorities. Use explicit account backup and restore as available. In the current linked basketball reference, athlete and coach use one IndexedDB transaction. A future shared simulation contract may support several stores. Preserve each store's ownership and concurrency behavior during adoption.

## Derive summaries from the available record

Use a recorded contest and event book for outcomes, scoring and awards whenever one exists. A compact season can carry a modeled winner or aggregate without an invented match history. Keep missing historical facts unknown. Use a distinct random stream when adding a new optional event that should leave the rest of a settled draw alone.

## Date rules and opening data

Pin league and career behavior when a world starts. New competition rules and opening rosters can improve future worlds while older saved worlds keep their original terms. A data fix records its sources, date and relevant edition. Story worlds and estimated ratings retain clear labels.

For a new simulation stream, store its version at world creation. Preserve the draw timing of the accepted regular round before moving into the next keyed phase. Use deterministic generated identities where a repeated command creates rookies or reserves, and keep the legacy behavior for earlier saved versions. [MLB winter](audits/MLB-FRONT-OFFICE-WINTER-RNG-2026-12-16.md) · [NHL postseason](audits/NHL-FRONT-OFFICE-POSTSEASON-RNG-2026-12-15.md)

## Use basketball to qualify the first additional sport

The linked NBA Shared Season already shares an 82-game league and ledger across two roles. Build on this path for the first additional sport integration after the soccer foundation is verified. The classic modes remain available, and transferring their independent histories into the linked season would require a separately designed migration.

## Product decisions used to continue development

| Master specification question | Current working decision | Still open |
| --- | --- | --- |
| First sport and roles after soccer | Basketball is the first shared reference. The existing NBA Shared Season links athlete and front office play from their ordinary routes. | Qualify more team-management depth and career progression across the same calendar. |
| Data and simulation detail | Keep the existing hybrid of sourced historical facts and explicitly simulated results. The current playable reference uses compact season controls, text, boxes and event replay. | Verify data rights for any new feed and choose the visual scope of an additional mode before adding it. |
| Multiplayer and publishing | Continue with existing browser-local play and account backup paths. Keep current hosting and stored data within the established project limits. | Launch multiplayer, change hosting or increase costs when the owner authorizes the applicable decision. |
| Life content and league coverage | Continue the existing supported rulesets and age-appropriate progression recorded by each mode. | Product scope for sensitive life themes and licensed real-world coverage outside existing modes. |
