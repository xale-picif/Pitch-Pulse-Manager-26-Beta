import { Club } from '../types/game';
import { BRAZIL_CLUBS } from './clubsBrazil';
import { EUROPE_CLUBS } from './clubsEurope';
import { AMERICAS_CLUBS } from './clubsAmericas';

export const CLUBS: Club[] = [
  ...BRAZIL_CLUBS,
  ...EUROPE_CLUBS,
  ...AMERICAS_CLUBS
];
