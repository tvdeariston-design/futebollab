import { getCachedLeague, getCachedSnapshot, setCachedLeague, setCachedSnapshot } from './cache';
import type {
  RealDataSet,
  RealLeague,
  RealLeagueCode,
  RealMatch,
  RealMatchState,
  RealMatchStats,
  RealSnapshot,
  RealStandingRow,
  RealStandings,
  RealTeam,
} from './types';

export const REAL_LEAGUES: readonly RealLeague[] = [
  { code: 'eng.1', name: 'English Premier League', country: 'Inglaterra', shortName: 'Premier League' },
  { code: 'esp.1', name: 'Spanish LALIGA', country: 'Espanha', shortName: 'La Liga' },
  { code: 'ita.1', name: 'Italian Serie A', country: 'Itália', shortName: 'Serie A' },
  { code: 'ger.1', name: 'German Bundesliga', country: 'Alemanha', shortName: 'Bundesliga' },
  { code: 'por.1', name: 'Portuguese Primeira Liga', country: 'Portugal', shortName: 'Primeira Liga' },
  { code: 'fra.1', name: 'French Ligue 1', country: 'França', shortName: 'Ligue 1' },
  { code: 'ned.1', name: 'Dutch Eredivisie', country: 'Países Baixos', shortName: 'Eredivisie' },
];

export const ESPN_SCOREBOARD = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
export const ESPN_STANDINGS = 'https://site.api.espn.com/apis/v2/sports/soccer';
export const SNAPSHOT_URL = './data/snapshot.json';

type AnyRecord = Record<string, unknown>;

function record(value: unknown): AnyRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as AnyRecord) : {};
}

function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function numberValue(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}

function parseTeam(raw: unknown): RealTeam | null {
  const source = record(record(raw).team ?? raw);
  const id = stringValue(source.id);
  const name = stringValue(source.displayName) ?? stringValue(source.name);
  if (!id || !name) return null;
  const logos = array(source.logos);
  return {
    id,
    name,
    shortName: stringValue(source.shortDisplayName) ?? stringValue(source.abbreviation) ?? name.slice(0, 3).toUpperCase(),
    abbreviation: stringValue(source.abbreviation) ?? name.slice(0, 3).toUpperCase(),
    logo: stringValue(record(logos[0]).href) ?? stringValue(source.logo),
    color: stringValue(source.color) ? `#${stringValue(source.color)!.replace(/^#/, '')}` : undefined,
  };
}

function parseForm(raw: unknown): string | undefined {
  const form = stringValue(raw);
  if (!form) return undefined;
  const cleaned = form.toUpperCase().replace(/[^WDL]/g, '');
  return cleaned.length > 0 ? cleaned.slice(-5) : undefined;
}

function parseRecord(raw: unknown): string | undefined {
  const records = array(record(raw).records);
  for (const entry of records) {
    const item = record(entry);
    if (item.type === 'total') return stringValue(item.summary);
  }
  return stringValue(records[0] ? record(records[0]).summary : undefined);
}

export function parseScoreboard(json: unknown, leagueCode: RealLeagueCode): { matches: RealMatch[]; season: number } {
  const root = record(json);
  const leagues = array(root.leagues);
  const league = record(leagues[0]);
  const leagueName = stringValue(league.name) ?? REAL_LEAGUES.find((item) => item.code === leagueCode)?.name ?? leagueCode;
  const season = numberValue(record(league.season).year) ?? new Date().getFullYear();
  const byId = new Map<string, RealMatch>();

  for (const rawEvent of array(root.events)) {
    const event = record(rawEvent);
    const id = stringValue(event.id);
    const date = stringValue(event.date);
    const competition = record(array(event.competitions)[0]);
    const competitors = array(competition.competitors);
    const homeRaw = competitors.find((item) => record(item).homeAway === 'home');
    const awayRaw = competitors.find((item) => record(item).homeAway === 'away');
    const homeTeam = parseTeam(homeRaw);
    const awayTeam = parseTeam(awayRaw);
    if (!id || !date || !homeTeam || !awayTeam) continue;

    const statusType = record(record(event.status).type);
    const state = stringValue(statusType.state);
    const status: RealMatchState = state === 'in' ? 'in' : state === 'post' ? 'post' : 'pre';
    const home = record(homeRaw);
    const away = record(awayRaw);
    const homeScore = numberValue(home.score);
    const awayScore = numberValue(away.score);

    const candidate: RealMatch = {
      id,
      leagueCode,
      leagueName,
      season: numberValue(record(event.season).year) ?? season,
      date,
      status,
      statusDetail: stringValue(statusType.shortDetail) ?? stringValue(statusType.description) ?? '—',
      clock: stringValue(record(event.status).displayClock),
      home: homeTeam,
      away: awayTeam,
      homeScore: status === 'pre' ? undefined : homeScore,
      awayScore: status === 'pre' ? undefined : awayScore,
      homeForm: parseForm(home.form),
      awayForm: parseForm(away.form),
      homeRecord: parseRecord(home),
      awayRecord: parseRecord(away),
      venue: stringValue(record(competition.venue).fullName),
    };
    const existing = byId.get(id);
    const statusRank: Record<RealMatchState, number> = { pre: 0, in: 1, post: 2 };
    if (!existing || statusRank[status] >= statusRank[existing.status]) byId.set(id, candidate);
  }

  const matches = [...byId.values()].sort((a, b) => a.date.localeCompare(b.date));
  return { matches, season };
}

