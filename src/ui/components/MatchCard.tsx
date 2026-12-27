import type { ReactNode } from 'react';
import { WatchLiveButton } from './WatchLiveButton';
import type { WatchMatch } from '../../app/watchLive';

function crest(logo?: string, name?: string, cls = 'h-7 w-7') {
  return logo ? <img src={logo} alt={name ?? ''} loading="lazy" className={`${cls} object-contain shrink-0`} /> : <div className={`${cls} rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-[9px] font-bold text-[#8A97A6] shrink-0`}>{(name ?? '—').slice(0, 2).toUpperCase()}</div>;
}

export function StatusPill({ status, detail, clock, dateLabel }: { status: 'in' | 'pre' | 'post' | string; detail?: string; clock?: string; dateLabel?: string }) {
  const d = (detail || '').toLowerCase();
  if (status === 'in') {
    const label = d.includes('half') || d.includes('interval') ? (clock ? `Intervalo ${clock}` : 'Intervalo') : (clock || 'EM DIRETO');
    return <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00ff9d]/30 bg-[#00ff9d]/10 px-2 py-0.5 text-[10px] font-bold text-[#7dffca]"><span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" />{label}</span>;
  }
  if (status === 'post') {
    if (d.includes('postpon')) return <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">Adiado</span>;
    if (d.includes('cancel')) return <span className="rounded-full border border-red-500/25 bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold text-red-300">Cancelado</span>;
    return <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-[#aab6c3]">{detail || 'Final'}</span>;
  }
  if (d.includes('postpon')) return <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">Adiado</span>;
  return <span className="rounded-full border border-[#00d4ff]/20 bg-[#00d4ff]/8 px-2 py-0.5 text-[10px] font-semibold text-[#8beaff]">{dateLabel || detail || 'Agendado'}</span>;
}

export function ProbabilityPills({ home, draw, away }: { home?: number | null; draw?: number | null; away?: number | null }) {
  if (home == null || draw == null || away == null) return null;
  const pct = (v: number) => `${(v * 100).toFixed(0)}%`;
  return (
    <div className="grid grid-cols-3 gap-1.5 mt-3">
      {[{ l: '1', v: home, c: 'text-[#7dffca] border-[#00ff9d]/15 bg-[#00ff9d]/[0.05]' }, { l: 'X', v: draw, c: 'text-[#d5dde6] border-white/10 bg-white/[0.03]' }, { l: '2', v: away, c: 'text-[#8beaff] border-[#00d4ff]/15 bg-[#00d4ff]/[0.05]' }].map((x) => (
        <div key={x.l} className={`rounded-lg border px-2 py-1.5 text-center ${x.c}`}>
          <div className="text-[9px] uppercase tracking-wider opacity-70">{x.l}</div>
          <div className="text-xs font-black tabular-nums">{pct(x.v)}</div>
        </div>
      ))}
    </div>
  );
}

export interface CompactMatchCardProps {
  league: string;
  country?: string;
  homeName: string;
  awayName: string;
  homeLogo?: string;
  awayLogo?: string;
  homeScore?: number | string;
  awayScore?: number | string;
  status: 'in' | 'pre' | 'post' | string;
  statusDetail?: string;
  clock?: string;
  dateLabel?: string;
  probHome?: number | null;
  probDraw?: number | null;
  probAway?: number | null;
  onOpen?: () => void;
  watchMatch: WatchMatch;
  footer?: ReactNode;
}
export function CompactMatchCard(props: CompactMatchCardProps) {
  const live = props.status === 'in';
  return (
    <div className={`card-3d animate-pop-in rounded-2xl border p-3.5 transition ${live ? 'border-[#00ff9d]/25 bg-[linear-gradient(180deg,rgba(0,255,157,0.10),rgba(10,14,18,0.96))] shadow-[0_0_0_1px_rgba(0,255,157,0.06),0_18px_40px_rgba(0,0,0,0.35)]' : 'border-white/8 bg-[linear-gradient(180deg,rgba(20,28,40,0.92),rgba(9,13,18,0.96))] hover:border-white/14'}`}>
      <div className="flex items-start justify-between gap-2">
        <button type="button" onClick={props.onOpen} className="min-w-0 text-left flex-1">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#708195] truncate">{props.country ? `${props.country} · ` : ''}{props.league}</div>
        </button>
        <StatusPill status={props.status} detail={props.statusDetail} clock={props.clock} dateLabel={props.dateLabel} />
      </div>

      <button type="button" onClick={props.onOpen} className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 w-full text-left">
        <div className="flex items-center gap-2 min-w-0">
          {crest(props.homeLogo, props.homeName)}
          <span className="text-[13px] font-semibold text-white truncate leading-tight">{props.homeName}</span>
        </div>
        <div className={`min-w-[62px] rounded-xl border px-2 py-2 text-center ${live ? 'border-[#00ff9d]/20 bg-black/35' : 'border-white/10 bg-black/25'}`}>
          <div className="text-lg font-black tabular-nums text-white leading-none">{props.homeScore ?? '–'}<span className="text-[#C8FF00] mx-1">:</span>{props.awayScore ?? '–'}</div>
        </div>
        <div className="flex items-center justify-end gap-2 min-w-0">
          <span className="text-[13px] font-semibold text-white truncate text-right leading-tight">{props.awayName}</span>
          {crest(props.awayLogo, props.awayName)}
        </div>
      </button>

      <ProbabilityPills home={props.probHome} draw={props.probDraw} away={props.probAway} />
      {props.footer}

      <div className="mt-3 flex items-center justify-between gap-2">
        <button type="button" onClick={props.onOpen} className="text-[11px] font-semibold text-[#9aa8b7] hover:text-white transition px-1 py-1">
          {props.onOpen ? 'Ver análise ›' : ' '}
        </button>
        <WatchLiveButton compact match={props.watchMatch} />
      </div>
    </div>
  );
}
