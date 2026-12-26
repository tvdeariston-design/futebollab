import { createRng } from '../simulation/rng';
import { marketMatchesScore, sampleScoreIndex, theoreticalOdd } from '../probability/model';
import type { MatchAnalysis } from '../probability/types';
import type { RealLeagueCode, RealMatch } from '../realdata/types';

export interface SlipSelection {
  id: string;
  matchId: string;
  leagueCode: RealLeagueCode;
  matchLabel: string;
  kickoff: string;
  marketId: string;
  marketLabel: string;
  probability: number;
  odd: number;
  addedAt: string;
}

export interface SavedSlip {
  id: string;
  name: string;
  createdAt: string;
  selections: SlipSelection[];
  jointNaive: number;
  jointAdjusted: number;
  combinedOdd: number;
  status: 'pendente' | 'acertado' | 'falhado' | 'parcial';
  hits: number;
  resolved: number;
}

export interface PredictionRecord {
  id: string;
  slipId: string;
  matchId: string;
  matchLabel: string;
  marketId: string;
  marketLabel: string;
  probability: number;
  odd: number;
  savedAt: string;
  modelVersion?: string;
  predictedAt?: string;
  actualScore?: string;
  resolved: boolean;
  hit?: boolean;
}

export const MODEL_VERSION = 'futebollab-3.0';

function clampProbability(p: number): number {
  return Math.max(0.01, Math.min(0.99, p));
}

export function naiveJointProbability(selections: readonly SlipSelection[]): number {
  return selections.reduce((product, item) => product * Math.max(0, Math.min(1, clampProbability(item.probability))), 1);
}

export interface JointProbabilityResult {
  naive: number;
  adjusted: number;
  combinedOdd: number;
  hasCorrelatedMarkets: boolean;
  draws: number;
}

export function correlatedJointProbability(
  selections: readonly SlipSelection[],
  analysisByMatch: Record<string, MatchAnalysis | undefined> = {},
  draws = 20000,
  seed = 2026,
): JointProbabilityResult {
  if (selections.length === 0) {
    return { naive: 1, adjusted: 1, combinedOdd: 1, hasCorrelatedMarkets: false, draws: 0 };
  }
  const byMatch = new Map<string, SlipSelection[]>();
  for (const selection of selections) {
    byMatch.set(selection.matchId, [...(byMatch.get(selection.matchId) ?? []), selection]);
  }
  const hasCorrelatedMarkets = [...byMatch.values()].some((group) => group.length > 1);
  const matchIds = [...byMatch.keys()];
  const hitBits = new Map<string, Uint8Array>();
  const rng = createRng(seed);

  for (let matchIndex = 0; matchIndex < matchIds.length; matchIndex += 1) {
    const matchId = matchIds[matchIndex]!;
    const group = byMatch.get(matchId)!;
    const analysis = analysisByMatch[matchId];
    for (const selection of group) hitBits.set(selection.id, new Uint8Array(draws));

    for (let draw = 0; draw < draws; draw += 1) {
      if (analysis) {
        const [homeGoals, awayGoals] = sampleScoreIndex(analysis.matrix, rng.next());
        for (const selection of group) {
          if (marketMatchesScore(selection.marketId, homeGoals, awayGoals)) {
            hitBits.get(selection.id)![draw] = 1;
          }
        }
      } else {
        for (const selection of group) {
          if (rng.next() < clampProbability(selection.probability)) hitBits.get(selection.id)![draw] = 1;
        }
      }
    }
  }

  let jointHits = 0;
  for (let draw = 0; draw < draws; draw += 1) {
    let allHit = true;
    for (const selection of selections) {
      if (hitBits.get(selection.id)![draw] !== 1) {
        allHit = false;
        break;
      }
    }
    if (allHit) jointHits += 1;
  }

  const adjusted = jointHits / draws;
  return {
    naive: naiveJointProbability(selections),
    adjusted,
    combinedOdd: theoreticalOdd(adjusted),
    hasCorrelatedMarkets,
    draws,
  };
}

export function evaluateSelection(selection: Pick<SlipSelection, 'marketId'>, match: RealMatch): boolean | undefined {
  if (match.status !== 'post' || match.homeScore === undefined || match.awayScore === undefined) return undefined;
  return marketMatchesScore(selection.marketId, match.homeScore, match.awayScore);
}

export function evaluateSlip(
  slip: SavedSlip,
  predictions: readonly PredictionRecord[],
  finishedMatches: readonly RealMatch[],
): { slip: SavedSlip; predictions: PredictionRecord[] } {
  const byId = new Map(finishedMatches.map((match) => [match.id, match]));
  const modelVersion = MODEL_VERSION;
  const updatedPredictions = predictions.map((prediction) => {
    // Skip data leakage check for already-resolved predictions
    if (prediction.resolved) return prediction;

    const match = byId.get(prediction.matchId);
    if (!match) return prediction;

    // Prevent data leakage: don't use post-match data to evaluate pre-match predictions
    // Only block if match is pre and prediction is not yet resolved
    if (match.status === 'pre' && !prediction.resolved) return prediction;

    const hit = evaluateSelection(prediction, match);
    if (hit === undefined) return prediction;

    return {
      ...prediction,
      modelVersion,
      predictedAt: new Date().toISOString(),
      resolved: true,
      hit,
      actualScore: `${match.homeScore} - ${match.awayScore}`,
    };
  });
  const slipPredictions = updatedPredictions.filter((item) => item.slipId === slip.id);
  const resolved = slipPredictions.filter((item) => item.resolved);
  const hits = resolved.filter((item) => item.hit).length;
  let status: SavedSlip['status'] = 'pendente';
  if (resolved.length > 0 && resolved.length === slip.selections.length) {
    status = hits === resolved.length ? 'acertado' : 'falhado';
  } else if (resolved.length > 0) {
    status = 'parcial';
  }
  return { slip: { ...slip, hits, resolved: resolved.length, status }, predictions: updatedPredictions };
}

export function binaryBrierScore(predictions: readonly PredictionRecord[]): number | null {
  const resolved = predictions.filter((item) => item.resolved && item.hit !== undefined);
  if (resolved.length === 0) return null;
  return resolved.reduce((sum, item) => sum + (item.probability - (item.hit ? 1 : 0)) ** 2, 0) / resolved.length;
}

export function logLossSimples(predictions: readonly PredictionRecord[]): number | null {
  const resolved = predictions.filter((item) => item.resolved && item.hit !== undefined);
  if (resolved.length === 0) return null;
  return resolved.reduce((sum, item) => {
    const p = Math.max(0.001, Math.min(0.999, item.probability));
    const hit = item.hit ? 1 : 0;
    return sum - (hit * Math.log(p) + (1 - hit) * Math.log(1 - p));
  }, 0) / resolved.length;
}