export function parseStandings(json: unknown, leagueCode: RealLeagueCode, fetchedAt = new Date().toISOString()): RealStandings | null {
  const root = record(json);
  const children = array(root.children);
  const entries = array(record(children[0]).standings && record(record(children[0]).standings).entries);
  const rows: RealStandingRow[] = [];

  for (const rawEntry of entries) {
    const entry = record(rawEntry);
    const team = parseTeam(entry.team);
    if (!team) continue;
    const stats: Record<string, number> = {};
    for (const rawStat of array(entry.stats)) {
      const stat = record(rawStat);
      const name = stringValue(stat.name);
      const value = numberValue(stat.displayValue);
      if (name && value !== undefined) stats[name] = value;
    }
    const played = stats.gamesPlayed;
    if (played === undefined) continue;
    rows.push({
      teamId: team.id,
      teamName: team.name,
      teamShortName: team.shortName,
      crest: team.logo,
      rank: stats.rank ?? rows.length + 1,
      played,
      wins: stats.wins ?? 0,
      draws: stats.ties ?? 0,
      losses: stats.losses ?? 0,
      goalsFor: stats.pointsFor ?? 0,
      goalsAgainst: stats.pointsAgainst ?? 0,
      points: stats.points ?? 0,
    });
  }

  if (rows.length === 0) return null;
  rows.sort((a, b) => a.rank - b.rank);
  return {
    leagueCode,
    season: numberValue(record(root.season).year) ?? new Date().getFullYear(),
    fetchedAt,
    rows,
  };
}

function parseStatPair(home: number, away: number): [number, number] | undefined {
  if (!Number.isFinite(home) || !Number.isFinite(away)) return undefined;
  return [home, away];
}

export function parseSummaryStats(json: unknown): RealMatchStats | undefined {
  const teams = array(record(record(json).boxscore).teams);
  if (teams.length < 2) return undefined;
  const read = (side: unknown): Record<string, number> => {
    const result: Record<string, number> = {};
    for (const raw of array(record(side).statistics)) {
      const stat = record(raw);
      const label = stringValue(stat.label)?.toLowerCase();
      const value = numberValue(stat.displayValue);
      if (label && value !== undefined) result[label] = value;
    }
    return result;
  };
  const h = read(teams[0]);
  const a = read(teams[1]);
  const pair = (key: string): [number, number] | undefined => {
    if (h[key] === undefined || a[key] === undefined) return undefined;
    return parseStatPair(h[key]!, a[key]!);
  };
  const stats: RealMatchStats = {
    possession: pair('possession'),
    shots: pair('shots'),
    shotsOnTarget: pair('on goal'),
    corners: pair('corner kicks'),
    fouls: pair('fouls'),
    yellowCards: pair('yellow cards'),
    redCards: pair('red cards'),
  };
  return Object.values(stats).some(Boolean) ? stats : undefined;
}

