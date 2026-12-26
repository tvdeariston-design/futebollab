import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { analyzeMatch } from '../core/probability/model';
import type { MatchAnalysis } from '../core/probability/types';
import type { RealDataSet } from '../core/realdata/types';
import {
  correlatedJointProbability,
  evaluateSlip,
  type PredictionRecord,
  type SavedSlip,
  type SlipSelection,
} from '../core/slip/model';
import { deleteSlip, listPredictions, listSlips, savePredictions, saveSlip } from '../core/storage/realStorage';

export function useSlip(data: RealDataSet | null) {
  const [draft, setDraft] = useState<SlipSelection[]>([]);
  const [slips, setSlips] = useState<SavedSlip[]>([]);
  const [predictions, setPredictions] = useState<PredictionRecord[]>([]);
  const [ready, setReady] = useState(false);
  const lastSignature = useRef('');

  useEffect(() => {
    void Promise.all([listSlips(), listPredictions()]).then(([storedSlips, storedPredictions]) => {
      setSlips(storedSlips);
      setPredictions(storedPredictions);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready || !data) return;
    const finished = data.matches.filter((match) => match.status === 'post');
    const signature = finished.map((match) => `${match.id}:${match.homeScore}-${match.awayScore}`).join('|');
    if (!signature || signature === lastSignature.current) return;
    lastSignature.current = signature;

    let nextPredictions = predictions;
    const nextSlips = slips.map((slip) => {
      const evaluated = evaluateSlip(slip, nextPredictions, finished);
      nextPredictions = evaluated.predictions;
      return evaluated.slip;
    });
    setSlips(nextSlips);
    setPredictions(nextPredictions);
    void Promise.all([
      ...nextSlips.map((slip) => saveSlip(slip)),
      savePredictions(nextPredictions.filter((item) => item.resolved)),
    ]);
  }, [ready, data, slips, predictions]);

  const analysesByMatch = useMemo(() => {
    const map: Record<string, MatchAnalysis | undefined> = {};
    if (!data) return map;
    for (const match of data.matches) {
      if (match.status !== 'post') map[match.id] = analyzeMatch(match, data.standings, data.matches) ?? undefined;
    }
    return map;
  }, [data]);

  const joint = useMemo(
    () => correlatedJointProbability(draft, analysesByMatch),
    [draft, analysesByMatch],
  );

  const addSelection = useCallback((selection: SlipSelection) => {
    setDraft((current) => current.some((item) => item.id === selection.id) ? current : [...current, selection]);
  }, []);

  const removeSelection = useCallback((id: string) => {
    setDraft((current) => current.filter((item) => item.id !== id));
  }, []);

  const clearDraft = useCallback(() => setDraft([]), []);

  const saveCurrentSlip = useCallback(async (name: string) => {
    if (draft.length === 0) return;
    const slip: SavedSlip = {
      id: `slip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim() || `Boletim virtual ${new Date().toLocaleDateString('pt-PT')}`,
      createdAt: new Date().toISOString(),
      selections: draft,
      jointNaive: joint.naive,
      jointAdjusted: joint.adjusted,
      combinedOdd: joint.combinedOdd,
      status: 'pendente',
      hits: 0,
      resolved: 0,
    };
    const records: PredictionRecord[] = draft.map((item) => ({
      id: `${slip.id}:${item.id}`,
      slipId: slip.id,
      matchId: item.matchId,
      matchLabel: item.matchLabel,
      marketId: item.marketId,
      marketLabel: item.marketLabel,
      probability: item.probability,
      odd: item.odd,
      savedAt: slip.createdAt,
      resolved: false,
    }));
    await saveSlip(slip);
    await savePredictions(records);
    setSlips((current) => [slip, ...current]);
    setPredictions((current) => [...records, ...current]);
    setDraft([]);
  }, [draft, joint]);

  const removeSavedSlip = useCallback(async (slipId: string) => {
    await deleteSlip(slipId);
    setSlips((current) => current.filter((item) => item.id !== slipId));
    setPredictions((current) => current.filter((item) => item.slipId !== slipId));
  }, []);

  return {
    draft,
    slips,
    predictions,
    joint,
    analysesByMatch,
    addSelection,
    removeSelection,
    clearDraft,
    saveCurrentSlip,
    removeSavedSlip,
  };
}
