"""Compare Bayern profiles and the optional English reports with player-scores v679. Read only."""
import argparse
import csv
from html import unescape
from pathlib import Path
import re

PLAYERS = {
    '132098': ('harry-kane', 'Harry Kane', '1993-07-28'),
    '223967': ('konrad-laimer', 'Konrad Laimer', '1997-05-27'),
    '17259': ('manuel-neuer', 'Manuel Neuer', '1986-03-27'),
    '40680': ('sven-ulreich', 'Sven Ulreich', '1988-08-03'),
}


def profile_text(path):
    html = path.read_text(encoding='utf-8')
    return ' '.join(unescape(re.sub('<[^>]+>', ' ', re.sub(r'<(script|style)\b.*?</\1>', '', html, flags=re.S))).split())


def domestic(row, profile):
    assert row['player_id'] == '139208' and row['name'] == 'Virgil van Dijk'
    assert row['date_of_birth'].split()[0] == '1991-07-08' and row['sub_position'] == 'Centre-Back'
    assert row['current_club_id'] == '31' and row['current_club_name'] == 'Liverpool FC'
    assert row['contract_expiration_date'] == '2027-06-30 00:00:00'
    clean = profile_text(profile)
    assert 'Virgil van Dijk Liverpool #4' in clean and '35 ans (08/07/1991)' in clean
    assert 'Poste du joueur Défenseur Club actuel Liverpool Angleterre' in clean
    assert 'Fin contrat 30/06/2027' in clean
    assert "A rejoint le club le 01/01/2018 En contrat jusqu'au 30/06/2027" in clean


def united(records, maguire, maguire_news, fernandes, fernandes_news):
    """Compare the two profile end dates with the dated option reports."""
    with records.open(encoding='utf-8-sig') as stream:
        rows = [r for r in csv.DictReader(stream) if r['player_id'] in ('177907', '240306')]
    by_id = {r['player_id']: r for r in rows}
    assert len(by_id) == len(rows) == 2
    for key, name, birthday, role, profile, local_role in [
        ('177907', 'Harry Maguire', '1993-03-05', 'Centre-Back', maguire, 'Défenseur'),
        ('240306', 'Bruno Fernandes', '1994-09-08', 'Attacking Midfield', fernandes, 'Milieu'),
    ]:
        row = by_id[key]
        assert (row['name'], row['date_of_birth'].split()[0], row['sub_position']) == (name, birthday, role)
        assert (row['current_club_id'], row['current_club_name']) == ('985', 'Manchester United')
        assert row['contract_expiration_date'] == '2027-06-30 00:00:00'
        text = profile_text(profile)
        assert name + ' Man United #' in text and '(' + '/'.join(reversed(birthday.split('-'))) + ')' in text
        assert 'Poste du joueur ' + local_role + ' Club actuel Man United Angleterre' in text
        assert 'Fin contrat 30/06/2027' in text and "En contrat jusqu'au 30/06/2027" in text

    initial = profile_text(maguire_news)
    assert 'Pub. le 07/04/2026' in initial and 'Harry Maguire a signé' in initial
    assert 'Manchester United jusqu’en juin 2027, avec une option pour une année supplémentaire' in initial
    later = profile_text(fernandes_news)
    assert 'Pub. le 27/11/2026' in later and 'Manchester United active l’année en option de Bruno Fernandes' in later
    assert 'sous contrat avec United jusqu’en 2028' in later
    print('Harry Maguire. Reported June 2027 plus a one-year option. Do not offer July talks.')
    print('Bruno Fernandes. The November extension report conflicts with June 2027. Exclude from final year.')


def audit(records, profiles, liverpool=None):
    with records.open(encoding='utf-8-sig') as f:
        rows = [r for r in csv.DictReader(f) if r['player_id'] in PLAYERS or r['player_id'] == '139208']
    assert len(rows) == 5 == len({r['player_id'] for r in rows})
    for r in rows:
        assert r['contract_expiration_date'] == '2027-06-30 00:00:00'
        if r['player_id'] == '139208':
            assert (r['name'], r['current_club_id']) == ('Virgil van Dijk', '31')
            if liverpool:
                domestic(r, liverpool)
                print('Virgil van Dijk 1991-07-08 2027-06-30 https://www.footmercato.net/joueur/virgil-van-dijk/')
            else:
                print('Liverpool. One dataset supplied. Check the second profile before using the day.')
            continue
        slug, name, birthday = PLAYERS[r['player_id']]
        assert r['name'] == name and r['date_of_birth'].split()[0] == birthday and r['current_club_id'] == '27'
        clean = profile_text(profiles / slug)
        assert name in clean and 'Contract ends 30 June 2027 30/06/2027' in clean, name
        assert '/'.join(reversed(birthday.split('-'))) in clean, name
        print(name, birthday, '2027-06-30', 'https://fcbayern.com/en/teams/first-team/' + slug)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('players_csv', type=Path)
    parser.add_argument('profiles', type=Path, help='Four unmodified first-team HTML pages named after their URL slug')
    parser.add_argument('--liverpool', type=Path, help='Unmodified Foot Mercato player page for Virgil van Dijk')
    parser.add_argument('--united', type=Path, nargs=4,
                        metavar=('MAGUIRE', 'APRIL', 'FERNANDES', 'NOVEMBER'),
                        help='Foot Mercato player profiles paired with the dated option reports')
    args = parser.parse_args()
    audit(args.players_csv, args.profiles, args.liverpool)
    if args.united:
        united(args.players_csv, *args.united)
