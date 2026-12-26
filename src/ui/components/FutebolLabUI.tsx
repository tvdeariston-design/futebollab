import type { ReactNode } from 'react';
import { Badge, Card } from './Primitives';

export function GlassPanel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`glass-card rounded-2xl ${className}`}>{children}</div>;
}

export function SectionHeader({ eyebrow, title, description, right }: { eyebrow?: string; title: string; description?: string; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        {eyebrow && <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#00d4ff]">{eyebrow}</div>}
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
    <div className="glass-card hover-lift rounded-2xl p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] uppercase tracking-wider text-[#8A97A6]">{label}</span>
        <span className={toneClass}>{icon}</span>
      </div>
      <div className={`mt-3 text-2xl font-black tabular-nums ${toneClass}`}>{value}</div>
      {hint && <div className="mt-1 text-[10px] text-[#708195]">{hint}</div>}
    </div>
  );
}

export function ProbabilityBar({ home, draw, away, compact = false }: { home: number; draw: number; away: number; compact?: boolean }) {
  return (
    <div>
      {!compact && <div className="flex items-center justify-between text-[10px] text-[#7f8ea0] mb-1.5"><span>1</span><span>X</span><span>2</span></div>}
      <div className="flex h-1.5 overflow-hidden rounded-full bg-white/8">
        <div style={{ width: `${home * 100}%`, background: '#00ff9d' }} />
        <div style={{ width: `${draw * 100}%`, background: '#6b7f93' }} />
        <div style={{ width: `${away * 100}%`, background: '#00d4ff' }} />
      </div>
      <div className={`mt-2 flex items-center justify-between font-semibold ${compact ? 'text-[10px]' : 'text-[11px]'}`}>
        <span className="text-[#7dffca]">{(home * 100).toFixed(0)}%</span>
        <span className="text-[#9aa8b7]">{(draw * 100).toFixed(0)}%</span>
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
    <button type="button" onClick={onClick} className="hover-lift w-full text-left rounded-2xl border border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.03),rgba(255,255,255,0.015))] p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#708195] truncate">{league}</span>
        {status}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">{home}</div>
        <div className="rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-center min-w-[74px]">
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
    <Card className="p-4 border-[#00ff9d]/20 bg-[linear-gradient(180deg,rgba(0,255,157,0.06),rgba(255,255,255,0.015))]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase tracking-wider text-[#708195] truncate">{props.league}</span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00ff9d]/30 bg-[#00ff9d]/10 px-2.5 py-1 text-[10px] font-bold text-[#7dffca]"><span className="h-1.5 w-1.5 rounded-full bg-[#00ff9d] animate-pulse-live" />{props.minute || 'LIVE'}</span>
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
    <div className="rounded-xl border border-white/8 bg-white/[0.03] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-[#9aa8b7]">{title}</span>
        {tone !== 'neutral' && <Badge tone={tone}>{tone === 'neon' ? 'Modelo' : tone === 'blue' ? 'Dados' : 'Aviso'}</Badge>}
      </div>
      <div className="mt-2 text-xl font-black text-white">{value}</div>
      {subtitle && <div className="mt-1 text-[11px] text-[#708195]">{subtitle}</div>}
    </div>
  );
}
