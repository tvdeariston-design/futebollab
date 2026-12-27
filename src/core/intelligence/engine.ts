
import { analyzeMatch, clamp, leagueAverageGoals } from '../probability/model';
import type { MatchAnalysis } from '../probability/types';
import type { RealMatch, RealStandings } from '../realdata/types';
import { avg, buildTeamAnalysis, pct } from '../analysis/teamStats';

export interface Insight {
  id: string;
  team: string;
  kind: 'força' | 'risco' | 'tendência' | 'valor';
  text: string;
  sample: number;
  evidence: string;
}
export interface MatchIntelligence {
  matchId: string;
  leagueCode: string;
  leagueName: string;
  home: string; away: string;
  kickoff: string;
  status: string;
  analysis: MatchAnalysis | null;
  confidence: number; // 0-100
  uncertainty: number; // 0-100
  topMarket?: { id: string; label: string; probability: number; odd: number };
  insights: Insight[];
  riskFlags: string[];
  dataUsed: string[];
}

export function buildInsightsForMatch(match: RealMatch, allMatches: readonly RealMatch[], standings: RealStandings | null): Insight[] {
  const home = buildTeamAnalysis(match.home.id, match.home.name, allMatches);
  const away = buildTeamAnalysis(match.away.id, match.away.name, allMatches);
  const insights: Insight[] = [];
  const homeHomeGF = avg(home.home.goalsFor, home.home.sample);
  const homeAwayGF = avg(home.away.goalsFor, home.away.sample);
  const awayAwayGA = avg(away.away.goalsAgainst, away.away.sample);
  const homeHomeGA = avg(home.home.goalsAgainst, home.home.sample);
  const homeOverallGF = avg(home.overall.goalsFor, home.overall.sample);
  const homeLast5GF = avg(home.last5.goalsFor, home.last5.sample);

  if (homeHomeGF != null && homeAwayGF != null && home.home.sample >= 4 && home.away.sample >= 4) {
    const diff = homeHomeGF - homeAwayGF;
    if (diff >= 0.5) insights.push({ id:`${match.id}-home-split`, team:home.teamName, kind:'tendência', text:`Ataque bem mais forte em casa (${homeHomeGF.toFixed(2)}) do que fora (${homeAwayGF.toFixed(2)}) golos/jogo.`, sample:home.home.sample+home.away.sample, evidence:`casa n=${home.home.sample}, fora n=${home.away.sample}` });
    if (diff <= -0.5) insights.push({ id:`${match.id}-home-split-weak`, team:home.teamName, kind:'risco', text:`Ataque mais fraco em casa (${homeHomeGF.toFixed(2)}) do que fora (${homeAwayGF.toFixed(2)}) golos/jogo.`, sample:home.home.sample+home.away.sample, evidence:`casa n=${home.home.sample}, fora n=${home.away.sample}` });
  }
  if (awayAwayGA != null && away.away.sample >= 4) {
    const leagueAvg = leagueAverageGoals(standings, allMatches);
    if (leagueAvg && awayAwayGA > leagueAvg * 1.15) insights.push({ id:`${match.id}-away-def`, team:away.teamName, kind:'risco', text:`Sofre ${awayAwayGA.toFixed(2)} golos/jogo fora, acima da média da competição (${leagueAvg.toFixed(2)}).`, sample:away.away.sample, evidence:`fora n=${away.away.sample}` });
  }
  if (homeHomeGA != null && home.home.sample >= 4) {
    const leagueAvg = leagueAverageGoals(standings, allMatches);
    if (leagueAvg && homeHomeGA > leagueAvg * 1.15) insights.push({ id:`${match.id}-home-def`, team:home.teamName, kind:'risco', text:`Sofre ${homeHomeGA.toFixed(2)} golos/jogo em casa, acima da média da competição (${leagueAvg?.toFixed(2) ?? '—'}).`, sample:home.home.sample, evidence:`casa n=${home.home.sample}` });
  }
  if (homeLast5GF != null && homeOverallGF != null && home.last5.sample >= 4 && home.overall.sample >= 10) {
    const diff = homeLast5GF - homeOverallGF;
    if (Math.abs(diff) >= 0.45) insights.push({ id:`${match.id}-home-form`, team:home.teamName, kind: diff>0?'força':'risco', text:`Forma recente ${diff>0?'acima':'abaixo'} da média: ${homeLast5GF.toFixed(2)} vs ${homeOverallGF.toFixed(2)} golos marcados/jogo.`, sample:home.last5.sample, evidence:`últimos 5 n=${home.last5.sample}, época n=${home.overall.sample}` });
  }
  const awayLast5GF = avg(away.last5.goalsFor, away.last5.sample);
  const awayOverallGF = avg(away.overall.goalsFor, away.overall.sample);
  if (awayLast5GF != null && awayOverallGF != null && away.last5.sample >= 4 && away.overall.sample >= 10) {
    const diff = awayLast5GF - awayOverallGF;
    if (Math.abs(diff) >= 0.45) insights.push({ id:`${match.id}-away-form`, team:away.teamName, kind: diff>0?'força':'risco', text:`Forma recente ${diff>0?'acima':'abaixo'} da média: ${awayLast5GF.toFixed(2)} vs ${awayOverallGF.toFixed(2)} golos marcados/jogo.`, sample:away.last5.sample, evidence:`últimos 5 n=${away.last5.sample}, época n=${away.overall.sample}` });
  }
  // BTTS tendency
  const bttsHome = pct(home.overall.btts, home.overall.sample);
  const bttsAway = pct(away.overall.btts, away.overall.sample);
  if (bttsHome != null && bttsAway != null && home.overall.sample >= 6 && away.overall.sample >= 6 && (bttsHome >= 60 && bttsAway >= 60)) {
    insights.push({ id:`${match.id}-btts`, team:`${home.teamName} / ${away.teamName}`, kind:'tendência', text:`Ambas marcam frequente: ${bttsHome.toFixed(0)}% (casa) e ${bttsAway.toFixed(0)}% (fora).`, sample:home.overall.sample+away.overall.sample, evidence:`n=${home.overall.sample}+${away.overall.sample}` });
  }
  // variability
  const homeVar = home.recentMatches.slice(0,10);
  if (homeVar.length >= 6) {
    const goals = homeVar.map(m=>m.gf+m.ga);
    const mean = goals.reduce((a,b)=>a+b,0)/goals.length;
    const variance = goals.reduce((a,b)=>a+(b-mean)**2,0)/goals.length;
    if (variance >= 3.2) insights.push({ id:`${match.id}-home-var`, team:home.teamName, kind:'risco', text:`Elevada variabilidade de golos nos jogos recentes (variância ${variance.toFixed(2)}).`, sample:homeVar.length, evidence:`últimos ${homeVar.length} jogos` });
  }
  return insights.slice(0,6);
}

