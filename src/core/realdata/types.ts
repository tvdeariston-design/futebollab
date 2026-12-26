export type RealLeagueCode =
  | 'eng.1'
  | 'esp.1'
  | 'ita.1'
  | 'ger.1'
  | 'por.1'
  | 'fra.1'
  | 'ned.1';

export interface RealLeague {
  code: RealLeagueCode;
  name: string;
  country: string;
  shortName: string;
}

export interface RealTeam {
  id: string;
  name: string;
  shortName: string;
  abbreviation: string;
  logo?: string;
  color?: string;
}

export type RealMatchState = 'pre' | 'in' | 'post';

export interface RealMatchStats {
  possession?: [number, number];
  shots?: [number, number];
  shotsOnTarget?: [number, number];
  corners?: [number, number];
  fouls?: [number, number];
  yellowCards?: [number, number];
  redCards?: [number, number];
}

export interface RealMatch {
  id: string;
  leagueCode: RealLeagueCode;
  leagueName: string;
  season: number;
  date: string;
  status: RealMatchState;
  statusDetail: string;
  clock?: string;
  home: RealTeam;
  away: RealTeam;
  homeScore?: number;
  awayScore?: number;
  homeForm?: string;
  awayForm?: string;
  homeRecord?: string;
  awayRecord?: string;
  venue?: string;
  statistics?: RealMatchStats;
}

export interface RealStandingRow {
  teamId: string;
  teamName: string;
  teamShortName: string;
  crest?: string;
  rank: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  form?: string;
}

export interface RealStandings {
  leagueCode: RealLeagueCode;
  season: number;
  fetchedAt: string;
  rows: RealStandingRow[];
}

export type RealDataSource = 'live' | 'snapshot' | 'cache';

export interface RealDataSet {
  leagueCode: RealLeagueCode;
  fetchedAt: string;
  source: RealDataSource;
  matches: RealMatch[];
  standings: RealStandings | null;
  warning?: string;
}

export interface RealSnapshot {
  generatedAt: string;
  source: string;
  leagues: Partial<Record<RealLeagueCode, {
    fetchedAt: string;
    matches: RealMatch[];
    standings: RealStandings | null;
  }>>;
}
