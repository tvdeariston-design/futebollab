import { useEffect, useMemo, useState } from 'react';
import { Activity, Clock3, Flame, Radio, RefreshCw, Shield, Target, TrendingUp, Trophy } from 'lucide-react';
import { analyzeMatch } from '../../core/probability/model';
import type { MatchAnalysis } from '../../core/probability/types';
import type { RealMatch } from '../../core/realdata/types';
import { useRealData } from '../../app/useRealData';
import { useSlip } from '../../app/useSlip';
import { binaryBrierScore, logLossSimples } from '../../core/slip/model';
import { Badge, Button, Card, EmptyState } from '../components/Primitives';

function fmtDate(v: string) {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleString('pt-PT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}
function pct(v: number) { return `${(v * 100).toFixed(0)}%`; }
function crest(logo?: string, name?: string) {
  return logo ? <img src={logo} alt={name ?? ''} loading="lazy" className="h-9 w-9 object-contain" /> : <div className="h-9 w-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[10px] font-bold text-[#8A97A6]">{(name ?? '—').slice(0,2).toUpperCase()}</div>;
}
function statusPill(m: RealMatch) {
  if (m.status === 'in') return <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00ff9d]/30 bg-[#00ff9d]/10 px-2.5 py-1 text-[10px] font-bold text-[#7dffca]"><span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" />{m.clock || 'AO VIVO'}</span>;
  if (m.status === 'post') return <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-[#9aa8b7]">FINAL</span>;
  return <span className="rounded-full border border-[#00d4ff]/25 bg-[#00d4ff]/8 px-2.5 py-1 text-[10px] font-semibold text-[#8beaff]">{fmtDate(m.date)}</span>;
}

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
  const featuredAnalysis = featured ? analyses.get(featured.id) : null;
  const mkt = (id: string) => featuredAnalysis?.markets.find((m)=>m.id===id)?.probability ?? null;
  const pHome = mkt('1X2_H'); const pDraw = mkt('1X2_D'); const pAway = mkt('1X2_A');
  const pOver25 = mkt('OU_2.5_OVER'); const pBtts = mkt('BTTS_YES');

  const resolved = slip.predictions.filter(p=>p.resolved);
  const brier = binaryBrierScore(resolved);
  const logLoss = logLossSimples(resolved);
  const hits = resolved.filter(p=>p.hit).length;
  const accuracy = resolved.length ? (hits/resolved.length)*100 : null;

  const kpis = [
    { label: 'Em direto', value: String(live.length), icon: Radio, color: '#00ff9d', sub: 'jogos ao vivo' },
    { label: 'Próximos', value: String(upcoming.length), icon: Clock3, color: '#00d4ff', sub: 'na janela ESPN' },
    { label: 'Resultados', value: String(finished.length), icon: Trophy, color: '#FFC85A', sub: 'jogos concluídos' },
    { label: 'Previsões avaliadas', value: String(resolved.length), icon: Target, color: '#c7a6ff', sub: accuracy !== null ? `${accuracy.toFixed(0)}% acerto` : 'sem amostra ainda' },
  ];

  return (
    <div className="space-y-6">
      {/* Hero / Command center */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(135deg,rgba(10,18,20,0.95),rgba(10,14,20,0.92)_45%,rgba(8,20,28,0.9))] p-6 sm:p-8 shadow-[0_25px_80px_rgba(0,0,0,0.45)]">
        <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-[#00ff9d]/10 blur-3xl" />
        <div className="pointer-events-none absolute left-1/3 -bottom-20 h-60 w-60 rounded-full bg-[#00d4ff]/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neon"><span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" />FUTEBOLLAB 4.0</Badge>
              <Badge tone="blue">Football Intelligence Platform</Badge>
              {real.data?.source && <Badge tone={real.data.source==='live'?'neon':'amber'}>Dados: {real.data.source}</Badge>}
            </div>
            <h1 className="mt-4 text-3xl font-black tracking-tight text-white sm:text-5xl leading-[1.02]">
              Centro de controlo <span className="bg-[linear-gradient(90deg,#00ff9d,#7dffca,#00d4ff)] bg-clip-text text-transparent">futebolístico</span>
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#93a2b3] sm:text-base">
              Jogos reais, probabilidades estatísticas e acompanhamento de desempenho num painel premium. Sem dados inventados.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <select aria-label="Competição" value={league} onChange={(e)=>setLeague(e.target.value as any)} className="rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-white outline-none focus:border-[#00ff9d]/50">
                {real.leagues.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
              </select>
              <input aria-label="Pesquisar" value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Pesquisar equipa ou liga..." className="min-w-[220px] flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-white placeholder:text-[#6f7f91] outline-none focus:border-[#00d4ff]/50" />
              <Button variant="secondary" onClick={real.reload} ariaLabel="Atualizar dados"><RefreshCw size={15} className={real.refreshing?'animate-spin':''}/>Atualizar</Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:w-[560px]">
            {kpis.map((k)=> (
              <div key={k.label} className="glass-card hover-lift rounded-2xl p-4">
                <div className="flex items-center justify-between"><span className="text-[11px] text-[#8A97A6]">{k.label}</span><k.icon size={15} style={{color:k.color}} /></div>
                <div className="mt-2 text-2xl font-black text-white tabular-nums">{k.value}</div>
                <div className="mt-1 text-[10px] text-[#708195]">{k.sub}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3 text-[11px] text-[#7f8ea0]">
          <span className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${real.data?.source==='live'?'bg-[#00ff9d] animate-pulse-live':'bg-amber-400'}`} />{real.loading ? 'A carregar ESPN...' : real.error ? 'Modo fallback/cache' : 'Feed ESPN ligado'}</span>
          <span>Atualização: {real.data ? fmtDate(real.data.fetchedAt) : '—'}</span>
          {real.data?.warning && <span className="text-amber-300">⚠ {real.data.warning}</span>}
        </div>
      </section>

      {/* Featured + model panel */}
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
            <div>
              <div className="flex items-center gap-2 text-[#00ff9d] text-[11px] font-bold uppercase tracking-widest"><Flame size={13}/>Jogo em destaque</div>
              <h2 className="mt-1 text-lg font-bold text-white">{featured ? `${featured.home.shortName} vs ${featured.away.shortName}` : 'Sem jogos disponíveis'}</h2>
            </div>
            {featured && statusPill(featured)}
          </div>
          {featured ? (
            <div className="p-5">
              <div className="grid gap-5 lg:grid-cols-[1fr_auto_1fr] items-center">
                <div className="flex items-center gap-4">
                  {crest(featured.home.logo, featured.home.name)}
                  <div><div className="text-lg font-bold text-white">{featured.home.name}</div><div className="text-xs text-[#8A97A6]">{featured.homeRecord || featured.homeForm || featured.leagueName}</div></div>
                </div>
                <div className="text-center">
                  <div className="rounded-2xl border border-white/10 bg-black/25 px-6 py-4 min-w-[150px]">
                    <div className="text-[10px] uppercase tracking-[0.2em] text-[#6f7f91] mb-1">{featured.status==='pre'?'VS':'Resultado'}</div>
                    <div className="text-4xl font-black tabular-nums text-white">{featured.homeScore ?? '–'} <span className="text-[#00ff9d]">:</span> {featured.awayScore ?? '–'}</div>
                    <div className="mt-2 text-[11px] text-[#8A97A6]">{featured.statusDetail || fmtDate(featured.date)}</div>
                  </div>
                </div>
                <div className="flex items-center gap-4 lg:justify-end">
                  <div className="lg:text-right"><div className="text-lg font-bold text-white">{featured.away.name}</div><div className="text-xs text-[#8A97A6]">{featured.awayRecord || featured.awayForm || featured.leagueName}</div></div>
                  {crest(featured.away.logo, featured.away.name)}
                </div>
              </div>

              {featuredAnalysis && pHome !== null && pDraw !== null && pAway !== null ? (
                <div className="mt-6 grid gap-4 md:grid-cols-3">
                  {[
                    {label:'1 Casa', v:pHome, c:'#00ff9d'},
                    {label:'Empate', v:pDraw, c:'#8A97A6'},
                    {label:'2 Fora', v:pAway, c:'#00d4ff'},
                  ].map(p => (
                    <div key={p.label} className="rounded-xl border border-white/8 bg-white/[0.03] p-3">
                      <div className="flex items-center justify-between text-xs"><span className="text-[#9aa8b7]">{p.label}</span><span className="font-bold text-white">{pct(p.v)}</span></div>
                      <div className="mt-2 h-1.5 rounded-full bg-white/8 overflow-hidden"><div className="h-full rounded-full" style={{width:`${p.v*100}%`, background:p.c, boxShadow:`0 0 12px ${p.c}55`}} /></div>
                    </div>
                  ))}
                  <div className="md:col-span-3 flex flex-wrap gap-3 text-xs">
                    <span className="rounded-lg border border-white/8 bg-black/20 px-3 py-2 text-[#9aa8b7]">Over 2.5: <strong className="text-white">{pOver25 !== null ? pct(pOver25) : '—'}</strong></span>
                    <span className="rounded-lg border border-white/8 bg-black/20 px-3 py-2 text-[#9aa8b7]">BTTS: <strong className="text-white">{pBtts !== null ? pct(pBtts) : '—'}</strong></span>
                    <span className="rounded-lg border border-white/8 bg-black/20 px-3 py-2 text-[#9aa8b7]">λ Casa: <strong className="text-[#00ff9d]">{featuredAnalysis.explanation.lambdaHome.toFixed(2)}</strong> <span className="text-[#546272]">vs</span> <strong className="text-[#00d4ff]">{featuredAnalysis.explanation.lambdaAway.toFixed(2)}</strong></span>
                    <span className="rounded-lg border border-[#00ff9d]/15 bg-[#00ff9d]/5 px-3 py-2 text-[#9fdcc6]">Modelo: Poisson/Dixon-Coles</span>
                  </div>
                </div>
              ) : featured.status === 'post' ? (
                <div className="mt-6 rounded-xl border border-white/8 bg-white/[0.02] p-4 text-sm text-[#8A97A6]">Jogo concluído. Probabilidades pré-jogo não exibidas para resultados finais neste painel.</div>
              ) : (
                <div className="mt-6 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm text-amber-200">Dados insuficientes para calcular probabilidades com confiança neste jogo.</div>
              )}
            </div>
          ) : <div className="p-8"><EmptyState title="Sem dados de jogo" description={real.loading ? 'A carregar dados da ESPN...' : 'Sem jogos disponíveis nesta liga/janela.'} action={<Button size="sm" onClick={real.reload}>Atualizar</Button>} /></div>}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-[#00d4ff]">Desempenho do modelo</div>
              <h3 className="mt-1 text-lg font-bold text-white">Sinais de inteligência</h3>
            </div>
            <Shield size={18} className="text-[#00d4ff]" />
          </div>
          <div className="mt-5 space-y-3">
            <MetricRow label="Previsões avaliadas" value={String(resolved.length)} hint={resolved.length ? 'registos reais' : 'sem amostra avaliada'} />
            <MetricRow label="Taxa de acerto" value={accuracy !== null ? `${accuracy.toFixed(1)}%` : '—'} hint={resolved.length ? `${hits}/${resolved.length} corretas` : 'aguarda resolução'} />
            <MetricRow label="Brier Score" value={brier !== null ? brier.toFixed(4) : '—'} hint={brier !== null ? 'quanto menor, melhor' : 'dados insuficientes'} accent="#00ff9d" />
            <MetricRow label="Log Loss" value={logLoss !== null ? logLoss.toFixed(4) : '—'} hint={logLoss !== null ? 'quanto menor, melhor' : 'dados insuficientes'} accent="#00d4ff" />
          </div>
          <div className="mt-5 rounded-2xl border border-white/8 bg-[linear-gradient(180deg,rgba(0,255,157,0.06),rgba(0,212,255,0.03))] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white"><Activity size={15} className="text-[#00ff9d]" />Motor estatístico</div>
            <p className="mt-2 text-xs leading-relaxed text-[#8A97A6]">Poisson / Dixon-Coles com ajuste de forma recente. Probabilidades são estimativas estatísticas, não garantias.</p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/8 bg-black/20 p-3">
              <div className="text-[10px] uppercase tracking-wider text-[#708195]">Liga ativa</div>
              <div className="mt-1 text-sm font-semibold text-white truncate">{real.leagues.find(l=>l.code===real.leagueCode)?.name ?? real.leagueCode}</div>
            </div>
            <div className="rounded-xl border border-white/8 bg-black/20 p-3">
              <div className="text-[10px] uppercase tracking-wider text-[#708195]">Fonte</div>
              <div className="mt-1 text-sm font-semibold text-white">{real.data?.source ?? '—'}</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Match board */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-white/8 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#00ff9d]">Match Center</div>
            <h2 className="mt-1 text-xl font-bold text-white">Jogos e inteligência em tempo real</h2>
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
          <div className="grid gap-3 p-4 md:grid-cols-2 2xl:grid-cols-3">
            {filtered.slice(0, 18).map((m) => {
              const a = analyses.get(m.id);
              return (
                <div key={m.id} className="hover-lift rounded-2xl border border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.03),rgba(255,255,255,0.015))] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#708195] truncate">{m.leagueName}</span>
                    {statusPill(m)}
                  </div>
                  <div className="mt-4 flex items-center gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-2">{crest(m.home.logo,m.home.name)}<span className="truncate text-sm font-semibold text-white">{m.home.shortName || m.home.name}</span></div>
                    <div className="rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-center min-w-[74px]">
                      <div className="text-lg font-black tabular-nums text-white">{m.homeScore ?? '–'}<span className="text-[#00ff9d]">:</span>{m.awayScore ?? '–'}</div>
                    </div>
                    <div className="flex min-w-0 flex-1 items-center justify-end gap-2"><span className="truncate text-sm font-semibold text-white text-right">{m.away.shortName || m.away.name}</span>{crest(m.away.logo,m.away.name)}</div>
                  </div>
                  {(() => { const ph=a?.markets.find(x=>x.id==='1X2_H')?.probability; const pd=a?.markets.find(x=>x.id==='1X2_D')?.probability; const pa=a?.markets.find(x=>x.id==='1X2_A')?.probability;
                    return (ph!=null&&pd!=null&&pa!=null) ? (
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-[10px] text-[#7f8ea0] mb-1.5"><span>1</span><span>X</span><span>2</span></div>
                      <div className="flex h-1.5 overflow-hidden rounded-full bg-white/8">
                        <div style={{width:`${ph*100}%`, background:'#00ff9d'}} />
                        <div style={{width:`${pd*100}%`, background:'#6b7f93'}} />
                        <div style={{width:`${pa*100}%`, background:'#00d4ff'}} />
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] font-semibold">
                        <span className="text-[#7dffca]">{pct(ph)}</span>
                        <span className="text-[#9aa8b7]">{pct(pd)}</span>
                        <span className="text-[#8beaff]">{pct(pa)}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 text-[11px] text-[#708195]">{m.status==='post' ? 'Resultado final registado.' : 'Probabilidades indisponíveis para este jogo.'}</div>
                  ); })()}
                  <div className="mt-3 flex items-center justify-between text-[10px] text-[#6f7f91]">
                    <span>{m.status==='pre' ? fmtDate(m.date) : (m.statusDetail || m.leagueName)}</span>
                    {a && <span className="inline-flex items-center gap-1 text-[#8fdcc2]"><TrendingUp size={11}/>AI prob.</span>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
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
