import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function Button({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  disabled,
  type = 'button',
  className = '',
  title,
  ariaLabel,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  type?: 'button' | 'submit';
  className?: string;
  title?: string;
  ariaLabel?: string;
}) {
  const variants = {
    primary:
      'bg-[linear-gradient(135deg,#00ff9d,#00d4ff)] text-[#04110b] font-extrabold shadow-[0_10px_30px_rgba(0,255,157,0.2)] hover:brightness-105',
    secondary:
      'bg-white/[0.04] text-slate-100 border border-white/10 hover:border-[#00ff9d]/35 hover:bg-white/[0.07]',
    ghost: 'bg-transparent text-[#8A97A6] hover:text-white hover:bg-white/[0.05]',
    danger: 'bg-red-500/12 text-red-300 border border-red-500/30 hover:bg-red-500/20',
  };
  const sizes = { sm: 'px-3 py-1.5 text-xs', md: 'px-4 py-2.5 text-sm', lg: 'px-5 py-3 text-sm' };

  return (
    <button
      type={type}
      title={title}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 rounded-xl transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`glass-card rounded-2xl ${className}`}>
      {children}
    </section>
  );
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'neon' | 'amber' | 'red' | 'blue';
}) {
  const tones = {
    neutral: 'bg-white/5 text-[#9AA7B5] border-white/10',
    neon: 'bg-[#00ff9d]/10 text-[#7dffca] border-[#00ff9d]/30',
    amber: 'bg-amber-400/10 text-amber-300 border-amber-400/30',
    red: 'bg-red-500/10 text-red-300 border-red-500/30',
    blue: 'bg-[#00d4ff]/10 text-[#8beaff] border-[#00d4ff]/30',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-xs font-medium text-[#8A97A6]">
      <span>{label}</span>
      {children}
    </label>
  );
}

export const inputClass =
  'w-full rounded-xl border border-white/10 bg-[#0b1118]/80 px-3 py-2.5 text-sm text-slate-100 outline-none transition placeholder:text-[#7f8b99]/60 focus:border-[#00ff9d]/60 focus:ring-2 focus:ring-[#00ff9d]/10';

export function Modal({
  open,
  title,
  onClose,
  children,
  wide = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={`animate-rise-in max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-white/10 bg-[#0f151d] p-5 shadow-2xl sm:rounded-2xl sm:p-6 ${wide ? 'max-w-4xl' : 'max-w-xl'}`}>
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold tracking-tight text-white">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-lg p-2 text-[#8A97A6] transition hover:bg-white/5 hover:text-white">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/12 bg-black/20 px-6 py-10 text-center backdrop-blur-sm">
      <div className="mb-3 h-10 w-10 rounded-full border border-[#00ff9d]/20 bg-[#00ff9d]/8 flex items-center justify-center text-[#00ff9d]">◎</div>
      <p className="text-base font-bold text-white">{title}</p>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#8A97A6]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SectionHeader({ eyebrow, title, description, right }: { eyebrow?: string; title: string; description?: string; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        {eyebrow && <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#00d4ff]">{eyebrow}</div>}
        <h1 className="mt-1 text-2xl font-black tracking-tight text-white sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-[#8A97A6]">{description}</p>}
      </div>
      {right && <div className="flex items-center gap-2">{right}</div>}
    </div>
  );
}

export function KPIStatCard({ label, value, hint, icon, accent = '#ffffff' }: { label: string; value: string; hint?: string; icon?: ReactNode; accent?: string }) {
  return (
    <div className="glass-card hover-lift rounded-2xl p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] uppercase tracking-wider text-[#8A97A6]">{label}</span>
        {icon && <span style={{ color: accent }}>{icon}</span>}
      </div>
      <div className="mt-3 text-2xl font-black tabular-nums" style={{ color: accent }}>{value}</div>
      {hint && <div className="mt-1 text-[10px] text-[#708195]">{hint}</div>}
    </div>
  );
}

export function ProbabilityBar({ home, draw, away }: { home: number; draw: number; away: number }) {
  return (
    <div>
      <div className="flex items-center justify-between text-[10px] text-[#7f8ea0] mb-1.5"><span>1</span><span>X</span><span>2</span></div>
      <div className="flex h-1.5 overflow-hidden rounded-full bg-white/8">
        <div style={{ width: `${home * 100}%`, background: '#00ff9d' }} />
        <div style={{ width: `${draw * 100}%`, background: '#6b7f93' }} />
        <div style={{ width: `${away * 100}%`, background: '#00d4ff' }} />
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] font-semibold">
        <span className="text-[#7dffca]">{(home*100).toFixed(0)}%</span>
        <span className="text-[#9aa8b7]">{(draw*100).toFixed(0)}%</span>
        <span className="text-[#8beaff]">{(away*100).toFixed(0)}%</span>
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

export function GlassPanel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`glass-panel rounded-2xl ${className}`}>{children}</div>;
}
