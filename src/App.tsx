import { useCallback, useRef, useState } from 'react';
import {
  AlertTriangle,
  Activity,
  Calendar,
  Database,
  Pause,
  Play,
  RotateCcw,
  Signal,
  TrainFront,
  Wrench,
} from 'lucide-react';
import { useSimulation } from '@/hooks/useSimulation';
import { DashboardView } from '@/views/DashboardView';
import { TimetableView } from '@/views/TimetableView';
import { TrainsView } from '@/views/TrainsView';
import { SignalsView } from '@/views/SignalsView';
import { IncidentsView } from '@/views/IncidentsView';
import { MaintenanceView } from '@/views/MaintenanceView';
import { TrainDetailModal } from '@/components/TrainDetailModal';
import { StationDetailModal } from '@/components/StationDetailModal';
import { formatClock } from '@/components/ui';
import type { Scenario } from '@/sim/types';

type ViewId = 'dashboard' | 'timetable' | 'trains' | 'signals' | 'incidents' | 'maintenance';

const NAV: { id: ViewId; label: string; icon: typeof Activity }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: Activity },
  { id: 'timetable', label: 'Timetable', icon: Calendar },
  { id: 'trains', label: 'Trains', icon: TrainFront },
  { id: 'signals', label: 'Signals', icon: Signal },
  { id: 'incidents', label: 'Incidents', icon: AlertTriangle },
  { id: 'maintenance', label: 'Maintenance', icon: Wrench },
];

const SCENARIOS: { id: Scenario; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'peak', label: 'Peak' },
  { id: 'storm', label: 'Storm' },
  { id: 'holiday', label: 'Holiday' },
];

const SPEEDS = [1, 2, 5, 10];

