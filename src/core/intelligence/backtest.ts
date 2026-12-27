import { analyzeMatch, brierScore } from '../probability/model';
import type { RealMatch, RealStandings } from '../realdata/types';

export type MarketKey = '1X2' | 'OU_1.5' | 'OU_2.5' | 'OU_3.5' | 'OU_4.5' | 'BTTS' | 'DC_1X' | 'DC_X2' | 'DC_12';

export interface BacktestRow {
  matchId: string;
  date: string;
  league: string;
  home: string; away: string;
  pHome: number; pDraw: number; pAway: number;
  pOver15: number | null; pOver25: number | null; pOver35: number | null; pOver45: number | null;
  pBtts: number | null;
  pDc1x: number | null; pDcX2: number | null; pDc12: number | null;
  actual: 'H'|'D'|'A';
  homeGoals: number; awayGoals: number;
}

export interface CalibrationBin {
  bin: string; // e.g. 0-10
  lower: number; upper: number;
  count: number;
  avgPredicted: number | null;
  observedRate: number | null;
  gap: number | null; // observed - predicted
}

export interface MarketMetric {
  market: string;
  label: string;
  sample: number;
  brier: number | null;
  logLoss: number | null;
  avgPredicted: number | null;
  observedRate: number | null;
  calibrationError: number | null; // mean absolute bin gap weighted
  baselineBrier: number | null;
  baselineLogLoss: number | null;
  skillVsBaseline: number | null; // baselineBrier - brier (positive = better)
  bins: CalibrationBin[];
  byLeague: Array<{ league: string; sample: number; brier: number | null; logLoss: number | null; avgPredicted: number | null; observedRate: number | null }>;
  insufficient: boolean;
}

export interface BacktestSummary {
  sample: number;
  periodStart?: string;
  periodEnd?: string;
  brier1x2: number | null;
  logLoss1x2: number | null;
  accuracy1x2: number | null;
  baselineBrier1x2: number | null;
  brierOver25: number | null;
  brierBtts: number | null;
  byLeague: Array<{ league: string; sample: number; brier1x2: number | null; accuracy1x2: number | null }>;
  markets: MarketMetric[];
  rows: BacktestRow[];
  limitations: string[];
  config: { minHistory: number; usedCurrentStandings: boolean };
}

function clampProb(p:number){ return Math.max(0.0001, Math.min(0.9999,p)); }

function logLossBin(predictions: readonly { probability: number; hit: boolean }[]): number | null {
  if (!predictions.length) return null;
  const sum = predictions.reduce((acc, item) => {
    const p = clampProb(item.probability);
    return acc - (item.hit ? Math.log(p) : Math.log(1 - p));
  }, 0);
  return sum / predictions.length;
}
function round4(n:number){ return Math.round(n*10000)/10000; }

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
  return rows.reduce((acc,r)=>{ const oH=r.actual==='H'?1:0,oD=r.actual==='D'?1:0,oA=r.actual==='A'?1:0; return acc + ((1/3-oH)**2 + (1/3-oD)**2 + (1/3-oA)**2); },0)/rows.length;
}

function makeBins(preds: Array<{p:number; hit:boolean}>, binSize=0.1): CalibrationBin[] {
  const bins: CalibrationBin[] = [];
  const steps = Math.round(1/binSize);
  for (let i=0; i<steps; i++) {
    const lower = i*binSize;
    const upper = (i+1)*binSize;
    const inBin = preds.filter(x => x.p >= lower - 1e-9 && (i === steps-1 ? x.p <= 1 + 1e-9 : x.p < upper - 1e-9));
    const count = inBin.length;
    const avgPredicted = count ? inBin.reduce((a,b)=>a+b.p,0)/count : null;
    const observedRate = count ? inBin.filter(x=>x.hit).length/count : null;
    bins.push({ bin: `${Math.round(lower*100)}-${Math.round(upper*100)}%`, lower, upper, count, avgPredicted, observedRate, gap: avgPredicted!=null && observedRate!=null ? observedRate-avgPredicted : null });
  }
  return bins;
}
function weightedCalibrationError(bins: CalibrationBin[], total: number): number | null {
  const usable = bins.filter(b=>b.count>0 && b.gap!=null);
  if (!usable.length || total<=0) return null;
  return usable.reduce((acc,b)=>acc + (b.count/total)*Math.abs(b.gap as number),0);
}