export function confidenceFromAnalysis(analysis: MatchAnalysis | null, homeSample: number, awaySample: number): { confidence: number; uncertainty: number; flags: string[] } {
  const flags: string[] = [];
  if (!analysis) return { confidence: 10, uncertainty: 90, flags: ['Sem análise de modelo disponível.'] };
  let score = analysis.quality.score * 100;
  const minSample = Math.min(homeSample, awaySample);
  if (minSample < 5) { score -= 20; flags.push('Amostra pequena (<5 jogos) para pelo menos uma equipa.'); }
  else if (minSample < 10) { score -= 8; flags.push('Amostra moderada (<10 jogos).'); }
  if (analysis.quality.missing.length) flags.push(...analysis.quality.missing.slice(0,2));
  if (analysis.explanation.warnings.length) flags.push(...analysis.explanation.warnings.slice(0,2));
  score = clamp(score, 5, 95);
  return { confidence: Math.round(score), uncertainty: Math.round(100-score), flags: Array.from(new Set(flags)).slice(0,5) };
}

export function buildMatchIntelligence(match: RealMatch, allMatches: readonly RealMatch[], standings: RealStandings | null): MatchIntelligence {
  const analysis = match.status !== 'post' ? analyzeMatch(match, standings, allMatches) : null;
  const home = buildTeamAnalysis(match.home.id, match.home.name, allMatches);
  const away = buildTeamAnalysis(match.away.id, match.away.name, allMatches);
  const conf = confidenceFromAnalysis(analysis, home.overall.sample, away.overall.sample);
  const markets = (analysis?.markets ?? []).filter(m => !m.id.startsWith('EXACT_') || m.id === 'EXACT_OTHER' ? false : true);
  const top = markets.slice().sort((a,b)=>b.probability-a.probability).find(m => ['1X2_H','1X2_D','1X2_A','OU_2.5_OVER','OU_2.5_UNDER','BTTS_YES'].includes(m.id)) || markets[0];
  return {
    matchId: match.id,
    leagueCode: match.leagueCode,
    leagueName: match.leagueName,
    home: match.home.name,
    away: match.away.name,
    kickoff: match.date,
    status: match.status,
    analysis,
    confidence: conf.confidence,
    uncertainty: conf.uncertainty,
    topMarket: top ? { id: top.id, label: top.label, probability: top.probability, odd: top.odd } : undefined,
    insights: buildInsightsForMatch(match, allMatches, standings),
    riskFlags: conf.flags,
    dataUsed: [`Classificação: ${standings ? 'sim' : 'não'}`, `Jogos analisados (casa): ${home.overall.sample}`, `Jogos analisados (fora): ${away.overall.sample}`, `Fonte: ESPN`],
  };
}

