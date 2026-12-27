import type { RealLeagueCode, RealMatch, RealStandings } from './types';

export const SUPPORTED_LEAGUES: RealLeagueCode[] = ['eng.1','esp.1','ita.1','ger.1','por.1','fra.1','ned.1'];

export interface HistoricalLeagueSnapshot {
  leagueCode: RealLeagueCode;
  season: number;
  fetchedAt: string;
  source: 'espn-scoreboard';
  months: string[]; // YYYYMM
  matches: RealMatch[];
  standings: RealStandings | null;
}

export interface HistoricalSeasonManifestEntry {
  season: number;
  label: string;
  generatedAt: string;
  leagues: Partial<Record<RealLeagueCode, {
    file: string;
    fetchedAt: string;
    months: string[];
    totalMatches: number;
    finishedMatches: number;
    scheduledMatches: number;
    firstDate?: string;
    lastDate?: string;
    checksum: string;
  }>>;
}

export interface HistoricalManifest {
  schemaVersion: 1;
  kind: 'futebollab-historical-snapshots';
  generatedAt: string;
  source: 'ESPN public scoreboard/standings APIs (already used by project)';
  notes: string[];
  seasons: HistoricalSeasonManifestEntry[];
}

export interface ValidationIssue {
  level: 'error' | 'warning';
  code: string;
  message: string;
  matchId?: string;
}

export interface ValidationResult {
  ok: boolean;
  issues: ValidationIssue[];
  stats: {
    total: number;
    finished: number;
    scheduled: number;
    live: number;
    duplicates: number;
    invalidDates: number;
    invalidScores: number;
    missingTeams: number;
  };
}

function isIsoDate(value: string): boolean {
  const t = Date.parse(value);
  return Number.isFinite(t);
}

export function checksumLite(input: string): string {
  // Non-crypto stable checksum for integrity tracking.
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv1a-${(h >>> 0).toString(16).padStart(8, '0')}`;
}

export function validateMatches(matches: readonly RealMatch[], ctx?: { leagueCode?: RealLeagueCode; season?: number }): ValidationResult {
  const issues: ValidationIssue[] = [];
  const seen = new Set<string>();
  let duplicates = 0, invalidDates = 0, invalidScores = 0, missingTeams = 0, finished = 0, scheduled = 0, live = 0;

  for (const m of matches) {
    if (!m.id) issues.push({ level: 'error', code: 'missing_id', message: 'Jogo sem id.' });
    if (m.id) {
      if (seen.has(m.id)) { duplicates++; issues.push({ level: 'error', code: 'duplicate_id', message: `ID duplicado: ${m.id}`, matchId: m.id }); }
      seen.add(m.id);
    }
    if (!m.date || !isIsoDate(m.date)) { invalidDates++; issues.push({ level: 'error', code: 'invalid_date', message: `Data inválida para jogo ${m.id}`, matchId: m.id }); }
    if (!m.home?.id || !m.away?.id || !m.home?.name || !m.away?.name) { missingTeams++; issues.push({ level: 'error', code: 'missing_team', message: `Equipa em falta no jogo ${m.id}`, matchId: m.id }); }
    if (ctx?.leagueCode && m.leagueCode !== ctx.leagueCode) issues.push({ level: 'error', code: 'league_mismatch', message: `Liga inesperada ${m.leagueCode} em ${ctx.leagueCode}`, matchId: m.id });
    if (ctx?.season && m.season !== ctx.season) issues.push({ level: 'warning', code: 'season_mismatch', message: `Época ${m.season} diferente de ${ctx.season} no jogo ${m.id}`, matchId: m.id });

    if (m.status === 'post') {
      finished++;
      const hs = m.homeScore; const as = m.awayScore;
      if (hs == null || as == null || !Number.isInteger(hs) || !Number.isInteger(as) || hs < 0 || as < 0 || hs > 20 || as > 20) {
        invalidScores++;
        issues.push({ level: 'error', code: 'invalid_score', message: `Resultado inválido no jogo finalizado ${m.id}: ${hs}-${as}`, matchId: m.id });
      }
    } else if (m.status === 'pre') {
      scheduled++;
      if (m.homeScore != null || m.awayScore != null) issues.push({ level: 'warning', code: 'pre_has_score', message: `Jogo agendado com resultado: ${m.id}`, matchId: m.id });
    } else if (m.status === 'in') {
      live++;
    } else {
      issues.push({ level: 'warning', code: 'unknown_status', message: `Estado desconhecido no jogo ${m.id}`, matchId: m.id });
    }
  }

  // chronological sanity
  const dated = matches.filter(m => isIsoDate(m.date)).slice().sort((a,b)=>a.date.localeCompare(b.date));
  for (let i=1;i<dated.length;i++) {
    if (dated[i]!.date < dated[i-1]!.date) {
      issues.push({ level: 'error', code: 'not_sorted', message: 'Lista de jogos não está ordenada cronologicamente.' });
      break;
    }
  }

  return {
    ok: !issues.some(i => i.level === 'error'),
    issues,
    stats: { total: matches.length, finished, scheduled, live, duplicates, invalidDates, invalidScores, missingTeams },
  };
}

export function snapshotChecksum(snapshot: Pick<HistoricalLeagueSnapshot, 'leagueCode'|'season'|'matches'>): string {
  const minimal = snapshot.matches
    .slice()
    .sort((a,b)=>a.id.localeCompare(b.id))
    .map(m => `${m.id}|${m.date}|${m.status}|${m.homeScore ?? ''}|${m.awayScore ?? ''}|${m.home.id}|${m.away.id}`);
  return checksumLite(`${snapshot.leagueCode}|${snapshot.season}|${minimal.join('\n')}`);
}

export function buildSeasonLabel(season: number): string {
  // ESPN European seasons are usually start-year based (2024 => 2024/25)
  return `${season}/${String(season + 1).slice(-2)}`;
}

export function monthKeysForSeason(startYear: number): string[] {
  // Typical European season Aug-May. Kept explicit and configurable by caller.
  const months: string[] = [];
  const push = (y:number,m:number)=>months.push(`${y}${String(m).padStart(2,'0')}`);
  for (let m=8;m<=12;m++) push(startYear,m);
  for (let m=1;m<=5;m++) push(startYear+1,m);
  return months;
}
