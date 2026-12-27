import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Clock3, Flame, Radio, TrendingUp, Trophy } from 'lucide-react';
import { analyzeMatch } from '../../core/probability/model';
import type { MatchAnalysis } from '../../core/probability/types';
import type { RealMatch } from '../../core/realdata/types';
import { useRealData } from '../../app/useRealData';
import { useLiveData } from '../../app/useLiveData';
import { REAL_LEAGUES } from '../../core/realdata/espn';
import { Badge, Button, Card } from '../components/Primitives';
import { CompactMatchCard } from '../components/MatchCard';
import { WatchLiveButton } from '../components/WatchLiveButton';

function fmtDate(v: string) {
  const d = new Date(v); if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleString('pt-PT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}
function mkt(a: MatchAnalysis | null | undefined, id: string) { return a?.markets.find((m)=>m.id===id)?.probability ?? null; }
function crest(logo?: string, name?: string, cls='h-10 w-10') {
  return logo ? <img src={logo} alt={name ?? ''} loading="lazy" className={`${cls} object-contain`} /> : <div className={`${cls} rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[10px] font-bold text-[#8A97A6]`}>{(name ?? '—').slice(0,2).toUpperCase()}</div>;
}

export function DashboardPage() {
  const real = useRealData('eng.1', true);
  const liveData = useLiveData(true, 120000);
  const [league, setLeague] = useState<string>(real.leagueCode);

  useEffect(() => { setLeague(real.leagueCode); }, [real.leagueCode]);
  useEffect(() => { if (league !== real.leagueCode && REAL_LEAGUES.some(l=>l.code===league)) real.setLeagueCode(league as any); }, [league]); // eslint-disable-line

  const leagueMatches = real.data?.matches ?? [];
  const merged = useMemo(() => {
    const map = new Map<string, RealMatch>();
    for (const m of liveData.matches) map.set(`${m.leagueCode}:${m.id}`, m);
    for (const m of leagueMatches) map.set(`${m.leagueCode}:${m.id}`, m);
    return Array.from(map.values());
  }, [liveData.matches, leagueMatches]);

  const live = merged.filter(m=>m.status==='in').sort((a,b)=>a.date.localeCompare(b.date));
  const upcoming = merged.filter(m=>m.status==='pre').sort((a,b)=>a.date.localeCompare(b.date));
  const finished = merged.filter(m=>m.status==='post').sort((a,b)=>b.date.localeCompare(a.date));

  const analyses = useMemo(() => {
    const map = new Map<string, MatchAnalysis | null>();
    if (!real.data) return map;
    for (const m of real.data.matches) { if (m.status === 'post') continue; map.set(m.id, analyzeMatch(m, real.data.standings, real.data.matches)); }
    return map;
  }, [real.data]);

  const featured = live[0] ?? upcoming.find(m=>m.leagueCode===league) ?? upcoming[0] ?? finished[0] ?? null;
  const fa = featured ? analyses.get(featured.id) : null;
  const ph=mkt(fa,'1X2_H'); const pd=mkt(fa,'1X2_D'); const pa=mkt(fa,'1X2_A');

  function openMatch(m: RealMatch) { window.location.hash = `/analise?match=${encodeURIComponent(m.id)}&league=${encodeURIComponent(m.leagueCode)}`; }
  function go(path: string) { window.location.hash = path; }

  const leagueChips = [{ code: 'all', name: 'Todas' }, ...REAL_LEAGUES.map(l => ({ code: l.code, name: l.shortName || l.name }))];

  return (
    <div className="space-y-4 sm:space-y-5">
      <section className="cinema-panel rounded-[24px] p-4 sm:p-6 overflow-hidden">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#C8FF00]/10 blur-3xl" />
        <div className="pointer-events-none absolute left-1/3 -bottom-20 h-48 w-48 rounded-full bg-[#00d4ff]/8 blur-3xl" />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <Badge tone="neon"><span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" />EM DIRETO</Badge>
            <Badge tone="blue">Dados reais ESPN</Badge>
            <span className="text-[11px] text-[#7f8ea0] ml-auto">{real.data ? `Atualizado ${fmtDate(real.data.fetchedAt)}` : 'A sincronizar...'}</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-[0.95]">
            Futebol.
            <span className="block text-[#dfff5a]">Decisões inteligentes.</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm text-[#93a2b3]">Probabilidades, jogos ao vivo e TV integrada — numa experiência mobile rápida e clara.</p>

          <div className="mt-4 flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
            {leagueChips.filter(l=>l.code!=='all').map((l) => {
              const isSelected = league === l.code;
              return (
                <button key={l.code} type="button" onClick={() => { setLeague(l.code); real.setLeagueCode(l.code as any); }}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold border transition ${isSelected ? 'bg-[#C8FF00]/14 text-[#eaff7a] border-[#C8FF00]/25' : 'border-white/10 bg-white/[0.03] text-[#9aa8b7] hover:text-white'}`}>
                  {l.name}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured match */}
      {featured && (
        <section className="cinema-panel rounded-[24px] overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-white/8">
            <div className="flex items-center gap-2 min-w-0">
              <Flame size={14} className="text-[#C8FF00] shrink-0" />
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C8FF00]">Jogo em destaque</span>
              <span className="text-[11px] text-[#708195] truncate hidden sm:inline">· {featured.leagueName}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <WatchLiveButton compact match={{ id: featured.id, home: featured.home.name, away: featured.away.name, league: featured.leagueName, kickoff: featured.date, country: (featured as any).leagueCountry }} />
              <button type="button" onClick={()=>openMatch(featured)} className="text-[11px] font-semibold text-[#dfff5a] hover:underline">Abrir</button>
            </div>
          </div>
          <button type="button" onClick={()=>openMatch(featured)} className="w-full text-left p-4 sm:p-5">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="rounded-2xl border border-white/10 bg-black/25 p-2.5 shrink-0">{crest(featured.home.logo, featured.home.name, 'h-11 w-11 sm:h-14 sm:w-14')}</div>
                <div className="min-w-0">
                  <div className="text-base sm:text-2xl font-black text-white truncate">{featured.home.name}</div>
                  <div className="text-[10px] sm:text-xs text-[#8A97A6] truncate">{featured.homeRecord || featured.homeForm || ' '}</div>
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/35 px-4 sm:px-7 py-4 text-center min-w-[92px]">
                <div className="text-[9px] uppercase tracking-[0.2em] text-[#708195] mb-1">{featured.status==='in' ? (featured.clock || 'EM DIRETO') : featured.status==='post' ? 'Final' : 'Hora'}</div>
                <div className="text-3xl sm:text-5xl font-black tabular-nums text-white leading-none">{featured.homeScore ?? '–'}<span className="text-[#C8FF00] mx-1">:</span>{featured.awayScore ?? '–'}</div>
                <div className="mt-2 text-[10px] text-[#9aa8b7]">{featured.status==='pre' ? fmtDate(featured.date) : (featured.statusDetail || '')}</div>
              </div>
              <div className="flex items-center justify-end gap-3 min-w-0">
                <div className="min-w-0 text-right">
                  <div className="text-base sm:text-2xl font-black text-white truncate">{featured.away.name}</div>
                  <div className="text-[10px] sm:text-xs text-[#8A97A6] truncate">{featured.awayRecord || featured.awayForm || ' '}</div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/25 p-2.5 shrink-0">{crest(featured.away.logo, featured.away.name, 'h-11 w-11 sm:h-14 sm:w-14')}</div>
              </div>
            </div>
            {(ph!=null && pd!=null && pa!=null) && (
              <div className="mt-4 grid grid-cols-3 gap-2 max-w-md mx-auto">
                {[{l:'1 Casa',v:ph,c:'text-[#7dffca] border-[#00ff9d]/15 bg-[#00ff9d]/[0.05]'},{l:'X Empate',v:pd,c:'text-[#d5dde6] border-white/10 bg-white/[0.03]'},{l:'2 Fora',v:pa,c:'text-[#8beaff] border-[#00d4ff]/15 bg-[#00d4ff]/[0.05]'}].map(x=>(
                  <div key={x.l} className={`rounded-xl border px-3 py-2.5 text-center ${x.c}`}>
                    <div className="text-[9px] uppercase tracking-wider opacity-70">{x.l}</div>
                    <div className="mt-1 text-lg font-black tabular-nums">{(x.v*100).toFixed(0)}%</div>
                  </div>
                ))}
              </div>
            )}
          </button>
        </section>
      )}

      {/* Em direto */}
      <Section title="Em direto" icon={<Radio size={15} className="text-[#00ff9d]" />} action={<button type="button" onClick={()=>go('/live')} className="text-xs font-semibold text-[#8A97A6] hover:text-white inline-flex items-center gap-1">Ver em direto <ChevronRight size={14}/></button>}>
        {live.length === 0 ? <EmptyInline text="Sem jogos em direto neste momento nas ligas suportadas." /> : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {live.slice(0,6).map((m)=>{ const a=analyses.get(m.id); return <CompactMatchCard key={`${m.leagueCode}:${m.id}`} league={m.leagueName} country={(m as any).leagueCountry} homeName={m.home.shortName||m.home.name} awayName={m.away.shortName||m.away.name} homeLogo={m.home.logo} awayLogo={m.away.logo} homeScore={m.homeScore} awayScore={m.awayScore} status={m.status} statusDetail={m.statusDetail} clock={m.clock} dateLabel={fmtDate(m.date)} probHome={mkt(a,'1X2_H')} probDraw={mkt(a,'1X2_D')} probAway={mkt(a,'1X2_A')} onOpen={()=>openMatch(m)} watchMatch={{id:m.id,home:m.home.name,away:m.away.name,league:m.leagueName,country:(m as any).leagueCountry,kickoff:m.date}} />; })}
          </div>
        )}
      </Section>

      {/* Próximos */}
      <Section title="Próximos jogos" icon={<Clock3 size={15} className="text-[#00d4ff]" />} action={<button type="button" onClick={()=>go('/jogos?tab=upcoming')} className="text-xs font-semibold text-[#8A97A6] hover:text-white inline-flex items-center gap-1">Todos <ChevronRight size={14}/></button>}>
        {upcoming.length === 0 ? <EmptyInline text="Sem próximos jogos na janela atual." /> : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {upcoming.slice(0,6).map((m)=>{ const a=analyses.get(m.id); return <CompactMatchCard key={`${m.leagueCode}:${m.id}`} league={m.leagueName} country={(m as any).leagueCountry} homeName={m.home.shortName||m.home.name} awayName={m.away.shortName||m.away.name} homeLogo={m.home.logo} awayLogo={m.away.logo} homeScore={m.homeScore} awayScore={m.awayScore} status={m.status} statusDetail={m.statusDetail} clock={m.clock} dateLabel={fmtDate(m.date)} probHome={mkt(a,'1X2_H')} probDraw={mkt(a,'1X2_D')} probAway={mkt(a,'1X2_A')} onOpen={()=>openMatch(m)} watchMatch={{id:m.id,home:m.home.name,away:m.away.name,league:m.leagueName,country:(m as any).leagueCountry,kickoff:m.date}} />; })}
          </div>
        )}
      </Section>

      {/* Finalizados */}
      <Section title="Resultados recentes" icon={<Trophy size={15} className="text-[#FFC85A]" />} action={<button type="button" onClick={()=>go('/jogos?tab=finished')} className="text-xs font-semibold text-[#8A97A6] hover:text-white inline-flex items-center gap-1">Ver mais <ChevronRight size={14}/></button>}>
        {finished.length === 0 ? <EmptyInline text="Sem resultados recentes na janela atual." /> : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {finished.slice(0,6).map((m)=> <CompactMatchCard key={`${m.leagueCode}:${m.id}`} league={m.leagueName} country={(m as any).leagueCountry} homeName={m.home.shortName||m.home.name} awayName={m.away.shortName||m.away.name} homeLogo={m.home.logo} awayLogo={m.away.logo} homeScore={m.homeScore} awayScore={m.awayScore} status={m.status} statusDetail={m.statusDetail} clock={m.clock} dateLabel={fmtDate(m.date)} onOpen={()=>openMatch(m)} watchMatch={{id:m.id,home:m.home.name,away:m.away.name,league:m.leagueName,country:(m as any).leagueCountry,kickoff:m.date}} />)}
          </div>
        )}
      </Section>

      <Card className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#C8FF00]/10 border border-[#C8FF00]/20 flex items-center justify-center text-[#dfff5a]"><TrendingUp size={18}/></div>
          <div>
            <div className="text-sm font-bold text-white">Análises e probabilidades</div>
            <div className="text-xs text-[#8A97A6]">Modelo estatístico Poisson/Dixon-Coles com dados reais. Sem odds inventadas.</div>
          </div>
        </div>
        <Button size="sm" onClick={()=>go('/analise')}>Abrir análise</Button>
      </Card>
    </div>
  );
}

function Section({ title, icon, action, children }: { title: string; icon: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2"><span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.04] border border-white/8">{icon}</span><h2 className="text-base sm:text-lg font-bold text-white">{title}</h2></div>
        {action}
      </div>
      {children}
    </section>
  );
}
function EmptyInline({ text }: { text: string }) {
  return <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-6 text-sm text-[#8A97A6]">{text}</div>;
}
