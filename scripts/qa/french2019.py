"""Reconcile the shortened 2019-20 Ligue 1 season. See docs/FRENCH-SEASONS.md."""
import csv
import json
import re
import sys
from collections import defaultdict
from datetime import date, datetime
from pathlib import Path


def name(team):
    return {"Paris-SG": "PSG", "Paris SG": "PSG", "Saint-Etienne": "Saint-Étienne",
            "St Etienne": "Saint-Étienne", "Nimes": "Nîmes"}.get(team, team)


def results(page, csv_file):
    rounds = page.split("\nRound 1\n", 1)[1].split("NB: league suspended", 1)[0]
    games = {}
    matchday = 1
    skipped = []
    for line in rounds.splitlines():
        if line.startswith("Round "):
            matchday = int(line.split()[1])
        label = re.search(r"\[([A-Z][a-z]+) (\d+)\]", line)
        if label:
            month = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split().index(label[1]) + 1
            played = date(2019 if month >= 8 else 2020, month, int(label[2])).isoformat()
        match = re.fullmatch(r"(\S+)\s+(\d+-\d+|n/p)\s+(\S+)", line.strip())
        if not match:
            continue
        pair = name(match[1]), name(match[3])
        if match[2] == "n/p":
            skipped.append((matchday, *pair))
            continue
        assert pair not in games, pair
        games[pair] = (played, *map(int, match[2].split("-")), matchday)
    assert skipped == [(28, "Strasbourg", "PSG")]
    assert len(games) == 279
    with csv_file.open(encoding="utf-8-sig", newline="") as file:
        for row in csv.DictReader(file):
            pair = name(row["HomeTeam"]), name(row["AwayTeam"])
            stamp, hg, ag, rnd = games.pop(pair)
            check = datetime.strptime(row["Date"], "%d/%m/%Y").date().isoformat()
            assert (stamp, hg, ag) == (check, int(row["FTHG"]), int(row["FTAG"])), (pair, stamp, check)
            yield (stamp, rnd, *pair, hg, ag)
    assert not games


def review(page, fixtures):
    rows = defaultdict(lambda: [0] * 7)
    for _, _, h, a, hg, ag in fixtures:
        for club, gf, ga in [(h, hg, ag), (a, ag, hg)]:
            row = rows[club]
            row[0] += 1
            row[1 if gf > ga else 2 if gf == ga else 3] += 1
            row[4] += gf
            row[5] += ga
            row[6] += 3 if gf > ga else int(gf == ga)
    assert len(rows) == 20
    assert {n for n, row in rows.items() if row[0] == 27} == {"PSG", "Strasbourg"}
    assert sum(row[0] == 28 for row in rows.values()) == 18
    source = json.loads(Path("scripts/data/leagueSeasons/ligue-1.json").read_text())
    season = next(r for r in source["seasons"] if r["startYear"] == 2019)
    assert season["verified"] and all(season["agreement"].values())
    names = [name(r["canon"] or r["printed"][-1]) for r in season["clubs"]]
    aliases = {"Dijon FCO": "Dijon", "Stade de Reims": "Reims", "SC Amiens": "Amiens"}
    printed = re.findall(r"^\s*(\d+)\..*?\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)-(\d+)\s+(\d+)\s+\[",
                         page.split("\nRound 1\n", 1)[0], re.MULTILINE)
    assert len(printed) == 20 and len(set(names)) == 20
    for place, *fields in printed:
        team = names[int(place) - 1]
        assert rows[aliases.get(team, team)] == [int(v) for v in fields], (team, fields)


if __name__ == "__main__":
    page = Path(sys.argv[1]).read_text(encoding="utf-8")
    fixtures = sorted(results(page, Path(sys.argv[2])))
    review(page, fixtures)
    print("[\n" + ",\n".join("  " + json.dumps(row, ensure_ascii=False) for row in fixtures) + "\n]")
