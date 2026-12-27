import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Calendar, MapPin, Tv } from 'lucide-react';
import { analyzeMatch } from '../../core/probability/model';
import type { MatchAnalysis } from '../../core/probability/types';
import { useRealData } from '../../app/useRealData';
import { useLiveData } from '../../app/useLiveData';
import { REAL_LEAGUES } from '../../core/realdata/espn';
import type { RealMatch } from '../../core/realdata/types';
import { Badge, Button, Card, EmptyState } from '../components/Primitives';
import { WatchLiveButton } from '../components/WatchLiveButton';
import { StatusPill } from '../components/MatchCard';
import { matchChannels, loadTvChannels, type WatchChannel } from '../../app/watchLive';
import { AdvancedAnalysisPanel } from '../components/AdvancedAnalysisPanel';

function fmtDate(v: string) { const d = new Date(v); return Number.isNaN(d.getTime()) ? v : d.toLocaleString('pt-PT', { weekday:'short', day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' }); }
function crest(logo?: string, name?: string, cls='h-12 w-12 sm:h-16 sm:w-16') {
  return logo ? <img src={logo} alt={name ?? ''} className={`${cls} object-contain`} /> : <div className={`${cls} rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-sm font-bold text-[#8A97A6]`}>{(name??'—').slice(0,2).toUpperCase()}</div>;
}
const mkt = (a: MatchAnalysis | null | undefined, id: string) => a?.markets.find(x=>x.id===id)?.probability ?? null;
const pct = (v: number | null) => v == null ? '—' : `${(v*100).toFixed(1)}%`;
const odd = (v: number | null) => v == null ? '—' : (1/v).toFixed(2);

export function MatchCenterPage({ matchId, leagueCode, onBack }: { matchId: string; leagueCode?: string; onBack: () => void }) {
  const real = useRealData((leagueCode as any) || 'eng.1', true);
  const liveData = useLiveData(true, 120000);
  const [tab, setTab] = useState<'resumo'|'estatisticas'|'classificacao'|'analise'|'tv'>('resumo');
  const [channels, setChannels] = useState<WatchChannel[]>([]);
  const [tvLoaded, setTvLoaded] = useState(false);

  useEffect(() => { if (leagueCode && REAL_LEAGUES.some(l=>l.code===leagueCode) && real.leagueCode !== leagueCode) real.setLeagueCode(leagueCode as any); }, [leagueCode]); // eslint-disable-line

  const match: RealMatch | null = useMemo(() => {
    const all = [...(real.data?.matches ?? []), ...liveData.matches];
    return all.find(m => m.id === matchId && (!leagueCode || m.leagueCode === leagueCode)) || all.find(m => m.id === matchId) || null;
  }, [real.data?.matches, liveData.matches, matchId, leagueCode]);

  const analysis = useMemo(() => {
    if (!match || !real.data || match.status === 'post') return null;
    return analyzeMatch(match, real.data.standings, real.data.matches);
  }, [match, real.data]);

  useEffect(() => {
    if (tab !== 'tv' || tvLoaded) return;
    loadTvChannels().then(setChannels).catch(()=>setChannels([])).finally(()=>setTvLoaded(true));
  }, [tab, tvLoaded]);

  const suggestions = useMemo(() => {
    if (!match) return [];
    return matchChannels(channels, { id: match.id, home: match.home.name, away: match.away.name, league: match.leagueName, country: (match as any).leagueCountry, kickoff: match.date });
  }, [match, channels]);

  const standingsRows = useMemo(() => {
    const rows = real.data?.standings?.rows ?? [];
    if (!match) return rows.slice(0, 10);
    const ids = new Set([match.home.id, match.away.id]);
    const picked = rows.filter(r=>ids.has(r.teamId));
    if (picked.length === 0) return rows.slice(0, 10);
    // show neighborhood around teams
    const indexes = rows.map((r,i)=> ids.has(r.teamId)?i:-1).filter(i=>i>=0);
    const min = Math.max(0, Math.min(...indexes)-2);
    const max = Math.min(rows.length, Math.max(...indexes)+3);
    return rows.slice(min, max);
  }, [real.data?.standings, match]);

  if (!match && (real.loading || liveData.loading)) {
    return <div className="space-y-4"><div className="h-10 w-40 rounded-xl bg-white/5 animate-pulse" /><div className="h-56 rounded-2xl bg-white/5 animate-pulse" /></div>;
  }
  if (!match) {
    return <Card className="p-8"><EmptyState title="Jogo não encontrado" description="Este jogo não está disponível na janela de dados atual." action={<Button size="sm" onClick={onBack}>Voltar</Button>} /></Card>;
  }

  const ph=mkt(analysis,'1X2_H'); const pd=mkt(analysis,'1X2_D'); const pa=mkt(analysis,'1X2_A');
  const markets = [
    { label:'1', v:ph },{label:'X',v:pd},{label:'2',v:pa},
    {label:'Over 1.5',v:mkt(analysis,'OU_1.5_OVER')},{label:'Under 1.5',v:mkt(analysis,'OU_1.5_UNDER')},
    {label:'Over 2.5',v:mkt(analysis,'OU_2.5_OVER')},{label:'Under 2.5',v:mkt(analysis,'OU_2.5_UNDER')},
    {label:'Over 3.5',v:mkt(analysis,'OU_3.5_OVER')},{label:'Under 3.5',v:mkt(analysis,'OU_3.5_UNDER')},
    {label:'BTTS Sim',v:mkt(analysis,'BTTS_YES')},{label:'BTTS Não',v:mkt(analysis,'BTTS_NO')},
    {label:'1X',v:mkt(analysis,'DC_1X')},{label:'X2',v:mkt(analysis,'DC_X2')},{label:'12',v:mkt(analysis,'DC_12')},
  ].filter(m=>m.v!=null);

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-sm text-[#9aa8b7] hover:text-white"><ArrowLeft size={16}/>Voltar</button>

      <section className="cinema-panel rounded-[24px] p-4 sm:p-6">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#C8FF00]/10 blur-3xl" />
        <div className="relative">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A97A6] truncate">{(match as any).leagueCountry ? `${(match as any).leagueCountry} · ` : ''}{match.leagueName}</div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#7f8ea0]">
                <span className="inline-flex items-center gap-1"><Calendar size={12}/>{fmtDate(match.date)}</span>
                {match.venue && <span className="inline-flex items-center gap-1"><MapPin size={12}/>{match.venue}</span>}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusPill status={match.status} detail={match.statusDetail} clock={match.clock} dateLabel={fmtDate(match.date)} />
              <WatchLiveButton match={{ id: match.id, home: match.home.name, away: match.away.name, league: match.leagueName, country: (match as any).leagueCountry, kickoff: match.date }} />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
            <div className="flex flex-col items-center gap-2 text-center min-w-0">
              <div className="rounded-2xl border border-white/10 bg-black/25 p-3">{crest(match.home.logo, match.home.name)}</div>
              <div className="text-sm sm:text-xl font-black text-white leading-tight break-words">{match.home.name}</div>
              <div className="text-[10px] text-[#8A97A6]">{match.homeRecord || match.homeForm || ' '}</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/35 px-4 sm:px-8 py-4 text-center min-w-[96px]">
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#708195] mb-2">{match.status==='pre'?'vs':'Resultado'}</div>
              <div className="text-4xl sm:text-5xl font-black tabular-nums text-white">{match.homeScore ?? '–'}<span className="text-[#C8FF00] mx-1.5">:</span>{match.awayScore ?? '–'}</div>
              <div className="mt-2 text-[11px] text-[#9aa8b7]">{match.status==='in' ? (match.clock || 'EM DIRETO') : (match.statusDetail || (match.status==='post'?'Final':'Agendado'))}</div>
            </div>
            <div className="flex flex-col items-center gap-2 text-center min-w-0">
              <div className="rounded-2xl border border-white/10 bg-black/25 p-3">{crest(match.away.logo, match.away.name)}</div>
              <div className="text-sm sm:text-xl font-black text-white leading-tight break-words">{match.away.name}</div>
              <div className="text-[10px] text-[#8A97A6]">{match.awayRecord || match.awayForm || ' '}</div>
            </div>
          </div>

          {(ph!=null&&pd!=null&&pa!=null) && (
            <div className="mt-5 rounded-2xl border border-white/8 bg-black/20 p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8A97A6]">Probabilidades 1X2 (modelo)</div>
                <span className="text-[10px] text-[#708195]">estimativa estatística</span>
              </div>
              <div className="flex h-2 overflow-hidden rounded-full bg-white/8">
                <div style={{width:`${ph*100}%`, background:'#00ff9d'}} />
                <div style={{width:`${pd*100}%`, background:'#8a97a6'}} />
                <div style={{width:`${pa*100}%`, background:'#00d4ff'}} />
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs font-bold">
                <div className="text-[#7dffca]">Casa {pct(ph)}</div>
                <div className="text-[#c8d3df]">Empate {pct(pd)}</div>
                <div className="text-[#8beaff]">Fora {pct(pa)}</div>
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {([['resumo','Resumo'],['estatisticas','Estatísticas'],['classificacao','Classificação'],['analise','Análise'],['tv','TV']] as const).map(([id,label])=>(
          <button key={id} type="button" onClick={()=>setTab(id)} className={`shrink-0 rounded-xl px-4 py-2.5 text-xs font-bold border transition ${tab===id?'bg-[#C8FF00]/12 text-[#eaff7a] border-[#C8FF00]/25':'border-white/8 text-[#8A97A6] bg-white/[0.02]'}`}>{label}</button>
        ))}
      </div>

      {tab === 'resumo' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-4 sm:p-5">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C8FF00] mb-3">Resumo do jogo</div>
            <div className="space-y-2 text-sm">
              <Row label="Estado" value={match.status==='in' ? (match.clock || 'Em direto') : match.status==='post' ? 'Final' : 'Agendado'} />
              <Row label="Competição" value={match.leagueName} />
              <Row label="Data/Hora" value={fmtDate(match.date)} />
              <Row label="Local" value={match.venue || 'Indisponível'} />
              <Row label="Forma casa" value={match.homeForm || 'Indisponível'} />
              <Row label="Forma fora" value={match.awayForm || 'Indisponível'} />
            </div>
          </Card>
          <Card className="p-4 sm:p-5">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#00d4ff] mb-3">Mercados principais</div>
            {markets.length ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {markets.slice(0,9).map(m => (
                  <div key={m.label} className="rounded-xl border border-white/8 bg-black/20 px-3 py-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-[#708195]">{m.label}</div>
                    <div className="mt-1 text-base font-black text-white">{pct(m.v)}</div>
                    <div className="text-[10px] text-[#7f8ea0]">odd justa {odd(m.v)}</div>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-[#8A97A6]">Probabilidades indisponíveis para este jogo (dados insuficientes ou jogo finalizado).</p>}
            <p className="mt-3 text-[10px] text-[#708195]">Odds justas estimadas pelo modelo FutebolLab (não são odds de casa de apostas).</p>
          </Card>
        </div>
      )}

      {tab === 'estatisticas' && (
        <Card className="p-4 sm:p-5">
          <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C8FF00] mb-3">Estatísticas</div>
          {match.statistics ? (
            <div className="space-y-3">
              {[
                ['Posse', match.statistics.possession, '%'],
                ['Remates', match.statistics.shots, ''],
                ['Remates à baliza', match.statistics.shotsOnTarget, ''],
                ['Cantos', match.statistics.corners, ''],
                ['Faltas', match.statistics.fouls, ''],
                ['Amarelos', match.statistics.yellowCards, ''],
                ['Vermelhos', match.statistics.redCards, ''],
              ].filter(([,v])=>Array.isArray(v)).map(([label, v, suffix]) => {
                const pair = v as [number,number];
                const total = pair[0]+pair[1] || 1;
                return (
                  <div key={String(label)}>
                    <div className="flex justify-between text-xs text-[#9aa8b7] mb-1"><span className="font-semibold text-white">{pair[0]}{suffix}</span><span>{label as string}</span><span className="font-semibold text-white">{pair[1]}{suffix}</span></div>
                    <div className="flex h-1.5 overflow-hidden rounded-full bg-white/8"><div style={{width:`${(pair[0]/total)*100}%`}} className="bg-[#00ff9d]" /><div style={{width:`${(pair[1]/total)*100}%`}} className="bg-[#00d4ff]" /></div>
                  </div>
                );
              })}
            </div>
          ) : <p className="text-sm text-[#8A97A6]">Estatísticas detalhadas indisponíveis nesta fonte para este jogo. {match.status==='pre' ? 'Jogos agendados normalmente não têm estatísticas ao vivo.' : 'A ESPN pode não fornecer estatísticas para este evento.'}</p>}
        </Card>
      )}

      {tab === 'classificacao' && (
        <Card className="p-4 sm:p-5 overflow-hidden">
          <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C8FF00] mb-3">Classificação (contexto)</div>
          {standingsRows.length ? (
            <div className="overflow-x-auto -mx-1">
              <table className="w-full min-w-[520px] text-xs">
                <thead className="text-[10px] uppercase tracking-wider text-[#708195]"><tr><th className="px-2 py-2 text-left">#</th><th className="px-2 py-2 text-left">Equipa</th><th className="px-2 py-2 text-center">J</th><th className="px-2 py-2 text-center">V-E-D</th><th className="px-2 py-2 text-center">GM-GS</th><th className="px-2 py-2 text-center">Pts</th></tr></thead>
                <tbody>
                  {standingsRows.map(r => {
                    const hl = r.teamId === match.home.id || r.teamId === match.away.id;
                    return <tr key={r.teamId} className={`border-t border-white/6 ${hl ? 'bg-[#C8FF00]/[0.06]' : ''}`}><td className="px-2 py-2 font-bold text-[#9aa8b7]">{r.rank}</td><td className="px-2 py-2 font-semibold text-white">{r.teamName}</td><td className="px-2 py-2 text-center">{r.played}</td><td className="px-2 py-2 text-center text-[#9aa8b7]">{r.wins}-{r.draws}-{r.losses}</td><td className="px-2 py-2 text-center text-[#9aa8b7]">{r.goalsFor}-{r.goalsAgainst}</td><td className="px-2 py-2 text-center font-black text-white">{r.points}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
          ) : <p className="text-sm text-[#8A97A6]">Classificação indisponível para esta competição/fonte.</p>}
        </Card>
      )}

      {tab === 'analise' && (
        <div className="space-y-4">
          <Card className="p-4 sm:p-5">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C8FF00] mb-3">Análise do modelo</div>
            {analysis ? (
              <div className="space-y-4">
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  <Mini label="λ Casa" value={analysis.explanation.lambdaHome.toFixed(2)} />
                  <Mini label="λ Fora" value={analysis.explanation.lambdaAway.toFixed(2)} />
                  <Mini label="Vantagem casa" value={analysis.explanation.homeAdvantage.toFixed(2)} />
                  <Mini label="Qualidade dados" value={analysis.quality.level} />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white mb-2">Factores</div>
                  <ul className="space-y-1 text-[12px] text-[#9aa8b7]">{analysis.explanation.factors.map((f,i)=><li key={i}>• {f}</li>)}</ul>
                </div>
                {analysis.explanation.warnings.length > 0 && <div className="rounded-xl border border-amber-400/25 bg-amber-400/8 p-3 text-xs text-amber-200">{analysis.explanation.warnings.map((w,i)=><div key={i}>• {w}</div>)}</div>}
              </div>
            ) : <p className="text-sm text-[#8A97A6]">{match.status==='post' ? 'Jogo finalizado: probabilidades pré-jogo não mostradas neste painel.' : 'Dados insuficientes para calcular probabilidades fiáveis.'}</p>}
          </Card>
          <AdvancedAnalysisPanel match={match} standings={real.data?.standings ?? null} allMatches={real.data?.matches ?? []} analysis={analysis} />
        </div>
      )}

      {tab === 'tv' && (
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C8FF00]">TV / Onde ver</div>
            <Badge tone="blue">Playlist integrada</Badge>
          </div>
          {!tvLoaded ? <div className="text-sm text-[#8A97A6]">A carregar canais...</div> : suggestions.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs text-[#8A97A6]">Canais sugeridos/possíveis na tua playlist. Sem confirmação de programação em tempo real.</p>
              {suggestions.map(s => (
                <button key={s.channel.id} type="button" onClick={()=>{ try{sessionStorage.setItem('futebollab-tv-selected-channel', s.channel.id);}catch{} window.location.hash='/tv'; }} className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-black/20 p-3 text-left hover:border-[#C8FF00]/25 transition">
                  {s.channel.logo ? <img src={s.channel.logo} alt="" className="h-9 w-9 rounded-lg object-contain bg-white/5" loading="lazy" /> : <div className="h-9 w-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-[#8A97A6]"><Tv size={14}/></div>}
                  <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold text-white">{s.channel.name}</div><div className="text-[11px] text-[#8A97A6] truncate">{s.channel.bucket} · {s.channel.country}</div><div className="text-[10px] text-[#708195] mt-0.5">{s.reason}</div></div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold border ${s.confidence==='possivel'?'bg-amber-400/10 text-amber-300 border-amber-400/20':'bg-[#00d4ff]/10 text-[#8beaff] border-[#00d4ff]/20'}`}>{s.confidence==='possivel'?'Possível transmissão':'Canal sugerido'}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-white/8 bg-black/20 p-4">
              <div className="text-sm font-semibold text-white">Transmissão não disponível na playlist</div>
              <p className="mt-1 text-xs text-[#8A97A6]">Não encontrámos um canal PT/BR de futebol na playlist que corresponda a este jogo.</p>
              <Button size="sm" variant="secondary" className="mt-3" onClick={()=>{ window.location.hash='/tv'; }}>Abrir TV</Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

function Row({label,value}:{label:string;value:string}) {
  return <div className="flex items-center justify-between gap-3 border-b border-white/6 py-2 last:border-0"><span className="text-[#8A97A6]">{label}</span><span className="text-white font-medium text-right">{value}</span></div>;
}
function Mini({label,value}:{label:string;value:string}) {
  return <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-[10px] uppercase tracking-wider text-[#708195]">{label}</div><div className="mt-1 text-lg font-black text-white">{value}</div></div>;
}
