export type Tactic =
  | 'ultra-defensivo'
  | 'defensivo'
  | 'equilibrado'
  | 'ofensivo'
  | 'ultra-ofensivo'
  | 'contra-ataque'
  | 'posse';

export type Formation = '4-3-3' | '4-4-2' | '4-2-3-1' | '3-5-2' | '5-3-2' | '4-1-4-1';
export type Position = 'GR' | 'DEF' | 'MED' | 'AVA';

export interface Player {
  id: string;
  name: string;
  position: Position;
  number: number;
  rating: number;
  pace: number;
  finishing: number;
}

export interface TeamAttributes {
  attack: number;
  defense: number;
  midfield: number;
  speed: number;
  finishing: number;
  organization: number;
  form: number;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  stadium: string;
  attributes: TeamAttributes;
  formation: Formation;
  tactic: Tactic;
  players: Player[];
  createdAt: string;
  updatedAt: string;
}

export type EventType =
  | 'kickoff'
  | 'shot'
  | 'penalty'
  | 'corner'
  | 'foul'
  | 'yellow_card'
  | 'red_card'
  | 'substitution'
  | 'injury'
  | 'half_time'
  | 'added_time'
  | 'full_time';

export interface MatchEvent {
  id: string;
  minute: number;
  addedTime?: number;
  type: EventType;
  teamId: string;
  playerId?: string;
  playerName?: string;
  secondaryPlayerName?: string;
  description: string;
  xG?: number;
  onTarget?: boolean;
  goal?: boolean;
  pitchX?: number;
  pitchY?: number;
}

export interface SideStats {
  goals: number;
  shots: number;
  shotsOnTarget: number;
  corners: number;
  fouls: number;
  yellowCards: number;
  redCards: number;
  penalties: number;
  xG: number;
  possession: number;
  passes: number;
  passesCompleted: number;
}

export interface MatchStats {
  home: SideStats;
  away: SideStats;
}

export interface ManOfTheMatch {
  playerId?: string;
  playerName: string;
  teamId: string;
  rating: number;
}

export interface MatchResult {
  id: string;
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  homePenalties?: number;
  awayPenalties?: number;
  stats: MatchStats;
  events: MatchEvent[];
  manOfTheMatch: ManOfTheMatch;
  attendance: number;
  seed: number;
  playedAt: string;
  competitionId?: string;
  competitionName?: string;
  round?: number;
  stage?: string;
  venue: 'home' | 'neutral';
}

export interface MatchInput {
  home: Team;
  away: Team;
  seed?: number;
  venue?: 'home' | 'neutral';
  competitionId?: string;
  competitionName?: string;
  round?: number;
  stage?: string;
  playedAt?: string;
  id?: string;
}

export const ATTRIBUTE_KEYS = [
  'attack',
  'defense',
  'midfield',
  'speed',
  'finishing',
  'organization',
  'form',
] as const satisfies readonly (keyof TeamAttributes)[];

export const ATTRIBUTE_LABELS: Record<keyof TeamAttributes, string> = {
  attack: 'Ataque',
  defense: 'Defesa',
  midfield: 'Meio-campo',
  speed: 'Velocidade',
  finishing: 'Finalização',
  organization: 'Organização',
  form: 'Forma',
};

export const TACTIC_LABELS: Record<Tactic, string> = {
  'ultra-defensivo': 'Ultra-defensivo',
  defensivo: 'Defensivo',
  equilibrado: 'Equilibrado',
  ofensivo: 'Ofensivo',
  'ultra-ofensivo': 'Ultra-ofensivo',
  'contra-ataque': 'Contra-ataque',
  posse: 'Posse de bola',
};

export const FORMATION_LABELS: Record<Formation, string> = {
  '4-3-3': '4-3-3',
  '4-4-2': '4-4-2',
  '4-2-3-1': '4-2-3-1',
  '3-5-2': '3-5-2',
  '5-3-2': '5-3-2',
  '4-1-4-1': '4-1-4-1',
};

export const POSITION_LABELS: Record<Position, string> = {
  GR: 'Guarda-redes',
  DEF: 'Defesa',
  MED: 'Meio-campo',
  AVA: 'Avançado',
};
