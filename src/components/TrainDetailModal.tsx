import { Gauge, MapPin, Timer, Users } from 'lucide-react';
import { Chip, Modal, ProgressBar, formatHHMM } from './ui';
import { stationName } from '@/sim/network';
import type { SimSnapshot, TrainStatus } from '@/sim/types';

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

export function TrainDetailModal({
  trainId,
  snap,
  onClose,
}: {
  trainId: string | null;
  snap: SimSnapshot;
  onClose: () => void;
}) {
  const train = snap.trains.find((t) => t.id === trainId);
  if (!train) {
    return (
      <Modal open={!!trainId} onClose={onClose} title="Train detail">
        <p className="text-sm text-[var(--text-400)]">This train is no longer in service.</p>
      </Modal>
    );
  }

  const last = train.route[train.route.length - 1];
  const next = train.route[Math.min(train.legIndex + 1, train.route.length - 1)];
  const prev = train.route[Math.max(0, train.legIndex)];
  const done = train.actualArrivalS !== null;
  const delayMin = Math.round(train.delayS / 60);

  return (
    <Modal open={!!trainId} onClose={onClose} title={`${train.serviceCode} · ${train.id}`}>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <Chip tone={STATUS_TONE[train.status]}>{train.status.replace('_', ' ')}</Chip>
        <Chip tone="blue">{train.trainClass}</Chip>
        {train.delayS > 60 ? <Chip tone={delayMin > 10 ? 'red' : 'amber'}>+{delayMin} min delay</Chip> : <Chip tone="green">On time</Chip>}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        <div className="card p-3">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[var(--text-400)] font-semibold mb-1">
            <Gauge size={11} /> Speed
          </div>
          <div className="stat-value text-xl font-bold">{Math.round(train.speedKmh)}<span className="text-xs text-[var(--text-400)] ml-1">km/h</span></div>
        </div>
        <div className="card p-3">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[var(--text-400)] font-semibold mb-1">
            <MapPin size={11} /> Position
          </div>
          <div className="stat-value text-xl font-bold">{Math.round(train.progress * 100)}<span className="text-xs text-[var(--text-400)] ml-1">% leg</span></div>
        </div>
        <div className="card p-3">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[var(--text-400)] font-semibold mb-1">
            <Users size={11} /> Load
          </div>
          <div className="stat-value text-xl font-bold">{Math.round(train.load * 100)}<span className="text-xs text-[var(--text-400)] ml-1">%</span></div>
        </div>
        <div className="card p-3">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[var(--text-400)] font-semibold mb-1">
            <Timer size={11} /> Dwell
          </div>
          <div className="stat-value text-xl font-bold">{train.status === 'dwelling' ? Math.max(0, Math.round(train.dwellRemainingS)) + 's' : '—'}</div>
        </div>
      </div>

      <div className="mb-5">
        <div className="flex justify-between text-xs text-[var(--text-300)] mb-1.5">
          <span>{done ? stationName(last) : stationName(next)}</span>
          <span>{stationName(train.route[0])} → {stationName(last)}</span>
        </div>
        <ProgressBar value={done ? 100 : train.progress * 100} tone={train.status === 'held' ? 'amber' : delayMin > 10 ? 'red' : 'blue'} />
      </div>

      <div className="space-y-2 text-sm">
        <div className="flex justify-between table-row rounded-lg px-3 py-2">
          <span className="text-[var(--text-400)]">Current leg</span>
          <span className="text-[var(--text-100)] font-medium">{stationName(prev)} → {done ? stationName(last) : stationName(next)}</span>
        </div>
        <div className="flex justify-between table-row rounded-lg px-3 py-2">
          <span className="text-[var(--text-400)]">Scheduled departure</span>
          <span className="stat-value text-[var(--text-100)]">{formatHHMM(train.scheduledDepartureS)}</span>
        </div>
        <div className="flex justify-between table-row rounded-lg px-3 py-2">
          <span className="text-[var(--text-400)]">Actual departure</span>
          <span className="stat-value text-[var(--text-100)]">{train.actualDepartureS !== null ? formatHHMM(train.actualDepartureS) : '—'}</span>
        </div>
        <div className="flex justify-between table-row rounded-lg px-3 py-2">
          <span className="text-[var(--text-400)]">Scheduled arrival</span>
          <span className="stat-value text-[var(--text-100)]">{formatHHMM(train.scheduledArrivalS)}</span>
        </div>
        <div className="flex justify-between table-row rounded-lg px-3 py-2">
          <span className="text-[var(--text-400)]">Actual arrival</span>
          <span className="stat-value text-[var(--text-100)]">{train.actualArrivalS !== null ? formatHHMM(train.actualArrivalS) : '—'}</span>
        </div>
      </div>

      <div className="mt-4">
        <div className="text-[11px] uppercase tracking-wider text-[var(--text-400)] font-semibold mb-2">Route</div>
        <div className="flex flex-wrap gap-1.5">
          {train.route.map((st, i) => (
            <span
              key={`${st}-${i}`}
              className={`chip ${i <= train.legIndex || done ? 'chip-green' : 'chip-gray'}`}
            >
              {stationName(st)}
            </span>
          ))}
        </div>
      </div>
    </Modal>
  );
}
