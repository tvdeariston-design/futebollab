import { useMemo, useState, useEffect, useRef } from 'react';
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

const CATEGORIES: readonly string[] = [
  'TV Aberta',
  'Filmes',
  'Entretenimento',
  'Notícias',
  'Series',
];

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
      let name = '';

      const attrRegex = /(\w+)=(?:"([^"]*)"|'([^']*)'|(\S+))/g;
      let match: RegExpExecArray | null;
      while ((match = attrRegex.exec(extinfLine)) !== null) {
        const key = match[1];
        const value = match[2] ?? match[3] ?? match[4] ?? '';
        attrs[key] = value;
      }

      const commaIndex = extinfLine.lastIndexOf(',');
      if (commaIndex !== -1) {
        name = extinfLine.slice(commaIndex + 1).trim();
      } else {
        name = attrs['tvg-name'] || 'Canal sem nome';
      }

      currentExtinf = {
        ...attrs,
        name,
      };
    } else if (line.startsWith('http') && currentExtinf) {
      const stream: StreamInfo = {
        id: currentExtinf['tvg-id'] || `stream-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: currentExtinf.name || 'Canal sem nome',
        logo: currentExtinf['tvg-logo'] || undefined,
        url: line,
        category: currentExtinf['group-title'] || 'TV Aberta',
        favorite: false,
        tvgId: currentExtinf['tvg-id'] || undefined,
        tvgName: currentExtinf['tvg-name'] || undefined,
      };
      streams.push(stream);
      currentExtinf = null;
    }
  }

  return streams;
}

function loadFromLocalStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : fallback;
  } catch {
    return fallback;
  }
}

function saveToLocalStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors
  }
}

export function TVPage() {
  const [streams, setStreams] = useState<StreamInfo[]>([]);
  const [filterCategory, setFilterCategory] = useState<string>('TV Aberta');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [playlistUrl, setPlaylistUrl] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentStream, setCurrentStream] = useState<StreamInfo | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Load saved streams and preferences on mount
  useEffect(() => {
    const saved = loadFromLocalStorage<StreamInfo[]>(STORAGE_KEY, []);
    const savedFavorites = loadFromLocalStorage<string[]>(FAVORITES_KEY, []);
    const savedLastUpdated = loadFromLocalStorage<string | null>(LAST_UPDATED_KEY, null);
    const savedPlaylistUrl = loadFromLocalStorage<string>('futebollab-tv-playlist-url', '');

    setStreams(saved);
    setFavoriteIds(new Set(savedFavorites));
    setLastUpdated(savedLastUpdated);
    setPlaylistUrl(savedPlaylistUrl);
  }, []);

  // Save favorites when they change
  useEffect(() => {
    if (favoriteIds.size > 0) {
      saveToLocalStorage(FAVORITES_KEY, Array.from(favoriteIds));
    }
  }, [favoriteIds]);

  // Toggle fullscreen
  const toggleFullscreen = () => {
    if (!videoRef.current) return;
    if (fullscreen) {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    } else {
      if (videoRef.current.requestFullscreen) {
        videoRef.current.requestFullscreen();
      }
    }
    setFullscreen(!fullscreen);
  };

  // Handle fullscreen change
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isFs = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).msFullscreenElement
      );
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

  // Load playlist from URL
  const loadPlaylist = async (url?: string) => {
    const targetUrl = url || playlistUrl;
    if (!targetUrl) {
      setError('Nenhuma URL de playlist configurada.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(targetUrl, {
        headers: {
          'Accept': 'application/vnd.apple.mpegurl, application/x-mpegURL, */*',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const content = await response.text();

      if (!content.includes('#EXTM3U')) {
        throw new Error('Playlist M3U inválida: não contém cabeçalho #EXTM3U');
      }

      const parsed = parseM3U(content);

      if (parsed.length === 0) {
        throw new Error('Nenhum canal encontrado na playlist.');
      }

      // Merge with existing favorites
      const merged = parsed.map((s) => ({
        ...s,
        favorite: favoriteIds.has(s.id),
      }));

      setStreams(merged);
      setLastUpdated(new Date().toISOString());
      setPlaylistUrl(targetUrl);
      saveToLocalStorage(STORAGE_KEY, merged);
      saveToLocalStorage(LAST_UPDATED_KEY, new Date().toISOString());
      saveToLocalStorage('futebollab-tv-playlist-url', targetUrl);
      setError(null);
    } catch (cause: any) {
      const message = cause instanceof Error ? cause.message : 'Erro desconhecido ao carregar playlist.';
      setError(message);
      console.error('M3U load error:', cause);
    } finally {
      setLoading(false);
    }
  };

  // Import from file
  const importFromFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      if (!content.includes('#EXTM3U')) {
        setError('Ficheiro M3U inválido: não contém cabeçalho #EXTM3U.');
        return;
      }
      const parsed = parseM3U(content);
      if (parsed.length === 0) {
        setError('Nenhum canal encontrado no ficheiro.');
        return;
      }
      const merged = parsed.map((s) => ({
        ...s,
        favorite: favoriteIds.has(s.id),
      }));
      setStreams(merged);
      setLastUpdated(new Date().toISOString());
      setError(null);
      saveToLocalStorage(STORAGE_KEY, merged);
      saveToLocalStorage(LAST_UPDATED_KEY, new Date().toISOString());
    };
    reader.onerror = () => {
      setError('Erro ao ler o ficheiro M3U.');
    };
    reader.readAsText(file);
  };

  const toggleFavorite = (id: string) => {
    setFavoriteIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setStreams((current) =>
      current.map((s) => (s.id === id ? { ...s, favorite: !s.favorite } : s))
    );
  };

  const selectStream = (stream: StreamInfo) => {
    setCurrentStream(stream);
    setIsPlaying(true);
  };

  const stopPlayback = () => {
    setIsPlaying(false);
    setCurrentStream(null);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.src = '';
    }
  };

  const filteredStreams = useMemo(() => {
    return streams.filter((stream) => {
      const categoryMatch =
        filterCategory === '' || filterCategory === 'Todas' || stream.category === filterCategory;
      const searchMatch = stream.name.toLowerCase().includes(searchQuery.toLowerCase());
      return categoryMatch && searchMatch;
    });
  }, [streams, filterCategory, searchQuery]);

  // Groups for filter buttons
  const groups = useMemo(() => {
    const groupSet = new Set<string>(streams.map((s) => s.category));
    return ['Todas', ...CATEGORIES, ...Array.from(groupSet)].filter(
      (g, i, arr) => arr.indexOf(g) === i
    );
  }, [streams]);

  return (
    <div className="min-h-screen bg-[color_panel] text-white">
      {/* Header */}
      <nav className="border-b border-border/50 backdrop-blur-sm bg-panel/80 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto p-4">
          <div className="flex items-center justify-between gap-3 mb-4">
            <Badge tone="neon">FUTEBOLLAB TV</Badge>
            {playlistUrl && (
              <Badge tone="neutral">
                {new Date(lastUpdated || 0).toLocaleString('pt-PT')}
              </Badge>
            )}
          </div>

          {/* URL Configuration */}
          <div className="mb-4 p-3 rounded border border-neon/20 bg-neon/5">
            <label className="block text-xs text-neon/80 mb-2">
              URL da Playlist M3U (guardada localmente):
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={playlistUrl}
                onChange={(e) => setPlaylistUrl(e.target.value)}
                placeholder="Cole o URL da playlist M3U aqui..."
                className="flex-1 rounded border-border/50 px-3 py-2 text-sm focus:outline-none focus:border-neon transition"
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => loadPlaylist()}
                disabled={!playlistUrl || loading}
              >
                Carregar
              </Button>
            </div>
          </div>

          {/* Filters */}
          <div className="flex gap-2 overflow-x-auto pb-2">
            {groups.map((group) => (
              <Button
                key={group}
                type="button"
                onClick={() => setFilterCategory(group)}
                className={`text-xs rounded ${
                  filterCategory === group ? 'bg-neon/20 text-neon border border-neon/30' : 'text-muted hover:bg-panel/30'}
                }`}
              >
                {group}
              </Button>
            ))}
          </div>

          <div className="mt-3">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar canais..."
              className="w-full rounded border-border/50 px-3 py-2 text-sm focus:outline-none focus:border-neon transition"
            />
          </div>

          {/* File import */}
          <div className="mt-3 flex items-center gap-2">
            <input
              type="file"
              accept=".m3u,.m3u8"
              onChange={(e) => {
                const file = e.target?.files?.[0];
                if (file) importFromFile(file);
              }}
              className="hidden"
            />
            <Button variant="ghost" size="sm" onClick={() => (document.querySelector('input[type=file]') as HTMLInputElement)?.click()}>
              📁 Importar ficheiro
            </Button>
          </div>

          {error && (
            <div className="mt-3 p-3 rounded bg-red/10 border border-red/50 text-red-300 text-sm">
              {error}
            </div>
          )}
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-2xl mx-auto p-6 pb-12">
        {loading ? (
          <div className="min-h-[300px] flex items-center justify-center text-muted">
            Carregando playlist...
          </div>
        ) : streams.length === 0 ? (
          <EmptyState
            title="Nenhum canal"
            description="Configure o URL da playlist M3U ou importe um ficheiro para começar."
            action={<Button size="sm">Importar Playlist</Button>}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {filteredStreams.map((stream) => (
              <div
                key={stream.id}
                className={`p-4 border-border/50 cursor-pointer hover:bg-panel/20 transition ${stream.favorite ? 'border-neon/30 bg-neon/5' : ''}`}
                onClick={() => selectStream(stream)}
              >
                <Card className="p-0 border-0 bg-transparent">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded bg-panel/50 flex items-center justify-center shrink-0">
                      {stream.logo ? (
                        <img
                          src={stream.logo}
                          alt={stream.name}
                          className="w-full h-full object-cover rounded"
                        />
                      ) : (
                        <span className="text-neutral-400 text-xs">{stream.name.slice(0, 2).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-truncate line-clamp-1">{stream.name}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge tone={stream.favorite ? 'neon' : 'neutral'}>
                          {stream.favorite ? '★ Favorito' : stream.category}
                        </Badge>
                        <span
                          onClick={(e: React.MouseEvent) => {
                            e.stopPropagation();
                            toggleFavorite(stream.id);
                          }}
                          className="cursor-pointer"
                        >
                          <Badge tone={stream.favorite ? 'neutral' : 'neon'}>
                            {stream.favorite ? 'Remover favorito' : 'Adicionar favorito'}
                          </Badge>
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <Button variant="ghost" size="sm">
                        ▶
                      </Button>
                    </div>
                  </div>
                </Card>
              </div>
            ))}

            {filteredStreams.length === 0 && (
              <EmptyState
                title="Nenhum canal encontrado"
                description="Ajuste os filtros de pesquisa ou categoria."
                action={<Button size="sm">Limpar filtros</Button>}
              />
            )}
          </div>
        )}
      </main>

      {/* Video Player */}
      {isPlaying && currentStream && (
        <div className="fixed inset-0 z-50 bg-black">
          <div className="absolute top-4 right-4 z-60">
            <Button variant="ghost" size="sm" onClick={stopPlayback}>
              ✕ Fechar
            </Button>
          </div>
          <div className={`flex items-center justify-center h-full ${fullscreen ? '' : 'p-4'}`}>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className={`w-full h-full object-contain ${fullscreen ? 'h-screen' : 'max-h-[60vh]'}`}
              controls
            >
              <source src={currentStream.url} type="application/vnd.apple.mpegurl" />
              Seu navegador não suporta reprodução de vídeo.
            </video>
          </div>
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-60 flex gap-2">
            <Button variant="ghost" size="sm" onClick={toggleFullscreen}>
              {fullscreen ? '⛶ Sair fullscreen' : '⛶ Fullscreen'}
            </Button>
            <Button variant="ghost" size="sm" onClick={stopPlayback}>
              ⏹ Parar
            </Button>
          </div>
          <div className="absolute top-4 left-4 z-60 bg-black/80 p-3 rounded">
            <h3 className="font-bold text-white">{currentStream.name}</h3>
            <p className="text-xs text-muted">{currentStream.category}</p>
          </div>
        </div>
      )}
    </div>
  );
}
