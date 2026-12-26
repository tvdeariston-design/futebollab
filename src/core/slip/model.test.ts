import { describe, expect, it } from 'vitest';
import { buildScoreMatrix } from '../probability/model';
import type { MatchAnalysis } from '../probability/types';
import type { RealMatch } from '../realdata/types';
import {
  binaryBrierScore,
  correlatedJointProbability,
  evaluateSelection,
  evaluateSlip,
  naiveJointProbability,
  type PredictionRecord,
  type SavedSlip,
  type SlipSelection,
} from './model';

function selection(overrides: Partial<SlipSelection> = {}): SlipSelection {
  return {
    id: 's1',
    matchId: 'm1',
    leagueCode: 'eng.1',
    matchLabel: 'A vs B',
    kickoff: '2026-12-26T15:00:00.000Z',
    marketId: '1X2_H',
    marketLabel: 'Vitória Casa',
    probability: 0.5,
    odd: 2,
    addedAt: '2026-12-26T14:00:00.000Z',
    ...overrides,
  };
}

function analysisFor(lambdaHome: number, lambdaAway: number): MatchAnalysis {
  const { matrix, otherProbability } = buildScoreMatrix(lambdaHome, lambdaAway);
  return {
    matrix,
    otherProbability,
    markets: [],
    explanation: {
      leagueAverageGoals: 2.65,
      lambdaHome,
      lambdaAway,
      homeAdvantage: 1.12,
      rho: -0.06,
      homeAttack: 1,
      homeDefense: 1,
      awayAttack: 1,
      awayDefense: 1,
      homeFormFactor: 1,
      awayFormFactor: 1,
      factors: [],
      warnings: [],
    },
    quality: { level: 'alta', score: 0.9, factors: [], missing: [] },
    generatedAt: '2026-12-26T14:00:00.000Z',
  };
}

describe('boletim virtual e avaliação', () => {
  it('probabilidade ingénua é o produto das probabilidades', () => {
    expect(naiveJointProbability([])).toBe(1);
    expect(naiveJointProbability([selection({ probability: 0.5 }), selection({ id: 's2', probability: 0.4 })])).toBeCloseTo(0.2, 8);
  });

  it('detecta correlação entre mercados do mesmo jogo e ajusta a conjunta', () => {
    const selections = [
      selection({ id: 's1', marketId: '1X2_H', probability: 0.5 }),
      selection({ id: 's2', marketId: 'OU_2.5_OVER', probability: 0.5 }),
    ];
    const result = correlatedJointProbability(selections, { m1: analysisFor(1.6, 1.0) }, 20000);
    expect(result.hasCorrelatedMarkets).toBe(true);
    expect(result.adjusted).toBeGreaterThan(result.naive);
    expect(result.adjusted).toBeLessThanOrEqual(Math.min(0.5, 0.5));
    expect(result.combinedOdd).toBeCloseTo(Number((1 / result.adjusted).toFixed(2)), 2);
  });

  it('jogos independentes mantêm probabilidade conjunta próxima do produto', () => {
    const selections = [
      selection({ id: 's1', matchId: 'm1', marketId: '1X2_H', probability: 0.5 }),
      selection({ id: 's2', matchId: 'm2', marketId: '1X2_A', probability: 0.4 }),
    ];
    const result = correlatedJointProbability(
      selections,
      { m1: analysisFor(1.2, 1.2), m2: analysisFor(0.9, 1.4) },
      12000,
    );
    expect(result.hasCorrelatedMarkets).toBe(false);
    expect(Math.abs(result.adjusted - result.naive)).toBeLessThan(0.03);
  });

  it('avalia mercados e boletins contra resultados reais', () => {
    const finished = [{
      id: 'm1',
      homeScore: 2,
      awayScore: 1,
      status: 'post',
    }] as unknown as RealMatch[];
    expect(evaluateSelection({ marketId: '1X2_H' }, finished[0]!)).toBe(true);
    expect(evaluateSelection({ marketId: 'OU_3.5_OVER' }, finished[0]!)).toBe(false);
    expect(evaluateSelection({ marketId: '1X2_H' }, { status: 'pre' } as unknown as RealMatch)).toBeUndefined();

    const slip: SavedSlip = {
      id: 'slip1',
      name: 'Boletim #1',
      createdAt: '2026-12-26T14:00:00.000Z',
      selections: [selection({ id: 's1', marketId: '1X2_H' }), selection({ id: 's2', marketId: 'BTTS_YES' })],
      jointNaive: 0.25,
      jointAdjusted: 0.3,
      combinedOdd: 3.33,
      status: 'pendente',
      hits: 0,
      resolved: 0,
    };
    const predictions: PredictionRecord[] = slip.selections.map((item) => ({
      id: item.id,
      slipId: slip.id,
      matchId: item.matchId,
      matchLabel: item.matchLabel,
      marketId: item.marketId,
      marketLabel: item.marketLabel,
      probability: item.probability,
      odd: item.odd,
      savedAt: item.addedAt,
      resolved: false,
    }));
    const evaluated = evaluateSlip(slip, predictions, finished);
    expect(evaluated.slip.status).toBe('acertado');
    expect(evaluated.slip.hits).toBe(2);
    expect(evaluated.predictions.every((item) => item.resolved && item.actualScore === '2 - 1')).toBe(true);
    expect(binaryBrierScore(evaluated.predictions)).toBeCloseTo(0.25, 8);
  });
});
