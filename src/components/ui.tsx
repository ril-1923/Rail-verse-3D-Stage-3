import type { ReactNode } from 'react';
import { X } from 'lucide-react';

export function Card({
  children,
  className = '',
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <div className={`card ${className}`} onClick={onClick}>
      {children}
    </div>
  );
}

export function SectionTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 mb-4">
      <div>
        <h2 className="text-base font-semibold text-[var(--text-100)]">{title}</h2>
        {subtitle && <p className="text-xs text-[var(--text-400)] mt-0.5">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function Chip({ tone, children }: { tone: 'green' | 'amber' | 'red' | 'blue' | 'gray'; children: ReactNode }) {
  return <span className={`chip chip-${tone}`}>{children}</span>;
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = 'blue',
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon?: ReactNode;
  tone?: 'blue' | 'green' | 'amber' | 'red';
}) {
  const toneColor =
    tone === 'green' ? 'var(--green-400)' : tone === 'amber' ? 'var(--amber-400)' : tone === 'red' ? 'var(--red-400)' : 'var(--accent-400)';
  return (
    <Card className="card-hover p-4 flex items-start gap-3">
      {icon && (
        <div
          className="rounded-lg p-2 shrink-0"
          style={{ background: `color-mix(in srgb, ${toneColor} 14%, transparent)`, color: toneColor }}
        >
          {icon}
        </div>
      )}
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-wider text-[var(--text-400)] font-semibold">{label}</div>
        <div className="stat-value text-2xl font-bold mt-0.5" style={{ color: toneColor }}>
          {value}
        </div>
        {sub && <div className="text-[11px] text-[var(--text-400)] mt-0.5">{sub}</div>}
      </div>
    </Card>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  width = '560px',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  width?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(4, 8, 18, 0.72)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="card modal-in w-full max-h-[85vh] overflow-y-auto scroll-thin"
        style={{ maxWidth: width }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--line-600)] sticky top-0 bg-[var(--bg-800)] z-10">
          <h3 className="font-semibold text-[var(--text-100)]">{title}</h3>
          <button className="btn btn-ghost !p-1.5" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="text-center py-10 text-sm text-[var(--text-400)]">{message}</div>
  );
}

export function ProgressBar({ value, tone = 'blue' }: { value: number; tone?: 'blue' | 'green' | 'amber' | 'red' }) {
  const color =
    tone === 'green' ? 'var(--green-400)' : tone === 'amber' ? 'var(--amber-400)' : tone === 'red' ? 'var(--red-400)' : 'var(--accent-400)';
  return (
    <div className="h-1.5 rounded-full bg-[var(--bg-600)] overflow-hidden">
      <div
        className="h-full rounded-full transition-all duration-300"
        style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: color }}
      />
    </div>
  );
}

export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600) % 24;
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatHHMM(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600) % 24;
  const m = Math.floor((total % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
