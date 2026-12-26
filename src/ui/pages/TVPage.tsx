import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Radio, RefreshCw, Search, Signal, Star, Tv, Upload, X, Play } from 'lucide-react';
import { Badge, Button, Card, EmptyState } from '../components/Primitives';

type StreamInfo = {
  id: string;
  name: string;
  logo?: string;
  url: string;
  category: string;
  favorite: boolean;
  tvgId?: string;
  tvgName?: string;
};

const STORAGE_KEY = 'futebollab-tv-playlist';
const FAVORITES_KEY = 'futebollab-tv-favorites';
const LAST_UPDATED_KEY = 'futebollab-tv-last-updated';
const URL_KEY = 'futebollab-tv-playlist-url';

const CATEGORIES: readonly string[] = ['TV Aberta', 'Filmes', 'Entretenimento', 'Notícias', 'Series'];

function parseM3U(content: string): StreamInfo[] {
  const lines = content.split(/\r?\n/);
  const streams: StreamInfo[] = [];
  let currentExtinf: Record<string, string> | null = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line === '#EXTM3U') continue;
    if (line.startsWith('#EXTINF:')) {
      const extinfLine = line.replace('#EXTINF:', '').trim();
      const attrs: Record<string, string> = {};
      const attrRegex = /(\w+)=(?:"([^"]*)"|'([^']*)'|(\S+))/g;
      let match: RegExpExecArray | null;
      while ((match = attrRegex.exec(extinfLine)) !== null) attrs[match[1]] = match[2] ?? match[3] ?? match[4] ?? '';
      const commaIndex = extinfLine.lastIndexOf(',');
      const name = commaIndex !== -1 ? extinfLine.slice(commaIndex + 1).trim() : (attrs['tvg-name'] || 'Canal sem nome');
      currentExtinf = { ...attrs, name };
    } else if (line.startsWith('http') && currentExtinf) {
      streams.push({
        id: currentExtinf['tvg-id'] || `stream-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: currentExtinf.name || 'Canal sem nome',
        logo: currentExtinf['tvg-logo'] || undefined,
        url: line,
        category: currentExtinf['group-title'] || 'TV Aberta',
        favorite: false,
        tvgId: currentExtinf['tvg-id'] || undefined,
        tvgName: currentExtinf['tvg-name'] || undefined,
      });
      currentExtinf = null;
    }
  }
  return streams;
}

function loadFromLocalStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try { const stored = localStorage.getItem(key); return stored ? JSON.parse(stored) : fallback; } catch { return fallback; }
}
function saveToLocalStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}

export function TVPage() {
  const [streams, setStreams] = useState<StreamInfo[]>([]);
  const [filterCategory, setFilterCategory] = useState<string>('Todas');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [playlistUrl, setPlaylistUrl] = useState<string>('');
  const [currentStream, setCurrentStream] = useState<StreamInfo | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [showFavOnly, setShowFavOnly] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const saved = loadFromLocalStorage<StreamInfo[]>(STORAGE_KEY, []);
    const savedFavorites = loadFromLocalStorage<string[]>(FAVORITES_KEY, []);
    const savedLastUpdated = loadFromLocalStorage<string | null>(LAST_UPDATED_KEY, null);
    const savedPlaylistUrl = loadFromLocalStorage<string>(URL_KEY, '');
    setStreams(saved.map((s) => ({ ...s, favorite: savedFavorites.includes(s.id) })));
    setFavoriteIds(new Set(savedFavorites));
    setLastUpdated(savedLastUpdated);
    setPlaylistUrl(savedPlaylistUrl);
  }, []);

  useEffect(() => { saveToLocalStorage(FAVORITES_KEY, Array.from(favoriteIds)); }, [favoriteIds]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const isFs = !!(document.fullscreenElement || (document as any).webkitFullscreenElement || (document as any).msFullscreenElement);
      setFullscreen(isFs);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, []);

  const loadPlaylist = async (url?: string) => {
    const targetUrl = (url || playlistUrl).trim();
    if (!targetUrl) { setError('Nenhuma URL de playlist configurada.'); return; }
    setLoading(true); setError(null);
    try {
      const response = await fetch(targetUrl, { headers: { 'Accept': 'application/vnd.apple.mpegurl, application/x-mpegURL, */*' } });
      if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      const content = await response.text();
      if (!content.includes('#EXTM3U')) throw new Error('Playlist M3U inválida: não contém cabeçalho #EXTM3U');
      const parsed = parseM3U(content);
      if (parsed.length === 0) throw new Error('Nenhum canal encontrado na playlist.');
      const merged = parsed.map((s) => ({ ...s, favorite: favoriteIds.has(s.id) }));
      const now = new Date().toISOString();
      setStreams(merged); setLastUpdated(now); setPlaylistUrl(targetUrl);
      saveToLocalStorage(STORAGE_KEY, merged); saveToLocalStorage(LAST_UPDATED_KEY, now); saveToLocalStorage(URL_KEY, targetUrl);
    } catch (cause: any) {
      setError(cause instanceof Error ? cause.message : 'Erro desconhecido ao carregar playlist.');
    } finally { setLoading(false); }
  };

  const importFromFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = String(e.target?.result || '');
      if (!content.includes('#EXTM3U')) { setError('Ficheiro M3U inválido: não contém cabeçalho #EXTM3U.'); return; }
      const parsed = parseM3U(content);
      if (parsed.length === 0) { setError('Nenhum canal encontrado no ficheiro.'); return; }
      const merged = parsed.map((s) => ({ ...s, favorite: favoriteIds.has(s.id) }));
      const now = new Date().toISOString();
      setStreams(merged); setLastUpdated(now); setError(null);
      saveToLocalStorage(STORAGE_KEY, merged); saveToLocalStorage(LAST_UPDATED_KEY, now);
    };
    reader.onerror = () => setError('Erro ao ler o ficheiro M3U.');
    reader.readAsText(file);
  };

  const toggleFavorite = (id: string) => {
    setFavoriteIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
    setStreams((current) => current.map((s) => (s.id === id ? { ...s, favorite: !s.favorite } : s)));
  };

  const selectStream = (stream: StreamInfo) => { setCurrentStream(stream); };
  const stopPlayback = () => {
    setCurrentStream(null);
    if (videoRef.current) { videoRef.current.pause(); videoRef.current.removeAttribute('src'); videoRef.current.load(); }
    if (fullscreen && document.exitFullscreen) void document.exitFullscreen().catch(() => {});
  };
  const toggleFullscreen = () => {
    if (!videoRef.current) return;
    if (document.fullscreenElement) { void document.exitFullscreen().catch(() => {}); return; }
    void videoRef.current.requestFullscreen?.().catch(() => {});
  };

  const groups = useMemo(() => {
    const groupSet = new Set<string>(streams.map((s) => s.category));
    return ['Todas', ...CATEGORIES, ...Array.from(groupSet)].filter((g, i, arr) => arr.indexOf(g) === i);
  }, [streams]);

  const filteredStreams = useMemo(() => streams.filter((stream) => {
    const categoryMatch = filterCategory === 'Todas' || stream.category === filterCategory;
    const searchMatch = stream.name.toLowerCase().includes(searchQuery.toLowerCase());
    const favMatch = !showFavOnly || stream.favorite || favoriteIds.has(stream.id);
    return categoryMatch && searchMatch && favMatch;
  }), [streams, filterCategory, searchQuery, showFavOnly, favoriteIds]);

  const favoriteCount = streams.filter((s) => s.favorite || favoriteIds.has(s.id)).length;

  return (
    <div className="space-y-6">
      <section className="cinema-panel rounded-[28px] p-5 sm:p-7">
        <div className="scanline" />
        <div className="pointer-events-none absolute right-0 top-0 h-64 w-64 rounded-full bg-[#00d4ff]/10 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#00d4ff]">Cinematic Broadcast</div>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-5xl">FUTEBOLLAB <span className="bg-[linear-gradient(90deg,#00ff9d,#00d4ff)] bg-clip-text text-transparent">TV</span></h1>
            <p className="mt-2 max-w-2xl text-sm text-[#8A97A6]">Player e canais num ambiente de streaming premium. A tua playlist M3U fica guardada apenas no dispositivo.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="blue">{streams.length} canais</Badge>
            <Badge tone="neon">{favoriteCount} favoritos</Badge>
            <Badge tone="neutral">{lastUpdated ? `Atualizado ${new Date(lastUpdated).toLocaleString('pt-PT')}` : 'Sem atualização'}</Badge>
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.65fr_0.95fr]">
        <div className="cinema-panel rounded-[28px] overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
            <div className="flex items-center gap-2"><Tv size={16} className="text-[#00ff9d]" /><span className="font-bold text-white">Broadcast Player</span></div>
            <div className="flex items-center gap-2">
              {currentStream ? <Badge tone="neon"><span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" />ON AIR</Badge> : <Badge tone="neutral">Standby</Badge>}
            </div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/60 aspect-video shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
              {currentStream ? (
                <>
                  <video ref={videoRef} autoPlay playsInline controls className="h-full w-full object-contain bg-black">
                    <source src={currentStream.url} type="application/vnd.apple.mpegurl" />
                    <source src={currentStream.url} />
                    O navegador não suporta reprodução deste stream.
                  </video>
                  <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/80 via-black/25 to-transparent p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-lg font-black text-white">{currentStream.name}</div>
                        <div className="mt-1 text-[11px] text-[#b7c4d1]">{currentStream.category}</div>
                      </div>
                      <div className="rounded-full border border-[#00ff9d]/25 bg-black/35 px-3 py-1 text-[10px] font-bold text-[#7dffca]">LIVE STREAM</div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="relative flex h-full min-h-[280px] flex-col items-center justify-center gap-4 p-6 text-center">
                  <div className="absolute inset-0 pitch-grid opacity-10" />
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,255,157,0.10),transparent_45%)]" />
                  <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-[#00ff9d]/20 bg-[#00ff9d]/8 text-[#00ff9d] shadow-[0_0_30px_rgba(0,255,157,0.12)]"><Play size={24} /></div>
                  <div className="relative">
                    <div className="text-lg font-bold text-white">Nenhum canal selecionado</div>
                    <p className="mt-1 text-sm text-[#8A97A6]">Escolhe um canal na grelha para iniciar a reprodução.</p>
                  </div>
                </div>
              )}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={toggleFullscreen} disabled={!currentStream}><Maximize2 size={14} />{fullscreen ? 'Sair fullscreen' : 'Fullscreen'}</Button>
              <Button variant="ghost" size="sm" onClick={stopPlayback} disabled={!currentStream}><X size={14} />Parar</Button>
              {currentStream && <span className="ml-auto text-xs text-[#8A97A6] self-center truncate max-w-full">{currentStream.name}</span>}
            </div>
            <p className="mt-3 text-[11px] text-[#6f7f91]">Nota: a reprodução M3U8 depende do suporte HLS do navegador/dispositivo.</p>
          </div>
        </div>

        <Card className="p-5">
          <div className="flex items-center gap-2 text-[#00ff9d]"><Signal size={16} /><h2 className="text-base font-bold text-white">Fonte da playlist</h2></div>
          <p className="mt-2 text-xs leading-relaxed text-[#8A97A6]">A URL é usada apenas localmente no teu browser e guardada no LocalStorage. Não é escrita no código-fonte.</p>
          <label className="mt-4 block text-[11px] font-semibold uppercase tracking-wider text-[#8A97A6]">URL M3U</label>
          <input type="text" value={playlistUrl} onChange={(e) => setPlaylistUrl(e.target.value)} placeholder="https://..." className="mt-2 w-full rounded-xl border border-white/10 bg-[#0b1118]/80 px-3 py-3 text-sm text-white outline-none focus:border-[#00d4ff]/60" />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => void loadPlaylist()} disabled={!playlistUrl.trim() || loading}><RefreshCw size={14} className={loading?'animate-spin':''} />{loading ? 'A carregar...' : 'Carregar URL'}</Button>
            <input ref={fileRef} type="file" accept=".m3u,.m3u8,text/plain" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importFromFile(f); e.currentTarget.value=''; }} />
            <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}><Upload size={14} />Importar ficheiro</Button>
          </div>
          {error && <div className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</div>}
          <div className="mt-5 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-[#708195]">Estado</div><div className="mt-1 font-semibold text-white">{loading ? 'A carregar' : streams.length ? 'Pronto' : 'Sem playlist'}</div></div>
            <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-[#708195]">Canais</div><div className="mt-1 font-semibold text-white">{streams.length}</div></div>
            <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-[#708195]">Favoritos</div><div className="mt-1 font-semibold text-white">{favoriteCount}</div></div>
            <div className="rounded-xl border border-white/8 bg-black/20 p-3"><div className="text-[#708195]">Modo</div><div className="mt-1 font-semibold text-white">Local only</div></div>
          </div>
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#00ff9d]">Channel Grid</div>
            <h2 className="mt-1 text-2xl font-black text-white">Canais</h2>
            <p className="mt-1 text-sm text-[#8A97A6]">Pesquisa, categorias e favoritos com acesso rápido.</p>
          </div>
          <div className="flex flex-1 flex-col gap-3 sm:flex-row lg:max-w-2xl">
            <label className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#708195]" />
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Pesquisar canal..." className="w-full rounded-xl border border-white/10 bg-[#0b1118]/80 py-3 pl-9 pr-3 text-sm text-white outline-none focus:border-[#00ff9d]/50" />
            </label>
            <button type="button" onClick={() => setShowFavOnly(v=>!v)} className={`rounded-xl border px-4 py-3 text-xs font-bold transition ${showFavOnly ? 'border-[#00ff9d]/30 bg-[#00ff9d]/10 text-[#7dffca]' : 'border-white/10 bg-white/[0.03] text-[#8A97A6]'}`}>
              ★ Favoritos
            </button>
          </div>
        </div>

        <div className="mt-4 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {groups.map((group) => (
            <button key={group} type="button" onClick={() => setFilterCategory(group)}
              className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold transition ${filterCategory === group ? 'bg-[#00ff9d]/12 text-[#7dffca] border border-[#00ff9d]/25 shadow-[0_0_0_1px_rgba(0,255,157,0.08)]' : 'border border-white/8 text-[#8A97A6] hover:text-white hover:bg-white/[0.04]'}`}>
              {group}
            </button>
          ))}
        </div>

        <div className="mt-5">
          {loading ? (
            <div className="py-14 text-center text-[#8A97A6]">A carregar playlist...</div>
          ) : streams.length === 0 ? (
            <EmptyState title="Nenhum canal carregado" description="Configura a URL M3U ou importa um ficheiro .m3u/.m3u8 para começar." action={<Button size="sm" onClick={() => fileRef.current?.click()}>Importar ficheiro</Button>} />
          ) : filteredStreams.length === 0 ? (
            <EmptyState title="Nenhum canal encontrado" description="Ajusta a pesquisa, categoria ou filtro de favoritos." action={<Button size="sm" variant="secondary" onClick={() => { setSearchQuery(''); setFilterCategory('Todas'); setShowFavOnly(false); }}>Limpar filtros</Button>} />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {filteredStreams.map((stream) => {
                const active = currentStream?.id === stream.id;
                const fav = stream.favorite || favoriteIds.has(stream.id);
                return (
                  <div key={stream.id} className={`group rounded-2xl border p-3 transition ${active ? 'border-[#00ff9d]/35 bg-[linear-gradient(180deg,rgba(0,255,157,0.10),rgba(10,16,20,0.92))] shadow-[0_0_0_1px_rgba(0,255,157,0.10),0_18px_40px_rgba(0,0,0,0.28)]' : 'border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.03),rgba(255,255,255,0.015))] hover:bg-white/[0.04] hover:border-white/14'}`}>
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={() => selectStream(stream)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-black/30">
                          {stream.logo ? <img src={stream.logo} alt="" loading="lazy" className="h-full w-full object-contain p-1" /> : <span className="text-[10px] font-bold text-[#7f8ea0]">{stream.name.slice(0,2).toUpperCase()}</span>}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-white">{stream.name}</div>
                          <div className="mt-1 flex items-center gap-2">
                            <span className="truncate text-[10px] text-[#708195]">{stream.category}</span>
                            {active && <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#00ff9d]"><Radio size={10} />A tocar</span>}
                          </div>
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button type="button" aria-label={fav ? 'Remover favorito' : 'Adicionar favorito'} onClick={() => toggleFavorite(stream.id)} className={`rounded-lg p-2 transition ${fav ? 'text-amber-300 bg-amber-400/10' : 'text-[#708195] hover:text-amber-300 hover:bg-white/5'}`}>
                          <Star size={15} fill={fav ? 'currentColor' : 'none'} />
                        </button>
                        <button type="button" aria-label={`Reproduzir ${stream.name}`} onClick={() => selectStream(stream)} className={`rounded-lg p-2 transition ${active ? 'text-[#00ff9d] bg-[#00ff9d]/10' : 'text-[#8A97A6] hover:text-[#00ff9d] hover:bg-[#00ff9d]/8'}`}>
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
