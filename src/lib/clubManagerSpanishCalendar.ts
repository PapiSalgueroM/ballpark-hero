import archive from '@/data/spanishCareerCalendar.json';
import { openingCalendar } from './clubManagerOpeningCalendar';

const names: Record<string, string> = {
  Alaves: 'Alavés', 'Athletic Bilbao': 'Athletic Club', 'Atletico Madrid': 'Atlético Madrid',
  Deportivo: 'Deportivo La Coruña', Hercules: 'Hércules', Malaga: 'Málaga',
  'Real Valladolid': 'Valladolid', 'Real Zaragoza': 'Zaragoza',
};

export const spanishCalendar = openingCalendar('spain', archive, (_, name) => names[name] ?? name);
export const {
  pairs: spanishManagerPairs, coverage: spanishManagerCoverage, games: spanishManagerGames, field: spanishWorldField,
} = spanishCalendar;
