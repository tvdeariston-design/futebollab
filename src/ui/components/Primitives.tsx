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
    primary: 'bg-neon text-ink font-bold hover:bg-[#63ffa8] shadow-[0_0_20px_rgba(57,255,136,0.22)]',
    secondary: 'bg-panel-2 text-slate-100 border border-line hover:border-neon/50 hover:bg-[#1b2b24]',
    ghost: 'bg-transparent text-muted hover:text-neon hover:bg-panel-2',
    danger: 'bg-red-500/15 text-red-300 border border-red-500/35 hover:bg-red-500/25',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-5 py-3 text-sm',
  };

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
    <section
      className={`rounded-2xl border border-line/80 bg-panel/85 backdrop-blur-sm shadow-[0_10px_30px_rgba(0,0,0,0.28)] ${className}`}
    >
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
    neutral: 'bg-white/5 text-muted border-white/10',
    neon: 'bg-neon/10 text-neon border-neon/30',
    amber: 'bg-amber-400/10 text-amber-300 border-amber-400/30',
    red: 'bg-red-500/10 text-red-300 border-red-500/30',
    blue: 'bg-sky-400/10 text-sky-300 border-sky-400/30',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
      <span>{label}</span>
      {children}
    </label>
  );
}

export const inputClass =
  'w-full rounded-xl border border-line bg-ink/70 px-3 py-2.5 text-sm text-slate-100 outline-none transition placeholder:text-muted/50 focus:border-neon/70 focus:ring-2 focus:ring-neon/15';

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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`animate-rise-in max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-line bg-panel p-5 shadow-2xl sm:rounded-2xl sm:p-6 ${wide ? 'max-w-4xl' : 'max-w-xl'}`}
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold tracking-tight text-white">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-lg p-2 text-muted transition hover:bg-panel-2 hover:text-white"
          >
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
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      <div className="text-base font-semibold text-slate-200">{title}</div>
      <p className="max-w-md text-sm text-muted">{description}</p>
      {action}
    </div>
  );
}
