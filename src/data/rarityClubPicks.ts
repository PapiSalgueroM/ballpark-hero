// Public club answers submitted before 2026-12-20 00:00 UTC. Keep the top
// three places (including ties) with at least ten picks on seven distinct
// UTC dates. Each name was matched to the corresponding club in
// player_market_values, including split seasons. Ranks combine both modes.
// This dated snapshot keeps a new submission from changing today's scoring.
// It can only reorder eligible players, never add a name or a market value.
export const rarityClubPicks: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  'club-ac-milan': { 'Paolo Maldini': 1, 'Zlatan Ibrahimović': 2, 'Kaká': 3 },
  'club-arsenal': { 'Thierry Henry': 1, 'Bukayo Saka': 2, 'Mikel Arteta': 3 },
  'club-atletico': { 'Antoine Griezmann': 1, 'Julián Alvarez': 2, 'Thibaut Courtois': 3 },
  'club-barcelona': { 'Lionel Messi': 1, 'Lamine Yamal': 2, 'Bojan Krkic': 3 },
  'club-chelsea': { 'Cole Palmer': 1, 'Didier Drogba': 2, 'Eden Hazard': 3 },
  'club-dortmund': { 'Marco Reus': 1, 'Jude Bellingham': 2, 'Robert Lewandowski': 3 },
  'club-inter': { 'Lautaro Martínez': 1, 'Zlatan Ibrahimović': 2 },
  'club-liverpool': { 'Mohamed Salah': 1, 'Virgil van Dijk': 2 },
  'club-man-city': { 'Erling Haaland': 1, 'Micah Richards': 2, 'Mario Balotelli': 3 },
  'club-man-united': { 'Cristiano Ronaldo': 1, 'Bruno Fernandes': 2 },
  'club-psg': { 'Kylian Mbappé': 1, 'David Beckham': 2, 'Julian Draxler': 3 },
  'club-real-madrid': { 'Cristiano Ronaldo': 1, 'Kylian Mbappé': 2, 'Mariano Díaz': 3 },
  'club-tottenham': { 'Harry Kane': 1, 'Heung-Min Son': 2, 'Gareth Bale': 3, 'Luka Modrić': 3 },
};
