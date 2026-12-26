import { useCallback, useEffect, useState } from 'react';
import { loadRealData, REAL_LEAGUES } from '../core/realdata/espn';
import type { RealDataSet, RealLeagueCode } from '../core/realdata/types';

export function useRealData(initialLeague: RealLeagueCode = 'eng.1', enabled = true) {
  const [leagueCode, setLeagueCode] = useState<RealLeagueCode>(initialLeague);
  const [data, setData] = useState<RealDataSet | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (code: RealLeagueCode, force = false) => {
    if (force) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const result = await loadRealData(code, {
        fetchImpl: fetch,
        useCache: !force,
      });
      setData(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha ao carregar dados reais.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    void load(leagueCode);
  }, [enabled, leagueCode, load]);

  return {
    leagueCode,
    setLeagueCode,
    leagues: REAL_LEAGUES,
    data,
    loading,
    refreshing,
    error,
    reload: () => void load(leagueCode, true),
  };
}
