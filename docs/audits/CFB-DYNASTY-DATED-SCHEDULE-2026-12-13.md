# College Football Dynasty simulated schedule dates

New College Football dynasties save a versioned opening date. The modeled calendar opens on the last Saturday of August and puts open weekends after games four and nine. Schedule uses those saved dates for upcoming and played weeks. A completed edition keeps its own calendar on rollover. Earlier undated saves still show their saved fixtures and results. [Calendar rules](../../src/lib/cfbSeasonCalendar.ts) · [Season archive](../../src/lib/cfbSeasonArchive.ts)

Both built widths on `index-CKj7Jxr0.js` opened the exact 12 dates from August 29 to November 28, played the Alabama season and compared every regular and postseason score. After a refused recruiting write and exact retry, the 2027 edition opened on August 28 and the earlier schedule retained all 12 dates. An earlier undated copy reopened the original results with exact bytes. The previous build failed at the missing opening date. All 16 focused cases passed, including the existing College Football and College Basketball golden replays. [Native calendar and archive runner](../../scripts/qa/playCfbSeasonArchive.mjs) · [Mounted cases](../../src/components/cfb-dynasty/CfbSeasonArchive.test.tsx)

## Play through a booked date

The Play card offers dated weeks before the final week. It advances each regular round through the existing season engine and saves the results together. The final week keeps its separate playoff action. Earlier saves that have no modeled calendar retain their weekly controls.

The 390-pixel Los Angeles and 1280-pixel Auckland browsers on `index-DZUvHVIm.js` used six normal weekly actions and then chose Saturday, October 10 from the same opening bytes. The two ways produced the same complete save. A refused date action held the original Week 1 save. Retry committed its prepared payload exactly and reload reopened Week 7. Both browsers then finished the season and reopened the 12 regular and 15 postseason scores with the original dates. An earlier undated edition reopened byte for byte. The prior app had no future-date control. [Browser test](../../scripts/qa/playCfbSeasonArchive.mjs)

The mounted case also compares the prepared date payload to six weekly turns and checks that simply choosing a date does not write the save. Both previous dynasty fixture walkthroughs still passed in the nine-case source run. [Mounted archive cases](../../src/components/cfb-dynasty/CfbSeasonArchive.test.tsx)
