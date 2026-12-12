# Simulation decisions

## Preserve independent save authorities

Keep Soccer Career and Club Manager on their existing save authorities. Use explicit account backup and restore as available. In the current linked basketball reference, athlete and coach use one IndexedDB transaction. A future shared simulation contract may support several stores. Preserve each store's ownership and concurrency behavior during adoption.

## Derive summaries from the available record

Use a recorded contest and event book for outcomes, scoring and awards whenever one exists. A compact season can carry a modeled winner or aggregate without an invented match history. Keep missing historical facts unknown. Use a distinct random stream when adding a new optional event that should leave the rest of a settled draw alone.

## Date rules and opening data

Pin league and career behavior when a world starts. New competition rules and opening rosters can improve future worlds while older saved worlds keep their original terms. A data fix records its sources, date and relevant edition. Story worlds and estimated ratings retain clear labels.

## Use basketball to qualify the first additional sport

The linked NBA Shared Season already shares an 82-game league and ledger across two roles. Build on this path for the first additional sport integration after the soccer foundation is verified. The classic modes remain available, and transferring their independent histories into the linked season would require a separately designed migration.