export interface ValueSignal {
  marketId: string; label: string; modelProb: number; fairOdd: number;
  marketOdd: number; impliedProb: number; edgePct: number; evPct: number; verdict: 'possível valor' | 'sem valor claro' | 'incerto';
  reason: string;
  assumptions: string[];
}
export function evaluateValue(modelProb: number, marketOdd: number, confidence: number, sample: number): ValueSignal | null {
  if (!(marketOdd > 1) || !(modelProb > 0 && modelProb < 1)) return null;
  const impliedProb = 1 / marketOdd;
  const fairOdd = 1 / modelProb;
  const edgePct = (modelProb - impliedProb) * 100;
  const evPct = (modelProb * marketOdd - 1) * 100; // EV = p*odd - 1 (aposta de 1 unidade)
  const margin = 0.03 + (confidence < 60 ? 0.03 : 0) + (sample < 15 ? 0.03 : 0); // margem de segurança probabilística
  let verdict: ValueSignal['verdict'] = 'sem valor claro';
  if (confidence < 45 || sample < 8) verdict = 'incerto';
  else if ((modelProb - margin) > impliedProb && evPct >= 3) verdict = 'possível valor';
  else if (edgePct <= -2) verdict = 'sem valor claro';
  const assumptions = [
    `EV teórico (1 unidade): p×odd−1 = ${(modelProb*marketOdd).toFixed(3)}−1 = ${evPct.toFixed(2)}%.`,
    `Prob. implícita da odd: ${(impliedProb*100).toFixed(2)}% | odd justa modelo: ${fairOdd.toFixed(2)}.`,
    `Margem de segurança aplicada: ${(margin*100).toFixed(1)} p.p. (ajustada por confiança/amostra).`,
    'Não considera limites de mercado, suspensão, erro de modelo, nem garante lucro.',
  ];
  const reason = verdict === 'possível valor'
    ? `Edge ${(edgePct).toFixed(1)} p.p. após leitura prudente; só faz sentido se a odd e os dados estiverem corretos.`
    : verdict === 'incerto'
      ? 'Amostra/confiança insuficiente para concluir valor.'
      : 'Sem margem estatística clara após margem de segurança.';
  return { marketId:'', label:'', modelProb, fairOdd, marketOdd, impliedProb, edgePct, evPct, verdict, reason, assumptions };
}

export type RiskLevel = 'baixo' | 'moderado' | 'elevado' | 'muito elevado';
export function assessRisk(input: { confidence: number; sample: number; calibrationGapAbs?: number | null; marketVolatility?: number | null }): { level: RiskLevel; score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0; // higher = riskier
  if (input.sample < 8) { score += 35; reasons.push('Amostra muito pequena.'); }
  else if (input.sample < 15) { score += 20; reasons.push('Amostra limitada.'); }
  else if (input.sample < 30) { score += 10; reasons.push('Amostra moderada.'); }
  if (input.confidence < 40) { score += 25; reasons.push('Confiança do modelo baixa.'); }
  else if (input.confidence < 60) { score += 12; reasons.push('Confiança moderada.'); }
  if (input.calibrationGapAbs != null) {
    if (input.calibrationGapAbs >= 0.10) { score += 20; reasons.push(`Erro de calibração elevado (${(input.calibrationGapAbs*100).toFixed(1)} p.p.).`); }
    else if (input.calibrationGapAbs >= 0.05) { score += 10; reasons.push(`Erro de calibração moderado (${(input.calibrationGapAbs*100).toFixed(1)} p.p.).`); }
  } else {
    score += 8; reasons.push('Sem calibração histórica suficiente para este mercado.');
  }
  if (input.marketVolatility != null && input.marketVolatility >= 3) { score += 10; reasons.push('Variabilidade de golos elevada.'); }
  score = Math.max(0, Math.min(100, score));
  const level: RiskLevel = score >= 60 ? 'muito elevado' : score >= 40 ? 'elevado' : score >= 20 ? 'moderado' : 'baixo';
  if (!reasons.length) reasons.push('Sem alertas fortes, mas risco nunca é nulo.');
  return { level, score, reasons };
}
