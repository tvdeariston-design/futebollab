import { describe, expect, it } from 'vitest';
import scoreboardFixture from '../realdata/fixtures/eng1-scoreboard.json';
import standingsFixture from '../realdata/fixtures/eng1-standings.json';
import { parseScoreboard, parseStandings } from '../realdata/espn';
import type { RealMatch } from '../realdata/types';
import {
  analyzeMatch,
  brierScore,
  buildScoreMatrix,
  calibrationBins,
  computeAllMarkets,
  dixonColesTau,
  marketMatchesScore,
  monteCarloPoissonMarkets,
  poissonPmf,
  sampleScoreIndex,
  theoreticalOdd,
} from './model';

describe('modelo probabilístico Poisson/Dixon-Coles', () => {
  it('Poisson é uma distribuição normalizada', () => {
    const lambda = 1.42;
    const total = Array.from({ length: 40 }, (_, k) => poissonPmf(lambda, k)).reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(1, 5);
    expect(poissonPmf(lambda, 0)).toBeCloseTo(Math.exp(-lambda), 8);
  });

  it('Dixon-Coles corrige empates e resultados baixos', () => {
    expect(dixonColesTau(0, 0, 1.2, 1.1, -0.06)).toBeGreaterThan(1);
    expect(dixonColesTau(0, 0, 1.2, 1.1, 0)).toBe(1);
    expect(dixonColesTau(1, 1, 1.2, 1.1, -0.06)).toBeGreaterThan(1);
    expect(dixonColesTau(1, 0, 1.2, 1.1, -0.06)).toBeLessThan(1);
    expect(dixonColesTau(5, 4, 1.2, 1.1, -0.06)).toBe(1);
  });

  it('matriz de resultados é normalizada e amostra scores válidos', () => {
    const { matrix, otherProbability } = buildScoreMatrix(1.35, 1.05);
    const total = matrix.reduce((sum, row) => sum + row.reduce((a, b) => a + b, 0), 0) + otherProbability;
    expect(total).toBeCloseTo(1, 6);
    const [home, away] = sampleScoreIndex(matrix, 0.999999);
    expect(home).toBeGreaterThanOrEqual(0);
    expect(away).toBeGreaterThanOrEqual(0);
  });

  it('mercados são coerentes e somam 100%', () => {
    const { matrix, otherProbability } = buildScoreMatrix(1.5, 0.9);
    const probabilities = computeAllMarkets(matrix, otherProbability);
    const byId = new Map(probabilities.map((item) => [item.id, item.probability]));
    for (const item of probabilities) {
      expect(item.probability).toBeGreaterThanOrEqual(0);
      expect(item.probability).toBeLessThanOrEqual(1);
      expect(theoreticalOdd(item.probability)).toBeGreaterThanOrEqual(1);
    }
    expect((byId.get('1X2_H') ?? 0) + (byId.get('1X2_D') ?? 0) + (byId.get('1X2_A') ?? 0)).toBeCloseTo(1, 5);
    expect(byId.get('DC_1X')).toBeCloseTo((byId.get('1X2_H') ?? 0) + (byId.get('1X2_D') ?? 0), 5);
    expect((byId.get('OU_2.5_OVER') ?? 0) + (byId.get('OU_2.5_UNDER') ?? 0)).toBeCloseTo(1, 5);
    expect((byId.get('BTTS_YES') ?? 0) + (byId.get('BTTS_NO') ?? 0)).toBeCloseTo(1, 5);
    const exactTotal = [...byId].filter(([id]) => id.startsWith('EXACT_')).reduce((sum, [, p]) => sum + p, 0);
    expect(exactTotal).toBeCloseTo(1, 5);
    expect(marketMatchesScore('1X2_H', 2, 1)).toBe(true);
    expect(marketMatchesScore('OU_2.5_OVER', 2, 1)).toBe(true);
    expect(marketMatchesScore('BTTS_YES', 1, 1)).toBe(true);
    expect(marketMatchesScore('EXACT_2_1', 2, 1)).toBe(true);
  });

  it('Monte Carlo Poisson converge com a matriz exacta', () => {
    const lambdaHome = 1.6;
    const lambdaAway = 0.95;
    const { matrix, otherProbability } = buildScoreMatrix(lambdaHome, lambdaAway);
    const exact = new Map(computeAllMarkets(matrix, otherProbability).map((item) => [item.id, item.probability]));
    const simulated = monteCarloPoissonMarkets(lambdaHome, lambdaAway, 40000);
    for (const id of ['1X2_H', 'OU_2.5_OVER', 'BTTS_YES', 'EXACT_1_0']) {
      expect(Math.abs((simulated.get(id) ?? 0) - (exact.get(id) ?? 0))).toBeLessThan(0.015);
    }
  });

  it('não inventa probabilidades quando não há dados reais', () => {
    const match = {
      id: 'm',
      home: { id: 'a', name: 'A' },
      away: { id: 'b', name: 'B' },
      date: '2026-12-26T15:00:00.000Z',
      status: 'pre',
    } as unknown as RealMatch;
    expect(analyzeMatch(match, null, [])).toBeNull();
  });

  it('analisa jogo real com classificação e forma, explicando factores', () => {
    const standings = parseStandings(standingsFixture, 'eng.1', '2026-12-26T14:00:00.000Z');
    expect(standings).not.toBeNull();
    const rows = standings!.rows;
    const match = {
      id: 'm',
      home: { id: rows[0]!.teamId, name: rows[0]!.teamName, shortName: rows[0]!.teamShortName, logo: rows[0]!.crest },
      away: { id: rows[19]!.teamId, name: rows[19]!.teamName, shortName: rows[19]!.teamShortName, logo: rows[19]!.crest },
      date: '2026-12-26T15:00:00.000Z',
      status: 'pre',
    } as unknown as RealMatch;
    const finished = Array.from({ length: 8 }, (_, i) => ({
      id: `f${i}`,
      home: { id: rows[0]!.teamId },
      away: { id: rows[19]!.teamId },
      homeScore: 2,
      awayScore: 0,
      date: '2026-12-01T15:00:00.000Z',
      status: 'post',
    })) as unknown as RealMatch[];
    const analysis = analyzeMatch(match, standings, finished, { now: new Date('2026-12-26T15:00:00.000Z') });
    expect(analysis).not.toBeNull();
    expect(analysis!.explanation.lambdaHome).toBeGreaterThan(analysis!.explanation.lambdaAway);
    expect(analysis!.quality.level).toBe('alta');
    expect(analysis!.explanation.factors.length).toBeGreaterThanOrEqual(4);
    expect(analysis!.markets.find((item) => item.id === '1X2_H')!.probability).toBeGreaterThan(
      analysis!.markets.find((item) => item.id === '1X2_A')!.probability,
    );
    const { matches } = parseScoreboard(scoreboardFixture, 'eng.1');
    expect(matches.length).toBe(10);
  });

  it('calcula Brier e calibração a partir de previsões', () => {
    expect(brierScore([])).toBeNull();
    expect(brierScore([{ probability: 0.8, hit: true }, { probability: 0.2, hit: false }])).toBeCloseTo(0.04, 8);
    const bins = calibrationBins([
      { probability: 0.8, hit: true },
      { probability: 0.85, hit: false },
      { probability: 0.2, hit: false },
    ]);
    expect(bins).toHaveLength(5);
    expect(bins[4]!.count).toBe(2);
    expect(bins[4]!.averageProbability).toBeCloseTo(0.825, 5);
    expect(bins[4]!.observedRate).toBeCloseTo(0.5, 5);
  });
});