function binaryMarketMetric(market: string, label: string, preds: Array<{p:number; hit:boolean; league:string}>): MarketMetric {
  const sample = preds.length;
  const bins = makeBins(preds);
  const brier = sample ? brierScore(preds.map(p=>({probability:p.p, hit:p.hit}))) : null;
  const ll = sample ? logLossBin(preds.map(p=>({probability:p.p, hit:p.hit}))) : null;
  const avgPredicted = sample ? preds.reduce((a,b)=>a+b.p,0)/sample : null;
  const observedRate = sample ? preds.filter(p=>p.hit).length/sample : null;
  // baseline = constant observed base rate from same sample (honest but optimistic) AND constant 0.5? better use sample base rate as climatology baseline.
  const baseRate = observedRate ?? 0.5;
  const baselineBrier = sample ? brierScore(preds.map(p=>({probability:baseRate, hit:p.hit}))) : null;
  const baselineLogLoss = sample ? logLossBin(preds.map(p=>({probability:clampProb(baseRate), hit:p.hit}))) : null;
  const byLeagueMap = new Map<string, Array<{p:number;hit:boolean}>>();
  for (const p of preds) byLeagueMap.set(p.league, [...(byLeagueMap.get(p.league)||[]), {p:p.p, hit:p.hit}]);
  const byLeague = Array.from(byLeagueMap.entries()).map(([league, arr]) => ({
    league, sample: arr.length,
    brier: arr.length ? brierScore(arr.map(x=>({probability:x.p,hit:x.hit}))) : null,
    logLoss: arr.length ? logLossBin(arr.map(x=>({probability:x.p,hit:x.hit}))) : null,
    avgPredicted: arr.length ? arr.reduce((a,b)=>a+b.p,0)/arr.length : null,
    observedRate: arr.length ? arr.filter(x=>x.hit).length/arr.length : null,
  })).sort((a,b)=>b.sample-a.sample);

  return {
    market, label, sample,
    brier: brier!=null?round4(brier):null,
    logLoss: ll!=null?round4(ll):null,
    avgPredicted: avgPredicted!=null?round4(avgPredicted):null,
    observedRate: observedRate!=null?round4(observedRate):null,
    calibrationError: weightedCalibrationError(bins, sample)!=null?round4(weightedCalibrationError(bins, sample) as number):null,
    baselineBrier: baselineBrier!=null?round4(baselineBrier):null,
    baselineLogLoss: baselineLogLoss!=null?round4(baselineLogLoss):null,
    skillVsBaseline: brier!=null && baselineBrier!=null ? round4(baselineBrier-brier) : null,
    bins,
    byLeague,
    insufficient: sample < 30,
  };
}

