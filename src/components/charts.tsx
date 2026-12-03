import { Card } from './ui';

export interface BarDatum {
  label: string;
  value: number;
  tone?: 'blue' | 'green' | 'amber' | 'red';
}

const toneVar = (tone?: string) =>
  tone === 'green'
    ? 'var(--green-400)'
    : tone === 'amber'
      ? 'var(--amber-400)'
      : tone === 'red'
        ? 'var(--red-400)'
        : 'var(--accent-400)';

export function BarChart({ data, unit = '' }: { data: BarDatum[]; unit?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <Card className="p-4">
      <div className="space-y-3">
        {data.map((d) => (
          <div key={d.label}>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[var(--text-300)]">{d.label}</span>
              <span className="stat-value text-[var(--text-100)] font-semibold">
                {Math.round(d.value * 10) / 10}
                {unit}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[var(--bg-600)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${(d.value / max) * 100}%`, background: toneVar(d.tone) }}
              />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function DonutChart({
  segments,
  centerLabel,
  centerValue,
}: {
  segments: { label: string; value: number; color: string }[];
  centerLabel: string;
  centerValue: string;
}) {
  const total = Math.max(1, segments.reduce((a, s) => a + s.value, 0));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <Card className="p-4 flex items-center gap-5">
      <svg width="130" height="130" viewBox="0 0 130 130" className="shrink-0">
        <circle cx="65" cy="65" r={radius} fill="none" stroke="var(--bg-600)" strokeWidth="14" />
        {segments.map((s) => {
          const frac = s.value / total;
          const dash = frac * circumference;
          const el = (
            <circle
              key={s.label}
              cx="65"
              cy="65"
              r={radius}
              fill="none"
              stroke={s.color}
              strokeWidth="14"
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 65 65)"
              strokeLinecap="butt"
              style={{ transition: 'stroke-dasharray 500ms ease' }}
            />
          );
          offset += dash;
          return el;
        })}
        <text x="65" y="60" textAnchor="middle" fill="var(--text-100)" fontSize="20" fontWeight="700">
          {centerValue}
        </text>
        <text x="65" y="78" textAnchor="middle" fill="var(--text-400)" fontSize="9" style={{ textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          {centerLabel}
        </text>
      </svg>
      <div className="space-y-2 min-w-0">
        {segments.map((s) => (
          <div key={s.label} className="flex items-center gap-2 text-xs">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: s.color }} />
            <span className="text-[var(--text-300)]">{s.label}</span>
            <span className="stat-value font-semibold text-[var(--text-100)] ml-auto">{s.value}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function Sparkline({ points, color = 'var(--accent-400)' }: { points: number[]; color?: string }) {
  if (points.length < 2) return null;
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const range = Math.max(1, max - min);
  const w = 220;
  const h = 48;
  const path = points
    .map((p, i) => {
      const x = (i / (points.length - 1)) * w;
      const y = h - ((p - min) / range) * (h - 6) - 3;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="w-full">
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
