export type MarketId =
  | '1X2_H'
  | '1X2_D'
  | '1X2_A'
  | 'DC_1X'
  | 'DC_X2'
  | 'DC_12'
  | 'OU_1.5_OVER'
  | 'OU_1.5_UNDER'
  | 'OU_2.5_OVER'
  | 'OU_2.5_UNDER'
  | 'OU_3.5_OVER'
  | 'OU_3.5_UNDER'
  | 'BTTS_YES'
  | 'BTTS_NO'
  | 'EXACT_OTHER';

export type MarketCategory = 'resultado' | 'dupla' | 'golos' | 'amambas' | 'exato';

export interface MarketDefinition {
  id: MarketId | `EXACT_${number}_${number}`;
  category: MarketCategory;
  group: string;
  label: string;
}

export interface MarketProbability {
  id: string;
  category: MarketCategory;
  group: string;
  label: string;
  probability: number;
  odd: number;
}

export interface TeamStrength {
  attack: number;
  defense: number;
  formFactor: number;
  played: number;
  goalsFor: number;
  goalsAgainst: number;
  form?: string;
}

export interface ModelExplanation {
  leagueAverageGoals: number;
  lambdaHome: number;
  lambdaAway: number;
  homeAdvantage: number;
  rho: number;
  homeAttack: number;
  homeDefense: number;
  awayAttack: number;
  awayDefense: number;
  homeFormFactor: number;
  awayFormFactor: number;
  factors: string[];
  warnings: string[];
}

export interface DataQuality {
  level: 'alta' | 'média' | 'baixa';
  score: number;
  factors: string[];
  missing: string[];
}

export interface MatchAnalysis {
  matrix: number[][];
  otherProbability: number;
  markets: MarketProbability[];
  explanation: ModelExplanation;
  quality: DataQuality;
  generatedAt: string;
}
