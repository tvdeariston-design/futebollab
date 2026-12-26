import { useMemo, useState } from 'react';
import { AlertTriangle, Clock3, Radio, RefreshCw, Search, Signal, Wifi } from 'lucide-react';
import { useLiveData } from '../../app/useLiveData';
import { Badge, Button, Card, EmptyState } from '../components/Primitives';
import { WatchLiveButton } from '../components/WatchLiveButton';

function fmtDate(v: string | null | undefined) {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleString('pt-PT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
function crest(logo?: string, name?: string) {
  return logo ? <img src={logo} alt={name ?? ''} loading="lazy" className="h-9 w-9 object-contain" /> : <div className="h-9 w-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[10px] font-bold text-[#8A97A6]">{(name ?? '—').slice(0,2).toUpperCase()}</div>;
}
function statusLabel(status: string, detail?: string, clock?: string) {
  const d = (detail || '').toLowerCase();
  if (status === 'in') {
    if (d.includes('half') || d.includes('interval')) return { label: clock ? `Intervalo ${clock}`.trim() : 'Intervalo', tone: 'amber' as const, live: true };
    return { label: clock || 'AO VIVO', tone: 'neon' as const, live: true };
  }
  if (status === 'post') {
    if (d.includes('postpon')) return { label: 'Adiado', tone: 'amber' as const, live: false };
    if (d.includes('cancel')) return { label: 'Cancelado', tone: 'red' as const, live: false };
    return { label: detail || 'Terminado', tone: 'neutral' as const, live: false };
  }
  if (d.includes('postpon')) return { label: 'Adiado', tone: 'amber' as const, live: false };
  if (d.includes('cancel')) return { label: 'Cancelado', tone: 'red' as const, live: false };
  return { label: detail || 'Agendado', tone: 'blue' as const, live: false };
}

export function LiveCenterPage() {
  const live = useLiveData(true, 120000);
  const [q, setQ] = useState('');
  const [country, setCountry] = useState('Todas');
  const [league, setLeague] = useState('Todas');
  const [team, setTeam] = useState('Todas');
  const [view, setView] = useState<'live'|'all'>('live');

  const countries = useMemo(() => ['Todas', ...Array.from(new Set(live.matches.map((m) => m.leagueCountry))).sort((a,b)=>a.localeCompare(b,'pt'))], [live.matches]);
  const leagues = useMemo(() => {
    const pool = live.matches.filter((m) => country === 'Todas' || m.leagueCountry === country);
    return ['Todas', ...Array.from(new Set(pool.map((m) => m.leagueName))).sort((a,b)=>a.localeCompare(b,'pt'))];
  }, [live.matches, country]);

  const teams = useMemo(() => {
    const pool = live.matches.filter((m) => (country === 'Todas' || m.leagueCountry === country) && (league === 'Todas' || m.leagueName === league));
    const names = new Set<string>();
    for (const m of pool) { names.add(m.home.name); names.add(m.away.name); }
    return ['Todas', ...Array.from(names).sort((a,b)=>a.localeCompare(b,'pt'))];
  }, [live.matches, country, league]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return live.matches.filter((m) => {
      if (view === 'live' && m.status !== 'in') return false;
      if (country !== 'Todas' && m.leagueCountry !== country) return false;
      if (league !== 'Todas' && m.leagueName !== league) return false;
      if (team !== 'Todas' && m.home.name !== team && m.away.name !== team) return false;
      if (!query) return true;
      return `${m.home.name} ${m.away.name} ${m.home.shortName} ${m.away.shortName} ${m.leagueName} ${m.leagueCountry}`.toLowerCase().includes(query);
    }).sort((a,b) => {
      const rank = (s: string) => s === 'in' ? 0 : s === 'pre' ? 1 : 2;
      return rank(a.status) - rank(b.status) || a.date.localeCompare(b.date) || a.leagueName.localeCompare(b.leagueName);
    });
  }, [live.matches, view, country, league, q]);

  const totalLive = live.liveMatches.length;
  const supported = live.leagues.length;

  return (
    <div className="space-y-6">
      <section className="cinema-panel rounded-[28px] p-6 sm:p-7">
        <div className="scanline" />
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#00ff9d]/12 blur-3xl animate-glow-breathe" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neon"><span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" />LIVE CENTER</Badge>
              <Badge tone="blue">Ligas suportadas ESPN</Badge>
            </div>
            <h1 className="mt-3 text-3xl font-black tracking-tight text-white sm:text-5xl">Todos os jogos <span className="bg-[linear-gradient(90deg,#00ff9d,#00d4ff)] bg-clip-text text-transparent">em direto</span></h1>
            <p className="mt-2 max-w-2xl text-sm text-[#8A97A6]">Agregação em tempo real dos jogos LIVE disponíveis nas ligas ESPN suportadas pelo FutebolLab. Não inclui competições fora desta fonte.</p>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-[11px] text-[#7f8ea0]">
              <span className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${live.loading ? 'bg-amber-400 animate-pulse' : 'bg-[#00ff9d] animate-pulse-live'}`} />{live.loading ? 'A sincronizar ligas...' : live.refreshing ? 'A atualizar...' : 'Feed global sincronizado'}</span>
              <span>Última atualização: {fmtDate(live.lastUpdated)}</span>
              <span>Fonte: ESPN (site.api.espn.com)</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl border border-[#00ff9d]/20 bg-[#00ff9d]/8 px-5 py-4 text-center min-w-[120px]">
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#8fdcc2]">LIVE agora</div>
              <div className="mt-1 text-4xl font-black text-[#00ff9d] tabular-nums">{totalLive}</div>
            </div>
            <Button variant="secondary" onClick={live.reload} ariaLabel="Atualizar jogos live" disabled={live.refreshing}><RefreshCw size={15} className={live.refreshing?'animate-spin':''}/>Atualizar</Button>
          </div>
        </div>
        <div className="relative mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Ligas suportadas" value={String(supported)} icon={<Signal size={14} />} />
          <Stat label="Jogos LIVE" value={String(totalLive)} icon={<Radio size={14} />} accent="#00ff9d" />
          <Stat label="Jogos carregados" value={String(live.matches.length)} icon={<Wifi size={14} />} accent="#00d4ff" />
          <Stat label="Erros de fonte" value={String(live.errors.length)} icon={<AlertTriangle size={14} />} accent={live.errors.length ? '#FFC85A' : '#8A97A6'} />
        </div>
      </section>

      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <label className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#708195]" />
            <input value={q} onChange={(e)=>setQ(e.target.value)} placeholder="Pesquisar equipa, liga, país..." className="w-full rounded-xl border border-white/10 bg-[#0b1118]/80 py-3 pl-9 pr-3 text-sm text-white outline-none focus:border-[#00d4ff]/50" />
          </label>
          <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
            <select value={country} onChange={(e)=>{ setCountry(e.target.value); setLeague('Todas'); setTeam('Todas'); }} className="rounded-xl border border-white/10 bg-[#0b1118]/80 px-3 py-3 text-sm text-white outline-none focus:border-[#00ff9d]/50">
              {countries.map((c) => <option key={c} value={c}>{c === 'Todas' ? 'Todos os países' : c}</option>)}
            </select>
            <select value={league} onChange={(e)=>{ setLeague(e.target.value); setTeam('Todas'); }} className="rounded-xl border border-white/10 bg-[#0b1118]/80 px-3 py-3 text-sm text-white outline-none focus:border-[#00ff9d]/50">
              {leagues.map((l) => <option key={l} value={l}>{l === 'Todas' ? 'Todas as ligas' : l}</option>)}
            </select>
            <select value={team} onChange={(e)=>setTeam(e.target.value)} className="rounded-xl border border-white/10 bg-[#0b1118]/80 px-3 py-3 text-sm text-white outline-none focus:border-[#00ff9d]/50 col-span-2 sm:col-span-1">
              {teams.map((t) => <option key={t} value={t}>{t === 'Todas' ? 'Todas as equipas' : t}</option>)}
            </select>
          </div>
          <div className="flex gap-2">
            {(['live','all'] as const).map((v) => (
              <button key={v} type="button" onClick={()=>setView(v)} className={`rounded-xl px-4 py-3 text-xs font-bold border transition ${view===v ? 'border-[#00ff9d]/30 bg-[#00ff9d]/10 text-[#7dffca]' : 'border-white/10 text-[#8A97A6] hover:text-white'}`}>
                {v === 'live' ? `Só LIVE (${totalLive})` : `Todos estados (${live.matches.length})`}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {live.errors.length > 0 && (
        <div className="rounded-xl border border-amber-400/25 bg-amber-400/8 p-4 text-xs text-amber-200">
          <div className="flex items-center gap-2 font-semibold"><AlertTriangle size={14} />Algumas ligas não responderam (dados parciais)</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {live.errors.map((e) => <span key={e.league} className="rounded-full border border-amber-400/20 bg-black/20 px-2.5 py-1">{e.league}</span>)}
          </div>
        </div>
      )}

      {live.loading && live.matches.length === 0 ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({length:6}).map((_,i)=>(<div key={i} className="cinema-panel rounded-2xl p-5 animate-pulse"><div className="h-3 w-24 rounded bg-white/8" /><div className="mt-5 h-10 rounded bg-white/6" /><div className="mt-4 h-3 w-32 rounded bg-white/6" /></div>))}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-8">
          <EmptyState
            title={view === 'live' ? 'Sem jogos em direto neste momento' : 'Sem jogos para este filtro'}
            description={view === 'live' ? 'Quando houver jogos LIVE nas ligas ESPN suportadas, eles aparecem aqui automaticamente. Podes mudar para “Todos estados” para ver jogos agendados/finalizados carregados.' : 'Ajusta país, liga ou pesquisa.'}
            action={<Button size="sm" variant="secondary" onClick={live.reload}>Atualizar</Button>}
          />
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((m) => {
            const st = statusLabel(m.status, m.statusDetail, m.clock);
            return (
              <div key={`${m.leagueCode}:${m.id}`} className={`hover-lift rounded-2xl border p-4 ${m.status==='in' ? 'border-[#00ff9d]/25 bg-[linear-gradient(180deg,rgba(0,255,157,0.08),rgba(8,12,18,0.94))] shadow-[0_0_0_1px_rgba(0,255,157,0.06)]' : 'border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.03),rgba(8,12,18,0.92))]'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#708195] truncate">{m.leagueCountry} · {m.leagueName}</div>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${st.tone==='neon' ? 'border-[#00ff9d]/30 bg-[#00ff9d]/10 text-[#7dffca]' : st.tone==='amber' ? 'border-amber-400/30 bg-amber-400/10 text-amber-300' : st.tone==='red' ? 'border-red-500/30 bg-red-500/10 text-red-300' : st.tone==='blue' ? 'border-[#00d4ff]/25 bg-[#00d4ff]/8 text-[#8beaff]' : 'border-white/10 bg-white/5 text-[#9aa8b7]'}`}>
                    {st.live && <span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" />}
                    {st.label}
                  </span>
                </div>
                <div className="mt-4 flex items-center gap-3">
                  <div className="flex min-w-0 flex-1 items-center gap-2">{crest(m.home.logo,m.home.name)}<span className="truncate text-sm font-semibold text-white">{m.home.shortName || m.home.name}</span></div>
                  <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-center min-w-[76px]">
                    <div className="text-xl font-black tabular-nums text-white">{m.homeScore ?? '–'}<span className="text-[#00ff9d]">:</span>{m.awayScore ?? '–'}</div>
                  </div>
                  <div className="flex min-w-0 flex-1 items-center justify-end gap-2"><span className="truncate text-sm font-semibold text-white text-right">{m.away.shortName || m.away.name}</span>{crest(m.away.logo,m.away.name)}</div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3 text-[10px] text-[#708195]">
                  <span className="inline-flex items-center gap-1 min-w-0 truncate"><Clock3 size={11} className="shrink-0" /><span className="truncate">{m.status === 'pre' ? fmtDate(m.date) : (m.statusDetail || (m.status === 'post' ? 'Final' : 'Live'))}</span></span>
                  <span className="truncate hidden sm:inline">{m.venue || m.leagueShortName}</span>
                </div>
                <div className="mt-3 flex justify-end">
                  <WatchLiveButton match={{ id: m.id, home: m.home.name, away: m.away.name, league: m.leagueName, country: m.leagueCountry, kickoff: m.date }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="rounded-xl border border-white/8 bg-white/[0.02] p-4 text-[11px] leading-relaxed text-[#7f8ea0]">
        <strong className="text-slate-200">Cobertura:</strong> mostra os jogos LIVE disponíveis nas ligas ESPN atualmente suportadas no FutebolLab ({live.leagues.map(l=>l.shortName).join(', ')}). Não é uma cobertura mundial completa.
      </div>
    </div>
  );
}

function Stat({ label, value, icon, accent = '#ffffff' }: { label: string; value: string; icon: React.ReactNode; accent?: string }) {
  return (
    <div className="rounded-xl border border-white/8 bg-black/20 p-3">
      <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-[#708195]"><span>{label}</span><span style={{color:accent}}>{icon}</span></div>
      <div className="mt-2 text-2xl font-black tabular-nums" style={{color:accent}}>{value}</div>
    </div>
  );
}
