// The announced round, checked against the completed opening round.
// https://prensahistorica.mcu.es/es/catalogo_imagenes/grupo.do?path=964378#page=6
// https://www.bdfutbol.com/t/t1950-51.html
// https://www.lefigaro.fr/sports/football/liga/calendrier-resultats/1950-1951
export const SPAIN_1950_OPENING = {
  date: '1950-09-10',
  fixtures: [
    { home: 'CD Alcoyano', away: 'Real Santander' },
    { home: 'Atlético de Bilbao', away: 'Atlético de Madrid' },
    { home: 'CF Barcelona', away: 'Real Sociedad' },
    { home: 'Deportivo de La Coruña', away: 'Real Valladolid Deportivo' },
    { home: 'UD Lérida', away: 'Celta de Vigo' },
    { home: 'Real Madrid', away: 'RCD Español' },
    { home: 'Sevilla FC', away: 'Real Murcia' },
    { home: 'Valencia CF', away: 'CD Málaga' },
  ],
} as const;
