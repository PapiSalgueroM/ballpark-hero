# Five European league title lists

The two soccer games use the same read-only reference. Each year is the start of the season. The game's own trophies, league tables, voting, qualification and awards do not read this list. They can produce a different champion.

## Coverage and checks

The [results](../../src/lib/soccerLeagueChampions.ts) cover 1990-91 through 2025-26. I compared 36 seasons per country across the sources below. Each of 178 awarded champions also belongs to the corresponding season in the game's league ledger. The [test](../../src/test/soccerLeagueChampions.test.tsx) checks the season names against those ledgers, both gaps and every running title count. England used the First Division through 1991-92. France used Division 1 through 2001-02.

| Country | Results archive | Independent list | Date convention in the archive |
| --- | --- | --- | --- |
| England | [RSSSF](https://www.rsssf.org/tablese/engchamp.html) | [Champions](https://en.wikipedia.org/wiki/List_of_English_football_champions) | Finishing year, so 1991 belongs to 1990-91 |
| Spain | [RSSSF](https://www.rsssf.org/tabless/spanchamp.html) | [Champions](https://en.wikipedia.org/wiki/List_of_Spanish_football_champions) | Season |
| Italy | [RSSSF](https://www.rsssf.org/tablesi/italchamp.html) | [Champions](https://en.wikipedia.org/wiki/List_of_Italian_football_champions) | Season |
| Germany | [RSSSF](https://www.rsssf.org/tablesd/duitchamp.html) | [Bundesliga champions](https://en.wikipedia.org/wiki/List_of_German_football_champions) | Season, Bundesliga only |
| France | [RSSSF](https://www.rsssf.org/tablesf/franchamp.html) | [Champions](https://en.wikipedia.org/wiki/List_of_French_football_champions) | Season |

The 1992-93 French title was stripped from Marseille and left vacant. Juventus lost the 2004-05 Italian title, which remained vacant. The Italian table strikes out the club's name in that row. Its footnote and the RSSSF record agree. Inter Milan received the 2005-06 title. The two empty years display “No title awarded” and do not increase anyone's total. The title totals begin in 1990-91 and exclude earlier wins.

Display names are short club names. For example, Internazionale is Inter Milan and Milan is AC Milan. The game uses PSG as the key for Paris Saint-Germain. Montpellier's 2011-12 entry is listed with its Hérault alias under other league members. These names affect only the membership check.

## Which years appear

Soccer Career uses the latest recorded senior playing year. Youth entries and rows without dates unlock nothing. Club Manager uses the year before the current season until the manager has that season's review in the record. Missing start dates give no archive. A career past 2025-26 cannot show a later real champion. Choosing a season also sets the last year counted in the totals. No historical results are written into a save.