export default function App() {
  const sim = useSimulation();
  const [view, setView] = useState<ViewId>('dashboard');
  const [selectedTrainId, setSelectedTrainId] = useState<string | null>(null);
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);
  const historyRef = useRef<number[]>([]);
  const lastDelayRef = useRef(-1);

  // track average delay over time for the sparkline
  if (sim.snap.stats.avgDelayMin !== lastDelayRef.current) {
    if (sim.snap.running || lastDelayRef.current === -1) {
      lastDelayRef.current = sim.snap.stats.avgDelayMin;
      historyRef.current = [...historyRef.current, sim.snap.stats.avgDelayMin].slice(-40);
    }
  }

  const handleSave = useCallback(async () => {
    await sim.saveNow(`run ${formatClock(sim.snap.clockS)}`);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 2000);
  }, [sim]);

  const openTrain = useCallback((id: string) => {
    setSelectedTrainId(id);
    setSelectedStationId(null);
  }, []);

  const openStation = useCallback((id: string) => {
    setSelectedStationId(id);
    setSelectedTrainId(null);
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      {/* header */}
      <header
        className="sticky top-0 z-40 border-b border-[var(--line-600)]"
        style={{ background: 'rgba(10, 15, 26, 0.88)', backdropFilter: 'blur(10px)' }}
      >
        <div className="px-4 lg:px-6 py-3 flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-500)] flex items-center justify-center text-[#04121f]">
              <TrainFront size={19} strokeWidth={2.4} />
            </div>
            <div>
              <div className="font-bold leading-tight">RailVerse <span className="text-[var(--accent-400)]">3D</span></div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--text-400)]">Control centre</div>
            </div>
          </div>

          <div className="stat-value text-lg font-bold ml-2 tabular-nums" style={{ color: 'var(--accent-400)' }}>
            {formatClock(sim.snap.clockS)}
          </div>

          {/* transport controls */}
          <div className="flex items-center gap-2">
            <button className={`btn ${sim.running ? 'btn-ghost' : 'btn-primary'}`} onClick={sim.running ? sim.pause : sim.play}>
              {sim.running ? <Pause size={14} /> : <Play size={14} />}
              {sim.running ? 'Pause' : 'Run'}
            </button>
            <button className="btn btn-ghost" onClick={() => sim.reset()} title="Reset simulation">
              <RotateCcw size={14} />
            </button>
            <div className="flex rounded-lg overflow-hidden border border-[var(--line-600)]">
              {SPEEDS.map((sp) => (
                <button
                  key={sp}
                  className={`px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    sim.snap.speed === sp ? 'bg-[var(--accent-500)] text-[#04121f]' : 'text-[var(--text-300)] hover:bg-white/5'
                  }`}
                  onClick={() => sim.setSpeed(sp)}
                >
                  {sp}×
                </button>
              ))}
            </div>
            <select
              className="input !w-auto !py-1.5 !text-xs"
              value={sim.snap.scenario}
              onChange={(e) => sim.setScenario(e.target.value as Scenario)}
              title="Operating scenario — affects traffic density, weather and incident rates"
            >
              {SCENARIOS.map((sc) => (
                <option key={sc.id} value={sc.id}>{sc.label}</option>
              ))}
            </select>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <span
              className={`chip ${sim.running ? 'chip-green' : 'chip-gray'}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${sim.running ? 'bg-[var(--green-400)] pulse-dot' : 'bg-[var(--text-400)]'}`} />
              {sim.running ? 'Live' : 'Paused'}
            </span>
            <button className={`btn ${savedFlash ? 'btn-primary' : 'btn-ghost'}`} onClick={handleSave} title="Persist current state to the database">
              <Database size={14} />
              {sim.saveStatus === 'saving' ? 'Saving…' : savedFlash ? 'Saved' : 'Save'}
            </button>
          </div>
        </div>

        {/* nav */}
        <nav className="px-4 lg:px-6 flex gap-1 overflow-x-auto scroll-thin">
          {NAV.map(({ id, label, icon: Icon }) => {
            const active = view === id;
            const badge =
              id === 'incidents' ? sim.snap.stats.activeIncidents : id === 'maintenance' ? sim.snap.stats.openMaintenance : 0;
            return (
              <button
                key={id}
                onClick={() => setView(id)}
                className={`relative flex items-center gap-1.5 px-3.5 py-2.5 text-[13px] font-semibold whitespace-nowrap transition-colors border-b-2 -mb-px ${
                  active
                    ? 'text-[var(--accent-400)] border-[var(--accent-400)]'
                    : 'text-[var(--text-400)] border-transparent hover:text-[var(--text-300)]'
                }`}
              >
                <Icon size={14} />
                {label}
                {badge > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[var(--red-500)]/20 text-[var(--red-400)]">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* body */}
      <main className="flex-1 px-4 lg:px-6 py-5 max-w-[1600px] w-full mx-auto">
        {view === 'dashboard' && (
          <DashboardView
            snap={sim.snap}
            events={sim.world.events}
            delayHistory={historyRef.current}
            onSelectTrain={openTrain}
            onSelectStation={openStation}
          />
        )}
        {view === 'timetable' && <TimetableView timetable={sim.world.timetable} onSelectTrain={openTrain} />}
        {view === 'trains' && <TrainsView snap={sim.snap} onSelectTrain={openTrain} />}
        {view === 'signals' && <SignalsView snap={sim.snap} onToggleHold={sim.toggleSignalHold} />}
        {view === 'incidents' && <IncidentsView incidents={sim.world.incidents} onResolve={sim.resolveIncident} />}
        {view === 'maintenance' && <MaintenanceView maintenance={sim.world.maintenance} clockS={sim.snap.clockS} />}
      </main>

      <TrainDetailModal trainId={selectedTrainId} snap={sim.snap} onClose={() => setSelectedTrainId(null)} />
      <StationDetailModal
        stationId={selectedStationId}
        snap={sim.snap}
        onClose={() => setSelectedStationId(null)}
        onSelectTrain={openTrain}
      />
    </div>
  );
}
