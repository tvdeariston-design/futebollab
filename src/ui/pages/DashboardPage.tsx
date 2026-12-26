import { useEffect, useMemo, useState } from 'react';
import { Activity, Clock3, Flame, Radar, Radio, RefreshCw, Shield, Signal, Target, Trophy, Zap } from 'lucide-react';
import { analyzeMatch } from '../../core/probability/model';
import type { MatchAnalysis } from '../../core/probability/types';
import type { RealMatch } from '../../core/realdata/types';
import { useRealData } from '../../app/useRealData';
import { useSlip } from '../../app/useSlip';
import { binaryBrierScore, logLossSimples } from '../../core/slip/model';
import { Badge, Button, Card, EmptyState } from '../components/Primitives';
import { KPIStatCard, ProbabilityBar, PitchPanel } from '../components/FutebolLabUI';
import { WatchLiveButton } from '../components/WatchLiveButton';

function fmtDate(v: string) {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleString('pt-PT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}
function pct(v: number) { return `${(v * 100).toFixed(0)}%`; }
function crest(logo?: string, name?: string, size = 'h-10 w-10') {
  return logo ? <img src={logo} alt={name ?? ''} loading="lazy" className={`${size} object-contain drop-shadow-[0_0_12px_rgba(255,255,255,0.08)]`} /> : <div className={`${size} rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[10px] font-bold text-[#8A97A6]`}>{(name ?? '—').slice(0,2).toUpperCase()}</div>;
}
function statusPill(m: RealMatch) {
  if (m.status === 'in') return <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00ff9d]/30 bg-[#00ff9d]/10 px-2.5 py-1 text-[10px] font-bold text-[#7dffca]"><span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" />{m.clock || 'AO VIVO'}</span>;
  if (m.status === 'post') return <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-[#9aa8b7]">FINAL</span>;
  return <span className="rounded-full border border-[#00d4ff]/25 bg-[#00d4ff]/8 px-2.5 py-1 text-[10px] font-semibold text-[#8beaff]">{fmtDate(m.date)}</span>;
}
function mkt(analysis: MatchAnalysis | null | undefined, id: string) { return analysis?.markets.find((m)=>m.id===id)?.probability ?? null; }

export function DashboardPage(_props?: any) {
  const real = useRealData('eng.1', true);
  const slip = useSlip(real.data);
  const [league, setLeague] = useState(real.leagueCode);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'all' | 'live' | 'upcoming' | 'finished'>('all');

  useEffect(() => { setLeague(real.leagueCode); }, [real.leagueCode]);
  useEffect(() => { if (league !== real.leagueCode) real.setLeagueCode(league as any); }, [league]); // eslint-disable-line

  const matches = real.data?.matches ?? [];
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((m) => {
      const statusOk = tab === 'all' || (tab === 'live' && m.status === 'in') || (tab === 'upcoming' && m.status === 'pre') || (tab === 'finished' && m.status === 'post');
      const qOk = !q || `${m.home.name} ${m.away.name} ${m.leagueName}`.toLowerCase().includes(q);
      return statusOk && qOk;
    }).sort((a,b)=> (tab==='finished' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  }, [matches, query, tab]);

  const live = matches.filter(m=>m.status==='in');
  const upcoming = matches.filter(m=>m.status==='pre').sort((a,b)=>a.date.localeCompare(b.date));
  const finished = matches.filter(m=>m.status==='post').sort((a,b)=>b.date.localeCompare(a.date));

  const analyses = useMemo(() => {
    const map = new Map<string, MatchAnalysis | null>();
    if (!real.data) return map;
    for (const m of real.data.matches) {
      if (m.status === 'post') continue;
      map.set(m.id, analyzeMatch(m, real.data.standings, real.data.matches));
    }
    return map;
  }, [real.data]);

  const featured = live[0] ?? upcoming[0] ?? finished[0] ?? null;
  const fa = featured ? analyses.get(featured.id) : null;
  const pHome = mkt(fa, '1X2_H'); const pDraw = mkt(fa, '1X2_D'); const pAway = mkt(fa, '1X2_A');
  const pOver25 = mkt(fa, 'OU_2.5_OVER'); const pUnder25 = mkt(fa, 'OU_2.5_UNDER'); const pBtts = mkt(fa, 'BTTS_YES');

  const resolved = slip.predictions.filter(p=>p.resolved);
  const brier = binaryBrierScore(resolved);
  const logLoss = logLossSimples(resolved);
  const hits = resolved.filter(p=>p.hit).length;
  const accuracy = resolved.length ? (hits/resolved.length)*100 : null;

  return (
    <div className="space-y-6">
      <section className="cinema-panel rounded-[28px] p-5 sm:p-7">
        <div className="scanline" />
        <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-[#00ff9d]/12 blur-3xl animate-glow-breathe" />
        <div className="pointer-events-none absolute left-1/3 -bottom-24 h-72 w-72 rounded-full bg-[#00d4ff]/10 blur-3xl" />
        <div className="relative grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neon"><span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" />FUTEBOLLAB 5.0</Badge>
              <Badge tone="blue">Cinematic Football Intelligence</Badge>
              {real.data?.source && <Badge tone={real.data.source==='live'?'neon':'amber'}>ESPN: {real.data.source}</Badge>}
            </div>
            <div className="mt-5 text-[11px] font-bold uppercase tracking-[0.3em] text-[#7ea892]">Centro de controlo · Central futurista de análise</div>
            <h1 className="mt-3 max-w-3xl text-4xl font-black tracking-tight text-white sm:text-6xl leading-[0.95]">
              O jogo.
              <span className="block bg-[linear-gradient(90deg,#00ff9d_0%,#9effd5_35%,#00d4ff_100%)] bg-clip-text text-transparent">Decodificado.</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#93a2b3] sm:text-base">
              Dados reais, probabilidades estatísticas e leitura de desempenho num ambiente de inteligência futebolística. Sem dados inventados.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <select aria-label="Competição" value={league} onChange={(e)=>setLeague(e.target.value as any)} className="rounded-xl border border-white/10 bg-black/35 px-3 py-3 text-sm text-white outline-none focus:border-[#00ff9d]/50">
                {real.leagues.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
              </select>
              <input aria-label="Pesquisar" value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Pesquisar equipa, liga..." className="min-w-[220px] flex-1 rounded-xl border border-white/10 bg-black/35 px-4 py-3 text-sm text-white placeholder:text-[#6f7f91] outline-none focus:border-[#00d4ff]/50" />
              <Button variant="secondary" onClick={real.reload} ariaLabel="Atualizar dados"><RefreshCw size={15} className={real.refreshing?'animate-spin':''}/>Atualizar feed</Button>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-4 text-[11px] text-[#7f8ea0]">
              <span className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${real.data?.source==='live'?'bg-[#00ff9d] animate-pulse-live':'bg-amber-400'}`} />{real.loading ? 'A sincronizar ESPN...' : real.error ? 'Fallback/cache local' : 'ESPN sincronizado'}</span>
              <span>Última atualização: {real.data ? fmtDate(real.data.fetchedAt) : '—'}</span>
              {real.data?.warning && <span className="text-amber-300">⚠ {real.data.warning}</span>}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <KPIStatCard label="Live agora" value={String(live.length)} hint="jogos em direto na liga" icon={<Radio size={16} />} tone="neon" />
            <KPIStatCard label="Próximos jogos" value={String(upcoming.length)} hint="na janela de dados" icon={<Clock3 size={16} />} tone="blue" />
            <KPIStatCard label="Resultados" value={String(finished.length)} hint="concluídos na janela" icon={<Trophy size={16} />} tone="amber" />
            <KPIStatCard label="Previsões avaliadas" value={String(resolved.length)} hint={accuracy !== null ? `${accuracy.toFixed(0)}% acerto real` : 'sem amostra avaliada'} icon={<Target size={16} />} />
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.65fr_1fr]">
        <div className="cinema-panel rounded-[28px]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 px-5 py-4 sm:px-6">
            <div>
              <div className="flex items-center gap-2 text-[#00ff9d] text-[11px] font-bold uppercase tracking-[0.2em]"><Flame size={13}/>Live / Featured Match</div>
              <h2 className="mt-1 text-xl font-bold text-white">{featured ? `${featured.home.name} vs ${featured.away.name}` : 'Sem jogo em destaque'}</h2>
            </div>
            <div className="flex items-center gap-2">
              {featured && <WatchLiveButton match={{ id: featured.id, home: featured.home.name, away: featured.away.name, league: featured.leagueName, kickoff: featured.date }} />}
              {featured && statusPill(featured)}
              {featured?.leagueName && <span className="hidden sm:inline text-xs text-[#7f8ea0]">{featured.leagueName}</span>}
            </div>
          </div>
          {featured ? (
            <div className="p-5 sm:p-6">
              <div className="grid gap-6 lg:grid-cols-[1fr_auto_1fr] items-center">
                <div className="flex items-center gap-4">
                  <div className="rounded-2xl border border-white/10 bg-black/30 p-3">{crest(featured.home.logo, featured.home.name, 'h-14 w-14 sm:h-16 sm:w-16')}</div>
                  <div className="min-w-0">
                    <div className="text-xl sm:text-2xl font-black text-white truncate">{featured.home.name}</div>
                    <div className="mt-1 text-xs text-[#8A97A6]">{featured.homeRecord || featured.homeForm || 'Dados de forma indisponíveis'}</div>
                  </div>
                </div>
                <div className="relative text-center">
                  <div className="absolute inset-0 -z-10 rounded-full bg-[#00ff9d]/10 blur-2xl" />
                  <div className="rounded-3xl border border-white/10 bg-black/35 px-7 py-5 min-w-[170px] shadow-[0_0_40px_rgba(0,255,157,0.06)]">
                    <div className="text-[10px] uppercase tracking-[0.25em] text-[#6f7f91] mb-2">{featured.status==='pre'?'Kickoff':'Score'}</div>
                    <div className="text-5xl sm:text-6xl font-black tabular-nums text-white tracking-tight">{featured.homeScore ?? '–'}<span className="text-[#00ff9d] mx-2">:</span>{featured.awayScore ?? '–'}</div>
                    <div className="mt-3 text-[11px] text-[#9aa8b7]">{featured.statusDetail || fmtDate(featured.date)}</div>
                  </div>
                </div>
                <div className="flex items-center gap-4 lg:justify-end">
                  <div className="min-w-0 lg:text-right">
                    <div className="text-xl sm:text-2xl font-black text-white truncate">{featured.away.name}</div>
                    <div className="mt-1 text-xs text-[#8A97A6]">{featured.awayRecord || featured.awayForm || 'Dados de forma indisponíveis'}</div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/30 p-3">{crest(featured.away.logo, featured.away.name, 'h-14 w-14 sm:h-16 sm:w-16')}</div>
                </div>
              </div>

              <div className="mt-6 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
                <div className="rounded-2xl border border-white/8 bg-black/20 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8A97A6]">AI Probability Matrix</div>
                    {fa && <span className="text-[10px] text-[#7f8ea0]">Poisson / Dixon-Coles</span>}
                  </div>
                  {fa && pHome !== null && pDraw !== null && pAway !== null ? (
                    <div className="mt-4 space-y-4">
                      <ProbabilityBar home={pHome} draw={pDraw} away={pAway} />
                      <div className="grid grid-cols-3 gap-3">
                        {[{l:'Casa',v:pHome,c:'#00ff9d'},{l:'Empate',v:pDraw,c:'#b3bfcb'},{l:'Fora',v:pAway,c:'#00d4ff'}].map(x => (
                          <div key={x.l} className="rounded-xl border border-white/7 bg-white/[0.02] p-3">
                            <div className="text-[10px] uppercase tracking-wider text-[#708195]">{x.l}</div>
                            <div className="mt-1 text-2xl font-black" style={{color:x.c}}>{pct(x.v)}</div>
                          </div>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <MiniMetric label="Over 2.5" value={pOver25 !== null ? pct(pOver25) : '—'} />
                        <MiniMetric label="Under 2.5" value={pUnder25 !== null ? pct(pUnder25) : '—'} />
                        <MiniMetric label="BTTS" value={pBtts !== null ? pct(pBtts) : '—'} />
                        <MiniMetric label="λ Casa/Fora" value={`${fa.explanation.lambdaHome.toFixed(2)} / ${fa.explanation.lambdaAway.toFixed(2)}`} />
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 rounded-xl border border-dashed border-white/10 p-5 text-sm text-[#8A97A6]">{featured.status === 'post' ? 'Jogo concluído. Probabilidades pré-jogo não calculadas para este painel.' : 'Dados insuficientes para probabilidades fiáveis neste jogo.'}</div>
                  )}
                </div>
                <div className="space-y-3">
                  <div className="rounded-2xl border border-white/8 bg-[linear-gradient(180deg,rgba(0,255,157,0.06),rgba(0,212,255,0.03))] p-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white"><Zap size={15} className="text-[#00ff9d]" />Sinal AI</div>
                    <p className="mt-2 text-xs leading-relaxed text-[#8A97A6]">
                      {fa && pHome !== null && pAway !== null ? `Mercado 1X2: ${pHome > pAway ? 'vantagem casa' : pAway > pHome ? 'vantagem fora' : 'equilíbrio'} (${pct(Math.max(pHome, pAway))} no lado principal).` : 'Sem sinal forte: aguardando dados suficientes.'}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/8 bg-black/20 p-4">
                    <div className="text-[10px] uppercase tracking-wider text-[#708195]">Contexto real</div>
                    <div className="mt-3 space-y-2 text-xs text-[#9aa8b7]">
                      <div className="flex justify-between gap-3"><span>Liga</span><span className="text-white text-right">{featured.leagueName}</span></div>
                      <div className="flex justify-between gap-3"><span>Estado</span><span className="text-white">{featured.status === 'in' ? 'Em direto' : featured.status === 'pre' ? 'Agendado' : 'Final'}</span></div>
                      <div className="flex justify-between gap-3"><span>Venue</span><span className="text-white text-right">{featured.venue || '—'}</span></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : <div className="p-8"><EmptyState title="Sem dados de jogo" description={real.loading ? 'A sincronizar dados da ESPN...' : 'Sem jogos disponíveis nesta liga/janela.'} action={<Button size="sm" onClick={real.reload}>Atualizar</Button>} /></div>}
        </div>

        <div className="space-y-6">
          <PitchPanel home={featured?.home.shortName} away={featured?.away.shortName} homeScore={featured?.homeScore} awayScore={featured?.awayScore} minute={featured?.status==='in' ? (featured.clock || 'LIVE') : undefined} league={featured?.leagueName} />
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#00d4ff]">Model performance</div>
                <h3 className="mt-1 text-lg font-bold text-white">Sinais do motor</h3>
              </div>
              <Shield size={18} className="text-[#00d4ff]" />
            </div>
            <div className="mt-4 space-y-3">
              <MetricRow label="Taxa de acerto" value={accuracy !== null ? `${accuracy.toFixed(1)}%` : '—'} hint={resolved.length ? `${hits}/${resolved.length} previsões` : 'aguarda resolução'} />
              <MetricRow label="Brier Score" value={brier !== null ? brier.toFixed(4) : '—'} hint="quanto menor, melhor" accent="#00ff9d" />
              <MetricRow label="Log Loss" value={logLoss !== null ? logLoss.toFixed(4) : '—'} hint="quanto menor, melhor" accent="#00d4ff" />
            </div>
          </Card>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-4 border-b border-white/8 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#00ff9d]"><Signal size={13} />Live center</div>
              <h2 className="mt-1 text-xl font-bold text-white">Jogos em monitorização</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {(['all','live','upcoming','finished'] as const).map(t => (
                <button key={t} type="button" onClick={()=>setTab(t)} className={`rounded-xl px-3 py-2 text-xs font-bold transition ${tab===t ? 'bg-[#00ff9d]/12 text-[#7dffca] border border-[#00ff9d]/25' : 'border border-white/8 text-[#8A97A6] hover:text-white hover:bg-white/[0.04]'}`}>
                  {t==='all'?'Todos':t==='live'?'LIVE':t==='upcoming'?'Próximos':'Finalizados'}
                </button>
              ))}
            </div>
          </div>
          {real.loading && !real.data ? (
            <div className="p-8 text-center text-[#8A97A6]">A carregar jogos reais...</div>
          ) : real.error && !real.data ? (
            <div className="p-8"><EmptyState title="Falha ao carregar dados" description={real.error} action={<Button size="sm" onClick={real.reload}>Tentar novamente</Button>} /></div>
          ) : filtered.length === 0 ? (
            <div className="p-8"><EmptyState title="Sem jogos neste filtro" description="Ajuste a liga, pesquisa ou estado para ver mais jogos." /></div>
          ) : (
            <div className="grid gap-3 p-4 md:grid-cols-2">
              {filtered.slice(0, 10).map((m) => {
                const a = analyses.get(m.id);
                const ph=mkt(a,'1X2_H'); const pd=mkt(a,'1X2_D'); const pa=mkt(a,'1X2_A');
                return (
                  <div key={m.id} className={`hover-lift rounded-2xl border p-4 ${m.status==='in' ? 'border-[#00ff9d]/25 bg-[linear-gradient(180deg,rgba(0,255,157,0.07),rgba(8,12,18,0.92))]' : 'border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.03),rgba(255,255,255,0.015))]'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#708195] truncate">{m.leagueName}</span>
                      {statusPill(m)}
                    </div>
                    <div className="mt-4 flex items-center gap-3">
                      <div className="flex min-w-0 flex-1 items-center gap-2">{crest(m.home.logo,m.home.name,'h-8 w-8')}<span className="truncate text-sm font-semibold text-white">{m.home.shortName || m.home.name}</span></div>
                      <div className="rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-center min-w-[72px]">
                        <div className="text-lg font-black tabular-nums text-white">{m.homeScore ?? '–'}<span className="text-[#00ff9d]">:</span>{m.awayScore ?? '–'}</div>
                      </div>
                      <div className="flex min-w-0 flex-1 items-center justify-end gap-2"><span className="truncate text-sm font-semibold text-white text-right">{m.away.shortName || m.away.name}</span>{crest(m.away.logo,m.away.name,'h-8 w-8')}</div>
                    </div>
                    {(ph!=null&&pd!=null&&pa!=null) ? (
                      <div className="mt-4">
                        <ProbabilityBar home={ph} draw={pd} away={pa} compact />
                      </div>
                    ) : <div className="mt-4 text-[11px] text-[#708195]">{m.status==='post' ? 'Resultado final registado.' : 'Probabilidades indisponíveis.'}</div>}
                    <div className="mt-3 flex items-center justify-between gap-2 text-[10px] text-[#6f7f91]">
                      <span className="truncate">{m.status==='pre' ? fmtDate(m.date) : (m.statusDetail || m.leagueName)}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        {a && <span className="inline-flex items-center gap-1 text-[#8fdcc2]"><Activity size={11}/>AI</span>}
                        <WatchLiveButton compact match={{ id: m.id, home: m.home.name, away: m.away.name, league: m.leagueName, kickoff: m.date }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#00ff9d]">AI Intelligence</div>
                <h3 className="mt-1 text-lg font-bold text-white">Leitura rápida do modelo</h3>
              </div>
              <Radar size={18} className="text-[#00ff9d]" />
            </div>
            <div className="mt-4 space-y-3">
              <InsightRow label="Fonte de dados" value={real.data?.source ?? '—'} hint={real.data ? `Atualizado ${fmtDate(real.data.fetchedAt)}` : 'Sem feed carregado'} />
              <InsightRow label="Janela de jogos" value={String(matches.length)} hint={`${live.length} live · ${upcoming.length} próximos · ${finished.length} finais`} />
              <InsightRow label="Modelo" value="Poisson / Dixon-Coles" hint="Ajuste por força, casa e forma recente" />
              <InsightRow label="Amostra avaliada" value={String(resolved.length)} hint={accuracy !== null ? `Acerto ${accuracy.toFixed(1)}%` : 'Sem previsões resolvidas'} />
            </div>
            {fa && (pHome !== null || pOver25 !== null || pBtts !== null) && (
              <div className="mt-4 rounded-2xl border border-[#00ff9d]/15 bg-[#00ff9d]/[0.04] p-4">
                <div className="text-[10px] uppercase tracking-wider text-[#8A97A6]">Destaque estatístico</div>
                <div className="mt-2 text-sm text-white">Over 2.5: <span className="font-bold text-[#00ff9d]">{pOver25 !== null ? pct(pOver25) : '—'}</span> · BTTS: <span className="font-bold text-[#00d4ff]">{pBtts !== null ? pct(pBtts) : '—'}</span></div>
                <div className="mt-1 text-[11px] text-[#708195]">Calculado apenas quando existem dados reais suficientes.</div>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#00d4ff]">Próximos sinais</div>
                <h3 className="mt-1 text-lg font-bold text-white">Agenda rápida</h3>
              </div>
              <Clock3 size={18} className="text-[#00d4ff]" />
            </div>
            <div className="mt-4 space-y-2">
              {(upcoming.length ? upcoming : finished).slice(0, 4).map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/7 bg-white/[0.02] px-3 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-white">{m.home.shortName} <span className="text-[#708195]">vs</span> {m.away.shortName}</div>
                    <div className="text-[10px] text-[#708195]">{m.leagueName}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] font-semibold text-[#cfe9dd]">{m.status==='post' ? `${m.homeScore ?? '-'}-${m.awayScore ?? '-'}` : fmtDate(m.date)}</div>
                    <div className="text-[10px] text-[#708195]">{m.status==='post' ? 'Final' : 'Agendado'}</div>
                  </div>
                </div>
              ))}
              {matches.length === 0 && <div className="text-sm text-[#8A97A6]">Sem jogos na janela atual.</div>}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function MetricRow({ label, value, hint, accent = '#ffffff' }: { label: string; value: string; hint: string; accent?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-white/7 bg-white/[0.02] px-3 py-3">
      <div>
        <div className="text-xs text-[#9aa8b7]">{label}</div>
        <div className="text-[10px] text-[#6f7f91]">{hint}</div>
      </div>
      <div className="text-lg font-black tabular-nums" style={{ color: accent }}>{value}</div>
    </div>
  );
}
function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/7 bg-black/20 p-3">
      <div className="text-[10px] uppercase tracking-wider text-[#708195]">{label}</div>
      <div className="mt-1 text-sm font-bold text-white">{value}</div>
    </div>
  );
}
function InsightRow({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-white/7 bg-white/[0.02] px-3 py-3">
      <div>
        <div className="text-xs text-[#9aa8b7]">{label}</div>
        <div className="text-[10px] text-[#6f7f91] mt-0.5">{hint}</div>
      </div>
      <div className="text-sm font-bold text-white text-right">{value}</div>
    </div>
  );
}
