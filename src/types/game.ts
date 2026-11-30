export type PlayerPosition = 'GOL' | 'ZAG' | 'LD' | 'LE' | 'VOL' | 'MC' | 'MEI' | 'ATA';

export type FormationName = '4-3-3' | '4-4-2' | '4-2-3-1' | '3-5-2' | '5-3-2';

export interface CountryInfo {
  code: string;
  name: string;
  flag: string;
  confederation: 'CONMEBOL' | 'UEFA' | 'CONCACAF' | 'CAF' | 'AFC';
  transferWindow: string;
  activeWindowMonths: number[]; // 1..12
}

export interface TableZone {
  from: number;
  to: number;
  label: string;
  color: string;
}

export interface Competition {
  id: string;
  name: string;
  shortName: string;
  country: string;
  state?: string;
  type: 'league' | 'cup' | 'supercup' | 'state' | 'state_cup' | 'continental' | 'playoff';
  tier: number;
  teamsCount: number;
  format: string;
  seasonWindow: string;
  zones?: TableZone[];
}

export interface Club {
  id: string;
  name: string;
  short: string;
  apiQuery: string;
  sportsDbId?: string;
  groupHint?: string;
  country: string;
  city: string;
  state?: string;
  stadium: string;
  stadiumCapacity: number;
  leagueId: string;
  stateLeagueId?: string;
  continentalId?: string;
  colors: [string, string] | [string, string, string];
  budget: number;
  reputation: number;
}

export interface Player {
  id: string;
  clubId: string | null; // null = jogador livre (free agent)
  number: number;
  name: string;
  pos: PlayerPosition;
  nationality: string;
  age: number;
  overall: number;
  potential: number;
  marketValue: number;
  wage: number;
  contractUntil: number;
  fitness: number; // 0..100
  morale: number; // 0..100
  injuredDays: number;
  yellowCards: number;
  suspendedMatches: number;
  seasonGoals: number;
  seasonAssists: number;
  seasonApps: number;
  careerGoals: number;
}

export interface Fixture {
  id: string;
  competitionId: string;
  competitionName: string;
  roundLabel: string;
  dayIndex: number; // chronological season day 1..365
  dateLabel: string;
  homeClubId: string;
  awayClubId: string;
  played: boolean;
  homeGoals: number | null;
  awayGoals: number | null;
  penalties?: { home: number; away: number } | null;
  isKnockout?: boolean;
  leg?: 1 | 2;
  firstLegFixtureId?: string;
  goalEvents?: Array<{
    minute: number;
    clubId: string;
    scorerId?: string;
    scorerName: string;
    assistName?: string;
  }>;
}

export interface StandingRow {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
  form: ('V' | 'E' | 'D')[];
}

export interface CupStageTie {
  id: string;
  competitionId: string;
  stageName: string;
  homeClubId: string;
  awayClubId: string;
  fixtureIds: string[];
  winnerClubId?: string;
}

export interface TransferOffer {
  id: string;
  type: 'incoming_buy' | 'incoming_loan' | 'outgoing_pending';
  playerId: string;
  fromClubId: string;
  toClubId: string;
  fee: number;
  wageOffer: number;
  createdDay: number;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface JobOffer {
  id: string;
  clubId: string;
  budget: number;
  wageOffer: number;
  reason: string;
}

export interface CareerTrophy {
  season: number;
  competitionId: string;
  competitionName: string;
  clubId: string;
  clubName: string;
}

export interface FinanceRecord {
  dayIndex: number;
  dateLabel: string;
  description: string;
  amount: number; // positive = income, negative = expense
  category: 'bilheteria' | 'premiacao' | 'salarios' | 'transferencia' | 'patrocinio';
}

export interface CareerSave {
  id: string;
  clubId: string;
  clubName: string;
  managerName: string;
  season: number;
  currentDay: number;
  formation: FormationName;
  budget: number;
  lineup: string[]; // up to 11 starter player IDs
  bench: string[]; // up to 7 bench player IDs
  captainId: string | null;
  penaltyTakerId: string | null;
  freeKickTakerId: string | null;
  cornerTakerId: string | null;
  players: Player[];
  fixtures: Fixture[];
  standings: Record<string, StandingRow[]>; // keyed by competitionId
  cupTies: CupStageTie[];
  offers: TransferOffer[];
  jobOffers: JobOffer[];
  trophies: CareerTrophy[];
  finances: FinanceRecord[];
  clubLeagueOverrides?: Record<string, string>;
  seasonSummaryNote?: string;
  seasonFinished: boolean;
  updatedAt: string;
}

export interface GameSettings {
  currency: 'BRL' | 'EUR' | 'USD';
  matchDurationMin: 2 | 3 | 4 | 5;
  soundEnabled: boolean;
  autoSyncAssets: boolean;
}

export type MainView =
  | 'menu'
  | 'club-select'
  | 'competitions'
  | 'load-careers'
  | 'database'
  | 'settings'
  | 'career';

export type CareerTab =
  | 'home'
  | 'squad'
  | 'market'
  | 'table'
  | 'calendar'
  | 'cups'
  | 'stats'
  | 'finances';
