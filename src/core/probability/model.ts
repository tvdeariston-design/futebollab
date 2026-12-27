import { createRng } from '../simulation/rng';
import type { RealMatch, RealStandingRow, RealStandings } from '../realdata/types';
import { deriveTeamForm } from '../realdata/espn';
import type {
  DataQuality,
  MarketDefinition,
  MarketId,
  MarketProbability,
  MatchAnalysis,
  ModelExplanation,
  TeamStrength,
} from './types';

export const DEFAULT_HOME_ADVANTAGE = 1.12;
export const DEFAULT_RHO = -0.06;
export const SHRINK_MATCHES = 6;
export const MAX_GOALS = 9;

const EXACT_MAX = 4;

function exactId(home: number, away: number): `EXACT_${number}_${number}` {
  return `EXACT_${home}_${away}`;
}

export const MARKETS: readonly MarketDefinition[] = [
  { id: '1X2_H', category: 'resultado', group: 'Resultado (1X2)', label: 'Vitória da casa' },
  { id: '1X2_D', category: 'resultado', group: 'Resultado (1X2)', label: 'Empate' },
  { id: '1X2_A', category: 'resultado', group: 'Resultado (1X2)', label: 'Vitória visitante' },
  { id: 'DC_1X', category: 'dupla', group: 'Dupla hipótese', label: 'Casa ou empate (1X)' },
  { id: 'DC_X2', category: 'dupla', group: 'Dupla hipótese', label: 'Empate ou visitante (X2)' },
  { id: 'DC_12', category: 'dupla', group: 'Dupla hipótese', label: 'Casa ou visitante (12)' },
  ...(['1.5', '2.5', '3.5', '4.5'] as const).flatMap((line): MarketDefinition[] => [
    { id: `OU_${line}_OVER` as MarketId, category: 'golos', group: `Mais/Menos ${line}`, label: `Mais de ${line} golos` },
    { id: `OU_${line}_UNDER` as MarketId, category: 'golos', group: `Mais/Menos ${line}`, label: `Menos de ${line} golos` },
  ]),
  { id: 'BTTS_YES', category: 'amambas', group: 'Ambas marcam', label: 'Ambas marcam: Sim' },
  { id: 'BTTS_NO', category: 'amambas', group: 'Ambas marcam', label: 'Ambas marcam: Não' },
  ...Array.from({ length: EXACT_MAX + 1 }, (_, home) =>
    Array.from({ length: EXACT_MAX + 1 }, (_, away): MarketDefinition => ({
      id: exactId(home, away),
      category: 'exato',
      group: 'Resultado exato',
      label: `${home} - ${away}`,
    })),
  ).flat(),
  { id: 'EXACT_OTHER', category: 'exato', group: 'Resultado exato', label: 'Outro resultado' },
];

export function marketLabel(marketId: string): string {
  return MARKETS.find((market) => market.id === marketId)?.label ?? marketId;
}