export function runWalkForwardBacktest(matches: readonly RealMatch[], standings: RealStandings | null, options?: { minHistory?: number; leagueCode?: string; limit?: number; useCurrentStandings?: boolean }): BacktestSummary {
  const minHistory = options?.minHistory ?? 20;
  const useCurrentStandings = options?.useCurrentStandings ?? false; // default false to avoid leakage from current standings snapshot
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
    const analysis = analyzeMatch(match, useCurrentStandings ? standings : null, history);
    if (!analysis) continue;
    const m = (id:string)=>analysis.markets.find(x=>x.id===id)?.probability ?? null;
    const pHome = m('1X2_H'); const pDraw = m('1X2_D'); const pAway = m('1X2_A');
    if (pHome==null||pDraw==null||pAway==null) continue;
    const actual: 'H'|'D'|'A' = match.homeScore! > match.awayScore! ? 'H' : match.homeScore! < match.awayScore! ? 'A' : 'D';
    rows.push({
      matchId: match.id, date: match.date, league: match.leagueName, home: match.home.name, away: match.away.name,
      pHome, pDraw, pAway,
      pOver15: m('OU_1.5_OVER'), pOver25: m('OU_2.5_OVER'), pOver35: m('OU_3.5_OVER'), pOver45: m('OU_4.5_OVER'),
      pBtts: m('BTTS_YES'),
      pDc1x: m('DC_1X'), pDcX2: m('DC_X2'), pDc12: m('DC_12'),
      actual, homeGoals: match.homeScore!, awayGoals: match.awayScore!,
    });
    if (options?.limit && rows.length >= options.limit) break;
  }
  const accuracy = rows.length ? rows.filter(r => {
    const pred = r.pHome>=r.pDraw && r.pHome>=r.pAway ? 'H' : r.pAway>=r.pHome && r.pAway>=r.pDraw ? 'A' : 'D';
    return pred===r.actual;
  }).length / rows.length : null;

  const collect = (getter: (r:BacktestRow)=>{p:number|null;hit:boolean;league:string}) => rows.map(getter).filter((x): x is {p:number;hit:boolean;league:string} => x.p!=null);

  const markets: MarketMetric[] = [
    binaryMarketMetric('HOME_WIN','Vitória casa (1X2)', collect(r=>({p:r.pHome, hit:r.actual==='H', league:r.league}))),
    binaryMarketMetric('DRAW','Empate (1X2)', collect(r=>({p:r.pDraw, hit:r.actual==='D', league:r.league}))),
    binaryMarketMetric('AWAY_WIN','Vitória fora (1X2)', collect(r=>({p:r.pAway, hit:r.actual==='A', league:r.league}))),
    binaryMarketMetric('DC_1X','Dupla hipótese 1X', collect(r=>({p:r.pDc1x, hit:r.actual!=='A', league:r.league}))),
    binaryMarketMetric('DC_X2','Dupla hipótese X2', collect(r=>({p:r.pDcX2, hit:r.actual!=='H', league:r.league}))),
    binaryMarketMetric('DC_12','Dupla hipótese 12', collect(r=>({p:r.pDc12, hit:r.actual!=='D', league:r.league}))),
    binaryMarketMetric('OU_1.5_OVER','Mais de 1.5 golos', collect(r=>({p:r.pOver15, hit:(r.homeGoals+r.awayGoals)>1.5, league:r.league}))),
    binaryMarketMetric('OU_2.5_OVER','Mais de 2.5 golos', collect(r=>({p:r.pOver25, hit:(r.homeGoals+r.awayGoals)>2.5, league:r.league}))),
    binaryMarketMetric('OU_3.5_OVER','Mais de 3.5 golos', collect(r=>({p:r.pOver35, hit:(r.homeGoals+r.awayGoals)>3.5, league:r.league}))),
    binaryMarketMetric('OU_4.5_OVER','Mais de 4.5 golos', collect(r=>({p:r.pOver45, hit:(r.homeGoals+r.awayGoals)>4.5, league:r.league}))),
    binaryMarketMetric('BTTS_YES','Ambas marcam (Sim)', collect(r=>({p:r.pBtts, hit:(r.homeGoals>0 && r.awayGoals>0), league:r.league}))),
  ];

  const byLeagueMap = new Map<string, BacktestRow[]>();
  for (const r of rows) byLeagueMap.set(r.league, [...(byLeagueMap.get(r.league)||[]), r]);
  const byLeague = Array.from(byLeagueMap.entries()).map(([league, rs])=>({
    league, sample: rs.length, brier1x2: brierMulti(rs), accuracy1x2: rs.length ? rs.filter(r=>{ const pred=r.pHome>=r.pDraw&&r.pHome>=r.pAway?'H':r.pAway>=r.pHome&&r.pAway>=r.pDraw?'A':'D'; return pred===r.actual; }).length/rs.length : null
  })).sort((a,b)=>b.sample-a.sample);

  const limitations: string[] = [];
  limitations.push('Backtest calculado sobre a janela de jogos ESPN carregada na aplicação (não é um dataset histórico completo).');
  limitations.push('Previsões walk-forward usam apenas jogos anteriores da janela; sem fuga de resultados futuros.');
  if (!useCurrentStandings) limitations.push('Classificação atual não foi usada no backtest para reduzir fuga temporal; isto pode diferir da análise em tempo real.');
  else limitations.push('Classificação atual foi usada (potencial fuga temporal) — interpretar com cautela.');
  if (rows.length < 50) limitations.push('Amostra pequena (<50): métricas e calibração instáveis.');
  if (rows.length < 100) limitations.push('Para calibração robusta por bins/mercado, recomenda-se amostra bastante maior.');
  limitations.push('Baseline binário usa taxa base observada na própria amostra (climatologia); útil como referência, não como modelo preditivo externo.');
  limitations.push('Não prova rentabilidade futura; odds/mercados reais podem diferir.');

  return {
    sample: rows.length,
    periodStart: rows[0]?.date,
    periodEnd: rows[rows.length-1]?.date,
    brier1x2: brierMulti(rows),
    logLoss1x2: logLoss1x2(rows),
    accuracy1x2: accuracy,
    baselineBrier1x2: baselineBrier(rows),
    brierOver25: markets.find(x=>x.market==='OU_2.5_OVER')?.brier ?? null,
    brierBtts: markets.find(x=>x.market==='BTTS_YES')?.brier ?? null,
    byLeague,
    markets,
    rows,
    limitations,
    config: { minHistory, usedCurrentStandings: useCurrentStandings },
  };
}
