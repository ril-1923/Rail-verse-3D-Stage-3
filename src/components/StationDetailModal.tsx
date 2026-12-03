import { Modal, ProgressBar } from './ui';
import { SEGMENTS, stationName } from '@/sim/network';
import type { SimSnapshot } from '@/sim/types';

export function StationDetailModal({
  stationId,
  snap,
  onClose,
  onSelectTrain,
}: {
  stationId: string | null;
  snap: SimSnapshot;
  onClose: () => void;
  onSelectTrain: (id: string) => void;
}) {
  if (!stationId) return null;
  const trainsHere = snap.trains.filter(
    (t) =>
      (t.status === 'dwelling' || t.status === 'held') &&
      t.route[t.legIndex] === stationId
  );
  const incoming = snap.trains.filter(
    (t) => (t.status === 'running') && t.route[t.legIndex + 1] === stationId
  );
  const isHub = snap.trains.length > 0;
  void isHub;

  return (
    <Modal open={!!stationId} onClose={onClose} title={stationName(stationId)}>
      <div className="grid grid-cols-3 gap-3 mb-5">
        <div className="card p-3">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-400)] font-semibold mb-1">At platform</div>
          <div className="stat-value text-xl font-bold">{trainsHere.length}</div>
        </div>
        <div className="card p-3">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-400)] font-semibold mb-1">Inbound</div>
          <div className="stat-value text-xl font-bold">{incoming.length}</div>
        </div>
        <div className="card p-3">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-400)] font-semibold mb-1">Connections</div>
          <div className="stat-value text-xl font-bold">{SEGMENTS.filter((s) => s.fromStation === stationId || s.toStation === stationId).length}</div>
        </div>
      </div>

      <div className="text-[11px] uppercase tracking-wider text-[var(--text-400)] font-semibold mb-2">Trains at this station</div>
      {trainsHere.length === 0 && incoming.length === 0 ? (
        <p className="text-sm text-[var(--text-400)]">No trains at or approaching this station right now.</p>
      ) : (
        <div className="space-y-2">
          {[...trainsHere, ...incoming].map((t) => (
            <div
              key={t.id}
              className="card table-row p-3 cursor-pointer"
              onClick={() => {
                onClose();
                onSelectTrain(t.id);
              }}
            >
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-[var(--text-100)]">{t.serviceCode}</span>
                <span className="text-xs text-[var(--text-400)]">
                  {t.status === 'dwelling' ? 'At platform' : 'Approaching'} · {Math.round(t.speedKmh)} km/h
                </span>
              </div>
              <div className="mt-2">
                <ProgressBar value={t.status === 'dwelling' ? 100 : t.progress * 100} tone={t.delayS > 300 ? 'red' : 'blue'} />
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
