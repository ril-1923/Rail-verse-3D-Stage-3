import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { BarChart } from '@/components/charts';
import { Card, Chip, EmptyState, ProgressBar, SectionTitle } from '@/components/ui';
import type { MaintenanceStatus, MaintenanceTask } from '@/sim/types';

interface Props {
  maintenance: MaintenanceTask[];
  clockS: number;
}

const STATUS_TONE: Record<MaintenanceStatus, 'green' | 'amber' | 'red' | 'blue' | 'gray'> = {
  scheduled: 'blue',
  in_progress: 'amber',
  completed: 'green',
  overdue: 'red',
};

export function MaintenanceView({ maintenance, clockS }: Props) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'upcoming' | 'active' | 'done'>('all');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return maintenance
      .filter((m) => {
        if (statusFilter === 'upcoming') return m.status === 'scheduled' || m.status === 'overdue';
        if (statusFilter === 'active') return m.status === 'in_progress';
        if (statusFilter === 'done') return m.status === 'completed';
        return true;
      })
      .filter((m) => !q || m.assetName.toLowerCase().includes(q) || m.kind.replace('_', ' ').includes(q))
      .sort((a, b) => a.startS - b.startS);
  }, [maintenance, query, statusFilter]);

  const kindLoad = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of maintenance) counts[m.kind] = (counts[m.kind] ?? 0) + 1;
    return Object.entries(counts).map(([label, value]) => ({
      label: label.replace('_', ' '),
      value,
      tone: 'blue' as const,
    }));
  }, [maintenance]);

  return (
    <div className="space-y-5 fade-up">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="p-4">
          <SectionTitle title="Works by type" subtitle="Planned maintenance mix" />
          {kindLoad.length > 0 ? <BarChart data={kindLoad} /> : <EmptyState message="No planned works." />}
        </Card>
        <Card className="p-4 lg:col-span-2">
          <SectionTitle title="Maintenance summary" subtitle="Live status of every work order" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {(['scheduled', 'in_progress', 'completed', 'overdue'] as const).map((st) => {
              const n = maintenance.filter((m) => m.status === st).length;
              return (
                <div key={st} className="card p-3">
                  <div className="text-[11px] uppercase tracking-wider text-[var(--text-400)] font-semibold mb-1">
                    {st.replace('_', ' ')}
                  </div>
                  <div className="stat-value text-2xl font-bold">{n}</div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Card className="p-4">
        <SectionTitle
          title="Work orders"
          subtitle="Maintenance windows run on the simulation clock"
          right={
            <div className="flex gap-2">
              {(['all', 'upcoming', 'active', 'done'] as const).map((f) => (
                <button
                  key={f}
                  className={`btn ${statusFilter === f ? 'btn-primary' : 'btn-ghost'} !px-3 !py-1.5 !text-xs capitalize`}
                  onClick={() => setStatusFilter(f)}
                >
                  {f}
                </button>
              ))}
            </div>
          }
        />
        <div className="relative mb-4">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-400)]" />
          <input
            className="input !pl-9"
            placeholder="Search work orders by asset or type…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {rows.length === 0 ? (
          <EmptyState message="No work orders match your filters." />
        ) : (
          <div className="space-y-3">
            {rows.map((m) => {
              const active = m.status === 'in_progress';
              const span = m.endS - m.startS;
              const progress = active ? Math.min(100, ((clockS - m.startS) / Math.max(1, span)) * 100) : m.status === 'completed' ? 100 : 0;
              return (
                <div key={m.id} className="card p-4 table-row">
                  <div className="flex items-start justify-between gap-3 flex-wrap mb-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-[var(--text-100)]">{m.assetName}</span>
                        <Chip tone={STATUS_TONE[m.status]}>{m.status.replace('_', ' ')}</Chip>
                        <Chip tone={m.priority === 'urgent' ? 'red' : m.priority === 'elevated' ? 'amber' : 'gray'}>
                          {m.priority}
                        </Chip>
                      </div>
                      <div className="text-[11px] text-[var(--text-400)] mt-1">
                        {m.assetType} · {m.kind.replace('_', ' ')} · window {Math.floor(m.startS / 3600) % 24}:
                        {String(Math.floor((m.startS % 3600) / 60)).padStart(2, '0')}–
                        {Math.floor(m.endS / 3600) % 24}:{String(Math.floor((m.endS % 3600) / 60)).padStart(2, '0')}
                      </div>
                    </div>
                  </div>
                  {m.notes && <p className="text-xs text-[var(--text-300)] mb-2">{m.notes}</p>}
                  {(active || m.status === 'completed') && (
                    <ProgressBar value={progress} tone={m.status === 'completed' ? 'green' : 'amber'} />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
