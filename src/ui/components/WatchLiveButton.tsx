import { useState } from 'react';
import { Play, Tv, X } from 'lucide-react';
import { confidenceLabel, loadTvChannels, matchChannels, type WatchMatch, type WatchSuggestion } from '../../app/watchLive';
import { navigateTo } from '../../app/routes';

const SELECTED_KEY = 'futebollab-tv-selected-channel';

export function openTvChannel(channelId: string) {
  try { sessionStorage.setItem(SELECTED_KEY, channelId); } catch { /* ignore */ }
  navigateTo('/tv');
}

export function getPendingTvChannel(): string | null {
  try {
    const v = sessionStorage.getItem(SELECTED_KEY);
    if (v) { sessionStorage.removeItem(SELECTED_KEY); return v; }
  } catch { /* ignore */ }
  return null;
}

export function WatchLiveButton({ match, className = '' }: { match: WatchMatch; compact?: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<WatchSuggestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setLoading(true); setError(null);
    try {
      const channels = await loadTvChannels();
      const found = matchChannels(channels, match);
      setSuggestions(found);
      setOpen(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível verificar canais.');
      setOpen(true);
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); void run(); }}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-[#00d4ff]/25 bg-[#00d4ff]/8 px-2.5 py-1.5 text-[10px] font-bold text-[#8beaff] transition hover:bg-[#00d4ff]/14 hover:border-[#00d4ff]/40 ${className}`}
        aria-label={`Ver ${match.home} vs ${match.away} em direto`}
      >
        <Tv size={12} />
        <span>{loading ? 'A procurar...' : 'VER EM DIRETO'}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Ver em direto"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl border border-white/10 bg-[#0f151d] p-5 shadow-2xl animate-rise-in">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] uppercase tracking-[0.2em] text-[#00d4ff]">VER EM DIRETO</div>
                <h3 className="mt-1 text-lg font-black text-white">{match.home} <span className="text-[#6f7f91]">vs</span> {match.away}</h3>
                <p className="mt-1 text-xs text-[#8A97A6]">{match.league || 'Jogo'}{match.country ? ` · ${match.country}` : ''}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-2 text-[#8A97A6] hover:bg-white/5 hover:text-white" aria-label="Fechar"><X size={18} /></button>
            </div>

            {error && <div className="mt-4 rounded-xl border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-200">{error}</div>}

            {!error && suggestions && suggestions.length === 0 && (
              <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <div className="text-sm font-semibold text-white">Transmissão não disponível na playlist</div>
                <p className="mt-1 text-xs text-[#8A97A6]">Não encontrámos um canal PT/BR de futebol na playlist que corresponda a este jogo.</p>
              </div>
            )}

            {!error && suggestions && suggestions.length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-[11px] text-[#8A97A6]">Canais sugeridos/possíveis na tua playlist. Sem confirmação de programação em tempo real.</p>
                {suggestions.map((s) => (
                  <button key={s.channel.id} type="button" onClick={() => { openTvChannel(s.channel.id); setOpen(false); }}
                    className="flex w-full items-center gap-3 rounded-xl border border-white/8 bg-black/20 p-3 text-left transition hover:border-[#00ff9d]/25 hover:bg-white/[0.04]">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-black/30">
                      {s.channel.logo ? <img src={s.channel.logo} alt="" className="h-full w-full object-contain p-1" /> : <Tv size={16} className="text-[#708195]" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-white">{s.channel.name}</span>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold ${s.confidence === 'possivel' ? 'bg-amber-400/10 text-amber-300 border border-amber-400/20' : 'bg-[#00d4ff]/10 text-[#8beaff] border border-[#00d4ff]/20'}`}>{confidenceLabel(s.confidence)}</span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-[#708195]">{s.channel.country} · {s.channel.bucket}</div>
                      <div className="mt-1 text-[10px] text-[#8A97A6]">{s.reason}</div>
                    </div>
                    <Play size={15} className="shrink-0 text-[#00ff9d]" />
                  </button>
                ))}
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <button type="button" onClick={() => { navigateTo('/tv'); setOpen(false); }} className="text-xs font-semibold text-[#8A97A6] hover:text-white">Abrir TV sem selecionar</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
