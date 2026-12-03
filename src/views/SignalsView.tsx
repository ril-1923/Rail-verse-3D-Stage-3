import { useState } from 'react';
import { TrafficCone } from 'lucide-react';
import { Card, Chip, EmptyState, SectionTitle } from '@/components/ui';
import { SEGMENTS, stationName } from '@/sim/network';
import type { SimSnapshot } from '@/sim/types';

interface Props {
  snap: SimSnapshot;
  onToggleHold: (signalId: string) => void;
}

export function SignalsView({ snap, onToggleHold }: Props) {
  const [segmentFilter, setSegmentFilter] = useState<string>('all');

  const filtered = snap.signals.filter((s) => segmentFilter === 'all' || s.segmentId === segmentFilter);

  return (
    <div className="space-y-5 fade-up">
      <Card className="p-4">
        <SectionTitle
          title="Signalling panel"
          subtitle={`${snap.stats.greenSignals} of ${snap.stats.totalSignals} signals clear · click a signal to hold or release it`}
          right={
            <select
              className="input !w-auto !py-1.5 !text-xs"
              value={segmentFilter}
              onChange={(e) => setSegmentFilter(e.target.value)}
            >
              <option value="all">All segments</option>
              {SEGMENTS.map((seg) => (
                <option key={seg.id} value={seg.id}>
                  {seg.name}
                </option>
              ))}
            </select>
          }
        />

        {filtered.length === 0 ? (
          <EmptyState message="No signals for this filter." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {filtered.map((sig) => {
              const seg = SEGMENTS.find((g) => g.id === sig.segmentId);
              const occ = snap.segmentOccupancy[sig.segmentId] ?? 0;
              return (
                <div key={sig.id} className="card card-hover p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-3.5 h-3.5 rounded-full shrink-0 ${sig.held ? 'pulse-dot' : ''}`}
                        style={{
                          background: sig.state === 'green' ? 'var(--green-400)' : sig.state === 'yellow' ? 'var(--amber-400)' : 'var(--red-400)',
                          boxShadow: `0 0 8px ${sig.state === 'green' ? 'rgba(52,211,153,.6)' : sig.state === 'yellow' ? 'rgba(251,191,36,.6)' : 'rgba(248,113,113,.6)'}`,
                        }}
                      />
                      <div>
                        <div className="font-semibold text-sm text-[var(--text-100)]">{sig.id.toUpperCase()}</div>
                        <div className="text-[11px] text-[var(--text-400)]">{seg?.name}</div>
                      </div>
                    </div>
                    <Chip tone={sig.state === 'green' ? 'green' : sig.state === 'yellow' ? 'amber' : 'red'}>
                      {sig.state}
                    </Chip>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-400)] mb-3">
                    <span>
                      {stationName(seg?.fromStation ?? '')} → {stationName(seg?.toStation ?? '')}
                    </span>
                    <span>
                      {occ}/{seg?.capacity ?? '?'} occupied
                    </span>
                  </div>
                  <button
                    className={`btn ${sig.held ? 'btn-primary' : 'btn-danger'} w-full !py-1.5 !text-xs`}
                    onClick={() => onToggleHold(sig.id)}
                  >
                    <TrafficCone size={12} />
                    {sig.held ? 'Release signal' : 'Hold at red'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card className="p-4">
        <SectionTitle title="Block occupancy" subtitle="Live train counts per track section" />
        <div className="overflow-x-auto scroll-thin">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-[var(--text-400)] border-b border-[var(--line-600)]">
                <th className="py-2.5 px-3 font-semibold">Segment</th>
                <th className="py-2.5 px-3 font-semibold">Stations</th>
                <th className="py-2.5 px-3 font-semibold">Occupancy</th>
                <th className="py-2.5 px-3 font-semibold">State</th>
              </tr>
            </thead>
            <tbody>
              {SEGMENTS.map((seg) => {
                const occ = snap.segmentOccupancy[seg.id] ?? 0;
                const full = occ >= seg.capacity;
                return (
                  <tr key={seg.id} className="table-row border-b border-[var(--line-600)]/50">
                    <td className="py-2.5 px-3 font-semibold text-[var(--text-100)]">{seg.name}</td>
                    <td className="py-2.5 px-3 text-[var(--text-300)]">
                      {stationName(seg.fromStation)} ↔ {stationName(seg.toStation)}
                    </td>
                    <td className="py-2.5 px-3 stat-value text-[var(--text-100)]">
                      {occ} / {seg.capacity}
                    </td>
                    <td className="py-2.5 px-3">
                      {full ? <Chip tone="red">Blocked</Chip> : occ > 0 ? <Chip tone="amber">In use</Chip> : <Chip tone="green">Clear</Chip>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
