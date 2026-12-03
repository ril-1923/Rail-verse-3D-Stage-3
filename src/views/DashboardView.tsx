import { Activity, AlertTriangle, Clock, Gauge, ShieldCheck, Wrench } from 'lucide-react';
import { BarChart, DonutChart, Sparkline } from '@/components/charts';
import { Card, EmptyState, SectionTitle, StatCard, formatClock } from '@/components/ui';
import { NetworkMap } from '@/components/NetworkMap';
import { SEGMENTS, stationName } from '@/sim/network';
import type { SimSnapshot } from '@/sim/types';
import type { SimEvent } from '@/sim/types';

interface Props {
  snap: SimSnapshot;
  events: SimEvent[];
  delayHistory: number[];
  onSelectTrain: (id: string) => void;
  onSelectStation: (id: string) => void;
}

export function DashboardView({ snap, events, delayHistory, onSelectTrain, onSelectStation }: Props) {
  const s = snap.stats;
  const runningTrains = snap.trains.filter((t) => t.status === 'running' || t.status === 'dwelling' || t.status === 'held');
  const busiest = Object.entries(snap.segmentOccupancy)
    .map(([id, count]) => ({ seg: id, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return (
    <div className="space-y-5 fade-up">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active trains" value={s.activeTrains} sub={`${s.arrivedTrains} services completed`} icon={<Activity size={18} />} tone="blue" />
        <StatCard label="On time" value={`${s.onTimePercent}%`} sub={`avg delay ${s.avgDelayMin} min`} icon={<Clock size={18} />} tone={s.onTimePercent >= 85 ? 'green' : s.onTimePercent >= 65 ? 'amber' : 'red'} />
        <StatCard label="Open incidents" value={s.activeIncidents} sub="across the network" icon={<AlertTriangle size={18} />} tone={s.activeIncidents === 0 ? 'green' : s.activeIncidents < 3 ? 'amber' : 'red'} />
        <StatCard label="Maintenance" value={s.openMaintenance} sub="scheduled / in progress" icon={<Wrench size={18} />} tone="amber" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card className="p-4 xl:col-span-2">
          <SectionTitle
            title="Live network"
            subtitle={`${formatClock(snap.clockS)} · ${snap.scenario} conditions · ${s.greenSignals}/${s.totalSignals} signals clear`}
            right={
              <div className="flex gap-3 text-[11px] text-[var(--text-400)]">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#38bdf8]" />North</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#f59e0b]" />Coast</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#34d399]" />Valley</span>
              </div>
            }
          />
          <div className="h-[440px]">
            <NetworkMap
              snap={snap}
              selectedTrainId={null}
              selectedStationId={null}
              onSelectTrain={(id) => id && onSelectTrain(id)}
              onSelectStation={(id) => id && onSelectStation(id)}
            />
          </div>
        </Card>

        <div className="space-y-5">
          <DonutChart
            centerLabel="fleet status"
            centerValue={String(s.activeTrains)}
            segments={[
              { label: 'Running', value: snap.trains.filter((t) => t.status === 'running').length, color: '#34d399' },
              { label: 'At station', value: snap.trains.filter((t) => t.status === 'dwelling').length, color: '#38bdf8' },
              { label: 'Held', value: snap.trains.filter((t) => t.status === 'held').length, color: '#fbbf24' },
              { label: 'Scheduled', value: snap.trains.filter((t) => t.status === 'scheduled').length, color: '#3a4a72' },
              { label: 'Arrived', value: snap.trains.filter((t) => t.status === 'arrived').length, color: '#8494b4' },
            ]}
          />
          <Card className="p-4">
            <SectionTitle title="Delay trend" subtitle="Average delay, minutes" />
            {delayHistory.length > 1 ? (
              <Sparkline points={delayHistory} color={s.avgDelayMin > 5 ? 'var(--red-400)' : 'var(--green-400)'} />
            ) : (
              <EmptyState message="Start the simulation to collect delay data." />
            )}
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="p-4">
          <SectionTitle title="Busiest segments" subtitle="Trains occupying each block" />
          {busiest.length > 0 ? (
            <BarChart
              data={busiest.map((b) => ({
                label: stationName(SEGMENTS.find((sg) => sg.id === b.seg)?.fromStation ?? '') +
                  ' → ' + stationName(SEGMENTS.find((sg) => sg.id === b.seg)?.toStation ?? ''),
                value: b.count,
                tone: b.count >= 2 ? 'amber' : 'blue',
              }))}
            />
          ) : (
            <EmptyState message="No trains on the network yet." />
          )}
        </Card>

        <Card className="p-4">
          <SectionTitle title="Train loads" subtitle="Passenger load, top services" />
          {runningTrains.length > 0 ? (
            <BarChart
              data={[...runningTrains]
                .sort((a, b) => b.load - a.load)
                .slice(0, 6)
                .map((t) => ({
                  label: `${t.id} ${t.serviceCode}`,
                  value: t.load * 100,
                  unit: '%',
                  tone: t.load > 0.85 ? 'red' : t.load > 0.6 ? 'amber' : 'green',
                }))}
            />
          ) : (
            <EmptyState message="No services running." />
          )}
        </Card>

        <Card className="p-4 flex flex-col">
          <SectionTitle title="Operations log" subtitle="Latest network events" />
          <div className="space-y-2 overflow-y-auto scroll-thin max-h-[280px] pr-1">
            {events.length === 0 && <EmptyState message="No events yet — press Run." />}
            {events.slice(0, 20).map((ev) => (
              <div key={ev.id} className="flex items-start gap-2.5 text-xs table-row rounded-lg px-2 py-1.5">
                <span className="stat-value text-[var(--text-400)] shrink-0 mt-0.5">{formatClock(ev.atS).slice(0, 5)}</span>
                <span
                  className="mt-1 w-1.5 h-1.5 rounded-full shrink-0"
                  style={{
                    background:
                      ev.kind === 'incident'
                        ? 'var(--red-400)'
                        : ev.kind === 'hold'
                          ? 'var(--amber-400)'
                          : ev.kind === 'resolution' || ev.kind === 'arrival'
                            ? 'var(--green-400)'
                            : 'var(--accent-400)',
                  }}
                />
                <span className="text-[var(--text-300)]">{ev.message}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="p-4">
        <SectionTitle title="Signalling health" subtitle="Signal aspects across all block sections" />
        <div className="flex flex-wrap gap-2">
          {snap.signals.map((sig) => (
            <div
              key={sig.id}
              className={`chip ${sig.state === 'green' ? 'chip-green' : sig.state === 'yellow' ? 'chip-amber' : 'chip-red'} ${sig.held ? 'pulse-dot' : ''}`}
              title={`Signal ${sig.id} on segment ${sig.segmentId}${sig.held ? ' (held)' : ''}`}
            >
              {sig.id}
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2 mt-4 text-xs text-[var(--text-400)]">
          <ShieldCheck size={14} className="text-[var(--green-400)]" />
          Collision prevention active — block sections enforce capacity and entry-signal checks before any movement.
          <Gauge size={14} className="ml-2 text-[var(--accent-400)]" />
          Network throughput: {s.networkThroughput} trains in motion.
        </div>
      </Card>
    </div>
  );
}