function fetchWithTimeout(url: string, fetchImpl: typeof fetch, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetchImpl(url, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

async function fetchJson(url: string, fetchImpl: typeof fetch, timeoutMs: number): Promise<unknown> {
  const response = await fetchWithTimeout(url, fetchImpl, timeoutMs);
  if (!response.ok) throw new Error(`ESPN HTTP ${response.status}`);
  return response.json();
}

function monthKeys(reference: Date): string[] {
  const keys: string[] = [];
  for (const offset of [-1, 0, 1]) {
    const date = new Date(Date.UTC(reference.getUTCFullYear(), reference.getUTCMonth() + offset, 1));
    keys.push(`${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  return keys;
}

export interface LoadRealDataOptions {
  fetchImpl?: typeof fetch;
  now?: Date;
  timeoutMs?: number;
  cacheTtlMs?: number;
  snapshotUrl?: string;
  useCache?: boolean;
  months?: string[]; // optional YYYYMM keys for historical collection
}

export function monthKeysForRange(start: Date, end: Date): string[] {
  const keys: string[] = [];
  const cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
  while (cur <= last) {
    keys.push(`${cur.getUTCFullYear()}${String(cur.getUTCMonth() + 1).padStart(2, '0')}`);
    cur.setUTCMonth(cur.getUTCMonth() + 1);
  }
  return keys;
}

export async function fetchEspnLeague(leagueCode: RealLeagueCode, options: LoadRealDataOptions = {}): Promise<RealDataSet> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 7000;
  const now = options.now ?? new Date();
  const months = options.months ?? monthKeys(now);
  const boards = await Promise.all(
    months.map((month) => fetchJson(`${ESPN_SCOREBOARD}/${leagueCode}/scoreboard?dates=${month}&limit=200`, fetchImpl, timeoutMs)),
  );
  const firstLeagues = (record(boards[0]).leagues ?? []) as unknown[];
  const scoreboardJson = {
    leagues: firstLeagues,
    events: boards.flatMap((board) => array(record(board).events)),
  };
  let standingsJson: unknown = null;
  const parsed = parseScoreboard(scoreboardJson, leagueCode);
  try {
    standingsJson = await fetchJson(`${ESPN_STANDINGS}/${leagueCode}/standings?season=${parsed.season}`, fetchImpl, timeoutMs);
  } catch {
    standingsJson = null;
  }
  const fetchedAt = new Date().toISOString();
  const standings = standingsJson ? parseStandings(standingsJson, leagueCode, fetchedAt) : null;
  for (const match of parsed.matches) {
    match.homeForm = match.homeForm ?? deriveTeamForm(parsed.matches, match.home.id);
    match.awayForm = match.awayForm ?? deriveTeamForm(parsed.matches, match.away.id);
  }
  const data: RealDataSet = { leagueCode, fetchedAt, source: 'live', matches: parsed.matches, standings };
  if (options.useCache !== false) {
    await setCachedLeague({
      key: `league:${leagueCode}`,
      leagueCode,
      fetchedAt,
      matches: data.matches,
      standings: data.standings,
    }).catch(() => undefined);
  }
  return data;
}

export async function fetchSnapshot(options: LoadRealDataOptions = {}): Promise<RealSnapshot | null> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const url = options.snapshotUrl ?? SNAPSHOT_URL;
  try {
    const json = await fetchJson(url, fetchImpl, options.timeoutMs ?? 6000);
    const root = record(json);
    if (!root.generatedAt || !record(root.leagues)) return null;
    return json as RealSnapshot;
  } catch {
    return getCachedSnapshot().catch(() => null);
  }
}

export async function loadRealData(leagueCode: RealLeagueCode, options: LoadRealDataOptions = {}): Promise<RealDataSet> {
  const now = options.now ?? new Date();
  const ttl = options.cacheTtlMs ?? 15 * 60 * 1000;
  try {
    return await fetchEspnLeague(leagueCode, options);
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : 'erro desconhecido';
    const cached = options.useCache === false ? undefined : await getCachedLeague(leagueCode).catch(() => undefined);
    if (cached && now.getTime() - Date.parse(cached.fetchedAt) < ttl) {
      return {
        leagueCode,
        fetchedAt: cached.fetchedAt,
        source: 'cache',
        matches: cached.matches,
        standings: cached.standings,
        warning: `A API em direto não respondeu (${reason}); a mostrar dados em cache.`,
      };
    }
    const snapshot = await fetchSnapshot(options);
    const fromSnapshot = snapshot?.leagues[leagueCode];
    if (fromSnapshot) {
      await setCachedSnapshot(snapshot!).catch(() => undefined);
      return {
        leagueCode,
        fetchedAt: fromSnapshot.fetchedAt,
        source: 'snapshot',
        matches: fromSnapshot.matches,
        standings: fromSnapshot.standings,
        warning: `A API em direto não respondeu (${reason}); a mostrar snapshot real de ${new Date(fromSnapshot.fetchedAt).toLocaleString('pt-PT')}.`,
      };
    }
    if (cached) {
      return {
        leagueCode,
        fetchedAt: cached.fetchedAt,
        source: 'cache',
        matches: cached.matches,
        standings: cached.standings,
        warning: `A API em direto não respondeu (${reason}); a mostrar dados em cache desatualizados.`,
      };
    }
    return {
      leagueCode,
      fetchedAt: new Date().toISOString(),
      source: 'cache',
      matches: [],
      standings: null,
      warning: `Sem dados disponíveis (${reason}). Verifica a ligação ou o snapshot local.`,
    };
  }
}

export function deriveTeamForm(matches: readonly RealMatch[], teamId: string, limit = 5): string | undefined {
  const results: string[] = [];
  const finished = matches
    .filter((match) => match.status === 'post' && match.homeScore !== undefined && match.awayScore !== undefined)
    .sort((a, b) => b.date.localeCompare(a.date));
  for (const match of finished) {
    if (match.home.id !== teamId && match.away.id !== teamId) continue;
    const isHome = match.home.id === teamId;
    const scored = isHome ? match.homeScore! : match.awayScore!;
    const conceded = isHome ? match.awayScore! : match.homeScore!;
    results.push(scored > conceded ? 'W' : scored === conceded ? 'D' : 'L');
    if (results.length >= limit) break;
  }
  return results.length > 0 ? results.reverse().join('') : undefined;
}

export async function fetchMatchStatistics(
  eventId: string,
  leagueCode: RealLeagueCode,
  options: LoadRealDataOptions = {},
): Promise<RealMatchStats | undefined> {
  try {
    const json = await fetchJson(
      `${ESPN_SCOREBOARD}/${leagueCode}/summary?event=${encodeURIComponent(eventId)}`,
      options.fetchImpl ?? fetch,
      options.timeoutMs ?? 6000,
    );
    return parseSummaryStats(json);
  } catch {
    return undefined;
  }
}
