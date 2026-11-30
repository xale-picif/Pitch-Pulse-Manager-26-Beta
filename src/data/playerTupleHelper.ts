import { Player, PlayerPosition } from '../types/game';

export type PlayerTuple = [string, string | null, number, string, PlayerPosition, string, number, number, number, number, number];

export function expandPlayerTuples(rows: PlayerTuple[]): Player[] {
  return rows.map(([id, clubId, number, name, pos, nationality, age, overall, potential, marketValue, wage]) => ({
    id,
    clubId,
    number,
    name,
    pos,
    nationality,
    age,
    overall,
    potential,
    marketValue,
    wage,
    contractUntil: 2028 + (age < 24 ? 2 : 0),
    fitness: 95,
    morale: 80,
    injuredDays: 0,
    yellowCards: 0,
    suspendedMatches: 0,
    seasonGoals: 0,
    seasonAssists: 0,
    seasonApps: 0,
    careerGoals: 0
  }));
}