export function marketCategory(marketId: string): MarketDefinition['category'] | undefined {
  return MARKETS.find((market) => market.id === marketId)?.category;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function poissonPmf(lambda: number, goals: number): number {
  if (goals < 0 || !Number.isInteger(goals)) return 0;
  let term = Math.exp(-lambda);
  for (let i = 1; i <= goals; i += 1) term = (term * lambda) / i;
  return term;
}

export function dixonColesTau(homeGoals: number, awayGoals: number, lambdaHome: number, lambdaAway: number, rho: number): number {
  if (homeGoals === 0 && awayGoals === 0) return 1 - lambdaHome * lambdaAway * rho;
  if (homeGoals === 0 && awayGoals === 1) return 1 + lambdaAway * rho;
  if (homeGoals === 1 && awayGoals === 0) return 1 + lambdaHome * rho;
  if (homeGoals === 1 && awayGoals === 1) return 1 - rho;
  return 1;
}

export function buildScoreMatrix(
  lambdaHome: number,
  lambdaAway: number,
  rho = DEFAULT_RHO,
  maxGoals = MAX_GOALS,
): { matrix: number[][]; otherProbability: number } {
  const homePmf = Array.from({ length: maxGoals + 1 }, (_, goals) => poissonPmf(lambdaHome, goals));
  const awayPmf = Array.from({ length: maxGoals + 1 }, (_, goals) => poissonPmf(lambdaAway, goals));
  const raw: number[][] = [];
  let total = 0;
  for (let home = 0; home <= maxGoals; home += 1) {
    const row: number[] = [];
    for (let away = 0; away <= maxGoals; away += 1) {
      const tau = dixonColesTau(home, away, lambdaHome, lambdaAway, rho);
      const value = Math.max(0, homePmf[home]! * awayPmf[away]! * tau);
      row.push(value);
      total += value;
    }
    raw.push(row);
  }
  if (total <= 0) return { matrix: raw, otherProbability: 1 };
  const matrix = raw.map((row) => row.map((value) => value / total));
  return { matrix, otherProbability: Math.max(0, 1 - matrix.flat().reduce((sum, value) => sum + value, 0)) };
}

export function formFactor(form?: string): number {
  if (!form) return 1;
  const chars = form.toUpperCase().replace(/[^WDL]/g, '').slice(-5);
  if (chars.length === 0) return 1;
  const points = [...chars].reduce((sum, char) => sum + (char === 'W' ? 3 : char === 'D' ? 1 : 0), 0);
  return 1 + 0.12 * (points / (3 * chars.length) - 0.5);
}

export function deriveTeamStrength(
  row: RealStandingRow | undefined,
  leagueAverageGoals: number,
  form?: string,
): TeamStrength {
  const perTeamAvg = leagueAverageGoals / 2;
  if (!row || row.played <= 0 || perTeamAvg <= 0) {
    return { attack: 1, defense: 1, formFactor: formFactor(form), played: 0, goalsFor: 0, goalsAgainst: 0, form };
  }
  const attack = (row.goalsFor + SHRINK_MATCHES * perTeamAvg) / (row.played + SHRINK_MATCHES) / perTeamAvg;
  const defense = (row.goalsAgainst + SHRINK_MATCHES * perTeamAvg) / (row.played + SHRINK_MATCHES) / perTeamAvg;
  return {
    attack,
    defense,
    formFactor: formFactor(form),
    played: row.played,
    goalsFor: row.goalsFor,
    goalsAgainst: row.goalsAgainst,
    form,
  };
}

export function computeLambdas(
  home: TeamStrength,
  away: TeamStrength,
  leagueAverageGoals: number,
  homeAdvantage = DEFAULT_HOME_ADVANTAGE,
): { lambdaHome: number; lambdaAway: number } {
  const perTeamAvg = leagueAverageGoals / 2;
  const lambdaHome = clamp(
    perTeamAvg * home.attack * away.defense * homeAdvantage * home.formFactor,
    0.15,
    6,
  );
  const lambdaAway = clamp(
    (perTeamAvg * away.attack * home.defense * home.formFactor) / homeAdvantage,
    0.15,
    6,
  );
  return { lambdaHome, lambdaAway };
}

export function leagueAverageGoals(standings: RealStandings | null, finishedMatches: readonly RealMatch[] = []): number | null {
  if (standings && standings.rows.length > 0) {
    const totalGoals = standings.rows.reduce((sum, row) => sum + row.goalsFor, 0);
    const totalTeamMatches = standings.rows.reduce((sum, row) => sum + row.played, 0);
    if (totalTeamMatches > 0) return totalGoals / (totalTeamMatches / 2);
  }
  const played = finishedMatches.filter(
    (match) => match.status === 'post' && match.homeScore !== undefined && match.awayScore !== undefined,
  );
  if (played.length > 0) {
    const total = played.reduce((sum, match) => sum + match.homeScore! + match.awayScore!, 0);
    return total / played.length;
  }
  return null;
}

export function marketMatchesScore(id: string, homeGoals: number, awayGoals: number): boolean {
  const total = homeGoals + awayGoals;
  if (id === '1X2_H') return homeGoals > awayGoals;
  if (id === '1X2_D') return homeGoals === awayGoals;
  if (id === '1X2_A') return awayGoals > homeGoals;
  if (id === 'DC_1X') return homeGoals >= awayGoals;
  if (id === 'DC_X2') return awayGoals >= homeGoals;
  if (id === 'DC_12') return homeGoals !== awayGoals;
  if (id === 'OU_1.5_OVER') return total > 1.5;
  if (id === 'OU_1.5_UNDER') return total < 1.5;
  if (id === 'OU_2.5_OVER') return total > 2.5;
  if (id === 'OU_2.5_UNDER') return total < 2.5;
  if (id === 'OU_3.5_OVER') return total > 3.5;
  if (id === 'OU_3.5_UNDER') return total < 3.5;
  if (id === 'OU_4.5_OVER') return total > 4.5;
  if (id === 'OU_4.5_UNDER') return total < 4.5;
  if (id === 'BTTS_YES') return homeGoals > 0 && awayGoals > 0;
  if (id === 'BTTS_NO') return homeGoals === 0 || awayGoals === 0;
  if (id === 'EXACT_OTHER') return homeGoals > EXACT_MAX || awayGoals > EXACT_MAX;
  const exact = /^EXACT_(\d+)_(\d+)$/.exec(id);
  if (exact) return Number(exact[1]) === homeGoals && Number(exact[2]) === awayGoals;
  return false;
}

export function marketProbabilityFromMatrix(id: string, matrix: number[][], otherProbability: number): number {
  let sum = id === 'EXACT_OTHER' ? otherProbability : 0;
  for (let home = 0; home < matrix.length; home += 1) {
    for (let away = 0; away < matrix[home]!.length; away += 1) {
      if (marketMatchesScore(id, home, away)) sum += matrix[home]![away]!;
    }
  }
  return clamp(sum, 0, 1);
}

export function theoreticalOdd(probability: number): number {
  if (probability <= 0) return 999.9;
  return Number(Math.min(999.9, 1 / probability).toFixed(2));
}

export function computeAllMarkets(matrix: number[][], otherProbability: number): MarketProbability[] {
  return MARKETS.map((definition) => {
    const probability = marketProbabilityFromMatrix(definition.id, matrix, otherProbability);
    return {
      id: definition.id,
      category: definition.category,
      group: definition.group,
      label: definition.label,
      probability,
      odd: theoreticalOdd(probability),
    };
  });
}

export function sampleScoreIndex(matrix: number[][], uniform: number): [number, number] {
  let remaining = clamp(uniform, 0, 0.9999999999);
  for (let home = 0; home < matrix.length; home += 1) {
    for (let away = 0; away < matrix[home]!.length; away += 1) {
      remaining -= matrix[home]![away]!;
      if (remaining <= 0) return [home, away];
    }
  }
  return [matrix.length - 1, matrix[matrix.length - 1]!.length - 1];
}

export function monteCarloMarketProbabilities(
  matrix: number[][],
  draws: number,
  rng: () => number = Math.random,
  marketIds: readonly string[] = MARKETS.map((item) => item.id),
): Map<string, number> {
  const counts = new Map<string, number>(marketIds.map((id) => [id, 0]));
  const otherProbability = Math.max(0, 1 - matrix.flat().reduce((sum, value) => sum + value, 0));
  for (let draw = 0; draw < draws; draw += 1) {
    const u = rng();
    let home: number;
    let away: number;
    if (u < otherProbability) {
      home = MAX_GOALS + 1;
      away = 0;
    } else {
      [home, away] = sampleScoreIndex(matrix, (u - otherProbability) / (1 - otherProbability));
    }
    for (const id of marketIds) {
      if (marketMatchesScore(id, home, away)) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return new Map([...counts].map(([id, count]) => [id, count / draws]));
}

function samplePoisson(lambda: number, rng: () => number): number {
  const limit = Math.exp(-lambda);
  let product = 1;
  let goals = 0;
  do {
    product *= rng();
    goals += 1;
  } while (product > limit && goals < MAX_GOALS * 2);
  return goals - 1;
}

export function monteCarloPoissonMarkets(
  lambdaHome: number,
  lambdaAway: number,
  draws: number,
  seed = 2026,
  rho = DEFAULT_RHO,
  marketIds: readonly string[] = MARKETS.map((item) => item.id),
): Map<string, number> {
  const rng = createRng(seed);
  const counts = new Map<string, number>(marketIds.map((id) => [id, 0]));
  const maxTau = rho <= 0 ? 1 + lambdaHome * lambdaAway * -rho : Math.max(1, 1 - rho);
  for (let draw = 0; draw < draws; draw += 1) {
    let home = 0;
    let away = 0;
    for (;;) {
      home = samplePoisson(lambdaHome, rng.next);
      away = samplePoisson(lambdaAway, rng.next);
      if (rng.next() <= dixonColesTau(home, away, lambdaHome, lambdaAway, rho) / maxTau) break;
    }
    for (const id of marketIds) {
      if (marketMatchesScore(id, home, away)) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return new Map([...counts].map(([id, count]) => [id, count / draws]));
}

export interface BuildAnalysisOptions {
  homeAdvantage?: number;
  rho?: number;
  now?: Date;
}

export function analyzeMatch(
  match: RealMatch,
  standings: RealStandings | null,
  allMatches: readonly RealMatch[] = [],
  options: BuildAnalysisOptions = {},
): MatchAnalysis | null {
  const average = leagueAverageGoals(standings, allMatches);
  if (average === null) return null;
  const homeRow = standings?.rows.find((row) => row.teamId === match.home.id);
  const awayRow = standings?.rows.find((row) => row.teamId === match.away.id);
  const homeForm = match.homeForm ?? deriveTeamForm(allMatches, match.home.id);
  const awayForm = match.awayForm ?? deriveTeamForm(allMatches, match.away.id);
  const home = deriveTeamStrength(homeRow, average, homeForm);
  const away = deriveTeamStrength(awayRow, average, awayForm);
  const homeAdvantage = options.homeAdvantage ?? DEFAULT_HOME_ADVANTAGE;
  const rho = options.rho ?? DEFAULT_RHO;
  const { lambdaHome, lambdaAway } = computeLambdas(home, away, average, homeAdvantage);
  const { matrix, otherProbability } = buildScoreMatrix(lambdaHome, lambdaAway, rho);
  const markets = computeAllMarkets(matrix, otherProbability);
  const warnings: string[] = [];
  const missing: string[] = [];
  const qualityFactors: string[] = [];
  let score = 0.35;

  if (standings?.rows.length) {
    score += 0.25;
    qualityFactors.push(`Classificação real de ${standings.rows.length} equipas disponível`);
  } else {
    missing.push('Classificação indisponível: força estimada a partir de jogos recentes');
    warnings.push('Sem classificação oficial; a estimativa usa apenas resultados recentes.');
  }
  if (home.played >= 5 && away.played >= 5) {
    score += 0.2;
    qualityFactors.push(`Amostra de ${home.played} / ${away.played} jogos disputados`);
  } else {
    missing.push('Amostra inferior a 5 jogos para uma ou ambas as equipas');
    warnings.push('Amostra pequena: maior incerteza nos parâmetros do modelo.');
  }
  if (homeForm && awayForm) {
    score += 0.1;
    qualityFactors.push(`Forma recente: ${homeForm} vs ${awayForm}`);
  } else {
    missing.push('Forma recente incompleta');
  }
  if (standings) {
    const ageHours = (Date.parse(options.now?.toISOString() ?? new Date().toISOString()) - Date.parse(standings.fetchedAt)) / 3600000;
    if (Number.isFinite(ageHours) && ageHours <= 48) {
      score += 0.1;
      qualityFactors.push('Dados atualizados nas últimas 48 horas');
    } else {
      warnings.push('Dados com mais de 48 horas; verifica a atualização do snapshot.');
    }
  }
  score = clamp(score, 0, 1);
  const level: DataQuality['level'] = score >= 0.75 ? 'alta' : score >= 0.5 ? 'média' : 'baixa';

  const explanation: ModelExplanation = {
    leagueAverageGoals: average,
    lambdaHome,
    lambdaAway,
    homeAdvantage,
    rho,
    homeAttack: home.attack,
    homeDefense: home.defense,
    awayAttack: away.attack,
    awayDefense: away.defense,
    homeFormFactor: home.formFactor,
    awayFormFactor: away.formFactor,
    factors: [
      `Média real de golos do campeonato: ${average.toFixed(2)} por jogo.`,
      `Força de ataque/defesa com contração bayesiana (${SHRINK_MATCHES} jogos): casa ${home.attack.toFixed(2)}/${home.defense.toFixed(2)}, visitante ${away.attack.toFixed(2)}/${away.defense.toFixed(2)}.`,
      `Vantagem de casa: ×${homeAdvantage.toFixed(2)} para a equipa da casa e ÷${homeAdvantage.toFixed(2)} para a visitante.`,
      `Ajuste de forma recente: casa ×${home.formFactor.toFixed(3)}, visitante ×${away.formFactor.toFixed(3)}.`,
      `Poisson bivariado com correlação de Dixon-Coles (ρ = ${rho.toFixed(2)}) em resultados baixos; Monte Carlo para validação e probabilidade conjunta do boletim.`,
      `Intensidades estimadas: λ casa ${lambdaHome.toFixed(2)} golos, λ visitante ${lambdaAway.toFixed(2)} golos.`,
    ],
    warnings,
  };

  return {
    matrix,
    otherProbability,
    markets,
    explanation,
    quality: { level, score, factors: qualityFactors, missing },
    generatedAt: options.now?.toISOString() ?? new Date().toISOString(),
  };
}

export function calibrationBins(
  predictions: readonly { probability: number; hit: boolean }[],
  bins = 5,
): { range: string; count: number; averageProbability: number; observedRate: number }[] {
  const result = Array.from({ length: bins }, (_, index) => ({
    range: `${Math.round((index / bins) * 100)}-${Math.round(((index + 1) / bins) * 100)}%`,
    count: 0,
    averageProbability: 0,
    observedRate: 0,
    hits: 0,
  }));
  for (const prediction of predictions) {
    const index = Math.min(bins - 1, Math.floor(clamp(prediction.probability, 0, 0.999999) * bins));
    const bin = result[index]!;
    bin.count += 1;
    bin.averageProbability += prediction.probability;
    if (prediction.hit) bin.hits += 1;
  }
  return result.map((bin) => ({
    range: bin.range,
    count: bin.count,
    averageProbability: bin.count > 0 ? bin.averageProbability / bin.count : 0,
    observedRate: bin.count > 0 ? bin.hits / bin.count : 0,
  }));
}

export function brierScore(predictions: readonly { probability: number; hit: boolean }[]): number | null {
  if (predictions.length === 0) return null;
  return predictions.reduce((sum, item) => sum + (item.probability - (item.hit ? 1 : 0)) ** 2, 0) / predictions.length;
}
