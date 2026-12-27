import { useMemo, useState } from 'react';
import { AlertTriangle, Brain, Filter, Shield, TrendingUp } from 'lucide-react';
import { useRealData } from '../../app/useRealData';
import { assessRisk, buildMatchIntelligence, evaluateValue } from '../../core/intelligence/engine';
import { Badge, Button, Card, EmptyState } from '../components/Primitives';

function pct(v: number) { return `${(v*100).toFixed(1)}%`; }

export function IntelligencePage() {
  const real = useRealData('eng.1', true);
  const [league, setLeague] = useState<string>(real.leagueCode);
  const [minConfidence, setMinConfidence] = useState(0);
  const [status, setStatus] = useState<'all'|'pre'|'in'>('pre');
  const [marketOdd, setMarketOdd] = useState('');
  const [selectedMarketProb, setSelectedMarketProb] = useState<number | null>(null);
  const [selectedLabel, setSelectedLabel] = useState('');
  const [selectedId, setSelectedId] = useState('');

  const rows = useMemo(() => {
    const data = real.data;
    if (!data) return [];
    return data.matches
      .filter(m => status === 'all' ? m.status !== 'post' : m.status === status)
      .map(m => buildMatchIntelligence(m, data.matches, data.standings))
      .filter(r => r.confidence >= minConfidence)
      .sort((a,b)=> b.confidence - a.confidence || (b.topMarket?.probability ?? 0) - (a.topMarket?.probability ?? 0));
  }, [real.data, minConfidence, status]);

  const insights = rows.flatMap(r => r.insights.map(i => ({...i, match: `${r.home} vs ${r.away}`, league:r.leagueName}))).slice(0, 12);
  const oddNum = Number(marketOdd);
  const selected = rows.find(r => r.matchId === selectedId) ?? null;
  const selectedSample = selected ? Math.max(...selected.dataUsed.map(x=>{const m=x.match(/: (\d+)/); return m?Number(m[1]):0;}),0) : 0;
  const value = selectedMarketProb != null && Number.isFinite(oddNum) && oddNum > 1
    ? evaluateValue(selectedMarketProb, oddNum, selected?.confidence ?? 50, selectedSample || 10)
    : null;

  return (
    <div className="space-y-5">
      <section className="cinema-panel rounded-[24px] p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#C8FF00]/10 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2"><Badge tone="neon"><Brain size={12}/>Centro de Inteligência</Badge><Badge tone="blue">Dados reais</Badge></div>
            <h1 className="mt-2 text-2xl sm:text-4xl font-black tracking-tight text-white">Inteligência <span className="text-[#dfff5a]">futebolística</span></h1>
            <p className="mt-2 max-w-2xl text-sm text-[#8A97A6]">Tendências, confiança, risco e probabilidades calculadas com dados reais disponíveis. Sem odds de mercado inventadas.</p>
          </div>
          <Button variant="secondary" onClick={real.reload}>Atualizar</Button>
        </div>
      </section>

      <Card className="p-4">
        <div className="flex items-center gap-2 mb-3 text-sm font-bold text-white"><Filter size={15} className="text-[#C8FF00]"/>Filtros</div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs text-[#8A97A6]">Competição
            <select value={league} onChange={(e)=>{ setLeague(e.target.value); real.setLeagueCode(e.target.value as any); }} className="mt-1 w-full rounded-xl border border-white/10 bg-[#0b1118]/80 px-3 py-2.5 text-sm text-white">
              {real.leagues.map(l=><option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          </label>
          <label className="text-xs text-[#8A97A6]">Estado
            <select value={status} onChange={(e)=>setStatus(e.target.value as any)} className="mt-1 w-full rounded-xl border border-white/10 bg-[#0b1118]/80 px-3 py-2.5 text-sm text-white">
              <option value="pre">Próximos</option>
              <option value="in">Em direto</option>
              <option value="all">Todos (exc. finalizados)</option>
            </select>
          </label>
          <label className="text-xs text-[#8A97A6]">Confiança mínima: {minConfidence}%
            <input type="range" min={0} max={90} value={minConfidence} onChange={(e)=>setMinConfidence(Number(e.target.value))} className="mt-3 w-full" />
          </label>
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="text-sm font-bold text-white">Jogos analisados</div>
            <Badge tone="neutral">{rows.length} jogos</Badge>
          </div>
          {real.loading ? <div className="text-sm text-[#8A97A6]">A carregar dados reais...</div> : rows.length === 0 ? <EmptyState title="Sem jogos para analisar" description="Não há jogos com os filtros atuais ou faltam dados." /> : (
            <div className="space-y-3">
              {rows.slice(0,12).map(r => (
                <button key={r.matchId} type="button" onClick={()=>{ setSelectedId(r.matchId); setSelectedMarketProb(r.topMarket?.probability ?? null); setSelectedLabel(`${r.home} vs ${r.away} — ${r.topMarket?.label ?? ''}`); }} className="w-full text-left rounded-2xl border border-white/8 bg-white/[0.02] p-4 hover:border-[#C8FF00]/20 transition">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-[#708195]">{r.leagueName}</div>
                      <div className="mt-1 text-sm font-bold text-white">{r.home} <span className="text-[#708195]">vs</span> {r.away}</div>
                      <div className="mt-1 text-[11px] text-[#8A97A6]">{r.topMarket ? `Mercado principal: ${r.topMarket.label} · ${pct(r.topMarket.probability)} · odd justa ${r.topMarket.odd.toFixed(2)}` : 'Sem mercado disponível'}</div>
                    </div>
                    <div className="text-right">
                      <div className={`text-sm font-black ${r.confidence>=70?'text-[#7dffca]':r.confidence>=45?'text-amber-300':'text-red-300'}`}>{r.confidence}%</div>
                      <div className="text-[10px] text-[#708195]">confiança</div>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="rounded-full border border-white/10 px-2 py-1 text-[10px] text-[#9aa8b7]">Incerteza {r.uncertainty}%</span>
                    {r.riskFlags.slice(0,2).map((f,i)=><span key={i} className="rounded-full border border-amber-400/20 bg-amber-400/8 px-2 py-1 text-[10px] text-amber-200">{f}</span>)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-4 sm:p-5">
            <div className="flex items-center gap-2 mb-3"><TrendingUp size={15} className="text-[#00ff9d]"/><div className="text-sm font-bold text-white">Tendências detetadas</div></div>
            {insights.length === 0 ? <p className="text-sm text-[#8A97A6]">Sem tendências suficientes para a amostra atual.</p> : (
              <div className="space-y-2">
                {insights.map(i => (
                  <div key={i.id} className="rounded-xl border border-white/8 bg-black/20 p-3">
                    <div className="flex items-center justify-between gap-2"><span className="text-[10px] uppercase tracking-wider text-[#708195]">{i.kind}</span><span className="text-[10px] text-[#708195]">n={i.sample}</span></div>
                    <div className="mt-1 text-xs font-semibold text-white">{i.team}</div>
                    <div className="mt-1 text-[11px] text-[#9aa8b7]">{i.text}</div>
                    <div className="mt-1 text-[10px] text-[#708195]">{i.evidence} · {i.match}</div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="flex items-center gap-2 mb-3"><Shield size={15} className="text-[#00d4ff]"/><div className="text-sm font-bold text-white">Avaliação de valor (manual)</div></div>
            <p className="text-[11px] text-[#8A97A6] mb-3">Seleciona um jogo acima e introduz uma odd real (fornecida por ti). O sistema compara com a probabilidade do modelo. Não usa odds inventadas.</p>
            <div className="text-[11px] text-[#c8d3df] mb-2 min-h-[18px]">{selectedLabel || 'Nenhum jogo selecionado.'}</div>
            <label className="text-xs text-[#8A97A6]">Odd real (manual)
              <input value={marketOdd} onChange={(e)=>setMarketOdd(e.target.value)} inputMode="decimal" placeholder="ex.: 1.95" className="mt-1 w-full rounded-xl border border-white/10 bg-[#0b1118]/80 px-3 py-2.5 text-sm text-white" />
            </label>
            {value && (() => {
              const sel = rows.find(r=>r.matchId===selectedId);
              const sampleN = sel?.dataUsed?.map((x:string)=>{const m=x.match(/: (\d+)/); return m?Number(m[1]):0;}) ?? [0];
              const risk = assessRisk({ confidence: sel?.confidence ?? 0, sample: Math.max(...sampleN,0), calibrationGapAbs: null, marketVolatility: null });
              return (
              <div className="mt-3 rounded-xl border border-white/8 bg-black/20 p-3 text-[11px]">
                <div className="flex items-center justify-between"><span className="text-[#8A97A6]">Prob. modelo</span><strong className="text-white">{pct(value.modelProb)}</strong></div>
                <div className="flex items-center justify-between mt-1"><span className="text-[#8A97A6]">Odd justa</span><strong className="text-white">{value.fairOdd.toFixed(2)}</strong></div>
                <div className="flex items-center justify-between mt-1"><span className="text-[#8A97A6]">Prob. implícita (odd)</span><strong className="text-white">{pct(value.impliedProb)}</strong></div>
                <div className="flex items-center justify-between mt-1"><span className="text-[#8A97A6]">Edge</span><strong className={value.edgePct>0?'text-[#7dffca]':'text-[#ffb4b4]'}>{value.edgePct.toFixed(2)} p.p.</strong></div>
                <div className="flex items-center justify-between mt-1"><span className="text-[#8A97A6]">EV teórico</span><strong className={value.evPct>0?'text-[#7dffca]':'text-[#ffb4b4]'}>{value.evPct.toFixed(2)}%</strong></div>
                <div className={`mt-2 rounded-lg px-2.5 py-2 ${value.verdict==='possível valor'?'bg-[#00ff9d]/10 text-[#7dffca]':value.verdict==='incerto'?'bg-amber-400/10 text-amber-200':'bg-white/5 text-[#c8d3df]'}`}>{value.verdict.toUpperCase()} — {value.reason}</div>
                <div className="mt-2 text-[10px] text-[#9aa8b7]">Risco: <strong className="text-white">{risk.level}</strong> ({risk.score}/100)</div>
                <ul className="mt-1 space-y-0.5 text-[10px] text-[#708195]">{value.assumptions.slice(0,3).map((a,i)=><li key={i}>• {a}</li>)}</ul>
                <ul className="mt-1 space-y-0.5 text-[10px] text-[#708195]">{risk.reasons.slice(0,2).map((a,i)=><li key={`r${i}`}>• {a}</li>)}</ul>
                <p className="mt-2 text-[10px] text-[#708195]">Não é recomendação de aposta nem garantia de lucro. Depende da qualidade do modelo e da amostra.</p>
              </div>
            ); })()}
          </Card>
        </div>
      </div>

      <div className="rounded-xl border border-white/8 bg-white/[0.02] p-4 text-[11px] leading-relaxed text-[#7f8ea0]">
        <div className="flex items-center gap-2 font-semibold text-amber-200 mb-1"><AlertTriangle size={13}/>Limitações</div>
        O modelo usa dados reais disponíveis (ESPN/classificação/jogos). Não inclui xG avançado, lesões, odds reais de mercado automáticas, nem dados de minutos/cartões/remates quando a fonte não fornece. As probabilidades são estimativas com incerteza.
      </div>
    </div>
  );
}
