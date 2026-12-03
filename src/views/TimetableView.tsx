import { useMemo, useState } from 'react';
import { Search, TrainFront } from 'lucide-react';
import { Card, Chip, EmptyState, SectionTitle, formatHHMM } from '@/components/ui';
import { stationName } from '@/sim/network';
import type { TimetableEntry, TrainStatus } from '@/sim/types';

interface Props {
  timetable: TimetableEntry[];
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

export function TimetableView({ timetable, onSelectTrain }: Props) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'running' | 'scheduled' | 'arrived'>('all');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return timetable
      .filter((t) => {
        if (filter === 'running') return t.status === 'running' || t.status === 'dwelling' || t.status === 'held';
        if (filter === 'scheduled') return t.status === 'scheduled';
        if (filter === 'arrived') return t.status === 'arrived';
        return true;
      })
      .filter((t) => {
        if (!q) return true;
        return (
          t.trainId.toLowerCase().includes(q) ||
          t.serviceCode.toLowerCase().includes(q) ||
          stationName(t.originStation).toLowerCase().includes(q) ||
          stationName(t.destinationStation).toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.departureScheduledS - b.departureScheduledS);
  }, [timetable, query, filter]);

  return (
    <div className="space-y-5 fade-up">
      <Card className="p-4">
        <SectionTitle
          title="Timetable"
          subtitle={`${timetable.length} scheduled services · click a row for live train detail`}
          right={
            <div className="flex gap-2">
              {(['all', 'running', 'scheduled', 'arrived'] as const).map((f) => (
                <button
                  key={f}
                  className={`btn ${filter === f ? 'btn-primary' : 'btn-ghost'} !px-3 !py-1.5 !text-xs capitalize`}
                  onClick={() => setFilter(f)}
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
            placeholder="Search by train, service code or station…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {rows.length === 0 ? (
          <EmptyState message="No services match your filters." />
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-[var(--text-400)] border-b border-[var(--line-600)]">
                  <th className="py-2.5 px-3 font-semibold">Service</th>
                  <th className="py-2.5 px-3 font-semibold">Train</th>
                  <th className="py-2.5 px-3 font-semibold">Route</th>
                  <th className="py-2.5 px-3 font-semibold">Departs</th>
                  <th className="py-2.5 px-3 font-semibold">Arrives</th>
                  <th className="py-2.5 px-3 font-semibold">Delay</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr
                    key={t.id}
                    className="table-row border-b border-[var(--line-600)]/50 cursor-pointer"
                    onClick={() => onSelectTrain(t.trainId)}
                  >
                    <td className="py-2.5 px-3 font-semibold text-[var(--text-100)] whitespace-nowrap">{t.serviceCode}</td>
                    <td className="py-2.5 px-3">
                      <span className="flex items-center gap-1.5 text-[var(--text-300)]">
                        <TrainFront size={13} className="text-[var(--accent-400)]" />
                        {t.trainId}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-[var(--text-300)] whitespace-nowrap">
                      {stationName(t.originStation)} → {stationName(t.destinationStation)}
                    </td>
                    <td className="py-2.5 px-3 stat-value text-[var(--text-100)]">{formatHHMM(t.departureScheduledS)}</td>
                    <td className="py-2.5 px-3 stat-value text-[var(--text-100)]">{formatHHMM(t.arrivalScheduledS)}</td>
                    <td className="py-2.5 px-3">
                      {t.delayMin > 0 ? (
                        <Chip tone={t.delayMin > 10 ? 'red' : 'amber'}>+{t.delayMin} min</Chip>
                      ) : (
                        <Chip tone="green">On time</Chip>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <Chip tone={STATUS_TONE[t.status]}>{t.status.replace('_', ' ')}</Chip>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
