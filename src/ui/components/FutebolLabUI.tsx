import type { ReactNode } from 'react';
import { Badge, Card } from './Primitives';

export function GlassPanel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`glass-card rounded-2xl ${className}`}>{children}</div>;
}

export function SectionHeader({ eyebrow, title, description, right }: { eyebrow?: string; title: string; description?: string; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        {eyebrow && <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#00d4ff]">{eyebrow}</div>}
        <h1 className="mt-1 text-2xl font-black tracking-tight text-white sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-[#8A97A6]">{description}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}

export function KPIStatCard({ label, value, hint, icon, tone = 'default' }: { label: string; value: string; hint?: string; icon?: ReactNode; tone?: 'default' | 'neon' | 'blue' | 'amber' }) {
  const toneClass = tone === 'neon' ? 'text-[#00ff9d]' : tone === 'blue' ? 'text-[#00d4ff]' : tone === 'amber' ? 'text-amber-300' : 'text-white';
  return (
    <div className="cinema-panel hud-corner hover-lift rounded-2xl p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[10px] uppercase tracking-[0.16em] text-[#8191a3]">{label}</span>
        <span className={toneClass}>{icon}</span>
      </div>
      <div className={`mt-3 text-2xl font-black tabular-nums ${toneClass}`}>{value}</div>
      {hint && <div className="mt-1 text-[10px] text-[#708195]">{hint}</div>}
      <div className="mt-3 h-[2px] w-full overflow-hidden rounded-full bg-white/6">
        <div className="h-full w-1/2 rounded-full" style={{ background: tone === 'blue' ? '#00d4ff' : tone === 'amber' ? '#FFC85A' : '#00ff9d', opacity: 0.6 }} />
      </div>
    </div>
  );
}

export function ProbabilityBar({ home, draw, away, compact = false }: { home: number; draw: number; away: number; compact?: boolean }) {
  return (
    <div>
      {!compact && <div className="flex items-center justify-between text-[10px] text-[#7f8ea0] mb-1.5"><span>Casa</span><span>Empate</span><span>Fora</span></div>}
      <div className="flex h-2 overflow-hidden rounded-full bg-white/8 ring-1 ring-white/5">
        <div style={{ width: `${home * 100}%`, background: 'linear-gradient(90deg,#00ff9d,#4dffbf)' }} />
        <div style={{ width: `${draw * 100}%`, background: 'linear-gradient(90deg,#7c8da0,#95a6b8)' }} />
        <div style={{ width: `${away * 100}%`, background: 'linear-gradient(90deg,#00a8e8,#00d4ff)' }} />
      </div>
      <div className={`mt-2 flex items-center justify-between font-semibold ${compact ? 'text-[10px]' : 'text-[11px]'}`}>
        <span className="text-[#7dffca]">{(home * 100).toFixed(0)}%</span>
        <span className="text-[#b3bfcb]">{(draw * 100).toFixed(0)}%</span>
        <span className="text-[#8beaff]">{(away * 100).toFixed(0)}%</span>
      </div>
    </div>
  );
}

export function LoadingSkeleton({ lines = 3, className = '' }: { lines?: number; className?: string }) {
  return (
    <div className={`space-y-3 animate-pulse ${className}`}>
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="h-4 rounded-lg bg-white/6" style={{ width: `${Math.max(35, 100 - i * 14)}%` }} />
      ))}
    </div>
  );
}

export function MatchCard({ league, status, home, away, homeScore, awayScore, footer, onClick }: {
  league: string; status: ReactNode; home: ReactNode; away: ReactNode; homeScore?: number | string; awayScore?: number | string; footer?: ReactNode; onClick?: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="hover-lift w-full text-left rounded-2xl border border-white/8 bg-[linear-gradient(180deg,rgba(18,26,38,0.9),rgba(8,12,18,0.92))] p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#708195] truncate">{league}</span>
        {status}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">{home}</div>
        <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-center min-w-[74px]">
          <div className="text-lg font-black tabular-nums text-white">{homeScore ?? '–'}<span className="text-[#00ff9d]">:</span>{awayScore ?? '–'}</div>
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2">{away}</div>
      </div>
      {footer && <div className="mt-4">{footer}</div>}
    </button>
  );
}

