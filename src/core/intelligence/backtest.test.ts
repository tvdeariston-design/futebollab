import { describe, expect, it } from 'vitest';
import { runWalkForwardBacktest } from './backtest';
import type { RealMatch, RealStandings } from '../realdata/types';

const standings: RealStandings = {
  leagueCode: 'eng.1', season: 2025, fetchedAt: '2026-01-01T00:00:00Z',
  rows: [
    { teamId:'1', teamName:'A', teamShortName:'A', rank:1, played:10, wins:7, draws:2, losses:1, goalsFor:20, goalsAgainst:8, points:23 },
    { teamId:'2', teamName:'B', teamShortName:'B', rank:2, played:10, wins:5, draws:3, losses:2, goalsFor:15, goalsAgainst:10, points:18 },
    { teamId:'3', teamName:'C', teamShortName:'C', rank:3, played:10, wins:3, draws:3, losses:4, goalsFor:12, goalsAgainst:14, points:12 },
    { teamId:'4', teamName:'D', teamShortName:'D', rank:4, played:10, wins:1, draws:2, losses:7, goalsFor:7, goalsAgainst:22, points:5 },
  ],
};

function mk(id:string,date:string,home:string,away:string,hs:number,as:number): RealMatch {
  return { id, leagueCode:'eng.1', leagueName:'Premier League', season:2025, date, status:'post', statusDetail:'FT', home:{id:home,name:home,shortName:home,abbreviation:home.slice(0,3).toUpperCase()}, away:{id:away,name:away,shortName:away,abbreviation:away.slice(0,3).toUpperCase()}, homeScore:hs, awayScore:as };
}

describe('walk-forward backtest', () => {
  it('does not leak future results into earlier predictions', () => {
    const base: RealMatch[] = [];
    const teams = ['1','2','3','4'];
    let seq = 0;
    for (let round=0; round<8; round++) {
      for (let i=0;i<teams.length;i++) for (let j=0;j<teams.length;j++) {
        if (i===j) continue;
        seq++;
        const day = String(Math.floor((seq-1)/3)+1).padStart(2,'0');
        const hour = String((seq%24)).padStart(2,'0');
        base.push(mk(`m-${round}-${i}-${j}`, `2025-01-${day}T${hour}:00:00Z`, teams[i]!, teams[j]!, 1, 0));
      }
    }
    const resA = runWalkForwardBacktest(base, null, { minHistory: 10, useCurrentStandings: false });
    const mutated = base.map(m => ({...m}));
    // mutate only the final 10 matches; predictions for earlier evaluated matches must remain identical
    for (let k=mutated.length-10;k<mutated.length;k++) { const m=mutated[k]!; mutated[k] = {...m, homeScore: 0, awayScore: 5}; }
    const resB = runWalkForwardBacktest(mutated, null, { minHistory: 10, useCurrentStandings: false });
    const cutoff = mutated[mutated.length-10]!.date;
    const a = resA.rows.filter(r => r.date < cutoff);
    const b = resB.rows.filter(r => r.date < cutoff);
    expect(a.length).toBeGreaterThan(10);
    for (let i=0;i<Math.min(a.length,b.length);i++) {
      expect(b[i]?.matchId).toBe(a[i]?.matchId);
      expect(b[i]?.pHome).toBeCloseTo(a[i]!.pHome, 10);
      expect(b[i]?.pOver25).toBeCloseTo(a[i]!.pOver25 as number, 10);
    }
  });

  it('uses only past matches and returns metrics', () => {
    const matches: RealMatch[] = [];
    const teams = ['1','2','3','4'];
    let day = 1;
    for (let round=0; round<10; round++) {
      for (let i=0;i<teams.length;i++) for (let j=0;j<teams.length;j++) {
        if (i===j) continue;
        matches.push(mk(`m-${round}-${i}-${j}`, `2025-01-${String(day).padStart(2,'0')}T12:00:00Z`, teams[i]!, teams[j]!, (i+round)%3, (j+round)%2));
        day = day>=28?1:day+1;
      }
    }
    const res = runWalkForwardBacktest(matches, standings, { minHistory: 10, useCurrentStandings: false });
    expect(res.sample).toBeGreaterThan(0);
    expect(res.brier1x2).not.toBeNull();
    expect(res.baselineBrier1x2).not.toBeNull();
    expect(res.logLoss1x2).not.toBeNull();
    expect(res.accuracy1x2).not.toBeNull();
    expect(res.rows.every(r => r.date >= '2025-01-01')).toBe(true);
    expect(res.config.usedCurrentStandings).toBe(false);
    expect(res.markets.length).toBeGreaterThan(5);
    const over25 = res.markets.find(m=>m.market==='OU_2.5_OVER');
    expect(over25).toBeTruthy();
    expect(over25?.sample).toBe(res.sample);
    expect(over25?.bins.length).toBe(10);
  });
});
