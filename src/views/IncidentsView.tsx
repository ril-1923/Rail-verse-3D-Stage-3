import { useMemo, useState } from 'react';
import { CheckCircle2, Search } from 'lucide-react';
import { Card, Chip, EmptyState, SectionTitle, formatClock } from '@/components/ui';
import { stationName } from '@/sim/network';
import type { Incident, IncidentSeverity, IncidentStatus } from '@/sim/types';

interface Props {
  incidents: Incident[];
  onResolve: (id: string) => void;
}

const SEVERITY_TONE: Record<IncidentSeverity, 'green' | 'amber' | 'red'> = {
  minor: 'amber',
  major: 'amber',
  critical: 'red',
};

const STATUS_TONE: Record<IncidentStatus, 'green' | 'amber' | 'red' | 'gray'> = {
  active: 'red',
  investigating: 'amber',
  resolved: 'green',
};

export function IncidentsView({ incidents, onResolve }: Props) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'resolved'>('open');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return incidents
      .filter((i) => {
        if (statusFilter === 'open') return i.status !== 'resolved';
        if (statusFilter === 'resolved') return i.status === 'resolved';
        return true;
      })
      .filter(
        (i) =>
          !q ||
          i.title.toLowerCase().includes(q) ||
          i.type.replace('_', ' ').includes(q) ||
          (i.trainId ?? '').toLowerCase().includes(q)
      );
  }, [incidents, query, statusFilter]);

  const openCount = incidents.filter((i) => i.status !== 'resolved').length;

  return (
    <div className="space-y-5 fade-up">
      <Card className="p-4">
        <SectionTitle
          title="Incident management"
          subtitle={`${openCount} open · ${incidents.length} logged this session · incidents spawn automatically from live operations`}
          right={
            <div className="flex gap-2">
              {(['open', 'resolved', 'all'] as const).map((f) => (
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
            placeholder="Search incidents…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {rows.length === 0 ? (
          <EmptyState message="No incidents match. Run the simulation — faults will appear as they happen." />
        ) : (
          <div className="space-y-3">
            {rows.map((inc) => (
              <div key={inc.id} className="card p-4 table-row">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="font-semibold text-sm text-[var(--text-100)]">{inc.title}</span>
                      <Chip tone={SEVERITY_TONE[inc.severity]}>{inc.severity}</Chip>
                      <Chip tone={STATUS_TONE[inc.status]}>{inc.status}</Chip>
                    </div>
                    <p className="text-xs text-[var(--text-300)] max-w-2xl">{inc.description}</p>
                    <div className="text-[11px] text-[var(--text-400)] mt-1.5 flex flex-wrap gap-x-4">
                      <span>{inc.id}</span>
                      <span>Started {formatClock(inc.startedAtS)}</span>
                      {inc.trainId && <span>Train {inc.trainId}</span>}
                      {inc.stationId && <span>{stationName(inc.stationId)}</span>}
                      {inc.segmentId && <span>Segment {inc.segmentId}</span>}
                      {inc.resolvedAtS !== null && <span>Resolved {formatClock(inc.resolvedAtS)}</span>}
                    </div>
                  </div>
                  {inc.status !== 'resolved' && (
                    <button className="btn btn-ghost !text-xs !py-1.5 shrink-0" onClick={() => onResolve(inc.id)}>
                      <CheckCircle2 size={13} className="text-[var(--green-400)]" />
                      Mark resolved
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
