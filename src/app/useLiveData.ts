import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadRealData, REAL_LEAGUES } from '../core/realdata/espn';
import type { RealDataSet, RealLeague, RealMatch } from '../core/realdata/types';

export interface LiveLeagueState {
  league: RealLeague;
  data: RealDataSet | null;
  error: string | null;
}

export interface LiveMatch extends RealMatch {
  leagueCountry: string;
  leagueShortName: string;
}

function isLiveMatch(match: RealMatch): boolean {
  return match.status === 'in';
}

async function mapWithConcurrency<T, R>(items: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length) as R[];
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = index++;
      results[current] = await fn(items[current]!);
    }
  });
  await Promise.all(workers);
  return results;
}

export function useLiveData(enabled = true, refreshMs = 180000) {
  const [states, setStates] = useState<LiveLeagueState[]>(() => REAL_LEAGUES.map((league) => ({ league, data: null, error: null })));
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => () => { mounted.current = false; }, []);

  const load = useCallback(async (force = false) => {
    if (force) setRefreshing(true); else setLoading(true);
    const next = await mapWithConcurrency(REAL_LEAGUES, 3, async (league) => {
      try {
        const data = await loadRealData(league.code, { fetchImpl: fetch, useCache: !force });
        return { league, data, error: null } as LiveLeagueState;
      } catch (cause) {
        return { league, data: null, error: cause instanceof Error ? cause.message : 'Falha ao carregar liga.' } as LiveLeagueState;
      }
    });
    if (!mounted.current) return;
    setStates(next);
    const stamps = next.flatMap((s) => s.data?.fetchedAt ? [s.data.fetchedAt] : []);
    setLastUpdated(stamps.sort().at(-1) ?? new Date().toISOString());
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    if (!enabled) { setLoading(false); return; }
    void load(false);
  }, [enabled, load]);

  useEffect(() => {
    if (!enabled) return;
    const id = window.setInterval(() => { void load(true); }, refreshMs);
    return () => window.clearInterval(id);
  }, [enabled, load, refreshMs]);

  const matches = useMemo<LiveMatch[]>(() => {
    const byId = new Map<string, LiveMatch>();
    for (const state of states) {
      for (const match of state.data?.matches ?? []) {
        byId.set(`${match.leagueCode}:${match.id}`, {
          ...match,
          leagueCountry: state.league.country,
          leagueShortName: state.league.shortName,
        });
      }
    }
    return [...byId.values()];
  }, [states]);

  const liveMatches = useMemo(() => matches.filter(isLiveMatch), [matches]);
  const errors = useMemo(() => states.filter((s) => s.error && !s.data).map((s) => ({ league: s.league.name, message: s.error! })), [states]);
  const sourceStates = useMemo(() => states.map((s) => ({
    league: s.league,
    ok: !!s.data && !s.error,
    source: s.data?.source ?? null,
    count: s.data?.matches.length ?? 0,
    liveCount: (s.data?.matches ?? []).filter(isLiveMatch).length,
    error: s.error,
  })), [states]);

  return {
    leagues: REAL_LEAGUES,
    states,
    sourceStates,
    matches,
    liveMatches,
    loading,
    refreshing,
    errors,
    lastUpdated,
    reload: () => void load(true),
  };
}
