import { analyzeMatch, brierScore } from '../probability/model';
import type { RealMatch, RealStandings } from '../realdata/types';

export interface BacktestRow {
  matchId: string;
  date: string;
  league: string;
  home: string; away: string;
  pHome: number; pDraw: number; pAway: number;
  pOver25: number | null; pBtts: number | null;
  actual: 'H'|'D'|'A';
  homeGoals: number; awayGoals: number;
}
export interface BacktestSummary {
  sample: number;
  periodStart?: string;
  periodEnd?: string;
  brier1x2: number | null; // multiclass Brier (3 outcomes)
  logLoss1x2: number | null;
  accuracy1x2: number | null;
  brierOver25: number | null;
  brierBtts: number | null;
  baselineBrier1x2: number | null;
  byLeague: Array<{ league: string; sample: number; brier1x2: number | null; accuracy1x2: number | null }>;
  rows: BacktestRow[];
}

function clampProb(p:number){ return Math.max(0.0001, Math.min(0.9999,p)); }
function logLoss1x2(rows: BacktestRow[]): number | null {
  if (!rows.length) return null;
  const sum = rows.reduce((acc,r)=>{
    const p = r.actual==='H'?r.pHome:r.actual==='D'?r.pDraw:r.pAway;
    return acc - Math.log(clampProb(p));
  },0);
  return sum/rows.length;
}
function brierMulti(rows: BacktestRow[]): number | null {
  if (!rows.length) return null;
  const sum = rows.reduce((acc,r)=>{
    const oH = r.actual==='H'?1:0, oD=r.actual==='D'?1:0, oA=r.actual==='A'?1:0;
    return acc + (r.pHome-oH)**2 + (r.pDraw-oD)**2 + (r.pAway-oA)**2;
  },0);
  return sum/rows.length;
}
function baselineBrier(rows: BacktestRow[]): number | null {
  if (!rows.length) return null;
  // baseline: league outcome frequencies from training set approximated by full sample frequencies excluding? simpler honest baseline = constant 1/3.
  return rows.reduce((acc,r)=>{ const oH=r.actual==='H'?1:0,oD=r.actual==='D'?1:0,oA=r.actual==='A'?1:0; return acc + ((1/3-oH)**2 + (1/3-oD)**2 + (1/3-oA)**2); },0)/rows.length;
}

export function runWalkForwardBacktest(matches: readonly RealMatch[], standings: RealStandings | null, options?: { minHistory?: number; leagueCode?: string; limit?: number }): BacktestSummary {
  const minHistory = options?.minHistory ?? 20;
  const finished = matches
    .filter(m => m.status==='post' && m.homeScore!=null && m.awayScore!=null)
    .filter(m => !options?.leagueCode || m.leagueCode === options.leagueCode)
    .slice()
    .sort((a,b)=>a.date.localeCompare(b.date));
  const rows: BacktestRow[] = [];
  for (let i=0;i<finished.length;i++) {
    const match = finished[i]!;
    const history = finished.slice(0,i); // only past matches, no leakage
    if (history.length < minHistory) continue;
    const analysis = analyzeMatch(match, standings, history);
    if (!analysis) continue;
    const m = (id:string)=>analysis.markets.find(x=>x.id===id)?.probability ?? null;
    const pHome = m('1X2_H'); const pDraw = m('1X2_D'); const pAway = m('1X2_A');
    if (pHome==null||pDraw==null||pAway==null) continue;
    const actual: 'H'|'D'|'A' = match.homeScore! > match.awayScore! ? 'H' : match.homeScore! < match.awayScore! ? 'A' : 'D';
    rows.push({
      matchId: match.id, date: match.date, league: match.leagueName, home: match.home.name, away: match.away.name,
      pHome, pDraw, pAway, pOver25: m('OU_2.5_OVER'), pBtts: m('BTTS_YES'),
      actual, homeGoals: match.homeScore!, awayGoals: match.awayScore!,
    });
    if (options?.limit && rows.length >= options.limit) break;
  }
  const accuracy = rows.length ? rows.filter(r => {
    const pred = r.pHome>=r.pDraw && r.pHome>=r.pAway ? 'H' : r.pAway>=r.pHome && r.pAway>=r.pDraw ? 'A' : 'D';
    return pred===r.actual;
  }).length / rows.length : null;

  const overRows = rows.filter(r=>r.pOver25!=null).map(r=>({ probability: r.pOver25 as number, hit: (r.homeGoals+r.awayGoals)>2.5 }));
  const bttsRows = rows.filter(r=>r.pBtts!=null).map(r=>({ probability: r.pBtts as number, hit: (r.homeGoals>0 && r.awayGoals>0) }));

  const byLeagueMap = new Map<string, BacktestRow[]>();
  for (const r of rows) byLeagueMap.set(r.league, [...(byLeagueMap.get(r.league)||[]), r]);
  const byLeague = Array.from(byLeagueMap.entries()).map(([league, rs])=>({
    league, sample: rs.length, brier1x2: brierMulti(rs), accuracy1x2: rs.length ? rs.filter(r=>{ const pred=r.pHome>=r.pDraw&&r.pHome>=r.pAway?'H':r.pAway>=r.pHome&&r.pAway>=r.pDraw?'A':'D'; return pred===r.actual; }).length/rs.length : null
  })).sort((a,b)=>b.sample-a.sample);

  return {
    sample: rows.length,
    periodStart: rows[0]?.date,
    periodEnd: rows[rows.length-1]?.date,
    brier1x2: brierMulti(rows),
    logLoss1x2: logLoss1x2(rows),
    accuracy1x2: accuracy,
    brierOver25: overRows.length ? brierScore(overRows) : null,
    brierBtts: bttsRows.length ? brierScore(bttsRows) : null,
    baselineBrier1x2: baselineBrier(rows),
    byLeague,
    rows,
  };
}
