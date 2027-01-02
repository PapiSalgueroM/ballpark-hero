import archive from '@/data/italianCareerCalendar.json';
import { openingCalendar } from './clubManagerOpeningCalendar';

// The 2020 manager squads use the short name. Keep Chievo Verona separate.
export const italianCalendar = openingCalendar('italy', archive,
  (year, name) => year === 2020 && name === 'Hellas Verona' ? 'Verona' : name);
