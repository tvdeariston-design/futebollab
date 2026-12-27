import type { RealMatch, RealStandings, RealStandingRow } from '../realdata/types';

export interface SplitStats {
  sample: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  cleanSheets: number;
  failedToScore: number;
  btts: number;
  over15: number; over25: number; over35: number; over45: number;
  under15: number; under25: number; under35: number; under45: number;
  points: number;
}
export interface RecentMatch {
  date: string;
  opponent: string;
  venue: 'home' | 'away';
  gf: number;
  ga: number;
  result: 'V' | 'E' | 'D';
  competition: string;
}
export interface TeamAnalysis {
  teamId: string;
  teamName: string;
  overall: SplitStats;
  home: SplitStats;
  away: SplitStats;
  last5: SplitStats;
  last10: SplitStats;
  last15: SplitStats;
  recentMatches: RecentMatch[];
  mostCommonScores: Array<{ score: string; count: number }>;
  goalTrend: Array<{ label: string; gf: number; ga: number }>;
}

function empty(): SplitStats {
  return { sample:0,wins:0,draws:0,losses:0,goalsFor:0,goalsAgainst:0,cleanSheets:0,failedToScore:0,btts:0,over15:0,over25:0,over35:0,over45:0,under15:0,under25:0,under35:0,under45:0,points:0 };
}
function push(s: SplitStats, gf: number, ga: number) {
  s.sample++; s.goalsFor+=gf; s.goalsAgainst+=ga;
  if (gf>ga) { s.wins++; s.points+=3; } else if (gf===ga) { s.draws++; s.points+=1; } else { s.losses++; }
  if (ga===0) s.cleanSheets++; if (gf===0) s.failedToScore++;
  if (gf>0 && ga>0) s.btts++;
  const t=gf+ga;
  if (t>1.5) s.over15++; else s.under15++;
  if (t>2.5) s.over25++; else s.under25++;
  if (t>3.5) s.over35++; else s.under35++;
  if (t>4.5) s.over45++; else s.under45++;
}
export function pct(n: number, d: number) { return d <= 0 ? null : (n/d)*100; }
export function avg(n: number, d: number) { return d <= 0 ? null : n/d; }
export function fmtPct(v: number | null, digits=0) { return v == null ? '—' : `${v.toFixed(digits)}%`; }
export function fmtAvg(v: number | null, digits=2) { return v == null ? '—' : v.toFixed(digits); }

export function buildTeamAnalysis(teamId: string, teamName: string, matches: readonly RealMatch[]): TeamAnalysis {
  const played = matches
    .filter(m => m.status === 'post' && m.homeScore !== undefined && m.awayScore !== undefined && (m.home.id===teamId || m.away.id===teamId))
    .slice().sort((a,b)=>b.date.localeCompare(a.date));
  const overall=empty(), home=empty(), away=empty(), last5=empty(), last10=empty(), last15=empty();
  const recentMatches: RecentMatch[] = [];
  const scoreCounts = new Map<string, number>();
  played.forEach((m, idx) => {
    const isHome = m.home.id === teamId;
    const gf = isHome ? m.homeScore! : m.awayScore!;
    const ga = isHome ? m.awayScore! : m.homeScore!;
    push(overall,gf,ga);
    push(isHome?home:away,gf,ga);
    if (idx<5) push(last5,gf,ga);
    if (idx<10) push(last10,gf,ga);
    if (idx<15) push(last15,gf,ga);
    const actual = `${gf}-${ga}`;
    scoreCounts.set(actual, (scoreCounts.get(actual)||0)+1);
    if (idx < 10) recentMatches.push({ date:m.date, opponent:isHome?m.away.name:m.home.name, venue:isHome?'home':'away', gf, ga, result: gf>ga?'V':gf===ga?'E':'D', competition:m.leagueName });
  });
  const mostCommonScores = Array.from(scoreCounts.entries()).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,5).map(([score,count])=>({score,count}));
  const goalTrend = played.slice(0,10).reverse().map((m, i) => {
    const isHome = m.home.id === teamId;
    const gf = isHome ? m.homeScore! : m.awayScore!;
    const ga = isHome ? m.awayScore! : m.homeScore!;
    return { label: `J${i+1}`, gf, ga };
  });
  return { teamId, teamName, overall, home, away, last5, last10, last15, recentMatches, mostCommonScores, goalTrend };
}

export function getStandingsRow(standings: RealStandings | null | undefined, teamId: string): RealStandingRow | undefined {
  return standings?.rows.find(r => r.teamId === teamId);
}

export function h2h(matches: readonly RealMatch[], homeId: string, awayId: string, limit = 10) {
  const games = matches.filter(m => m.status==='post' && m.homeScore!==undefined && m.awayScore!==undefined &&
    ((m.home.id===homeId && m.away.id===awayId) || (m.home.id===awayId && m.away.id===homeId)))
    .sort((a,b)=>b.date.localeCompare(a.date)).slice(0,limit);
  const summary = { sample: games.length, homeWins:0, draws:0, awayWins:0, goalsHome:0, goalsAway:0, btts:0, over15:0, over25:0, over35:0 };
  for (const m of games) {
    const homeIsA = m.home.id===homeId;
    const gf = homeIsA ? m.homeScore! : m.awayScore!;
    const ga = homeIsA ? m.awayScore! : m.homeScore!;
    summary.goalsHome += gf; summary.goalsAway += ga;
    if (gf>ga) summary.homeWins++; else if (gf===ga) summary.draws++; else summary.awayWins++;
    if (gf>0 && ga>0) summary.btts++;
    const t=gf+ga; if (t>1.5) summary.over15++; if (t>2.5) summary.over25++; if (t>3.5) summary.over35++;
  }
  return { games, summary };
}
