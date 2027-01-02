// New October 2020 edition. Source checks in scripts/qa/clubManagerBackLines2020.py.
// Club of registration, not the last club in a player's profile. The era uses
// age on 1 January. Price is in thousands of euros, from the date shown in 2020.
// The final fields count league starts at centre-back and other starting roles.
type Back = readonly [id: number, name: string, nation: string, age: number,
  price: number, date: string, starts: number, roles?: readonly ('RB' | 'LB' | 'RM' | 'CDM')[]];

export const backLines20: Readonly<Record<string, readonly Back[]>> = {
  'Verona': [
    [248732, 'Paweł Dawidowicz', 'Poland', 24, 1600, '08-25', 19, ['CDM', 'RB']],
    [459655, 'Matteo Lovato', 'Italy', 19, 4000, '10-29', 14],
  ],
  'Genoa': [
    [34198, 'Andrea Masiello', 'Italy', 33, 1000, '08-25', 29, ['LB']],
    [34344, 'Cristian Zapata', 'Colombia', 33, 1500, '08-25', 12],
  ],
  'Fiorentina': [
    [113133, 'Germán Pezzella', 'Argentina', 28, 15000, '08-25', 32],
    [54935, 'Martín Cáceres', 'Uruguay', 32, 1500, '08-25', 15, ['RB', 'RM', 'LB']],
    [373373, 'Lucas Martínez Quarta', 'Argentina', 23, 12000, '10-29', 14, ['RB']],
  ],
  'Cagliari': [
    [54928, 'Diego Godín', 'Uruguay', 33, 5000, '08-25', 28],
    [102745, 'Luca Ceppitelli', 'Italy', 30, 2500, '08-25', 16],
    [26669, 'Ragnar Klavan', 'Estonia', 34, 1000, '08-25', 9],
  ],
  'Stuttgart': [
    [193004, 'Waldemar Anton', 'Germany', 23, 5500, '04-08', 30],
    [129358, 'Marcin Kamiński', 'Poland', 27, 2000, '04-08', 2],
  ],
  'Freiburg': [
    [225657, 'Philipp Lienhart', 'Austria', 23, 12000, '07-08', 33, ['CDM']],
    [45683, 'Manuel Gulde', 'Germany', 28, 2400, '04-08', 22],
    [110036, 'Dominique Heintz', 'Germany', 26, 8000, '04-08', 14],
  ],
  'Mainz': [
    [291200, 'Moussa Niakhaté', 'Senegal', 23, 11000, '04-08', 31, ['LB']],
    [288253, 'Jeremiah St. Juste', 'Netherlands', 23, 7000, '04-08', 28, ['RB']],
    [126281, 'Alexander Hack', 'Germany', 26, 1000, '04-08', 14],
    [82350, 'Stefan Bell', 'Germany', 28, 1400, '04-08', 16],
  ],
  'Arminia Bielefeld': [
    [216804, 'Joakim Nilsson', 'Sweden', 25, 2000, '07-15', 24],
    [187105, 'Mike van der Hoorn', 'Netherlands', 27, 2800, '04-08', 15],
  ],
  'Köln': [
    [84150, 'Rafael Czichos', 'Germany', 29, 1700, '04-08', 26],
    [338629, 'Sebastiaan Bornauw', 'Belgium', 20, 13000, '09-16', 23],
  ],
  'Schalke 04': [
    [143559, 'Matija Nastasić', 'Serbia', 26, 10000, '09-16', 14],
    [126534, 'Salif Sané', 'Senegal', 29, 9500, '04-08', 11],
    [521964, 'Malick Thiaw', 'Germany', 18, 1000, '09-16', 13, ['LB', 'RB']],
    [282349, 'Timo Becker', 'Germany', 22, 1000, '07-08', 9, ['RM', 'RB']],
  ],
  'Lille': [
    [361093, 'Sven Botman', 'Netherlands', 19, 10000, '10-15', 37],
    [33829, 'José Fonte', 'Portugal', 36, 1500, '10-15', 36],
  ],
  'Lyon': [
    [52920, 'Marcelo Guedes', 'Brazil', 32, 3000, '10-15', 34],
    [702441, 'Sinaly Diomandé', 'Cote d\'Ivoire', 18, 1500, '10-15', 10],
  ],
  'Marseille': [
    [183647, 'Álvaro González', 'Spain', 29, 7000, '10-15', 31, ['CDM']],
    [352392, 'Lucas Perrin', 'France', 21, 1800, '10-15', 3],
  ],
  'Rennes': [
    [361914, 'Nayef Aguerd', 'Morocco', 23, 8000, '10-15', 35],
    [378953, 'Gerzino Nyamsi', 'Cameroon', 22, 2000, '10-12', 10],
  ],
  'Lens': [
    [126557, 'Jonathan Gradit', 'France', 27, 1800, '10-15', 33],
    [474800, 'Facundo Medina', 'Argentina', 20, 8000, '10-15', 23],
    [276895, 'Steven Fortes', 'Cape Verde', 27, 800, '10-15', 16],
  ],
  'Montpellier': [
    [22386, 'Daniel Congré', 'France', 34, 500, '10-15', 37, ['LB']],
    [4811, 'Hilton', 'Brazil', 42, 100, '10-15', 24],
  ],
  'Reims': [
    [292808, 'Wout Faes', 'Belgium', 21, 3000, '10-15', 33],
    [199704, 'Yunis Abdelhamid', 'Morocco', 32, 2500, '10-15', 33],
  ],
  'Brest': [
    [250779, 'Brendan Chardonnet', 'France', 25, 900, '10-15', 30],
    [344864, 'Jean-Kévin Duverne', 'Haiti', 22, 2000, '10-15', 21, ['RB']],
  ],
  'Nantes': [
    [139279, 'Nicolas Pallois', 'France', 32, 2500, '10-15', 31],
    [182875, 'Jean-Charles Castelletto', 'Cameroon', 24, 2500, '10-15', 22],
  ],
  'Nîmes': [
    [164912, 'Loïck Landre', 'France', 27, 2000, '10-15', 20],
    [545520, 'Kelyan Guessoum', 'France', 20, 300, '10-15', 10, ['CDM']],
    [282900, 'Pablo Martínez', 'France', 30, 2500, '10-15', 6],
  ],
  'Dijon': [
    [60990, 'Bruno Ecuele Manga', 'Gabon', 31, 2200, '10-15', 38],
    [596240, 'Senou Coulibaly', 'Mali', 25, 800, '10-15', 22],
  ],
};

export const returned20 = [
  { id: 413843, name: 'Keven Schlotterbeck', age: 22, nation: 'Germany', from: 'Union Berlin', to: 'Freiburg', eur: 4_000_000 },
  { id: 88721, name: 'Jeffrey Bruma', age: 28, nation: 'Netherlands', from: 'Mainz', to: 'Wolfsburg', eur: 2_500_000 },
] as const;
