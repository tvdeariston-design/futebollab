import { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import { Maximize2, Radio, RefreshCw, Search, Signal, Star, Tv, X, Play, AlertTriangle } from 'lucide-react';
import { Badge, Button, Card, EmptyState } from '../components/Primitives';
import { getPendingTvChannel } from '../components/WatchLiveButton';

type Channel = {
  id: string;
  name: string;
  logo?: string | null;
  url: string;
  group?: string;
  country: 'Portugal' | 'Brasil';
  bucket: string;
};

type TvManifest = {
  generatedAt?: string;
  totals?: { all?: number; selected?: number; portugal?: number; brazil?: number; excluded?: number };
  channels: Channel[];
};

const FAVORITES_KEY = 'futebollab-tv-favorites';
const LAST_CHANNEL_KEY = 'futebollab-tv-last-channel';
const LAST_UPDATED_KEY = 'futebollab-tv-last-updated';

function loadLS<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function saveLS<T>(key: string, value: T) {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}

export function TVPage() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [manifest, setManifest] = useState<TvManifest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [country, setCountry] = useState<'Todos' | 'Portugal' | 'Brasil'>('Todos');
  const [bucket, setBucket] = useState('Todos');
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [showFavOnly, setShowFavOnly] = useState(false);
  const [current, setCurrent] = useState<Channel | null>(null);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [playerStatus, setPlayerStatus] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  useEffect(() => {
    setFavorites(new Set(loadLS<string[]>(FAVORITES_KEY, [])));
  }, []);
  useEffect(() => { saveLS(FAVORITES_KEY, Array.from(favorites)); }, [favorites]);

  const loadChannels = async () => {
    setLoading(true); setError(null);
    try {
      const res = await fetch(`./data/tv-playlist.json?ts=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Lista de canais indisponível neste momento.');
      const data = (await res.json()) as TvManifest;
      const list = Array.isArray(data.channels) ? data.channels.filter((c) => c && c.url && c.name && (c.country === 'Portugal' || c.country === 'Brasil')) : [];
      if (list.length === 0) throw new Error('Nenhum canal de futebol disponível.');
      setManifest(data);
      setChannels(list);
      const pending = getPendingTvChannel();
      const lastId = loadLS<string | null>(LAST_CHANNEL_KEY, null);
      const pickId = pending || lastId;
      if (pickId) {
        const found = list.find((c) => c.id === pickId);
        if (found) setCurrent(found);
      }
      if (data.generatedAt) saveLS(LAST_UPDATED_KEY, data.generatedAt);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao carregar canais.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void loadChannels(); }, []);

  const destroyPlayer = () => {
    if (hlsRef.current) { hlsRef.current.destroy(); hlsRef.current = null; }
    const v = videoRef.current;
    if (v) { v.pause(); v.removeAttribute('src'); v.load(); }
  };

  useEffect(() => {
    const v = videoRef.current;
    if (!current || !v) { destroyPlayer(); setPlayerStatus('idle'); setPlayerError(null); return; }
    setPlayerError(null);
    setPlayerStatus('loading');
    destroyPlayer();
    saveLS(LAST_CHANNEL_KEY, current.id);

    const url = current.url;
    const isM3u8 = /\.m3u8(\?|$)/i.test(url) || /m3u8/i.test(url);

    const onPlaying = () => setPlayerStatus('playing');
    const onWaiting = () => setPlayerStatus((s) => s === 'playing' ? 'loading' : s);
    const onError = () => {
      setPlayerStatus('error');
      setPlayerError('Não foi possível reproduzir este canal neste dispositivo/browser. O stream pode estar indisponível ou bloqueado.');
    };
    v.addEventListener('playing', onPlaying);
    v.addEventListener('waiting', onWaiting);
    v.addEventListener('error', onError);

    if (isM3u8 && Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true, lowLatencyMode: true, backBufferLength: 30 });
      hlsRef.current = hls;
      hls.loadSource(url);
      hls.attachMedia(v);
      hls.on(Hls.Events.MANIFEST_PARSED, () => { void v.play().catch(() => { /* autoplay blocked; controls visible */ }); });
      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (!data?.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) { hls.startLoad(); return; }
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR) { hls.recoverMediaError(); return; }
        setPlayerStatus('error');
        setPlayerError('Stream indisponível ou incompatível neste momento.');
        hls.destroy(); hlsRef.current = null;
      });
    } else if (isM3u8 && v.canPlayType('application/vnd.apple.mpegurl')) {
      v.src = url;
      void v.play().catch(() => {});
    } else {
      // try native for non-m3u8 or fallback
      v.src = url;
      void v.play().catch(() => {
        // if native can't play m3u8
        if (isM3u8 && !v.canPlayType('application/vnd.apple.mpegurl')) {
          setPlayerStatus('error');
          setPlayerError('Este browser não suporta HLS para este stream.');
        }
      });
    }

    return () => {
      v.removeEventListener('playing', onPlaying);
      v.removeEventListener('waiting', onWaiting);
      v.removeEventListener('error', onError);
      if (hlsRef.current) { hlsRef.current.destroy(); hlsRef.current = null; }
    };
  }, [current]);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  };

  const toggleFullscreen = () => {
    const v = videoRef.current;
    if (!v) return;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void (v.requestFullscreen?.() || (v as any).webkitEnterFullscreen?.() || Promise.reject()).catch(() => {});
  };

  const buckets = useMemo(() => {
    const pool = channels.filter((c) => country === 'Todos' || c.country === country);
    return ['Todos', ...Array.from(new Set(pool.map((c) => c.bucket))).sort((a,b)=>a.localeCompare(b,'pt'))];
  }, [channels, country]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return channels.filter((c) => {
      if (country !== 'Todos' && c.country !== country) return false;
      if (bucket !== 'Todos' && c.bucket !== bucket) return false;
      if (showFavOnly && !favorites.has(c.id)) return false;
      if (!q) return true;
      return `${c.name} ${c.bucket} ${c.country} ${c.group || ''}`.toLowerCase().includes(q);
    });
  }, [channels, country, bucket, showFavOnly, favorites, search]);

  const portugalCount = channels.filter((c) => c.country === 'Portugal').length;
  const brasilCount = channels.filter((c) => c.country === 'Brasil').length;
  const favCount = channels.filter((c) => favorites.has(c.id)).length;

  return (
    <div className="space-y-6">
      <section className="cinema-panel rounded-[28px] p-5 sm:p-7">
        <div className="scanline" />
        <div className="pointer-events-none absolute right-0 top-0 h-64 w-64 rounded-full bg-[#00d4ff]/10 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#00d4ff]">Transmissão desportiva</div>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-5xl">FUTEBOLLAB <span className="bg-[linear-gradient(90deg,#00ff9d,#00d4ff)] bg-clip-text text-transparent">TV</span></h1>
            <p className="mt-2 max-w-2xl text-sm text-[#8A97A6]">Canais de futebol de Portugal e Brasil, prontos a abrir. Sem configuração manual de playlist.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="blue">{channels.length} canais</Badge>
            <Badge tone="neon">{portugalCount} PT</Badge>
            <Badge tone="amber">{brasilCount} BR</Badge>
            <Badge tone="neutral">{favCount} favoritos</Badge>
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.65fr_0.95fr]">
        <div className="cinema-panel rounded-[28px] overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
            <div className="flex items-center gap-2"><Tv size={16} className="text-[#00ff9d]" /><span className="font-bold text-white">Leitor de transmissão</span></div>
            <div className="flex items-center gap-2">
              {current && playerStatus === 'playing' ? <Badge tone="neon"><span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" />EM DIRETO</Badge>
                : current && playerStatus === 'loading' ? <Badge tone="amber">A carregar</Badge>
                : current && playerStatus === 'error' ? <Badge tone="red">Erro</Badge>
                : <Badge tone="neutral">Em espera</Badge>}
            </div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/70 aspect-video shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
              <video ref={videoRef} playsInline controls autoPlay className="h-full w-full object-contain bg-black" />
              {!current && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
                  <div className="absolute inset-0 pitch-grid opacity-10" />
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,255,157,0.10),transparent_45%)]" />
                  <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-[#00ff9d]/20 bg-[#00ff9d]/8 text-[#00ff9d]"><Play size={24} /></div>
                  <div className="relative"><div className="text-lg font-bold text-white">Escolhe um canal</div><p className="mt-1 text-sm text-[#8A97A6]">Toca num canal para começar a ver.</p></div>
                </div>
              )}
              {current && (
                <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/80 via-black/25 to-transparent p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-lg font-black text-white">{current.name}</div>
                      <div className="mt-1 text-[11px] text-[#b7c4d1]">{current.country} · {current.bucket}</div>
                    </div>
                    <div className="rounded-full border border-[#00ff9d]/25 bg-black/35 px-3 py-1 text-[10px] font-bold text-[#7dffca]">FUTEBOL</div>
                  </div>
                </div>
              )}
            </div>
            {playerError && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-400/8 p-3 text-xs text-amber-200">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                <div><div>{playerError}</div><button type="button" className="mt-1 underline text-amber-100" onClick={() => current && setCurrent({ ...current })}>Tentar novamente</button></div>
              </div>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={toggleFullscreen} disabled={!current}><Maximize2 size={14} />Ecrã inteiro</Button>
              <Button variant="ghost" size="sm" onClick={() => { destroyPlayer(); setCurrent(null); setPlayerStatus('idle'); setPlayerError(null); }} disabled={!current}><X size={14} />Parar</Button>
              {current && <span className="ml-auto text-xs text-[#8A97A6] self-center truncate max-w-full">{current.name}</span>}
            </div>
            <p className="mt-3 text-[11px] text-[#6f7f91]">Alguns streams dependem do suporte HLS do browser/dispositivo e da disponibilidade da fonte.</p>
          </div>
        </div>

        <Card className="p-5">
          <div className="flex items-center gap-2 text-[#00ff9d]"><Signal size={16} /><h2 className="text-base font-bold text-white">Estado da TV</h2></div>
          <p className="mt-2 text-xs leading-relaxed text-[#8A97A6]">A lista é carregada automaticamente. A URL da playlist M3U original não é exposta no frontend; a lista filtrada (PT/BR futebol) é gerada no build com segredo.</p>
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-[#708195]">Estado</div><div className="mt-1 font-semibold text-white">{loading ? 'A carregar' : error ? 'Erro' : 'Pronto'}</div></div>
            <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-[#708195]">Total futebol</div><div className="mt-1 font-semibold text-white">{channels.length}</div></div>
            <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-[#708195]">Portugal</div><div className="mt-1 font-semibold text-white">{portugalCount}</div></div>
            <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-[#708195]">Brasil</div><div className="mt-1 font-semibold text-white">{brasilCount}</div></div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => void loadChannels()} disabled={loading}><RefreshCw size={14} className={loading?'animate-spin':''} />Atualizar lista</Button>
          </div>
          {error && <div className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</div>}
          {manifest?.generatedAt && <div className="mt-3 text-[11px] text-[#708195]">Atualização da lista: {new Date(manifest.generatedAt).toLocaleString('pt-PT')}</div>}
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#00ff9d]">Grelha de canais</div>
            <h2 className="mt-1 text-2xl font-black text-white">Canais de futebol</h2>
            <p className="mt-1 text-sm text-[#8A97A6]">Portugal e Brasil. Pesquisa, filtros e favoritos locais.</p>
          </div>
          <div className="flex flex-1 flex-col gap-3 sm:flex-row lg:max-w-3xl">
            <label className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#708195]" />
              <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pesquisar canal..." className="w-full rounded-xl border border-white/10 bg-[#0b1118]/80 py-3 pl-9 pr-3 text-sm text-white outline-none focus:border-[#00ff9d]/50" />
            </label>
            <button type="button" onClick={() => setShowFavOnly(v=>!v)} className={`rounded-xl border px-4 py-3 text-xs font-bold transition ${showFavOnly ? 'border-[#00ff9d]/30 bg-[#00ff9d]/10 text-[#7dffca]' : 'border-white/10 bg-white/[0.03] text-[#8A97A6]'}`}>★ Favoritos</button>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {(['Todos','Portugal','Brasil'] as const).map((c) => (
              <button key={c} type="button" onClick={() => { setCountry(c); setBucket('Todos'); }} className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold transition ${country===c ? 'bg-[#00ff9d]/12 text-[#7dffca] border border-[#00ff9d]/25' : 'border border-white/8 text-[#8A97A6] hover:text-white hover:bg-white/[0.04]'}`}>{c}</button>
            ))}
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {buckets.map((b) => (
              <button key={b} type="button" onClick={() => setBucket(b)} className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold transition ${bucket===b ? 'bg-[#00d4ff]/12 text-[#8beaff] border border-[#00d4ff]/25' : 'border border-white/8 text-[#8A97A6] hover:text-white hover:bg-white/[0.04]'}`}>{b}</button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          {loading ? (
            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">{Array.from({length:6}).map((_,i)=><div key={i} className="h-20 rounded-2xl bg-white/[0.04] animate-pulse" />)}</div>
          ) : error && channels.length === 0 ? (
            <EmptyState title="Lista indisponível" description="Não foi possível carregar os canais agora. Tenta atualizar." action={<Button size="sm" onClick={() => void loadChannels()}>Tentar novamente</Button>} />
          ) : filtered.length === 0 ? (
            <EmptyState title="Nenhum canal encontrado" description="Ajusta país, grupo, pesquisa ou favoritos." action={<Button size="sm" variant="secondary" onClick={() => { setSearch(''); setCountry('Todos'); setBucket('Todos'); setShowFavOnly(false); }}>Limpar filtros</Button>} />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {filtered.map((c) => {
                const active = current?.id === c.id;
                const fav = favorites.has(c.id);
                return (
                  <div key={c.id} className={`group rounded-2xl border p-3 transition ${active ? 'border-[#00ff9d]/35 bg-[linear-gradient(180deg,rgba(0,255,157,0.10),rgba(10,16,20,0.92))] shadow-[0_0_0_1px_rgba(0,255,157,0.10),0_18px_40px_rgba(0,0,0,0.28)]' : 'border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.03),rgba(255,255,255,0.015))] hover:bg-white/[0.04] hover:border-white/14'}`}>
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={() => setCurrent(c)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-black/30">
                          {c.logo ? <img src={c.logo} alt="" loading="lazy" className="h-full w-full object-contain p-1" /> : <span className="text-[10px] font-bold text-[#7f8ea0]">{c.name.slice(0,2).toUpperCase()}</span>}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-white">{c.name}</div>
                          <div className="mt-1 flex items-center gap-2">
                            <span className="truncate text-[10px] text-[#708195]">{c.country} · {c.bucket}</span>
                            {active && <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#00ff9d]"><Radio size={10} />Selecionado</span>}
                          </div>
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button type="button" aria-label={fav ? 'Remover favorito' : 'Adicionar favorito'} onClick={() => toggleFavorite(c.id)} className={`rounded-lg p-2 transition ${fav ? 'text-amber-300 bg-amber-400/10' : 'text-[#708195] hover:text-amber-300 hover:bg-white/5'}`}>
                          <Star size={15} fill={fav ? 'currentColor' : 'none'} />
                        </button>
                        <button type="button" aria-label={`Reproduzir ${c.name}`} onClick={() => setCurrent(c)} className={`rounded-lg p-2 transition ${active ? 'text-[#00ff9d] bg-[#00ff9d]/10' : 'text-[#8A97A6] hover:text-[#00ff9d] hover:bg-[#00ff9d]/8'}`}>
                          <Play size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
