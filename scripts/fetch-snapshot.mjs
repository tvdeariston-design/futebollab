import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const CODES = ['eng.1', 'esp.1', 'ita.1', 'ger.1', 'por.1', 'fra.1', 'ned.1'];
const BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const STANDINGS = 'https://site.api.espn.com/apis/v2/sports/soccer';

const now = new Date();
const months = [-1, 0, 1].map((offset) => {
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
  return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
});

async function getJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status} em ${url}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function rec(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {};
}
function arr(value) {
  return Array.isArray(value) ? value : [];
}
function str(value) {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}
function num(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function team(raw) {
  const source = rec(rec(raw).team ?? raw);
  const id = str(source.id);
  const name = str(source.displayName) ?? str(source.name);
  if (!id || !name) return null;
  const logos = arr(source.logos);
  const color = str(source.color);
  return {
    id,
    name,
    shortName: str(source.shortDisplayName) ?? str(source.abbreviation) ?? name.slice(0, 3).toUpperCase(),
    abbreviation: str(source.abbreviation) ?? name.slice(0, 3).toUpperCase(),
    logo: str(rec(logos[0]).href),
    color: color ? `#${color.replace(/^#/, '')}` : undefined,
  };
}

function form(raw) {
  const value = str(raw);
  if (!value) return undefined;
  const cleaned = value.toUpperCase().replace(/[^WDL]/g, '');
  return cleaned.length > 0 ? cleaned.slice(-5) : undefined;
}

function recordSummary(raw) {
  for (const entry of arr(rec(raw).records)) {
    if (rec(entry).type === 'total') return str(rec(entry).summary);
  }
  return undefined;
}

function parseScoreboard(json, code) {
  const root = rec(json);
  const league = rec(arr(root.leagues)[0]);
  const leagueName = str(league.name) ?? code;
  const season = num(rec(league.season).year) ?? now.getUTCFullYear();
  const matches = [];
  const seen = new Set();

  for (const rawEvent of arr(root.events)) {
    const event = rec(rawEvent);
    const id = str(event.id);
    const date = str(event.date);
    const competition = rec(arr(event.competitions)[0]);
    const competitors = arr(competition.competitors);
    const homeRaw = competitors.find((item) => rec(item).homeAway === 'home');
    const awayRaw = competitors.find((item) => rec(item).homeAway === 'away');
    const homeTeam = team(homeRaw);
    const awayTeam = team(awayRaw);
    if (!id || !date || !homeTeam || !awayTeam || seen.has(id)) continue;
    seen.add(id);

    const statusType = rec(rec(event.status).type);
    const state = str(statusType.state);
    const status = state === 'in' ? 'in' : state === 'post' ? 'post' : 'pre';
    const home = rec(homeRaw);
    const away = rec(awayRaw);
    matches.push({
      id,
      leagueCode: code,
      leagueName,
      season: num(rec(event.season).year) ?? season,
      date,
      status,
      statusDetail: str(statusType.shortDetail) ?? str(statusType.description) ?? '—',
      clock: str(rec(event.status).displayClock),
      home: homeTeam,
      away: awayTeam,
      homeScore: status === 'pre' ? undefined : num(home.score),
      awayScore: status === 'pre' ? undefined : num(away.score),
      homeForm: form(home.form),
      awayForm: form(away.form),
      homeRecord: recordSummary(home),
      awayRecord: recordSummary(away),
      venue: str(rec(competition.venue).fullName),
    });
  }
  return { matches, season };
}

function parseStandings(json, code, fetchedAt) {
  const root = rec(json);
  const children = arr(root.children);
  const entries = arr(rec(rec(children[0]).standings).entries);
  const rows = [];
  for (const rawEntry of entries) {
    const entry = rec(rawEntry);
    const t = team(entry.team);
    if (!t) continue;
    const stats = {};
    for (const rawStat of arr(entry.stats)) {
      const stat = rec(rawStat);
      const name = str(stat.name);
      const value = num(stat.displayValue);
      if (name && value !== undefined) stats[name] = value;
    }
    if (stats.gamesPlayed === undefined) continue;
    rows.push({
      teamId: t.id,
      rank: stats.rank ?? rows.length + 1,
      played: stats.gamesPlayed,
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
  return { leagueCode: code, season: num(rec(root.season).year) ?? now.getUTCFullYear(), fetchedAt, rows };
}

function deriveForm(matches, teamId, limit = 5) {
  const results = [];
  for (const match of [...matches]
    .filter((m) => m.status === 'post' && m.homeScore !== undefined && m.awayScore !== undefined)
    .sort((a, b) => b.date.localeCompare(a.date))) {
    if (match.home.id !== teamId && match.away.id !== teamId) continue;
    const isHome = match.home.id === teamId;
    const scored = isHome ? match.homeScore : match.awayScore;
    const conceded = isHome ? match.awayScore : match.homeScore;
    results.push(scored > conceded ? 'W' : scored === conceded ? 'D' : 'L');
    if (results.length >= limit) break;
  }
  return results.length > 0 ? results.reverse().join('') : undefined;
}

const leagues = {};
for (const code of CODES) {
  try {
    const rawBoards = await Promise.all(
      months.map((month) => getJson(`${BASE}/${code}/scoreboard?dates=${month}&limit=200`)),
    );
    const merged = { leagues: rawBoards[0]?.leagues ?? [], events: rawBoards.flatMap((board) => arr(board.events)) };
    const parsed = parseScoreboard(merged, code);
    const fetchedAt = new Date().toISOString();
    let standings = null;
    try {
      standings = parseStandings(await getJson(`${STANDINGS}/${code}/standings?season=${parsed.season}`), code, fetchedAt);
    } catch (error) {
      console.warn(`standings ${code}: ${error.message}`);
    }
    for (const match of parsed.matches) {
      match.homeForm = match.homeForm ?? deriveForm(parsed.matches, match.home.id);
      match.awayForm = match.awayForm ?? deriveForm(parsed.matches, match.away.id);
    }
    leagues[code] = { fetchedAt, matches: parsed.matches, standings };
    console.log(`${code}: ${parsed.matches.length} jogos, ${standings?.rows.length ?? 0} classificados`);
  } catch (error) {
    console.warn(`${code}: ${error.message}`);
  }
}

const snapshot = { generatedAt: new Date().toISOString(), source: 'ESPN public scoreboard API', leagues };
const outPath = resolve(process.cwd(), 'public/data/snapshot.json');
mkdirSync(resolve(process.cwd(), 'public/data'), { recursive: true });
writeFileSync(outPath, JSON.stringify(snapshot));
console.log(`snapshot escrito: ${outPath} (${(JSON.stringify(snapshot).length / 1024).toFixed(1)} KB)`);