export function LiveMatchCard(props: { league: string; minute?: string; home: string; away: string; homeScore?: number | string; awayScore?: number | string; probability?: ReactNode; }) {
  return (
    <Card className="p-4 border-[#00ff9d]/20 bg-[linear-gradient(180deg,rgba(0,255,157,0.08),rgba(10,16,20,0.92))]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase tracking-wider text-[#708195] truncate">{props.league}</span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00ff9d]/30 bg-[#00ff9d]/10 px-2.5 py-1 text-[10px] font-bold text-[#7dffca]"><span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" />{props.minute || 'EM DIRETO'}</span>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 text-sm font-semibold text-white truncate">{props.home}</div>
        <div className="text-xl font-black text-white tabular-nums">{props.homeScore ?? '–'}<span className="text-[#00ff9d]">:</span>{props.awayScore ?? '–'}</div>
        <div className="min-w-0 flex-1 text-sm font-semibold text-white truncate text-right">{props.away}</div>
      </div>
      {props.probability && <div className="mt-3">{props.probability}</div>}
    </Card>
  );
}

export function PredictionCard({ title, value, subtitle, tone = 'neutral' }: { title: string; value: string; subtitle?: string; tone?: 'neutral'|'neon'|'blue'|'amber' }) {
  return (
    <div className="rounded-xl border border-white/8 bg-black/20 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-[#9aa8b7]">{title}</span>
        {tone !== 'neutral' && <Badge tone={tone}>{tone === 'neon' ? 'Modelo' : tone === 'blue' ? 'Dados' : 'Aviso'}</Badge>}
      </div>
      <div className="mt-2 text-xl font-black text-white">{value}</div>
      {subtitle && <div className="mt-1 text-[11px] text-[#708195]">{subtitle}</div>}
    </div>
  );
}

export function PitchPanel({ home, away, homeScore, awayScore, minute, league }: { home?: string; away?: string; homeScore?: number | string; awayScore?: number | string; minute?: string; league?: string; }) {
  return (
    <div className="cinema-panel rounded-2xl p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-[10px] uppercase tracking-[0.2em] text-[#7f8ea0]">Tactical view</div>
          <div className="mt-1 text-sm font-semibold text-white">Campo de análise</div>
        </div>
        {minute ? <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00ff9d]/30 bg-[#00ff9d]/10 px-2.5 py-1 text-[10px] font-bold text-[#7dffca]"><span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" />{minute}</span> : <span className="text-[10px] text-[#708195]">{league || 'Sem dados de tracking'}</span>}
      </div>
      <div className="relative mt-4 aspect-[16/10] overflow-hidden rounded-xl border border-[#00ff9d]/18 bg-[radial-gradient(circle_at_50%_50%,rgba(0,255,157,0.10),transparent_55%),linear-gradient(180deg,#0a1a14,#07110e)]">
        <div className="absolute inset-0 pitch-grid opacity-20" />
        <div className="absolute inset-[6%] rounded-lg border border-[#7dffca]/25" />
        <div className="absolute left-1/2 top-[6%] bottom-[6%] w-px -translate-x-1/2 bg-[#7dffca]/25" />
        <div className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#7dffca]/25" />
        <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#7dffca]/60" />
        <div className="absolute left-[6%] top-1/2 h-28 w-16 -translate-y-1/2 rounded-r-md border border-l-0 border-[#7dffca]/25" />
        <div className="absolute right-[6%] top-1/2 h-28 w-16 -translate-y-1/2 rounded-l-md border border-r-0 border-[#7dffca]/25" />
        <div className="absolute left-[10%] top-1/2 -translate-y-1/2 text-left">
          <div className="text-[10px] uppercase tracking-wider text-[#9acfb8]">Casa</div>
          <div className="mt-1 max-w-[120px] truncate text-xs font-bold text-white">{home || '—'}</div>
        </div>
        <div className="absolute right-[10%] top-1/2 -translate-y-1/2 text-right">
          <div className="text-[10px] uppercase tracking-wider text-[#9acfb8]">Fora</div>
          <div className="mt-1 max-w-[120px] truncate text-xs font-bold text-white">{away || '—'}</div>
        </div>
        <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full border border-white/10 bg-black/35 px-4 py-2 text-center backdrop-blur-sm">
          <div className="text-2xl font-black tabular-nums text-white">{homeScore ?? '–'} <span className="text-[#00ff9d]">:</span> {awayScore ?? '–'}</div>
        </div>
        <div className="absolute inset-x-0 bottom-3 flex justify-center">
          <div className="rounded-full border border-white/10 bg-black/30 px-3 py-1 text-[10px] text-[#8A97A6]">Visual tático estilizado · sem rastreio de jogadores inventado</div>
        </div>
      </div>
    </div>
  );
}
