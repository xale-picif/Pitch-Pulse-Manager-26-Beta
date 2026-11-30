import { Player } from '../types/game';
import { CLUBS } from './clubs';
import { COMPETITIONS } from './competitions';
import { expandPlayerTuples } from './playerTupleHelper';
import { CURATED_REAL_PLAYER_TUPLES } from './playersCuratedReal';
import { BRAZIL_REAL_PLAYER_TUPLES } from './playersBrazilReal';
import { EUROPE_REAL_PLAYER_TUPLES } from './playersEuropeReal';
import { AMERICAS_REAL_PLAYER_TUPLES } from './playersAmericasReal';
import { generateDeterministicLowerDivisionSquad } from '../engine/squadGenerator';

const REAL_PLAYERS: Player[] = expandPlayerTuples([
  ...CURATED_REAL_PLAYER_TUPLES,
  ...BRAZIL_REAL_PLAYER_TUPLES,
  ...EUROPE_REAL_PLAYER_TUPLES,
  ...AMERICAS_REAL_PLAYER_TUPLES
]);

const LOWER_DIVISION_LEAGUES = new Set(
  COMPETITIONS.filter((comp) => comp.type === 'league' && (comp.tier ?? 1) > 2).map((comp) => comp.id)
);

const usedSignatures = new Set<string>();
for (const p of REAL_PLAYERS) {
  if (p.clubId) {
    usedSignatures.add(`${p.name.toLowerCase()}::${p.nationality}::${p.age}`);
  }
}

const LOWER_DIVISION_PLAYERS: Player[] = [];
for (const club of CLUBS) {
  if (LOWER_DIVISION_LEAGUES.has(club.leagueId)) {
    LOWER_DIVISION_PLAYERS.push(...generateDeterministicLowerDivisionSquad(club, usedSignatures));
  }
}

// Base unificada 2026: elencos reais nas 1ª e 2ª divisões + elencos fictícios determinísticos nas divisões inferiores
export const INITIAL_PLAYERS: Player[] = [...REAL_PLAYERS, ...LOWER_DIVISION_PLAYERS];
