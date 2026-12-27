import { Badge, Card } from '../components/Primitives';
import { binaryBrierScore, logLossSimples } from '../../core/slip/model';
import { useRealData } from '../../app/useRealData';
import { useSlip } from '../../app/useSlip';
import { runWalkForwardBacktest } from '../../core/intelligence/backtest';
import type { MarketMetric } from '../../core/intelligence/backtest';
import { useMemo } from 'react';

function BinTable({ market }: { market?: MarketMetric }) {
  if (!market) return <div className="text-xs text-[#8A97A6]">Sem dados.</div>;
  const rows = market.bins.filter(b => b.count > 0);
  if (rows.length === 0) return <div className="text-xs text-[#8A97A6]">Sem bins com amostra.</div>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[11px]">
        <thead><tr className="border-b border-white/10 text-[#708195]"><th className="py-1.5 pr-2">Intervalo</th><th className="py-1.5 pr-2">n</th><th className="py-1.5 pr-2">Prev.</th><th className="py-1.5 pr-2">Obs.</th><th className="py-1.5">Gap</th></tr></thead>
        <tbody>
          {rows.map(b => (
            <tr key={b.bin} className="border-b border-white/5 text-[#dbe5f2]">
              <td className="py-1.5 pr-2">{b.bin}</td>
              <td className="py-1.5 pr-2">{b.count}</td>
              <td className="py-1.5 pr-2">{b.avgPredicted!=null?`${(b.avgPredicted*100).toFixed(1)}%`:'—'}</td>
              <td className="py-1.5 pr-2">{b.observedRate!=null?`${(b.observedRate*100).toFixed(1)}%`:'—'}</td>
              <td className={`py-1.5 ${b.gap!=null && Math.abs(b.gap)>=0.1 ? 'text-amber-300' : 'text-[#8A97A6]'}`}>{b.gap!=null?`${b.gap>0?'+':''}${(b.gap*100).toFixed(1)} p.p.`:'—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {market.insufficient && <div className="mt-2 text-[10px] text-amber-300">Amostra pequena (&lt;30): bins instáveis.</div>}
    </div>
  );
}

export function PerformancePage() {
  const { data } = useRealData('eng.1');
  const { predictions } = useSlip(data);

  const resolved = predictions.filter((p) => p.resolved);
  const hitCount = resolved.filter((p) => p.hit).length;
  const total = resolved.length;
  const brierScore = binaryBrierScore(resolved);
  const logLoss = logLossSimples(resolved);

  const backtest = useMemo(() => {
    if (!data?.matches?.length) return null;
    return runWalkForwardBacktest(data.matches, data.standings, { minHistory: 12, useCurrentStandings: false });
  }, [data]);
  const backtestEvolution = useMemo(() => {
    if (!backtest || backtest.rows.length < 20) return null;
    const mid = Math.floor(backtest.rows.length / 2);
    const a = backtest.rows.slice(0, mid);
    const b = backtest.rows.slice(mid);
    const calc = (rows: typeof backtest.rows) => {
      const brier = rows.length ? rows.reduce((acc,r)=>{const oH=r.actual==='H'?1:0,oD=r.actual==='D'?1:0,oA=r.actual==='A'?1:0; return acc + (r.pHome-oH)**2 + (r.pDraw-oD)**2 + (r.pAway-oA)**2;},0)/rows.length : null;
      const log = rows.length ? rows.reduce((acc,r)=>{const p=r.actual==='H'?r.pHome:r.actual==='D'?r.pDraw:r.pAway; const pp=Math.max(0.0001,Math.min(0.9999,p)); return acc - Math.log(pp);},0)/rows.length : null;
      return { n: rows.length, brier, log, start: rows[0]?.date, end: rows[rows.length-1]?.date };
    };
    return { first: calc(a), second: calc(b) };
  }, [backtest]);

  const accuracy = total > 0 ? (hitCount / total) * 100 : null;

  const kpis = [
    { label: 'Previsões avaliadas', value: String(total), hint: total ? 'amostra real' : 'sem amostra', accent: '#fff' },
    { label: 'Acertos', value: String(hitCount), hint: total ? `${((hitCount/total)*100).toFixed(1)}%` : 'aguarda resolução', accent: '#00ff9d' },
    { label: 'Taxa de acerto', value: accuracy !== null ? `${accuracy.toFixed(1)}%` : '—', hint: 'apenas previsões resolvidas', accent: '#00d4ff' },
    { label: 'Índice Brier', value: brierScore !== null ? brierScore.toFixed(4) : '—', hint: brierScore !== null ? 'menor = melhor calibração' : 'dados insuficientes', accent: '#00ff9d' },
    { label: 'Log Loss', value: logLoss !== null ? logLoss.toFixed(4) : '—', hint: logLoss !== null ? 'menor = melhor' : 'dados insuficientes', accent: '#00d4ff' },
  ];

  const calibrationBins: Array<{range: string; count: number; observed: number; expected: number}> = [];
  if (resolved.length > 0) {
    for (let i = 0; i < 10; i++) {
      const min = i * 0.1; const max = min + 0.1;
      const bin = resolved.filter((p) => p.probability > min && p.probability <= max);
      if (bin.length > 0) {
        calibrationBins.push({
          range: `${(min * 100).toFixed(0)}-${(max * 100).toFixed(0)}%`,
          count: bin.length,
          observed: bin.filter((p) => p.hit).length / bin.length,
          expected: bin.reduce((s,p)=>s+p.probability,0)/bin.length,
        });
      }
    }
  }

  return (
    <div className="space-y-6">
      <section className="cinema-panel rounded-[28px] p-6 sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#00d4ff]/10 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#00d4ff]">Centro de desempenho</div>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-4xl">DESEMPENHO <span className="bg-[linear-gradient(90deg,#00ff9d,#00d4ff)] bg-clip-text text-transparent">ESTATÍSTICO</span></h1>
            <p className="mt-2 max-w-2xl text-sm text-[#8A97A6]">Métricas calculadas apenas sobre previsões reais resolvidas. Sem dados fictícios.</p>
          </div>
          <Badge tone={total > 0 ? 'neon' : 'amber'}>{total > 0 ? 'Amostra real ativa' : 'Amostra insuficiente'}</Badge>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {kpis.map((k) => (
          <Card key={k.label} className="p-5 hover-lift">
            <div className="text-[11px] uppercase tracking-wider text-[#7f8ea0]">{k.label}</div>
            <div className="mt-3 text-3xl font-black tabular-nums" style={{color:k.accent}}>{k.value}</div>
            <div className="mt-2 text-[11px] text-[#6f7f91]">{k.hint}</div>
          </Card>
        ))}
      </div>

      {backtest && (
        <Card className="p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-white">Backtest walk-forward (sem fuga de dados)</h3>
              <p className="text-xs text-[#8A97A6] mt-1">Cada jogo é avaliado usando apenas jogos anteriores da janela. Classificação atual não usada no backtest por defeito.</p>
            </div>
            <Badge tone={backtest.sample >= 30 ? 'neon' : 'amber'}>n={backtest.sample}</Badge>
          </div>
          {backtest.sample === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 p-6 text-sm text-[#8A97A6]">Amostra insuficiente para backtest nesta janela de dados.</div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-[10px] uppercase tracking-wider text-[#708195]">Brier 1X2 (modelo)</div><div className="mt-1 text-lg font-black text-white">{backtest.brier1x2?.toFixed(4) ?? '—'}</div></div>
                <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-[10px] uppercase tracking-wider text-[#708195]">Brier 1X2 (baseline 1/3)</div><div className="mt-1 text-lg font-black text-white">{backtest.baselineBrier1x2?.toFixed(4) ?? '—'}</div></div>
                <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-[10px] uppercase tracking-wider text-[#708195]">Log Loss 1X2</div><div className="mt-1 text-lg font-black text-white">{backtest.logLoss1x2?.toFixed(4) ?? '—'}</div></div>
                <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-[10px] uppercase tracking-wider text-[#708195]">Acerto 1X2</div><div className="mt-1 text-lg font-black text-[#7dffca]">{backtest.accuracy1x2 != null ? `${(backtest.accuracy1x2*100).toFixed(1)}%` : '—'}</div></div>
              </div>

              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-white">Calibração por mercado (janela real)</h4>
                  <span className="text-[10px] text-[#708195]">baseline = taxa base observada</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-xs">
                    <thead><tr className="border-b border-white/10 text-[#708195]"><th className="py-2 pr-2">Mercado</th><th className="py-2 pr-2">n</th><th className="py-2 pr-2">Prev. média</th><th className="py-2 pr-2">Observado</th><th className="py-2 pr-2">Brier</th><th className="py-2 pr-2">LogLoss</th><th className="py-2 pr-2">Baseline Brier</th><th className="py-2 pr-2">Erro calib.</th><th className="py-2">Nota</th></tr></thead>
                    <tbody>
                      {backtest.markets.map(m => (
                        <tr key={m.market} className="border-b border-white/5 text-[#dbe5f2]">
                          <td className="py-2 pr-2 font-medium text-white">{m.label}</td>
                          <td className="py-2 pr-2">{m.sample}</td>
                          <td className="py-2 pr-2">{m.avgPredicted!=null?`${(m.avgPredicted*100).toFixed(1)}%`:'—'}</td>
                          <td className="py-2 pr-2">{m.observedRate!=null?`${(m.observedRate*100).toFixed(1)}%`:'—'}</td>
                          <td className="py-2 pr-2">{m.brier?.toFixed(4) ?? '—'}</td>
                          <td className="py-2 pr-2">{m.logLoss?.toFixed(4) ?? '—'}</td>
                          <td className="py-2 pr-2">{m.baselineBrier?.toFixed(4) ?? '—'}</td>
                          <td className="py-2 pr-2">{m.calibrationError!=null?`${(m.calibrationError*100).toFixed(1)} p.p.`:'—'}</td>
                          <td className="py-2">{m.insufficient ? <span className="text-amber-300">amostra pequena</span> : (m.skillVsBaseline!=null && m.skillVsBaseline>0 ? <span className="text-[#7dffca]">acima do baseline</span> : <span className="text-[#8A97A6]">sem ganho claro</span>)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mt-5 grid gap-4 lg:grid-cols-2">
                <div>
                  <h4 className="mb-2 text-sm font-bold text-white">Calibração por bins (Over 2.5)</h4>
                  <BinTable market={backtest.markets.find(m=>m.market==='OU_2.5_OVER')} />
                </div>
                <div>
                  <h4 className="mb-2 text-sm font-bold text-white">Calibração por bins (Vitória casa)</h4>
                  <BinTable market={backtest.markets.find(m=>m.market==='HOME_WIN')} />
                </div>
              </div>

              {backtestEvolution && (
                <div className="mt-4 rounded-xl border border-white/8 bg-black/20 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-[#708195] mb-2">Evolução (1.ª vs 2.ª metade da janela)</div>
                  <div className="grid gap-2 sm:grid-cols-2 text-[11px] text-[#c8d3df]">
                    <div className="rounded-lg border border-white/8 p-2.5"><div className="text-[#708195]">1.ª metade (n={backtestEvolution.first.n})</div><div>Brier 1X2: {backtestEvolution.first.brier?.toFixed(4) ?? '—'}</div><div>LogLoss: {backtestEvolution.first.log?.toFixed(4) ?? '—'}</div></div>
                    <div className="rounded-lg border border-white/8 p-2.5"><div className="text-[#708195]">2.ª metade (n={backtestEvolution.second.n})</div><div>Brier 1X2: {backtestEvolution.second.brier?.toFixed(4) ?? '—'}</div><div>LogLoss: {backtestEvolution.second.log?.toFixed(4) ?? '—'}</div></div>
                  </div>
                  <p className="mt-2 text-[10px] text-[#708195]">Comparação simples dentro da mesma janela carregada; não substitui validação externa.</p>
                </div>
              )}

              <div className="mt-4 rounded-xl border border-white/8 bg-black/20 p-3">
                <div className="text-[10px] uppercase tracking-wider text-[#708195] mb-2">Limitações / auditoria</div>
                <ul className="space-y-1 text-[11px] text-[#9aa8b7]">
                  {backtest.limitations.map((l,i)=><li key={i}>• {l}</li>)}
                </ul>
              </div>
            </>
          )}
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white">Calibração por intervalo</h3>
              <p className="text-xs text-[#8A97A6] mt-1">Probabilidade prevista vs. taxa real observada.</p>
            </div>
          </div>
          {calibrationBins.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 p-8 text-center text-sm text-[#8A97A6]">Sem dados suficientes para calibração. As previsões precisam de ser resolvidas.</div>
          ) : (
            <div className="space-y-3">
              {calibrationBins.map((bin) => (
                <div key={bin.range} className="grid grid-cols-[72px_1fr_52px] items-center gap-3 text-xs">
                  <span className="text-[#9aa8b7]">{bin.range}</span>
                  <div className="relative h-2.5 rounded-full bg-white/8 overflow-hidden">
                    <div className="absolute inset-y-0 left-0 rounded-full bg-[#00d4ff]/35" style={{width:`${bin.expected*100}%`}} />
                    <div className="absolute inset-y-0 left-0 rounded-full bg-[#00ff9d]" style={{width:`${bin.observed*100}%`, boxShadow:'0 0 10px rgba(0,255,157,0.35)'}} />
                  </div>
                  <span className="text-right text-[#cfe9dd]">{(bin.observed*100).toFixed(0)}%</span>
                  <div className="col-span-3 -mt-2 pl-[84px] text-[10px] text-[#6f7f91]">n={bin.count} · esperado {(bin.expected*100).toFixed(0)}%</div>
                </div>
              ))}
              <div className="flex gap-4 pt-2 text-[10px] text-[#7f8ea0]"><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#00ff9d]"/>Observado</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#00d4ff]/50"/>Esperado</span></div>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h3 className="text-base font-bold text-white">Evolução temporal</h3>
          <p className="text-xs text-[#8A97A6] mt-1 mb-4">Evolução diária/semanal/mensal requer histórico de avaliações acumulado.</p>
          {resolved.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 p-8 text-center text-sm text-[#8A97A6]">Sem avaliações resolvidas ainda. Quando houver previsões resolvidas, a evolução será calculada automaticamente a partir desses registos reais.</div>
          ) : (
            <div className="space-y-3">
              {resolved.slice(0,8).map((p, i) => (
                <div key={p.id || i} className="flex items-center justify-between gap-3 rounded-xl border border-white/7 bg-white/[0.02] px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-white truncate">{p.matchLabel || p.marketLabel || 'Previsão'}</div>
                    <div className="text-[10px] text-[#708195]">{p.marketLabel} · prob {(p.probability*100).toFixed(0)}%</div>
                  </div>
                  <Badge tone={p.hit ? 'neon' : 'red'}>{p.hit ? 'Certa' : 'Errada'}</Badge>
                </div>
              ))}
              <p className="text-[11px] text-[#6f7f91]">A mostrar últimas {Math.min(8,resolved.length)} avaliações resolvidas (dados reais).</p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
