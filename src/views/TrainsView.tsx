import { useMemo, useState } from 'react';
import { Gauge, Search, Users } from 'lucide-react';
import { Card, Chip, EmptyState, ProgressBar, SectionTitle } from '@/components/ui';
import { stationName } from '@/sim/network';
import type { SimSnapshot, TrainStatus } from '@/sim/types';

interface Props {
  snap: SimSnapshot;
  onSelectTrain: (id: string) => void;
}

const STATUS_TONE: Record<TrainStatus, 'green' | 'amber' | 'red' | 'blue' | 'gray'> = {
  scheduled: 'gray',
  running: 'green',
  dwelling: 'blue',
  held: 'amber',
  delayed: 'amber',
  arrived: 'green',
  cancelled: 'red',
  out_of_service: 'gray',
};

export function TrainsView({ snap, onSelectTrain }: Props) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'moving' | 'held' | 'arrived'>('all');

  const trains = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snap.trains
      .filter((t) => {
        if (statusFilter === 'moving') return t.status === 'running' || t.status === 'dwelling';
        if (statusFilter === 'held') return t.status === 'held';
        if (statusFilter === 'arrived') return t.status === 'arrived';
        return true;
      })
      .filter((t) => !q || t.id.toLowerCase().includes(q) || t.serviceCode.toLowerCase().includes(q))
      .sort((a, b) => a.id.localeCompare(b.id));
  }, [snap.trains, query, statusFilter]);

  return (
    <div className="space-y-5 fade-up">
      <Card className="p-4">
        <SectionTitle
          title="Fleet"
          subtitle={`${snap.stats.activeTrains} active · ${snap.trains.length} total units · click a train for live detail`}
          right={
            <div className="flex gap-2">
              {(['all', 'moving', 'held', 'arrived'] as const).map((f) => (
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
            placeholder="Search fleet by id or service code…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {trains.length === 0 ? (
          <EmptyState message="No trains match your filters." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {trains.map((t) => {
              const from = stationName(t.route[t.legIndex]);
              const to = stationName(t.route[Math.min(t.legIndex + 1, t.route.length - 1)]);
              return (
                <div
                  key={t.id}
                  className="card card-hover p-4 cursor-pointer"
                  onClick={() => onSelectTrain(t.id)}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div>
                      <div className="font-semibold text-sm text-[var(--text-100)]">{t.serviceCode}</div>
                      <div className="text-[11px] text-[var(--text-400)]">
                        {t.id} · {t.trainClass}
                      </div>
                    </div>
                    <Chip tone={STATUS_TONE[t.status]}>{t.status.replace('_', ' ')}</Chip>
                  </div>
                  <div className="text-xs text-[var(--text-300)] mb-3 truncate">
                    {from} → {to}
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-400)]">
                      <span className="flex items-center gap-1"><Gauge size={11} />{Math.round(t.speedKmh)} km/h</span>
                      <span>{t.delayS > 60 ? `+${Math.round(t.delayS / 60)} min` : 'on time'}</span>
                    </div>
                    <ProgressBar
                      value={t.progress * 100}
                      tone={t.status === 'held' ? 'amber' : t.delayS > 300 ? 'red' : 'blue'}
                    />
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-400)]">
                      <span className="flex items-center gap-1"><Users size={11} />{Math.round(t.load * 100)}% load</span>
                      <span>{Math.round(t.progress * 100)}% of leg</span>
                    </div>
                    <ProgressBar value={t.load * 100} tone={t.load > 0.85 ? 'red' : 'green'} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
